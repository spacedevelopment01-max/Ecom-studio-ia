// La course éliminatoire (style course). Tout est calculé par outils/physique/course.py : medias/course.json (les
// équipes, le mur, les éliminations, le vainqueur) et medias/course.bin (la position de chaque bille, 60 fois par
// seconde). Ici on dessine : un petit stade de marbre vu d'en haut (atelier3d/stade.py), un mur de blocs émaillés qui
// s'écaillent puis cèdent, des billes laquées aux couleurs des drapeaux (des bandes, jamais de logo), les supporters qui
// tombent avec leur pays, l'ardoise « Encore en course », la rigole où restent les éliminées, et le vainqueur que la
// physique a désigné. Aucune lueur : ce qui attire l'œil, ce sont les objets.
// Dans plans.tsx :  import {Course} from '../formats';   export const PLANS = [[0, <duree>, () => <Course />]];
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {ressort} from './base';
import {useDonnees, useOctets, hasard, borne, toile, typo, rgbDe, IPS} from './physique';
import {doux, file, mele, pose, rebond} from '../vie';
import {ACCENT, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {colorer, fichierEmo, gamme, imageDe, largeurDe, useImages, usePolice} from '../relief';
import {Mots, Toile} from '../toile';
import {BRICOLAGE, MANUSCRITE, usePolicesA} from './trait';
import {email, enLignes, MotsEmail, type Email} from './planter';
import {enCraie, etirer, faceBille, jourBille, ombreBille, poserBille, type Pinceau} from './billes';

type Equipe = {nom: string; sens: 'h' | 'v' | 'croix' | 'croix2' | 'plus' | 'disque'; bandes: string[]};
// fissure = déjà abîmé au départ ; tombe = il cède tout seul (courses longues), après une seconde à trembler
type Bloc = {casse: number | null; coups: number[]; pv: number; fissure?: boolean; tombe?: boolean};
type SceneCourse = {accroche: string; centre: [number, number]; ra: number; ep: number; nbBlocs: number; angle0: number; omega: number; bumper: number; rayon: number;
	hz: number; nbEch: number; equipes: Equipe[]; elim: (number | null)[]; vainqueur: number; tv: number; duree: number; blocs: Bloc[]; chute?: number; graine: number};

/* ---------- les drapeaux, dessinés simplement ---------- */
export function dessinerDrapeau(c: CanvasRenderingContext2D, e: Equipe, x: number, y: number, r: number) {
	c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
	const b = e.bandes, L = 2 * r, X = x - r, Y = y - r;
	if (e.sens === 'h' || e.sens === 'v') {
		b.forEach((col, i) => {
			c.fillStyle = col;
			if (e.sens === 'h') c.fillRect(X, Y + (L * i) / b.length - 0.5, L, L / b.length + 1);
			else c.fillRect(X + (L * i) / b.length - 0.5, Y, L / b.length + 1, L);
		});
	} else if (e.sens === 'disque') {
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L);
		c.fillStyle = b[1]; c.beginPath(); c.arc(x - r * 0.06, y, r * 0.42, 0, Math.PI * 2); c.fill();
	} else if (e.sens === 'plus') {
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L); c.fillStyle = b[1];
		c.fillRect(x - r * 0.18, y - r * 0.58, r * 0.36, r * 1.16); c.fillRect(x - r * 0.58, y - r * 0.18, r * 1.16, r * 0.36);
	} else {
		// croix nordique, décalée vers la gauche
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L);
		const cx = x - r * 0.28;
		const croix = (col: string, w: number) => { c.fillStyle = col; c.fillRect(cx - w / 2, Y, w, L); c.fillRect(X, y - w / 2, L, w); };
		if (e.sens === 'croix2') { croix(b[1], r * 0.5); croix(b[2], r * 0.26); } else croix(b[1], r * 0.36);
	}
	c.restore();
}
export const MiniDrapeau: React.FC<{e: Equipe; taille: number; eteint?: boolean}> = ({e, taille, eteint}) => {
	const ref = React.useRef<HTMLCanvasElement>(null);
	React.useLayoutEffect(() => { const c = ref.current?.getContext('2d'); if (c) { c.clearRect(0, 0, taille * 2, taille * 2); dessinerDrapeau(c, e, taille, taille, taille - 1); } });
	return <canvas ref={ref} width={taille * 2} height={taille * 2} style={{width: taille, height: taille, borderRadius: '50%', boxShadow: '0 0 0 2px rgba(255,255,255,0.25)', opacity: eteint ? 0.35 : 1, filter: eteint ? 'grayscale(0.7)' : 'none', flex: 'none'}} />;
};

