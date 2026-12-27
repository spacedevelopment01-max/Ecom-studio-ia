// Famille C : les vagues, les étoffes et les volumes, en vraies matières : mer de billes, blocs de bois qui montent, rideau de perles, nappe à carreaux,
// écheveaux de soie, collines de papier, nœud en sucre d'orge, boule d'épingles, cubes de laiton.
import {CX, CY, H, L, TAU, borne, entier, entre, hasard, mod, parmi, signe, type Motif} from './outils';
import {bloc, chemin, degrade, eclaire, ETAGERE, feuille, grain, nuance, ombre, ombreEtagere, PEINTURES, piece, poser, PROFONDEURS, quadrilatere, rectangle, rond, tige, tirer, tour3, tourne, type P2} from './matieres';

const LAITON = '#d3a24a';
type Vague = {kx: number; ky: number; w: number; a: number; ph: number};
const vagues = (r: () => number, nb: number, lmin: number, lmax: number, amp: number): Vague[] => { const d0 = entre(r, 0, TAU); return Array.from({length: nb}, (_, i) => { const an = d0 + entre(r, -0.8, 0.8) + (i === 3 ? 1.3 : 0), k = TAU / (entre(r, lmin, lmax) / (1 + i * 0.4)); return {kx: k * Math.cos(an), ky: k * Math.sin(an), w: entre(r, 0.9, 1.5) * (1 + i * 0.25), a: (amp / nb) * entre(r, 0.8, 1.2) / (1 + i * 0.3), ph: entre(r, 0, TAU)}; }); };

/** 1. La mer de billes : des rangées de billes montées sur des tiges montent et descendent en houle. */
const vagueDePoints: Motif = {
	id: 'vague-de-points', nom: 'La mer de billes', sol: ['noyer', 'nuit'],
	reglages: (r) => ({V: vagues(r, 4, 330, 560, 60), pal: parmi(r, PROFONDEURS), pas: entier(r, 38, 43), matiere: parmi(r, ['laque', 'perle', 'laque'])}),
	dessiner: (c, t, p) => {
		const n = Math.floor(960 / p.pas), m = Math.floor(840 / p.pas), x0 = CX - ((n - 1) * p.pas) / 2, y0 = CY + 14 - ((m - 1) * p.pas) / 2, R = p.pas * 0.45, Q: [number, number, number, string][] = []; let A = 0; for (const v of p.V) A += v.a;
		for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * p.pas, y = y0 + j * p.pas; let z = 0, dx = 0, dy = 0; for (const v of p.V) { const th = v.kx * x + v.ky * y - v.w * t + v.ph; z += v.a * Math.sin(th); const q = v.a * 0.22 * Math.cos(th), k = Math.hypot(v.kx, v.ky); dx += (q * v.kx) / k; dy += (q * v.ky) / k; } const h = z / A; ombre(c, x + dx * 0.5, y, R * (1 - h * 0.08), 10 + 18 * (h + 1), 0.42); Q.push([x + dx, y + dy - z * 0.62, R * (1 + 0.13 * h), degrade(p.pal, 0.5 + 0.56 * h, false, 28)]); }
		for (const [x, y, q, k] of Q) poser(c, p.matiere, k, x, y, q);
	},
};

/** 2. Les blocs qui ondulent : un parquet de blocs peints, soulevé par des ondes qui se croisent. */
const ondesCroisees: Motif = {
	id: 'ondes-croisees', nom: 'Les blocs qui ondulent', sol: ['noyer'],
	reglages: (r) => { const lam = entre(r, 230, 330); return {S: Array.from({length: entier(r, 2, 3)}, () => ({ax: entre(r, 180, 380), ay: entre(r, 120, 300), fx: entre(r, 0.03, 0.07) * signe(r), fy: entre(r, 0.03, 0.06) * signe(r), px: entre(r, 0, TAU), py: entre(r, 0, TAU)})), k: TAU / lam, w: (TAU / lam) * entre(r, 90, 130), pal: parmi(r, PROFONDEURS), pas: parmi(r, [45, 48, 54])}; },
	dessiner: (c, t, p) => {
		const S = p.S.map((s: any): P2 => [CX + s.ax * Math.sin(t * s.fx * TAU + s.px), CY + s.ay * Math.sin(t * s.fy * TAU + s.py)]), n = Math.ceil(L / p.pas), x0 = CX - (n * p.pas) / 2, m = Math.ceil((H + 50) / p.pas); c.fillStyle = '#1c1016'; c.fillRect(0, 0, L, H);
		const U = (i: number, j: number) => { let s = 0; for (const [a, b] of S) s += Math.cos(p.k * Math.hypot(x0 + i * p.pas - a, 10 + j * p.pas - b) - p.w * t); return 0.5 + (0.5 * s) / S.length; }, V = new Float32Array((n + 1) * (m + 1)); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) V[j * (n + 1) + i] = U(i - 1, j - 1);
		for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * p.pas + 1, a = (j + 1) * (n + 1) + i + 1, u = V[a], h = 6 + 40 * u, y = 10 + j * p.pas, l = p.pas - 2, g = Math.min(l, (V[a - 1] - u) * 52), d = Math.min(l, (V[a - n - 1] - u) * 34); bloc(c, x, y, l, h, degrade(p.pal, u, false, 28)); c.fillStyle = 'rgba(16,4,14,.30)'; if (g > 1) c.fillRect(x, y - h, g, l); if (d > 1) c.fillRect(x + Math.max(0, g), y - h, l - Math.max(0, g), d); }
	},
};

