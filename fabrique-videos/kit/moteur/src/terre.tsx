// La vraie Terre en 3D (depuis 3.34) : une boule entière, avec ses montagnes et ses fonds marins, sous une caméra qui vole, s'incline et tourne.
// Elle est peinte point par point à partir des cartes en relief (public/cartes, et medias/carte de la vidéo) : aucune carte 3D n'est nécessaire,
// elle marche sur tous les ordinateurs. Un pays peut se soulever en bloc : ses vraies côtes, ses falaises de terre et de roche, son drapeau sur son relief.
//   <Terre couches vue pays peindreApres />   la peinture ; `vue` = ce que la caméra regarde ;
//   projeter(vue)(lon, lat, h)                où tombe un point de la Terre (h = sa hauteur, en rayons terrestres) à l'écran, ou null s'il est derrière.
import React, {useLayoutEffect, useRef} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import {media} from './formats/base';
import {PAYS_GEO} from './formats/pays';
import FICHES from './formats/pays-fiches.json';
import FINS from './formats/pays-fins.json';

const RAD = Math.PI / 180, FOCALE = 2300, PAS = 8, LARGE = 1080, HAUTE = 1920;
/** la caméra vise (lon, lat), qui tombe en (cx, cy) à l'écran ; e = l'échelle à cet endroit (points par rayon de la Terre) ; pente = 0 vue d'en haut, 60 au ras du sol ; cap = où elle regarde (0 = le nord) */
export type VueTerre = {lon: number; lat: number; e: number; pente?: number; cap?: number; cx?: number; cy?: number};
export type CoucheTerre = {x0: number; y0: number; x1: number; y1: number; l: number; h: number; ton?: number; ombre?: number};
export type FichePays = {iso: string | null; nom: string; c: number[]; a: number[]; e: number; b: number[]; p?: number; t?: string};
const NOMS = new Map<string, string>(), simple = (x: string) => x.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
for (const [k, v] of Object.entries(FICHES as unknown as Record<string, FichePays>)) { NOMS.set(simple(k), k); if (!NOMS.has(simple(v.nom))) NOMS.set(simple(v.nom), k); }
/** le nom anglais d'un pays (celui de la carte), à partir de son nom anglais ou français ; null s'il n'existe pas */
export const nomDuPays = (x: string) => NOMS.get(simple(x)) || null;
export const ficheDuPays = (x: string): FichePays | null => (FICHES as unknown as Record<string, FichePays>)[nomDuPays(x) || ''] || null;

