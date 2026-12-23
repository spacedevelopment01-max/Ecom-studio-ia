// Le lent mouvement de caméra d'un plan, partout pareil.
/**
 * 3.33 : il part à `v` par seconde et s'essouffle doucement avant `max`. Avant, il ne s'arrêtait jamais : dans un plan long, une photo
 * qui glissait montrait un bord noir (après 6 s), une photo qui reculait ne remplissait plus l'écran (après 12 s), et les dessins
 * grossissaient jusqu'à passer sous le titre.
 */
export const pousse = (t: number, v: number, max = 0.08): number => max * (1 - Math.exp((-Math.max(0, t) * v) / max));
