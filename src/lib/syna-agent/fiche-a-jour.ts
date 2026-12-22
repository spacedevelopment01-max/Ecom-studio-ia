/**
 * SA FICHE SUIT CE QUI CHANGE (22 décembre 2026). Il disait « 690 € » au départ, puis il vend à 720 € : sa fiche de départ, relue par SINA à
 * chaque message et par ceux qui écrivent, gardait l'ancien prix. Ses mots restent les siens ; la valeur devient celle d'aujourd'hui, que le
 * changement vienne de SINA ou d'un onglet. Un refus ou un goût ne bouge jamais, un montant dont on doute non plus.
 */
import { all } from "../db";
import { faitsChanges } from "../faits-changes";
import { listProducts } from "../products/catalog";
import { loadProject } from "../projects";
import { genreOf, updateFiche } from "./fiche";
import { journeyOf, updateJourney } from "./journey";
import { faitActuel, regleDuFait } from "./partout";

export function mettreLaFicheAJour(projectId: string): void {
  const journal = faitsChanges(projectId);
  if (!journal.length) return;
  const fils = all<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=?", projectId).filter(({ id }) => (journeyOf(id).ficheLe ?? 0) < journal[0].changed_at);
  if (!fils.length) return;
  const p = loadProject(projectId), produits = listProducts(projectId);
  for (const { id } of fils) {
    const depuis = journeyOf(id).ficheLe ?? 0;
    const regles = journal.filter((c) => c.changed_at > depuis).reverse().flatMap((c) => { const f = faitActuel(p, produits, c); return f ? [regleDuFait(p, f, produits)] : []; });
    /** `tarif` : sa réponse à « tes prix » ne nomme pas toujours la prestation ; le montant suffit quand rien d'autre n'était à ce prix. */
    const suivre = (t: string, tarif = false) => regles.reduce((x, r) => (r.dans(x) && (!r.doute(x) || (tarif && r.unique)) ? r.appliquer(x).texte : x), t);
    updateFiche(id, (f) => {
      for (const n of f.notes) if (genreOf(n) === "fait") n.value = suivre(n.value);
      for (const x of f.faits ?? []) if (x.etat === "donne") { if (x.valeur) x.valeur = suivre(x.valeur); x.noms = x.noms?.map((n) => suivre(n)); }
    });
    updateJourney(id, (j) => {
      for (const [sujet, s] of Object.entries(j.start)) if (s?.status === "answered" && s.value) s.value = suivre(s.value, sujet === "price");
      j.ficheLe = journal[0].changed_at;
    });
  }
}
