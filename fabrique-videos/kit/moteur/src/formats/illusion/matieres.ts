// Clap, style « illusion » : le fil de métal, les perles, le carton découpé, les tiges, peints point par point.
// Un point de l'écran ne connaît qu'une chose : à quelle distance passe la matière la plus proche, et de quel côté. Cela suffit pour
// l'éclairer comme un vrai fil ou une vraie perle, et là où deux fils se croisent ils sont soudés : aucun n'est « devant ».
// Une seule lampe, en haut à gauche, et de vraies ombres sur le décor. Jamais de lueur ni de halo.
import {OX, OY, nuance, sphere, type C, type Matiere as Boule} from '../hypno/matieres';
import type {Scene, Sujet} from './donnees';

const TAU = 2 * Math.PI, LOIN = 1e9, P = 3;   // P : l'ombre se calcule trois fois plus petite, puis s'agrandit en douceur
const HAUT = 62;                               // le sujet pend à cette distance du décor : son ombre tombe d'autant
const entier = (k: string) => { const v = parseInt(k.slice(1), 16); return ((v >> 16) & 255) | (v & 0xff00) | ((v & 255) << 16); };
/** la table des couleurs d'une matière : ce que la lampe montre de chaque pente, de (−1, −1) à (1, 1), adoucie pour la taille réelle (un fil fin ne scintille pas) */
const N = 64, TABLES = new Map<string, Uint8Array>();
const table = (m: Boule, coul: string, r: number, vif = 1): Uint8Array => {
	const q = Math.max(1, Math.round(N / (5.5 * r))), cle = `${m}|${coul}|${q}|${vif}`, deja = TABLES.get(cle); if (deja) return deja;
	const R = 40, s = sphere(m, coul, R), n = s.width, p = s.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, n, n).data, A = new Float32Array(N * N * 3), T = new Uint8Array(N * N * 3);
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const X = ((i + 0.5) / N) * 2 - 1, Y = ((j + 0.5) / N) * 2 - 1, d = Math.hypot(X, Y), k = d > 0.95 ? 0.95 / d : 1, o = (Math.floor(n / 2 + Y * k * R) * n + Math.floor(n / 2 + X * k * R)) * 4; for (let c = 0; c < 3; c++) A[(j * N + i) * 3 + c] = p[o + c]; }
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { let v = 0, w = 0; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; v += A[(y * N + x) * 3 + c]; w++; } T[(j * N + i) * 3 + c] = Math.min(255, (v / w) * vif); }
	TABLES.set(cle, T); return T;
};

/** l'établi : la zone de l'écran où vit le sujet, et tout ce qu'il faut pour la repeindre à chaque image */
export type Etabli = {L: number; H: number; im: ImageData; px: Uint32Array; fond: Uint32Array; cle: string; D: Float32Array; X: Float32Array; Y: Float32Array; C: Uint8Array; ou: Int32Array; n: number; M: Uint16Array; l: number; h: number; o: Float32Array; v: Float32Array};
export const etabli = (L: number, H: number): Etabli => {
	const im = new ImageData(L, H), l = Math.ceil(L / P) + 1, h = Math.ceil(H / P) + 1, n = L * H;
	return {L, H, im, px: new Uint32Array(im.data.buffer), fond: new Uint32Array(n), cle: '', D: new Float32Array(n).fill(LOIN), X: new Float32Array(n), Y: new Float32Array(n), C: new Uint8Array(n), ou: new Int32Array(n), n: 0, M: new Uint16Array(n), l, h, o: new Float32Array(l * h), v: new Float32Array(l * h)};
};
const mele = (a: number, b: number, k: number) => { const u = 256 - k; return 0xff000000 | (((a & 255) * u + (b & 255) * k) >> 8) | ((((a >> 8) & 255) * u + ((b >> 8) & 255) * k) & 0xff00) | (((((a >> 16) & 255) * u + ((b >> 16) & 255) * k) >> 8) << 16); };

