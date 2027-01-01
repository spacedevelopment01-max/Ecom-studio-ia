// Clap, style « illusion » : les décors (onze théâtres de papier, six murs), les lettres de l'accroche et le panneau du défi.
import {mouler, toileDe} from '../../relief';
import {OX, OY, nuance, type C} from '../hypno/matieres';

export type Lettres = {genre: 'papier' | 'email' | 'mat'; couleur: string};
export type Monde = {lettres: Lettres; panneau: {fond: string; encre: string; lisere: string}; corde: string; cerceau: string};
const papier = (couleur: string, corde: string, cerceau = '#d8a03c'): Monde => ({lettres: {genre: 'papier', couleur}, panneau: {fond: '#fff6e4', encre: couleur, lisere: nuance(couleur, 0.2)}, corde, cerceau});
const mur = (genre: 'email' | 'mat', couleur: string, fond: string, encre: string, corde: string, cerceau: string): Monde => ({lettres: {genre, couleur}, panneau: {fond, encre, lisere: encre}, corde, cerceau});
export const MONDES: Record<string, Monde> = {
	fonds: papier('#0f3d58', '#0f3d58'), mer: papier('#1f3a5f', '#8a5f45'), savane: papier('#54202a', '#7a3a2a'), ferme: papier('#8e2b2a', '#5d7f86'), foret: papier('#1f4d38', '#5a6b3a'), neige: papier('#24425f', '#5d82a0'), desert: papier('#6e2b2d', '#8a5a40'),
	ciel: papier('#23405c', '#4f86a0'), nuit: papier('#1a2048', '#8f9ac8'), ville: papier('#46264a', '#9a5a6a'), theatre: papier('#5a1420', '#e8c78c'),
	platre: mur('mat', '#23405c', '#23405c', '#fff6e4', '#6a5a4a', '#2f2f36'), velours: mur('email', '#f2c258', '#fff6e4', '#1c2748', '#c9a45a', '#d8a03c'), terre: mur('email', '#fff4df', '#fff4df', '#5a2416', '#4a2015', '#2f2f36'), sauge: mur('mat', '#24452f', '#24452f', '#fbf6e6', '#5f7358', '#c56f3c'),
	chene: mur('email', '#fff4df', '#fff4df', '#1f302d', '#b9d0c6', '#d8a03c'), ardoise: mur('email', '#fff4df', '#fff4df', '#24303c', '#c9ccd2', '#d8a03c'),
};
export const mondeDe = (n: string): Monde => MONDES[n] || MONDES.platre;
export const adresseMonde = (n: string) => `objets/bureau-il_${MONDES[n] ? n : 'platre'}.webp`;

/* ---------- les mots : la plus grande taille qui tient dans la place ---------- */
export type Mise = {taille: number; lignes: string[]; largeur: number};
let REGLE: C | null = null;
export const mettre = (texte: string, police: string, graisse: number, l: number, h: number, nmax: number, max: number, pas: number): Mise => {
	const g = (REGLE = REGLE || toileDe(4, 4).getContext('2d')!), mots = texte.replace(/ ([?!:;»])/g, '\u202f$1').replace(/« /g, '«\u202f').split(/ +/).filter(Boolean); g.font = `${graisse} 100px ${police}`;
	const W = mots.map((m) => g.measureText(m).width / 100), E = g.measureText(' ').width / 100, large = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += W[i] + (i > a ? E : 0); return s; };
	let mieux: Mise = {taille: 0, lignes: [texte], largeur: 0};
	for (let n = 1; n <= Math.min(nmax, mots.length); n++) {
		// les coupes les plus équilibrées en n lignes
		let bon: number[] | null = null, pire = Infinity; const essai = (c: number[], d: number) => { if (c.length === n - 1) { const B = [0, ...c, mots.length], m = Math.max(...B.slice(1).map((b, i) => large(B[i], b))); if (m < pire - 1e-6) { pire = m; bon = B; } return; } for (let k = d + 1; k < mots.length; k++) essai([...c, k], k); };
		if (mots.length <= 16 || n < 3) essai([], 0); if (!bon) continue; const t = Math.floor(Math.min(max, l / pire, h / (n * pas))); if (t > mieux.taille) { const B = bon as number[]; mieux = {taille: t, lignes: B.slice(1).map((b, i) => mots.slice(B[i], b).join(' ')), largeur: pire * t}; }
	}
	return mieux;
};

