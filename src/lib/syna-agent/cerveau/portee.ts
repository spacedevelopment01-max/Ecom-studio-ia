/** Ce que ce projet permet à SINA, lu une seule fois pour tout le nouveau cerveau (22 décembre 2026). */
import { sitePrefait } from "../construction";
import { horsDuChemin, journeyOf } from "../journey";
import { ancienSiteEnRoute } from "../custom-theme/site-job";
import { loadMockupSet } from "../mockup-code/mockup-set";
import type { ToolScope } from "../registry";

/**
 * La portée d'un fil. La liste d'outils ne dépend pas de la case « En discuter seulement » : elle resterait en mémoire chez
 * le fournisseur, et les gestes qui écrivent sont refusés au moment d'agir (`boucle.ts`).
 */
export function porteeDuFil(cid: string, projectId: string | null, o: { discussion?: boolean } = {}): ToolScope {
  const j = journeyOf(cid);
  const legacyMockups = projectId ? (() => { try { return !!loadMockupSet(projectId); } catch { return false; } })() : false;
  return { ...(o.discussion ? { discussion: true } : {}), inJourney: !horsDuChemin(j) && !j.delivery, legacyMockups, natif: true, ancienSite: ancienSiteEnRoute(projectId, j), sitePrefait: !!projectId && sitePrefait(projectId) };
}
