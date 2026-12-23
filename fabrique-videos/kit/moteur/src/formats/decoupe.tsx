// « La découpe satisfaisante » (style decoupe), sans voix. Un objet en 3D (oignon, pomme, savon…) tombe sur une planche,
// un couteau le coupe dans les trois sens, puis il s'effondre en petits cubes qui s'empilent. À chaque manche, plus de
// coupes, donc plus de cubes ; deux compteurs, justes, les comptent (ils viennent de la même grille que la 3D).
// Tout le calcul est fait par outils/physique/decoupe.py : medias/decoupe.json (objet, manches, temps, ambiance, accroche)
// et voix_finale.wav (le son : chaque coupe, le choc, la pluie des cubes, posés à l'image près).
// Dans plans.tsx :  import {Decoupe} from '../formats/decoupe';   export const PLANS = [[0, <duree>, () => <Decoupe />]];
// Rendu 3D : outils/rendu.py passe --gl=swangle tout seul quand plans.tsx importe '../formats/decoupe'.
// Fichier autonome (react, remotion, three) : il ne dépend d'aucune nouveauté achetée.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {useDonnees} from './physique';

const L = 1080, H = 1920, IPS = 30;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Manche = {n: number; debut: number; duree: number; coupes: number; cubes: number; dc: number; accord: number; vague: number};
export type SceneDecoupe = {format: 'decoupe'; graine: number; objet: string; teinte?: string; ambiance: 'noyer' | 'ardoise' | 'lin';
	accroche: string; fin?: string; duree: number; chute: number; debutCoupes: number; manches: Manche[]; balancement: number};

/* ---------- couleurs ---------- */
type RGB = [number, number, number];
const rgb = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const lerp = (a: RGB, b: RGB, k: number, o: RGB): RGB => { o[0] = a[0] + (b[0] - a[0]) * k; o[1] = a[1] + (b[1] - a[1]) * k; o[2] = a[2] + (b[2] - a[2]) * k; return o; };
const pose = (a: RGB, o: RGB): RGB => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };
/** un hasard fixé par la position : la même cellule a toujours la même nuance (cubes et face coupée d'accord) */
const h3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- le catalogue des objets (même liste dans outils/physique/decoupe.py) ---------- */
type Forme = 'ell' | 'boite' | 'cyl';
type Objet = {forme: Forme; R: [number, number, number]; long?: boolean; rugosite: number; bord: [string, string];
	peau: (g: CanvasRenderingContext2D, w: number, h: number, teinte: string) => void;
	dedans: (x: number, y: number, z: number, r: number, h: number, o: RGB, teinte: string) => RGB;
	extra?: 'pointe' | 'queue' | 'tige' | 'bouts' | 'bouts-kiwi'};

