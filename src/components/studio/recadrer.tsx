"use client";
/** Recadrer une image à la main : un cadre qu'on déplace et qu'on agrandit, au doigt, à la souris ou au clavier. */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Crop } from "lucide-react";
import { api, Button, cx, useToast } from "../ui";
import { useT } from "../i18n";
import type { AssetView } from "./common";

type Cadre = { x: number; y: number; w: number; h: number };
const FORMES: [string, number | null, string, string][] = [
  ["libre", null, "Libre", "Free"],
  ["1:1", 1, "Carré", "Square"],
  ["4:5", 4 / 5, "Portrait 4:5", "Portrait 4:5"],
  ["9:16", 9 / 16, "Vertical 9:16", "Vertical 9:16"],
  ["16:9", 16 / 9, "Large 16:9", "Wide 16:9"],
];
const borne = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Le plus grand cadre de cette forme (largeur sur hauteur, en points) dans une image, centré. */
export function plusGrandCadre(forme: number | null, W: number, H: number): Cadre {
  if (!forme) return { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
  const r = (forme * H) / W; // largeur sur hauteur, une fois l'image ramenée à 1 × 1
  const w = Math.min(1, r), h = Math.min(1, 1 / r);
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/** Le cadre agrandi ou réduit depuis son coin bas à droite, sans sortir de l'image ni perdre sa forme. */
export function agrandir(c: Cadre, dx: number, dy: number, forme: number | null, W: number, H: number): Cadre {
  const min = 0.08;
  if (!forme) return { ...c, w: borne(c.w + dx, min, 1 - c.x), h: borne(c.h + dy, min, 1 - c.y) };
  const r = (forme * H) / W;
  const w = borne(Math.max(c.w + dx, (c.h + dy) * r), min, Math.min(1 - c.x, (1 - c.y) * r));
  return { ...c, w, h: w / r };
}

export function Recadrer({ projectId, a, onDone, onCancel }: { projectId: string; a: AssetView; onDone: (nouvelle: AssetView) => void; onCancel: () => void }) {
  const t = useT();
  const toast = useToast();
  const boite = useRef<HTMLDivElement>(null);
  const geste = useRef<{ sorte: "bouger" | "taille"; x: number; y: number; de: Cadre } | null>(null);
  const [taille, setTaille] = useState({ W: a.width ?? 1, H: a.height ?? 1 });
  const [forme, setForme] = useState("libre");
  const [c, setC] = useState<Cadre>(() => plusGrandCadre(null, 1, 1));
  const [busy, setBusy] = useState(false);
  const ratio = FORMES.find((f) => f[0] === forme)?.[1] ?? null;
  const pw = Math.round(c.w * taille.W), ph = Math.round(c.h * taille.H);
  const petit = pw < 200 || ph < 200;
  const debut = (sorte: "bouger" | "taille") => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    geste.current = { sorte, x: e.clientX, y: e.clientY, de: c };
  };
  const pendant = (e: PointerEvent) => {
    const g = geste.current, b = boite.current?.getBoundingClientRect();
    if (!g || !b) return;
    const dx = (e.clientX - g.x) / b.width, dy = (e.clientY - g.y) / b.height;
    setC(g.sorte === "bouger" ? { ...g.de, x: borne(g.de.x + dx, 0, 1 - g.de.w), y: borne(g.de.y + dy, 0, 1 - g.de.h) } : agrandir(g.de, dx, dy, ratio, taille.W, taille.H));
  };
  const fin = () => { geste.current = null; };
  const clavier = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (!d) return;
    e.preventDefault();
    setC(e.shiftKey ? agrandir(c, d[0], d[1], ratio, taille.W, taille.H) : { ...c, x: borne(c.x + d[0], 0, 1 - c.w), y: borne(c.y + d[1], 0, 1 - c.h) });
  };
  const go = async () => {
    setBusy(true);
    try {
      const r = await api<{ asset: AssetView }>(`/api/projects/${projectId}/images/gratuit`, { body: { action: "recadrer", assetId: a.id, cadre: c } });
      toast("ok", t("Image recadrée. L'originale est toujours là.", "Image cropped. The original is still there."));
      onDone(r.asset);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-4" data-recadrer>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Forme du cadre", "Frame shape")}>
        {FORMES.map(([k, r, fr, en]) => (
          <button key={k} type="button" role="radio" aria-checked={forme === k} data-forme={k} onClick={() => { setForme(k); setC(plusGrandCadre(r, taille.W, taille.H)); }} className={cx("min-h-9 rounded-full border px-3 text-xs", forme === k ? "border-ink bg-ink text-paper" : "border-line bg-card")}>{t(fr, en)}</button>
        ))}
      </div>
      <div className="grid place-items-center overflow-hidden rounded-2xl bg-paper-2 p-3">
        <div ref={boite} className="relative touch-none select-none overflow-hidden" onPointerMove={pendant} onPointerUp={fin} onPointerCancel={fin}>
          <img src={a.url} alt={a.name} draggable={false} className="block max-h-[52dvh] max-w-full" onLoad={(e) => setTaille({ W: e.currentTarget.naturalWidth, H: e.currentTarget.naturalHeight })} />
          <div role="group" tabIndex={0} aria-label={t("Cadre : flèches pour le déplacer, majuscule et flèches pour l'agrandir", "Frame: arrows to move it, shift and arrows to resize it")} onKeyDown={clavier} onPointerDown={debut("bouger")} data-cadre className="absolute cursor-move border-2 border-white outline-offset-2" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%`, boxShadow: "0 0 0 9999px rgba(12,12,16,.55)" }}>
            <span onPointerDown={debut("taille")} data-coin className="absolute bottom-0 right-0 grid size-10 cursor-nwse-resize place-items-end p-1" aria-hidden><span className="block size-4 rounded-sm border-2 border-ink bg-white" /></span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cx("text-xs", petit ? "text-warn" : "text-muted")} aria-live="polite">{pw} × {ph} {petit ? t("· trop petit, l'image serait floue", "· too small, the image would be blurry") : t("points", "pixels")}</p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel}>{t("Annuler", "Cancel")}</Button>
          <Button icon={<Crop className="size-4" />} loading={busy} disabled={busy || petit} onClick={go} data-recadrer-go>{t("Recadrer", "Crop")}</Button>
        </div>
      </div>
    </div>
  );
}
