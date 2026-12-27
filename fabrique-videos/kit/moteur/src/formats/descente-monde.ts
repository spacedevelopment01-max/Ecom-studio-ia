// 3.34 : les huit parcours de la grande descente (descente.tsx). Chacun est un vrai jouet vu d'en haut : un plateau, ses deux bords, des obstacles en vraie
// matière (atelier3d/pistes.py et pistes_sols.py : objets/bureau-piste_… et decor-piste_…). La lumière vient d'en haut à gauche et ne bouge jamais ; tout ce qui
// a de la hauteur s'écarte du centre de l'image, comme sous une vraie caméra. Une ombre assombrit, rien ne brille autour des choses : jamais de lueur.
import {bague, couleur, ecran, peindreAnneau, peindreTige, type Bague, type Ecran, type Genre} from './peintre';
import {borne, hasard, toile} from './physique';
import {imageDe} from '../relief';

export type C2 = CanvasRenderingContext2D;
type Dessin = (g: C2, L: number, H: number) => void;
/** une tige avant d'être posée : sa matière déroulée, son épaisseur d'un bout à l'autre, sa longueur (bouts ronds compris) */
export type Tige = {B: Bague; prof: Float32Array; long: number; gros: number};
export type Monde = {
	sombre: number;                       // la force des ombres sur ce sol
	numero: string;                       // le grand numéro peint au sol
	tige: (long: number, r: number, k: number, G: (n: number) => number) => {genre: Genre; prof: (u: number) => number; dessin: Dessin; relief?: Dessin; teinte?: [number, number, number]};
	flancs: [string, string];             // l'intérieur des deux bords : le gauche est à l'ombre, le droit à la lumière
	tranche: string; socle: string;       // le côté du plancher, celui du sol de l'arrivée
	tapis: [string, string];              // le tapis roulant : le caoutchouc, ses flèches
	raies: [string, string];              // les barrières et les portes qui coulissent
	danger: string; vif: string;
	lettre: string; fort: string;         // ce qui est écrit sur la plaque de ce monde
	corde: [string, string, 'corde' | 'chaine'];
	trace: {sorte: 'crayon' | 'sillon'; clair: string; fonce: string; large: number};
	miettes: string[]; faces: number;     // les éclats d'un choc ; combien de fois la boule à pointes se ressemble en un tour
};
const TAU = Math.PI * 2;
export const H_TUILE = 1440, FOCALE = 1800, HAUT_CAM = 905, HAUT_MUR = 46;
const mele = (a: string, b: string, k: number) => { const x = couleur(a), y = couleur(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
export {mele};
const bande = (g: C2, c: string, x: number, y: number, l: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, l, h); };
/** un bout rond ; un bout coupé net, à peine adouci */
const rondi = (u: number, long: number, r: number) => { const d = Math.min(u, long - u); return d < r ? Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : r; };
const coupe = (u: number, long: number, r: number) => { const d = Math.min(u, long - u); return d < 3 ? r - 3 + Math.sqrt(Math.max(0, 9 - (3 - d) ** 2)) : r; };
const penchees = (g: C2, L: number, H: number, pas: number, large: number, pente: number, c: string, x0 = 0, x1 = L) => { g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, H); g.clip(); g.fillStyle = c; for (let x = -pente - pas; x < L + pas; x += pas) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + large, H); g.lineTo(x + large + pente, 0); g.lineTo(x + pente, 0); g.fill(); } g.restore(); };
const CRAYONS = ['#2f6fd6', '#e2463c', '#2f9e5b', '#f0a81f', '#7a4fd0', '#ee7f33'];

