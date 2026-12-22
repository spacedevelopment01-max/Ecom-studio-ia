/**
 * Le journal des faits qui changent : un nom, un prix de prestation, un prix de variante, une coordonnée, des horaires. Il ne garde que
 * l'ancienne et la nouvelle valeur, de quoi retrouver plus tard où l'ancienne est encore écrite (`syna-agent/partout.ts`).
 * Le prix d'une fiche a déjà le sien (`syna_price_changes`). Ce module ne connaît que la base : les fiches, la marque et les
 * coordonnées l'appellent au moment où elles s'enregistrent, quel que soit celui qui les change (le client ou SINA).
 */
import { all, id, now, run } from "./db";

export type SorteDeFait = "prix-variante" | "prix-prestation" | "nom-produit" | "nom-prestation" | "marque" | "email" | "telephone" | "adresse" | "horaires" | "phrase" | "zone";
export type FaitChange = { id: string; quoi: SorteDeFait | "prix-produit"; sujet: string; ancien: string; nouveau: string; changed_at: number };

/** Les montants d'un prix écrit librement (« 45 € », « dès 90 € », « 45 à 60 € »), en unités. */
export function montantsDe(texte: string | null | undefined): number[] {
  return [...String(texte ?? "").matchAll(/(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,](\d{1,2}))?/g)].map((m) => Number(`${m[1].replace(/\D/g, "")}.${(m[2] ?? "0").padEnd(2, "0")}`));
}

export function noterUnFait(projectId: string, quoi: SorteDeFait, sujet: string, ancien: string | null | undefined, nouveau: string | null | undefined): void {
  const a = (ancien ?? "").trim(), n = (nouveau ?? "").trim();
  if (a.length < 2 || !n || a === n) return;
  run("INSERT INTO faits_changes(id,project_id,quoi,sujet,ancien,nouveau,changed_at) VALUES(?,?,?,?,?,?,?)", id(), projectId, quoi, sujet.slice(0, 100), a.slice(0, 400), n.slice(0, 400), now());
}

/** La phrase d'une marque, la zone d'une entreprise : suivies seulement si elles font une vraie suite de mots (« Lyon » se lit partout, exprès). */
export const seSuitALaLettre = (t: string | null | undefined): boolean => (t ?? "").trim().split(/\s+/).length >= 3 && (t ?? "").trim().length >= 14;

/** Quatre mois : au-delà, un texte qui dit encore l'ancienne valeur ne se rattache plus à ce changement. */
const MEMOIRE_MS = 120 * 86_400_000;
export function faitsChanges(projectId: string): FaitChange[] {
  const depuis = now() - MEMOIRE_MS;
  return [
    ...all<FaitChange>("SELECT id,quoi,sujet,ancien,nouveau,changed_at FROM faits_changes WHERE project_id=? AND changed_at>=? AND ignore_le IS NULL ORDER BY changed_at DESC LIMIT 120", projectId, depuis),
    ...all<FaitChange>("SELECT product_id||':'||version AS id,'prix-produit' AS quoi,product_id AS sujet,CAST(previous AS TEXT) AS ancien,CAST(price AS TEXT) AS nouveau,changed_at FROM syna_price_changes WHERE project_id=? AND changed_at>=? AND ignore_le IS NULL ORDER BY changed_at DESC, version DESC LIMIT 120", projectId, depuis),
  ].sort((a, b) => b.changed_at - a.changed_at);
}

/** « Laisser comme ça » : ces changements ne sont plus proposés (ils restent au journal). */
export function laisserLesFaits(projectId: string, ids: string[]): void {
  for (const x of ids.slice(0, 80)) {
    run("UPDATE faits_changes SET ignore_le=? WHERE project_id=? AND id=?", now(), projectId, x);
    run("UPDATE syna_price_changes SET ignore_le=? WHERE project_id=? AND product_id||':'||version=?", now(), projectId, x);
  }
}
