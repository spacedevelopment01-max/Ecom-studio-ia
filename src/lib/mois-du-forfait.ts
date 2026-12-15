/**
 * Le mois du forfait d'un projet : le début de la période de son budget d'IA (le même mois que le budget, renouvelé à
 * la date anniversaire de l'abonnement). Sert aux compteurs mensuels des forfaits validés (15 décembre 2026) : les
 * vidéos (0, 3 et 6, un seul compteur pour l'Atelier et pour SINA) et les campagnes préparées (0, 1 et 2).
 */
import { currentPeriod } from "./billing";
import { one } from "./db";
import { now } from "./db";
import { accountKeyFor } from "./project-billing";

export function debutDuMoisDuForfait(projectId: string, at = now()): number {
  const owner = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id = ?", projectId);
  try { if (owner) return currentPeriod(accountKeyFor(owner.user_id, projectId)).start; } catch { /* sans portefeuille : un mois glissant */ }
  return at - 31 * 86_400_000;
}
