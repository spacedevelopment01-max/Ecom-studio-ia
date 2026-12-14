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
  // Texte tranché par le chef d'orchestre le 14 décembre 2026 ; le propriétaire le verra dans les captures et peut le changer.
  {
    id: "2026-12-le-ciel",
    fr: "Nouveau dans ton Studio : ton ciel. Chaque étape de ton projet devient une étoile, et tu vois SINA aller là où elle travaille pour toi.",
    en: "New in your Studio: your sky. Every step of your project becomes a star, and you can see SINA go wherever she is working for you.",
  },
];

/** La première nouveauté pas encore vue par ce client, ou null. */
export function nouveauteAMontrer(vues: string[], liste: Nouveaute[] = NOUVEAUTES): Nouveaute | null {
  return liste.find((n) => !vues.includes(n.id)) ?? null;
}
