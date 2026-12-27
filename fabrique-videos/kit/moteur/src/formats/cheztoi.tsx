// « Et si c'était chez toi ? » (cheztoi), d'un seul composant : <ChezToi> reçoit les lieux, les phrases et les moments de la voix, et fait tout le reste.
// Un vrai morceau de terrain, découpé dans la vraie Terre en relief (../terre.tsx) à sa vraie taille, est posé sur la ville : on voit ses falaises, ses
// barrières, et les lieux connus qui tombent dedans, chacun avec son panneau de route planté à sa vraie place. La caméra part voir d'où il vient, le terrain
// s'arrache du sol, traverse le ciel sous nos yeux et retombe sur la ville. Les distances se mesurent au mètre ruban ; elles viennent de outils/poser.py.
import React, {useEffect, useMemo, useState} from 'react';
import {flushSync} from 'react-dom';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {geoDistance, geoInterpolate} from 'd3-geo';
import {FPS, media, ressort} from './base';
import {borne, doux, pose, secousse} from '../vie';
import {signaler} from '../absents';
import {vis} from '../metal';
import {Mots} from '../toile';
import {peindre, useImages} from '../relief';
import {BlocTerre, bordsDuPays, CoucheTerre, enKm, image, porter, projeter, SolTerre, Terre, VueTerre} from '../terre';
import {Email, email, enLignes, Figurine, figurine, MotsEmail, Pinceau, tige, toile} from './planter';
import {BRICOLAGE, usePolicesA} from './trait';

/** un lieu connu : `nom` = écrit comme dans la commande de outils/poser.py (--lieux) ; `t` = le moment où la voix le nomme ; `texte` = ce qu'on lit sur son panneau
 *  (son nom par défaut) ; `mesure` = le moment où le mètre ruban se déroule jusqu'à lui, avec sa vraie distance ; `etat` = [mot, moment, 'rouge', 'vert' ou 'jaune'] : le
 *  mot tombe sous le panneau, qui est barré quand il est rouge (deux états à la suite : [[…], […]]) ; `fin` = le moment où il s'en va. Le nom de la ville ou de la zone
 *  désigne leur milieu */
export type EtatChez = [string, number, ('rouge' | 'vert' | 'jaune')?];
export type LieuChez = {nom: string; t: number; texte?: string; mesure?: number; etat?: EtatChez | EtatChez[]; fin?: number};
/** une phrase forte, en lettres lumineuses sur le panneau de l'autoroute : une ou deux lignes courtes */
export type PhraseChez = {texte: string | string[]; t: number; fin: number};
/** une vraie image (medias/logos/<image>.png), en grand : elle se dresse au milieu de la zone */
export type PhotoChez = {image: string; titre?: string; t: number; fin: number};
export type DonneesChez = {zone: {nom: string; lat: number; lon: number; rayon: number; bords?: [number, number][][]; pays?: string; agrandie?: number}; ville: {nom: string; lat: number; lon: number}; lieux: Record<string, {lat: number; lon: number; km: number; ou: 'ville' | 'zone'; dedans?: boolean}>};

const RT = 6371.0088, RAD = Math.PI / 180, PLEIN = 385, HAUT = 398, BAS = 1376, EP = 94, SUR = 50, ROUGE = '#c8202a', VERT = '#1c8f50', JAUNE = '#ffce1f', BLEU = '#1c4fa3', NOIR = '#15171c';
const etatsDe = (l: LieuChez): EtatChez[] => (!l.etat ? [] : Array.isArray(l.etat[0]) ? (l.etat as EtatChez[]) : [l.etat as EtatChez]);
const hasard = (i: number) => { const s = Math.sin(i * 78.233 + 1.7) * 43758.5453; return s - Math.floor(s); };
type Site = 'ville' | 'zone';
type Point = [number, number];
type LieuPose = LieuChez & {lon: number; lat: number; km: number; dedans?: boolean; x: number; y: number; a: number};
type Cle = {t: number; x: number; y: number; z: number};
type Phase = {site: Site; de: number; a: number; e: number; cles: Cle[]; sens: number; lieux: LieuPose[]};
type Trajet = {dep: number; arr: number; est: number};
type Plan = {C: Record<Site, Point>; phases: Phase[]; vols: Trajet[]; rayon: (t: number) => number; bords: (t: number) => Point[][]; rond: boolean};
type Camera = {vue: VueTerre; i: number; vol: boolean; k: number; s: number};

/* ---------- le plan : où va la caméra, quand ---------- */
/** le vol d'un site à l'autre : la caméra prend de la hauteur, avance, et redescend à la verticale de l'arrivée ; plus elle est basse, moins elle avance, et l'œil suit
 *  toujours (le chemin le plus doux entre deux vues, de van Wijk et Nuij). `d` = la distance, en rayons de la Terre ; rend la part du chemin faite et l'échelle */
