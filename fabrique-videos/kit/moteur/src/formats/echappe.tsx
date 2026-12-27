// « La balle va-t-elle s'échapper ? » (style echappe). Tout est calculé par outils/physique/echappe.py :
// medias/echappe.json (les anneaux, les rebonds, l'issue) et medias/echappe.bin (positions et tailles de chaque balle,
// 60 fois par seconde). Ici on dessine cinq mondes, un par tirage : des anneaux de porcelaine sur une ardoise, de sucre
// d'orge sur un plateau de sucre, de verre sur de la pierre, de glace sur du givre, de biscuit sur un plan fariné. La bille
// roule vraiment et laisse sa trace (la craie, la farine balayée…), chaque choc ébrèche l'anneau, et quand elle passe,
// l'anneau éclate : ses morceaux volent, retombent et s'entassent en bas. L'issue (« Évadée ! » ou « Coincée ! ») est
// décidée par la physique. Aucune lueur, aucun halo : ce qui attire l'œil, ce sont les objets.
// Dans plans.tsx :  import {Echappe} from '../formats';   export const PLANS = [[0, <duree>, () => <Echappe />]];
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {ressort} from './base';
import {useDonnees, useOctets, hasard, compter, borne, toile, typo, IPS} from './physique';
import {mele} from '../vie';
import {POLICE_TITRE} from '../identite';
import {equilibre, imageDe, largeurDe, mouler, ombree, useImages, usePolice} from '../relief';
import {Mots} from '../toile';
import {BRICOLAGE, usePolicesA} from './trait';
import {bague, couleur, ecran, ombreAnneau, ombreBoule, peau, peindreAnneau, peindreBille, relire, rouler, type Bague, type Ecran, type Peau} from './peintre';

type Anneau = {R: number; ouverture: number; angle0: number; omega: number; casse: number | null};
type SceneEchappe = {regle: 'couches' | 'grossit' | 'naissance' | 'accelere'; accroche: string; regleTexte: string; centre: [number, number]; epaisseur: number;
	anneaux: Anneau[]; fin: number; issue: 'evadee' | 'coincee'; duree: number; hz: number; nbEch: number; nbBalles: number; teinte0: number; teintes: number[];
	naissances: number[]; rebonds: [number, number, number, number, number][]; vitesse0: number; vitesses?: number[]; evasions: [number, number][]; rayon0: number; croissance: number; acceleration: number; graine: number};
type Pinceau = CanvasRenderingContext2D;
const DEUX_PI = 2 * Math.PI, SOL = 1750;   // SOL : le haut du rebord où s'arrêtent les morceaux (le même que dans atelier3d/arene.py)
const rectR = (g: Pinceau, x: number, y: number, l: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, l, h, r); };
const rond = (g: Pinceau, x: number, y: number, a: number, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, DEUX_PI); g.fill(); };