const alea = (graine: number) => { let s = graine; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
function rayures(g: CanvasRenderingContext2D, w: number, h: number, n: number, sombre: string, clair: string, graine: number, larg = 5) {
	const a = alea(graine);
	for (let i = 0; i < n; i++) { const x = i / n * w + a() * 8; g.strokeStyle = a() < 0.5 ? sombre : clair; g.lineWidth = 2 + a() * larg; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.35, x - 6, h * 0.65, x, h); g.stroke(); }
}
function points(g: CanvasRenderingContext2D, w: number, h: number, n: number, couleurs: string[], taille: number, graine: number) {
	const a = alea(graine);
	for (let i = 0; i < n; i++) { g.fillStyle = couleurs[Math.floor(a() * couleurs.length)]; g.beginPath(); g.arc(a() * w, a() * h, taille * (0.4 + a()), 0, Math.PI * 2); g.fill(); }
}
function degradeV(g: CanvasRenderingContext2D, w: number, h: number, arrets: [number, string][]) {
	const f = g.createLinearGradient(0, 0, 0, h); arrets.forEach(([k, c]) => f.addColorStop(k, c)); g.fillStyle = f; g.fillRect(0, 0, w, h);
}
const C = {
	blanc: rgb('#f6eef1'), rose: rgb('#d47a9c'),
	chair: rgb('#fbf1d0'), chair2: rgb('#f1dfa9'), trognon: rgb('#e6d39a'), pepin: rgb('#4a2a17'),
	orange: rgb('#f7901e'), orange2: rgb('#ffb44a'), ziste: rgb('#f8e8c6'),
	citron: rgb('#f6e27a'), citron2: rgb('#fbef9f'), zisteC: rgb('#fbf6dc'),
	rouge: rgb('#e8394d'), rouge2: rgb('#f2606c'), ecorce: rgb('#2f6b2a'), ecorce2: rgb('#d3ebb6'), noir: rgb('#1b1410'),
	kiwi: rgb('#5ea83a'), kiwi2: rgb('#9ccf55'), coeur: rgb('#f2f0c9'),
	concombre: rgb('#d2eaa2'), concombre2: rgb('#e9f4c8'), vertP: rgb('#8fbf5e'), vertF: rgb('#2f5d1f'),
};
const RAYON_PLAT = (x: number, z: number) => Math.sqrt(x * x + z * z);
function agrume(x: number, y: number, z: number, r: number, h: number, o: RGB, a: RGB, b: RGB, z0: RGB, axeX: boolean): RGB {
	const u = axeX ? y : x, v = axeX ? z : z, rho = RAYON_PLAT(u, v);
	if (r > 0.9) return lerp(z0, C.blanc, 0.2 * h, o);
	if (rho < 0.09) return pose(z0, o);
	const s = ((Math.atan2(v, u) / (Math.PI * 2)) * 10 + 10) % 1;
	if (s < 0.045 || s > 0.955) return pose(z0, o);
	return lerp(a, b, h * 0.75, o);
}
export const OBJETS: Record<string, Objet> = {
	oignon: {forme: 'ell', R: [1, 0.9, 1], rugosite: 0.42, bord: ['#7d1d4b', '#a4335f'], extra: 'pointe',
		peau: (g, w, h) => { degradeV(g, w, h, [[0, '#c9a7b4'], [0.08, '#8e2a59'], [0.5, '#7a1c49'], [0.92, '#6b1840'], [1, '#a3846a']]); rayures(g, w, h, 70, 'rgba(40,0,20,0.4)', 'rgba(230,170,200,0.22)', 3); },
		dedans: (x, y, z, r, h, o) => (Math.floor(r * 9) % 2 ? lerp(C.blanc, C.rose, 0.35 + 0.3 * h, o) : lerp(C.blanc, C.rose, 0.08 * h, o))},
	pomme: {forme: 'ell', R: [1, 0.88, 1], rugosite: 0.3, bord: ['#b3172b', '#d8452e'], extra: 'queue',
		peau: (g, w, h) => { degradeV(g, w, h, [[0, '#7a3a1a'], [0.1, '#c21f2f'], [0.5, '#b3172b'], [0.85, '#d8452e'], [1, '#c9a23a']]); rayures(g, w, h, 60, 'rgba(120,10,20,0.35)', 'rgba(240,190,70,0.25)', 5, 4); points(g, w, h, 260, ['rgba(250,220,150,0.55)'], 1.6, 9); },
		dedans: (x, y, z, r, h, o) => {
			const rho = RAYON_PLAT(x, z);
			if (rho < 0.24 && Math.abs(y) < 0.55) return rho > 0.07 && rho < 0.2 && Math.abs(y) < 0.22 && h > 0.72 ? pose(C.pepin, o) : lerp(C.trognon, C.chair2, h * 0.5, o);
			return lerp(C.chair, C.chair2, h * 0.55, o);
		}},
	orange: {forme: 'ell', R: [1, 0.96, 1], rugosite: 0.55, bord: ['#e8741a', '#f39a2b'], extra: 'tige',
		peau: (g, w, h) => { degradeV(g, w, h, [[0, '#d8761a'], [0.5, '#f08a1c'], [1, '#e07a18']]); points(g, w, h, 2600, ['rgba(160,70,0,0.25)', 'rgba(255,200,120,0.25)'], 1.4, 13); },
		dedans: (x, y, z, r, h, o) => agrume(x, y, z, r, h, o, C.orange, C.orange2, C.ziste, false)},
	citron: {forme: 'ell', R: [1.15, 0.8, 0.8], long: true, rugosite: 0.5, bord: ['#e6c21f', '#f2d43a'], extra: 'bouts',
		peau: (g, w, h) => { degradeV(g, w, h, [[0, '#e9c824'], [0.5, '#f4da3c'], [1, '#e4c021']]); points(g, w, h, 2600, ['rgba(170,140,0,0.22)', 'rgba(255,250,190,0.3)'], 1.4, 17); },
		dedans: (x, y, z, r, h, o) => agrume(x, y, z, r, h, o, C.citron, C.citron2, C.zisteC, true)},
	pasteque: {forme: 'ell', R: [1.22, 0.86, 0.86], long: true, rugosite: 0.35, bord: ['#2f6b2a', '#4f8f3a'],
		peau: (g, w, h) => { g.fillStyle = '#3f7f32'; g.fillRect(0, 0, w, h); const a = alea(21); for (let i = 0; i < 16; i++) { const x = i / 16 * w; g.fillStyle = '#1f4f1c'; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y / 23 + i) * 9 + a() * 4, y); for (let y = h; y >= 0; y -= 16) g.lineTo(x + 26 + Math.sin(y / 19 + i) * 9 + a() * 4, y); g.fill(); } },
		dedans: (x, y, z, r, h, o) => {
			if (r > 0.95) return pose(C.ecorce, o);
			if (r > 0.84) return lerp(C.ecorce2, C.vertP, (r - 0.84) / 0.11 * 0.6, o);
			if (r > 0.42 && r < 0.72 && h > 0.93) return pose(C.noir, o);
			return lerp(C.rouge, C.rouge2, h * 0.6, o);
		}},
	kiwi: {forme: 'ell', R: [1.1, 0.78, 0.78], long: true, rugosite: 0.95, bord: ['#7a5a33', '#94713f'], extra: 'bouts-kiwi',
		peau: (g, w, h) => { g.fillStyle = '#86653a'; g.fillRect(0, 0, w, h); points(g, w, h, 5000, ['rgba(60,40,20,0.35)', 'rgba(190,150,100,0.3)'], 1.2, 23); },
		dedans: (x, y, z, r, h, o) => {
			const rho = Math.sqrt(y * y + z * z) / 0.78;
			if (rho < 0.2) return lerp(C.coeur, C.kiwi2, h * 0.15, o);
			if (rho > 0.26 && rho < 0.42 && h > 0.78) return pose(C.noir, o);
			return lerp(C.kiwi2, C.kiwi, clamp(rho), o);
		}},
	savon: {forme: 'boite', R: [1, 0.62, 0.78], rugosite: 0.6, bord: ['', ''],
		peau: (g, w, h, t) => { g.fillStyle = t; g.fillRect(0, 0, w, h); const a = alea(29); for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 3 + a() * 10; g.beginPath(); g.moveTo(a() * w, 0); g.bezierCurveTo(a() * w, h / 3, a() * w, h * 2 / 3, a() * w, h); g.stroke(); } },
		dedans: (x, y, z, r, h, o, t) => { const m = Math.sin(x * 3.1 + Math.sin(y * 4.7 + z * 2.3) * 1.6) * 0.5 + 0.5; return lerp(rgb(t), C.blanc, 0.08 + 0.4 * m * m * m + 0.06 * h, o); }},
	concombre: {forme: 'cyl', R: [1.2, 0.5, 0.5], long: true, rugosite: 0.4, bord: ['#2f5d1f', '#3f7a2a'],
		peau: (g, w, h) => { g.fillStyle = '#2f5d1f'; g.fillRect(0, 0, w, h); rayures(g, w, h, 40, 'rgba(20,50,15,0.5)', 'rgba(150,200,110,0.35)', 31, 7); points(g, w, h, 600, ['rgba(200,230,160,0.45)'], 1.5, 37); },
		dedans: (x, y, z, r, h, o) => {
			const rho = Math.sqrt(y * y + z * z) / 0.5;
			if (rho > 0.9) return pose(C.vertF, o);
			if (rho > 0.8) return lerp(C.vertP, C.concombre, 0.3, o);
			if (rho < 0.4) return h > 0.88 ? pose(C.blanc, o) : lerp(C.concombre2, C.concombre, h * 0.4, o);
			return lerp(C.concombre, C.concombre2, h * 0.3, o);
		}},
};
export const TEINTES_SAVON = ['#b9a3e3', '#f4a7b9', '#9fe2c4', '#f6e58d', '#9cc9f0'];

