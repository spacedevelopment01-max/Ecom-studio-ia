// Famille A : les dessins qui se tracent tout seuls (la roue dentée et son stylo sur le papier, la bille d'acier dans le sable).
import {CX, CY, H, L, TAU, borne, doux, entier, entre, mod, parmi, signe, type Motif} from './outils';
import {anneau, chemin, cumul, feuilleNeuve, nuance, ombre, ombrePlate, piece, poser, rectangle, roue, sillon, type C, type P2} from './matieres';

const ENCRES = [['#1d4fb8', '#d7263d', '#1c8c5a', '#7a2fb0'], ['#0e6f8f', '#e0562b', '#5a2ca0', '#c02a6b'], ['#c2185b', '#1565c0', '#2e7d32', '#ef6c00'], ['#22306e', '#c4452f', '#0b7a75', '#a2366f']];

/** Le spirographe : la petite roue dentée roule dans la grande, le stylo trace sa courbe à l'encre ; la feuille pleine est remplacée. */
const spirographe: Motif = {
	id: 'spirographe', nom: 'Le spirographe', sol: ['papier'],
	reglages: (r) => {
		const [R, q] = parmi(r, [[7, 3], [8, 3], [9, 4], [10, 3], [11, 4], [12, 5], [13, 5], [10, 7], [8, 5], [9, 5], [11, 5], [13, 4]]);
		const nb = entier(r, 3, 4), d0 = entre(r, 0.80, 0.90);
		return {R, q, E: 392 / R, nb, trous: Array.from({length: 4}, (_, i) => d0 - i * entre(r, 0.13, 0.19)), encres: parmi(r, ENCRES), tour: entre(r, 9.5, 12), dents: Math.round(104 / R), plastique: parmi(r, ['#2f8fd8', '#e2483d', '#1fa58a', '#8a5bd0'])};
	},
	fixe: (c, p) => {
		const g = anneau(CX, CY, 0, 430), trou = roue(CX, CY, 392, p.R * p.dents, 392 / (p.R * p.dents) * 1.7, 0), a = new Path2D(); a.addPath(g); a.addPath(trou);
		ombrePlate(c, a, 9, 0); c.save(); c.translate(4, 6); c.globalAlpha = 0.16; c.fillStyle = '#12060c'; c.fill(a, 'evenodd'); c.restore(); c.save(); c.globalAlpha = 0.40; c.fillStyle = p.plastique; c.fill(a, 'evenodd'); c.restore();
		c.save(); c.clip(a, 'evenodd'); c.lineWidth = 4; c.translate(1.2, 1.6); c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(a); c.translate(-2.4, -3.2); c.strokeStyle = nuance(p.plastique, -0.45); c.globalAlpha = 0.6; c.stroke(a); c.restore();
	},
	dessiner: (c, t, p) => {
		const T = p.nb * p.tour + 1.5, tt = t + p.tour * 1.55, n = Math.floor(tt / T), u = tt - n * T, i = Math.min(p.nb - 1, Math.floor(u / p.tour)), fini = u >= p.nb * p.tour, f = fini ? 1 : doux((u - i * p.tour - 0.3) / (p.tour - 0.5)) * 0.25 + 0.75 * borne((u - i * p.tour - 0.3) / (p.tour - 0.5)), {R, q, E} = p;
		const pt = (d: number, th: number): P2 => [CX + E * ((R - q) * Math.cos(th) + d * q * Math.cos(((R - q) / q) * th)), CY + E * ((R - q) * Math.sin(th) - d * q * Math.sin(((R - q) / q) * th))];
		const courbe = (k: number, fin: number) => { const P: P2[] = [], N = Math.max(2, Math.ceil(q * 150 * fin)); for (let j = 0; j <= N; j++) P.push(pt(p.trous[k], (TAU * q * fin * j) / N)); return chemin(P); };
		const encre = (g: C, k: number, fin: number) => { const h = courbe(k, fin); g.lineJoin = g.lineCap = 'round'; g.globalCompositeOperation = 'multiply'; g.strokeStyle = p.encres[mod(k + n, 4)]; g.globalAlpha = 0.92; g.lineWidth = 4.2; g.stroke(h); g.globalAlpha = 1; };
		c.globalCompositeOperation = 'multiply'; c.drawImage(cumul(p, 'f' + n, fini ? p.nb : i, (g, k) => encre(g, k, 1)), 0, 0); c.globalCompositeOperation = 'source-over'; if (!fini && f > 0) { encre(c, i, f); c.globalCompositeOperation = 'source-over'; }
		if (fini) feuilleNeuve(c, doux((u - p.nb * p.tour - 0.25) / 1.15));
		if (fini) { /* l'anneau reste par-dessus la feuille qui glisse */ spirographe.fixe!(c, p); }
		// la petite roue, transparente, et ses trous
		const k = fini ? 0 : i, th = fini ? 0 : TAU * q * f, x = CX + E * (R - q) * Math.cos(th), y = CY + E * (R - q) * Math.sin(th), a = -((R - q) / q) * th, z = q * p.dents, m = (392 / (R * p.dents)) * 1.7, rr = E * q, w = roue(x, y, rr, z, m, a + Math.PI / z);
		for (let h = 0; h < 11; h++) { const d = 0.92 - h * 0.075, b = a + (h % 2 ? 0.14 : 0) + (h % 3) * 0.05 * 0, X = x + rr * d * Math.cos(b), Y = y + rr * d * Math.sin(b); w.moveTo(X + 6.5, Y); w.arc(X, Y, 6.5, 0, -TAU, true); w.closePath(); }
		c.save(); c.translate(5, 7); c.globalAlpha = 0.18; c.fillStyle = '#12060c'; c.fill(w); c.restore(); c.save(); c.globalAlpha = 0.44; c.fillStyle = p.plastique; c.fill(w); c.restore();
		c.save(); c.clip(w); c.lineWidth = 4; c.translate(1.2, 1.6); c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(w); c.translate(-2.4, -3.2); c.globalAlpha = 0.65; c.strokeStyle = nuance(p.plastique, -0.45); c.stroke(w); c.restore();
		// le stylo, penché vers nous
		const [sx, sy] = pt(p.trous[k], th), leve = fini ? 60 : 46 * (1 - borne((u - i * p.tour) / 0.3)), X = sx + leve * 0.2, Y = sy - leve * 0.6, coul = p.encres[mod(k + n, 4)];
		const ax = 0.62, ay = -0.52, bout = (d: number): P2 => [X + ax * d, Y + ay * d];
		c.save(); c.globalAlpha = 0.24; c.strokeStyle = '#12060c'; c.lineCap = 'round'; c.lineWidth = 24; c.beginPath(); c.moveTo(sx + 18 + leve * 0.4, sy + 14 + leve * 0.5); c.lineTo(sx + 250, sy - 30); c.stroke(); c.restore();
		const cone = (d0: number, d1: number, r0: number, r1: number, co: string) => { const [x0, y0] = bout(d0), [x1, y1] = bout(d1), nx = 0.64, ny = 0.77, g = c.createLinearGradient(x0 - nx * r1, y0 - ny * r1, x0 + nx * r1, y0 + ny * r1); g.addColorStop(0, nuance(co, 0.25)); g.addColorStop(0.28, nuance(co, 0.6)); g.addColorStop(0.5, co); g.addColorStop(1, nuance(co, -0.5)); c.fillStyle = g; c.beginPath(); c.moveTo(x0 - nx * r0, y0 - ny * r0); c.lineTo(x1 - nx * r1, y1 - ny * r1); c.lineTo(x1 + nx * r1, y1 + ny * r1); c.lineTo(x0 + nx * r0, y0 + ny * r0); c.closePath(); c.fill(); };
		cone(0, 16, 1.6, 3.4, '#8d939c'); cone(15, 52, 4.5, 12, '#d9dde3'); cone(50, 235, 14, 17, coul); cone(120, 128, 15.4, 15.6, '#f2f3f5'); cone(230, 262, 17.5, 18, nuance(coul, -0.35));
	},
};

