// Famille B : les billes et les orbites, en vraies billes (laque, perle, acier, laiton) sur de vrais plateaux : planétaire de laiton, planche creusée,
// tapis de billard, berceau de Newton, serpent de perles, automate jongleur, bassin de poissons.
import {CX, CY, H, L, TAU, borne, doux, entier, entre, hasard, mod, parmi, signe, triangle, type Motif} from './outils';
import {anneau, billes, chemin, clou, cumul, cuvette, degrade, ETAGERE, feuilleNeuve, fil, nuance, ombre, ombreEtagere, PEINTURES, piece, poser, rainure, rectangle, rond, roue, roulante, tige, type Boule, type C, type P2} from './matieres';
import {peau, rouler, type Peau} from '../peintre';

const LAITON = '#d3a24a';
const tire = (r: () => number) => parmi(r, PEINTURES), melange = (r: () => number, a: string[]) => { const b = a.slice(), d = Math.floor(r() * a.length); return b.map((_, i) => a[(i + d) % a.length]); };

/* ---------- 1. Les orbites : un planétaire de laiton ---------- */
const orbites: Motif = {
	id: 'orbites', nom: 'Le planétaire', sol: ['nuit', 'noyer', 'prune'],
	reglages: (r) => {
		const n = entier(r, 5, 7), sens = signe(r), tour = entre(r, 26, 36), pal = melange(r, tire(r));
		return {soleil: parmi(r, ['#f2b134', '#ee8b2d', '#f6c445']), planetes: Array.from({length: n}, (_, i) => { const a = 128 + (296 * i) / (n - 1); return {a, ph: entre(r, 0, TAU), w: ((sens * TAU) / tour) * Math.pow(424 / a, 1.5), taille: entre(r, 17, 22) + (i % 2 ? entre(r, 4, 12) : 0), coul: pal[i % 8], lune: r() < 0.45, anneau: i > 1 && r() < 0.4, phl: entre(r, 0, TAU)}; })};
	},
	fixe: (c, p) => { for (const pl of p.planetes) { const q = rond(CX, CY, pl.a); c.lineWidth = 7; c.strokeStyle = 'rgba(10,4,10,.45)'; c.stroke(q); c.save(); c.translate(-0.8, -1.1); c.lineWidth = 4.4; c.strokeStyle = '#8a6426'; c.stroke(q); c.translate(-0.9, -1.2); c.lineWidth = 2.2; c.strokeStyle = '#f0cf86'; c.stroke(q); c.restore(); } },
	dessiner: (c, t, p) => {
		const P = p.planetes.map((pl: any) => { const th = pl.ph + pl.w * t; return {...pl, th, x: CX + pl.a * Math.cos(th), y: CY + pl.a * Math.sin(th)}; });
		for (const q of P) tige(c, CX, CY, q.x, q.y, 4.2, 'laiton', LAITON, 20, 0.34);
		for (const q of P) ombre(c, q.x, q.y, q.taille, 26, 0.5);
		for (const q of P) {
			if (q.anneau) { const g = anneau(q.x, q.y, q.taille * 1.35, q.taille * 1.95); piece(c, g, '#e2c58c', {ep: 3, haut: 22, genre: 'metal', arete: 1.4, force: 0.3}); }
			poser(c, 'laque', q.coul, q.x, q.y, q.taille);
			if (q.lune) { const a = q.phl + t * 2.4, d = q.taille * (q.anneau ? 2.5 : 2.0), x = q.x + d * Math.cos(a), y = q.y + d * Math.sin(a); ombre(c, x, y, 7.5, 26, 0.45); tige(c, q.x + q.taille * 0.9 * Math.cos(a), q.y + q.taille * 0.9 * Math.sin(a), x, y, 1.6, 'laiton', LAITON, 0, 0); poser(c, 'perle', '#e9e4da', x, y, 7.5); }
		}
		piece(c, roue(CX, CY, 74, 30, 4.93, t * 0.5 * Math.sign(p.planetes[0].w), 0, 0), LAITON, {ep: 7, haut: 24, genre: 'metal'}); ombre(c, CX, CY, 54, 30, 0.45); poser(c, 'laque', p.soleil, CX, CY, 56);
	},
};

/* ---------- 2. Le cercle de perles : des perles dans leurs rainures, reliées par un élastique ---------- */
const cercleDePerles: Motif = {
	id: 'cercle-de-perles', nom: 'Le cercle de perles', sol: ['noyer', 'chene'],
	reglages: (r) => { const K = entier(r, 9, 11), nb = parmi(r, [1, 2, 2, 3]), r0 = 68, r1 = 410, T = entre(r, 50, 80); return {K, nb, T, k0: entier(r, 1, 3), pal: melange(r, tire(r)), sens: signe(r), decal: T * parmi(r, [1 / 3, 1 / 4, 2 / 5, 1 / 2, 3 / 5]) - 3, r0, r1, rayon: ((r1 - r0) / (K - 1)) * 0.52, elastique: parmi(r, ['#d8323c', '#f4efe4', '#1d3f8f']), matiere: parmi(r, ['perle', 'laque'])}; },
	fixe: (c, p) => { for (let k = 0; k < p.K; k++) rainure(c, rond(CX, CY, p.r0 + ((p.r1 - p.r0) * k) / (p.K - 1)), p.rayon * 0.72, 0.62); },
	dessiner: (c, t, p) => {
		const tt = t + p.decal, rk = (k: number) => p.r0 + ((p.r1 - p.r0) * k) / (p.K - 1), pos = (k: number, j: number): P2 => { const a = ((p.sens * TAU * (p.k0 + k)) / p.T) * tt + (j * TAU) / p.nb - Math.PI / 2; return [CX + rk(k) * Math.cos(a), CY + rk(k) * Math.sin(a)]; };
		for (let j = 0; j < p.nb; j++) fil(c, chemin([[CX, CY], ...Array.from({length: p.K}, (_, k) => pos(k, j))]), p.elastique, 5.5, 9, false, 0.4);
		const B: Boule[] = []; for (let k = 0; k < p.K; k++) for (let j = 0; j < p.nb; j++) { const [x, y] = pos(k, j); B.push([x, y, p.rayon, degrade(p.pal, k / p.K, true, 40), 0]); } billes(c, B, p.matiere);
		clou(c, CX, CY, 24, 6);
	},
};