/* ---------- la caméra ---------- */
type V3 = [number, number, number];
const boule = (lon: number, lat: number): V3 => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
type Oeil = {C: V3; f: V3; d: V3; h: V3; cx: number; cy: number; dist: number; n: V3};
const oeilDe = (v: VueTerre): Oeil => {
	const la = v.lat * RAD, lo = v.lon * RAD, sl = Math.sin(la), cl = Math.cos(la), so = Math.sin(lo), co = Math.cos(lo), n: V3 = [cl * co, cl * so, sl], E: V3 = [-so, co, 0], N: V3 = [-sl * co, -sl * so, cl];
	const c = Math.cos((v.cap || 0) * RAD), s = Math.sin((v.cap || 0) * RAD), ct = Math.cos((v.pente || 0) * RAD), st = Math.sin((v.pente || 0) * RAD), dist = FOCALE / v.e;
	const A = N.map((x, i) => x * c + E[i] * s) as V3, d = E.map((x, i) => x * c - N[i] * s) as V3;
	return {C: n.map((x, i) => x * (1 + dist * ct) - A[i] * dist * st) as V3, f: A.map((x, i) => x * st - n[i] * ct) as V3, h: A.map((x, i) => x * ct + n[i] * st) as V3, d, cx: v.cx ?? 540, cy: v.cy ?? 1060, dist, n};
};
const versEcran = (o: Oeil, x: number, y: number, z: number): [number, number, number] => { const a = x - o.C[0], b = y - o.C[1], c = z - o.C[2], w = a * o.f[0] + b * o.f[1] + c * o.f[2]; return [o.cx + (FOCALE * (a * o.d[0] + b * o.d[1] + c * o.d[2])) / w, o.cy - (FOCALE * (a * o.h[0] + b * o.h[1] + c * o.h[2])) / w, FOCALE / w]; };
/** où tombe (lon, lat), à la hauteur h au-dessus du sol : [x, y, échelle], ou null si la Terre le cache */
export const projeter = (v: VueTerre) => { const o = oeilDe(v), c2 = o.C[0] ** 2 + o.C[1] ** 2 + o.C[2] ** 2; return (lon: number, lat: number, h = 0): [number, number, number] | null => { const p = boule(lon, lat), k = 1 + h, s = (p[0] * o.C[0] + p[1] * o.C[1] + p[2] * o.C[2]) * k; if (s < 1 && k * k - 2 * s + c2 > 0) { const D = [p[0] * k - o.C[0], p[1] * k - o.C[1], p[2] * k - o.C[2]], a = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, b = o.C[0] * D[0] + o.C[1] * D[1] + o.C[2] * D[2], q = b * b - a * (c2 - 1); if (q > 0 && (-b - Math.sqrt(q)) / a < 0.9999) return null; } return versEcran(o, p[0] * k, p[1] * k, p[2] * k); }; };
/** voit-on le ciel quelque part au bord de l'écran ? */
const voitLeCiel = (o: Oeil): boolean => {
	const cc = o.C[0] ** 2 + o.C[1] ** 2 + o.C[2] ** 2 - 1, rate = (X: number, Y: number) => { const p = X - o.cx, q = o.cy - Y, D = [0, 1, 2].map((k) => o.f[k] * FOCALE + o.d[k] * p + o.h[k] * q), A = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, B = o.C[0] * D[0] + o.C[1] * D[1] + o.C[2] * D[2]; return B * B - A * cc < 0 || B > 0; };
	for (let x = 0; x <= LARGE; x += 45) if (rate(x, 0) || rate(x, HAUTE)) return true; for (let y = 0; y <= HAUTE; y += 48) if (rate(0, y) || rate(LARGE, y)) return true; return false;
};
/* ---------- les cartes, prêtes à être peintes sur la boule ---------- */
type Niveau = {l: number; h: number; ex: number; ey: number; d: Uint32Array};
type Peau = {nom: string; x0: number; y0: number; x1: number; y1: number; N: Niveau[]; monde: boolean};
const toile = (l: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };
const IMAGES = new Map<string, Promise<HTMLImageElement>>();
export const image = (src: string) => { let p = IMAGES.get(src); if (!p) { p = new Promise<HTMLImageElement>((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image introuvable : ' + src)); i.src = src; }); IMAGES.set(src, p); if (IMAGES.size > 40) IMAGES.delete(IMAGES.keys().next().value!); } return p; };
const BORD = 64;   // la carte du monde se répète un peu à droite : la couture du Pacifique ne se voit pas
const niveaux = (im: CanvasImageSource, l: number, h: number, k: Omit<Peau, 'N' | 'nom'>): Niveau[] => {
	const N: Niveau[] = []; let src: CanvasImageSource = im, L = l, H = h;
	for (let n = 0; n < (k.monde ? 4 : 3) && (!n || (L > 90 && H > 90)); n++) {
		const c = toile(L + (k.monde ? BORD : 0), H), g = c.getContext('2d', {willReadFrequently: true})!; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, L, H); if (k.monde) g.drawImage(c, 0, 0, BORD, H, L, 0, BORD, H);
		N.push({l: c.width, h: H, ex: L / (k.x1 - k.x0), ey: H / (k.y1 - k.y0), d: new Uint32Array(g.getImageData(0, 0, c.width, H).data.buffer)}); src = c; L = Math.round(L / 2); H = Math.round(H / 2);
		if (n) { const v = src as HTMLCanvasElement; if (k.monde) { const w = toile(v.width - BORD, v.height); w.getContext('2d')!.drawImage(v, 0, 0); src = w; } }
	}
	return N;
};
const PEAUX = new Map<string, Promise<Peau>>(), POIDS = new Map<string, number>();
/** la carte `nom` ; les cartes fines d'une vidéo se rangent au fur et à mesure (six grandes au plus en même temps, davantage quand elles sont petites), celle du monde reste */
const peau = (nom: string, b?: CoucheTerre): Promise<Peau> => {
	const cle = nom + '|' + (b ? [b.x0, b.y0, b.x1, b.y1, b.l].join() : ''); let p = PEAUX.get(cle); if (p) { if (b) { PEAUX.delete(cle); PEAUX.set(cle, p); } return p; }
	p = image(b ? media(`medias/carte/${nom}.jpg`) : staticFile('cartes/monde-relief.jpg')).then((im) => {
		const k = b ? {x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, monde: false} : {x0: 0, y0: 0, x1: 1, y1: 1, monde: true}, r = b ? Math.min(1, Math.sqrt(12.5e6 / (im.naturalWidth * im.naturalHeight))) : 1;
		IMAGES.delete(im.src); return {nom, ...k, N: niveaux(im, Math.round(im.naturalWidth * r), Math.round(im.naturalHeight * r), k)};
	});
	PEAUX.set(cle, p); if (b) POIDS.set(cle, Math.min(12.5e6, b.l * b.h)); const fines = [...PEAUX.keys()].filter((x) => !x.endsWith('|')); let poids = fines.reduce((a, x) => a + (POIDS.get(x) || 0), 0); while (fines.length > 6 && poids > 6e7) { const x = fines.shift()!; poids -= POIDS.get(x) || 0; PEAUX.delete(x); } return p;
};

/* ---------- le peintre ---------- */
const MER = 4096, SINUS = (() => { const T = new Float32Array(2 * MER + 2); for (let i = 0; i <= 2 * MER + 1; i++) { const s = Math.max(-0.999999, Math.min(0.999999, i / MER - 1)); T[i] = Math.max(-0.02, Math.min(1.02, 0.5 - Math.atanh(s) / (2 * Math.PI))); } return T; })();
const haut = (s: number) => { const x = (s + 1) * MER, i = x | 0; return SINUS[i] + (SINUS[i + 1] - SINUS[i]) * (x - i); };
type Zone = {x0: number; y0: number; x1: number; y1: number};
const BRUME = [196, 222, 244];   // l'air, au loin : il éclaircit le sol au ras de l'horizon, jamais autour de la Terre
/** peint dans `D` (une image de l × h points posée en z) la boule de rayon r vue par `o`, avec les cartes `P` (de la plus large à la plus fine) */
const peindreBoule = (D: Uint32Array, l: number, z: Zone, o: Oeil, P: Peau[], r: number, air: boolean) => {
	const nx = Math.ceil((z.x1 - z.x0) / PAS), ny = Math.ceil((z.y1 - z.y0) / PAS), L = nx + 1, U = new Float64Array(L * (ny + 1)), W = new Float64Array(L * (ny + 1)), S = new Float32Array(L * (ny + 1)), H = new Float32Array(L * (ny + 1)), T = new Uint8Array(L * (ny + 1));
	const [Cx, Cy, Cz] = o.C, cc = Cx * Cx + Cy * Cy + Cz * Cz - r * r, monde = P[0], jour: V3 = [o.h[0] * 0.55 - o.d[0] * 0.5 - o.f[0] * 0.66, o.h[1] * 0.55 - o.d[1] * 0.5 - o.f[1] * 0.66, o.h[2] * 0.55 - o.d[2] * 0.5 - o.f[2] * 0.66];
	let u = 0, w = 0, s = 0, a = 0, vu = false, plein = 0; const PT = P.map((p) => (p.x1 > 1 || p.x0 < 0 ? TOURS : [0]));
	const tir = (X: number, Y: number) => {
		const p = X - o.cx, q = o.cy - Y, dx = o.f[0] * FOCALE + o.d[0] * p + o.h[0] * q, dy = o.f[1] * FOCALE + o.d[1] * p + o.h[1] * q, dz = o.f[2] * FOCALE + o.d[2] * p + o.h[2] * q, A = dx * dx + dy * dy + dz * dz, B = Cx * dx + Cy * dy + Cz * dz, disc = B * B - A * cc; vu = disc >= 0 && B < 0; plein = B < 0 ? 0.5 + (disc * FOCALE) / (2 * r * -B * Math.sqrt(A)) : 0;
		const t = (-B - (vu ? Math.sqrt(disc) : 0)) / A; let x = Cx + t * dx, y = Cy + t * dy, k = Cz + t * dz; const n = 1 / Math.sqrt(x * x + y * y + k * k); x *= n; y *= n; k *= n;
		u = Math.atan2(y, x) * 0.15915494309 + 0.5; w = haut(k); if (w > 0.99999) w = 0.99999; else if (w < 0.00001) w = 0.00001;
		const rase = vu ? -(dx * x + dy * y + dz * k) / Math.sqrt(A) : 0;   // 1 = vu de face, 0 = au ras de l'horizon
		const lum = x * jour[0] + y * jour[1] + k * jour[2]; s = 256 * Math.max(0.3, Math.min(1, 0.52 + 0.62 * lum)); a = 0;
		if (air) { const e = 1 - rase, v = e * e * e; a = Math.min(150, 205 * v * v + 26 * v); s = Math.min(s, 256 - a); }
	};
	for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { tir(z.x0 + i * PAS + 0.5, z.y0 + j * PAS + 0.5); const k = j * L + i; U[k] = u; W[k] = w; S[k] = s; H[k] = a; T[k] = vu ? 1 : 0; }
	const [br, bg, bb] = BRUME, brb = (bb << 16) | br, zl = z.x1 - z.x0, zh = z.y1 - z.y0;
	const point = (k: number, u1: number, w1: number, s1: number, a1: number, f: number) => {   // un point seul, au bord de la Terre : f = la part de ce point que la Terre couvre
		// au bord de la Terre et tout près des pôles, point par point : la carte du monde, ou le dessus du pays soulevé quand il couvre le pôle
		const q = u1 - Math.floor(u1), k2 = P[P.length - 1], ici = k2.nom === 'plaque' && w1 > k2.y0 && w1 < k2.y1 ? TOURS.find((t) => q + t > k2.x0 && q + t < k2.x1) : undefined, n = ici === undefined ? monde.N[0] : k2.N[0], ix = ici === undefined ? (q * n.ex) | 0 : Math.min(n.l - 1, ((q + ici - k2.x0) * n.ex) | 0), iy = Math.max(0, Math.min(n.h - 2, ((w1 - (ici === undefined ? 0 : k2.y0)) * n.ey) | 0)), c = n.d[iy * n.l + ix], S1 = s1 | 0, A1 = a1 | 0;
		const n1 = (((Math.imul(c & 0xff00ff, S1) + Math.imul(brb, A1)) >>> 8) & 0xff00ff) | (((((c >>> 8) & 255) * S1 + bg * A1) >> 8) << 8); if (f >= 1) { D[k] = 0xff000000 | n1; return; }
		const F1 = (f * 256) | 0, G1 = 256 - F1, v = D[k]; D[k] = 0xff000000 | (((Math.imul(n1 & 0xff00ff, F1) + Math.imul(v & 0xff00ff, G1)) >>> 8) & 0xff00ff) | (((((n1 >>> 8) & 255) * F1 + ((v >>> 8) & 255) * G1) >> 8) << 8);
	};
	for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
		const k = j * L + i, t = T[k] + T[k + 1] + T[k + L] + T[k + L + 1], X1 = Math.min(PAS, zl - i * PAS), Y1 = Math.min(PAS, zh - j * PAS); if (X1 <= 0 || Y1 <= 0) continue;
		if (!t && !(T[Math.max(0, k - L)] | T[Math.min(T.length - 1, k + 2 * L)] | T[Math.max(0, k - 1)] | T[Math.min(T.length - 1, k + 2)])) continue;
		let ua = U[k], ub = U[k + 1], uc = U[k + L], ud = U[k + L + 1]; const mi = Math.min(ua, ub, uc, ud), ma = Math.max(ua, ub, uc, ud);
		if (ma - mi > 0.5) { if (ua < 0.5) ua++; if (ub < 0.5) ub++; if (uc < 0.5) uc++; if (ud < 0.5) ud++; }
		const m2 = Math.min(ua, ub, uc, ud), M2 = Math.max(ua, ub, uc, ud);
		if (t < 4 || M2 - m2 > 0.02) { for (let y = 0; y < Y1; y++) for (let x = 0; x < X1; x++) { tir(z.x0 + i * PAS + x + 0.5, z.y0 + j * PAS + y + 0.5); if (plein > 0.004) point((j * PAS + y) * l + i * PAS + x, u, w, s, a, plein); } continue; }
		const wa = W[k], wb = W[k + 1], wc = W[k + L], wd = W[k + L + 1], wm = Math.min(wa, wb, wc, wd), wM = Math.max(wa, wb, wc, wd);
		// la carte la plus fine qui couvre ce carré, au bon niveau de détail
		let q = monde, best = 0, tour = 0; const etendue = Math.max(M2 - m2, wM - wm) / PAS;
		chercher: for (let c = P.length - 1; c > 0; c--) { const p = P[c], gx = 2 / p.N[0].ex, gy = 2 / p.N[0].ey; if (wm > p.y0 + gy && wM < p.y1 - gy) for (const s of m2 >= 1 ? TOURS : PT[c]) if (m2 + s > p.x0 + gx && M2 + s < p.x1 - gx) { best = 0; while (best < p.N.length - 1 && etendue * p.N[best].ex > 1.75) best++; if (etendue * p.N[best].ex > 2.2) break; q = p; tour = s; break chercher; } }   // trop fine vue de si loin : la suivante, plus large
		if (q === monde) { best = 0; while (best < q.N.length - 1 && etendue * q.N[best].ex > 1.75) best++; }
		const n = q.N[best], d = n.d, lg = n.l, mx = n.l - 2, my = n.h - 2, off = q === monde ? (m2 >= 1 ? 1 : 0) : q.x0 - tour;
		const sa = S[k], sb = S[k + 1], sc = S[k + L], sd = S[k + L + 1], ha = H[k], hb = H[k + 1], hc = H[k + L], hd = H[k + L + 1], v = 1 / PAS, ex = n.ex * 65536, ey = n.ey * 65536;
		// tout se compte en entiers (65 536 = un point de la carte) : c'est ce qui rend le peintre rapide
		const sur = (m2 - off) * n.ex > 0.6 && (M2 - off) * n.ex < mx && (wm - q.y0) * n.ey > 0.6 && (wM - q.y0) * n.ey < my, plat = Math.min(sa, sb, sc, sd) > 255.4 && Math.max(ha, hb, hc, hd) < 0.6;
		for (let y = 0; y < Y1; y++) {
			const f = y * v, u1 = ua + (uc - ua) * f, u2 = ub + (ud - ub) * f, w1 = wa + (wc - wa) * f, w2 = wb + (wd - wb) * f; let X = ((u1 - off) * ex - 32768) | 0, Y = ((w1 - q.y0) * ey - 32768) | 0, o0 = (j * PAS + y) * l + i * PAS; const dX = ((u2 - u1) * ex * v) | 0, dY = ((w2 - w1) * ey * v) | 0, fin = o0 + X1;
			if (sur && plat) {
				for (; o0 < fin; o0++, X += dX, Y += dY) {
					const p = (Y >> 16) * lg + (X >> 16), fx = (X >> 8) & 255, fy = (Y >> 8) & 255, k11 = (fx * fy) >> 8, k01 = fx - k11, k10 = fy - k11, k00 = 256 - fx - k10, A = d[p] | 0, B = d[p + 1] | 0, C = d[p + lg] | 0, E = d[p + lg + 1] | 0;
					D[o0] = -16777216 | (((Math.imul(A & 0xff00ff, k00) + Math.imul(B & 0xff00ff, k01) + Math.imul(C & 0xff00ff, k10) + Math.imul(E & 0xff00ff, k11)) >>> 8) & 0xff00ff) | ((((A >> 8) & 255) * k00 + ((B >> 8) & 255) * k01 + ((C >> 8) & 255) * k10 + ((E >> 8) & 255) * k11) & 0xff00);
				}
				continue;
			}
			const s1 = sa + (sc - sa) * f, h1 = ha + (hc - ha) * f; let s0 = (s1 * 65536) | 0, h0 = (h1 * 65536) | 0; const dS = ((sb + (sd - sb) * f - s1) * 65536 * v) | 0, dH = ((hb + (hd - hb) * f - h1) * 65536 * v) | 0;
			for (; o0 < fin; o0++, X += dX, Y += dY, s0 += dS, h0 += dH) {
				let ix = X >> 16, iy = Y >> 16, fy = (Y >> 8) & 255; const fx = (X >> 8) & 255; if (!sur) { if (ix < 0) ix = 0; else if (ix > mx) ix = mx; if (iy < 0) { iy = 0; fy = 0; } else if (iy > my) { iy = my; fy = 255; } }
				const p = iy * lg + ix, k11 = (fx * fy) >> 8, k01 = fx - k11, k10 = fy - k11, k00 = 256 - fx - k10, A = d[p] | 0, B = d[p + 1] | 0, C = d[p + lg] | 0, E = d[p + lg + 1] | 0, S1 = s0 >> 16, H1 = h0 >> 16;
				const rb = ((Math.imul(A & 0xff00ff, k00) + Math.imul(B & 0xff00ff, k01) + Math.imul(C & 0xff00ff, k10) + Math.imul(E & 0xff00ff, k11)) >>> 8) & 0xff00ff, g = (((A >> 8) & 255) * k00 + ((B >> 8) & 255) * k01 + ((C >> 8) & 255) * k10 + ((E >> 8) & 255) * k11) >> 8;
				D[o0] = -16777216 | (((Math.imul(rb, S1) + Math.imul(brb, H1)) >>> 8) & 0xff00ff) | ((g * S1 + bg * H1) & 0xff00);
			}
		}
	}
};

/* ---------- les pays : leurs côtes, leur drapeau posé sur le relief ---------- */
type Anneau = {p: Float64Array; n: number};   // des points sur la boule de rayon 1
type Pays = {geo: string; polys: number[][][][]; fiche: FichePays | null};
const PAYS = new Map<string, Pays | null>();
/** la Russie et les Fidji sont coupées en deux par la ligne de changement de date : leurs morceaux se rejoignent autour de `milieu`, et se recousent */
const recoudre = (P: number[][][][], milieu: number): number[][][][] => {
	// une île à cheval sur la ligne saute de 180 à -180 : ses points se suivent de nouveau (sauf l'Antarctique, qui fait vraiment le tour de la Terre)
	const suivre = (r: number[][]) => { let s = 0; const n = r.map(([x, y], i) => { if (i) { const d = x - r[i - 1][0]; if (d > 180) s -= 360; else if (d < -180) s += 360; } return [x + s, y]; }); return s ? r : n; };
	const L = P.map((q) => q.map(suivre)).map((q) => { const r = q[0], s = 360 * Math.round((milieu - r.reduce((a, x) => a + x[0], 0) / r.length) / 360); return s ? q.map((a) => a.map(([x, y]) => [x + s, y])) : q; });
	const coupe = (r: number[][], i: number) => Math.abs(Math.abs(r[i][0] % 360) - 180) < 1e-3 && Math.abs(r[i][0] - r[i + 1][0]) < 1e-3 && Math.abs(r[i][1] - r[i + 1][1]) > 1e-3, C = L.map((q) => q[0].flatMap((_, i) => (i < q[0].length - 1 && coupe(q[0], i) ? [i] : [])));
	for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (const a of C[i]) {
		const A = L[i][0], B = L[j][0], b = C[j].find((k) => Math.abs(A[a][0] - B[k][0]) < 1e-3 && Math.abs(A[a][1] - B[k + 1][1]) < 0.05 && Math.abs(A[a + 1][1] - B[k][1]) < 0.05); if (b === undefined) continue;
		const ra = A.slice(0, -1), rb = B.slice(0, -1), n = [...ra.slice(a + 1), ...ra.slice(0, a + 1), ...rb.slice(b + 2), ...rb.slice(0, b)]; L[i] = [[...n, n[0]], ...L[i].slice(1), ...L[j].slice(1)]; L.splice(j, 1); C.splice(j, 1); C[i] = L[i][0].flatMap((_, k) => (k < L[i][0].length - 1 && coupe(L[i][0], k) ? [k] : [])); j--; break;
	}
	return L;
};
const paysDe = (nom: string): Pays | null => {
	if (PAYS.has(nom)) return PAYS.get(nom)!; const geo = nomDuPays(nom), fin = geo && (FINS as unknown as Record<string, number[][][][]>)[geo], g = geo && !fin && PAYS_GEO.find((x) => x.properties?.name === geo)?.geometry, fiche = geo ? ficheDuPays(geo) : null;
	const P = fin || (g ? (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) : null), p = P ? {geo: geo!, polys: recoudre(P, fiche?.c[0] ?? 0), fiche} as Pays : null; PAYS.set(nom, p); return p;
};
const COTES = new Map<string, Anneau[]>();
/** les côtes d'un pays, au détail utile à l'échelle e (un point tous les 1,6 point d'image au plus) */
const principales = (p: Pays) => { const f = p.fiche; if (!f) return p.polys; const [o, s, e, n] = f.b, L = p.polys.filter((q) => { let a = 999, b = -999, c = 99, d = -99; for (const [lo, la] of q[0]) { let l = lo; while (l - f.c[0] > 180) l -= 360; while (l - f.c[0] < -180) l += 360; a = Math.min(a, l); b = Math.max(b, l); c = Math.min(c, la); d = Math.max(d, la); } return a > o - 0.3 && b < e + 0.3 && c > s - 0.3 && d < n + 0.3; }); const aire = (q: number[][][]) => { let a = 0; const r = q[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a); }; return (L.length ? L : p.polys).slice().sort((x, y) => aire(y) - aire(x)); };
/** des points bien à l'intérieur des terres d'un pays, un près de chaque cible (x et y de -1 à 1 : ouest-est, nord-sud) : là où se plantent les choses */
const PLANTS = new Map<string, [number, number][]>();
export const plantes = (nom: string, cibles: [number, number][]): [number, number][] => {
	const cle = nom + '|' + cibles.join(';'), deja = PLANTS.get(cle); if (deja) return deja; const p = paysDe(nom), f = p?.fiche; if (!p || !f) return cibles.map(() => [0, 0]);
	const k = Math.cos(f.c[1] * RAD), X = (lo: number) => { let l = lo - f.c[0]; if (l > 180) l -= 360; if (l < -180) l += 360; return l * k; }, L = principales(p).slice(0, 1).flatMap((q) => q.slice(0, 1).map((r) => { const pas = Math.max(1, Math.floor(r.length / 700)); return r.filter((_, i) => i % pas === 0).map(([lo, la]) => [X(lo), la - f.c[1]]); }));
	const xs = L.flat().map((q) => q[0]), ys = L.flat().map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), T = Math.max(x1 - x0, y1 - y0), A = [X(f.a[0]), f.a[1] - f.c[1]], C: [number, number, number][] = [[A[0], A[1], T]];
	for (let i = 1; i < 26; i++) for (let j = 1; j < 22; j++) { const x = x0 + ((x1 - x0) * i) / 26, y = y0 + ((y1 - y0) * j) / 22; let d = 1e9, dedans = false; for (const r of L) for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const [ax, ay] = r[b], [bx, by] = r[a]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dedans = !dedans; d = Math.min(d, (bx - x) ** 2 + (by - y) ** 2); } if (dedans && d > (T * 0.035) ** 2) C.push([x, y, Math.sqrt(d)]); }
	const pris: number[] = [], R = cibles.map(([u, v]) => { const x = A[0] + (u * (x1 - x0)) / 2, y = A[1] - (v * (y1 - y0)) / 2; let m = 0, b = 1e9; C.forEach((c, i) => { const q = Math.hypot(c[0] - x, c[1] - y) + (pris.includes(i) ? T * 0.12 : 0); if (q < b) { b = q; m = i; } }); pris.push(m); return [f.c[0] + C[m][0] / k, f.c[1] + C[m][1]] as [number, number]; });
	PLANTS.set(cle, R); return R;
};
const cotes = (p: Pays, e: number): Anneau[] => {
	const q = Math.round(Math.log2(e) * 2) / 2, cle = p.geo + '|' + q; let L = COTES.get(cle); if (L) return L; const pas = 1.6 / 2 ** q; L = [];
	for (const poly of principales(p)) for (const r of poly) {
		const P: number[] = []; let x0 = 9, y0 = 9, z0 = 9, x1 = 9, x2 = -9, z1 = 9, z2 = -9, y1 = 9, y2 = -9;
		for (const [lo, la] of r) { const [x, y, z] = boule(lo, la); if (Math.abs(x - x0) + Math.abs(y - y0) + Math.abs(z - z0) < pas * 1.3) continue; P.push(x, y, z); x0 = x; y0 = y; z0 = z; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
		if (P.length >= 12 && Math.max(x2 - x1, y2 - y1, z2 - z1) > pas * 2.4) L.push({p: new Float64Array(P), n: P.length / 3});
	}
	COTES.set(cle, L); return L;
};
const mx = (lon: number) => (lon + 180) / 360, my = (lat: number) => { const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; };
type Cadre = {x0: number; y0: number; x1: number; y1: number};
/** les tours possibles d'une carte à l'autre bout du monde : Fidji est à la fois tout à droite et tout à gauche de la carte */
const TOURS = [0, 1, -1], croise = (a: Cadre, b: Cadre, s = 0) => a.x1 + s >= b.x0 && a.x0 + s <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1, decale = (c: Cadre, s: number): Cadre => ({...c, x0: c.x0 + s, x1: c.x1 + s});
const boiteDe = (poly: number[][][]): Cadre => { let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const [lo, la] of poly[0]) { const x = mx(lo), y = my(la); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return {x0, y0, x1, y1}; };
export const drapeauDe = (f: FichePays | null) => (f?.iso ? staticFile(`cartes/drapeaux/${f.iso}.webp`) : null);
type Tenue = {drapeau: HTMLImageElement | null; couleur: string};
/** habille un pays dans une image de Mercator (dont le coin est en (X, Y), à d points par unité) : son drapeau tendu sur ses terres, creusé par le relief, un liseré clair */
/** la côte de l'Antarctique fait le tour de la Terre : à plat, elle se referme par le pôle, sinon le bout du monde reste un trou */
const autourDuPole = (r: number[][]) => {
	const i = r.findIndex((q, k) => k > 0 && Math.abs(q[0] - r[k - 1][0]) > 180), a = i > 0 ? r[i - 1] : r[r.length - 1], b = r[Math.max(0, i)], s = a[0] > b[0] ? 180 : -180, bas = r.reduce((m, q) => m + q[1], 0) < 0 ? -90 : 90;
	if (i < 0 && Math.abs(a[0] - b[0]) < 350) return r;
	return [[-s * 1.05, b[1]], ...(i > 0 ? [...r.slice(i), ...r.slice(1, i)] : r), [s * 1.05, a[1]], [s * 1.05, bas], [-s * 1.05, bas]];   // elle se referme en dehors de la carte : aucun trait blanc jusqu'au pôle
};
const habiller = (g: CanvasRenderingContext2D, p: Pays, t: Tenue, ombres: {im: CanvasImageSource; c: Cadre}[], X: number, Y: number, d: number, trait: number) => {
	const tout = new Path2D(), B = p.fiche ? {x0: mx(p.fiche.b[0]), x1: mx(p.fiche.b[2]), y0: my(p.fiche.b[3]), y1: my(p.fiche.b[1])} : boiteDe(p.polys[0]); if (B.x1 - B.x0 > 0.99) { B.x0 = 0; B.x1 = 1; }
	const tendre = (b: Cadre) => {   // le drapeau, tendu sur les terres, sans jamais l'étirer plus d'une fois et demie
		const l = (b.x1 - b.x0) * d, h = (b.y1 - b.y0) * d; if (!t.drapeau) { g.fillStyle = t.couleur; g.fillRect((b.x0 - X) * d - 4, (b.y0 - Y) * d - 4, l + 8, h + 8); return; }
		const f = 4 / 3, k = Math.max(f / 1.55, Math.min(f * 1.55, l / h)), L = Math.max(l, h * k) + 6, H = L / k; g.drawImage(t.drapeau, (b.x0 - X) * d + (l - L) / 2, (b.y0 - Y) * d + (h - H) / 2, L, H);
	};
	g.save(); g.beginPath(); g.imageSmoothingQuality = 'high'; const loin: Cadre[] = [];
	for (const poly of p.polys) { const b = boiteDe(poly), dedans = b.x0 > B.x0 - 0.004 && b.x1 < B.x1 + 0.004 && b.y0 > B.y0 - 0.004 && b.y1 < B.y1 + 0.004; if (!dedans) loin.push(b); for (const r of poly) autourDuPole(r).forEach(([lo, la], i) => { const x = (mx(lo) - X) * d, y = ((la < -89 ? 1.02 : la > 89 ? -0.02 : my(la)) - Y) * d; if (i) tout.lineTo(x, y); else tout.moveTo(x, y); }), tout.closePath(); }
	g.clip(tout, 'evenodd'); loin.forEach(tendre); tendre(B);
	g.globalCompositeOperation = 'hard-light'; for (const o of ombres) g.drawImage(o.im, (o.c.x0 - X) * d, (o.c.y0 - Y) * d, (o.c.x1 - o.c.x0) * d, (o.c.y1 - o.c.y0) * d); g.globalCompositeOperation = 'source-over';
	g.lineJoin = 'round'; g.lineWidth = trait * 2.4; g.strokeStyle = 'rgba(20,16,30,.30)'; g.save(); g.translate(-trait * 0.7, -trait * 0.7); g.stroke(tout); g.restore(); g.lineWidth = trait * 2; g.strokeStyle = 'rgba(255,255,255,.92)'; g.stroke(tout); g.restore();
};
const OMBRE_MONDE = () => staticFile('cartes/monde-ombre.jpg');
const ombreDe = (nom: string, b?: CoucheTerre) => (b ? media(`medias/carte/${nom}-ombre.jpg`) : OMBRE_MONDE());
const HABITS = new Map<string, Set<string>>();   // les pays déjà posés sur chaque carte
/** pose un pays sur une carte prête à peindre, à tous ses niveaux de détail */
const poserSur = async (k: Peau, cle: string, p: Pays, t: Tenue, ombre: string | null) => {
	const S = HABITS.get(cle) || new Set<string>(); HABITS.set(cle, S); if (S.has(p.geo)) return; S.add(p.geo); const im = ombre ? await image(ombre) : null; for (const s of TOURS) poserUnTour(k, p, t, im, s);
	if (k.monde) for (const B of k.N) for (let y = 0; y < B.h; y++) B.d.copyWithin(y * B.l + B.l - BORD, y * B.l, y * B.l + BORD);
};
const poserUnTour = (k: Peau, p: Pays, t: Tenue, im: HTMLImageElement | null, tour: number) => {
	let b: Cadre = {x0: 9, y0: 9, x1: -9, y1: -9}; for (const poly of p.polys) { const q = decale(boiteDe(poly), tour); if (!croise(q, k)) continue; b = {x0: Math.min(b.x0, q.x0), y0: Math.min(b.y0, q.y0), x1: Math.max(b.x1, q.x1), y1: Math.max(b.y1, q.y1)}; }
	if (b.x1 < b.x0) return; const n = k.N[0], X = Math.max(0, Math.floor((b.x0 - k.x0) * n.ex) - 4) & ~7, Y = Math.max(0, Math.floor((b.y0 - k.y0) * n.ey) - 4) & ~7, x2 = Math.min(n.l - (k.monde ? BORD : 0), Math.ceil((b.x1 - k.x0) * n.ex) + 4), y2 = Math.min(n.h, Math.ceil((b.y1 - k.y0) * n.ey) + 4), l = x2 - X, h = y2 - Y; if (l < 2 || h < 2) return;
	const c = toile(l, h), g = c.getContext('2d', {willReadFrequently: true})!; habiller(g, p, t, im ? [{im, c: decale(k, -tour)}] : [], k.x0 + X / n.ex - tour, k.y0 + Y / n.ey, n.ex, k.monde ? 0.8 : 1.5); const s = g.getImageData(0, 0, l, h).data;
	for (let y = 0; y < h; y++) for (let x = 0, i = y * l * 4, o = (Y + y) * n.l + X; x < l; x++, i += 4, o++) { const a = s[i + 3]; if (!a) continue; const f = Math.round(a * 0.94), q = 255 - f, v = n.d[o]; n.d[o] = 0xff000000 | ((((s[i + 2] * f + ((v >>> 16) & 255) * q) / 255) | 0) << 16) | ((((s[i + 1] * f + ((v >>> 8) & 255) * q) / 255) | 0) << 8) | (((s[i] * f + (v & 255) * q) / 255) | 0); }
	for (let i = 1; i < k.N.length; i++) { const A = k.N[i - 1], B = k.N[i], z = 2 ** i, X0 = X / z | 0, Y0 = Y / z | 0, X1 = Math.min((B.l - 1) | 0, Math.ceil(x2 / z)), Y1 = Math.min(B.h - 1, Math.ceil(y2 / z)); for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const o = 2 * y * A.l + 2 * x, a = A.d[o], b2 = A.d[o + 1], c2 = A.d[o + A.l], d = A.d[o + A.l + 1]; if (d === undefined) continue; const m = (v: number) => (((a >>> v) & 255) + ((b2 >>> v) & 255) + ((c2 >>> v) & 255) + ((d >>> v) & 255)) >> 2; B.d[y * B.l + x] = 0xff000000 | (m(16) << 16) | (m(8) << 8) | m(0); } }
};