/** 3. Le rideau de perles : des dizaines de fils de perles pendus à une tringle ondulent dans un courant d'air. */
const rideauDeLignes: Motif = {
	id: 'rideau-de-lignes', nom: 'Le rideau de perles', sol: ['ocre', 'bleu'],
	reglages: (r) => ({n: entier(r, 28, 34), pal: tirer(r, parmi(r, PEINTURES)), dessin: parmi(r, ['chevron', 'losange', 'vague']), kf: entre(r, 0.0055, 0.009), wf: entre(r, 0.7, 1.1) * signe(r), a1: entre(r, 18, 30), a2: entre(r, 7, 13), w2: entre(r, 1.6, 2.4) * signe(r), p2: entre(r, 0.25, 0.5), larg: entier(r, 3, 4)}),
	dessiner: (c, t, p) => {
		const n = p.n, e = 960 / (n - 1), R = Math.min(13.5, e * 0.42), pas = R * 1.92, m = Math.floor(730 / pas), y0 = 62;
		const X = (i: number, j: number) => { const x = 60 + i * e, k = Math.pow(j / m, 1.25); return x + k * (p.a1 * Math.sin(p.kf * x + p.wf * t + j * 0.05) * 1.7 + p.a2 * Math.sin(p.w2 * t + i * p.p2 - j * 0.16)); };
		const P = new Path2D(); for (let i = 0; i < n; i++) { P.moveTo(60 + i * e, y0 - 20); for (let j = 0; j <= m; j += 3) P.lineTo(X(i, j), y0 + j * pas); } c.save(); c.translate(26, 36); c.strokeStyle = 'rgba(50,24,24,.17)'; c.lineWidth = R * 1.7; c.lineJoin = 'round'; c.stroke(P); c.restore(); c.strokeStyle = 'rgba(245,238,224,.8)'; c.lineWidth = 2; c.stroke(P);
		for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = Math.abs(i - (n - 1) / 2), b = p.dessin === 'chevron' ? j + Math.round(a) : p.dessin === 'losange' ? Math.abs(((j + 200) % 16) - 8) + Math.abs(((Math.round(a) + 200) % 16) - 8) : j + Math.round(3.4 * Math.sin(i * 0.5)); const bout = j === m; poser(c, bout ? 'laiton' : 'perle', bout ? LAITON : p.pal[mod(Math.floor(b / p.larg), 8)], X(i, j), y0 + j * pas, bout ? R * 0.8 : R); }
		tige(c, 26, 40, 1054, 40, 15, 'bois', '#8a5a3a', 22, 0.3); for (const x of [26, 1054]) { ombre(c, x, 40, 22, 20, 0.35); poser(c, 'laiton', LAITON, x, 40, 22); }
	},
};

/** 4. L'égaliseur : des colonnes de bois peint sortent d'une boîte et font sauter une bille, ou des crayons de couleur battent en soleil. */
const egaliseur: Motif = {
	id: 'egaliseur', nom: 'Les colonnes qui dansent', sol: ['ocre', 'bleu'],
	reglages: (r) => ({n: entier(r, 7, 9), ondes: Array.from({length: 5}, (_, m) => ({f: entre(r, 0.6, 2.2) * (1 + m * 0.3), g: (m < 2 ? entre(r, 0.25, 0.6) : entre(r, 0.9, 2)) * signe(r), ph: entre(r, 0, TAU), a: m < 2 ? entre(r, 0.7, 1) : entre(r, 0.35, 0.6)})), pal: tirer(r, parmi(r, PEINTURES)), battement: entre(r, 1.6, 2.1), bois: parmi(r, ['#a86a42', '#c98a55', '#5a3a28']), blocs: r() < 0.6}),
	dessiner: (c, t, p) => {
		let somme = 0; for (const o of p.ondes) somme += o.a;
		const niveau = (i: number, tt: number) => { let v = 0; for (const o of p.ondes) v += o.a * Math.sin(o.f * tt + i * o.g + o.ph); return borne(0.52 + (0.62 * v) / somme + Math.pow(0.5 + 0.5 * Math.sin(tt * p.battement * Math.PI), 6) * 0.22 * (1 - i / p.n), 0.05, 1); };
		const pic = (i: number) => { let m = 0; for (let k = 0; k < 30; k++) { const d = k * 0.045; m = Math.max(m, niveau(i, t - d) - 1.5 * d * d); } return m; };
		const n = p.n, larg = 900 / (2 * n), bw = Math.round(larg * 0.78), base = 800, hmax = 620; ombreEtagere(c, CX, 1000, 0.55); const V = Array.from({length: n}, (_, i) => [niveau(i, t), pic(i)]);
		const x = (i: number, s: number) => CX + s * (i + 0.5) * larg; c.fillStyle = 'rgba(46,22,22,.17)'; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const h = 40 + V[i][0] * hmax; c.fillRect(x(i, s) - bw / 2 + 26, base - h + 36, bw, h - 36); } for (let i = 0; i < n; i++) for (const s of [-1, 1]) ombre(c, x(i, s), base - 40 - V[i][1] * hmax - bw * 0.42, bw * 0.4, 46, 0.3);
		for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
			const X = x(i, s) - bw / 2, h = 40 + V[i][0] * hmax, y = base - h, k = p.pal[i % 8]; c.save(); c.beginPath(); c.roundRect(X, y, bw, h + 30, 7); c.clip();
			if (p.blocs) { const e = bw * 0.92; for (let q = 0; q * e < h + 30; q++) { const kk = p.pal[(i + q) % 8]; c.fillStyle = kk; c.fillRect(X, y + q * e, bw, e + 1); c.fillStyle = 'rgba(255,252,240,.45)'; c.fillRect(X, y + q * e, bw, 3); c.fillStyle = 'rgba(20,8,16,.32)'; c.fillRect(X, y + q * e + e - 3, bw, 3); } } else { c.fillStyle = k; c.fillRect(X, y, bw, h + 30); c.fillStyle = 'rgba(255,252,240,.5)'; c.fillRect(X, y, bw, 3); }
			c.fillStyle = 'rgba(255,252,240,.30)'; c.fillRect(X, y, bw * 0.13, h + 30); c.fillStyle = 'rgba(20,8,16,.26)'; c.fillRect(X + bw * 0.80, y, bw * 0.2, h + 30); c.restore(); poser(c, 'laque', p.pal[(i + 4) % 8], x(i, s), base - 40 - V[i][1] * hmax - bw * 0.42, bw * 0.4);
		}
		piece(c, rectangle(CX, (base + ETAGERE + 14) / 2 + 2, 980, ETAGERE + 14 - base, 8), p.bois, {ep: 8, haut: 2, genre: 'bois', force: 0.25}); piece(c, rectangle(CX, base + 4, 1000, 18, 5), nuance(p.bois, -0.12), {ep: 5, haut: 3, genre: 'bois', force: 0.3});
	},
};

