/**
 * MONTER UNE VIDÉO GRATUITE AVEC SES PROPRES IMAGES : de 2 à 6 images choisies par le client, un mot sur chacune s'il le
 * veut, une musique composée par le Studio, son logo à la fin. Aucun appel à l'IA, rien sur le budget.
 *
 * Une image dont la forme ne va pas à celle de la vidéo est montrée ENTIÈRE, posée sur les couleurs de la marque : un
 * produit n'est jamais coupé.
 */
import crypto from "node:crypto";
import { mentionsDe } from "../atelier/mentions";
import { deCote } from "../atelier/verification-photos";
import { HttpError } from "../auth";
import { json } from "../db";
import { brandTypo, palette } from "../engine/images";
import { C, L, uiLang } from "../i18n-server";
import type { JobContext } from "../jobs";
import { getAsset, type Asset } from "../library";
import type { SongStyle } from "../media/song-styles";
import { nomMontre } from "../nom-de-fichier";
import { loadProject, type Project } from "../projects";
import { packshotDoc, rectLayer } from "./doc";
import { avecMentionObligatoire } from "./ops";
import { buildSceneDoc, sceneTiming, type SceneAspect } from "./three-scenes";
import type { CameraMove, Clip, VideoDocument } from "./types";

export type DemandeMontage = { images: { assetId: string; titre?: string }[]; aspect: SceneAspect; secondes: number; musique: SongStyle | null; fin?: string; /** Le bouton de la dernière image (« Réserver »). */ appel?: string; publicite?: boolean };

const MOUVEMENTS: CameraMove[] = ["push_in", "pan_right", "pull_out", "pan_left"];

/** Les images choisies, vérifiées : à lui, présentes, ni écartées ni mises de côté. */
export function imagesDuMontage(projectId: string, ids: string[]): Asset[] {
  if (new Set(ids).size !== ids.length) throw new HttpError(400, L("La même image est choisie deux fois : gardez-la une seule fois.", "The same image is picked twice: keep it only once."));
  return ids.map((id) => {
    const a = getAsset(id);
    if (!a || a.project_id !== projectId || a.deleted_at || a.kind !== "image") throw new HttpError(404, L("Une des images choisies n'est plus là : choisissez-la à nouveau.", "One of the chosen images is gone: pick it again."));
    const nom = nomMontre(a, uiLang());
    if (a.status === "rejected") throw new HttpError(409, L(`« ${nom} » a été écartée : il faut la remettre d'abord, ou en choisir une autre.`, `“${nom}” was rejected: put it back first, or pick another one.`));
    if (deCote(json<Record<string, unknown>>(a.meta, {}))) throw new HttpError(409, L(`« ${nom} » n'est pas encore vérifiée : elle ne peut pas servir pour l'instant.`, `“${nom}” hasn't been checked yet: it can't be used for now.`));
    return a;
  });
}

/** L'image remplit-elle la vidéo sans perdre plus d'un cinquième d'elle-même ? Sinon elle est montrée entière. */
export function remplitLeCadre(a: Pick<Asset, "width" | "height" | "role">, w: number, h: number): boolean {
  if (!a.width || !a.height || a.role === "cutout" || a.role === "packshot") return false;
  const r = a.width / a.height / (w / h);
  return Math.min(r, 1 / r) >= 0.8;
}