/* ---------- la forme : dedans ou dehors, et « à quelle profondeur » (0 au centre, 1 sur la peau) ---------- */
function profondeur(o: Objet, x: number, y: number, z: number): number {
	const [A, B, Cz] = o.R;
	if (o.forme === 'ell') return Math.sqrt((x / A) ** 2 + (y / B) ** 2 + (z / Cz) ** 2);
	if (o.forme === 'boite') return Math.max(Math.abs(x) / A, Math.abs(y) / B, Math.abs(z) / Cz);
	return Math.max(Math.abs(x) / A, Math.sqrt((y / B) ** 2 + (z / Cz) ** 2));
}

/* ---------- les coupes et les cubes d'une manche (le même calcul que outils/physique/decoupe.py) ---------- */
type Coupe = {axe: 'x' | 'z' | 'y'; v: number; t0: number; d: number; tc: number};
function lesCoupes(o: Objet, m: Manche, debut: number): Coupe[] {
	const n = m.n, total = 3 * n, out: Coupe[] = [];
	for (let i = 0; i < total; i++) {
		const axe = i < n ? 'x' : i < 2 * n ? 'z' : 'y', k = i % n, R = axe === 'x' ? o.R[0] : axe === 'y' ? o.R[1] : o.R[2];
		const t0 = debut + m.dc * i / total, d = m.dc / total;
		out.push({axe, v: -R + 2 * R * (k + 1) / (n + 1), t0, d, tc: t0 + d * 0.55});
	}
	return out;
}
type Cube = {p: THREE.Vector3; q: THREE.Vector3; s: number; t: number; rot: THREE.Euler; couleur: THREE.Color};
function lesCubes(o: Objet, m: Manche, chute: number, teinte: string): Cube[] {
	const [A, B, Cz] = o.R, k = m.n + 1, sx = 2 * A / k, sy = 2 * B / k, sz = 2 * Cz / k, s = Math.min(sx, sy, sz) * 0.93;
	const out: Cube[] = [], hasard = alea(7 + m.n), c: RGB = [0, 0, 0];
	const bordA = rgb(o.bord[0] || teinte), bordB = rgb(o.bord[1] || teinte);
	for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) for (let l = 0; l < k; l++) {
		const x = -A + sx * (i + 0.5), y = -B + sy * (j + 0.5), z = -Cz + sz * (l + 0.5);
		const r = profondeur(o, x, y, z);
		if (r > 1) continue;
		const hh = h3(x, y, z);
		// les gros morceaux des premières manches montrent surtout l'intérieur (la chair, pas l'écorce) : couleur prise plus près du cœur
		const e = clamp(k / 8, 0.45, 1);
		if (k >= 8 && r > 1 - 1.2 / k && o.forme !== 'boite') lerp(bordA, bordB, hh, c); else o.dedans(x * e, y * e, z * e, r * e, hh, c, teinte);
		out.push({p: new THREE.Vector3(x, y + B, z), q: new THREE.Vector3(), s, t: m.accord + m.vague * (x + A) / (2 * A) + 0.08 * hasard(),
			rot: new THREE.Euler((hasard() - 0.5) * 0.9, (hasard() - 0.5) * 1.6, (hasard() - 0.5) * 0.9), couleur: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace)});
	}
	// le tas : chaque cube tombe un peu vers l'extérieur et s'empile dans sa colonne
	const haut = new Map<string, number>(), pas = s / 0.93;
	for (const q of [...out].sort((a, b) => a.t - b.t || a.p.y - b.p.y)) {
		const ecart = 1.05 + 0.16 * (1 - q.p.y / (2 * B));
		const tx = q.p.x * ecart + (hasard() - 0.5) * pas * 0.9, tz = q.p.z * ecart + (hasard() - 0.5) * pas * 0.9;
		const cle = `${Math.round(tx / pas)},${Math.round(tz / pas)}`, hc = haut.get(cle) || 0;
		q.q.set(tx, hc + s / 2, tz); haut.set(cle, hc + s * 0.62);
	}
	void chute;
	return out;
}
/** le contour d'une coupe sur la peau : pour chaque angle dans le plan, le bord de la forme (cherché par dichotomie) */
function contour(o: Objet, c: Coupe): THREE.BufferGeometry {
	const pts: THREE.Vector3[] = [], N = 144, B = o.R[1];
	for (let i = 0; i <= N; i++) {
		const a = i / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
		const P = (rho: number): [number, number, number] => c.axe === 'x' ? [c.v, sa * rho, ca * rho] : c.axe === 'z' ? [ca * rho, sa * rho, c.v] : [ca * rho, c.v, sa * rho];
		let lo = 0, hi = 3;
		if (profondeur(o, ...P(0)) > 1) continue;
		for (let k = 0; k < 30; k++) { const mi = (lo + hi) / 2; if (profondeur(o, ...P(mi)) <= 1) lo = mi; else hi = mi; }
		const [x, y, z] = P(lo * 1.006 + 0.004);
		const v = c.axe === 'x' ? new THREE.Vector3(c.v, y + B, z) : c.axe === 'z' ? new THREE.Vector3(x, y + B, c.v) : new THREE.Vector3(x, c.v + B, z);
		pts.push(v);
	}
	return new THREE.BufferGeometry().setFromPoints(pts);
}