/** 5. La nappe à carreaux : le tissu se plisse, la lumière glisse sur les plis ; ou une marqueterie qui tourbillonne sans fin. */
const damierOndulant: Motif = {
	id: 'damier-ondulant', nom: 'La nappe à carreaux', sol: ['noyer'],
	reglages: (r) => ({mode: r() < 0.6 ? 'plan' : 'polaire', V: vagues(r, 4, 420, 760, 78), duo: parmi(r, [['#d5333a', '#fbf4e6'], ['#1f4fa0', '#f6f1e4'], ['#1f7a5a', '#fbf4e6'], ['#f0a92e', '#fdf6e4'], ['#7a2f6e', '#f8e9ee'], ['#22242e', '#f4efe4']]), cols: entier(r, 11, 14), secteurs: 2 * entier(r, 7, 11), vit: entre(r, 0.3, 0.5), torsion: entre(r, 0.35, 0.7) * signe(r), rot: entre(r, 0.02, 0.05) * signe(r)}),
	dessiner: (c, t, p) => {
		if (p.mode === 'plan') {
			const N = 4, nx = p.cols, s = L / (nx - 2), ny = Math.ceil(H / s) + 2, pt = (u: number, v: number): P2 => { const x = (u - 1) * s, y = (v - 1) * s; let dx = 0, dy = 0, z = 0; for (const o of p.V) { const th = o.kx * x + o.ky * y - o.w * 0.8 * t + o.ph, k = Math.hypot(o.kx, o.ky), q = o.a * 0.55 * Math.cos(th); z += o.a * Math.sin(th); dx += (q * o.kx) / k; dy += (q * o.ky) / k; } return [x + dx, y + dy - z * 0.2]; };
			for (const f of [0, 1]) { const q = new Path2D(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if ((i + j) % 2 !== f) continue; const C: P2[] = []; for (let k = 0; k < N; k++) C.push(pt(i + k / N, j)); for (let k = 0; k < N; k++) C.push(pt(i + 1, j + k / N)); for (let k = N; k > 0; k--) C.push(pt(i + k / N, j + 1)); for (let k = N; k > 0; k--) C.push(pt(i, j + k / N)); C.forEach(([x, y], k) => (k ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); } if (!f) { c.fillStyle = grain(c, p.duo[1], 'feutre'); c.fillRect(0, 0, L, H); } else { c.fillStyle = grain(c, p.duo[0], 'feutre'); c.fill(q); } }
			// les plis : la lumière reçue, calculée en petit puis étirée
			const l = 90, h = 80, cv = p.plis || (p.plis = Object.assign(document.createElement('canvas'), {width: l, height: h})), g = cv.getContext('2d')!, im = g.createImageData(l, h); for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) { const x = ((i + 0.5) / l) * L, y = ((j + 0.5) / h) * H; let zx = 0, zy = 0, z = 0; for (const o of p.V) { const th = o.kx * x + o.ky * y - o.w * 0.8 * t + o.ph, q = o.a * Math.cos(th); zx += q * o.kx; zy += q * o.ky; z += o.a * Math.sin(th); } const n = Math.hypot(zx * 1.7, zy * 1.7, 1), v = ((0.40 + 0.72 * Math.max(0, (zx * 1.7 * 0.46 + zy * 1.7 * 0.64 + 0.615) / n)) / 0.843) * borne(1 + z / 260, 0.66, 1.06), q = (j * l + i) * 4, d = v < 1 ? 14 : 255; im.data[q] = d; im.data[q + 1] = v < 1 ? 6 : 250; im.data[q + 2] = v < 1 ? 16 : 236; im.data[q + 3] = 255 * borne(v < 1 ? (1 - v) * 1.02 : (v - 1) * 1.3); } g.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; c.drawImage(cv, 0, 0, L, H);
			return;
		}
		const ns = p.secteurs, s = 0.24, R0 = 5, u = t * p.vit, n0 = Math.floor(-u) - 1, n1 = Math.ceil(Math.log(860 / R0) / s - u) + 1, ray = (n: number) => R0 * Math.exp((n + u) * s), an = (i: number, rr: number) => (i / ns) * TAU + p.torsion * Math.log(rr) + t * p.rot * TAU; c.fillStyle = '#2a1a12'; c.fillRect(0, 0, L, H);
		for (let n = n0; n <= n1; n++) { const ra = ray(n) * 1.012, rb = ray(n + 1) * 0.988; if (rb < 3) continue; for (let i = 0; i < ns; i++) { const q = new Path2D(), j = 0.02; for (let k = 0; k <= 3; k++) { const a = an(i + j + (k / 3) * (1 - 2 * j), ra); q.lineTo(CX + ra * Math.cos(a), CY + ra * Math.sin(a)); } for (let k = 3; k >= 0; k--) { const a = an(i + j + (k / 3) * (1 - 2 * j), rb); q.lineTo(CX + rb * Math.cos(a), CY + rb * Math.sin(a)); } q.closePath(); const k = p.duo[mod(n + i, 2)], g = hasard(mod(n, 97) * 31 + i * 7), teinte = nuance(k, Math.round((g - 0.5) * 6) * 0.05); if (rb - ra > 46) piece(c, q, teinte, {ep: 0, genre: 'bois', arete: 2, force: 0}); else { c.fillStyle = teinte; c.fill(q); } } }
		ombre(c, CX, CY, 34, 6, 0.5); poser(c, 'laiton', LAITON, CX, CY, 34);
	},
};