const planer = (eA: number, eB: number, d: number) => {
	const a = 1300 / eA, b = 1300 / eB, D = Math.max(1e-9, d), r0 = -Math.asinh((b * b - a * a + 4 * D * D) / (4 * a * D)), r1 = -Math.asinh((b * b - a * a - 4 * D * D) / (4 * b * D)), S = (r1 - r0) / Math.SQRT2, c = Math.cosh(r0), q = Math.sinh(r0);
	return {S, a: (u: number): [number, number] => { const x = u * (r1 - r0) + r0; return [borne((a / (2 * D)) * (c * Math.tanh(x) - q)), Math.max(620, (1300 * Math.cosh(x)) / (a * c))]; }};
};
const incliner = (e: number, k: number) => { const u = doux((Math.log(e) - Math.log(490)) / (Math.log(1900) - Math.log(490))); return {pente: 8 + (33 + 12 * k) * u, cy: 975 + 65 * u}; };
const planChez = (D: DonneesChez, {vols: V, lieux, agrandie, explosion, rayon, fin, depart}: {vols: number[]; lieux: LieuChez[]; agrandie?: number; explosion?: number; rayon?: number; fin: number; depart?: Site}): Plan => {
	const C: Record<Site, Point> = {ville: [D.ville.lon, D.ville.lat], zone: [D.zone.lon, D.zone.lat]}, R0 = D.zone.rayon, R1 = agrandie === undefined ? R0 : D.zone.agrandie || R0 * 1.3, d = geoDistance(C.ville, C.zone), duree = borne(1 + 0.11 * planer((PLEIN / R0) * RT, (PLEIN / R0) * RT, d).S, 1.3, 2.4);
	const forme: Point[][] = D.zone.bords?.length ? D.zone.bords : D.zone.pays ? bordsDuPays(D.zone.pays, ...C.zone) : [Array.from({length: 150}, (_, i) => [Math.sin((i / 150) * 2 * Math.PI), Math.cos((i / 150) * 2 * Math.PI)] as Point)], rond = !D.zone.bords?.length && !D.zone.pays;
	const grandir = (t: number) => { const u = agrandie === undefined ? 0 : (t - agrandie) / 0.75; return R0 + (R1 - R0) * (u <= 0 ? 0 : u >= 1.6 ? 1 : 1 - Math.exp(-u * 5) * Math.cos(u * 7)); };
	const phases: Phase[] = [], trajets: Trajet[] = [], bornes = [0, ...V.map((t) => t - 0.2 + duree)];
	for (let i = 0; i <= V.length; i++) {
		const site: Site = i % 2 ? (depart === 'zone' ? 'ville' : 'zone') : depart || 'ville', de = bornes[i], a = i < V.length ? V[i] - 0.2 : fin + 6, ici: LieuPose[] = [];
		for (const l of lieux) {
			const p = D.lieux[l.nom] || (l.nom === D.ville.nom ? {...D.ville, km: 0, ou: 'ville' as const, dedans: true} : l.nom === D.zone.nom ? {...D.zone, km: 0, ou: 'zone' as const, dedans: true} : null); if (!p) { signaler('lieu de la carte', l.nom, undefined, Object.keys(D.lieux)); continue; } if (l.t < (i ? de - 0.9 : -9) || l.t >= a - 0.1 || p.ou !== site) continue;
			const cap = Math.atan2(Math.sin((p.lon - C[site][0]) * RAD) * Math.cos(p.lat * RAD), Math.cos(C[site][1] * RAD) * Math.sin(p.lat * RAD) - Math.sin(C[site][1] * RAD) * Math.cos(p.lat * RAD) * Math.cos((p.lon - C[site][0]) * RAD));
			ici.push({...l, ...p, t: Math.max(l.t, i ? de - 0.15 : -9), x: Math.sin(cap) * p.km, y: Math.cos(cap) * p.km, a: Math.min(a, l.fin ?? 1e9)});
		}
		const utile = (t: number) => Math.max(t >= (agrandie ?? 1e9) && site === 'ville' ? R1 : R0, ...ici.filter((l) => l.t <= t && l.km < 2.6 * R0).map((l) => l.km * 1.02)), R = utile(agrandie !== undefined ? agrandie - 0.01 : 1e9), cles: Cle[] = [];
		// la caméra se penche vers le lieu qu'on nomme, puis revient sur toute la zone
		ici.sort((x, y) => x.t - y.t).forEach((l, j) => { const z = 1.1, suite = ici[j + 1]?.t ?? a; cles.push({t: l.t - 0.12, x: l.x * 0.27, y: l.y * 0.27, z}); if (l.mesure !== undefined && l.mesure > l.t + 0.5) cles.push({t: l.mesure - 0.1, x: l.x * 0.3, y: l.y * 0.3, z: 1.04}); const m = Math.max(l.t, l.mesure ?? 0, etatsDe(l)[0]?.[1] ?? 0) + 1.5; if (suite > m + 0.4) cles.push({t: m, x: 0, y: 0, z: 1}); });
		if (site === 'zone' && explosion !== undefined && explosion > de && explosion < a) cles.push({t: Math.max(de, explosion - 1), x: 0, y: 0, z: 1.55}, {t: explosion + 0.75, x: 0, y: 0, z: 1});
		if (site === 'zone' && rayon !== undefined && rayon > de && rayon < a) cles.push({t: rayon - 0.2, x: 0, y: 0, z: 1});
		if (site === 'ville' && agrandie !== undefined && agrandie > de && agrandie < a) cles.push({t: agrandie - 0.15, x: 0, y: 0, z: R / utile(agrandie + 0.1)});
		cles.sort((x, y) => x.t - y.t); if (agrandie !== undefined) for (const c of cles) if (c.t > agrandie) c.z *= R / utile(agrandie + 0.1);
		phases.push({site, de, a, e: Math.min(3e7, Math.max(560, PLEIN / (R / RT))), cles, sens: i % 2 ? 1 : -1, lieux: ici});
	}
	for (let i = 0; i < V.length; i++) {
		const A = C[phases[i].site], B = C[phases[i + 1].site], lo = (B[0] - A[0]) * RAD;
		trajets.push({dep: V[i] - 0.2, arr: V[i] - 0.2 + duree, est: Math.sin(Math.atan2(Math.sin(lo) * Math.cos(B[1] * RAD), Math.cos(A[1] * RAD) * Math.sin(B[1] * RAD) - Math.sin(A[1] * RAD) * Math.cos(B[1] * RAD) * Math.cos(lo)))});
	}
	return {C, phases, vols: trajets, rayon: grandir, bords: (t) => { if (!rond) return forme; const r = grandir(t); return forme.map((q) => q.map(([x, y]) => [x * r, y * r] as Point)); }, rond};
};
const surPlace = (P: Phase, C: Point, t: number): Required<VueTerre> => {
	let x = 0, y = 0, z = 1; for (const c of P.cles) { const q = doux((t - c.t) / 0.65); x += (c.x - x) * q; y += (c.y - y) * q; z += (c.z - z) * q; }
	const q = borne((t - P.de) / Math.max(2, Math.min(P.a, P.de + 14) - P.de)), e = P.e * z * (1 + 0.05 * q), [lon, lat] = enKm(...C)(x, y); return {lon, lat, e, cap: P.sens * (9 - 18 * q), cx: 540, ...incliner(e, 0)};
};
const cameraA = ({phases, vols, C}: Plan, t: number): Camera => {
	const n = vols.findIndex((v) => t >= v.dep && t < v.arr), i = vols.filter((v) => t >= v.arr).length; if (n < 0) return {vue: surPlace(phases[i], C[phases[i].site], t), i, vol: false, k: 0, s: 0};
	const v = vols[n], A = surPlace(phases[n], C[phases[n].site], v.dep), B = surPlace(phases[n + 1], C[phases[n + 1].site], v.arr), s = doux((t - v.dep) / (v.arr - v.dep)), k = Math.sin(Math.PI * s), a: Point = [A.lon, A.lat], b: Point = [B.lon, B.lat], [part, e] = planer(A.e, B.e, geoDistance(a, b)).a(s), [lon, lat] = geoInterpolate(a, b)(part);
	return {vue: {lon, lat, e, cap: A.cap + (B.cap - A.cap) * s + 24 * k * v.est, cx: 540, ...incliner(e, k)}, i: n, vol: true, k, s};
};
/** le terrain à l'instant t : posé, qui retombe, qui s'arrache, qui vole sous la caméra, ou qui se pose */
const blocA = (P: Plan, c: Camera, t: number, sol: 'ville' | 'origine', vide?: number): BlocTerre | null => {
	const bords = P.bords(t), base = {cle: 'zone', bords, haut: EP}, Z = P.C.zone, V = P.C.ville, ph = P.phases[c.i], eteint = vide !== undefined && t >= vide;
	if (!c.vol) {
		if (ph.site === 'zone') {
			const dt = t - ph.de, arrache = doux((t - ph.a + 0.42) / 0.42), monte = sol === 'ville' || c.i === 0 ? ressort(t, ph.de - 0.12, 170, 12) : 1; void dt;
			return {...base, lon: Z[0], lat: Z[1], haut: Math.max(0, EP * monte + 46 * arrache), sol: {}, ...(vide === undefined ? {} : {puis: {terne: true}, k: borne((t - vide) / 0.9)})};
		}
		const dt = t - ph.de, saut = c.i && dt < 0.8 ? (34 * Math.exp(-dt * 6) * Math.abs(Math.sin(dt * 11))) / c.vue.e : 0, la = {...base, lon: V[0], lat: V[1], bas: saut};
		if (sol === 'origine') return {...la, sol: {de: Z}};
		return c.i ? {...la, sol: {de: Z, terne: eteint}, puis: {terne: true}, k: borne((dt - 0.35) / 0.75)} : {...la, sol: {terne: true}};
	}
	const v = P.vols[c.i], A = P.phases[c.i], B = P.phases[c.i + 1];
	if (A.site === 'ville' && sol === 'ville') { const q = doux((t - v.dep) / 0.38); return q >= 1 ? null : {...base, lon: V[0], lat: V[1], haut: EP * (1 - q), sol: {terne: true}, puis: {}, k: q}; }
	const ech = Math.exp(Math.log(A.e) + (Math.log(B.e) - Math.log(A.e)) * c.s) * (1 - 0.4 * c.k), part = A.site === 'zone'; let p = porter(c.vue, ech); for (let i = 0; i < 3; i++) p = porter(c.vue, ech / (1 + p.bas));   // porté haut, au-dessus d'une Terre ronde, un terrain s'élargirait : on l'éloigne d'autant
	return {...base, lon: p.lon, lat: p.lat, bas: p.bas, ech: Math.max(ech / (1 + p.bas), c.vue.e), haut: EP + 46 * (part ? 1 - doux((c.s - 0.7) / 0.3) : c.k), sol: {de: Z, terne: part && eteint} as SolTerre, ...(part ? {trou: Z} : {})};
};

