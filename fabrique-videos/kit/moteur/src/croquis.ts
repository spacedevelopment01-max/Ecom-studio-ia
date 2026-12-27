// Le carnet qui prend vie (3.34) : un dessin quelconque (des formes, un personnage, un objet 3D de la réserve, une photo détourée) tracé au crayon, trait
// après trait, puis coloré au pinceau comme une vraie aquarelle. Le sculpteur (argile.js) s'en sert pour les groupes marqués `data-croquis` ; le relief,
// lui, reste son travail. Rien n'est à préparer : les traits d'une image sont trouvés dans l'image elle-même.
// `data-croquis="<secondes depuis le début du tracé> <durée du tracé> <secondes depuis le début de la couleur> <durée de la couleur> <force : 1, ou moins quand le dessin a quitté la page>"`
// `data-papier` : clair (la couleur est transparente), couvrant (gouache) ou nuit ; `data-mine` : la couleur du crayon ; `data-outil` : crayon, blanc, plume (rien : aucun outil).
// Sur une forme du groupe, `data-trait="mine"` = seulement un trait, `"lavis"` = seulement de la couleur ; sans rien, les deux.
import {staticFile} from 'remotion';
import {attendus, SEUL, clarteDe, couleurDe, epurer, marcher, moyenDegrade, poser} from './argile';
import {PIECES} from './pieces';

type Toile = HTMLCanvasElement & {g: CanvasRenderingContext2D};
type Rvb = number[];
type Trait = {p: Path2D; m: DOMMatrix; L: number; px: number; w: number; c: Rvb | null; double?: number; point: (l: number) => [number, number]};
type Tache = {p?: Path2D; image?: CanvasImageSource; cadre?: number[]; m: DOMMatrix; c: Rvb; a: number; w?: number; regle: CanvasFillRule; seul: boolean; b: {x: number; y: number; l: number; h: number}; clef: number; /** un grand lavis, qui remplit le cadre de la peinture */ fond?: boolean; /** il va jusqu'au bord de la peinture */ touche?: boolean; /** la silhouette pleine d'une image */ bord?: {p: Path2D; m: DOMMatrix}};
type Etape = {tache?: Tache; traits: Trait[]};
type Lu = {etapes: Etape[]; traits: Trait[]; taches: Tache[]; b: [number, number, number, number]; aire: number; cadre: Path2D | null; zone: number[]; /** toutes ses images sont là */ entier: boolean};
export type AideCroquis = {
	images: (adresse: string, teinte?: string | null) => HTMLImageElement | HTMLCanvasElement | null; objet: (emoji: string) => HTMLImageElement | HTMLCanvasElement | null; manque: Set<string> | null;
	/** la page du carnet, telle qu'elle est posée dans l'image : elle reparaît sous un dessin qui se colore */ sol: {I: CanvasImageSource; m: DOMMatrix; /** pixels de l'écran par pixel de l'image, sans la caméra */ e: number; /** le bord de la feuille, dans l'image : rien ne le dépasse */ feuille?: [number, number, number, number] | null} | null;
	/** ce qui se dessine à la toute fin, par-dessus le reste (l'outil) */ fins: (() => void)[]; /** un seul outil à la fois dans l'image */ tenu: {pris: boolean};
	/** l'agrandissement d'un instant (l'arrivée et le départ d'une page) : rien n'est repeint pour lui */ elan: number;
};

const borne = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const doux = (k: number) => { const v = borne(k); return v * v * (3 - 2 * v); };
const toile = (l: number, h: number, lire = false) => { const c = document.createElement('canvas') as Toile; c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); c.g = c.getContext('2d', lire ? {willReadFrequently: true} : undefined)!; return c; };
const tirage = (graine: number) => { let g = (graine * 48271 + 11) % 2147483647 || 7; return () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; };

// ---------- mesurer un chemin ----------
const NS = 'http://www.w3.org/2000/svg'; let cachette: SVGSVGElement | null = null; const MESURES = new Map<string, {e: SVGPathElement; L: number}>();
const mesurer = (d: string) => {
	let v = MESURES.get(d); if (v) return v; if (!cachette) { cachette = document.createElementNS(NS, 'svg'); cachette.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden'); document.body.appendChild(cachette); }
	const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); let L = 0; try { L = e.getTotalLength(); } catch { L = 0; } v = {e, L}; if (MESURES.size > 5000) MESURES.clear(); MESURES.set(d, v); return v;
};

// ---------- la mine et le pigment : ce que le grain du papier laisse passer ----------
const N = 512, CARTES: Record<string, Uint8ClampedArray> = {}, MOTIFS = new Map<string, CanvasPattern>();
/** un bruit sans couture : m bosses dans le carreau */
const bruit = (al: () => number, m: number) => { const V = Float32Array.from({length: m * m}, al), w = (i: number, j: number) => V[(((j % m) + m) % m) * m + (((i % m) + m) % m)]; return (x: number, y: number) => { const u = (x * m) / N, v = (y * m) / N, i = Math.floor(u), j = Math.floor(v), f = doux(u - i), h = doux(v - j); return (w(i, j) * (1 - f) + w(i + 1, j) * f) * (1 - h) + (w(i, j + 1) * (1 - f) + w(i + 1, j + 1) * f) * h; }; };
const carte = (genre: 'mine' | 'lavis' | 'gouache') => {
	if (CARTES[genre]) return CARTES[genre]; const al = tirage(genre === 'mine' ? 5 : 9), fin = bruit(al, 236), moyen = bruit(al, 118), large = bruit(al, 26), nuage = bruit(al, 7), voile = bruit(al, 13), A = new Uint8ClampedArray(N * N);
	for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
		const g = fin(x, y) * 0.55 + moyen(x, y) * 0.45, l = large(x, y);
		if (genre === 'mine') A[i] = 255 * (0.52 + 0.48 * doux((g - (0.2 + 0.1 * l)) / 0.3));
		else if (genre === 'lavis') A[i] = 255 * borne(0.6 + 0.3 * nuage(x, y) + 0.14 * voile(x, y) + 0.1 * (doux((g - 0.3) / 0.4) - 0.5) - 0.02);   // le pigment se dépose par nuages, et un peu dans les creux du papier
		else A[i] = 255 * borne(0.86 + 0.12 * nuage(x, y) - 0.2 * doux((0.3 - g) / 0.16));
	}
	return (CARTES[genre] = A);
};
const motif = (c: Rvb, genre: 'mine' | 'lavis' | 'gouache') => {
	const k = c.slice(0, 3).map(Math.round), cle = genre + k; let P = MOTIFS.get(cle); if (P) return P; const A = carte(genre), t = toile(N, N), I = t.g.createImageData(N, N), o = I.data;
	for (let i = 0; i < N * N; i++) { o[i * 4] = k[0]; o[i * 4 + 1] = k[1]; o[i * 4 + 2] = k[2]; o[i * 4 + 3] = A[i]; } t.g.putImageData(I, 0, 0); P = t.g.createPattern(t, 'repeat')!; if (MOTIFS.size > 90) MOTIFS.clear(); MOTIFS.set(cle, P); return P;
};

