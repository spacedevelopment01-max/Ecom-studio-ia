// Clap, style « illusion » : ce que l'outil a calculé (outils/illusions/fabriquer.py) et où chaque point tombe à l'écran.
// LA RÈGLE D'OR : le dessin ne reçoit, pour chaque image, que les deux lignes qui donnent x et y. Il ne sait pas ce qui est devant
// et ce qui est derrière, il ne peut donc pas le trahir. Le sujet a autant de raisons de tourner à droite qu'à gauche.
export type Matiere = 'fil' | 'perles' | 'papier' | 'tiges';
export type Scene = {
	version: number; famille: string; sujet: string; matiere: Matiere; monde: string; teintes: string[]; metal?: boolean; gros: number; email?: 'laque' | 'perle' | 'bois' | null;
	accroche: string; defi: [number, number, string][]; textes: {titre: [number, number, number]; defi: [number, number, number]; bas: number};
	poses: number; n: number; images: number; rangs: number; faces: number; aretes: number; cadre: [number, number, number, number]; anneau?: [number, number, number, number]; attache?: [number, number];
};
/** un bout de rang d'une seule couleur : les numéros de ses points, dans l'ordre */
export type Bout = {i: Int32Array; ferme: boolean; c: number};
export type Sujet = {S: Scene; coul: Uint8Array; bouts: Bout[]; faces: Uint32Array; aretes: Uint32Array; ordre: Int32Array; /** x et y de chaque point à l'image f */ ou: (f: number) => Float32Array};

/** les rangs, coupés là où la matière du sujet change de couleur */
const couper = (R: Uint32Array, coul: Uint8Array, unie: boolean): Bout[] => {
	const B: Bout[] = []; let d = 0;
	for (let r = 0; r < R.length; r += 2) {
		const n = R[r], ferme = R[r + 1] > 0, c = (k: number) => coul[d + (k % n)]; let depart = 0;
		if (unie) { B.push({i: Int32Array.from({length: n}, (_, k) => d + k), ferme, c: 0}); d += n; continue; }
		if (ferme) while (depart < n && c(depart) === c(depart + n - 1)) depart++;
		if (depart === n || (!ferme && !Array.from({length: n}, (_, k) => k).some((k) => c(k) !== c(0)))) { B.push({i: Int32Array.from({length: n}, (_, k) => d + k), ferme, c: c(0)}); d += n; continue; }
		const s = ferme ? depart : 0, fin = ferme ? n : n - 1;
		for (let a = 0; a < fin;) { let b = a + 1; while (b < n && c(s + b) === c(s + a)) b++; const q = Math.min(b, fin); B.push({i: Int32Array.from({length: q - a + 1}, (_, k) => d + ((s + a + k) % n)), ferme: false, c: c(s + a)}); a = b; }
		d += n;
	}
	return B;
};
/** un ordre au hasard, toujours le même : les perles se posent dans cet ordre-là, à toutes les images */
const melanger = (n: number) => { const o = Int32Array.from({length: n}, (_, i) => i); let h = 7; for (let i = n - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff; const j = h % (i + 1), t = o[i]; o[i] = o[j]; o[j] = t; } return o; };

const projeter = (P: Float32Array, n: number, K: number, phase: Float32Array, lignes: Float32Array) => {
	const E = new Float32Array(n * 2); let faite = -1;
	return (f: number) => {
		if (f === faite) return E; faite = f; const q = phase[f], k = Math.floor(q), w = q - k, a = (k % K) * n * 3, b = ((k + 1) % K) * n * 3, g = f * 8, [g0, g1, g2, g3, g4, g5, g6, g7] = lignes.subarray(g, g + 8);
		for (let i = 0; i < n; i++) { const p = i * 3, x = P[a + p] + (P[b + p] - P[a + p]) * w, y = P[a + p + 1] + (P[b + p + 1] - P[a + p + 1]) * w, z = P[a + p + 2] + (P[b + p + 2] - P[a + p + 2]) * w; E[i * 2] = g0 * x + g1 * y + g2 * z + g3; E[i * 2 + 1] = g4 * x + g5 * y + g6 * z + g7; }
		return E;
	};
};
export const lireSujet = (S: Scene, o: ArrayBuffer): Sujet => {
	const {poses: K, n, images: F} = S; let d = 0; const P = new Float32Array(o, d, K * n * 3); d += K * n * 12; const phase = new Float32Array(o, d, F); d += F * 4; const lg = new Float32Array(o, d, F * 8); d += F * 32;
	const coul = new Uint8Array(o, d, n); d += n + ((4 - (n % 4)) % 4); const R = new Uint32Array(o, d, S.rangs * 2); d += S.rangs * 8; const faces = new Uint32Array(o, d, S.faces * 3); d += S.faces * 12; const aretes = new Uint32Array(o, d, S.aretes * 2);
	return {S, coul, bouts: S.matiere === 'fil' ? couper(R, coul, S.teintes.length < 2) : [], faces, aretes, ordre: S.matiere === 'perles' ? melanger(n) : new Int32Array(0), ou: projeter(P, n, K, phase, lg)};
};

/** une vidéo préparée avant la version 3.34 (un nuage de points en plusieurs morceaux) : elle se monte toujours, en perles ou en carton */
type Ancienne = {n: number; parties: number; images: number; mode: string; famille: string; sujet: string; accroche: string; defi: [number, number, string][]};
export const lireAncienne = (A: Ancienne, o: ArrayBuffer): Sujet => {
	const {n, parties: B, images: F} = A, P = new Float32Array(o, 0, n * 3), G = new Float32Array(o, n * 12, F * B * 8), part = new Uint8Array(o, n * 12 + F * B * 32, n), col = new Uint8Array(o, n * 12 + F * B * 32 + n, n), plein = A.mode === 'silhouette', E = new Float32Array(n * 2); let faite = -1;
	const ou = (f: number) => {
		if (f === faite) return E; faite = f; for (let i = 0; i < n; i++) { const g = (f * B + part[i]) * 8, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; E[i * 2] = G[g] * x + G[g + 1] * y + G[g + 2] * z + G[g + 3]; E[i * 2 + 1] = G[g + 4] * x + G[g + 5] * y + G[g + 6] * z + G[g + 7]; }
		return E;
	};
	const c = [1e9, 1e9, -1e9, -1e9] as [number, number, number, number]; for (let f = 0; f < F; f += 3) { const e = ou(f); for (let i = 0; i < n; i += 3) { c[0] = Math.min(c[0], e[i * 2]); c[1] = Math.min(c[1], e[i * 2 + 1]); c[2] = Math.max(c[2], e[i * 2]); c[3] = Math.max(c[3], e[i * 2 + 1]); } }
	const S: Scene = {version: 2, famille: A.famille, sujet: A.sujet, matiere: 'perles', monde: plein ? 'theatre' : 'velours', teintes: plein ? ['#2b1a2e', '#2b1a2e', '#2b1a2e', '#2b1a2e'] : ['#f6efdf', '#8fd0c4', '#f2b84b', '#c98a5a'], gros: plein ? 8 : 5.2, email: plein ? 'bois' : 'laque', accroche: A.accroche, defi: A.defi, textes: {titre: [184, 172, 3], defi: [366, 146, 2], bas: 520}, poses: 1, n, images: F, rangs: 0, faces: 0, aretes: 0, cadre: c};
	return {S, coul: col, bouts: [], faces: new Uint32Array(0), aretes: new Uint32Array(0), ordre: melanger(n), ou};
};