/* ---------- 3. Les points qui roulent : des billes dans des rainures droites ---------- */
const pointsSurDroites: Motif = {
	id: 'points-sur-droites', nom: 'Les billes qui roulent droit', sol: ['noyer', 'chene'],
	reglages: (r) => { const seq = [1]; for (let i = 0; i < 5; i++) seq.push(parmi(r, [1, 2, 3, -1, 1, 2, 3])); const N = entier(r, 7, 12); return {N, R: 408, w: (TAU / entre(r, 4.2, 6.4)) * signe(r), pal: melange(r, tire(r)), seq, segT: entre(r, 8, 12), trans: entre(r, 2.2, 3.2), rayon: N > 9 ? 27 : 32, matiere: parmi(r, ['laque', 'verre', 'perle'])}; },
	fixe: (c, p) => { const q = new Path2D(); for (let i = 0; i < p.N; i++) { const a = (i * Math.PI) / p.N; q.moveTo(CX - p.R * Math.cos(a), CY - p.R * Math.sin(a)); q.lineTo(CX + p.R * Math.cos(a), CY + p.R * Math.sin(a)); } rainure(c, q, p.rayon * 1.05, 0.62); },
	dessiner: (c, t, p) => {
		const m = (tt: number) => { const s = Math.floor(tt / p.segT), a = p.seq[mod(s, 6)], b = p.seq[mod(s + 1, 6)]; return a + (b - a) * doux((tt - s * p.segT - (p.segT - p.trans)) / p.trans); };
		const B: Boule[] = []; for (let i = 0; i < p.N; i++) { const phi = (i * Math.PI) / p.N, s = p.R * Math.cos(p.w * t - m(t) * phi); B.push([CX + s * Math.cos(phi), CY + s * Math.sin(phi), p.rayon, degrade(p.pal, i / p.N, true, 40), 0]); } billes(c, B, p.matiere, 0.5);
	},
};

/* ---------- 4. Le billard ---------- */
const CHIFFRES = new Map<string, Uint8ClampedArray>();
const chiffre = (n: number) => { const k = String(n); let d = CHIFFRES.get(k); if (!d) { const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 48, 48); g.fillStyle = '#14101a'; g.font = '900 34px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, 24, 26); d = g.getImageData(0, 0, 48, 48).data; CHIFFRES.set(k, d); } return d; };
const BILLARD = ['#f2b51f', '#1f4fb2', '#d42a2f', '#5b2a83', '#ef7a1f', '#14724a', '#8c1f2c', '#17151c'];
const billeNumero = (n: number): Peau => { const c = BILLARD[(n - 1) % 8], [R, G, B] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), raye = n > 8, D = chiffre(n); return peau('billard' + n, 'glacee', (x, y, z) => { const cote = Math.abs(z), u = 0.40; if (cote > 0.8 && Math.hypot(x, y) < u) { const i = Math.floor(((x * Math.sign(z)) / u) * 0.5 * 48 + 24), j = Math.floor((y / u) * 0.5 * 48 + 24), q = (borne(j, 0, 47) * 48 + borne(i, 0, 47)) * 4; return [D[q], D[q + 1], D[q + 2]]; } return raye && Math.abs(y) > 0.56 ? [250, 247, 238] : [R, G, B]; }); };
const billardLumineux: Motif = {
	id: 'billard-lumineux', nom: 'Le billard', sol: ['billard'],
	reglages: (r) => { const n = entier(r, 6, 9), nos = Array.from({length: 15}, (_, i) => i + 1).sort(() => r() - 0.5); return {n, billes: Array.from({length: n}, (_, i) => { const v = entre(r, 250, 420), a = entre(r, 0.28, 1.29) + (Math.PI / 2) * entier(r, 0, 3); return {vx: v * Math.cos(a), vy: v * Math.sin(a), x0: entre(r, 0, 2000), y0: entre(r, 0, 2000), no: i ? nos[i] : 0}; }), rayon: 31}; },
	dessiner: (c, t, p) => {
		const m = 64 + p.rayon, W = L - 2 * m, h = H - 2 * m, pos = (b: any, tt: number): P2 => [m + triangle(b.x0 + b.vx * tt, W), m + triangle(b.y0 + b.vy * tt, h)];
		if (!p.M) p.M = rouler(p.n, 4500, (k, i) => [...pos(p.billes[i], k / 30), p.rayon] as [number, number, number], 3);
		// le poil du tapis, couché sur leur passage
		c.lineCap = 'butt'; c.lineJoin = 'round'; for (let q = 4; q >= 0; q--) { const P = new Path2D(); for (const b of p.billes) for (let k = 0; k <= 8; k++) { const [x, y] = pos(b, t - (q + k / 8) * 0.24); if (k) P.lineTo(x, y); else P.moveTo(x, y); } c.strokeStyle = `rgba(4,46,26,${0.14 * (1 - q / 5)})`; c.lineWidth = p.rayon * 0.9; c.stroke(P); c.save(); c.translate(3, 4); c.strokeStyle = `rgba(190,255,214,${0.07 * (1 - q / 5)})`; c.lineWidth = 4; c.stroke(P); c.restore(); }
		const k = borne(Math.round(t * 30), 0, 4499), Q = p.billes.map((b: any) => pos(b, t)); for (const [x, y] of Q) ombre(c, x, y, p.rayon, 0, 0.55); Q.forEach(([x, y]: P2, i: number) => roulante(c, p.billes[i].no ? billeNumero(p.billes[i].no) : peau('blanche', 'glacee', (a, b, d) => (Math.hypot(a, b) < 0.13 && Math.abs(d) > 0.9 ? [208, 52, 48] : [250, 246, 234])), x, y, p.rayon, p.M, (k * p.n + i) * 9));
	},
};

