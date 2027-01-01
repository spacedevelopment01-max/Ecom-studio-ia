// Famille D : le satisfaisant et le mécanique, en vraies matières : crayons et xylophone qui se rangent, roue des couleurs, engrenages de laiton, dominos,
// sablier, bocal de bonbons, perles qui font le tour, ruban de satin, métier à tisser, cubes laqués, anneaux d'émail, bulles de savon.
// Tout ce qui « avance » (un tri, un remplissage, une chute) est recalculé à chaque image depuis le temps seul : l'image de la seconde t ne dépend
// jamais des images d'avant.
import {CX, CY, H, L, TAU, borne, doux, entier, entre, fract, hasard, mod, parmi, rngDe, signe, type Motif} from './outils';
import {BORD, chemin, clou, crayon, degrade, eclaire, fil, grain, metalTourne, nuance, ombre, ombreEtagere, ombrePlate, PEINTURES, piece, poly, poser, PROFONDEURS, quadrilatere, rainure, rectangle, rond, roue, tige, tirer, ETAGERE, type P2} from './matieres';

const LAITON = '#d3a24a', ACIER = '#b9c0c9', LAQUES = ['#2f6f6a', '#ece6da', '#2b333b'];
/** un mélange fixe de 0…n-1 (jamais déjà trié) */
function melange(n: number, graine: number): number[] {
	const r = rngDe(graine), a = Array.from({length: n}, (_, i) => i);
	for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
	if (a.every((v, i) => v === i)) { const x = a[0]; a[0] = a[n - 1]; a[n - 1] = x; }
	return a;
}

/* ---------- les tris : la liste des échanges, rejouée à chaque image ---------- */
/** les échanges (i, j, i, j, …) que fait l'algorithme `algo` pour trier `depart` */
function operationsDeTri(algo: string, depart: number[]): number[] {
	const a = depart.slice(), n = a.length, ops: number[] = [];
	const ech = (i: number, j: number) => { if (i === j) return; const x = a[i]; a[i] = a[j]; a[j] = x; ops.push(i, j); };
	if (algo === 'bulle') {
		for (let f = n - 1; f > 0; f--) { let fait = false; for (let i = 0; i < f; i++) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; } if (!fait) break; }
	} else if (algo === 'cocktail') {
		let g = 0, d = n - 1, fait = true;
		while (fait && g < d) {
			fait = false;
			for (let i = g; i < d; i++) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; }
			d--;
			for (let i = d; i > g; i--) if (a[i - 1] > a[i]) { ech(i - 1, i); fait = true; }
			g++;
		}
	} else if (algo === 'insertion') {
		for (let i = 1; i < n; i++) for (let j = i; j > 0 && a[j - 1] > a[j]; j--) ech(j - 1, j);
	} else if (algo === 'selection') {
		for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) if (a[j] < a[m]) m = j; ech(i, m); }
	} else if (algo === 'shell') {
		const ecarts: number[] = []; let g = n;
		do { g = Math.max(1, Math.floor(g / 2.2)); ecarts.push(g); } while (g > 1);
		for (const e of ecarts) for (let i = e; i < n; i++) for (let j = i; j >= e && a[j - e] > a[j]; j -= e) ech(j - e, j);
	} else if (algo === 'peigne') {
		let e = n, fini = false;
		while (!fini) { e = Math.max(1, Math.floor(e / 1.3)); fini = e === 1; for (let i = 0; i + e < n; i++) if (a[i] > a[i + e]) { ech(i, i + e); fini = false; } }
	} else if (algo === 'rapide') {
		const pile: [number, number][] = [[0, n - 1]];
		while (pile.length) {
			const [lo, hi] = pile.pop()!;
			if (lo >= hi) continue;
			const piv = a[hi]; let i = lo;
			for (let j = lo; j < hi; j++) if (a[j] < piv) { ech(i, j); i++; }
			ech(i, hi);
			pile.push([i + 1, hi], [lo, i - 1]);
		}
	} else if (algo === 'tas') {
		const descend = (i: number, fin: number) => { for (;;) { let m = i; const g2 = 2 * i + 1, d2 = g2 + 1; if (g2 < fin && a[g2] > a[m]) m = g2; if (d2 < fin && a[d2] > a[m]) m = d2; if (m === i) return; ech(i, m); i = m; } };
		for (let i = (n >> 1) - 1; i >= 0; i--) descend(i, n);
		for (let fin = n - 1; fin > 0; fin--) { ech(0, fin); descend(0, fin); }
	} else {
		// pair-impair : des vagues d'échanges voisins
		let fait = true;
		while (fait) { fait = false; for (const dep of [1, 0]) for (let i = dep; i + 1 < n; i += 2) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; } }
	}
	return ops;
}
type EtatTri = {pos: Float64Array; leve: Float64Array; phase: number; u: number};
const T_MELANGE = 2.2, T_FIN = 2.8, ALGOS = ['bulle', 'cocktail', 'insertion', 'selection', 'shell', 'peigne', 'rapide', 'tas', 'pairimpair'];
/** l'état d'un tri à la seconde t : un cycle = mélange (tout saute vers un nouveau désordre), tri, puis une vague sur l'ordre retrouvé.
 *  pos[v] = la place (fractionnaire) de la valeur v ; leve[v] = de combien elle est soulevée (négatif : elle passe dessous). */
function etatTri(t: number, p: any): EtatTri {
	const n: number = p.n, T = T_MELANGE + p.dureeTri + T_FIN, tt = t + p.decale, k = Math.floor(tt / T), x = tt - k * T, pos = new Float64Array(n), leve = new Float64Array(n), depart = melange(n, p.graine + k * 7919);
	if (x < T_MELANGE) {
		const ou = new Array(n); depart.forEach((v, i) => (ou[v] = i));
		for (let v = 0; v < n; v++) { const d = hasard(v * 3.17 + k * 1.3) * 0.9, u = doux((x - d) / (T_MELANGE - 1.0)); pos[v] = v + (ou[v] - v) * u; leve[v] = Math.sin(Math.PI * u); }
		return {pos, leve, phase: 0, u: x / T_MELANGE};
	}
	if (x < T_MELANGE + p.dureeTri) {
		const ops = operationsDeTri(p.algo, depart), m = ops.length / 2, s = ((x - T_MELANGE) / p.dureeTri) * m, kop = Math.floor(s), a = depart.slice();
		for (let q = 0; q < kop && q < m; q++) { const i = ops[2 * q], j = ops[2 * q + 1], v = a[i]; a[i] = a[j]; a[j] = v; }
		for (let i = 0; i < n; i++) pos[a[i]] = i;
		if (kop < m) { const i = ops[2 * kop], j = ops[2 * kop + 1], u = doux(s - kop), va = a[i], vb = a[j], l = Math.sin(Math.PI * u) * Math.min(1, 0.3 + Math.abs(j - i) / 5); pos[va] = i + (j - i) * u; pos[vb] = j + (i - j) * u; leve[va] = l; leve[vb] = -l; }
		return {pos, leve, phase: 1, u: (x - T_MELANGE) / p.dureeTri};
	}
	for (let v = 0; v < n; v++) pos[v] = v;
	return {pos, leve, phase: 2, u: (x - T_MELANGE - p.dureeTri) / T_FIN};
}
/** la vague qui parcourt les choses une fois rangées */
const vague = (e: EtatTri, v: number, n: number) => (e.phase === 2 ? Math.exp(-((((e.u / 0.7) * (n + 8) - 4 - v) / 1.7) ** 2)) : 0);
/** ce qui est soulevé se dessine en dernier, par-dessus */
const ordreTri = (e: EtatTri) => Array.from(e.leve, (_, i) => i).sort((a, b) => e.leve[a] - e.leve[b] || a - b);

