// Les trois animations calculées par outils/physique/fond.py : la planche à billes, le boulier et les pendules, les balles dans l'anneau. La
// physique est dans medias/fond.json et fond.bin ; ici, on ne fait que poser les objets. Les hauteurs du calcul comptent depuis le haut de
// l'écran (960 à 1920) : on dessine dans la moitié basse, décalée de 960.
import {borne, CX, doux, H, L, rngDe, TAU} from './outils';
import {anneau, BORD, chemin, clou, cone, degrade, metalTourne, nuance, ombre, piece, poser, rectangle, tige, type C, type P2, type Sol} from './matieres';

export type Galton = {mode: 'galton'; palette: string[]; rb: number; rp: number; dx: number; dy: number; lignes: number; y0: number; ybac: number; sol: number; gauche: number; droite: number;
	nbCol: number; larg: number; ouvertures: number[]; billes: [number, number, number | null, number | null, number | null, number | null][]; index: [number, number, number][]};
export type Pendules = {mode: 'pendules'; n: number; cycle: number; vue: 'dessus' | 'face'; palette: string[]; amplitude: number; depart: number; periodes: number[]; longueurs: number[]; teinte0: number};
export type Anneaux = {mode: 'anneaux'; centre: [number, number]; R: number; nbEch: number; nbBalles: number; hz: number; teinte0: number; palette?: string[]; rebonds: [number, number, number, number][]; tourne: number};
export type Calcule = (Galton | Pendules | Anneaux) & {graine: number};

const MI = 960, LAITON = '#d3a24a', SOMBRE = '#2b333b', IVOIRE = '#ece6da', DE_REPLI = ['#e2483d', '#f08a24', '#f6c445', '#4fb477', '#2f9ec4', '#3f5fd0', '#8a5bd0', '#ee7fa8'];
/** le plateau d'une animation calculée, tiré par sa graine */
export const solCalcule = (S: Calcule): Sol => { const choix: Sol[] = S.mode === 'galton' ? ['nuit', 'prune', 'ardoise', 'lin'] : S.mode === 'pendules' ? (S.vue === 'face' ? ['ocre', 'bleu'] : ['nuit', 'prune', 'noyer', 'ardoise', 'marbre']) : ['nuit', 'prune', 'ardoise', 'noyer']; return choix[Math.floor(rngDe(S.graine * 31 + 11)() * choix.length) % choix.length]; };

/* ---------- la planche à billes ---------- */
/** ce qui ne bouge pas : les clous de laiton, les deux rampes, les cloisons, le bec */
export function fixeGalton(c: C, S: Galton, sol: Sol) {
	const {rb, rp, dx, dy, larg, gauche, droite} = S, y0 = S.y0 - MI, yb = S.ybac - MI, fond = S.sol - MI, appui = sol === 'lin' ? SOMBRE : IVOIRE;
	for (const s of [-1, 1]) { const a: P2 = [CX + s * (0.75 * dx + rb + 1), y0 - 14], b: P2 = [CX + s * (((yb - y0) / dy / 2 + 0.75) * dx + rb + 1), yb - 6], e = s > 0 ? droite : gauche, q = chemin([a, b, [e, yb + 4], [e, fond + 26], [e + s * 18, fond + 26], [e + s * 18, yb - 10], [b[0] + s * 16, b[1] - 12], [a[0] + s * 16, a[1] - 8]], true); piece(c, q, appui, {ep: 12, haut: 2, genre: 'laque', force: 0.42}); }
	for (let j = 0; j < S.lignes; j++) { const dec = (j % 2) * 0.5; for (let k = -14; k <= 14; k++) if (Math.abs(k + dec) <= j / 2 + 0.01) clou(c, CX + (k + dec) * dx, y0 + j * dy, rp, 7); }
	for (let k = 1; k < S.nbCol; k++) piece(c, rectangle(gauche + k * larg, (yb + fond + 6) / 2, 4, fond + 6 - yb, 2), LAITON, {ep: 9, haut: 0, genre: 'metal', arete: 1, force: 0.34});
}
export function dessinGalton(c: C, S: Galton, T: Float32Array, t: number, sol: Sol) {
	const {rb, gauche, droite} = S, fond = S.sol - MI, P: [number, number, string][] = [], M: [number, number, string][] = [], s60 = t * 60;
	S.billes.forEach(([ne, ci, pose, x, y, vide], i) => {
		if (ne > t) return; const col = S.palette[ci];
		if (pose !== null && t >= pose) { let Y = (y as number) - MI; if (vide !== null && t >= vide) { const dt = t - vide; Y += 850 * dt * dt + 120 * dt; if (Y < H + 20) M.push([x as number, Y, col]); } else P.push([x as number, Y, col]); return; }
		const [e0, o, n] = S.index[i], q = s60 - e0; if (n === 0) return; const k0 = Math.max(0, Math.min(n - 1, Math.floor(q))), k1 = Math.min(n - 1, k0 + 1), u = borne(q - k0), a = (o + k0) * 2, b = (o + k1) * 2; M.push([T[a] + (T[b] - T[a]) * u, T[a + 1] + (T[b + 1] - T[a + 1]) * u - MI, col]);
	});
	c.save(); c.beginPath(); c.rect(0, 0, L, H - BORD[sol]); c.clip(); for (const [x, y] of P) ombre(c, x, y, rb, 1, 0.42); for (const [x, y] of M) ombre(c, x, y, rb, 5, 0.46); for (const [x, y, k] of P) poser(c, 'laque', k, x, y, rb); for (const [x, y, k] of M) poser(c, 'laque', k, x, y, rb);
	// la trappe : une planche qui descend d'un coup, puis remonte
	let ouv = 0; for (const o of S.ouvertures) ouv = Math.max(ouv, doux((t - o + 0.02) / 0.08) * (1 - doux((t - o - 0.52) / 0.12))); piece(c, rectangle(CX, fond + 13 + ouv * 44, droite - gauche + 36, 20, 4), sol === 'lin' ? SOMBRE : IVOIRE, {ep: 9, haut: 2, genre: 'laque', force: 0.4}); c.restore();
	// le bec de laiton
	cone(c, CX, -6, 96, CX, 44, 17, LAITON); piece(c, rectangle(CX, 45, 38, 9, 3), LAITON, {ep: 4, haut: 4, genre: 'metal', arete: 1.2, force: 0.3});
}