/** l'ombre portée : ce que couvre le sujet (`o`), adouci, posé plus bas à droite ; elle ne peut qu'assombrir le décor */
const ombrer = (e: Etabli, force: number) => {
	const {l, h, o, v, L, H, px} = e;
	for (let q = 0; q < 3; q++) {   // trois moyennes glissantes de cinq points, dans les deux sens
		for (let y = 0; y < h; y++) { const r = y * l; let s = o[r] + o[r + 1]; for (let x = 0; x < l; x++) { s += (x + 2 < l ? o[r + x + 2] : 0) - (x > 2 ? o[r + x - 3] : 0); v[r + x] = s / 5; } }
		for (let x = 0; x < l; x++) { let s = v[x] + v[x + l]; for (let y = 0; y < h; y++) { s += (y + 2 < h ? v[x + (y + 2) * l] : 0) - (y > 2 ? v[x + (y - 3) * l] : 0); o[x + y * l] = s / 5; } }
	}
	const dx = Math.round(HAUT * OX), dy = Math.round(HAUT * OY), f = force * 256 * 0.95, rang = new Float32Array(l + 1);
	for (let y = dy; y < H; y++) {
		const Y = (y - dy + 0.5) / P - 0.5, j = Math.max(0, Math.floor(Y)), w = Math.max(0, Y - j), a = Math.min(h - 1, j) * l, b = Math.min(h - 1, j + 1) * l; let plein = 0; for (let x = 0; x < l; x++) { const z = (o[a + x] + (o[b + x] - o[a + x]) * w) * f; rang[x] = z; if (z > plein) plein = z; } if (plein < 1) continue;
		for (let x = dx, i = y * L + dx; x < L; x++, i++) { const u = (x - dx + 0.5) / P - 0.5, k = u < 0 ? 0 : u | 0, z = rang[k] + (rang[k + 1] - rang[k]) * (u < 0 ? 0 : u - k); if (z < 1) continue; const g = 256 - (z | 0), c = px[i]; px[i] = 0xff000000 | ((((c & 0xff00ff) * g) >>> 8) & 0xff00ff) | ((((c >> 8) & 255) * g) & 0xff00); }
	}
};