/** 6. Les rondelles de papier : des pastilles découpées, empilées, qui respirent en vague. */
const cerclesQuiRespirent: Motif = {
	id: 'cercles-qui-respirent', nom: 'Les rondelles de papier', sol: ['papier', 'lin', 'nuit'],
	reglages: (r) => ({pas: entre(r, 118, 142), hexa: r() < 0.6, vague: parmi(r, ['diagonale', 'centre', 'spirale']), k: entre(r, 0.006, 0.010), w: entre(r, 1.3, 1.9) * signe(r), pal: tirer(r, parmi(r, PEINTURES)), bras: entier(r, 2, 4), dir: entre(r, 0, TAU)}),
	dessiner: (c, t, p) => {
		const g = p.sol === 'papier' ? 58 : 50, W = L - 2 * g, B = H - 2 * g, nx = Math.floor(W / p.pas), pas = W / nx, dy = p.hexa ? pas * 0.866 : pas, ny = Math.floor((B - pas) / dy) + 1, cd = Math.cos(p.dir), sd = Math.sin(p.dir);
		for (let j = 0; j < ny; j++) { const impair = p.hexa && j % 2, y = CY + (j - (ny - 1) / 2) * dy; for (let i = 0; i < nx - (impair ? 1 : 0); i++) { const x = g + pas * (i + (impair ? 1 : 0.5)); const ex = x - CX, ey = y - CY, d = Math.hypot(ex, ey), ph = p.vague === 'diagonale' ? (ex * cd + ey * sd) * p.k : p.vague === 'centre' ? d * p.k : d * p.k * 0.7 + p.bras * Math.atan2(ey, ex);
			for (let q = 0; q < 4; q++) { const s = 0.5 + 0.5 * Math.sin(t * p.w - ph - q * 0.9), R = pas * [0.485, 0.37, 0.25, 0.12][q] * (0.66 + 0.34 * s), k = p.pal[mod(i * 2 + j * 3 + q * 2, 8)]; feuille(c, rond(x, y, R), k, 7 + 5 * s); } } }
	},
};

/** 7. Les écheveaux de soie : des rubans de fils qui ondulent, se tordent et se croisent. */
const filsOndulants: Motif = {
	id: 'fils-ondulants', nom: 'Les écheveaux de soie', sol: ['lin', 'nuit', 'prune'],
	reglages: (r) => { const nb = entier(r, 3, 4), pal = tirer(r, parmi(r, PEINTURES)); return {R: Array.from({length: nb}, (_, b) => ({y: CY + (b - (nb - 1) / 2) * (nb === 4 ? 172 : 215), a1: entre(r, 50, 92), k1: entre(r, 0.004, 0.007), w1: entre(r, 0.5, 0.9) * signe(r), p1: entre(r, 0, TAU), a2: entre(r, 16, 34), k2: entre(r, 0.008, 0.013), w2: entre(r, 0.7, 1.2) * signe(r), p2: entre(r, 0, TAU), W: entre(r, 105, 150), k3: entre(r, 0.004, 0.0075), w3: entre(r, 0.5, 0.9) * signe(r), p3: entre(r, 0, TAU), c: [pal[b * 2], pal[(b * 2 + 1) % 8]], M: entier(r, 15, 19)}))}; },
	dessiner: (c, t, p) => {
		c.save(); c.beginPath(); c.rect(30, 30, L - 60, H - 60); c.clip();
		for (const b of p.R) {
			const F: Path2D[] = [], E: P2[][] = [[], []]; for (let k = 0; k < b.M; k++) { const f = k / (b.M - 1) - 0.5, q = new Path2D(); for (let x = -20; x <= L + 20; x += 20) { const y = b.y + b.a1 * Math.sin(x * b.k1 + t * b.w1 + b.p1) + b.a2 * Math.sin(x * b.k2 + t * b.w2 + b.p2) + b.W * (0.1 + Math.sin(x * b.k3 + t * b.w3 + b.p3)) * f + 3 * Math.sin(x * 0.02 + t * 1.3 + k * 0.7); if (x < 0) q.moveTo(x, y); else q.lineTo(x, y); if (!k) E[0].push([x, y]); if (k === b.M - 1) E[1].unshift([x, y]); } F.push(q); }
			const O = chemin([...E[0], ...E[1]], true); c.lineJoin = 'bevel'; c.save(); c.translate(13, 19); c.fillStyle = 'rgba(14,6,14,.34)'; c.fill(O); c.restore(); c.strokeStyle = c.fillStyle = nuance(b.c[0], -0.5); c.lineWidth = 7.8; c.fill(O); c.stroke(O);
			F.forEach((q, k) => { const co = degrade(b.c, k / b.M, false, 10); c.save(); c.translate(-0.6, -1); c.strokeStyle = co; c.lineWidth = 5.2; c.stroke(q); c.translate(-0.4, -1); c.strokeStyle = nuance(co, 0.5); c.lineWidth = 1.5; c.stroke(q); c.restore(); });
		}
		c.restore();
	},
};

