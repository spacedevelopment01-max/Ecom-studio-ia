/**
 * UN SEUL CATALOGUE (22 décembre 2026). Le Studio gardait deux listes de produits : la vraie, que le client tient dans « Catalogue »
 * et que montre son site, et une ancienne, écrite à la création du projet. Les publications, les articles, les publicités et la
 * stratégie lisaient l'ancienne : un produit ajouté n'y existait pas, un prix changé restait à l'ancien, un produit retiré se
 * vendait encore dans un texte. Tous lisent maintenant les vraies fiches ; l'ancienne liste ne sert qu'à ce qui n'a pas de fiche.
 *
 * Le produit principal du projet n'y est pas répété (il a sa place à part, `project.product`) : `principal` dit seulement qu'il a
 * sa fiche. Les repères d'avant (`product:catalog:<clé>`) sont gardés : une publication déjà écrite retrouve son produit.
 */
import { all, one } from "../db";
import type { CatalogItem, ProductProfile } from "../project-types";
import { enTexte } from "./texte-description";

/** Au plus, comme avant : ces produits entrent dans les consignes d'écriture. */
export const PRODUITS_LUS = 40;
const DESCRIPTION_LUE = 1500, REPERE = "product:catalog:";
type Fiche = { id: string; status: string; cible: string | null; titre: string | null; prix: number | null; barre: number | null; rayon: string | null; genre: string | null; texte: string | null; photo: string | null };

let table = false;
const memoire = new Map<string, { etat: string; fiches: Fiche[] }>();
/** Les fiches du projet, en ne relisant que ce qui a changé (`loadProject` est appelé partout). */
export function fichesDuCatalogue(projectId: string): Fiche[] {
  if (!table && !(table = !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='studio_products'"))) return [];
  // Les places comptent aussi : l'ordre qu'il vient de changer dans « Catalogue » restait l'ancien partout ailleurs.
  const e = one<{ n: number; v: number; u: number; p: string }>("SELECT COUNT(*) n, COALESCE(SUM(version),0) v, COALESCE(MAX(updated_at),0) u, COALESCE(GROUP_CONCAT(position),'') p FROM studio_products WHERE project_id=?", projectId)!;
  if (!e.n) { memoire.delete(projectId); return []; }
  const etat = `${e.n}:${e.v}:${e.u}:${e.p}`, deja = memoire.get(projectId);
  if (deja?.etat === etat) return deja.fiches;
  const fiches = all<Fiche>(`SELECT id, status, json_extract(data_json,'$.contentTarget') cible, json_extract(data_json,'$.title') titre, json_extract(data_json,'$.price') prix, json_extract(data_json,'$.compareAt') barre,
    json_extract(data_json,'$.categories[0]') rayon, json_extract(data_json,'$.productType') genre, substr(json_extract(data_json,'$.description_html'),1,6000) texte, json_extract(data_json,'$.images[0].assetId') photo
    FROM studio_products WHERE project_id=? ORDER BY position, created_at`, projectId);
  if (memoire.size > 400) memoire.clear();
  memoire.set(projectId, { etat, fiches });
  return fiches;
}

const plat = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/** La clé d'une fiche dans l'ancienne liste : son repère, sinon le même nom ; sinon elle garde son propre identifiant. */
const cleDe = (f: Fiche, ancienne: CatalogItem[]) => (f.cible?.startsWith(REPERE) ? f.cible.slice(REPERE.length) : ancienne.find((x) => x.key === f.id || plat(x.name) === plat(f.titre))?.key ?? f.id);
const estLePrincipal = (f: Fiche, produit: Pick<ProductProfile, "name">) => f.cible === "product:main" || (!!plat(produit.name) && plat(f.titre) === plat(produit.name));
/** La photo de la fiche du produit principal, quand il en a une (il n'est pas répété dans `catalog`). */
export const photoDuPrincipal = (projectId: string, produit: Pick<ProductProfile, "name">): string | null => fichesDuCatalogue(projectId).find((f) => f.status === "active" && estLePrincipal(f, produit))?.photo ?? null;

export function catalogueDuProjet(projectId: string, ancienne: CatalogItem[], produit: Pick<ProductProfile, "name">): { catalog: CatalogItem[]; principal: boolean } {
  const fiches = fichesDuCatalogue(projectId);
  if (!fiches.length) return { catalog: ancienne, principal: false };
  const connues = new Set<string>(), vraies: CatalogItem[] = [];
  let principal = false;
  for (const f of fiches) {
    const key = cleDe(f, ancienne), avant = ancienne.find((x) => x.key === key);
    connues.add(key);
    // Un brouillon ou un produit retiré ne se vend pas : aucun texte n'en parle.
    if (f.status !== "active" || !f.titre?.trim()) continue;
    if (estLePrincipal(f, produit)) { principal = true; continue; }
    vraies.push({
      ...(avant?.source ? { source: avant.source } : {}),
      key, name: f.titre, contentAliases: [...new Set([...(avant?.contentAliases ?? []), ...(avant ? [avant.name] : []), f.titre])],
      category: (f.rayon || f.genre || avant?.category || "").trim(), price: f.prix, compareAt: f.barre,
      description: enTexte(f.texte ?? "").slice(0, DESCRIPTION_LUE), features: avant?.features ?? [], originalAssetId: f.photo ?? avant?.originalAssetId ?? null,
    });
  }
  // Repris d'un ancien site et pas encore en fiche : gardé tel quel, jamais perdu.
  return { catalog: [...vraies, ...ancienne.filter((x) => !connues.has(x.key))].slice(0, PRODUITS_LUS), principal };
}

/** La fiche derrière une clé du catalogue : ce que l'on change ici se change au même endroit que dans « Catalogue ». */
export const ficheDeLaCle = (projectId: string, key: string, ancienne: CatalogItem[]): string | null => fichesDuCatalogue(projectId).find((f) => f.status !== "archived" && cleDe(f, ancienne) === key)?.id ?? null;