/** 1. Le grand rangement : des crayons de couleur dans leur socle, ou les lames d'un xylophone, se rangent un par un. */
const triDeBarres: Motif = {
	id: 'tri-de-barres', nom: 'Le grand rangement', sol: ['ocre', 'bleu', 'nuit', 'noyer'],
	reglages: (r) => { const algo = parmi(r, ALGOS), lents = ['bulle', 'cocktail', 'insertion', 'pairimpair'].includes(algo); return {algo, n: lents ? entier(r, 20, 25) : entier(r, 25, 32), pal: tirer(r, parmi(r, PEINTURES)), dureeTri: entre(r, 10, 14), graine: entier(r, 1, 1e8), decale: entre(r, 2.6, 5), caisse_: parmi(r, LAQUES)}; },
	fixe: (c, p) => { if (p.sol === 'ocre' || p.sol === 'bleu') return; for (const s of [-1, 1]) piece(c, chemin([[62, CY + s * 48 - 13], [1018, CY + s * 208 - 13], [1018, CY + s * 208 + 13], [62, CY + s * 48 + 13]], true), nuance(p.caisse_, -0.1), {ep: 10, haut: 2, genre: 'laque'}); },
	dessiner: (c, t, p) => {
		const e = etatTri(t, p), n = p.n, marge = 74, pas = (L - 2 * marge) / n, X = (q: number) => marge + (q + 0.5) * pas, coul = (v: number) => degrade(p.pal, (v / n) * 0.96, true, 64), O = ordreTri(e);
		if (p.sol === 'ocre' || p.sol === 'bleu') {
			const base = 800, gros = Math.round(pas * 0.9), haut = (v: number) => 170 + (500 * (v + 1)) / n, dy = (v: number) => (e.leve[v] > 0 ? e.leve[v] * 96 : -e.leve[v] * 22) + 40 * vague(e, v, n);
			ombreEtagere(c, CX, 1020, 0.55); c.fillStyle = 'rgba(46,22,22,.17)'; for (const v of O) { const h = haut(v), x = X(e.pos[v]) + 26, y = base - dy(v) + 36; c.beginPath(); c.moveTo(x - gros / 2, base + 20); c.lineTo(x - gros / 2, y - h + gros * 1.7); c.lineTo(x, y - h); c.lineTo(x + gros / 2, y - h + gros * 1.7); c.lineTo(x + gros / 2, base + 20); c.fill(); }
			for (const v of O) { const h = haut(v), cv = crayon(coul(v), h + 34, gros); c.save(); c.translate(Math.round(X(e.pos[v]) - gros / 2), base + 34 - dy(v)); c.rotate(-Math.PI / 2); c.drawImage(cv, 0, 0); c.restore(); }
			piece(c, rectangle(CX, (base + ETAGERE + 16) / 2 + 4, 996, ETAGERE + 16 - base, 8), p.caisse_, {ep: 8, haut: 2, genre: 'laque', force: 0.25}); piece(c, rectangle(CX, base + 8, 1014, 18, 6), nuance(p.caisse_, 0.1), {ep: 5, haut: 3, genre: 'laque', force: 0.3});
			return;
		}
		const bw = pas * 0.86, long = (v: number) => 190 + (590 * (v + 1)) / n;
		for (const v of O) { const h = long(v), l = Math.max(0, e.leve[v]) * 46 + 12 * vague(e, v, n), x = X(e.pos[v]), y = CY - l * 0.8, q = 48 + (160 * (v + 0.5)) / n; piece(c, rectangle(x, y, bw, h, 8), coul(v), {ep: 9, haut: 11 + l * 1.5, genre: 'papier', arete: 2}); for (const s of [-1, 1]) clou(c, x, y + s * q, Math.min(6.5, bw * 0.2)); }
		// la mailloche joue la gamme quand tout est rangé
		const f = (e.u / 0.7) * (n + 8) - 4; if (e.phase === 2 && f > -3 && f < n + 3) { const x = X(borne(f, -0.4, n - 0.6)), saut = Math.abs(Math.sin(Math.PI * f)) * 34 + Math.max(0, f - n + 0.6, -0.4 - f) * 60, y = CY + 20 - saut, a = borne((3 + f) / 2.4) * borne((n + 3 - f) / 2.4); c.globalAlpha = a; tige(c, x, y, x + 230, y + 330, 8, 'laque', '#f0b93a', 60 + saut, 0.26 * a); c.globalAlpha = 1; if (a > 0.5) { ombre(c, x, y, 27, 20 + saut, 0.42); poser(c, 'laque', '#d8323c', x, y, 27); } }
	},
};

/** 2. La roue des couleurs : des crayons en soleil ou des parts laquées, en désordre, qui se rangent en arc-en-ciel. */
const triEnCercle: Motif = {
	id: 'tri-en-cercle', nom: 'La roue des couleurs', sol: ['noyer', 'marbre', 'ardoise', 'lin'],
	reglages: (r) => { const algo = parmi(r, ['selection', 'shell', 'peigne', 'rapide', 'tas', 'insertion', 'cocktail']), lents = ['insertion', 'cocktail'].includes(algo); return {algo, n: lents ? entier(r, 30, 34) : entier(r, 36, 44), forme: parmi(r, ['crayons', 'roue', 'spirale', 'crayons']), pal: parmi(r, PEINTURES), dureeTri: entre(r, 10, 14), graine: entier(r, 1, 1e8), decale: entre(r, 2.6, 5), rot: entre(r, 0.04, 0.09) * signe(r), a0: entre(r, 0, TAU)}; },
	dessiner: (c, t, p) => {
		const e = etatTri(t, p), n = p.n, rot = p.a0 + t * p.rot, coul = (v: number) => degrade(p.pal, v / n, true, 80), O = ordreTri(e), sort = (v: number) => 30 * Math.abs(e.leve[v]) + 24 * vague(e, v, n), an = (v: number) => rot + (e.pos[v] / n) * TAU;
		if (p.forme === 'crayons') {
			const r0 = Math.max(132, (n * 27) / TAU), gros = Math.floor((TAU * r0) / n) - 1, long = 412 - r0, S = new Path2D(); ombre(c, CX, CY, r0 - 4, 4, 0.4);
			for (const v of O) { const a = an(v), x = CX + Math.cos(a) * (r0 + sort(v)), y = CY + Math.sin(a) * (r0 + sort(v)), k = Math.cos(a), s = Math.sin(a), g = gros / 2, l = long - gros * 1.7; S.moveTo(x - s * g, y + k * g); S.lineTo(x + k * l - s * g, y + s * l + k * g); S.lineTo(x + k * long, y + s * long); S.lineTo(x + k * l + s * g, y + s * l - k * g); S.lineTo(x + s * g, y - k * g); S.closePath(); } ombrePlate(c, S, 17, 0.4);
			for (const v of O) { const a = an(v); c.save(); c.translate(CX, CY); c.rotate(a); if (-Math.sin(a) * -0.46 + Math.cos(a) * -0.64 > 0) c.scale(1, -1); c.drawImage(crayon(coul(v), long, gros), r0 + sort(v), -gros / 2); c.restore(); }
			piece(c, rond(CX, CY, r0 - 12), LAITON, {ep: 9, haut: 2, dessus: metalTourne(c, CX, CY, LAITON)}); ombre(c, CX, CY, 34, 0, 0.5); poser(c, 'laque', coul(0), CX, CY, 34); return;
		}
		const rin = 128, demi = (Math.PI / n) * 0.93, part = (v: number) => { const a = an(v), s = sort(v), r1 = rin + s, r2 = (p.forme === 'spirale' ? 190 + (222 * (v + 1)) / n : 408) + s, q = new Path2D(); q.arc(CX, CY, r2, a - demi, a + demi); q.arc(CX, CY, r1, a + demi, a - demi, true); q.closePath(); return q; }, S = new Path2D(), Q = O.map((v) => [v, part(v)] as [number, Path2D]);
		for (const [, q] of Q) S.addPath(q); ombrePlate(c, S, 20, 0.42); for (const [v, q] of Q) piece(c, q, coul(v), {ep: 9, haut: 0, fin: true, force: e.leve[v] > 0.05 ? 0.3 : 0});
		piece(c, rond(CX, CY, rin - 10), LAITON, {ep: 10, haut: 2, dessus: metalTourne(c, CX, CY, LAITON)}); ombre(c, CX, CY, 36, 0, 0.5); poser(c, 'laiton', LAITON, CX, CY, 36);
	},
};