export const MONDES: Record<string, Monde> = {
	cahier: {sombre: 0.34, numero: 'rgba(58,92,196,.15)', flancs: ['#a97b45', '#efd0a0'], tranche: '#a5753f', socle: '#b9646e', tapis: ['#3b4252', '#ffd23f'], raies: ['#d8343b', '#fff8ee'], danger: '#d8343b', vif: '#2f6fd6', lettre: '#2c56b8', fort: '#d8343b', corde: ['#d8343b', '#fff6ea', 'corde'], trace: {sorte: 'crayon', clair: '', fonce: '', large: 10}, miettes: ['#f0929b', '#6f86b8', '#e9c48e', '#f7f3ea'], faces: 8,
		// un crayon de couleur : sa gomme, sa bague dorée, six pans, le bois taillé et la mine
		tige: (long, r, k) => { const c = CRAYONS[k % CRAYONS.length], p = long - 36; return {genre: 'glacee', prof: (u) => (u < 16 ? Math.min(r * 0.92, rondi(u, 99, r * 0.92)) : u < 38 ? r * (0.97 + 0.04 * Math.sin(u * 1.6)) : u < p ? r : Math.max(1.4, r * (long - u) / 36)),
			dessin: (g, L, H) => { bande(g, c, 0, 0, L, H); bande(g, 'rgba(255,255,255,.16)', 38, H * 0.30, L, H * 0.34); bande(g, 'rgba(0,0,0,.14)', 38, H * 0.70, L, H * 0.30); bande(g, 'rgba(0,0,0,.20)', 38, H * 0.29, L, 1.1); bande(g, 'rgba(0,0,0,.24)', 38, H * 0.70, L, 1.1); bande(g, '#f0808c', 0, 0, 16, H); bande(g, '#dba53a', 16, 0, 22, H); for (let x = 18; x < 37; x += 4.6) bande(g, 'rgba(96,58,6,.55)', x, 0, 1.6, H);
				g.fillStyle = '#efcb96'; g.beginPath(); g.moveTo(L, 0); g.lineTo(p + 6, 0); for (let i = 0; i < 3; i++) g.quadraticCurveTo(p - 9, H * (i + 0.5) / 3, p + 6, H * (i + 1) / 3); g.lineTo(L, H); g.fill(); bande(g, k % 2 ? c : '#33343c', L - 11, 0, 11, H); }}; }},
	neon: {sombre: 0.52, numero: 'rgba(210,200,255,.13)', flancs: ['#6f7690', '#d5dbe8'], tranche: '#5e6478', socle: '#4b4f60', tapis: ['#17131f', '#ff4f8f'], raies: ['#ff4f8f', '#fff6fa'], danger: '#ff3d6e', vif: '#ffc21f', lettre: '#ffd23f', fort: '#ff5f9a', corde: ['#c3c9d8', '#5b6076', 'chaine'], trace: {sorte: 'crayon', clair: '', fonce: '', large: 7}, miettes: ['#ffffff', '#ff4f8f', '#ffc21f', '#35c3d6'], faces: 9,
		// une tige de flipper : du chrome, un anneau de caoutchouc à chaque bout
		tige: (long, r, k) => { const c = ['#ffc21f', '#ff4f8f', '#35c3d6'][k % 3]; return {genre: 'metal', prof: (u) => { const d = Math.min(u, long - u); return d < 18 ? rondi(d, 99, r + 1.5) : d < 21 ? r - 2 : r; }, dessin: (g, L, H) => { bande(g, '#f3f5fb', 0, 0, L, H); for (const x of [0, L - 19]) bande(g, c, x, 0, 19, H); }}; }},
	glace: {sombre: 0.30, numero: 'rgba(18,92,156,.14)', flancs: ['#6cb0db', '#dcf1fc'], tranche: '#5fa9d8', socle: '#8fc3e4', tapis: ['#2f5f86', '#ffffff'], raies: ['#e5322d', '#ffffff'], danger: '#e5322d', vif: '#1673b8', lettre: '#1c6fb2', fort: '#e5322d', corde: ['#f0e4cc', '#c9b48e', 'corde'], trace: {sorte: 'sillon', clair: 'rgba(255,255,255,.95)', fonce: 'rgba(44,118,172,.50)', large: 8}, miettes: ['#ffffff', '#d7eefc', '#a9d8f5'], faces: 8,
		// un long glaçon : on voit au travers, il est fêlé et plein de bulles
		tige: (long, r, k, G) => ({genre: 'glace', teinte: [92, 178, 236], prof: (u) => rondi(u, long, r + 1) * (1 + 0.05 * Math.sin(u * 0.043 + k) + 0.028 * Math.sin(u * 0.117 + 2.1 * k) + 0.014 * Math.sin(u * 0.31 + 3.3 * k) * Math.sin(u * 0.021 + k)), dessin: (g, L, H) => { g.lineCap = 'round'; for (let i = 0; i < L / 26; i++) { let x = G(i) * L, y = G(i + 90) * H; g.strokeStyle = `rgba(250,254,255,${0.35 + 0.4 * G(i + 40)})`; g.lineWidth = 0.9 + G(i + 7) * 1.4; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) g.lineTo((x += (G(i * 5 + j) - 0.4) * 26), (y += (G(i * 7 + j) - 0.5) * H * 0.7)); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < L / 14; i++) { g.beginPath(); g.arc(G(i + 200) * L, G(i + 300) * H, 0.7 + 1.5 * G(i + 400), 0, TAU); g.fill(); } }})},
	lave: {sombre: 0.56, numero: 'rgba(255,214,170,.13)', flancs: ['#46382f', '#a8927f'], tranche: '#8f7a60', socle: '#54463d', tapis: ['#2a2322', '#ffb347'], raies: ['#c62f0c', '#f3e2c0'], danger: '#ff4a1f', vif: '#f0a93a', lettre: '#f6dfb0', fort: '#ff9a3a', corde: ['#d9a04c', '#6d4414', 'chaine'], trace: {sorte: 'sillon', clair: 'rgba(214,190,168,.30)', fonce: 'rgba(14,6,4,.42)', large: 9}, miettes: ['#8a7466', '#5d4c46', '#cdb596', '#d99a3e'], faces: 9,
		// une barre de bronze, ses bagues gravées
		tige: (long, r) => { const A = [15, 22, long - 22, long - 15, ...(long > 200 ? [long / 2 - 6, long / 2 + 6] : [])]; return {genre: 'metal', prof: (u) => rondi(u, long, r) + A.reduce((s, x) => s + 1.9 * Math.exp(-(((u - x) / 1.9) ** 2)), 0), dessin: (g, L, H) => { bande(g, '#e8b566', 0, 0, L, H); for (const x of A) { bande(g, '#f6d28e', x - 2, 0, 4, H); bande(g, 'rgba(70,34,4,.6)', x + 2, 0, 1.6, H); bande(g, 'rgba(70,34,4,.6)', x - 3.6, 0, 1.6, H); } for (let i = 0; i < L / 30; i++) bande(g, 'rgba(90,50,10,.16)', hasard(i * 7) * L, hasard(i * 3) * H, 20 + 40 * hasard(i), 1); }}; }},
	jungle: {sombre: 0.50, numero: 'rgba(255,246,206,.15)', flancs: ['#66721f', '#d0dc70'], tranche: '#6e4f30', socle: '#4a3524', tapis: ['#3a2c1e', '#ffd23f'], raies: ['#d92a1f', '#fff3d6'], danger: '#e8402a', vif: '#ffd23f', lettre: '#fff6df', fort: '#ffd23f', corde: ['#d3b078', '#8d6b3a', 'corde'], trace: {sorte: 'sillon', clair: 'rgba(168,128,88,.45)', fonce: 'rgba(22,12,4,.45)', large: 11}, miettes: ['#6a9539', '#8a5f34', '#ecc793', '#a5692c'], faces: 9,
		// un bambou : ses nœuds, ses veines
		tige: (long, r, k, G) => { const N: number[] = []; for (let x = 34 + 30 * G(k + 2); x < long - 20; x += 66 + 22 * G(x)) N.push(x); return {genre: 'glacee', prof: (u) => coupe(u, long, r * 0.95) + N.reduce((s, x) => s + r * 0.13 * Math.exp(-(((u - x) / 3) ** 2)), 0), dessin: (g, L, H) => { bande(g, '#b4bf4c', 0, 0, L, H); for (let i = 0; i < 46; i++) bande(g, i % 2 ? 'rgba(96,112,24,.20)' : 'rgba(240,240,150,.20)', G(i) * L, G(i + 60) * H, 40 + 90 * G(i + 9), 1.3); for (const x of N) { bande(g, '#d9df8d', x - 4, 0, 5, H); bande(g, '#6e7a24', x + 1, 0, 2.4, H); bande(g, 'rgba(90,104,24,.28)', x + 3, 0, 9, H); } for (const x of [0, L - 4]) bande(g, '#efe6b4', x, 0, 4, H); }}; }},
	bonbon: {sombre: 0.28, numero: 'rgba(255,255,255,.50)', flancs: ['#cf6f80', '#ffe3e6'], tranche: '#4b2510', socle: '#b07b3c', tapis: ['#5a2f1a', '#ffffff'], raies: ['#8f5fe0', '#ffffff'], danger: '#e5313a', vif: '#e8447f', lettre: '#7a4427', fort: '#e8306a', corde: ['#ff8db4', '#e8447f', 'corde'], trace: {sorte: 'sillon', clair: 'rgba(255,238,244,.95)', fonce: 'rgba(204,76,122,.42)', large: 11}, miettes: ['#ffffff', '#ffd64f', '#62c8f2', '#9a6fe8', '#74d19a', '#ff6f9d'], faces: 9,
		// un sucre d'orge
		tige: (long, r, k) => { const c = ['#e42c3a', '#26a269', '#ee4f95', '#e42c3a'][k % 4]; return {genre: 'sucre', prof: (u) => rondi(u, long, r), dessin: (g, L, H) => { bande(g, '#fffaf4', 0, 0, L, H); penchees(g, L, H, 34, 13, 26, c); g.globalAlpha = 0.55; penchees(g, L, H, 34, 2.4, 26, c, 0, L); g.globalAlpha = 1; }}; }},
	espace: {sombre: 0.32, numero: 'rgba(43,51,80,.13)', flancs: ['#8b94a6', '#fbfcfe'], tranche: '#7c879b', socle: '#8f98aa', tapis: ['#2b3350', '#ffb347'], raies: ['#f07a22', '#ffffff'], danger: '#e5432f', vif: '#f07a22', lettre: '#2b3350', fort: '#e5531f', corde: ['#dfe3ea', '#8b94a6', 'corde'], trace: {sorte: 'sillon', clair: 'rgba(255,255,255,.0)', fonce: 'rgba(38,44,66,.26)', large: 12}, miettes: ['#dfe3ea', '#f07a22', '#59637c', '#aab2c2'], faces: 9,
		// un tube de la station, ses bandes orange, ses raccords
		tige: (long, r) => ({genre: 'glacee', prof: (u) => { const d = Math.min(u, long - u); return d < 11 ? rondi(d, 99, r) : d < 15 ? r * 1.08 : r * 0.96; }, dessin: (g, L, H) => { bande(g, '#f3f5f9', 0, 0, L, H); for (const s of [0, 1]) { const x = (d: number, l: number) => (s ? L - d - l : d); bande(g, '#8d97a9', x(0, 11), 0, 11, H); bande(g, '#2b3350', x(11, 4), 0, 4, H); bande(g, '#f07a22', x(26, 20), 0, 20, H); bande(g, '#2b3350', x(50, 2.4), 0, 2.4, H); } for (let x = 92; x < L - 80; x += 60) bande(g, 'rgba(90,100,124,.45)', x, 0, 1.4, H); }})},
	chantier: {sombre: 0.36, numero: 'rgba(64,54,40,.16)', flancs: ['#a06d08', '#ffd968'], tranche: '#8a6234', socle: '#4d525a', tapis: ['#2b2927', '#ffc71f'], raies: ['#e5322d', '#ffffff'], danger: '#e5322d', vif: '#f4601c', lettre: '#201c19', fort: '#c8310c', corde: ['#c3c8cf', '#686d76', 'chaine'], trace: {sorte: 'crayon', clair: '', fonce: '', large: 11}, miettes: ['#b9b3a4', '#8f897c', '#a94b33', '#ffc71f'], faces: 9,
		// un tube d'échafaudage peint, ses bouts rayés
		tige: (long, r) => ({genre: 'glacee', prof: (u) => coupe(u, long, r), dessin: (g, L, H) => { bande(g, '#f6bb1e', 0, 0, L, H); for (const [a, b] of [[0, 58], [L - 58, L]]) penchees(g, L, H, 24, 11, 14, '#232020', a, b); for (let i = 0; i < L / 60; i++) bande(g, 'rgba(120,70,0,.22)', hasard(i * 5) * L, hasard(i * 9) * H, 5 + 12 * hasard(i * 2), 1.6); }})},
};

