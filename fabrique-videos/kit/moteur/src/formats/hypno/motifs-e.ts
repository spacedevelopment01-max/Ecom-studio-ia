// Famille E : la géométrie et les courbes, en vraies matières : sable coloré versé d'un pendule, encre de l'harmonographe, tournesol de perles, carrés de
// papier, cerceaux de bois, fils tendus entre des clous, élastiques, kaléidoscope, sucette, pétales qui tournent sur l'eau, pluie sur l'étang, relief de papier.
import {CX, CY, H, L, TAU, borne, doux, entier, entre, hasard, mod, parmi, signe, type Motif} from './outils';
import {anneau, chemin, clou, cone, cumul, degrade, feuille, feuilleNeuve, fil, grain, metalTourne, nuance, ombre, ombrePlate, PEINTURES, piece, poser, PROFONDEURS, rectangle, rond, tige, tirer, type C, type P2} from './matieres';
import {rvb} from '../../relief';

const LAITON = '#d3a24a', ACIER = '#c3c9d1';
const pgcd = (a: number, b: number): number => (b ? pgcd(b, a % b) : a);

/* ---------- 1. Le pendule de sable ---------- */
const lissajous: Motif = {
	id: 'lissajous', nom: 'Le pendule de sable', sol: ['ardoise', 'nuit', 'noyer'],
	reglages: (r) => { const [a, b] = parmi(r, [[3, 2], [5, 4], [3, 4], [4, 5], [5, 3], [2, 3], [4, 3], [1, 2]]); return {a, b, vit: entre(r, 1.05, 1.35) * (3.2 / Math.hypot(a, b)), der: entre(r, 0.035, 0.055) * signe(r), am: entre(r, 0.010, 0.018), Ax: entre(r, 425, 450), Ay: entre(r, 372, 392), ph: entre(r, 0, TAU), T: entre(r, 19, 24), pal: tirer(r, parmi(r, PEINTURES)), tours: entre(r, 0.5, 1)}; },
	dessiner: (c, t, p) => {
		const T = p.T + 2.6, tt = t + p.T * 0.55, n = Math.floor(tt / T), u = tt - n * T, fini = u >= p.T, F = 1 / 12, N = Math.floor(Math.min(u, p.T) / F), pt = (v: number): P2 => { const s = v * p.vit, e = Math.exp(-p.am * v); return [CX + p.Ax * e * Math.sin(p.a * s + p.ph + n), CY + p.Ay * e * Math.sin(p.b * s + p.der * s * 6 + n * 0.7)]; }, coul = (v: number) => degrade(p.pal, n * 0.25 + (p.tours * v) / p.T, true, 40);
		const verse = (g: C, v0: number, v1: number, ombreSeule = false) => {
			const P: P2[] = []; for (let i = 0; i <= 8; i++) P.push(pt(v0 + ((v1 - v0) * i) / 8)); const h = chemin(P), k = coul(v0); g.lineCap = 'butt'; g.lineJoin = 'round'; const tr = (dx: number, dy: number, l: number, co: string | CanvasPattern, a = 1) => { g.save(); g.translate(dx, dy); g.globalAlpha = a; g.strokeStyle = co; g.lineWidth = l; g.stroke(h); g.restore(); };
			if (ombreSeule) { tr(3.4, 4.6, 11, '#1a0c14'); return; } tr(0, 0, 10.5, grain(g, nuance(k, -0.22), 'feutre')); tr(-1, -1.4, 7, grain(g, k, 'feutre')); tr(-2, -2.8, 2.6, grain(g, nuance(k, 0.45), 'feutre'), 0.9);
			for (let i = 0; i < 7; i++) { const q = v0 * 60 + i, m = v0 + (v1 - v0) * hasard(q), [x, y] = pt(m), d = 6 + 10 * hasard(q + 0.3) ** 2, a = TAU * hasard(q + 0.7); g.fillStyle = nuance(k, hasard(q + 0.9) < 0.5 ? 0.25 : -0.1); g.fillRect(x + d * Math.cos(a), y + d * Math.sin(a), 2, 2); }
		};
		// une règle de bois pousse le sable quand le dessin est plein
		const lisse = fini ? doux((u - p.T - 0.5) / 1.7) : 0, bord = 30 + lisse * 1022; c.save(); if (lisse > 0) { c.beginPath(); c.rect(bord, 0, L, H); c.clip(); } const nb = fini ? Math.floor(p.T / F) : N; c.globalAlpha = 0.42; c.drawImage(cumul(p, 'o' + n, nb, (g, k) => verse(g, (k - 0.1) * F, (k + 1) * F, true)), 0, 0); c.globalAlpha = 1; c.drawImage(cumul(p, 's' + n, nb, (g, k) => verse(g, (k - 0.1) * F, (k + 1) * F)), 0, 0); if (!fini && u > N * F) verse(c, (N - 0.1) * F, u); c.restore();
		if (lisse > 0 && lisse < 1) { const m = 16 + 20 * lisse; for (let k = 0; k < 60; k++) { const y = 50 + 860 * (k / 60) + 8 * Math.sin(k), a = hasard(k + 3); c.fillStyle = nuance(p.pal[k % 8], a < 0.5 ? 0.1 : -0.1); c.beginPath(); c.ellipse(bord + 14 + a * m, y, 9 + a * 6, 11, 0, 0, TAU); c.fill(); } piece(c, rectangle(bord, CY, 34, 876, 6), '#c98a55', {ep: 12, haut: 4, genre: 'bois', force: 0.5}); }
		// le cône de laiton, pendu à son fil ; il s'écarte pendant qu'on lisse
		const [x1, y1] = pt(fini ? p.T : u), [x0, y0] = pt(0), w = fini ? doux((u - p.T) / 2.4) : 0, X = x1 + (x0 - x1) * w, Y = y1 + (y0 - y1) * w - 24 - 180 * Math.sin(Math.PI * w), px = (X - CX) * 0.10, py = (Y - CY) * 0.10 - 10;
		c.save(); c.globalAlpha = 0.34; c.drawImage(ombreCone(), X + 14, Y + 34, 128, 128); c.restore(); const fx = X + px * 3.2, fy = Y + py * 3.2; if (!fini) { c.strokeStyle = coul(u); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y); c.lineTo(x1, y1 - 2); c.stroke(); }
		ombre(c, X, Y, 6, 0, 0); cone(c, X + px * 0.9, Y + py * 0.9, 48, X, Y + 4, 6, LAITON); piece(c, anneau(X + px, Y + py, 38, 52), LAITON, {ep: 6, haut: 0, force: 0, dessus: metalTourne(c, CX, CY, LAITON)}); c.fillStyle = grain(c, coul(fini ? p.T : u + 0.8), 'feutre'); c.beginPath(); c.arc(X + px, Y + py, 38, 0, TAU); c.fill(); c.save(); c.beginPath(); c.arc(X + px, Y + py, 38, 0, TAU); c.clip(); c.strokeStyle = 'rgba(12,4,8,.34)'; c.lineWidth = 12; c.beginPath(); c.arc(X + px + 6, Y + py + 8, 46, 0, TAU); c.stroke(); c.restore();
		c.strokeStyle = 'rgba(244,236,220,.95)'; c.lineWidth = 2.4; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k * TAU) / 3; c.beginPath(); c.moveTo(X + px + 45 * Math.cos(a), Y + py + 45 * Math.sin(a)); c.lineTo(fx, fy); c.stroke(); } const dl = Math.hypot(fx - CX, fy + 900) || 1; c.lineWidth = 3.2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + ((CX - fx) / dl) * 1700, fy + ((-900 - fy) / dl) * 1700); c.stroke(); clou(c, fx, fy, 7, 40);
	},
};
let OC: HTMLCanvasElement | null = null;
const ombreCone = () => { if (OC) return OC; OC = document.createElement('canvas'); OC.width = OC.height = 64; const g = OC.getContext('2d')!, im = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const d = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32, k = i * 4; im.data[k] = 14; im.data[k + 1] = 6; im.data[k + 2] = 12; im.data[k + 3] = 255 * borne((1 - d) * 1.9); } g.putImageData(im, 0, 0); return OC; };

