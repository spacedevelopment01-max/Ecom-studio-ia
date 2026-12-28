// La vraie matière (demande du propriétaire, 26 décembre 2026 : « une nette amélioration visuelle dans tout, pas juste un fond ») : plus de
// halos ni de rayons derrière un dessin plat, mais de vrais objets. Les pièces et les plateaux sont fabriqués en 3D une fois pour toutes
// (atelier3d/), livrés en gris dans public/objets, et peints ici aux couleurs de la chaîne ; les objets du sujet sont en 3D (Emo) ; les gros
// titres ont une vraie épaisseur (Relief). Tout est calculé une seule fois puis seulement déplacé : le montage n'est pas plus long.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, Img, staticFile} from 'remotion';
import {PIECES} from './pieces';
import {EMOS, SANS_PLAT} from './emo-liste';
import {MATIERE, POLICE_TITRE} from './identite';
import {signaler} from './absents';

// ---------- les couleurs : ombrer et éclairer une couleur comme une vraie matière (jamais du noir ou du blanc posé dessus) ----------
type RVB = [number, number, number];
const versLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), versS = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
export const rvb = (c: string): RVB => {
	const h = c.trim(); if (h.startsWith('#')) { const q = h.length < 6 ? h.slice(1).split('').map((x) => x + x).join('') : h.slice(1); return [0, 2, 4].map((i) => parseInt(q.slice(i, i + 2), 16) / 255) as RVB; }
	const m = h.match(/[\d.]+/g); return m ? [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255] : [0.5, 0.5, 0.5];
};
type LCH = [number, number, number];
export const lch = (c: string): LCH => {
	const [r, g, b] = rvb(c).map(versLin), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [L, Math.hypot(A, B), Math.atan2(B, A)];
};
const lchVersRvb = ([L, C, H]: LCH): RVB => {
	const essai = (k: number): RVB => { const a = C * k * Math.cos(H), b = C * k * Math.sin(H), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
		return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
	let k = 1, v = essai(1); for (let i = 0; i < 7 && v.some((x) => x < -0.002 || x > 1.002); i++) { k -= 0.14; v = essai(k); }   // une couleur impossible perd un peu de vivacité, jamais sa teinte
	return v.map((x) => Math.min(1, Math.max(0, versS(x)))) as RVB;
};
const hexa = (v: RVB) => '#' + v.map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
/** la même couleur, à une autre clarté (0 à 1) et une autre vivacité ; `tourne` : de combien sa teinte tourne (degrés) */
export const ton = (c: string, L: number, vif = 1, tourne = 0) => { const q = lch(c); return hexa(lchVersRvb([L, q[1] * vif, q[2] + tourne * Math.PI / 180])); };
export const melange = (a: string, b: string, k: number) => { const p = rvb(a), q = rvb(b); return hexa(p.map((x, i) => x + (q[i] - x) * k) as RVB); };
/** l'encre la plus lisible sur une couleur */
export const encreSur = (c: string, foncee = '#1a1230', claire = '#ffffff') => (lch(c)[0] > 0.66 ? foncee : claire);

const estChaud = (H: number, C: number) => { const d = ((H * 180) / Math.PI + 360) % 360; return C > 0.06 && d > 55 && d < 122; };
/** la teinte d'une couleur dans l'ombre : les jaunes virent au roux, les autres au bleu nuit */
const ombrer = (H: number, C: number, k: number) => { const but = (estChaud(H, C) ? 48 : 285) * Math.PI / 180, e = Math.atan2(Math.sin(but - H), Math.cos(but - H)); return H + e * (estChaud(H, C) ? 0.62 : 0.28 * Math.min(1, C * 9)) * k; };
/** la même couleur dans l'ombre (`k` de 0 à 1) : la tranche d'une lettre, le dessous d'une pièce */
export const ombree = (c: string, k = 0.4): string => { const [L, C, H] = lch(c); return hexa(lchVersRvb([L * (1 - 0.62 * k), C * (1 - 0.12 * k), ombrer(H, C, Math.min(1, k * 1.5))])); };
/** la 2D choisie par le client (28 décembre 2026) : les mêmes pièces, les mêmes titres et les mêmes objets, mais à plat, comme dans un dessin animé */
export const A_PLAT = MATIERE === 'plat';
const PIVOT = 0.7, GAMMES = new Map<string, Uint8ClampedArray>();
/** les 256 nuances d'une matière, de son ombre la plus profonde à son reflet */
export const gamme = (c: string, genre: '' | 'decor' | 'raye' = ''): Uint8ClampedArray => {
	const cle = c + genre, deja = GAMMES.get(cle); if (deja) return deja;
	const [L, C, H] = lch(c), chaud = estChaud(H, C), G = new Uint8ClampedArray(768), S: LCH = [0.07 + 0.16 * L, C * (chaud ? 0.95 : 0.75), ombrer(H, C, 1)], R: LCH = [L + (1 - L) * 0.86, C * 0.3, H];
	for (let i = 0; i < 256; i++) {
		const v = i / 255, b = v <= PIVOT, k = b ? v / PIVOT : ((v - PIVOT) / (1 - PIVOT)) ** 1.15, [A, B] = b ? [S, [L, C, H] as LCH] : [[L, C, H] as LCH, R], q = lchVersRvb([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]);
		G[i * 3] = q[0] * 255; G[i * 3 + 1] = q[1] * 255; G[i * 3 + 2] = q[2] * 255;
	}
	// à plat : trois tons francs (l'ombre, la couleur, un reflet), avec juste assez de passage entre eux pour que leur limite soit nette sans être crénelée ; un décor
	// n'a pas de reflet : sa lumière y dessinait des coulures
	if (A_PLAT) {
		const T = [0.44, 0.69, genre ? 0.69 : 0.8].map((v) => { const i = Math.round(v * 255) * 3; return [G[i], G[i + 1], G[i + 2]]; }), pas = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
		const leger = Math.round(0.63 * 255) * 3, L2 = [G[leger], G[leger + 1], G[leger + 2]];
		for (let i = 0; i < 256; i++) { const u = pas(i, 92, 108), w = pas(i, 226, 238); for (let k = 0; k < 3; k++) G[i * 3 + k] = T[0][k] + (T[1][k] - T[0][k]) * u + (T[2][k] - T[1][k]) * w; }
		if (genre === 'raye') for (let i = 150; i < 178; i++) { const u = pas(i, 164, 178); for (let k = 0; k < 3; k++) G[i * 3 + k] = L2[k] + (T[1][k] - L2[k]) * u; }
	}
	GAMMES.set(cle, G); return G;
};

// ---------- les images, chargées une fois et attendues par le montage ----------
const PRETES = new Map<string, HTMLImageElement>(), EN_ROUTE = new Map<string, Promise<void>>();
const prendre = (n: string) => { let p = EN_ROUTE.get(n); if (!p) { p = new Promise<void>((ok) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode().catch(() => undefined) : Promise.resolve()).then(() => { PRETES.set(n, i); ok(); }); }; i.onerror = () => ok(); i.src = staticFile(n); }); EN_ROUTE.set(n, p); } return p; };
/** charge une image tout de suite, sans passer par un composant (les contrôles s'en servent) */
export const chargerImage = (n: string) => prendre(n);
/** vrai quand toutes les images demandées sont là ; le montage attend */
export const useImages = (noms: string[]): boolean => {
	const cle = noms.join('|'), [, bouge] = useState(0), la = noms.every((n) => PRETES.has(n)), prise = useRef<number | null>(null);
	useLayoutEffect(() => { if (noms.every((n) => PRETES.has(n))) return undefined; if (prise.current === null) prise.current = delayRender('objets : ' + cle.slice(0, 80)); let vivant = true; Promise.all(noms.map(prendre)).then(() => { if (vivant) bouge((v) => v + 1); }); return () => { vivant = false; }; }, [cle]);
	useEffect(() => () => { if (prise.current !== null) { continueRender(prise.current); prise.current = null; } }, []);
	useEffect(() => { if (prise.current !== null && noms.every((n) => EN_ROUTE.has(n)) && (la || noms.some((n) => !PRETES.has(n)))) { const h = prise.current, finir = () => { if (prise.current === h) { continueRender(h); prise.current = null; } }; if (la) finir(); else Promise.all(noms.map(prendre)).then(() => setTimeout(finir, 0)); } });
	return la;
};
/** l'image une fois chargée (à demander d'abord avec `useImages`) */
export const imageDe = (n: string) => PRETES.get(n) || null;
export const toileDe = (l: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };
const GRAIN = new Int8Array(4099).map((_, i) => { if (A_PLAT) return 0; const s = Math.sin(i * 91.7) * 43758.5453; return Math.round((s - Math.floor(s)) * 5 - 2.5); });
const PEINTES = new Map<string, HTMLCanvasElement>();
/** à plat, un mur cannelé garde ses rayures : chaque point est comparé à sa ligne (le haut du mur, mieux éclairé, les effaçait) */
const RAYES = new Set(['plateau-cannele', 'plateau-duel']);
const rayer = (p: Uint8ClampedArray, l: number, h: number) => { for (let y = 0; y < h; y++) { const o = y * l * 4; let s = 0, n = 0; for (let x = 0; x < l; x++) if (p[o + x * 4] > 120) { s += p[o + x * 4]; n++; } if (n < l * 0.7) continue; const m = s / n; for (let x = 0; x < l; x++) { const i = o + x * 4; if (p[i] > 120) p[i] = p[i] < m - 3 ? 164 : p[i] < m + 3 ? 164 + ((p[i] - m + 3) / 6) * 14 : 178; } } };
/** une pièce (ou un plateau) peinte à ses couleurs : une par partie, dans l'ordre du repérage */
export const peindre = (nom: string, teintes: string[]): HTMLCanvasElement | null => {
	const cle = nom + '|' + teintes.join('|'), deja = PEINTES.get(cle); if (deja) return deja;
	const im = PRETES.get(`objets/${nom}.webp`), rep = PRETES.get(`objets/${nom}-r.webp`); if (!im) return null;
	const l = im.naturalWidth, h = im.naturalHeight, c = toileDe(l, h), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, l, h), p = d.data, G = teintes.map((q) => gamme(q, RAYES.has(nom) ? 'raye' : nom.startsWith('plateau-') || nom === 'vivant-studio' ? 'decor' : '')), A = G[0];
	if (A_PLAT && RAYES.has(nom)) rayer(p, l, h);
	// à plat, l'ombre qu'une pièce fait tomber (du noir transparent autour d'elle) a un bord net et une seule force
	if (A_PLAT) for (let i = 0; i < p.length; i += 4) if (p[i] < 3 && p[i + 3] < 140) p[i + 3] = 66 * Math.min(1, Math.max(0, (p[i + 3] - 38) / 16));
	if (rep && teintes.length > 1) {
		const c2 = toileDe(l, h), y = c2.getContext('2d', {willReadFrequently: true})!; y.drawImage(rep, 0, 0, l, h); const r = y.getImageData(0, 0, l, h).data, B = G[1], C = G[2] || G[0], D = G[3] || G[1] || G[0];
		for (let i = 0; i < p.length; i += 4) {
			const q = p[i] + GRAIN[(i >> 2) % 4099], v = (q < 0 ? 0 : q > 255 ? 255 : q) * 3, a = r[i], b = r[i + 1], e = r[i + 2];
			if (a + b + e < 6) { p[i] = A[v]; p[i + 1] = A[v + 1]; p[i + 2] = A[v + 2]; }
			else { const z = Math.max(0, 255 - a - b - e), s = 1 / (z + a + b + e); p[i] = (A[v] * z + B[v] * a + C[v] * b + D[v] * e) * s; p[i + 1] = (A[v + 1] * z + B[v + 1] * a + C[v + 1] * b + D[v + 1] * e) * s; p[i + 2] = (A[v + 2] * z + B[v + 2] * a + C[v + 2] * b + D[v + 2] * e) * s; }
		}
	} else for (let i = 0; i < p.length; i += 4) { const q = p[i] + GRAIN[(i >> 2) % 4099], v = (q < 0 ? 0 : q > 255 ? 255 : q) * 3; p[i] = A[v]; p[i + 1] = A[v + 1]; p[i + 2] = A[v + 2]; }
	x.putImageData(d, 0, 0); PEINTES.set(cle, c); return c;
};
const COLOREES = new Map<string, HTMLCanvasElement>();
/** une image en vraies couleurs dont une partie prend la couleur voulue (le couvercle d'un bocal, la peau d'un avocat, un mur) : `repere` dit laquelle, en clair ; cette partie est rangée en gris (0,70 = la couleur telle quelle) */
export const colorer = (im: HTMLImageElement, repere: HTMLImageElement, teinte: string): HTMLCanvasElement => {
	const cle = `${im.src}|${teinte}`, deja = COLOREES.get(cle); if (deja) { COLOREES.delete(cle); COLOREES.set(cle, deja); return deja; }
	const l = im.naturalWidth, h = im.naturalHeight, c = toileDe(l, h), x = c.getContext('2d', {willReadFrequently: true})!, c2 = toileDe(l, h), y = c2.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); y.drawImage(repere, 0, 0, l, h);
	const d = x.getImageData(0, 0, l, h), p = d.data, r = y.getImageData(0, 0, l, h).data, G = gamme(teinte);
	for (let i = 0; i < p.length; i += 4) {
		const m = r[i] < 6 ? 0 : r[i] > 249 ? 1 : r[i] / 255; if (!m || !p[i + 3]) continue;
		const q = p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722 + GRAIN[(i >> 2) % 4099], v = Math.round(q < 0 ? 0 : q > 255 ? 255 : q) * 3;
		p[i] += (G[v] - p[i]) * m; p[i + 1] += (G[v + 1] - p[i + 1]) * m; p[i + 2] += (G[v + 2] - p[i + 2]) * m;
	}
	x.putImageData(d, 0, 0); if (COLOREES.size > 48) COLOREES.delete(COLOREES.keys().next().value as string); COLOREES.set(cle, c); return c;
};
/** la même image, tout entière : `ombre` = sa silhouette sombre au bord doux (à coucher sur une table), `glace` = prise dans le givre */
export const baigner = (im: HTMLImageElement, quoi: 'ombre' | 'glace'): HTMLCanvasElement => {
	const cle = `${im.src}|${quoi}`, deja = COLOREES.get(cle); if (deja) { COLOREES.delete(cle); COLOREES.set(cle, deja); return deja; }
	const k = quoi === 'ombre' ? 0.375 : 1, l = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), c = toileDe(l, h), g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
	if (quoi === 'ombre') { g.filter = 'blur(3px)'; g.drawImage(im, 0, 0, l, h); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2a1408'; g.fillRect(0, 0, l, h); }
	else { g.filter = 'saturate(.25) brightness(1.25)'; g.drawImage(im, 0, 0, l, h); g.filter = 'none'; g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(150,212,244,.5)'; g.fillRect(0, 0, l, h); g.fillStyle = '#ffffff'; for (let i = 0; i < 900; i++) { const a = (i * 0.61803) % 1, b = (i * 0.7548) % 1; g.globalAlpha = 0.2 + 0.6 * ((i * 0.37) % 1); g.fillRect(a * l, b * h, 1 + (i % 3), 1 + ((i >> 2) % 3)); } g.globalAlpha = 1; }
	COLOREES.set(cle, c); return c;
};
/** l'ombre que le cadre d'une vitrine fait tomber sur ce qu'on pose au fond : du noir, plus ou moins transparent */
const OMBRES = new Map<string, HTMLCanvasElement>();
const ombreDuCreux = (nom: string): HTMLCanvasElement | null => {
	const deja = OMBRES.get(nom), im = PRETES.get(`objets/${nom}.webp`), rep = PRETES.get(`objets/${nom}-r.webp`); if (deja) return deja; if (!im || !rep) return null;
	const l = im.naturalWidth, h = im.naturalHeight, c = toileDe(l, h), x = c.getContext('2d', {willReadFrequently: true})!, c2 = toileDe(l, h), y = c2.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); y.drawImage(rep, 0, 0, l, h); const d = x.getImageData(0, 0, l, h), p = d.data, r = y.getImageData(0, 0, l, h).data; let max = 1; for (let i = 0; i < p.length; i += 4) if (r[i] > 250 && p[i] > max) max = p[i];
	for (let i = 0; i < p.length; i += 4) { const k = r[i] / 255; const o = Math.max(0, 1 - p[i] / max); p[i + 3] = 255 * k * (A_PLAT ? 0.3 * Math.min(1, Math.max(0, (o - 0.24) / 0.08)) : Math.min(0.72, o * 1.05)); p[i] = 8; p[i + 1] = 4; p[i + 2] = 18; }
	x.putImageData(d, 0, 0); OMBRES.set(nom, c); return c;
};
/** étire une pièce sans déformer ses coins : les quatre coins restent, les bords et le milieu s'allongent */
const etirer = (x: CanvasRenderingContext2D, s: HTMLCanvasElement, C: number[], L: number, H: number, e: number) => {
	const l = s.width, h = s.height; let [g, t, d, b] = C, q = Math.min(e, L / (g + d + 2), H / (t + b + 2)); if (q <= 0) q = 0.01;
	const X = [0, g, l - d, l], Y = [0, t, h - b, h], U = [0, Math.round(g * q), Math.round(L - d * q), Math.round(L)], V = [0, Math.round(t * q), Math.round(H - b * q), Math.round(H)]; x.imageSmoothingQuality = 'high';
	for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (U[i + 1] > U[i] && V[j + 1] > V[j]) { const dx = i < 2 ? 1 : 0, dy = j < 2 ? 1 : 0; x.clearRect(U[i], V[j], U[i + 1] - U[i], V[j + 1] - V[j]); x.drawImage(s, X[i], Y[j], X[i + 1] - X[i] + dx, Y[j + 1] - Y[j] + dy, U[i], V[j], U[i + 1] - U[i] + dx, V[j + 1] - V[j] + dy); }
};
/** la place du dedans (la face d'une enseigne, le fond d'une vitrine, la gorge d'un rail) dans une pièce de l x h */
export const dedans = (nom: string, l: number, h: number, e = 1) => { const F = PIECES[nom], [fx, fy, fl, fh] = F.face!, [x, y, dl, dh] = F.dedans || F.face!; return {x: (x - fx) * e, y: (y - fy) * e, l: l - (fl - dl) * e, h: h - (fh - dh) * e}; };
/** une pièce en vraie 3D à la taille voulue : `l` x `h` = sa face avant (l'ombre et la tranche dépassent tout autour) ; `e` = l'épaisseur
 *  et l'arrondi (1 : ceux de l'atelier, 0.5 : deux fois plus fins) ; `teintes` = une couleur par partie */
