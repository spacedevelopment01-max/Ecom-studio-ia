// La grande descente (style descente). Tout est calculé par outils/physique/descente.py : medias/descente.json (le parcours,
// les coureurs, les chocs, l'arrivée) et medias/descente.bin (60 fois par seconde : la caméra, le temps de la physique, puis
// x, y, angle et place de chaque coureur). Ici on dessine : le décor, les obstacles, les coureurs et leurs visages, le
// classement qui bouge, et le vainqueur que la physique a désigné. Rien n'est choisi, rien n'est truqué.
// Dans plans.tsx :  import {Descente} from '../formats';   export const PLANS = [[0, <duree>, () => <Descente />]];
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ACCENT, POLICE_TITRE, SUR_ACCENT} from '../identite';
import {INTER, ressort} from './base';
import {ToilePhysique, useDonnees, useOctets, hasard, borne, rgbDe, typo, IPS} from './physique';
import {dessinerDrapeau, MiniDrapeau} from './course';
import {Particules, TitreVivant, siClair} from '../vie';
import {barre, C2, damier, fondDuMonde, mele, MONDES, Monde, pic, plancher, portail, rond, trappe, turbo, voile} from './descente-monde';

type Coureur = {nom: string; couleur: string; emoji?: string; sens?: any; bandes?: string[]};
type Scene = {accroche: string; sorte: string; decor: string; regle: 'arrivee' | 'elimination' | 'dernier'; n: number; demi: number; coin: number; murs: [number, number]; depart: number; arrivee: number; suite: string[]; coureurs: Coureur[];
	vainqueur: number; classement: number[]; tv: number; duree: number; nbEch: number; pieces: any[]; barrieres: number[]; coups: Record<string, number[]>; casse: Record<string, number>; chocs: [number, number, number, number, number, string][];
	arrive: (number | null)[]; elimine: (number | null)[]; passages: [number, number, number, number, number][]; meneurs: [number, number][]; dits: {t: number; texte: string; k: number | null}[]; numero: number | null; palmares: number[] | null; graine: number; quel?: string};
const TAU = Math.PI * 2, HAUT_CAM = 905, EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const lum = (h: string) => { const [r, v, b] = rgbDe(h); return (0.3 * r + 0.59 * v + 0.11 * b) / 255; };
const doux = (x: number) => { const k = borne(x); return k * k * (3 - 2 * k); };
/** le nombre d'instants déjà passés (tableau trié) */
const passes = (T: number[], t: number) => { let a = 0, b = T.length; while (a < b) { const m = (a + b) >> 1; if (T[m] <= t) a = m + 1; else b = m; } return a; };