/* ---------- 5. Le cadre qui tourne : la peinture à la bille ---------- */
const billardTournant: Motif = {
	id: 'billard-carre-tournant', nom: 'La peinture à la bille', sol: ['papier'],
	reglages: (r) => { const carre = r() < 0.6, w = carre ? 580 : entre(r, 650, 690), hb = carre ? w : w * entre(r, 0.52, 0.66), n = entier(r, 3, 4), pal = melange(r, PEINTURES[parmi(r, [0, 1, 3, 4])]); return {w, hb, billes: Array.from({length: n}, (_, i) => { const v = entre(r, 260, 380), a = entre(r, 0.3, 1.27) + (Math.PI / 2) * entier(r, 0, 3); return {vx: v * Math.cos(a), vy: v * Math.sin(a), x0: entre(r, 0, 2000), y0: entre(r, 0, 2000), coul: pal[(i * 3) % 8]}; }), wr: entre(r, 0.13, 0.24) * signe(r), rot0: entre(r, 0, TAU), rayon: 19, sechage: entre(r, 15, 20)}; },
	dessiner: (c, t, p) => {
		const ang = (tt: number) => p.rot0 + p.wr * tt, pos = (b: any, tt: number): P2 => { const x = -p.w / 2 + p.rayon + triangle(b.x0 + b.vx * tt, p.w - 2 * p.rayon), y = -p.hb / 2 + p.rayon + triangle(b.y0 + b.vy * tt, p.hb - 2 * p.rayon), a = ang(tt), co = Math.cos(a), si = Math.sin(a); return [CX + x * co - y * si, CY + x * si + y * co]; };
		const T = p.sechage, tt = t + T * 0.45, n = Math.floor(tt / T), debut = n * T - T * 0.45, u = t - debut, PAS = 1 / 5;
		const trait = (g: C, t0: number, t1: number) => { g.lineCap = g.lineJoin = 'round'; for (const b of p.billes) { const q = new Path2D(), N = Math.max(2, Math.ceil((t1 - t0) * 40)); for (let k = 0; k <= N; k++) { const [x, y] = pos(b, t0 + ((t1 - t0) * k) / N); if (k) q.lineTo(x, y); else q.moveTo(x, y); } g.strokeStyle = nuance(b.coul, -0.15); g.lineWidth = 12; g.stroke(q); g.save(); g.translate(-0.7, -1); g.strokeStyle = b.coul; g.lineWidth = 10.4; g.stroke(q); g.translate(-2.4, -3.2); g.strokeStyle = nuance(b.coul, 0.35); g.lineWidth = 1.5; g.stroke(q); g.restore(); } };
		const faits = Math.max(0, Math.floor(u / PAS)), peint = (d: number, k: number) => cumul(p, 'p' + d, k, (g, q) => trait(g, d * T - T * 0.45 + q * PAS, d * T - T * 0.45 + (q + 1) * PAS));
		const change = doux(u / 1.1);
		if (change < 1) { c.drawImage(peint(n - 1, Math.floor(T / PAS)), 0, 0); feuilleNeuve(c, change); if (u > 0.55) { const x0 = (1 - change) * 1120 + 46; c.save(); c.beginPath(); c.rect(x0, 0, L, H); c.clip(); c.drawImage(peint(n, faits), 0, 0); trait(c, debut + faits * PAS, t); c.restore(); } }
		else { c.drawImage(peint(n, faits), 0, 0); trait(c, debut + faits * PAS, t); }
		const a = ang(t), e = 30, co = Math.cos(a), si = Math.sin(a), P = (x: number, y: number): P2 => [CX + x * co - y * si, CY + x * si + y * co], W = p.w / 2, B = p.hb / 2;
		for (const [x, y, l, h] of [[0, -B - e / 2, p.w + 2 * e, e], [0, B + e / 2, p.w + 2 * e, e], [-W - e / 2, 0, e, p.hb], [W + e / 2, 0, e, p.hb]]) { const [X, Y] = P(x, y); piece(c, rectangle(X, Y, l, h, 3, a), '#ece6da', {ep: 14, haut: 2, genre: 'laque', arete: 3, force: 0.4}); }
		for (const [x, y] of [[-W - e / 2, -B - e / 2], [W + e / 2, -B - e / 2], [-W - e / 2, B + e / 2], [W + e / 2, B + e / 2]]) { const [X, Y] = P(x, y); poser(c, 'laiton', LAITON, X, Y, 6); }
		billes(c, p.billes.map((b: any) => { const [x, y] = pos(b, t); return [x, y, p.rayon, b.coul, 0] as Boule; }), 'laque', 0.5);
	},
};

/* ---------- 6. Le berceau de Newton ---------- */
const berceauDeNewton: Motif = {
	id: 'berceau-de-newton', nom: 'Le berceau de Newton', sol: ['ocre', 'bleu'],
	reglages: (r) => { const nb = parmi(r, [1, 1, 2]), dispos = nb === 1 ? [{x: CX, y: 96, Lf: 590, rb: 50, nMax: 6}] : [{x: 285, y: 330, Lf: 400, rb: 31, nMax: 5}, {x: 795, y: 330, Lf: 400, rb: 31, nMax: 5}]; return {metal: parmi(r, ['acier', 'acier', 'laiton']), berceaux: dispos.map((d) => { const n = entier(r, 5, d.nMax), demi = (n - 1) * d.rb, place = Math.min(d.x, L - d.x, nb === 1 ? 999 : 255) - 20 - demi - d.rb; return {...d, n, A: Math.min(entre(r, 0.48, 0.6), Math.asin(borne(place / d.Lf, 0.1, 0.95))), P: 1.5 * Math.sqrt(d.Lf / 470) * entre(r, 0.95, 1.12), ks: Array.from({length: 5}, () => entier(r, 1, Math.min(3, n - 2))), cyc: entier(r, 3, 5), off: entre(r, 0, 20)}; })}; },
	dessiner: (c, t, p) => {
		for (const b of p.berceaux) {
			const px = (i: number) => b.x + (i - (b.n - 1) / 2) * 2 * b.rb, u = (TAU * (t + b.off)) / b.P, s = Math.sin(u), k = b.ks[mod(Math.floor((t + b.off) / (b.P * b.cyc)), 5)], g = px(0) - b.rb - 46, d = px(b.n - 1) + b.rb + 46, bas = ETAGERE - 26, e = b.rb * 0.17;
			const pos = (i: number): P2 => { const a = (s < 0 && i < k) || (s > 0 && i >= b.n - k) ? b.A * s : 0; return [px(i) + b.Lf * Math.sin(a), b.y + b.Lf * Math.cos(a)]; };
			ombreEtagere(c, b.x, d - g + 110, 0.55);
			for (const x of [g, d]) tige(c, x + 14, b.y - 18, x + 14, bas, e * 1.15, p.metal, '#c9ccd2', 46, 0.2); tige(c, g + 14, b.y - 18, d + 14, b.y - 18, e * 1.15, p.metal, '#c9ccd2', 46, 0.2);
			c.strokeStyle = 'rgba(60,38,30,.55)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < b.n; i++) { const [x, y] = pos(i); c.moveTo(px(i) + 14, b.y - 18); c.lineTo(x, y); } c.stroke();
			const Q = Array.from({length: b.n}, (_, i) => pos(i)); for (const [x, y] of Q) ombre(c, x, y, b.rb, 50, 0.42); for (const [x, y] of Q) { poser(c, p.metal, p.metal === 'acier' ? '#dfe3ea' : LAITON, x, y, b.rb); poser(c, p.metal, '#c9ccd2', x, y - b.rb - 1, 5); }
			c.strokeStyle = 'rgba(250,248,244,.9)'; c.lineWidth = 2.2; c.beginPath(); for (let i = 0; i < b.n; i++) { const [x, y] = pos(i); c.moveTo(px(i) - 14, b.y + 8); c.lineTo(x, y - b.rb); } c.stroke();
			const socle = rectangle(b.x, bas + 14, d - g + 96, 40, 7); piece(c, socle, '#2b333b', {ep: 5, haut: 0, genre: 'laque', force: 0.2}); for (const x of [g - 14, d - 14]) tige(c, x, b.y + 8, x, bas + 2, e * 1.5, p.metal, '#c9ccd2', 40, 0.2); tige(c, g - 14 - e, b.y + 8, d - 14 + e, b.y + 8, e * 1.5, p.metal, '#c9ccd2', 40, 0.2); for (const x of [g - 14, d - 14]) poser(c, p.metal, '#c9ccd2', x, b.y + 8, e * 2);
		}
	},
};