/* ---------- textures dessinées (rien d'importé) ---------- */
function texPeau(o: Objet, teinte: string): THREE.Texture {
	const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d')!;
	o.peau(g, 1024, 512, teinte);
	const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const AMBIANCES = {
	noyer: {fond: '#1d1917', mur: '#3a302b', plan: '#2c2a2b', bois: ['#c99561', 'rgba(120,70,30,', 'rgba(240,200,150,'], texte: '#fff7ef', mot: '#f2b14a', voile: 'rgba(0,0,0,'},
	ardoise: {fond: '#171b20', mur: '#2b333b', plan: '#23282e', bois: ['#d9b285', 'rgba(130,85,40,', 'rgba(250,220,180,'], texte: '#f4f8ff', mot: '#8fd3ff', voile: 'rgba(0,0,0,'},
	lin: {fond: '#e8dfd3', mur: '#ddd2c4', plan: '#c9bcab', bois: ['#b98552', 'rgba(110,60,25,', 'rgba(235,190,140,'], texte: '#2b221c', mot: '#b5562b', voile: 'rgba(255,248,240,'},
};
export function texBois(a: typeof AMBIANCES.noyer): THREE.Texture {
	const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d')!;
	g.fillStyle = a.bois[0]; g.fillRect(0, 0, 1024, 512);
	const h = alea(11);
	for (let i = 0; i < 160; i++) { const y = h() * 512; g.strokeStyle = h() < 0.5 ? `${a.bois[1]}${0.08 + h() * 0.18})` : `${a.bois[2]}${0.08 + h() * 0.12})`; g.lineWidth = 1 + h() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x / 140 + i) * 4); g.stroke(); }
	const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** la face coupée, au droit de la vague : la vraie couleur de l'intérieur à cet endroit (même fonction que les cubes) */