/* ---------- 3. Les engrenages ---------- */
const engrenages: Motif = {
	id: 'engrenages', nom: 'Les engrenages', sol: ['acier', 'ardoise', 'noyer', 'prune'],
	reglages: (r) => {
		const m = entre(r, 9.5, 13), zs = [10, 12, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36], cible = entier(r, 11, 15), z0 = entier(r, 30, 42), g: any[] = [{x: entre(r, 400, 680), y: entre(r, 360, 600), z: z0, r: (m * z0) / 2, s: 1, phi: entre(r, 0, TAU)}];
		for (let essai = 0; essai < 120 && g.length < cible; essai++) {
			let mieux: any = null, score = -1e9;
			for (let q = 0; q < 24; q++) {
				const i = Math.floor(r() * g.length), z = parmi(r, zs), rr = (m * z) / 2, th = r() * TAU, d = g[i].r + rr, x = g[i].x + d * Math.cos(th), y = g[i].y + d * Math.sin(th); if (x < 40 || x > L - 40 || y < 40 || y > H - 40) continue;
				let ok = true, vide = 1e9; for (let k = 0; k < g.length; k++) { if (k === i) continue; const dd = Math.hypot(x - g[k].x, y - g[k].y) - (g[k].r + rr + 2.8 * m); if (dd < 0) { ok = false; break; } vide = Math.min(vide, dd); }
				if (!ok) continue; const sc = Math.min(vide, 260) - 0.15 * Math.hypot(x - CX, y - CY) + r() * 40; if (sc > score) { score = sc; mieux = {x, y, z, r: rr, i, th}; }
			}
			// la phase qui fait tomber une dent de l'une dans un creux de l'autre
			if (!mieux) continue; const gi = g[mieux.i], phi = mieux.th + Math.PI + Math.PI / mieux.z - (gi.phi - mieux.th) * (gi.z / mieux.z); g.push({x: mieux.x, y: mieux.y, z: mieux.z, r: mieux.r, s: -gi.s, phi});
		}
		const pal = tirer(r, parmi(r, PEINTURES)), tout = r() < 0.35; g.forEach((e, i) => { const q = hasard(i * 5.3 + z0); e.metal = tout || q < 0.5; e.c = e.metal ? (q < (tout ? 0.6 : 0.32) ? LAITON : q < 0.42 || tout ? ACIER : '#c07a4e') : pal[(i * 3) % 8]; e.jours = e.z >= 34 ? 6 : e.z >= 26 ? 5 : e.z >= 20 ? 4 : 0; });
		return {m, g, v: entre(r, 55, 90) * signe(r), tic: r() < 0.45, periode: entre(r, 0.55, 1.0)};
	},
	dessiner: (c, t, p) => {
		// le chemin parcouru par le bord des roues (le même pour toutes) : continu, ou par petits coups comme une horloge
		let f = t; if (p.tic) { const q = t / p.periode, u = fract(q); f = p.periode * (Math.floor(q) + 1 - Math.exp(-u * 12) * Math.cos(u * 16)); }
		const Q = p.g.map((g: any) => roue(g.x, g.y, g.r, g.z, p.m, g.phi + (g.s * p.v * f) / g.r, g.jours, 0)) as Path2D[]; for (const q of Q) ombrePlate(c, q, 24, 0.42);
		p.g.forEach((g: any, i: number) => {
			piece(c, Q[i], g.c, {ep: 11, haut: 0, fin: true, force: 0, dessus: g.metal ? metalTourne(c, g.x, g.y, g.c) : undefined}); const a = g.phi + (g.s * p.v * f) / g.r, h = Math.max(p.m * 1.5, g.r * 0.17);
			if (!g.jours) { const ro = g.r * 0.56; for (let k = 0; k < 3; k++) { const x = g.x + ro * Math.cos(a + (k * TAU) / 3), y = g.y + ro * Math.sin(a + (k * TAU) / 3); c.fillStyle = 'rgba(20,8,14,.55)'; c.fill(rond(x, y, g.r * 0.13)); c.fillStyle = 'rgba(255,250,235,.20)'; c.fill(rond(x + 1.6, y + 2.2, g.r * 0.11)); c.fillStyle = 'rgba(20,8,14,.62)'; c.fill(rond(x + 0.6, y + 0.8, g.r * 0.11)); } }
			const mo = g.metal ? '#8a6a3a' : LAITON; piece(c, rond(g.x, g.y, h), mo, {ep: 6, haut: 0, arete: 1.8, force: 0.34, dessus: metalTourne(c, g.x, g.y, g.metal && g.c === LAITON ? ACIER : LAITON)}); c.strokeStyle = 'rgba(30,14,10,.7)'; c.lineWidth = Math.max(2, h * 0.16); c.lineCap = 'butt'; c.beginPath(); c.moveTo(g.x - h * 0.62 * Math.cos(a), g.y - h * 0.62 * Math.sin(a)); c.lineTo(g.x + h * 0.62 * Math.cos(a), g.y + h * 0.62 * Math.sin(a)); c.stroke();
		});
	},
};

/* ---------- 4. Les dominos ---------- */
const dominos: Motif = {
	id: 'dominos-en-spirale', nom: 'Les dominos', sol: ['noyer', 'nuit', 'marbre', 'prune'],
	reglages: (r) => {
		const forme = parmi(r, ['spirale', 'spirale', 'serpentin']), ecart = entre(r, 30, 35), ep = 10, larg = entre(r, 38, 44), haut = entre(r, 62, 70), pts: P2[] = [];
		if (forme === 'spirale') { const r0 = 52, r1 = 446, b = entre(r, 92, 100) / TAU; for (let th = 0; r0 + b * th <= r1; th += 0.004) { const rr = r0 + b * th; pts.push([rr * Math.cos(th), rr * Math.sin(th)]); } }
		else { const lignes = entier(r, 6, 7), y0 = -415, dy = 850 / (lignes - 1), x0 = -375, x1 = 375, ond = entre(r, 0, 22); for (let j = 0; j < lignes; j++) { const y = y0 + j * dy, dir = j % 2 ? -1 : 1; for (let q = 0; q <= 400; q++) { const x = dir > 0 ? x0 + ((x1 - x0) * q) / 400 : x1 - ((x1 - x0) * q) / 400; pts.push([x, y + ond * Math.sin(x * 0.018)]); } if (j < lignes - 1) for (let q = 1; q < 60; q++) { const a = -Math.PI / 2 + (Math.PI * q) / 60, cxx = dir > 0 ? x1 : x0; pts.push([cxx + dir * (dy / 2) * Math.cos(a), y + dy / 2 + (dy / 2) * Math.sin(a)]); } } }
		if (r() < 0.5) pts.reverse(); const d: number[][] = []; let acc = ecart;
		for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= ecart) { acc = 0; const a = pts[Math.min(pts.length - 1, i + 2)], b = pts[Math.max(0, i - 2)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; d.push([pts[i][0], pts[i][1], (a[0] - b[0]) / l, (a[1] - b[1]) / l]); } }
		const n = d.length; return {d, n, ordre: Array.from({length: n}, (_, i) => i).sort((i, j) => d[i][1] - d[j][1]), ep, larg, haut, pal: tirer(r, parmi(r, PEINTURES)), tours: parmi(r, [1, 2, 3]), repos: Math.asin(borne((ecart - ep) / haut, 0, 0.98)) + 0.12, delta: entre(r, 0.038, 0.052), chute: 0.32, retour: entre(r, 1.6, 2.4), decale: entre(r, 1, 3)};
	},
	dessiner: (c, t, p) => {
		const n = p.n, F = (n - 1) * p.delta + p.chute, R = F / p.retour, T = F + 1.2 + R + 1.0, x = mod(t + p.decale, T), kY = 0.82, kZ = 0.62, w = p.larg / 2;
		const chute = (i: number, tt: number) => { const tau = tt - i * p.delta, m = i === n - 1 ? Math.PI / 2 - 0.02 : p.repos; return tau <= 0 ? 0 : tau >= p.chute ? m : m * (tau / p.chute) * (tau / p.chute); }, angle = (i: number) => (x < F ? chute(i, x) : x < F + 1.2 ? chute(i, F) : x < F + 1.2 + R ? chute(i, F - (x - F - 1.2) * p.retour) : 0), pr = (gx: number, gy: number, z: number): P2 => [CX + gx, CY + gy * kY - z * kZ + 26];
		const D = (p.ordre as number[]).map((i) => { const [px, py, dx, dy] = p.d[i], a = angle(i), ca = Math.cos(a), sa = Math.sin(a); return {i, dx, dy, ca, sa, sol: (u: number, v: number, s: number): [number, number, number] => { const f = p.ep / 2 + u * ca + s * sa; return [px + dx * f - dy * v, py + dy * f + dx * v, Math.max(0, -u * sa + s * ca)]; }}; });
		c.fillStyle = 'rgba(14,6,10,.36)'; c.beginPath(); for (const o of D) { const Q = [o.sol(-p.ep, -w, 0), o.sol(-p.ep, w, 0), o.sol(0, w, p.haut), o.sol(0, -w, p.haut)].map(([gx, gy, z]) => pr(gx + z * 0.55, gy + z * 0.6, 0)); c.moveTo(Q[0][0], Q[0][1]); for (let k = 1; k < 4; k++) c.lineTo(Q[k][0], Q[k][1]); c.closePath(); } c.fill('nonzero');
		for (const {i, dx, dy, ca, sa, sol} of D) {
			const k = degrade(p.pal, (p.tours * i) / n, true, 64), e = -p.ep, h = p.haut, co = (u: number, v: number, s: number) => pr(...sol(u, v, s)), nx = -dy, ny = dx, F0: [number, number, number, P2, P2, P2, P2, boolean][] = [
				[dx * ca, dy * ca, -sa, co(0, -w, 0), co(0, w, 0), co(0, w, h), co(0, -w, h), true], [-dx * ca, -dy * ca, sa, co(e, -w, 0), co(e, w, 0), co(e, w, h), co(e, -w, h), true], [dx * sa, dy * sa, ca, co(e, -w, h), co(0, -w, h), co(0, w, h), co(e, w, h), false], [nx, ny, 0, co(e, w, 0), co(0, w, 0), co(0, w, h), co(e, w, h), false], [-nx, -ny, 0, co(e, -w, 0), co(0, -w, 0), co(0, -w, h), co(e, -w, h), false]];
			for (const [a, b, z, P, Q, U, V, grand] of F0) { if (b * kZ + z * kY <= 0.001) continue;
				// la normale vue de la fenêtre : le sol est couché, le haut du domino regarde le ciel
				const zz = z * kY + b * kZ; quadrilatere(c, P, Q, U, V, eclaire(k, a, b * kY - z * kZ, zz + 0.12, 0.5)); if (grand && zz > 0.2) { const m = (A: P2, B: P2, f: number): P2 => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f], A = m(P, V, 0.5), B = m(Q, U, 0.5), a1 = m(A, B, 0.14), b1 = m(A, B, 0.86); c.strokeStyle = 'rgba(255,250,238,.72)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(a1[0], a1[1]); c.lineTo(b1[0], b1[1]); c.stroke(); for (const [f, g] of [[0.25, 0.5], [0.75, 0.28], [0.75, 0.72]]) { const q = m(m(P, V, f), m(Q, U, f), g); c.fillStyle = 'rgba(255,250,238,.9)'; c.beginPath(); c.ellipse(q[0], q[1], 3.6, 3.6 * Math.max(0.35, zz), 0, 0, TAU); c.fill(); } } }
		}
	},
};

