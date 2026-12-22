/**
 * PENDANT QUE SINA CRÉE LE PROJET (22 décembre 2026 : « je veux que chaque onglet dans le studio doit fonctionner »). Le Studio reste ouvert :
 * le client peut déjà ajouter ses produits, ses photos, ses clients, écrire une publication. Avant (#492, 6 novembre 2026), tout était fermé
 * jusqu'au bout du parcours, et chaque bouton répondait « demande à SINA ». Un seul cas attend encore : ce qu'elle est en train de
 * fabriquer à l'instant (sa marque, son site), que deux mains changeraient en même temps. Elle relit le projet à chaque message.
 */
import { HttpError } from "../auth";
import { all, json, one } from "../db";
import { L } from "../i18n-server";
import { accessScope } from "../access-scope";
import { currentStep, horsDuChemin, journeyOf, stepAvailable, type Journey } from "./journey";

export function journeyOfProject(projectId: string): Journey | null {
  const rows = all<{ id: string; state_json: string | null }>("SELECT id, state_json FROM agent_conversations WHERE project_id=?", projectId);
  const row = rows.find((r) => json<any>(r.state_json ?? "{}", {}).parcours);
  return row ? journeyOf(row.id) : null;
}

/**
 * SINA crée-t-elle encore ce projet, étape par étape, jusqu'à son site ? L'écran lui donne alors la grande place sur le tableau de bord.
 * Après le site, le parcours continue au quotidien, à son rythme à lui : ce n'est plus un chantier. Un projet existant n'en est jamais un.
 */
export function underConstruction(projectId: string): boolean {
  const j = journeyOfProject(projectId);
  if (!j || horsDuChemin(j)) return false;
  const cur = currentStep(j);
  return cur <= DERNIERE_ETAPE_DE_CREATION && stepAvailable(j, cur);
}
/** Le site validé : la mise en ligne, les publications et le suivi viennent après, quand il veut. */
const DERNIERE_ETAPE_DE_CREATION = 6;

/** Ce que SINA fabrique, et les pages du Studio qui le changeraient au même moment (les noms de ses tâches sont vérifiés par un essai). */
export const EN_TRAIN_DE_SE_FAIRE: { chemin: RegExp; taches: readonly string[]; quoi: () => string }[] = [
  { chemin: /^\/api\/projects\/[^/]+\/brand(\/|$)/, taches: ["syna.brand", "syna.logo.graphistes", "syna.custom.brand"], quoi: () => L("SINA travaille sur votre marque en ce moment", "SINA is working on your brand right now") },
  { chemin: /^\/api\/projects\/[^/]+\/(custom-theme|theme)(\/|$)/, taches: ["syna.site", "syna.mockup.code"], quoi: () => L("SINA travaille sur votre site en ce moment", "SINA is working on your site right now") },
];

/** Deux mains ne changent jamais la même chose au même instant : la page attend la fin de la tâche en cours, et seulement celle-là. */
export function laisserFinirSina(projectId: string) {
  const s = accessScope();
  if (s?.kind !== "http" || !s.method || ["GET", "HEAD", "OPTIONS"].includes(s.method.toUpperCase())) return;
  const x = EN_TRAIN_DE_SE_FAIRE.find((y) => y.chemin.test(s.path ?? ""));
  if (!x || !one(`SELECT 1 FROM jobs WHERE project_id=? AND type IN (${x.taches.map(() => "?").join(",")}) AND status IN ('queued','running') LIMIT 1`, projectId, ...x.taches)) return;
  throw new HttpError(423, `${x.quoi()} : ${L("vous pourrez changer ceci dès qu'elle aura fini, ou le lui demander dans la conversation.", "you can change this as soon as she is done, or ask her in the conversation.")}`, "sina_travaille");
}
