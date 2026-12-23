"use client";
/**
 * Recadrer une image à la main : un cadre qu'on déplace et qu'on agrandit, au doigt, à la souris ou au clavier. Pour l'imprimeur (engagement 8),
 * le Studio place le cadre lui-même autour du produit entier, prolonge un fond uni s'il le faut, et refuse une photo trop petite pour le papier.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Crop, Printer } from "lucide-react";
import type { FormatImprime, PourImprimer } from "@/lib/media/retouche-gratuite";
import { FORMATS } from "@/lib/imprimes/formats";
import { api, Button, cx, Spinner, useToast } from "../ui";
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
/** Pour le papier : la forme de la feuille, produit entier, et la finesse qu'il faut. */
const PAPIER: [FormatImprime, string, string][] = [["affiche", "Affiche", "Poster"], ["etal", "Étal", "Stall sign"]];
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

export function Recadrer({ projectId, a, depart, onDone, onCancel }: { projectId: string; a: AssetView; /** Ouvert tout de suite sur un format du papier. */ depart?: FormatImprime; onDone: (nouvelle: AssetView) => void; onCancel: () => void }) {
  const t = useT();
  const toast = useToast();
  const boite = useRef<HTMLDivElement>(null);
  const geste = useRef<{ sorte: "bouger" | "taille"; x: number; y: number; de: Cadre } | null>(null);
  const [taille, setTaille] = useState({ W: a.width ?? 1, H: a.height ?? 1 });
  const [forme, setForme] = useState<string>(depart ?? "libre"), papier = PAPIER.find(([k]) => k === forme)?.[0];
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
        <span className="mx-1 self-center text-xs text-muted">{t("À imprimer :", "To print:")}</span>
        {PAPIER.map(([k, fr, en]) => <button key={k} type="button" role="radio" aria-checked={forme === k} data-forme={k} onClick={() => setForme(k)} className={cx("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs", forme === k ? "border-ink bg-ink text-paper" : "border-line bg-card")}><Printer className="size-3.5" aria-hidden />{t(fr, en)}</button>)}
      </div>
      {papier ? <PourLePapier key={papier} projectId={projectId} a={a} format={papier} onDone={onDone} onCancel={onCancel} /> : <>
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
      </>}
    </div>
  );
}