/* ---------- 2. L'harmonographe ---------- */
const RAPPORTS = [[2, 3], [3, 2], [3, 4], [2, 1], [1, 3], [4, 3], [3, 1], [1, 2], [2, 5], [5, 4]], ENCRES = [['#1d4fb8', '#7a2fb0', '#c02a6b'], ['#0e6f8f', '#1c8c5a', '#1d4fb8'], ['#c2185b', '#e0562b', '#8a2fb0'], ['#22306e', '#0b7a75', '#a2366f'], ['#b3261e', '#d9791a', '#8a1f5c']];
/** Deux pendules amortis tiennent une plume de laiton : la rosace s'enroule vers le centre, puis une feuille neuve arrive. */
const harmonographe: Motif = {
	id: 'harmonographe', nom: "L'harmonographe", sol: ['papier'],
	reglages: (r) => ({d: entre(r, 0.0052, 0.0075), T: entre(r, 17, 21), rythme: entre(r, 17, 21), encres: tirer(r, ENCRES as any), sel: entre(r, 0, 1000), det: entre(r, 0.012, 0.032)}),
	dessiner: (c, t, p) => {
		const T = p.T + 1.9, tt = t + p.T * 0.6, n = Math.floor(tt / T), u = tt - n * T, fini = u >= p.T, hs = (j: number) => hasard(p.sel + n * 13.37 + j * 1.91), [fa, fb] = RAPPORTS[Math.floor(hs(0) * RAPPORTS.length) % RAPPORTS.length], F = [1, 2, 3, 4].map((j) => (j % 2 ? fa : fb) + (hs(j) - 0.5) * p.det), Q = [5, 6, 7, 8].map((j) => hs(j) * TAU), w = 0.45 + 0.25 * hs(9), enc = p.encres[mod(n, p.encres.length)];
		const pt = (v: number): P2 => { const e = Math.exp(-p.d * v), e2 = Math.exp(-p.d * 1.3 * v); return [CX + 446 * (w * Math.sin(F[0] * v * 0.5 + Q[0]) * e + (1 - w) * Math.sin(F[1] * v * 0.5 + Q[1]) * e2), CY + 392 * ((1 - w) * Math.sin(F[2] * v * 0.5 + Q[2]) * e2 + w * Math.sin(F[3] * v * 0.5 + Q[3]) * e)]; };
		const pas = 1.6, fin = (Math.min(u, p.T) - 0.25) * p.rythme, N = Math.max(0, Math.floor(fin / pas)), trace = (g: C, v0: number, v1: number) => { const P: P2[] = [], m = Math.max(2, Math.ceil((v1 - v0) / 0.06)); for (let i = 0; i <= m; i++) P.push(pt(v0 + ((v1 - v0) * i) / m)); g.globalCompositeOperation = 'multiply'; g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = degrade(enc, v0 / (p.T * p.rythme), false, 40); g.globalAlpha = 0.88; g.lineWidth = 3; g.stroke(chemin(P)); g.globalAlpha = 1; };
		c.globalCompositeOperation = 'multiply'; c.drawImage(cumul(p, 'h' + n, N, (g, k) => trace(g, k * pas, (k + 1) * pas)), 0, 0); if (!fini && fin > N * pas + 0.05) trace(c, N * pas, fin); c.globalCompositeOperation = 'source-over'; if (fini) feuilleNeuve(c, doux((u - p.T - 0.35) / 1.2));
		// la plume, portée par deux longs bras de laiton articulés
		const v = Math.max(0, fin), [x, y] = pt(v), leve = fini ? doux((u - p.T) / 0.4) : 1 - borne(u / 0.25), X = x, Y = y - leve * 26, h = 30 + leve * 40, br: [number, number][] = [[-70, 150 + (y - CY) * 0.12], [1150, 60 + (y - CY) * 0.12]];
		for (const [bx, by] of br) { c.strokeStyle = 'rgba(14,6,12,.20)'; c.lineCap = 'butt'; c.lineWidth = 15; c.beginPath(); c.moveTo(bx + h * 0.6, by + h); c.lineTo(X + h * 0.6, Y + h); c.stroke(); } br.forEach(([bx, by], i) => tige(c, bx, by, X, Y - i * 6, 7.5, 'laiton', LAITON, 0, 0)); ombre(c, x, y, 13, leve * 30, 0.5); piece(c, rond(X, Y - 4, 27), LAITON, {ep: 8, haut: 8, force: 0.3, dessus: metalTourne(c, CX, CY, LAITON)}); poser(c, 'acier', ACIER, X, Y - 4, 11); poser(c, 'laque', degrade(enc, borne(u / p.T), false, 40), X, Y - 4, 6);
	},
};

