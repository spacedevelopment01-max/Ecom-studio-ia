// Les vraies matières du fond hypnotique (27 décembre 2026 : « Amélioration ne veux pas dire juste mettre des halo lumineux », « je veux une nette
// amélioration Visuel dans tout »). Plus une seule lueur : des billes laquées, des perles, de l'acier, du laiton, du bois, du fil, du sable, du papier,
// posés sur de vrais plateaux (atelier3d/hypnose.py → objets/bureau-hyp_*.webp) et éclairés par la même fenêtre, en haut à gauche. Règle : une ombre ne
// peut qu'assombrir, jamais un dégradé clair vers le transparent, jamais de mode « lighter » ou « screen ».
import {imageDe, lch, melange, rvb, ton} from '../../relief';
import {ecran, peindreBille, type Ecran, type Peau} from '../peintre';
import {borne, H, hasard, L, TAU} from './outils';

export type C = CanvasRenderingContext2D;
export type P2 = [number, number];
const LX = -0.46, LY = -0.64, LZ = 0.615;                 // vers la lumière
export const OX = 0.52, OY = 0.73;                        // où tombe l'ombre d'une chose haute de 1

/* ---------- les plateaux ---------- */
export type Sol = 'sable' | 'nuit' | 'prune' | 'noyer' | 'chene' | 'ardoise' | 'billard' | 'papier' | 'ocre' | 'bleu' | 'acier' | 'marbre' | 'lin' | 'etang' | 'pre';
export const adresseSol = (nom: Sol) => `objets/bureau-hyp_${nom}.webp`;
/** l'intérieur utile du plateau (le bord de bois ou de laiton reste visible autour) */
export const BORD: Record<Sol, number> = {sable: 36, nuit: 34, prune: 34, noyer: 30, chene: 0, ardoise: 30, billard: 62, papier: 40, ocre: 0, bleu: 0, acier: 0, marbre: 18, lin: 26, etang: 0, pre: 0};
export const ETAGERE = 846;                               // où les choses se posent, devant un mur
export function poserSol(c: C, nom: Sol) {
	const im = imageDe(adresseSol(nom)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	if (im) { const lisse = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.drawImage(im, -30, -30); c.imageSmoothingEnabled = lisse; } else { c.fillStyle = '#4a4238'; c.fillRect(0, 0, L, H); }
}

/* ---------- les couleurs : de la peinture, jamais une lumière qui change ---------- */
export const PEINTURES = [
	['#e2483d', '#f08a24', '#f6c445', '#4fb477', '#2f9ec4', '#3f5fd0', '#8a5bd0', '#ee7fa8'],
	['#c8402f', '#e8833a', '#f3c969', '#8fb76b', '#3c8f86', '#24648c', '#3b3f78', '#9b3f63'],
	['#f2a0a4', '#f8c48a', '#fbe5a0', '#a9dcb4', '#8fd0dc', '#9db3ee', '#c3a5e8', '#f0b0d6'],
	['#e63b5c', '#ff8a4a', '#ffd15c', '#25b99a', '#1794d1', '#5a4fd6', '#b04ad0', '#ff6fae'],
	['#1f4e8c', '#2d86b8', '#6fc3d6', '#f3e6c4', '#f2b84b', '#e8713a', '#c03a48', '#6a2c5c'],
];
/** du creux à la crête : cinq tons qui vont du plus sombre au plus clair */
export const PROFONDEURS = [['#12305e', '#1d5c96', '#2f95b8', '#7fd0cf', '#f4f6ea'], ['#3a1c56', '#8c2c6c', '#dc5160', '#f59a57', '#fde3a2'], ['#0f3d3a', '#1c7a5e', '#5cb56a', '#c9dc74', '#fdf3c4'], ['#5a1f1c', '#b03a2a', '#e8743b', '#f7b55a', '#fff0cf'], ['#232b52', '#4a55a8', '#8b87dd', '#d2b4ee', '#fdeef6']];
/** une palette qui commence ailleurs : les mêmes voisines, une autre première couleur */
export const tirer = (r: () => number, a: string[]) => { const d = Math.floor(r() * a.length); return a.map((_, i) => a[(i + d) % a.length]); };
const MELANGES = new Map<string, string>();
/** la couleur à la fraction u d'une palette, en passant doucement de l'une à l'autre (arrondie : les images déjà faites resservent) */
export const degrade = (pal: string[], u: number, boucle = true, pas = 48): string => {
	const n = boucle ? pal.length : pal.length - 1, q = Math.round((boucle ? ((u % 1) + 1) % 1 : borne(u)) * pas) / pas, cle = pal[0] + pal[1] + pal.length + boucle + q, deja = MELANGES.get(cle); if (deja) return deja;
	const x = q * n, i = Math.floor(x), k = melange(pal[i % pal.length], pal[(i + 1) % pal.length], x - i); MELANGES.set(cle, k); return k;
};
const TONS = new Map<string, string>();
/** la même couleur, plus claire (k > 0) ou plus foncée (k < 0) */
export const nuance = (c: string, k: number): string => { const q = Math.round(k * 20) / 20, cle = c + q; let v = TONS.get(cle); if (!v) { const l = lch(c)[0]; v = q >= 0 ? ton(c, l + (1 - l) * q, 1 - q * 0.55) : ton(c, l * (1 + q), 1 + q * 0.15, q * 12); TONS.set(cle, v); } return v; };

/* ---------- les sphères, calculées point par point une seule fois ---------- */
export type Matiere = 'laque' | 'perle' | 'acier' | 'laiton' | 'metal' | 'verre' | 'bois' | 'mat';   // « metal » : un métal poli de la couleur qu'on veut
const marche = (a: number, b: number, x: number) => { const u = borne((x - a) / (b - a)); return u * u * (3 - 2 * u); };
/** ce qu'un métal poli voit autour de lui : la fenêtre et ses carreaux, la pièce claire, la ligne sombre de l'horizon, le rebond de la table */
const T1 = [0.80, -0.60, 0], T2 = [0.369, 0.492, 0.788];   // les deux bords de la fenêtre, perpendiculaires à la lumière
const studio = (rx: number, ry: number, rz: number, net = 1) => { const s = rx * LX + ry * LY + rz * LZ, a = Math.abs(rx * T1[0] + ry * T1[1]), b = Math.abs(rx * T2[0] + ry * T2[1] + rz * T2[2]), carreau = s > 0 ? (1 - marche(0.30, 0.38, a)) * (1 - marche(0.36, 0.44, b)) * (1 - 0.65 * net * (1 - marche(0.012, 0.045, a))) : 0; return 0.36 + 0.40 * marche(-0.7, 0.95, s) + 0.80 * carreau - (0.10 + 0.20 * net) * Math.exp(-(((s + 0.22) / (0.34 - 0.14 * net)) ** 2)) + (0.10 + 0.14 * net) * marche(0.45, 0.95, -s); };
const SPHERES = new Map<string, HTMLCanvasElement>();
const palier = (r: number) => (r < 6 ? Math.max(1, Math.ceil(r * 2) / 2) : r < 22 ? Math.ceil(r) : Math.ceil(r / 3) * 3);
export const sphere = (m: Matiere, coul: string, r: number): HTMLCanvasElement => {
	const cle = `${m}|${coul}|${r}`, deja = SPHERES.get(cle); if (deja) return deja;
	const n = 2 * Math.ceil(r + 1), net = borne((r - 8) / 18), cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d')!, im = g.createImageData(n, n), D = im.data, B = rvb(coul), graine = B[0] * 31 + B[1] * 17 + B[2] * 7;
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const X = (x + 0.5 - n / 2) / r, Y = (y + 0.5 - n / 2) / r, d = Math.hypot(X, Y), a = borne((1 - d) * r + 0.5); if (!a) continue;
		const e = Math.min(1, d) / (d || 1), nx = X * e, ny = Y * e, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), nl = nx * LX + ny * LY + nz * LZ, rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1, s = rx * LX + ry * LY + rz * LZ;
		let R = B[0], G = B[1], V = B[2]; const sol = marche(0.2, 1, -(nx * LX + ny * LY) * 1.1) * (1 - nz) * 0.34;
		if (m === 'acier' || m === 'laiton' || m === 'metal') { const v = studio(rx, ry, rz, net) * (0.80 + 0.20 * Math.min(1, nz * 2.2)), k = m === 'acier' ? [0.93, 0.97, 1.05] : m === 'laiton' ? [1.12, 0.84, 0.46] : [B[0] * 1.16, B[1] * 1.16, B[2] * 1.16], w = Math.max(0, v - 0.95) * 0.8; R = Math.min(1.15, v) * k[0] + w; G = Math.min(1.15, v) * k[1] + w; V = Math.min(1.15, v) * k[2] + w; if (m === 'acier') { R *= 0.55 + 0.45 * B[0] / Math.max(...B); G *= 0.55 + 0.45 * B[1] / Math.max(...B); V *= 0.55 + 0.45 * B[2] / Math.max(...B); } }
		else if (m === 'verre') { const dedans = marche(-0.5, 1.0, -(nx * LX + ny * LY) * 1.1 + 0.1) * nz, v = 0.42 + 0.85 * dedans - 0.28 * (1 - nz) * (nl > 0 ? 1 : 0.2), w = marche(0.90, 0.97, s) * 0.95; R = R * v + dedans * 0.10 + w; G = G * v + dedans * 0.10 + w; V = V * v + dedans * 0.10 + w; }
		else {
			const doux = m === 'laque' ? 1 : 0.9, v = 0.40 + 0.72 * Math.max(0, nl * doux + 0.08) + sol * 0.55; let gr = 1;
			if (m === 'bois') gr = 1 + (0.02 + 0.05 * net) * Math.sin((nx * 0.35 + ny + 0.18 * Math.sin(nx * 5 + graine)) * (6 + 11 * net) + graine) + (hasard(x * 3.1 + y * 57.3) - 0.5) * 0.05;
			R *= v * gr; G *= v * gr; V *= v * gr;
			if (m === 'laque') { const w = marche(0.905, 0.955, s) * 0.82 + 0.10 * marche(0.3, 0.9, s) + 0.16 * (1 - nz) ** 3; R += w * (1 - R * 0.3); G += w * (1 - G * 0.3); V += w * (1 - V * 0.3); }
			if (m === 'perle') { const w = 0.55 * Math.max(0, s) ** 14 + 0.14 * Math.max(0, s) ** 3, i = (1 - nz) * 0.10; R += w + i * Math.sin(nx * 4 + 1); G += w + i * Math.sin(ny * 4 + 2.6); V += w + i * Math.sin(nx * 3 - ny * 3 + 4); }
			if (m === 'bois' || m === 'mat') { const w = (m === 'bois' ? 0.10 : 0.04) * Math.max(0, s) ** 5; R += w; G += w; V += w; }
		}
		const q = (y * n + x) * 4; D[q] = borne(R) * 255; D[q + 1] = borne(G) * 255; D[q + 2] = borne(V) * 255; D[q + 3] = a * 255;
	}
	g.putImageData(im, 0, 0); SPHERES.set(cle, cv); return cv;
};
/** une ombre ronde et douce, noire : elle ne peut qu'assombrir */
let OMBRE: HTMLCanvasElement | null = null;
const ombreRonde = () => { if (OMBRE) return OMBRE; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, im = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const d = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32; im.data[i * 4] = 14; im.data[i * 4 + 1] = 8; im.data[i * 4 + 2] = 14; im.data[i * 4 + 3] = 255 * (1 - marche(0.42, 1, d)); } g.putImageData(im, 0, 0); return (OMBRE = cv); };
/** l'ombre d'une bille : `haut` = de combien elle est au-dessus de ce qui la porte (0 : posée) */
export const ombre = (c: C, x: number, y: number, r: number, haut = 0, force = 0.46) => { const h = haut + r * 0.62, R = r * 1.22 + haut * 0.10; c.globalAlpha = force * Math.max(0.34, 1 - haut / 420); c.drawImage(ombreRonde(), x + h * OX - R, y + h * OY - R, R * 2, R * 2); c.globalAlpha = 1; };
export const poser = (c: C, m: Matiere, coul: string, x: number, y: number, r: number) => { if (!(r > 0.6)) return; const q = palier(r), s = sphere(m, coul, q), d = (s.width * r) / q; c.drawImage(s, x - d / 2, y - d / 2, d, d); };
export type Boule = [number, number, number, string, number?];     // x, y, rayon, couleur, hauteur
/** des billes : toutes les ombres d'abord, puis les billes, dans l'ordre donné */
export const billes = (c: C, B: Boule[], m: Matiere = 'laque', force = 0.46) => { for (const [x, y, r, , h = 0] of B) ombre(c, x, y, r, h, force); for (const [x, y, r, k] of B) poser(c, m, k, x, y, r); };

