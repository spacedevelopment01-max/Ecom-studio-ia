"use client";
/** Monter une vidéo gratuite avec ses images : on choisit, on ordonne, on écrit un mot si on veut, on prend une musique. */
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Film, Trash2 } from "lucide-react";
import { BANK_IMAGE_ROLES, isBankImage } from "@/lib/media/bank";
import { SONG_STYLE_LABELS, SONG_STYLES, type SongStyle } from "@/lib/media/song-styles";
import { api, Button, cx, Field, Ligne, Select, useApi, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import type { AssetView } from "./common";
import { useGarde } from "./garde";
import { useProject } from "./project-context";
import { useEnCours } from "./publications-commun";

const FORMATS = [
  ["9:16", "Vertical (story, reel)", "Vertical (story, reel)"],
  ["4:5", "Portrait (fil d'actualité)", "Portrait (feed)"],
  ["1:1", "Carré", "Square"],
  ["16:9", "Large (site, ordinateur)", "Wide (website, computer)"],
] as const;
const DUREES = [6, 10, 12, 15, 20, 30], MAX = 6;
type Montage = { choix: { a: AssetView; titre: string }[]; fin: string };
const DEPART: Montage = { choix: [], fin: "" };

export function MontagePhotos({ onStarted }: { onStarted: (jobId?: string) => void }) {
  const { id } = useProject();
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { data, error } = useApi<{ assets: AssetView[] }>(`/api/projects/${id}/files?role=${BANK_IMAGE_ROLES.join(",")}&latest=1`);
  const images = (data?.assets ?? []).filter((a) => isBankImage(a) && a.status !== "rejected" && (a.meta?.verification as { etat?: string } | undefined)?.etat !== "refusee");
  // Fermer la fenêtre par mégarde n'emporte ni les images choisies ni les mots écrits.
  const [ecrit, setF, oublier] = useEnCours<Montage>(`${id}:montage`), { choix, fin } = { ...DEPART, ...ecrit };
  const setChoix = (change: (c: Montage["choix"]) => Montage["choix"]) => setF({ choix: change(choix) });
  // Le format, la durée et la musique choisis la dernière fois se retrouvent ; la phrase de fin, elle, est propre à chaque vidéo.
  const [aspect, setAspect] = useGarde("videos:montage:format", "9:16", FORMATS.map((x) => x[0]));
  const [secondes, setSecondes] = useGarde("videos:montage:duree", "12", DUREES.map(String));
  const [musique, setMusique] = useGarde<SongStyle | "sans">("videos:montage:musique", "acoustic", [...SONG_STYLES, "sans"]);
  const [busy, setBusy] = useState(false);
  const envoi = useRef(false);
  const basculer = (a: AssetView) => setChoix((c) => (c.some((x) => x.a.id === a.id) ? c.filter((x) => x.a.id !== a.id) : c.length >= MAX ? c : [...c, { a, titre: "" }]));
  const deplacer = (k: number, d: number) => setChoix((c) => {
    const n = [...c], [x] = n.splice(k, 1);
    n.splice(k + d, 0, x);
    return n;
  });
  const go = async () => {
    if (envoi.current) return;
    envoi.current = true;
    setBusy(true);
    try {
      const r = await api<{ jobId: string }>(`/api/projects/${id}/videos/montage`, { body: { images: choix.map((x) => ({ assetId: x.a.id, titre: x.titre.trim() || undefined })), aspect, secondes: Number(secondes), musique: musique === "sans" ? null : musique, fin: fin.trim() || undefined } });
      oublier(); onStarted(r.jobId);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      envoi.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-5" data-montage-dialog>
      <p className="text-sm text-muted">{t("Choisissez de 2 à 6 images, dans l'ordre où elles passeront. Le Studio les anime, pose vos mots, votre musique et votre logo à la fin.", "Pick 2 to 6 images, in the order they will appear. The Studio animates them and adds your words, your music and your logo at the end.")}</p>
      {error ? <p role="alert" className="text-sm text-bad">{error}</p> : !data ? <p className="text-sm text-muted" role="status">{t("Vos images arrivent…", "Loading your images…")}</p> : images.length < 2 ? (
        <p className="rounded-2xl border border-line p-4 text-sm">{t("Il faut au moins deux images dans votre banque. Ajoutez-les d'abord dans Images.", "You need at least two images in your bank. Add them in Images first.")} <a className="underline underline-offset-4" href={`/studio/${id}/images`}>{t("Ouvrir Images", "Open Images")}</a></p>
      ) : (
        <div className="grid max-h-60 auto-rows-max grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-7" role="group" aria-label={t("Vos images", "Your images")}>
          {images.map((a) => {
            const rang = choix.findIndex((x) => x.a.id === a.id);
            return (
              <button key={a.id} type="button" aria-pressed={rang >= 0} aria-label={a.name} disabled={rang < 0 && choix.length >= MAX} onClick={() => basculer(a)} data-montage-image className={cx("relative aspect-square overflow-hidden rounded-xl border-2 bg-paper-2 disabled:opacity-40", rang >= 0 ? "border-ink" : "border-transparent")}>
                <img src={a.thumbUrl ?? a.url} alt="" loading="lazy" className="size-full object-cover" />
                {rang >= 0 && <span className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">{rang + 1}</span>}
              </button>
            );
          })}
        </div>
      )}
      {choix.length > 0 && (
        <ol className="grid gap-2" data-montage-choix>
          {choix.map((x, k) => (
            <li key={x.a.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2 sm:flex-nowrap">
              <img src={x.a.thumbUrl ?? x.a.url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
              {/* Au téléphone, les mots ont leur ligne : à côté des trois boutons, il en restait la place de dix lettres. */}
              <Ligne className="order-last basis-full sm:order-none sm:flex-1 sm:basis-0" aria-label={t(`Mot sur l'image ${k + 1}`, `Words on image ${k + 1}`)} value={x.titre} maxLength={60} placeholder={t("Un mot à l'écran (facultatif)", "Words on screen (optional)")} onChange={(e) => setChoix((c) => c.map((y, i) => (i === k ? { ...y, titre: e.target.value } : y)))} />
              <button type="button" disabled={k === 0} onClick={() => deplacer(k, -1)} aria-label={t("Passer avant", "Move earlier")} className="ml-auto grid size-9 shrink-0 place-items-center rounded-full border border-line disabled:opacity-30"><ArrowUp className="size-4" /></button>
              <button type="button" disabled={k === choix.length - 1} onClick={() => deplacer(k, 1)} aria-label={t("Passer après", "Move later")} className="grid size-9 shrink-0 place-items-center rounded-full border border-line disabled:opacity-30"><ArrowDown className="size-4" /></button>
              <button type="button" onClick={() => basculer(x.a)} aria-label={t("Retirer", "Remove")} className="grid size-9 shrink-0 place-items-center rounded-full border border-line"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ol>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Format", "Format")} htmlFor="mp-aspect"><Select id="mp-aspect" value={aspect} onChange={(e) => setAspect(e.target.value as typeof aspect)}>{FORMATS.map(([v, fr, en]) => <option key={v} value={v}>{t(fr, en)}</option>)}</Select></Field>
        <Field label={t("Durée", "Length")} htmlFor="mp-duree"><Select id="mp-duree" value={secondes} onChange={(e) => setSecondes(e.target.value)}>{DUREES.map((n) => <option key={n} value={n}>{n} s</option>)}</Select></Field>
        <Field label={t("Musique", "Music")} htmlFor="mp-musique"><Select id="mp-musique" value={musique} onChange={(e) => setMusique(e.target.value as SongStyle | "sans")}>{SONG_STYLES.map((m) => <option key={m} value={m}>{SONG_STYLE_LABELS[m][lang === "en" ? "en" : "fr"].replace(/^./, (x) => x.toUpperCase())}</option>)}<option value="sans">{t("Sans musique", "No music")}</option></Select></Field>
        <Field label={t("Phrase de fin (facultatif)", "Closing line (optional)")} htmlFor="mp-fin"><Ligne id="mp-fin" value={fin} maxLength={70} onChange={(e) => setF({ fin: e.target.value })} placeholder={t("À côté de votre logo", "Next to your logo")} /></Field>
      </div>
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><span className="font-medium text-ok">{t("Gratuit", "Free")}</span> <span className="text-muted">{t("· rien n'est compté sur votre budget. Musique composée par le Studio, droits compris.", "· nothing is counted on your budget. Music composed by the Studio, rights included.")}</span></p>
        <Button icon={<Film className="size-4" />} loading={busy} disabled={busy || choix.length < 2} onClick={go} data-montage-go>{choix.length < 2 ? t("Choisissez 2 images", "Pick 2 images") : t("Monter la vidéo", "Make the video")}</Button>
      </div>
    </div>
  );
}
