/**
 * LE COMPTEUR DE L'ATELIER DANS LA JAUGE DU MOIS (rapport 10, point 1).
 *
 * Chaque geste affiche son prix AVANT de lancer, en pourcentage du budget d'IA du mois (jamais en euros). Ce prix est le
 * coût probable du devis lui-même (`prixDuGeste`, service.ts) : ce qui part vraiment, une seule fois, avec la relecture du
 * juge quand il relit (la scène). Aucune reprise n'y est comptée : l'atelier n'en lance jamais une seconde tout seul.
 *
 * Un plafond de vidéos par forfait (forfaits validés : 0, 3 et 6 vidéos par mois) : la vidéo est ce qui épuise le
 * budget ; elle ne peut pas le vider le premier jour.
 *
 * Module pur : la base du budget est passée par l'appelant.
 */
import { formatPct, pctOfBudget } from "../budget-pct";
import { PLANS, type PlanId } from "../plans";

/** « environ 3 % du budget du mois » (fr, tutoiement) ; « about 3% of your monthly budget » (en). */
export function prixTexte(micro: number, baseMicro: number | null | undefined, lang: "fr" | "en"): string {
  const pct = pctOfBudget(micro, baseMicro);
  if (pct == null) return lang === "fr" ? "pris sur le budget du mois" : "taken from your monthly budget";
  const v = formatPct(pct, lang);
  const approx = v.startsWith("<") ? (lang === "fr" ? "moins de " : "less than ") : lang === "fr" ? "environ " : "about ";
  const bare = v.replace(/^<\s*/, "");
  return lang === "fr" ? `${approx}${bare} du budget du mois` : `${approx}${bare} of your monthly budget`;
}

/** Ce qui est dit sous chaque prix : ce qui est compté, et ce qui ne l'est jamais (une demande que l'outil n'a pas servie). */
export const SOUS_LE_PRIX: readonly [string, string] = [
  "Le prix comprend tout le travail, compté une seule fois. Une panne de l'outil n'est jamais comptée.",
  "The price covers all the work, counted once. A tool failure is never charged to you.",
];

/** Vidéos par mois et par forfait (0, 3 et 6), lues dans plans.ts, la seule source ; un seul compteur avec SINA. */
export const VIDEOS_ATELIER_PAR_MOIS: Record<PlanId, number> = { creer: PLANS.creer.videosParMois, vendre: PLANS.vendre.videosParMois, dominer: PLANS.dominer.videosParMois };

export type PlafondVideos = { inclus: number; faites: number; restantes: number };

export function plafondVideos(plan: PlanId | null, faites: number): PlafondVideos {
  const inclus = plan ? VIDEOS_ATELIER_PAR_MOIS[plan] : 0;
  return { inclus, faites, restantes: Math.max(0, inclus - faites) };
}

/** La phrase claire quand le plafond est atteint (ou que le forfait n'a pas de vidéo). Null : une vidéo reste. */
export function plafondTexte(p: PlafondVideos, lang: "fr" | "en"): string | null {
  if (p.restantes > 0) return null;
  if (p.inclus === 0) return lang === "fr" ? "Le forfait ne comprend pas de vidéo. Les images restent ouvertes." : "Your plan doesn't include videos. Images stay open.";
  return lang === "fr"
    ? `Les ${p.inclus} vidéos du mois sont faites. Elles reviennent au début du mois prochain.`
    : `You've made your ${p.inclus} videos this month. They come back at the start of next month.`;
}
