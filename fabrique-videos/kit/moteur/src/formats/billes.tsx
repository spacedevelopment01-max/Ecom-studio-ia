// 3.34 : les vraies billes des styles calculés (course, échappe, descente, fond hypnotique). Une boule est peinte une seule fois : sa face (un drapeau, une couleur)
// enroulée autour d'elle, puis sa lumière, qui vient d'en haut à gauche comme sur toutes les pièces de Clap ; ensuite, on ne fait que la déplacer. Jamais de lueur.
import {borne, hasard, toile} from './physique';

export type Pinceau = CanvasRenderingContext2D;
/** ce qui est peint sur la boule : un carré de côté 2·T, centré sur (0, 0) */
export type Motif = (g: Pinceau, T: number) => void;
export type MatiereBille = 'laque' | 'verre' | 'acier' | 'bois';
const FACES = new Map<string, HTMLCanvasElement>(), JOURS = new Map<string, HTMLCanvasElement>();
const garder = (M: Map<string, HTMLCanvasElement>, k: string, c: HTMLCanvasElement) => { if (M.size > 400) M.delete(M.keys().next().value as string); M.set(k, c); return c; };
const lisse = (a: number, b: number, x: number) => { const u = borne((x - a) / (b - a)); return u * u * (3 - 2 * u); };

/** la face d'une boule de R points de rayon : le motif fait le tour, un peu tourné vers nous (`penche`, `vire`, en radians). Trois bandes gardent
 *  trois largeurs égales au milieu de la boule et se resserrent vers les pôles : un drapeau se reconnaît, et la boule reste ronde */