/* ---------- les objets de la route ---------- */
/** le portique d'autoroute : une poutre d'acier et les deux panneaux du titre, un jaune et un bleu */
const PORTIQUES = new Map<string, {c: HTMLCanvasElement; E: {e: Email; y: number}[]; bas: number}>();
const portique = (titre: [string, string]) => {
	const cle = titre.join('|'), deja = PORTIQUES.get(cle); if (deja) return deja; let y = 200; const E: {e: Email; y: number}[] = [];
	titre.forEach((x, i) => { const L = enLignes(x.toUpperCase(), 62, 880, titre.join('').length > 46 ? 2 : 1), e = email(L.map((w) => [w, i ? '#ffffff' : NOIR] as [string, string]), {taille: 62, fond: i ? BLEU : JAUNE, large: 940, marge: [46, 11], ...(i ? {} : {cadre: NOIR})}); E.push({e, y}); y += e.h + 8; });
	const c = toile(1080, y + 50), g = c.getContext('2d')!, tube = (x0: number, y0: number, x1: number, y1: number, l: number) => { for (const [k, w, d] of [['#4a525d', l, 0], ['#aab4c0', l * 0.72, -l * 0.08], ['#eef2f6', l * 0.22, -l * 0.22]] as [string, number, number][]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0 + d); g.lineTo(x1, y1 + d); g.stroke(); } };
	g.lineCap = 'round'; g.save(); g.shadowColor = 'rgba(2,6,20,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 12; tube(-20, 186, 1100, 186, 17); g.restore(); for (let x = -30; x < 1110; x += 58) { tube(x, 186, x + 29, 142, 7); tube(x + 29, 142, x + 58, 186, 7); } tube(-20, 142, 1100, 142, 15); tube(-20, 186, 1100, 186, 17);
	E.forEach(({e, y: y1}, i) => { for (const s of [-1, 1]) { const x = 540 + s * Math.min(e.l * 0.36, 330), h = i ? E[0].y + E[0].e.h - 8 : 178; tube(x, h, x, y1 + 12, 9); } g.drawImage(e.c, 540 - e.c.width / 2, y1 - e.m); });
	const P = {c, E, bas: y - 8}; PORTIQUES.set(cle, P); return P;
};
/** le panneau lumineux : des points d'ambre sur un écran noir ; son texte s'allume de gauche à droite */
type Ecran = {c: HTMLCanvasElement; l: number; h: number; m: number};
type Allume = {c: HTMLCanvasElement; l: number; h: number; s: number; textes: {texte: string; y: number}[]};
const DIODE = 4, ALLUMES = new Map<string, Allume>(), ECRANS = new Map<string, Ecran>();
const allumer = (lignes: string[], gros = 23): Allume => {
	const cle = lignes.join('\n') + gros, deja = ALLUMES.get(cle); if (deja) return deja; const r = toile(2, 2).getContext('2d')!, police = (g: Pinceau, s: number) => { g.font = `800 ${s}px Inter`; g.letterSpacing = '0.6px'; g.textBaseline = 'alphabetic'; }, large = 214;
	police(r, gros); const s = Math.min(gros, Math.floor((gros * large) / Math.max(...lignes.map((x) => r.measureText(x).width)))), coiffe = (x: string) => /[^\u0000-\u007f’«»…]/.test(x), pas = Math.round(s * (lignes.slice(1).some(coiffe) ? 1.19 : 1.02)), haut = coiffe(lignes[0]) ? 6 : 3, L = large + 4, H = haut + pas * lignes.length + 2 - Math.round((pas - s) * 0.7), a = toile(L, H), g = a.getContext('2d', {willReadFrequently: true})!; police(g, s); g.fillStyle = '#fff'; g.textAlign = 'center';
	lignes.forEach((x, i) => g.fillText(x, L / 2, haut + pas * i + Math.round(s * 0.83))); const D = g.getImageData(0, 0, L, H).data, c = toile(L * DIODE, H * DIODE), q = c.getContext('2d')!, fond = new Path2D(), vif = new Path2D(), coeur = new Path2D();
	for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) if (D[(y * L + x) * 4 + 3] > 118) { const X = (x + 0.5) * DIODE, Y = (y + 0.5) * DIODE; fond.rect(x * DIODE, y * DIODE, DIODE, DIODE); vif.moveTo(X + 1.95, Y); vif.arc(X, Y, 1.95, 0, 7); coeur.moveTo(X + 1.1, Y - 0.2); coeur.arc(X, Y - 0.2, 1.1, 0, 7); }
	q.fillStyle = '#b4700c'; q.fill(fond); q.fillStyle = '#ffb01f'; q.fill(vif); q.fillStyle = '#ffe7ac'; q.fill(coeur); const A = {c, l: c.width, h: c.height, s: s * DIODE, textes: lignes.map((texte, i) => ({texte, y: (haut + pas * i + s * 0.5) * DIODE - c.height / 2}))}; ALLUMES.set(cle, A); return A;
};
const ecran = (l: number, h: number): Ecran => {
	const cle = l + 'x' + h, deja = ECRANS.get(cle); if (deja) return deja; const m = 40, b = 20, c = toile(l + 2 * b + 2 * m, h + 2 * b + 2 * m), g = c.getContext('2d')!, boite = (d: number, dy = 0) => { g.beginPath(); g.roundRect(m + d, m + d + dy, l + 2 * b - 2 * d, h + 2 * b - 2 * d, Math.max(3, 18 - d)); };
	g.shadowColor = 'rgba(2,6,20,.5)'; g.shadowBlur = 16; g.shadowOffsetX = 7; g.shadowOffsetY = 15; g.fillStyle = '#1f242b'; boite(0, 8); g.fill(); g.shadowColor = 'transparent'; let q = g.createLinearGradient(0, m, 0, m + h + 2 * b); q.addColorStop(0, '#5b6572'); q.addColorStop(0.5, '#3a424d'); q.addColorStop(1, '#262c35'); g.fillStyle = q; boite(0); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; boite(1.5); g.stroke();
	g.fillStyle = '#07080a'; boite(13); g.fill(); g.fillStyle = '#1d1b17'; const P = new Path2D(); for (let y = 2; y < h; y += DIODE) for (let x = 2; x < l; x += DIODE) { P.rect(m + b + x - 0.9, m + b + y - 0.9, 1.8, 1.8); } g.fill(P); for (const x of [m + 8, m + l + 2 * b - 8]) for (const y of [m + 8, m + h + 2 * b - 8]) vis(g, x, y, 5, 'argent', 0.6 + x * 0.01);
	const E = {c, l: l + 2 * b, h: h + 2 * b, m}; ECRANS.set(cle, E); return E;
};
const enTexte = (x: string | string[]) => (Array.isArray(x) ? x : x.split('\n')).map((l) => l.toUpperCase());
/** le petit piquet rayé des barrières */
let PIQUET: HTMLCanvasElement | null = null;
const piquet = () => { if (PIQUET) return PIQUET; const c = toile(20, 64), g = c.getContext('2d')!; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#f4f4f1' : ROUGE; g.fillRect(4, 6 + i * 11.4, 12, 11.5); } const q = g.createLinearGradient(4, 0, 16, 0); q.addColorStop(0, 'rgba(255,255,255,.35)'); q.addColorStop(0.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = q; g.fillRect(4, 6, 12, 57); g.fillStyle = '#f4f4f1'; g.beginPath(); g.ellipse(10, 6, 6, 3, 0, 0, 7); g.fill(); PIQUET = c; return c; };
/** les piquets, à égale distance le long du bord */
const semer = (r: Point[], n: number): Point[] => { const L = [0]; for (let i = 0; i < r.length; i++) { const b = r[(i + 1) % r.length]; L.push(L[i] + Math.hypot(b[0] - r[i][0], b[1] - r[i][1])); } const T = L[r.length]; let j = 0; return Array.from({length: n}, (_, k) => { const d = (k / n) * T; while (L[j + 1] < d) j++; const a = r[j], b = r[(j + 1) % r.length], u = (d - L[j]) / (L[j + 1] - L[j] || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] as Point; }); };

/* ---------- la fumée, la poussière et la terre ---------- */
const TEINTS = new Map<string, HTMLCanvasElement>();
/** une boule de coton teinte : brune pour la poussière, noire ou orange pour la fumée */
const coton = (N: HTMLImageElement[], n: number, couleur: string) => { const cle = n + couleur, deja = TEINTS.get(cle); if (deja) return deja; const im = N[n], c = toile(im.naturalWidth * 0.7, im.naturalHeight * 0.7), g = c.getContext('2d')!; g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = 'multiply'; g.fillStyle = couleur; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, c.width, c.height); TEINTS.set(cle, c); return c; };
type Sol3 = (x: number, y: number) => [number, number, number] | null;
/** un anneau de poussière au ras du sol, qui roule vers le dehors ; `f` = sa taille par rapport au bord de la zone */
const poussiere = (g: Pinceau, N: HTMLImageElement[], ou: Sol3, bord: Point[], f: number, u: number, taille: number, couleurs: string[]) => {
	if (u <= 0 || u >= 1) return; g.globalAlpha = Math.min(1, (1 - u) * 1.6);
	bord.map((q, i) => ({p: ou(q[0] * f * (1 + 0.05 * hasard(i)), q[1] * f * (1 + 0.05 * hasard(i))), i})).filter((x) => x.p).sort((a, b) => a.p![1] - b.p![1]).forEach(({p, i}) => { const c = coton(N, i % 4, couleurs[i % couleurs.length]), L = taille * (0.65 + 0.7 * hasard(i + 40)) * (0.55 + 0.6 * pose(u * 1.6)), H = (L * c.height) / c.width; g.drawImage(c, p![0] - L / 2, p![1] - H * 0.72 - 20 * u, L, H); }); g.globalAlpha = 1;
};
/** l'explosion : une colonne de fumée en boules de coton, des morceaux qui volent */
const souffler = (g: Pinceau, N: HTMLImageElement[], x: number, y: number, dt: number) => {
	const B: {n: number; X: number; Y: number; L: number; c: string; o: number; ne: number}[] = [];
	for (let i = 0; i < 34; i++) {
		const feu = i < 11, ne = feu ? i * 0.014 : 0.06 + (i - 11) * 0.062, a = dt - ne, vie = feu ? 0.85 + 0.4 * hasard(i) : 1.9 + 0.7 * hasard(i); if (a < 0 || a > vie) continue; const h = hasard(i + 7), v = hasard(i + 91);
		B.push({n: i % 4, X: x + (h - 0.5) * (feu ? 330 : 250) * pose(a / 0.5) + 42 * a * a, Y: y - (feu ? 30 + 190 * v : 60 + 150 * v) * pose(a / 0.42) - (feu ? 90 : 185) * a, L: (feu ? 150 : 175 + 120 * v) * (0.3 + 0.7 * pose(a / 0.35)) * (1 + 0.24 * a), c: feu ? (a > 0.42 ? '#4d423d' : a > 0.24 ? '#e0591d' : '#ffb52e') : ['#57504c', '#756b65', '#8f857d', '#474240'][i % 4], o: Math.min(1, (vie - a) / 0.6), ne});
	}
	B.sort((a, b) => a.ne - b.ne).reverse(); for (const b of B.reverse()) { const c = coton(N, b.n, b.c), H = (b.L * c.height) / c.width; g.globalAlpha = b.o; g.drawImage(c, b.X - b.L / 2, b.Y - H / 2, b.L, H); } g.globalAlpha = 1;
	for (let i = 0; i < 24; i++) { const v = hasard(i + 300), w = hasard(i + 500), a = dt - 0.02, X = x + (v - 0.5) * 1150 * a, Y = y - (520 + 620 * w) * a + 1250 * a * a, r = 7 + 13 * w; if (a < 0 || Y > y + 40 * (w - 0.2) || a > 1.7) continue; g.save(); g.translate(X, Y); g.rotate(a * (4 + 9 * v)); g.fillStyle = ['#2c2724', '#4a3f38', '#6b5a4c'][i % 3]; g.beginPath(); g.moveTo(-r, -r * 0.5); g.lineTo(r * 0.4, -r * 0.8); g.lineTo(r, r * 0.3); g.lineTo(-r * 0.3, r * 0.8); g.fill(); g.restore(); }
};
/** la terre qui tombe du bloc quand il s'arrache */
const miettes = (g: Pinceau, P: ([number, number, number] | null)[], dt: number, haut: number) => {
	if (dt < 0 || dt > 1.5) return; for (let i = 0; i < 46; i++) { const p = P[Math.floor(hasard(i + 11) * P.length)], a = dt - 0.5 * hasard(i + 60); if (!p || a < 0) continue; let r = 5 + 11 * hasard(i + 80); const y = p[1] + haut + 900 * a * a; if (y > 1990 || a > 0.8) continue; r *= 1 - a / 0.85; g.fillStyle = ['#7a4f2c', '#5b3a22', '#a9743f', '#8d8379'][i % 4]; g.beginPath(); g.ellipse(p[0] + (hasard(i) - 0.5) * 70 * a, y, r, r * 0.8, a * 5, 0, 7); g.fill(); }
};