/* ---------- 5. Le sablier ---------- */
const sablier: Motif = {
	id: 'sablier', nom: 'Le sablier', sol: ['prune', 'nuit'],
	reglages: (r) => {
		const s = entre(r, 11.5, 13), rg = s * 0.52, Hh = 338, wmax = entre(r, 192, 214), col = 10, largeur = (v: number) => { const f = Math.pow(Math.sin((Math.PI / 2) * Math.min(1, v / 0.62)), 0.75); return col + (wmax - col) * f * (v > 0.82 ? 1 - 0.3 * ((v - 0.82) / 0.18) ** 2 : 1); }, haut: P2[] = [];
		for (let rang = 0; ; rang++) { const y = CY - 12 - rang * s * 0.866, v = (CY - y) / Hh; if (y < CY - Hh + rg + 4) break; const w = largeur(v) - rg * 1.3, dec = rang % 2 ? s / 2 : 0; for (let i = -40; i <= 40; i++) { const x = CX + i * s + dec; if (Math.abs(x - CX) <= w) haut.push([x, y]); } }
		const N = Math.round(haut.length * entre(r, 0.42, 0.5)), pente = 1.05, occupe = haut.slice().sort((a, b) => CY - a[1] - (CY - b[1]) || Math.abs(a[0] - CX) - Math.abs(b[0] - CX)).slice(0, N), depart = occupe.sort((a, b) => CY - b[1] - pente * Math.abs(b[0] - CX) - (CY - a[1] - pente * Math.abs(a[0] - CX)));
		const bas = haut.map(([x, y]): P2 => [x, 2 * CY - y]).sort((a, b) => CY + Hh - a[1] + pente * Math.abs(a[0] - CX) - (CY + Hh - b[1] + pente * Math.abs(b[0] - CX))).slice(0, N), nb = entier(r, 5, 8), pal = tirer(r, parmi(r, PEINTURES)), fondu = r() < 0.4;
		return {s, rg, Hh, wmax, N, depart, bas, coul: Array.from({length: N}, (_, k) => (fondu ? degrade(pal, (0.9 * k) / N, true, 40) : pal[Math.floor((k * nb) / N) % 8])), profil: Array.from({length: 101}, (_, i) => largeur(i / 100)), vidange: entre(r, 15, 21), decale: entre(r, 3, 6), caisse_: parmi(r, LAQUES), laiton: r() < 0.45};
	},
	dessiner: (c, t, p) => {
		const N = p.N, dt = p.vidange / N, D = p.vidange + 0.9, T = D + 2.9, x = mod(t + p.decale, T), g = 1900, rot = x >= D + 0.5 && x < D + 2 ? Math.PI * doux((x - D - 0.5) / 1.5) : 0, cr = Math.cos(rot), sr = Math.sin(rot), To = (X: number, Y: number): P2 => [CX + (X - CX) * cr - (Y - CY) * sr, CY + (X - CX) * sr + (Y - CY) * cr], G: [number, number, string][] = [];
		for (let k = 0; k < N; k++) {
			const [hx, hy] = p.depart[k], [bx, by] = p.bas[k], h = p.coul[k];
			if (x >= D + 0.5) { if (x < D + 2) { G.push([bx, by, h]); continue; } const u = borne((x - D - 2 - hasard(k) * 0.25) / 0.6), e = u * u; G.push([2 * CX - bx + (hx - (2 * CX - bx)) * e, 2 * CY - by + (hy - (2 * CY - by)) * e, h]); continue; }
			const ts = k * dt, gl = 0.22; if (x < ts - gl) { G.push([hx, hy, h]); continue; } if (x < ts) { const u = (x - ts + gl) / gl, e = u * u; G.push([hx + (CX - hx) * e, hy + (CY - 8 - hy) * e, h]); continue; }
			const tau = x - ts, v0 = 60, jit = (hasard(k * 1.7) - 0.5) * 5, yl = Math.max(CY + 30, by - Math.abs(bx - CX) * 0.95), tl = (-v0 + Math.sqrt(v0 * v0 + 2 * g * (yl - CY))) / g; if (tau < tl) { G.push([CX + jit * (tau / tl), CY + v0 * tau + 0.5 * g * tau * tau, h]); continue; }
			const u = borne((tau - tl) / (0.12 + Math.abs(bx - CX) / 420)), e = 1 - (1 - u) * (1 - u); G.push([CX + jit + (bx - CX - jit) * e, yl + (by - yl) * e, h]);
		}
		const prof = (dy: number) => p.profil[Math.min(100, Math.round((Math.abs(dy) / p.Hh) * 100))] + 8, V: P2[] = []; for (let i = 0; i <= 80; i++) { const dy = -p.Hh + (2 * p.Hh * i) / 80; V.push(To(CX - prof(dy), CY + dy)); } for (let i = 80; i >= 0; i--) { const dy = -p.Hh + (2 * p.Hh * i) / 80; V.push(To(CX + prof(dy), CY + dy)); } const verre = chemin(V, true), lp = p.wmax + 44, pl = (s: number) => rectangle(...To(CX, CY + s * (p.Hh + 17)), lp * 2, 34, 9, rot), mt = p.laiton ? 'laiton' : 'laque', cm = p.laiton ? LAITON : p.caisse_;
		ombrePlate(c, verre, 40, 0.30); for (const s of [-1, 1]) { ombrePlate(c, pl(s), 46, 0.4); const [a, b] = To(CX + s * (lp - 24), CY - p.Hh), [d, e] = To(CX + s * (lp - 24), CY + p.Hh); c.strokeStyle = 'rgba(14,6,12,.30)'; c.lineWidth = 19; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a + 22, b + 31); c.lineTo(d + 22, e + 31); c.stroke(); }
		c.fillStyle = 'rgba(226,240,246,.13)'; c.fill(verre); for (const [gx, gy, h] of G) { const [X, Y] = To(gx, gy); poser(c, 'laque', h, X, Y, p.rg); }
		// le verre : son bord épais, le reflet de la fenêtre à gauche, le rebond à droite
		c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,10,26,.34)'; c.lineWidth = 7; c.stroke(verre); c.strokeStyle = 'rgba(236,247,250,.80)'; c.lineWidth = 3; c.stroke(verre); const calme = borne(1 - 5 * sr); if (calme > 0) { c.lineCap = 'round'; for (const s of [-1, 1]) for (const [q, l, a] of [[-1, 11, 0.62], [1, 4, 0.34]]) { c.beginPath(); for (let i = 0; i <= 16; i++) { const dy = s * (p.Hh * (0.36 + (0.46 * i) / 16)), X = CX + q * (prof(dy) - 22), Y = CY + dy; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.strokeStyle = `rgba(255,255,255,${a * calme})`; c.lineWidth = l; c.stroke(); } }
		for (const s of [-1, 1]) { const [a, b] = To(CX + s * (lp - 24), CY - p.Hh - 4), [d, e] = To(CX + s * (lp - 24), CY + p.Hh + 4); tige(c, a, b, d, e, 9, mt, cm, 0, 0); for (const q of [-0.5, 0, 0.5]) poser(c, mt, cm, a + (d - a) * (0.5 + q * 0.9), b + (e - b) * (0.5 + q * 0.9), q ? 13 : 17); }
		for (const s of [-1, 1]) piece(c, pl(s), p.caisse_, {ep: 5, haut: 0, genre: 'laque', arete: 3, force: 0});
	},
};