/* ---------- les fils, les cordes, les tiges ---------- */
/** un fil rond : son ombre, son corps, sa lumière. `tors` : les torons d'une laine ou d'une corde */
export function fil(c: C, p: Path2D, coul: string, l: number, haut = l * 0.6, tors = false, force = 0.34) {
	c.lineCap = 'round'; c.lineJoin = 'round';
	if (force) { c.save(); c.translate(haut * OX + l * 0.12, haut * OY + l * 0.16); c.strokeStyle = `rgba(14,8,14,${force})`; c.lineWidth = l * 1.3; c.stroke(p); c.restore(); }
	c.strokeStyle = nuance(coul, -0.38); c.lineWidth = l; c.stroke(p);
	c.save(); c.translate(-l * 0.09, -l * 0.13); c.strokeStyle = coul; c.lineWidth = l * 0.70; c.stroke(p);
	c.translate(-l * 0.10, -l * 0.13); c.strokeStyle = nuance(coul, 0.42); c.lineWidth = l * 0.24; if (tors) { c.lineCap = 'butt'; c.lineWidth = l * 0.52; c.setLineDash([l * 0.42, l * 0.5]); } c.stroke(p); c.setLineDash([]); c.restore();
}
/** une ligne brisée ou une courbe donnée par ses points */
export const chemin = (P: P2[], ferme = false) => { const p = new Path2D(); P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (ferme) p.closePath(); return p; };
export const rond = (x: number, y: number, r: number) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
/** une tige ronde de laiton, d'acier ou de bois peint */
export function tige(c: C, x0: number, y0: number, x1: number, y1: number, r: number, m: Matiere, coul = '#c9ccd2', haut = 0, force = 0.4) {
	const l = Math.hypot(x1 - x0, y1 - y0); if (l < 0.5) return; const nx = -(y1 - y0) / l, ny = (x1 - x0) / l, g = c.createLinearGradient(x0 - nx * r, y0 - ny * r, x0 + nx * r, y0 + ny * r), metal = m === 'acier' || m === 'laiton', B = metal ? (m === 'acier' ? [0.93, 0.97, 1.05] : [1.12, 0.84, 0.46]) : rvb(coul);
	if (force) { const h = haut + r * 0.6; c.strokeStyle = `rgba(14,8,14,${force})`; c.lineCap = 'round'; c.lineWidth = r * 2.1; c.beginPath(); c.moveTo(x0 + h * OX, y0 + h * OY); c.lineTo(x1 + h * OX, y1 + h * OY); c.stroke(); }
	for (let i = 0; i <= 8; i++) { const u = -1 + i / 4, z = Math.sqrt(Math.max(0, 1 - u * u)), v = metal ? Math.min(1.12, studio(2 * z * u * nx, 2 * z * u * ny, 2 * z * z - 1) * 0.95 + 0.02) : 0.42 + 0.72 * Math.max(0, u * (nx * LX + ny * LY) + z * LZ) + (m === 'laque' ? 0.45 * Math.max(0, 2 * z * (u * (nx * LX + ny * LY) + z * LZ) - LZ) ** 12 : 0); g.addColorStop((u + 1) / 2, `rgb(${B.map((q) => Math.round(255 * borne(q * v + (v > 1 ? v - 1 : 0)))).join(',')})`); }
	c.strokeStyle = g; c.lineCap = metal ? 'butt' : 'round'; c.lineWidth = r * 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
/** un clou de laiton vu d'en haut */
export const clou = (c: C, x: number, y: number, r: number, haut = 0) => { ombre(c, x, y, r, haut + r * 0.6, 0.5); poser(c, 'laiton', '#d8a94c', x, y, r); };

/** un entonnoir ou un cône de métal vu d'en haut, un peu de côté : du bord (x0, y0, r0) à la pointe (x1, y1, r1) */
export const cone = (c: C, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, coul: string) => {
	const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, s = nx * -0.46 + ny * -0.64 > 0 ? 1 : -1, g = c.createLinearGradient(x0 + nx * r0 * s, y0 + ny * r0 * s, x0 - nx * r0 * s, y0 - ny * r0 * s); [[0, -0.2], [0.16, 0.2], [0.28, 0.62], [0.4, 0.12], [0.7, -0.2], [0.9, -0.5], [1, -0.28]].forEach(([u, k]) => g.addColorStop(u, nuance(coul, k))); c.fillStyle = g; c.beginPath(); c.moveTo(x0 + nx * r0, y0 + ny * r0); c.lineTo(x1 + nx * r1, y1 + ny * r1); c.lineTo(x1 - nx * r1, y1 - ny * r1); c.lineTo(x0 - nx * r0, y0 - ny * r0); c.closePath(); c.fill();
};

/* ---------- les choses plates : bois peint, papier, métal, carton ---------- */
const GRAINS = new Map<string, CanvasPattern>();
/** une couleur avec son grain : 'papier', 'bois' (le fil va de gauche à droite), 'metal' brossé, 'feutre' */
export const grain = (c: C, coul: string, genre: 'papier' | 'bois' | 'metal' | 'feutre' = 'papier'): CanvasPattern => {
	const cle = genre + coul, deja = GRAINS.get(cle); if (deja) return deja; const n = 192, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d')!, im = g.createImageData(n, n), B = rvb(coul), h = (x: number, y: number) => hasard(((x % n) + n) % n * 1.37 + (((y % n) + n) % n) * 91.7);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 1; if (genre === 'papier') v = 1 + (h(x, y) - 0.5) * 0.045 + (h(x >> 2, y >> 1) - 0.5) * 0.03; else if (genre === 'feutre') v = 1 + (h(x, y) - 0.5) * 0.11 + (h(x >> 1, y >> 1) - 0.5) * 0.09; else if (genre === 'metal') v = 1 + (h(3, y) - 0.5) * 0.10 + (h(x >> 4, y) - 0.5) * 0.05; else { const w = y + 5 * Math.sin((x / n) * TAU) + 3 * Math.sin((x / n) * TAU * 2 + 1); v = 1 + 0.055 * Math.sin((w / n) * TAU * 9 + 2 * Math.sin((w / n) * TAU * 3)) + (h(x >> 4, y) - 0.5) * 0.08; } const i = (y * n + x) * 4; im.data[i] = borne(B[0] * v) * 255; im.data[i + 1] = borne(B[1] * v) * 255; im.data[i + 2] = borne(B[2] * v) * 255; im.data[i + 3] = 255; }
	g.putImageData(im, 0, 0); const p = c.createPattern(cv, 'repeat')!; GRAINS.set(cle, p); return p;
};
/** l'ombre d'une forme plate posée à la hauteur `haut` : deux passages, un bord doux */
export const ombrePlate = (c: C, p: Path2D, haut: number, force = 0.34) => { c.save(); c.fillStyle = `rgba(14,8,14,${force * 0.55})`; c.translate(haut * OX * 0.7, haut * OY * 0.7); c.fill(p); c.translate(haut * OX * 0.6, haut * OY * 0.6); c.fill(p); c.restore(); };
/** le reflet en éventail d'un disque de métal tourné (un couvercle de casserole) : il regarde la fenêtre, il ne tourne pas avec la roue */
const TOURNES = new Map<string, CanvasGradient>();
export const metalTourne = (c: C, x: number, y: number, coul: string): CanvasGradient => { const cle = `${coul}|${Math.round(x)}|${Math.round(y)}`; let g = TOURNES.get(cle); if (g) return g; if (TOURNES.size > 90) TOURNES.clear(); g = c.createConicGradient(-2.194, x, y); [0.42, 0.10, -0.20, -0.05, 0.05, -0.05, -0.22, 0.05, 0.34, 0.05, -0.24, -0.05, 0.05, -0.05, -0.20, 0.10, 0.42].forEach((k, i) => g!.addColorStop(i / 16, nuance(coul, k))); TOURNES.set(cle, g); return g; };
/** une pièce plate qui a une épaisseur : ombre, tranche, dessus, arêtes éclairées. `ep` = épaisseur, `haut` = hauteur du dessous ; `fin` = une forme
 *  très découpée (roue dentée) : l'arête éclairée est un simple liseré, trois fois moins de tracés */
export function piece(c: C, p: Path2D, coul: string, {ep = 8, haut = 0, genre, arete = 2.4, force = 0.36, dessus, fin}: {fin?: boolean; ep?: number; haut?: number; genre?: 'papier' | 'bois' | 'metal' | 'feutre'; arete?: number; force?: number; dessus?: CanvasGradient} = {}) {
	if (force) ombrePlate(c, p, haut + ep, force);
	const bas = nuance(coul, -0.42); c.fillStyle = bas; for (let k = ep; k > 0.5; k -= fin ? 5 : 3.4) { c.save(); c.translate(k * 0.22, k * 0.5); c.fill(p); c.restore(); }
	if (fin) { c.save(); c.translate(-1.1, -1.5); c.fillStyle = nuance(coul, 0.6); c.fill(p); c.restore(); }
	c.fillStyle = dessus || (genre ? grain(c, coul, genre) : coul); c.fill(p);
	if (arete && !fin) { c.save(); c.clip(p); c.lineJoin = 'round'; c.lineWidth = arete * 2; c.translate(arete * 0.55, arete * 0.75); c.strokeStyle = `rgba(255,252,240,${genre === 'metal' || dessus ? 0.62 : 0.42})`; c.stroke(p); c.translate(-arete * 1.1, -arete * 1.5); c.strokeStyle = 'rgba(20,10,16,.30)'; c.stroke(p); c.restore(); }
}
/** une feuille de papier découpée : son ombre et un liseré clair, rien d'autre */
export const feuille = (c: C, p: Path2D, coul: string, haut = 8, avecGrain = false) => { ombrePlate(c, p, haut, 0.40); c.save(); c.translate(0.9, 1.3); c.fillStyle = nuance(coul, -0.22); c.fill(p); c.translate(-1.7, -2.4); c.fillStyle = nuance(coul, 0.5); c.fill(p); c.restore(); c.fillStyle = avecGrain ? grain(c, coul, 'papier') : coul; c.fill(p); };

/* ---------- le sable ---------- */
export const SABLES: Record<string, [string, string, string]> = {sable: ['#fff6e2', '#9c8059', '#d2ba92'], nuit: ['#f4efe2', '#8c8672', '#d9d2be']};
/** le sillon que laisse une bille dans le sable : le bord qui regarde la fenêtre s'allume, l'autre s'éteint */
export function sillon(c: C, p: Path2D, l: number, [clair, fonce, fond]: [string, string, string] = SABLES.sable, force = 1) {
	c.lineCap = 'round'; c.lineJoin = 'round'; const pas = (k: number, coul: string, g: number, a: number) => { c.save(); c.translate(k * l * 0.58, k * l * 0.81); c.globalAlpha = a * force; c.strokeStyle = grain(c, coul, 'feutre'); c.lineWidth = l * g; c.stroke(p); c.restore(); };
	pas(1.0, fonce, 0.42, 0.42); pas(-1.0, clair, 0.40, 0.70); pas(0, fond, 1.5, 0.9); pas(-0.40, fonce, 0.66, 0.78); pas(0.50, clair, 0.50, 0.9); c.globalAlpha = 1;
}

/* ---------- les surfaces en volume, facette par facette ---------- */
/** la lumière que reçoit une face de normale (x, y, z) ; `brille` ajoute le reflet de la fenêtre */
export const eclaire = (coul: string, x: number, y: number, z: number, brille = 0, sombre = 1): string => {
	const n = Math.hypot(x, y, z) || 1, nl = (x * LX + y * LY + z * LZ) / n, s = (2 * nl * z) / n - LZ, v = (0.40 + 0.72 * Math.max(0, nl)) * sombre, w = brille ? brille * Math.max(0, s) ** 9 * sombre : 0, B = rvb(coul); return `rgb(${B.map((q) => Math.round(255 * borne(q * v + w))).join(',')})`;
};
export const quadrilatere = (c: C, a: P2, b: P2, d: P2, e: P2, coul: string) => { c.fillStyle = c.strokeStyle = coul; c.lineWidth = 0.8; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill(); c.stroke(); };

/** un polygone plein : x0, y0, x1, y1… */
export const poly = (c: C, coul: string, ...Q: number[]) => { c.fillStyle = coul; c.beginPath(); c.moveTo(Q[0], Q[1]); for (let i = 2; i < Q.length; i += 2) c.lineTo(Q[i], Q[i + 1]); c.closePath(); c.fill(); };

/* ---------- ce qui s'accumule : un dessin qui avance morceau par morceau ---------- */
type Calque = {cv: HTMLCanvasElement; g: C; n: number};
const CUMULS = new WeakMap<object, Map<string, Calque>>();
/** les morceaux 0 … n-1 peints dans l'ordre sur un calque gardé d'une image à l'autre : le même n redonne toujours la même image */
export const cumul = (p: object, cle: string, n: number, peindre: (g: C, k: number) => void): HTMLCanvasElement => {
	let M = CUMULS.get(p); if (!M) CUMULS.set(p, (M = new Map())); let e = M.get(cle);
	if (!e) { if (M.size >= 3) { const k0 = M.keys().next().value as string; e = M.get(k0)!; M.delete(k0); e.n = 1e9; } else { const cv = document.createElement('canvas'); cv.width = L; cv.height = H; e = {cv, g: cv.getContext('2d')!, n: 0}; } M.set(cle, e); }
	if (e.n > n) { e.g.setTransform(1, 0, 0, 1, 0, 0); e.g.globalCompositeOperation = 'source-over'; e.g.globalAlpha = 1; e.g.clearRect(0, 0, L, H); e.n = 0; }
	for (; e.n < n; e.n++) { e.g.save(); peindre(e.g, e.n); e.g.restore(); } return e.cv;
};

/* ---------- le bois creusé, les roues dentées, les anneaux ---------- */
/** une rainure creusée dans le bois : le bord haut gauche est dans l'ombre, l'autre attrape la lumière */
export const rainure = (c: C, p: Path2D, l: number, force = 1) => { c.lineCap = 'round'; c.lineJoin = 'round'; const pas = (k: number, coul: string, g: number) => { c.save(); c.translate(k * l * 0.52, k * l * 0.73); c.strokeStyle = coul; c.lineWidth = l * g; c.stroke(p); c.restore(); }; pas(0.17, `rgba(255,238,210,${0.42 * force})`, 1); pas(0, `rgba(38,18,10,${0.66 * force})`, 1); pas(0.17, `rgba(255,226,190,${0.17 * force})`, 0.62); pas(-0.13, `rgba(12,4,4,${0.42 * force})`, 0.62); };
/** une cuvette ronde creusée dans le plateau */
const CUVETTES = new Map<number, HTMLCanvasElement>();
export const cuvette = (c: C, x: number, y: number, r: number, force = 1) => {
	const R = Math.round(r); let cv = CUVETTES.get(R);
	if (!cv) { const n = 2 * R + 6; cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d')!, im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const X = ((i % n) + 0.5 - n / 2) / R, Y = (Math.floor(i / n) + 0.5 - n / 2) / R, d = Math.hypot(X, Y), a = borne((1.03 - d) * R + 0.5); if (!a) continue; const k = 0.8, nz = Math.sqrt(Math.max(0.05, 1 - k * k * d * d)), nl = -X * k * LX - Y * k * LY + nz * LZ, v = (0.40 + 0.72 * Math.max(0, nl)) / 0.843 - 0.10 * (1 - d) - (X * LX + Y * LY > 0.55 ? (X * LX + Y * LY - 0.55) * 1.2 : 0); const q = i * 4, clair = v > 1; im.data[q] = clair ? 255 : 16; im.data[q + 1] = clair ? 240 : 6; im.data[q + 2] = clair ? 215 : 4; im.data[q + 3] = 255 * a * borne(clair ? (v - 1) * 0.9 : (1 - v) * 1.05); } g.putImageData(im, 0, 0); CUVETTES.set(R, cv); }
	c.globalAlpha = force; c.drawImage(cv, x - cv.width / 2, y - cv.height / 2); c.globalAlpha = 1;
};
/** une roue dentée : z dents, module m (r = m·z/2), tournée de `ang` ; ses fenêtres et son moyeu sont percés */
export const roue = (x: number, y: number, r: number, z: number, m: number, ang: number, jours = 0, moyeu = 0): Path2D => {
	const p = new Path2D(), ra = r + m * 0.95, rf = r - m * 1.15, pas = TAU / z;
	for (let k = 0; k < z; k++) { const a = ang + k * pas; p.arc(x, y, rf, a - 0.5 * pas, a - 0.27 * pas); p.lineTo(x + ra * Math.cos(a - 0.13 * pas), y + ra * Math.sin(a - 0.13 * pas)); p.arc(x, y, ra, a - 0.13 * pas, a + 0.13 * pas); p.lineTo(x + rf * Math.cos(a + 0.27 * pas), y + rf * Math.sin(a + 0.27 * pas)); p.arc(x, y, rf, a + 0.27 * pas, a + 0.5 * pas); }
	p.closePath(); if (moyeu) { p.moveTo(x + moyeu, y); p.arc(x, y, moyeu, 0, -TAU, true); p.closePath(); }
	if (jours) { const ri = r * 0.30 + m * 0.6, ro = rf - m * 1.4, ouv = (TAU / jours) * 0.62; for (let k = 0; k < jours; k++) { const a = ang + (k * TAU) / jours + 0.3; p.moveTo(x + ri * Math.cos(a), y + ri * Math.sin(a)); p.arc(x, y, ri, a, a + ouv); p.arc(x, y, ro, a + ouv, a, true); p.closePath(); } }
	return p;
};
/** un anneau plat (percé) */
export const anneau = (x: number, y: number, r0: number, r1: number) => { const p = new Path2D(); p.arc(x, y, r1, 0, TAU); p.closePath(); p.moveTo(x + r0, y); p.arc(x, y, r0, 0, -TAU, true); p.closePath(); return p; };
export const rectangle = (x: number, y: number, l: number, h: number, r = 0, a = 0) => { const p = new Path2D(), q = new Path2D(); q.roundRect(-l / 2, -h / 2, l, h, r); p.addPath(q, new DOMMatrix([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x, y])); return p; };
/** une chose posée devant un mur, sur l'étagère : l'ombre rase sous elle */
export const ombreEtagere = (c: C, x: number, l: number, force = 0.5, y = ETAGERE + 6) => { c.save(); c.translate(x + l * 0.05, y + 6); c.scale(l * 0.56, 13); c.globalAlpha = force; c.drawImage(ombreRonde(), -1.15, -1.15, 2.3, 2.3); c.restore(); c.globalAlpha = 1; };
/** une feuille neuve glisse par-dessus l'ancienne (u de 0 à 1) ; ses coins laissent passer les punaises */
export const feuilleNeuve = (c: C, u: number, coul = '#fbf4e4') => { const x = (1 - u) * 1120, p = new Path2D(), g = 46 + x, d = 1034 + x, k = 44; p.moveTo(g + k, 46); p.lineTo(d - k, 46); p.lineTo(d, 46 + k); p.lineTo(d, 914 - k); p.lineTo(d - k, 914); p.lineTo(g + k, 914); p.lineTo(g, 914 - k); p.lineTo(g, 46 + k); p.closePath(); c.save(); c.globalAlpha = borne((1 - u) * 12); ombrePlate(c, p, 16, 0.4); c.restore(); c.fillStyle = grain(c, coul, 'papier'); c.fill(p); };
/** une bille qui roule vraiment : ce qui est peint dessus tourne avec elle (peintre.ts) */
const ROULE: {e?: Ecran; cv?: HTMLCanvasElement} = {};
export const roulante = (c: C, P: Peau, x: number, y: number, r: number, M: Float32Array, o: number) => { const n = 2 * Math.ceil(r + 2); if (!ROULE.e || ROULE.e.l !== n) { ROULE.e = ecran(n, n); ROULE.cv = document.createElement('canvas'); ROULE.cv.width = ROULE.cv.height = n; } const E = ROULE.e, X = Math.floor(x), Y = Math.floor(y); E.px.fill(0); peindreBille(E, P, n / 2 + x - X, n / 2 + y - Y, r, M, o, true); ROULE.cv!.getContext('2d')!.putImageData(E.im, 0, 0); c.drawImage(ROULE.cv!, X - n / 2, Y - n / 2); };

/* ---------- les crayons de couleur, les cubes ---------- */
const CRAYONS = new Map<string, HTMLCanvasElement>();
/** un crayon de couleur couché, la mine à droite : `long` × `gros` ; à tourner et à poser */
export const crayon = (coul: string, long: number, gros: number): HTMLCanvasElement => {
	const l = Math.round(long), h = Math.round(gros), cle = `${coul}|${l}|${h}`; let cv = CRAYONS.get(cle); if (cv) return cv; cv = document.createElement('canvas'); cv.width = l; cv.height = h; const g = cv.getContext('2d')!, x = l - h * 1.75, m = l - h * 0.58;
	const bande = (y0: number, y1: number, k: string) => { g.fillStyle = k; g.fillRect(0, y0 * h, x + 1, (y1 - y0) * h); }; bande(0, 0.27, nuance(coul, 0.30)); bande(0.27, 0.72, coul); bande(0.72, 1, nuance(coul, -0.36)); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(h * 0.4, h * 0.10, x - h * 0.8, Math.max(1, h * 0.06)); g.fillStyle = nuance(coul, -0.5); g.fillRect(0, 0, Math.max(2, h * 0.1), h);
	const w = g.createLinearGradient(0, 0, 0, h); w.addColorStop(0, '#fbe6c0'); w.addColorStop(0.5, '#eac795'); w.addColorStop(1, '#b98a58'); g.fillStyle = w; g.beginPath(); g.moveTo(x, 0); for (let k = 0; k < 3; k++) { const a = [0, 0.27, 0.72, 1]; g.quadraticCurveTo(x - h * 0.34, ((a[k] + a[k + 1]) / 2) * h, x, a[k + 1] * h); } g.lineTo(m, h * 0.67); g.lineTo(m, h * 0.33); g.closePath(); g.fill();
	const v = g.createLinearGradient(0, h * 0.3, 0, h * 0.7); v.addColorStop(0, nuance(coul, 0.3)); v.addColorStop(1, nuance(coul, -0.4)); g.fillStyle = v; g.beginPath(); g.moveTo(m, h * 0.33); g.lineTo(l - 1, h * 0.46); g.quadraticCurveTo(l, h * 0.5, l - 1, h * 0.54); g.lineTo(m, h * 0.67); g.closePath(); g.fill(); if (CRAYONS.size > 160) CRAYONS.clear(); CRAYONS.set(cle, cv); return cv;
};
/** un bloc carré vu d'en haut, un peu de face : sa hauteur `h` se lit sur son côté */
export const bloc = (c: C, x: number, y: number, l: number, h: number, coul: string, avecGrain = true) => { const haut = y - h; c.fillStyle = nuance(coul, -0.42); c.fillRect(x, haut + l - 1, l, h + 1); c.fillStyle = 'rgba(12,4,10,.20)'; c.fillRect(x, y + l - Math.min(h, 9), l, Math.min(h, 9)); c.fillStyle = avecGrain ? grain(c, coul, 'papier') : coul; c.fillRect(x, haut, l, l); c.fillStyle = 'rgba(255,252,240,.42)'; c.fillRect(x, haut, l, 2); c.fillRect(x, haut, 2, l); c.fillStyle = 'rgba(20,8,16,.20)'; c.fillRect(x + l - 2, haut + 2, 2, l - 2); };
/** tourne un point de l'espace autour des axes x, y puis z */
export type Tour = [number, number, number, number, number, number];
export const tour3 = (a: number, b: number, g: number): Tour => [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g)];
export const tourne = (x: number, y: number, z: number, [ca, sa, cb, sb, cc, sc]: Tour): [number, number, number] => { const y1 = y * ca - z * sa, z1 = y * sa + z * ca, x2 = x * cb + z1 * sb, z2 = -x * sb + z1 * cb; return [x2 * cc - y1 * sc, x2 * sc + y1 * cc, z2]; };