/* ---------- le mètre ruban ---------- */
const PAS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], ecrire = (km: number) => { const p = 10 ** Math.max(0, String(Math.floor(km)).length - 3); return km < 0.995 ? `${Math.round(km * 100) * 10} M` : km < 9.95 ? `${String(Math.round(km * 10) / 10).replace('.', ',')} KM` : `${(Math.round(km / p) * p).toLocaleString('fr-FR').replace(/\s/g, ' ')} KM`; };   // le même nombre que le tableau de outils/poser.py
/** le ruban, à plat sur le sol, du milieu de la zone au point (x, y), déroulé de `k` ; rend le bout où est le boîtier */
const ruban = (g: Pinceau, ou: Sol3, x: number, y: number, k: number, e: number) => {
	const km = Math.hypot(x, y), n = 26, w = (15 / e) * RT, ux = x / km, uy = y / km, bord = (s: number) => Array.from({length: n + 1}, (_, i) => { const d = (i / n) * k * km; return ou(ux * d - uy * w * s, uy * d + ux * w * s); }), A = bord(1), B = bord(-1); if (A.some((p) => !p) || B.some((p) => !p)) return null;
	const tracer = (dx: number, dy: number) => { g.beginPath(); A.forEach((p, i) => (i ? g.lineTo(p![0] + dx, p![1] + dy) : g.moveTo(p![0] + dx, p![1] + dy))); for (let i = n; i >= 0; i--) g.lineTo(B[i]![0] + dx, B[i]![1] + dy); g.closePath(); };
	g.fillStyle = 'rgba(3,8,22,.34)'; tracer(5, 9); g.fill(); g.fillStyle = '#c79a0c'; tracer(0, 3); g.fill(); g.fillStyle = JAUNE; tracer(0, 0); g.fill();
	const long = Math.hypot(A[n]![0] - A[0]![0], A[n]![1] - A[0]![1]) / Math.max(0.05, k), pas = PAS.find((p) => (p / km) * long > 11) || km / 10; g.strokeStyle = NOIR; g.lineCap = 'butt';
	for (let i = 1; i * pas < km * k; i++) { const d = i * pas, gros = i % 5 === 0, a = ou(ux * d - uy * w * 0.96, uy * d + ux * w * 0.96), b = ou(ux * d - uy * w * (gros ? -0.9 : 0.1), uy * d + ux * w * (gros ? -0.9 : 0.1)); if (!a || !b) continue; g.lineWidth = gros ? 4 : 2.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
	const c = ou(0, 0)!; g.fillStyle = '#d5dbe2'; g.strokeStyle = '#5a626d'; g.lineWidth = 3; g.beginPath(); g.ellipse(c[0], c[1], 15, 11, 0, 0, 7); g.fill(); g.stroke(); return [(A[n]![0] + B[n]![0]) / 2, (A[n]![1] + B[n]![1]) / 2] as Point;
};

/* ---------- les panneaux de route, plantés à leur vraie place ; aucun n'en cache un autre ---------- */
type Panneau = {l: LieuPose; nom: Email; etats: {E: Email; t: number; barre: boolean}[]; hEtat: number; dx: number; dy: number; large: number; haut: number; km: Email | null; f: number; a: number};
type Boite = {x0: number; y0: number; x1: number; y1: number};
const commun = (a: Boite, b: Boite, m = 0) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + m) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + m), autour = (x: number, y: number, l: number, h: number): Boite => ({x0: x - l / 2, y0: y - h / 2, x1: x + l / 2, y1: y + h / 2});
const PLACES = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26], faireEtiquette = (km: number) => email([[ecrire(km), NOIR]], {taille: 52, fond: JAUNE, cadre: NOIR, vis: false, marge: [30, 7]});
const planter = (P: Plan, occupe: (t: number) => Boite[], instants: number[]): Panneau[][] => P.phases.map((ph) => {
	const F: Panneau[] = [];
	for (const l of ph.lieux) {
		const nom = email(enLignes((l.texte || l.nom).toUpperCase(), 46, 420, 2).map((w) => [w, NOIR] as [string, string]), {taille: 46, fond: '#fbfbf8', cadre: ROUGE, vis: false, marge: [30, 13], large: 470}), etats = etatsDe(l).map(([mot, t, genre = 'rouge']) => ({t, barre: genre === 'rouge', E: email([[mot.toUpperCase(), genre === 'jaune' ? NOIR : '#ffffff']], {taille: 42, fond: genre === 'vert' ? VERT : genre === 'jaune' ? JAUNE : ROUGE, vis: false, marge: [24, 8]})})), hEtat = Math.max(0, ...etats.map((e) => e.E.h)), large = Math.max(nom.l, ...etats.map((e) => e.E.l)), haut = nom.h + (hEtat ? hEtat + 2 : 0), km = l.mesure !== undefined ? faireEtiquette(l.km) : null;
		const fin = Math.max(l.t + 0.4, Math.min(l.a, ph.a) - 0.1), T = [l.t + 0.45, (l.t + fin) / 2, fin, ...instants.filter((q) => q > l.t + 0.3 && q < fin)].map((t) => { const v = cameraA(P, t).vue, ou = projeter(v), h = (EP * dedansA(P, l, t)) / v.e; return {t, ou, h, e: v.e}; }), pied = (q: LieuPose, x: (typeof T)[0]) => x.ou(q.lon, q.lat, (EP * dedansA(P, q, x.t)) / x.e);
		let mieux = 1e12, D: Point = [0, -200]; const milieu = P.C[ph.site];
		for (const ecart of [40, 66, 100, 140, 190, 250, 320, -46, -80]) for (const dx of [0, -60, 60, -120, 120, -180, 180]) {   // au-dessus de son point ; dessous, seulement quand rien d'autre n'est libre
			let cout = (ecart < 0 ? 330 - ecart : ecart) * 0.55 + Math.abs(dx) * 0.6; const dy = ecart < 0 ? haut / 2 - ecart : -ecart - haut / 2;
			for (const x of T) {
				const p = pied(l, x); if (!p) { cout += 1e5; continue; } const c = x.ou(milieu[0], milieu[1], EP / x.e), b = autour(borne(p[0] + dx, large / 2 + 22, (p[1] + dy > 860 ? 946 : 1058) - large / 2), p[1] + dy, large, haut); cout += Math.max(0, HAUT + 26 - b.y0) * 60 + Math.max(0, b.y1 - BAS) * 60;
				for (const o of occupe(x.t)) cout += commun(b, o, 12) * 0.8; if (km && c) cout += 1.5 * Math.min(...PLACES.map((q) => commun(b, autour(c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q - SUR, km.l, km.h), 10)));
				for (const o of F) { if (o.a < x.t) continue; const q = pied(o.l, x); if (!q) continue; cout += commun(b, autour(borne(q[0] + o.dx, o.large / 2 + 22, 1058 - o.large / 2), q[1] + o.dy, o.large, o.haut), 14) * 1.2 + commun(b, autour(q[0], q[1], 40, 30)) * 0.8; if (o.km && c) cout += commun(b, autour(c[0] + (q[0] - c[0]) * o.f, c[1] + (q[1] - c[1]) * o.f - SUR, o.km.l, o.km.h), 8) * 1.1; }
			}
			if (cout < mieux) { mieux = cout; D = [dx, dy]; }
		}
		const surEcran = (o: Panneau, x: (typeof T)[0]) => { const r = pied(o.l, x) || [0, -4000, 0]; return autour(borne(r[0] + o.dx, o.large / 2 + 22, 1058 - o.large / 2), r[1] + o.dy, o.large, o.haut); };
		// la distance, écrite sur le ruban, là où elle ne cache rien
		let f = 0.5, pire = 1e12; if (km) for (const q of PLACES) { let cout = Math.abs(q - 0.5) * 400; for (const x of T.slice(1)) { const p = pied(l, x), c = x.ou(milieu[0], milieu[1], EP / x.e); if (!p || !c) continue; const b = autour(c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q - SUR, km.l, km.h); cout += 1.5 * commun(b, autour(borne(p[0] + D[0], large / 2 + 22, 1058 - large / 2), p[1] + D[1], large, haut), 10); for (const o of [...occupe(x.t), ...F.filter((o) => o.a >= x.t).map((o) => surEcran(o, x))]) cout += commun(b, o, 8); } if (cout < pire) { pire = cout; f = q; } }
		const N: Panneau = {l, nom, etats, hEtat, dx: D[0], dy: D[1], large, haut, km, f, a: l.a};
		// plus de place ? le plus ancien s'en va : jamais deux panneaux l'un sur l'autre
		for (const o of F) for (const x of T) { if (o.a < x.t) continue; const p = pied(l, x), c = x.ou(milieu[0], milieu[1], EP / x.e), b = surEcran(o, x); if (p && commun(b, surEcran(N, x), -6) > 0) o.a = Math.min(o.a, l.t + 0.1); if (p && c && km && x.t > l.mesure! && commun(b, autour(c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f - SUR, km.l, km.h), -4) > 0) o.a = Math.min(o.a, l.mesure! + 0.05); }
		F.push(N);
	}
	return F;
});
/** un lieu dans la zone est posé sur le bloc ; dehors, il est au sol ; quand la zone s'agrandit et l'attrape, il monte dessus */
const dedansA = (P: Plan, l: LieuPose, t: number) => (P.rond ? doux((P.rayon(t) - l.km) / (P.rayon(t) * 0.05) + 0.5) : l.dedans ? 1 : 0);

