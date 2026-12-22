/**
 * LE PRIX BARRÉ AVEC SA PREUVE, au plus près du produit (22 décembre 2026) : tout ce qui sort du Studio (aperçu, export,
 * envoi en boutique) passe par `avecPrixProuve`. La règle et l'outil de SINA sont dans `syna-agent/prix-anterieur.ts`.
 */
import { json, one } from "../db";
import { remember } from "../projects";
import type { StudioProduct } from "./catalog";

export type PreuvePrix = { compareAt: number; plusBas: number; at: number; mots: string };
const KEY = "prix.preuves_30_jours";

export const preuvesDesPrix = (projectId: string): Record<string, PreuvePrix> => {
  const r = one<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='fact' AND key=?", projectId, KEY);
  return r ? json<Record<string, PreuvePrix>>(r.value, {}) : {};
};

export function noterPreuve(projectId: string, productId: string, p: PreuvePrix): void {
  remember(projectId, { kind: "fact", key: KEY, value: JSON.stringify({ ...preuvesDesPrix(projectId), [productId]: p }), source: "client" });
}

export const comparaison = (p: Pick<StudioProduct, "data" | "variants">) => p.data.compareAt ?? p.variants.find((v) => v.compareAt != null)?.compareAt ?? null;

/**
 * Le produit tel qu'il peut s'afficher : avec une preuve du prix le plus bas des 30 jours pour SON prix de comparaison
 * actuel, le prix barré devient ce prix-là (le pourcentage se calcule dessus) ; sans preuve, aucun prix barré.
 */
export function avecPrixProuve<P extends Pick<StudioProduct, "id" | "data" | "variants">>(projectId: string, p: P, preuves = preuvesDesPrix(projectId)): P {
  const cmp = comparaison(p);
  if (cmp == null) return p;
  const pr = preuves[p.id];
  // Déjà passé par ici (le prix barré est le prix prouvé) : il le reste.
  const barre = pr && (pr.compareAt === cmp || pr.plusBas === cmp) ? pr.plusBas : null;
  // Une version au même prix, ou plus chère, que le prix barré n'est pas en promotion : rien n'est barré pour elle.
  const utile = (prix: number | null) => (barre != null && prix != null && barre <= prix ? null : barre);
  return { ...p, data: { ...p.data, compareAt: p.data.compareAt == null ? null : utile(p.data.price) }, variants: p.variants.map((v) => ({ ...v, compareAt: v.compareAt == null ? null : utile(v.price ?? p.data.price) })) };
}