// ---------- les traits d'une image : son contour, puis les bords de ses couleurs ----------
const IMAGES = new Map<CanvasImageSource, {d: string; L: number; long: number}[]>();
const lisser = (P: [number, number][], ferme: boolean) => {   // une moyenne glissante, puis moins de points
	let Q = P; for (let t = 0; t < 3; t++) Q = Q.map((p, i) => { const a = ferme ? Q[(i + Q.length - 1) % Q.length] : Q[Math.max(0, i - 1)], b = ferme ? Q[(i + 1) % Q.length] : Q[Math.min(Q.length - 1, i + 1)]; return !ferme && (i === 0 || i === Q.length - 1) ? p : [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
	const garde: [number, number][] = [], alleger = (a: number, b: number) => { let m = 0, k = -1; const [x0, y0] = Q[a], [x1, y1] = Q[b], l = Math.hypot(x1 - x0, y1 - y0) || 1e-6; for (let i = a + 1; i < b; i++) { const v = l < 1e-3 ? Math.hypot(Q[i][0] - x0, Q[i][1] - y0) : Math.abs((x1 - x0) * (y0 - Q[i][1]) - (x0 - Q[i][0]) * (y1 - y0)) / l; if (v > m) { m = v; k = i; } } if (m > 0.32 && k > 0) { alleger(a, k); alleger(k, b); } else garde.push(Q[b]); };
	if (ferme) { let far = 0, m = 0; Q.forEach((p, i) => { const v = Math.hypot(p[0] - Q[0][0], p[1] - Q[0][1]); if (v > m) { m = v; far = i; } }); Q = [...Q, Q[0]]; garde.push(Q[0]); alleger(0, far); alleger(far, Q.length - 1); garde.pop(); } else { garde.push(Q[0]); alleger(0, Q.length - 1); }
	return garde;
};
const courbe = (P: [number, number][], ferme: boolean, k: number) => { const n = P.length, q = (i: number) => (ferme ? P[(i + n) % n] : P[borne(i, 0, n - 1)]), f = (v: number) => (v * k).toFixed(1); let d = `M${f(P[0][0])} ${f(P[0][1])}`; for (let i = 0; i < (ferme ? n : n - 1); i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2); d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; } return d + (ferme ? 'Z' : ''); };
/** les traits de l'image, dans un carré de 1000 de côté (le plus grand de ses deux côtés), du contour vers les détails */
const contours = (I: CanvasImageSource) => {
	const deja = IMAGES.get(I); if (deja) return deja; const lI = (I as HTMLImageElement).naturalWidth || (I as HTMLCanvasElement).width, hI = (I as HTMLImageElement).naturalHeight || (I as HTMLCanvasElement).height, G = 200, r = (G - 8) / Math.max(lI, hI), W = Math.ceil(lI * r) + 8, H = Math.ceil(hI * r) + 8, t = toile(W, H, true);
	t.g.imageSmoothingQuality = 'high'; t.g.drawImage(I, 4, 4, lI * r, hI * r); const D = t.g.getImageData(0, 0, W, H).data, n = W * H, al = new Float32Array(n), C = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
	for (let i = 0; i < n; i++) { const a = D[i * 4 + 3] / 255; al[i] = a; const R = D[i * 4] / 255, V = D[i * 4 + 1] / 255, B = D[i * 4 + 2] / 255; C[0][i] = (0.3 * R + 0.59 * V + 0.11 * B) * a; C[1][i] = (R - V) * 0.62 * a; C[2][i] = ((R + V) / 2 - B) * 0.5 * a; }
	const flou = (A: Float32Array, k: number) => { const B = new Float32Array(n); for (let p = 0; p < k; p++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; B[i] = (A[i - (x ? 1 : 0)] + 2 * A[i] + A[i + (x < W - 1 ? 1 : 0)]) / 4; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; A[i] = (B[i - (y ? W : 0)] + 2 * B[i] + B[i + (y < H - 1 ? W : 0)]) / 4; } } return A; };
	// 1. le contour : la ligne où l'image devient pleine
	const traits: {P: [number, number][]; ferme: boolean; dehors: boolean}[] = [], bord = flou(Float32Array.from(al), 1), pas: Record<string, [number, number, number, number][]> = {};
	const pt = (x: number, y: number, x2: number, y2: number): [number, number] => { const a = bord[y * W + x], b = bord[y2 * W + x2], k = Math.abs(b - a) < 1e-6 ? 0.5 : borne((0.5 - a) / (b - a)); return [x + (x2 - x) * k, y + (y2 - y) * k]; }, cle = (p: [number, number]) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, relier = (a: [number, number], b: [number, number]) => { (pas[cle(a)] = pas[cle(a)] || []).push([a[0], a[1], b[0], b[1]]); };
	for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
		const q = (bord[y * W + x] > 0.5 ? 8 : 0) | (bord[y * W + x + 1] > 0.5 ? 4 : 0) | (bord[(y + 1) * W + x + 1] > 0.5 ? 2 : 0) | (bord[(y + 1) * W + x] > 0.5 ? 1 : 0); if (q === 0 || q === 15) continue;
		const h = () => pt(x, y, x + 1, y), d = () => pt(x + 1, y, x + 1, y + 1), b = () => pt(x, y + 1, x + 1, y + 1), g = () => pt(x, y, x, y + 1);
		const S: Record<number, [() => [number, number], () => [number, number]][]> = {1: [[g, b]], 2: [[b, d]], 3: [[g, d]], 4: [[d, h]], 5: [[g, h], [d, b]], 6: [[b, h]], 7: [[g, h]], 8: [[h, g]], 9: [[h, b]], 10: [[h, d], [b, g]], 11: [[h, d]], 12: [[d, g]], 13: [[d, b]], 14: [[b, g]]}; for (const [u, v] of S[q]) relier(u(), v());
	}
	for (const k of Object.keys(pas)) { while (pas[k] && pas[k].length) { const P: [number, number][] = []; let c = k; while (pas[c] && pas[c].length) { const s = pas[c].pop()!; P.push([s[0], s[1]]); c = cle([s[2], s[3]]); } if (P.length > 14) traits.push({P, ferme: true, dehors: true}); } }
	// 2. les détails : là où la couleur change d'un coup (le bord le plus net seulement, suivi point par point)
	C.forEach((A) => flou(A, 2)); const gx = new Float32Array(n), gy = new Float32Array(n), M = new Float32Array(n), dedans = flou(Float32Array.from(al, (v) => (v > 0.97 ? 1 : 0)), 3);
	for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (dedans[i] < 0.985) continue; let best = 0; for (const A of C) { const u = A[i + 1 - W] + 2 * A[i + 1] + A[i + 1 + W] - A[i - 1 - W] - 2 * A[i - 1] - A[i - 1 + W], v = A[i + W - 1] + 2 * A[i + W] + A[i + W + 1] - A[i - W - 1] - 2 * A[i - W] - A[i - W + 1], m = Math.hypot(u, v); if (m > best) { best = m; gx[i] = u; gy[i] = v; } } M[i] = best; }
	const arete = new Uint8Array(n); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x, m = M[i]; if (m < 0.13) continue; const a = Math.atan2(gy[i], gx[i]), dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a)); if (m >= M[i + dy * W + dx] && m > M[i - dy * W - dx]) arete[i] = m > 0.3 ? 2 : 1; }
	const vu = new Uint8Array(n), suite = (i0: number) => { const P: number[] = []; let i = i0; for (;;) { let k = -1, m = 0; const px = P.length > 2 ? (i % W) - (P[P.length - 3] % W) : 0, py = P.length > 2 ? Math.floor(i / W) - Math.floor(P[P.length - 3] / W) : 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const j = i + v * W + u; if ((u || v) && arete[j] && !vu[j]) { const s = M[j] + 0.12 * (u * px + v * py) / (Math.hypot(px, py) || 1); if (k < 0 || s > m) { m = s; k = j; } } } if (k < 0) return P; vu[k] = 1; P.push(k); i = k; } };
	const forts = [...Array(n).keys()].filter((i) => arete[i] === 2).sort((a, b) => M[b] - M[a]); for (const i of forts) { if (vu[i]) continue; vu[i] = 1; const A = suite(i), B = suite(i), P = [...B.reverse(), i, ...A].map((j): [number, number] => [j % W, Math.floor(j / W)]); if (P.length < 13) continue; const f = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 3.2; traits.push({P, ferme: f && P.length > 16, dehors: false}); }
	// du plus grand au plus petit, le contour d'abord ; puis chaque trait commence près de la fin du précédent
	const k = 1000 / (G - 8), T = traits.map(({P, ferme, dehors}) => { const Q = lisser(P, ferme).map(([x, y]): [number, number] => [x - 4, y - 4]); return {Q, ferme, dehors, L: P.length}; }).filter((v) => v.Q.length > 1).sort((a, b) => Number(b.dehors) - Number(a.dehors) || b.L - a.L).slice(0, 34), ordre: typeof T = []; const reste = T.slice(); let ici: [number, number] = [0, 0];
	while (reste.length) { let b = 0, m = 1e9; const tous = reste.some((v) => v.dehors); reste.forEach((v, i) => { if (tous && !v.dehors) return; const e = Math.min(Math.hypot(v.Q[0][0] - ici[0], v.Q[0][1] - ici[1]), v.ferme ? 1e9 : Math.hypot(v.Q[v.Q.length - 1][0] - ici[0], v.Q[v.Q.length - 1][1] - ici[1])) - v.L * 0.5; if (e < m) { m = e; b = i; } }); const v = reste.splice(b, 1)[0]; if (!v.ferme && Math.hypot(v.Q[v.Q.length - 1][0] - ici[0], v.Q[v.Q.length - 1][1] - ici[1]) < Math.hypot(v.Q[0][0] - ici[0], v.Q[0][1] - ici[1])) v.Q.reverse(); ordre.push(v); ici = v.ferme ? v.Q[0] : v.Q[v.Q.length - 1]; }
	const fini = ordre.map((v) => { const d = courbe(v.Q, v.ferme, k); return {d, L: mesurer(d).L, long: Number(v.dehors)}; }).filter((v) => v.L > 20); IMAGES.set(I, fini); return fini;
};
/** la couleur moyenne d'une image (celle que prend le pinceau) */
const moyenne = (I: CanvasImageSource): Rvb => { const t = toile(8, 8, true); t.g.drawImage(I, 0, 0, 8, 8); const D = t.g.getImageData(0, 0, 8, 8).data; let r = 0, v = 0, b = 0, n = 0.001; for (let i = 0; i < 256; i += 4) { const a = D[i + 3] / 255; r += D[i] * a; v += D[i + 1] * a; b += D[i + 2] * a; n += a; } return [r / n, v / n, b / n, 1]; };
/** un texte du dessin : un émoji seul est son objet de la réserve ; un mot, ses lettres pleines (elles se tracent comme n'importe quelle forme) */
const MOTS = new Map<string, Toile>();
const texteEnImage = (e: SVGTextElement, objet: AideCroquis['objet']): {I: CanvasImageSource; x: number; y: number; l: number; h: number} | null => {
	const t = e.textContent || ''; if (!t.trim()) return null; const B = e.getBBox(); if (SEUL.test(t)) { const I = objet(t.trim()); if (I) { const c = Math.min(B.width, B.height) || B.width; return {I, x: B.x + (B.width - c) / 2, y: B.y + (B.height - c) / 2 + c * 0.03, l: c, h: c}; } }
	const S = getComputedStyle(e), police = `${S.fontStyle} ${S.fontWeight} ${S.fontSize} ${S.fontFamily}`, k = Math.min(3, 520 / Math.max(1, B.width, B.height)), cle = [t, police, S.fill, B.width.toFixed(1), k.toFixed(3)].join('|'); let p: DOMPoint; try { p = e.getStartPositionOfChar(0); } catch { return null; }
	let c = MOTS.get(cle); if (!c) { c = toile(B.width * k, B.height * k); c.g.setTransform(k, 0, 0, k, -B.x * k, -B.y * k); c.g.font = police; c.g.fillStyle = S.fill === 'none' ? '#222' : S.fill; c.g.fillText(t, p.x, p.y); if (MOTS.size > 60) MOTS.clear(); MOTS.set(cle, c); } return {I: c, x: B.x, y: B.y, l: B.width, h: B.height};
};
const PALES = new Map<CanvasImageSource, Toile>();
/** la même image, peinte à l'eau : ses couleurs plus douces, ses détails noyés, le grain du papier au travers */
const delaver = (I: CanvasImageSource, couvrant: boolean) => {
	const deja = PALES.get(I); if (deja) return deja; const l = (I as HTMLImageElement).naturalWidth || (I as HTMLCanvasElement).width, h = (I as HTMLImageElement).naturalHeight || (I as HTMLCanvasElement).height, r = Math.min(1, 640 / Math.max(l, h)), t = toile(l * r, h * r);
	t.g.filter = `blur(${(Math.max(l, h) * r * 0.0055).toFixed(1)}px) saturate(1.12) brightness(1.04)`; t.g.drawImage(I, 0, 0, t.width, t.height); t.g.filter = 'none'; t.g.globalCompositeOperation = 'destination-in'; t.g.fillStyle = motif([0, 0, 0], couvrant ? 'gouache' : 'lavis'); t.g.fillRect(0, 0, t.width, t.height); t.g.globalCompositeOperation = 'source-over'; PALES.set(I, t); return t;
};