export const Piece: React.FC<{nom: string; l: number; h: number; teintes: string[]; e?: number; style?: React.CSSProperties; fond?: React.ReactNode; rayon?: number; children?: React.ReactNode}> = ({nom, l, h, teintes, e = 1, style, fond, rayon = 40, children}) => {
	const F = PIECES[nom], ref = useRef<HTMLCanvasElement>(null), ref2 = useRef<HTMLCanvasElement>(null), la = useImages([`objets/${nom}.webp`, ...(F.r ? [`objets/${nom}-r.webp`] : [])]);
	const [fx, fy, fl, fh] = F.face || [0, 0, F.l, F.h], fixe = !F.coins, k = fixe ? l / fl : e, L = fixe ? F.l * k : l + (F.l - fl) * e, H = fixe ? F.h * k : h + (F.h - fh) * e, cle = teintes.join('|'), D = fond !== undefined ? dedans(nom, l, h, e) : null;
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la) return; const s = peindre(nom, teintes); if (!s) return; c.width = Math.round(L); c.height = Math.round(H); const x = c.getContext('2d')!;
		if (F.coins) etirer(x, s, F.coins, L, H, e); else { x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, L, H); }
		const c2 = ref2.current, o = c2 && ombreDuCreux(nom); if (c2 && o && F.coins) { c2.width = Math.round(L); c2.height = Math.round(H); etirer(c2.getContext('2d')!, o, F.coins, L, H, e); }
	}, [nom, cle, Math.round(L), Math.round(H), la, e]);
	const place: React.CSSProperties = {position: 'absolute', left: -fx * k, top: -fy * k, width: L, height: H, pointerEvents: 'none'};
	return (
		<div style={{position: 'relative', width: l, height: h, flex: 'none', ...style}}>
			<canvas ref={ref} style={place} />
			{D && <div style={{position: 'absolute', left: D.x, top: D.y, width: D.l, height: D.h, overflow: 'hidden', borderRadius: rayon * e}}>{fond}</div>}
			{D && <canvas ref={ref2} style={place} />}
			{children !== undefined && <div style={{position: 'absolute', inset: 0}}>{children}</div>}
		</div>
	);
};
/** une grande touche : relevée, à mi-course ou enfoncée (`appui` de 0 à 1) */
export const Touche: React.FC<{l: number; h: number; couleur: string; appui?: number; e?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({l, h, couleur, appui = 0, e = 1, style, children}) => {
	const [nom, dy] = appui < 0.34 ? ['touche-haut', 0] : appui < 0.75 ? ['touche-mi', 10.9] : ['touche-bas', 19.6];
	return <Piece nom={nom as string} l={l} h={h} e={e} teintes={[couleur]} style={{transform: `translateY(${((dy as number) * e).toFixed(1)}px)`, ...style}}>{children}</Piece>;
};

// ---------- les objets du sujet, en 3D ----------
/** « 🦁 » → l'objet 3D livré avec Clap (Fluent Emoji de Microsoft, licence MIT), ou null s'il n'existe pas. `plat` : le même, dessiné à plat (la 2D) */
export const fichierEmo = (e: string, plat = A_PLAT): string | null => { const n = Array.from(e.trim()).map((c) => c.codePointAt(0)!).filter((c) => c !== 0xfe0f && !(c >= 0x1f3fb && c <= 0x1f3ff)).map((c) => c.toString(16).padStart(4, '0')).join('-'); return !EMOS.has(n) ? null : plat && !SANS_PLAT.has(n) ? `objets/plat/${n}.svg` : `objets/emo/${n}.webp`; };
/** l'ombre d'un objet là où il touche le sol : c'est elle qui le pose, jamais une lueur */
export const OmbreSol: React.FC<{l: number; h?: number; force?: number; style?: React.CSSProperties}> = ({l, h = l * 0.2, force = 0.5, style}) => <div style={{position: 'absolute', left: -l / 2, top: -h / 2, width: l, height: h, ...(A_PLAT ? {background: `rgba(10,5,24,${(force * 0.5).toFixed(3)})`, clipPath: 'ellipse(39% 34% at 50% 50%)'} : {background: `radial-gradient(50% 50% at 50% 50%, rgba(10,5,24,${force}) 0%, rgba(10,5,24,${(force * 0.55).toFixed(3)}) 45%, rgba(10,5,24,0) 100%)`}), ...style}} />;
const CADRES = new Map<string, {x: number; y: number; l: number; h: number; c: string}>(), PLEIN = {x: 0.06, y: 0.06, l: 0.88, h: 0.88, c: '#8fa3d8'};
/** ce qu'on voit vraiment d'un objet dans son image, sans ses marges (en parts de l'image), pour le poser au sol au point près, à sa vraie taille ;
 *  et `c`, sa couleur la plus franche, pour choisir un fond qui le fait ressortir */
export const useCadre = (e: string) => {
	const f = fichierEmo(e); useImages(f ? [f] : []); if (!f) return PLEIN;
	const deja = CADRES.get(f), im = PRETES.get(f); if (deja || !im) return deja || PLEIN;
	const n = 128, c = toileDe(n, n), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0, n, n); const p = x.getImageData(0, 0, n, n).data; let g = n, d = 0, h = n, b = 0, r = 0, v = 0, u = 0, w = 1e-6;
	for (let i = 0; i < n * n; i++) if (p[i * 4 + 3] > 90) { const X = i % n, Y = (i - X) / n; if (X < g) g = X; if (X >= d) d = X + 1; if (Y < h) h = Y; if (Y >= b) b = Y + 1; const [R, V, B] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]], q = (Math.max(R, V, B) - Math.min(R, V, B)) / 255 + 0.02; r += R * q; v += V * q; u += B * q; w += q; }
	const q = d > g ? {x: g / n, y: h / n, l: (d - g) / n, h: (b - h) / n, c: '#' + [r, v, u].map((k) => Math.round(k / w).toString(16).padStart(2, '0')).join('')} : PLEIN; CADRES.set(f, q); return q;
};
/** un objet debout : ses pieds touchent exactement le point (0, 0) du parent ; `h` et `l` : la hauteur et la largeur qu'on voit, au plus */
export const Debout: React.FC<{e: string; h: number; l?: number; ombre?: number; saut?: number; style?: React.CSSProperties; secours?: React.ReactNode}> = ({e, h, l = h * 1.25, ombre = 0, saut = 0, style, secours}) => {
	const c = useCadre(e), T = Math.min(h / c.h, l / c.l), w = c.l * T, haut = Math.max(8, w * 0.17);
	return (
		<>
			{ombre > 0 && <OmbreSol l={w * 1.04 * (1 - saut / 900)} h={haut} force={Math.max(0, ombre - saut / 420)} style={{left: -w * 0.52 * (1 - saut / 900), top: -haut * 0.56}} />}
			<Emo e={e} taille={T} secours={secours} style={{position: 'absolute', left: -(c.x + c.l / 2) * T, top: -(c.y + c.h) * T - saut, transformOrigin: `${((c.x + c.l / 2) * 100).toFixed(2)}% ${((c.y + c.h) * 100).toFixed(2)}%`, ...style}} />
		</>
	);
};
/** un objet 3D : un carré de `taille` de côté, posé comme un bloc ordinaire (pour le centrer sur un point : `Debout`, ou `left` et `top` à −taille / 2) ; `pose` : son ombre au sol, sous lui */
export const Emo: React.FC<{e: string; taille: number; pose?: boolean; style?: React.CSSProperties; secours?: React.ReactNode}> = ({e, taille, pose, style, secours}) => {
	const f = fichierEmo(e); if (!f && !secours) signaler('émoji', e, 'à plat');
	return (
		<div style={{position: 'relative', width: taille, height: taille, flex: 'none', ...style}}>
			{pose && <OmbreSol l={taille * 0.86} h={taille * 0.17} style={{left: taille * 0.09, top: taille * 0.86}} />}
			{f ? <Img src={staticFile(f)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain'}} /> : secours || <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: taille * 0.8, lineHeight: 1}}>{e}</div>}
		</div>
	);
};

// ---------- les plateaux : de vrais décors, peints aux couleurs de la chaîne ----------
export type NomPlateau = 'papier' | 'carreaux' | 'points' | 'eventail' | 'cannele' | 'arches' | 'escalier' | 'rideau' | 'table' | 'arene' | 'duel' | 'studio' | 'nuages' | 'livre' | 'etabli';
export const Plateau: React.FC<{nom: NomPlateau; teintes: string[]; t?: number; style?: React.CSSProperties}> = ({nom, teintes, t = 0, style}) => {
	const f = `plateau-${nom}`, ref = useRef<HTMLCanvasElement>(null), la = useImages([`objets/${f}.webp`, ...(PIECES[f]?.r ? [`objets/${f}-r.webp`] : [])]);
	useLayoutEffect(() => { const c = ref.current, s = la ? peindre(f, teintes) : null; if (!c || !s) return; c.width = s.width; c.height = s.height; c.getContext('2d')!.drawImage(s, 0, 0); }, [f, teintes.join('|'), la]);
	return <canvas ref={ref} style={{position: 'absolute', left: -21.5, top: -38.5, width: 1123, height: 1997, willChange: 'transform', transform: `translate(${(9 * Math.sin(t * 0.32)).toFixed(2)}px, ${(7 * Math.cos(t * 0.27)).toFixed(2)}px) scale(${(1.004 + 0.012 * (0.5 - 0.5 * Math.cos(t * 0.2))).toFixed(4)})`, ...style}} />;
};

// ---------- les lettres en relief ----------
export const distances = (A: Float32Array, l: number, h: number): Float32Array => {   // la distance de chaque point de la lettre à son bord
	const INF = 1e12, f = new Float64Array(l * h), n = Math.max(l, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), o = new Float64Array(n);
	for (let i = 0; i < f.length; i++) f[i] = A[i] > 0.5 ? INF : 0;
	const passe = (m: number) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (k > 0 && s <= z[k]) { k--; s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; o[q] = (q - v[k]) ** 2 + g[v[k]]; } };
	for (let x = 0; x < l; x++) { for (let y = 0; y < h; y++) g[y] = f[y * l + x]; passe(h); for (let y = 0; y < h; y++) f[y * l + x] = o[y]; }
	const D = new Float32Array(l * h); for (let y = 0; y < h; y++) { for (let x = 0; x < l; x++) g[x] = f[y * l + x]; passe(l); for (let x = 0; x < l; x++) D[y * l + x] = Math.sqrt(o[x]); }
	return D;
};
export const flouter = (a: Float32Array, l: number, h: number, r: number) => { const b = new Float32Array(a.length), n = 2 * r + 1; for (let p = 0; p < 2; p++) { for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < l; x++) { s += a[y * l + Math.min(l - 1, x + r)] || 0; if (x - r - 1 >= 0) s -= a[y * l + x - r - 1]; if (x >= 0) b[y * l + x] = s / n; } } for (let x = 0; x < l; x++) { let s = 0; for (let y = -r; y < h; y++) { s += b[Math.min(h - 1, y + r) * l + x] || 0; if (y - r - 1 >= 0) s -= b[(y - r - 1) * l + x]; if (y >= 0) a[y * l + x] = s / n; } } } return a; };
export type Matiere = 'email' | 'metal' | 'mat';
/** le volume d'un objet découpé : sa couleur, sa tranche (`cote`, `ep`), l'arrondi de ses bords, sa matière, son ombre portée */
export type Volume = {couleur: string; cote?: string; ep?: number; biseau?: number; matiere?: Matiere; ombre?: number};
/** donne une vraie épaisseur à ce qui est dessiné dans `a` (une silhouette blanche sur du vide) : bords arrondis, lumière d'en haut à gauche,
 *  tranche, ombre portée ; `t` et `haut` : le haut et la hauteur du dessin dans l'image (le dégradé de la face) */
