/**
 * L'ORDRE DES FENÊTRES (23 décembre 2026). La fenêtre ouverte en dernier passe toujours devant, où qu'elle soit écrite dans la page. Avant, dans
 * l'atelier, la carte « Avant de lancer » s'ouvrait DERRIÈRE la fenêtre de retouche : le client voyait un bouton tourner sans fin, et rien ne partait.
 */
const ouvertes = new Set<number>();
/** Devant tout l'écran, et sous les messages courts du bas (100). */
const BASE = 89, PLAFOND = 99;

/** Une fenêtre s'ouvre : son rang (1 pour la première) ; `fermer` rend sa place. */
export function prendreRang(): { rang: number; fermer: () => void } {
  const rang = Math.max(0, ...ouvertes) + 1;
  ouvertes.add(rang);
  return { rang, fermer: () => { ouvertes.delete(rang); } };
}
export const hauteurDuRang = (rang: number) => Math.min(PLAFOND, BASE + Math.max(1, rang));

/** Celle que la touche Échap ferme : la plus haute, et à hauteur égale la dernière écrite. */
export function celleDuDessus<T extends { rang: number | null; z: number }>(l: readonly T[]): T | undefined {
  const h = (x: T) => (x.rang === null ? x.z : hauteurDuRang(x.rang));
  return l.reduce<T | undefined>((a, b) => (a && h(a) > h(b) ? a : b), undefined);
}