/* ---------- la caméra ---------- */
export type Vue = {cx: number; cy: number; z: number; sx: number; sy: number};
/** où tombe sur l'image un point du parcours posé à la hauteur `h`, et à quelle échelle */
export type Oeil = (x: number, y: number, h?: number) => [number, number, number];
export const oeilDe = (v: Vue): Oeil => (x, y, h = 0) => { const k = v.z / (1 - (h * v.z) / FOCALE); return [540 + v.sx + (x - v.cx) * k, HAUT_CAM + v.sy + (y - v.cy) * k, k]; };

/* ---------- l'établi : de petits écrans réutilisés d'une image à l'autre ---------- */
const ETABLI: {E: Ecran; c: HTMLCanvasElement; g: C2}[] = []; let prise = 0;
export const ranger = () => { prise = 0; };
/** peint une petite chose point par point sur du vide, et rend la toile où elle est (en haut à gauche) */
export const peint = (l: number, h: number, f: (E: Ecran) => void): HTMLCanvasElement => { const i = prise++; let p = ETABLI[i]; if (!p || p.E.l < l || p.E.h < h) { const L = Math.max(l, p ? p.E.l : 0), H = Math.max(h, p ? p.E.h : 0), c = toile(L, H); p = ETABLI[i] = {E: ecran(L, H), c, g: c.getContext('2d')!}; } else p.E.px.fill(0); f(p.E); p.g.putImageData(p.E.im, 0, 0); return p.c; };