/* ---------- le papier découpé (lettres, panneau) : son ombre, sa tranche, sa face ---------- */
const poserFeuille = (c: C, m: HTMLCanvasElement, coul: string, x: number, y: number, haut: number) => {
	const teint = (k: string) => { const t = toileDe(m.width, m.height), g = t.getContext('2d')!; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = k; g.fillRect(0, 0, t.width, t.height); return t; };
	c.save(); c.filter = `blur(${(1.5 + haut * 0.16).toFixed(1)}px)`; c.globalAlpha = 0.4; c.drawImage(teint('#0e080e'), x + haut * OX, y + haut * OY); c.restore();
	c.drawImage(teint(nuance(coul, -0.34)), x + 1, y + 2); c.drawImage(teint(nuance(coul, 0.5)), x - 1, y - 1); c.drawImage(teint(coul), x, y);
};
/** l'accroche, en lettres découpées, émaillées ou coulées, posées sur le décor */
export const peindreTitre = (c: C, M: Mise, police: string, L: Lettres, y: number, h: number) => {
	const {taille: t, lignes} = M, pas = t * 1.0, l = Math.ceil(M.largeur + t * 0.9 + 40), H = Math.ceil(lignes.length * pas + t * 0.9 + 40), x0 = Math.round(540 - l / 2), y0 = Math.round(y + h / 2 - H / 2), m = toileDe(l, H), g = m.getContext('2d', {willReadFrequently: true})!;
	const ecrire = (contour: number) => { g.clearRect(0, 0, l, H); g.font = `400 ${t}px ${police}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = contour; lignes.forEach((s, i) => { const Y = H / 2 + (i - (lignes.length - 1) / 2) * pas + t * 0.35; if (contour) g.strokeText(s, l / 2, Y); g.fillText(s, l / 2, Y); }); };
	if (L.genre === 'papier') { ecrire(t * 0.30); poserFeuille(c, m, '#fff8ea', x0, y0, 20); ecrire(0); poserFeuille(c, m, L.couleur, x0, y0, 7); return; }
	ecrire(0); c.drawImage(mouler(m, {couleur: L.couleur, ep: Math.round(t * 0.09), biseau: Math.max(5, t * 0.07), matiere: L.genre, ombre: 17}, 20, H - 40), x0, y0);
};
/** une phrase du défi sur son panneau (l × h, sans son ombre) */
export const panneau = (phrase: string, police: string, l: number, h: number, nmax: number, {fond, encre, lisere}: Monde['panneau']): HTMLCanvasElement => {
	const k = toileDe(l, h), g = k.getContext('2d')!, M = mettre(phrase, police, 800, l - 84, h - 34, nmax, 64, 1.12), pas = M.taille * 1.12;
	const forme = (d: number) => { g.beginPath(); g.roundRect(d, d, l - 2 * d, h - 2 * d, 24 - d * 0.7); };
	g.fillStyle = nuance(fond, -0.3); forme(0); g.fill(); g.save(); g.clip(); g.fillStyle = nuance(fond, 0.5); g.translate(-1, -3); forme(0); g.fill(); g.restore(); g.save(); forme(0); g.clip(); g.fillStyle = fond; g.beginPath(); g.roundRect(1.5, 1.5, l - 3, h - 5, 23); g.fill(); g.restore();
	g.strokeStyle = lisere; g.globalAlpha = 0.55; g.lineWidth = 3; forme(11); g.stroke(); g.globalAlpha = 1;
	for (const x of [OEIL, l - OEIL]) { g.fillStyle = nuance('#d8a03c', -0.45); g.beginPath(); g.arc(x, 21, 9.5, 0, 7); g.fill(); g.fillStyle = '#e2ae4c'; g.beginPath(); g.arc(x - 0.7, 20, 8.2, 0, 7); g.fill(); g.fillStyle = '#2a1a12'; g.beginPath(); g.arc(x, 21, 4, 0, 7); g.fill(); }
	g.fillStyle = encre; g.font = `800 ${M.taille}px ${police}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; M.lignes.forEach((s, i) => g.fillText(s, l / 2, h / 2 + 4 + (i - (M.lignes.length - 1) / 2) * pas + M.taille * 0.35)); return k;
};
export const OEIL = 64;
/** une cordelette tendue, et son ombre sur le décor */
export const corde = (c: C, x0: number, y0: number, x1: number, y1: number, coul: string, haut = 40, g = 3) => {
	const trait = (dx: number, dy: number, l: number, k: string) => { c.lineWidth = l; c.strokeStyle = k; c.beginPath(); c.moveTo(x0 + dx, y0 + dy); c.lineTo(x1 + dx, y1 + dy); c.stroke(); }; c.lineCap = 'butt';
	trait(haut * OX, haut * OY, g + 3, 'rgba(14,8,14,.09)'); trait(haut * OX, haut * OY, g, 'rgba(14,8,14,.15)'); trait(0, 0, g, nuance(coul, -0.25)); trait(-0.6, 0, g * 0.45, nuance(coul, 0.35));
};
/** l'ombre du panneau (toujours la même : on la garde) */
export const ombrePanneau = (c: C, x: number, y: number, l: number, h: number, haut = 26) => { c.save(); c.filter = 'blur(7px)'; c.fillStyle = 'rgba(14,8,14,.42)'; c.beginPath(); c.roundRect(x + haut * OX, y + haut * OY, l, h, 24); c.fill(); c.restore(); };