/** La photo dans la forme de la feuille. Il la fait glisser ; le cadre s'arrête avant de couper son produit. */
function PourLePapier({ projectId, a, format, onDone, onCancel }: { projectId: string; a: AssetView; format: FormatImprime; onDone: (nouvelle: AssetView) => void; onCancel: () => void }) {
  const t = useT(), toast = useToast(), router = useRouter(), boite = useRef<HTMLDivElement>(null), geste = useRef<{ x: number; y: number; de: { x: number; y: number } } | null>(null);
  const [p, setP] = useState<PourImprimer | null>(null), [coin, setCoin] = useState({ x: 0, y: 0 }), [erreur, setErreur] = useState(""), [occupe, setOccupe] = useState<"garder" | "composer" | null>(null);
  useEffect(() => {
    let la = true;
    setP(null); setErreur("");
    api<PourImprimer>(`/api/projects/${projectId}/images/gratuit`, { body: { action: "pour_imprimer", assetId: a.id, format } }).then((x) => { if (la) { setP(x); if (x.cadre) setCoin({ x: x.cadre.x, y: x.cadre.y }); } }).catch((e: Error) => la && setErreur(e.message));
    return () => { la = false; };
  }, [projectId, a.id, format]);
  const f = FORMATS[format], c = p?.cadre ?? null, s = p?.cadre ? p.sujet : null, refus = erreur || p?.refus || "";
  const mener = (x: number, y: number) => c && setCoin({
    x: borne(x, Math.max(Math.min(0, 1 - c.w), s ? s.x + s.w - c.w : -9), Math.min(Math.max(0, 1 - c.w), s ? s.x : 9)),
    y: borne(y, Math.max(Math.min(0, 1 - c.h), s ? s.y + s.h - c.h : -9), Math.min(Math.max(0, 1 - c.h), s ? s.y : 9)),
  });
  const garder = async (suite: "garder" | "composer") => {
    setOccupe(suite);
    try {
      const r = await api<{ asset: AssetView }>(`/api/projects/${projectId}/images/gratuit`, { body: { action: "imprimer", assetId: a.id, format, coin } });
      if (suite === "composer") router.push(`/studio/${projectId}/imprimes?support=${format === "affiche" ? "affiche" : "comptoir"}&photo=${r.asset.id}`);
      else toast("ok", t("Photo prête à imprimer. L'originale est toujours là.", "Photo ready to print. The original is still there."));
      onDone(r.asset);
    } catch (e) { toast("bad", (e as Error).message); setOccupe(null); }
  };
  return <div className="grid gap-4" data-pour-le-papier={format}>
    <div className="grid min-h-72 place-items-center overflow-hidden rounded-2xl bg-paper-2 p-4">
      {!p && !erreur ? <p className="flex max-w-xs items-center gap-3 text-sm text-muted" role="status"><Spinner className="shrink-0" />{t("Le Studio cherche votre produit sur la photo, pour ne jamais le couper. Quelques secondes.", "The Studio is finding your product in the photo, so it is never cut. A few seconds.")}</p>
        : !c ? <img src={a.url} alt={a.name} className="max-h-[44dvh] max-w-full opacity-60" />
        : <div ref={boite} role="group" tabIndex={0} aria-label={t("La feuille : glissez la photo, ou déplacez-la avec les flèches", "The sheet: drag the photo, or move it with the arrows")} className="relative cursor-grab touch-none select-none overflow-hidden shadow-lg active:cursor-grabbing" style={{ aspectRatio: `${f.l} / ${f.h}`, background: p!.cadre ? p!.fond : undefined, ...(f.h > f.l ? { height: "min(52dvh, 30rem)" } : { width: "min(100%, 34rem)" }) }} data-feuille
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); geste.current = { x: e.clientX, y: e.clientY, de: coin }; }} onPointerUp={() => { geste.current = null; }} onPointerCancel={() => { geste.current = null; }}
          onPointerMove={(e) => { const g = geste.current, b = boite.current?.getBoundingClientRect(); if (g && b) mener(g.de.x - ((e.clientX - g.x) / b.width) * c.w, g.de.y - ((e.clientY - g.y) / b.height) * c.h); }}
          onKeyDown={(e) => { const d = { ArrowLeft: [0.02, 0], ArrowRight: [-0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key]; if (d) { e.preventDefault(); mener(coin.x + d[0], coin.y + d[1]); } }}>
          <img src={a.url} alt={a.name} draggable={false} className="absolute max-w-none" style={{ width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${(-coin.x / c.w) * 100}%`, top: `${(-coin.y / c.h) * 100}%` }} />
        </div>}
    </div>
    {refus ? <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" data-papier-refus>{refus}</p>
      : c && p?.cadre && <p className="text-sm text-muted" aria-live="polite">{s ? (p.uni ? t("Votre produit reste entier : le cadre s'arrête avant de le couper.", "Your product stays whole: the frame stops before cutting it.") : t("Le cadre garde ce qui se détache sur votre photo. Vérifiez que tout votre produit y est, ou faites-la glisser.", "The frame keeps what stands out in your photo. Check that your whole product is in it, or drag the photo.")) : t("Aucun produit ne se détache sur cette photo : regardez bien ce que le cadre garde.", "No product stands out in this photo: check what the frame keeps.")} {p.prolonge ? t("Le fond uni est prolongé pour remplir la feuille.", "The plain background is extended to fill the sheet.") : ""} {t(`${p.points.l} × ${p.points.h} points : assez fine pour ${format === "affiche" ? "une affiche A4 ou A3" : "une affichette A5"}.`, `${p.points.l} × ${p.points.h} pixels: sharp enough for ${format === "affiche" ? "an A4 or A3 poster" : "an A5 sign"}.`)}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="ghost" onClick={onCancel}>{t("Annuler", "Cancel")}</Button>
      <Button variant="secondary" loading={occupe === "garder"} disabled={!c || !!refus || !!occupe} onClick={() => garder("garder")} data-papier-garder>{t("Garder la photo seule", "Keep the photo alone")}</Button>
      <Button icon={<Printer className="size-4" />} loading={occupe === "composer"} disabled={!c || !!refus || !!occupe} onClick={() => garder("composer")} data-papier-composer>{format === "affiche" ? t("En faire une affiche", "Make it a poster") : t("En faire une affichette", "Make it a stall sign")}</Button>
    </div>
  </div>;
}