/* ---------- les tiges ---------- */
const TIGES = new Map<string, Tige>(), POSEES = new Map<string, {c: HTMLCanvasElement; ox: number; oy: number; res: number}>();
const garder = <T,>(M: Map<string, T>, k: string, v: T, max = 160) => { if (M.size >= max) M.delete(M.keys().next().value as string); M.set(k, v); return v; };
/** une tige de ce monde, longue de `L` entre ses deux centres (les bouts dépassent de `r`) */
export const tigeDe = (nom: string, L: number, r: number, k = 0): Tige => {
	const cle = [nom, Math.round(L), r, k].join('|'), deja = TIGES.get(cle); if (deja) return deja; const long = L + 2 * r, q = (MONDES[nom] || MONDES.cahier).tige(long, r, k, (n) => hasard(n * 1.7 + k * 31 + 3));
	const prof = Float32Array.from({length: Math.ceil(long * 2) + 1}, (_, i) => Math.max(0.6, q.prof(i / 2))); return garder(TIGES, cle, {B: bague(long, Math.PI * r, 1.5, q.genre, q.dessin, q.relief, q.teinte), prof, long, gros: Math.max(...prof)});
};
/** une tige rayée : la barrière, la porte qui coulisse */
export const tigeRayee = (L: number, r: number, c: [string, string], pas = 58): Tige => { const cle = ['raies', L, r, ...c, pas].join('|'), deja = TIGES.get(cle); if (deja) return deja; const prof = Float32Array.from({length: Math.ceil(L * 2) + 1}, (_, i) => Math.max(0.6, L - i / 2 < r ? Math.sqrt(Math.max(0, r * r - (r - L + i / 2) ** 2)) : r)); return garder(TIGES, cle, {B: bague(L, Math.PI * r, 1.5, 'glacee', (g, l, H) => { bande(g, c[1], 0, 0, l, H); penchees(g, l, H, pas, pas / 2, 22, c[0]); }), prof, long: L, gros: r}); };
/** pose une tige qui bouge : elle est repeinte à chaque image, la lumière reste à sa place */
export const tigeVive = (g: C2, T: Tige, X0: number, Y0: number, X1: number, Y1: number, r: number, K: number) => {
	const a = Math.atan2(Y1 - Y0, X1 - X0), ca = Math.cos(a), sa = Math.sin(a), e = Math.hypot(X1 - X0, Y1 - Y0) / Math.max(1, T.long - 2 * r) || K, G = T.gros * e + 3, ax = X0 - ca * r * e, ay = Y0 - sa * r * e, bx = X1 + ca * r * e, by = Y1 + sa * r * e, x = Math.floor(Math.min(ax, bx) - G), y = Math.floor(Math.min(ay, by) - G), l = Math.ceil(Math.max(ax, bx) + G) - x, h = Math.ceil(Math.max(ay, by) + G) - y;
	if (l > 2400 || h > 2400) return; g.drawImage(peint(l, h, (E) => peindreTige(E, T.B, ax - x, ay - y, a, T.long * e, T.prof, T.gros * e, 0, e)), 0, 0, l, h, x, y, l, h);
};
/** pose une tige immobile : peinte une fois, puis seulement déplacée */
export const tigeFixe = (g: C2, o: Oeil, nom: string, x1: number, y1: number, x2: number, y2: number, r: number, k: number, net: number) => {
	if (Math.abs(x1 - 540) < Math.abs(x2 - 540) || (x1 === x2 && y1 > y2)) [x1, y1, x2, y2] = [x2, y2, x1, y1];   // la pointe (d'un crayon) vers le milieu du couloir
	const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1), cle = [nom, Math.round(L), r, k, a.toFixed(4), net].join('|'); let S = POSEES.get(cle);
	if (!S) { const T = tigeDe(nom, L, r, k), G = T.gros * net + 3, l = Math.ceil((Math.abs(Math.cos(a)) * T.long + 2) * net + 2 * G), h = Math.ceil((Math.abs(Math.sin(a)) * T.long + 2) * net + 2 * G), E = ecran(l, h), c = toile(l, h); peindreTige(E, T.B, l / 2 - (Math.cos(a) * T.long * net) / 2, h / 2 - (Math.sin(a) * T.long * net) / 2, a, T.long * net, T.prof, T.gros * net, 0, net); c.getContext('2d')!.putImageData(E.im, 0, 0); S = garder(POSEES, cle, {c, ox: l / 2, oy: h / 2, res: net}, 90); }
	const [X, Y, K] = o((x1 + x2) / 2, (y1 + y2) / 2, r + 8), e = K / S.res; g.drawImage(S.c, X - S.ox * e, Y - S.oy * e, S.c.width * e, S.c.height * e);
};

