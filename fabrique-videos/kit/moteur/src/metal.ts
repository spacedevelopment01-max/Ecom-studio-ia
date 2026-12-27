// 3.34 : le métal du « décryptage » : une silhouette (des lettres, une plaque, un cadre) devient une pièce de laiton, de bronze ou d'argent, avec ses arêtes
// biseautées, son brossage, sa tranche et son ombre. Chaque point du métal reflète la même pièce : une grande fenêtre en haut à gauche, un mur clair en haut,
// un horizon sombre, un sol chaud ; c'est la pente du métal à cet endroit qui choisit ce qu'il reflète. Tout est peint une fois, puis seulement déplacé.
import {distances, flouter, melange, rvb, toileDe} from './relief';
import {auHasard, graineDe, uneToile, type Pinceau} from './papiers';

export type Metal = 'laiton' | 'bronze' | 'argent';
/** du plus sombre au plus clair : ce que devient la lumière reçue par ce métal */
const TEINTES: Record<Metal, [number, string][]> = {
	laiton: [[0, '#1c1104'], [0.16, '#40290b'], [0.34, '#7c571d'], [0.52, '#b98b3a'], [0.68, '#dcb35c'], [0.82, '#f2d58f'], [0.93, '#fdf0c9'], [1, '#fffaf0']],
	bronze: [[0, '#0b0805'], [0.2, '#21170c'], [0.42, '#45321a'], [0.62, '#6f5429'], [0.8, '#a6824a'], [0.94, '#dcbd85'], [1, '#f4e4c0']],
	argent: [[0, '#101115'], [0.18, '#33363d'], [0.38, '#6d727c'], [0.58, '#a5abb6'], [0.76, '#d3d8df'], [0.92, '#f3f5f8'], [1, '#ffffff']],
};
const pas = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** la lumière que renvoie une pente (nx vers la droite, ny vers le haut) */
const recue = (nx: number, ny: number) => {
	const n2 = nx * nx + ny * ny, nz = Math.sqrt(Math.max(0.02, 1 - n2)), x = 2 * nz * nx, y = 2 * nz * ny, z = 2 * nz * nz - 1;
	const fenetre = pas(0.62, 0.95, x * -0.52 + y * 0.62 + z * 0.59), mur = pas(-0.15, 0.9, y), devant = pas(0.1, 1, z), horizon = Math.exp(-(((y + 0.24) / 0.17) ** 2)), sol = pas(-0.45, -0.95, y), bord = Math.exp(-(((x - 0.86) / 0.12) ** 2));
	return Math.min(1, Math.max(0, 0.10 + 0.34 * mur + 0.36 * devant + 0.62 * fenetre - 0.20 * horizon * (1 - 0.55 * devant) + 0.24 * sol + 0.34 * bord));
};
const N = 192, TABLES = new Map<Metal, Uint8ClampedArray>();
const table = (m: Metal) => {
	const deja = TABLES.get(m); if (deja) return deja; const T = new Uint8ClampedArray(N * N * 3), E = TEINTES[m].map(([k, c]) => [k, rvb(c)] as const);
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = recue((i / (N - 1)) * 2 - 1, 1 - (j / (N - 1)) * 2), q = 1; while (q < E.length - 1 && v > E[q][0]) q++; const [a, ca] = E[q - 1], [b, cb] = E[q], k = Math.min(1, Math.max(0, (v - a) / (b - a))); for (let c = 0; c < 3; c++) T[(j * N + i) * 3 + c] = 255 * (ca[c] + (cb[c] - ca[c]) * k); }
	TABLES.set(m, T); return T;
};
/** la couleur du métal pour une pente donnée (pour une tranche, une vis, un filet) */
export const refletDe = (m: Metal, nx: number, ny: number) => { const T = table(m), i = Math.round((nx * 0.5 + 0.5) * (N - 1)), j = Math.round((0.5 - ny * 0.5) * (N - 1)), k = (j * N + i) * 3; return `rgb(${T[k]},${T[k + 1]},${T[k + 2]})`; };

