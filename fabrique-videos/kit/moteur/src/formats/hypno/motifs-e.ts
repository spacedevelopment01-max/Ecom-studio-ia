// Famille E : la géométrie, les courbes et la lumière. Chaque motif est une fonction pure du temps (voir outils.ts).
import {CX, CY, H, L, PALETTES, TAU, borne, doux, entier, entre, fract, halo, hasard, parmi, poserHalo, signe, teinte, traitLumineux, type Motif} from './outils';

/* ---------- petits outils propres à la famille ---------- */
const lumiere = (c: CanvasRenderingContext2D) => { c.globalCompositeOperation = 'lighter'; };
const normal = (c: CanvasRenderingContext2D) => { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
const pgcd = (a: number, b: number): number => (b ? pgcd(b, a % b) : a);
const modulo = (a: number, n: number) => ((a % n) + n) % n;
/** la teinte (0..360) d'une couleur #rrggbb, pour tirer les palettes de outils.ts */
function teinteDe(hex: string): number {
	const v = parseInt(hex.slice(1), 16), r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
	const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
	if (!d) return 0;
	const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return modulo(h * 60, 360);
}
/** quelques teintes qui vont ensemble, tirées d'une palette au hasard */
function teintes(r: () => number, n: number): number[] {
	const pal = parmi(r, PALETTES), dep = entier(r, 0, pal.length - 1), pas = parmi(r, [1, 2, 3]);
	return Array.from({length: n}, (_, i) => teinteDe(pal[(dep + i * pas) % pal.length]));
}
/** un trait de pluie lumineux pré-dessiné (la tête, en bas, est la plus vive) : ne dépend que de la teinte */
const trainees: Record<string, HTMLCanvasElement> = {};
function trainee(h: number): HTMLCanvasElement {
	const hh = modulo(Math.round(h / 5) * 5, 360), k = 'tr' + hh;
	if (trainees[k]) return trainees[k];
	const cv = document.createElement('canvas'); cv.width = 32; cv.height = 200;
	const g = cv.getContext('2d')!, gr = g.createLinearGradient(0, 0, 32, 0);
	gr.addColorStop(0, teinte(hh, 100, 55, 0)); gr.addColorStop(0.3, teinte(hh, 100, 55, 0.25)); gr.addColorStop(0.43, teinte(hh, 100, 62, 0.85));
	gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(0.57, teinte(hh, 100, 62, 0.85)); gr.addColorStop(0.7, teinte(hh, 100, 55, 0.25)); gr.addColorStop(1, teinte(hh, 100, 55, 0));
	g.fillStyle = gr;
	for (let y = 0; y < 200; y++) { g.globalAlpha = Math.pow(y / 199, 1.7); g.fillRect(0, y, 32, 1); }
	return (trainees[k] = cv);
}

/* ---------- 1. Lissajous ---------- */
/** Une figure de Lissajous en ruban de lumière : la tête trace, la queue s'éteint, le rapport des fréquences glisse. */
const lissajous: Motif = {
	id: 'lissajous',
	nom: 'La figure de Lissajous',
	reglages: (r) => {
		const [a, b] = parmi(r, [[3, 2], [5, 4], [3, 4], [5, 6], [4, 5], [5, 3], [7, 6], [2, 3], [4, 3]]);
		return {a, b, h: teintes(r, 3), derive: entre(r, 0.08, 0.16) * signe(r), vit: entre(r, 0.5, 0.8), brins: entier(r, 3, 5), ecart: entre(r, 0.03, 0.06),
			long: entre(r, 1.3, 1.9), variation: entre(r, 0.12, 0.3), ax: entre(r, 445, 495), ay: entre(r, 380, 425), ph: entre(r, 0, TAU)};
	},
	dessiner: (c, t, p) => {
		const a = p.a + p.variation * Math.sin(t * 0.045 + p.ph), b = p.b, long = TAU * p.long, K = 40, parK = 16;
		const rot = 0.12 * Math.sin(t * 0.05 + p.ph), cr = Math.cos(rot), sr = Math.sin(rot);
		c.lineCap = 'round'; c.lineJoin = 'round'; lumiere(c);
		const point = (s: number, dec: number, ech: number): [number, number] => {
			const x = p.ax * ech * Math.sin(a * s + p.a * p.vit * t), y = p.ay * ech * Math.sin(b * s + p.b * p.vit * t + p.derive * t + dec + p.ph);
			return [CX + x * cr - y * sr, CY + x * sr + y * cr];
		};
		for (let s = 0; s < p.brins; s++) {
			const dec = (s - (p.brins - 1) / 2) * p.ecart, ech = 1 - Math.abs(dec) * 0.6, h = p.h[s % p.h.length];
			for (let k = 0; k < K; k++) {
				const f = (k + 1) / K, al = Math.pow(f, 1.6);
				c.beginPath();
				for (let i = 0; i <= parK; i++) {
					const [X, Y] = point(-long + (long * (k + i / parK)) / K, dec, ech);
					if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
				}
				const hh = h + f * 40 + t * 6;
				c.strokeStyle = teinte(hh, 100, 60, 0.1 * al); c.lineWidth = 14; c.stroke();
				c.strokeStyle = teinte(hh, 100, 66, 0.9 * al); c.lineWidth = 2.6; c.stroke();
			}
			const [X, Y] = point(0, dec, ech);
			poserHalo(c, h + 40 + t * 6, X, Y, 46, 0.95);
		}
		normal(c);
	},
};

/* ---------- 2. Harmonographe ---------- */
const RAPPORTS = [[2, 3], [3, 2], [3, 4], [2, 1], [1, 3], [4, 3], [3, 1], [1, 2], [2, 5], [5, 4]];
/** Le harmonographe : deux pendules amortis tracent une rosace qui s'enroule vers le centre, puis une nouvelle commence. */
const harmonographe: Motif = {
	id: 'harmonographe',
	nom: 'L’harmonographe',
	reglages: (r) => ({d: entre(r, 0.0045, 0.007), cycle: entre(r, 14, 18), rythme: entre(r, 15, 20), h: teintes(r, 4), etendue: entre(r, 70, 160), sel: entre(r, 0, 1000),
		det: entre(r, 0.012, 0.035)}),
	dessiner: (c, t, p) => {
		const k = Math.floor(t / p.cycle), tau = t - k * p.cycle, U0 = 30;
		const figure = (n: number, uMax: number, alpha: number) => {
			const hs = (j: number) => hasard(p.sel + n * 13.37 + j * 1.91);
			const [fa, fb] = RAPPORTS[Math.floor(hs(0) * RAPPORTS.length) % RAPPORTS.length];
			const f1 = fa + (hs(1) - 0.5) * p.det, f2 = fb + (hs(2) - 0.5) * p.det, f3 = fa + (hs(3) - 0.5) * p.det, f4 = fb + (hs(4) - 0.5) * p.det;
			const q1 = hs(5) * TAU, q2 = hs(6) * TAU, q3 = hs(7) * TAU, q4 = hs(8) * TAU, w = 0.45 + 0.25 * hs(9), rot = hs(10) * TAU + t * 0.03;
			const h0 = p.h[modulo(n, p.h.length)], cr = Math.cos(rot), sr = Math.sin(rot);
			const N = Math.max(2, Math.ceil(uMax / 0.06)), G = 16;
			const pts = new Float32Array((N + 1) * 2);
			for (let i = 0; i <= N; i++) {
				const u = (uMax * i) / N, e = Math.exp(-p.d * u), e2 = Math.exp(-p.d * 1.3 * u);
				const x = 440 * (w * Math.sin(f1 * u * 0.5 + q1) * e + (1 - w) * Math.sin(f2 * u * 0.5 + q2) * e2);
				const y = 400 * ((1 - w) * Math.sin(f3 * u * 0.5 + q3) * e2 + w * Math.sin(f4 * u * 0.5 + q4) * e);
				pts[i * 2] = CX + x * cr - y * sr * 0.9; pts[i * 2 + 1] = CY + x * sr * 0.9 + y * cr;
			}
			c.lineCap = 'round'; c.lineJoin = 'round';
			for (let g = 0; g < G; g++) {
				const i0 = Math.floor((N * g) / G), i1 = Math.floor((N * (g + 1)) / G);
				if (i1 <= i0) continue;
				c.beginPath(); c.moveTo(pts[i0 * 2], pts[i0 * 2 + 1]);
				for (let i = i0 + 1; i <= i1; i++) c.lineTo(pts[i * 2], pts[i * 2 + 1]);
				const hh = h0 + (p.etendue * g) / G;
				c.globalAlpha = alpha; traitLumineux(c, (a) => teinte(hh, 100, 62, a), 1.25);
			}
			c.globalAlpha = 1;
			lumiere(c); poserHalo(c, h0 + p.etendue, pts[N * 2], pts[N * 2 + 1], 40, alpha);
		};
		// la figure d'avant s'efface pendant que la nouvelle commence à se tracer : l'écran n'est jamais vide
		const avant = 1 - doux(tau / 3);
		if (avant > 0.01) figure(k - 1, U0 + p.cycle * p.rythme, avant);
		figure(k, U0 + tau * p.rythme, doux(tau / 0.4) * 0.9 + 0.1);
		normal(c);
	},
};

/* ---------- 3. Tournesol ---------- */
const OR = Math.PI * (3 - Math.sqrt(5));
/** Le tournesol : des graines de lumière rangées selon l'angle d'or ; l'angle varie à peine et les spirales se tordent. */
const tournesol: Motif = {
	id: 'tournesol',
	nom: 'Le tournesol de lumière',
	reglages: (r) => ({N: entier(r, 1000, 1400), amp: entre(r, 0.0025, 0.006), w: entre(r, 0.05, 0.09), ph: entre(r, 0, TAU), rot: entre(r, 0.05, 0.12) * signe(r),
		mod: parmi(r, [8, 13, 21, 34]), h: teintes(r, 5), taille: entre(r, 0.85, 1.15), vague: entre(r, 1.1, 1.8)}),
	dessiner: (c, t, p) => {
		const al = OR + p.amp * Math.sin(t * p.w + p.ph), ech = 760 / Math.sqrt(p.N);
		lumiere(c);
		poserHalo(c, p.h[0], CX, CY, 200, 0.35);
		for (let i = 1; i <= p.N; i++) {
			const sq = Math.sqrt(i), rr = ech * sq * (1 + 0.03 * Math.sin(t * p.vague - sq * 0.35)), th = i * al + t * p.rot;
			const x = CX + rr * Math.cos(th), y = CY + rr * Math.sin(th);
			const s = (4 + 13 * (sq / Math.sqrt(p.N))) * p.taille * 1.8;
			if (x < -s || x > L + s || y < -s || y > H + s) continue;
			const bras = i % p.mod, h = p.h[bras % p.h.length] + 12 * Math.sin(t * 0.3 + bras);
			poserHalo(c, h, x, y, s, 0.9);
		}
		normal(c);
	},
};

/* ---------- 4. Polygones emboîtés ---------- */
/** Les carrés tordus : chaque polygone pose ses sommets sur les côtés du précédent ; la torsion respire et dessine des spirales. */
const polygonesEmboites: Motif = {
	id: 'polygones-emboites',
	nom: 'Les polygones emboîtés',
	reglages: (r) => ({n: parmi(r, [3, 4, 4, 5, 6, 8]), mode: parmi(r, ['respire', 'vrille', 'vrille']), w: entre(r, 0.1, 0.17), ph: entre(r, 0, TAU), rot: entre(r, 0.04, 0.1) * signe(r),
		sens: signe(r), h: teintes(r, 4), sombre: r() < 0.5, pasH: entre(r, 0, 1.5), bande: parmi(r, [1, 1, 2])}),
	dessiner: (c, t, p) => {
		const s = 0.5 + 0.5 * Math.sin(t * p.w + p.ph);
		let lam = p.mode === 'respire' ? 0.5 + 0.44 * Math.sin(t * p.w + p.ph) : 0.045 + 0.13 * s;
		if (p.sens < 0) lam = 1 - lam;
		const n = p.n, rot = t * p.rot;
		let vx: number[] = [], vy: number[] = [];
		for (let i = 0; i < n; i++) { const a = rot + (i * TAU) / n - Math.PI / 2; vx.push(CX + 800 * Math.cos(a)); vy.push(CY + 800 * Math.sin(a)); }
		const contour = new Path2D();
		for (let k = 0; k < 220; k++) {
			const rayon = Math.hypot(vx[0] - CX, vy[0] - CY);
			if (rayon < 2.5) break;
			const chemin = new Path2D();
			chemin.moveTo(vx[0], vy[0]); for (let i = 1; i < n; i++) chemin.lineTo(vx[i], vy[i]); chemin.closePath();
			contour.addPath(chemin);
			const hh = p.h[Math.floor(k / p.bande) % p.h.length] + k * p.pasH + 10 * Math.sin(t * 0.2);
			const prof = borne(rayon / 700), lum = 70 - 40 * prof;   // plus sombre au bord, plus clair vers le cœur : on tombe dedans
			c.fillStyle = p.sombre ? (k % 2 ? '#0a0914' : teinte(hh, 90, lum)) : teinte(hh, 85, k % 2 ? lum - 22 : lum);
			c.fill(chemin);
			const nx: number[] = [], ny: number[] = [];
			for (let i = 0; i < n; i++) { const j = (i + 1) % n; nx.push(vx[i] + (vx[j] - vx[i]) * lam); ny.push(vy[i] + (vy[j] - vy[i]) * lam); }
			vx = nx; vy = ny;
		}
		lumiere(c);
		c.lineJoin = 'round';
		c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 5; c.stroke(contour);
		c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.3; c.stroke(contour);
		poserHalo(c, p.h[0], CX, CY, 70, 0.7);
		normal(c);
	},
};

/* ---------- 5. Tunnel de cercles ---------- */
/** Le puits sans fond : des anneaux perlés naissent au centre et grandissent sans fin, leurs perles tracent des spirales. */
const tunnelDeCercles: Motif = {
	id: 'tunnel-de-cercles',
	nom: 'Le puits de cercles',
	reglages: (r) => {
		const forme = parmi(r, [0, 0, 0, 3, 4, 6]);
		return {q: entre(r, 1.13, 1.2), m: forme ? forme * parmi(r, [1, 2]) : entier(r, 7, 13), forme, twist: entre(r, 0.12, 0.3) * signe(r), v: entre(r, 0.5, 0.85),
			rot: entre(r, 0.06, 0.18) * signe(r), h: teintes(r, 4), pasH: entre(r, 14, 32)};
	},
	dessiner: (c, t, p) => {
		const z = t * p.v, lq = Math.log(p.q), base = 3;
		const kLo = Math.ceil(z - Math.log(980 / base) / lq), kHi = Math.floor(z - Math.log(2 / base) / lq);
		lumiere(c);
		poserHalo(c, p.h[0], CX, CY, 120, 0.7);
		const bx: number[][] = [], by: number[][] = [];
		for (let j = 0; j < p.m; j++) { bx.push([]); by.push([]); }
		c.lineJoin = 'round';
		for (let k = kHi; k >= kLo; k--) {
			const rr = base * Math.pow(p.q, z - k), ang = k * p.twist + t * p.rot, al = doux(rr / 50);
			const hh = p.h[modulo(k, p.h.length)] + t * 4, w = 1 + rr * 0.011;
			c.beginPath();
			if (!p.forme) c.arc(CX, CY, rr, 0, TAU);
			else for (let i = 0; i <= p.forme; i++) { const a = ang + (i * TAU) / p.forme; if (i) c.lineTo(CX + rr * Math.cos(a), CY + rr * Math.sin(a)); else c.moveTo(CX + rr * Math.cos(a), CY + rr * Math.sin(a)); }
			for (const [kk, a] of [[6, 0.06], [2.4, 0.18], [1, 0.8]] as [number, number][]) { c.strokeStyle = teinte(hh, 100, 62, a * al); c.lineWidth = w * kk; c.stroke(); }
			for (let j = 0; j < p.m; j++) {
				const a = ang + (j * TAU) / p.m, x = CX + rr * Math.cos(a), y = CY + rr * Math.sin(a);
				bx[j].push(x); by[j].push(y);
				if (x > -60 && x < L + 60 && y > -60 && y < H + 60) poserHalo(c, hh + 50, x, y, 4 + rr * 0.07, al);
			}
		}
		// les bras en spirale qui relient les perles d'un anneau à l'autre
		for (let j = 0; j < p.m; j++) {
			c.beginPath();
			for (let i = 0; i < bx[j].length; i++) if (i) c.lineTo(bx[j][i], by[j][i]); else c.moveTo(bx[j][i], by[j][i]);
			c.strokeStyle = teinte(p.h[1 % p.h.length] + j * 8, 100, 70, 0.1); c.lineWidth = 6; c.stroke();
			c.strokeStyle = teinte(p.h[1 % p.h.length] + j * 8, 100, 75, 0.35); c.lineWidth = 1.4; c.stroke();
		}
		normal(c);
	},
};

/* ---------- 6. Tables de multiplication ---------- */
/** Le cercle des tables : chaque point i est relié au point i × m ; m grandit doucement (cardioïde, néphroïde, rosaces…). */
const tablesDeMultiplication: Motif = {
	id: 'tables-de-multiplication',
	nom: 'Le cercle des tables',
	reglages: (r) => ({N: parmi(r, [180, 220, 260, 300]), m0: entre(r, 2, 6), vit: entre(r, 0.025, 0.045), h: teintes(r, 3), etendue: entre(r, 90, 240), rot: entre(r, 0.02, 0.06) * signe(r),
		R: entre(r, 430, 460)}),
	dessiner: (c, t, p) => {
		const m = p.m0 + p.vit * t, rot = t * p.rot - Math.PI / 2, B = 16, R = p.R;
		const fond = c.createRadialGradient(CX, CY, 0, CX, CY, R * 1.4);
		fond.addColorStop(0, teinte(p.h[0], 80, 30, 0.25)); fond.addColorStop(1, teinte(p.h[0], 80, 20, 0));
		c.fillStyle = fond; c.fillRect(0, 0, L, H);
		lumiere(c); c.lineCap = 'round';
		for (let b = 0; b < B; b++) {
			c.beginPath();
			for (let i = Math.floor((b * p.N) / B); i < Math.floor(((b + 1) * p.N) / B); i++) {
				const a1 = rot + (TAU * i) / p.N, a2 = rot + (TAU * i * m) / p.N;
				c.moveTo(CX + R * Math.cos(a1), CY + R * Math.sin(a1)); c.lineTo(CX + R * Math.cos(a2), CY + R * Math.sin(a2));
			}
			const hh = p.h[0] + (p.etendue * b) / B + 30 * Math.sin(t * 0.1);
			c.strokeStyle = teinte(hh, 100, 58, 0.09); c.lineWidth = 6; c.stroke();
			c.strokeStyle = teinte(hh, 100, 68, 0.6); c.lineWidth = 1.4; c.stroke();
		}
		c.beginPath(); c.arc(CX, CY, R + 6, 0, TAU);
		traitLumineux(c, (a) => teinte(p.h[1] + 20 * Math.sin(t * 0.2), 100, 62, a * 0.8), 2);
		for (let i = 0; i < p.N; i += 2) {
			const a = rot + (TAU * i) / p.N;
			poserHalo(c, p.h[0] + (p.etendue * i) / p.N, CX + (R + 6) * Math.cos(a), CY + (R + 6) * Math.sin(a), 7, 0.8);
		}
		normal(c);
	},
};

/* ---------- 7. Étoile qui respire ---------- */
/** Des étoiles {n/k} posées les unes dans les autres : elles respirent en vague et se changent lentement l'une en l'autre. */
const etoileQuiRespire: Motif = {
	id: 'etoile-qui-respire',
	nom: "L'étoile qui respire",
	reglages: (r) => {
		const nb = entier(r, 4, 6), h = teintes(r, nb);
		const couches = Array.from({length: nb}, (_, j) => {
			const n = parmi(r, [5, 7, 7, 8, 9, 9, 11, 12, 13]);
			const ks: number[] = []; for (let k = 2; k <= Math.floor((n - 1) / 2); k++) if (pgcd(n, k) === 1) ks.push(k);
			if (ks.length < 2) ks.unshift(1);
			return {n, ks, dep: entier(r, 0, ks.length - 1), sens: j % 2 ? -1 : 1, v: entre(r, 0.05, 0.14), h: h[j]};
		});
		return {couches, periode: entre(r, 7, 11), souffle: entre(r, 5, 8), Rmax: entre(r, 455, 475)};
	},
	dessiner: (c, t, p) => {
		lumiere(c); c.lineJoin = 'round';
		p.couches.forEach((q: any, j: number) => {
			const s = t / p.periode + j * 0.37, idx = Math.floor(s), u = doux((fract(s) - 0.6) / 0.4);
			const k1 = q.ks[modulo(idx + q.dep, q.ks.length)], k2 = q.ks[modulo(idx + 1 + q.dep, q.ks.length)];
			const R = p.Rmax * (1 - j * 0.15) * (0.74 + 0.26 * (0.5 + 0.5 * Math.sin((TAU * t) / p.souffle - j * 0.9)));
			const rot = q.sens * t * q.v + j * 0.4 - Math.PI / 2, hh = q.h + 15 * Math.sin(t * 0.2 + j);
			c.beginPath();
			const xs: number[] = [], ys: number[] = [];
			for (let i = 0; i <= q.n; i++) {
				const a1 = rot + (TAU * i * k1) / q.n, a2 = rot + (TAU * i * k2) / q.n;
				const x = CX + R * ((1 - u) * Math.cos(a1) + u * Math.cos(a2)), y = CY + R * ((1 - u) * Math.sin(a1) + u * Math.sin(a2));
				if (i) c.lineTo(x, y); else c.moveTo(x, y);
				xs.push(x); ys.push(y);
			}
			c.closePath();
			c.fillStyle = teinte(hh, 90, 50, 0.07); c.fill('evenodd');
			traitLumineux(c, (a) => teinte(hh, 100, 62, a), 2.3);
			for (let i = 0; i < q.n; i++) poserHalo(c, hh + 30, xs[i], ys[i], 18, 0.9);
		});
		poserHalo(c, p.couches[0].h, CX, CY, 90 + 20 * Math.sin((TAU * t) / p.souffle), 0.6);
		normal(c);
	},
};

/* ---------- 8. Kaléidoscope ---------- */
/** Le kaléidoscope : des formes de verre coloré glissent dans un coin du miroir, répété 6, 8 ou 12 fois en tournant. */
const kaleidoscope: Motif = {
	id: 'kaleidoscope',
	nom: 'Le kaléidoscope',
	reglages: (r) => {
		const nb = entier(r, 8, 11), h = teintes(r, 5);
		const formes = Array.from({length: nb}, (_, i) => ({type: entier(r, 0, 3), r0: entre(r, 70, 600), ra: entre(r, 30, 150), f1: entre(r, 0.1, 0.3), p1: entre(r, 0, TAU), f2: entre(r, 0.07, 0.25),
			p2: entre(r, 0, TAU), taille: entre(r, 28, 110), ta: entre(r, 0.2, 0.5), f3: entre(r, 0.2, 0.7) * signe(r), h: h[i % h.length] + entre(r, -12, 12)}));
		return {S: parmi(r, [6, 8, 12]), formes, rot: entre(r, 0.03, 0.09) * signe(r), h};
	},
	dessiner: (c, t, p) => {
		const S = p.S, coin = Math.PI / S;
		lumiere(c); c.lineJoin = 'round';
		poserHalo(c, p.h[0], CX, CY, 160, 0.55);
		for (const f of p.formes) {
			const rho = f.r0 + f.ra * Math.sin(t * f.f1 + f.p1), alpha = coin * (0.5 + 0.5 * Math.sin(t * f.f2 + f.p2));
			const taille = f.taille * (1 + f.ta * Math.sin(t * f.f1 * 1.7 + f.p2)), spin = t * f.f3;
			const x = rho * Math.cos(alpha), y = rho * Math.sin(alpha), hh = f.h + 20 * Math.sin(t * 0.15 + f.p1);
			const chemin = new Path2D();
			if (f.type === 0) chemin.arc(0, 0, taille, 0, TAU);
			else if (f.type === 1) chemin.ellipse(0, 0, taille, taille * 0.32, 0, 0, TAU);
			else {
				const nb = f.type === 2 ? 3 : 8;
				for (let i = 0; i <= nb; i++) { const a = (i * TAU) / nb, rr = f.type === 3 && i % 2 ? taille * 0.45 : taille; if (i) chemin.lineTo(rr * Math.cos(a), rr * Math.sin(a)); else chemin.moveTo(rr * Math.cos(a), rr * Math.sin(a)); }
				chemin.closePath();
			}
			const remplir = teinte(hh, 95, 55, 0.16), large = teinte(hh, 100, 60, 0.14), fin = teinte(hh, 100, 72, 0.9);
			for (let m = 0; m < S; m++) {
				for (const miroir of [1, -1]) {
					c.save();
					c.translate(CX, CY); c.rotate(t * p.rot + (m * TAU) / S); c.scale(1, miroir); c.translate(x, y); c.rotate(spin);
					c.fillStyle = remplir; c.fill(chemin);
					c.strokeStyle = large; c.lineWidth = 7; c.stroke(chemin);
					c.strokeStyle = fin; c.lineWidth = 1.8; c.stroke(chemin);
					c.restore();
				}
			}
		}
		normal(c);
	},
};

/* ---------- 9. Spirale d'Archimède ---------- */
/** Le disque hypnotique : des bandes de couleur en spirale d'Archimède tournent et semblent couler vers l'extérieur. */
const spiraleArchimede: Motif = {
	id: 'spirale-archimede',
	nom: "La spirale d'Archimède",
	reglages: (r) => {
		const B = parmi(r, [1, 2, 3, 4]);
		return {B, pas: B === 1 ? entre(r, 150, 200) : entre(r, 200, 300), vit: entre(r, 0.8, 1.4) * signe(r), h: teintes(r, B + 2), pulse: entre(r, 0.03, 0.06), sens: signe(r)};
	},
	dessiner: (c, t, p) => {
		const n = 2 * p.B, D = TAU / n, b = (p.pas / TAU) * (1 + p.pulse * Math.sin(t * 1.2)), Th = 800 / b + TAU, pasA = 0.035, phi = t * p.vit;
		const pt = (th: number, cj: number): [number, number] => { const rr = b * (th + cj), a = p.sens * th; return [CX + rr * Math.cos(a), CY + rr * Math.sin(a)]; };
		const bords = new Path2D();
		for (let j = 0; j < n; j += 2) {
			const cj = phi + j * D, chemin = new Path2D();
			let [x, y] = pt(-cj, cj); chemin.moveTo(x, y);
			for (let th = -cj; th <= -cj + Th; th += pasA) { [x, y] = pt(th, cj); chemin.lineTo(x, y); }
			for (let th = -cj + Th; th >= -cj - D; th -= pasA) { [x, y] = pt(th, cj + D); chemin.lineTo(x, y); }
			chemin.closePath();
			// chaque bande change de couleur en s'éloignant du centre (trois teintes de la palette)
			const m = j / 2, ond = 10 * Math.sin(t * 0.3), hA = p.h[m % p.h.length] + ond, hB = p.h[(m + 1) % p.h.length] + ond, hC = p.h[(m + 2) % p.h.length] + ond;
			const g = c.createRadialGradient(CX, CY, 0, CX, CY, 760);
			g.addColorStop(0, teinte(hA, 100, 88)); g.addColorStop(0.15, teinte(hA, 100, 64)); g.addColorStop(0.5, teinte(hB, 95, 55)); g.addColorStop(0.85, teinte(hC, 92, 45)); g.addColorStop(1, teinte(hC, 90, 32));
			c.fillStyle = g; c.fill(chemin);
			bords.addPath(chemin);
		}
		lumiere(c);
		c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 6; c.stroke(bords);
		c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5; c.stroke(bords);
		poserHalo(c, p.h[0], CX, CY, 110 * (1 + 0.15 * Math.sin(t * 1.2)), 0.8);
		normal(c);
		// un voile sombre sur les bords pour que l'œil soit tiré vers le centre
		const v = c.createRadialGradient(CX, CY, 200, CX, CY, 760);
		v.addColorStop(0, 'rgba(5,5,12,0)'); v.addColorStop(1, 'rgba(5,5,12,0.55)');
		c.fillStyle = v; c.fillRect(0, 0, L, H);
	},
};

/* ---------- 10. Vortex ---------- */
/** Le tourbillon : des milliers d'étoiles naissent sur des bras en spirale et s'enroulent vers le centre, plus vite près du cœur. */
const vortex: Motif = {
	id: 'vortex',
	nom: 'Le tourbillon de galaxie',
	reglages: (r) => {
		const W = entre(r, 0.5, 0.8);
		return {n: entier(r, 2800, 3400), A: parmi(r, [2, 2, 3, 4]), twist: entre(r, 2.2, 3.2), W, Op: W * 0.62, k: entre(r, 0.07, 0.12), sens: signe(r), h: teintes(r, 2),
			spread: entre(r, 120, 220) * signe(r), aplat: entre(r, 0.8, 0.95), sel: entre(r, 0, 1000), incl: entre(r, -0.35, 0.35), largeur: entre(r, 0.12, 0.22)};
	},
	dessiner: (c, t, p) => {
		const B = 7, beta = 0.7, K = p.W * Math.pow(200, beta), chemins: Path2D[][] = Array.from({length: B}, () => [new Path2D(), new Path2D(), new Path2D()]);
		const ci = Math.cos(p.incl), si = Math.sin(p.incl), etincelles: number[] = [];
		const ou = (rr: number, th: number): [number, number] => { const x = rr * Math.cos(th), y = rr * Math.sin(th) * p.aplat; return [CX + x * ci - y * si, CY + x * si + y * ci]; };
		lumiere(c);
		poserHalo(c, p.h[0], CX, CY, 260, 0.3);
		for (let i = 0; i < p.n; i++) {
			const hi = p.sel + i * 1.618, T = 3 + 3 * hasard(hi + 0.1), s = t / T + hasard(hi + 0.2), g = Math.floor(s), a = (s - g) * T;
			const hg = hi * 3.7 + g * 11.13, r0 = 70 + 760 * Math.sqrt(hasard(hg + 0.3)), bras = Math.floor(hasard(hg + 0.4) * p.A);
			const jit = (hasard(hg + 0.5) + hasard(hg + 0.6) + hasard(hg + 0.7) - 1.5) * p.largeur * (hasard(hg + 0.8) < 0.3 ? 6 : 1.4);
			// l'angle de naissance : sur un bras en spirale qui tourne lui-même lentement
			const tb = t - a, thb = (bras * TAU) / p.A + p.twist * Math.log(r0 / 100) + p.Op * tb + jit;
			// puis l'étoile tourne (plus vite près du centre) en tombant vers le cœur : angle intégré exactement
			const ang = (aa: number) => thb + (K * Math.pow(r0, -beta) * (Math.exp(p.k * beta * aa) - 1)) / (p.k * beta);
			const rr = r0 * Math.exp(-p.k * a), a2 = Math.max(0, a - 0.3), r2 = r0 * Math.exp(-p.k * a2);
			const al = doux(a / 0.6) * (1 - doux((a - (T - 1)) / 1)) * doux((rr - 10) / 50);
			if (al < 0.06) continue;
			const [x, y] = ou(rr, p.sens * ang(a)), [x2, y2] = ou(r2, p.sens * ang(a2));
			if (x < -20 || x > L + 20 || y < -20 || y > H + 20) continue;
			const hb = Math.min(B - 1, Math.floor((rr / 620) * B)), ab = al > 0.66 ? 2 : al > 0.33 ? 1 : 0;
			chemins[hb][ab].moveTo(x2, y2); chemins[hb][ab].lineTo(x, y);
			if (i % 9 === 0) etincelles.push(x, y, hb, al);
		}
		c.lineCap = 'round';
		const hB = (b: number) => p.h[0] + (b / (B - 1)) * p.spread;
		for (let b = 0; b < B; b++) for (let ab = 0; ab < 3; ab++) {
			const al = [0.3, 0.6, 0.95][ab], hh = hB(b);
			c.strokeStyle = teinte(hh, 100, 60, al * 0.13); c.lineWidth = 5; c.stroke(chemins[b][ab]);
			c.strokeStyle = teinte(hh, 100, 74, al); c.lineWidth = 1.4; c.stroke(chemins[b][ab]);
		}
		for (let i = 0; i < etincelles.length; i += 4) poserHalo(c, hB(etincelles[i + 2]), etincelles[i], etincelles[i + 1], 8, etincelles[i + 3]);
		poserHalo(c, p.h[0], CX, CY, 70 + 8 * Math.sin(t * 0.9), 1);
		normal(c);
	},
};

/* ---------- 11. Pluie de néons ---------- */
/** La pluie de néons : des traits de lumière tombent à des vitesses différentes et se reflètent sur un sol brillant. */
const pluieDeNeons: Motif = {
	id: 'pluie-de-neons',
	nom: 'La pluie de néons',
	reglages: (r) => {
		const h = teintes(r, 3), horizon = entre(r, 540, 620), vit = entre(r, 0.8, 1.15);
		const traits = Array.from({length: entier(r, 110, 150)}, () => {
			const z = Math.pow(r(), 1.3);
			return {z, x: entre(r, -40, L + 40), h: h[entier(r, 0, h.length - 1)] + entre(r, -10, 10), v: vit * (320 + 1100 * z), long: 70 + 290 * z, larg: 7 + 24 * z,
				sol: horizon + (935 - horizon) * z, ph: r()};
		}).sort((a, b) => a.z - b.z);
		return {h, horizon, traits};
	},
	dessiner: (c, t, p) => {
		const hz = p.horizon;
		// le sol brillant : une lueur à l'horizon et des lignes qui se resserrent au loin
		const sol = c.createLinearGradient(0, hz - 60, 0, H);
		sol.addColorStop(0, teinte(p.h[0], 80, 40, 0)); sol.addColorStop(0.12, teinte(p.h[0], 80, 35, 0.18)); sol.addColorStop(1, teinte(p.h[1], 80, 25, 0.12));
		c.fillStyle = sol; c.fillRect(0, hz - 60, L, H - hz + 60);
		lumiere(c);
		for (let k = 1; k <= 9; k++) {
			const y = hz + (H - hz) * Math.pow(k / 9, 2.2);
			c.strokeStyle = teinte(p.h[2] ?? p.h[0], 90, 60, 0.05 + 0.03 * Math.sin(t * 0.7 + k)); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y); c.lineTo(L, y); c.stroke();
		}
		c.beginPath(); c.moveTo(0, hz); c.lineTo(L, hz); traitLumineux(c, (a) => teinte(p.h[0], 100, 62, a * 0.5), 1.5);
		for (const q of p.traits) {
			const marge = 40, attente = 0.9, course = q.sol + q.long + marge + q.v * attente, tete = fract((t * q.v) / course + q.ph) * course - marge;
			const queue = tete - q.long, bas = Math.min(tete, q.sol), sp = trainee(q.h), al = 0.45 + 0.55 * q.z;
			if (queue < q.sol && bas > queue) {
				const hSrc = (200 * (bas - queue)) / q.long;
				c.globalAlpha = al; c.drawImage(sp, 0, 0, 32, hSrc, q.x - q.larg / 2, queue, q.larg, bas - queue);
				// le reflet : la même lumière, retournée sous la ligne du sol, plus pâle
				c.save(); c.translate(0, 2 * q.sol); c.scale(1, -1);
				c.globalAlpha = al * 0.3 * (0.4 + 0.6 * borne((bas - queue) / q.long)); c.drawImage(sp, 0, 0, 32, hSrc, q.x - q.larg * 0.6, queue, q.larg * 1.2, bas - queue);
				c.restore();
			}
			const dt = (tete - q.sol) / q.v;
			if (dt >= 0 && dt < attente) {
				// l'impact : un éclat puis une onde qui s'élargit sur le sol
				const u = dt / attente, rx = (10 + 150 * q.z) * Math.pow(u, 0.6), ry = rx * (0.12 + 0.14 * q.z), fade = Math.pow(1 - u, 1.6);
				c.globalAlpha = fade * al; c.strokeStyle = teinte(q.h, 100, 66, 0.9); c.lineWidth = 1 + 2 * q.z;
				c.beginPath(); c.ellipse(q.x, q.sol, rx + 1, ry + 0.5, 0, 0, TAU); c.stroke();
				if (u < 0.35) { const e = (1 - u / 0.35) * (20 + 60 * q.z); c.globalAlpha = al * (1 - u / 0.35); c.drawImage(halo(q.h), q.x - e * 1.6, q.sol - e * 0.4, e * 3.2, e * 0.8); }
			}
		}
		normal(c);
	},
};