/* ---------- un pays soulevé : un morceau de Terre, ses falaises en couches, son dessus en relief ---------- */
const COUCHES_TERRE: [number, V3][] = [[0, [98, 66, 40]], [0.15, [189, 133, 76]], [0.43, [139, 94, 60]], [0.74, [142, 134, 126]]];   // chaque couche va jusqu'en bas : la suivante la recouvre
const JOURS = [1.17, 1.12, 1.06, 0.99, 0.9, 0.8, 0.71], bruit = (i: number) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
type Traces = {sol: Path2D; dessus: Path2D; murs: Path2D[][]; ombres: Path2D[]; z: Zone};
const tracer = (o: Oeil, A: Anneau[], h: number, ombre: number, dessous = 0): Traces => {
	const c = Math.hypot(...o.C), u = o.C.map((x) => x / c) as V3, sol = new Path2D(), dessus = new Path2D(), ombres = ombre > 0 ? [0.25, 0.5, 0.75, 1].map(() => new Path2D()) : [], murs = COUCHES_TERRE.map(() => JOURS.map(() => new Path2D())), z = {x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9}, r0 = 1 + dessous, r1 = r0 + h;
	const g = -(o.n[0] * o.f[0] + o.n[1] * o.f[1] + o.n[2] * o.f[2]), bas = [0, 1, 2].map((i) => -o.h[i] * g) as V3;
	const poser = (x: number, y: number, k: number, r: number): [number, number, boolean] => {   // un point derrière l'horizon se range sur l'horizon
		const q = (x * u[0] + y * u[1] + k * u[2]) * c; if (q >= r) { const e = versEcran(o, x * r, y * r, k * r); return [e[0], e[1], true]; }
		const m = q / c, a = x - m * u[0], b = y - m * u[1], d = k - m * u[2], l = Math.hypot(a, b, d) || 1, t = r / c, s = Math.sqrt(1 - t * t) / l, e = versEcran(o, (u[0] * t + a * s) * r, (u[1] * t + b * s) * r, (u[2] * t + d * s) * r); return [e[0], e[1], false];
	};
	for (const {p, n} of A) {
		const S = new Float64Array(2 * n), T = new Float64Array(2 * n), V = new Uint8Array(n); let vus = 0;
		for (let i = 0; i < n; i++) { const a = poser(p[3 * i], p[3 * i + 1], p[3 * i + 2], r0), b = poser(p[3 * i], p[3 * i + 1], p[3 * i + 2], r1); S[2 * i] = a[0]; S[2 * i + 1] = a[1]; T[2 * i] = b[0]; T[2 * i + 1] = b[1]; V[i] = b[2] ? 1 : 0; vus += V[i]; }
		if (!vus) continue;
		for (let i = 0; i < n; i++) { const x = T[2 * i], y = T[2 * i + 1]; z.x0 = Math.min(z.x0, x); z.x1 = Math.max(z.x1, x); z.y0 = Math.min(z.y0, y); z.y1 = Math.max(z.y1, y); if (i) { dessus.lineTo(x, y); sol.lineTo(S[2 * i], S[2 * i + 1]); } else { dessus.moveTo(x, y); sol.moveTo(S[0], S[1]); } }
		dessus.closePath(); sol.closePath();
		ombres.forEach((w, m) => { const k = dessous + ombre * (m + 1) / 4; for (let i = 0; i < n; i++) { let x = p[3 * i] + (o.d[0] * 0.8 + bas[0] * 0.35) * k, y = p[3 * i + 1] + (o.d[1] * 0.8 + bas[1] * 0.35) * k, q = p[3 * i + 2] + (o.d[2] * 0.8 + bas[2] * 0.35) * k; const l = 1 / Math.hypot(x, y, q); x *= l; y *= l; q *= l; const e = poser(x, y, q, 1); if (i) w.lineTo(e[0], e[1]); else w.moveTo(e[0], e[1]); } w.closePath(); });
		if (Math.abs(h) * versEcran(o, p[0] * r1, p[1] * r1, p[2] * r1)[2] < 0.8) continue;
		// les falaises que l'on voit, en bandes : une bande par côté éclairé de la même façon, ses couches l'une sous l'autre
		const jour = new Int8Array(n); let debut = 0;
		for (let i = 0; i < n; i++) { const j = i + 1 < n ? i + 1 : 0, ax = S[2 * i], ay = S[2 * i + 1], bx = S[2 * j], by = S[2 * j + 1]; jour[i] = -1; if ((!V[i] && !V[j]) || (bx - ax) * (T[2 * i + 1] - ay) - (by - ay) * (T[2 * i] - ax) <= 0) continue; const nx = (by - ay) / (Math.hypot(bx - ax, by - ay) || 1); jour[i] = Math.max(0, Math.min(6, Math.round((nx + 0.85) * 3.5))); if (i && jour[i - 1] < 0) debut = i; }
		for (let q = 0; q < n;) {
			const i = (debut + q) % n, c1 = jour[i]; if (c1 < 0) { q++; continue; } let m = 1; while (q + m < n && jour[(i + m) % n] === c1) m++;
			COUCHES_TERRE.forEach(([de], w) => { const M = murs[w][c1]; for (let x = 0; x <= m; x++) { const p1 = (i + x) % n, f1 = de ? de + (bruit(p1) - 0.5) * 0.09 : 0, X = T[2 * p1] + (S[2 * p1] - T[2 * p1]) * f1, Y = T[2 * p1 + 1] + (S[2 * p1 + 1] - T[2 * p1 + 1]) * f1; if (x) M.lineTo(X, Y); else M.moveTo(X, Y); } for (let x = m; x >= 0; x--) { const p1 = (i + x) % n; M.lineTo(S[2 * p1], S[2 * p1 + 1]); } M.closePath(); });
			q += m;
		}
	}
	return {sol, dessus, murs, ombres, z};
};
const PLAQUES = new Map<string, Peau>();
/** le dessus d'un pays soulevé : son drapeau tendu sur son relief, net à l'échelle e */
const plaqueDe = (p: Pays, t: Tenue, e: number, ombres: {im: CanvasImageSource; c: Cadre}[]): Peau => {
	const q = Math.round(Math.log2(e) * 2) / 2, cle = `${p.geo}|${q}|${t.couleur}|${!!t.drapeau}`; let k = PLAQUES.get(cle); if (k) return k;
	const b = p.polys.map(boiteDe).reduce((a, x) => ({x0: Math.min(a.x0, x.x0), y0: Math.min(a.y0, x.y0), x1: Math.max(a.x1, x.x1), y1: Math.max(a.y1, x.y1)})), f = p.fiche ? {x0: Math.max(b.x0, mx(p.fiche.b[0]) - 0.012), x1: Math.min(b.x1, mx(p.fiche.b[2]) + 0.012), y0: Math.max(b.y0, my(p.fiche.b[3]) - 0.012), y1: Math.min(b.y1, my(p.fiche.b[1]) + 0.012)} : b; if (p.fiche && p.fiche.b[2] - p.fiche.b[0] > 356) { f.x0 = 0; f.x1 = 1; }
	const lat = p.fiche ? p.fiche.c[1] : 45, d0 = 2 ** q * 2 * Math.PI * Math.cos(Math.min(75, Math.abs(lat)) * RAD) * 1.2, d = Math.min(d0, Math.sqrt(3.4e6 / ((f.x1 - f.x0) * (f.y1 - f.y0)))), m = 6 / d, c: Cadre = {x0: f.x0 - m, y0: f.y0 - m, x1: f.x1 + m, y1: f.y1 + m}, l = Math.ceil((c.x1 - c.x0) * d), h = Math.ceil((c.y1 - c.y0) * d);
	const cv = toile(l, h), g = cv.getContext('2d', {willReadFrequently: true})!; g.fillStyle = '#fff'; g.fillRect(0, 0, l, h); habiller(g, p, t, ombres, c.x0, c.y0, d, 1.5 * d / d0 * 1.2);
	k = {nom: 'plaque', x0: c.x0, y0: c.y0, x1: c.x0 + l / d, y1: c.y0 + h / d, monde: false, N: niveaux(cv, l, h, {x0: c.x0, y0: c.y0, x1: c.x0 + l / d, y1: c.y0 + h / d, monde: false})}; PLAQUES.set(cle, k); if (PLAQUES.size > 6) PLAQUES.delete(PLAQUES.keys().next().value!); return k;
};

