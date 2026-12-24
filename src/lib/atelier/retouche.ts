/**
 * LES GESTES SIMPLES SUR UNE IMAGE, CÔTÉ SERVEUR (rapport 10, point 5) : changer le fond, retirer un objet (retouche de
 * la photo par l'outil choisi, une seule chose change), version story ou carrée (le cadre agrandi autour de la photo
 * intacte), et le lot « tout mon catalogue ». Une seule façon de faire : la retouche passe par le devis et l'accord de
 * la retouche native (`image-v2/native-edit-approval.ts`), le même que partout dans le Studio.
 *
 * Après la création, le contrôle gratuit du produit (`suivi/studio-photo.ts`) compare le produit au détourage
 * d'origine : un produit changé est marqué « produit modifié », l'image reste à valider et ne part pas vers la boutique.
 * Chaque création est inscrite dans « Mes créations ».
 */
import sharp from "sharp";
import { assetData, getAsset, saveAsset } from "../library";
import { json, run } from "../db";
import { L } from "../i18n-server";
import { UserFacingError, type JobContext } from "../jobs";
import { bflExpand, openaiScene } from "../ai/media-providers";
import { dimensionsDroites, ecartDeProportion } from "../image-v2/formats";
import { pngSansPerte } from "../media/signature-ia";
import { consigneGeste } from "./gestes";
import { coutDeLaTache, inscrireCreation } from "./journal";
import { mentionsPour } from "./mentions";
import type { GesteId } from "./outils";

export type GesteRetouche = Extract<GesteId, "fond" | "retirer" | "story" | "carre" | "lot">;
export const GESTES_RETOUCHE: GesteRetouche[] = ["fond", "retirer", "story", "carre", "lot"];
export const estCadre = (g: string | undefined): g is "story" | "carre" => g === "story" || g === "carre";

type Photo = { w: number; h: number };

/**
 * La taille demandée : un vrai 9:16 (1152 × 2048, celle que le Studio demande déjà pour ce format ; avant, 1024 × 1536 était
 * un 2:3, et les réseaux le coupaient) ; un carré aussi grand que la photo le permet, entre celui des publications (1088) et 1536.
 */
export function tailleCadre(cible: "9:16" | "1:1", photo: Photo): { w: number; h: number; size: string } {
  const c = Math.min(1536, Math.max(1088, Math.ceil(Math.max(photo.w, photo.h) / 16) * 16));
  const [w, h] = cible === "9:16" ? [1152, 2048] : [c, c];
  return { w, h, size: `${w}x${h}` };
}

/** Ce qui part à l'outil pour agrandir le cadre de cette photo : la même demande au devis et à l'envoi, en qualité haute (l'image, puis son masque). */
export function demandeDuCadre(geste: "story" | "carre", photo: Photo) {
  const cible = geste === "story" ? "9:16" as const : "1:1" as const;
  return { cible, prompt: consigneGeste(geste, ""), taille: tailleCadre(cible, photo).size, references: 2, quality: "high" as const };
}

/** La photo a déjà le format demandé : il n'y a rien à agrandir, donc rien à payer. */
export const dejaCeFormat = (geste: "story" | "carre", photo: Photo) => (geste === "story" ? ecartDeProportion(photo.w, photo.h, 9, 16) : ecartDeProportion(photo.w, photo.h, 1, 1)) < 0.02;

/**
 * La toile et son masque pour agrandir le cadre : la photo ENTIÈRE posée au centre du format visé, aussi grande que la toile
 * le permet dans les deux sens (jamais coupée, jamais plus grande que la toile), opaque là où est la photo (à garder),
 * transparente autour (à peindre).
 */