/* ---------- 3. Le tournesol ---------- */
const OR = Math.PI * (3 - Math.sqrt(5));
/** Des perles rangées comme les graines d'un tournesol : l'angle varie à peine, et les spirales se tordent d'un sens dans l'autre. */
const tournesol: Motif = {
	id: 'tournesol', nom: 'Le tournesol de perles', sol: ['nuit', 'noyer', 'marbre', 'ardoise'],
	reglages: (r) => ({N: entier(r, 520, 680), amp: entre(r, 0.004, 0.009), w: entre(r, 0.09, 0.15), ph: entre(r, 0, TAU), rot: entre(r, 0.05, 0.11) * signe(r), mod: parmi(r, [8, 13, 21, 34]), pal: tirer(r, parmi(r, PEINTURES)), vague: entre(r, 1.0, 1.6), matiere: parmi(r, ['perle', 'laque', 'bois'])}),
	dessiner: (c, t, p) => {
		const al = OR + p.amp * Math.sin(t * p.w * TAU * 0.4 + p.ph), R = 418, e = R / Math.sqrt(p.N), Q: [number, number, number, string][] = []; for (let i = 1; i <= p.N; i++) { const s = Math.sqrt(i), o = Math.sin(t * p.vague - s * 0.42), a = i * al + t * p.rot; Q.push([CX + e * s * Math.cos(a), CY + e * s * Math.sin(a), e * (0.70 + 0.16 * (i / p.N)) * (1 + 0.10 * o), p.pal[(i % p.mod) % 8]]); }
		for (const [x, y, r] of Q) ombre(c, x, y, r, 3, 0.5); for (const [x, y, r, k] of Q) poser(c, p.matiere, k, x, y, r);
	},
};

/* ---------- 4. Les papiers tordus ---------- */
/** Des polygones de papier empilés : chacun pose ses coins sur les côtés du précédent, la torsion respire et dessine des spirales. */
const polygonesEmboites: Motif = {
	id: 'polygones-emboites', nom: 'Les papiers tordus', sol: ['papier'],
	reglages: (r) => ({n: parmi(r, [3, 4, 4, 5, 6]), w: entre(r, 0.24, 0.34), ph: entre(r, 0, TAU), rot: entre(r, 0.04, 0.1) * signe(r), sens: signe(r), pal: tirer(r, parmi(r, PEINTURES)), duo: r() < 0.4 ? parmi(r, ['#fbf3e2', '#22242e']) : '', bande: parmi(r, [1, 1, 2])}),
	dessiner: (c, t, p) => {
		let lam = 0.075 + 0.11 * (0.5 + 0.5 * Math.sin(t * p.w + p.ph)); if (p.sens < 0) lam = 1 - lam; const n = p.n; let V: P2[] = Array.from({length: n}, (_, i) => { const a = t * p.rot + (i * TAU) / n - Math.PI / 2; return [CX + (n === 3 ? 1500 : 860) * Math.cos(a), CY + (n === 3 ? 1500 : 860) * Math.sin(a)]; }); c.fillStyle = nuance(p.pal[7], -0.1); c.fillRect(0, 0, L, H);
		for (let k = 0; k < 120; k++) { const R = Math.hypot(V[0][0] - CX, V[0][1] - CY); if (R < 7) break; const q = chemin(V, true), co = p.duo && k % 2 ? p.duo : p.pal[Math.floor(k / p.bande) % 8], h = 4 + 9 * borne(R / 420); c.save(); c.fillStyle = 'rgba(14,6,14,.20)'; c.translate(h * 0.5, h * 0.7); c.fill(q); if (R > 60) { c.translate(h * 0.4, h * 0.56); c.fill(q); } c.restore(); c.save(); c.translate(-0.9, -1.3); c.fillStyle = nuance(co, 0.55); c.fill(q); c.restore(); c.fillStyle = grain(c, co, 'papier'); c.fill(q); V = V.map(([x, y], i): P2 => { const [a, b] = V[(i + 1) % n]; return [x + (a - x) * lam, y + (b - y) * lam]; }); }
	},
};

/* ---------- 5. Le puits de cerceaux ---------- */
/** Des cerceaux de bois peint, garnis de perles, montent sans fin du fond d'un puits ; leurs perles dessinent des spirales. */
const tunnelDeCercles: Motif = {
	id: 'tunnel-de-cercles', nom: 'Le puits de cerceaux', sol: ['nuit', 'prune', 'ardoise'],
	reglages: (r) => { const forme = parmi(r, [0, 0, 0, 3, 4, 6]); return {q: entre(r, 1.20, 1.27), m: forme ? forme * parmi(r, [1, 2]) : entier(r, 8, 13), forme, twist: entre(r, 0.12, 0.28) * signe(r), v: entre(r, 0.55, 0.85), rot: entre(r, 0.06, 0.16) * signe(r), pal: tirer(r, parmi(r, PEINTURES)), matiere: parmi(r, ['laque', 'perle', 'laiton'])}; },
	dessiner: (c, t, p) => {
		const z = t * p.v, lq = Math.log(p.q), k0 = Math.ceil(z - Math.log(900 / 7) / lq), k1 = Math.floor(z);
		for (let k = k1; k >= k0; k--) { const r = 7 * Math.pow(p.q, z - k), a0 = k * p.twist + t * p.rot, co = p.pal[mod(k, 8)], l = Math.max(1.6, r * 0.052), h = r * 0.085, q = new Path2D(); if (!p.forme) q.arc(CX, CY, r, 0, TAU); else { for (let i = 0; i < p.forme; i++) { const a = a0 + (i * TAU) / p.forme; if (i) q.lineTo(CX + r * Math.cos(a), CY + r * Math.sin(a)); else q.moveTo(CX + r * Math.cos(a), CY + r * Math.sin(a)); } q.closePath(); } fil(c, q, co, l, h, false, 0.36); const rb = r * 0.066; if (rb < 1) continue; const B = Array.from({length: p.m}, (_, j): P2 => { const a = a0 + (j * TAU) / p.m, d = p.forme && j % (p.m / p.forme) ? Math.cos(Math.PI / p.forme) : 1; return [CX + r * d * Math.cos(a), CY + r * d * Math.sin(a)]; }).filter(([x, y]) => x > -80 && x < L + 80 && y > -80 && y < H + 80); for (const [x, y] of B) ombre(c, x, y, rb, h, 0.42); for (const [x, y] of B) poser(c, p.matiere, p.matiere === 'laiton' ? LAITON : p.pal[mod(k + 3, 8)], x, y, rb); }
	},
};