/* ---------- 6. Le bocal de bonbons ---------- */
const bocal: Motif = {
	id: 'bocal-de-couleurs', nom: 'Le bocal de bonbons', sol: ['prune', 'nuit', 'ardoise'],
	reglages: (r) => {
		const rb = entre(r, 23, 28), parRang = entier(r, 9, 12), larg = parRang * 2 * rb + rb, fond = 836, haut = 226, rangs = Math.floor((fond - haut - 2 * rb) / (rb * Math.sqrt(3))) + 1, xg = CX - larg / 2, places: number[][] = [];
		for (let j = 0; j < rangs; j++) { const y = fond - rb - j * rb * Math.sqrt(3), cols = Array.from({length: parRang}, (_, i) => i); if (j % 2) cols.reverse(); for (const i of cols) places.push([xg + rb + (j % 2) * rb + i * 2 * rb, y, j, i]); }
		return {rb, larg, fond, haut, xg, places, N: places.length, pal: tirer(r, parmi(r, PEINTURES)), parCouche: entier(r, 1, 2), vague: r() < 0.6 ? entre(r, 0.8, 2) : 0, phase: entre(r, 0, TAU), remplir: entre(r, 15, 20), decale: entre(r, 5, 9), nb: entier(r, 5, 8)};
	},
	fixe: (c, p) => { const b = BORD[p.sol as 'nuit'] || 30; tige(c, b + 4, 74, L - b - 4, 74, 9, 'laiton', LAITON, 26, 0.36); },
	dessiner: (c, t, p) => {
		const N = p.N, dt = p.remplir / N, F = p.remplir + 0.8, T = F + 3.5, cycle = Math.floor((t + p.decale) / T), x = mod(t + p.decale, T), g = 2200, v0 = 760, yb = 146, ouvre = x > F + 1.2 ? borne((x - F - 1.2) / 0.25) * (1 - borne((x - F - 3) / 0.45)) : 0, xd = p.xg + p.larg, b = BORD[p.sol as 'nuit'] || 30, coul = (k: number) => { const [, , j, i] = p.places[k]; return p.pal[mod(Math.floor((j + p.vague * Math.sin(i * 0.7 + p.phase)) / p.parCouche) + cycle, p.nb)]; };
		const kb = Math.min(N - 1, Math.max(0, Math.floor(x / dt))), ub = doux((fract(x / dt) - 0.5) / 0.5), pb = p.places[kb], pn = p.places[Math.min(N - 1, kb + 1)], fin = doux((x - p.remplir) / 0.7), xb = (pb[0] + (pn[0] - pb[0]) * (x < p.remplir ? ub : 1)) * (1 - fin) + CX * fin, xr = x > T - 0.7 ? CX + (p.places[0][0] - CX) * doux((x - T + 0.7) / 0.7) : xb;
		// l'ombre du bocal sur le plateau, puis son dos
		const G = p.xg - 9, D = xd + 9, h0 = p.haut - 24; ombrePlate(c, rectangle((G + D) / 2, (h0 + p.fond) / 2, D - G, p.fond - h0, 10), 34, 0.3); c.fillStyle = 'rgba(226,240,246,.12)'; c.fillRect(G, h0, D - G, p.fond - h0 + 4);
		c.save(); c.beginPath(); c.rect(b, b, L - 2 * b, H - 2 * b); c.clip(); const sortie = x > F + 1.2;
		for (let k = 0; k < N; k++) {
			const [bx, by, j] = p.places[k], ts = k * dt; if (x < ts) break; const tc = (-v0 + Math.sqrt(v0 * v0 + 2 * g * (by - yb))) / g, tau = x - ts; let y = tau < tc ? yb + v0 * tau + 0.5 * g * tau * tau : by - 10 * Math.exp(-(tau - tc) * 9) * Math.abs(Math.sin((tau - tc) * 26));
			if (sortie) { const q = x - F - 1.28 - j * 0.035 - hasard(k * 2.3) * 0.05; if (q > 0) { y += 0.5 * g * q * q; if (y > H + p.rb) continue; } } if (tau >= tc && !sortie) ombre(c, bx - 6, y - 6, p.rb, 0, 0.30); poser(c, 'laque', coul(k), bx, y, p.rb);
		}
		c.restore();
		// le verre devant : deux parois, le reflet de la fenêtre, le col de laiton, la trappe
		poly(c, 'rgba(255,255,255,.13)', G + 26, h0 + 20, G + 74, h0 + 20, G + 44, p.fond - 40, G + 26, p.fond - 40); poly(c, 'rgba(255,255,255,.09)', G + 86, h0 + 20, G + 100, h0 + 20, G + 66, p.fond - 40, G + 54, p.fond - 40); for (const [X, a, l] of [[G, 0.75, 5], [D, 0.5, 5], [G + 9, 0.26, 2], [D - 9, 0.26, 2]]) { c.fillStyle = `rgba(240,249,252,${a})`; c.fillRect(X - l / 2, h0, l, p.fond - h0 + 4); }
		piece(c, rectangle(CX, h0 - 4, D - G + 46, 24, 11), LAITON, {ep: 5, haut: 3, genre: 'metal', force: 0.3}); const an = ouvre * 1.35, lv = (D - G) / 2 - 2; for (const s of [-1, 1]) { const X = s < 0 ? G : D, a = s < 0 ? an : -an; piece(c, rectangle(X - s * (lv / 2) * Math.cos(an), p.fond + 12 + (lv / 2) * Math.sin(an), lv, 18, 5, a), '#2b333b', {ep: 4, haut: 6, genre: 'laque', force: 0.3}); clou(c, X, p.fond + 12, 12, 6); }
		// l'entonnoir de laiton, sur sa tringle, qui lâche les bonbons
		const e = chemin([[xr - 58, 84], [xr + 58, 84], [xr + p.rb + 7, 136], [xr + p.rb + 7, 168], [xr - p.rb - 7, 168], [xr - p.rb - 7, 136]], true), gm = c.createLinearGradient(xr - 58, 0, xr + 58, 0); [[0, -0.35], [0.18, 0.15], [0.30, 0.62], [0.42, 0.1], [0.72, -0.18], [0.92, -0.45], [1, -0.2]].forEach(([u, k]) => gm.addColorStop(u, nuance(LAITON, k))); piece(c, e, LAITON, {ep: 6, haut: 22, arete: 2, force: 0.34, dessus: gm}); piece(c, rectangle(xr, 78, 132, 20, 9), LAITON, {ep: 4, haut: 24, genre: 'metal', force: 0.2});
	},
};

/* ---------- 7. Les perles qui font le tour ---------- */
const horloge: Motif = {
	id: 'horloge-de-points', nom: 'Les perles qui font le tour', sol: ['noyer', 'nuit', 'ardoise', 'marbre'],
	reglages: (r) => {
		const J = entier(r, 5, 7), pal = tirer(r, parmi(r, PEINTURES)), r0 = 84, r1 = 404, e = (r1 - r0) / (J - 1), rb = Math.min(25, e * 0.40), sens = r() < 0.6, A: any[] = [];
		for (let j = 0; j < J; j++) { const rr = r0 + j * e, n = Math.floor((TAU * rr) / (2 * rb * 1.015)); A.push({r: rr, n, m: Math.round(n * entre(r, 0.58, 0.72)), T: entre(r, 0.42, 0.62), s: sens && j % 2 ? -1 : 1, dec: entre(r, 0, n), c: pal[(j * 3) % 8], motif: parmi(r, [3, 4, 5]), c2: r() < 0.5 ? '#fbf3e2' : pal[(j * 3 + 2) % 8]}); }
		return {A, rb, matiere: parmi(r, ['laque', 'perle', 'acier'])};
	},
	fixe: (c, p) => { for (const a of p.A) fil(c, rond(CX, CY, a.r), '#c8964a', 7, 6); piece(c, rond(CX, CY, 40), LAITON, {ep: 9, haut: 2, dessus: metalTourne(c, CX, CY, LAITON)}); clou(c, CX, CY, 13, 8); },
	dessiner: (c, t, p) => {
		const Q: [number, number, string, number][] = [];
		for (const a of p.A) { const q = t / a.T + a.dec, k = Math.floor(q), u = doux(fract(q) / 0.86); for (let i = 0; i < a.m; i++) { const id = mod(i - k, a.m); let s = -k + i, h = 0; if (i === a.m - 1) { s += (a.n - a.m) * u; h = 10 * Math.sin(Math.PI * u); } const th = (a.s * s * TAU) / a.n - Math.PI / 2; Q.push([CX + a.r * Math.cos(th), CY + a.r * Math.sin(th), id === 0 ? LAITON : id % a.motif === 0 ? a.c2 : a.c, h]); } }
		for (const [x, y, , h] of Q) ombre(c, x, y, p.rb, 4 + h, 0.44); for (const [x, y, k] of Q) poser(c, k === LAITON ? 'laiton' : p.matiere, k, x, y, p.rb);
	},
};