/** 8. Les collines de papier : des feuilles découpées glissent les unes devant les autres sous un soleil de papier. */
const PAYSAGES = [['#fbd8a5', '#f7b27a', '#ef8566', '#cf5a5e', '#93406a', '#54305f', '#2b2148', '#ffe9a8'], ['#cfe8ea', '#a5d3d8', '#74b6bf', '#46929b', '#2a6e77', '#1c4d58', '#123440', '#fff3c9'], ['#fbe3ea', '#f3bccb', '#dd8fae', '#b3679b', '#7c4a86', '#4c346b', '#2a2247', '#fff0c9'], ['#fdf0c8', '#f3d98a', '#c9c56a', '#8fae5a', '#558f55', '#2f6a4e', '#1b4640', '#f7a24a']];
const collinesSynthwave: Motif = {
	id: 'collines-synthwave', nom: 'Les collines de papier', sol: ['bleu'],
	reglages: (r) => ({pal: parmi(r, PAYSAGES), couches: Array.from({length: 6}, (_, i) => ({y: 330 + i * 102, a: entre(r, 34, 62) + i * 4, k: entre(r, 0.0042, 0.0068), k2: entre(r, 0.010, 0.017), ph: entre(r, 0, TAU), p2: entre(r, 0, TAU), v: (10 + i * i * 6 + i * 9) * 1.5})), sens: signe(r), sx: entre(r, 330, 750), rs: entre(r, 108, 142), nuages: Array.from({length: 4}, () => [entre(r, 0, 1300), entre(r, 90, 300), entre(r, 0.7, 1.25)]), tour: entre(r, 26, 36)}),
	dessiner: (c, t, p) => {
		const T = p.pal; c.fillStyle = T[0]; c.fillRect(0, 0, L, H); const haut = 250 - 46 * Math.sin((t * TAU) / p.tour), S = [1, 0.8, 0.6]; S.forEach((k, i) => feuille(c, rond(p.sx, haut, p.rs * (k + 0.02 * Math.sin(t * 1.1 + i))), nuance(T[7], i * 0.28), 9));
		for (const [x, y, k] of p.nuages) { const X = mod(x + p.sens * -t * 14 * k, 1400) - 160, q = new Path2D(); q.roundRect(X - 110 * k, y, 220 * k, 44 * k, 22 * k); const g = new Path2D(); g.arc(X - 34 * k, y + 6 * k, 42 * k, 0, TAU); g.arc(X + 34 * k, y + 4 * k, 32 * k, 0, TAU); q.addPath(g); feuille(c, q, '#fffaf0', 10); }
		p.couches.forEach((o: any, i: number) => {
			const dx = p.sens * o.v * t, f = (x: number) => o.y - o.a * Math.sin(o.k * (x + dx) + o.ph) - o.a * 0.34 * Math.sin(o.k2 * (x + dx) + o.p2), q = new Path2D(); q.moveTo(-40, H + 60); for (let x = -40; x <= L + 40; x += 16) q.lineTo(x, f(x)); q.lineTo(L + 40, H + 60); q.closePath();
			// des sapins de papier, plantés sur les crêtes
			if (i > 1) { const pas = 190 - i * 8, a = Math.floor((dx - 90) / pas), b = Math.ceil((dx + L + 90) / pas); for (let k = a; k <= b; k++) { if (hasard(k * 3.7 + i * 91) < 0.42) continue; const x = k * pas - dx + (hasard(k * 1.9 + i * 17) - 0.5) * 60, y = f(x) + 8, e = (0.55 + i * 0.13) * (0.8 + 0.4 * hasard(k * 5.3 + i)), s = new Path2D(); s.moveTo(x - 5 * e, y + 6); s.lineTo(x - 5 * e, y - 22 * e); for (const [l, h] of [[34, 22], [20, 50], [27, 50], [15, 78], [20, 78]]) s.lineTo(x - l * e, y - h * e); s.lineTo(x, y - 116 * e); for (const [l, h] of [[20, 78], [15, 78], [27, 50], [20, 50], [34, 22], [5, 22]]) s.lineTo(x + l * e, y - h * e); s.lineTo(x + 5 * e, y + 6); s.closePath(); feuille(c, s, nuance(T[i + 1], -0.18), 6); } }
			feuille(c, q, T[i + 1], 15);
		});
	},
};

