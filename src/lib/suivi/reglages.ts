/**
 * LES RÉGLAGES DU SUIVI DANS LA DURÉE (22 novembre 2026, recherche 08). Chaque fonction du suivi a son réglage
 * `suivi.<nom>`, qui se règle dans Administration (jamais écrit par le code).
 *
 * ÉTEINT EN ATTENDANT L'ESSAI RÉEL ET SON ACCORD (14 décembre 2026, règle du propriétaire : aucun appel payant sans essai ni
 * accord) : ce qui appelle l'IA de soi-même, sans un geste du client. Il reste l'assistante du site (`suivi.assistante`), qui
 * répond aux visiteurs, et le texte de SINA dans le point du mois (`suivi.pointDuMois`).
 *
 * ALLUMÉ (22 décembre 2026 ; « 0 » ou « false » l'éteint) : ce que le code fait seul, sans aucune part payante (la boîte des
 * demandes, le contrôle des photos, la journée, la signature des devis, les liens SMS et WhatsApp, qui n'envoient rien
 * d'eux-mêmes), et ce que SINA ne fait que quand le client le lui demande dans la conversation (la fiche Google et ses avis,
 * les questions de droit, d'impôts et de comptes). Le point du mois, lui, est toujours là, composé par le code.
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
  pointDuMois: "Le texte de SINA dans le point du mois, un appel payant le 1er de chaque mois par projet abonné (engagement 1)",
} as const;
export type FonctionDuSuivi = keyof typeof FONCTIONS_DU_SUIVI;

/** Les fonctions allumées tant que l'administration n'a pas écrit « 0 » ou « false ». */
export const ALLUMEES_PAR_DEFAUT: ReadonlySet<FonctionDuSuivi> = new Set<FonctionDuSuivi>(["demandes", "studioPhoto", "journee", "devis", "envoiGeste", "ficheGoogle", "brasDroit"]);

/** L'état d'une fonction : le réglage de l'administration s'il est écrit (« 1 »/« true » ou « 0 »/« false »), sinon son état par défaut. */
export function suiviAllume(nom: FonctionDuSuivi): boolean {
  const v = (getSetting(`suivi.${nom}`) ?? "").trim().toLowerCase();
  if (v === "1" || v === "true") return true;
  if (v === "0" || v === "false") return false;
  return ALLUMEES_PAR_DEFAUT.has(nom);
}