const TF = 192;
function remplirCoupe(o: Objet, tex: THREE.DataTexture, x: number, teinte: string) {
	const [, B, Cz] = o.R, d = tex.image.data as Uint8Array, c: RGB = [0, 0, 0];
	const bordA = rgb(o.bord[0] || teinte);
	for (let j = 0; j < TF; j++) for (let i = 0; i < TF; i++) {
		const z = -Cz + 2 * Cz * (i + 0.5) / TF, y = -B + 2 * B * (j + 0.5) / TF, r = profondeur(o, x, y, z), k = (j * TF + i) * 4;
		if (r > 1) { d[k + 3] = 0; continue; }
		if (r > 0.975 && o.forme !== 'boite') pose(bordA, c); else o.dedans(x, y, z, r, h3(Math.round(x * 40) / 40, Math.round(y * 60) / 60, Math.round(z * 60) / 60), c, teinte);
		d[k] = c[0] * 255; d[k + 1] = c[1] * 255; d[k + 2] = c[2] * 255; d[k + 3] = 255;
	}
	tex.needsUpdate = true;
}

/* ---------- la caméra et la lumière, réglées avant chaque image ---------- */
/** 3.33 : l'image de la planche descend un peu : l'accroche ne touche plus l'objet */
const BAISSE = 80;
const Camera: React.FC<{t: number; f: number; b: number}> = ({t, f, b}) => {
	const {camera} = useThree();
	useLayoutEffect(() => {
		const c = camera as THREE.PerspectiveCamera;
		c.position.set(Math.sin(t * 0.25 + b) * 0.35 * f, (3.3 + Math.sin(t * 0.4 + b) * 0.08) * f, 8.4 * f); c.fov = 33; c.near = 0.1; c.far = 100;
		c.lookAt(0, 0.7 * f, 0); c.setViewOffset(L, H, 0, -BAISSE, L, H); c.updateProjectionMatrix(); c.updateMatrixWorld();
	});
	return null;
};
export const Lumiere: React.FC = () => {
	const l = useRef<THREE.DirectionalLight>(null);
	useLayoutEffect(() => {
		const d = l.current; if (!d) return; d.target.position.set(0, 0.5, 0); d.target.updateMatrixWorld();
		const s = d.shadow.camera as THREE.OrthographicCamera; s.left = -4; s.right = 4; s.top = 4; s.bottom = -4; s.near = 1; s.far = 30; s.updateProjectionMatrix();
	});
	return <directionalLight ref={l} position={[-4.5, 7.5, 4]} intensity={2.4} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={4} />;
};