export const faceBille = (cle: string, R: number, motif: Motif, penche = 0.26, vire = -0.2): HTMLCanvasElement => {
	const k = `${cle}|${R}|${penche}|${vire}`, deja = FACES.get(k); if (deja) return deja;
	const T = Math.ceil(R * 1.6), m = toile(2 * T), g = m.getContext('2d', {willReadFrequently: true})!; g.translate(T, T); motif(g, T);
	const s = g.getImageData(0, 0, 2 * T, 2 * T).data, n = 2 * R + 4, c = toile(n), x = c.getContext('2d')!, D = x.createImageData(n, n), p = D.data, [cp, sp, cv, sv] = [Math.cos(penche), Math.sin(penche), Math.cos(vire), Math.sin(vire)];
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const d = Math.hypot(i - n / 2 + 0.5, j - n / 2 + 0.5); if (d > R + 1) continue;
		let r = 0, v = 0, b = 0;
		for (let q = 0; q < 4; q++) {   // quatre mesures par point : le bord des bandes est lisse
			let a = (i - n / 2 + 0.25 + (q & 1) * 0.5) / R, o = (j - n / 2 + 0.25 + (q >> 1) * 0.5) / R; const l = Math.hypot(a, o); if (l > 0.999) { a *= 0.999 / l; o *= 0.999 / l; }
			const z = Math.sqrt(1 - a * a - o * o), y1 = o * cp - z * sp, z1 = o * sp + z * cp, x1 = a * cv - z1 * sv, z2 = a * sv + z1 * cv;
			const u = borne(0.5 + (0.49 * x1) / (Math.hypot(x1, z2) || 1), 0, 0.9999), w = borne(0.5 + 0.49 * y1, 0, 0.9999), h = (Math.floor(w * 2 * T) * 2 * T + Math.floor(u * 2 * T)) * 4;
			r += s[h]; v += s[h + 1]; b += s[h + 2];
		}
		const h = (j * n + i) * 4; p[h] = r / 4; p[h + 1] = v / 4; p[h + 2] = b / 4; p[h + 3] = 255 * borne(R - d + 0.5);
	}
	x.putImageData(D, 0, 0); return garder(FACES, k, c);
};
/** la lumière d'une boule, à poser par-dessus sa face : l'ombre propre, le reflet de la fenêtre, le jour renvoyé par le sol */
export const jourBille = (R: number, matiere: MatiereBille = 'laque'): HTMLCanvasElement => {
	const k = `${matiere}|${R}`, deja = JOURS.get(k); if (deja) return deja;
	const n = 2 * R + 4, c = toile(n), x = c.getContext('2d')!, D = x.createImageData(n, n), p = D.data, [lx, ly, lz] = [-0.47, -0.58, 0.665], [hx, hy] = [-0.27, -0.335], mat = matiere === 'bois', verre = matiere === 'verre';
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const a = (i - n / 2 + 0.5) / R, o = (j - n / 2 + 0.5) / R, d = Math.hypot(a, o); if (d > 1 + 1 / R) continue;
		const z = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d))), jour = Math.max(0, a * lx + o * ly + z * lz), sol = Math.max(0, a * 0.5 + o * 0.62 - z * 0.1);
		const e = verre ? 0.62 + 0.30 * jour + 0.42 * sol * sol : 0.40 + 0.74 * jour + 0.16 * sol;   // une bille de verre s'éclaire de l'autre côté
		const u = (a - hx) * 0.82 - (o - hy) * 0.57, w = (a - hx) * 0.57 + (o - hy) * 0.82, fen = mat ? 0 : lisse(0.20, 0.13, Math.abs(u)) * lisse(0.155, 0.095, Math.abs(w)) * (verre ? 0.95 : 0.88), large = Math.exp(-((a - hx) ** 2 + (o - hy) ** 2) * (mat ? 5 : 9)) * (mat ? 0.16 : 0.20), bord = Math.pow(1 - z, 4) * (a * 0.5 + o * 0.6 > 0 ? 0.34 : 0.12) * (mat ? 0.4 : 1);
		const noir = borne(1 - e, 0, 0.9), blanc = borne(Math.max(0, e - 1) * 0.6 + fen + large + bord), s = 1 - (1 - noir) * (1 - blanc), h = (j * n + i) * 4;
		p[h] = p[h + 1] = p[h + 2] = s ? (255 * blanc) / s : 0; if (!blanc) { p[h] = 26; p[h + 1] = 12; p[h + 2] = 8; } p[h + 3] = 255 * s * borne((1 - d) * R + 0.5);
	}
	x.putImageData(D, 0, 0); return garder(JOURS, k, c);
};
const douce = (() => { let c: HTMLCanvasElement | null = null; return () => { if (c) return c; c = toile(128); const g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(24,10,2,0.62)'); q.addColorStop(0.55, 'rgba(24,10,2,0.5)'); q.addColorStop(0.78, 'rgba(24,10,2,0.2)'); q.addColorStop(1, 'rgba(24,10,2,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; }; })();
/** son ombre au sol, du côté opposé à la lumière ; `haut` : la boule est en l'air (l'ombre s'éloigne et pâlit) */
export const ombreBille = (g: Pinceau, x: number, y: number, r: number, force = 1, haut = 0) => { const a = g.globalAlpha, e = r * (1.22 + haut * 0.004); g.globalAlpha = (a * force) / (1 + haut * 0.012); g.drawImage(douce(), x + r * 0.40 + haut * 0.7 - e, y + r * 0.50 + haut * 0.9 - e, 2 * e, 2 * e); g.globalAlpha = a; };
/** la boule : sa face peut tourner sur elle-même (`tourne`), sa lumière ne bouge pas */
export const poserBille = (g: Pinceau, face: HTMLCanvasElement, jour: HTMLCanvasElement, x: number, y: number, r: number, tourne = 0) => {
	const n = face.width, e = (r * n) / (n - 4); if (tourne) { g.save(); g.translate(x, y); g.rotate(tourne); g.drawImage(face, -e, -e, 2 * e, 2 * e); g.restore(); } else g.drawImage(face, x - e, y - e, 2 * e, 2 * e);
	g.drawImage(jour, x - e, y - e, 2 * e, 2 * e);
};

/* ---------- la craie ---------- */
let GRAIN: HTMLCanvasElement | null = null;
const grainCraie = () => { if (GRAIN) return GRAIN; const c = toile(256), g = c.getContext('2d')!, D = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const x = i % 256, y = i >> 8, v = hasard(i * 1.7) * 0.62 + hasard((x >> 1) * 3.1 + (y >> 1) * 71.3) * 0.38; D.data[i * 4 + 3] = v > 0.66 ? 235 : v > 0.56 ? 110 : 0; } g.putImageData(D, 0, 0); return (GRAIN = c); };
const CRAIES = new Map<string, {c: HTMLCanvasElement; l: number; h: number}>();
/** ce que `peindre` trace, en craie : le grain de l'ardoise passe au travers. `l`, `h` en points d'écran ; `res` : la finesse */
export const enCraie = (cle: string, l: number, h: number, peindre: (g: Pinceau) => void, res = 1.5) => {
	const deja = CRAIES.get(cle); if (deja) return deja; const c = toile(Math.ceil(l * res), Math.ceil(h * res)), g = c.getContext('2d')!; g.scale(res, res); peindre(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.62; const q = g.createPattern(grainCraie(), 'repeat'); if (q) { g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); }
	const E = {c, l, h}; if (CRAIES.size > 200) CRAIES.delete(CRAIES.keys().next().value as string); CRAIES.set(cle, E); return E;
};
/** un cadre (ou une plaque) étiré à la taille voulue : ses coins gardent leur forme ; `b` = la largeur du bord, en points de l'image */
export const etirer = (g: Pinceau, im: CanvasImageSource, L: number, H: number, b: number, x: number, y: number, l: number, h: number, e: number) => {
	const X = [0, b, L - b, L], Y = [0, b, H - b, H], U = [x, x + b * e, x + l - b * e, x + l], V = [y, y + b * e, y + h - b * e, y + h];
	for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g.drawImage(im, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j], U[i], V[j], U[i + 1] - U[i] + (i < 2 ? 0.6 : 0), V[j + 1] - V[j] + (j < 2 ? 0.6 : 0));
};
