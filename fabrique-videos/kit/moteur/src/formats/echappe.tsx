// « La balle va-t-elle s'échapper ? » (style echappe). Tout est calculé par outils/physique/echappe.py :
// medias/echappe.json (les anneaux, les rebonds, l'issue) et medias/echappe.bin (positions et tailles de chaque balle,
// 60 fois par seconde). Ici on dessine : anneaux lumineux qui tournent, traînées colorées, éclats aux rebonds, anneaux
// qui se brisent, compteurs, et l'issue (« Évadée ! » ou « Coincée ! ») décidée par la physique.
// Dans plans.tsx :  import {Echappe} from '../formats';   export const PLANS = [[0, <duree>, () => <Echappe />]];
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER, ressort} from './base';
import {ToilePhysique, useDonnees, useOctets, teinte, halo, billeBrillante, hasard, compter, borne, typo, IPS} from './physique';
import {TitreVivant, doux, pose} from '../vie';

type Anneau = {R: number; ouverture: number; angle0: number; omega: number; casse: number | null};
type SceneEchappe = {regle: 'couches' | 'grossit' | 'naissance' | 'accelere'; accroche: string; regleTexte: string; centre: [number, number]; epaisseur: number;
	anneaux: Anneau[]; fin: number; issue: 'evadee' | 'coincee'; duree: number; hz: number; nbEch: number; nbBalles: number; teinte0: number; teintes: number[];
	naissances: number[]; rebonds: [number, number, number, number, number][]; vitesse0: number; vitesses?: number[]; evasions: [number, number][]; rayon0: number; croissance: number; acceleration: number; graine: number};

const TRAINEE = 0.5;   // secondes de traînée

