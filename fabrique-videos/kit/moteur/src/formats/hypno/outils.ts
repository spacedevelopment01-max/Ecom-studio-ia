// Les briques des animations hypnotiques du fond (style fondhypnotique). Chaque animation (un « motif ») est une fonction
// PURE du temps : l'image de la seconde t se dessine seule, sans mémoire des images d'avant (le rendu fabrique les images
// dans le désordre, sur plusieurs onglets). Aucun Math.random : tout le hasard vient de `reglages(r)`, tiré une fois de la
// graine de la vidéo, donc la même graine redonne exactement la même animation.
// Le motif dessine dans la moitié basse de l'écran, en coordonnées locales : 0 ≤ x ≤ 1080, 0 ≤ y ≤ 960 (le haut de la
// moitié basse est y = 0). Son plateau (`sol`) et ce qui ne bouge pas (`fixe`) sont déjà posés quand il commence.
import type {Sol} from './matieres';

export const L = 1080, H = 960, CX = 540, CY = 480, TAU = Math.PI * 2;

/** un tirage au hasard fixe : la même graine donne toujours la même suite */
export type Rng = () => number;
export function rngDe(graine: number): Rng {
	let a = (graine >>> 0) || 1;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
export const entre = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const entier = (r: Rng, a: number, b: number) => Math.floor(entre(r, a, b + 1));
export const parmi = <T,>(r: Rng, liste: T[]): T => liste[Math.floor(r() * liste.length) % liste.length];
export const signe = (r: Rng) => (r() < 0.5 ? -1 : 1);

export type Motif = {
	id: string;                                   // en minuscules, sans accent, avec des tirets : « spirographe »
	nom: string;                                  // en français, pour les humains : « Le spirographe »
	sol: Sol[];                                   // le ou les plateaux possibles (la graine choisit) : matieres.ts
	reglages: (r: Rng) => any;                    // couleurs, nombres, vitesses : tirés une fois de la graine
	fixe?: (c: CanvasRenderingContext2D, p: any) => void;                 // ce qui ne bouge jamais (rainures, clous, cadres) : peint une fois sur le plateau
	dessiner: (c: CanvasRenderingContext2D, t: number, p: any) => void;   // l'image de la seconde t (t peut être négatif) ; p.sol = le plateau tiré
};

export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const doux = (x: number) => { const u = borne(x); return u * u * (3 - 2 * u); };
export const fract = (x: number) => x - Math.floor(x);
/** un hasard fixe tiré d'un nombre (le même à chaque image) */
export const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const mod = (a: number, b: number) => ((a % b) + b) % b;
/** la vague en triangle : un aller-retour entre 0 et w (une bille qui rebondit entre deux murs) */
export const triangle = (u: number, w: number) => w - Math.abs(mod(u, 2 * w) - w);