/* ---------- le couteau : lame (tranchant en bas, y = 0 ; pointe en x = 0) et manche, dans le plan xy ---------- */
export function geoLame(long: number): THREE.BufferGeometry {
	const f = new THREE.Shape();
	f.moveTo(0, 0.02); f.quadraticCurveTo(long * 0.27, -0.01, long, 0); f.lineTo(long, 0.5); f.quadraticCurveTo(long * 0.45, 0.48, 0, 0.02);
	return new THREE.ExtrudeGeometry(f, {depth: 0.014, bevelEnabled: false, curveSegments: 24}).translate(0, 0, -0.007);
}
const Couteau: React.FC<{o: Objet; c: Coupe; k: number}> = ({o, c, k}) => {
	const [A, B, Cz] = o.R, long = Math.max(2.2, 2 * Math.max(A, Cz) + 0.5);
	const lameG = useMemo(() => geoLame(long), [long]);
	const aller = k < 0.55 ? Easing.in(Easing.quad)(k / 0.55) : 1 - Easing.out(Easing.quad)((k - 0.55) / 0.45);
	const piece = <group>
		<mesh geometry={lameG} castShadow><meshStandardMaterial color="#d7dce0" metalness={0.9} roughness={0.2} /></mesh>
		<mesh position={[long + 0.55, 0.3, 0]} castShadow><boxGeometry args={[1.1, 0.2, 0.16]} /><meshStandardMaterial color="#2a1d16" roughness={0.45} /></mesh>
		{[long + 0.3, long + 0.75].map((x) => <mesh key={x} position={[x, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.17, 10]} /><meshStandardMaterial color="#b8bcc0" metalness={0.9} roughness={0.25} /></mesh>)}
	</group>;
	if (c.axe === 'y') return <group position={[mix(A + 0.6, -A - 0.15, aller), c.v + B, 0.15]} rotation={[Math.PI / 2, 0, 0]}>{piece}</group>;
	const y = mix(2 * B + 0.35, 0.0, aller), bascule = (1 - aller) * 0.12;
	return c.axe === 'x'
		? <group position={[c.v, y, Cz + 0.25]} rotation={[0, Math.PI / 2, bascule]}>{piece}</group>
		: <group position={[-A - 0.25, y, c.v]} rotation={[0, 0, bascule]}>{piece}</group>;
};