export const Echappe: React.FC<{accroche?: string; regleTexte?: string; finTexte?: string; graineVisible?: boolean}> = ({accroche, regleTexte, finTexte, graineVisible = true}) => {
	const S = useDonnees<SceneEchappe>('echappe.json');
	const B = useOctets('echappe.bin');
	const f = useCurrentFrame(), t = f / IPS;
	const P = useMemo(() => (B ? new Float32Array(B) : null), [B]);
	const tempsRebonds = useMemo(() => (S ? S.rebonds.map((r) => r[0]) : []), [S]);
	if (!S || !P) return null;
	const [cx, cy] = S.centre, nb = S.nbBalles;
	const ech = (k: number, i: number): [number, number, number] => { const o = (k * nb + i) * 3; return [P[o], P[o + 1], P[o + 2]]; };
	const kMax = S.nbEch - 1;
	const position = (tt: number, i: number): [number, number, number] | null => {
		const x = borne(tt * S.hz, 0, kMax), k0 = Math.floor(x), k1 = Math.min(kMax, k0 + 1), u = x - k0;
		const a = ech(k0, i), b = ech(k1, i);
		if (Number.isNaN(a[0])) return Number.isNaN(b[0]) ? null : b;
		if (Number.isNaN(b[0])) return a;
		return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
	};
	const actif = S.anneaux.findIndex((a) => a.casse === null || a.casse > t);
	const fini = t >= S.fin;
	// la caméra : on voit d'abord tous les anneaux, puis elle plonge sur celui qui est en jeu et recule à chaque anneau brisé
	const nA = S.anneaux.length, Rmax = S.anneaux[nA - 1].R, brises = S.anneaux.map((a) => a.casse).filter((x): x is number => x !== null && x <= t).sort((a, b) => a - b), kB = brises.length, tB = kB ? brises[kB - 1] : -9;
	const cadrage = (k: number) => (S.regle === 'couches' && nA > 3 ? borne(Rmax / S.anneaux[Math.min(nA - 1, k + 2)].R, 1, 1.5) : 1);
	const zJeu = cadrage(kB - 1) + (cadrage(kB) - cadrage(kB - 1)) * (kB ? doux((t - tB) / 0.55) : 1);
	const zC = (1 + (zJeu - 1) * doux((t - 0.9) / 0.9)) * (1 + 0.006 * Math.sin(t * 1.3)) * (fini ? 1 + (1 / zJeu - 1) * doux((t - S.fin) / 0.4) : 1);
	// les derniers chocs : la grille ondule autour d'eux, et l'anneau touché vibre
	const vus = compter(tempsRebonds, t), chocs = S.rebonds.slice(Math.max(0, vus - 9), vus).filter((r) => t - r[0] < 0.95 && r[2] > -100 && r[2] < 1180 && r[3] > -100 && r[3] < 2020);

	const dessin = (c: CanvasRenderingContext2D) => {
		// le fond : bleu nuit, une grille très légère, une lueur sous l'arène
		const fond = c.createLinearGradient(0, 0, 0, 1920);
		fond.addColorStop(0, '#0b0d1c'); fond.addColorStop(0.55, '#0a0c1a'); fond.addColorStop(1, '#05060d');
		c.fillStyle = fond; c.fillRect(0, 0, 1080, 1920);
		// la grille : une toile tendue que chaque choc fait onduler (un anneau brisé la secoue tout entière)
		const G: [number, number, number][][] = [], brisure = kB && t - tB < 1.4 ? t - tB : -1;
		for (let j = 0; j <= 33; j++) {
			const L: [number, number, number][] = [];
			for (let i = 0; i <= 19; i++) {
				const x0 = -30 + i * 60, y0 = -30 + j * 60; let dx = 0, dy = 0;
				for (const [tr, , x, y] of chocs) { const X = cx + (x - cx) * zC, Y = cy + (y - cy) * zC, u = t - tr, vx = x0 - X, vy = y0 - Y, d = Math.hypot(vx, vy) + 1, q = (d - 820 * u) / 92; if (q > 2.6 || q < -2.6) continue; const a = 30 * Math.exp(-u * 3.4 - q * q); dx += (vx / d) * a; dy += (vy / d) * a; }
				if (brisure >= 0) { const vx = x0 - cx, vy = y0 - cy, d = Math.hypot(vx, vy) + 1, q = (d - 1250 * brisure) / 150; if (q < 2.6 && q > -2.6) { const a = 84 * Math.exp(-brisure * 1.9 - q * q); dx += (vx / d) * a; dy += (vy / d) * a; } }
				L.push([x0 + dx, y0 + dy, Math.hypot(dx, dy)]);
			}
			G.push(L);
		}
		c.strokeStyle = 'rgba(140,160,255,0.085)'; c.lineWidth = 1.6; c.beginPath();
		for (const L of G) L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
		for (let i = 0; i <= 19; i++) G.forEach((L, j) => (j ? c.lineTo(L[i][0], L[i][1]) : c.moveTo(L[i][0], L[i][1])));
		c.stroke();
		const noeud = halo(S.teinte0 + 200, 32, 0.12);
		for (const L of G) for (const [x, y, d] of L) if (d > 2.5) { const s = 5 + Math.min(20, d * 0.62); c.globalAlpha = Math.min(0.85, d / 26); c.drawImage(noeud, x - s, y - s, s * 2, s * 2); }
		c.globalAlpha = 1;
		const lu = c.createRadialGradient(cx, cy, 30, cx, cy, 620);
		lu.addColorStop(0, 'rgba(60,70,170,0.30)'); lu.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = lu; c.fillRect(0, 0, 1080, 1920);
		c.globalCompositeOperation = 'lighter';
		// 3.34 : deux lueurs lentes derrière l'arène, et l'arène tremble quand un anneau se brise
		for (let m = 0; m < 2; m++) {
			const gx = 540 + 420 * Math.sin(t * 0.21 + m * 2.6), gy = (m ? 1500 : 420) + 160 * Math.cos(t * 0.17 + m), g = c.createRadialGradient(gx, gy, 20, gx, gy, 760);
			g.addColorStop(0, teinte(S.teinte0 + (m ? 70 : 190) + t * 6, 90, 55, 0.12)); g.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
		}
		const brise = S.anneaux.reduce((m, a) => (a.casse !== null && a.casse <= t ? Math.max(m, a.casse) : m), -9), choc = Math.exp(-(t - brise) * 6.5);
		// le nombre qui compte, en très grand derrière le jeu : les anneaux qui restent, ou les balles
		const grand = S.regle === 'couches' ? nA - kB : S.regle === 'naissance' ? S.naissances.filter((x) => x <= t).length : 0;
		if (grand > 0 && !fini) {
			const tG = S.regle === 'couches' ? tB : Math.max(-9, ...S.naissances.filter((x) => x <= t && x > 0)), kG = Math.exp(-(t - tG) / 0.22);
			c.save(); c.globalCompositeOperation = 'source-over'; c.translate(cx, cy); c.scale(1 + 0.45 * kG, 1 + 0.45 * kG); c.font = `900 430px ${INTER}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `rgba(150,168,255,${(0.085 + 0.4 * kG).toFixed(3)})`; c.fillText(String(grand), 0, 22); c.restore(); c.globalCompositeOperation = 'lighter';
		}
		c.save();
		c.translate(cx, cy); c.scale(zC, zC); c.translate(-cx, -cy);
		if (choc > 0.02) { c.translate(cx + Math.sin(t * 71) * 13 * choc, cy + Math.cos(t * 59) * 11 * choc); c.scale(1 + 0.03 * choc, 1 + 0.03 * choc); c.translate(-cx, -cy); }

		// les anneaux
		const n = S.anneaux.length;
		S.anneaux.forEach((a, k) => {
			const go = a.angle0 + a.omega * t;
			const h0 = S.regle === 'couches' ? S.teinte0 + (360 * k) / n : S.teinte0 + t * 18;
			if (a.casse !== null && t >= a.casse) {
				// l'anneau se brise : des éclats qui partent vers l'extérieur et s'éteignent
				const dt = t - a.casse; if (dt > 1.6) return;
				const morceaux = 22, ga = a.angle0 + a.omega * a.casse;
				for (let m = 0; m < morceaux; m++) {
					const debut = ga + a.ouverture / 2 + ((2 * Math.PI - a.ouverture) * m) / morceaux, larg = (2 * Math.PI - a.ouverture) / morceaux * 0.8;
					const mil = debut + larg / 2, vit = 260 + 420 * hasard(k * 50 + m), tourne = (hasard(k * 70 + m) - 0.5) * 6;
					const R = a.R + vit * dt, dx = Math.cos(mil) * (vit * dt) * 0.2, dy = 380 * dt * dt;
					const al = borne(1 - dt / 1.4);
					c.save(); c.translate(cx + dx, cy + dy); c.rotate(tourne * dt);
					c.strokeStyle = teinte(S.regle === 'couches' ? h0 : h0 + (mil * 180) / Math.PI, 100, 62, 0.85 * al); c.lineWidth = 7; c.lineCap = 'round';
					c.beginPath(); c.arc(0, 0, R, debut, debut + larg); c.stroke(); c.restore();
				}
				for (let m = 0; m < 26; m++) {
					const ang = ga + 2 * Math.PI * hasard(k * 13 + m * 3), v = 200 + 700 * hasard(k * 17 + m), d = a.R + v * dt;
					const al = borne(1 - dt / 0.9);
					if (al <= 0) continue;
					const s = 10 + 16 * al;
					c.globalAlpha = al; c.drawImage(halo(h0 + m * 9, 32, 0.25), cx + Math.cos(ang) * d - s, cy + Math.sin(ang) * d + 300 * dt * dt - s, s * 2, s * 2); c.globalAlpha = 1;
				}
				return;
			}
			const estActif = k === actif || S.regle !== 'couches';
			const cache = zC > 1.01 ? borne((512 - a.R * zC) / 40) : 1; if (cache <= 0) return;   // un anneau plus grand que la place du jeu attend son tour : il ne passe jamais derrière les textes
			const intens = (estActif ? 1 : 0.42) * cache;
			// l'anneau touché vibre : la bosse part du choc et court des deux côtés
			const V = chocs.filter((r) => t - r[0] < 0.5 && Math.abs(Math.hypot(r[2] - cx, r[3] - cy) - a.R) < 46).map((r) => [t - r[0], Math.atan2(r[3] - cy, r[2] - cx)]);
			const tracer = (d0: number, d1: number) => {
				c.beginPath(); if (!V.length) { c.arc(cx, cy, a.R, d0, d1); return; }
				const pas = Math.max(40, Math.round((a.R * (d1 - d0)) / 14));
				for (let q = 0; q <= pas; q++) { const an = d0 + ((d1 - d0) * q) / pas; let r = a.R; for (const [u, a0] of V) { const e = Math.abs(((((an - a0) % 6.2832) + 9.4248) % 6.2832) - 3.1416) * a.R, w = (e - 900 * u) / 46; r += 17 * Math.exp(-u * 6.5) * (Math.exp(-w * w) + 0.7 * Math.exp(-(e * e) / 2600) * Math.cos(u * 62)); } const x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r; if (q) c.lineTo(x, y); else c.moveTo(x, y); }
			};
			const debut = go + a.ouverture / 2, finA = go - a.ouverture / 2 + 2 * Math.PI;
			let trait: string | CanvasGradient;
			if (S.regle === 'couches') trait = teinte(h0, 100, 62, 1);
			else {
				const g = (c as any).createConicGradient ? (c as any).createConicGradient(go, cx, cy) : null;
				if (g) { for (let q = 0; q <= 12; q++) g.addColorStop(q / 12, teinte(h0 + q * 30, 100, 62, 1)); trait = g; } else trait = teinte(h0, 100, 62, 1);
			}
			for (const [w, al] of [[34, 0.07], [18, 0.16], [9, 0.5], [4, 0.95]] as [number, number][]) {
				c.globalAlpha = Math.min(1, al * intens * (V.length ? 1.35 : 1)); c.strokeStyle = trait; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
				tracer(debut, finA); c.stroke();
			}
			c.globalAlpha = 0.9 * intens; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.6;
			tracer(debut, finA); c.stroke();
			c.globalAlpha = 1;
			// les deux bords de l'ouverture : deux points blancs
			for (const ang of [debut, finA]) {
				const s = estActif ? 20 : 12;
				c.globalAlpha = intens; c.drawImage(halo(h0, 32, 0.35), cx + Math.cos(ang) * a.R - s, cy + Math.sin(ang) * a.R - s, s * 2, s * 2); c.globalAlpha = 1;
			}
		});

		// les traînées
		const pas = 1 / S.hz;
		for (let i = 0; i < nb; i++) {
			if (S.naissances[i] > t) continue;
			const h = S.teintes[i];
			const pts: [number, number][] = [];
			const debut = Math.max(S.naissances[i], t - TRAINEE);
			for (let tt = t; tt >= debut - 1e-6; tt -= pas) { const q = position(tt, i); if (!q) break; pts.push([q[0], q[1]]); }
			if (pts.length < 2) continue;
			const r0 = position(t, i)?.[2] ?? 12;
			const bandes = 6, parBande = Math.ceil((pts.length - 1) / bandes);
			for (let bnd = 0; bnd < bandes; bnd++) {
				const a0 = bnd * parBande, a1 = Math.min(pts.length - 1, a0 + parBande); if (a1 <= a0) break;
				const k = 1 - bnd / bandes;
				c.beginPath(); c.moveTo(pts[a0][0], pts[a0][1]);
				for (let q = a0 + 1; q <= a1; q++) c.lineTo(pts[q][0], pts[q][1]);
				c.lineCap = 'round'; c.lineJoin = 'round';
				c.strokeStyle = teinte(h, 100, 58, 0.16 * k); c.lineWidth = Math.min(r0, 24) * 2.2 * (0.5 + 0.5 * k); c.stroke();
				c.strokeStyle = teinte(h, 100, 64, 0.55 * k * k); c.lineWidth = Math.max(3, Math.min(r0, 24) * 0.9 * k); c.stroke();
			}
		}
		// l'éclat de chaque rebond récent
		const iFin = compter(tempsRebonds, t);
		for (let j = iFin - 1; j >= 0; j--) {
			const [tr, i, x, y] = S.rebonds[j]; const dt = t - tr; if (dt > 0.4) break;
			const e = Math.exp(-dt / 0.12), s = 26 + 60 * e;
			c.globalAlpha = 0.9 * e; c.drawImage(halo(S.teintes[i] ?? 0, 48, 0.16), x - s, y - s, s * 2, s * 2); c.globalAlpha = 1;
			if (nb < 9) { const ver = Math.atan2(cy - y, cx - x), u = dt / 0.4; for (let m = 0; m < 7; m++) { const an = ver + (hasard(j * 7 + m) - 0.5) * 2.6, d = (40 + 130 * hasard(j * 3 + m)) * pose(u), q = 7 * (1 - u); c.globalAlpha = 1 - u; c.drawImage(halo((S.teintes[i] ?? 0) + m * 12, 32, 0.4), x + Math.cos(an) * d - q, y + Math.sin(an) * d - q, q * 2, q * 2); } c.globalAlpha = 1; }
		}
		// les balles
		for (let i = 0; i < nb; i++) {
			if (S.naissances[i] > t) continue;
			const q = position(t, i); if (!q) continue;
			const [x, y, r] = q;
			if (x < -200 || x > 1280 || y < -200 || y > 2120) continue;
			const h = S.teintes[i], blanche = S.regle === 'naissance' && i === 0;
			c.globalAlpha = 0.75; c.drawImage(halo(h, 48, 0.12), x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2); c.globalAlpha = 1;
			c.globalCompositeOperation = 'source-over';
			// elle s'écrase un instant contre l'anneau, puis reprend sa forme
			const dernierChoc = [...chocs].reverse().find((q2) => q2[1] === i), uC = dernierChoc ? t - dernierChoc[0] : 9, ecrase = uC < 0.22 ? 0.26 * Math.exp(-uC / 0.05) * Math.cos(uC * 40) : 0;
			c.save(); c.translate(x, y); if (dernierChoc && ecrase) { const an = Math.atan2(dernierChoc[3] - cy, dernierChoc[2] - cx); c.rotate(an); c.scale(1 - ecrase, 1 + ecrase * 0.8); c.rotate(-an); }
			c.drawImage(blanche ? billeBrillante(h, 64, 92) : billeBrillante(h, 64, 56), -r, -r, r * 2, r * 2); c.restore();
			c.globalCompositeOperation = 'lighter';
			// la balle suivie (la plus ancienne) porte un cercle blanc quand il y en a plusieurs
			if (i === 0 && nb > 1 && S.regle !== 'naissance') { c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 12, 0, Math.PI * 2); c.stroke(); }
		}
		c.restore();
		// l'issue : un éclair au point de sortie
		if (fini) {
			const dt = t - S.fin;
			const ev = S.evasions[0];
			if (S.issue === 'evadee' && ev) {
				const q = position(S.fin, ev[1]);
				if (q) {
					for (let m = 0; m < 40; m++) {
						const ang = 2 * Math.PI * hasard(m * 7.3), v = 150 + 650 * hasard(m * 3.1), al = borne(1 - dt / 1.6);
						if (al <= 0) break;
						const s = 8 + 14 * al;
						c.globalAlpha = al; c.drawImage(halo(S.teinte0 + m * 23, 32, 0.3), q[0] + Math.cos(ang) * v * dt - s, q[1] + Math.sin(ang) * v * dt + 200 * dt * dt - s, s * 2, s * 2);
					}
					c.globalAlpha = 1;
				}
			}
			// 3.34 : la fin est une fête (évadée) ou un piège qui se referme (coincée), jusqu'à la dernière image
			const oy = 1000, k1 = borne((dt - 0.15) / 0.5), gagne = S.issue === 'evadee';
			c.save(); c.translate(cx, oy); c.rotate(dt * (gagne ? 0.22 : -0.1));
			for (let m = 0; m < 14; m++) { c.rotate((2 * Math.PI) / 14); c.fillStyle = gagne ? teinte(S.teinte0 + m * 26, 95, 62, 0.075 * k1) : `rgba(255,70,110,${0.05 * k1})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-120, -1300); c.lineTo(120, -1300); c.closePath(); c.fill(); }
			c.restore();
			for (let m = 0; m < 4; m++) {
				const u = (((dt - 0.1) / 1.7 + m / 4) % 1 + 1) % 1; if (dt < 0.1 + m * 0.4) continue;
				c.strokeStyle = gagne ? teinte(S.teinte0 + m * 60 + dt * 40, 100, 64, 0.5 * (1 - u)) : `rgba(255,80,115,${0.55 * u})`; c.lineWidth = gagne ? 10 * (1 - u) + 2 : 3 + 9 * u;
				c.beginPath(); c.arc(cx, oy, gagne ? 230 + 620 * u : 860 - 520 * u, 0, Math.PI * 2); c.stroke();
			}
			if (gagne) {
				for (let g = 0; g < 9; g++) {   // les gerbes, l'une après l'autre, autour du mot
					const d = dt - 0.2 - g * 0.42; if (d < 0 || d > 1.2) continue;
					const gx = 130 + 820 * hasard(g * 9.1 + 2), gy = hasard(g * 4.7) > 0.5 ? 560 + 260 * hasard(g * 5.3) : 1200 + 300 * hasard(g * 6.1), al = borne(1 - d / 1.2);
					for (let m = 0; m < 24; m++) { const a = (2 * Math.PI * m) / 24, v = 230 + 260 * hasard(g * 31 + m), r = v * (1 - Math.exp(-d * 2.6)) / 1.5, s = 5 + 15 * al; c.globalAlpha = al; c.drawImage(halo(S.teinte0 + g * 47 + m * 3, 32, 0.3), gx + Math.cos(a) * r - s, gy + Math.sin(a) * r + 170 * d * d - s, s * 2, s * 2); }
				}
				for (let m = 0; m < 26; m++) {   // la balle libre tourne autour du mot, sa traînée derrière elle
					const u = dt - 0.35 - m * 0.016; if (u < 0) break;
					const x = cx + 420 * Math.cos(u * 2.1 - 1), y = oy + 290 * Math.sin(u * 3.1 - 0.5), s = (m ? 30 : 58) * (1 - m / 30);
					c.globalAlpha = (1 - m / 26) * Math.min(1, dt * 1.6); c.drawImage(halo(S.teintes[ev?.[1] ?? 0] ?? S.teinte0, 48, m ? 0.2 : 0.4), x - s, y - s, s * 2, s * 2);
					if (!m) { c.globalCompositeOperation = 'source-over'; c.drawImage(billeBrillante(S.teintes[ev?.[1] ?? 0] ?? S.teinte0, 64, 60), x - 24, y - 24, 48, 48); c.globalCompositeOperation = 'lighter'; }
				}
				c.globalAlpha = 1;
			}
			const flash = Math.exp(-dt / 0.25) * 0.35;
			c.fillStyle = `rgba(255,255,255,${flash})`; c.fillRect(0, 0, 1080, 1920);
		}
		c.globalCompositeOperation = 'source-over';
	};

	// les compteurs
	const nbRebonds = compter(tempsRebonds, Math.min(t, S.fin + 0.01));
	const dernier = nbRebonds > 0 ? tempsRebonds[nbRebonds - 1] : -9;
	const pop = 1 + 0.18 * Math.exp(-Math.max(0, t - dernier) / 0.1);
	let deuxieme: [string, string] = ['Balles', '1'];
	if (S.regle === 'couches') deuxieme = ['Anneaux', String(S.anneaux.filter((a) => a.casse === null || a.casse > t).length)];
	else if (S.regle === 'naissance') deuxieme = ['Balles', String(S.naissances.filter((x) => x <= Math.min(t, S.fin)).length)];
	else if (S.regle === 'grossit') { const q = position(Math.min(t, S.fin), 0); deuxieme = ['Taille', '×' + ((q ? q[2] : S.rayon0) / S.rayon0).toLocaleString('fr-FR', {maximumFractionDigits: 1, minimumFractionDigits: 1})]; }
	else if (S.regle === 'accelere') deuxieme = ['Vitesse', '×' + (nbRebonds ? S.vitesses?.[nbRebonds - 1] ?? S.rebonds[nbRebonds - 1][4] / Math.max(1, S.vitesse0) : 1).toLocaleString('fr-FR', {maximumFractionDigits: 1, minimumFractionDigits: 1})];
	const chrono = Math.min(t, S.fin);
	const kFin = ressort(t, S.fin + 0.15, 170, 11);
	const titre = typo(accroche || S.accroche);
	const fin = finTexte || (S.issue === 'evadee' ? 'Évadée !' : 'Coincée !');
	const pilule = (nom: string, val: string, k = 1) => (
		<div style={{display: 'flex', alignItems: 'baseline', gap: 16, padding: '14px 28px', borderRadius: 999, background: 'rgba(20,22,40,0.82)', border: '2px solid rgba(255,255,255,0.14)', boxShadow: '0 8px 30px rgba(0,0,0,0.4)'}}>
			<span style={{fontFamily: INTER, fontWeight: 700, fontSize: 40, color: '#e8ebff'}}>{nom}</span>
			<span style={{fontFamily: INTER, fontWeight: 900, fontSize: 46, color: '#FFD23F', fontVariantNumeric: 'tabular-nums', display: 'inline-block', transform: `scale(${k})`}}>{val}</span>
		</div>
	);
	return (
		<AbsoluteFill style={{background: '#070812'}}>
			<ToilePhysique dessin={dessin} />
			<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
				<div style={{marginTop: 190, width: 980, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: titre.length > 34 ? 70 : 84, lineHeight: 1.08, color: '#fff', letterSpacing: -1, textShadow: '0 0 30px rgba(140,160,255,0.55), 0 6px 0 rgba(0,0,0,0.4)', textWrap: 'balance'} as React.CSSProperties}><TitreVivant texte={titre} t={t} /></div>
				<div style={{marginTop: 26, display: 'flex', gap: 22}}>
					{pilule('Rebonds', nbRebonds.toLocaleString('fr-FR'), pop)}
					{pilule(deuxieme[0], deuxieme[1], S.regle === 'couches' ? 1 + 0.55 * Math.exp(-(t - tB) / 0.16) : 1)}
					{pilule('Temps', `${Math.floor(chrono / 60)}:${String(Math.floor(chrono % 60)).padStart(2, '0')}`)}
				</div>
				{/* 3.33 : la règle sous les compteurs (avant, sous le cercle : la légende des applications la cachait) */}
				<div style={{marginTop: 18, maxWidth: 960, textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 700, fontSize: 38, lineHeight: 1.15, color: 'rgba(235,238,255,0.92)', opacity: fini ? 0 : 1}}>{typo(regleTexte || S.regleTexte)}</div>
			</AbsoluteFill>
			{fini && (
				<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', pointerEvents: 'none'}}>
					<div style={{marginTop: 80, textAlign: 'center', transform: `scale(${((0.4 + 0.6 * kFin) * (1 + 0.025 * Math.sin((t - S.fin) * 5.2) * borne(t - S.fin - 0.7))).toFixed(4)}) rotate(${(-2 + 1.2 * Math.sin((t - S.fin) * 1.9)).toFixed(2)}deg)`, opacity: borne(kFin * 1.6)}}>
						<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 150, lineHeight: 1, color: S.issue === 'evadee' ? '#FFD23F' : '#ff6b8b', textShadow: '0 0 40px rgba(255,210,63,0.55), 0 10px 0 rgba(0,0,0,0.45)'}}>{typo(fin)}</div>
						<div style={{marginTop: 26, display: 'inline-block', padding: '14px 30px', borderRadius: 20, background: 'rgba(0,0,0,0.6)', fontFamily: INTER, fontWeight: 800, fontSize: 48, color: '#fff'}}>
							{`${nbRebonds.toLocaleString('fr-FR')} rebonds · ${Math.round(S.fin)} secondes`}
						</div>
					</div>
				</AbsoluteFill>
			)}
			{graineVisible && <div style={{position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 26, color: 'rgba(200,205,235,0.45)'}}>{`Calculé par la physique · tirage n° ${S.graine}`}</div>}
		</AbsoluteFill>
	);
};