// ---------- lire le dessin une fois ----------
const LUS = new Map<string, Lu>(), empreinte = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + t.length; };
const lire = (e: SVGGElement, cle: string, A: AideCroquis): Lu | null => {
	const deja = LUS.get(cle); if (deja) return deja; const avant = attendus(A.manque), ops: any[] = []; if (!marcher(e, ops, new Map(), A.images, true, null, null, true)) return null; epurer(ops); const cadre = (e.getAttribute('data-cadre') || '').split(' ').map(Number), dehors = (m: DOMMatrix, b: {x: number; y: number; width: number; height: number}) => { if (cadre.length < 4) return false; const C = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map(([x, y]) => m.transformPoint({x, y})), X = C.map((p) => p.x), Y = C.map((p) => p.y); return Math.max(...X) < cadre[0] || Math.min(...X) > cadre[0] + cadre[2] || Math.max(...Y) < cadre[1] || Math.min(...Y) > cadre[1] + cadre[3]; };
	const etapes: Etape[] = []; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grandir = (m: DOMMatrix, b: {x: number; y: number; width: number; height: number}, w: number) => { for (const [x, y] of [[b.x - w, b.y - w], [b.x + b.width + w, b.y - w], [b.x + b.width + w, b.y + b.height + w], [b.x - w, b.y + b.height + w]]) { const p = m.transformPoint({x, y}); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } };
	const image = (I: CanvasImageSource, m: DOMMatrix, x: number, y: number, l: number, h: number, op: number) => {
		const lI = (I as HTMLImageElement).naturalWidth || (I as HTMLCanvasElement).width, hI = (I as HTMLImageElement).naturalHeight || (I as HTMLCanvasElement).height, k = Math.min(l / lI, h / hI), w = lI * k, v = hI * k, X = x + (l - w) / 2, Y = y + (h - v) / 2, q = Math.max(w, v) / 1000, M = m.multiply(new DOMMatrix([q, 0, 0, q, X, Y])), s = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)); grandir(m, {x: X, y: Y, width: w, height: v}, 4);
		etapes.push({tache: {image: I, cadre: [X, Y, w, v], m, c: moyenne(I), a: op, regle: 'nonzero', seul: false, b: {x: X, y: Y, l: w, h: v}, clef: n++, bord: {p: contours(I).filter((z) => z.long).reduce((P, z) => { P.addPath(new Path2D(z.d)); return P; }, new Path2D()), m: new DOMMatrix([q, 0, 0, q, X, Y])}}, traits: contours(I).map(({d, L, long}) => ({p: new Path2D(d), m: M, L, px: L * s, w: long ? 1 : 0.72, c: null, point: (z) => { const p = mesurer(d).e.getPointAtLength(z); return [p.x, p.y]; }}))});
	};
	for (const o of ops) {
		if (o.texte) { const v = texteEnImage(o.texte, A.objet); if (v) image(v.I, o.m, v.x, v.y, v.l, v.h, o.q.op); continue; }
		if (o.image) { const E = o.e as SVGImageElement, nb = (a: string, d: number) => { const v = parseFloat(E.getAttribute(a) || ''); return Number.isFinite(v) ? v : d; }; image(o.image, o.m, nb('x', 0), nb('y', 0), nb('width', o.image.naturalWidth || o.image.width), nb('height', o.image.naturalHeight || o.image.height), o.q.op); continue; }
		if (!o.s || o.leger) continue; const {s, m, q, f, e: E} = o, role = E ? E.getAttribute('data-trait') : null, echelle = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), b = s.boite(), guide = role === 'guide', moyen = f.uF ? moyenDegrade(e, f.uF, b) : f.cF, traits: Trait[] = []; if (dehors(m, b)) continue; const {e: P, L} = mesurer(s.cle), point = (z: number): [number, number] => { const p = P.getPointAtLength(z); return [p.x, p.y]; }; let tache: Tache | undefined;
		if (moyen && f.aF > 0.3 && role !== 'mine' && !guide) tache = {p: s.p, m, c: moyen, a: f.aF, regle: (q['fill-rule'] || 'nonzero') as CanvasFillRule, seul: role === 'lavis', b: {x: b.x, y: b.y, l: b.width, h: b.height}, clef: n++};
		const trace = f.cS && f.w && f.aS > 0.3;
		if (role !== 'lavis' && (trace || (tache && Math.max(b.width, b.height) * echelle > 9))) {
			// un gros trait (un bras, une tige, un point d'interrogation) se dessine par ses deux bords, puis se colore ; un trait fin est un coup de crayon
			const gros = trace && role !== 'mine' && !guide && f.w * echelle > 13; if (gros) { tache = {p: s.p, m, c: f.cS, a: f.aS, w: f.w, regle: 'nonzero', seul: false, b: {x: b.x - f.w / 2, y: b.y - f.w / 2, l: b.width + f.w, h: b.height + f.w}, clef: n++}; }
			traits.push({p: s.p, m, L, px: L * echelle, w: guide ? 0 : role === 'mine' ? (f.w * echelle) / 5 : 1, c: role === 'mine' && f.cS ? f.cS : trace && !gros && clarteDe(f.cS) > 0.3 && clarteDe(f.cS) < 0.86 ? f.cS : null, double: gros ? f.w : undefined, point});
		}
		if (tache || traits.length) { grandir(m, b, (f.w || 0) / 2 + 4); etapes.push({tache, traits}); }
	}
	let bord: Path2D | null = null;
	if (cadre.length === 4) {   // les bords d'une peinture au pinceau plat : sur les côtés, des coups plus ou moins longs ; en haut et en bas, une ligne qui tremble à peine
		const [x, y, l, h] = cadre, al = tirage(l + h), u = Math.min(l, h) / 900, P: [number, number][] = [], am = 34 * u;
		const ligne = (a: number, b: number, v: number) => { const n = Math.max(5, Math.round(l / (62 * u))), f = 1.5 + al() * 2, o = al() * 6.28; for (let i = 1; i < n; i++) P.push([a + ((b - a) * i) / n, v + u * (9 * Math.sin((i / n) * 6.28 * f + o) + (al() - 0.5) * 9)]); };
		const coups = (a: number, b: number, v: number, sens: number) => { const d = Math.sign(b - a); let k = a; while ((b - k) * d > 14 * u) { const e = Math.min(u * (24 + al() * 58), Math.abs(b - k)), o = sens * u * (al() < 0.3 ? 6 + al() * 24 : -al() * 20); P.push([v + o, k + d * e * 0.16], [v + o + u * (al() - 0.5) * 5, k + d * e * 0.84]); k += d * e; } };
		ligne(x, x + l, y); coups(y, y + h, x + l, 1); ligne(x + l, x, y + h); coups(y + h, y, x, -1);
		bord = new Path2D(courbe(P, true, 1)); x0 = Math.max(x0, x - am); y0 = Math.max(y0, y - am); x1 = Math.min(x1, x + l + am); y1 = Math.min(y1, y + h + am);
		// ce qui remplit tout le cadre est un grand lavis ; ce qui touche le bord y laisse son pigment en séchant
		for (const {tache: c} of etapes) if (c && !c.image && !c.w) { const C = [[c.b.x, c.b.y], [c.b.x + c.b.l, c.b.y], [c.b.x + c.b.l, c.b.y + c.b.h], [c.b.x, c.b.y + c.b.h]].map(([a, b]) => c.m.transformPoint({x: a, y: b})), X = C.map((q) => q.x), Y = C.map((q) => q.y), g = Math.min(...X), d = Math.max(...X), t = Math.min(...Y), b = Math.max(...Y); c.fond = g <= x && d >= x + l && t <= y && b >= y + h * 0.5; c.touche = g <= x || d >= x + l || t <= y || b >= y + h; }
	}

	const lu: Lu = {entier: true, cadre: bord, zone: cadre, etapes, traits: etapes.flatMap((v) => v.traits), taches: etapes.flatMap((v) => (v.tache ? [v.tache] : [])), b: [x0, y0, x1, y1], aire: Math.max(1, (x1 - x0) * (y1 - y0))}; if (attendus(A.manque) > avant) { lu.entier = false; return lu; } if (LUS.size > 200) LUS.clear(); LUS.set(cle, lu); return lu;
};

