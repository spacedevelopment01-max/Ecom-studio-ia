// Ce qui se plante sur la vraie Terre (../terre.tsx) : les plaques émaillées, les panneaux, les choses découpées dans de la résine, les tiges d'acier, les
// mâts et leurs drapeaux, les enseignes suspendues. Chaque objet est peint une fois, puis seulement déplacé. Servi par « De chaque pays » (voyage.tsx)
// et « Et si c'était chez toi ? » (cheztoi.tsx).
import React from 'react';
import {doux, mele} from '../vie';
import {vis} from '../metal';
import {Mots} from '../toile';
import {BRICOLAGE} from './trait';

const RAD = Math.PI / 180;
export const toile = (l: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); return c; };
export type Pinceau = CanvasRenderingContext2D;
export type LigneSat = [string, string] | [string, string][];
export const morceaux = (l: LigneSat) => (Array.isArray(l[0]) ? l : [l]) as [string, string][];
export const police = (g: Pinceau, taille: number) => { g.font = `800 ${taille}px ${BRICOLAGE}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; };
export type Email = {c: HTMLCanvasElement; l: number; h: number; m: number; taille: number; textes: {texte: string; y: number}[]};
const EMAUX = new Map<string, Email>();
/** une plaque émaillée, comme celles des rues : une tôle épaisse, une laque brillante, un liseré blanc, des vis ; ses lettres sont peintes en relief.
 *  `cadre` = un panneau de route : le bord d'une autre couleur, et des lettres peintes à plat */
export const email = (lignes: LigneSat[], {taille: T0 = 60, fond, large = 930, vis: V = true, marge = [40, 20], cadre}: {taille?: number; fond: string; large?: number; vis?: boolean; marge?: [number, number]; cadre?: string}): Email => {
	const cle = JSON.stringify([lignes, T0, fond, large, V, marge, cadre]), deja = EMAUX.get(cle); if (deja) return deja;
	const L = lignes.map(morceaux), r = toile(2, 2).getContext('2d')!, mesure = (t: number) => { police(r, t); return L.map((w) => w.map((x, i) => r.measureText((i ? ' ' : '') + x[0]).width)); };
	const T = Math.min(T0, Math.floor((T0 * (large - 2 * marge[0])) / Math.max(...mesure(T0).map((w) => w.reduce((a, b) => a + b, 0))))), W = mesure(T), lt = Math.max(...W.map((w) => w.reduce((a, b) => a + b, 0))), pas = T * 1.06, bord = cadre ? 16 : 9, encre = (i: number) => { police(r, T); const q = r.measureText(L[i].map((x) => x[0]).join(' ')); return [q.actualBoundingBoxAscent, q.actualBoundingBoxDescent]; },
		dessus = Math.max(0, Math.ceil(encre(0)[0] + bord + 5 - T * 0.83 - marge[1])), dessous = Math.max(0, Math.ceil(encre(L.length - 1)[1] + bord + 4 - T * 0.23 - marge[1])),   // un « Î » ou un « Ç » ne touche jamais le bord
		l = Math.ceil(lt + 2 * marge[0]), h = Math.ceil(pas * L.length + 2 * marge[1]) + dessus + dessous, m = 34, R = Math.min(30, h * 0.2);
	const c = toile(l + 2 * m, h + 2 * m), g = c.getContext('2d')!, boite = (d: number, x = 0, y = 0) => { g.beginPath(); g.roundRect(m + d + x, m + d + y, l - 2 * d, h - 2 * d, Math.max(2, R - d * 0.7)); };
	g.shadowColor = 'rgba(2,6,20,.5)'; g.shadowBlur = 16; g.shadowOffsetX = 7; g.shadowOffsetY = 15; g.fillStyle = '#8f99aa'; boite(0, 0, 8); g.fill(); g.shadowColor = 'transparent';
	for (let i = 8; i > 0; i--) { g.fillStyle = i > 6 ? '#77818f' : '#a9b2c0'; boite(0, 0, i); g.fill(); }
	let q = g.createLinearGradient(0, m, 0, m + h); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#e3e8ee'); g.fillStyle = q; boite(0); g.fill(); if (cadre) { g.fillStyle = cadre; boite(4); g.fill(); }
	q = g.createLinearGradient(0, m, 0, m + h); q.addColorStop(0, mele(fond, '#ffffff', 0.13)); q.addColorStop(0.55, fond); q.addColorStop(1, mele(fond, '#000000', cadre ? 0.08 : 0.2)); g.fillStyle = q; boite(bord); g.fill();
	g.save(); boite(9); g.clip(); g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(m, m); g.lineTo(m + l, m); g.lineTo(m + l, m + h * 0.30); g.quadraticCurveTo(m + l * 0.5, m + h * 0.52, m, m + h * 0.42); g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.28)'; if (!cadre) { boite(8, 0, 2); g.stroke(); } g.restore();
	if (V && marge[0] > 34) for (const x of [m + 27, m + l - 27]) for (const y of h > 120 ? [m + 27, m + h - 27] : [m + h / 2]) vis(g, x, y, 7.5, 'argent', 0.5 + x * 0.01 + y * 0.02);
	const textes = L.map((w, i) => { const y = m + dessus + marge[1] + pas * i + T * 0.83, tl = W[i].reduce((a, b) => a + b, 0); let x = m + (l - tl) / 2; police(g, T); w.forEach(([texte, couleur], j) => { const s = (j ? ' ' : '') + texte; if (!cadre) { g.fillStyle = 'rgba(0,0,0,.30)'; g.fillText(s, x + 3, y + 6); g.fillStyle = mele(couleur, '#0a1030', 0.42); for (let z = 3; z > 0; z--) g.fillText(s, x, y + z); } g.fillStyle = couleur; g.fillText(s, x, y); x += W[i][j]; }); return {texte: w.map((z) => z[0]).join(' '), y: dessus + marge[1] + pas * (i + 0.5) - h / 2}; });
	const E = {c, l, h, m, taille: T, textes}; EMAUX.set(cle, E); return E;
};
/** un texte en 1, 2 ou 3 lignes égales : autant qu'il en faut pour tenir dans `large` à la taille voulue */
export const enLignes = (texte: string, taille: number, large: number, plus = 3, tirets = false): string[] => {
	const M = (tirets ? texte.match(/[^\s-]+(?:-|\s*)/g) : texte.match(/\S+\s*/g)) || [texte], r = toile(2, 2).getContext('2d')!; police(r, taille); const long = (x: string) => r.measureText(x.trim()).width; let mieux = [texte];
	const couper = (i: number, n: number): string[] => { if (n === 1) return [M.slice(i).join('').trim()]; let b: string[] = [], d = 1e9; for (let j = i + 1; j <= M.length - n + 1; j++) { const L = [M.slice(i, j).join('').trim(), ...couper(j, n - 1)], q = Math.max(...L.map(long)); if (q < d) { d = q; b = L; } } return b; };
	for (let n = 1; n <= Math.min(plus, M.length); n++) { mieux = couper(0, n); if (Math.max(...mieux.map(long)) <= large) break; } return mieux;
};
export const lireCouleur = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#e8314a');

export type Figurine = {c: HTMLCanvasElement; o: HTMLCanvasElement; l: number; h: number; m: number; L: number; titre?: {y: number; E: Email}};
const FIGURINES = new Map<string, Figurine>();
/** l'autocollant devient un vrai panneau découpé : une tranche blanche, comme un panneau de résine, une ombre portée ; la photo ou le logo n'est jamais retouché */
export const figurine = (nom: string, im: HTMLImageElement, large: number, titre?: string, place = large * 1.25): Figurine => {
	const cle = `${nom}|${large}|${titre || ''}|${place}`, deja = FIGURINES.get(cle); if (deja) return deja;
	const E = titre ? email(enLignes(titre, 40, place - 44).map((x) => [x, '#ffffff'] as [string, string]), {taille: 40, fond: '#15233f', vis: false, marge: [20, 9], large: place}) : null, dessous = E ? E.h - 18 : 0;
	const k = Math.min(large / im.naturalWidth, (large * 0.8 - dessous * 0.7) / im.naturalHeight), l = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), m = 26, ep = Math.round(6 + large * 0.016), a = toile(l, h), ga = a.getContext('2d', {willReadFrequently: true})!; ga.imageSmoothingQuality = 'high'; ga.drawImage(im, 0, 0, l, h);
	const I = ga.getImageData(0, 0, l, h), D = I.data; for (let i = 3; i < D.length; i += 4) D[i] = Math.min(D[i], Math.max(0, (D[i] - 150) * 3.4)); ga.putImageData(I, 0, 0);   // sans la petite ombre de l'autocollant : la vraie la remplace
	const teinte = (couleur: string) => { const c = toile(l, h), g = c.getContext('2d')!; g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = couleur; g.fillRect(0, 0, l, h); return c; };
	const L = Math.max(l, E ? E.l : 0), c = toile(L + 2 * m, h + 2 * m + dessous), g = c.getContext('2d')!, x = m + (L - l) / 2, tranche = teinte('#e6ebf1'), sombre = teinte('#8e9aa8'), noir = teinte('#040a1c');
	g.save(); g.filter = 'blur(7px)'; g.globalAlpha = 0.34; g.drawImage(noir, x + ep + 5, m + ep + 9); g.restore();
	for (let i = ep; i > 0; i--) g.drawImage(i === ep || i === Math.round(ep / 2) ? sombre : tranche, x + i * 0.55, m + i); g.drawImage(a, x, m);
	if (E) g.drawImage(E.c, c.width / 2 - E.c.width / 2, m + h - 18 - E.m);
	const o = toile(l / 6 + 12, h / 6 + 12), go = o.getContext('2d')!; go.filter = 'blur(2.6px)'; go.drawImage(noir, 6, 6, l / 6, h / 6);
	const F: Figurine = {c, o, l, h, m, L, titre: E ? {y: h / 2 - 18 + E.h / 2, E} : undefined}; FIGURINES.set(cle, F); return F;
};
const ACIER: [string, number, number][] = [['rgba(3,8,22,.55)', 13, 1.5], ['#59636f', 9.5, 0], ['#c3ccd6', 6, -0.8], ['#ffffff', 1.9, -1.9]];
/** une tige d'acier, du sol à la chose ; elle plie quand la chose se balance */
export const tige = (g: Pinceau, x0: number, y0: number, x: number, y: number, e: number, pli: number) => {
	const mx = (x0 + x) / 2 + pli, my = (y0 + y) / 2; g.lineCap = 'round';
	for (const [couleur, l, d] of ACIER) { g.strokeStyle = couleur; g.lineWidth = l * e; g.beginPath(); g.moveTo(x0 + d * e, y0); g.quadraticCurveTo(mx + d * e, my, x + d * e, y); g.stroke(); }
};
const OMBRES = new Map<string, HTMLCanvasElement>();
export const ombreDe = (cle: string, im: CanvasImageSource, l: number, h: number, sx = 0, sy = 0, sl = l, sh = h) => { let o = OMBRES.get(cle); if (!o) { const p = 4, L = Math.round(l / p), H = Math.round(h / p); o = toile(L + 12, H + 12); const g = o.getContext('2d')!; g.filter = 'blur(2.2px)'; g.drawImage(im, sx, sy, sl, sh, 6, 6, L, H); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#020a1e'; g.fillRect(0, 0, L + 12, H + 12); OMBRES.set(cle, o); } return o; };
/** un pays trop petit pour porter son drapeau : il flotte au bout d'un mât planté dessus, et se hisse au mot qui nomme le pays (`monte` de 0 à 1) */
export const mat = (g: Pinceau, im: HTMLImageElement, x: number, y: number, e: number, t: number, monte: number) => {
	const H = 330 * e, l = 220 * e, h = 158 * e, n = Math.max(8, Math.round(30 * Math.min(1, e * 1.6))), haut = y - H + 10 * e + (1 - monte) * (H - h - 24 * e), pas = l / n;
	g.save(); g.transform(1, 0, -0.5, -0.36, x, y); g.globalAlpha = 0.24; g.fillStyle = g.strokeStyle = '#020a1e'; g.lineWidth = 9 * e; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -H); g.stroke(); g.fillRect(0, haut - y, l * 0.95, h); g.restore();
	g.fillStyle = 'rgba(4,8,20,.5)'; g.beginPath(); g.ellipse(x + 4 * e, y + 2 * e, 19 * e, 8 * e, 0, 0, 7); g.fill(); tige(g, x, y, x, y - H, 1.25 * e, 0);
	for (let i = 0; i < n; i++) { const u = i / n, a = t * 5.4 - u * 5.6, dy = Math.sin(a) * 10 * e * Math.sqrt(u), c = Math.cos(a) * Math.min(1, u * 3); g.drawImage(im, u * im.naturalWidth, 0, im.naturalWidth / n, im.naturalHeight, x + 4 * e + i * pas, haut + dy + u * 7 * e, pas + 0.7, h); g.fillStyle = c > 0 ? `rgba(6,10,30,${0.26 * c})` : `rgba(255,255,255,${-0.2 * c})`; g.fillRect(x + 4 * e + i * pas, haut + dy + u * 7 * e, pas + 0.7, h); }
	const b = 11 * e, q = g.createRadialGradient(x - b * 0.35, y - H - b * 0.5, b * 0.1, x, y - H, b * 1.1); q.addColorStop(0, '#fff6cf'); q.addColorStop(0.4, '#f0bf45'); q.addColorStop(1, '#8a5c12'); g.fillStyle = q; g.beginPath(); g.arc(x, y - H, b, 0, 7); g.fill();
};
// les nuages autour d'un pays : [ouest-est, nord-sud (en points autour de son milieu), image, largeur]
export const NUAGES: [number, number, number, number][] = [[-468, -330, 0, 270], [452, 20, 1, 220], [-476, 300, 2, 260], [420, 400, 3, 190], [330, -640, 2, 300], [-150, -760, 1, 250]];

/** une enseigne émaillée suspendue à deux câbles : elle tombe en place à `a`, se balance, remonte à `fin` ; rend sa place à l'instant t, ou null */
export type Pendue = {e: Email; y: number; dy: number; an: number};
export const pendre = (t: number, e: Email, y: number, a = -9, fin = 1e9): Pendue | null => {
	const u = t - a, part = doux((t - fin + 0.35) / 0.35); if (u < 0 || part >= 1) return null; const chute = u > 1.4 ? 0 : Math.exp(-u * 5.2) * Math.cos(u * 13);
	return {e, y, dy: -(y + e.h + 60) * Math.max(chute * (u < 0.12 ? 1 : 0.42), part * part), an: 0.55 * Math.sin(t * 1.25) + (u < 2.4 ? 2.6 * Math.exp(-u * 2.2) * Math.sin(u * 7.5) : 0)};
};
export const peindreEnseigne = (g: Pinceau, {e, y, dy, an}: Pendue) => { g.save(); g.translate(540, dy); g.rotate(an * RAD); for (const s of [-1, 1]) { tige(g, s * e.l * 0.36, -20 - dy, s * e.l * 0.36, y + 16, 0.8, 0); vis(g, s * e.l * 0.36, y + 13, 11, 'argent', 0.9); } g.drawImage(e.c, -e.c.width / 2, y - e.m); g.restore(); };
/** les mots d'une plaque posée en (x, y), tournée de `a` : invisibles, pour les contrôles de Clap */
export const MotsEmail: React.FC<{E: Email; x: number; y: number; dy?: number; k: number; a: number}> = ({E, x, y, dy = 0, k, a}) => <>{E.textes.map((w, i) => { const d = (dy + w.y) * k; return <Mots key={i} x={x - Math.sin(a * RAD) * d} y={y + Math.cos(a * RAD) * d} texte={w.texte} police={BRICOLAGE} taille={E.taille * k} graisse={800} pas={1} angle={a} />; })}</>;
export const MotsEnseigne: React.FC<{p: Pendue | null}> = ({p}) => (!p ? null : <>{p.e.textes.map((w, i) => { const d = p.y + p.e.h / 2 + w.y; return <Mots key={i} x={540 - Math.sin(p.an * RAD) * d} y={p.dy + Math.cos(p.an * RAD) * d} texte={w.texte} police={BRICOLAGE} taille={p.e.taille} graisse={800} pas={1} angle={p.an} />; })}</>);