/* ---------- le fil et les tiges : chaque point retient le brin le plus proche ---------- */
const brin = (e: Etabli, x0: number, y0: number, x1: number, y1: number, R: number, c: number) => {
	const {L, H, D, X, Y, C, ou} = e, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, q = l2 > 1e-6 ? 1 / l2 : 0, R2 = R * R, ya = Math.max(0, Math.ceil(Math.min(y0, y1) - R)), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1) + R)), xa = Math.max(0, Math.ceil(Math.min(x0, x1) - R)), xb = Math.min(L - 1, Math.floor(Math.max(x0, x1) + R)), penche = Math.abs(dy) > 1e-3, w = penche ? (R * Math.sqrt(l2)) / Math.abs(dy) : 0; let n = e.n;
	for (let y = ya; y <= yb; y++) {
		const vy = y - y0; let a = xa, b = xb; if (penche) { const m = x0 + (vy * dx) / dy; a = Math.max(a, Math.ceil(m - w)); b = Math.min(b, Math.floor(m + w)); }
		for (let x = a, i = y * L + a; x <= b; x++, i++) { const vx = x - x0; let t = (vx * dx + vy * dy) * q; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = vx - t * dx, ey = vy - t * dy, d = ex * ex + ey * ey; if (d < R2 && d < D[i]) { if (D[i] === LOIN) ou[n++] = i; D[i] = d; X[i] = ex; Y[i] = ey; C[i] = c; } }
	}
	e.n = n;
};
/** les brins retenus deviennent de la matière : leur ombre, un bord sombre, puis la couleur que la lampe donne à chaque pente */
const LISERE = 1.5;
const fondre = (e: Etabli, r: number, T: Uint8Array[], bords: number[], force: number) => {
	const {L, px, D, X, Y, C, ou, n, o, l} = e; o.fill(0); for (let k = 0; k < n; k++) { const i = ou[k]; if (D[i] < r * r) { const y = (i / L) | 0; o[((y / P) | 0) * l + (((i - y * L) / P) | 0)] += 1 / (P * P); } } ombrer(e, force);
	const m = (N / 2 - 0.5) / r;
	for (let k = 0; k < n; k++) {
		const i = ou[k], d = Math.sqrt(D[i]), c = C[i]; D[i] = LOIN; let v = px[i]; const a = r + 0.5 - d;
		if (a < 1) { const b = Math.min(1, r + LISERE + 0.5 - d); if (b > 0) v = mele(v, bords[c], (b * 170) | 0); }
		if (a > 0) { const t = (((Y[i] * m + N / 2) | 0) * N + ((X[i] * m + N / 2) | 0)) * 3, z = T[c], w = 0xff000000 | z[t] | (z[t + 1] << 8) | (z[t + 2] << 16); v = a >= 1 ? w : mele(v, w, (a * 256) | 0); }
		px[i] = v;
	}
	e.n = 0;
};
const genre = (S: Scene): Boule => (S.metal ? 'metal' : 'laque');
const fil = (e: Etabli, D: Sujet, E: Float32Array, zx: number, zy: number) => {
	const {S} = D, r = S.gros / 2, R = r + LISERE + 0.5;
	for (const {i: I, ferme, c} of D.bouts) {   // la courbe passe par le milieu de chaque petit segment
		const n = I.length, x = (k: number) => E[I[k] * 2] - zx, y = (k: number) => E[I[k] * 2 + 1] - zy; let a = ferme ? (x(n - 1) + x(0)) / 2 : x(0), b = ferme ? (y(n - 1) + y(0)) / 2 : y(0);
		for (let k = ferme ? 0 : 0; k < (ferme ? n : n - 1); k++) { const s = (k + 1) % n, u = (x(k) + x(s)) / 2, v = (y(k) + y(s)) / 2; brin(e, a, b, u, v, R, c); a = u; b = v; } if (!ferme) brin(e, a, b, x(n - 1), y(n - 1), R, c);
	}
	fondre(e, r, S.teintes.map((k) => table(genre(S), k, r, 1.18)), S.teintes.map((k) => entier(nuance(k, -0.72))), 0.44);
};
/** une bille (perle, bout de tige) : l'ombre serrée qu'elle fait à ses voisines, puis sa matière */
const bille = (e: Etabli, x: number, y: number, r: number, T: Uint8Array, serre: number) => {
	const {L, H, px} = e, R = r + serre, R2 = R * R, plein = (r - 0.5) * (r - 0.5), bord = (r + 0.5) * (r + 0.5), m = (N / 2 - 0.5) / r, ox = serre * 0.16, oy = serre * 0.24;
	for (let j = Math.max(0, Math.ceil(y + oy - R)), jb = Math.min(H - 1, Math.floor(y + oy + R)); j <= jb; j++) {
		const vy = j - y, w = Math.sqrt(Math.max(0, R2 - (vy - oy) * (vy - oy))), a = Math.max(0, Math.ceil(x + ox - w)), b = Math.min(L - 1, Math.floor(x + ox + w));
		for (let k = a, i = j * L + a; k <= b; k++, i++) {
			const vx = k - x, d = vx * vx + vy * vy; if (d >= plein) { const sx = vx - ox, sy = vy - oy, z = 1 - (Math.sqrt(sx * sx + sy * sy) - r) / serre; if (z > 0) { const g = 256 - ((z > 1 ? 1 : z * z) * 122 | 0), c = px[i]; px[i] = 0xff000000 | ((((c & 0xff00ff) * g) >>> 8) & 0xff00ff) | ((((c >> 8) & 255) * g) & 0xff00); } if (d >= bord) continue; }
			const t = (((vy * m + N / 2) | 0) * N + ((vx * m + N / 2) | 0)) * 3, c = 0xff000000 | T[t] | (T[t + 1] << 8) | (T[t + 2] << 16); px[i] = d < plein ? c : mele(px[i], c, ((r + 0.5 - Math.sqrt(d)) * 256) | 0);
		}
	}
};
/** ce que couvrent des billes, pour leur ombre portée */
const couvrir = (e: Etabli, E: Float32Array, zx: number, zy: number, r: number) => {
	const {l, h, o} = e, R = r / P; for (let k = 0; k < E.length; k += 2) { const x = (E[k] - zx + 0.5) / P - 0.5, y = (E[k + 1] - zy + 0.5) / P - 0.5; for (let j = Math.max(0, Math.ceil(y - R - 0.5)); j <= Math.min(h - 1, y + R + 0.5); j++) for (let i = Math.max(0, Math.ceil(x - R - 0.5)); i <= Math.min(l - 1, x + R + 0.5); i++) { const a = R + 0.5 - Math.sqrt((i - x) * (i - x) + (j - y) * (j - y)); if (a > 0) { const q = j * l + i; o[q] = Math.max(o[q], a > 1 ? 1 : a); } } }
};
const tiges = (e: Etabli, D: Sujet, E: Float32Array, zx: number, zy: number) => {
	const {S, aretes: A} = D, r = S.gros / 2, b = S.gros * 1.28; for (let i = 0; i < A.length; i += 2) brin(e, E[A[i] * 2] - zx, E[A[i] * 2 + 1] - zy, E[A[i + 1] * 2] - zx, E[A[i + 1] * 2 + 1] - zy, r + LISERE + 0.5, 0);
	fondre(e, r, [table(genre(S), S.teintes[0], r)], [entier(nuance(S.teintes[0], -0.72))], 0.44); const T = table(genre(S), S.teintes[0], b); for (let i = 0; i < E.length; i += 2) bille(e, E[i] - zx, E[i + 1] - zy, b, T, 5);
};
const perles = (e: Etabli, D: Sujet, E: Float32Array, zx: number, zy: number) => {
	const {S, coul, ordre} = D, r = S.gros, T = S.teintes.map((k) => table(S.email || 'laque', k, r)), serre = Math.max(2.5, r * 0.45); e.o.fill(0); couvrir(e, E, zx, zy, r); ombrer(e, 0.44);
	for (let k = 0; k < ordre.length; k++) { const i = ordre[k]; bille(e, E[i * 2] - zx, E[i * 2 + 1] - zy, r, T[coul[i] % T.length], serre); }   // toujours dans le même ordre, tiré au hasard
};