/* ---------- 7. Le serpent de perles ---------- */
const nb3 = (r: () => number) => entier(r, 22, 28);
const serpentDeBilles: Motif = {
	id: 'serpent-de-billes', nom: 'Le serpent de perles', sol: ['nuit', 'prune', 'lin', 'billard'],
	reglages: (r) => { const [a, b] = parmi(r, [[3, 2], [2, 3], [4, 3], [3, 4], [1, 2], [3, 1]]); return {a, b, Ax: entre(r, 370, 400), Ay: entre(r, 320, 345), d0: entre(r, 0, TAU), dd: entre(r, 0.03, 0.06) * signe(r), v: entre(r, 210, 280), N: nb3(r), nb: parmi(r, [2, 2, 3]), pals: PEINTURES.slice().sort(() => r() - 0.5), raies: entier(r, 2, 4), ondule: entre(r, 8, 14)}; },
	dessiner: (c, t, p) => {
		// la piste, mesurée : les perles gardent leur écart quand elle tourne
		const d = p.d0 + p.dd * t, n = 720, X = new Float32Array(n + 1), Y = new Float32Array(n + 1), S = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const s = (i / n) * TAU; X[i] = CX + p.Ax * Math.sin(p.a * s + d); Y[i] = CY + p.Ay * Math.sin(p.b * s); S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0; }
		const tout = S[n], ch = (q: number): P2 => { const u = mod(q, tout); let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= u) a = m; else b = m; } const k = (u - S[a]) / (S[b] - S[a] || 1); return [X[a] + (X[b] - X[a]) * k, Y[a] + (Y[b] - Y[a]) * k]; };
		for (let k = 0; k < p.nb; k++) {
			const Q: [number, number, number, string][] = []; let s = p.v * t + (k * tout) / p.nb, r0 = 0; for (let i = 0; i < p.N; i++) { const r = i ? 14 + 17 * Math.pow(1 - i / (p.N - 1), 0.6) : 38; if (i) s -= (r + r0) * 0.86; r0 = r; const [x, y] = ch(s), [x1, y1] = ch(s + 3), [x2, y2] = ch(s - 3), nx = -(y1 - y2), ny = x1 - x2, nl = Math.hypot(nx, ny) || 1, o = p.ondule * Math.sin(i * 0.5 - t * 6) * Math.min(1, i / 6); Q.push([x + (nx / nl) * o, y + (ny / nl) * o, r, i ? p.pals[k][i % p.raies === 0 ? 5 : (Math.floor(i / p.raies) * 2) % 5] : p.pals[k][0]]); }
			const [hx, hy] = Q[0], a = Math.atan2(hy - Q[1][1], hx - Q[1][0]), co = Math.cos(a), si = Math.sin(a), pt = (x: number, y: number): P2 => [hx + x * co - y * si, hy + x * si + y * co], l = 52 + 12 * Math.sin(t * 9 + k);
			fil(c, chemin(Q.map(([x, y]) => [x, y] as P2)), '#efe2c4', 5, 8, false, 0.3);
			const [t0, t1] = [pt(24, 0), pt(l, 0)], la = new Path2D(); la.moveTo(...t0); la.lineTo(...t1); la.lineTo(...pt(l + 14, -9)); la.moveTo(...t1); la.lineTo(...pt(l + 14, 9)); fil(c, la, '#d8263c', 5, 8, false, 0.3);
			for (let i = p.N - 1; i >= 0; i--) { const [x, y, r, co2] = Q[i]; ombre(c, x, y, r, 0, 0.5); poser(c, i % p.raies === 0 && i ? 'laque' : 'laque', co2, x, y, r); }
			for (const q of [-1, 1]) { const [x, y] = pt(11, q * 15), [X, Y] = pt(15, q * 16); ombre(c, x, y, 10, 2, 0.35); poser(c, 'laque', '#fbf8f0', x, y, 10.5); poser(c, 'laque', '#17131c', X, Y, 5.6); }
		}
	},
};

