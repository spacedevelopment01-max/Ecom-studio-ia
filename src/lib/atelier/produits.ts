/**
 * QUEL PRODUIT, AVEC QUELLE VRAIE PHOTO (23 décembre 2026). Vu à l'écran : une boutique de quatre produits, treize photos ; la carte
 * de prix de la scène s'acceptait, puis la création échouait (« il faut une photo de votre produit »). Deux causes : personne ne disait
 * lequel de ses produits montrer, et une photo envoyée à SINA ou au Catalogue n'est ni triée ni détourée, donc jamais prise.
 * Ici : les produits que l'atelier peut montrer, chacun avec sa photo, et ce qui manque, dit AVANT tout prix. Les phrases servent
 * à l'écran comme à SINA : ni « tu » ni « vous ».
 */
import { HttpError } from "../auth";
import { MAIN_PRODUCT, resolveSubject, subjectOptions } from "../creative-subject";
import { all } from "../db";
import { L } from "../i18n-server";
import { assetMeta, getAsset } from "../library";
import type { Project } from "../projects";
import { mentionsOneOf } from "../syna-agent/recalled-messages";
import { orderReferences } from "../syna-agent/visual-memory";
import { LOT_MAX } from "./gestes";
import { verificationDe } from "./verification-photos";

/** Les photos de produit que le client a données : dans la conversation, dans ses Fichiers, au Catalogue, ou reprises de sa boutique. */
const SES_PHOTOS = "project_id = ? AND deleted_at IS NULL AND kind = 'image' AND origin IN ('upload','site','import') AND role IN ('original','packshot','product','catalog-original','variant-original')";
type Photo = { id: string; url: string; thumbUrl: string | null };
/** Jamais une photo refusée à la vérification : une seule arrêtait tout le lot. */
const sesPhotos = (projectId: string, max: number) => all<{ id: string; thumb_key: string | null; meta: string | null }>(`SELECT id, thumb_key, meta FROM assets WHERE ${SES_PHOTOS} ORDER BY created_at LIMIT ?`, projectId, max * 2)
  .filter((r) => { try { return verificationDe(JSON.parse(r.meta || "{}"))?.etat !== "refusee"; } catch { return true; } }).slice(0, max);

/** Les photos de produit du client, les premières déposées d'abord. */
export const photosDuProduit = (projectId: string, max = 8): Photo[] => sesPhotos(projectId, max).map(vueDePhoto);
/** Une photo telle que l'écran la montre. */
export const vueDePhoto = (a: { id: string; thumb_key: string | null }): Photo => ({ id: a.id, url: `/api/files/${a.id}`, thumbUrl: a.thumb_key ? `/api/files/${a.id}?thumb=1` : null });

/** Les vraies photos d'un métier : importées par le client ou venues de son site, assez grandes, jamais une personne sans son accord écrit. */
export function photosDuMetier(projectId: string, max = 6): string[] {
  return all<{ id: string; meta: string | null }>(
    "SELECT id, meta FROM assets WHERE project_id = ? AND kind = 'image' AND deleted_at IS NULL AND status != 'rejected' AND origin IN ('upload','site') AND COALESCE(role,'original') IN ('original','lifestyle','scene','realisation','site','packshot') AND MIN(COALESCE(width,0), COALESCE(height,0)) >= 600 ORDER BY created_at DESC LIMIT 40", projectId)
    .filter((a) => { let m: Record<string, any> = {}; try { m = JSON.parse(a.meta || "{}"); } catch { /* photo sans fiche */ } return !m.logo && !((m.hasPerson === true || m.triage?.hasPerson === true) && m.peopleConsent !== true) && verificationDe(m)?.etat !== "refusee"; })
    .slice(0, max).map((a) => a.id);
}

/**
 * Les photos du lot « le même fond pour toutes mes photos » (au plus `LOT_MAX`) : celles de ses produits ; pour un métier, celles de son
 * travail et de son lieu (un salon de cinquante-sept photos y lisait « ajoutez d'abord vos photos »).
 */
export function photosDuCatalogue(p: Pick<Project, "id" | "business">): string[] {
  return p.business === "services" ? photosDuMetier(p.id, LOT_MAX) : sesPhotos(p.id, LOT_MAX).map((r) => r.id);
}

export type ProduitMontrable = { key: string; nom: string; photoId: string };