export type Fonte = {metal?: Metal; /** l'épaisseur de la pièce (points) */ ep?: number; /** la largeur du biseau */ biseau?: number; /** 0 : poli comme un miroir ; 1 : brossé */ brosse?: number;
	/** la face penche un peu, comme une vraie plaque : elle va du clair (en haut) au sombre (en bas) */ bombe?: number; ombre?: number; /** le profil d'une moulure : la pente à chaque distance du bord (0 à 1), au lieu du biseau */ profil?: (d: number) => number};
type Forme = {l: number; h: number; ou: Uint32Array; nx: Uint8Array; ny: Uint8Array; im: ImageData};
/** la pente de chaque point d'une silhouette blanche : son biseau (ou sa moulure), le bombé de sa face, son brossage */
const former = (a: HTMLCanvasElement, {biseau = 8, brosse = 0.35, bombe = 1, profil}: Fonte): Forme => {
	const l = a.width, h = a.height, im = a.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, l, h), p = im.data, A = new Float32Array(l * h); let x0 = l, x1 = 0, y0 = h, y1 = 0, n = 0;
	for (let i = 0; i < A.length; i++) { A[i] = p[i * 4 + 3] / 255; if (A[i] > 0) n++; if (A[i] > 0.5) { const x = i % l, y = (i / l) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
	const D = distances(A, l, h), Z = new Float32Array(l * h); for (let i = 0; i < Z.length; i++) if (A[i] > 0) { const d = D[i] - 0.5 + A[i]; if (profil) Z[i] = profil(d); else { const k = Math.min(1, d / biseau); Z[i] = biseau * 0.72 * (k * 0.75 + 0.25 * Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k)))); } }
	flouter(Z, l, h, Math.max(1, Math.round(biseau * 0.10)));
	const larg = Math.max(1, x1 - x0), haut = Math.max(1, y1 - y0), raie = new Float32Array(h * 4), ou = new Uint32Array(n), X = new Uint8Array(n), Y = new Uint8Array(n); for (let i = 0; i < raie.length; i++) raie[i] = auHasard(i * 1.7 + 3) - 0.5; n = 0;
	for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
		const i = y * l + x; if (A[i] <= 0) continue; const fx = (x - x0) / larg - 0.5, fy = (y - y0) / haut - 0.5, dedans = Math.min(1, D[i] / (biseau + 1));
		// le brossage : de fines raies couchées, jamais les mêmes d'un bout à l'autre
		const r = brosse * (0.055 * raie[y * 4] + 0.035 * raie[(y * 4 + 1 + ((x / 90) | 0) * 7) % raie.length] + 0.02 * (auHasard(x * 0.013 + y * 3.1) - 0.5));
		let nx = -(Z[i + 1] - Z[i - 1]) * 0.62 + bombe * (0.10 * fx + 0.03 * Math.sin(fx * 9 + fy * 4)) * dedans, ny = (Z[i + l] - Z[i - l]) * 0.62 + (bombe * (-0.30 * fy + 0.035 * Math.sin(fx * 5 + 1)) + r * 2.2) * dedans; const q = 1 / Math.hypot(nx, ny, 1); nx *= q; ny *= q;
		ou[n] = i * 4; X[n] = Math.round((nx * 0.5 + 0.5) * (N - 1)); Y[n] = Math.round((0.5 - ny * 0.5) * (N - 1)); n++;
	}
	return {l, h, ou: ou.subarray(0, n), nx: X, ny: Y, im};
};
/** chaque point prend la couleur de ce qu'il reflète ; (dx, dy) : la lampe a tourné un peu (−1 à 1) */
const eclairer = ({ou, nx, ny, im}: Forme, metal: Metal, dx = 0, dy = 0) => {
	const T = table(metal), p = im.data, X = Math.round(dx * 26), Y = Math.round(dy * 26);
	for (let q = 0; q < ou.length; q++) { const i = ou[q], x = Math.min(N - 1, Math.max(0, nx[q] + X)), y = Math.min(N - 1, Math.max(0, ny[q] + Y)), k = (y * N + x) * 3; p[i] = T[k]; p[i + 1] = T[k + 1]; p[i + 2] = T[k + 2]; }
};
/** tout ce qui ne change pas quand la lumière tourne : l'ombre posée et la tranche */
const socle = (a: HTMLCanvasElement, {metal = 'laiton', ep = 12, ombre = 14}: Fonte): HTMLCanvasElement => {
	const l = a.width, h = a.height, s = toileDe(l, h), q = s.getContext('2d')!, sil = (c: string) => { const u = toileDe(l, h), w = u.getContext('2d')!; w.drawImage(a, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = c; w.fillRect(0, 0, l, h); return u; };
	if (ombre > 0) { const u = sil('rgba(0,0,0,.72)'); q.filter = `blur(${(ombre * 0.45).toFixed(1)}px)`; q.drawImage(u, ombre * 0.5, ep + ombre * 0.62); q.globalAlpha = 0.8; q.filter = 'blur(2px)'; q.drawImage(u, 2, ep + 2); q.filter = 'none'; q.globalAlpha = 1; }
	// la tranche : tournée vers le sol, elle va du bronze chaud au presque noir
	if (ep > 0) { const sombre = melange(TEINTES[metal][0][1], '#000000', 0.15), etapes = Math.min(6, Math.ceil(ep / 3)), C = Array.from({length: etapes}, (_, i) => sil(melange(TEINTES[metal][2][1], sombre, i / Math.max(1, etapes - 1)))); for (let k = Math.round(ep); k >= 1; k--) q.drawImage(C[Math.min(etapes - 1, Math.floor(((k - 1) / ep) * etapes))], 0, k); }
	return s;
};
/**
 * coule en métal ce qui est dessiné dans `a` (une silhouette blanche sur du vide). La pièce rendue a la même taille : prévoir autour la place
 * de la tranche (vers le bas) et de l'ombre (`marge(f)`).
 */
export const fondre = (a: HTMLCanvasElement, f: Fonte = {}): HTMLCanvasElement => {
	const F = former(a, f), g = a.getContext('2d', {willReadFrequently: true})!; eclairer(F, f.metal || 'laiton'); g.putImageData(F.im, 0, 0); const s = socle(a, f); s.getContext('2d')!.drawImage(a, 0, 0); return s;
};
/** la place à prévoir autour d'une pièce de métal : à gauche et en haut, à droite, en bas */
export const marge = ({ep = 12, ombre = 14}: Fonte = {}) => ({g: 6, h: 6, d: 8 + Math.ceil(ombre * 1.3), b: 8 + Math.ceil(ep + ombre * 1.6)});

export type Ecriture = {police: string; taille: number; graisse?: number; serre?: number; italique?: boolean};
const regler = (g: Pinceau, {police, taille, graisse = 600, serre = 0, italique}: Ecriture) => { g.font = `${italique ? 'italic ' : ''}${graisse} ${taille}px ${police}`; (g as unknown as {letterSpacing: string}).letterSpacing = `${serre}px`; g.textBaseline = 'alphabetic'; };
/** la largeur d'un texte, et la hauteur de ses capitales */
export const mesurer = (texte: string, e: Ecriture) => { const g = uneToile('mesure-metal', 4, 4, () => undefined).getContext('2d')!; regler(g, e); const m = g.measureText(texte), H = g.measureText('H0'); return {l: m.width - (e.serre || 0), haut: H.actualBoundingBoxAscent}; };
/** la plus grande taille où un texte tient dans `l` points, sans dépasser celle demandée */
export const tenir = (texte: string, e: Ecriture, l: number): Ecriture => { const w = mesurer(texte, e).l; return w <= l ? e : {...e, taille: Math.floor(e.taille * (l / w)), serre: (e.serre || 0) * (l / w)}; };

export type PieceMetal = {/** son nom : deux pièces du même nom sont la même image */ cle: string; c: HTMLCanvasElement; /** où est le coin haut gauche de la pièce elle-même dans l'image */ x: number; y: number; /** sa taille, sans la tranche ni l'ombre */ l: number; h: number};
/** des lettres de métal : `y` de la pièce = le haut de ses capitales, `h` = leur hauteur */
export const lettres = (texte: string, e: Ecriture, f: Fonte = {}): PieceMetal => {
	const M = marge(f), m = mesurer(texte, e), l = Math.ceil(m.l), h = Math.ceil(m.haut), bas = Math.ceil(e.taille * 0.26), haut = Math.ceil(e.taille * 0.24);
	const cle = `lettres|${texte}|${JSON.stringify(e)}|${JSON.stringify(f)}`, c = uneToile(cle, l + M.g + M.d, h + haut + bas + M.h + M.b, (g) => { const a = toileDe(g.canvas.width, g.canvas.height), x = a.getContext('2d', {willReadFrequently: true})! as Pinceau; regler(x, e); x.fillStyle = '#fff'; x.fillText(texte, M.g, M.h + haut + h); g.drawImage(fondre(a, f), 0, 0); });
	return {cle, c, x: M.g, y: M.h + haut, l, h};
};
/** une vis à tête fendue */
export const vis = (g: Pinceau, x: number, y: number, r: number, metal: Metal = 'laiton', angle = 0.6) => {
	g.save(); g.translate(x, y); g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(r * 0.10, r * 0.16, r * 1.12, 0, 7); g.fill(); const q = g.createLinearGradient(-r, -r, r, r); q.addColorStop(0, refletDe(metal, -0.3, 0.42)); q.addColorStop(0.5, refletDe(metal, 0, 0.05)); q.addColorStop(1, refletDe(metal, 0.2, -0.4)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
	g.rotate(angle); g.fillStyle = 'rgba(20,10,2,.88)'; g.fillRect(-r * 0.86, -r * 0.13, r * 1.72, r * 0.26); g.fillStyle = 'rgba(255,240,200,.35)'; g.fillRect(-r * 0.86, r * 0.13, r * 1.72, Math.max(1, r * 0.06)); g.restore();
};
/** des mots gravés dans le métal, puis encrés : l'arête du haut est dans l'ombre, celle du bas prend le jour. (x, y) = le bas des lettres, au milieu (`centre`) ou à gauche */
export const graver = (g: Pinceau, texte: string, x: number, y: number, e: Ecriture, {encre = '#1d1206', jour = 'rgba(255,246,216,.62)', centre = true, droite = false}: {encre?: string; jour?: string; centre?: boolean; droite?: boolean} = {}) => {
	g.save(); regler(g, e); const l = g.measureText(texte).width - (e.serre || 0), X = Math.round(centre ? x - l / 2 : droite ? x - l : x), p = Math.max(1, e.taille * 0.022); g.fillStyle = jour; g.fillText(texte, X + p * 0.5, y + p); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(texte, X - p * 0.4, y - p * 0.7); g.fillStyle = encre; g.fillText(texte, X, y); g.restore();
};
const rond = (g: Pinceau, x: number, y: number, l: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, l, h, r); };
/** une plaque de métal, vide (ses mots se gravent ensuite) ; `vis` : le rayon de ses quatre vis */
export const plaqueMetal = (l: number, h: number, f: Fonte & {rayon?: number; vis?: number; graine?: number} = {}): PieceMetal => {
	const {rayon = 8, vis: v = 0, graine = 1, ...F} = f, M = marge(F); l = Math.round(l); h = Math.round(h);
	const cle = `plaque|${l}|${h}|${JSON.stringify(f)}`, c = uneToile(cle, l + M.g + M.d, h + M.h + M.b, (g) => { const a = toileDe(g.canvas.width, g.canvas.height), x = a.getContext('2d', {willReadFrequently: true})! as Pinceau; x.fillStyle = '#fff'; rond(x, M.g, M.h, l, h, rayon); x.fill(); g.drawImage(fondre(a, F), 0, 0); if (v) { const d = v * 1.9; [[d, d], [l - d, d], [d, h - d], [l - d, h - d]].forEach(([X, Y], i) => vis(g, M.g + X, M.h + Y, v, F.metal || 'laiton', auHasard(graine * 7 + i) * 3.1)); } });
	return {cle, c, x: M.g, y: M.h, l, h};
};
/** un cadre de métal : une vraie moulure (une arête, une gorge, un jonc) de `e` points de large, dehors `l` × `h` */
export const cadreMetal = (l: number, h: number, e: number, f: Fonte = {}): PieceMetal => {
	const F: Fonte = {ep: 14, ombre: 26, brosse: 0.15, bombe: 0.5, biseau: 6, ...f}, M = marge(F), H = [[0, 0], [0.10, 0.10], [0.20, 0.115], [0.24, 0.07], [0.52, 0.02], [0.62, 0.05], [0.72, 0.13], [0.82, 0.115], [0.88, 0.05], [1, 0]];
	const cle = `cadre|${l}|${h}|${e}|${JSON.stringify(f)}`, c = uneToile(cle, l + M.g + M.d, h + M.h + M.b, (g) => {
		const L = g.canvas.width, T = g.canvas.height, a = toileDe(L, T), x = a.getContext('2d', {willReadFrequently: true})! as Pinceau; x.fillStyle = '#fff'; rond(x, M.g, M.h, l, h, 3); x.fill(); x.clearRect(M.g + e, M.h + e, l - 2 * e, h - 2 * e);
		// la hauteur de la moulure se lit de l'extérieur vers l'intérieur : la pente vient de cette hauteur, coin par coin (à l'onglet)
		const im = x.getImageData(0, 0, L, T), p = im.data, tb = table(F.metal || 'laiton'), haut = (k: number) => { let i = 1; while (i < H.length - 1 && k > H[i][0]) i++; const [u, v] = H[i - 1], [w, z] = H[i], t = (k - u) / (w - u); return v + (z - v) * t * t * (3 - 2 * t); };
		for (let Y = 0; Y < h; Y++) for (let X = 0; X < l; X++) { const dg = X, dd = l - 1 - X, dh = Y, db = h - 1 - Y, d = Math.min(dg, dd, dh, db); if (d >= e) { if (dh >= e && db >= e) { X = l - e - 1; continue; } continue; } const s = (haut(Math.min(1, (d + 1.2) / e)) - haut(Math.max(0, (d - 1.2) / e))) * e / 2.4 * 2.1, r = (auHasard(Math.round(d * 2) * 3.7 + 1) - 0.5) * 0.06; let nx = 0, ny = 0; if (d === dg) nx = -s; else if (d === dd) nx = s; else if (d === dh) ny = s; else ny = -s; nx += 0.05 * Math.sin(Y / 190); ny += 0.08 * (0.5 - Y / h) + r; const n = 1 / Math.hypot(nx, ny, 1), k = (Math.round((0.5 - ny * n * 0.5) * (N - 1)) * N + Math.round((nx * n * 0.5 + 0.5) * (N - 1))) * 3, o = ((Y + M.h) * L + X + M.g) * 4; p[o] = tb[k]; p[o + 1] = tb[k + 1]; p[o + 2] = tb[k + 2]; p[o + 3] = 255; }
		x.putImageData(im, 0, 0); const sil = toileDe(L, T), w = sil.getContext('2d')!; w.drawImage(a, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = 'rgba(0,0,0,.72)'; w.fillRect(0, 0, L, T); g.filter = `blur(${((F.ombre || 0) * 0.45).toFixed(1)}px)`; g.drawImage(sil, (F.ombre || 0) * 0.5, (F.ep || 0) + (F.ombre || 0) * 0.6); g.filter = 'none';
		const t = toileDe(L, T), z = t.getContext('2d')!; z.drawImage(a, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#2a1a08'; z.fillRect(0, 0, L, T); for (let k = F.ep || 0; k >= 1; k--) g.drawImage(t, 0, k); g.drawImage(a, 0, 0);
	});
	return {cle, c, x: M.g, y: M.h, l, h};
};
/** des lettres de métal dont le reflet bouge : `eclairer(dx, dy)` repeint le métal (la lampe a tourné), l'ombre et la tranche ne changent pas */
export type LettresVives = PieceMetal & {eclairer: (g: Pinceau, dx: number, dy: number) => void};
const VIVES = new Map<string, {f: Forme; dessus: HTMLCanvasElement; dessous: HTMLCanvasElement}>();
export const lettresVives = (texte: string, e: Ecriture, f: Fonte = {}): LettresVives => {
	const M = marge(f), m = mesurer(texte, e), l = Math.ceil(m.l), h = Math.ceil(m.haut), bas = Math.ceil(e.taille * 0.26), haut = Math.ceil(e.taille * 0.24), cle = `vives|${texte}|${JSON.stringify(e)}|${JSON.stringify(f)}`; let v = VIVES.get(cle);
	if (!v) { const a = toileDe(l + M.g + M.d, h + haut + bas + M.h + M.b), x = a.getContext('2d', {willReadFrequently: true})! as Pinceau; regler(x, e); x.fillStyle = '#fff'; x.fillText(texte, M.g, M.h + haut + h); v = {dessous: socle(a, f), f: former(a, f), dessus: a}; if (VIVES.size > 24) VIVES.delete(VIVES.keys().next().value as string); VIVES.set(cle, v); }
	const V = v; return {cle, c: V.dessus, x: M.g, y: M.h + haut, l, h, eclairer: (g, dx, dy) => { eclairer(V.f, f.metal || 'laiton', dx, dy); V.dessus.getContext('2d', {willReadFrequently: true})!.putImageData(V.f.im, 0, 0); g.drawImage(V.dessous, 0, 0); g.drawImage(V.dessus, 0, 0); }};
};
/** un mot gravé sur une plaque : (x, y) = le bas de ses lettres, compté depuis le coin haut gauche de la plaque */
export type Gravure = {texte: string; x: number; y: number; e: Ecriture; aligne?: 'gauche' | 'centre' | 'droite'; encre?: string};
/** une plaque de métal et ses mots gravés, peinte en une fois */
export const plaqueGravee = (l: number, h: number, G: Gravure[], f: Fonte & {rayon?: number; vis?: number; graine?: number} = {}): PieceMetal => {
	const p = plaqueMetal(l, h, f), cle = `${p.cle}|${JSON.stringify(G)}`, c = uneToile(cle, p.c.width, p.c.height, (g) => { g.drawImage(p.c, 0, 0); g.translate(p.x, p.y); for (const q of G) graver(g, q.texte, q.x, q.y, q.e, {centre: (q.aligne || 'centre') === 'centre', droite: q.aligne === 'droite', ...(q.encre ? {encre: q.encre} : f.metal === 'bronze' ? {encre: '#f6e8c6', jour: 'rgba(0,0,0,.35)'} : {})}); }); return {...p, cle, c};
};
/** une plaque de laque noire dans son filet de laiton : ce qu'on y pose (des lettres de métal) se détache toujours */
export const laqueNoire = (l: number, h: number, {filet = 6, vis: v = 0, graine = 1, ep = 10, ombre = 22}: {filet?: number; vis?: number; graine?: number; ep?: number; ombre?: number} = {}): PieceMetal => {
	l = Math.round(l); h = Math.round(h); const F: Fonte = {ep, ombre, brosse: 0.1, bombe: 0.4}, k = cadreMetal(l, h, filet, F), cle = `laque|${l}|${h}|${filet}|${v}|${graine}|${ep}|${ombre}`;
	const c = uneToile(cle, k.c.width, k.c.height, (g) => {
		// l'ombre et la tranche d'une plaque pleine, puis la laque, puis le filet par-dessus
		const a = toileDe(k.c.width, k.c.height), x = a.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(k.x, k.y, l, h); g.drawImage(socle(a, F), 0, 0); const q = g.createLinearGradient(k.x, k.y, k.x + l * 0.5, k.y + h * 1.4); q.addColorStop(0, '#24201b'); q.addColorStop(0.35, '#14110e'); q.addColorStop(1, '#090807'); g.fillStyle = q; g.fillRect(k.x, k.y, l, h);
		// la fenêtre se voit, à peine, dans la laque : un pan net, coupé en biais
		g.save(); g.beginPath(); g.rect(k.x + filet, k.y + filet, l - 2 * filet, h - 2 * filet); g.clip(); g.fillStyle = 'rgba(255,244,222,.045)'; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x + l * 0.42, k.y); g.lineTo(k.x + l * 0.42 - h * 0.6, k.y + h); g.lineTo(k.x, k.y + h); g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(k.x + filet, k.y + filet, l, 3); g.fillRect(k.x + filet, k.y + filet, 3, h); g.restore();
		const L = toileDe(k.c.width, k.c.height), w = L.getContext('2d')!, z = cadreMetal(l, h, filet, {...F, ep: 0, ombre: 0}); w.drawImage(z.c, k.x - z.x, k.y - z.y); g.drawImage(L, 0, 0);
		if (v) { const d = filet + v * 1.7; [[d, d], [l - d, d], [d, h - d], [l - d, h - d]].forEach(([X, Y], i) => vis(g, k.x + X, k.y + Y, v, 'laiton', auHasard(graine * 5 + i) * 3.1)); }
	});
	return {cle, c, x: k.x, y: k.y, l, h};
};
/** coupe un texte en lignes qui tiennent dans `largeur` : chaque ligne avec la place de ses mots */
export const couper = (texte: string, e: Ecriture, largeur: number): {l: number; mots: {texte: string; x: number; l: number}[]}[] => {
	const g = uneToile('mesure-metal', 4, 4, () => undefined).getContext('2d')!; regler(g, e); const W = (x: string) => g.measureText(x).width - (e.serre || 0), R: {l: number; mots: {texte: string; x: number; l: number}[]}[] = [];
	for (const bout of lier(texte).split('\n')) { let ligne = ''; for (const m of bout.split(' ').filter(Boolean)) { const essai = ligne ? `${ligne} ${m}` : m, l = W(essai); if (ligne && l > largeur) { ligne = m; R.push({l: W(m), mots: [{texte: m, x: 0, l: W(m)}]}); } else { const x = ligne ? l - W(m) : 0; if (!ligne) R.push({l, mots: []}); ligne = essai; const L = R[R.length - 1]; L.l = l; L.mots.push({texte: m, x, l: W(m)}); } } }
	return R;
};
/** une graine à partir d'un texte (deux plaques n'ont jamais les mêmes vis) */
export const graineMetal = graineDe;
/** ce qui ne se sépare jamais en fin de ligne : « 15 000 euros », « 23 % », « quoi ? », « n° 3 » (des espaces qui ne se coupent pas) */
export const lier = (x: string): string => x.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d) (?=(?:%|€|euros?|ans?|mois|jours?|fois|voix|km|m|kg|millions?|milliards?)(?![\wÀ-ÿ]))/gi, '$1\u00a0').replace(/ (?=[:;!?»%€])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/(n°|art\.|p\.) /gi, '$1\u00a0');