/* ---------- 8. La danse des billes : elles sautent d'un creux à l'autre ---------- */
type Pas = {dest: number[]; mode: number[]; dir: number[]};
const danseDesBilles: Motif = {
	id: 'danse-des-billes', nom: 'La danse des billes', sol: ['noyer', 'chene', 'marbre'],
	reglages: (r) => { const cercle = r() < 0.6, cols = parmi(r, [3, 4]); return {cercle, N: cercle ? entier(r, 7, 10) : cols * 3, cols, rows: 3, R: 330, esp: cols === 4 ? 225 : 250, rayon: entre(r, 40, 46), tau: entre(r, 1.2, 1.6), pal: melange(r, tire(r)), g: entre(r, 0, 1000), matiere: parmi(r, ['laque', 'verre', 'perle'])}; },
	fixe: (c, p) => { if (p.cercle) rainure(c, rond(CX, CY, p.R), 16, 0.7); for (let a = 0; a < p.N; a++) { const [x, y] = placeDe(p, a); cuvette(c, x, y, p.rayon * 1.22); } },
	dessiner: (c, t, p) => {
		const N = p.N, T0 = t + 120, voisins = (a: number) => { const cl = a % p.cols, rw = Math.floor(a / p.cols), v: number[] = []; if (cl > 0) v.push(a - 1); if (cl < p.cols - 1) v.push(a + 1); if (rw > 0) v.push(a - p.cols); if (rw < p.rows - 1) v.push(a + p.cols); return v; };
		const pas = (j: number): Pas => {
			const hs = (k: number) => hasard(p.g + j * 7.31 + k * 1.917), dest = Array.from({length: N}, (_, i) => i), mode = new Array(N).fill(0), dir = new Array(N).fill(1), type = hs(0), sg = hs(3) < 0.5 ? -1 : 1;
			if (p.cercle && type < 0.35) { const k = (hs(1) < 0.65 ? 1 : 2) * (hs(2) < 0.5 ? -1 : 1); for (let i = 0; i < N; i++) { dest[i] = mod(i + k, N); mode[i] = 2; dir[i] = k; } }
			else if (type < 0.5) { for (let i = 0; i < N; i++) if (i !== N - 1 - i) { dest[i] = N - 1 - i; mode[i] = 1; dir[i] = sg; } }
			else { const ordre = Array.from({length: N}, (_, i) => i).sort((x, y) => hs(10 + x) - hs(10 + y)), libre = new Array(N).fill(true); let paires = 1 + Math.floor(hs(4) * Math.floor(N / 2)); for (const a of ordre) { if (!paires || !libre[a]) continue; const choix = (p.cercle ? ordre : voisins(a)).filter((b) => b !== a && libre[b]); if (!choix.length) continue; const b = choix[Math.floor(hs(30 + a) * choix.length) % choix.length]; libre[a] = libre[b] = false; dest[a] = b; dest[b] = a; mode[a] = mode[b] = 1; dir[a] = dir[b] = sg; paires--; } }
			return {dest, mode, dir};
		};
		const j = Math.max(1, Math.floor(T0 / p.tau)); let occ = Array.from({length: N}, (_, i) => i); for (let q = 0; q < j; q++) { const ps = pas(q), n2 = new Array(N); for (let a = 0; a < N; a++) n2[ps.dest[a]] = occ[a]; occ = n2; }
		const ps = pas(j), u = doux((T0 - j * p.tau) / (p.tau * 0.84)), B: Boule[] = [];
		for (let a = 0; a < N; a++) { const [x, y] = placeDe(p, a), k = degrade(p.pal, occ[a] / N, true, 40); if (!ps.mode[a]) { B.push([x, y, p.rayon, k, -8]); continue; } const saut = Math.sin(Math.PI * u); if (ps.mode[a] === 2) { const an = -Math.PI / 2 + ((a + ps.dir[a] * u) * TAU) / N; B.push([CX + p.R * Math.cos(an), CY + p.R * Math.sin(an), p.rayon, k, -8 + 10 * Math.sqrt(saut)]); continue; } const [X, Y] = placeDe(p, ps.dest[a]), mx = (x + X) / 2, my = (y + Y) / 2, an = Math.PI * u * ps.dir[a], co = Math.cos(an), si = Math.sin(an); B.push([mx + (x - mx) * co - (y - my) * si, my + (x - mx) * si + (y - my) * co, p.rayon * (1 + 0.16 * saut), k, -8 + 74 * saut]); }
		B.sort((m, n) => m[4]! - n[4]!); billes(c, B, p.matiere, 0.52);
	},
};
const placeDe = (p: any, a: number): P2 => { if (p.cercle) { const an = -Math.PI / 2 + (a * TAU) / p.N; return [CX + p.R * Math.cos(an), CY + p.R * Math.sin(an)]; } return [CX + ((a % p.cols) - (p.cols - 1) / 2) * p.esp, CY + (Math.floor(a / p.cols) - (p.rows - 1) / 2) * p.esp]; };

/* ---------- 9. La fontaine de perles ---------- */
const caisse = (c: C, x0: number, x1: number, haut: number, bas: number, coul: string) => { const n = 3, h = (bas - haut) / n; for (let k = 0; k < n; k++) piece(c, rectangle((x0 + x1) / 2, haut + h * (k + 0.5), x1 - x0, h - 3, 5), nuance(coul, k % 2 ? -0.05 : 0.05), {ep: 5, haut: 3, genre: 'laque', force: k === n - 1 ? 0.3 : 0.12}); for (const x of [x0 + 26, x1 - 26]) { piece(c, rectangle(x, (haut + bas) / 2, 30, bas - haut + 6, 4), nuance(coul, -0.14), {ep: 6, haut: 4, genre: 'laque', force: 0.3}); for (let k = 0; k < n; k++) poser(c, 'acier', '#c9ccd2', x, haut + h * (k + 0.5), 5); } };
const fontaine: Motif = {
	id: 'fontaine', nom: 'La fontaine de perles', sol: ['bleu', 'ocre'],
	reglages: (r) => { const nj = parmi(r, [1, 2, 3]), g = 1350, haut = entre(r, 640, 690), pal = melange(r, tire(r)), base = nj === 1 ? [{x: CX, a: 0}] : nj === 2 ? (r() < 0.5 ? [{x: CX - 230, a: 0.17}, {x: CX + 230, a: -0.17}] : [{x: CX - 110, a: -0.12}, {x: CX + 110, a: 0.12}]) : [{x: CX, a: 0}, {x: CX - 320, a: 0.2}, {x: CX + 320, a: -0.2}]; return {jets: base.map((j, i) => { const prof = entre(r, 0.08, 0.16); return {...j, V: Math.sqrt(2 * g * haut * (i ? entre(r, 0.72, 0.88) : 1)) / (1 + prof), taux: nj === 1 ? 120 : 90 / nj + 20, ecart: nj === 1 ? entre(r, 0.12, 0.17) : entre(r, 0.05, 0.08), prof, Pp: entre(r, 2.4, 4.5), ph: entre(r, 0, TAU), bal: entre(r, 0.02, 0.06), dec: i * 3}; }), g, pal, taille: entre(r, 13, 16), lot: [Array.from({length: 150}, () => [entre(r, 70, 1010), entre(r, 0, 30), Math.floor(r() * 8)])][0], caisse: parmi(r, ['#ece6da', '#2f6f6a', '#e2b27c'])}; },
	fixe: (c, p) => { ombreEtagere(c, CX, 1010, 0.5); piece(c, rectangle(CX, 772, 984, 40, 6), nuance(p.caisse, -0.5), {ep: 0, genre: 'laque', force: 0, arete: 0}); },
	dessiner: (c, t, p) => {
		const g = p.g, B: Boule[] = [], sol = 800;
		for (const [J, jet] of (p.jets as any[]).entries()) {
			const vie = (jet.V * 1.25 + Math.sqrt((jet.V * 1.25) ** 2 + 2 * g * 20)) / g, k0 = Math.floor((t - vie - 0.2) * jet.taux), k1 = Math.floor(t * jet.taux) + 1;
			for (let k = k0; k <= k1; k++) { const hs = (q: number) => hasard(k * 1.37 + J * 91.7 + q * 13.1), tb = (k + (hs(0) - 0.5) * 0.8) / jet.taux, u = t - tb; if (u < 0) continue; const V = jet.V * (1 + jet.prof * Math.sin((TAU * tb) / jet.Pp + jet.ph)) * (0.94 + 0.06 * hs(1)), an = jet.a + jet.bal * Math.sin(tb * 0.9 + jet.ph) + (hs(2) - 0.5) * jet.ecart * 2, y = 790 - V * Math.cos(an) * u + 0.5 * g * u * u; if (y > sol) continue; B.push([jet.x + V * Math.sin(an) * u, y, p.taille * (0.85 + 0.3 * hs(4)), p.pal[(Math.floor(tb * 0.55) + jet.dec + (hs(3) < 0.25 ? 1 : 0)) % 8 < 0 ? 0 : mod(Math.floor(tb * 0.55) + jet.dec + (hs(3) < 0.25 ? 1 : 0), 8)], 34]); }
		}
		c.globalAlpha = 1; for (const [x, y, r] of B) if (y < 770) ombre(c, x, y, r, 40, 0.3); for (const [x, y, r, k] of B) poser(c, 'perle', k, x, y, r);
		for (const [x, y, k] of p.lot) { const saute = Math.max(0, Math.sin(t * 5 + x)) * 3; ombre(c, x, 772 + y - saute, 15, 0, 0.35); poser(c, 'perle', p.pal[k], x, 772 + y - saute, 15); }
		caisse(c, 40, 1040, 796, ETAGERE + 14, p.caisse);
	},
};