export function docMontage(p: Project, d: DemandeMontage, images: Asset[]): VideoDocument {
  const timing = sceneTiming(images.length, d.secondes);
  // Une publicité de services finit par la façon de le joindre, avec la phrase de fin : jamais posée sur la photo.
  const contact = d.publicite && p.business === "services" ? (p.services.phone || p.services.email).trim() : "";
  const plan = { scenes: images.map((_, k) => ({ still: `image ${k + 1}`, motion: MOUVEMENTS[k % MOUVEMENTS.length], title: d.images[k].titre?.trim() ?? "", place: "lower" as const })), line: [d.fin?.trim(), contact].filter(Boolean).join(" · "), cta: d.appel?.trim() ?? "" };
  const doc = buildSceneDoc(p, images.map((a) => ({ assetId: a.id, durationS: timing.showS, generated: false })), plan as never, d.aspect, d.publicite ? "ad" : "post", timing, !!d.musique);
  const pal = palette(p), typo = brandTypo(p);
  doc.clips = doc.clips.map((x, k) => {
    const c = { ...x, overlays: x.overlays.filter((l) => !l.id.startsWith("contact-")) };
    const a = images[k], camera = MOUVEMENTS[k % MOUVEMENTS.length];
    const personne = mentionsDe(json(a.meta, {})).includes("images_virtuelles");
    return {
      ...c,
      label: C(`Image ${k + 1}`, `Image ${k + 1}`),
      source: remplitLeCadre(a, doc.width, doc.height)
        ? { kind: "image" as const, assetId: a.id, motion: camera, crop: null }
        : { kind: "doc" as const, doc: packshotDoc({ w: doc.width, h: doc.height, safe: doc.safe, pal, typo, brand: p.brand?.name ?? "", cutoutId: a.id }), animate: "fade" as const, camera: "push_in" as const },
      transitionIn: k === 0 ? { kind: "cut" as const, durationS: 0 } : { kind: k % 2 ? ("fade" as const) : ("slide" as const), durationS: 0.5 },
      ...(personne ? { personneCreee: true } : {}),
    };
  });
  doc.clips = doc.clips.map((c, k) => placerPhotoEntiere(k === doc.clips.length - 1 ? finLisible(c, doc) : c, images[k], doc, fondSombre(pal.dark)));
  if (d.musique && doc.audio.music?.source === "synth") doc.audio.music = { ...doc.audio.music, style: d.musique };
  return avecMentionObligatoire(doc);
}