/* ---------- 6. Les fils tendus ---------- */
/** Un cercle de clous de laiton, des fils tendus d'un clou à l'autre : la table change doucement, et la figure passe d'un cœur à une rosace. */
const tablesDeMultiplication: Motif = {
	id: 'tables-de-multiplication', nom: 'Les fils tendus', sol: ['noyer', 'ardoise', 'nuit'],
	reglages: (r) => ({N: parmi(r, [120, 144, 160]), m0: entre(r, 1.9, 6), vit: entre(r, 0.035, 0.055), pal: tirer(r, parmi(r, PEINTURES)), etendue: entre(r, 0.35, 0.9), R: 412}),
	fixe: (c, p) => { for (let i = 0; i < p.N; i++) { const a = (TAU * i) / p.N - Math.PI / 2; clou(c, CX + (p.R + 9) * Math.cos(a), CY + (p.R + 9) * Math.sin(a), 5.4, 6); } },
	dessiner: (c, t, p) => {
		const m = p.m0 + p.vit * t, R = p.R, F: [number, number, number, number, string][] = []; for (let i = 1; i < p.N; i++) { const a = (TAU * i) / p.N - Math.PI / 2, b = (TAU * i * m) / p.N - Math.PI / 2; F.push([CX + R * Math.cos(a), CY + R * Math.sin(a), CX + R * Math.cos(b), CY + R * Math.sin(b), degrade(p.pal, (p.etendue * i) / p.N, true, 40)]); }
		c.lineCap = 'butt'; const trait = (dx: number, dy: number, l: number, k: string, [x0, y0, x1, y1]: any) => { c.strokeStyle = k; c.lineWidth = l; c.beginPath(); c.moveTo(x0 + dx, y0 + dy); c.lineTo(x1 + dx, y1 + dy); c.stroke(); }; c.globalAlpha = 0.24; for (const f of F) trait(5, 7, 3.2, '#12060c', f); c.globalAlpha = 1; for (const f of F) { trait(0, 0, 3.6, nuance(f[4], -0.45), f); trait(-0.6, -0.9, 1.9, nuance(f[4], 0.15), f); }
	},
};

/* ---------- 7. Les élastiques ---------- */
const TOURS: [number, [number, number][]][] = [[24, [[8, 3], [12, 5], [6, 1], [4, 1], [8, 1], [3, 1]]], [20, [[5, 2], [10, 3], [10, 4], [4, 1], [5, 1]]], [18, [[9, 2], [9, 4], [6, 1], [3, 1], [9, 1]]], [30, [[5, 2], [10, 3], [15, 7], [6, 1], [15, 4], [3, 1]]], [21, [[7, 2], [7, 3], [3, 1], [7, 1]]]];
/** Une couronne de plots de laiton, des élastiques de couleur : à chaque battement, un coin se décroche et saute au plot suivant ; les étoiles tournent. */
const etoileQuiRespire: Motif = {
	id: 'etoile-qui-respire', nom: 'Les élastiques', sol: ['noyer', 'marbre', 'nuit', 'lin'],
	reglages: (r) => { const [P, F] = parmi(r, TOURS), pal = tirer(r, parmi(r, PEINTURES)), L0 = tirer(r, F as any) as unknown as [number, number][], nb = entier(r, 3, 4); return {P, bandes: Array.from({length: nb}, (_, j) => ({n: L0[j % L0.length][0], k: L0[j % L0.length][1], sens: j % 2 ? -1 : 1, c: pal[(j * 3) % 8], dec: entier(r, 0, 20), d: entre(r, 0, 1)})), T: entre(r, 0.30, 0.40), rot: entre(r, 0, TAU)}; },
	fixe: (c, p) => { for (let i = 0; i < p.P; i++) { const a = p.rot + (i * TAU) / p.P, x = CX + 396 * Math.cos(a), y = CY + 396 * Math.sin(a); ombre(c, x, y, 17, 6, 0.5); piece(c, rond(x, y, 18), LAITON, {ep: 6, haut: 0, force: 0.3, dessus: metalTourne(c, CX, CY, LAITON)}); } },
	dessiner: (c, t, p) => {
		p.bandes.forEach((q: any, j: number) => { const u = t / p.T + q.d + 1000, b = Math.floor(u), f = u - b, e = doux(f / 0.62), pas = Math.floor(b / q.n), qui = mod(b, q.n), P: P2[] = []; for (let i = 0; i < q.n; i++) { const m = i < qui ? 1 : i === qui ? e : 0, i0 = q.sens * (pas + m) + q.dec, a = p.rot + ((i * q.k * (p.P / q.n) + i0) * TAU) / p.P, R = 410 + (i === qui ? 30 * Math.sin(Math.PI * borne(f / 0.62)) - 7 * Math.sin(borne((f - 0.62) / 0.38) * TAU) * (1 - f) * 2 : 0); P.push([CX + R * Math.cos(a), CY + R * Math.sin(a)]); } fil(c, chemin(P, true), q.c, 12, 7 + j * 8, false, 0.40); });
		for (let i = 0; i < p.P; i++) { const a = p.rot + (i * TAU) / p.P; poser(c, 'laiton', LAITON, CX + 396 * Math.cos(a), CY + 396 * Math.sin(a), 13); }
	},
};