/* ---------- 10. Le jongleur : un automate laqué et de laiton ---------- */
// des figures de jonglage valides (notation « siteswap » : la hauteur de chaque lancer, en temps)
const FIGURES = [[3], [4], [5], [5], [4, 4, 1], [5, 3, 1], [5, 3, 4], [7, 4, 1], [6, 4, 5], [5, 5, 0, 5, 0]];
const jongleur: Motif = {
	id: 'jongleur', nom: "L'automate jongleur", sol: ['ocre', 'bleu'],
	reglages: (r) => { const deux = r() < 0.3, pal = melange(r, tire(r)); return {pal, js: (deux ? [CX - 262, CX + 262] : [CX]).map((x) => { const fig = parmi(r, FIGURES), smax = Math.max(...fig), n = fig.reduce((a, b) => a + b, 0) / fig.length, b = smax >= 6 ? entre(r, 0.22, 0.26) : entre(r, 0.28, 0.33), d = entre(r, 0.45, 0.6), haut = deux ? 480 : 560, Tf = (smax - d) * b; return {x, fig, smax, n, b, d, g: (8 * haut) / (Tf * Tf), ecart: deux ? entre(r, 96, 108) : entre(r, 205, 235), off: entre(r, 0, 5), rb: deux ? 25 : 34}; }), yMain: 672, caisse_: parmi(r, ['#ece6da', '#2f6f6a', '#8c3350'])}; },
	dessiner: (c, t, p) => {
		for (const J of p.js) {
			const T0 = t + 60 + J.off, b = J.b, d = J.d, fig = J.fig as number[], len = fig.length, jMax = Math.floor(T0 / b) + 2, ids = new Int32Array(jMax + 1).fill(-1), arrive = new Int32Array(jMax + J.smax + 2).fill(-1); let neuve = 0; for (let j = 0; j <= jMax; j++) { const s = fig[j % len]; if (!s) continue; const id = arrive[j] >= 0 ? arrive[j] : neuve++; ids[j] = id; arrive[j + s] = id; }
			const mainX = (m: number) => J.x + (m === 0 ? J.ecart : -J.ecart), dedans = (m: number) => mainX(m) + (m === 0 ? -0.3 : 0.3) * J.ecart, dehors = (m: number) => mainX(m) + (m === 0 ? 0.3 : -0.3) * J.ecart;
			const main = (m: number, tt: number): P2 => { const ph = mod(tt / b - m, 2); if (ph < 2 - d) { const w = doux(ph / (2 - d)); return [dedans(m) + (dehors(m) - dedans(m)) * w, p.yMain - 26 * Math.sin(Math.PI * w)]; } const w = (ph - (2 - d)) / d; return [dehors(m) + (dedans(m) - dehors(m)) * w, p.yMain + 34 * Math.sin(Math.PI * w)]; };
			const vol = (s: number, m0: number, tau: number): P2 => { const Tf = (s - d) * b, x0 = dedans(m0), x1 = dehors((m0 + s) % 2), u = tau / Tf; return [x0 + (x1 - x0) * u, p.yMain - 0.5 * J.g * tau * (Tf - tau)]; };
			const k = Math.floor(T0 / b), Q: [number, number, string][] = []; for (let j = Math.max(0, k - J.smax); j <= Math.min(k, jMax); j++) { const s = fig[j % len]; if (!s || T0 < j * b || T0 >= (j + s) * b) continue; const tau = T0 - j * b, [x, y] = s === 2 || tau >= (s - d) * b ? main((j + s) % 2, T0) : vol(s, j % 2, tau); Q.push([x, y - J.rb * 0.45, p.pal[(ids[j] * 3) % 8]]); }
			const haut = 744, demi = J.ecart + 120, dansCuvette = (y: number) => y > p.yMain - J.rb - 14;
			ombreEtagere(c, J.x, demi * 2, 0.55); const boite = rectangle(J.x, (haut + ETAGERE + 14) / 2, demi * 2, ETAGERE + 14 - haut, 10);
			for (const m of [0, 1]) { const [x, y] = main(m, T0); tige(c, x, y + 20, mainX(m) + (x - mainX(m)) * 0.35, haut + 14, 8, 'laiton', LAITON, 34, 0.22); }
			for (const [x, y] of Q) ombre(c, x, y, J.rb, 46, 0.34);
			const coupe = (x: number, y: number, avant: boolean) => { const l = J.rb * 1.55, q = new Path2D(); if (avant) { q.moveTo(x - l, y); q.bezierCurveTo(x - l * 0.95, y + l * 1.0, x + l * 0.95, y + l * 1.0, x + l, y); q.ellipse(x, y, l, l * 0.2, 0, 0, Math.PI); q.closePath(); const g = c.createLinearGradient(x - l, 0, x + l, 0); g.addColorStop(0, '#a67226'); g.addColorStop(0.25, '#f7dc9c'); g.addColorStop(0.45, '#dca94e'); g.addColorStop(1, '#6d4714'); c.fillStyle = g; c.fill(q); } else { q.ellipse(x, y, l, l * 0.2, 0, 0, TAU); c.fillStyle = '#5a3a12'; c.fill(q); c.lineWidth = 3; c.strokeStyle = '#f3d48c'; c.stroke(q); } };
			for (const m of [0, 1]) { const [x, y] = main(m, T0); coupe(x, y, false); }
			for (const [x, y, co] of Q) if (dansCuvette(y)) poser(c, 'laque', co, x, y, J.rb);
			for (const m of [0, 1]) { const [x, y] = main(m, T0); coupe(x, y, true); }
			for (const [x, y, co] of Q) if (!dansCuvette(y)) poser(c, 'laque', co, x, y, J.rb);
			piece(c, boite, p.caisse_, {ep: 8, haut: 2, genre: 'laque', force: 0.25}); piece(c, rectangle(J.x, haut + 6, demi * 2 + 26, 22, 6), nuance(p.caisse_, -0.12), {ep: 5, haut: 4, genre: 'laque', force: 0.3});
			for (const m of [-1, 1]) piece(c, roue(J.x + m * demi * 0.46, haut + 66, 34, 14, 4.86, m * T0 * 1.6 + (m > 0 ? 0 : Math.PI / 14), 0, 7), LAITON, {ep: 5, haut: 3, genre: 'metal', arete: 1.6}); piece(c, roue(J.x, haut + 66, 34 * 0.99, 14, 4.86, -T0 * 1.6, 0, 7), LAITON, {ep: 5, haut: 3, genre: 'metal', arete: 1.6});
		}
	},
};