/** le bord d'une tache qui s'étale : un rond irrégulier, jamais deux fois le même */
const eau = (g: CanvasRenderingContext2D, x: number, y: number, r: number, clef: number) => { const al = tirage(clef + 3), F = [2, 3, 5, 8].map((n) => [n, al() * 6.283, (0.05 + al() * 0.09) / Math.sqrt(n / 2)]); g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.2832; let k = 1; for (const [n, f, v] of F) k += v * Math.sin(n * a + f); if (i) g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); else g.moveTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } g.closePath(); };

const FAITS = new Map<string, {c: Toile; s: number; aire: number}>(); let AIRE = 0;
/** un dessin en train de se faire : ses lignes finies (jusqu'à l'étape `a`), ses couleurs finies (jusqu'à l'étape `j`) */
const CHANTIERS = new Map<string, {s: number; lignes: Toile | null; a: number; couleurs: Toile | null; j: number}>(), TAMPONS: Toile[] = [];
/** une toile de passage, vide, d'au moins cette taille */
const tampon = (i: number, l: number, h: number) => { const c = TAMPONS[i] || (TAMPONS[i] = toile(1, 1)); if (c.width < l + 4 || c.height < h + 4) { c.width = Math.max(c.width, l + 4); c.height = Math.max(c.height, h + 4); } c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.globalAlpha = 1; c.g.globalCompositeOperation = 'source-over'; c.g.clearRect(0, 0, l + 4, h + 4); return c; };   // un peu plus large : le lissage regarde le voisin, il ne doit rien y rester
const sombre = (c: Rvb, k: number) => c.map((v, i) => (i < 3 ? v * k : v)), grandeur = (m: DOMMatrix) => Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
/** le même tracé, partout : chaque trait à la mesure de sa longueur, avec un petit lever de crayon entre deux */
const cadence = (lu: Lu, dp: number) => { const n = lu.traits.length, pause = n > 1 ? Math.min(0.06, (dp * 0.15) / n) : 0; return {pause, utile: Math.max(0.01, dp - pause * (n - 1)), somme: lu.traits.reduce((v, x) => v + x.px, 0) || 1}; };
const bout = (z: Trait, k: number): [number, number] => { const [x, y] = z.point(z.L * borne(k)), p = z.m.transformPoint({x, y}); return [p.x, p.y]; };