/* ---------- le carton découpé : toutes les faces d'un coup, d'une seule couleur ; on ne voit plus que le contour ---------- */
const CARTONS = new Map<string, Uint32Array>(), BITS = Uint8Array.from({length: 65536}, (_, v) => { let n = 0; for (; v; v &= v - 1) n++; return n; });
/** une feuille de carton : sa couleur, son grain */
const carton = (coul: string): Uint32Array => {
	let k = CARTONS.get(coul); if (k) return k; k = new Uint32Array(65536); const B = [1, 3, 5].map((i) => parseInt(coul.slice(i, i + 2), 16)), V = new Float32Array(65536); let h = 11;
	for (let i = 0; i < 65536; i++) { h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff; V[i] = h / 0x7fffffff - 0.5; }
	for (let i = 0; i < 65536; i++) { const x = i & 255, y = i >> 8, v = V[i] * 0.045 + (V[(y << 8) | ((x + 1) & 255)] + V[(((y + 1) & 255) << 8) | x] - V[(y << 8) | ((x + 255) & 255)] - V[(((y + 255) & 255) << 8) | x]) * 0.05, q = B.map((b) => Math.min(255, Math.max(0, Math.round(b * (1 + v) + 64 * Math.max(0, v))))); k[i] = (0xff000000 | q[0] | (q[1] << 8) | (q[2] << 16)) >>> 0; }
	CARTONS.set(coul, k); return k;
};
const papier = (e: Etabli, {S, faces: F}: Sujet, E: Float32Array, zx: number, zy: number) => {
	const {L, H, M, px, o, l} = e, K = 4; M.fill(0); o.fill(0);   // chaque point de l'écran est découpé en 4 × 4 : le contour est net et lisse
	for (let f = 0; f < F.length; f += 3) {
		const a = F[f] * 2, b = F[f + 1] * 2, d = F[f + 2] * 2, ax = (E[a] - zx) * K, ay = (E[a + 1] - zy) * K, bx = (E[b] - zx) * K, by = (E[b + 1] - zy) * K, cx = (E[d] - zx) * K, cy = (E[d + 1] - zy) * K, ya = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), yb = Math.min(H * K - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
		for (let y = ya; y <= yb; y++) {
			const Y = y + 0.5; let g = 1e9, q = -1e9; if (ay <= Y !== by <= Y) { const x = ax + ((Y - ay) * (bx - ax)) / (by - ay); if (x < g) g = x; if (x > q) q = x; } if (by <= Y !== cy <= Y) { const x = bx + ((Y - by) * (cx - bx)) / (cy - by); if (x < g) g = x; if (x > q) q = x; } if (cy <= Y !== ay <= Y) { const x = cx + ((Y - cy) * (ax - cx)) / (ay - cy); if (x < g) g = x; if (x > q) q = x; }
			const s = Math.max(0, Math.ceil(g - 0.5)), t = Math.min(L * K - 1, Math.ceil(q - 0.5) - 1); if (s > t) continue; const r = (y >> 2) * L, j = (y & 3) * 4, u = r + (s >> 2), v = r + (t >> 2), m0 = (15 << (s & 3)) & 15, m1 = 15 >> (3 - (t & 3)); if (u === v) M[u] |= (m0 & m1) << j; else { M[u] |= m0 << j; for (let i = u + 1; i < v; i++) M[i] |= 15 << j; M[v] |= m1 << j; }
		}
	}
	for (let y = 0; y < H; y++) { const r = y * L, q = ((y / P) | 0) * l; for (let x = 0; x < L; x++) { const m = M[r + x]; if (m) o[q + ((x / P) | 0)] += BITS[m] / (16 * P * P); } } ombrer(e, 0.48);
	const T = carton(S.teintes[0]), sombre = entier(nuance(S.teintes[0], -0.42)), clair = entier(nuance(S.teintes[0], 0.34)), d2 = 3 * L + 2, d1 = -2 * L - 1;
	for (let y = 3; y < H - 3; y++) for (let x = 3, i = y * L + 3; x < L - 3; x++, i++) {   // la tranche (sombre, en bas à droite), l'arête (claire, en haut à gauche), la face
		const m = M[i], b = M[i - d2], c = M[i - d1]; if (!m && !b && !c) continue; if (m === 65535) { px[i] = T[((y & 255) << 8) | (x & 255)]; continue; }
		let v = px[i]; if (b) v = mele(v, sombre, BITS[b] << 4); if (c) v = mele(v, clair, BITS[c] << 4); if (m) v = mele(v, T[((y & 255) << 8) | (x & 255)], BITS[m] << 4); px[i] = v;
	}
};