/* ---------- 11. L'atome : des anneaux de laiton autour d'une grappe de billes ---------- */
const atome: Motif = {
	id: 'atome', nom: "L'atome de laiton", sol: ['bleu', 'ocre'],
	reglages: (r) => { const nOrb = parmi(r, [3, 3, 4]), psi0 = entre(r, 0, TAU), pal = melange(r, PEINTURES[parmi(r, [0, 1, 3, 4])]), nN = entier(r, 12, 16); return {orbites: Array.from({length: nOrb}, (_, i) => ({R: 330, psi: psi0 + (i * Math.PI) / nOrb, incl: entre(r, 1.1, 1.28), n: parmi(r, [1, 1, 2]), w: entre(r, 1.2, 2.1) * signe(r), ph: entre(r, 0, TAU), coul: pal[(i * 2 + 2) % 8], osc: entre(r, 0, TAU)})), dpsi: entre(r, 0.05, 0.1) * signe(r), nN, Rn: 60, cP: pal[0], cN: pal[5], sorte: Array.from({length: nN}, () => r() < 0.5)}; },
	dessiner: (c, t, p) => {
		const F = 1900, Y0 = 405, point = (o: any, th: number): [number, number, number, number] => { const psi = o.psi + p.dpsi * t, i = o.incl + 0.12 * Math.sin(0.23 * t + o.osc), cp = Math.cos(psi), sp = Math.sin(psi), ci = Math.cos(i), a = o.R * Math.cos(th), b = o.R * Math.sin(th), z = b * Math.sin(i), s = F / (F - z); return [CX + (a * cp - b * sp * ci) * s, Y0 + (a * sp + b * cp * ci) * s, z, s]; };
		ombreEtagere(c, CX, 300, 0.55); tige(c, CX, Y0 + 40, CX, ETAGERE - 8, 9, 'laiton', LAITON, 70, 0.22);
		const demi = (o: any, devant: boolean) => { const q = new Path2D(); let av = point(o, 0), leve = true; for (let k = 1; k <= 96; k++) { const pt = point(o, (k / 96) * TAU); if ((av[2] + pt[2] >= 0) === devant) { if (leve) q.moveTo(av[0], av[1]); q.lineTo(pt[0], pt[1]); leve = false; } else leve = true; av = pt; } return q; };
		c.save(); c.translate(56, 78); c.lineWidth = 12; c.strokeStyle = 'rgba(40,20,20,.13)'; for (const o of p.orbites) { c.stroke(demi(o, false)); c.stroke(demi(o, true)); } c.restore();
		const cercle = (q: Path2D, k: number) => { c.lineCap = 'butt'; c.lineJoin = 'round'; c.lineWidth = 9.5 * k; c.strokeStyle = '#7a5218'; c.stroke(q); c.save(); c.translate(-0.8, -1.1); c.lineWidth = 7 * k; c.strokeStyle = '#d3a24a'; c.stroke(q); c.translate(-1, -1.4); c.lineWidth = 2.6 * k; c.strokeStyle = '#fff0c4'; c.stroke(q); c.restore(); };
		for (const o of p.orbites) cercle(demi(o, false), 0.9);
		const E: [number, number, number, number, string][] = []; for (const o of p.orbites) for (let e = 0; e < o.n; e++) { const [x, y, z, s] = point(o, o.ph + (e * TAU) / o.n + o.w * t); E.push([x, y, z, 25 * s * s, o.coul]); } E.sort((a, b) => a[2] - b[2]);
		for (const [x, y, , r] of E) ombre(c, x, y, r, 74, 0.34); ombre(c, CX, Y0, 100, 60, 0.4); for (const [x, y, z, r, k] of E) if (z < 0) poser(c, 'laque', k, x, y, r);
		const a1 = t * 0.6, a2 = t * 0.37, N: [number, number, number, string][] = []; for (let k = 0; k < p.nN; k++) { const y = 1 - (2 * (k + 0.5)) / p.nN, rr = Math.sqrt(1 - y * y), ph = k * 2.39996; let x = rr * Math.cos(ph), z = rr * Math.sin(ph); [x, z] = [x * Math.cos(a1) - z * Math.sin(a1), x * Math.sin(a1) + z * Math.cos(a1)]; N.push([x * p.Rn, (y * Math.cos(a2) - z * Math.sin(a2)) * p.Rn, y * Math.sin(a2) + z * Math.cos(a2), p.sorte[k] ? p.cP : p.cN]); } N.sort((u, v) => u[2] - v[2]); for (const [x, y, z, k] of N) { ombre(c, CX + x, Y0 + y, 34, 0, 0.35); poser(c, 'laque', k, CX + x, Y0 + y, 36 * (1 + 0.08 * z)); }
		for (const o of p.orbites) cercle(demi(o, true), 1.05); for (const [x, y, z, r, k] of E) if (z >= 0) poser(c, 'laque', k, x, y, r);
		piece(c, rectangle(CX, ETAGERE - 6, 250, 34, 8), '#2b333b', {ep: 6, haut: 2, genre: 'laque', force: 0.25});
	},
};

