/**
 * LES RETOUCHES GRATUITES D'UNE IMAGE : recadrer, retirer le fond. Tout se fait sur place (aucun appel à l'IA payante,
 * aucun service extérieur). L'image de départ n'est jamais touchée : la retouche est une nouvelle image, rangée à côté.
 */
import sharp from "sharp";
import { HttpError, type User } from "../auth";
import { json } from "../db";
import { L } from "../i18n-server";
import { UserFacingError, type JobContext } from "../jobs";
import { assetData, getAsset, saveAsset, type Asset } from "../library";
import { assurerPhotoVerifiee, deCote } from "../atelier/verification-photos";

export type Cadre = { x: number; y: number; w: number; h: number };
/** Sous cette taille, une image recadrée serait floue partout où elle sert. */
export const COTE_MINIMUM = 200;

/** Ce que la retouche garde de l'image de départ : d'où elle vient, ses mentions obligatoires, sa licence. */
export function metaDeLaRetouche(src: Pick<Asset, "id" | "meta" | "origin">, geste: "recadrage" | "detourage"): Record<string, unknown> {
  const m = json<Record<string, unknown>>(src.meta, {});
  const garde: Record<string, unknown> = {};
  for (const k of ["mentions", "aiGenerated", "stock", "personneCreee"]) if (m[k] !== undefined) garde[k] = m[k];
  const deVous = ["upload", "site", "link"].includes(src.origin) || (m.retouche as { deVous?: boolean } | undefined)?.deVous === true;
  return { ...garde, retouche: { geste, de: src.id, deVous } };
}

/** Une photo du client gardée de côté est d'abord revérifiée (gratuit) : vérifiée, elle sert ; sinon la phrase claire est dite. */
export async function verifierAvantDeServir(projectId: string, ids: string[]): Promise<void> {
  for (const id of ids) if (getAsset(id)?.project_id === projectId) await assurerPhotoVerifiee(id);
}

export function imageARetoucher(projectId: string, assetId: string): Asset {
  const a = getAsset(assetId);
  if (!a || a.project_id !== projectId || a.deleted_at || a.kind !== "image") throw new HttpError(404, L("Image introuvable.", "Image not found."));
  if (deCote(json<Record<string, unknown>>(a.meta, {}))) throw new HttpError(409, L("Cette image est mise de côté tant qu'elle n'est pas vérifiée.", "This image is set aside until it is checked."));
  return a;
}

/** Une photo de produit recadrée devient une « vue de détail » : la photo d'origine reste la photo du produit. */
const roleRecadre = (role: string | null) => (role === "original" ? "detail" : (role ?? "lifestyle"));
const base = (name: string) => (name || "image").replace(/\.[a-z0-9]+$/i, "").slice(0, 120);

/** Recadre l'image sur la partie choisie (de 0 à 1 dans chaque sens). Le format du fichier reste le même. */
export async function recadrerImage(user: Pick<User, "id">, projectId: string, assetId: string, c: Cadre): Promise<Asset> {
  const src = imageARetoucher(projectId, assetId);
  // L'image est d'abord remise à l'endroit : le client recadre ce qu'il voit.
  const droite = await sharp(assetData(src), { failOn: "none" }).rotate().toBuffer({ resolveWithObject: true });
  const W = droite.info.width, H = droite.info.height;
  const left = Math.max(0, Math.min(W - 1, Math.round(c.x * W))), top = Math.max(0, Math.min(H - 1, Math.round(c.y * H)));
  const width = Math.min(W - left, Math.round(c.w * W)), height = Math.min(H - top, Math.round(c.h * H));
  if (width < COTE_MINIMUM || height < COTE_MINIMUM) throw new HttpError(400, L(`Cette partie est trop petite (${width} × ${height} points) : l'image serait floue. Agrandissez le cadre.`, `This part is too small (${width} × ${height} pixels): the image would be blurry. Enlarge the frame.`));
  if (left === 0 && top === 0 && width === W && height === H) throw new HttpError(400, L("Le cadre couvre toute l'image : déplacez-le ou réduisez-le d'abord.", "The frame covers the whole image: move it or make it smaller first."));
  const coupe = sharp(droite.data).extract({ left, top, width, height });
  const png = src.mime === "image/png" || src.mime === "image/webp";
  const data = png ? await coupe.png().toBuffer() : await coupe.jpeg({ quality: 93 }).toBuffer();
  return saveAsset({ projectId, userId: user.id, data, name: `${base(src.name)}-recadree.${png ? "png" : "jpg"}`, mime: png ? "image/png" : "image/jpeg", role: roleRecadre(src.role), folderId: src.folder_id, origin: "generated", sourceAssetId: src.id, status: "ready", meta: metaDeLaRetouche(src, "recadrage") });
}

/** Tâche de fond : le fond est retiré sur place ; si ce n'est pas propre, rien n'est enregistré et la raison est dite. */
export async function runDetourerImage(ctx: JobContext): Promise<{ assetId: string }> {
  const { projectId, assetId } = ctx.payload as { projectId: string; assetId: string };
  const src = imageARetoucher(projectId, assetId);
  ctx.progress(0.2, L("Retrait du fond…", "Removing the background…"));
  const { cutoutPhoto } = await import("../syna-agent/custom-theme/cutout-photo");
  const r = await cutoutPhoto(assetData(src));
  if (!r.cut) throw new UserFacingError(L("Le fond n'a pas pu être retiré proprement : le sujet se confond avec lui. Essayez une photo nette, sur un fond uni. Votre image est intacte.", "The background couldn't be removed cleanly: the subject blends into it. Try a sharp photo on a plain background. Your image is untouched."));
  const a = await saveAsset({ projectId, userId: ctx.job.user_id, data: r.data, name: `${base(src.name)}-sans-fond.png`, mime: "image/png", role: "cutout", folderId: src.folder_id, origin: "generated", sourceAssetId: src.id, status: "review", meta: metaDeLaRetouche(src, "detourage") });
  ctx.progress(1, L("Image sans fond prête.", "Background removed."));
  return { assetId: a.id };
}