/* ---------- la scène d'une manche ---------- */
const Monde: React.FC<{S: SceneDecoupe; m: Manche; u: number; premiere: boolean}> = ({S, m, u, premiere}) => {
	const o = OBJETS[S.objet] || OBJETS.oignon, [A, B, Cz] = o.R, teinte = S.teinte || TEINTES_SAVON[0];
	const amb = AMBIANCES[S.ambiance] || AMBIANCES.noyer;
	const F = clamp(Math.max(A, Cz, B * 1.1), 1, 1.3);
	const C_ = useMemo(() => lesCoupes(o, m, S.debutCoupes), [o, m, S.debutCoupes]);
	const K = useMemo(() => lesCubes(o, m, S.chute, teinte), [o, m, S.chute, teinte]);
	const lignes = useMemo(() => C_.map((c) => contour(o, c)), [o, C_]);
	const tex = useMemo(() => ({peau: texPeau(o, teinte), bois: texBois(amb)}), [o, teinte, amb]);
	const face = useMemo(() => { const t = new THREE.DataTexture(new Uint8Array(TF * TF * 4), TF, TF); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; return t; }, []);
	const matLigne = useMemo(() => new THREE.LineBasicMaterial({color: '#fbe9df', transparent: true}), []);
	matLigne.opacity = clamp(1.6 / Math.sqrt(m.n), 0.22, 0.9);
	const boite = useMemo(() => (o.forme === 'boite' ? new RoundedBoxGeometry(2 * A, 2 * B, 2 * Cz, 4, 0.1) : null), [o, A, B, Cz]);
	const inst = useRef<THREE.InstancedMesh>(null);
	const vague = u <= m.accord ? -A - 0.2 : -A + 2 * A * clamp((u - m.accord) / m.vague);   // tout ce qui est à gauche de la vague est tombé
	const plan = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), []);
	matLigne.clippingPlanes = [plan];
	plan.constant = -vague;   // garde x > vague
	const coupeVisible = u > m.accord && vague > -A && vague < A;
	if (coupeVisible) remplirCoupe(o, face, vague, teinte);
	useLayoutEffect(() => {
		const im = inst.current; if (!im) return;
		const ob = new THREE.Object3D();
		K.forEach((c, i) => {
			if (u < c.t) { ob.position.set(0, -50, 0); ob.scale.setScalar(0.0001); ob.rotation.set(0, 0, 0); }
			else {
				const k = clamp((u - c.t) / S.chute), e = Easing.in(Easing.quad)(k), e2 = Easing.out(Easing.quad)(k);
				ob.position.set(mix(c.p.x, c.q.x, e2), mix(c.p.y, c.q.y, e), mix(c.p.z, c.q.z, e2));
				ob.rotation.set(c.rot.x * k, c.rot.y * k, c.rot.z * k); ob.scale.setScalar(c.s);
			}
			ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); im.setColorAt(i, c.couleur);
		});
		im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
	});
	// l'objet tombe sur la planche, s'écrase un peu, puis le couteau (à la première manche, il y est déjà : la première image est nette)
	const yO = premiere ? 0 : u < 0.42 ? (1 - Easing.in(Easing.quad)(clamp(u / 0.42))) * 1.8 : 0;
	const ecrase = premiere ? 0 : u >= 0.42 && u < 0.72 ? Math.sin((u - 0.42) / 0.3 * Math.PI) * 0.07 : 0;
	const enCours = C_.find((c) => u >= c.t0 && u < c.t0 + c.d);
	const faites = C_.filter((c) => u >= c.tc);
	const intact = u < m.accord + m.vague + 0.02;
	const rot: [number, number, number] = o.long ? [0, 0, Math.PI / 2] : [0, 0, 0];
	const matPeau = <meshStandardMaterial map={tex.peau} roughness={o.rugosite} clippingPlanes={[plan]} side={THREE.DoubleSide} />;
	return <>
		<Camera t={u} f={F} b={S.balancement} />
		<color attach="background" args={[amb.fond]} />
		<hemisphereLight args={['#fff3e6', '#3a2a20', 0.9]} />
		<ambientLight intensity={0.25} />
		<Lumiere />
		<pointLight position={[3, 2.5, 3]} intensity={6} distance={12} color="#ffd6b0" />
		<mesh position={[0, 3, -4.5]}><planeGeometry args={[40, 18]} /><meshStandardMaterial color={amb.mur} roughness={1} /></mesh>
		<mesh position={[0, -0.16, 0]} receiveShadow><boxGeometry args={[40, 0.1, 16]} /><meshStandardMaterial color={amb.plan} roughness={0.7} /></mesh>
		<mesh position={[0, -0.06, 0.1]} receiveShadow castShadow><boxGeometry args={[4.6 * F, 0.12, 3.1 * F]} /><meshStandardMaterial map={tex.bois} roughness={0.75} /></mesh>
		{intact && <group position={[0, yO, 0]} scale={[1 + ecrase, 1 - ecrase, 1 + ecrase]}>
			<group position={[0, B, 0]} scale={o.forme === 'boite' ? [1, 1, 1] : [A, B, Cz]}>
				{o.forme === 'ell' && <mesh rotation={rot} castShadow receiveShadow><sphereGeometry args={[1, 96, 64]} />{matPeau}</mesh>}
				{o.forme === 'cyl' && <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow><cylinderGeometry args={[1, 1, 2, 72, 1]} />{matPeau}</mesh>}
				{o.forme === 'boite' && <mesh castShadow receiveShadow geometry={boite!}>{matPeau}</mesh>}
			</group>
			{o.extra === 'pointe' && <mesh position={[0, 2 * B + 0.04, 0]}><coneGeometry args={[0.06, 0.16, 12]} /><meshStandardMaterial color="#d9c3a3" roughness={0.9} /></mesh>}
			{o.extra === 'queue' && <>
				<mesh position={[0.02, 2 * B + 0.06, 0]} rotation={[0, 0, -0.18]}><cylinderGeometry args={[0.025, 0.035, 0.28, 10]} /><meshStandardMaterial color="#5a3a1c" roughness={0.9} /></mesh>
				<mesh position={[0.17, 2 * B + 0.1, 0]} rotation={[0, 0.3, -0.7]} scale={[0.2, 0.035, 0.1]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#3f8a2e" roughness={0.5} /></mesh>
			</>}
			{o.extra === 'tige' && <mesh position={[0, 2 * B + 0.01, 0]}><cylinderGeometry args={[0.05, 0.07, 0.06, 12]} /><meshStandardMaterial color="#5f7a2a" roughness={0.8} /></mesh>}
			{(o.extra === 'bouts' || o.extra === 'bouts-kiwi') && [-1, 1].map((s) => <mesh key={s} position={[s * (A + 0.02), B, 0]} rotation={[0, 0, -s * Math.PI / 2]}>
				<coneGeometry args={[o.extra === 'bouts' ? 0.09 : 0.06, 0.12, 12]} /><meshStandardMaterial color={o.extra === 'bouts' ? '#e6c21f' : '#4a3520'} roughness={0.8} clippingPlanes={[plan]} /></mesh>)}
			{coupeVisible && <mesh position={[vague + 0.003, B, 0]} rotation={[0, -Math.PI / 2, 0]}>
				<planeGeometry args={[2 * Cz, 2 * B]} /><meshStandardMaterial map={face} roughness={0.55} transparent alphaTest={0.5} side={THREE.DoubleSide} />
			</mesh>}
			{faites.map((c) => (u > m.accord && c.axe === 'x' && c.v < vague) ? null : <lineLoop key={C_.indexOf(c)} geometry={lignes[C_.indexOf(c)]} material={matLigne} />)}
		</group>}
		<instancedMesh key={m.n} ref={inst} args={[undefined as any, undefined as any, K.length]} castShadow receiveShadow frustumCulled={false}>
			<boxGeometry args={[1, 1, 1]} />
			<meshStandardMaterial roughness={o.forme === 'boite' ? 0.6 : 0.5} />
		</instancedMesh>
		{enCours && <Couteau o={o} c={enCours} k={(u - enCours.t0) / enCours.d} />}
	</>;
};