/** Une photo prête à servir de modèle : vérifiée, pas écartée, et sans personne connue sans son accord écrit. */
function utilisable(projectId: string, assetId: string): boolean {
  const a = getAsset(assetId), m = a ? assetMeta<{ hasPerson?: boolean; peopleConsent?: boolean; triage?: { hasPerson?: boolean; kind?: string } }>(a) : null;
  if (!m || m.triage?.kind === "text" || ((m.hasPerson === true || m.triage?.hasPerson === true) && m.peopleConsent !== true)) return false;
  return orderReferences(projectId, [assetId]).length > 0;
}

/**
 * Les produits qu'une création de l'atelier peut montrer, chacun avec sa photo : son détourage ou sa photo propre d'abord, sinon celle
 * de sa fiche. Une boutique d'un seul produit prend la photo du client telle quelle : la consigne ne reprend que le produit. Avec
 * plusieurs produits, une photo sans fiche ne dit pas lequel elle montre : elle ne sert pas.
 */
export function produitsMontrables(p: Project): ProduitMontrable[] {
  if (p.business === "services") return [];
  const sujets = subjectOptions(p);
  return sujets.flatMap((s) => {
    const seul = sujets.length === 1 ? photosDuProduit(p.id).map((x) => x.id) : [];
    const photoId = [s.referenceAssetId, ...seul].find((x): x is string => !!x && utilisable(p.id, x));
    return photoId ? [{ key: s.key, nom: s.name, photoId }] : [];
  });
}

/** Aucun produit n'a de photo : la phrase, et où l'ajouter (`ici` : dans l'atelier même ; `catalogue` : dans la fiche du produit). */
export function photoQuiManqueALAtelier(p: Project): { phrase: string; ou: "ici" | "catalogue" } | null {
  if (p.business === "services" || produitsMontrables(p).length) return null;
  return subjectOptions(p).length > 1
    ? { ou: "catalogue", phrase: L("Aucun produit n'a encore sa photo : elle s'ajoute dans sa fiche, au Catalogue. Images et vidéos partent du vrai produit, l'IA ne l'invente pas.", "No product has its photo yet: it's added on its page, in the Catalog. Images and videos start from the real product, the AI never invents it.") }
    : { ou: "ici", phrase: L("Il manque une photo du produit : images et vidéos partent du vrai produit, l'IA ne l'invente pas.", "A photo of the product is missing: images and videos start from the real product, the AI never invents it.") };
}

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/**
 * Le produit de CETTE demande : celui choisi à l'écran, sinon celui que ses mots nomment, sinon le seul qu'il vende. Rien de clair :
 * c'est demandé avant tout prix, et aucun autre produit ne prend sa place.
 */
export function produitDeLaDemande(p: Project, o: { produit?: string | null; mots?: string | null }): ProduitMontrable {
  const refus = (fr: string, en: string): never => { throw new HttpError(409, L(`${fr} Rien n'est lancé.`, `${en} Nothing was started.`), "atelier_produit"); };
  const montrables = produitsMontrables(p), sujets = subjectOptions(p);
  if (!montrables.length) throw new HttpError(409, photoQuiManqueALAtelier(p)?.phrase ?? L("Aucun produit à montrer dans ce projet.", "No product to show in this project."), "atelier_produit");
  const nommes = o.produit ? sujets.filter((s) => s.key === o.produit || plat(s.name) === plat(o.produit!)) : sujets.filter((s) => s.name.trim() && mentionsOneOf([s.name])(o.mots ?? ""));
  if (o.produit && !nommes.length) return refus("Ce produit n'est plus au Catalogue.", "This product is no longer in the Catalog.");
  const voulu = nommes.length === 1 ? nommes[0] : sujets.length === 1 ? sujets[0] : null;
  if (!voulu) return refus(`Quel produit montrer ? La demande doit le nommer : ${montrables.slice(0, 6).map((x) => x.nom).join(", ")}.`, `Which product should be shown? The request must name it: ${montrables.slice(0, 6).map((x) => x.nom).join(", ")}.`);
  return montrables.find((x) => x.key === voulu.key) ?? refus(`« ${voulu.name} » n'a pas encore sa photo : elle s'ajoute dans sa fiche, au Catalogue.`, `"${voulu.name}" doesn't have its photo yet: it's added on its page, in the Catalog.`);
}

/** Le projet vu à travers ce produit : l'image parle de lui, avec ses informations, jamais de celles d'un autre. */
export async function projetDuProduit(p: Project, key: string | null | undefined): Promise<Project> {
  if (!key || key === MAIN_PRODUCT) return p;
  const { projectForSubject } = await import("../social-v2/ai-post");
  return projectForSubject(p, resolveSubject(p, { kind: "product", key }));
}