/** 9. Le nœud en sucre d'orge : un tube rayé, noué sur lui-même, tourne dans l'espace. */
const NOEUDS = [[2, 3], [3, 2], [2, 5], [3, 4]];
const toreFilaire: Motif = {
	id: 'tore-filaire', nom: "Le nœud en sucre d'orge", sol: ['marbre', 'prune', 'nuit'],
	reglages: (r) => ({mode: r() < 0.3 ? 'tore' : 'noeud', noeud: parmi(r, NOEUDS), wa: entre(r, 0.18, 0.3) * signe(r), wb: entre(r, 0.2, 0.34) * signe(r), wc: entre(r, 0.05, 0.12) * signe(r), flux: entre(r, 0.5, 0.9) * signe(r), duo: parmi(r, [['#e0353f', '#fdf8ef'], ['#1f9e8a', '#fdf3df'], ['#ee6c9d', '#fff6ee'], ['#2f6fd0', '#f8f4ea'], ['#f0a02c', '#fff8e6']]), raies: parmi(r, [3, 5]), vrille: entre(r, 7, 11)}),
	dessiner: (c, t, p) => {
		const T = tour3(0.9 + t * p.wa, t * p.wb, t * p.wc), noeud = p.mode === 'noeud', [Pn, Qn] = p.noeud, nu = noeud ? 216 : 130, nv = 20, dist = 3.6, f = 1060, tube = noeud ? (Pn > 2 || Qn > 4 ? 0.15 : 0.19) : 0.40;
		const cou = (s: number): [number, number, number] => { if (!noeud) return [0.98 * Math.cos(s), 0, 0.98 * Math.sin(s)]; const rr = 0.72 + 0.34 * Math.cos(Qn * s); return [rr * Math.cos(Pn * s), 0.36 * Math.sin(Qn * s), rr * Math.sin(Pn * s)]; };
		const glisse = t * p.flux * 1.4, X = new Float32Array(nu * nv), Y = new Float32Array(nu * nv), NX = new Float32Array(nu * nv), NY = new Float32Array(nu * nv), NZ = new Float32Array(nu * nv), ZC = new Float32Array(nu), ax: P2[] = [];
		for (let i = 0; i < nu; i++) { const s = (i / nu) * TAU, e = 0.01, a = cou(s), b = cou(s + e), d = cou(s - e), Tg = [b[0] - d[0], b[1] - d[1], b[2] - d[2]], lt = Math.hypot(...(Tg as [number, number, number])), u = Tg.map((q) => q / lt), up = noeud ? [a[0], a[1] * 3, a[2]] : [0, 1, 0]; let N = [up[1] * u[2] - up[2] * u[1], up[2] * u[0] - up[0] * u[2], up[0] * u[1] - up[1] * u[0]]; const ln = Math.hypot(...(N as [number, number, number])) || 1; N = N.map((q) => q / ln); const B = [u[1] * N[2] - u[2] * N[1], u[2] * N[0] - u[0] * N[2], u[0] * N[1] - u[1] * N[0]];
			const [x0, y0, z0] = tourne(a[0], a[1], a[2], T), k0 = f / (dist - z0); ZC[i] = z0; ax.push([CX + x0 * k0, CY + y0 * k0]);
			for (let j = 0; j < nv; j++) { const v = (j / nv) * TAU + (i / nu) * TAU * Math.round(p.vrille * (noeud ? 1 : 0.6)) + glisse, cv = Math.cos(v), sv = Math.sin(v), n = tourne(N[0] * cv + B[0] * sv, N[1] * cv + B[1] * sv, N[2] * cv + B[2] * sv, T), q = i * nv + j, z = z0 + n[2] * tube, k = f / (dist - z); X[q] = CX + (x0 + n[0] * tube) * k; Y[q] = CY + (y0 + n[1] * tube) * k; NX[q] = n[0]; NY[q] = n[1]; NZ[q] = n[2]; } }
		c.save(); c.translate(64, 88); c.lineJoin = c.lineCap = 'round'; const om = chemin(ax, true); for (const [k, a] of [[0.72, 0.13], [0.56, 0.14], [0.38, 0.12]]) { c.strokeStyle = `rgba(14,6,14,${a})`; c.lineWidth = tube * f * k * 0.62; c.stroke(om); } c.restore();
		const ordre = Array.from({length: nu}, (_, i) => i).sort((a, b) => ZC[a] - ZC[b]);
		for (const i of ordre) { const i2 = (i + 1) % nu; for (let j = 0; j < nv; j++) { const j2 = (j + 1) % nv, a = i * nv + j, b = i2 * nv + j, d = i2 * nv + j2, e = i * nv + j2, nz = NZ[a] + NZ[b] + NZ[d] + NZ[e]; if (nz < -0.5) continue; const raie = p.raies === 3 ? (j % 10 < 4 ? 0 : 1) : j % 4 < 1 ? 0 : 1; quadrilatere(c, [X[a], Y[a]], [X[b], Y[b]], [X[d], Y[d]], [X[e], Y[e]], eclaire(p.duo[raie], NX[a] + NX[b] + NX[d] + NX[e], NY[a] + NY[b] + NY[d] + NY[e], nz, 0.75, 0.74 + 0.26 * borne((ZC[i] + 1.1) / 2))); } }
	},
};