/* ---------- 8. Le ruban de satin (en volume) ---------- */
const D3 = 1500, proj3 = (P: number[]): P2 => { const s = D3 / (D3 + P[2]); return [CX + P[0] * s, CY + P[1] * s]; };
const ruban: Motif = {
	id: 'ruban-torsade', nom: 'Le ruban de satin', sol: ['marbre', 'nuit', 'prune', 'noyer'],
	reglages: (r) => ({forme: parmi(r, ['rubans', 'mobius', 'helice', 'rubans']), nb: entier(r, 2, 3), pal: tirer(r, parmi(r, PEINTURES)), kx: entre(r, 0.004, 0.006), w: entre(r, 0.5, 0.85) * signe(r), tw: entre(r, 0.005, 0.009), wt: entre(r, 0.7, 1.2) * signe(r), bandes: entier(r, 5, 9), larg: entre(r, 66, 92), incl: entre(r, -0.5, -0.25), raye: r() < 0.5}),
	dessiner: (c, t, p) => {
		const F: [number, () => void][] = [], S = new Path2D(), face = (A: number[], B: number[], C0: number[], D: number[], recto: string, verso: string, fonce: number, haut: number) => {
			const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = -(ux * vy - uy * vx); const dos = nz < 0; if (dos) { nx = -nx; ny = -ny; nz = -nz; } const Q = [A, B, C0, D].map(proj3), k = dos ? verso : recto; if (haut) { Q.forEach(([x, y], i) => (i ? S.lineTo(x + haut * OXR, y + haut * OYR) : S.moveTo(x + haut * OXR, y + haut * OYR))); S.closePath(); }
			F.push([(A[2] + B[2] + C0[2] + D[2]) / 4, () => { quadrilatere(c, Q[0], Q[1], Q[2], Q[3], eclaire(k, nx, ny, nz, 0.34, fonce)); c.strokeStyle = eclaire(nuance(k, 0.3), nx, ny, nz, 0.25, fonce); c.lineWidth = 2.6; c.beginPath(); c.moveTo(Q[0][0], Q[0][1]); c.lineTo(Q[3][0], Q[3][1]); c.moveTo(Q[1][0], Q[1][1]); c.lineTo(Q[2][0], Q[2][1]); c.stroke(); }]);
		};
		const raie = (u: number) => (p.raye && fract(u) < 0.28 ? 0.62 : 1), P = p.pal;
		if (p.forme === 'rubans') for (let q = 0; q < p.nb; q++) {
			const M = 128, yq = (q - (p.nb - 1) / 2) * (p.nb === 3 ? 290 : 390), A = p.nb === 3 ? 62 : 104, W = p.larg, pts: number[][][] = []; for (let i = 0; i <= M; i++) { const x = -700 + (1400 * i) / M, ph = x * p.kx + t * p.w + q * 2.1, y = yq + A * Math.sin(ph), z = 140 * Math.cos(ph), tw = x * p.tw + t * p.wt + q * 1.3, cw = Math.cos(tw) * W, sw = Math.sin(tw) * W; pts.push([[x, y - cw, z - sw], [x, y + cw, z + sw]]); }
			for (let i = 0; i < M; i++) face(pts[i][0], pts[i][1], pts[i + 1][1], pts[i + 1][0], P[(3 * q) % 8], P[(3 * q + 1) % 8], raie((i / M) * p.bandes * 2 - t * 0.35), 0); S.addPath(chemin([...pts.map((e) => proj3(e[0])), ...pts.map((e) => proj3(e[1])).reverse()].map(([x, y]): P2 => [x + 62 * OXR, y + 62 * OYR]), true));
		} else if (p.forme === 'mobius') {
			const M = 190, R = 296, W = p.larg * 1.4, rz = t * 0.25 * Math.sign(p.w), rx = 1.05 + 0.22 * Math.sin(t * 0.23), ry = 0.35 * Math.sin(t * 0.17), tr = (x: number, y: number, z: number) => { let a = x * Math.cos(rz) - y * Math.sin(rz), b = x * Math.sin(rz) + y * Math.cos(rz); x = a; y = b; a = y * Math.cos(rx) - z * Math.sin(rx); b = y * Math.sin(rx) + z * Math.cos(rx); y = a; z = b; a = x * Math.cos(ry) + z * Math.sin(ry); b = -x * Math.sin(ry) + z * Math.cos(ry); return [a * 1.12, y * 1.12, b]; }, pt = (i: number, v: number) => { const u = (TAU * i) / M, k = Math.cos(u / 2); return tr((R + v * k) * Math.cos(u), (R + v * k) * Math.sin(u), v * Math.sin(u / 2)); };
			for (let i = 0; i < M; i++) { const k = degrade([P[0], P[2], P[4]], Math.abs((i / M) * 2 - 1), false, 24), f = raie((i / M) * p.bandes * 2 - t * 0.4); face(pt(i, -W), pt(i, W), pt(i + 1, W), pt(i + 1, -W), k, k, f, 60); }
		} else {
			const M = 140, R = 158, ax = Math.cos(p.incl), ay = Math.sin(p.incl), ex = -ay, ey = ax, W = p.larg * 0.72; for (let b = 0; b < 2; b++) { const pts: number[][][] = []; for (let i = 0; i <= M; i++) { const s = -760 + (1520 * i) / M, th = s * 0.0105 + t * p.w * 1.5 + b * Math.PI, x = ax * s + ex * R * Math.cos(th), y = ay * s + ey * R * Math.cos(th), z = R * Math.sin(th); pts.push([[x - ax * W * 0.5, y - ay * W * 0.5, z], [x + ax * W * 0.5, y + ay * W * 0.5, z]]); } for (let i = 0; i < M; i++) face(pts[i][0], pts[i][1], pts[i + 1][1], pts[i + 1][0], P[b * 3], P[b * 3 + 1], raie((i / M) * p.bandes * 2 - t * 0.35), 70); }
			for (let i = 4; i < M; i += 7) { const s = -760 + (1520 * i) / M, th = s * 0.0105 + t * p.w * 1.5, A = [ax * s + ex * R * Math.cos(th), ay * s + ey * R * Math.cos(th), R * Math.sin(th)], B = [ax * s - ex * R * Math.cos(th), ay * s - ey * R * Math.cos(th), -R * Math.sin(th)]; for (let q = 0; q < 4; q++) { const m = (u: number) => A.map((v, j) => v + (B[j] - v) * u), a = m(q / 4), b = m((q + 1) / 4), [x0, y0] = proj3(a), [x1, y1] = proj3(b); F.push([(a[2] + b[2]) / 2, () => tige(c, x0, y0, x1, y1, 6, 'laiton', LAITON, 0, 0)]); } }
		}
		c.fillStyle = 'rgba(14,6,14,.17)'; c.fill(S, p.forme === 'rubans' ? 'evenodd' : 'nonzero'); c.save(); c.translate(9, 13); c.fill(S, p.forme === 'rubans' ? 'evenodd' : 'nonzero'); c.restore(); F.sort((a, b) => b[0] - a[0]); for (const [, f] of F) f();
	},
};
const OXR = 0.52, OYR = 0.73;