export const mouler = (a: HTMLCanvasElement, {couleur, cote = ombree(couleur, 0.52), ep = 12, biseau = 8, matiere = 'email', ombre = 14}: Volume, t = 0, haut = a.height): HTMLCanvasElement => {
	if (A_PLAT) {   // une lettre à plat : sa face d'une seule couleur, et sa tranche nette dessous
		const c = toileDe(a.width, a.height), g = c.getContext('2d')!, teinter = (q: string) => { const u = toileDe(a.width, a.height), w = u.getContext('2d')!; w.drawImage(a, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = q; w.fillRect(0, 0, u.width, u.height); return u; }, bas = teinter(cote);
		for (let k = Math.round(ep); k >= 1; k--) g.drawImage(bas, 0, k); g.drawImage(teinter(couleur), 0, 0); return c;
	}
	const l = a.width, h = a.height, x = a.getContext('2d', {willReadFrequently: true})!, d = x.getImageData(0, 0, l, h), p = d.data, A = new Float32Array(l * h); for (let i = 0; i < A.length; i++) A[i] = p[i * 4 + 3] / 255;
	const D = distances(A, l, h), Z = new Float32Array(l * h); for (let i = 0; i < Z.length; i++) if (A[i] > 0) { const k = Math.min(1, (D[i] - 0.5 + A[i]) / biseau); Z[i] = biseau * 0.8 * Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k))); } flouter(Z, l, h, Math.max(1, Math.round(biseau * 0.12)));
	const G = gamme(couleur), LX = -0.46, LY = -0.62, LZ = 0.64, HX = LX * 0.6, HY = LY * 0.6, HZ = 0.9, hn = Math.hypot(HX, HY, HZ);
	for (let y = 1; y < h - 1; y++) for (let q = 1; q < l - 1; q++) {
		const i = y * l + q; if (A[i] <= 0) continue; const nx = -(Z[i + 1] - Z[i - 1]) * 0.75, ny = -(Z[i + l] - Z[i - l]) * 0.75, n = 1 / Math.hypot(nx, ny, 1), dif = Math.max(0, (nx * LX + ny * LY + LZ) * n), sp = Math.max(0, ((nx * HX + ny * HY + HZ) * n) / hn); let v: number;
		if (matiere === 'metal') { const e = ny * n * 1.5 + nx * n * 0.5 + (y / h - 0.5) * 0.9; v = 0.60 + 0.26 * Math.sin(e * 5.2 + 0.5) + 0.12 * Math.sin(e * 11 + 1.3) + 0.30 * sp ** 26; }
		else { v = PIVOT * (0.40 + 0.60 * Math.min(1.25, dif / LZ)) + (matiere === 'mat' ? 0.03 : 0.12) * (1 - (y - t) / haut - 0.5) + (matiere === 'mat' ? 0.04 : 0.34) * sp ** 60; if (nx * n * LX + ny * n * LY > 0.18) v += matiere === 'mat' ? 0.04 : 0.09; }
		const w = Math.max(0, Math.min(255, Math.round(v * 255))) * 3; p[i * 4] = G[w]; p[i * 4 + 1] = G[w + 1]; p[i * 4 + 2] = G[w + 2];
	}
	x.putImageData(d, 0, 0);
	// la tranche : la même lettre, plus sombre, glissée vers le bas ; puis l'ombre sur ce qu'il y a derrière
	const s = toileDe(l, h), y2 = s.getContext('2d')!; const silhouette = (c: string) => { const u = toileDe(l, h), w = u.getContext('2d')!; w.drawImage(a, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = c; w.fillRect(0, 0, l, h); return u; };
	if (ombre > 0) { const u = silhouette('rgba(10,5,24,.62)'); y2.filter = `blur(${(ombre * 0.42).toFixed(1)}px)`; y2.drawImage(u, ombre * 0.55, ep + ombre * 0.75); y2.filter = 'none'; }
	const bas = silhouette(melange(cote, '#0a0518', 0.42)), milieu = silhouette(cote); for (let k = Math.round(ep); k >= 1; k--) y2.drawImage(k > ep * 0.72 ? bas : milieu, 0, k); y2.drawImage(a, 0, 0);
	return s;
};
type Lettres = {c: HTMLCanvasElement; g: number; t: number; l: number; h: number};
const LETTRES = new Map<string, Lettres>();
/** un mot avec une vraie épaisseur */
const sculpter = (texte: string, police: string, graisse: number, taille: number, couleur: string, cote: string, ep: number, biseau: number, matiere: Matiere, ombre: number, serre: number, italique = false): Lettres => {
	const cle = [texte, police, graisse, taille, couleur, cote, ep, biseau, matiere, ombre, serre, italique].join('|'), deja = LETTRES.get(cle); if (deja) return deja;
	const mesure = toileDe(4, 4).getContext('2d')!, pol = `${italique ? 'italic ' : ''}${graisse} ${taille}px ${police}`; mesure.font = pol; (mesure as unknown as {letterSpacing: string}).letterSpacing = `${serre}px`; const M = mesure.measureText(texte), larg = Math.ceil(M.width), haut = Math.ceil(M.fontBoundingBoxAscent + M.fontBoundingBoxDescent), g = Math.ceil(8 + taille * 0.06), t = Math.ceil(8 + taille * 0.04), b = Math.ceil(ep + ombre * 1.5 + 14), l = larg + 2 * g + Math.ceil(ombre), h = haut + t + b;
	const a = toileDe(l, h), x = a.getContext('2d', {willReadFrequently: true})!; x.font = pol; (x as unknown as {letterSpacing: string}).letterSpacing = `${serre}px`; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(texte, g, t + M.fontBoundingBoxAscent);
	const R = {c: mouler(a, {couleur, cote, ep, biseau, matiere, ombre}, t, haut), g, t, l, h}; LETTRES.set(cle, R); return R;
};
const GENERIQUES = /^(sans-serif|serif|monospace|system-ui|Georgia|Arial|Helvetica)$/i;
/** la police est-elle vraiment dans la page ? (`document.fonts.check` répond « oui » pour une police qu'il ne connaît pas encore) */
const policeLa = (n: string) => { if (GENERIQUES.test(n)) return true; let la = false; document.fonts.forEach((f) => { if (f.family.replace(/["']/g, '') === n) la = true; }); return la; };
const policeSure = (police: string) => { const n = police.split(',')[0].replace(/["']/g, '').trim(); return policeLa(n) ? null : new Promise<void>((ok) => { const fin = Date.now() + 9000, voir = () => { if (policeLa(n) || Date.now() > fin) ok(); else setTimeout(voir, 12); }; voir(); }); };
/** à appeler dans un dessin qui mesure ses mots : l'image attend la police, puis se refait avec les vraies largeurs */
/** attend que la police soit là ; rend 1 dès qu'elle vient d'arriver (à mettre dans la clé de ce qui a été peint avant elle) */
export const usePolice = (police: string) => {
	const [venue, bouge] = useState(0);
	useLayoutEffect(() => { const p = policeSure(police); if (!p) return undefined; const h = delayRender('police mesurée'); let vif = true; p.then(() => { if (vif) bouge(1); setTimeout(() => continueRender(h), 0); }); return () => { vif = false; }; }, [police]);
	return venue;
};
let REGLE: CanvasRenderingContext2D | null = null;
/** la largeur d'un texte, en pixels */
export const largeurDe = (texte: string, police: string, taille: number, graisse = 400, serre = 0) => { const g = REGLE || (REGLE = toileDe(4, 4).getContext('2d')!); g.font = `${graisse} ${taille}px ${police}`; (g as unknown as {letterSpacing: string}).letterSpacing = `${serre}px`; return g.measureText(texte).width; };
/** un mot (ou un nombre) en relief. Le vrai texte reste dans la page, invisible : les contrôles de Clap le lisent toujours */
export const Relief: React.FC<{texte: string; taille: number; couleur?: string; cote?: string; police?: string; graisse?: number; ep?: number; biseau?: number; matiere?: Matiere; ombre?: number; serre?: number; italique?: boolean; style?: React.CSSProperties}> = ({texte, taille, couleur = '#ffffff', cote, italique = false, police = POLICE_TITRE, graisse = 900, ep = Math.round(taille * 0.09), biseau = Math.max(2, taille * 0.055), matiere = 'email', ombre = Math.round(taille * 0.12), serre = 0, style}) => {
	const ref = useRef<HTMLCanvasElement>(null), [pret, bouge] = useState(0), bord = cote || ombree(couleur, 0.52);
	useLayoutEffect(() => { const p = policeSure(police); if (!p) { bouge(1); return undefined; } const h = delayRender('police en relief'); let vif = true; p.then(() => { if (vif) bouge(1); setTimeout(() => continueRender(h), 0); }); return () => { vif = false; }; }, [police]);
	useLayoutEffect(() => { const c = ref.current; if (!c || !pret) return; const L = sculpter(texte, police, graisse, taille, couleur, bord, ep, biseau, matiere, ombre, serre, italique); c.width = L.l; c.height = L.h; c.style.left = `${-L.g}px`; c.style.top = `calc(50% - ${((L.h - L.t - Math.ceil(ep + ombre * 1.5 + 14)) / 2 + L.t).toFixed(1)}px)`; c.style.width = `${L.l}px`; c.style.height = `${L.h}px`; c.getContext('2d')!.drawImage(L.c, 0, 0); }, [pret, texte, police, graisse, taille, couleur, bord, ep, biseau, matiere, ombre, serre, italique]);
	return <span style={{position: 'relative', display: 'inline-block', whiteSpace: 'pre', fontFamily: police, fontWeight: graisse, fontStyle: italique ? 'italic' : undefined, fontSize: taille, letterSpacing: serre, color: 'transparent', ...style}}>{texte}<canvas ref={ref} style={{position: 'absolute', pointerEvents: 'none', maxWidth: 'none'}} /></span>;
};
/** la plus grande taille où un texte tient dans `l` pixels de large, sur le moins de lignes possible : deux lignes en grand plutôt que
 *  trois, trois plutôt que quatre ; en dessous de 74 % du maximum, une ligne de plus */
export const tailleQuiTient = (texte: string, l: number, max: number, lignes = 3): number => {
	const mots = texte.split(/\s+/).filter(Boolean), large = (m: string) => [...m].reduce((s, c) => s + (/[ilIjtf'’!.,:|1]/.test(c) ? 0.36 : /[mwMWÉÈQO]/.test(c) ? 0.8 : 0.58), 0), L = mots.map(large);
	const combien = (c: number) => { let n = 1, x = 0; for (const w of L) { if (w * c > l) return 99; if (x && x + (0.27 + w) * c > l) { n++; x = w * c; } else x += ((x ? 0.27 : 0) + w) * c; } return n; };
	for (let n = 1; n <= lignes; n++) for (let c = max; c >= (n < lignes ? max * 0.74 : 28); c -= 2) if (combien(c) <= n) return c;
	return 28;
};
/** sur combien de lignes un titre tient à cette taille */
export const lignesDe = (texte: string, taille: number, l: number): number => { let n = 1, x = 0; for (const m of texte.split(/\s+/).filter(Boolean)) { const w = [...m].reduce((s, c) => s + (/[ilIjtf'’!.,:|1]/.test(c) ? 0.36 : /[mwMWÉÈQO]/.test(c) ? 0.8 : 0.58), 0) * taille; if (x && x + 0.27 * taille + w > l) { n++; x = w; } else x += (x ? 0.27 * taille : 0) + w; } return n; };
/** où couper un titre pour que ses lignes soient de longueurs proches (jamais un petit mot tout seul à la fin) : les rangs des mots qui ouvrent une ligne */
export const equilibre = (mots: string[], taille: number, l: number): Set<number> => {
	const L = mots.map((m) => [...m].reduce((s, c) => s + (/[ilIjtf'’!.,:|1]/.test(c) ? 0.36 : /[mwMWÉÈQO]/.test(c) ? 0.8 : 0.58), 0) * taille), esp = taille * 0.27, total = L.reduce((a, b) => a + b + esp, -esp), n = Math.ceil(total / (l * 0.98));
	if (n < 2 || n > 4 || mots.length <= n) return new Set();
	let mieux = Infinity, bon: number[] = [];
	const essai = (debut: number, reste: number, pire: number, c: number[]) => {
		if (pire >= mieux) return;
		if (reste === 1) { const w = L.slice(debut).reduce((a, b) => a + b + esp, -esp), p = Math.max(pire, w); if (p < mieux) { mieux = p; bon = c; } return; }
		let w = -esp; for (let k = debut; k <= mots.length - reste; k++) { w += L[k] + esp; essai(k + 1, reste - 1, Math.max(pire, w), [...c, k + 1]); }
	};
	essai(0, n, 0, []);
	return mieux <= l ? new Set(bon) : new Set();
};
/** un titre en relief sur une ou plusieurs lignes : les mots tombent l'un après l'autre et se posent ; `forts` : les mots dans la couleur vive */
export const TitreRelief: React.FC<{texte: string; t: number; taille: number; l?: number; couleur?: string; vive?: string; forts?: string[]; cote?: string; pas?: number; police?: string; matiere?: Matiere; ep?: number; aligne?: 'center' | 'flex-start'; style?: React.CSSProperties}> = ({texte, t, taille, l = 960, couleur = '#ffffff', vive, forts = [], cote, pas = 0.06, police, matiere, ep, aligne = 'center', style}) => {
	const F = new Set(forts.flatMap((f) => f.toLowerCase().split(/\s+/))), mots = texte.split(/\s+/).filter(Boolean), coupes = equilibre(mots, taille, l);
	return (
		<div style={{display: 'flex', flexWrap: 'wrap', justifyContent: aligne, alignItems: 'center', columnGap: taille * 0.27, rowGap: taille * 0.1, width: l, ...style}}>
			{mots.map((m, i) => { const u = Math.min(1, Math.max(0, (t - i * pas) / 0.4)), k = 1 - (1 - u) ** 3, e = u < 1 ? 0 : 0.05 * Math.exp(-(t - i * pas - 0.4) * 10) * Math.cos((t - i * pas - 0.4) * 28), fort = vive && F.has(m.toLowerCase().replace(/[^\p{L}\p{N}%€'’-]/gu, ''));
				return <span key={i} style={{display: 'inline-block', opacity: Math.min(1, Math.max(0, (t - i * pas) / 0.08)), transformOrigin: '50% 100%', transform: `translateY(${((1 - k) * -70).toFixed(1)}px) scale(${(1 + e).toFixed(4)}, ${(1 - e).toFixed(4)})`}}><Relief texte={m} taille={taille} couleur={fort ? vive : couleur} cote={fort ? undefined : cote} police={police} matiere={matiere} ep={ep} /></span>; }).flatMap((e, i) => (coupes.has(i) ? [<span key={'l' + i} style={{flexBasis: '100%', height: 0, marginTop: -taille * 0.1}} />, e] : [e]))}
		</div>
	);
};