/* ---------- 12. Le banc de poissons ---------- */
const POISSONS = new Map<string, HTMLCanvasElement>();
const poisson = (k: string, tache: string, bat: number, l: number) => { const cle = k + tache + bat + l; let cv = POISSONS.get(cle); if (cv) return cv; cv = document.createElement('canvas'); cv.width = l + 8; cv.height = Math.ceil(l * 0.62) + 6; const g = cv.getContext('2d')!, w = Math.sin((bat / 6) * TAU); g.translate(4, cv.height / 2); g.scale(l / 100, l / 100);
	const q = new Path2D(); q.moveTo(100, 0); q.bezierCurveTo(88, -15, 62, -17, 42, -9 + w * 2); q.quadraticCurveTo(28, -4 + w * 4, 20, -2 + w * 7); q.lineTo(0, -17 + w * 15); q.quadraticCurveTo(9, w * 13, 0, 17 + w * 15); q.lineTo(20, 3 + w * 7); q.quadraticCurveTo(28, 5 + w * 4, 42, 9 + w * 2); q.bezierCurveTo(62, 17, 88, 15, 100, 0); q.closePath(); const na = new Path2D(); na.moveTo(70, -13); na.quadraticCurveTo(58, -30, 48, -27); na.quadraticCurveTo(54, -18, 56, -11); na.moveTo(70, 13); na.quadraticCurveTo(58, 30, 48, 27); na.quadraticCurveTo(54, 18, 56, 11); g.fillStyle = nuance(k, 0.25); g.globalAlpha = 0.85; g.fill(na); g.globalAlpha = 1; g.fillStyle = k; g.fill(q); g.save(); g.clip(q); g.fillStyle = tache; g.beginPath(); g.ellipse(78, -2, 12, 9, 0, 0, TAU); g.ellipse(48, 3, 13, 8, 0.3, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,10,20,.30)'; g.beginPath(); g.ellipse(58, 17, 60, 10, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.ellipse(64, -7, 26, 3, 0, 0, TAU); g.fill(); g.restore(); g.fillStyle = '#17131c'; for (const s of [-1, 1]) { g.beginPath(); g.arc(90, s * 6.4, 2.3, 0, TAU); g.fill(); } POISSONS.set(cle, cv); return cv; };
const essaim: Motif = {
	id: 'essaim', nom: 'Le banc de poissons', sol: ['etang'],
	reglages: (r) => { const forme = parmi(r, ['noeud', 'noeud', 'huit']), [pp, qq] = parmi(r, [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5]]), nF = entier(r, 2, 3), nD = Math.round(48 / nF), C = [['#f07a2a', '#fbf3e4'], ['#fbf3e4', '#e8492f'], ['#f6c445', '#f2efe6'], ['#2b2f3f', '#f6c445'], ['#e8493a', '#2b2230']].sort(() => r() - 0.5); return {forme, pp, qq, R0: 250, R1: 118, nD, vols: Array.from({length: nF}, (_, f) => ({u: Array.from({length: nD}, () => entre(r, -0.5, 0.5)), ro: Array.from({length: nD}, () => Math.pow(r(), 0.5) * entre(r, 90, 170)), al: Array.from({length: nD}, () => entre(r, 0, TAU)), w: Array.from({length: nD}, () => entre(r, 0.4, 1.3) * signe(r)), l: Array.from({length: nD}, () => entier(r, 9, 13) * 12), ph: (f * TAU) / nF + entre(r, -0.3, 0.3), etale: entre(r, 1.9, 2.8) / (forme === 'noeud' ? pp * 0.75 : 1), c: C[f]})), vit: entre(r, 0.13, 0.19) * signe(r), ry0: entre(r, 0, TAU)}; },
	dessiner: (c, t, p) => {
		const cou = (ph: number): P2 => { if (p.forme === 'huit') return [400 * Math.sin(ph), 640 * Math.sin(ph) * Math.cos(ph)]; const rr = p.R0 + p.R1 * Math.cos(p.qq * ph); return [rr * Math.cos(p.pp * ph) * 1.12, rr * Math.sin(p.pp * ph)]; }, a = p.ry0 + 0.03 * t, ca = Math.cos(a), sa = Math.sin(a);
		const place = (V: any, i: number, tt: number): P2 => { const ph = V.ph + p.vit * tt + V.etale * V.u[i], [x, y] = cou(ph), aa = V.al[i] + V.w[i] * tt, X = x + V.ro[i] * Math.cos(aa), Y = y + V.ro[i] * Math.sin(aa); return [CX + X * ca - Y * sa, CY + X * sa + Y * ca]; };
		const F: [number, number, number, number, string[], number][] = []; for (const V of p.vols) for (let i = 0; i < p.nD; i++) { const [x, y] = place(V, i, t), [x0, y0] = place(V, i, t - 0.12); F.push([x, y, Math.atan2(y - y0, x - x0), V.l[i], V.c, mod(Math.floor(t * 9 + V.al[i] * 3), 6)]); }
		for (const [x, y, an, l] of F) { c.save(); c.translate(x + 30, y + 44); c.rotate(an); c.fillStyle = 'rgba(4,18,22,.30)'; c.beginPath(); c.ellipse(0, 0, l * 0.42, l * 0.13, 0, 0, TAU); c.fill(); c.restore(); }
		for (const [x, y, an, l, [k, tache], bat] of F) { const s = poisson(k, tache, bat, l); c.save(); c.translate(x, y); c.rotate(an); c.drawImage(s, -s.width * 0.55, -s.height / 2); c.restore(); }
	},
};

export const MOTIFS_B: Motif[] = [orbites, cercleDePerles, pointsSurDroites, billardLumineux, billardTournant, berceauDeNewton, serpentDeBilles, danseDesBilles, fontaine, jongleur, atome, essaim];