const lum = (hex: string) => [1, 3, 5].reduce((n, k, i) => n + parseInt(hex.slice(k, k + 2), 16) * [0.299, 0.587, 0.114][i], 0);
/** Fond des photos montrées entières : la couleur sombre de la marque, pour que les mots blancs se lisent toujours. */
const fondSombre = (dark: string) => (/^#[0-9a-f]{6}$/i.test(dark) && lum(dark) < 90 ? dark : "#16181D");

/**
 * La photo entière, aussi grande que possible, et les mots juste dessous, jamais sur elle : l'ensemble est centré dans la
 * partie visible. Sur la dernière image, la marque et la phrase de fin gardent leur place sous le titre.
 */
function placerPhotoEntiere(c: Clip, a: Asset, doc: VideoDocument, fond: string): Clip {
  if (c.source.kind !== "doc") return motsEnBas(c, doc);
  const { width: W, height: H, safe } = doc, court = Math.min(W, H), ecart = Math.round(court * 0.035);
  const titre = c.overlays.filter((l) => !l.id.startsWith("closing-")), fin = c.overlays.filter((l) => l.id.startsWith("closing-"));
  const hTitre = titre.length ? Math.max(...titre.map((l) => l.h)) + ecart : 0, hFin = fin.length ? Math.max(...fin.map((l) => l.h)) + ecart : 0;
  const haut = safe.top, dispo = H - safe.top - safe.bottom - hTitre - hFin;
  const r = (a.width ?? 1) / (a.height ?? 1), w = Math.min(W - 2 * Math.round(W * 0.05), dispo * r), h = w / r;
  const y = Math.round(haut + (dispo - h) / 2), sousPhoto = Math.round(y + h + ecart);
  const deTitre = titre.length ? Math.min(...titre.map((l) => l.y)) : 0, deFin = fin.length ? Math.min(...fin.map((l) => l.y)) : 0;
  return {
    ...c,
    source: { ...c.source, doc: { ...c.source.doc, background: fond, layers: c.source.doc.layers.map((l) => (l.kind === "image" && l.assetId === a.id ? { ...l, x: Math.round((W - w) / 2), y, w: Math.round(w), h: Math.round(h), contactShadow: false } : l.id === "bg" ? ({ ...l, fill: fond } as typeof l) : l)) } },
    overlays: [...titre.map((l) => ({ ...l, y: sousPhoto + l.y - deTitre })), ...fin.map((l) => ({ ...l, y: sousPhoto + hTitre + l.y - deFin }))],
  };
}

/** Une photo plein cadre : les mots descendent au bas de la partie visible, sur un voile doux, pour laisser voir le produit. */
function motsEnBas(c: Clip, doc: VideoDocument): Clip {
  if (!c.overlays.length) return c;
  const { width: W, height: H, safe } = doc, bas = H - safe.bottom, ecart = Math.round(Math.min(W, H) * 0.02);
  const titre = c.overlays.filter((l) => !l.id.startsWith("closing-")), fin = c.overlays.filter((l) => l.id.startsWith("closing-"));
  const poser = (ls: typeof titre, fond: number) => { const y0 = Math.min(...ls.map((l) => l.y)), h = Math.max(...ls.map((l) => l.y + l.h)) - y0; return { ls: ls.map((l) => ({ ...l, y: Math.round(fond - h + l.y - y0) })), haut: fond - h - ecart }; };
  const f = fin.length ? poser(fin, bas) : { ls: fin, haut: bas }, t = titre.length ? poser(titre, f.haut) : { ls: titre, haut: f.haut };
  const y = Math.max(0, Math.round(t.haut - H * 0.12));
  const voile = rectLayer("voile-mots", C("Voile", "Veil"), "shape", { x: 0, y, w: W, h: H - y }, { type: "linear", angle: 90, stops: [{ offset: 0, color: "rgba(0,0,0,0)" }, { offset: 0.35, color: "rgba(0,0,0,0.5)" }, { offset: 1, color: "rgba(0,0,0,0.72)" }] });
  return { ...c, overlays: [voile, ...t.ls, ...f.ls] };
}

/** La marque et la phrase de fin : en blanc avec leur ombre ; sans phrase, la marque est seule, au milieu. */
function finLisible(c: Clip, doc: VideoDocument): Clip {
  const seule = !c.overlays.some((l) => l.id === "closing-line"), court = Math.min(doc.width, doc.height), cote = doc.safe.side;
  return {
    ...c,
    overlays: c.overlays.map((l) => {
      if (!l.id.startsWith("closing-")) return l;
      if (l.kind === "text") return { ...l, color: "#FFFFFF", shadow: { color: "rgba(0,0,0,0.65)", blur: Math.round(court * 0.02), x: 0, y: 2 }, ...(seule ? { x: cote, w: doc.width - cote * 2, align: "center" as const } : {}) };
      return seule ? { ...l, x: Math.round((doc.width - l.w) / 2) } : l;
    }),
  };
}

export const cleDuMontage = (d: DemandeMontage) => `montage:${crypto.createHash("sha256").update(JSON.stringify(d)).digest("hex").slice(0, 16)}`;

export async function runMontagePhotos(ctx: JobContext): Promise<{ videoAssetId: string; docKey: string }> {
  const { projectId, demande } = ctx.payload as { projectId: string; demande: DemandeMontage };
  const r = await monterLesImages(loadProject(projectId), ctx.job.user_id, demande, (x, m) => ctx.progress(x, m));
  ctx.progress(1, L("Votre vidéo est prête.", "Your video is ready."));
  return r;
}

/** Le montage lui-même, partagé par l'onglet Vidéos et par les publications : une seule façon de monter ses images. */
export async function monterLesImages(p: Project, userId: string, demande: DemandeMontage, avance: (x: number, message: string) => void = () => undefined): Promise<{ videoAssetId: string; docKey: string }> {
  const projectId = p.id;
  const { docMontageFini } = await import("./montage-fini");
  const doc = await docMontageFini(p, demande, imagesDuMontage(projectId, demande.images.map((x) => x.assetId)));
  const { renderVideoFile, saveRendered, saveVideoVersion } = await import("./store");
  const docKey = cleDuMontage(demande);
  avance(0.15, L("Montage de vos images…", "Editing your images…"));
  const ex = await renderVideoFile(projectId, doc, { onProgress: (x) => avance(0.15 + x * 0.75, L(`Montage ${Math.round(x * 100)} %`, `Editing ${Math.round(x * 100)}%`)) });
  const saved = await saveRendered(projectId, userId, docKey, doc, ex, { montage: { images: demande.images.map((x) => x.assetId), secondes: demande.secondes, musique: demande.musique } });
  saveVideoVersion(projectId, docKey, doc, { note: C("Montage gratuit de vos images", "Free edit of your images"), renderedAssetId: saved.videoId });
  return { videoAssetId: saved.videoId, docKey };
}