/** 10. La boule d'épingles : des centaines de têtes de perle piquées dans une boule de velours ; des vagues la parcourent. */
const sphereDePoints: Motif = {
	id: 'sphere-de-points', nom: "La boule d'épingles", sol: ['bleu', 'ocre'],
	reglages: (r) => ({n: entier(r, 600, 700), pal: tirer(r, parmi(r, PEINTURES)), couleur: r() < 0.5 ? 'latitude' : 'vague', wy: entre(r, 0.05, 0.09) * signe(r), incl: entre(r, -0.4, 0.4), amp: entre(r, 0.035, 0.055), freq: entier(r, 2, 4), ww: entre(r, 1.6, 2.4), axe: [entre(r, -1, 1), entre(r, -1, 1), entre(r, -1, 1)], velours: parmi(r, ['#4a1d3a', '#1f2a56', '#17443c'])}),
	dessiner: (c, t, p) => {
		const Y0 = 432, R = 296, la = Math.hypot(...(p.axe as [number, number, number])), T = tour3(p.incl, t * p.wy * TAU, 0.12 * Math.sin(t * 0.2)), ga = Math.PI * (3 - Math.sqrt(5)), Q: [number, number, number, number, string, number, number][] = [];
		for (let k = 0; k < p.n; k++) { const y = 1 - (2 * (k + 0.5)) / p.n, ra = Math.sqrt(1 - y * y), x = ra * Math.cos(k * ga), z = ra * Math.sin(k * ga), o = Math.sin(p.freq * Math.PI * ((x * p.axe[0] + y * p.axe[1] + z * p.axe[2]) / la) - t * p.ww), d = 1.02 + p.amp * (1 + o), [X, Y, Z] = tourne(x, y, z, T); if (Z < -0.22) continue; const u = p.couleur === 'latitude' ? 0.5 + 0.5 * y : 0.5 + 0.5 * o; Q.push([CX + X * d * R, Y0 + Y * d * R, Z, 17.5 * (0.84 + 0.2 * Z), degrade(p.pal, u * 0.86, true, 40), CX + X * R * 0.98, Y0 + Y * R * 0.98]); }
		Q.sort((a, b) => a[2] - b[2]); ombre(c, CX, Y0, R * 1.08, 70, 0.34); ombreEtagere(c, CX, 420, 0.6); tige(c, CX, 720, CX, ETAGERE - 6, 26, 'laiton', LAITON, 20, 0.2); poser(c, 'mat', p.velours, CX, Y0, R);
		for (const [x, y, z, r, k, x0, y0] of Q) { if (z > -0.1) { c.globalAlpha = 0.3; c.fillStyle = '#0c060c'; c.beginPath(); c.arc(x0 + 5, y0 + 7, r * 0.95, 0, TAU); c.fill(); c.globalAlpha = 1; } poser(c, 'perle', k, x, y, r); }
		piece(c, rectangle(CX, ETAGERE - 4, 230, 30, 8), LAITON, {ep: 5, haut: 2, genre: 'metal', force: 0.25});
	},
};

/** 11. Le cube de laiton : des tiges et des billes, un cube dans un cube qui se retourne, ou un bloc de billes aimantées. */
const cubeDePoints: Motif = {
	id: 'cube-de-points', nom: 'Le cube de laiton', sol: ['nuit', 'marbre', 'prune'],
	reglages: (r) => ({mode: parmi(r, ['hypercube', 'reseau', 'emboites']), pal: tirer(r, parmi(r, PEINTURES)), w1: entre(r, 0.2, 0.34) * signe(r), w2: entre(r, 0.14, 0.26) * signe(r), w3: entre(r, 0.07, 0.15) * signe(r), w4: entre(r, 0.16, 0.28) * signe(r), n: entier(r, 5, 6), k: entre(r, 2.2, 3.6), ww: entre(r, 1.6, 2.4), metal: parmi(r, ['laiton', 'acier'])}),
	dessiner: (c, t, p) => {
		const dist = 4.2, f = 4.2 * 214, D: [number, () => void][] = [], proj = (x: number, y: number, z: number, T: any): number[] => { const [X, Y, Z] = tourne(x, y, z, T), s = f / (dist - Z); return [CX + X * s, CY - 12 + Y * s, Z, s / 214]; }, O = new Path2D(), OB: [number, number, number][] = [];
		const arete = (a: number[], b: number[], r: number) => { O.moveTo(a[0], a[1]); O.lineTo(b[0], b[1]); const N = 4; for (let k = 0; k < N; k++) { const u = k / N, v = (k + 1) / N, m = (q: number, w: number) => a[q] + (b[q] - a[q]) * w; D.push([m(2, (u + v) / 2), () => tige(c, m(0, u), m(1, u), m(0, v), m(1, v), r * m(3, u), p.metal, LAITON, 0, 0)]); } };
		const boule = (a: number[], r: number, k: string, mat: any = 'laque') => { OB.push([a[0], a[1], r * a[3]]); D.push([a[2] + 0.04, () => poser(c, mat, k, a[0], a[1], r * a[3])]); };
		if (p.mode === 'hypercube') { const V: number[][] = [], a1 = t * p.w1, a2 = t * p.w2, T = tour3(0.5 + t * p.w3, t * p.w4, 0.2); for (let q = 0; q < 16; q++) { let x = q & 1 ? 1 : -1, y = q & 2 ? 1 : -1, z = q & 4 ? 1 : -1, w = q & 8 ? 1 : -1; [x, w] = [x * Math.cos(a1) - w * Math.sin(a1), x * Math.sin(a1) + w * Math.cos(a1)]; [y, z] = [y * Math.cos(a2) - z * Math.sin(a2), y * Math.sin(a2) + z * Math.cos(a2)]; const k = 1.9 / (2.6 - w * 0.7); V.push(proj(x * k, y * k, z * k, T)); } for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { const e = a ^ (1 << b); if (e > a) arete(V[a], V[e], 6.5); } V.forEach((v, q) => boule(v, 24, p.pal[q % 8])); }
		else if (p.mode === 'reseau') { const T = tour3(0.6 + t * p.w1, t * p.w2, t * p.w3 * 0.5), n = p.n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const x = (i / (n - 1)) * 2 - 1, y = (j / (n - 1)) * 2 - 1, z = (k / (n - 1)) * 2 - 1, d = Math.hypot(x, y, z), o = Math.sin(d * p.k - t * p.ww), m = 0.92 * (1 + 0.10 * o); boule(proj(x * m, y * m, z * m, T), (214 * 0.92) / (n - 1) * 0.93, degrade(p.pal, 0.42 + 0.40 * o, true, 40)); } }
		else for (let q = 0; q < 3; q++) { const e = [0.44, 0.78, 1.14][q], s = q % 2 ? -1 : 1, T = tour3(0.6 + t * p.w1 * s * (1 + q * 0.2), t * p.w2 * (1 + q * 0.35), t * p.w3 * s), V = Array.from({length: 8}, (_, k) => proj((k & 1 ? 1 : -1) * e, (k & 2 ? 1 : -1) * e, (k & 4 ? 1 : -1) * e, T)); for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { const g = a ^ (1 << b); if (g > a) arete(V[a], V[g], 5 + q * 1.4); } V.forEach((v) => boule(v, 16 + q * 5, p.pal[(q * 3) % 8])); }
		c.save(); c.translate(58, 80); c.strokeStyle = 'rgba(12,4,12,.20)'; c.lineCap = 'round'; c.lineWidth = 14; c.stroke(O); c.restore(); if (p.mode !== 'reseau') for (const [x, y, r] of OB) ombre(c, x, y, r, 96, 0.36); else ombre(c, CX + 6, CY, 250, 74, 0.5);
		D.sort((a, b) => a[0] - b[0]); for (const [, g] of D) g();
	},
};