/* ---------- le stade : cinq sols, pris d'après le tirage (deux courses de suite ne se ressemblent pas) ---------- */
type Salle = {sol: string; teinte: string; plaque: string; creux: [string, string, string]};   // la couleur du stade, celle des plaques, et la trace que laisse une bille : le fond, le bord à l'ombre, le bord au jour
const SALLES: Salle[] = [
	{sol: 'sable', teinte: '#1f8a86', plaque: '#14524f', creux: ['rgba(176,128,70,0.16)', 'rgba(110,70,26,0.30)', 'rgba(255,250,232,0.42)']},
	{sol: 'feutre', teinte: '#e8a13a', plaque: '#16356e', creux: ['rgba(255,255,255,0.018)', 'rgba(6,26,70,0.05)', 'rgba(255,255,255,0.03)']},
	{sol: 'terre', teinte: '#2f6fb3', plaque: '#6b2416', creux: ['rgba(120,44,16,0.12)', 'rgba(74,22,4,0.22)', 'rgba(255,214,184,0.24)']},
	{sol: 'herbe', teinte: '#d9413a', plaque: '#184a28', creux: ['rgba(226,255,190,0.025)', 'rgba(16,44,4,0.07)', 'rgba(236,255,206,0.045)']},
	{sol: 'velours', teinte: '#3aa07c', plaque: '#3a1e66', creux: ['rgba(255,240,255,0.022)', 'rgba(20,2,44,0.07)', 'rgba(255,236,255,0.045)']},
];
const O = (n: string) => `objets/decor-stade_${n}.webp`;
const clair = (h: string) => { const [r, g, b] = rgbDe(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** la couleur qui représente une équipe (confettis, supporters) : la plus vive de son drapeau, jamais le noir ni le blanc s'il y en a une autre */
export const couleurVive = (e: {bandes: string[]}) => [...e.bandes].sort((a, b) => { const v = (h: string) => { const [r, g, b2] = rgbDe(h); return Math.max(r, g, b2) - Math.min(r, g, b2) + (clair(h) > 0.2 ? 30 : 0); }; return v(b) - v(a); })[0];
/** la bille d'une équipe : son drapeau en fait le tour, presque de face, pour que chaque bande se voie (on doit reconnaître son pays d'un coup d'œil) */
const boule = (e: Equipe, R: number) => faceBille(e.nom, R, (g, T) => dessinerDrapeau(g, e, 0, 0, T * 1.42), 0.07, -0.1);

/* ---------- les supporters : des pions laqués, assis par petits groupes (les nombres sont ceux de atelier3d/stade.py) ---------- */
const HAUT = 16, R0 = 5.05, PAS = 0.62, Z0 = 0.30, MONTE = 0.26, RANGS = 10, ALLEES = 14, CASE = 130;
type Place = {x: number; y: number; k: number; vue: number; eq: number; col: string; ph: number; r: number; vif: boolean};
const asseoir = (S: SceneCourse, vives: string[]): Place[] => {
	const L: Place[] = [], [cx, cy] = S.centre, n = S.equipes.length;
	for (let i = 0; i < RANGS; i++) {
		const r = R0 + PAS * i + 0.33, m = HAUT / (HAUT - Z0 - MONTE * i), nb = Math.floor((((2 * Math.PI) / ALLEES) * r - 0.62) / 0.42);
		for (let s = 0; s < ALLEES; s++) for (let j = 0; j < nb; j++) {
			const a = (2 * Math.PI * s) / ALLEES + ((j - (nb - 1) / 2) * 0.42) / r, h = i * 977 + s * 61 + j * 7.3, x = cx + Math.cos(a) * r * m * 100, y = cy - Math.sin(a) * r * m * 100;
			if (x < -30 || x > 1110 || y < -60 || y > 1980 || hasard(h) > 0.84) continue;
			const eq = (s * 3 + (i < 3 ? 0 : i < 6 ? 1 : 2) + Math.floor(S.graine % 97)) % n, b = S.equipes[eq].bandes;
			L.push({x, y, k: m * (0.94 + 0.12 * hasard(h * 1.7)), vue: ((Math.round((a * 12) / Math.PI) % 24) + 24) % 24, eq, col: hasard(h * 2.3) < 0.5 ? vives[eq] : b[j % b.length], ph: hasard(h * 3.1), r: r * m * 100, vif: hasard(h * 4.7) < (i < 2 ? 0.2 : 0.07)});
		}
	}
	return L;
};
let ATLAS: {a: Uint8ClampedArray; r: Uint8ClampedArray} | null = null;
const PIONS = new Map<string, HTMLCanvasElement>();
/** un supporter peint à la couleur de son équipe : `vue` = sa direction (24 en tout), +24 quand il est tombé */
const pion = (vue: number, col: string): HTMLCanvasElement => {
	const cle = vue + col, deja = PIONS.get(cle); if (deja) return deja;
	if (!ATLAS) { const lire = (n: string) => { const c = toile(12 * CASE, 4 * CASE), g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(imageDe(O(n))!, 0, 0); return g.getImageData(0, 0, 12 * CASE, 4 * CASE).data; }; ATLAS = {a: lire('pions'), r: lire('pions-r')}; }
	const c = toile(CASE), g = c.getContext('2d')!, d = toile(CASE), h = d.getContext('2d')!, D = h.createImageData(CASE, CASE), p = D.data, G = gamme(col), X = (vue % 12) * CASE, Y = Math.floor(vue / 12) * CASE, a = (vue % 24) * (Math.PI / 12), couche = vue > 23;
	for (let j = 0; j < CASE; j++) for (let i = 0; i < CASE; i++) {
		const s = ((Y + j) * 12 * CASE + X + i) * 4, o = (j * CASE + i) * 4, m = ATLAS.r[s] / 255, v = Math.round(ATLAS.a[s] * 0.2126 + ATLAS.a[s + 1] * 0.7152 + ATLAS.a[s + 2] * 0.0722) * 3;
		for (let q = 0; q < 3; q++) p[o + q] = ATLAS.a[s + q] + (G[v + q] - ATLAS.a[s + q]) * m; p[o + 3] = ATLAS.a[s + 3];
	}
	h.putImageData(D, 0, 0); g.save(); g.translate(CASE / 2 + 9 + (couche ? 0 : -Math.cos(a) * 14), CASE / 2 + 12 + (couche ? 0 : Math.sin(a) * 14)); g.rotate(-a); g.scale(couche ? 1.75 : 1.15, 1);
	const q = g.createRadialGradient(0, 0, 4, 0, 0, 27); q.addColorStop(0, 'rgba(30,14,4,0.55)'); q.addColorStop(0.6, 'rgba(30,14,4,0.34)'); q.addColorStop(1, 'rgba(30,14,4,0)'); g.fillStyle = q; g.fillRect(-30, -30, 60, 60); g.restore(); g.drawImage(d, 0, 0);
	PIONS.set(cle, c); return c;
};
const poserPion = (g: Pinceau, s: Place, cx: number, cy: number, vue = s.vue, col = s.col, saut = 0) => { const e = 50 * s.k * (1 + saut * 0.10), d = 1 + (saut * 13) / s.r; g.drawImage(pion(vue, col), cx + (s.x - cx) * d - e, cy + (s.y - cy) * d - e, 2 * e, 2 * e); };

/* ---------- le mur : des blocs de grès émaillé ; sous l'émail crème, une couche jaune, puis la terre rouge ---------- */
const EMAIL: [number, number, number][] = [[247, 240, 225], [255, 199, 62], [206, 54, 44]], RB = 1.7;
const BLOCS = new Map<string, HTMLCanvasElement>();
const GR = new Float32Array(4096).map((_, i) => hasard(i * 3.17));
const bruit = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (a: number, b: number) => GR[(((a * 71 + b * 157) % 4096) + 4096) % 4096]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
/** le dessus d'un bloc, vu couché le long de l'axe : `abime` (0 à 1) dit combien d'émail est parti, `traits` combien de fissures */
const dessusBloc = (k: number, abime: number, traits: number, r1: number, r2: number, da: number): HTMLCanvasElement => {
	const cle = `${k}|${abime.toFixed(3)}|${traits}|${r1}|${r2}|${da}`, deja = BLOCS.get(cle); if (deja) return deja;
	const l = r2 - r1 + 8, h = 2 * Math.sin(da) * r2 + 8, W = Math.ceil(l * RB), H = Math.ceil(h * RB), c = toile(W, H), g = c.getContext('2d')!, D = g.createImageData(W, H), p = D.data;
	for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
		const x = r1 - 4 + (i + 0.5) / RB, y = (j + 0.5) / RB - h / 2, r = Math.hypot(x, y), bord = Math.min(r - r1, r2 - r, (da - Math.abs(Math.atan2(y, x))) * r); if (bord < -1) continue;
		const n = bruit(x / 9 + k * 13, y / 9 + k * 7) * 0.62 + bruit(x / 3.4 + k * 3, y / 3.4) * 0.38, q = n * 0.72 + 0.28 * borne((r - r1) / 40), a = abime * 0.86, b = (abime - 0.4) * 1.05, e = q < b ? 2 : q < a ? 1 : 0, lim = Math.min(Math.abs(q - a), Math.abs(q - b)), s = (lim < 0.012 && abime > 0 ? 0.74 : 1) * (e ? 0.90 + 0.2 * bruit(x / 2, y / 2) : 0.965 + 0.06 * bruit(x / 14, y / 14 + 40)) * (!e && GR[(i * 91 + j * 377 + k) & 4095] > 0.985 ? 0.8 : 1), o = (j * W + i) * 4;
		for (let m = 0; m < 3; m++) p[o + m] = EMAIL[e][m] * s; p[o + 3] = 255 * borne(bord * RB + 0.5);
	}
	g.putImageData(D, 0, 0); g.scale(RB, RB); g.translate(4 - r1, h / 2); g.lineJoin = 'round'; g.lineCap = 'round';
	for (let m = 0; m < traits; m++) {
		let an = -da + 2 * da * (0.12 + 0.76 * ((m * 0.38 + hasard(k * 11)) % 1)); const L = (r2 - r1) * (0.62 + 0.36 * hasard(k * 5 + m)), P = [[r1 + 1, an]]; for (let q = 1; q < 6; q++) { an += (hasard(k * 3 + m * 7 + q * 5) - 0.5) * 0.042; P.push([r1 + (L * q) / 5, an]); }
		for (const [d, col, w] of [[1, 'rgba(255,255,255,0.8)', 1.5], [0, 'rgba(74,34,20,0.92)', 2]] as const) { g.strokeStyle = col; for (let q = 1; q < P.length; q++) { g.lineWidth = w * (1.12 - 0.15 * q); g.beginPath(); g.moveTo(Math.cos(P[q - 1][1]) * P[q - 1][0] + d, Math.sin(P[q - 1][1]) * P[q - 1][0] + d); g.lineTo(Math.cos(P[q][1]) * P[q][0] + d, Math.sin(P[q][1]) * P[q][0] + d); g.stroke(); } }
	}
	if (BLOCS.size > 300) BLOCS.delete(BLOCS.keys().next().value as string); BLOCS.set(cle, c); return c;
};
/** un éclat de grès : une face émaillée, une tranche rouge */
const eclat = (g: Pinceau, x: number, y: number, a: number, s: number, m: number, haut = 0) => {
	g.save(); g.translate(x, y); if (haut > 0) { g.globalAlpha *= 0.35; g.fillStyle = '#1c0a02'; g.beginPath(); g.ellipse(4 + haut * 16, 6 + haut * 20, s * 0.6, s * 0.5, 0, 0, 7); g.fill(); g.globalAlpha /= 0.35; } else { g.fillStyle = 'rgba(24,8,0,0.42)'; g.beginPath(); g.ellipse(2.5, 3.5, s * 0.62, s * 0.5, 0, 0, 7); g.fill(); }
	g.rotate(a); const e = 1 + haut * 0.7; g.scale(e, e); const f = (d: number) => { g.beginPath(); g.moveTo(-s / 2 + d, -s * 0.3 + d); g.lineTo(s * 0.18 + d, -s / 2 + d); g.lineTo(s / 2 + d, s * 0.08 + d); g.lineTo(-s * 0.08 + d, s / 2 + d); g.closePath(); g.fill(); };
	g.fillStyle = m % 3 === 2 ? '#7c1d18' : '#8f2a20'; f(1.6); g.fillStyle = m % 3 === 0 ? '#f6eedd' : m % 3 === 1 ? '#ffc84a' : '#cf3a30'; f(0); g.restore();
};
/** le socle d'un bloc parti : des bandes rouges et crème peintes sur la pierre, la sortie que tout le monde redoute */
const danger = (r1: number, r2: number, da: number) => {
	const cle = `danger|${r1}|${r2}|${da}`, deja = BLOCS.get(cle); if (deja) return deja; const h = 2 * Math.sin(da) * r2 + 8, l = r2 - r1 + 8, c = toile(l * RB, h * RB), g = c.getContext('2d')!; g.scale(RB, RB); g.translate(4 - r1, h / 2); g.beginPath(); g.arc(0, 0, r2 - 2, -da, da); g.arc(0, 0, r1 + 2, da, -da, true); g.closePath(); g.save(); g.clip();
	g.fillStyle = '#e9ddc4'; g.fillRect(r1, -h, l, 2 * h); g.fillStyle = '#c62b2b'; for (let y = -h; y < 2 * h; y += 20) { g.beginPath(); g.moveTo(r1 - 4, y); g.lineTo(r2 + 4, y - 38); g.lineTo(r2 + 4, y - 28); g.lineTo(r1 - 4, y + 10); g.fill(); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(92,58,34,${0.25 + 0.5 * hasard(i)})`; g.fillRect(r1 + l * hasard(i * 3), (hasard(i * 7) - 0.5) * h, 1 + 5 * hasard(i * 5), 1.2); }
	g.restore(); g.strokeStyle = 'rgba(30,10,2,0.5)'; g.lineWidth = 2; g.stroke(); BLOCS.set(cle, c); return c;
};

/* ---------- ce qui arrive, dans l'ordre ---------- */
type Sortie = {t: number; i: number; r0: number; a0: number; da: number};   // une bille éliminée : là où elle sort, et combien elle roule dans la rigole
const RIGOLE = 424, ROULE = 0.95;
const rigole = (o: Sortie, dt: number): [number, number, number] => {   // sa distance au centre, son angle, et combien elle a roulé (0 à 1)
	const u = borne(dt / 0.2), f = (1 - Math.exp(-Math.min(dt, ROULE) / 0.34)) / (1 - Math.exp(-ROULE / 0.34)), saut = u < 1 ? 0 : 9 * Math.exp(-(dt - 0.2) / 0.13) * Math.sin((dt - 0.2) * 24);
	return [o.r0 + (RIGOLE - o.r0) * (1 - (1 - u) ** 2) + saut, o.a0 + o.da * f, f];
};
const POINTS = 480, FIN_SOL = 1.25;   // le milieu du stade tient dans un carré de 960 points, peint un peu plus fin que l'écran (la caméra s'en approche)
type Chantier = {cle: string; k: number; sol: HTMLCanvasElement; foule: HTMLCanvasElement | null; cleFoule: string; fete: HTMLCanvasElement | null; cleFete: string};
const secteur = (g: Pinceau, r1: number, r2: number, a0: number, a1: number) => { g.moveTo(Math.cos(a0) * r2, Math.sin(a0) * r2); g.arc(0, 0, r2, a0, a1); g.arc(0, 0, r1, a1, a0, true); g.closePath(); };

/* ---------- la banderole et l'ardoise ---------- */
/** la banderole de toile, ses mots imprimés dessus ; les derniers mots sont surlignés à la couleur de la chaîne */
export const Banderole: React.FC<{texte: string; accent?: number; y: number; penche?: number; grand?: [number, number, number]; style?: React.CSSProperties}> = ({texte, accent = 0, y, penche = 0, grand = [128, 86, 60], style}) => {
	const venue = usePolice(POLICE_TITRE), la = useImages([O('banderole')]), M = texte.split(' ').filter(Boolean), nA = Math.min(accent, M.length);
	const {T, L} = useMemo(() => {
		const long = (x: string[], t: number) => largeurDe(x.join(' '), POLICE_TITRE, t), couper = (n: number): string[][] => { if (n === 1) return [M]; let b: string[][] = [M], d = 1e9; for (let i = 1; i < M.length; i++) { const R = n === 2 ? [M.slice(0, i), M.slice(i)] : M.length - i > 1 ? [M.slice(0, i), ...[1].flatMap(() => { let bb: string[][] = [M.slice(i)], dd = 1e9; for (let j = i + 1; j < M.length; j++) { const q = [M.slice(i, j), M.slice(j)], w = Math.max(...q.map((x) => long(x, 50))); if (w < dd) { dd = w; bb = q; } } return bb; })] : [M.slice(0, i), M.slice(i)], w = Math.max(...R.map((x) => long(x, 50))); if (w < d) { d = w; b = R; } } return b; };
		let m = {T: 0, L: [M] as string[][]}; for (let n = 1; n <= Math.min(3, M.length); n++) { const R = couper(n), t = Math.min(grand[n - 1], (880 / Math.max(1, ...R.map((x) => long(x, 100)))) * 100); if (t > m.T + 4) m = {T: Math.floor(t), L: R}; } return m;
	}, [texte, venue]);
	const pas = T * 1.04, y0 = -((L.length - 1) * pas) / 2; let vus = 0;
	const peindre = (g: Pinceau) => {
		const im = imageDe(O('banderole')); if (!im) return; g.drawImage(im, 0, 0, 1080, 330); g.translate(540, 162); g.font = `400 ${T}px ${POLICE_TITRE}`; g.textBaseline = 'alphabetic'; let n = 0;
		L.forEach((W, i) => {
			const w = g.measureText(W.join(' ')).width, yb = y0 + i * pas + T * 0.34; let x = -w / 2; const S = W.map((m, j) => { const a = x; x += g.measureText(m + (j < W.length - 1 ? ' ' : '')).width; return {m, a, b: a + g.measureText(m).width, fort: n++ >= M.length - nA}; }), F = S.filter((q) => q.fort);
			if (F.length) { const a = F[0].a - 14, b = F[F.length - 1].b + 14, h0 = yb - T * 0.80, h1 = yb + T * 0.17; g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = ACCENT; g.beginPath(); g.moveTo(a, h0 + 5); for (let k = 0; k <= 12; k++) g.lineTo(a + ((b - a) * k) / 12, h0 + 3 + 5 * hasard(k * 3 + i)); for (let k = 0; k <= 5; k++) g.lineTo(b + 9 * hasard(k * 7 + i) - 2, h0 + ((h1 - h0) * k) / 5); for (let k = 12; k >= 0; k--) g.lineTo(a + ((b - a) * k) / 12, h1 - 5 * hasard(k * 5 + i)); g.closePath(); g.fill(); g.restore(); }
			for (const q of S) { g.fillStyle = q.fort ? (SUR_ACCENT === '#0b1020' ? '#14233f' : SUR_ACCENT) : '#14233f'; g.fillText(q.m, q.a, yb); }
		});
	};
	return (
		<div data-plan="" style={{position: 'absolute', left: 0, top: y - 165, width: 1080, height: 330, transform: penche ? `rotate(${penche.toFixed(2)}deg)` : undefined, ...style}}>
			<Toile local x={0} y={0} l={1080} h={330} cle={`toile|${texte}|${accent}|${venue}|${la}`} peindre={peindre} />
			{L.map((W, i) => { vus += W.length; return <Mots key={i} x={540} y={162 + y0 + i * pas} texte={W.join(' ')} police={POLICE_TITRE} taille={T} pas={1} />; })}
		</div>
	);
};
const chiffre = (n: number, taille: number, couleur: string) => enCraie(`n|${n}|${taille}|${couleur}`, taille * 1.5, taille * 1.2, (g) => { g.font = `400 ${taille}px ${MANUSCRITE}`; g.fillStyle = couleur; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(String(n), taille * 0.75, taille * 0.95); });
const mot = (texte: string, taille: number, couleur = '#f3eee0') => enCraie(`m|${texte}|${taille}|${couleur}`, largeurDe(texte, MANUSCRITE, taille) + 12, taille * 1.35, (g) => { g.font = `400 ${taille}px ${MANUSCRITE}`; g.fillStyle = couleur; g.textBaseline = 'alphabetic'; g.fillText(texte, 4, taille * 0.98); });
const ligneCraie = (g: Pinceau, x0: number, x1: number, y: number, k: number, couleur: string, grosse: number, n: number) => { if (k <= 0) return; g.strokeStyle = couleur; g.lineCap = 'round'; for (let q = 0; q < 2; q++) { g.lineWidth = grosse * (q ? 0.5 : 1); g.globalAlpha = q ? 0.55 : 0.92; g.beginPath(); for (let i = 0; i <= 14 * k; i++) { const u = i / 14, y1 = y + (hasard(n * 5 + i * (q + 1)) - 0.5) * 2.4 + (u - 0.5) * -5 + q * 1.4; g[i ? 'lineTo' : 'moveTo'](x0 + (x1 - x0) * u, y1); } g.stroke(); } g.globalAlpha = 1; };

/** une plaque émaillée posée au milieu de l'écran, qui arrive d'un coup de ressort ; `bille` : la bille de l'équipe, enchâssée au bout */
const Plaque: React.FC<{E: Email; y: number; e?: number; a?: number; cle: string; peindre?: (g: Pinceau) => void}> = ({E, y, e = 1, a = 0, cle, peindre}) => (
	<>
		<Toile local x={540 - E.c.width / 2} y={y - E.c.height / 2} l={E.c.width} h={E.c.height} cle={cle} peindre={(g) => { g.drawImage(E.c, 0, 0); peindre?.(g); }} style={{transform: e === 1 && !a ? undefined : `scale(${Math.max(0, e).toFixed(3)}) rotate(${a.toFixed(2)}deg)`}} />
		{e > 0.5 && <MotsEmail E={E} x={540} y={y} k={Math.min(1, e)} a={a} />}
	</>
);

/** tout ce qui se déduit une fois pour toutes du calcul : où est chaque bille, les sorties, les chocs, ce qui se pose sur le sol */
const preparer = (S: SceneCourse, P: Float32Array) => {
	const n = S.equipes.length, [cx, cy] = S.centre, kMax = S.nbEch - 1, span = (2 * Math.PI) / S.nbBlocs, vives = S.equipes.map(couleurVive);
	const pos = (i: number, tt: number): [number, number] => { const x = borne(tt * S.hz, 0, kMax), k0 = Math.floor(x), k1 = Math.min(kMax, k0 + 1), u = x - k0, a = (k0 * n + i) * 2, b = (k1 * n + i) * 2; return [P[a] + (P[b] - P[a]) * u, P[a + 1] + (P[b + 1] - P[a + 1]) * u]; };
	const route = new Float32Array(n * S.nbEch); for (let k = 1; k < S.nbEch; k++) for (let i = 0; i < n; i++) { const a = (k * n + i) * 2, b = a - 2 * n; route[k * n + i] = route[(k - 1) * n + i] + Math.min(40, Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1])); }
	// les éliminées restent dans la rigole : chacune s'arrête avant de toucher la précédente, jamais derrière l'ardoise ni hors de l'image
	const ordre = S.elim.map((e, i) => [e, i] as const).filter((x): x is readonly [number, number] => x[0] !== null).sort((a, b) => a[0] - b[0]), prises: number[] = [], ecart = (2.12 * S.rayon) / RIGOLE, tour = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
	const libre = (a: number) => { const x = tour(a); return Math.abs(tour(x - Math.PI)) > 0.58 && Math.abs(x) > 0.33 && Math.abs(tour(x + 2.36)) > 0.42 && prises.every((q) => Math.abs(tour(q - x)) > ecart); };
	const sorties: Sortie[] = ordre.map(([e, i]) => { const [x, y] = pos(i, e), [xa, ya] = pos(i, Math.max(0, e - 0.05)), a0 = Math.atan2(y - cy, x - cx), v = ((x - xa) * -Math.sin(a0) + (y - ya) * Math.cos(a0)) / 0.05 / RIGOLE, s = v < 0 ? -1 : 1, vise = s * borne(Math.abs(v) * 0.34, 0.12, 0.8); let da = vise; for (let q = 0; q < 200; q++) { const w = vise + (q % 2 ? -1 : 1) * Math.ceil(q / 2) * 0.035 * s; if (libre(a0 + w)) { da = w; break; } } prises.push(a0 + da); return {t: e, i, r0: Math.hypot(x - cx, y - cy), a0, da}; });
	const plots: number[] = []; if (S.bumper) for (let i = 0; i < n; i++) { let avant = 1e9, venait = false; for (let k = 0; k < S.nbEch; k++) { const a = (k * n + i) * 2, d = Math.hypot(P[a] - cx, P[a + 1] - cy); if (d > avant + 0.01 && venait && avant < S.bumper + S.rayon + 9) plots.push((k - 1) / S.hz); venait = d < avant - 0.01; avant = d; } }
	// ce qui se pose pour de bon sur le sol : les miettes d'émail, les éclats, les billes éliminées ; rangé image par image
	const marques = new Map<number, ((g: Pinceau) => void)[]>(), noter = (tt: number, m: (g: Pinceau) => void) => { const k = Math.ceil(tt * IPS), L = marques.get(k); if (L) L.push(m); else marques.set(k, [m]); };
	S.blocs.forEach((b, k) => {
		b.coups.forEach((c, q) => { const a = S.angle0 + S.omega * c + (k + 0.5) * span; noter(c + 0.3, (g) => { for (let m = 0; m < 4; m++) { const h = k * 17 + q * 5 + m, an = a + (hasard(h) - 0.5) * span * 1.6, d = S.ra - 5 - 46 * hasard(h * 1.9) ** 2, s = 2 + 3.4 * hasard(h * 2.7); g.fillStyle = 'rgba(30,10,0,0.35)'; g.fillRect(Math.cos(an) * d + 1, Math.sin(an) * d + 1.6, s, s * 0.8); g.fillStyle = q < 2 ? '#f6eedd' : m % 2 ? '#ffc84a' : '#cf3a30'; g.fillRect(Math.cos(an) * d, Math.sin(an) * d, s, s * 0.8); } }); });
		if (b.casse !== null) noter(b.casse + 0.5, (g) => { for (const e of debris(k, S.angle0 + S.omega * (b.casse as number) + k * span, span, 1)) eclat(g, e.x, e.y, e.a, e.s, e.m); });
	});
	for (const o of sorties) noter(o.t + ROULE, (g) => { const [r, a] = rigole(o, ROULE), x = Math.cos(a) * r, y = Math.sin(a) * r, R = Math.ceil(S.rayon * 1.3); ombreBille(g, x - 3, y - 4, S.rayon, 1.1); poserBille(g, boule(S.equipes[o.i], R), jourBille(R), x, y, S.rayon, o.da * 0.5); });
	return {n, cx, cy, span, vives, pos, route, sorties, plots: plots.sort((a, b) => a - b), marques, places: asseoir(S, vives), temps: sorties.map((x) => x.t)};
};
export const mecaniqueCourse = {preparer, rigole, ROULE};   // pour les contrôles (tests/clap-334-course.test.ts)

export const Course: React.FC<{accroche?: string; accent?: number; regle?: string; graineVisible?: boolean}> = ({accroche, accent = 2, regle, graineVisible = true}) => {
	const S = useDonnees<SceneCourse>('course.json'), Bn = useOctets('course.bin'), f = useCurrentFrame(), t = f / IPS, pret = usePolicesA(), cv = useRef<HTMLCanvasElement>(null), chantier = useRef<Chantier | null>(null);
	const P = useMemo(() => (Bn ? new Float32Array(Bn) : null), [Bn]), salle = SALLES[Math.abs(Math.floor(S?.graine ?? 0)) % SALLES.length], COURONNE = fichierEmo('👑') as string;
	const la = useImages([O('gradins'), O('gradins-r'), O('piste'), O(`sol_${salle.sol}`), O('pions'), O('pions-r'), O('plot'), O('plot-r'), O('tableau'), O('laurier'), O('banderole'), COURONNE]);
	const D = useMemo(() => (S && P ? preparer(S, P) : null), [S, P]);
	const bon = Boolean(S && P && D && la && pret), [garde] = useState(() => delayRender('la course'));
	useEffect(() => { if (bon) continueRender(garde); }, [bon, garde]);   // l'image n'est prise qu'une fois tout chargé, et dessiné

	const dessin = (g: Pinceau) => {
		if (!S || !P || !D) return; const {n, cx, cy, span, pos} = D, rMur = S.ra + S.ep, R = S.rayon, RC = Math.ceil(R * 1.3), jour = jourBille(RC), face = (i: number) => boule(S.equipes[i], RC);
		/* le sol se peint au fil de la course : les traces des billes, les miettes, les éclats ; toujours image par image, pour que deux fenêtres du montage peignent la même chose */
		const cle = `${S.graine}|${n}|${S.nbEch}`; let C = chantier.current;
		if (!C || C.cle !== cle || C.k > f) {
			const sol = toile(2 * POINTS * FIN_SOL), q = sol.getContext('2d')!; q.scale(FIN_SOL, FIN_SOL); q.translate(POINTS, POINTS); q.imageSmoothingQuality = 'high'; q.drawImage(imageDe(O('piste'))!, -POINTS, -POINTS, 2 * POINTS, 2 * POINTS); q.drawImage(imageDe(O(`sol_${salle.sol}`))!, -334, -334, 668, 668);
			const v = q.createRadialGradient(0, 0, S.ra * 0.80, 0, 0, S.ra + 4); v.addColorStop(0, 'rgba(26,10,0,0)'); v.addColorStop(0.72, 'rgba(26,10,0,0.10)'); v.addColorStop(1, 'rgba(26,10,0,0.36)'); q.fillStyle = v; q.beginPath(); q.arc(0, 0, S.ra + 4, 0, 7); q.fill();
			C = chantier.current = {cle, k: 0, sol, foule: C?.foule || null, cleFoule: '', fete: C?.fete || null, cleFete: ''};
		}
		if (C.k < f) {
			const q = C.sol.getContext('2d')!, m = S.hz / IPS;
			for (let k = C.k + 1; k <= f; k++) {   // image par image, dans l'ordre : la trace, puis ce qui se pose dessus
				if (k <= Math.ceil(S.tv * IPS)) { q.save(); q.beginPath(); q.arc(0, 0, S.ra + 1, 0, 7); q.clip(); q.lineJoin = 'round'; q.lineCap = 'butt';
				const T = new Path2D(); for (let i = 0; i < n; i++) { const e = S.elim[i]; if (e !== null && k / IPS > e) continue; for (let s = 0; s <= m; s++) { const a = (Math.min(S.nbEch - 1, (k - 1) * m + s) * n + i) * 2; T[s ? 'lineTo' : 'moveTo'](P[a] - cx, P[a + 1] - cy); } }
				q.strokeStyle = salle.creux[0]; q.lineWidth = R * 0.62; q.stroke(T); for (const s of [-1, 1]) { q.save(); q.translate(s * R * 0.17, s * R * 0.21); q.strokeStyle = salle.creux[s < 0 ? 1 : 2]; q.lineWidth = R * 0.17; q.stroke(T); q.restore(); }
				q.restore(); }
				D.marques.get(k)?.forEach((x) => { q.save(); x(q); q.restore(); });
			}
			C.k = f;
		}
		/* les gradins et leur monde : repeints quand un pays sort (ses supporters tombent), puis tout le stade passe aux couleurs du vainqueur */
		const nS = D.temps.filter((x) => x <= t).length, dE = nS ? t - D.temps[nS - 1] : 99, etape = `${cle}|${nS}|${dE < 0.95 ? 1 : 0}`, tombe = new Set(D.sorties.slice(0, nS).map((x) => x.i)), recent = nS && dE < 0.95 ? D.sorties[nS - 1].i : -1;
		const gradins = (c: HTMLCanvasElement | null) => { const k = c || toile(1160, 2062), q = k.getContext('2d', {alpha: false})!; q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(colorer(imageDe(O('gradins'))!, imageDe(O('gradins-r'))!, salle.teinte), 0, 0); q.translate(40, 71); return [k, q] as const; };
		if (C.cleFoule !== etape) { const [k, q] = gradins(C.foule); for (const s of D.places) { if (s.eq === recent) continue; if (tombe.has(s.eq)) poserPion(q, s, cx, cy, 24 + ((s.vue + Math.round((s.ph - 0.5) * 5) + 24) % 24)); else if (!s.vif) poserPion(q, s, cx, cy); } C.foule = k; C.cleFoule = etape; }
		const fini = t >= S.tv, dF = t - S.tv, vague = 430 + (dF - 0.25) * 1500, bV = S.equipes[S.vainqueur].bandes, duVainqueur = (s: Place) => bV[Math.floor(s.ph * 97) % bV.length];
		if (fini && C.cleFete !== cle) { const [k, q] = gradins(C.fete); for (const s of D.places) if (!s.vif) poserPion(q, s, cx, cy, s.vue, duVainqueur(s)); C.fete = k; C.cleFete = cle; }

		const {camX, camY, z} = camera; g.imageSmoothingQuality = 'medium'; const calque = (im: CanvasImageSource, x: number, y: number, l: number, h: number) => (z === 1 ? g.drawImage(im, Math.round(camX + x), Math.round(camY + y), l, h) : g.drawImage(im, camX + x * z, camY + y * z, l * z, h * z));
		calque(C.foule!, -704, -961, 1160, 2062); if (fini && vague > 430 && C.fete) { if (vague < 1500) { g.save(); g.beginPath(); g.arc(camX, camY, vague * z, 0, 7); g.clip(); } calque(C.fete, -704, -961, 1160, 2062); if (vague < 1500) g.restore(); }
		g.save(); g.translate(camX, camY); g.scale(z, z);
		const agite = Math.max(0, 1 - dE / 0.9), duel = !fini && n - nS <= 2;
		for (const s of D.places) {
			const gagne = fini && s.r < vague, p = {...s, x: s.x - cx, y: s.y - cy};
			if (gagne) { if (s.vif) poserPion(g, p, 0, 0, s.vue, duVainqueur(s), Math.abs(Math.sin(dF * 7 + s.ph * 6.28))); continue; }
			if (s.eq === recent) { const u = dE - 0.12 - 0.45 * s.ph, v = 24 + ((s.vue + Math.round((s.ph - 0.5) * 5) + 24) % 24); if (u < 0) poserPion(g, p, 0, 0, s.vue, s.col, 0.8 * Math.abs(Math.sin(dE * 14 + s.ph * 6))); else poserPion(g, p, 0, 0, v, s.col, u < 0.16 ? 0.9 * Math.sin((u / 0.16) * Math.PI) : 0); continue; }
			if (s.vif && !tombe.has(s.eq)) { const c = (t * (0.45 + 0.3 * s.ph) + s.ph * 9) % 1, h = c < 0.28 ? Math.sin((c / 0.28) * Math.PI) : 0; poserPion(g, p, 0, 0, s.vue, s.col, Math.max(h * (0.5 + 0.5 * s.ph), agite * Math.abs(Math.sin(t * 13 + s.ph * 6)), duel ? Math.abs(Math.sin(t * 8 + s.ph * 6)) : 0)); }
		}
		g.drawImage(C.sol, -POINTS, -POINTS, 2 * POINTS, 2 * POINTS);
		/* le mur : son ombre, les sorties ouvertes, puis chaque bloc avec sa tranche et ses arêtes */
		const rot = S.angle0 + S.omega * t, da = span / 2 - 0.012, r1 = Math.round(S.ra * 1.036), r2 = Math.round(rMur * 1.036), debout = S.blocs.map((b, k) => ({b, k, a: rot + (k + 0.5) * span})).filter(({b}) => b.casse === null || t < b.casse);
		for (const [k, b] of S.blocs.entries()) if (b.casse !== null && t >= b.casse) { const im = danger(S.ra, rMur, da), l = rMur - S.ra + 8, h = 2 * Math.sin(da) * rMur + 8; g.save(); g.rotate(rot + (k + 0.5) * span); g.drawImage(im, S.ra - 4, -h / 2, l, h); g.restore(); }
		g.save(); g.translate(8, 12); g.fillStyle = 'rgba(26,9,0,0.20)'; for (const m of [3, 0]) { g.beginPath(); for (const {a} of debout) secteur(g, S.ra - m, r2 + m, a - da - 0.012, a + da + 0.012); g.fill(); } g.restore();
		if (S.bumper) { const c = D.plots.reduce((m, x) => (x <= t ? x : m), -9), part = fini ? doux(dF / 0.4) : 0, e = S.bumper * (0.96 / 0.645) * (1 + 0.12 * Math.exp(-(t - c) / 0.09)) * (1 - part); if (part < 1) { g.save(); ombreBille(g, -2, -2, S.bumper * 0.98 * (1 - part), 0.95); g.drawImage(colorer(imageDe(O('plot'))!, imageDe(O('plot-r'))!, salle.teinte), -e, -e, 2 * e, 2 * e); g.restore(); } }
		/* les billes en course */
		const jeu = S.equipes.map((_, i) => i).filter((i) => (S.elim[i] === null || (S.elim[i] as number) > t) && !(fini && i === S.vainqueur)), ici = jeu.map((i) => { const [x, y] = pos(i, t); return [i, x - cx, y - cy] as const; });
		for (const [, x, y] of ici) ombreBille(g, x, y, R);
		for (const [i, x, y] of ici) poserBille(g, face(i), jour, x, y, R, 0.24 * Math.sin(D.route[Math.min(S.nbEch - 1, Math.round(t * S.hz)) * n + i] / 62 + i * 1.7));
		/* celles qui viennent de sortir roulent dans la rigole ; les éclats du mur volent */
		for (const o of D.sorties) { const dt = t - o.t; if (dt < 0 || Math.ceil((o.t + ROULE) * IPS) <= f) continue; const [r, a, u] = rigole(o, dt), x = Math.cos(a) * r, y = Math.sin(a) * r; ombreBille(g, x - 3 * u, y - 4 * u, R, 1.1); poserBille(g, face(o.i), jour, x, y, R, o.da * 0.5 * u); }
		for (const [k, b] of S.blocs.entries()) { if (b.casse === null || t < b.casse || Math.ceil((b.casse + 0.5) * IPS) <= f) continue; const dt = t - b.casse; for (const e of debris(k, S.angle0 + S.omega * b.casse + k * span, span, (1 - Math.exp(-dt * 6)) / (1 - Math.exp(-3)))) eclat(g, e.x, e.y, e.a, e.s, e.m, Math.max(0, Math.sin(borne(dt / 0.45) * Math.PI)) * (0.5 + 0.5 * hasard(e.m + k))); }
		for (const {b, k, a} of debout) {
			const touches = b.coups.filter((x) => x <= t), coups = touches.length, alerte = b.tombe && b.casse !== null ? borne((t - b.casse + 1.2) / 1.2) : 0, abime = Math.min(1, Math.max(b.pv > 0 ? coups / b.pv : 0, b.fissure ? 0.8 : 0, Math.round(alerte * 5) / 5)), traits = b.fissure || alerte > 0.3 ? 5 : Math.min(coups, 5);
			const dC = t - (touches[coups - 1] ?? -9), choc = Math.exp(-dC / 0.11), e = 7 * choc * Math.cos(dC * 34) + (alerte ? 4 * alerte * Math.sin(t * 95) : 0), ca = Math.cos(a), sa = Math.sin(a), face_ = 0.61 * ca + 0.79 * sa, cote = 0.61 * sa - 0.79 * ca, im = dessusBloc(k, abime, traits, r1, r2, da), h = 2 * Math.sin(da) * r2 + 8;
			const [c0, c1, c2] = EMAIL.map((q) => `#${q.map((x) => x.toString(16).padStart(2, '0')).join('')}`), ton = abime < 0.5 ? mele(c0, c1, abime * 1.5) : mele(mele(c0, c1, 0.75), c2, (abime - 0.5) * 1.7); g.save(); g.rotate(a); g.translate(e, 0);
			g.fillStyle = mele(ton, '#2a1206', 0.52 - 0.34 * Math.max(0, face_)); g.beginPath(); secteur(g, S.ra, r1 + 2, -da, da); g.fill(); g.drawImage(im, r1 - 4, -h / 2, r2 - r1 + 8, h);
			const arete = (d: number, q: () => void) => { g.strokeStyle = d > 0 ? `rgba(255,255,255,${(0.35 + 0.6 * d).toFixed(3)})` : `rgba(70,32,10,${(0.10 - 0.42 * d).toFixed(3)})`; g.beginPath(); q(); g.stroke(); }; g.lineWidth = 3;
			arete(face_, () => g.arc(0, 0, r1 + 1.6, -da, da)); arete(-face_, () => g.arc(0, 0, r2 - 1.6, -da, da)); for (const s of [-1, 1]) arete(s * cote, () => { const c = Math.cos(da), q = Math.sin(da) * s; g.moveTo(c * (r1 + 2), q * (r1 + 2) - s * 1.4); g.lineTo(c * (r2 - 2), q * (r2 - 2) - s * 1.4); });
			g.restore();
			if (dC < 0.3 && !fini) { const aC = S.angle0 + S.omega * (t - dC) + (k + 0.5) * span; for (let m = 0; m < 6; m++) { const an = aC + Math.PI + (hasard(k * 7 + m + coups) - 0.5) * 2.4, d = 190 * dC * (0.5 + hasard(m * 3 + k)); eclat(g, Math.cos(aC) * S.ra + Math.cos(an) * d, Math.sin(aC) * S.ra + Math.sin(an) * d, dC * 20 + m, 6 + 5 * hasard(m + k), abime < 0.35 ? 0 : m, Math.sin((dC / 0.3) * Math.PI) * 0.5); } }
		}
		/* une sortie : des confettis de papier aux couleurs du pays */
		for (const o of D.sorties) { const dt = t - o.t; if (dt < 0 || dt > 1.1) continue; const x = Math.cos(o.a0) * (rMur + 6), y = Math.sin(o.a0) * (rMur + 6), b = S.equipes[o.i].bandes; for (let m = 0; m < 26; m++) { const an = o.a0 + (hasard(o.i * 13 + m) - 0.5) * 2.5, d = (160 + 420 * hasard(o.i * 5 + m * 3)) * (1 - Math.exp(-dt * 3)) * 0.8; papier(g, x + Math.cos(an) * d, y + Math.sin(an) * d + 60 * dt * dt, 11 + 9 * hasard(m + o.i), dt * 9 * (hasard(m) - 0.5) + m, dt * 11 + m * 2, b[m % b.length], borne((1.1 - dt) / 0.35)); } }
		/* le vainqueur, que la physique a désigné : il vient au milieu, le laurier se pose autour de lui, puis la couronne */
		if (fini) {
			const [x0, y0] = pos(S.vainqueur, S.tv), kV = ressort(t, S.tv + 0.35, 120, 14), k = borne(kV, 0, 1.2), yV = -82, x = (x0 - cx) * (1 - k), y = (y0 - cy) * (1 - k) + yV * k, RV = R * (1 + (118 / R - 1) * k) * (1 + 0.012 * Math.sin(dF * 4)), kL = rebond(borne((dF - 0.55) / 0.5), 1.4), GV = Math.ceil(118 * 1.34);
			if (kL > 0) { const e = 270 * (0.35 + 0.65 * kL); g.globalAlpha = borne((dF - 0.55) / 0.12); g.drawImage(imageDe(O('laurier'))!, -e, yV - e, 2 * e, 2 * e); g.globalAlpha = 1; }
			ombreBille(g, x, y, RV, 1.05, 26 * Math.max(0, Math.sin(borne(k) * Math.PI))); poserBille(g, boule(S.equipes[S.vainqueur], GV), jourBille(GV), x, y, RV, 0.05 * Math.sin(dF * 1.7));
			const uC = borne((dF - 0.95) / 0.45), c = imageDe(COURONNE); if (uC > 0 && c) { const w = 178, yC = yV - 118 + 6 - 460 * (1 - (uC < 0.62 ? (uC / 0.62) ** 2 : 1 - 0.08 * Math.sin(((uC - 0.62) / 0.38) * Math.PI))); g.save(); g.translate(x, yC); g.rotate(-0.05); g.drawImage(c, -w / 2, -w * 0.62, w, w); g.restore(); }
		}
		g.restore();
		if (fini) { const cols = [...bV, ACCENT, '#f6eedd']; for (let m = 0; m < 150; m++) { const d0 = dF - 0.25 - 2.4 * hasard(m * 4.1); if (d0 < 0) continue; const s = m % 2 ? 1 : -1, vx = 260 + 520 * hasard(m * 1.7), x = (s > 0 ? -40 : 1120) + s * vx * (1 - Math.exp(-d0 * 1.6)) + 40 * Math.sin(d0 * 3 + m), y = 1330 - (900 + 700 * hasard(m * 2.3)) * (1 - Math.exp(-d0 * 1.9)) * 0.85 + 230 * d0 * d0; if (y > 1960) continue; papier(g, x, y, 17 + 12 * hasard(m), d0 * 2.4 * (hasard(m * 5) - 0.5) + m, d0 * (5 + 5 * hasard(m * 7)) + m, cols[m % cols.length], 1); } }
	};

	/* la caméra : immobile tant que rien n'arrive, elle tape à chaque sortie, suit un peu les billes, se rapproche pour la finale, puis va sur le vainqueur */
	const camera = (() => {
		if (!S || !D) return {camX: 540, camY: 960, z: 1, kF: 0, kZ: 0}; const {cx, cy, n, pos, temps} = D, fini = t >= S.tv, dF = t - S.tv, nS = temps.filter((x) => x <= t).length, dE = nS ? t - temps[nS - 1] : 99, seuil = n >= 14 ? 6 : n >= 10 ? 5 : 4, kF = doux((t - (temps[n - seuil - 1] ?? 1e9) - 0.3) / 1.05), kZ = fini ? doux(dF / 0.9) : 0;
		const V = S.equipes.map((_, i) => i).filter((i) => S.elim[i] === null || (S.elim[i] as number) > t || i === S.vainqueur), m = V.reduce((q, i) => { const p = pos(i, Math.min(t, S.tv)); return [q[0] + p[0] / V.length, q[1] + p[1] / V.length]; }, [0, 0]), cE = !fini && dE < 0.6 ? Math.exp(-dE / 0.16) : 0, cV = fini && dF < 1.2 ? Math.exp(-dF / 0.3) : 0, suit = (0.05 + 0.05 * kF) * (1 - kZ);
		const z = 1 + 0.2 * kF + 0.034 * cE + 0.06 * cV + (0.2 * (1 - kF) + 0.015) * kZ, sx = Math.sin(t * 83) * 9 * (cE + 1.6 * cV), sy = Math.cos(t * 71) * 9 * (cE + 1.6 * cV);
		// vers la gauche, elle ralentit avant de découvrir le bord droit des gradins (l'image d'avant y resterait)
		const x0 = cx + (540 - cx) * Math.max(kF, kZ) + sx, dx = (m[0] - cx) * suit, libre = Math.max(0.5, x0 + 456 * z - 1082);
		return {z: z < 1.0005 ? 1 : z, kF, kZ, camX: x0 - (dx > 0 ? libre * (1 - Math.exp(-dx / libre)) : dx), camY: cy - 4 * kF - (m[1] - cy) * suit + sy};
	})();
	useLayoutEffect(() => { const c = cv.current; if (!c || !bon) return; const g = c.getContext('2d', {alpha: false})!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; dessin(g); });
	if (!S || !D || !bon) return <AbsoluteFill style={{background: '#cfd3d6'}}><canvas ref={cv} width={1080} height={1920} /></AbsoluteFill>;

	const {n, cx, cy, pos, temps} = D, {camX, camY, z, kF} = camera, fini = t >= S.tv, dF = t - S.tv, nS = temps.filter((x) => x <= t).length, dE = nS ? t - temps[nS - 1] : 99, iDernier = nS ? D.sorties[nS - 1].i : -1, restants = n - nS, R = S.rayon, rMur = S.ra + S.ep, vivant = (i: number) => S.elim[i] === null || (S.elim[i] as number) > t;
	// l'ardoise : les noms restent à leur place, celui qui sort est barré d'un trait de craie rouge
	const NOMS = 172, long_ = (x: string, T: number) => largeurDe(x, MANUSCRITE, T), pas = Math.min(S.equipes.some((e) => long_(e.nom, 44) > NOMS * 1.35) ? 78 : 56, Math.floor(724 / n)), corps = Math.min(48, Math.round(pas * 0.86)), HA = 174 + n * pas, YA = cy - 470, anime = dE < 0.5 ? f : 'fixe';
	// un nom d'équipe sur l'ardoise : une ligne si elle reste lisible, sinon deux, sinon la fin remplacée par des points
	const nomA = (nom: string): {T: number; L: string[]} => {
		const seule = Math.min(corps, Math.floor((corps * NOMS) / long_(nom, corps))), M = nom.split(' '), deux = M.slice(1).map((_, i) => [M.slice(0, i + 1).join(' '), M.slice(i + 1).join(' ')]).map((L) => ({L, T: Math.min(Math.floor(pas * 0.43), Math.floor((40 * NOMS) / Math.max(...L.map((x) => long_(x, 40)))))})).sort((a, b) => b.T - a.T)[0];
		if (seule >= 24 || seule >= corps * 0.8) return {T: seule, L: [nom]}; if (deux && deux.T >= 20 && deux.T > seule) return deux;
		const T = Math.max(seule, Math.min(corps, 22)); let x = nom; while (x.length > 3 && long_(x + (x === nom ? '' : '…'), T) > NOMS) x = x.slice(0, -1).trimEnd(); return {T, L: [x === nom ? nom : x + '…']};
	}, ligneA = (i: number, k: number, N: {T: number; L: string[]}) => 158 + i * pas + pas / 2 + (k - (N.L.length - 1) / 2) * N.T * 0.98;
	const ardoise = (g: Pinceau) => {
		etirer(g, imageDe(O('tableau'))!, 377, 1248, 40, 6, 6, 272, HA, 0.72); const kN = 1 + 0.22 * Math.exp(-dE / 0.13), c = chiffre(restants, 104, dE < 0.5 ? '#ff9a88' : '#ffdc7a'); g.save(); g.translate(82, 84); g.scale(kN, kN); g.drawImage(c.c, -c.l / 2, -c.h / 2, c.l, c.h); g.restore();
		['encore', 'en course'].forEach((x, i) => { const m = mot(x, 31); g.drawImage(m.c, 138, 44 + i * 32, m.l, m.h); }); ligneCraie(g, 32, 250, 140, 1, '#f3eee0', 3, 3);
		S.equipes.forEach((e, i) => { const y = 158 + i * pas + pas / 2, dehors = !vivant(i), r = Math.min(20, pas * 0.40), GR_ = Math.ceil(r * 1.6), N = nomA(e.nom); g.globalAlpha = dehors ? 0.45 : 1; if (!dehors) ombreBille(g, 44, y, r); poserBille(g, boule(e, GR_), jourBille(GR_), 44, y, r); const Mt = N.L.map((x) => mot(x, N.T)); Mt.forEach((m, k) => g.drawImage(m.c, 68, ligneA(i, k, N) - N.T * 0.67, m.l, m.h)); g.globalAlpha = 1; if (dehors) Mt.forEach((m, k) => ligneCraie(g, 64, 70 + m.l, ligneA(i, k, N) + 1, borne((t - (S.elim[i] as number)) / 0.26), '#ff7a66', Mt.length > 1 ? 3.4 : 4.5, i + k * 31)); });
	};
	const titre = typo(accroche || S.accroche), annonce = restants === 2 ? 'Le duel final !' : restants === 3 && kF > 0 ? 'Plus que 3 !' : '', bas = Math.max(1376, cy - 4 * kF + (RIGOLE + R + 4) * (1 + 0.2 * kF) + 8), delai = annonce ? 1.15 : 1.8, posee = (E: Email) => Math.min(bas + E.h / 2, 1536 - E.h / 2);   // sous l'arène, jamais sous la légende des applications
	const dit = typo(regle || (kF > 0.5 ? (S.chute ? `Toutes les ${Math.round(S.chute)} secondes, un bloc tombe tout seul.` : 'Par un trou, la bille est éliminée.') : S.chute ? `Par un trou, la bille est éliminée. Et toutes les ${Math.round(S.chute)} secondes, un bloc tombe tout seul.` : 'Chaque choc abîme le mur. Par un trou, la bille est éliminée.')), regleP = email(enLignes(dit, 36, 820, 2).map((x) => [x, '#fff4dc'] as [string, string]), {taille: 36, fond: salle.plaque, large: 940, marge: [44, 14]});
	const horsE = iDernier >= 0 ? email([[`Hors course : ${S.equipes[iDernier].nom}`, '#fff6e4']], {taille: 52, fond: '#c22d2d', large: 900, marge: [92, 16], vis: false}) : null, annonceE = annonce ? email([[typo(annonce), '#2b1a00']], {taille: 68, fond: '#f7c23c', large: 940, marge: [56, 16]}) : null;
	const graineE = graineVisible ? email([[typo(`Course calculée par la physique · tirage n° ${S.graine}`), '#fff4dc']], {taille: 25, fond: '#4a3324', large: 900, marge: [30, 7], vis: false}) : null;
	const pE = ressort(t, dE < 90 ? t - dE : 0, 220, 13) * (1 - file((dE - delai + 0.2) / 0.2));
	return (
		<AbsoluteFill style={{background: '#cfd3d6'}}>
			<canvas ref={cv} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />
			{!fini && kF < 1 && (
				<div data-decor="" style={{position: 'absolute', left: 8, top: YA, width: 292, height: HA + 24, transform: kF ? `translateX(${(-340 * file(kF)).toFixed(1)}px) rotate(${(-5 * kF).toFixed(2)}deg)` : undefined}}>
					<Toile local x={0} y={0} l={292} h={HA + 24} cle={`ardoise|${nS}|${anime}`} peindre={ardoise} style={{filter: undefined}} />
					{!kF && <><Mots x={82} y={88} texte={String(restants)} police={MANUSCRITE} taille={104} pas={0.8} />{['encore', 'en course'].map((x, i) => <Mots key={x} x={142} y={65 + i * 32} texte={x} police={MANUSCRITE} taille={31} pas={1} centre={false} />)}{S.equipes.flatMap((e, i) => { const N = nomA(e.nom); return N.L.map((x, k) => <Mots key={`${i}-${k}`} x={72} y={ligneA(i, k, N)} texte={x} police={MANUSCRITE} taille={N.T} pas={1} centre={false} />); })}</>}
				</div>
			)}
			{!fini && kF > 0 && (   // la finale : une petite ardoise dans le coin, et le nom de chaque bille à côté d'elle
				<>
					<div style={{position: 'absolute', left: 24, top: 432, width: 210, height: 214, opacity: borne(kF * 2 - 1), transform: `scale(${(0.6 + 0.4 * kF).toFixed(3)}) rotate(-4deg)`, transformOrigin: '0 0'}}>
						<Toile local x={0} y={0} l={210} h={214} cle={`petite|${restants}|${anime}`} peindre={(g) => { etirer(g, imageDe(O('tableau'))!, 377, 1248, 40, 5, 5, 194, 200, 0.6); const kN = 1 + 0.2 * Math.exp(-dE / 0.13), c = chiffre(restants, 122, '#ffdc7a'); g.save(); g.translate(102, 84); g.scale(kN, kN); g.drawImage(c.c, -c.l / 2, -c.h / 2, c.l, c.h); g.restore(); ['encore', 'en course'].forEach((x, i) => { const m = mot(x, 30); g.drawImage(m.c, 102 - m.l / 2, 126 + i * 27, m.l, m.h); }); }} />
						<Mots x={102} y={88} texte={String(restants)} police={MANUSCRITE} taille={122} pas={0.8} />{['encore', 'en course'].map((x, i) => <Mots key={x} x={102} y={146 + i * 27} texte={x} police={MANUSCRITE} taille={30} pas={0.9} />)}
					</div>
					{S.equipes.map((e, i) => { if (!vivant(i)) return null; const [x, y] = pos(i, t), X = camX + (x - cx) * z, Y = camY + (y - cy) * z, dessous = Y < camY + 250; return <div key={i} style={{position: 'absolute', left: borne(X, 150, 930), top: dessous ? Y + R * z + 13 : Y - R * z - 60, transform: 'translateX(-50%)', opacity: borne(kF * 2 - 1), padding: '3px 15px 5px', borderRadius: 9, background: '#fff3d9', border: '3px solid #20304c', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 33, lineHeight: 1.1, color: '#20304c', whiteSpace: 'nowrap', boxShadow: '4px 6px 0 rgba(30,10,0,0.28)'}}>{e.nom}</div>; })}
				</>
			)}
			<Banderole texte={titre} accent={accent} y={302} />
			{!fini && (dE < delai && horsE ? (
				<Plaque E={horsE} y={posee(horsE)} e={pE} a={-1.2} cle={`hors|${iDernier}`} peindre={(g) => { const e = S.equipes[iDernier]; ombreBille(g, horsE.m + 52, horsE.c.height / 2, 32); poserBille(g, boule(e, 50), jourBille(50), horsE.m + 52, horsE.c.height / 2, 32); }} />
			) : annonceE ? <Plaque E={annonceE} y={posee(annonceE)} e={rebond(borne((dE - 1.15) / 0.4))} a={-1.5 + Math.sin(t * 5)} cle={`annonce|${annonce}`} />
			: <Plaque E={regleP} y={posee(regleP)} cle="regle" />)}
			{fini && (() => {
				const nomV = S.equipes[S.vainqueur].nom, monte = ressort(t, S.tv + 0.7, 110, 13), V = email([['VAINQUEUR', '#3a2400']], {taille: 46, fond: '#f2b632', large: 700, marge: [46, 8]}), bE = email([[typo(`Dernier sur ${n} · décidé par la physique, sans trucage`), '#fff4dc']], {taille: 34, fond: salle.plaque, large: 960, marge: [44, 12]});
				return <><Banderole texte={nomV} accent={0} y={1228} grand={[128, 78, 56]} style={{transform: `translateY(${Math.round(900 * (1 - monte))}px)`}} />{dF > 1 && <Plaque E={V} y={1066} e={rebond(borne((dF - 1) / 0.4))} a={-2} cle="vainqueur" />}{dF > 1.3 && <Plaque E={bE} y={1400} e={rebond(borne((dF - 1.3) / 0.4), 1.1)} cle="preuve" />}</>;
			})()}
			{graineE && <Plaque E={graineE} y={1846} cle="tirage" />}
		</AbsoluteFill>
	);
};
/** les éclats d'un bloc qui cède : ils partent du mur et finissent dans la rigole (u : de 0 à 1) */
function debris(k: number, a: number, span: number, u: number) { return Array.from({length: 11}, (_, m) => { const g = hasard(k * 31 + m), an = a + span * g + (hasard(k * 9 + m) - 0.5) * 0.34 * u, d = 340 + 34 * hasard(k * 5 + m * 3) + (62 + 24 * hasard(k * 7 + m * 13)) * u; return {x: Math.cos(an) * d, y: Math.sin(an) * d, a: an + u * 7 * (hasard(m * 3 + k) - 0.5), s: 9 + 13 * hasard(m * 2.3 + k), m}; }); }
/** un confetti de papier : il tourne sur lui-même, une face au jour, l'autre à l'ombre */
function papier(g: Pinceau, x: number, y: number, s: number, a: number, vrille: number, col: string, force: number) { const c = Math.cos(vrille); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha *= force; g.fillStyle = mele(col, c > 0 ? '#ffffff' : '#1a0a04', c > 0 ? 0.16 * c : -0.34 * c); g.fillRect(-s / 2, -s * 0.31 * Math.abs(c), s, Math.max(1.5, s * 0.62 * Math.abs(c))); g.restore(); }