/* ---------- les cinq matières des anneaux, déroulées à plat (`L` le long, `H` en travers) ---------- */
type Faire = (k: number, R: number, s: number, res: number, G: number) => Bague;
const porcelaine: Faire = (k, R, s, res, G) => bague(DEUX_PI * R, Math.PI * s, res, 'glacee', (g, L, H) => {
	const B = '#1f4f9f', C = '#86a8da', motif = (k + G) % 4, m = H / 2, e = H / 38, pas = [40, 34, 22, 26][motif] * e, n = Math.round(L / pas), p = L / n;
	g.fillStyle = '#f8f6ef'; g.fillRect(0, 0, L, H); g.fillStyle = '#c9983a'; for (const y of [0.15, 0.80]) g.fillRect(0, H * y, L, H * 0.05); g.lineCap = 'round';
	if (motif === 2) { g.fillStyle = B; g.fillRect(0, H * 0.27, L, H * 0.46); }
	for (let i = 0; i <= n; i++) {
		const x = i * p;
		if (motif === 0) { const c = i % 2 ? 1 : -1; g.strokeStyle = B; g.lineWidth = 1.5 * e; g.beginPath(); g.moveTo(x - p / 2, m - c * 4 * e); g.bezierCurveTo(x - p / 6, m + c * 6 * e, x + p / 6, m + c * 6 * e, x + p / 2, m + c * 4 * e); g.stroke(); g.fillStyle = B; rond(g, x - 6 * e, m + c * 1 * e, 7 * e, 3.1 * e, c * 0.7); g.fillStyle = C; rond(g, x + 7 * e, m - c * 1.5 * e, 6 * e, 2.6 * e, -c * 0.6); g.fillStyle = '#c9983a'; rond(g, x + p / 2, m - c * 6 * e, 1.7 * e); }
		else if (motif === 1) { for (let q = 0; q < 6; q++) { const a = (q * Math.PI) / 3; g.fillStyle = q % 2 ? C : B; rond(g, x + Math.cos(a) * 5.4 * e, m + Math.sin(a) * 5.4 * e, 4.2 * e, 2.5 * e, a); } g.fillStyle = '#e0ae4a'; rond(g, x, m, 2.6 * e); g.fillStyle = B; rond(g, x + p / 2, m, 1.9 * e); for (const c of [-1, 1]) rond(g, x + p / 2, m + c * 5.6 * e, 1.2 * e); }
		else if (motif === 2) { g.fillStyle = '#f8f6ef'; g.beginPath(); g.moveTo(x, m - 5.6 * e); g.lineTo(x + 5.6 * e, m); g.lineTo(x, m + 5.6 * e); g.lineTo(x - 5.6 * e, m); g.fill(); g.fillStyle = B; rond(g, x, m, 1.7 * e); g.fillStyle = '#e0ae4a'; for (const c of [-1, 1]) rond(g, x + p / 2, m + c * 5 * e, 1.5 * e); }
		else { g.strokeStyle = B; g.lineWidth = 2.1 * e; for (const q of [0, 1, 2]) { g.strokeStyle = q === 1 ? C : B; g.beginPath(); g.arc(x, m + 7.5 * e, (11.5 - q * 3.9) * e, Math.PI, 0); g.stroke(); } }
	}
});
const BONBONS = ['#e2263c', '#1fa38a', '#f0568f', '#3f7fe0', '#f28a1c', '#8c4fd0', '#5fb233'];
const sucreDorge: Faire = (k, R, s, res, G) => bague(DEUX_PI * R, Math.PI * s, res, 'sucre', (g, L, H) => {
	const c = BONBONS[(k * 3 + G) % 7], d = BONBONS[(k * 3 + G + 2) % 7], e = H / 38, n = Math.round(L / (44 * e)), p = L / n, w = H * 1.15, bande = (x: number, l: number, q: string) => { g.fillStyle = q; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + l, 0); g.lineTo(x + l + w, H); g.lineTo(x + w, H); g.fill(); };
	g.fillStyle = '#fffaf4'; g.fillRect(0, 0, L, H); for (let i = -3; i <= n + 1; i++) { bande(i * p, p * 0.40, c); bande(i * p + p * 0.53, p * 0.07, k % 2 ? d : c); bande(i * p + p * 0.67, p * 0.12, d); bande(i * p + p * 0.86, p * 0.05, k % 2 ? d : c); }
});
const VITRAUX = ['#d4203a', '#f2a21b', '#1c9d58', '#2458d8', '#8a3cd0', '#12a6b4', '#ea4f8f', '#ef6418'];
const verre: Faire = (k, R, s, res, G) => bague(DEUX_PI * R, Math.PI * s, res, 'verre', (g, L, H) => {
	for (let i = 0; i < L / 9; i++) { const x = hasard(i * 3.1 + k * 91) * L, y = H * (0.2 + 0.6 * hasard(i * 5.3 + k)), l = 12 + 60 * hasard(i * 7.7); g.fillStyle = `rgba(255,255,255,${0.05 + 0.10 * hasard(i * 2.9)})`; rond(g, x, y, l, 0.8 + 1.1 * hasard(i * 1.3), 0.03); }
	for (let i = 0; i < L / 34; i++) { const x = hasard(i * 9.1 + k * 17) * L, y = H * (0.22 + 0.56 * hasard(i * 4.3 + k)), r = 0.9 + 1.7 * hasard(i * 6.1) ** 2; g.fillStyle = 'rgba(20,20,40,.28)'; rond(g, x + 0.5, y + 0.6, r); g.fillStyle = 'rgba(255,255,255,.75)'; rond(g, x - 0.2, y - 0.3, r * 0.72); }
}, undefined, couleur(VITRAUX[(k * 3 + G) % 8]));
const PARFUMS: [string, string][] = [['#ee2a4c', '#ff9a1f'], ['#1f8ff0', '#27c9b0'], ['#ffb300', '#f2414e'], ['#8d45dd', '#ff5b9c'], ['#23b24b', '#ffd21f'], ['#ff5a96', '#ffb347'], ['#12b3cf', '#6a5be8']];
const glace: Faire = (k, R, s, res, G) => bague(DEUX_PI * R, Math.PI * s, res, 'glace', (g, L, H) => {
	const [c, d] = PARFUMS[(k * 2 + G) % 7], n = Math.max(1, Math.round(L / 1500)), e = H / 38, q = g.createLinearGradient(0, 0, L, 0); for (let i = 0; i <= 2 * n; i++) q.addColorStop(i / (2 * n), i % 2 ? d : c); g.fillStyle = q; g.fillRect(0, 0, L, H);
	for (let i = 0; i < L / 9; i++) { const x = hasard(i * 3.7 + k * 57) * L, y = H * hasard(i * 5.9 + k); g.fillStyle = hasard(i * 1.9) > 0.42 ? `rgba(255,255,255,${0.05 + 0.13 * hasard(i * 2.7)})` : `rgba(60,10,60,${0.04 + 0.07 * hasard(i * 2.7)})`; rond(g, x, y, (6 + 22 * hasard(i * 2.3)) * e, (2 + 5 * hasard(i * 8.3)) * e, (hasard(i) - 0.5) * 0.5); }
	for (let i = 0; i < L / 15; i++) { const x = hasard(i * 2.7 + k * 31) * L, y = H * (0.18 + 0.64 * hasard(i * 3.9)), a = (0.9 + 1.7 * hasard(i * 6.3) ** 2) * e; g.fillStyle = 'rgba(70,10,50,.22)'; rond(g, x + 0.6 * e, y + 0.8 * e, a); g.fillStyle = 'rgba(255,255,255,.72)'; rond(g, x - 0.2 * e, y - 0.3 * e, a * 0.75); }   // les bulles prises dans la glace
	g.lineCap = 'round'; for (let i = 0; i < L / 70; i++) { let x = hasard(i * 9.7 + k * 23) * L, y = H * (0.2 + 0.6 * hasard(i * 6.7 + k)), a = hasard(i * 4.9) * 6.3; g.strokeStyle = `rgba(255,255,255,${0.30 + 0.35 * hasard(i * 3.3)})`; g.lineWidth = (0.6 + 0.7 * hasard(i * 7.3)) * e; g.beginPath(); g.moveTo(x, y); for (let w = 0; w < 4; w++) { a += (hasard(i * 11 + w) - 0.5) * 1.5; x += Math.cos(a) * 7 * e; y += Math.sin(a) * 5 * e; g.lineTo(x, y); } g.stroke(); }
	for (let i = 0; i < L / 1.7; i++) { const v = hasard(i * 1.3 + k * 3), y = H * (0.5 + (v - 0.5) * (0.35 + 0.65 * hasard(i * 7.9))); g.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * hasard(i * 4.1)})`; rond(g, hasard(i * 5.7 + k) * L, y, (0.4 + 0.65 * hasard(i * 3.1)) * e); }   // un voile de givre
});
const VERMICELLES = ['#e8364f', '#ffd23f', '#35b0e8', '#5cc46a', '#ffffff', '#b06be0', '#ff8a2b'];
/** le bord ondulé d'un glaçage */
const nappe = (g: Pinceau, L: number, H: number, k: number, a: number) => { const y = (x: number, c: number) => H * (0.5 + c * a) + c * (Math.sin(x * 0.071 + k) * 1.5 + Math.sin(x * 0.163 + k * 2.1 + c) * 1.1) * (H / 38); g.beginPath(); g.moveTo(0, y(0, -1)); for (let x = 0; x <= L; x += 3) g.lineTo(x, y(x, -1)); for (let x = L; x >= 0; x -= 3) g.lineTo(x, y(x, 1)); g.closePath(); g.fill(); };
const biscuit: Faire = (k, R, s, res, G) => {
	const sorte = (k + G) % 4, dessus = ['', '#f58bb4', '#4a2413', '#fbf6ee'][sorte], garni = (g: Pinceau, L: number, H: number, relief: boolean) => {
		const e = H / 38;
		if (!sorte) { for (let i = 0; i < L / 15; i++) { const x = (i + 0.2 + 0.6 * hasard(i * 3.3 + k * 7)) * 15, y = H * (0.24 + 0.52 * hasard(i * 7.1 + k)), a = (2.6 + 2.3 * hasard(i * 5.7)) * e, r = hasard(i) * 3; if (!relief) { g.fillStyle = 'rgba(96,50,14,.45)'; rond(g, x + 0.9, y + 1.1, a * 1.15, a * 0.95, r); } g.fillStyle = relief ? '#e8e8e8' : '#3b1c0e'; rond(g, x, y, a, a * 0.8, r); } return; }
		g.lineCap = 'round'; for (let i = 0; i < L / 5.2; i++) { const x = (i + hasard(i * 2.1 + k * 5)) * 5.2, y = H * (0.27 + 0.46 * hasard(i * 6.7 + k * 3)), a = hasard(i * 9.1) * 3.15, l = 2.7 * e, dx = Math.cos(a) * l, dy = Math.sin(a) * l; if (!relief) { g.strokeStyle = sorte === 2 ? 'rgba(0,0,0,.45)' : 'rgba(120,50,60,.32)'; g.lineWidth = 2.5 * e; g.beginPath(); g.moveTo(x - dx + 0.8, y - dy + 1); g.lineTo(x + dx + 0.8, y + dy + 1); g.stroke(); } g.strokeStyle = relief ? '#f4f4f4' : VERMICELLES[Math.floor(hasard(i * 4.3 + k) * 7)]; g.lineWidth = 2.2 * e; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke(); }
	};
	return bague(DEUX_PI * R, Math.PI * s, res, sorte ? 'sucre' : 'mate', (g, L, H) => {
		const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#9c5b22'); q.addColorStop(0.22, '#d29449'); q.addColorStop(0.5, '#eab96f'); q.addColorStop(0.78, '#d29449'); q.addColorStop(1, '#9c5b22'); g.fillStyle = q; g.fillRect(0, 0, L, H);
		for (let i = 0; i < L / 2.2; i++) { g.fillStyle = hasard(i * 1.7) > 0.5 ? 'rgba(120,64,18,.20)' : 'rgba(255,226,170,.22)'; rond(g, hasard(i * 3.9 + k) * L, hasard(i * 8.3 + k) * H, 0.8 + 1.6 * hasard(i * 2.1)); }
		if (sorte) { g.fillStyle = 'rgba(80,36,8,.35)'; g.save(); g.translate(0.8, 1.2); nappe(g, L, H, k, 0.31); g.restore(); g.fillStyle = dessus; nappe(g, L, H, k, 0.30); } garni(g, L, H, false);
	}, (g, L, H) => {
		g.fillStyle = '#707070'; g.fillRect(0, 0, L, H); if (!sorte) for (let i = 0; i < L / 1.6; i++) { g.fillStyle = hasard(i * 2.3) > 0.5 ? 'rgba(255,255,255,.20)' : 'rgba(0,0,0,.22)'; rond(g, hasard(i * 4.7 + k) * L, hasard(i * 7.9 + k) * H, 1 + 2 * hasard(i * 3.1)); }
		if (sorte) { g.fillStyle = '#b4b4b4'; nappe(g, L, H, k, 0.30); } garni(g, L, H, true);
	});
};

/* ---------- les cinq mondes ---------- */
type Panneau = {fond: string; bord: string; lettre: string; vif: string; tambour: string; chiffre: string};
type Monde = {plateau: string; faire: Faire; section: string; miettes: string[]; trace: {l: number; bord?: string}; ombre: number; clair?: boolean; panneau: Panneau; mot: string; billes: [string, string]; signe: {y: number; c: string}};
const MONDES: Monde[] = [
	{plateau: 'ardoise', faire: porcelaine, section: '#e9dfcb', miettes: ['#f8f6ef', '#f8f6ef', '#1f4f9f', '#e9dfcb'], trace: {l: 8}, ombre: 0.62, panneau: {fond: '#f4ecd9', bord: '#1f4f9f', lettre: '#1c2b4a', vif: '#c9302c', tambour: '#1c2b4a', chiffre: '#fff6e0'}, mot: '#ffc83a', billes: ['#e23a2a', '#f2b21c'], signe: {y: SOL + 38, c: '#3a1d06'}},
	{plateau: 'sucre', faire: sucreDorge, section: '#fff4ec', miettes: ['#fffaf4', '#e2263c', '#f0568f', '#3f7fe0'], trace: {l: 13, bord: '#fffdfb'}, ombre: 0.42, panneau: {fond: '#fff8f0', bord: '#e3447c', lettre: '#58203c', vif: '#e3447c', tambour: '#58203c', chiffre: '#fff3f7'}, mot: '#f0407f', billes: ['#2b63d9', '#1fa38a'], signe: {y: SOL + 38, c: '#a8456c'}},
	{plateau: 'pierre', faire: verre, section: '#ffffff', miettes: ['#d4203a', '#f2a21b', '#1c9d58', '#2458d8', '#ffffff'], trace: {l: 7}, ombre: 0.55, clair: true, panneau: {fond: '#1f3d36', bord: '#d8b36a', lettre: '#f9f1dd', vif: '#ffc94d', tambour: '#0e1f1b', chiffre: '#ffe9b8'}, mot: '#c8283f', billes: ['#15171e', '#d4203a'], signe: {y: SOL + 34, c: '#2c1f02'}},
	{plateau: 'givre', faire: glace, section: '#ffe9ee', miettes: ['#ffffff', '#ff7a5a', '#dff0fb', '#ffb347', '#35b9e6'], trace: {l: 12, bord: '#f6fbff'}, ombre: 0.46, clair: true, panneau: {fond: '#f5fafe', bord: '#c4283c', lettre: '#15325e', vif: '#c4283c', tambour: '#15325e', chiffre: '#f5fafe'}, mot: '#ff5a2e', billes: ['#f0441f', '#ffc21f'], signe: {y: SOL + 104, c: '#4d6a88'}},
	{plateau: 'farine', faire: biscuit, section: '#f3d39a', miettes: ['#e5b46c', '#f3d39a', '#c58a43', '#4a2413'], trace: {l: 14, bord: '#fffaf0'}, ombre: 0.45, panneau: {fond: '#4a2a1a', bord: '#edcb92', lettre: '#fff4de', vif: '#ffc04a', tambour: '#24110a', chiffre: '#ffeccb'}, mot: '#e2342a', billes: ['#12a5b8', '#e8364f'], signe: {y: SOL + 62, c: '#431f06'}},
];
/** un monde par tirage ; quand la règle parle de « la blanche », jamais un plateau blanc : on la perdrait de vue */
const mondeDe = (S: {regle: string; graine: number} | null): Monde => MONDES[!S ? 0 : S.regle === 'naissance' ? [0, 2, 3][S.graine % 3] : S.graine % MONDES.length];
const adresse = (n: string) => `objets/bureau-arene_${n}.webp`;

/* ---------- les billes ---------- */
const rayee = (c: string, blanc = '#fffdf6', filet = 0): Peau => { const a = couleur(c), b = couleur(blanc), n = couleur(mele(c, '#0a0a18', 0.45)); return peau(`raye|${c}|${blanc}|${filet}`, 'glacee', (x, y, z) => { const q = Math.abs(z), d = Math.hypot(x - 0.9 * Math.sign(x || 1), y); return q < 0.30 ? (d < 0.30 && q < 0.26 ? a : b) : q < 0.34 + filet ? n : a; }); };
/** le ballon de plage : quand la règle est « elle grossit », on le gonfle à chaque rebond */
const ballon = (): Peau => { const C = ['#e8332c', '#fffdf6', '#ffc21f', '#fffdf6', '#1f7fe0', '#fffdf6'].map(couleur), B = couleur('#fffdf6'), T = couleur('#d9d2c4'); return peau('ballon', 'glacee', (x, y, z) => { const p = Math.hypot(x, y); if (p < 0.17) return p > 0.15 ? T : B; const a = ((Math.atan2(y, x) / DEUX_PI + 1) % 1) * 6, f = a - Math.floor(a), j = Math.min(f, 1 - f) * p; return j < 0.012 ? T : C[Math.floor(a) % 6]; }, 420); };
const blanche = (): Peau => { const b = couleur('#fffef9'), n = couleur('#1d2433'); return peau('blanche', 'glacee', (x, y, z) => (Math.abs(Math.abs(z) - 0.34) < 0.045 || Math.hypot(Math.abs(x) - 0.93, y) < 0.13 ? n : b)); };
const LAQUES = ['#e2342a', '#1f7fe0', '#ffb81f', '#23a35c', '#8c4fd0', '#f0568f', '#12a5b8', '#ef6418'];

/* ---------- les coups et les morceaux ---------- */
/** l'anneau garde la marque de chaque choc : un éclat au bord et des fêlures qui en partent */
const feler = (B: Bague, u: number, H: number, monde: Monde, force: number, n: number) => {
	const g = B.g, e = H / 38, y = H * 0.17, sombre = monde.clair ? 'rgba(255,255,255,.85)' : monde.plateau === 'farine' ? '#8a5122' : monde.plateau === 'ardoise' ? '#6d6455' : '#c9a9a0';
	g.lineCap = 'round'; const m = 2 + Math.round(2 * hasard(n * 3.7)) + (force > 0.7 ? 1 : 0);
	for (let q = 0; q < m; q++) {
		let x = u, v = y, a = Math.PI / 2 + (q - (m - 1) / 2) * 0.72 + (hasard(n * 5.1 + q) - 0.5) * 0.6; const pas = (5 + 5 * hasard(n + q)) * e * (0.7 + 0.6 * force), P: [number, number][] = [[x, v]]; for (let w = 0; w < 3; w++) { a += (hasard(n * 7 + q * 3 + w) - 0.5) * 1.1; x += Math.cos(a) * pas; v += Math.sin(a) * pas; P.push([x, v]); }
		const trait = (c: string, l: number, d: number) => { g.strokeStyle = c; g.lineWidth = l * e; g.beginPath(); P.forEach(([i, j], w) => (w ? g.lineTo(i + d, j + d) : g.moveTo(i + d, j + d))); g.stroke(); }; if (!monde.clair) trait('rgba(255,255,255,.75)', 1.1, 0.9 * e); trait(sombre, 1.25, 0);
	}
	const r = (2.6 + 2.4 * force) * e; g.fillStyle = sombre; rond(g, u, y - 1 * e, r * 1.25, r * 0.95); g.fillStyle = monde.section; rond(g, u + 0.5 * e, y - 0.4 * e, r * 0.95, r * 0.68); const k = g.getTransform().a; relire(B, (u - 40 * e) * k, 80 * e * k);
};
/** un morceau (ou une miette) : d'où il part, sa vitesse, quand il retombe (T), jusqu'où il monte vers nous (H), comment il tourne */
type Vol = {x: number; y: number; vx: number; vy: number; T: number; H: number; w: number; fl: number};
type Morceau = Vol & {c: HTMLCanvasElement; o: HTMLCanvasElement; e: number}; type Miette = Vol & {r: number; c: string};
const G = 1700, voler = (V: Vol, u: number) => { const p = borne(u / V.T); return {x: V.x + V.vx * u, y: V.y + V.vy * u + 0.5 * G * u * u, h: 4 * V.H * p * (1 - p), a: V.w * u, f: Math.cos(Math.PI * V.fl * p)}; };
const lancer = (x: number, y: number, vx: number, vy: number, yr: number, H: number, w: number, fl: number): Vol => { const T = (-vy + Math.sqrt(Math.max(1, vy * vy + 2 * G * (yr - y)))) / G, xr = borne(x + vx * T, 64, 1016); return {x, y, vx: (xr - x) / T, vy, T, H, w, fl}; };
/** le tas grandit à chaque anneau brisé, plus haut au milieu */
const tas = (x: number, n: number, nA: number, v: number) => SOL - 22 - (18 + 118 * ((n + 1) / Math.max(4, nA))) * (1 - 0.42 * ((x - 540) / 540) ** 2) * v;
const eclater = (S: SceneEchappe, k: number, B: Bague, Rd: number, s: number, monde: Monde): {M: Morceau[]; m: Miette[]} => {
	const A = S.anneaux[k], [cx, cy] = S.centre, rot = A.angle0 + A.omega * A.casse!, plein = DEUX_PI - A.ouverture, n = Math.round(borne((plein * Rd) / (4.4 * s), 9, 26)), zS = 1.3, M: Morceau[] = [], m: Miette[] = [], P: number[] = [0]; for (let i = 0; i < n; i++) P.push(P[i] + 0.6 + 0.8 * hasard(k * 41 + i * 7.3));
	const nA = S.anneaux.length;
	for (let i = 0; i < n; i++) {
		const g0 = k * 97 + i * 13, a0 = rot + A.ouverture / 2 + (plein * P[i]) / P[n], a1 = rot + A.ouverture / 2 + (plein * P[i + 1]) / P[n], am = (a0 + a1) / 2, L = Math.ceil(((a1 - a0) * Rd + 2 * s + 12) * zS), x = cx + Math.cos(am) * Rd, y = cy + Math.sin(am) * Rd;
		const E = ecran(L, L), X = L / 2 - Math.cos(am) * Rd * zS, Y = L / 2 - Math.sin(am) * Rd * zS; peindreAnneau(E, B, X, Y, Rd * zS, s * zS, am + Math.PI, DEUX_PI - (a1 - a0), undefined, am + Math.PI - rot);
		const c = toile(L), g = c.getContext('2d')!; g.putImageData(E.im, 0, 0);
		for (const [bout, sens] of [[a0, -1], [a1, 1]] as [number, number][]) {   // la cassure : un bord en dents de scie, et la matière claire qu'on voit dedans
			const Z: [number, number][] = []; for (let q = 0; q <= 6; q++) { const r = (Rd + (q / 3 - 1) * 1.25 * s) * zS, a = bout - sens * (0.05 + 0.42 * hasard(g0 * 3 + q * 5 + sens)) * (s / Rd); Z.push([X + Math.cos(a) * r, Y + Math.sin(a) * r]); }
			const loin = bout + (sens * 2.4 * s) / Rd; g.globalCompositeOperation = 'destination-out'; g.beginPath(); Z.forEach(([p, q], w) => (w ? g.lineTo(p, q) : g.moveTo(p, q))); g.lineTo(X + Math.cos(loin) * (Rd + 1.5 * s) * zS, Y + Math.sin(loin) * (Rd + 1.5 * s) * zS); g.lineTo(X + Math.cos(loin) * (Rd - 1.5 * s) * zS, Y + Math.sin(loin) * (Rd - 1.5 * s) * zS); g.closePath(); g.fill();
			g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round'; for (const [q, w] of [[monde.section, 6.4], [mele(monde.section, '#40200a', monde.clair ? 0.08 : 0.24), 2]] as [string, number][]) { g.strokeStyle = q; g.lineWidth = w * zS * (s / 13); g.beginPath(); Z.forEach(([p, r], v) => (v ? g.lineTo(p, r) : g.moveTo(p, r))); g.stroke(); }
		}
		const o = toile(L), h = o.getContext('2d')!; h.filter = 'blur(5px)'; h.drawImage(c, 0, 0); h.filter = 'none'; h.globalCompositeOperation = 'source-in'; h.fillStyle = 'rgb(20,8,4)'; h.fillRect(0, 0, L, L);
		const v = 150 + 330 * hasard(g0), xf = x + Math.cos(am) * v * 0.8; M.push({...lancer(x, y, Math.cos(am) * v, Math.sin(am) * v * 0.75 - 120 - 200 * hasard(g0 + 4), tas(xf, k, nA, hasard(g0 + 1)), 110 + 230 * hasard(g0 + 2), (hasard(g0 + 3) - 0.5) * 9, Math.floor(hasard(g0 + 5) * 3)), c, o, e: 1 / zS});
	}
	for (let i = 0; i < 34; i++) { const g0 = k * 61 + i * 17, a = rot + A.ouverture / 2 + plein * hasard(g0), v = 100 + 520 * hasard(g0 + 1), x = cx + Math.cos(a) * Rd, y = cy + Math.sin(a) * Rd; m.push({...lancer(x, y, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 160 * hasard(g0 + 2), tas(x, k, nA, hasard(g0 + 3)) + 6, 60 + 260 * hasard(g0 + 4), (hasard(g0 + 5) - 0.5) * 20, 0), r: 1.8 + 3.6 * hasard(g0 + 6) ** 2, c: monde.miettes[Math.floor(hasard(g0 + 7) * monde.miettes.length)]}); }
	return {M, m};
};
const poserMorceau = (g: Pinceau, V: Morceau, u: number, pose_: boolean) => {
	const q = voler(V, Math.min(u, V.T)), k = 1 + q.h / 1500, L = V.c.width * V.e, f = Math.abs(q.f) < 0.2 ? 0.2 : q.f, corps = (c: HTMLCanvasElement, x: number, y: number, e: number, al: number) => { g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(q.a); g.scale(e, e * f); g.drawImage(c, -L / 2, -L / 2, L, L); g.restore(); };
	corps(V.o, q.x + 4 + q.h * 0.24, q.y + 6 + q.h * 0.32, k, pose_ ? 0.55 : 0.5 / (1 + q.h / 90)); corps(V.c, q.x, q.y - q.h * 0.12, k, 1);
};
const esquille = (g: Pinceau, x: number, y: number, r: number, a: number, c: string) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; g.fillStyle = c; g.beginPath(); g.moveTo(x + u, y + v); g.lineTo(x - v * 0.7, y + u * 0.7); g.lineTo(x - u * 0.9, y - v * 0.9); g.lineTo(x + v * 0.55, y - u * 0.55); g.closePath(); g.fill(); };
const poserMiette = (g: Pinceau, V: Miette, u: number) => { const q = voler(V, Math.min(u, V.T)), r = V.r * (1 + q.h / 700); g.fillStyle = `rgba(20,8,4,${(0.34 / (1 + q.h / 34)).toFixed(3)})`; rond(g, q.x + 1.2 + q.h * 0.22, q.y + 1.8 + q.h * 0.3, r * 0.95, r * 0.8); esquille(g, q.x, q.y - q.h * 0.12, r * 1.25, q.a, V.c); };

/* ---------- le panneau suspendu : la question, les trois compteurs à rouleaux, la règle ---------- */
const NOIRE = `800 100px ${BRICOLAGE}`, CH = 62, CL = 37;
const couper = (texte: string): {L: string[]; T: number} => {
	const M = texte.split(/ /).filter(Boolean), apres = (a: string[]) => (/[.,:;!?…]$/.test(a[a.length - 1]) ? 0.8 : 1), w = (a: string[]) => largeurDe(a.join(' '), POLICE_TITRE, 100), une = w(M); if (une * 0.74 <= 860 || M.length < 2) return {L: [M.join(' ')], T: Math.min(88, Math.floor(86000 / une))};
	let b = 1e9, L: string[] = []; let large = 1; for (let i = 1; i < M.length; i++) { const q = Math.max(w(M.slice(0, i)), w(M.slice(i))), n = q * apres(M.slice(0, i)); if (n < b) { b = n; large = q; L = [M.slice(0, i).join(' '), M.slice(i).join(' ')]; } } if (large * 0.58 <= 870 || M.length < 3) return {L, T: Math.min(82, Math.floor(87000 / large))};
	b = 1e9; for (let i = 1; i < M.length - 1; i++) for (let j = i + 1; j < M.length; j++) { const q = Math.max(w(M.slice(0, i)), w(M.slice(i, j)), w(M.slice(j))); if (q < b) { b = q; L = [M.slice(0, i), M.slice(i, j), M.slice(j)].map((x) => x.join(' ')); } } return {L, T: Math.min(58, Math.floor(87000 / b))};
};
type Case = {nom: string; x: number; l: number; n: number}; type Enseigne = {c: HTMLCanvasElement; tambour: HTMLCanvasElement; L: {texte: string; y: number}[]; T: number; cases: Case[]; y: number; regle: {texte: string; y: number; T: number}; bas: number};
const email_ = (g: Pinceau, P: Panneau, x: number, y: number, l: number, h: number, r = 30) => {   // une plaque de tôle émaillée : son ombre, sa tranche, son filet, ses rivets
	g.save(); g.shadowColor = 'rgba(12,6,2,.50)'; g.shadowBlur = 26; g.shadowOffsetX = 12; g.shadowOffsetY = 22; g.fillStyle = mele(P.fond, '#000000', 0.45); rectR(g, x, y + 7, l, h, r); g.fill(); g.restore();
	for (let i = 7; i > 0; i--) { g.fillStyle = mele(P.bord, '#000000', 0.30 + i * 0.035); rectR(g, x, y + i, l, h, r); g.fill(); }
	g.fillStyle = P.bord; rectR(g, x, y, l, h, r); g.fill(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, mele(P.fond, '#ffffff', 0.10)); q.addColorStop(1, mele(P.fond, '#000000', 0.07)); g.fillStyle = q; rectR(g, x + 9, y + 9, l - 18, h - 18, r - 7); g.fill(); g.strokeStyle = mele(P.bord, P.fond, 0.25); g.lineWidth = 2.5; rectR(g, x + 16, y + 16, l - 32, h - 32, r - 12); g.stroke();
	g.save(); rectR(g, x, y, l, h, r); g.clip(); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.62, y); g.lineTo(x + l * 0.40, y + h); g.lineTo(x, y + h); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; rectR(g, x + 1.5, y + 1.5, l - 3, h, r); g.stroke(); g.restore();
};
const rivet = (g: Pinceau, x: number, y: number, r = 7) => { const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, '#fbf6ea'); q.addColorStop(0.45, '#b9ab92'); q.addColorStop(1, '#5f5442'); g.fillStyle = 'rgba(0,0,0,.35)'; rond(g, x + 1.5, y + 2.5, r + 0.5); g.fillStyle = q; rond(g, x, y, r); };
const ENSEIGNES = new Map<string, Enseigne>();
const enseigne = (titre: string, noms: [string, number][], regle: string, P: Panneau, venue: number): Enseigne => {
	const cle = [titre, noms.join(), regle, P.fond, venue].join('|'), deja = ENSEIGNES.get(cle); if (deja) return deja;
	const {L, T} = couper(titre), y0 = 172, pas = T * 1.05, yL = L.map((texte, i) => ({texte, y: y0 + 22 + pas * (i + 0.5)})), finT = y0 + 22 + pas * L.length, yNom = finT + 26, yC = yNom + 18, TR = Math.min(38, Math.floor(3800 * 890 / (100 * largeurDe(regle, BRICOLAGE, 38, 800)))), yR = yC + CH + 38, bas = yR + 41;
	const c = toile(1080, bas + 60), g = c.getContext('2d')!;
	for (const x of [176, 904]) { for (let y = -8; y < y0 + 16; y += 13) { g.fillStyle = 'rgba(12,6,2,.22)'; rond(g, x + 9, y + 9, 7, 9, 0.5); } for (let y = -8; y < y0 + 16; y += 6.5) { g.fillStyle = '#8b6b3e'; rond(g, x, y, 7.4, 4.6, -0.55); g.fillStyle = '#d9bb87'; rond(g, x - 0.8, y - 1, 6.2, 2.9, -0.55); } }   // deux cordes
	email_(g, P, 46, y0, 988, bas - y0); for (const x of [82, 998]) for (const y of [y0 + 36, bas - 36]) rivet(g, x, y); for (const x of [176, 904]) rivet(g, x, y0 + 18, 9);
	const ecrire = (t: string, x: number, y: number, police: string, col: string, al: CanvasTextAlign = 'center') => { g.font = police; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(t, x + 1.5, y + 3); g.fillStyle = col; g.fillText(t, x, y); };
	// la fin de la question (ou son nombre) dans la couleur vive
	yL.forEach(({texte, y}) => { const M = texte.split(' '), W = largeurDe(texte, POLICE_TITRE, T), esp = largeurDe(' ', POLICE_TITRE, T); let x = 540 - W / 2; M.forEach((m) => { const l = largeurDe(m, POLICE_TITRE, T); ecrire(m, x, y + T * 0.03, `400 ${T}px ${POLICE_TITRE}`, /\d/.test(m) || /^(sort|échapp|pass|travers|gross|accél|vite|coinc|évad)/i.test(m.replace(/^[sld]['’]/i, '')) ? P.vif : P.lettre, 'left'); x += l + esp; }); });
	const cases: Case[] = noms.map(([nom, n], i) => ({nom, n, x: [238, 540, 842][i], l: n * CL + 16}));
	for (const k of cases) { ecrire(k.nom, k.x, yNom, `800 28px ${BRICOLAGE}`, P.lettre); g.fillStyle = mele(P.fond, '#000000', 0.30); rectR(g, k.x - k.l / 2 - 5, yC - 5, k.l + 10, CH + 10, 13); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; rectR(g, k.x - k.l / 2 - 4, yC - 2, k.l + 8, CH + 9, 12); g.fill(); g.fillStyle = P.tambour; rectR(g, k.x - k.l / 2, yC, k.l, CH, 9); g.fill(); }
	ecrire(regle, 540, yR, `800 ${TR}px ${BRICOLAGE}`, mele(P.lettre, P.fond, 0.12));
	const tb = toile(CL, CH), h = tb.getContext('2d')!, q = h.createLinearGradient(0, 0, 0, CH); q.addColorStop(0, 'rgba(0,0,0,.72)'); q.addColorStop(0.28, 'rgba(0,0,0,.10)'); q.addColorStop(0.42, 'rgba(255,255,255,.12)'); q.addColorStop(0.72, 'rgba(0,0,0,.12)'); q.addColorStop(1, 'rgba(0,0,0,.72)'); h.fillStyle = q; h.fillRect(0, 0, CL, CH); h.fillStyle = 'rgba(0,0,0,.55)'; h.fillRect(CL - 2, 0, 2, CH); h.fillStyle = 'rgba(255,255,255,.14)'; h.fillRect(0, 0, 1.5, CH);
	const E = {c, tambour: tb, L: yL, T, cases, y: yC, regle: {texte: regle, y: yR, T: TR}, bas}; if (ENSEIGNES.size > 6) ENSEIGNES.clear(); ENSEIGNES.set(cle, E); return E;
};
const CHIFFRES = new Map<string, HTMLCanvasElement>(), signe = (x: string, col: string) => { const k = x + col, d = CHIFFRES.get(k); if (d) return d; const c = toile(CL, CH), g = c.getContext('2d')!; g.font = NOIRE.replace('100px', '52px'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(x, CL / 2, CH / 2 + 3); CHIFFRES.set(k, c); return c; };
/** un compteur à rouleaux : chaque chiffre qui change tourne ; `avant` : ce qu'il montrait, `u` : depuis combien de temps il a changé */
const rouleaux = (g: Pinceau, E: Enseigne, k: Case, val: string, avant: string, u: number, P: Panneau) => {
	const x0 = k.x - k.l / 2 + 8, v = val.padStart(k.n, ' '), w = avant.padStart(k.n, ' '), p = borne(u / 0.17), q = 1 - (1 - p) ** 3;
	for (let i = 0; i < k.n; i++) { const x = Math.round(x0 + i * CL); g.save(); g.beginPath(); g.rect(x, E.y + 3, CL, CH - 6); g.clip(); if (v[i] === w[i] || q >= 1) { if (v[i] !== ' ') g.drawImage(signe(v[i], P.chiffre), x, E.y); } else { const d = Math.round(CH * q); if (w[i] !== ' ') g.drawImage(signe(w[i], P.chiffre), x, E.y - d); if (v[i] !== ' ') g.drawImage(signe(v[i], P.chiffre), x, E.y + CH - d); } g.restore(); g.drawImage(E.tambour, x, E.y); }
};
/** le mot de la fin, en relief ; si la bille s'est évadée, elle revient se poser à la place du point d'exclamation */
type Mot = {c: HTMLCanvasElement; T: number; point: {x: number; y: number; r: number} | null; texte: string}; const MOTS = new Map<string, Mot>();
const motFinal = (texte: string, col: string, point: boolean, venue: number): Mot => {
	const cle = [texte, col, point, venue].join('|'), deja = MOTS.get(cle); if (deja) return deja; const T = Math.min(196, Math.floor(82000 / largeurDe(texte, POLICE_TITRE, 100))), l = Math.ceil(largeurDe(texte, POLICE_TITRE, T)) + 140, h = Math.ceil(T * 1.45) + 100, c = toile(l, h), g = c.getContext('2d', {willReadFrequently: true})!; g.font = `400 ${T}px ${POLICE_TITRE}`; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(texte, 70, h / 2 - 10); let P: Mot['point'] = null;
	if (point && texte.endsWith('!')) { const x0 = Math.floor(70 + largeurDe(texte.slice(0, -1), POLICE_TITRE, T)), d = g.getImageData(x0, 0, l - x0, h).data, n = l - x0, plein = (y: number) => { for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 90) return true; return false; }; let y1 = h - 1; while (y1 > 0 && !plein(y1)) y1--; let y2 = y1; while (y2 > 0 && plein(y2)) y2--; let a = n, b = 0; for (let y = y2 + 1; y <= y1; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 90) { a = Math.min(a, x); b = Math.max(b, x); } if (y1 - y2 < T * 0.5 && y2 > 0) { P = {x: x0 + (a + b) / 2 - l / 2, y: (y1 + y2) / 2 - h / 2, r: Math.max(b - a, y1 - y2) / 2 + 3}; g.clearRect(x0 + a - 3, y2 - 1, b - a + 7, y1 - y2 + 4); } }
	const M = {c: mouler(c, {couleur: col, cote: ombree(col, 0.5), ep: Math.round(T * 0.085), biseau: T * 0.055, ombre: 20}), T, point: P, texte}; MOTS.set(cle, M); return M;
};

/* ---------- la mécanique : tout ce qui se calcule une fois pour toute la vidéo ---------- */
const MARGE = 18, LF = 1080 + 2 * MARGE, HF = 1920 + 2 * MARGE;   // l'image déborde un peu de l'écran : quand le plateau tremble, on ne voit jamais son bord
type Mecanique = {Z: Float32Array; zMax: number; s: number; Rd: number[]; coups: {a: number; u: number; force: number}[]; M: Float32Array; tracees: number[]; brisures: number[]; tempsRebonds: number[]};
const preparer = (S: SceneEchappe, P: Float32Array): Mecanique => {
	const nA = S.anneaux.length, nb = S.nbBalles, n = Math.ceil(S.duree * IPS) + 3, Rmax = S.anneaux[nA - 1].R, ecart = nA > 1 ? (Rmax - S.anneaux[0].R) / (nA - 1) : 60, s = borne(ecart * 0.29, 8.5, 17), Rd = S.anneaux.map((a) => a.R + s - 8);
	const brisures = S.anneaux.map((a) => a.casse).filter((x): x is number => x !== null).sort((a, b) => a - b), tempsRebonds = S.rebonds.map((r) => r[0]);
	// la caméra : tous les anneaux, puis elle plonge sur celui qui est en jeu et recule à chaque anneau brisé
	const cadrage = (k: number) => (S.regle === 'couches' && nA > 3 ? borne(Rmax / S.anneaux[Math.min(nA - 1, k + 2)].R, 1, 1.5) : 1), Z = new Float32Array(n); let z = 1, v = 0;
	for (let j = 0; j < n; j++) { const t = j / IPS, but = t < 0.9 || t >= S.fin ? 1 : cadrage(compter(brisures, t)); if (j) { const w = 9.5, dt = 1 / IPS; for (let q = 0; q < 4; q++) { v += ((but - z) * w * w - 2 * w * v) * (dt / 4); z += v * (dt / 4); } if (Math.abs(but - z) < 0.0018 && Math.abs(v) < 0.02) { z = but; v = 0; } } Z[j] = z; }
	const [cx, cy] = S.centre, coups = S.rebonds.map(([t, i, x, y, vit]) => { const d = Math.hypot(x - cx, y - cy) + (P[(Math.min(S.nbEch - 1, Math.floor(t * S.hz)) * nb + i) * 3 + 2] || S.rayon0) + 5; let a = nA - 1, e = 1e9; S.anneaux.forEach((q, k) => { if (q.casse !== null && q.casse < t - 1e-6) return; const u = Math.abs(q.R - d); if (u < e) { e = u; a = k; } }); const A = S.anneaux[a], rel = (((Math.atan2(y - cy, x - cx) - A.angle0 - A.omega * t) % DEUX_PI) + DEUX_PI) % DEUX_PI; return {a, u: rel * A.R, force: borne((vit || 900) / 1800)}; });
	const M = rouler(nb, S.nbEch, (k, i) => { const o = (k * nb + i) * 3; return [P[o], P[o + 1], P[o + 2]]; }, S.graine % 7);
	return {Z, zMax: Math.max(...Z), s, Rd, coups, M, tracees: S.regle === 'naissance' ? [0] : Array.from({length: Math.min(nb, 3)}, (_, i) => i), brisures, tempsRebonds};
};
type Region = {x: number; y: number; l: number; h: number};
type Chantier = {k: number; C1: HTMLCanvasElement; g1: Pinceau; F: HTMLCanvasElement; gF: Pinceau; zF: number; reg: Region; fond: Uint32Array; E: Ecran; bagues: Bague[]; ecl: ({M: Morceau[]; m: Miette[]} | null)[]; ecrans: Map<string, Ecran>};

export const Echappe: React.FC<{accroche?: string; regleTexte?: string; finTexte?: string; graineVisible?: boolean}> = ({accroche, regleTexte, finTexte, graineVisible = true}) => {
	const S = useDonnees<SceneEchappe>('echappe.json'), B = useOctets('echappe.bin'), f = useCurrentFrame(), t = f / IPS, pret = usePolicesA(), venue = usePolice(POLICE_TITRE), cv = useRef<HTMLCanvasElement>(null), chantier = useRef<Chantier | null>(null);
	const P = useMemo(() => (B ? new Float32Array(B) : null), [B]), monde = useMemo(() => mondeDe(S), [S]), K = useMemo(() => (S && P ? preparer(S, P) : null), [S, P]);
	const la = useImages([adresse(monde.plateau), adresse(`${monde.plateau}_trace`)]), bon = Boolean(S && K && la && pret && venue >= 0), [garde] = useState(() => delayRender('la balle'));
	useEffect(() => { if (bon) requestAnimationFrame(() => continueRender(garde)); }, [bon, garde]);

	const nb = S?.nbBalles || 0, [cx, cy] = S?.centre || [540, 1045], ech = (k: number, i: number): [number, number, number] | null => { const o = (Math.min(S!.nbEch - 1, k) * nb + i) * 3; return Number.isNaN(P![o]) ? null : [P![o], P![o + 1], P![o + 2]]; };
	const lesBilles = useMemo((): Peau[] => {
		if (!S) return []; const deux = monde.billes.map((c) => rayee(c));
		if (S.regle === 'grossit') return [ballon()]; if (S.regle === 'naissance') return Array.from({length: nb}, (_, i) => (i ? rayee(LAQUES[i % 8]) : blanche()));
		return Array.from({length: nb}, (_, i) => deux[i % 2]);
	}, [S, monde, nb]);
	// « elle accélère » : plus elle va vite, plus elle rougit
	const vitesse = (i: number) => (S!.vitesses?.[i] ?? S!.rebonds[i][4] / Math.max(1, S!.vitesse0)), peauDe = (i: number, tt: number): Peau => { if (S!.regle !== 'accelere') return lesBilles[i]; const q = compter(K!.tempsRebonds, tt), fin = Math.max(1.05, vitesse(Math.max(0, S!.rebonds.length - 1))), u = q ? borne((vitesse(q - 1) - 1) / (fin - 1)) : 0, e = Math.round(u * 7) / 7; return rayee(e < 0.5 ? mele('#2b6fe0', '#ffb21f', e * 2) : mele('#ffb21f', '#e8281a', e * 2 - 1)); };

	const neuf = (): Chantier => {
		const C1 = toile(1160, 2062), g1 = C1.getContext('2d', {alpha: false})!, F = toile(LF, HF), gF = F.getContext('2d', {alpha: false, willReadFrequently: true})!; g1.drawImage(imageDe(adresse(monde.plateau))!, 0, 0); g1.setTransform(1, 0, 0, 1, 40, 71);
		if (graineVisible) { const s = `Calculé par la physique · tirage n° ${S!.graine}`; g1.font = `700 25px ${BRICOLAGE}`; g1.textAlign = 'center'; g1.textBaseline = 'middle'; g1.fillStyle = 'rgba(255,255,255,.28)'; g1.fillText(s, 540, monde.signe.y + 1.5); g1.fillStyle = monde.signe.c; g1.fillText(s, 540, monde.signe.y); }
		return {k: -1, C1, g1, F, gF, zF: -1, reg: {x: 0, y: 0, l: 1, h: 1}, fond: new Uint32Array(1), E: ecran(1, 1), bagues: S!.anneaux.map((a, k) => monde.faire(k, a.R, K!.s, 1.25, S!.graine)), ecl: S!.anneaux.map(() => null), ecrans: new Map()};
	};
	const camera = (g: Pinceau, z: number, dx = 0, dy = 0) => g.setTransform(z, 0, 0, z, cx - cx * z + dx, cy - cy * z + dy);
	const region = (z: number): Region => { const q = z > 1.0005 ? K!.zMax : 1, R = (S!.anneaux[S!.anneaux.length - 1].R + 46) * q, x = Math.max(0, Math.floor(MARGE + cx - R)), y = Math.max(MARGE + 520, Math.floor(MARGE + cy - R)); return {x, y, l: Math.min(LF, Math.ceil(MARGE + cx + R)) - x, h: Math.min(HF, Math.ceil(MARGE + cy + R)) - y}; };
	/** le chemin parcouru entre deux images : la craie qui se dépose, ou la poudre que la bille repousse */
	const tracer = (g: Pinceau, j: number, motifs: CanvasPattern[]): [number, number, number, number] | null => {
		let b: [number, number, number, number] | null = null; const r0 = ech(Math.max(0, 2 * j), 0)?.[2] ?? S!.rayon0, w = monde.trace.l * Math.min(1.7, Math.sqrt(Math.max(1, r0 / S!.rayon0))), R = S!.anneaux[S!.anneaux.length - 1].R;
		for (const i of K!.tracees) {
			const L = [2 * j - 2, 2 * j - 1, 2 * j].map((q) => (q < 0 || q / 60 < S!.naissances[i] ? null : ech(q, i))).filter((q): q is [number, number, number] => q !== null && Math.hypot(q[0] - cx, q[1] - cy) < R); if (L.length < 2) continue;
			const avant: [number, number, number][] = []; let pres = 0; if (monde.trace.bord) for (let q = 2 * j - 3, d = 0, p = L[0]; q >= 0 && q / 60 >= S!.naissances[i] && d < 2.2 * (w + 6); q--) { const e = ech(q, i); if (!e || Math.hypot(e[0] - cx, e[1] - cy) >= R) break; d += Math.hypot(e[0] - p[0], e[1] - p[1]); avant.unshift(e); p = e; if (d < w + 6) pres++; }
			const chemin = (P: [number, number, number][], d: number) => { g.beginPath(); P.forEach(([x, y], q) => (q ? g.lineTo(x + d, y + d * 1.25) : g.moveTo(x + d, y + d * 1.25))); g.stroke(); }, long = [...avant, ...L], sombre = long.slice(Math.max(0, avant.length - pres - 1)); g.lineCap = 'round'; g.lineJoin = 'round';
			if (monde.trace.bord) { g.strokeStyle = monde.trace.bord; g.lineWidth = w + 7; chemin(L, 0.9); g.strokeStyle = motifs[1]; g.lineWidth = w + 1.6; chemin(sombre, -0.9); } g.strokeStyle = motifs[0]; g.lineWidth = w; chemin(long, monde.trace.bord ? 0.5 : 0);
			for (const [x, y] of long) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y];
		}
		return b && [b[0] - w - 8, b[1] - w - 8, b[2] + w + 8, b[3] + w + 8];
	};
	const avancer = (C: Chantier, k: number) => {
		const net = imageDe(adresse(`${monde.plateau}_trace`))!, motif = (g: Pinceau, im: CanvasImageSource) => { const p = g.createPattern(im, 'no-repeat')!; p.setTransform(new DOMMatrix().translate(-40, -71)); return p; }; const sombre = monde.trace.bord ? FONCES.get(monde.plateau) || (() => { const c = toile(1160, 2062), g = c.getContext('2d')!; g.drawImage(net, 0, 0); g.fillStyle = 'rgba(30,8,0,.34)'; g.fillRect(0, 0, 1160, 2062); FONCES.set(monde.plateau, c); return c; })() : net;
		const m1 = [motif(C.g1, net), motif(C.g1, sombre)], mF = [motif(C.gF, net), motif(C.gF, sombre)];
		const relireFond = (b: [number, number, number, number], z: number) => { const R = C.reg, x0 = Math.max(R.x, Math.floor(MARGE + cx + (b[0] - cx) * z) - 1), y0 = Math.max(R.y, Math.floor(MARGE + cy + (b[1] - cy) * z) - 1), x1 = Math.min(R.x + R.l, Math.ceil(MARGE + cx + (b[2] - cx) * z) + 1), y1 = Math.min(R.y + R.h, Math.ceil(MARGE + cy + (b[3] - cy) * z) + 1); if (x1 <= x0 || y1 <= y0) return; const l = x1 - x0, d = new Uint32Array(C.gF.getImageData(x0, y0, l, y1 - y0).data.buffer); for (let y = y0; y < y1; y++) C.fond.set(d.subarray((y - y0) * l, (y - y0 + 1) * l), (y - R.y) * R.l + x0 - R.x); };
		for (let j = C.k + 1; j <= k; j++) {
			const t0 = (j - 1) / IPS, t1 = j / IPS, z = K!.Z[Math.min(j, K!.Z.length - 1)], suite = C.zF === z; const zones: [number, number, number, number][] = [];
			for (let i = compter(K!.tempsRebonds, t0); i < S!.rebonds.length && S!.rebonds[i][0] <= t1; i++) { const c = K!.coups[i]; if (nb > 6 && S!.rebonds[i][1] > 0) continue; feler(C.bagues[c.a], c.u, Math.PI * K!.s, monde, c.force * (S!.anneaux.length > 1 ? 1 : 0.6), i); }
			S!.anneaux.forEach((a, q) => { if (a.casse !== null && a.casse <= t1 && !C.ecl[q]) C.ecl[q] = eclater(S!, q, C.bagues[q], K!.Rd[q], K!.s, monde); });
			const peindreSur = (g: Pinceau, motifs: CanvasPattern[], noter: boolean) => {
				const b = j ? tracer(g, j, motifs) : null; if (b && noter) zones.push(b);
				C.ecl.forEach((e, q) => { if (!e) return; const c = S!.anneaux[q].casse!; for (const v of e.m) if (c + v.T > t0 && c + v.T <= t1) { poserMiette(g, v, v.T); if (noter) { const p = voler(v, v.T); zones.push([p.x - 9, p.y - 9, p.x + 12, p.y + 12]); } } for (const v of e.M) if (c + v.T > t0 && c + v.T <= t1) { poserMorceau(g, v, v.T, true); if (noter) { const p = voler(v, v.T), r = v.c.width * v.e * 0.75; zones.push([p.x - r, p.y - r, p.x + r + 6, p.y + r + 8]); } } });
			};
			peindreSur(C.g1, m1, true);
			if (suite) { C.gF.setTransform(z, 0, 0, z, MARGE + cx - cx * z, MARGE + cy - cy * z); peindreSur(C.gF, mF, false); for (const q of zones) relireFond(q, z); }
			else if (j === k || K!.Z[Math.min(j + 1, K!.Z.length - 1)] === z) {
				const g = C.gF; if (z === 1) { g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(C.C1, 40 - MARGE, 71 - MARGE, LF, HF, 0, 0, LF, HF); } else { g.setTransform(z, 0, 0, z, MARGE + cx - cx * z, MARGE + cy - cy * z); g.imageSmoothingEnabled = true; g.drawImage(C.C1, -40, -71); }
				const R = region(z), cle = `${R.l}x${R.h}`; C.reg = R; C.fond = new Uint32Array(g.getImageData(R.x, R.y, R.l, R.h).data.buffer); C.E = C.ecrans.get(cle) || ecran(R.l, R.h); C.ecrans.set(cle, C.E); C.zF = K!.Z[Math.min(j + 1, K!.Z.length - 1)] === z ? z : -1;
			}
			C.k = j;
		}
	};

	/* ---------- l'image ---------- */
	const fini = Boolean(S && t >= S.fin), tFin = S ? t - S.fin : 0, gagne = S?.issue === 'evadee', titre = typo(accroche || S?.accroche || ''), regle = typo(regleTexte || S?.regleTexte || ''), fin = typo(finTexte || (gagne ? 'Évadée !' : 'Coincée !'));
	const val = (tt: number): [string, string, string] => {
		const q = Math.min(tt, S!.fin), n = compter(K!.tempsRebonds, Math.min(tt, S!.fin + 0.01)), un = (x: number) => '×' + x.toLocaleString('fr-FR', {maximumFractionDigits: 1, minimumFractionDigits: 1}); let d = '1';
		if (S!.regle === 'couches') d = String(S!.anneaux.filter((a) => a.casse === null || a.casse > tt).length); else if (S!.regle === 'naissance') d = String(S!.naissances.filter((x) => x <= q).length); else if (S!.regle === 'grossit') d = un((ech(Math.round(q * S!.hz), 0)?.[2] ?? S!.rayon0) / S!.rayon0); else d = un(n ? vitesse(n - 1) : 1);
		return [String(n), d, `${Math.floor(q / 60)}:${String(Math.floor(q % 60)).padStart(2, '0')}`];
	};
	const V = S && K ? val(t) : (['0', '1', '0:00'] as [string, string, string]), nom2 = S ? {couches: 'Anneaux', naissance: 'Balles', grossit: 'Taille', accelere: 'Vitesse'}[S.regle] : '';
	const Vf = S && K ? val(S.fin) : V, Ens = bon ? enseigne(titre, [['Rebonds', Math.max(2, Vf[0].length)], [nom2, Math.max(2, Vf[1].length, S!.regle === 'couches' ? String(S!.anneaux.length).length : 0)], ['Temps', Math.max(4, Vf[2].length)]], regle, monde.panneau, venue) : null;
	const bris = K ? compter(K.brisures, t) : 0, tB = bris ? K!.brisures[bris - 1] : -9, balance = t - tB < 2.4 ? 0.010 * Math.exp(-(t - tB) * 2.1) * Math.sin((t - tB) * 8.5) : 0, choc = Math.exp(-(t - tB) * 7), ox = choc > 0.03 ? Math.round(Math.sin(t * 71) * 12 * choc) : 0, oy = choc > 0.03 ? Math.round(Math.cos(t * 59) * 10 * choc) : 0;
	const kMot = fini ? ressort(t, S!.fin + 0.18, 190, 12) : 0, yMot = 985, tPose = 1.02, resultat = S ? `${Vf[0]} rebond${Number(Vf[0].replace(/\D/g, '')) > 1 ? 's' : ''} · ${Math.floor(S.fin)} secondes` : '';
	const billeA = (g: Pinceau, p: Peau, x: number, y: number, r: number, o: number, M = K!.M) => { const n = Math.ceil(2 * r + 6), c = toile(n), E = ecran(n, n); peindreBille(E, p, n / 2 + (x % 1), n / 2 + (y % 1), r, M, o, true); c.getContext('2d')!.putImageData(E.im, 0, 0); g.save(); g.fillStyle = 'rgba(20,8,4,.30)'; rond(g, x + r * 0.42, y + r * 0.55, r * 1.02); g.restore(); g.drawImage(c, Math.floor(x) - n / 2, Math.floor(y) - n / 2); };
	const dessin = (g: Pinceau) => {
		let C = chantier.current; if (!C || C.k > f) C = chantier.current = neuf(); avancer(C, f);
		const z = K!.Z[Math.min(f, K!.Z.length - 1)], R = C.reg, E = C.E, X = (x: number) => MARGE + cx + (x - cx) * z - R.x, Y = (y: number) => MARGE + cy + (y - cy) * z - R.y, s = K!.s * z, kE = Math.min(S!.nbEch - 1, 2 * f);
		g.imageSmoothingEnabled = true; g.drawImage(C.F, ox - MARGE, oy - MARGE); E.px.set(C.fond);
		// les anneaux encore entiers : celui qu'on vient de toucher recule d'un rien et revient
		const n0 = compter(K!.tempsRebonds, t), vifs = S!.anneaux.map((a, k) => ({a, k, dx: 0, dy: 0})).filter(({a}) => a.casse === null || a.casse > t); for (let i = n0 - 1; i >= 0 && t - S!.rebonds[i][0] < 0.4; i--) { const v = vifs.find((q) => q.k === K!.coups[i].a); if (!v) continue; const [tr, , x, y] = S!.rebonds[i], d = Math.hypot(x - cx, y - cy) || 1, e = 3.4 * Math.exp(-(t - tr) * 11) * Math.cos((t - tr) * 52); v.dx += ((x - cx) / d) * e; v.dy += ((y - cy) / d) * e; }
		const rot = (a: Anneau) => a.angle0 + a.omega * t; for (const {a, k, dx, dy} of vifs) { const T = C.bagues[k].teinte; ombreAnneau(E, X(cx + dx) + s * 0.62 + 2 * z, Y(cy + dy) + s * 0.82 + 3 * z, K!.Rd[k] * z, s, rot(a), a.ouverture, 6 * z, monde.ombre, T); }   // l'ombre d'un verre de couleur est colorée, jamais plus claire que la pierre
		const visibles = Array.from({length: nb}, (_, i) => i).filter((i) => S!.naissances[i] <= t).map((i) => ({i, q: ech(kE, i)})).filter((v): v is {i: number; q: [number, number, number]} => v.q !== null && v.q[0] > -300 && v.q[0] < 1380 && v.q[1] > -300 && v.q[1] < 2220), dans = (q: [number, number, number]) => { const r = q[2] * z + 2; return X(q[0]) - r > 0 && X(q[0]) + r < R.l && Y(q[1]) - r > 0 && Y(q[1]) + r < R.h; };
		for (const {q} of visibles) ombreBoule(E, X(q[0]) + q[2] * z * 0.44, Y(q[1]) + q[2] * z * 0.56, q[2] * z, 0.55);
		for (const {a, k, dx, dy} of vifs) peindreAnneau(E, C.bagues[k], X(cx + dx), Y(cy + dy), K!.Rd[k] * z, s, rot(a), a.ouverture, C.fond);
		for (const {i, q} of [...visibles].reverse()) if (dans(q)) peindreBille(E, peauDe(i, t), X(q[0]), Y(q[1]), q[2] * z, K!.M, (kE * nb + i) * 9);
		g.putImageData(E.im, R.x + ox - MARGE, R.y + oy - MARGE);
		for (const {i, q} of visibles) if (!dans(q)) billeA(g, peauDe(i, t), cx + (q[0] - cx) * z + ox, cy + (q[1] - cy) * z + oy, q[2] * z, (kE * nb + i) * 9);
		// ce qui vole : les miettes de chaque choc, puis les morceaux des anneaux brisés
		camera(g, z, ox, oy); for (let i = n0 - 1; i >= 0 && t - S!.rebonds[i][0] < 0.75; i--) { if (nb > 6 && i % 4) continue; const [tr, , x, y] = S!.rebonds[i], u = t - tr, d = Math.hypot(x - cx, y - cy) || 1; for (let m = 0; m < 3; m++) { const g0 = i * 7 + m, a = Math.atan2(cy - y, cx - x) + (hasard(g0) - 0.5) * 2.2, v = 90 + 210 * hasard(g0 + 1), r = (1.2 + 1.9 * hasard(g0 + 2)) * (1 - borne((u - 0.5) / 0.25)); const px = x + ((x - cx) / d) * 14 + Math.cos(a) * v * u, py = y + ((y - cy) / d) * 14 + Math.sin(a) * v * u + 0.5 * G * 0.6 * u * u; esquille(g, px, py, r * 1.35, g0 + u * 9, monde.miettes[(i + m) % monde.miettes.length]); } }
		C.ecl.forEach((e, k) => { if (!e) return; const u = t - S!.anneaux[k].casse!; if (u > 2.4) return; for (const v of e.m) if (u < v.T) poserMiette(g, v, u); for (const v of e.M) if (u < v.T) poserMorceau(g, v, u, false); });
		g.setTransform(1, 0, 0, 1, 0, 0);
		// le mot de la fin
		if (fini && kMot > 0.01) {
			const M = motFinal(fin, monde.mot, gagne, venue), e = kMot; g.save(); g.translate(540, yMot); g.rotate(-0.035); g.scale(e, e); g.drawImage(M.c, -M.c.width / 2, -M.c.height / 2);
			g.restore(); if (M.point) { const u = tFin - tPose, a = -0.035, px = 540 + M.point.x * Math.cos(a) - M.point.y * Math.sin(a), py = yMot + M.point.x * Math.sin(a) + M.point.y * Math.cos(a), dy = u < 0 ? -0.5 * 5200 * u * u : -90 * Math.exp(-u * 5) * Math.abs(Math.sin(u * 9)); if (py + dy > -60) billeA(g, peauDe(S!.evasions[0]?.[1] ?? 0, S!.fin), px, py + dy, M.point.r, (kE * nb + (S!.evasions[0]?.[1] ?? 0)) * 9); }
			const kR = borne((tFin - 0.55) / 0.22); if (kR > 0) { const c = plaque(resultat, monde.panneau, venue), q = 1 - (1 - kR) ** 3; g.globalAlpha = kR; g.drawImage(c.c, Math.round(540 - c.c.width / 2), Math.round(yMot + 128 + 46 * (1 - q))); g.globalAlpha = 1; }
			if (!gagne) for (const {i, q} of visibles) billeA(g, peauDe(i, t), q[0], q[1], q[2], (kE * nb + i) * 9);   // coincée : elle continue de rebondir, par-dessus le mot, on ne la perd jamais de vue
		}
		// le panneau
		if (Ens) { g.save(); if (Math.abs(balance) > 0.0003) { g.translate(540, -300); g.rotate(balance); g.translate(-540, 300); } g.drawImage(Ens.c, 0, 0); Ens.cases.forEach((k, i) => { let u = 9, avant = V[i]; for (let q = 1; q <= 6; q++) { const w = val(Math.max(0, t - q / IPS))[i]; if (w !== V[i]) { avant = w; u = (q - 0.5) / IPS; break; } } rouleaux(g, Ens, k, V[i], avant, u, monde.panneau); }); g.restore(); }
	};
	useLayoutEffect(() => { const c = cv.current; if (!c || !bon) return; const g = c.getContext('2d', {alpha: false})!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; dessin(g); });
	const plq = bon && fini && tFin > 0.6 ? plaque(resultat, monde.panneau, venue) : null, Mf = bon && fini && tFin > 0.3 ? motFinal(fin, monde.mot, gagne, venue) : null;
	return (
		<AbsoluteFill style={{background: '#1a1410'}}>
			<canvas ref={cv} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />
			{Ens && <>
				{Ens.L.map((l, i) => <Mots key={i} x={540} y={l.y} texte={l.texte} police={POLICE_TITRE} taille={Ens.T} pas={1} />)}
				{Ens.cases.map((k, i) => <React.Fragment key={i}><Mots x={k.x} y={Ens.y - 18} texte={k.nom} police={BRICOLAGE} taille={28} graisse={800} pas={1} /><Mots x={k.x} y={Ens.y + CH / 2} texte={V[i]} police={BRICOLAGE} taille={52} graisse={800} pas={1} /></React.Fragment>)}
				<Mots x={540} y={Ens.regle.y} texte={regle} police={BRICOLAGE} taille={Ens.regle.T} graisse={800} pas={1} />
			</>}
			{Mf && <Mots x={540} y={yMot} texte={fin} police={POLICE_TITRE} taille={Mf.T} pas={1} angle={-2} />}
			{plq && <Mots x={540} y={yMot + 128 + plq.y} texte={resultat} police={BRICOLAGE} taille={44} graisse={800} pas={1} />}
		</AbsoluteFill>
	);
};
const FONCES = new Map<string, HTMLCanvasElement>(), PLAQUES = new Map<string, {c: HTMLCanvasElement; y: number}>();
/** la petite plaque du résultat */
const plaque = (texte: string, P: Panneau, venue: number) => { const k = texte + P.fond + venue, d = PLAQUES.get(k); if (d) return d; const l = Math.ceil(largeurDe(texte, BRICOLAGE, 44, 800)) + 84, c = toile(l + 80, 160), g = c.getContext('2d')!; email_(g, P, 40, 16, l, 92, 24); g.font = `800 44px ${BRICOLAGE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(texte, c.width / 2 + 1.5, 67); g.fillStyle = P.lettre; g.fillText(texte, c.width / 2, 64); const R = {c, y: 62}; PLAQUES.set(k, R); return R; };
/** ce que les essais de Clap vérifient sans dessiner */
export const mecaniqueEchappe = {preparer, eclater, voler, mondeDe, MONDES, SOL};