/* ---------- un morceau de terrain découpé dans la vraie carte, à sa vraie taille : il se soulève, s'emporte et se pose ailleurs ---------- */
const RT = 6371.0088;
const axes = (lon: number, lat: number): [V3, V3, V3] => { const la = lat * RAD, lo = lon * RAD, sl = Math.sin(la), cl = Math.cos(la), so = Math.sin(lo), co = Math.cos(lo); return [[cl * co, cl * so, sl], [-so, co, 0], [-sl * co, -sl * so, cl]]; };
const surBoule = ([n, E, N]: [V3, V3, V3], x: number, y: number): V3 => { const d = Math.hypot(x, y) / RT, c = Math.cos(d), s = d < 1e-9 ? 1 / RT : Math.sin(d) / (d * RT); return [n[0] * c + (E[0] * x + N[0] * y) * s, n[1] * c + (E[1] * x + N[1] * y) * s, n[2] * c + (E[2] * x + N[2] * y) * s]; };
/** autour de (lon, lat) : où est le point à x kilomètres à l'est et y kilomètres au nord, à sa vraie distance → [lon, lat] */
export const enKm = (lon: number, lat: number) => { const R = axes(lon, lat); return (x: number, y: number): [number, number] => { const p = surBoule(R, x, y); return [Math.atan2(p[1], p[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD]; }; };
/** l'inverse : à combien de kilomètres à l'est et au nord de (lon, lat) se trouve ce point, à sa vraie distance */
export const versKm = (lon: number, lat: number) => { const [n, E, N] = axes(lon, lat); return (lo: number, la: number): [number, number] => { const p = boule(lo, la), x = p[0] * E[0] + p[1] * E[1] + p[2] * E[2], y = p[0] * N[0] + p[1] * N[1] + p[2] * N[2], z = p[0] * n[0] + p[1] * n[1] + p[2] * n[2], h = Math.hypot(x, y) || 1, d = Math.atan2(h, z) * RT; return [(x / h) * d, (y / h) * d]; }; };
/** les vraies côtes d'un pays, en kilomètres autour de son milieu : de quoi le poser ailleurs, à sa vraie taille */
export const bordsDuPays = (nom: string, lon: number, lat: number): [number, number][][] => {
	const p = paysDe(nom); if (!p) return []; const v = versKm(lon, lat), L = principales(p).map((q) => q[0].map(([lo, la]) => v(lo, la))), T = Math.max(...L.flat().map(([x, y]) => Math.hypot(x, y)));
	return L.map((r) => { const s: [number, number][] = []; for (const q of r) if (!s.length || Math.hypot(q[0] - s[s.length - 1][0], q[1] - s[s.length - 1][1]) > T / 260) s.push(q); return s; }).filter((r) => r.length > 5).slice(0, 14);
};
/** un bloc que la caméra emporte sous elle : où il est, et à quelle hauteur (en rayons de la Terre), pour garder l'échelle `ech` au milieu de l'image */
export const porter = (v: VueTerre, ech: number): {lon: number; lat: number; bas: number} => {
	const o = oeilDe(v), s = Math.max(0, 1 - FOCALE / ech / o.dist), p = o.n.map((x, i) => x + (o.C[i] - x) * s), r = Math.hypot(p[0], p[1], p[2]); return {lon: Math.atan2(p[1], p[0]) / RAD, lat: Math.asin(p[2] / r) / RAD, bas: s ? r - 1 : 0};
};
/** ce qu'un bloc porte : le sol qui est dessous ({}), ou celui d'un autre endroit (`de`), à la même échelle ; `terne` = un sol vidé de ses couleurs */
export type SolTerre = {de?: [number, number]; terne?: boolean};
/** un bloc : `bords` = ses contours, en kilomètres autour de son milieu [est, nord] ; (lon, lat) = là où il est ; `haut` = son épaisseur en points d'image ; `bas` = la hauteur
 *  de son dessous quand il vole (en rayons de la Terre) ; `ech` = son échelle à l'écran (celle de la vue par défaut) ; `puis` + `k` (0 à 1) = un autre sol qui le recouvre
 *  depuis son milieu ; `trou` = là d'où il a été arraché */
export type BlocTerre = {cle: string; bords: [number, number][][]; lon: number; lat: number; haut: number; bas?: number; ech?: number; sol: SolTerre; puis?: SolTerre; k?: number; trou?: [number, number]; trait?: string};
const anneauxDe = (b: {bords: [number, number][][]}, lon: number, lat: number): Anneau[] => { const R = axes(lon, lat); return b.bords.map((r) => { const p = new Float64Array(3 * r.length), n = r.length, retourne = r.reduce((a, [x, y], i) => { const q = r[(i + 1) % n]; return a + x * q[1] - q[0] * y; }, 0) > 0; for (let i = 0; i < n; i++) { const [x, y] = r[retourne ? n - 1 - i : i]; p.set(surBoule(R, x, y), 3 * i); } return {p, n}; }); };   // toujours dans le sens des aiguilles d'une montre : les falaises se voient du bon côté
/** la place d'un bloc sur la carte à plat */
const boiteBloc = (A: Anneau[], lon: number): Cadre => { const c = mx(lon), B = {x0: 9, y0: 9, x1: -9, y1: -9}; for (const {p, n} of A) for (let i = 0; i < n; i++) { let u = Math.atan2(p[3 * i + 1], p[3 * i]) / (2 * Math.PI) + 0.5; if (u - c > 0.5) u--; else if (c - u > 0.5) u++; const w = haut(p[3 * i + 2]); B.x0 = Math.min(B.x0, u); B.x1 = Math.max(B.x1, u); B.y0 = Math.min(B.y0, w); B.y1 = Math.max(B.y1, w); } return B; };
const SOLS = new Map<string, {l: number; h: number; N: Uint32Array[]}>(), MAILLE = 16;
/** le dessus d'un bloc : chaque point va chercher le vrai sol à sa vraie distance du milieu, là d'où il vient */
const solDe = (b: BlocTerre, s: SolTerre, B: Cadre, e: number, src: Peau[]): Peau | null => {
	if (!s.de && !s.terne) return null; const q = Math.round(Math.log2(e) * 2) / 2, m = 0.012, X0 = B.x0 - (B.x1 - B.x0) * m, Y0 = B.y0 - (B.y1 - B.y0) * m, X1 = B.x1 + (B.x1 - B.x0) * m, Y1 = B.y1 + (B.y1 - B.y0) * m, gros = Y1 - Y0 > 0.012;
	const cle = [b.cle, q, s.terne ? 1 : 0, s.de ? s.de.join() + (gros ? '~' + Math.round(b.lat / 3) : '') : b.lon.toFixed(5) + ',' + b.lat.toFixed(5), b.bords.map((r) => r[0].map((v) => v.toPrecision(5))).join('/'), src.map((p) => p.nom).join()].join('|');
	let S = SOLS.get(cle);
	if (!S) {
		const d = Math.min(2 ** q * 2 * Math.PI * Math.cos(Math.min(78, Math.abs(b.lat)) * RAD) * 1.12, Math.sqrt(1.5e6 / ((X1 - X0) * (Y1 - Y0)))), l = Math.max(8, Math.ceil((X1 - X0) * d)), h = Math.max(8, Math.ceil((Y1 - Y0) * d)), D = new Uint32Array(l * h), nx = Math.ceil(l / MAILLE), ny = Math.ceil(h / MAILLE), L = nx + 1, U = new Float64Array(L * (ny + 1)), W = new Float64Array(L * (ny + 1)), ici = axes(b.lon, b.lat), la = s.de && axes(s.de[0], s.de[1]), cu = s.de ? mx(s.de[0]) : 0;
		for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
			let u = X0 + (i * MAILLE) / d, w = Y0 + (j * MAILLE) / d; if (la) {
				const f = Math.atan(Math.sinh(Math.PI * (1 - 2 * w))), p = boule(u * 360 - 180, f / RAD), x = p[0] * ici[1][0] + p[1] * ici[1][1] + p[2] * ici[1][2], y = p[0] * ici[2][0] + p[1] * ici[2][1] + p[2] * ici[2][2], z = p[0] * ici[0][0] + p[1] * ici[0][1] + p[2] * ici[0][2], n = Math.hypot(x, y) || 1, k = Math.atan2(n, z) * RT, t = surBoule(la, (x / n) * k, (y / n) * k);
				u = Math.atan2(t[1], t[0]) / (2 * Math.PI) + 0.5; if (u - cu > 0.5) u--; else if (cu - u > 0.5) u++; w = haut(t[2]);
			}
			U[j * L + i] = u; W[j * L + i] = w;
		}
		for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
			const k = j * L + i, ua = U[k], ub = U[k + 1], uc = U[k + L], ud = U[k + L + 1], wa = W[k], wb = W[k + 1], wc = W[k + L], wd = W[k + L + 1], m1 = Math.min(ua, ub, uc, ud), M1 = Math.max(ua, ub, uc, ud), m2 = Math.min(wa, wb, wc, wd), M2 = Math.max(wa, wb, wc, wd); let P = src[0], tour = 0;
			for (let c = src.length - 1; c > 0; c--) { const p = src[c], s1 = TOURS.find((t) => m1 + t > p.x0 && M1 + t < p.x1); if (s1 !== undefined && m2 > p.y0 && M2 < p.y1) { P = p; tour = s1; break; } }
			let a = 0; const pas = Math.max(M1 - m1, M2 - m2) / MAILLE; while (a < P.N.length - 1 && pas * P.N[a].ex > 1.6) a++; const n = P.N[a], monde = P.monde;
			for (let y = 0; y < MAILLE && j * MAILLE + y < h; y++) for (let x = 0; x < MAILLE && i * MAILLE + x < l; x++) {
				const f = x / MAILLE, v = y / MAILLE; let u = ua + (ub - ua) * f + (uc - ua + (ud - uc - ub + ua) * f) * v; const w = wa + (wb - wa) * f + (wc - wa + (wd - wc - wb + wa) * f) * v; if (monde) u -= Math.floor(u); else u += tour - P.x0;
				const px = Math.max(0, Math.min(n.l - 1.01, u * n.ex - 0.5)), py = Math.max(0, Math.min(n.h - 1.01, (w - P.y0) * n.ey - 0.5)), ix = px | 0, iy = py | 0, fx = ((px - ix) * 256) | 0, fy = ((py - iy) * 256) | 0, o = iy * n.l + ix, k11 = (fx * fy) >> 8, k01 = fx - k11, k10 = fy - k11, k00 = 256 - fx - k10, A = n.d[o], B2 = n.d[o + 1], C = n.d[Math.min(n.d.length - 1, o + n.l)], E = n.d[Math.min(n.d.length - 1, o + n.l + 1)];
				let r = ((A & 255) * k00 + (B2 & 255) * k01 + (C & 255) * k10 + (E & 255) * k11) >> 8, g = (((A >> 8) & 255) * k00 + ((B2 >> 8) & 255) * k01 + ((C >> 8) & 255) * k10 + ((E >> 8) & 255) * k11) >> 8, b1 = (((A >> 16) & 255) * k00 + ((B2 >> 16) & 255) * k01 + ((C >> 16) & 255) * k10 + ((E >> 16) & 255) * k11) >> 8;
				if (s.terne) { const l1 = (r * 77 + g * 150 + b1 * 29) >> 8, g1 = Math.max(0, Math.min(255, (l1 - 104) * 1.12 + 112)); r = Math.max(0, Math.min(255, g1 * 1.03 + (r - l1) * 0.36)); g = Math.max(0, Math.min(255, g1 * 0.99 + (g - l1) * 0.3)); b1 = Math.max(0, Math.min(255, g1 * 0.96 + (b1 - l1) * 0.36)); }
				D[(j * MAILLE + y) * l + i * MAILLE + x] = 0xff000000 | (b1 << 16) | (g << 8) | r;
			}
		}
		const l2 = l >> 1, h2 = h >> 1, E = new Uint32Array(l2 * h2); for (let y = 0; y < h2; y++) for (let x = 0; x < l2; x++) { const o = 2 * y * l + 2 * x, a = D[o], c = D[o + 1], u = D[o + l], v = D[o + l + 1], k = (n: number) => (((a >>> n) & 255) + ((c >>> n) & 255) + ((u >>> n) & 255) + ((v >>> n) & 255)) >> 2; E[y * l2 + x] = 0xff000000 | (k(16) << 16) | (k(8) << 8) | k(0); }
		S = {l, h, N: [D, E]}; SOLS.set(cle, S); if (SOLS.size > 6) SOLS.delete(SOLS.keys().next().value!);
	} else { SOLS.delete(cle); SOLS.set(cle, S); }
	return {nom: 'plaque', x0: X0, y0: Y0, x1: X1, y1: Y1, monde: false, N: S.N.map((d, i) => ({l: S!.l >> i, h: S!.h >> i, ex: (S!.l >> i) / (X1 - X0), ey: (S!.h >> i) / (Y1 - Y0), d}))};
};

