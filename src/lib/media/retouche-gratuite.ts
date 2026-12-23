/**
 * LES RETOUCHES GRATUITES D'UNE IMAGE : recadrer, préparer pour le papier, retirer le fond. Tout se fait sur place (aucun appel à l'IA payante,
 * aucun service extérieur). L'image de départ n'est jamais touchée : la retouche est une nouvelle image, rangée à côté.
 */
import sharp from "sharp";
import { HttpError, type User } from "../auth";
import { rgbToHex } from "../color";
import { json, run } from "../db";
import { L, uiLang } from "../i18n-server";
import { assezFine, FORMATS, pointsQuIlFaut, type FormatId } from "../imprimes/formats";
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

// ---------------------------------------------------------------- pour le papier (23 décembre 2026, engagement 8)
/** Remplaçable par les essais (aucun modèle chargé). */
export const sujetDeps: { trouver?: (photo: Buffer) => Promise<{ bbox: Cadre; sourceW: number; sourceH: number }> } = {};
let tour: Promise<unknown> = Promise.resolve();
/** La place du sujet sur la photo (de 0 à 1), trouvée sur place par le détourage du Studio et gardée avec elle. null : rien de net ne s'en détache. */
export async function placeDuSujet(a: Asset): Promise<Cadre | null> {
  const connue = json<{ sujet?: Cadre }>(getAsset(a.id)?.meta ?? a.meta, {}).sujet;
  if (connue) return connue;
  const petite = await sharp(assetData(a), { failOn: "none" }).rotate().resize(900, 900, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  // Une photo à la fois : le détourage prend un gigaoctet le temps de regarder.
  const suivant = tour.then(async () => (sujetDeps.trouver ?? (await import("./cutout")).cutoutProduct)(petite));
  tour = suivant.catch(() => undefined);
  const r = await suivant.catch(() => null);
  if (!r) return null;
  const c = { x: r.bbox.x / r.sourceW, y: r.bbox.y / r.sourceH, w: r.bbox.w / r.sourceW, h: r.bbox.h / r.sourceH };
  run("UPDATE assets SET meta=json_set(COALESCE(meta,'{}'),'$.sujet',json(?)) WHERE id=?", JSON.stringify(c), a.id);
  return c;
}
export type FormatImprime = Exclude<FormatId, "grande">;
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), JEU = 0.004;
/**
 * Le cadre d'une affiche ou d'une affichette d'étal autour du produit ENTIER. Il ne tient pas dans la photo ? Sur un fond uni, la photo garde toute
 * sa largeur (ou sa hauteur) et le fond est prolongé ; ailleurs, null : le produit serait coupé, et ça ne se fait pas.
 */
