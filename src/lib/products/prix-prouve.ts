/** La preuve d'un prix barré (règle des 30 jours, détail dans syna-agent/prix-anterieur.ts) : tout ce qui affiche ou envoie un prix passe par ici. */
import { json, one } from "../db";
import { remember } from "../projects";
import type { StudioProduct } from "./catalog";

export type PreuvePrix = { compareAt: number; plusBas: number; at: number; mots: string };
const KEY = "prix.preuves_30_jours";

const lire = (projectId: string): Record<string, PreuvePrix> => {
  const r = one<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='fact' AND key=?", projectId, KEY);
  return r ? json<Record<string, PreuvePrix>>(r.value, {}) : {};
};
export const preuvesDesPrix = lire;

export function noterPreuve(projectId: string, productId: string, p: PreuvePrix): void {
  remember(projectId, { kind: "fact", key: KEY, value: JSON.stringify({ ...lire(projectId), [productId]: p }), source: "client" });
}

export const comparaison = (p: Pick<StudioProduct, "data" | "variants">) => p.data.compareAt ?? p.variants.find((v) => v.compareAt != null)?.compareAt ?? null;

/**
 * Le produit tel qu'il peut s'afficher : avec une preuve du prix le plus bas des 30 jours pour SON prix de comparaison
 * actuel, le prix barré devient ce prix-là (le pourcentage se calcule dessus) ; sans preuve, aucun prix barré.
 */
export function avecPrixProuve<P extends Pick<StudioProduct, "id" | "data" | "variants">>(projectId: string, p: P, preuves = lire(projectId)): P {
  const cmp = comparaison(p);
  if (cmp == null) return p;
  const pr = preuves[p.id];
  const barre = pr && pr.compareAt === cmp ? pr.plusBas : null;
  return { ...p, data: { ...p.data, compareAt: p.data.compareAt == null ? null : barre }, variants: p.variants.map((v) => ({ ...v, compareAt: v.compareAt == null ? null : barre })) };
}