/** 12. Le tunnel de papier : des feuilles percées, l'une derrière l'autre, arrivent sans fin du fond. */
const tunnelInfini: Motif = {
	id: 'tunnel-infini', nom: 'Le tunnel de papier', sol: ['papier'],
	reglages: (r) => ({cotes: parmi(r, [0, 0, 5, 6, 8, 4]), v: entre(r, 1.5, 2.3), torsion: entre(r, 0.015, 0.04) * signe(r), rot: entre(r, 0.02, 0.05) * signe(r), pal: tirer(r, parmi(r, PEINTURES)), courbe: entre(r, 0.5, 0.95), kc: entre(r, 0.12, 0.2), lobes: entier(r, 5, 9), creux: entre(r, 0.09, 0.16)}),
	dessiner: (c, t, p) => {
		const N = 22, dz = 0.62, f = 470, Rw = 1.12, u = t * p.v, n0 = Math.floor(u), S = p.cotes || 72, centre = (W: number) => [p.courbe * Math.sin(W * p.kc + 0.7 * Math.sin(W * p.kc * 0.37)), 0.7 * p.courbe * Math.sin(W * p.kc * 0.8 + 1.3)], cam = centre(u * dz);
		c.fillStyle = nuance(p.pal[mod(n0 + N + 1, 8)], -0.45); c.fillRect(0, 0, L, H); c.lineJoin = 'round';
		for (let n = n0 + N; n > n0; n--) {
			const z = (n - u) * dz; if (z < 0.16) break; const o = centre(n * dz), s = f / z, X = CX + (o[0] - cam[0]) * s, Y = CY + (o[1] - cam[1]) * s, a0 = n * p.torsion * TAU + t * p.rot * TAU, q = new Path2D(), dehors = Rw * s * 1.9 + 70; if (Rw * s > 1500) continue;
			q.rect(X - dehors, Y - dehors, 2 * dehors, 2 * dehors); for (let k = 0; k <= S; k++) { const a = a0 + (k / S) * TAU, rr = Rw * s * (p.cotes ? 1 : 1 + p.creux * Math.cos(p.lobes * (a - a0))), x = X + rr * Math.cos(a), y = Y + rr * Math.sin(a); if (k) q.lineTo(x, y); else q.moveTo(x, y); } q.closePath();
			const k = p.pal[mod(n, 8)], loin = borne((z - 1) / (N * dz)), h = Math.min(60, 26 / z); c.save(); c.fillStyle = 'rgba(14,6,14,.20)'; c.translate(h * 0.5, h * 0.7); c.fill(q, 'evenodd'); c.translate(h * 0.45, h * 0.63); c.fill(q, 'evenodd'); c.restore(); c.save(); c.translate(1.2, 1.7); c.fillStyle = nuance(k, 0.55); c.fill(q, 'evenodd'); c.restore(); c.fillStyle = z < 1.6 ? grain(c, k, 'papier') : nuance(k, -Math.round(loin * 9) * 0.05); c.fill(q, 'evenodd');
		}
	},
};

export const MOTIFS_C: Motif[] = [vagueDePoints, ondesCroisees, rideauDeLignes, egaliseur, damierOndulant, cerclesQuiRespirent, filsOndulants, collinesSynthwave, toreFilaire, sphereDePoints, cubeDePoints, tunnelInfini];