/* ---------- 12. Lignes de champ ---------- */
type Terme = {A: number; k: number; ca: number; sa: number; w1: number; w2: number; p1: number; p2: number};
function psi(T: Terme[], x: number, y: number, t: number) {
	let s = 0;
	for (const q of T) s += q.A * Math.sin(q.k * (x * q.ca + y * q.sa) + q.p1 + q.w1 * t) * Math.sin(q.k * (y * q.ca - x * q.sa) + q.p2 + q.w2 * t);
	return s;
}
/** la vitesse du courant : le rotationnel de psi (elle suit exactement les lignes de niveau) */
function courant(T: Terme[], x: number, y: number, t: number, V: number): [number, number] {
	let dx = 0, dy = 0;
	for (const q of T) {
		const u = q.k * (x * q.ca + y * q.sa) + q.p1 + q.w1 * t, v = q.k * (y * q.ca - x * q.sa) + q.p2 + q.w2 * t;
		const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
		dx += q.A * q.k * (cu * q.ca * sv - su * cv * q.sa);
		dy += q.A * q.k * (cu * q.sa * sv + su * cv * q.ca);
	}
	return [dy * V, -dx * V];
}
/** Les lignes de champ : des lignes de courant lumineuses ondulent lentement ; des grains de lumière glissent le long. */
const lignesDeChamp: Motif = {
	id: 'lignes-de-champ',
	nom: 'Les lignes de champ',
	reglages: (r) => {
		const termes: Terme[] = Array.from({length: entier(r, 2, 3)}, (_, i) => {
			const a = entre(r, 0, TAU);
			return {A: i ? entre(r, 0.35, 0.7) : 1, k: TAU / entre(r, 520, 1000), ca: Math.cos(a), sa: Math.sin(a), w1: entre(r, 0.06, 0.16) * signe(r), w2: entre(r, 0.06, 0.16) * signe(r), p1: entre(r, 0, TAU), p2: entre(r, 0, TAU)};
		});
		const V = 95 / termes.reduce((s, q) => s + q.A * q.k * 0.7, 0);
		return {termes, V, niveaux: entier(r, 14, 20), h: teintes(r, 3), etendue: entre(r, 100, 220), nb: entier(r, 90, 130), vie: entre(r, 3.2, 4.5), sel: entre(r, 0, 1000)};
	},
	dessiner: (c, t, p) => {
		const pas = 20, nx = L / pas + 1, ny = H / pas + 1, G = new Float32Array(nx * ny);
		let mn = Infinity, mx = -Infinity;
		for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = psi(p.termes, i * pas, j * pas, t); G[j * nx + i] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
		const ecart = mx - mn || 1, NL = p.niveaux;
		const teinteDu = (v: number) => p.h[0] + p.etendue * borne((v - mn) / ecart) + t * 5;
		lumiere(c); c.lineCap = 'round';
		for (let l = 0; l < NL; l++) {
			const niv = mn + (ecart * (l + 0.5)) / NL, chemin = new Path2D();
			for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
				const a = G[j * nx + i], b = G[j * nx + i + 1], cc = G[(j + 1) * nx + i + 1], d = G[(j + 1) * nx + i];
				const cas = (a > niv ? 1 : 0) | (b > niv ? 2 : 0) | (cc > niv ? 4 : 0) | (d > niv ? 8 : 0);
				if (cas === 0 || cas === 15) continue;
				const x0 = i * pas, y0 = j * pas, pts: number[] = [];
				if ((a > niv) !== (b > niv)) pts.push(x0 + (pas * (niv - a)) / (b - a), y0);
				if ((b > niv) !== (cc > niv)) pts.push(x0 + pas, y0 + (pas * (niv - b)) / (cc - b));
				if ((cc > niv) !== (d > niv)) pts.push(x0 + pas * (1 - (niv - cc) / (d - cc)), y0 + pas);
				if ((d > niv) !== (a > niv)) pts.push(x0, y0 + pas * (1 - (niv - d) / (a - d)));
				for (let q = 0; q + 3 < pts.length; q += 4) { chemin.moveTo(pts[q], pts[q + 1]); chemin.lineTo(pts[q + 2], pts[q + 3]); }
			}
			const hh = teinteDu(niv);
			for (const [w, al] of [[7, 0.06], [2.6, 0.2], [1.1, 0.8]] as [number, number][]) { c.strokeStyle = teinte(hh, 100, 62, al); c.lineWidth = w; c.stroke(chemin); }
		}
		// les grains de lumière : chacun naît à une place fixe et suit le courant (intégré depuis sa naissance, sans mémoire)
		const dt = 1 / 15;
		for (let i = 0; i < p.nb; i++) {
			const hi = p.sel + i * 2.399, s = t / p.vie + hasard(hi + 0.1), g = Math.floor(s), age = (s - g) * p.vie, hg = hi * 5.1 + g * 7.77;
			let x = -40 + (L + 80) * hasard(hg + 0.2), y = -40 + (H + 80) * hasard(hg + 0.3), tt = t - age;
			const n = Math.floor(age / dt), xs: number[] = [x], ys: number[] = [y];
			for (let k = 0; k <= n; k++) {
				const h = k < n ? dt : age - n * dt;
				if (h <= 0) break;
				const [u1, v1] = courant(p.termes, x, y, tt, p.V), [u2, v2] = courant(p.termes, x + u1 * h * 0.5, y + v1 * h * 0.5, tt + h * 0.5, p.V);
				x += u2 * h; y += v2 * h; tt += h; xs.push(x); ys.push(y);
			}
			const al = doux(age / 0.5) * (1 - doux((age - (p.vie - 0.6)) / 0.6));
			if (al < 0.03 || x < -30 || x > L + 30 || y < -30 || y > H + 30) continue;
			const hh = teinteDu(psi(p.termes, x, y, t)) + 30, dep = Math.max(0, xs.length - 9);
			c.beginPath(); c.moveTo(xs[dep], ys[dep]); for (let k = dep + 1; k < xs.length; k++) c.lineTo(xs[k], ys[k]);
			c.strokeStyle = teinte(hh, 100, 75, 0.5 * al); c.lineWidth = 2.5; c.stroke();
			poserHalo(c, hh, x, y, 16, al);
		}
		normal(c);
	},
};

export const MOTIFS_E: Motif[] = [
	lissajous, harmonographe, tournesol, polygonesEmboites, tunnelDeCercles, tablesDeMultiplication,
	etoileQuiRespire, kaleidoscope, spiraleArchimede, vortex, pluieDeNeons, lignesDeChamp,
];