/** où sont la caméra et le terrain à chaque instant (relu par les contrôles) */
export const mecaniqueChez = {planChez, cameraA, blocA};

/** toute la vidéo, de la première image à la question finale. `titre` = [la zone, « posée sur … »] ; `vols` = les moments où la voix part voir l'endroit d'origine, puis
 *  revient (la caméra décolle 0,2 s avant) ; `sol` = 'ville' (d'office pour une zone ronde) : une zone vidée ou interdite, on voit la ville éteinte dedans, avec ses barrières ; 'origine' (d'office pour de vrais bords) : le terrain garde son
 *  vrai sol (une île, un cratère, un aéroport posé sur la ville) ; `depart` = 'zone' quand l'histoire commence là-bas ; `repere` = l'image du monument de la ville (medias/logos), plantée au milieu ; `explosion`, `rayon` (le mètre ruban
 *  va du centre au bord), `vide` (la zone d'origine s'éteint), `agrandie` (elle s'étend, jusqu'au rayon donné à outils/poser.py) = les moments de la voix. */
export const ChezToi: React.FC<{titre: [string, string]; vols: number[]; lieux: LieuChez[]; phrases?: PhraseChez[]; photos?: PhotoChez[]; repere?: string; depart?: Site; sol?: 'ville' | 'origine'; barrieres?: boolean; explosion?: number; rayon?: number; vide?: number; agrandie?: number; question: number; texte: string | string[]; fin: number; donnees?: DonneesChez; couches?: Record<string, CoucheTerre>}> = (props) => {
	const f = useCurrentFrame(), t = f / FPS; usePolicesA(); const metre = useImages(['objets/metre.webp', 'objets/metre-r.webp']);
	const [pret, setPret] = useState<{im: Map<string, HTMLImageElement>; D: DonneesChez; couches: Record<string, CoucheTerre>} | null>(null), {photos = [], repere} = props, noms = [...photos.map((p) => p.image), ...(repere ? [repere] : [])].join('|');
	useEffect(() => {
		const a = delayRender('Clap prépare la carte', {timeoutInMilliseconds: 120000}); let vivant = true, dit = false; const finir = () => { if (!dit) { dit = true; continueRender(a); } }, lire = (x: string) => fetch(media(`medias/carte/${x}.json`)).then((r) => { if (!r.ok) throw new Error(`il manque medias/carte/${x}.json : lance outils/poser.py`); return r.json(); });
		const U: [string, string][] = [...new Set(noms.split('|').filter(Boolean))].map((n) => [n, media(`medias/logos/${n}.png`)] as [string, string]); for (let i = 1; i < 5; i++) U.push([`§nuage${i - 1}`, staticFile(`cartes/nuage${i}.webp`)]);
		Promise.all([Promise.all(U.map(([, u]) => image(u))), props.donnees || lire('chez-toi'), props.couches || lire('couches'), document.fonts?.load(`800 60px ${BRICOLAGE}`, 'ÉAZ'), document.fonts?.load('800 24px Inter', 'ÉAZ')]).then(([L, D, c]) => { if (vivant) flushSync(() => setPret({im: new Map(U.map(([n], i) => [n, L[i]] as [string, HTMLImageElement])), D: D as DonneesChez, couches: Object.fromEntries(Object.entries(c as Record<string, CoucheTerre>).filter(([n]) => n[0] !== '_'))})); finir(); }).catch((e) => cancelRender(e));
		return () => { vivant = false; finir(); };
	}, [noms, props.donnees, props.couches]);
	return pret && metre ? <Scene {...props} {...pret} t={t} f={f} /> : <AbsoluteFill style={{background: '#04070f'}} />;
};