/* ---------- les pendules, et le boulier (la même vague vue d'en haut) ---------- */
const place = (S: Pendules) => { const face = S.vue === 'face', pas = face ? 820 / (S.n - 1) : 760 / (S.n - 1); return {face, pas, r: Math.min(24, pas * (face ? 0.56 : 0.47)), ech: 690 / Math.max(...S.longueurs), y: (k: number) => 100 + pas * k, x0: (k: number) => 130 + pas * k}; };
export function fixePendules(c: C, S: Pendules) {
	const Q = place(S);
	if (Q.face) {
		for (const x of [66, 1014]) { piece(c, rectangle(x, 854, 96, 26, 6), SOMBRE, {ep: 8, haut: 0, genre: 'laque', force: 0.44}); piece(c, rectangle(x, 445, 26, 800, 5), SOMBRE, {ep: 10, haut: 22, genre: 'laque', force: 0.34}); }
		piece(c, rectangle(CX, 50, 1010, 34, 7), SOMBRE, {ep: 11, haut: 26, genre: 'laque', force: 0.38}); for (let k = 0; k < S.n; k++) clou(c, Q.x0(k), 56, 6, 2);
	} else for (let k = 0; k < S.n; k++) { const y = Q.y(k); tige(c, 62, y, 1018, y, 3.4, 'laiton', LAITON, 12, 0.34); for (const x of [58, 1022]) piece(c, rectangle(x, y, 16, 15, 4), LAITON, {ep: 5, haut: 0, genre: 'metal', arete: 1.2, force: 0.4}); }
}
export function dessinPendules(c: C, S: Pendules, t: number) {
	const Q = place(S), tt = t + S.depart, ang = (k: number) => S.amplitude * Math.cos((TAU * tt) / S.periodes[k]), coul = (k: number) => degrade(S.palette, k / S.n, true, 40);
	if (!Q.face) { const B = S.periodes.map((_, k): [number, number, string] => [CX + (410 * Math.sin(ang(k))) / Math.sin(S.amplitude), Q.y(k), coul(k)]); for (const [x, y] of B) ombre(c, x, y, Q.r, 5, 0.46); for (const [x, y, k] of B) { poser(c, 'laque', k, x, y, Q.r); } return; }
	const B = S.periodes.map((_, k): [number, number, number, string] => { const a = ang(k), l = S.longueurs[k] * Q.ech, x0 = Q.x0(k); return [x0, x0 + l * Math.sin(a) * 0.9, 56 + l * Math.cos(a), coul(k)]; });
	c.lineCap = 'round'; c.strokeStyle = 'rgba(40,20,20,.20)'; c.lineWidth = 3.4; c.beginPath(); for (const [x0, x, y] of B) { c.moveTo(x0 + 26, 92); c.lineTo(x + 26, y + 36); } c.stroke(); for (const [, x, y] of B) ombre(c, x, y, Q.r, 40, 0.42);
	for (let k = S.n - 1; k >= 0; k--) { const [x0, x, y, co] = B[k]; c.strokeStyle = '#6d5a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, 56); c.lineTo(x, y); c.stroke(); c.strokeStyle = '#f7efdf'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x0 - 0.5, 56); c.lineTo(x - 0.5, y); c.stroke(); poser(c, 'laque', co, x, y, Q.r); poser(c, 'laiton', LAITON, x + (x0 - x) * (Q.r / Math.hypot(x - x0, y - 56)), y + (56 - y) * (Q.r / Math.hypot(x - x0, y - 56)), 4.5); }
}

/* ---------- les balles dans l'anneau, chacune avec son ruban ---------- */
export function dessinAnneaux(c: C, S: Anneaux, T: Float32Array, t: number, sol: Sol) {
	const cx = S.centre[0], cy = S.centre[1] - MI, nb = S.nbBalles, fin = S.nbEch - 1, pal = S.palette || DE_REPLI, coul = (i: number) => pal[(i * 3) % pal.length];
	const pos = (v: number, i: number): [number, number, number] => { const x = borne(v * S.hz, 0, fin), k0 = Math.floor(x), k1 = Math.min(fin, k0 + 1), u = x - k0, a = (k0 * nb + i) * 3, b = (k1 * nb + i) * 3; return [T[a] + (T[b] - T[a]) * u, T[a + 1] + (T[b + 1] - T[a + 1]) * u - MI, T[a + 2]]; };
	// l'anneau de laiton et ses rivets d'acier, qui tournent
	piece(c, anneau(cx, cy, S.R + 1, S.R + 30), LAITON, {ep: 14, haut: 0, force: 0.46, arete: 3, dessus: metalTourne(c, cx, cy, LAITON)}); for (let k = 0; k < 24; k++) { const a = S.tourne * t + (k * TAU) / 24; poser(c, 'acier', '#c3c9d1', cx + (S.R + 15.5) * Math.cos(a), cy + (S.R + 15.5) * Math.sin(a), 6.5); }
	// le ruban : la route de la balle, de plus en plus lissée vers le bout, comme un vrai ruban qui prend du retard
	const N = 42, doucie = (v: number, i: number, k: number): P2 => { const w = 0.004 + k * 0.0034; let x = 0, y = 0; for (let q = -3; q <= 3; q++) { const e = pos(v + q * w, i); x += e[0]; y += e[1]; } return [x / 7, y / 7]; };
	for (let i = 0; i < nb; i++) {
		const P: P2[] = [], G: P2[] = [], D: P2[] = [], r = pos(t, i)[2], [x0, y0] = pos(t, i); for (let k = 0; k <= N; k++) P.push(k ? doucie(t - k * 0.02 - 0.004 * Math.sqrt(k), i, k) : [x0, y0]); for (let k = 0; k <= N; k++) { const a = P[Math.max(0, k - 1)], b = P[Math.min(N, k + 1)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w = r * 0.66 * Math.pow(1 - k / N, 0.6) * (0.72 + 0.28 * Math.sin(k * 0.5 + t * 3 + i)); G.push([P[k][0] - ((a[1] - b[1]) / l) * w, P[k][1] + ((a[0] - b[0]) / l) * w]); D.unshift([P[k][0] + ((a[1] - b[1]) / l) * w, P[k][1] - ((a[0] - b[0]) / l) * w]); }
		const q = chemin([...G, ...D], true), co = coul(i); c.save(); c.translate(6, 9); c.fillStyle = 'rgba(12,6,14,.30)'; c.fill(q); c.translate(-6.9, -10.3); c.fillStyle = nuance(co, 0.55); c.fill(q); c.restore(); c.fillStyle = nuance(co, 0.1); c.fill(q);
	}

	for (let i = 0; i < nb; i++) { const [x, y, r] = pos(t, i); ombre(c, x, y, r + 3, 9, 0.46); }
	for (let i = 0; i < nb; i++) { const [x, y, r] = pos(t, i); poser(c, 'laque', coul(i), x, y, r + 3); }
}
