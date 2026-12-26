// Le lent mouvement de caméra d'un plan, partout pareil.
/**
 * 3.33 : il part à `v` par seconde et s'essouffle doucement avant `max`. Avant, il ne s'arrêtait jamais : dans un plan long, une photo
 * qui glissait montrait un bord noir (après 6 s), une photo qui reculait ne remplissait plus l'écran (après 12 s), et les dessins
 * grossissaient jusqu'à passer sous le titre.
 */
export const pousse = (t: number, v: number, max = 0.08): number => max * (1 - Math.exp((-Math.max(0, t) * v) / max));

/** une photo en hauteur dans un cadre moins haut : on garde le haut, là où sont les têtes (au centre, un guépard assis les perdait) */
export const HAUT_PHOTO = '50% 30%';

/**
 * 3.34 : le cadreur. Une photo qui reste à l'écran change de cadre d'un coup sec toutes les 2,1 s (plus près, de côté, plus large), et
 * glisse doucement entre deux : c'est ce que fait un bon monteur, et l'œil ne s'ennuie pas. Le premier cadre est toujours l'image
 * entière ; le deuxième monte vers la tête (elle est presque toujours dans le haut d'une photo). `x` et `y` sont des parts de l'image,
 * toujours plus petites que la marge du zoom : jamais un bord noir.
 */
const CADRES: [number, number, number][] = [[1.05, 0, 0], [1.24, 0, 0.05], [1.36, 0.08, 0.02], [1.14, -0.035, 0], [1.32, -0.06, 0.05], [1.2, 0.04, -0.04]];
export const PAS_CADREUR = 2.1;
export const cadreur = (t: number, duree = 999, pas = PAS_CADREUR): {z: number; x: number; y: number} => {
	// jamais un changement de cadre dans la dernière seconde : le plan suivant arrive
	const dernier = Math.max(0, Math.floor((duree - 1) / pas)), i = Math.min(dernier, Math.max(0, Math.floor(t / pas))), u = Math.max(0, t - i * pas);
	const b = CADRES[i % CADRES.length], a = i ? CADRES[(i - 1) % CADRES.length] : b, k = i ? 1 - Math.pow(2, -10 * Math.min(1, u / 0.42)) : 1, d = 0.07 * (1 - Math.exp(-u * 0.32)), da = i ? 0.07 * (1 - Math.exp(-pas * 0.32)) : 0;
	return {z: (a[0] + da) * (1 - k) + (b[0] + d) * k, x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k};
};

/**
 * 3.34 : le temps d'un plan. Il part avec 0,1 s d'avance, rattrapée en 0,6 s : ce qui entre au début d'un plan est déjà en route sur sa
 * première image (avant, presque chaque plan s'ouvrait sur un fond vide), et tout le reste garde le temps de la voix.
 */
const AVANCE = 0.1, RATTRAPE = 0.6;
export const enRoute = (t: number) => { const u = Math.min(1, Math.max(0, t / RATTRAPE)); return t < 0 ? t : t + AVANCE * (1 - u * u * (3 - 2 * u)); };