/* ---------- 9. Le métier à tisser ---------- */
const tissage: Motif = {
	id: 'tissage', nom: 'Le métier à tisser', sol: ['noyer'],
	reglages: (r) => {
		const pal = tirer(r, parmi(r, PEINTURES)), raies = (nb: number) => { const s: number[] = []; for (let i = 0; i < nb; i++) { const k = i % 2 ? entier(r, 1, 2) : 0, l = entier(r, 2, 6); for (let q = 0; q < l; q++) s.push(k); } return s; }, chaine = raies(2 * entier(r, 1, 2)), ecossais = r() < 0.7, creme = '#f3e6cc', C3 = [pal[0], r() < 0.5 ? creme : pal[3], pal[5]];
		return {sp: entre(r, 40, 50), armure: parmi(r, ['toile', 'serge', 'serge', 'serge3', 'panier', 'losange', 'losange']), sens: signe(r), chaine, trame: ecossais ? chaine : raies(2 * entier(r, 1, 2)), cC: C3, cT: ecossais ? C3 : [pal[1], creme, pal[6]], duree: entre(r, 0.8, 1.15), y0: 212};
	},
	dessiner: (c, t, p) => {
		const sp = p.sp, ep = sp * 0.82, s = t / p.duree, R = Math.floor(s), u = s - R, nCol = Math.ceil(L / sp) + 1, x0 = (L - (nCol - 1) * sp) / 2, y0 = p.y0;
		const dessus = (k: number, col: number) => { switch (p.armure) { case 'toile': return mod(k + col, 2) === 0; case 'serge': return mod(col + p.sens * k, 4) < 2; case 'serge3': return mod(col + p.sens * k, 3) === 0; case 'panier': return mod((k >> 1) + (col >> 1), 2) === 0; default: { const m = mod(col, 12), m2 = m < 6 ? m : 12 - m; return mod(m2 + k, 4) < 2; } } };
		const yR = (k: number) => y0 + (s - k) * sp, kMin = R - Math.ceil((H - y0) / sp) - 1, v = doux(u / 0.72), droite = mod(R, 2) === 0, xn = droite ? -110 + (L + 220) * v : L + 110 - (L + 220) * v, cC = (col: number) => p.cC[p.chaine[mod(col, p.chaine.length)]], cT = (k: number) => p.cT[p.trame[mod(k, p.trame.length)]];
		// des fils de soie groupés par couleur : le creux sombre, le corps, la lumière, les torons
		const fils = (Q: [string, number, number, number, number][], vertical: boolean) => { const M = new Map<string, number[][]>(); for (const [k, a, b, d, e] of Q) { let l = M.get(k); if (!l) M.set(k, (l = [])); l.push([a, b, d, e]); } c.lineCap = 'butt'; for (const [k, l] of M) for (const [larg, n, dec, tirets] of [[1.08, -0.55, 0, 0], [0.84, 0, -0.02, 0], [0.30, 0.34, -0.20, 0], [0.80, 0.22, -0.02, 1]]) { c.globalAlpha = tirets ? 0.34 : 1; c.strokeStyle = nuance(k, n); c.lineWidth = ep * larg; c.setLineDash(tirets ? [2.6, 5.4] : []); c.beginPath(); const o = dec * ep; for (const [a, b, d, e] of l) if (vertical) { c.moveTo(a + o, b); c.lineTo(d + o, e); } else { c.moveTo(a, b + o); c.lineTo(d, e + o); } c.stroke(); } c.globalAlpha = 1; c.setLineDash([]); };
		const B: any[] = [], T: any[] = [], U: any[] = [], V: any[] = [], W: any[] = []; for (let col = 0; col < nCol; col++) { const x = x0 + col * sp; B.push([cC(col), x, y0 - sp * 0.5, x, H + 10]); if (dessus(R, col)) V.push([nuance(cC(col), -0.3), x, -10, x, y0 - sp * 0.4]); else W.push([cC(col), x, -10, x, y0 - sp * 0.4]); }
		for (let k = R; k >= kMin; k--) { const y = yR(k); T.push(k === R ? (droite ? [cT(k), -20, y, xn, y] : [cT(k), xn, y, L + 20, y]) : [cT(k), -20, y, L + 20, y]); for (let col = 0; col < nCol; col++) { const x = x0 + col * sp; if (k === R && (droite ? x > xn : x < xn)) continue; if (!dessus(k, col)) U.push([cC(col), x, y - sp * 0.52, x, y + sp * 0.52]); } }
		fils(B, true); fils(T, false); fils(U, true); c.fillStyle = 'rgba(14,6,10,.42)'; c.fillRect(0, 0, L, y0 - sp * 0.5); fils(V, true); c.fillStyle = 'rgba(14,6,10,.20)'; for (const w of W) c.fillRect(w[1] - ep * 0.2, 0, ep * 1.1, y0 - sp * 0.3); fils(W, true);
		// le peigne tasse le rang, la navette traverse avec sa bobine
		const tasse = u > 0.72 ? Math.sin(Math.PI * borne((u - 0.72) / 0.28)) : 0, yp = y0 - sp * 1.05 + tasse * sp * 0.6; c.strokeStyle = 'rgba(20,8,12,.45)'; c.lineWidth = 4; c.beginPath(); for (let col = 0; col <= nCol; col++) { const x = x0 + (col - 0.5) * sp + 4; c.moveTo(x, yp - 74); c.lineTo(x, yp + 6); } c.stroke(); c.strokeStyle = '#d9dde2'; c.lineWidth = 3.4; c.beginPath(); for (let col = 0; col <= nCol; col++) { const x = x0 + (col - 0.5) * sp; c.moveTo(x, yp - 78); c.lineTo(x, yp + 2); } c.stroke();
		piece(c, rectangle(CX, yp - 92, L + 60, 46, 6), '#ece6da', {ep: 9, haut: 12, genre: 'laque', arete: 3});
		if (xn > -108 && xn < L + 108) { const y = yR(R) - 4, q = new Path2D(); q.moveTo(xn - 104, y); q.quadraticCurveTo(xn - 56, y - 27, xn, y - 27); q.quadraticCurveTo(xn + 56, y - 27, xn + 104, y); q.quadraticCurveTo(xn + 56, y + 27, xn, y + 27); q.quadraticCurveTo(xn - 56, y + 27, xn - 104, y); q.closePath(); piece(c, q, '#e2633f', {ep: 10, haut: 8, genre: 'laque', arete: 3, force: 0.42}); c.fillStyle = 'rgba(40,16,12,.75)'; c.fill(rectangle(xn, y, 96, 27, 13)); const k = cT(R); c.lineCap = 'butt'; for (let i = 0; i < 12; i++) { const x = xn - 36 + i * 6.5; c.strokeStyle = nuance(k, -0.35); c.lineWidth = 6.5; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 2, y + 10); c.stroke(); c.strokeStyle = nuance(k, 0.12); c.lineWidth = 3.6; c.beginPath(); c.moveTo(x - 0.8, y - 9); c.lineTo(x + 1, y + 7); c.stroke(); } }
	},
};

/* ---------- 10. Les cubes laqués ---------- */
const cubes: Motif = {
	id: 'cubes-isometriques', nom: 'Les cubes laqués', sol: ['noyer'],
	reglages: (r) => { const a = entre(r, 54, 66); return {a, A: a * entre(r, 2.2, 3.2), onde: parmi(r, ['cercles', 'diagonale', 'interference', 'spirale']), kf: entre(r, 0.55, 0.9), om: entre(r, 1.5, 2.3), dir: entre(r, 0, TAU), pal: parmi(r, PROFONDEURS), bras: entier(r, 1, 3)}; },
	dessiner: (c, t, p) => {
		const a = p.a, A = p.A, dm = Math.ceil(540 / a) + 1, s0 = Math.floor(-CY / (a / 2)) - 3, s1 = Math.ceil((H - CY + A + a) / (a / 2)) + 2, ca = Math.cos(p.dir), sa = Math.sin(p.dir), sx = 3 * Math.cos(t * 0.31), sy = 3 * Math.sin(t * 0.27);
		const onde = (i: number, j: number) => (p.onde === 'cercles' ? 0.5 + 0.5 * Math.sin(Math.hypot(i, j) * p.kf - t * p.om) : p.onde === 'diagonale' ? 0.5 + 0.5 * Math.sin((i * ca + j * sa) * p.kf - t * p.om) : p.onde === 'interference' ? 0.25 * (2 + Math.sin(Math.hypot(i - sx, j - sy) * p.kf - t * p.om) + Math.sin(Math.hypot(i + sx, j + sy) * p.kf - t * p.om)) : 0.5 + 0.5 * Math.sin(Math.hypot(i, j) * p.kf * 0.8 + Math.atan2(j, i) * p.bras - t * p.om));
		c.fillStyle = '#1a0e14'; c.fillRect(0, 0, L, H);
		for (let s = s0; s <= s1; s++) for (let d = -dm; d <= dm; d++) {
			if (mod(s + d, 2)) continue; const i = (s + d) / 2, j = (s - d) / 2, w = onde(i, j), X = CX + d * a, Y = CY + (s * a) / 2 - A * w, P = a * 1.5 + A * w; if (Y - a / 2 > H || Y + a / 2 + P < 0) continue; const k = degrade(p.pal, w, false, 28), b = a - 1.2, h = b / 2, g = (onde(i - 1, j) - w) * A, e = (onde(i, j - 1) - w) * A;
			poly(c, nuance(k, -0.20), X - b, Y, X, Y + h, X, Y + h + P, X - b, Y + P); poly(c, nuance(k, -0.45), X + b, Y, X, Y + h, X, Y + h + P, X + b, Y + P); c.fillStyle = grain(c, k, 'papier'); c.beginPath(); c.moveTo(X, Y - h); c.lineTo(X + b, Y); c.lineTo(X, Y + h); c.lineTo(X - b, Y); c.closePath(); c.fill();
			// l'ombre du voisin plus haut, à gauche, tombe sur le dessus
			if (g > 2) { const q = Math.min(1, g / (a * 0.9)); poly(c, 'rgba(16,6,16,.30)', X - b, Y, X, Y - h, X + b * q, Y - h + h * q, X - b + b * q, Y + h * q); } if (e > 6) { const q = Math.min(1, e / (a * 1.8)); poly(c, 'rgba(16,6,16,.16)', X, Y - h, X + b, Y, X + b - b * q, Y + h * q, X - b * q, Y - h + h * q); }
			c.strokeStyle = 'rgba(255,252,240,.46)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X - b + 1, Y + 0.6); c.lineTo(X, Y + h - 0.4); c.lineTo(X + b - 1, Y + 0.6); c.stroke();
		}
	},
};

