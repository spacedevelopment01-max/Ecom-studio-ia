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
import { acquis, currentStep, horsDuChemin, journeyOf, phaseOf, stepAvailable, visiblePhases, type Journey } from "./journey";

export function journeyOfProject(projectId: string): Journey | null {
  const rows = all<{ id: string; state_json: string | null }>("SELECT id, state_json FROM agent_conversations WHERE project_id=?", projectId);
  const row = rows.find((r) => json<any>(r.state_json ?? "{}", {}).parcours);
  return row ? journeyOf(row.id) : null;
}

/**
 * SINA crée-t-elle encore ce projet, étape par étape, jusqu'à son site ? L'écran lui donne alors la grande place sur le tableau de bord.
 * Après le site, le parcours continue au quotidien, à son rythme à lui : ce n'est plus un chantier. Un projet existant n'en est jamais un.
 */
export const underConstruction = (projectId: string): boolean => creationEnCours(projectId) !== null;

/** L'étape du client pendant la création (« La marque », 2 sur 5), ou null quand SINA ne crée plus ce projet. */
export function creationEnCours(projectId: string): { n: number; sur: number; nom: [fr: string, en: string] } | null {
  const j = journeyOfProject(projectId);
  if (!j || horsDuChemin(j)) return null;
  const cur = currentStep(j);
  if (cur > DERNIERE_ETAPE_DE_CREATION || !stepAvailable(j, cur)) return null;
  const p = phaseOf(cur);
  return { n: p.n, sur: visiblePhases(j).length, nom: [p.fr, p.en] };
}
/** La marque est prête pour la suite : validée avec SINA, ou déjà là dans un projet d'avant elle. La même réponse pour elle, pour l'écran Angles et pour les demandes prêtes. */
export function marquePrete(projectId: string | null, j: Journey | null): boolean {
  if (j?.steps[3]?.status === "done") return true;
  if (!projectId || (j && !acquis(j, 3))) return false;
  return !!one("SELECT 1 FROM projects WHERE id=? AND json_valid(brand_json) AND COALESCE(json_extract(brand_json, '$.name'), '')<>''", projectId);
}
/** Le nom sous lequel le site est gardé (`THEME_KEY` de custom-theme/theme.ts) : écrit ici pour ne pas charger toute la bibliothèque à chaque page. */
export const CLE_DU_SITE = "syna.custom_theme";
/** Le site que SINA a fait pour ce projet : null s'il n'y en a pas ; `valide` quand le client l'a gardé. Lu sans ouvrir tout le site. */
export function siteDeSina(projectId: string): { valide: boolean } | null {
  const r = one<{ garde: number | null }>("SELECT CASE WHEN json_valid(value) THEN json_extract(value, '$.chosen') END AS garde FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' LIMIT 1", projectId, CLE_DU_SITE);
  return r ? { valide: !!r.garde } : null;
}
/** Son site est-il un thème préfait d'avant SINA ? Un site que SINA a fait, puis préparé pour sa boutique, n'en est pas un. */
export const sitePrefait = (projectId: string): boolean => !siteDeSina(projectId) && !!one("SELECT 1 FROM projects WHERE id=? AND current_theme_version_id IS NOT NULL", projectId);
/** Le site validé : la mise en ligne, les publications et le suivi viennent après, quand il veut. */
const DERNIERE_ETAPE_DE_CREATION = 6;

/** Son site est-il en train de s'écrire (une création, ou la construction d'après ses dessins) ? Rien d'autre n'y écrit alors. */
export const siteSeFait = (projectId: string): boolean => !!one("SELECT 1 FROM jobs WHERE project_id=? AND (type='syna.site' OR (type='syna.dessin' AND json_valid(payload) AND json_extract(payload,'$.phase')='site')) AND status IN ('queued','running','paused','blocked') LIMIT 1", projectId);

/** Ce que SINA fabrique, et les pages du Studio qui le changeraient au même moment (les noms de ses tâches sont vérifiés par un essai). */
export const EN_TRAIN_DE_SE_FAIRE: { chemin: RegExp; taches: readonly string[]; /** Seulement pendant ce temps-là de la tâche : dessiner ne touche pas au site, le construire oui. */ phase?: Record<string, string>; quoi: () => string }[] = [
  { chemin: /^\/api\/projects\/[^/]+\/brand(\/|$)/, taches: ["syna.brand", "syna.logo.graphistes", "syna.custom.brand"], quoi: () => L("SINA travaille sur votre marque en ce moment", "SINA is working on your brand right now") },
  { chemin: /^\/api\/projects\/[^/]+\/(custom-theme|theme)(\/|$)/, taches: ["syna.site", "syna.mockup.code", "syna.dessin"], phase: { "syna.dessin": "site" }, quoi: () => L("SINA travaille sur votre site en ce moment", "SINA is working on your site right now") },
];

/** Deux mains ne changent jamais la même chose au même instant : la page attend la fin de la tâche en cours, et seulement celle-là. */
export function laisserFinirSina(projectId: string) {
  const s = accessScope();
  if (s?.kind !== "http" || !s.method || ["GET", "HEAD", "OPTIONS"].includes(s.method.toUpperCase())) return;
  const x = EN_TRAIN_DE_SE_FAIRE.find((y) => y.chemin.test(s.path ?? ""));
  if (!x) return;
  const lignes = all<{ type: string; phase: string | null }>(`SELECT type, CASE WHEN json_valid(payload) THEN json_extract(payload,'$.phase') END AS phase FROM jobs WHERE project_id=? AND type IN (${x.taches.map(() => "?").join(",")}) AND status IN ('queued','running')`, projectId, ...x.taches);
  if (!lignes.some((l) => !x.phase?.[l.type] || l.phase === x.phase[l.type])) return;
  throw new HttpError(423, `${x.quoi()} : ${L("vous pourrez changer ceci dès qu'elle aura fini, ou le lui demander dans la conversation.", "you can change this as soon as she is done, or ask her in the conversation.")}`, "sina_travaille");
}