/* ---------- les compteurs et l'accroche ---------- */
/** 3.33 : les deux nombres côte à côte, en haut. Avant, celui des cubes (la réponse) était à 1460 px : la légende de TikTok le cachait.
 *  La taille vient du plus grand nombre de la manche : elle ne change jamais pendant qu'il monte. */
const Nombre: React.FC<{v: number; max: number; mot: string; x: number; a: typeof AMBIANCES.noyer}> = ({v, max, mot, x, a}) => (
	<div style={{position: 'absolute', top: 192, left: x, width: 450, textAlign: 'center', fontFamily: 'Inter, sans-serif'}}>
		<div style={{fontWeight: 900, height: 132, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontSize: Math.min(132, 440 / (0.655 * max.toLocaleString('fr-FR').length)), color: a.texte, lineHeight: 1, textShadow: a === AMBIANCES.lin ? '0 6px 24px rgba(255,255,255,0.6)' : '0 8px 30px rgba(0,0,0,0.55)', fontVariantNumeric: 'tabular-nums'}}>{v.toLocaleString('fr-FR')}</div>
		<div style={{fontWeight: 800, fontSize: 44, color: a.mot, letterSpacing: 8, marginTop: 4}}>{mot}</div>
	</div>
);
const Bandeau: React.FC<{texte: string; opacite: number; a: typeof AMBIANCES.noyer}> = ({texte, opacite, a}) => opacite <= 0 ? null : (
	<div style={{position: 'absolute', top: 408, left: 70, width: L - 140, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 62, lineHeight: 1.12, textWrap: 'balance',
		color: a.texte, opacity: opacite, textShadow: a === AMBIANCES.lin ? '0 4px 18px rgba(255,255,255,0.8)' : '0 6px 24px rgba(0,0,0,0.7)'}}>{texte}</div>
);

/** La vidéo entière : toutes les manches à la suite (un seul plan, de 0 à la durée de config.json). */
export const Decoupe: React.FC<{accroche?: string; fin?: string}> = ({accroche, fin}) => {
	const S = useDonnees<SceneDecoupe>('decoupe.json');
	const f = useCurrentFrame(), t = f / IPS;
	if (!S) return null;
	const o = OBJETS[S.objet] || OBJETS.oignon, amb = AMBIANCES[S.ambiance] || AMBIANCES.noyer;
	let i = S.manches.findIndex((m) => t < m.debut + m.duree); if (i < 0) i = S.manches.length - 1;
	const m = S.manches[i], u = t - m.debut;
	return <AbsoluteFill style={{background: amb.fond}}>
		<AbsoluteFill>
			<ThreeCanvas width={L} height={H} shadows gl={{antialias: true, localClippingEnabled: true} as any} dpr={1} camera={{position: [0, 3, 8.4], fov: 33}}
				onCreated={({gl}) => { gl.localClippingEnabled = true; gl.toneMapping = THREE.ACESFilmicToneMapping; }}>
				<Monde S={S} m={m} u={u} premiere={i === 0} />
			</ThreeCanvas>
		</AbsoluteFill>
		<AbsoluteFill style={{background: `linear-gradient(180deg, ${amb.voile}0.45) 0%, ${amb.voile}0) 26%, ${amb.voile}0) 70%, ${amb.voile}0.55) 100%)`}} />
		<Compteurs o={o} S={S} m={m} u={u} a={amb} />
		<Bandeau texte={accroche || S.accroche} opacite={clamp((S.manches[0].duree - 0.4 - t) / 0.4)} a={amb} />
		{(fin || S.fin) && <Bandeau texte={(fin || S.fin)!} opacite={clamp((t - (S.duree - 2.2)) / 0.4)} a={amb} />}
	</AbsoluteFill>;
};
const Compteurs: React.FC<{o: Objet; S: SceneDecoupe; m: Manche; u: number; a: typeof AMBIANCES.noyer}> = ({o, S, m, u, a}) => {
	const C_ = useMemo(() => lesCoupes(o, m, S.debutCoupes), [o, m, S.debutCoupes]);
	const temps = useMemo(() => lesCubes(o, m, S.chute, S.teinte || TEINTES_SAVON[0]).map((c) => c.t), [o, m, S.chute, S.teinte]);
	const nc = C_.filter((c) => u >= c.tc).length, nk = temps.filter((x) => u >= x).length;
	return <>
		<Nombre v={nc} max={C_.length} mot={nc > 1 ? 'COUPES' : 'COUPE'} x={80} a={a} />
		<Nombre v={nk} max={temps.length} mot={nk > 1 ? 'CUBES' : 'CUBE'} x={550} a={a} />
	</>;
};