/* ---------- les coureurs ---------- */
const images: Record<string, HTMLCanvasElement> = {};
function corpsRond(k: Coureur, sorte: string, r: number): HTMLCanvasElement {
	const cle = sorte + k.nom + r; if (images[cle]) return images[cle];
	const R = r * 2, cv = document.createElement('canvas'); cv.width = cv.height = R * 2 + 12; const c = cv.getContext('2d')!, x = R + 6;
	c.fillStyle = '#17131c'; c.beginPath(); c.arc(x, x, R + 3, 0, TAU); c.fill();
	if (k.bandes) dessinerDrapeau(c, k as any, x, x, R - 3);
	else {
		const g = c.createRadialGradient(x - R * 0.3, x - R * 0.4, R * 0.1, x, x, R); g.addColorStop(0, mele(k.couleur, '#ffffff', 0.55)); g.addColorStop(0.6, k.couleur); g.addColorStop(1, mele(k.couleur, '#000000', 0.25)); c.fillStyle = g; c.beginPath(); c.arc(x, x, R - 3, 0, TAU); c.fill();
		if (k.emoji) { c.font = `${Math.round(R * 1.42)}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k.emoji, x, x + R * 0.08); }
		else { c.save(); c.beginPath(); c.arc(x, x, R - 3, 0, TAU); c.clip(); c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.ellipse(x, x, R * 0.36, R * 1.2, 0.5, 0, TAU); c.fill(); c.fillStyle = k.couleur; c.beginPath(); c.arc(x, x, R * 0.5, 0, TAU); c.fill(); c.strokeStyle = '#17131c'; c.lineWidth = 5; c.stroke(); c.restore(); }
	}
	const o = c.createRadialGradient(x - R * 0.35, x - R * 0.42, R * 0.05, x, x, R); o.addColorStop(0, 'rgba(255,255,255,.6)'); o.addColorStop(0.28, 'rgba(255,255,255,.1)'); o.addColorStop(0.72, 'rgba(0,0,0,.04)'); o.addColorStop(1, 'rgba(0,0,0,.42)'); if (!k.emoji) { c.fillStyle = o; c.beginPath(); c.arc(x, x, R - 3, 0, TAU); c.fill(); }
	return (images[cle] = cv);
}
type Humeur = 'calme' | 'content' | 'aie' | 'peur' | 'triste' | 'gagne';
/** le visage d'un cube, dans son propre repère : il regarde où il va, cligne des yeux, grimace au choc */
function visage(c: C2, d: number, rx: number, ry: number, h: Humeur, ferme: boolean) {
	const ex = d * 0.36, ey = -d * 0.16, r = d * (h === 'peur' ? 0.29 : 0.25), noir = '#17131c';
	for (const s of [-1, 1]) {
		if (ferme || h === 'aie') { c.strokeStyle = noir; c.lineWidth = d * 0.1; c.lineCap = 'round'; c.beginPath(); if (h === 'aie') { c.moveTo(s * ex + s * r * 0.8, ey - r * 0.6); c.lineTo(s * ex - s * r * 0.5, ey); c.lineTo(s * ex + s * r * 0.8, ey + r * 0.6); } else c.arc(s * ex, ey - r * 0.2, r * 0.8, 0.25, Math.PI - 0.25); c.stroke(); continue; }
		c.fillStyle = '#fff'; c.beginPath(); c.arc(s * ex, ey, r, 0, TAU); c.fill(); c.strokeStyle = noir; c.lineWidth = d * 0.055; c.stroke(); c.fillStyle = noir; c.beginPath(); c.arc(s * ex + rx * r * 0.42, ey + ry * r * 0.42, r * 0.52, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * ex + rx * r * 0.42 - r * 0.16, ey + ry * r * 0.42 - r * 0.18, r * 0.17, 0, TAU); c.fill();
		if (h === 'triste') { c.strokeStyle = noir; c.lineWidth = d * 0.08; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * (ex - r), ey - r * 1.65); c.lineTo(s * (ex + r), ey - r * 0.95); c.stroke(); }
	}
	const y = d * 0.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = noir; c.lineWidth = d * 0.085;
	if (h === 'aie') { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-d * 0.34, y - d * 0.14, d * 0.68, d * 0.3, d * 0.08); c.fill(); c.stroke(); c.lineWidth = d * 0.045; c.beginPath(); for (const x of [-0.17, 0, 0.17]) { c.moveTo(d * x, y - d * 0.14); c.lineTo(d * x, y + d * 0.16); } c.moveTo(-d * 0.34, y); c.lineTo(d * 0.34, y); c.stroke(); }
	else if (h === 'peur') { c.fillStyle = '#5a1020'; c.beginPath(); c.ellipse(0, y + d * 0.02, d * 0.15, d * 0.19, 0, 0, TAU); c.fill(); c.stroke(); }
	else if (h === 'gagne') { c.fillStyle = '#5a1020'; c.beginPath(); c.moveTo(-d * 0.36, y - d * 0.13); c.quadraticCurveTo(0, y + d * 0.52, d * 0.36, y - d * 0.13); c.closePath(); c.fill(); c.fillStyle = '#ff7d92'; c.beginPath(); c.ellipse(0, y + d * 0.13, d * 0.14, d * 0.07, 0, 0, TAU); c.fill(); c.stroke(); }
	else if (h === 'triste') { c.beginPath(); c.arc(0, y + d * 0.22, d * 0.22, Math.PI + 0.5, -0.5); c.stroke(); }
	else { c.beginPath(); c.arc(0, y - d * (h === 'content' ? 0.2 : 0.13), d * (h === 'content' ? 0.3 : 0.2), 0.45, Math.PI - 0.45); c.stroke(); }
}
function couronne(c: C2, x: number, y: number, s: number, o: number) {
	c.save(); c.globalAlpha = o; c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.fillStyle = '#ffd23f'; c.strokeStyle = '#17131c'; c.lineWidth = 6; c.beginPath(); c.moveTo(-30, 16); c.lineTo(-36, -20); c.lineTo(-15, -4); c.lineTo(0, -30); c.lineTo(15, -4); c.lineTo(36, -20); c.lineTo(30, 16); c.closePath(); c.stroke(); c.fill();
	c.fillStyle = '#ff5a5f'; for (const [a, b] of [[-36, -22], [0, -32], [36, -22]]) { c.beginPath(); c.arc(a, b, 6, 0, TAU); c.stroke(); c.fill(); } c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-24, 4, 48, 5); c.restore();
}
function alerte(c: C2, x: number, y: number, s: number, o: number, col: string) {
	c.save(); c.globalAlpha = o; c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.fillStyle = col; c.strokeStyle = '#17131c'; c.lineWidth = 13; c.beginPath(); c.moveTo(0, -30); c.lineTo(32, 24); c.lineTo(-32, 24); c.closePath(); c.stroke(); c.strokeStyle = col; c.lineWidth = 6; c.stroke(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-4, -14, 8, 21, 4); c.fill(); c.beginPath(); c.arc(0, 15, 5, 0, TAU); c.fill(); c.restore();
}

/** la descente entière, de la grille de départ au vainqueur */
export const Descente: React.FC<{accroche?: string; forts?: string[]; question?: string; graineVisible?: boolean}> = ({accroche, forts, question, graineVisible = true}) => {
	const t = useCurrentFrame() / IPS, S = useDonnees<Scene>('descente.json'), B = useOctets('descente.bin');
	const V = useMemo(() => {
		if (!S || !B) return null;
		const P = new Float32Array(B), pas = 4 + 4 * S.n, N = Math.floor(P.length / pas), chocsDe: number[][] = S.coureurs.map(() => []), toucheDe: Record<number, number[]> = {};
		for (const [tc, k, f, cx, cy, q] of S.chocs) { if (f > 330) chocsDe[k].push(tc); if (q === 'champignon' || q === 'plot' || q === 'mine') S.pieces.forEach((p, i) => { if (p.type === 'rond' && Math.hypot(p.x - cx, p.y - cy) < p.r + 26) (toucheDe[i] = toucheDe[i] || []).push(tc); }); }
		const lire = (q: number, j: number) => P[Math.max(0, Math.min(N - 1, q)) * pas + j];
		const secousses = [...Object.values(S.casse).map((x) => [x, 15]), ...S.elimine.filter((x): x is number => x !== null).map((x) => [x, 11]), [S.tv, 13]] as [number, number][];
		return {chocsDe, toucheDe, lire, secousses, tChocs: S.chocs.map((x) => x[0]), parties: S.pieces.filter((p) => p.type === 'partie')};
	}, [S, B]);
	if (!S || !V) return <AbsoluteFill style={{background: '#101018'}} />;
	const m: Monde = MONDES[S.decor] || MONDES.cahier, {lire, chocsDe, toucheDe} = V, [G, D] = S.murs, q = Math.round(t * 60), n = S.n, cubes = S.sorte === 'cubes' || S.sorte === 'prenoms', perd = S.regle === 'dernier', W = S.vainqueur, fini = t >= S.tv, apres = t - S.tv;
	const X = (a: number, j = q) => lire(j, 4 + a * 4), Y = (a: number, j = q) => lire(j, 5 + a * 4), A = (a: number, j = q) => lire(j, 6 + a * 4), Rg = (a: number) => lire(q, 7 + a * 4);
	const T = lire(q, 3), ralenti = borne((1 - (lire(q + 1, 3) - lire(q - 1, 3)) * 30) / 0.68) * (t > 1 && !fini ? 1 : t < S.tv + 0.5 ? 1 : 0), cx = lire(q, 0), cy = lire(q, 1), z = lire(q, 2);
	let sx = 0, sy = 0; for (const [ts, a] of V.secousses) { const d = t - ts; if (d >= 0 && d < 0.7) { const k = a * Math.exp(-d / 0.15); sx += k * Math.sin(d * 61); sy += k * Math.cos(d * 73); } }
	const actifs = S.coureurs.map((_, a) => a).filter((a) => !(S.elimine[a] !== null && t >= (S.elimine[a] as number))), dernier = Math.max(...actifs.filter((a) => !(S.arrive[a] !== null && t >= (S.arrive[a] as number))).map(Rg), 0), bout = S.arrivee + 430;

	const dessin = (c: C2) => {
		c.save(); c.translate(540 + sx, HAUT_CAM + sy); c.scale(z, z); c.translate(-cx, -cy);
		const haut = cy - (HAUT_CAM + 40) / z, bas = cy + (1960 - HAUT_CAM) / z, vu = (a: number, b: number) => b > haut - 120 && a < bas + 120;
		c.fillStyle = m.dehors; c.fillRect(-400, haut - 60, 1900, bas - haut + 120); fondDuMonde(c, S.decor, m, haut, bas, bout, G, D);
		// le numéro de chaque obstacle, peint au sol
		V.parties.forEach((p, i) => { if (!vu(p.y - 60, p.y + 520)) return; c.fillStyle = m.clair ? 'rgba(20,20,40,.075)' : 'rgba(255,255,255,.075)'; c.font = `900 430px ${POLICE_TITRE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 540, p.y + 330); });
		for (const p of S.pieces) if (p.type === 'turbo' && vu(p.y1, p.y2)) turbo(c, m, p, T);
		barre(c, m, G, Math.max(-900, haut - 100), G, Math.min(bout, bas + 100), 10); barre(c, m, D, Math.max(-900, haut - 100), D, Math.min(bout, bas + 100), 10);
		// l'arrivée et le sol
		if (vu(S.arrivee - 90, bout + 80)) {
			c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(G + 8, S.arrivee - 12, D - G - 16, 68); damier(c, G + 10, S.arrivee - 24, D - G - 20, 64, 32); c.font = `900 74px ${POLICE_TITRE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#17131c'; c.fillStyle = '#ffffff';
			if (!fini) { c.strokeText('ARRIVÉE', 540, S.arrivee + 112); c.fillText('ARRIVÉE', 540, S.arrivee + 112); }
			damier(c, G - 10, bout - 2, D - G + 20, 44, 22); c.fillStyle = m.dehors; c.fillRect(G - 160, bout + 42, D - G + 320, 1600);
		}
		if (vu(-60, 60)) { // la grille de départ : elle s'écarte
			const k = doux((t - S.depart) / 0.3) * (D - G) / 2; damier(c, G, -190, D - G, 32, 32, m.clair ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.4)', m.clair ? 'rgba(20,20,40,.55)' : 'rgba(0,0,0,.4)');
			for (const s of [0, 1]) { c.save(); c.beginPath(); c.rect(G, -20, D - G, 44); c.clip(); damier(c, s ? 540 + k : G - k, -14, (D - G) / 2, 28, 14, '#ffffff', m.danger); c.restore(); }
		}
		S.pieces.forEach((p, i) => {
			if (p.type === 'barre') { if (!vu(Math.min(p.y1, p.y2) - 20, Math.max(p.y1, p.y2) + 20)) return; barre(c, m, p.x1, p.y1, p.x2, p.y2, p.r);
				if (p.tapis) { const s = Math.sign(p.x2 - p.x1), l = Math.abs(p.x2 - p.x1); c.save(); c.strokeStyle = m.clair ? '#17131c' : '#ffffff'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round'; for (let k = 0; k < l; k += 62) { const x = p.x1 + s * ((k + T * 430) % l); c.beginPath(); c.moveTo(x - s * 9, p.y1 - 8); c.lineTo(x, p.y1); c.lineTo(x - s * 9, p.y1 + 8); c.stroke(); } c.restore(); } }
			else if (p.type === 'pic') { if (vu(p.y - 90, p.y + 90)) pic(c, m, p.x, p.y, p.l, p.h); }
			else if (p.type === 'rond') { if (vu(p.y - 90, p.y + 90)) { const L = toucheDe[i] || [], k = passes(L, t); rond(c, m, p.x, p.y, p.r, p.sorte, T, k ? t - L[k - 1] : 9); } }
			else if (p.type === 'plancher') { if (vu(p.y - 60, p.y + 700)) plancher(c, m, p, t, S.coups[i] || [], S.casse[i] ?? null, POLICE_TITRE); }
			else if (p.type === 'trappe') { if (!vu(p.y - 30, p.y + 30)) return; const u = (((T / p.periode + p.phase) % 1) + 1) % 1, k = 0.25 / p.periode, o = u < 0.5 ? Math.min(1, u / k) : Math.max(0, 1 - (u - 0.5) / k); trappe(c, m, p.cote ? D - 8 : G + 8, p.cote ? -1 : 1, (540 - G) * (1 - o), p.y); }
			else if (p.type === 'moulin') { if (!vu(p.y - 190, p.y + 190)) return; for (const b of [0, 1]) { const a = p.a0 + p.omega * T + (b * Math.PI) / 2, dx = p.l * Math.cos(a), dy = p.l * Math.sin(a); barre(c, m, p.x - dx, p.y - dy, p.x + dx, p.y + dy, 11); } c.fillStyle = '#17131c'; c.beginPath(); c.arc(p.x, p.y, 29, 0, TAU); c.fill(); c.fillStyle = m.accent; c.beginPath(); c.arc(p.x, p.y, 22, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 8, 0, TAU); c.fill(); }
			else if (p.type === 'pendule') { if (!vu(p.y - 40, p.y + 420)) return; const a = (j: number) => p.amplitude * Math.sin(p.pulsation * (T - j * 0.045) + p.phase); for (let j = 3; j > 0; j--) { c.fillStyle = voile(m.pic[1], 0.12); c.beginPath(); c.arc(p.x + p.l * Math.sin(a(j)), p.y + p.l * Math.cos(a(j)), p.r, 0, TAU); c.fill(); }
				const x = p.x + p.l * Math.sin(a(0)), y = p.y + p.l * Math.cos(a(0)); c.lineCap = 'round'; c.strokeStyle = '#17131c'; c.lineWidth = 15; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(x, y); c.stroke(); c.strokeStyle = m.reflet; c.lineWidth = 6; c.setLineDash([12, 14]); c.stroke(); c.setLineDash([]); c.fillStyle = m.bord; c.beginPath(); c.arc(p.x, p.y, 17, 0, TAU); c.fill(); rond(c, m, x, y, p.r * 0.94, 'mine', T, 9); }
			else if (p.type === 'portail') { const L = S.passages.filter((x) => x[2] === i && x[0] <= t), d = L.length ? t - L[L.length - 1][0] : 9, pulse = Math.exp(-d / 0.2); if (vu(p.y - 120, p.y + 120)) portail(c, p.x, p.y, p.r, p.teinte, T, pulse, false); if (vu(p.sy - 120, p.sy + 120)) portail(c, p.sx, p.sy, p.r, p.teinte, T, pulse, true); }
			else if (p.type === 'vibre') { if (!vu(p.y1, p.y3)) return; const d = 13 * Math.sin(T * 13 + (p.x1 < 540 ? 0 : 1.3)); barre(c, m, p.x1, p.y1, p.x2 + d, p.y2, 12); barre(c, m, p.x2 + d, p.y2, p.x2 + d, p.y3, 12); }
			else if (p.type === 'barriere') { if (!vu(p.y - 40, p.y + 40)) return; const E = S.elimine.filter((x): x is number => x !== null).sort((a, b) => a - b)[p.k], ok = E !== undefined && t >= E, col = ok ? '#25c26e' : m.danger, b = ok ? Math.max(0.25, 1 - (t - E) / 1.2) : 0.72 + 0.28 * Math.sin(t * 11); c.lineCap = 'round'; c.strokeStyle = voile(col, 0.22 * b); c.lineWidth = 46; c.beginPath(); c.moveTo(G + 14, p.y); c.lineTo(D - 14, p.y); c.stroke(); c.strokeStyle = voile(col, 0.5 * b); c.lineWidth = 20; c.stroke(); c.strokeStyle = voile('#ffffff', b); c.lineWidth = 6; c.stroke(); for (const x of [G + 10, D - 10]) { c.fillStyle = '#17131c'; c.beginPath(); c.arc(x, p.y, 26, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, p.y, 17, 0, TAU); c.fill(); } }
		});
		// les traînées
		c.lineCap = 'round'; for (let a = 0; a < n; a++) { if (S.elimine[a] !== null && t >= (S.elimine[a] as number)) continue; for (let j = 15; j > 0; j--) { const j0 = q - j * 2, x0 = X(a, j0), y0 = Y(a, j0), x1 = X(a, j0 + 2), y1 = Y(a, j0 + 2), l = Math.hypot(x1 - x0, y1 - y0); if (!(l > 1.5 && l < 150)) continue; const k = 1 - j / 16; c.strokeStyle = voile(S.coureurs[a].couleur, m.trainee * k * k * borne(l / 14)); c.lineWidth = S.demi * 1.6 * (0.35 + 0.65 * k); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } }
		// derrière le vainqueur : des rayons
		if (apres > 0.15) { const o = doux((apres - 0.15) / 0.6) * (perd ? 0.35 : 0.8), x = X(W), y = Y(W); c.save(); c.beginPath(); c.rect(G - 400, haut - 60, 1700, bout - haut + 60); c.clip(); c.translate(x, y); c.rotate(t * 0.35); for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); const g = c.createLinearGradient(0, 0, 0, -900); g.addColorStop(0, voile(perd ? '#5b6b8c' : S.coureurs[W].couleur, 0.75 * o)); g.addColorStop(1, voile(perd ? '#5b6b8c' : S.coureurs[W].couleur, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(-120, -900); c.lineTo(120, -900); c.fill(); } c.restore(); }
		// les coureurs, du dernier au premier (le meneur passe devant)
		const ordre = S.coureurs.map((_, a) => a).sort((a, b) => (fini ? (a === W ? 1 : b === W ? -1 : 0) : 0) || Rg(b) - Rg(a));
		for (const a of ordre) {
			const k = S.coureurs[a], te = S.elimine[a], x = X(a), y = Y(a), d = S.demi;
			if (te !== null && t >= te) { const e = t - te, j = Math.floor(te * 60) - 2, ex = X(a, j), ey = Y(a, j); if (e < 0.9) for (let i = 0; i < 16; i++) { const an = hasard(a * 9 + i) * TAU, v = 160 + hasard(a * 5 + i * 3) * 420, s = (0.42 - 0.3 * (e / 0.9)) * d; c.save(); c.globalAlpha = borne(1.3 - e / 0.7); c.translate(ex + Math.cos(an) * v * e, ey + Math.sin(an) * v * e + 520 * e * e); c.rotate(an + e * 9); c.fillStyle = i % 3 ? k.couleur : '#17131c'; c.fillRect(-s / 2, -s / 2, s, s); c.restore(); } continue; }
			if (!(y > haut - 90 && y < bas + 90)) continue;
			const j = passes(chocsDe[a], t), choc = j ? t - chocsDe[a][j - 1] : 9, vx = (X(a, q + 1) - X(a, q - 2)) * 20, vy = (Y(a, q + 1) - Y(a, q - 2)) * 20, v = Math.hypot(vx, vy), e = Math.exp(-choc / 0.08) * 0.13, grand = a === W && fini ? 1 + 0.1 * Math.abs(Math.sin(apres * 6)) * borne(2 - apres) : 1, an = A(a);
			c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(x + 7, y + 13, d * 1.06, d * 1.06, 0, 0, TAU); c.fill();
			c.save(); c.translate(x, y); c.scale(grand * (1 + e), grand * (1 - e));
			if (cubes) {
				c.rotate(an); const r = S.coin + 5; c.fillStyle = '#17131c'; c.beginPath(); c.roundRect(-d - 2, -d - 2, 2 * d + 4, 2 * d + 4, r + 2); c.fill(); const g = c.createLinearGradient(-d, -d, d, d); g.addColorStop(0, mele(k.couleur, '#ffffff', 0.38)); g.addColorStop(0.5, k.couleur); g.addColorStop(1, mele(k.couleur, '#000000', 0.16)); c.fillStyle = g; c.beginPath(); c.roundRect(-d + 3, -d + 3, 2 * d - 6, 2 * d - 6, r - 2); c.fill();
				c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect(-d * 0.72, -d * 0.82, d * 1.05, d * 0.15, 6); c.fill();
				const rx = borne(vx / 420, -1, 1), ry = borne(vy / 420, -1, 1), co = Math.cos(-an), si = Math.sin(-an), lent = !fini && t > S.depart + 1.4 && Y(a) - Y(a, q - 80) < 20, h: Humeur = fini && a === W ? (perd ? 'triste' : 'gagne') : choc < 0.2 && t > S.depart ? 'aie' : fini ? (perd ? 'content' : 'triste') : lent ? 'triste' : vy > 760 ? 'peur' : Rg(a) < 0.5 ? 'content' : 'calme';
				visage(c, d, rx * co - ry * si, rx * si + ry * co, h, (t + a * 0.77) % 2.7 < 0.11);
			} else { const im = corpsRond(k, S.sorte, d), R = d * 2 + 6; c.rotate(S.sorte === 'animaux' ? borne(vx / 900, -0.5, 0.5) : an); c.drawImage(im, -R / 2, -R / 2, R, R); }
			c.restore();
			if (fini && a === W) continue;
			// la couronne du meneur ; le triangle de celui que la règle menace
			const o1 = perd ? 0 : borne(1 - Rg(a) * 2.2), o2 = S.regle === 'arrivee' || (S.arrive[a] !== null && t >= (S.arrive[a] as number)) ? 0 : borne(1 - (dernier - Rg(a)) * 2.2), monte = doux((t - S.depart - 0.9) / 0.4);
			if (!fini && o1 > 0.02) couronne(c, x, y - d * 1.75 + Math.sin(t * 5) * 3, 0.82, o1 * monte); if (!fini && o2 > 0.02) alerte(c, x, y - d * 1.85, 0.8 + 0.08 * Math.sin(t * 14), o2 * monte, m.danger);
		}
		if (fini && !perd) couronne(c, X(W), Y(W) - S.demi * 1.75 - 260 * (1 - Math.min(1, ressort(apres, 0.2, 150, 13))), 1.05, borne(apres * 4 - 0.6));
		// les étincelles des chocs
		for (let i = passes(V.tChocs, t) - 1; i >= 0 && t - S.chocs[i][0] < 0.42; i--) { const [tc, a, f, x, y] = S.chocs[i]; if (f < 360 || !vu(y - 60, y + 60)) continue; const d = t - tc, o = 1 - d / 0.42, g = borne(f / 1000, 0.4, 1); c.strokeStyle = `rgba(255,255,255,${0.75 * o * o})`; c.lineWidth = 7 * o; c.beginPath(); c.arc(x, y, 10 + d * 190 * g, 0, TAU); c.stroke(); for (let k = 0; k < 6; k++) { const an = hasard(i * 7 + k) * TAU, l = (30 + d * 330 * (0.5 + hasard(i + k * 5))) * g; c.fillStyle = voile(k % 3 ? S.coureurs[a].couleur : '#ffffff', o); c.beginPath(); c.arc(x + Math.cos(an) * l, y + Math.sin(an) * l + 260 * d * d, (2 + 7 * o) * g, 0, TAU); c.fill(); } }
		// les noms, sur la grille de départ
		const oN = 1 - doux((t - S.depart - 0.5) / 0.4); if (oN > 0.01) { c.globalAlpha = oN; c.font = `900 ${n > 6 ? 26 : 30}px ${INTER}`; const serre = S.coureurs.some((k) => c.measureText(k.nom).width + 34 > (D - G) / n); for (let a = 0; a < n; a++) { const k = S.coureurs[a], y = Y(a) - S.demi - 34 - (serre ? (Math.round(((X(a, 0) - G) / (D - G)) * n - 0.5) % 2) * 46 : 0); const l = c.measureText(k.nom).width + 26, x = borne(X(a), G + l / 2 + 4, D - l / 2 - 4); c.fillStyle = '#17131c'; c.beginPath(); c.roundRect(x - l / 2 - 3, y - 25, l + 6, 46, 23); c.fill(); c.fillStyle = k.couleur; c.beginPath(); c.roundRect(x - l / 2, y - 22, l, 40, 20); c.fill(); c.fillStyle = lum(k.couleur) > 0.55 ? '#17131c' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k.nom, x, y - 1); } c.globalAlpha = 1; }
		c.restore();
		// les confettis du vainqueur
		if (apres > 0 && !perd) for (let i = 0; i < 110; i++) { const h = (k: number) => hasard(i * 13 + k * 57), d = apres - h(1) * 0.5; if (d < 0) continue; const s = i % 2 ? 1 : -1, x = 540 + s * (430 - (260 + h(2) * 620) * (1 - Math.exp(-d * 1.7))) + Math.sin(d * 3 + i) * 26, y = 1330 - (900 + h(3) * 900) * (1 - Math.exp(-d * 1.9)) + 250 * d * d * 0.55; c.save(); c.translate(x, y); c.rotate(d * (3 + h(4) * 6) * s); c.scale(1, Math.cos(d * (5 + h(5) * 7))); c.fillStyle = i % 4 ? S.coureurs[Math.floor(h(6) * n)].couleur : '#ffffff'; c.fillRect(-11, -7, 22, 14); c.restore(); }
	};

	/* ---------- ce qui est écrit ---------- */
	const debut = t < S.depart + 1.5, oDebut = 1 - doux((t - S.depart - 1.05) / 0.4), oCourse = doux((t - S.depart - 1.35) / 0.35) * (1 - doux((t - S.tv + 0.02) / 0.14)), gros = typo(accroche || S.accroche), mots = gros.split(' ');
	const marques = forts || [mots.slice(-Math.max(1, Math.min(2, Math.floor(mots.length / 3)))).join(' ').replace(/[?!.]/g, '').trim()];
	const compte = t < S.depart / 3 ? '3' : t < (2 * S.depart) / 3 ? '2' : t < S.depart ? '1' : 'PARTEZ !', dC = t < S.depart ? t % (S.depart / 3) : t - S.depart;
	const seule = S.sorte === 'fruits' || S.sorte === 'animaux' || (S.sorte === 'drapeaux' && (n > 4 || S.coureurs.some((k) => k.nom.length > 10))), larg = Math.min(S.sorte === 'drapeaux' ? 240 : 196, (1000 - (n - 1) * 10) / n), dit = S.dits.filter((x) => t >= x.t && t < x.t + 1.5).pop(), partie = Math.max(1, passes(V.parties.map((p) => p.y - 40), cy)), temps = Math.max(0, Math.min(t, S.tv) - S.depart), W_ = S.coureurs[W];
	const image = (k: Coureur, taille: number) => (k.emoji ? <span style={{fontFamily: EMOJI, fontWeight: 400, fontSize: taille, lineHeight: 1}}>{k.emoji}</span> : k.bandes ? <MiniDrapeau e={k as any} taille={taille} /> : null);
	const contour = '0 0 14px rgba(0,0,0,.55), 0 5px 0 rgba(0,0,0,.42), 0 0 3px #000';
	const texteSur = (h: string) => (lum(h) > 0.55 ? '#17131c' : '#ffffff'), avance = (y: number) => borne((y + 60) / (S.arrivee + 60));
	const table = S.palmares ? S.coureurs.map((k, a) => ({k, v: S.palmares![a] + (a === W ? 1 : 0), plus: a === W})).sort((a, b) => b.v - a.v) : null;
	/** combien de noms du classement tiennent sur une ligne, entre les bords et les boutons des applications */
	const tiennent = (T: {k: Coureur}[]) => { let l = 0, n = 0; for (const {k} of T) { l += (k.emoji || k.bandes ? 52 : Math.min(9, k.nom.length) * 19) + 84; if (l > 800 || n > 4) break; n++; } return n; };
	return (
		<AbsoluteFill {...siClair(m.clair)} style={{background: m.dehors, overflow: 'hidden'}}>
			<ToilePhysique dessin={dessin} />
			<Particules type={m.grains as any} t={t} nombre={16} couleur={m.grain} force={0.7} />
			<AbsoluteFill data-decor="" style={{pointerEvents: 'none', background: `linear-gradient(180deg, rgba(0,0,0,${m.clair ? 0.4 : 0.5}) 0, rgba(0,0,0,${m.clair ? 0.13 : 0.2}) 290px, transparent 440px, transparent 1500px, rgba(0,0,0,.4) 1920px)`}} />
			{ralenti > 0.02 && <AbsoluteFill data-decor="" style={{pointerEvents: 'none', opacity: ralenti, background: 'radial-gradient(75% 48% at 50% 47%, transparent 45%, rgba(0,0,0,.62) 100%)'}} />}
			{debut && <div style={{position: 'absolute', left: 50, right: 50, top: 190 - 60 * (1 - oDebut), opacity: oDebut, textAlign: 'center', fontFamily: POLICE_TITRE, fontWeight: 900, fontSize: gros.length > 34 ? 82 : 98, lineHeight: 1.08, textShadow: contour, textWrap: 'balance'} as React.CSSProperties}><TitreVivant texte={gros} t={t + 0.4} forts={marques} vive={ACCENT} trait={false} /></div>}
			{debut && <div style={{position: 'absolute', left: 0, right: 0, top: 1090, textAlign: 'center', opacity: 1 - doux((t - S.depart - 0.55) / 0.3)}}><span style={{display: 'inline-block', fontFamily: POLICE_TITRE, fontWeight: 900, fontSize: t < S.depart ? 330 : 178, lineHeight: 1, color: t < S.depart ? '#ffffff' : ACCENT, textShadow: '0 0 40px rgba(0,0,0,.45), 0 12px 0 rgba(0,0,0,.4)', transform: `scale(${1 + 0.45 * Math.exp(-dC / 0.07)}) rotate(${t < S.depart ? -3 : 0}deg)`}}>{compte}</span></div>}
			{oCourse > 0.01 && <div style={{position: 'absolute', left: 40, top: 190, width: 1000, opacity: oCourse, transform: `translateY(${-40 * (1 - oCourse)}px)`}}>
				{S.coureurs.map((k, a) => { const mort = S.elimine[a] !== null && t >= (S.elimine[a] as number), sauf = S.arrive[a] !== null && t >= (S.arrive[a] as number), un = borne(1 - Rg(a)), x = 500 - (n * larg + (n - 1) * 10) / 2 + Rg(a) * (larg + 10), sens = lire(q + 4, 7 + a * 4) - lire(q - 4, 7 + a * 4), saut = Math.sin(Math.PI * Math.abs(Rg(a) - Math.floor(Rg(a)))) * (Math.abs(sens) < 0.004 ? 0 : sens < 0 ? -42 : 30), taille = Math.min(34, (larg - 26) / Math.max(3, k.nom.length) / 0.6); return (
					<div key={a} style={{position: 'absolute', left: x, top: saut, width: larg, height: 66, boxSizing: 'border-box', borderRadius: 20, background: mort ? '#3a3a46' : k.couleur, border: `4px solid ${un > 0.5 && !mort ? '#ffffff' : '#17131c'}`, boxShadow: '0 8px 18px rgba(0,0,0,.35)', opacity: mort ? 0.55 : 1, transform: `scale(${(0.94 + 0.12 * un).toFixed(3)})`, zIndex: Math.round(un * 10), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: INTER, fontWeight: 900, fontSize: seule ? 42 : taille, whiteSpace: 'nowrap', color: mort ? '#c9c9d6' : texteSur(k.couleur), textDecoration: mort ? 'line-through' : 'none', filter: mort ? 'grayscale(1)' : undefined}}>
						{seule ? image(k, 42) : k.bandes ? <span style={{display: 'flex', alignItems: 'center', gap: 9, fontSize: Math.min(32, (larg - 82) / k.nom.length / 0.6)}}>{image(k, 38)}<span>{k.nom}</span></span> : k.nom}{sauf && !mort && <span style={{position: 'absolute', right: -10, top: -14, width: 34, height: 34, borderRadius: 99, background: '#25c26e', color: '#fff', fontSize: 24, lineHeight: '34px', textAlign: 'center'}}>✓</span>}
					</div>); })}
				<div style={{position: 'absolute', left: 0, right: 0, top: 96, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: INTER, fontWeight: 900, color: '#fff', textShadow: contour, fontSize: 40, fontVariantNumeric: 'tabular-nums'}}><span>{S.numero ? `Course n° ${S.numero}` : `Obstacle ${Math.min(partie, S.suite.length)} sur ${S.suite.length}`}</span><span>{ralenti > 0.5 ? 'Au ralenti' : `${temps.toFixed(1).replace('.', ',')} s`}</span></div>
			</div>}
			{/* la carte du parcours, dans la marge : où en est chacun, même ceux qu'on ne voit plus */}
			{oCourse > 0.01 && <div data-decor="" style={{position: 'absolute', left: 38, top: 430, width: 14, height: 900, borderRadius: 99, background: 'rgba(10,8,18,.55)', border: '3px solid rgba(255,255,255,.75)', boxSizing: 'border-box', opacity: oCourse}}>
				{S.barrieres.map((y, i) => <div key={'b' + i} style={{position: 'absolute', left: -9, width: 26, height: 6, borderRadius: 9, top: avance(y) * 880, background: m.danger}} />)}
				{S.coureurs.map((k, a) => (S.elimine[a] !== null && t >= (S.elimine[a] as number) ? null : <div key={a} style={{position: 'absolute', left: -11, top: avance(Y(a)) * 880 - 13, width: 30, height: 30, boxSizing: 'border-box', borderRadius: cubes ? 9 : 99, background: k.couleur, border: '4px solid #17131c', boxShadow: '0 0 0 2px rgba(255,255,255,.8)', zIndex: 20 - Math.round(Rg(a))}} />))}
			</div>}
			{dit && !fini && <div style={{position: 'absolute', left: 0, right: 0, top: 1392, display: 'flex', justifyContent: 'center', opacity: 1 - doux((t - dit.t - 1.3) / 0.2)}}><div style={{display: 'flex', alignItems: 'center', gap: 18, padding: '14px 34px 16px', borderRadius: 30, background: dit.k === null ? m.danger : S.coureurs[dit.k].couleur, color: texteSur(dit.k === null ? m.danger : S.coureurs[dit.k].couleur), border: '5px solid #17131c', boxShadow: '0 14px 30px rgba(0,0,0,.4)', fontFamily: INTER, fontWeight: 900, fontSize: dit.texte.length > 26 ? 42 : 50, whiteSpace: 'nowrap', transform: `scale(${Math.min(1.08, ressort(t, dit.t - 0.02, 260, 14))}) rotate(-1.2deg)`}}>{typo(dit.texte)}</div></div>}
			{fini && <div style={{position: 'absolute', left: 40, right: 40, top: 190, textAlign: 'center', fontFamily: POLICE_TITRE, fontWeight: 900, color: '#fff', textShadow: contour}}>
				<div style={{display: 'inline-block', transform: `scale(${(1.7 - 0.7 * Math.min(1.04, ressort(apres, 0.02, 200, 15))).toFixed(3)})`, opacity: borne(apres * 9), fontSize: Math.min(148, 1560 / Math.max(6, W_.nom.length + 1)), lineHeight: 1.02}}><span style={{display: 'inline-block', padding: '2px 34px 10px', borderRadius: 34, background: W_.couleur, color: texteSur(W_.couleur), textShadow: 'none', border: '7px solid #17131c'}}>{W_.nom}</span></div>
				<div style={{fontSize: 118, lineHeight: 1.12, marginTop: 6, WebkitTextStroke: '20px #17131c', paintOrder: 'stroke fill', textShadow: '0 10px 0 rgba(0,0,0,.35)', opacity: borne((apres - 0.22) * 7), transform: `translateY(${50 * (1 - doux((apres - 0.22) / 0.25))}px)`}}>{perd ? 'a perdu !' : S.regle === 'elimination' ? 'a survécu !' : 'gagne !'}</div>
			</div>}
			{apres > 1.0 && <div style={{position: 'absolute', left: 0, right: 0, top: 1088, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, fontFamily: INTER}}>
				{table ? <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '14px 20px 18px', borderRadius: 26, background: 'rgba(14,11,22,.88)', border: '3px solid rgba(255,255,255,.2)', whiteSpace: 'nowrap', transform: `translateY(${60 * (1 - doux((apres - 1) / 0.35))}px)`, opacity: doux((apres - 1) / 0.3)}}>
					<span style={{fontWeight: 800, fontSize: 30, color: '#fff'}}>{perd ? 'Défaites depuis le début' : 'Victoires depuis le début'}</span>
					<div style={{display: 'flex', gap: 12}}>{table.slice(0, tiennent(table)).map(({k, v, plus}) => <span key={k.nom} style={{display: 'flex', alignItems: 'center', gap: 9, padding: '5px 6px 5px 14px', borderRadius: 16, background: k.couleur, color: texteSur(k.couleur), fontWeight: 900, fontSize: 30, transform: plus ? `scale(${1 + 0.22 * Math.exp(-Math.max(0, apres - 1.5) / 0.12) * (apres > 1.5 ? 1 : 0)})` : undefined}}>{image(k, 40) || k.nom.slice(0, 9)}<b style={{minWidth: 42, height: 42, padding: '0 8px', borderRadius: 12, background: '#fff', color: '#17131c', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{plus && apres < 1.5 ? v - 1 : v}</b></span>)}</div>
				</div>
					: <div style={{display: 'flex', gap: 16, opacity: doux((apres - 1) / 0.3), transform: `translateY(${60 * (1 - doux((apres - 1) / 0.35))}px)`}}>{(perd ? S.classement.filter((k) => k !== W).slice(0, 3) : S.classement.slice(1, 3)).map((k, i) => <span key={k} style={{display: 'flex', alignItems: 'center', gap: 14, whiteSpace: 'nowrap', padding: '12px 26px', borderRadius: 22, background: S.coureurs[k].couleur, color: texteSur(S.coureurs[k].couleur), border: '5px solid #17131c', fontWeight: 900, fontSize: 46}}>{perd ? (i ? `${i + 1}e` : '1er') : `${i + 2}e`}{image(S.coureurs[k], 54) || <span>{S.coureurs[k].nom}</span>}</span>)}</div>}
				<div style={{maxWidth: 820, padding: '10px 34px 14px', borderRadius: 24, background: ACCENT, color: SUR_ACCENT, fontFamily: POLICE_TITRE, fontWeight: 900, fontSize: 66, lineHeight: 1.1, textAlign: 'center', textWrap: 'balance', opacity: doux((apres - 1.35) / 0.3), transform: `scale(${0.8 + 0.2 * Math.min(1.05, ressort(apres, 1.35, 200, 14))})`} as React.CSSProperties}>{typo(question || (perd ? 'Tu avais trouvé le perdant ?' : `Tu avais misé sur ${S.quel || 'qui'} ?`))}</div>
			</div>}
			{graineVisible && <div style={{position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 26, color: 'rgba(255,255,255,.5)'}}>{`Course calculée par la physique · tirage n° ${S.graine}`}</div>}
		</AbsoluteFill>
	);
};