/* ---------- 8. Le kaléidoscope ---------- */
/** un éclat de verre teinté : la matière, son bord épais, un filet clair sur l'arête */
const eclat = (g: C, q: Path2D, coul: string, r: number, plein: number) => { const d = g.createLinearGradient(-r, -r, r * 0.8, r); d.addColorStop(0, nuance(coul, 0.5)); d.addColorStop(0.5, coul); d.addColorStop(1, nuance(coul, -0.3)); g.globalAlpha = plein; g.fillStyle = d; g.fill(q); g.globalAlpha = 0.9; g.strokeStyle = nuance(coul, -0.42); g.lineWidth = 3.4; g.stroke(q); g.save(); g.clip(q); g.globalAlpha = 0.75; g.translate(1.6, 1.9); g.strokeStyle = nuance(coul, 0.75); g.lineWidth = 2.2; g.stroke(q); g.restore(); g.globalAlpha = 1; };
/** Dans la lunette de laiton : des éclats de verre et des perles glissent dans un coin de miroir, répété six, huit ou dix fois. */
const kaleidoscope: Motif = {
	id: 'kaleidoscope', nom: 'Le kaléidoscope', sol: ['noyer', 'prune', 'nuit'],
	reglages: (r) => { const nb = 19, pal = tirer(r, PEINTURES[parmi(r, [0, 1, 3, 4])]); return {S: parmi(r, [6, 8, 8, 10]), fond: nuance(pal[7], 0.55), formes: Array.from({length: nb}, (_, i) => { const k = i / (nb - 1), perle = i > nb - 8; return {type: perle ? 4 : entier(r, 0, 3), r0: i < 6 ? 60 + i * 72 + entre(r, -20, 20) : i === 6 ? 0 : entre(r, 40, 415), ra: entre(r, 18, 70), f1: entre(r, 0.18, 0.5), p1: entre(r, 0, TAU), f2: entre(r, 0.14, 0.40), p2: entre(r, 0, TAU), taille: perle ? entre(r, 9, 21) : i < 6 ? entre(r, 104, 160) : entre(r, 34, 84), ta: entre(r, 0.06, 0.18), f3: entre(r, 0.2, 0.7) * signe(r), c: pal[(i * 3 + (i >> 3)) % 8], m: parmi(r, ['perle', 'laque', 'verre', 'laiton']), k}; }), rot: entre(r, 0.04, 0.1) * signe(r)}; },
	dessiner: (c, t, p) => {
		const S = p.S, R = 424, a = Math.PI / S, W = R + 4, hw = Math.ceil(Math.sin(a) * W) + 8; if (!p.E) { p.E = document.createElement('canvas'); p.E.width = W; p.E.height = hw; } const g = p.E.getContext('2d') as C; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = p.fond; g.fillRect(0, 0, W, hw); g.lineJoin = 'round';
		for (const f of p.formes) { const rho = Math.abs(f.r0 + f.ra * Math.sin(t * f.f1 + f.p1)), al = a * (0.5 + 0.62 * Math.sin(t * f.f2 + f.p2)), ta = f.taille * (1 + f.ta * Math.sin(t * f.f1 * 1.7 + f.p2)), x = rho * Math.cos(al), y = 4 + rho * Math.sin(al); if (f.type === 4) { ombre(g, x, y, ta, 0, 0.26); poser(g, f.m, f.m === 'laiton' ? LAITON : f.c, x, y, ta); continue; } const q = new Path2D(); if (f.type === 0) q.arc(0, 0, ta * 0.8, 0, TAU); else if (f.type === 1) q.roundRect(-ta, -ta * 0.24, 2 * ta, ta * 0.48, ta * 0.24); else { const nb = f.type === 2 ? 3 : 10; for (let i = 0; i < nb; i++) { const b = (i * TAU) / nb, rr = f.type === 3 && i % 2 ? ta * 0.52 : ta; if (i) q.lineTo(rr * Math.cos(b), rr * Math.sin(b)); else q.moveTo(rr, 0); } q.closePath(); } g.save(); g.translate(x, y); g.rotate(t * f.f3 + f.p1); eclat(g, q, f.c, ta, 0.80); g.restore(); }
		// le coin est coupé net, puis reflété tout autour
		g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-3, 4); g.lineTo(W + 9, 3.2); g.lineTo((W + 9) * Math.cos(a) - Math.sin(a) * 0.8, 4 + (W + 9) * Math.sin(a) + Math.cos(a) * 0.8); g.lineTo(-3, 4.8); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
		ombrePlate(c, rond(CX, CY, R + 28), 30, 0.44); c.save(); c.beginPath(); c.arc(CX, CY, R, 0, TAU); c.clip(); c.fillStyle = p.fond; c.fillRect(CX - R, CY - R, 2 * R, 2 * R); for (let m = 0; m < S; m++) for (const s of [1, -1]) { const b = t * p.rot + 2 * m * a; c.save(); c.transform(Math.cos(b), Math.sin(b), -Math.sin(b) * s, Math.cos(b) * s, CX, CY); c.drawImage(p.E, 0, -4); c.restore(); } c.restore();
		c.save(); c.beginPath(); c.arc(CX, CY, R, 0, TAU); c.clip(); c.strokeStyle = 'rgba(24,10,14,.34)'; c.lineWidth = 26; c.beginPath(); c.arc(CX + 7, CY + 10, R + 6, 0, TAU); c.stroke(); c.restore(); piece(c, anneau(CX, CY, R - 3, R + 28), LAITON, {ep: 9, haut: 0, force: 0, arete: 3, dessus: metalTourne(c, CX, CY, LAITON)});
	},
};

