/**
 * La comète des nouveautés du Studio : quand le Studio apprend quelque chose de nouveau, une comète traverse le ciel du
 * client avec une phrase, une seule fois (puis elle ne revient plus chez lui).
 *
 * Le texte de chaque nouveauté est donné par le propriétaire, mot pour mot : rien n'est écrit ici à sa place. Tant que
 * la liste est vide, aucune comète ne passe.
 */
export type Nouveaute = {
  /** Identifiant stable : une comète vue ne revient jamais. */
  id: string;
  fr: string;
  en: string;
  /** Lien facultatif vers l'endroit du Studio qui montre la nouveauté. */
  lien?: string;
};

export const NOUVEAUTES: Nouveaute[] = [
  // [À compléter : le texte de la première nouveauté, donné par le propriétaire]
];

/** La première nouveauté pas encore vue par ce client, ou null. */
export function nouveauteAMontrer(vues: string[], liste: Nouveaute[] = NOUVEAUTES): Nouveaute | null {
  return liste.find((n) => !vues.includes(n.id)) ?? null;
}