/* ---------- la planche des objets ---------- */
/** où est chaque objet sur l'image decor-piste_… (en points : son milieu, sa largeur, sa hauteur) ; les mêmes places que dans atelier3d/pistes.py */
export const PLACES = {plancher: [440, 36, 848, 66], socle: [440, 118, 880, 82], picG: [136, 245, 272, 150], picD: [424, 245, 272, 150], plaque: [725, 245, 290, 150], champignon: [725, 395, 106, 106], plot: [830, 380, 60, 60], moyeu: [830, 490, 66, 66], lampe: [725, 505, 64, 64]} as Record<string, [number, number, number, number]>;
export const planche = (nom: string) => `objets/decor-piste_${nom}.webp`, bordsDe = (nom: string) => `objets/decor-piste_${nom}_murs.webp`, solDe = (nom: string) => `objets/bureau-piste_${nom}.webp`, dehorsDe = (nom: string) => `objets/bureau-piste_${nom}_dehors.webp`;
const RES = 1.5;
/** pose un objet de la planche, son milieu en (X, Y), à l'échelle K */
export const objet = (g: C2, nom: string, quoi: string, X: number, Y: number, K: number, tourne = 0) => { const im = imageDe(planche(nom)), P = PLACES[quoi]; if (!im || !P) return; const [x, y, l, h] = P; if (tourne) { g.save(); g.translate(X, Y); g.rotate(tourne); X = Y = 0; } g.drawImage(im, (x - l / 2) * RES, (y - h / 2) * RES, l * RES, h * RES, X - (l * K) / 2, Y - (h * K) / 2, l * K, h * K); if (tourne) g.restore(); };
export const mine = (g: C2, nom: string, X: number, Y: number, K: number, a: number) => { const im = imageDe(planche(nom)); if (!im) return; const n = MONDES[nom].faces, q = ((((a * n) / TAU) % 1) + 1) % 1, k = Math.floor(q * 12) % 12; g.drawImage(im, (110 * (k % 6)) * RES, (340 + 110 * Math.floor(k / 6)) * RES, 110 * RES, 110 * RES, X - 55 * K, Y - 55 * K, 110 * K, 110 * K); };
const EXTRAITS = new Map<string, HTMLCanvasElement>();
/** un objet de la planche, seul sur sa toile (la plaque, pour l'étirer) */
export const extrait = (nom: string, quoi: string): HTMLCanvasElement | null => { const cle = nom + quoi, deja = EXTRAITS.get(cle), im = imageDe(planche(nom)); if (deja || !im) return deja || null; const [x, y, l, h] = PLACES[quoi], c = toile(l * RES, h * RES); c.getContext('2d')!.drawImage(im, (x - l / 2) * RES, (y - h / 2) * RES, l * RES, h * RES, 0, 0, l * RES, h * RES); EXTRAITS.set(cle, c); return c; };