/** le sujet à l'image f, sur la zone (x, y) du décor déjà peint */
export const dessinerSujet = (e: Etabli, D: Sujet, f: number, x: number, y: number) => { e.px.set(e.fond); ({fil, perles, papier, tiges})[D.S.matiere](e, D, D.ou(f), x + 0.5, y + 0.5); return e.im; };
/** l'anneau où marche la bête : un cerceau de métal, de la même épaisseur partout */
export const cerceau = (c: C, S: Scene, coul: string) => {
	if (!S.anneau) return; const [x, y, a, b] = S.anneau, p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, TAU);
	c.save(); c.translate(HAUT * OX, HAUT * OY); c.lineWidth = 12; c.strokeStyle = 'rgba(14,8,14,.10)'; c.stroke(p); c.lineWidth = 7; c.strokeStyle = 'rgba(14,8,14,.17)'; c.stroke(p); c.restore();
	for (const [w, d, n] of [[1.16, 0, -0.62], [1, 0, -0.34], [0.82, 0.05, -0.14], [0.6, 0.12, 0.06], [0.36, 0.18, 0.3], [0.14, 0.22, 0.74]]) { c.save(); c.translate(-d * 5.6, -d * 7.9); c.lineWidth = w * 9; c.strokeStyle = nuance(coul, n); c.stroke(p); c.restore(); }
};
/** la place du sujet et de son ombre */
export const zoneDe = ({cadre: [x0, y0, x1, y1]}: Scene) => { const g = Math.floor(Math.max(0, x0 - 26)), h = Math.floor(Math.max(0, y0 - 26)), d = Math.ceil(Math.min(1080, x1 + 26 + HAUT * OX + 12)), b = Math.ceil(Math.min(1920, y1 + 26 + HAUT * OY + 12)); return {x: g, y: h, l: d - g, h: b - h}; };