/* ---------- 9. La sucette ---------- */
let BONBON: HTMLCanvasElement | null = null;
/** le bombé et le vernis d'une sucette, peints une seule fois : ils ne tournent pas avec elle */
const vernisBonbon = (R: number) => { if (BONBON) return BONBON; const n = 2 * R + 4; BONBON = document.createElement('canvas'); BONBON.width = BONBON.height = n; const g = BONBON.getContext('2d')!, im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const X = ((i % n) + 0.5 - n / 2) / R, Y = (Math.floor(i / n) + 0.5 - n / 2) / R, d = Math.hypot(X, Y), a = borne((1 - d) * R + 0.5); if (!a) continue; const pente = 0.10 * d + 0.95 * borne((d - 0.82) / 0.18) ** 2, nx = (X / (d || 1)) * pente, ny = (Y / (d || 1)) * pente, l = Math.hypot(nx, ny, 1), v = (0.40 + 0.72 * Math.max(0, (nx * -0.46 + ny * -0.64 + 0.615) / l)) / 0.843, e = X * -0.58 + Y * -0.81, q = X * 0.81 - Y * 0.58, arc = d > 0.70 && d < 0.79 && e > 0.55 && Math.abs(q) > 0.03 ? 0.62 * borne((e - 0.55) * 9) : d > 0.86 && d < 0.885 && e < -0.70 ? 0.30 : 0, k = i * 4, cl = v > 1 || arc > 0.02; im.data[k] = cl ? 255 : 20; im.data[k + 1] = cl ? 252 : 6; im.data[k + 2] = cl ? 246 : 16; im.data[k + 3] = 255 * a * borne(arc || (v > 1 ? (v - 1) * 1.6 : (1 - v) * 0.95)); } g.putImageData(im, 0, 0); return BONBON; };
/** Une grande sucette rayée tourne : ses bandes de sucre semblent couler vers le bord. */
const spiraleArchimede: Motif = {
	id: 'spirale-archimede', nom: 'La grande sucette', sol: ['marbre', 'prune', 'nuit', 'lin'],
	reglages: (r) => { const B = parmi(r, [2, 3, 4, 4]), pal = tirer(r, parmi(r, PEINTURES)); return {B, pas: entre(r, 210, 300), vit: entre(r, 1.0, 1.6) * signe(r), pal, creme: r() < 0.6, sens: signe(r)}; },
	fixe: (c) => { const R = 410; ombrePlate(c, rond(CX, CY, R), 34, 0.46); c.save(); c.translate(CX, CY); c.rotate(0.62); c.fillStyle = 'rgba(14,6,12,.30)'; c.fillRect(-2, R - 20, 44, 700); const g = c.createLinearGradient(-22, 0, 22, 0); [[0, '#cfc6b6'], [0.3, '#ffffff'], [0.62, '#ece5d6'], [1, '#a59b88']].forEach(([u, k]) => g.addColorStop(u as number, k as string)); c.fillStyle = g; c.fillRect(-22, R - 20, 44, 700); c.restore(); },
	dessiner: (c, t, p) => {
		const R = 410, n = 2 * p.B, D = TAU / n, b = p.pas / TAU, Th = R / b + TAU, phi = t * p.vit; c.save(); c.beginPath(); c.arc(CX, CY, R, 0, TAU); c.clip();
		const pt = (th: number, cj: number): P2 => { const rr = b * (th + cj), a = p.sens * th; return [CX + rr * Math.cos(a), CY + rr * Math.sin(a)]; }, co = (j: number) => (p.creme && j % 2 ? '#fff6e8' : p.pal[(j * (p.creme ? 1 : 3)) % 8]); c.fillStyle = co(n - 1); c.fillRect(CX - R, CY - R, 2 * R, 2 * R);
		for (let j = 0; j < n - 1; j++) { const cj = phi + j * D, P: P2[] = []; for (let th = -cj; th <= -cj + Th; th += 0.05) P.push(pt(th, cj)); for (let th = -cj + Th; th >= -cj - D; th -= 0.05) P.push(pt(th, cj + D)); c.fillStyle = co(j); c.fill(chemin(P, true)); } c.strokeStyle = 'rgba(60,10,20,.20)'; c.lineWidth = 3; for (let j = 0; j < n; j++) { const cj = phi + j * D, P: P2[] = []; for (let th = -cj; th <= -cj + Th; th += 0.06) P.push(pt(th, cj)); c.stroke(chemin(P)); }
		c.restore(); const v = vernisBonbon(R); c.drawImage(v, CX - v.width / 2, CY - v.height / 2);
	},
};

/* ---------- 10. Le tourbillon de pétales ---------- */
const PETALES = new Map<string, HTMLCanvasElement>();
const petale = (coul: string, r: number) => { const cle = coul + r; let cv = PETALES.get(cle); if (cv) return cv; cv = document.createElement('canvas'); cv.width = 2 * r + 4; cv.height = Math.ceil(1.3 * r) + 4; const g = cv.getContext('2d')!; g.translate(cv.width / 2, cv.height / 2); const q = new Path2D(); q.moveTo(-r, 0); q.bezierCurveTo(-r * 0.4, -r * 0.72, r * 0.55, -r * 0.72, r * 0.94, -r * 0.16); q.lineTo(r * 0.76, 0); q.lineTo(r * 0.94, r * 0.16); q.bezierCurveTo(r * 0.55, r * 0.72, -r * 0.4, r * 0.72, -r, 0); g.fillStyle = coul; g.fill(q); g.save(); g.clip(q); g.fillStyle = nuance(coul, -0.18); g.beginPath(); g.ellipse(-r * 0.7, 0, r * 0.62, r * 0.30, 0, 0, TAU); g.fill(); g.fillStyle = nuance(coul, 0.4); g.beginPath(); g.ellipse(r * 0.42, 0, r * 0.42, r * 0.42, 0, 0, TAU); g.fill(); g.strokeStyle = nuance(coul, -0.12); g.lineWidth = Math.max(1, r * 0.05); for (const y of [-0.34, 0, 0.34]) { g.beginPath(); g.moveTo(-r * 0.9, 0); g.quadraticCurveTo(0, y * r * 1.3, r * 0.8, y * r); g.stroke(); } g.restore(); PETALES.set(cle, cv); return cv; };
/** Des pétales flottent en spirale sur l'eau et s'enroulent vers le centre, plus vite près du cœur. */
const vortex: Motif = {
	id: 'vortex', nom: 'Le tourbillon de pétales', sol: ['etang'],
	reglages: (r) => { const W = entre(r, 0.5, 0.75); return {n: entier(r, 420, 520), A: parmi(r, [2, 3, 3, 4]), twist: entre(r, 1.6, 2.4), W, Op: W * 0.62, k: entre(r, 0.09, 0.13), sens: signe(r), pal: parmi(r, [['#f7a8bd', '#fbd3dc', '#ee7f9f', '#fff0f1'], ['#f6c445', '#ffe49a', '#f08a24', '#fff3cf'], ['#c3a5e8', '#eadcfb', '#9a78d6', '#ffffff'], ['#e2483d', '#f7a08c', '#f6c445', '#fff1dc']]), sel: entre(r, 0, 1000), largeur: entre(r, 0.16, 0.26)}; },
	dessiner: (c, t, p) => {
		const beta = 0.7, K = p.W * Math.pow(200, beta), Q: number[][] = [];
		// l'eau tourne : des rides en spirale, de plus en plus serrées vers le trou
		c.lineCap = 'round'; for (let j = 0; j < 5; j++) for (const [dx, dy, co] of [[1.6, 2.2, 'rgba(4,34,46,.24)'], [0, 0, 'rgba(226,246,248,.22)']] as [number, number, string][]) { const P: P2[] = []; for (let i = 0; i <= 70; i++) { const r = 26 * Math.pow(26, i / 70), a = p.sens * (-(j * TAU) / 5 - 2.1 * Math.log(r / 26) + t * p.W * 1.5); P.push([CX + dx + r * Math.cos(a), CY + dy + r * Math.sin(a) * 0.96]); } c.strokeStyle = co; c.lineWidth = 5; c.stroke(chemin(P)); } ombre(c, CX - 14, CY - 20, 46, 0, 0.75); ombre(c, CX - 9, CY - 12, 26, 0, 0.8);
		for (let i = 0; i < p.n; i++) { const hi = p.sel + i * 1.618, T = 6 + 5 * hasard(hi + 0.1), s = t / T + hasard(hi + 0.2), g = Math.floor(s), a = (s - g) * T, hg = hi * 3.7 + g * 11.13, r0 = 90 + 720 * Math.sqrt(hasard(hg + 0.3)), bras = Math.floor(hasard(hg + 0.4) * p.A), jit = (hasard(hg + 0.5) + hasard(hg + 0.6) + hasard(hg + 0.7) - 1.5) * p.largeur * (hasard(hg + 0.8) < 0.3 ? 5 : 1.5), thb = (bras * TAU) / p.A + p.twist * Math.log(r0 / 100) + p.Op * (t - a) + jit, ang = thb + (K * Math.pow(r0, -beta) * (Math.exp(p.k * beta * a) - 1)) / (p.k * beta), rr = r0 * Math.exp(-p.k * a), al = doux(a / 0.7) * (1 - doux((a - (T - 1)) / 1)) * doux((rr - 16) / 60), x = CX + rr * Math.cos(ang) , y = CY + p.sens * rr * Math.sin(ang) * 0.96; if (al < 0.06 || x < -30 || x > L + 30 || y < -30 || y > H + 30) continue; Q.push([x, y, (15 + 13 * hasard(hi + 0.9)) * al, p.sens * (ang + 1.7) + hasard(hi + 0.6) * TAU + 0.4 * Math.sin(t * 1.3 + i), i % 4]); }
		for (const [x, y, r] of Q) ombre(c, x + 1, y + 1, r * 0.62, 5, 0.34); for (const [x, y, r, a, k] of Q) { const cv = petale(p.pal[k], 28), e = r / 28, co = Math.cos(a) * e, si = Math.sin(a) * e; c.save(); c.transform(co, si, -si, co, x, y); c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); }
	},
};