export function cadreAutour(W: number, H: number, sujet: Cadre | null, forme: number, uni: boolean): { cadre: Cadre; prolonge: boolean } | null {
  const r = W / H, w = Math.min(1, forme / r), h = Math.min(1, r / forme), s = sujet ?? { x: 0.5, y: 0.5, w: 0, h: 0 }, poser = (d: number, l: number, t: number) => entre(d + l / 2 - t / 2, Math.min(0, 1 - t), Math.max(0, 1 - t));
  if (s.w <= w + JEU && s.h <= h + JEU) return { cadre: { x: entre(poser(s.x, s.w, w), Math.max(0, s.x + s.w - w), Math.min(1 - w, s.x)), y: entre(poser(s.y, s.h, h), Math.max(0, s.y + s.h - h), Math.min(1 - h, s.y)), w, h }, prolonge: false };
  const haut = s.w > w + JEU, [debut, long] = haut ? [s.y, s.h] : [s.x, s.w];
  // Un produit qui touche déjà le bord à prolonger ferait une traînée de sa couleur.
  if (!uni || debut < 0.035 || debut + long > 0.965) return null;
  const c = haut ? { x: 0, w: 1, h: r / forme, y: 0 } : { y: 0, h: 1, w: forme / r, x: 0 };
  return { cadre: haut ? { ...c, y: poser(s.y, s.h, c.h) } : { ...c, x: poser(s.x, s.w, c.w) }, prolonge: true };
}
export type PourImprimer = { cadre: Cadre; prolonge: boolean; sujet: Cadre | null; /** Fond uni : la place du produit est sûre ; ailleurs, elle se vérifie à l'œil. */ uni: boolean; /** La couleur du bord, pour montrer le fond prolongé avant de le faire. */ fond: string; points: { l: number; h: number }; refus: string | null } | { cadre: null; refus: string };
const dizaines = (n: number) => (Math.ceil(n / 10) * 10).toLocaleString(uiLang() === "en" ? "en-GB" : "fr-FR");
/** Ce que devient cette photo sur une affiche ou sur l'étal, et ce qui l'empêche. */
export async function pourImprimer(projectId: string, assetId: string, format: FormatImprime): Promise<PourImprimer> {
  const src = imageARetoucher(projectId, assetId), f = FORMATS[format], photo = await sharp(assetData(src), { failOn: "none" }).rotate().toBuffer({ resolveWithObject: true }), { width: W, height: H } = photo.info;
  const sujet = await placeDuSujet(src), { measureBackground } = await import("./cutout-quality"), uni = await measureBackground(photo.data), c = cadreAutour(W, H, sujet, f.l / f.h, uni.plain), nom = L(format === "affiche" ? "une affiche" : "une affichette d'étal", format === "affiche" ? "a poster" : "a stall sign");
  if (!c) return { cadre: null, refus: L(`Votre produit est plus ${f.l > f.h ? "haut" : "large"} que ce format : il serait coupé. ${format === "affiche" ? "Dans vos imprimés, l'affiche « Grande photo » garde cette photo en large. Sinon, prenez le format pour l'étal, " : "Prenez l'affiche, "}une photo prise d'un peu plus loin, ou sur un fond uni.`, `Your product is ${f.l > f.h ? "taller" : "wider"} than this format: it would be cut. ${format === "affiche" ? "In your print materials, the “Large photo” poster keeps this photo wide. Otherwise, use the stall format, " : "Use the poster format, "}a photo taken from a little further away, or one on a plain background.`) };
  const points = { l: Math.round(c.cadre.w * W), h: Math.round(c.cadre.h * H) }, faut = pointsQuIlFaut(f, f.fin);
  return { ...c, sujet, uni: uni.plain, fond: rgbToHex(uni.color), points, refus: assezFine(points, f) ? null : L(`Cette photo est trop petite pour ${nom} : imprimée, elle serait floue. Dans ce cadre elle fait ${points.l} × ${points.h} points, il en faut ${dizaines(faut.l)} × ${dizaines(faut.h)}. Reprenez-la avec votre téléphone, ou envoyez le fichier d'origine.`, `This photo is too small for ${nom}: it would print blurry. In this frame it is ${points.l} × ${points.h} pixels and needs ${dizaines(faut.l)} × ${dizaines(faut.h)}. Take it again with your phone, or send the original file.`) };
}
/** La photo au format du papier, produit entier. `coin` : là où il a glissé le cadre ; une place qui couperait le produit est refusée. */
export async function recadrerPourImprimer(user: Pick<User, "id">, projectId: string, assetId: string, format: FormatImprime, coin?: { x: number; y: number }): Promise<Asset> {
  const p = await pourImprimer(projectId, assetId, format), src = imageARetoucher(projectId, assetId);
  if (!p.cadre || p.refus) throw new HttpError(409, p.refus!, "impression_impossible");
  const c = { ...p.cadre, ...(coin ? { x: entre(coin.x, Math.min(0, 1 - p.cadre.w), Math.max(0, 1 - p.cadre.w)), y: entre(coin.y, Math.min(0, 1 - p.cadre.h), Math.max(0, 1 - p.cadre.h)) } : {}) }, s = p.sujet;
  if (s && (s.x < c.x - JEU * 2 || s.y < c.y - JEU * 2 || s.x + s.w > c.x + c.w + JEU * 2 || s.y + s.h > c.y + c.h + JEU * 2)) throw new HttpError(400, L("À cette place, votre produit serait coupé. Ramenez-le dans le cadre.", "In this position your product would be cut. Bring it back inside the frame."), "produit_coupe");
  const { data, info: { width: W, height: H } } = await sharp(assetData(src), { failOn: "none" }).rotate().toBuffer({ resolveWithObject: true });
  if (c.w >= 1 - JEU && c.h >= 1 - JEU && !p.prolonge) return src;
  const g = Math.round(c.x * W), t = Math.round(c.y * H), { l, h } = p.points, png = src.mime === "image/png" || src.mime === "image/webp";
  let photo: Buffer;
  if (!p.prolonge) photo = await sharp(data).extract({ left: Math.min(g, W - 1), top: Math.min(t, H - 1), width: Math.min(l, W - g), height: Math.min(h, H - t) }).png().toBuffer();
  else {
    // Le fond continue depuis le bord de la photo : une bande du bord, lissée puis étirée, sans reprendre un seul point du produit.
    const vertical = c.h > 1, manque = vertical ? { top: Math.max(0, -t), bottom: Math.max(0, h - H + t) } : { left: Math.max(0, -g), right: Math.max(0, l - W + g) }, sorties = Object.entries(manque) as [("top" | "bottom" | "left" | "right"), number][];
    const bandes = await Promise.all(sorties.filter(([, n]) => n > 0).map(async ([cote, n]) => {
      const e = Math.max(4, Math.round((vertical ? H : W) * 0.03)), bord = await sharp(data).flatten({ background: "#ffffff" }).extract(vertical ? { left: 0, top: cote === "top" ? 0 : H - e, width: W, height: e } : { left: cote === "left" ? 0 : W - e, top: 0, width: e, height: H }).toBuffer();
      const fil = await sharp(await sharp(bord).resize(vertical ? W : 1, vertical ? 1 : H, { fit: "fill" }).toBuffer()).blur(Math.max(8, (vertical ? W : H) / 30)).toBuffer();
      // Elle recouvre un peu la photo en s'effaçant, là où il n'y a que du fond ; un grain très fin évite les bandes que l'impression ferait ressortir.
      const l2 = vertical ? W : n + e, h2 = vertical ? n + e : H, versLaPhoto = cote === "top" ? "x1='0' y1='0' x2='0' y2='1'" : cote === "bottom" ? "x1='0' y1='1' x2='0' y2='0'" : cote === "left" ? "x1='0' y1='0' x2='1' y2='0'" : "x1='1' y1='0' x2='0' y2='0'";
      const grain = await sharp({ create: { width: l2, height: h2, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 5 } } }).png().toBuffer(), masque = Buffer.from(`<svg xmlns='http://www.w3.org/2000/svg' width='${l2}' height='${h2}'><defs><linearGradient id='g' ${versLaPhoto}><stop offset='${n / (n + e)}' stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></linearGradient></defs><rect width='${l2}' height='${h2}' fill='url(#g)'/></svg>`);
      const pleine = await sharp(await sharp(fil).resize(l2, h2, { fit: "fill" }).png().toBuffer()).composite([{ input: grain, blend: "overlay" }]).removeAlpha().png().toBuffer();
      return { input: await sharp(pleine).ensureAlpha().composite([{ input: masque, blend: "dest-in" }]).png().toBuffer(), left: cote === "right" ? (manque.left ?? 0) + W - e : 0, top: cote === "bottom" ? (manque.top ?? 0) + H - e : 0 };
    }));
    photo = await sharp(await sharp(data).flatten({ background: "#ffffff" }).extend({ top: 0, bottom: 0, left: 0, right: 0, ...manque, background: "#ffffff" }).png().toBuffer()).composite(bandes).png().toBuffer();
  }
  const sortie = png ? photo : await sharp(photo).jpeg({ quality: 95 }).toBuffer(), place = s && { x: (s.x - c.x) / c.w, y: (s.y - c.y) / c.h, w: s.w / c.w, h: s.h / c.h };
  return saveAsset({ projectId, userId: user.id, data: sortie, name: `${base(src.name)}-${format === "affiche" ? "affiche" : "etal"}.${png ? "png" : "jpg"}`, mime: png ? "image/png" : "image/jpeg", role: roleRecadre(src.role), folderId: src.folder_id, origin: "generated", sourceAssetId: src.id, status: "ready", meta: { ...metaDeLaRetouche(src, "recadrage"), impression: format, ...(place ? { sujet: place } : {}) } });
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