/** La rose dans le sable : une bille d'acier creuse ses pétales, couche après couche ; une règle de bois lisse tout, et elle recommence. */
const rose: Motif = {
	id: 'rose-polaire', nom: 'La rose dans le sable', sol: ['sable'],
	reglages: (r) => { const k0 = entier(r, 0, 5); return {ks: [3, 4, 5, 7, 2.5, 3.5].map((_, i, a) => a[(i * 5 + k0) % 6]), couches: entier(r, 3, 4), trace: entre(r, 9, 12), sens: signe(r), rot: entre(r, 0, TAU), ecart: entre(r, 0.13, 0.17), tour: entre(r, 0.22, 0.4)}; },
	dessiner: (c, t, p) => {
		const T = p.couches * p.trace + 2.6, tt = t + p.trace * 1.45, n = Math.floor(tt / T), u = tt - n * T, k = p.ks[mod(n, 6)], fini = u >= p.couches * p.trace, i = Math.min(p.couches - 1, Math.floor(u / p.trace)), f = fini ? 1 : borne((u - i * p.trace) / p.trace), periode = k % 1 ? 4 * Math.PI : k % 2 ? Math.PI : TAU;
		const pt = (j: number, th: number): P2 => { const R = 408 * (1 - j * p.ecart), a = th + p.rot + p.sens * j * p.tour, d = R * Math.cos(k * th); return [CX + d * Math.cos(a) * p.sens, CY + d * Math.sin(a)]; };
		const courbe = (j: number, fin: number) => { const P: P2[] = [], N = Math.max(2, Math.ceil(620 * fin)); for (let q = 0; q <= N; q++) P.push(pt(j, (periode * fin * q) / N)); return chemin(P); };
		const lisse = fini ? doux((u - p.couches * p.trace - 0.6) / 1.6) : 0, bord = 36 + lisse * 1010;
		c.save(); if (lisse > 0) { c.beginPath(); c.rect(bord, 0, L, H); c.clip(); }
		c.drawImage(cumul(p, 'r' + n, fini ? p.couches : i, (g, j) => sillon(g, courbe(j, 1), 15)), 0, 0); if (!fini && f > 0) sillon(c, courbe(i, f), 15); c.restore();
		if (lisse > 0 && lisse < 1) { const b = rectangle(bord, CY, 34, 872, 6); piece(c, b, '#c98a55', {ep: 12, haut: 4, genre: 'bois', force: 0.5}); }
		const [x, y] = fini ? pt(i, periode) : pt(i, periode * f), leve = fini ? doux((u - p.couches * p.trace) / 0.5) * (1 - doux((u - p.couches * p.trace - 2.1) / 0.5)) : 0, [x2, y2] = fini ? pt(0, 0) : [x, y], v = fini ? doux((u - p.couches * p.trace - 0.4) / 1.7) : 0;
		const X = x + (x2 - x) * v, Y = y + (y2 - y) * v; ombre(c, X, Y, 22, leve * 90, 0.5); poser(c, 'acier', '#d5d9df', X, Y - leve * 34, 22 * (1 + leve * 0.16));
	},
};
export const MOTIFS_A: Motif[] = [spirographe, rose];