/** dessine le groupe `o.croquis` à son avancement, sur la toile `g` */
export const croquis = (g: CanvasRenderingContext2D, o: {croquis: SVGGElement; m: DOMMatrix; q: {op: number}}, R: number[], A: AideCroquis) => {
	const e = o.croquis, [tp, dp, tl, dl, force, ebauche = 0] = (e.getAttribute('data-croquis') || '9 1 9 1 1 0').split(' ').map(Number), a = force * o.q.op; if (!(a > 0.004) || (tp < -ARRIVE && tl < -ARRIVE && ebauche <= 0)) return;
	const cle = empreinte(e.innerHTML), lu = lire(e, cle, A); if (!lu || !lu.etapes.length) return;
	const papier = e.getAttribute('data-papier') || 'clair', clair = papier === 'clair', genre = clair ? 'lavis' : 'gouache', mine = couleurDe(e.getAttribute('data-mine') || '#33251a') || [51, 37, 26, 1], n = lu.taches.length, un = n > 1 ? dl * 0.55 : dl, ecart = n > 1 ? Math.min(0.16, (dl * 0.45) / (n - 1)) : 0;   // `dl` = le temps de toute la peinture ; `un` = celui d'une seule forme, posées l'une après l'autre
	// la caméra s'approche : le grain, les traits et la page grandissent ensemble, comme sur une vraie feuille
	const zoom = A.sol ? grandeur(A.sol.m) / A.sol.e : 1, ech = R[0] * grandeur(o.m); if (!(ech > 0.001) || !(zoom > 0.001)) return; const grain = ech / zoom, unite = (m: DOMMatrix) => 1 / (grain * grandeur(m)), gras = Math.max(2.8, (parseFloat(e.getAttribute('data-ep') || '') || 5) * Math.sqrt(grain / R[0]));
	const finT = tp >= dp || !lu.traits.length, finL = tl < 0 || !n || tl >= un + ecart * (n - 1), {pause, utile, somme} = cadence(lu, dp);
	/** les gestes, sur une toile à la taille `T` : cacher ce qui est derrière une forme, la colorer jusqu'à `k`, tracer ses traits */
	const main = (G: CanvasRenderingContext2D, T: number[]) => {
		const pose = (m: DOMMatrix) => poser(G, T, m), tapis = (z: Rvb, m: DOMMatrix, clef = 0, sorte: 'mine' | 'lavis' | 'gouache' = genre) => { const P = motif(z, sorte), u = unite(m); P.setTransform(new DOMMatrix([u, 0, 0, u, ((clef * 131) % 400) * u, ((clef * 77) % 400) * u])); return P; };
		return {
			ouvrir: () => { G.save(); G.lineCap = 'round'; G.lineJoin = 'round'; if (lu.cadre) { pose(new DOMMatrix()); G.clip(lu.cadre); } },
			fermer: () => { G.restore(); G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; },
			// ce qui est derrière ne se voit pas au travers
			cacher: ({tache: c}: Etape) => { if (!c || c.seul) return; pose(c.m); G.globalAlpha = 1; G.globalCompositeOperation = 'destination-out'; G.fillStyle = G.strokeStyle = '#000'; if (c.image) { const [x, y, l, h] = c.cadre!; G.drawImage(c.image, x, y, l, h); } else if (c.w) { G.lineWidth = c.w; G.stroke(c.p!); } else G.fill(c.p!, c.regle); G.globalCompositeOperation = 'source-over'; },
			colorer: ({tache: c}: Etape, k: number) => {
				if (!c || k <= 0) return; const v = 1 - (1 - k) * (1 - k);
				G.save(); pose(c.m); const {x, y, l, h} = c.b, u = unite(c.m), [cx, cy] = coeurDe(c); if (k < 1) { eau(G, cx, cy, Math.hypot(Math.max(cx - x, x + l - cx), Math.max(cy - y, y + h - cy)) * 1.32 * v + 2, c.clef); G.clip(); }
				if (c.image) { G.globalAlpha = c.a * (clair ? 0.94 : 1); G.drawImage(delaver(c.image, !clair), c.cadre![0], c.cadre![1], c.cadre![2], c.cadre![3]); }
				else if (c.w) { G.globalAlpha = c.a; G.strokeStyle = tapis(c.c, c.m, c.clef); G.lineWidth = c.w; G.stroke(c.p!); }
				else {
					// la première couche ; une seconde, plus dense, du côté de l'ombre ; puis le pigment qui se ramasse sur le bord en séchant
					G.globalAlpha = c.a; G.fillStyle = tapis(c.c, c.m, c.clef); G.fill(c.p!, c.regle); G.clip(c.p!, c.regle); const f = Math.min(l, h), D = tapis(sombre(c.c, clair ? 0.8 : 0.76), c.m, c.clef + 1);
					if (c.fond) { const [X, Y, L, H] = lu.zone, q = G.createLinearGradient(0, Y, 0, Y + H * 0.66), z = sombre(c.c, clair ? 0.78 : 0.62).slice(0, 3).map(Math.round); G.save(); pose(new DOMMatrix()); G.globalAlpha = 1; q.addColorStop(0, `rgba(${z},${c.a * 0.5 * v})`); q.addColorStop(1, `rgba(${z},0)`); G.fillStyle = q; G.fillRect(X - L, Y - H, 3 * L, 3 * H); G.restore(); }   // un grand lavis est chargé en haut et s'éclaircit en descendant
					else if (f / u > 40) { G.globalAlpha = c.a * (clair ? 0.4 : 0.5); G.fillStyle = D; const Q = new Path2D(); Q.rect(x - l, y - h, 3 * l, 3 * h); Q.addPath(c.p!, new DOMMatrix([1, 0, 0, 1, -f * 0.12, -f * 0.15])); G.fill(Q, 'evenodd'); }
					G.globalAlpha = c.a * 0.5 * v; G.strokeStyle = D; G.lineWidth = Math.min(11 * u, f * 0.18); G.stroke(c.p!);
					if (c.touche && lu.cadre) { const M = new DOMMatrix(); pose(M); G.strokeStyle = tapis(sombre(c.c, clair ? 0.7 : 0.6), M, c.clef + 2); G.globalAlpha = c.a * 0.24 * v; G.lineWidth = 10 * unite(M); G.stroke(lu.cadre); }
				}
				G.restore();
			},
			tracer: (quoi: {z: Trait; k: number}[]) => {
				// un trait épais se dessine par ses deux bords
				for (const {z, k} of quoi) if (k > 0 && z.double) { const u = unite(z.m), w = gras * R[0] * u; pose(z.m); G.save(); if (k < 1) G.setLineDash([z.L * k, z.L * 2 + 10]); G.globalAlpha = 0.95; G.strokeStyle = tapis(mine, z.m, 0, 'mine'); G.lineWidth = z.double + w; G.stroke(z.p); G.globalAlpha = 1; G.globalCompositeOperation = 'destination-out'; G.strokeStyle = '#000'; G.lineWidth = Math.max(0.1, z.double - w); G.stroke(z.p); G.restore(); }
				// un crayon ne passe jamais deux fois au même endroit : le trait, et à côté sa reprise, plus légère
				for (const {z, k} of quoi) if (k > 0 && !z.double && z.w) { const u = unite(z.m), w = gras * z.w * R[0] * u; pose(z.m); G.save(); if (k < 1) G.setLineDash([z.L * k, z.L * 2 + 10]); const plein = borne((gras * z.w - 7) / 8) * 0.8, C = z.c || mine; if (plein > 0) { G.strokeStyle = `rgb(${C.slice(0, 3).map(Math.round)})`; G.globalAlpha = plein; G.lineWidth = w * 0.95; G.stroke(z.p); }   // un trait large est repassé : la mine remplit le grain
					G.strokeStyle = tapis(C, z.m, 0, 'mine'); G.globalAlpha = 0.95; G.lineWidth = w; G.stroke(z.p); G.globalAlpha = 0.42; G.translate(1.3 * R[0] * u, -R[0] * u); G.lineWidth = w * 0.62; G.stroke(z.p); G.restore(); }
			},
		};
	};
	// l'ébauche : toutes les lignes à peine posées, avant le vrai tracé
	const ebaucher = (G: CanvasRenderingContext2D, T: number[]) => { G.save(); G.lineCap = 'round'; G.lineJoin = 'round'; if (lu.cadre) { poser(G, T, new DOMMatrix()); G.clip(lu.cadre); } for (const z of lu.traits) if (z.w) { const u = unite(z.m); poser(G, T, z.m); G.strokeStyle = `rgb(${mine.slice(0, 3).map(Math.round)})`; G.lineWidth = z.double || 2.4 * R[0] * u; G.stroke(z.p); if (z.double) { G.globalCompositeOperation = 'destination-out'; G.lineWidth = Math.max(0.1, z.double - 4.8 * R[0] * u); G.stroke(z.p); G.globalCompositeOperation = 'source-over'; } else { G.lineWidth = 1.7 * R[0] * u; G.translate(3 * R[0] * u, 2.4 * R[0] * u); G.stroke(z.p); } } G.restore(); };
	// une image gardée : à la taille où on la voit, par paliers (la même dans chaque fenêtre du montage), refaite seulement quand la caméra s'approche vraiment
	const taille = Math.min(2 ** (Math.ceil(Math.log2(ech / A.elan) * 6 - 0.01) / 6), Math.sqrt(6e6 / lu.aire)), mesure = (s: number) => [Math.ceil((lu.b[2] - lu.b[0]) * s + 16), Math.ceil((lu.b[3] - lu.b[1]) * s + 16), 8 - lu.b[0] * s, 8 - lu.b[1] * s];
	const garder = (c2: string, peint: (G: CanvasRenderingContext2D, T: number[]) => void) => { let F = FAITS.get(c2); if (!F || taille > F.s * 1.001 || taille < F.s * 0.5) { if (F) AIRE -= F.aire; const s = taille, [l, h, x, y] = mesure(s), c = toile(l, h); peint(c.g, [s, x, y]); F = {c, s, aire: c.width * c.height}; AIRE += F.aire; for (const [k, v] of FAITS) { if (AIRE < 30e6) break; if (k !== c2) { FAITS.delete(k); AIRE -= v.aire; } } if (lu.entier) FAITS.set(c2, F); else AIRE -= F.aire; } return F; };
	const poserGarde = (F: {c: Toile; s: number; l?: number; h?: number}, force: number) => { poser(g, R, o.m); g.globalCompositeOperation = clair ? 'multiply' : 'source-over'; g.globalAlpha = force; g.imageSmoothingQuality = 'low'; const l = F.l || F.c.width, h = F.h || F.c.height; g.drawImage(F.c, 0, 0, l, h, lu.b[0] - 8 / F.s, lu.b[1] - 8 / F.s, l / F.s, h / F.s); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
	const F = A.sol && A.sol.feuille; g.save(); if (F) { poser(g, R, A.sol!.m); g.beginPath(); g.rect(F[0], F[1], F[2], F[3]); g.clip(); }   // rien ne déborde de la feuille
	if (ebauche > 0.01) poserGarde(garder('e' + cle + mine.join(), ebaucher), a * ebauche * (papier === 'nuit' ? 0.26 : 0.22));
	// la page reparaît sous le dessin qui se colore : ce qui était déjà là ne se voit pas au travers
	if (A.sol && tl > 0 && a > 0.9 && e.hasAttribute('data-couvre')) { const P = g.createPattern(A.sol.I, 'repeat')!; lu.taches.forEach((c, i) => { const k = borne((tl - i * ecart) / un); const forme = c.bord ? c.bord.p : c.p; if (k <= 0 || !forme || c.w || c.a < 0.8) return; const M = o.m.multiply(c.m), {x, y, l, h} = c.b, [cx, cy] = coeurDe(c); g.save(); poser(g, R, M); if (k < 1) { eau(g, cx, cy, Math.hypot(Math.max(cx - x, x + l - cx), Math.max(cy - y, y + h - cy)) * 1.32 * (1 - (1 - k) * (1 - k)) + 2, c.clef); g.clip(); } const N = c.bord ? M.multiply(c.bord.m) : M; if (c.bord) poser(g, R, N); P.setTransform(N.inverse().multiply(A.sol!.m)); g.fillStyle = P; g.fill(forme, c.regle); g.restore(); }); }
	if ((tp > 0 || tl > 0) && (n || lu.traits.some((z) => z.w))) {
		const base = [cle, papier, mine.join(), gras.toFixed(1)].join('|'), E = lu.etapes;
		const nues = () => garder(base + '|nu', (G, T) => { const m = main(G, T); m.ouvrir(); for (const v of E) { m.cacher(v); m.tracer(v.traits.map((z) => ({z, k: 1}))); } m.fermer(); });   // toutes les lignes, sans couleur
		const calquer = (G: CanvasRenderingContext2D, s: number, F: {c: Toile; s: number; l?: number; h?: number}) => { const k = s / F.s, l = F.l || F.c.width, h = F.h || F.c.height; G.drawImage(F.c, 0, 0, l, h, 8 - 8 * k, 8 - 8 * k, l * k, h * k); };
		if (finT && tl < 0) poserGarde(nues(), a);
		else if (finT && finL) { const N = nues(); poserGarde(garder(base, (G, T) => { const m = main(G, T); m.ouvrir(); for (const v of E) { m.cacher(v); m.colorer(v, 1); } m.fermer(); calquer(G, T[0], N); }), a); }   // plus rien ne change : une seule image, posée d'un geste
		else {
			// les lignes et les couleurs avancent chacune sur sa toile ; ce qui est fini y reste, seul ce qui bouge est repeint
			const s = taille, [l, h, x, y] = mesure(s), T = [s, x, y]; let H = CHANTIERS.get(base); if (!H || H.s !== s || !lu.entier) { H = {s, lignes: null, a: 0, couleurs: null, j: 0}; CHANTIERS.delete(base); if (lu.entier) { if (CHANTIERS.size > 5) CHANTIERS.delete(CHANTIERS.keys().next().value!); CHANTIERS.set(base, H); } }
			const suite = (c: Toile | null, de: number, a: number, geste: (m: ReturnType<typeof main>, v: Etape) => void): Toile => { if (!c || de > a) { if (c) c.g.clearRect(0, 0, c.width, c.height); else c = toile(l, h); de = 0; } if (a > de) { const m = main(c.g, T); m.ouvrir(); for (let i = de; i < a; i++) { m.cacher(E[i]); geste(m, E[i]); } m.fermer(); } return c; };
			let N: {c: Toile; s: number; l?: number; h?: number};
			if (finT) N = nues(); else {
				let quand = 0; const Z = E.map(({traits}) => traits.map((z) => { const d = (z.px / somme) * utile, k = borne((tp - quand) / d); quand += d + pause; return {z, k}; })), fin = Z.findIndex((q) => q.some((v) => v.k < 1)), i0 = fin < 0 ? E.length : fin;
				H.lignes = suite(H.lignes, H.a, i0, (m, v) => m.tracer(v.traits.map((z) => ({z, k: 1})))); H.a = i0;
				const c = tampon(1, l, h), m = main(c.g, T); c.g.drawImage(H.lignes, 0, 0); m.ouvrir(); for (let i = i0; i < E.length; i++) { m.cacher(E[i]); m.tracer(Z[i]); } m.fermer(); N = {c, s, l, h};
			}
			const c = tampon(0, l, h);
			if (tl > 0 && n) {
				let q = 0; const K = E.map(({tache}) => (tache ? borne((tl - q++ * ecart) / un) : 1)), fin = K.findIndex((k) => k < 1), i0 = fin < 0 ? E.length : fin;
				H.couleurs = suite(H.couleurs, H.j, i0, (m, v) => m.colorer(v, 1)); H.j = i0;
				const m = main(c.g, T); c.g.drawImage(H.couleurs, 0, 0); m.ouvrir(); for (let i = i0; i < E.length; i++) { m.cacher(E[i]); m.colorer(E[i], K[i]); } m.fermer();
			}
			calquer(c.g, s, N); poserGarde({c, s, l, h}, a);
		}
		g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
	}
	g.restore();
	const outil = e.getAttribute('data-outil'); if (outil && !A.tenu.pris) tenir(g, o.m, R, A, lu, {tp, dp, tl, dl: un, ecart, outil, u: R[0] * zoom, op: o.q.op});
};

// ---------- l'outil ----------
/** le temps qu'il met à arriver, et à repartir */
const ARRIVE = 0.42, PART = 0.3;
const coeurDe = (c: Tache): [number, number] => [c.b.x + c.b.l * (0.38 + 0.24 * ((c.clef * 0.618) % 1)), c.b.y + c.b.h * 0.42];
/** un crayon, une plume ou un pinceau (de vrais objets, modélisés) : sa pointe suit le trait et se lève entre deux ; pour la couleur, le pinceau est chargé de la teinte de la forme et la balaie */
const tenir = (g: CanvasRenderingContext2D, m: DOMMatrix, R: number[], A: AideCroquis, lu: Lu, {tp, dp, tl, dl, ecart, outil, u, op}: {tp: number; dp: number; tl: number; dl: number; ecart: number; outil: string; u: number; op: number}) => {
	const pris: {nom: string; teinte: string | null; x: number; y: number; leve: number; tour: number}[] = [], {pause, utile, somme} = cadence(lu, dp), n = lu.taches.length;
	const suivre = (t: number): [number, number, number] => { let quand = 0, avant: [number, number] | null = null; for (let i = 0; i < lu.traits.length; i++) { const z = lu.traits[i], d = (z.px / somme) * utile; if (t < quand && avant) { const k = borne((t - quand + pause) / (pause || 1)), [x, y] = bout(z, 0), v = doux(k); return [avant[0] + (x - avant[0]) * v, avant[1] + (y - avant[1]) * v, Math.sin(Math.PI * k) * Math.min(0.8, (Math.hypot(x - avant[0], y - avant[1]) * grandeur(m)) / 260)]; } if (t <= quand + d || i === lu.traits.length - 1) return [...bout(z, (t - quand) / d), 0]; avant = bout(z, 1); quand += d + pause; } return [0, 0, 1]; };
	// beaucoup de petits traits : la main glisse de l'un à l'autre, elle ne saute pas
	const flou = (f: (t: number) => [number, number, number], t: number, w: number): [number, number, number] => { if (!w) return f(t); let x = 0, y = 0, z = 0; for (let i = -2; i <= 2; i++) { const p = f(t + (i * w) / 2); x += p[0] / 5; y += p[1] / 5; z += p[2] / 5; } return [x, y, z]; };
	const loin = (k: number) => k * k * (3 - 2 * k), ajouter = (nom: string, teinte: string | null, [x, y, z]: [number, number, number], dehors: number, tour: number) => { const p = m.transformPoint({x, y}); pris.push({nom, teinte, x: p.x * R[0] + R[1] + loin(dehors) * 330 * u, y: p.y * R[0] + R[2] + loin(dehors) * 520 * u, leve: Math.max(z, Math.min(1, dehors * 3)), tour}); };
	if (lu.traits.length && tp > -ARRIVE && tp < dp + PART) ajouter(outil, null, flou(suivre, borne(tp, 0, dp), lu.traits.length > 14 && tp > 0.1 && tp < dp - 0.1 ? 0.07 : 0), tp < 0 ? -tp / ARRIVE : tp > dp ? (tp - dp) / PART : 0, Math.sin(tp * 11) * 1.6);
	const duree = (dl + ecart * Math.max(0, n - 1)) * 0.66;
	if (n && tl > 0 && tl < duree + PART) {
		const balayer = (t: number): [number, number, number] => { const i = Math.min(n - 1, ecart ? Math.floor(borne(t, 0, 99) / ecart) : 0), c = lu.taches[i], k = borne((t - i * ecart) / Math.max(0.12, i === n - 1 ? duree - i * ecart : ecart)), {x, y, l, h} = c.b, p = c.m.transformPoint({x: x + l * (0.5 + 0.34 * Math.sin(k * 9.6 + c.clef)), y: y + h * (0.24 + 0.52 * k)}); return [p.x, p.y, 0]; };
		const i = Math.min(n - 1, ecart ? Math.floor(Math.min(tl, duree) / ecart) : 0), c = lu.taches[i].c; ajouter('pinceau', '#' + [0, 1, 2].map((q) => Math.round(borne(c[q], 0, 255) / 6) * 6).map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join(''), flou(balayer, Math.min(tl, duree), n > 1 ? 0.12 : 0.03), tl < 0.14 ? 1 - tl / 0.14 : tl > duree ? (tl - duree) / PART : 0, Math.sin(tl * 13) * 5);
	}
	if (!pris.length) return; A.tenu.pris = true;
	const montrer = (nom: string, teinte: string | null, x: number, y: number, tour: number, alpha: number) => { const F = PIECES[nom], I = F && A.images(staticFile(`objets/${nom}.webp`), teinte); if (!F || !I) return; const k = (100 / F.k!) * u; g.setTransform(1, 0, 0, 1, x, y); if (tour) g.rotate((tour * Math.PI) / 180); g.scale(k, k); g.globalAlpha = alpha * op; g.imageSmoothingQuality = 'medium'; g.drawImage(I, -F.o![0], -F.o![1], F.l, F.h); g.globalAlpha = 1; };
	A.fins.push(() => { for (const v of pris) { montrer(`ast-dv_${v.nom}-o`, null, v.x + v.leve * 46 * u, v.y + v.leve * 10 * u, 0, 0.92 - 0.42 * v.leve); montrer(`ast-dv_${v.nom}`, v.teinte, v.x + v.leve * 6 * u, v.y - v.leve * 30 * u, v.tour, 1); } });
};