/* ---------- 11. La pluie sur l'étang ---------- */
/** La pluie tombe sur l'étang : chaque goutte ouvre ses ronds dans l'eau, les nénuphars se balancent. */
const pluieDeNeons: Motif = {
	id: 'pluie-de-neons', nom: "La pluie sur l'étang", sol: ['etang'],
	reglages: (r) => { const N: any[] = []; for (let essai = 0; essai < 300 && N.length < 8; essai++) { const R = entre(r, 62, 118), x = entre(r, 40, 1040), y = entre(r, 40, 920); if (N.every((n) => Math.hypot(n.x - x, n.y - y) > n.R + R + 34)) N.push({x, y, R, a: entre(r, 0, TAU), ph: entre(r, 0, TAU), c: parmi(r, ['#4f9a4c', '#6fb052', '#3f8a5a', '#86ba52']), fleur: r() < 0.42, cf: parmi(r, ['#f6a2bd', '#fbf0f3', '#f3c24b', '#c49be8'])}); } return {N, nb: entier(r, 24, 32), T: entre(r, 2.4, 3.2), sel: entre(r, 0, 1000)}; },
	dessiner: (c, t, p) => {
		const gouttes = Array.from({length: p.nb}, (_, i) => { const hi = p.sel + i * 1.618, T = p.T * (0.8 + 0.5 * hasard(hi)), s = t / T + hasard(hi + 0.4), g = Math.floor(s), hg = hi * 3.1 + g * 7.7; return {x: 20 + 1040 * hasard(hg + 0.1), y: 20 + 920 * hasard(hg + 0.2), u: (s - g) * T - 0.22, k: 0.7 + 0.6 * hasard(hg + 0.3)}; });
		c.lineCap = 'butt'; for (const g of gouttes) if (g.u > 0) for (let j = 0; j < 3; j++) { const v = g.u - j * 0.17; if (v <= 0.02) continue; const r = 128 * g.k * Math.pow(v, 0.72), f = Math.exp(-v * 1.1) * (1 - j * 0.22) * borne((2 - v) / 0.6), l = 3 + 7 * f; if (f < 0.03) continue; for (const [d, co] of [[l * 0.55, `rgba(2,40,56,${0.50 * f})`], [-l * 0.35, `rgba(238,251,252,${0.72 * f})`]] as [number, string][]) { c.lineWidth = l; c.strokeStyle = co; c.beginPath(); c.arc(g.x + d * 0.5, g.y + d * 0.7, Math.max(1, r + d * 0.4), 0, TAU); c.stroke(); } }
		for (const n of p.N) {
			let b = 0; for (const g of gouttes) if (g.u > 0) { const d = Math.hypot(g.x - n.x, g.y - n.y); b += Math.sin(g.u * 7 - d * 0.03) * Math.exp(-g.u * 1.6 - d * 0.006) * 5; } const x = n.x + 4 * Math.sin(t * 0.7 + n.ph) + b * 0.5, y = n.y + 3 * Math.cos(t * 0.6 + n.ph) + b, a = n.a + 0.05 * Math.sin(t * 0.5 + n.ph) + b * 0.006, q = new Path2D(); q.moveTo(x + n.R * 0.10 * Math.cos(a), y + n.R * 0.10 * Math.sin(a)); q.arc(x, y, n.R, a + 0.24, a + TAU - 0.24); q.closePath(); piece(c, q, n.c, {ep: 4, haut: 6, genre: 'papier', arete: 2.6, force: 0.42}); c.save(); c.strokeStyle = nuance(n.c, -0.2); c.lineWidth = 2.2; c.beginPath(); for (let k = 1; k < 12; k++) { const e = a + 0.24 + ((TAU - 0.48) * k) / 12; c.moveTo(x + n.R * 0.12 * Math.cos(e), y + n.R * 0.12 * Math.sin(e)); c.lineTo(x + n.R * 0.90 * Math.cos(e), y + n.R * 0.90 * Math.sin(e)); } c.stroke(); c.restore();
			if (n.fleur) { const X = x - n.R * 0.16, Y = y - n.R * 0.14, f = n.R / 100; ombre(c, X, Y, 40 * f, 8, 0.4); for (let e = 0; e < 2; e++) for (let k = 0; k < 9; k++) { const an = (k / 9) * TAU + e * 0.35 + a, cv = petale(e ? nuance(n.cf, 0.3) : n.cf, 28), m = (e ? 0.72 : 1.05) * f, d = (e ? 20 : 32) * f, co = Math.cos(an) * m, si = Math.sin(an) * m; c.save(); c.transform(co, si, -si, co, X + Math.cos(an) * d, Y + Math.sin(an) * d); c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); } poser(c, 'mat', '#f2b632', X, Y, 12 * f); }
		}
		// les gouttes : juste avant de toucher, puis la petite couronne
		for (const g of gouttes) { if (g.u < 0 && g.u > -0.22) { const v = -g.u / 0.22; poser(c, 'verre', '#d4ecf2', g.x - v * 60, g.y - v * 420, 6.5 * g.k + 3 * v); } else if (g.u >= 0 && g.u < 0.34) { const v = g.u / 0.34; for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + g.x, d = 30 * g.k * v; poser(c, 'verre', '#d4ecf2', g.x + Math.cos(a) * d, g.y + Math.sin(a) * d * 0.8 - 46 * v * (1 - v) * g.k, 4.6 * g.k * (1 - v * 0.7)); } } }
	},
};

