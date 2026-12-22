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
import { C, L } from "../i18n-server";
import type { JobContext } from "../jobs";
import { getAsset, type Asset } from "../library";
import type { SongStyle } from "../media/song-styles";
import { loadProject, type Project } from "../projects";
import { packshotDoc } from "./doc";
import { avecMentionObligatoire } from "./ops";
import { buildSceneDoc, sceneTiming, type SceneAspect } from "./three-scenes";
import type { CameraMove, VideoDocument } from "./types";

export type DemandeMontage = { images: { assetId: string; titre?: string }[]; aspect: SceneAspect; secondes: number; musique: SongStyle | null; fin?: string };

const MOUVEMENTS: CameraMove[] = ["push_in", "pan_right", "pull_out", "pan_left"];

/** Les images choisies, vérifiées : à lui, présentes, ni écartées ni mises de côté. */
export function imagesDuMontage(projectId: string, ids: string[]): Asset[] {
  if (new Set(ids).size !== ids.length) throw new HttpError(400, L("La même image est choisie deux fois : gardez-la une seule fois.", "The same image is picked twice: keep it only once."));
  return ids.map((id) => {
    const a = getAsset(id);
    if (!a || a.project_id !== projectId || a.deleted_at || a.kind !== "image") throw new HttpError(404, L("Une des images choisies n'est plus là : choisissez-la à nouveau.", "One of the chosen images is gone: pick it again."));
    if (a.status === "rejected" || deCote(json<Record<string, unknown>>(a.meta, {}))) throw new HttpError(409, L(`« ${a.name} » est écartée : remettez-la d'abord, ou choisissez-en une autre.`, `“${a.name}” is set aside: put it back first, or pick another one.`));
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
  const plan = { scenes: images.map((_, k) => ({ still: `image ${k + 1}`, motion: MOUVEMENTS[k % MOUVEMENTS.length], title: d.images[k].titre?.trim() ?? "", place: "lower" as const })), line: d.fin?.trim() ?? "", cta: "" };
  const doc = buildSceneDoc(p, images.map((a) => ({ assetId: a.id, durationS: timing.showS, generated: false })), plan as never, d.aspect, "post", timing, !!d.musique);
  const pal = palette(p), typo = brandTypo(p);
  doc.clips = doc.clips.map((c, k) => {
    const a = images[k], camera = MOUVEMENTS[k % MOUVEMENTS.length];
    const personne = mentionsDe(json(a.meta, {})).includes("images_virtuelles");
    return {
      ...c,
      label: C(`Image ${k + 1}`, `Image ${k + 1}`),
      source: remplitLeCadre(a, doc.width, doc.height)
        ? { kind: "image" as const, assetId: a.id, motion: camera, crop: null }
        : { kind: "doc" as const, doc: photoEntiere(packshotDoc({ w: doc.width, h: doc.height, safe: doc.safe, pal, typo, brand: p.brand?.name ?? "", cutoutId: a.id }), a), animate: "fade" as const, camera: "push_in" as const },
      transitionIn: k === 0 ? { kind: "cut" as const, durationS: 0 } : { kind: k % 2 ? ("fade" as const) : ("slide" as const), durationS: 0.5 },
      ...(personne ? { personneCreee: true } : {}),
    };
  });
  if (d.musique && doc.audio.music?.source === "synth") doc.audio.music = { ...doc.audio.music, style: d.musique };
  return avecMentionObligatoire(doc);
}

/** La photo entière, aussi grande que possible au-dessus du titre ; seule une image sans fond garde une ombre au sol. */
function photoEntiere(doc: ReturnType<typeof packshotDoc>, a: Asset): ReturnType<typeof packshotDoc> {
  const marge = Math.round(doc.width * 0.07), haut = Math.round(doc.height * 0.13), dispo = Math.round(doc.height * 0.5);
  const r = (a.width ?? 1) / (a.height ?? 1), w = Math.min(doc.width - marge * 2, dispo * r), h = w / r;
  return { ...doc, layers: doc.layers.map((l) => (l.kind === "image" && l.assetId === a.id ? { ...l, x: Math.round((doc.width - w) / 2), y: Math.round(haut + (dispo - h) / 2), w: Math.round(w), h: Math.round(h), contactShadow: a.role === "cutout" } : l)) };
}

export const cleDuMontage = (d: DemandeMontage) => `montage:${crypto.createHash("sha256").update(JSON.stringify(d)).digest("hex").slice(0, 16)}`;

export async function runMontagePhotos(ctx: JobContext): Promise<{ videoAssetId: string; docKey: string }> {
  const { projectId, demande } = ctx.payload as { projectId: string; demande: DemandeMontage };
  const p = loadProject(projectId);
  const doc = docMontage(p, demande, imagesDuMontage(projectId, demande.images.map((x) => x.assetId)));
  const { renderVideoFile, saveRendered, saveVideoVersion } = await import("./store");
  const docKey = cleDuMontage(demande);
  ctx.progress(0.15, L("Montage de vos images…", "Editing your images…"));
  const ex = await renderVideoFile(projectId, doc, { onProgress: (x) => ctx.progress(0.15 + x * 0.75, L(`Montage ${Math.round(x * 100)} %`, `Editing ${Math.round(x * 100)}%`)) });
  const saved = await saveRendered(projectId, ctx.job.user_id, docKey, doc, ex, { montage: { images: demande.images.map((x) => x.assetId), secondes: demande.secondes, musique: demande.musique } });
  saveVideoVersion(projectId, docKey, doc, { note: C("Montage gratuit de vos images", "Free edit of your images"), renderedAssetId: saved.videoId });
  ctx.progress(1, L("Votre vidéo est prête.", "Your video is ready."));
  return { videoAssetId: saved.videoId, docKey };
}
