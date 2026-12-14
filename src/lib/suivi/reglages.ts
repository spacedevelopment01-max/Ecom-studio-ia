/**
 * LES RÉGLAGES DU SUIVI DANS LA DURÉE (22 novembre 2026, recherche 08). Chaque fonction du suivi a son réglage
 * `suivi.<nom>`, qui se règle dans Administration (jamais écrit par le code).
 *
 * ÉTEINT EN ATTENDANT L'ESSAI RÉEL (14 décembre 2026, demande du chef d'orchestre au nom de la règle du propriétaire :
 * aucun appel payant sans essai ni accord) : tout ce qui peut appeler l'IA de soi-même, sans un geste du client sur une
 * carte de prix, est éteint par défaut, jamais supprimé, et se rallume par « 1 » ou « true » dans son réglage :
 * l'assistante du site (`suivi.assistante`), « ta journée est prête » (`suivi.journee`), le point du mois
 * (`suivi.pointDuMois`), la fiche Google (`suivi.ficheGoogle`), le bras droit (`suivi.brasDroit`). Restent aussi éteints,
 * comme avant : les liens SMS et WhatsApp, le devis et le carnet de clients.
 *
 * Restent allumés (« 0 » ou « false » les éteint) : la boîte des demandes et le contrôle des photos, faits par le code
 * seul, sans aucune part payante (aucun appel à l'IA dans `demandes.ts` ni `studio-photo.ts`, un test le garantit).
 */
import { getSetting } from "../settings";

export const FONCTIONS_DU_SUIVI = {
  assistante: "L'assistante du site, qui se présente comme une IA (engagement 7)",
  demandes: "Les demandes triées et résumées, avec l'e-mail et « copier » (engagement 7)",
  envoiGeste: "Les liens SMS et WhatsApp pour répondre d'un geste (engagement 7)",
  studioPhoto: "Le contrôle gratuit des photos et de la fidélité au produit (engagements 2 et 8)",
  ficheGoogle: "Le guide de la fiche Google et les réponses aux avis (engagements 4 et 12)",
  devis: "Le devis contrôlé et sa page de signature (engagement 9)",
  carnet: "Le carnet de clients qui sépare « relation » et « offre » (engagements 11 et 12)",
  brasDroit: "Le bras droit qui informe sans consulter (engagement 17)",
  journee: "« Ta journée est prête » sur le tableau de bord (engagement 6)",
  pointDuMois: "Le point du mois, un appel payant le 1er de chaque mois par projet abonné (engagement 1)",
} as const;
export type FonctionDuSuivi = keyof typeof FONCTIONS_DU_SUIVI;

/** Les fonctions allumées tant que l'administration n'a pas écrit « 0 » ou « false ». */
export const ALLUMEES_PAR_DEFAUT: ReadonlySet<FonctionDuSuivi> = new Set<FonctionDuSuivi>(["demandes", "studioPhoto"]);

/** L'état d'une fonction : le réglage de l'administration s'il est écrit (« 1 »/« true » ou « 0 »/« false »), sinon son état par défaut. */
export function suiviAllume(nom: FonctionDuSuivi): boolean {
  const v = (getSetting(`suivi.${nom}`) ?? "").trim().toLowerCase();
  if (v === "1" || v === "true") return true;
  if (v === "0" || v === "false") return false;
  return ALLUMEES_PAR_DEFAUT.has(nom);
}
