/**
 * Les prix que le client a vraiment posés dans son catalogue (fiches et variantes), en unités. Les contrôles de textes ne
 * connaissaient que la fiche produit d'origine et l'ancien catalogue : le vrai prix d'un produit de l'onglet Catalogue était
 * refusé dans une publication comme « prix non confirmé » (22 décembre 2026). Lecture seule de la base, sans autre module :
 * les contrôles s'en servent sans boucle d'imports. Un prix barré n'y est pas : il demande sa preuve (prix-anterieur.ts).
 */
import { all, json, one } from "../db";

const existe = (t: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", t);
export function prixDuCatalogue(projectId: string | null | undefined): number[] {
  if (!projectId || !existe("studio_products")) return [];
  const lignes = [
    ...all<{ data_json: string }>("SELECT data_json FROM studio_products WHERE project_id=? AND status<>'archived'", projectId),
    ...(existe("studio_variants") ? all<{ data_json: string }>("SELECT v.data_json FROM studio_variants v JOIN studio_products p ON p.id=v.product_id WHERE v.project_id=? AND p.status<>'archived'", projectId) : []),
  ];
  return [...new Set(lignes.map((r) => json<{ price?: number | null }>(r.data_json, {}).price).filter((x): x is number => typeof x === "number" && x > 0))].map((c) => c / 100);
}