/* ---------- 11. Les anneaux d'émail ---------- */
const anneaux: Motif = {
	id: 'anneaux-de-progression', nom: "Les anneaux d'émail", sol: ['noyer', 'chene', 'noyer'],
	reglages: (r) => ({J: entier(r, 7, 9), K: entier(r, 6, 10), Ts: entre(r, 36, 60), pal: tirer(r, parmi(r, PEINTURES)), mode: parmi(r, ['chasse', 'souffle', 'chasse']), alterne: r() < 0.5, rot: entre(r, 0.05, 0.2)}),
	fixe: (c, p) => { for (let j = 0; j < p.J; j++) { const g = (420 - 74) / (p.J - 1); rainure(c, rond(CX, CY, 74 + j * g), g * 0.66, 0.9); } piece(c, rond(CX, CY, 34), LAITON, {ep: 7, haut: 1, dessus: metalTourne(c, CX, CY, LAITON)}); },
	dessiner: (c, t, p) => {
		const J = p.J, r0 = 74, g = (420 - r0) / (J - 1), lw = g * 0.6, tt = t + p.Ts * 0.37;
		for (let j = 0; j < J; j++) { const rr = r0 + j * g, u = fract((tt * (p.K + j)) / p.Ts), k = degrade(p.pal, j / J, true, 40), sens = p.alterne && j % 2 ? -1 : 1, a0 = -Math.PI / 2 + sens * t * p.rot * (j % 3 === 0 ? 1 : 0.4), tete = p.mode === 'chasse' ? doux(Math.min(1, u * 2)) : doux(u < 0.5 ? u * 2 : 2 - u * 2), queue = p.mode === 'chasse' ? doux(Math.max(0, u * 2 - 1)) : 0; const d = a0 + sens * queue * TAU, e = a0 + sens * Math.max(tete, queue + 0.002) * TAU, q = new Path2D(); q.arc(CX, CY, rr, Math.min(d, e), Math.max(d, e)); fil(c, q, k, lw, 2); const x = CX + rr * Math.cos(e), y = CY + rr * Math.sin(e); ombre(c, x, y, lw * 0.62, 4, 0.5); poser(c, 'laiton', LAITON, x, y, lw * 0.62); }
	},
};

/* ---------- 12. Les bulles de savon ---------- */
const BULLES: HTMLCanvasElement[] = [];
/** une vraie bulle : presque rien au milieu, les couleurs du savon vers le bord, la fenêtre reflétée deux fois (à l'endroit devant, à l'envers derrière) */
function bulle(v: number): HTMLCanvasElement {
	if (BULLES[v]) return BULLES[v]; const R = 104, n = 2 * R + 4, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d')!, im = g.createImageData(n, n), W = [650, 540, 450], vit = (nx: number, ny: number, nz: number, f: number) => { const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1, s = rx * -0.46 + ry * -0.64 + rz * 0.615, a = rx * 0.8 + ry * -0.6, b = rx * 0.369 + ry * 0.492 + rz * 0.788; return s > 0 && Math.abs(a) < 0.40 * f && Math.abs(b) < 0.46 * f && Math.abs(a) > 0.02 * f && Math.abs(b) > 0.02 * f ? 1 : 0; };
	for (let i = 0; i < n * n; i++) {
		const X = ((i % n) + 0.5 - n / 2) / R, Y = (Math.floor(i / n) + 0.5 - n / 2) / R, d = Math.hypot(X, Y), bord = borne((1 - d) * R + 0.5); if (!bord) continue; const nz = Math.sqrt(Math.max(0, 1 - d * d)), F = Math.pow(1 - nz, 1.7), ep = 300 + 210 * Y + 90 * Math.sin(X * 3.1 + Y * 2.2 + v * 1.9) + 60 * Math.sin(Y * 7 + X * 2 + v) + v * 70, C3 = W.map((w) => 0.5 + 0.5 * Math.cos((TAU * 2 * 1.33 * ep * Math.sqrt(1 - ((1 - nz * nz) / 1.77))) / w)), f1 = vit(X, Y, nz, 1), f2 = vit(-X, -Y, nz, 0.72), al = borne(0.045 + 0.80 * F + 0.80 * f1 + 0.34 * f2); const q = i * 4, m = Math.max(f1, f2 * 0.7); for (let k = 0; k < 3; k++) im.data[q + k] = 255 * borne((0.42 + 0.68 * C3[k]) * (1 - m) + m); im.data[q + 3] = 255 * al * bord;
	}
	g.putImageData(im, 0, 0); return (BULLES[v] = cv);
}
const bulles: Motif = {
	id: 'bulles', nom: 'Les bulles de savon', sol: ['pre'],
	reglages: (r) => { const nv = entier(r, 3, 4); return {delta: entre(r, 0.22, 0.32), rmin: 22, rmax: entre(r, 92, 124), sel: entre(r, 0, 1000), sources: Array.from({length: nv}, (_, i) => 80 + (920 * (i + 0.5)) / nv + entre(r, -40, 40)), vent: entre(r, -14, 14)}; },
	dessiner: (c, t, p) => {
		const dm = 0.16, B = (v: number, x: number, y: number, a: number, b: number) => c.drawImage(bulle(v), x - a, y - b, a * 2, b * 2);
		for (let v = 0; v < p.sources.length; v++) for (let k = Math.floor((t - 7) / dm); k <= Math.floor(t / dm); k++) { const tau = t - k * dm, sd = k * 13.1 + v * 7.7 + p.sel, rr = 5 + 8 * hasard(sd), vv = 130 + 80 * hasard(sd + 1), y = H + 14 - vv * tau - 8 * tau * tau; if (y < -14 || tau < 0) continue; B(Math.floor(hasard(sd + 5) * 5), p.sources[v] + (hasard(sd + 2) - 0.5) * 22 * tau + p.vent * tau + 5 * Math.sin(tau * 5 + sd), y, rr, rr); }
		// les grandes bulles : nées en bas à un rythme fixe, elles montent en ondulant et éclatent près du haut
		for (let k = Math.floor((t - 16) / p.delta); k <= Math.floor(t / p.delta); k++) {
			const tau = t - k * p.delta, sd = k * 3.7 + p.sel; if (tau < 0) continue; const rr = p.rmin + (p.rmax - p.rmin) * Math.pow(hasard(sd), 1.6), vv = 55 + rr * 1.1, y0 = H + rr, yPop = 40 + 330 * hasard(sd + 2), tPop = (-vv + Math.sqrt(vv * vv + 20 * (y0 - yPop))) / 10, A = 6 + rr * 0.24, om = 2.4 - rr * 0.012, ph = hasard(sd + 4) * TAU, v = Math.floor(hasard(sd + 3) * 5), ou = (q: number): P2 => [60 + 960 * hasard(sd + 1) + p.vent * q + A * Math.sin(om * q + ph), y0 - vv * q - 5 * q * q];
			if (tau < tPop) { const [x, y] = ou(tau), e = 1 + 0.045 * Math.sin(om * 2.3 * tau + ph); B(v, x, y, rr * e, rr / e); }
			else if (tau < tPop + 0.4) { const q = (tau - tPop) / 0.4, [x, y] = ou(tPop); for (let i = 0; i < 16; i++) { const an = (i / 16) * TAU + sd, dd = rr * (0.98 + 0.55 * q * (0.6 + 0.8 * hasard(sd + i * 3.1))), g = (2.4 + 3.4 * hasard(sd + i)) * (1 - q * 0.8); poser(c, 'verre', '#dcecf2', x + Math.cos(an) * dd, y + Math.sin(an) * dd + 60 * q * q, g); } }
		}
	},
};

export const MOTIFS_D: Motif[] = [triDeBarres, triEnCercle, engrenages, dominos, sablier, bocal, horloge, ruban, tissage, cubes, anneaux, bulles];