export async function toileAgrandie(image: Buffer, cible: "9:16" | "1:1"): Promise<{ composite: Buffer; masque: Buffer; place: { left: number; top: number; w: number; h: number } }> {
  const photo = await dimensionsDroites(image), t = tailleCadre(cible, photo);
  const k = Math.min(t.w / photo.w, t.h / photo.h);
  const w = Math.min(t.w, Math.max(1, Math.round(photo.w * k))), h = Math.min(t.h, Math.max(1, Math.round(photo.h * k)));
  const left = Math.floor((t.w - w) / 2), top = Math.floor((t.h - h) / 2);
  // Droite (orientation du téléphone appliquée) et sans transparence : un détourage part sur du blanc.
  const pose = await sharp(image, { failOn: "none" }).rotate().resize(w, h, { fit: "fill" }).flatten({ background: "#ffffff" }).png().toBuffer();
  const vide = { create: { width: t.w, height: t.h, channels: 4 as const, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  const composite = await sharp(vide).composite([{ input: pose, left, top }]).png().toBuffer();
  const plein = await sharp({ create: { width: w, height: h, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).png().toBuffer();
  const masque = await sharp(vide).composite([{ input: plein, left, top }]).png().toBuffer();
  return { composite, masque, place: { left, top, w, h } };
}

/** Agrandit le cadre d'une photo du projet (outil de la route acceptée : OpenAI par masque, ou Flux Agrandir). */
export async function agrandirCadre(ctx: JobContext, projectId: string, assetId: string, geste: "story" | "carre", route: { provider: string; model: string }, mode?: string): Promise<{ assetId: string; sourceAssetId: string }> {
  const src = getAsset(assetId);
  if (!src || src.project_id !== projectId || src.deleted_at || !/^image\//.test(src.mime)) throw new UserFacingError(L("Photo introuvable dans ce projet.", "Photo not found in this project."));
  const data = assetData(src), { cible, prompt, taille } = demandeDuCadre(geste, await dimensionsDroites(data));
  ctx.progress(0.2, L("Agrandissement du cadre autour de la photo…", "Extending the frame around your photo…"));
  const base = { userId: ctx.job.user_id, projectId, jobId: ctx.job.id, usageKey: `atelier-cadre:${ctx.job.id}` };
  let out: Buffer;
  if (route.provider === "bfl") out = await bflExpand(base, { image: data, cible, prompt });
  else {
    const toile = await toileAgrandie(data, cible);
    out = await openaiScene(base, { composite: toile.composite, productMask: toile.masque, prompt, size: taille, usage: "ad_visual", consigneEntiere: true });
  }
  return enregistrer(ctx, projectId, src, out, { geste, route, nom: geste === "story" ? "story" : "carre", mode });
}

/** Range l'image créée (versions liées à la photo d'origine), contrôle le produit, l'inscrit dans « Mes créations ». */
export async function enregistrer(ctx: JobContext, projectId: string, src: NonNullable<ReturnType<typeof getAsset>>, out: Buffer, o: { geste: GesteRetouche; route: { provider: string; model: string }; nom: string; mode?: string }) {
  const { fideliteLocale } = await import("../image-v2/deps");
  const fidelite = await fideliteLocale(assetData(src), out).catch(() => null);
  const modifie = fidelite ? !fidelite.fidele : false;
  // Image d'OpenAI déjà en PNG : gardée telle quelle, avec sa signature « fait par l'IA » (rien n'est composé).
  const png = await pngSansPerte(out);
  const a = await saveAsset({
    projectId, userId: ctx.job.user_id, data: png, name: `${(src.name || "photo").replace(/\.[a-z0-9]+$/i, "")}-${o.nom}.png`, mime: "image/png",
    role: src.role ?? "lifestyle", folderKey: "images.ads", origin: "generated", sourceAssetId: src.id, versionOf: src.version_of ?? src.id,
    status: "review",
    meta: { aiGenerated: true, atelier: { geste: o.geste, outil: `${o.route.provider}:${o.route.model}`, produitModifie: modifie, ecarts: fidelite?.ecarts ?? [] } },
  });
  inscrireCreation({ projectId, userId: ctx.job.user_id, assetId: a.id, sourceAssetId: src.id, geste: o.geste, mode: o.mode ?? "moi", kind: "image", provider: o.route.provider, model: o.route.model, costMicro: coutDeLaTache(ctx.job.id), status: modifie ? "produit_modifie" : "ok" });
  ctx.progress(1, modifie ? L("Image créée, mais le produit a changé : elle est gardée à part et ne part pas vers la boutique.", "Image created, but your product changed: I'm keeping it aside, it won't go to your shop.") : L("Image prête.", "Image ready."));
  return { assetId: a.id, sourceAssetId: src.id };
}

/** Inscrit une retouche faite par la retouche native (fond, retirer, lot) dans « Mes créations », avec son contrôle. */
export async function apresRetouche(ctx: JobContext, projectId: string, r: { assetId: string; sourceAssetId: string }, o: { geste: GesteRetouche; route: { provider: string; model: string }; mode?: string; /** Une personne a été demandée dans le nouveau fond (avec son accord) : la mention de la loi suit l'image. */ personneAjoutee?: boolean }) {
  const src = getAsset(r.sourceAssetId), made = getAsset(r.assetId);
  if (!src || !made) return;
  const { fideliteLocale } = await import("../image-v2/deps");
  const fidelite = o.geste === "retirer" ? null : await fideliteLocale(assetData(src), assetData(made)).catch(() => null);
  const modifie = fidelite ? !fidelite.fidele : false;
  const mentions = mentionsPour({ personneCreee: o.personneAjoutee });
  const meta = { ...json<Record<string, unknown>>(made.meta, {}), aiGenerated: true, ...(mentions.length ? { mentions } : {}), atelier: { geste: o.geste, outil: `${o.route.provider}:${o.route.model}`, produitModifie: modifie, ecarts: fidelite?.ecarts ?? [] } };
  run("UPDATE assets SET meta = ?, status = ? WHERE id = ?", JSON.stringify(meta), "review", made.id);
  inscrireCreation({ projectId, userId: ctx.job.user_id, assetId: made.id, sourceAssetId: src.id, geste: o.geste, mode: o.mode ?? "moi", kind: "image", provider: o.route.provider, model: o.route.model, costMicro: coutDeLaTache(ctx.job.id), status: modifie ? "produit_modifie" : "ok", mentions });
}
