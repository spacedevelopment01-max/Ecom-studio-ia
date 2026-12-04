// Les briques des animations hypnotiques du fond (style fondhypnotique). Chaque animation (un « motif ») est une fonction
// PURE du temps : l'image de la seconde t se dessine seule, sans mémoire des images d'avant (le rendu fabrique les images
// dans le désordre, sur plusieurs onglets). Aucun Math.random : tout le hasard vient de `reglages(r)`, tiré une fois de la
// graine de la vidéo, donc la même graine redonne exactement la même animation.
// Le motif dessine dans la moitié basse de l'écran, en coordonnées locales : 0 ≤ x ≤ 1080, 0 ≤ y ≤ 960 (le haut de la
// moitié basse est y = 0). Le fond sombre est déjà posé quand il commence ; il peut le repeindre.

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
	reglages: (r: Rng) => any;                    // couleurs, nombres, vitesses : tirés une fois de la graine
	dessiner: (c: CanvasRenderingContext2D, t: number, p: any) => void;   // l'image de la seconde t (t peut être négatif)
};

export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const doux = (x: number) => { const u = borne(x); return u * u * (3 - 2 * u); };
export const fract = (x: number) => x - Math.floor(x);
/** un hasard fixe tiré d'un nombre (le même à chaque image) */
export const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- les couleurs ---------- */
export const teinte = (h: number, s = 100, l = 60, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
/** des palettes vives qui vont ensemble (comme les autres vidéos hypnotiques de Clap) */
export const PALETTES = [
	['#ff4d6d', '#ff9f1c', '#ffd23f', '#3ddc97', '#2ec4f1', '#5b6cff', '#b15cff', '#ff5cc8'],
	['#f94144', '#f3722c', '#f8961e', '#f9c74f', '#90be6d', '#43aa8b', '#4d908e', '#277da1'],
	['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff'],
	['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#83d483', '#8338ec', '#e9f5db'],
	['#00f5d4', '#00bbf9', '#fee440', '#f15bb5', '#9b5de5', '#ff8fab', '#80ffdb', '#fb5607'],
];

/* ---------- des images pré-dessinées (copiées des milliers de fois par image : bien plus rapide qu'un dégradé) ---------- */
const sprites: Record<string, HTMLCanvasElement> = {};
const toile = (l: number, h = l) => { const cv = document.createElement('canvas'); cv.width = l; cv.height = h; return cv; };
/** un halo lumineux : cœur blanc, puis la couleur, qui s'éteint (à poser en globalCompositeOperation = 'lighter') */
export function halo(h: number, r = 48, coeur = 0.2): HTMLCanvasElement {
	const k = `h${Math.round(h) % 360}-${r}-${coeur}`;
	if (sprites[k]) return sprites[k];
	const cv = toile(r * 2), c = cv.getContext('2d')!, g = c.createRadialGradient(r, r, 0, r, r, r);
	g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(coeur * 0.5, 'rgba(255,255,255,0.9)');
	g.addColorStop(coeur, teinte(h, 100, 62, 0.9)); g.addColorStop(Math.min(0.98, coeur + 0.25), teinte(h, 100, 55, 0.3)); g.addColorStop(1, teinte(h, 100, 50, 0));
	c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
	return (sprites[k] = cv);
}
/** une bille brillante (reflet en haut à gauche, bord sombre) */
export function bille(h: number, r = 32, l = 56): HTMLCanvasElement {
	const k = `b${Math.round(h) % 360}-${r}-${l}`;
	if (sprites[k]) return sprites[k];
	const cv = toile(r * 2), c = cv.getContext('2d')!;
	const g = c.createRadialGradient(r * 0.7, r * 0.62, r * 0.05, r, r, r);
	g.addColorStop(0, teinte(h, 100, 94)); g.addColorStop(0.22, teinte(h, 100, l + 8)); g.addColorStop(0.72, teinte(h, 95, l - 14)); g.addColorStop(1, teinte(h, 90, l - 30));
	c.fillStyle = g; c.beginPath(); c.arc(r, r, r - 0.5, 0, TAU); c.fill();
	return (sprites[k] = cv);
}
/** pose un halo centré en (x, y), de rayon s */
export function poserHalo(c: CanvasRenderingContext2D, h: number, x: number, y: number, s: number, alpha = 1) {
	const a = c.globalAlpha; c.globalAlpha = a * alpha; c.drawImage(halo(h), x - s, y - s, s * 2, s * 2); c.globalAlpha = a;
}
/** pose une bille brillante centrée en (x, y), de rayon s */
export function poserBille(c: CanvasRenderingContext2D, h: number, x: number, y: number, s: number) { c.drawImage(bille(h), x - s, y - s, s * 2, s * 2); }

/** un trait lumineux : plusieurs passages, du plus large et transparent au plus fin et vif (le chemin doit être déjà tracé) */
export function traitLumineux(c: CanvasRenderingContext2D, couleur: (a: number) => string, largeur = 4) {
	const avant = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
	for (const [k, a] of [[7, 0.06], [3.5, 0.14], [1.6, 0.45], [0.7, 0.95]] as [number, number][]) { c.strokeStyle = couleur(a); c.lineWidth = largeur * k; c.stroke(); }
	c.globalCompositeOperation = avant;
}

/** le fond sombre posé avant chaque motif */
export function fondSombre(c: CanvasRenderingContext2D) {
	const g = c.createLinearGradient(0, 0, 0, H);
	g.addColorStop(0, '#07070d'); g.addColorStop(1, '#0d0b18');
	c.fillStyle = g; c.fillRect(0, 0, L, H);
}