/* ---------- la pièce prête à servir ---------- */
/** un pays levé : `haut` = de combien il se soulève (en points d'image), `k` = son drapeau qui se répand depuis son milieu (0 à 1) */
export type LeveTerre = {pays: string; haut: number; k?: number; couleur?: string};
let TAMPON: {c: HTMLCanvasElement; g: CanvasRenderingContext2D; I: ImageData; D: Uint32Array} | null = null, DESSUS: HTMLCanvasElement | null = null;
const etoiles = (g: CanvasRenderingContext2D) => { g.fillStyle = '#04070f'; g.fillRect(0, 0, LARGE, HAUTE); for (let i = 0; i < 520; i++) { const a = bruit(i * 3 + 1), r = 0.55 + 1.9 * a ** 5; g.globalAlpha = 0.25 + 0.75 * bruit(i * 7 + 2); g.fillStyle = i % 7 ? '#fff' : i % 2 ? '#ffdcb0' : '#bcd6ff'; g.beginPath(); g.arc(bruit(i + 0.5) * LARGE, bruit(i * 11 + 4) * HAUTE, r, 0, 7); g.fill(); } g.globalAlpha = 1; };
let CIEL: HTMLCanvasElement | null = null, CIEL32: Uint32Array | null = null;
const teinteDe = (c: V3, k: number) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(',')})`;
/** ce que voit la caméra, en coordonnées de Mercator, et la plus grande finesse utile */
const champ = (o: Oeil) => {
	const cc = o.C[0] ** 2 + o.C[1] ** 2 + o.C[2] ** 2 - 1, L: [number, number][] = []; const c0 = mx(Math.atan2(o.n[1], o.n[0]) / RAD);
	for (let j = 0; j <= 10; j++) for (let i = 0; i <= 6; i++) { const p = (i / 6) * LARGE - o.cx, q = o.cy - (j / 10) * HAUTE, D = [0, 1, 2].map((k) => o.f[k] * FOCALE + o.d[k] * p + o.h[k] * q), A = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, B = o.C[0] * D[0] + o.C[1] * D[1] + o.C[2] * D[2], d = B * B - A * cc; if (d < 0) continue; const t = (-B - Math.sqrt(d)) / A; let u = Math.atan2(o.C[1] + t * D[1], o.C[0] + t * D[0]) / (2 * Math.PI) + 0.5; if (u - c0 > 0.5) u--; else if (c0 - u > 0.5) u++; L.push([u, haut(o.C[2] + t * D[2])]); }
	return {x0: Math.min(...L.map((a) => a[0])), x1: Math.max(...L.map((a) => a[0])), y0: Math.min(...L.map((a) => a[1])), y1: Math.max(...L.map((a) => a[1]))};
};
/** peint les cartes `Q` sur la boule de rayon r, dans la forme `t.dessus` seulement (et dans le rond, quand un sol se répand depuis le milieu) */
const couvrir = (g: CanvasRenderingContext2D, o: Oeil, t: Traces, z: Zone, r: number, Q: Peau[], rond?: [number, number, number]) => {
	const l = z.x1 - z.x0, H = z.y1 - z.y0, D = new Uint32Array(l * H); peindreBoule(D, l, z, o, Q, r, false); DESSUS = DESSUS || toile(LARGE, HAUTE); const q = DESSUS.getContext('2d')!; q.putImageData(new ImageData(new Uint8ClampedArray(D.buffer), l, H), 0, 0);
	g.save(); if (rond) { g.beginPath(); g.arc(rond[0], rond[1], rond[2], 0, 7); g.clip(); } const M = g.createPattern(DESSUS, 'no-repeat')!; M.setTransform(new DOMMatrix([1, 0, 0, 1, z.x0, z.y0])); g.fillStyle = M; g.fill(t.dessus, 'evenodd'); g.restore();
};
const cadrer = (z: Zone): Zone => ({x0: Math.max(0, Math.floor(z.x0) - 2), y0: Math.max(0, Math.floor(z.y0) - 2), x1: Math.min(LARGE, Math.ceil(z.x1) + 2), y1: Math.min(HAUTE, Math.ceil(z.y1) + 2)});
/** la vraie Terre en relief, vue par une caméra. `visites` = les pays déjà passés : ils portent leur drapeau, à plat ; `leves` = ceux qui sont soulevés ;
 *  `dessus(g, ou)` peint par-dessus (un avion, son ombre, sa route), `ou` = projeter(vue) ; `derriere(g)` peint dans le ciel, que la Terre cache ;
 *  `cle` change quand ces dessins changent. */
export const Terre: React.FC<{couches?: Record<string, CoucheTerre>; vue: VueTerre; visites?: {pays: string; couleur?: string}[]; leves?: LeveTerre[]; blocs?: BlocTerre[]; dessus?: (g: CanvasRenderingContext2D, ou: ReturnType<typeof projeter>) => void; derriere?: (g: CanvasRenderingContext2D) => void; cle?: string}> = ({couches = {}, vue, visites = [], leves = [], blocs = [], dessus, derriere, cle = ''}) => {
	const ref = useRef<HTMLCanvasElement>(null), fait = useRef(''), o = oeilDe(vue), lies = leves.filter((x) => paysDe(x.pays));
	const quoi = JSON.stringify([Object.values(vue).map((x) => Math.round(x * 1e5)), visites.map((x) => x.pays), lies.map((x) => [x.pays, Math.round(x.haut * 4), Math.round((x.k ?? 1) * 200)]), blocs.map((b) => [b.cle, Math.round(b.lon * 1e6), Math.round(b.lat * 1e6), Math.round(b.haut * 4), Math.round((b.bas || 0) * 1e7), Math.round((b.k ?? 0) * 200), b.sol, b.puis, b.trou, b.bords.map((r) => r[0].map((v) => Math.round(v * 500)))]), cle]);
	useLayoutEffect(() => {
		if (fait.current === quoi) return; const c = champ(o), fin = vue.e * 2 * Math.PI * Math.cos(vue.lat * RAD);
		const L: [string, CoucheTerre | undefined][] = [['monde', undefined]];
		for (const [n, b] of Object.entries(couches)) { if (b.x1 - b.x0 > 0.99 || b.l / (b.x1 - b.x0) < 4500 || fin < 4600) continue;   // de loin, la carte du monde est déjà nette
			if (TOURS.some((s) => croise(b, c, s))) L.push([n, b]); }
		L.sort((a, b) => (a[1] ? a[1].l / (a[1].x1 - a[1].x0) : 0) - (b[1] ? b[1].l / (b[1].x1 - b[1].x0) : 0));
		const V = visites.map((x) => ({...x, p: paysDe(x.pays)!})).filter((x) => x.p), voulu = new Set(V.map((x) => x.p.geo)), cles = L.map(([n, b]) => n + '|' + (b ? [b.x0, b.y0, b.x1, b.y1, b.l].join() : ''));
		const drapeau = (p: Pays) => drapeauDe(p.fiche), I = new Map<string, HTMLImageElement>();
		// un bloc qui porte le sol d'un autre endroit : la carte la plus fine qui le montre
		const loins = new Map<string, Peau[]>(), dOu = (d: [number, number]) => d.join(), venir = blocs.flatMap((b) => [b.sol, b.puis].flatMap((s) => (s?.de ? [{de: s.de, b}] : [])));
		const preparer = async () => {
			const K: Peau[] = [];
			for (const {de, b} of venir) {
				if (loins.has(dOu(de))) continue; const B = boiteBloc(anneauxDe(b, de[0], de[1]), de[0]), C = Object.entries(couches).filter(([, c]) => TOURS.some((s) => B.x0 + s > c.x0 && B.x1 + s < c.x1) && B.y0 > c.y0 && B.y1 < c.y1).sort((x, y) => y[1].l / (y[1].x1 - y[1].x0) - x[1].l / (x[1].x1 - x[1].x0))[0];
				loins.set(dOu(de), [await peau('monde'), ...(C ? [await peau(C[0], C[1])] : [])]);
			}
			for (let i = 0; i < L.length; i++) {
				const [n, b] = L[i], S = HABITS.get(cles[i]); if (S && [...S].some((x) => !voulu.has(x))) { PEAUX.delete(cles[i]); HABITS.delete(cles[i]); }   // on est revenu en arrière dans la vidéo : la carte redevient nue
				const k = await peau(n, b); for (const x of V) { const d = drapeau(x.p); await poserSur(k, cles[i], x.p, {drapeau: d ? await image(d) : null, couleur: x.couleur || x.p.fiche?.t || '#4d7cff'}, b && !b.ombre ? OMBRE_MONDE() : ombreDe(n, b)).catch(() => undefined); }
				K.push(k);
			}
			for (const x of lies) { const d = drapeau(paysDe(x.pays)!); if (d) I.set(d, await image(d)); } for (const [n, b] of L) if (!b || b.ombre) { const u = ombreDe(n, b); I.set(u, await image(u)); }
			return K;
		};
		const peindre = (K: Peau[]) => {
			const cv = ref.current, g = cv?.getContext('2d', {alpha: false}); if (!cv || !g) return;
			if (!TAMPON) { const t = toile(LARGE, HAUTE), q = t.getContext('2d', {willReadFrequently: true})!, im = q.createImageData(LARGE, HAUTE); TAMPON = {c: t, g: q, I: im, D: new Uint32Array(im.data.buffer)}; }
			const T = TAMPON, dehors = voitLeCiel(o);
			if (dehors) {
				if (!CIEL) { const c = toile(LARGE, HAUTE); etoiles(c.getContext('2d')!); CIEL = c; CIEL32 = new Uint32Array(c.getContext('2d')!.getImageData(0, 0, LARGE, HAUTE).data.buffer); }
				if (derriere) { g.drawImage(CIEL, 0, 0); g.save(); derriere(g); g.restore(); T.D.set(new Uint32Array(g.getImageData(0, 0, LARGE, HAUTE).data.buffer)); } else T.D.set(CIEL32!);
			}
			peindreBoule(T.D, LARGE, {x0: 0, y0: 0, x1: LARGE, y1: HAUTE}, o, K, 1, true); g.putImageData(T.I, 0, 0);
			for (const x of lies) {
				const p = paysDe(x.pays)!, A = cotes(p, vue.e), h = x.haut / vue.e, t = tracer(o, A, h, x.haut > 2 ? h : 0); if (t.z.x1 < 0 || t.z.x0 > LARGE || t.z.y1 < 0 || t.z.y0 > HAUTE + x.haut) continue;
				g.fillStyle = 'rgba(3,9,24,.16)'; for (const w of t.ombres) g.fill(w); if (x.haut > 2) { g.fillStyle = 'rgba(3,9,24,.34)'; g.fill(t.sol); }
				t.murs.forEach((M, i) => M.forEach((w, j) => { g.fillStyle = teinteDe(COUCHES_TERRE[i][1], JOURS[j]); g.fill(w); }));
				const z = cadrer(t.z); if (z.x1 - z.x0 < 2 || z.y1 - z.y0 < 2) continue;
				const d = drapeau(p), F = p.fiche?.b, B: Cadre = F ? {x0: mx(F[0]), x1: mx(F[2]), y0: my(F[3]), y1: my(F[1])} : boiteDe(p.polys[0]), k = x.k ?? 1;
				const O = L.filter(([, b]) => !b || b.ombre).flatMap(([n, b]) => TOURS.map((s) => ({im: I.get(ombreDe(n, b))!, c: decale(b || {x0: 0, y0: 0, x1: 1, y1: 1}, s), monde: !b}))).filter((w) => w.im && croise(w.c, B)), fine = O.filter((w) => !w.monde && w.c.x0 < B.x0 && w.c.x1 > B.x1 && w.c.y0 < B.y0 && w.c.y1 > B.y1).slice(-1);
				const pose = (Q: Peau[], rond?: [number, number, number]) => couvrir(g, o, t, z, 1 + h, Q, rond);
				const nu = voulu.has(p.geo) && vue.e < 900; if (k < 1 || nu) pose(K); if (k > 0 && !nu) { const a = p.fiche ? versEcran(o, ...(boule(p.fiche.a[0], p.fiche.a[1]).map((v) => v * (1 + h)) as V3)) : null; pose([...K, plaqueDe(p, {drapeau: d ? I.get(d) || null : null, couleur: x.couleur || p.fiche?.t || '#4d7cff'}, vue.e, fine.length ? fine : O.filter((w) => w.monde))], k < 1 && a ? [a[0], a[1], 60 + 1300 * k * k] : undefined); }
				g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.stroke(t.dessus);
			}
			for (const b of blocs) {
				const A = anneauxDe(b, b.lon, b.lat), ech = b.ech || vue.e, h = b.haut / ech, sous = b.bas || 0, r = 1 + sous + h;
				if (b.trou) {   // le trou qu'il a laissé : ses parois de terre, au fond de l'image
					const q = tracer(o, anneauxDe(b, b.trou[0], b.trou[1]), -h, 0); g.save(); g.clip(q.sol); g.fillStyle = '#1d120a'; g.fill(q.sol); q.murs.forEach((M, i) => M.forEach((w, j) => { g.fillStyle = teinteDe(COUCHES_TERRE[3 - i][1], JOURS[j] * 0.62); g.fill(w); })); g.restore();
				}
				if (b.haut < 0.6 && !b.puis && !b.sol.de && !b.sol.terne) continue; const t = tracer(o, A, h, b.haut > 2 && sous < 0.06 ? h : 0, sous), z = cadrer(t.z); if (z.x1 - z.x0 < 2 || z.y1 - z.y0 < 2) continue;
				g.fillStyle = 'rgba(3,9,24,.16)'; for (const w of t.ombres) g.fill(w); if (b.haut > 2 && !sous) { g.fillStyle = 'rgba(3,9,24,.34)'; g.fill(t.sol); }
				t.murs.forEach((M, i) => M.forEach((w, j) => { g.fillStyle = teinteDe(COUCHES_TERRE[i][1], JOURS[j]); g.fill(w); }));
				const B = boiteBloc(A, b.lon), k = b.puis ? b.k ?? 0 : 0, de = (s: SolTerre) => { const S = solDe(b, s, B, ech, s.de ? loins.get(dOu(s.de))! : K); return S ? [...K, S] : K; }, m = versEcran(o, ...(boule(b.lon, b.lat).map((v) => v * r) as V3));
				if (k < 1) couvrir(g, o, t, z, r, de(b.sol)); if (k > 0) couvrir(g, o, t, z, r, de(b.puis!), k < 1 ? [m[0], m[1], 30 + 1100 * k * k] : undefined);
				if (b.trait !== '') { g.lineJoin = 'round'; g.strokeStyle = b.trait || '#fff'; g.lineWidth = 3.4; g.stroke(t.dessus); }
			}
			if (dessus) { g.save(); dessus(g, projeter(vue)); g.restore(); } fait.current = quoi;
		};
		let vivant = true; const a = delayRender('la Terre se prépare', {timeoutInMilliseconds: 120000}); let rendu = false; const finir = () => { if (!rendu) { rendu = true; continueRender(a); } };
		preparer().then((K) => { if (vivant) peindre(K); finir(); }).catch((e) => { finir(); cancelRender(e); });
		return () => { vivant = false; finir(); };
	}, [quoi]);
	return <canvas ref={ref} width={LARGE} height={HAUTE} style={{position: 'absolute', left: 0, top: 0}} />;
};