const Scene: React.FC<React.ComponentProps<typeof ChezToi> & {im: Map<string, HTMLImageElement>; D: DonneesChez; couches: Record<string, CoucheTerre>; t: number; f: number}> = ({titre, vols, lieux, phrases = [], photos = [], repere, D, sol = D.zone.bords ? 'origine' : 'ville', barrieres = sol === 'ville', explosion, rayon, vide, agrandie, question, texte, fin, depart, im, couches, t, f}) => {
	const P = useMemo(() => planChez(D, {vols, lieux, agrandie, explosion, rayon, fin, depart}), [D, vols, lieux, agrandie, explosion, rayon, fin, depart]), T = portique(titre), N = [0, 1, 2, 3].map((i) => im.get(`§nuage${i}`)!);
	const textes = useMemo(() => phrases.map((p) => allumer(enTexte(p.texte))), [phrases]), dernier = useMemo(() => allumer(enTexte(texte), 27), [texte]), grand = Math.max(0, ...textes.map((x) => x.h)), y0 = T.bas + 30, afficheur = textes.length ? ecran(textes[0].l, grand) : null, fig = repere ? figurine(repere, im.get(repere)!, 236) : null;
	const auRayon = (q: number) => { const c = cameraA(P, q), S = c.vol ? null : P.phases[c.i]; if (rayon === undefined || !S || S.site !== 'zone' || q < rayon - 0.1 || q > S.a) return null; const a = (c.vue.cap! + 78) * RAD, R = D.zone.rayon * 0.52, o = projeter(c.vue)(...enKm(...P.C.zone)(Math.sin(a) * R, Math.cos(a) * R), EP / c.vue.e), E = faireEtiquette(D.zone.rayon); return o ? autour(o[0], o[1] - SUR + 14, E.l, E.h + 34) : null; };
	const enBas = (q: number) => { const v = cameraA(P, q).vue, p = projeter(v)(...P.C.ville, EP / v.e); return p ? autour(p[0], p[1] - (fig ? fig.h / 2 + 24 : 0), fig ? fig.l + 10 : 0, fig ? fig.h + 20 : 0) : null; };
	const panneaux = useMemo(() => planter(P, (q) => [...(afficheur && phrases.some((p) => q > p.t - 0.3 && q < p.fin + 0.2) ? [autour(540, y0 + afficheur.h / 2, afficheur.l, afficheur.h)] : []), ...(fig && P.phases[cameraA(P, q).i].site === 'ville' ? [enBas(q)] : []), auRayon(q)].filter((x): x is Boite => !!x), phrases.flatMap((p) => [p.t + 0.2, p.fin - 0.1])), [P, phrases, afficheur, fig, rayon]);
	const c = cameraA(P, t), vue = c.vue, bloc = blocA(P, c, t, sol, vide), ou = projeter(vue), ph = P.phases[c.i], ech = bloc?.ech || vue.e, sommet = bloc ? (bloc.bas || 0) + bloc.haut / ech : 0;
	const lieuBloc = bloc ? enKm(bloc.lon, bloc.lat) : null, dessusBloc: Sol3 = (x, y) => (lieuBloc ? ou(...lieuBloc(x, y), sommet) : null), auSol = (h: number): Sol3 => { const m = enKm(...P.C[ph.site]); return (x, y) => ou(...m(x, y), h / vue.e); };
	const image0 = photos.findIndex((p) => t >= p.t - 0.1 && t < p.fin + 0.25), photo = image0 < 0 ? null : photos[image0], kP = photo ? ressort(t, photo.t - 0.06, 170, 14) * (1 - doux((t - photo.fin) / 0.22)) : 0, cache = photo ? 1 - Math.min(1, kP) : 1;

	// les panneaux de la phase où l'on est
	const debout = c.vol ? [] : panneaux[c.i].flatMap((p) => { const k = (p.l.t <= 0 ? 1 : ressort(t, p.l.t - 0.05, 200, 13)) * (1 - doux((t - p.a + 0.25) / 0.25)) * cache, pied = ou(p.l.lon, p.l.lat, ((bloc?.haut ?? 0) * dedansA(P, p.l, t)) / vue.e + (bloc?.bas || 0)); if (k < 0.02 || !pied) return []; const x = borne(pied[0] + p.dx, p.large / 2 + 22, (pied[1] + p.dy > 860 ? 946 : 1058) - p.large / 2), y = Math.max(HAUT + 20 + p.haut / 2, pied[1] + p.dy); return [{p, k, pied, x: pied[0] + (x - pied[0]) * k, y: pied[1] + (y - pied[1]) * k, a: 1.1 * Math.sin(t * 1.5 + p.dx) + p.etats.reduce((s, e) => s + (t > e.t ? 5 * Math.exp(-(t - e.t) * 7) * Math.sin((t - e.t) * 26) : 0), 0)}]; });
	const mesures = debout.filter(({p}) => p.l.mesure !== undefined && t >= p.l.mesure - 0.05).map((d) => { const suivante = Math.min(d.p.a, d.p.l.mesure! + 3.3, ...ph.lieux.filter((l) => l !== d.p.l && l.mesure !== undefined && l.mesure > d.p.l.mesure!).map((l) => l.mesure!)); return {...d, u: pose((t - d.p.l.mesure! + 0.05) / 0.55) * (1 - doux((t - suivante + 0.3) / 0.3))}; }).filter((m) => m.u > 0.02);
	const kR = rayon !== undefined && ph.site === 'zone' && !c.vol && t >= rayon - 0.1 ? pose((t - rayon + 0.1) / 0.6) * (1 - doux((t - ph.a + 0.3) / 0.3)) * cache : 0, etiquetteR = kR > 0 ? faireEtiquette(D.zone.rayon) : null, angleR = (vue.cap! + 78) * RAD, kF = fig && ph.site === 'ville' ? (c.vol ? 1 - doux((t - P.vols[c.i].dep) / 0.3) : c.i ? ressort(t, ph.de + 0.2, 190, 12) : 1) * cache : 0;

	// le panneau lumineux descend pour la première phrase, reste tant qu'il s'en dit, remonte ensuite
	const suite = phrases.map((p, i) => ({...p, i, de: p.t - 0.32, a: phrases[i + 1] && phrases[i + 1].t - p.fin < 1.1 ? phrases[i + 1].t : p.fin + 0.3})), la = suite.find((p) => t >= p.de && t < p.a), pre = la && (la.t < 0.34 || suite.some((p) => p.i === la.i - 1 && p.a >= la.t - 0.01)), chute = la ? (pre ? 1 : ressort(t, la.de, 150, 13)) * (la.a > la.fin + 0.31 ? 1 : 1 - doux((t - la.fin - 0.02) / 0.28)) : 0, lu = la ? (la.t < 0.34 ? 1 : borne((t - la.t + 0.1) / 0.22)) * (1 - borne((t - la.fin) / 0.14)) : 0;
	const final = t >= question - 0.25, monte = doux((t - question + 0.3) / 0.35), ecranF = final ? ecran(dernier.l, dernier.h) : null, kF2 = final ? ressort(t, question - 0.2, 140, 13) : 0;
	const chocs: [number, number][] = [...P.vols.filter((v, i) => sol === 'origine' || P.phases[i + 1].site === 'ville').map((v) => [v.arr, 1] as [number, number]), ...(explosion !== undefined ? [[explosion, 1.7] as [number, number]] : []), ...(agrandie !== undefined ? [[agrandie, 0.9] as [number, number]] : []), ...lieux.flatMap((l) => etatsDe(l).map((e) => [e[1] + 0.05, 0.4] as [number, number]))], secoue = chocs.filter(([q]) => t >= q && t < q + 0.45).map(([q, x]) => secousse(t - q, x)).join(' ');

	const dessus = (g: Pinceau) => {
		g.lineCap = 'round'; g.lineJoin = 'round';
		if (bloc && lieuBloc && bloc.haut > 3) {
			const haut = bloc.haut * (ou(...lieuBloc(0, 0), sommet)?.[2] ?? ech) / ech;
			const nB = !barrieres ? 0 : ph.site === 'zone' && vide !== undefined ? 41 * borne((t - vide) / 0.95) : 41;
			if (nB > 0) {   // les barrières font le tour : un ruban rayé, de piquet en piquet ; elles se posent une à une quand la zone est vidée
				const force = Math.min(1, bloc.haut / EP), Q = semer(bloc.bords[0], 40).map(([x, y]) => dessusBloc(x * 0.985, y * 0.985)), h = 50 * force; if (Q.every(Boolean)) {
					const R = new Path2D(); Q.forEach((p, i) => { const b = Q[(i + 1) % Q.length]!; if (i + 1 >= nB) return; R.moveTo(p![0], p![1] - h * 0.8); R.quadraticCurveTo((p![0] + b[0]) / 2, (p![1] + b[1]) / 2 - h * 0.8 + 9, b[0], b[1] - h * 0.8); });
					g.save(); g.translate(4, 5); g.strokeStyle = 'rgba(3,8,22,.35)'; g.lineWidth = 9; g.stroke(R); g.restore(); g.strokeStyle = '#f6f4ef'; g.lineWidth = 10; g.stroke(R); g.strokeStyle = ROUGE; g.lineCap = 'butt'; g.setLineDash([15, 15]); g.stroke(R); g.setLineDash([]); g.lineCap = 'round'; const s = piquet(); Q.map((p, i) => ({p: p!, k: borne((nB - i) / 3)})).filter((x) => x.k > 0).sort((a, b) => a.p[1] - b.p[1]).forEach(({p, k}) => g.drawImage(s, p[0] - 7, p[1] - h - 46 * (1 - k), 14, h));
				}
			}
			if (c.vol && bloc.trou) miettes(g, semer(bloc.bords[0], 60).map(([x, y]) => dessusBloc(x, y)).filter((p) => p && p[1] > vue.cy!), t - P.vols[c.i].dep, haut);
		}
		const vol = c.i ? P.vols[c.i - 1] : null; if (!c.vol && vol && bloc && (sol === 'origine' || ph.site === 'ville')) poussiere(g, N, auSol(0), semer(bloc.bords[0], 34), 1.02 + 0.2 * pose((t - vol.arr) / 0.9), (t - vol.arr) / 1.15, 150, ['#cdb596', '#b59a78', '#e0cfb6']);
		if (agrandie !== undefined && bloc && !c.vol) poussiere(g, N, auSol(0), semer(bloc.bords[0], 34), 1.03 + 0.06 * pose((t - agrandie) / 0.9), (t - agrandie) / 1.1, 110, ['#cdb596', '#b59a78', '#e0cfb6']);
		// le mètre ruban : du centre au bord, ou jusqu'à un lieu
		const boitier = (b: Point | null, gauche: boolean, k: number) => { const m = peindre('metre', ['#2a2f3a', JAUNE, '#6c7482']); if (!b || !m || k < 0.05) return; const l = 122 * Math.min(1, k * 1.4), h = (l * m.height) / m.width; g.save(); g.translate(b[0], b[1]); if (gauche) g.scale(-1, 1); g.drawImage(m, -l * 0.14, -h * 0.66, l, h); g.restore(); };
		const cartel = (E: Email, x: number, y: number, k: number) => { g.save(); g.translate(x, y); g.scale(k, k); g.drawImage(E.c, -E.c.width / 2, -E.c.height / 2); g.restore(); };
		if (kR > 0.02) { const S = auSol(bloc?.haut || 0), x = Math.sin(angleR) * D.zone.rayon, y = Math.cos(angleR) * D.zone.rayon, b = ruban(g, S, x, y, kR, vue.e); boitier(b, false, kR); }
		for (const m of mesures) { const b = ruban(g, auSol((bloc?.haut || 0) * Math.max(dedansA(P, m.p.l, t), 0)), m.p.l.x, m.p.l.y, m.u, vue.e); boitier(b, !!b && b[0] < 540, m.u * (m.p.l.t < m.p.l.mesure! ? 0.8 : 1)); }
		if (fig && kF > 0.02) { const p = ou(...P.C.ville, sommet); if (p) { const k = Math.max(0, kF), y = p[1] - (fig.h / 2 + 20) * k; g.save(); g.transform(1, 0, -0.5, -0.36, p[0], p[1]); g.globalAlpha = 0.27 * Math.min(1, k); g.drawImage(fig.o, -(fig.l / 2 + 36) * k, -(fig.h + 40) * k, (fig.l + 72) * k, (fig.h + 72) * k); g.restore(); g.fillStyle = 'rgba(4,8,20,.5)'; g.beginPath(); g.ellipse(p[0] + 3, p[1] + 2, 20, 9, 0, 0, 7); g.fill(); tige(g, p[0], p[1], p[0], y, 1.2, 0); g.save(); g.translate(p[0], y); g.rotate(1.1 * Math.sin(t * 1.4) * RAD); g.scale(k, k); g.drawImage(fig.c, -fig.c.width / 2, -fig.m - fig.h / 2); g.restore(); } }
		// les panneaux, du plus loin au plus près
		for (const d of [...debout].sort((a, b) => a.pied[1] - b.pied[1])) {
			const {p, k, pied, x, y, a} = d, E = p.nom, barre = p.etats.find((e) => e.barre), uE = barre ? t - barre.t : -1; g.save(); g.globalAlpha = 0.25 * Math.min(1, k); g.fillStyle = g.strokeStyle = '#020a1e'; g.lineWidth = 9; if (y < pied[1]) g.transform(1, 0, -0.5, -0.36, pied[0], pied[1]); else g.translate(pied[0] + 15, pied[1] + 17);   // debout, son ombre se couche au sol ; posé devant son point, elle est juste dessous
			g.beginPath(); g.moveTo(0, 0); g.lineTo(x - pied[0], y - pied[1]); g.stroke(); g.fillRect(x - pied[0] - (E.l / 2) * k, y - pied[1] - (E.h / 2) * k, E.l * k, E.h * k); g.restore(); g.globalAlpha = 1;
			for (const [r, w] of [[21, '#ffffff'], [14, ROUGE], [6, '#ffffff']] as [number, string][]) { g.fillStyle = w; g.beginPath(); g.ellipse(pied[0], pied[1], r * Math.min(1, k), r * 0.72 * Math.min(1, k), 0, 0, 7); g.fill(); }
			tige(g, pied[0], pied[1], x, y, 1.05 * (0.4 + 0.6 * Math.min(1, k)), (x - pied[0]) * 0.12); g.save(); g.translate(x, y); g.rotate((a - 8 * (1 - Math.min(1.08, k))) * RAD); g.scale(k, k); const hautN = p.hEtat ? -p.haut / 2 + E.h / 2 : 0;
			for (const e of p.etats) { const w = borne((t - e.t) / 0.16), y1 = hautN + E.h / 2 + 2 + p.hEtat / 2; if (w <= 0 || p.etats.some((q) => q.t > e.t && t > q.t + 0.13)) continue; g.save(); g.translate(0, y1 - 26 * (1 - w)); g.globalAlpha = Math.min(1, w * 2); g.scale(1.35 - 0.35 * w, 1.35 - 0.35 * w); g.drawImage(e.E.c, -e.E.c.width / 2, -e.E.c.height / 2); g.restore(); }
			g.drawImage(E.c, -E.c.width / 2, hautN - E.c.height / 2); if (uE > 0) { const w = pose(uE / 0.24), X = E.l / 2 - 19, Y = E.h / 2 - 17; g.lineCap = 'butt'; g.strokeStyle = 'rgba(80,0,6,.35)'; g.lineWidth = 11; g.beginPath(); g.moveTo(-X, hautN + Y + 3); g.lineTo(-X + 2 * X * w, hautN + Y + 3 - 2 * Y * w); g.stroke(); g.strokeStyle = ROUGE; g.lineWidth = 8; g.beginPath(); g.moveTo(-X, hautN + Y); g.lineTo(-X + 2 * X * w, hautN + Y - 2 * Y * w); g.stroke(); g.lineCap = 'round'; }
			g.restore();
		}
		for (const m of mesures) { const o = auSol((bloc?.haut || 0) * dedansA(P, m.p.l, t))(m.p.l.x * m.p.f * m.u, m.p.l.y * m.p.f * m.u); if (o && m.p.km && m.u > 0.5) cartel(m.p.km, o[0], o[1] - SUR, borne((m.u - 0.5) * 2.4)); }
		if (etiquetteR && kR > 0.5) { const o = auSol(bloc?.haut || 0)(Math.sin(angleR) * D.zone.rayon * 0.52, Math.cos(angleR) * D.zone.rayon * 0.52); if (o) cartel(etiquetteR, o[0], o[1] - SUR, borne((kR - 0.5) * 2.4)); }
		if (explosion !== undefined && ph.site === 'zone' && !c.vol) { const dt = t - explosion, p = ou(...P.C.zone, sommet); if (dt > 0 && dt < 3.2 && p) { poussiere(g, N, auSol(bloc?.haut || 0), semer(bloc?.bords[0] || [[0, 0]], 40), 0.96 * pose(dt / 1.5), dt / 2, 120, ['#a5917a', '#8b7763', '#c4b196']); souffler(g, N, p[0], p[1], dt); } }
		if (c.vol) for (const [sx, sy, q, de] of [[-1, -0.55, 0, -0.13], [1, 0.25, 1, 0.02], [-0.85, 0.85, 2, 0.13], [0.95, -0.95, 3, -0.06]]) { const u = (c.s - 0.5 - de) / 0.3; if (Math.abs(u) >= 1) continue; const z = 1 / (1.32 - u), L = 330 * z, w = N[q], H = (L * w.naturalHeight) / w.naturalWidth; g.globalAlpha = Math.min(1, (1 - Math.abs(u)) * 3.4) * 0.97; g.drawImage(w, 540 + sx * (230 + 350 * z) - L / 2, 950 + sy * (220 + 390 * z) - H / 2, L, H); g.globalAlpha = 1; }
		// une vraie image, en grand, dressée au milieu de la zone
		if (photo && kP > 0.02) { const {F, x, y, k} = placePhoto(photo, im, !!la, y0 + (afficheur?.h || 0)); g.save(); g.translate(x, y + (1 - Math.min(1, kP)) * 260); g.rotate(1.2 * Math.sin(t * 1.2) * RAD * 0.7); g.scale(k * kP, k * kP); g.drawImage(F.c, -F.c.width / 2, -F.c.height / 2); g.restore(); }
		// le portique : le titre, puis le panneau lumineux, pendu dessous à deux chaînes
		if (afficheur && la && chute > 0.01) { const y = y0 - (y0 + afficheur.h + 80) * (1 - chute); if (y > T.bas - afficheur.h) for (const s of [-1, 1]) for (let q = T.bas - 8; q < y + 6; q += 13) { g.strokeStyle = '#2b3038'; g.lineWidth = 5; g.beginPath(); g.ellipse(540 + s * 300, q + 6, 4, 8, 0, 0, 7); g.stroke(); g.strokeStyle = '#c6ced8'; g.lineWidth = 2.4; g.stroke(); } g.drawImage(afficheur.c, 540 - afficheur.c.width / 2, y - afficheur.m); const A = textes[la.i], w = Math.round(A.l * lu); if (w > 1) { const q = t > la.fin ? A.l - w : 0; g.drawImage(A.c, q, 0, w, A.h, 540 - A.l / 2 + q, y + (afficheur.h - A.h) / 2, w, A.h); } }
		if (monte < 1) g.drawImage(T.c, 0, -Math.round((T.bas + 80) * monte)); if (ecranF) { const y = 206 - 560 * (1 - kF2), w = Math.round(dernier.l * borne((t - question + 0.08) / 0.35)); for (const s of [-1, 1]) tige(g, 540 + s * 300, -20, 540 + s * 300, y + 20, 1.3, 0); g.drawImage(ecranF.c, 540 - ecranF.c.width / 2, y - ecranF.m); if (w > 1) g.drawImage(dernier.c, 0, 0, w, dernier.h, 540 - dernier.l / 2, y + (ecranF.h - dernier.h) / 2, w, dernier.h); }
	};
	const ph2 = photo && kP > 0.6 ? placePhoto(photo, im, !!la, y0 + (afficheur?.h || 0)) : null, dire = (A: Allume, y: number, h: number) => A.textes.map((w, i) => <Mots key={i} x={540} y={y + h / 2 + w.y} texte={w.texte} police="Inter" taille={A.s} graisse={800} pas={1} />);
	return (
		<AbsoluteFill style={{background: '#04070f', overflow: 'hidden'}}>
			<AbsoluteFill style={{transform: secoue || undefined}}>
				<Terre couches={couches} vue={vue} blocs={bloc ? [bloc] : []} dessus={dessus} cle={String(f)} />
				{debout.map(({p, k, x, y, a}, i) => k > 0.6 && <React.Fragment key={i}><MotsEmail E={p.nom} x={x} y={y} dy={p.hEtat ? -p.haut / 2 + p.nom.h / 2 : 0} k={k} a={a} />{(() => { const e = p.etats.filter((q) => t > q.t + 0.1).pop(); return e ? <MotsEmail E={e.E} x={x} y={y} dy={p.haut / 2 - p.hEtat / 2} k={k} a={a} /> : null; })()}</React.Fragment>)}
				{mesures.map((m, i) => { const o = m.u > 0.9 && m.p.km && auSol((bloc?.haut || 0) * dedansA(P, m.p.l, t))(m.p.l.x * m.p.f * m.u, m.p.l.y * m.p.f * m.u); return o ? <MotsEmail key={'m' + i} E={m.p.km!} x={o[0]} y={o[1] - SUR} k={1} a={0} /> : null; })}
				{etiquetteR && kR > 0.9 && (() => { const o = auSol(bloc?.haut || 0)(Math.sin(angleR) * D.zone.rayon * 0.52, Math.cos(angleR) * D.zone.rayon * 0.52); return o ? <MotsEmail E={etiquetteR} x={o[0]} y={o[1] - SUR} k={1} a={0} /> : null; })()}
				{ph2?.F.titre && <MotsEmail E={ph2.F.titre.E} x={ph2.x} y={ph2.y} dy={ph2.F.titre.y} k={ph2.k * kP} a={0} />}
				{monte < 0.05 && T.E.map(({e, y}, i) => <MotsEmail key={'t' + i} E={e} x={540} y={y + e.h / 2} k={1} a={0} />)}
				{la && lu > 0.6 && chute > 0.9 && afficheur && dire(textes[la.i], y0, afficheur.h)}
				{ecranF && t > question + 0.2 && dire(dernier, 206, ecranF.h)}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** la grande image tient entre le titre (ou le panneau lumineux) et les sous-titres */
const placePhoto = (p: PhotoChez, im: Map<string, HTMLImageElement>, phrase: boolean, bas: number): {F: Figurine; x: number; y: number; k: number} => { const F = figurine(p.image, im.get(p.image)!, 780, p.titre, 700), haut = phrase ? bas + 34 : HAUT + 30, place = BAS - 14 - haut, H = F.c.height - 2 * F.m, k = Math.min(1, place / H); return {F, x: 540, y: haut + place / 2 + (place - H * k) * 0.12, k}; };