/* ---------- le plateau ---------- */
const BLOC = 480, SOLS = new Map<string, HTMLCanvasElement>();
export type Parcours = {cle: string; nom: string; pieces: any[]; arrivee: number; G: number; D: number; police: string; parties: any[]};
/** les ombres portées des obstacles immobiles : le même contour, glissé vers le bas à droite à mesure qu'il monte */
const ombres = (g: C2, P: Parcours, y0: number, y1: number) => {
	const glisse = (h: number, un: (dx: number, dy: number) => void) => { const n = Math.max(2, Math.ceil(h / 9)); for (let i = 0; i <= n; i++) un((0.42 * h * i) / n, (0.55 * h * i) / n); };
	g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round'; g.fillRect(P.G - 24, y0 - 40, 34 + 21, y1 - y0 + 80);
	for (const p of P.pieces) {
		if (p.type === 'barre' && Math.max(p.y1, p.y2) > y0 - 60 && Math.min(p.y1, p.y2) < y1 + 40) glisse(2 * p.r + 8, (dx, dy) => { g.lineWidth = 2 * p.r; g.beginPath(); g.moveTo(p.x1 + dx, p.y1 + dy); g.lineTo(p.x2 + dx, p.y2 + dy); g.stroke(); });
		else if (p.type === 'rond' && p.y > y0 - 120 && p.y < y1 + 80) glisse(p.sorte === 'mine' ? p.r : p.r * 1.1, (dx, dy) => { g.beginPath(); g.arc(p.x + dx, p.y + dy, p.sorte === 'mine' ? p.r * 1.1 : p.r, 0, TAU); g.fill(); });
		else if (p.type === 'pic' && p.y > y0 - 160 && p.y < y1 + 120) glisse(P.nom === 'cahier' ? 22 : 40, (dx, dy) => { g.beginPath(); g.moveTo(p.x, p.y - p.h * 0.92 + dy); g.lineTo(p.x + p.l + dx * (p.l > 0 ? 1 : 0.6), p.y + dy * 0.6); g.lineTo(p.x, p.y + p.h * 0.92 + dy); if (P.nom === 'cahier') { const s = Math.sign(p.l), k = Math.abs(p.l) / 240; g.moveTo(p.x + s * 26 * k + dx, p.y - 34 + dy); g.lineTo(p.x + s * 26 * k + dx, p.y + 34 + dy); g.lineTo(p.x + s * 148 * k + dx, p.y + dy); g.closePath(); } g.fill('evenodd'); });
	}
};
export const damier = (g: C2, x: number, y: number, l: number, h: number, pas: number, a: string, b: string) => { g.fillStyle = a; g.fillRect(x, y, l, h); g.fillStyle = b; for (let i = 0; i * pas < l; i++) for (let j = 0; j * pas < h; j++) if ((i + j) % 2) g.fillRect(x + i * pas, y + j * pas, Math.min(pas, l - i * pas), Math.min(pas, h - j * pas)); };
/** un morceau du sol, peint une seule fois : la matière, le numéro de l'obstacle, la ligne d'arrivée, les ombres */
const sol = (P: Parcours, i: number, res: number): HTMLCanvasElement => {
	const cle = [P.cle, i, res].join('|'), deja = SOLS.get(cle); if (deja) return deja; const m = MONDES[P.nom], c = toile(860 * res, BLOC * res), g = c.getContext('2d', {alpha: false})!, y0 = i * BLOC, im = imageDe(solDe(P.nom))!; g.scale(res, res); g.imageSmoothingQuality = 'high';
	for (let n = Math.floor(y0 / H_TUILE); n * H_TUILE < y0 + BLOC; n++) g.drawImage(im, 0, n * H_TUILE - y0, 860, H_TUILE);
	g.translate(-110, -y0); g.textAlign = 'center'; g.textBaseline = 'middle';
	P.parties.forEach((p, k) => { if (p.y + 330 < y0 - 330 || p.y + 330 > y0 + BLOC + 330) return; g.font = `400 430px ${P.police}`; g.fillStyle = m.numero; g.fillText(String(k + 1), 540, p.y + 330); });
	if (P.arrivee - 60 < y0 + BLOC && P.arrivee + 200 > y0) { damier(g, 140, P.arrivee - 24, 800, 64, 32, '#fdfbf6', '#1b181d'); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(140, P.arrivee + 40, 800, 2); g.font = `400 92px ${P.police}`; g.fillStyle = m.numero.replace(/[\d.]+\)$/, '.62)'); (g as unknown as {letterSpacing: string}).letterSpacing = '10px'; g.fillText('ARRIVÉE', 545, P.arrivee + 118); }
	const o = toile(430, BLOC / 2), h = o.getContext('2d')!; h.scale(0.5, 0.5); h.translate(-110, -y0); ombres(h, P, y0, y0 + BLOC); g.globalAlpha = m.sombre; g.filter = `blur(${(3.2 * res).toFixed(1)}px)`; g.drawImage(o, 110, y0, 860, BLOC); g.filter = 'none'; g.globalAlpha = 1;
	if (SOLS.size > 44) SOLS.delete(SOLS.keys().next().value as string); SOLS.set(cle, c); return c;
};
/** le sol, ce qu'il y a autour (plus bas : il défile moins vite), et l'ombre du plateau dessus */
export const poserSol = (g: C2, P: Parcours, v: Vue, bout: number) => {
	const o = oeilDe(v), [xg, , K] = o(110, 0), [xd] = o(970, 0), fin = o(0, bout + 40)[1], im = imageDe(dehorsDe(P.nom))!, Z = -150, [ou, , kd] = o(-160, 0, Z), ox = Math.min(0, Math.max(1080 - 1400 * kd, ou)), H = H_TUILE * kd, y0 = o(0, 0, Z)[1], cotes: [number, number, number, number][] = [[0, 0, Math.max(0, xg + 2), 1920], [Math.min(1080, xd - 2), 0, 1080 - Math.min(1080, xd - 2), 1920]]; if (fin < 1920) cotes.push([Math.max(0, xg), fin, Math.min(1080, xd) - Math.max(0, xg), 1920 - fin]);
	for (const [x, y, l, h] of cotes) { if (l < 1 || h < 1) continue; for (let n = Math.floor((y - y0) / H); y0 + n * H < y + h; n++) { const Y = y0 + n * H, a = Math.max(y, Y), b = Math.min(y + h, Y + H); if (b > a) g.drawImage(im, (x - ox) / kd, (a - Y) / kd, l / kd, (b - a) / kd, x, a, l, b - a); } }
	const bord = (x0: number, y0_: number, x1: number, y1: number, x: number, y: number, l: number, h: number) => { if (l < 1 || h < 1) return; const q = g.createLinearGradient(x0, y0_, x1, y1); q.addColorStop(0, 'rgba(8,4,10,.62)'); q.addColorStop(0.55, 'rgba(8,4,10,.30)'); q.addColorStop(1, 'rgba(8,4,10,0)'); g.fillStyle = q; g.fillRect(x, y, l, h); };
	const cd = xd + 6 * K, cb = fin + 24 * K; bord(cd, 0, cd + 70 * K, 0, xd, 0, 78 * K, Math.min(1920, cb)); if (fin < 1920) { const xb = Math.max(0, xg + 40 * K); bord(0, cb, 0, cb + 96 * K, xb, fin, cd - xb, 122 * K); g.save(); g.translate(cd, cb); g.scale(70 * K, 96 * K); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(8,4,10,.62)'); q.addColorStop(0.55, 'rgba(8,4,10,.30)'); q.addColorStop(1, 'rgba(8,4,10,0)'); g.fillStyle = q; g.fillRect(0, 0, 1, 1); g.restore(); }
	const res = v.z > 1.001 ? 1.25 : 1, a = Math.floor((v.cy - (HAUT_CAM + 30) / v.z) / BLOC), b = Math.floor(Math.min(bout + 40, v.cy + (1950 - HAUT_CAM) / v.z) / BLOC);
	g.save(); if (fin < 1920) { g.beginPath(); g.rect(0, 0, 1080, fin); g.clip(); } for (let i = a; i <= b; i++) { const Y = o(0, i * BLOC)[1]; if (v.z === 1) g.drawImage(sol(P, i, 1), Math.round(xg), Math.round(Y)); else g.drawImage(sol(P, i, res), xg, Y, 860 * K, BLOC * K + 0.6); } g.restore();
};
/** les deux bords : leur face intérieure (à gauche à l'ombre, à droite à la lumière), puis leur dessus, plus près de nous */
export const poserBords = (g: C2, P: Parcours, v: Vue, bout: number) => {
	const m = MONDES[P.nom], o = oeilDe(v), im = imageDe(bordsDe(P.nom))!, haut = -60, bas = Math.min(1980, o(0, bout)[1]);
	for (const s of [0, 1]) { const x = s ? 940 : 140, xb = o(x, 0)[0], xh = o(x, 0, HAUT_MUR)[0]; if (s ? xh > xb : xh < xb) { g.fillStyle = m.flancs[s]; g.fillRect(Math.min(xb, xh) - 1, haut, Math.abs(xb - xh) + 1, bas - haut); g.fillStyle = 'rgba(10,4,8,.30)'; g.fillRect(s ? xb : xb - 3 * v.z, haut, 3 * v.z, bas - haut); }
		const [X, Y0, K] = o(s ? 959 : 121, 0, HAUT_MUR), H = H_TUILE * K, fin = Math.min(1980, o(0, bout, HAUT_MUR)[1]), src = (s ? 98 : 18) * 1.25; for (let n = Math.floor((haut - Y0) / H); Y0 + n * H < fin; n++) { const Y = Y0 + n * H, a = Math.max(haut, Y), b = Math.min(fin, Y + H); if (b > a) g.drawImage(im, src, ((a - Y) / K) * 1.25, 44 * 1.25, ((b - a) / K) * 1.25, X - 22 * K, a, 44 * K, b - a); } }
};

/* ---------- les bouches de tuyau (on y entre, on ressort de l'autre côté) ---------- */
export const TEINTES = ['#1fa7e0', '#f28a1c', '#9a55e0'];
const TUYAUX = new Map<string, HTMLCanvasElement>();
export const tuyau = (g: C2, o: Oeil, x: number, y: number, r: number, teinte: number, gonfle: number) => {
	const c = TEINTES[teinte % 3], R = r * (1 + gonfle), [xs, ys, ks] = o(x, y, 0); g.save(); g.beginPath(); g.arc(xs, ys, R * 0.86 * ks, 0, TAU); g.clip(); for (let i = 0; i <= 7; i++) { const [X, Y, K] = o(x, y, -i * 34), k = i / 7; g.fillStyle = i === 7 ? '#07050b' : mele(mele2(c), '#0b0810', 0.30 + 0.62 * k); g.beginPath(); g.arc(X, Y, R * (i ? 0.84 : 0.88) * K, 0, TAU); g.fill(); } g.restore();
	let S = TUYAUX.get(c); if (!S) { const n = 240, E = ecran(n, n), B = bague(TAU * 96, Math.PI * 18, 1, 'glacee', (q, L, H) => { bande(q, c, 0, 0, L, H); for (let i = 0; i < 8; i++) { q.fillStyle = '#fff'; q.beginPath(); q.ellipse(((i + 0.5) * L) / 8, H / 2, 7, 7.5, 0, 0, TAU); q.fill(); } }); peindreAnneau(E, B, n / 2, n / 2, 96, 17, 0, 0); S = toile(n); S.getContext('2d')!.putImageData(E.im, 0, 0); TUYAUX.set(c, S); }
	const [X, Y, K] = o(x, y, 22), l = (240 / 113) * R * K; g.drawImage(S, X - l / 2, Y - l / 2, l, l);
};
const mele2 = (h: string) => h;
/** une ombre douce et ronde ou allongée, posée au sol : trois contours l'un dans l'autre */
export const ombre = (g: C2, force: number, contour: (gros: number) => void) => { for (const [q, a] of [[3.4, 0.30], [1.2, 0.34], [-1.4, 0.36]] as const) { g.fillStyle = `rgba(12,5,12,${(force * a * 1.25).toFixed(3)})`; g.beginPath(); contour(q); g.fill(); } };
/** un petit éclat de matière : une face claire, une face sombre */
export const eclat = (g: C2, x: number, y: number, r: number, a: number, c: string) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; g.fillStyle = c; g.beginPath(); g.moveTo(x + u, y + v); g.lineTo(x - v * 0.8, y + u * 0.8); g.lineTo(x - u * 0.9, y - v * 0.9); g.lineTo(x + v * 0.7, y - u * 0.7); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(x + u, y + v); g.lineTo(x - v * 0.8, y + u * 0.8); g.lineTo(x - u * 0.9, y - v * 0.9); g.fill(); };
export {borne, hasard};