/* ---------- 12. Le relief de papier ---------- */
type Terme = {A: number; k: number; ca: number; sa: number; w1: number; w2: number; p1: number; p2: number};
let GRAIN8: Uint8Array | null = null;
/** Une carte en relief faite de feuilles découpées et empilées : le paysage bouge tout doucement, les courbes glissent les unes sur les autres. */
const lignesDeChamp: Motif = {
	id: 'lignes-de-champ', nom: 'Le relief de papier', sol: ['papier'],
	reglages: (r) => ({termes: Array.from({length: entier(r, 2, 3)}, (_, i): Terme => { const a = entre(r, 0, TAU); return {A: i ? entre(r, 0.35, 0.65) : 1, k: TAU / entre(r, 620, 1050), ca: Math.cos(a), sa: Math.sin(a), w1: entre(r, 0.16, 0.30) * signe(r), w2: entre(r, 0.16, 0.30) * signe(r), p1: entre(r, 0, TAU), p2: entre(r, 0, TAU)}; }), nv: entier(r, 9, 12), pal: parmi(r, [...PROFONDEURS, ['#274a7a', '#3f8fb0', '#8fc7a0', '#e8d58a', '#c98a55', '#f7f1e4']])}),
	dessiner: (c, t, p) => {
		const pas = 12, nx = L / pas + 1, ny = H / pas + 1, G: Float32Array = p.G || (p.G = new Float32Array(nx * ny)), T = p.termes as Terme[], N = p.nv; let A = 0; for (const q of T) A += q.A; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0; const x = i * pas, y = j * pas; for (const q of T) s += q.A * Math.sin(q.k * (x * q.ca + y * q.sa) + q.p1 + q.w1 * t) * Math.sin(q.k * (y * q.ca - x * q.sa) + q.p2 + q.w2 * t); G[j * nx + i] = borne(0.5 + (0.56 * s) / A, 0.002, 0.998) * N; }
		if (!GRAIN8) { GRAIN8 = new Uint8Array(65536); for (let i = 0; i < 65536; i++) GRAIN8[i] = Math.floor(4 * hasard(i * 1.37)); }
		// les couleurs prêtes : niveau × état (0 plat, 1 bord éclairé, 2 et 3 dans l'ombre de la feuille du dessus) × grain
		const E = p.E || (p.E = (() => { const cv = document.createElement('canvas'); cv.width = L; cv.height = H; const g = cv.getContext('2d', {alpha: false})!, im = g.createImageData(L, H), T4 = new Uint32Array(N * 16); for (let n = 0; n < N; n++) { const B = rvb(degrade(p.pal, n / (N - 1), false, 60)); [1, 1.16, 0.80, 0.62].forEach((v, e) => { for (let q = 0; q < 4; q++) { const k = v * (0.978 + q * 0.014), o = (z: number, m: number) => Math.round(255 * borne(e === 1 ? z + (1 - z) * 0.42 : z * k + (1 - k > 0.05 ? m : 0))); T4[n * 16 + e * 4 + q] = (255 << 24) | (o(B[2], 0.012) << 16) | (o(B[1], 0) << 8) | o(B[0], 0.008); } }); } return {cv, g, im, px: new Uint32Array(im.data.buffer), V: new Uint8Array(L * H), T4}; })()), {px, V, T4} = E, gr = GRAIN8;
		for (let y = 0; y < H; y++) { const j = Math.floor(y / pas), fy = (y - j * pas) / pas, l = y * L, rg = (y & 255) << 8, haut = y >= 8, bas = y >= 15; for (let i = 0; i < nx - 1; i++) { const q = j * nx + i, a = G[q] + (G[q + nx] - G[q]) * fy, b = G[q + 1] + (G[q + nx + 1] - G[q + 1]) * fy, d = (b - a) / pas; let h = a, k = l + i * pas; for (let x = 0; x < pas; x++, k++, h += d) { const n = h | 0; V[k] = n; const e = haut && k - l >= 6 ? (V[k - 8 * L - 6] > n ? 3 : bas && k - l >= 11 && V[k - 15 * L - 11] > n ? 2 : V[k - 2 * L - 1] < n ? 1 : 0) : 0; px[k] = T4[n * 16 + e * 4 + gr[rg | ((k - l) & 255)]]; } } }
		E.g.putImageData(E.im, 0, 0); c.drawImage(E.cv, 0, 0);
	},
};

export const MOTIFS_E: Motif[] = [
	lissajous, harmonographe, tournesol, polygonesEmboites, tunnelDeCercles, tablesDeMultiplication,
	etoileQuiRespire, kaleidoscope, spiraleArchimede, vortex, pluieDeNeons, lignesDeChamp,
];
