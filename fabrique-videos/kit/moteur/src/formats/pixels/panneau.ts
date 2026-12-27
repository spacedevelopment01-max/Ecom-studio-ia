/* panneau.ts : le panneau couché derrière le pavé. La question y est écrite, deux compteurs à rouleaux tournent avec les coups de couteau et les
   carrés, et à la fin une plaque d'émail tombe sur la question : la réponse. Tout est photographié dans l'atelier (carres.py) ; ici, on écrit
   dessus, à plat, puis on couche l'écriture dans la perspective de la table. */
import {largeurDe, toileDe} from '../../relief';
import {enCraie} from '../billes';
import {mettreEnLignes} from '../decoupe/enseigne';
import {BRICOLAGE, MANUSCRITE} from '../trait';
import {borne, ligne, projeter} from './table';

type Encre = {lettre: string; vif: string; police: string; graisse: number; chiffre: string; mot: string};
/** genre : ardoise (à la craie), email (peint dessous), bois (gravé ou peint) ; haut : la hauteur de son dessus ; reponse : l'encre de la plaque ; carre : la matière du pavé de cette table */
export type Table = {genre: 'ardoise' | 'email' | 'bois'; haut: number; encre: Encre; reponse: string; carre: 'gelee' | 'savon' | 'mat'};
const craie = (chiffre: string): Encre => ({lettre: '#f6f3e8', vif: '#ffd86b', police: MANUSCRITE, graisse: 400, chiffre, mot: '#efebdf'}), peint = (lettre: string, vif: string, chiffre: string): Encre => ({lettre, vif, police: BRICOLAGE, graisse: 800, chiffre, mot: lettre});
export const TABLES: Record<string, Table> = {
  confiserie: {genre: 'email', haut: .0785, encre: peint('#8a2341', '#d62f52', '#6a1b30'), reponse: '#fbf4e6', carre: 'gelee'},
  savonnerie: {genre: 'ardoise', haut: .061, encre: craie('#f7f3e8'), reponse: '#f8f1e0', carre: 'savon'},
  gouter: {genre: 'bois', haut: .084, encre: peint('#4f2a12', '#b4231f', '#5a2f14'), reponse: '#fff7e8', carre: 'mat'},
  mosaique: {genre: 'email', haut: .0785, encre: peint('#1d3a63', '#c23b2c', '#1b2b49'), reponse: '#f9f5ea', carre: 'gelee'},
  chocolaterie: {genre: 'bois', haut: .084, encre: peint('#f8e6c4', '#ffc65a', '#3b1f15'), reponse: '#3f1f10', carre: 'savon'},
  bricolage: {genre: 'ardoise', haut: .061, encre: craie('#2c3338'), reponse: '#262d32', carre: 'mat'},
};
/** les vidéos d'avant nommaient une planche : elles gardent une table */
export const AVANT: Record<string, string> = {noyer: 'chocolaterie', ardoise: 'savonnerie', lin: 'gouter'};

/* ---------- le repère du panneau (mêmes nombres que carres.py) : 940 × 433 points, couché derrière le pavé ---------- */
const PL = 940, PH = 433, PK = 3.6 / 940, PY = 2.80, COUPES = [0, 1, 2].map((i) => 64 + 88 * i), PIXELS = [0, 1, 2, 3, 4].map((i) => 424 + 88 * i + (i > 1 ? 18 : 0)), CASE = {y: 290, l: 84, h: 112}, MOTS = 250, GROS = 34;     // les deux mots des compteurs : leur milieu, leur taille
const milieu = (L: number[]) => (L[0] + L[L.length - 1] + CASE.l) / 2;
/** un point du panneau -> sa place dans la vidéo, et l'échelle */
export const auMur = (x: number, y: number, haut: number) => projeter((x - PL / 2) * PK, haut, -(PY + (PH / 2 - y) * PK));
const E = 1.5;     // points de dessin pour un point de panneau
/** couche un dessin fait à plat (son coin en x0, y0) dans la perspective : une ligne de l'écran après l'autre. g est au repère de la vidéo */
const coucher = (g: CanvasRenderingContext2D, c: HTMLCanvasElement, x0: number, y0: number, haut: number) => {
  const l = c.width / E, h = c.height / E, a = Math.floor(auMur(0, y0, haut)[1]), b = Math.ceil(auMur(0, y0 + h, haut)[1]), ou = (Y: number) => (PH / 2 - (-ligne(Y, haut)[0] - PY) / PK - y0) * E; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  for (let Y = a; Y < b; Y++) { const s0 = borne(ou(Y), 0, c.height), s1 = borne(ou(Y + 1), 0, c.height), k = ligne(Y + .5, haut)[1] * PK; if (s1 - s0 > .2) g.drawImage(c, 0, s0, c.width, s1 - s0, 540 + (x0 - PL / 2) * k, Y, l * k, 1); }
};

/* ---------- la question, la réponse ---------- */
const ETIRE = 1.2;     // couchées, des lettres un peu plus hautes se lisent mieux
export type Lignes = {T: number; lignes: string[][]; y: number[]};
/** les lignes d'un texte, équilibrées, au plus grand ; zone = son milieu et sa taille, en points de panneau */
export const mettre = (texte: string, A: Encre, large: number, haut: number, max: number, cy: number): Lignes => { const {T, lignes} = mettreEnLignes(texte, A, large, haut / ETIRE, max), pas = T * 1.04 * ETIRE, y0 = cy - pas * (lignes.length - 1) / 2; return {T, lignes, y: lignes.map((_, i) => y0 + i * pas)}; };
// la question, même sur plusieurs lignes, tient tout entière sous la plaque de la réponse qui viendra la couvrir
export const question = (texte: string, t: Table) => { const L = mettre(texte, t.encre, 800, 204, 118, 134); return L.lignes.length > 1 ? mettre(texte, t.encre, 800, 180, 118, 122) : L; }, reponse = (texte: string, t: Table) => mettre(texte, {...t.encre, police: BRICOLAGE, graisse: 800}, 740, 170, 116, 137);
const ecrire = (p: CanvasRenderingContext2D, L: Lignes, police: string, graisse: number, couleur: (i: number, j: number, m: string) => string, dy = 0) => {
  p.textBaseline = 'middle'; p.textAlign = 'left'; p.font = `${graisse} ${L.T}px ${police}`; const esp = largeurDe(' ', police, L.T, graisse);
  L.lignes.forEach((M, i) => { let x = PL / 2 - largeurDe(M.join(' '), police, L.T, graisse) / 2; M.forEach((m, j) => { p.save(); p.translate(x, L.y[i] + dy); p.scale(1, ETIRE); p.fillStyle = couleur(i, j, m); p.fillText(m, 0, L.T * .04); p.restore(); x += largeurDe(m, police, L.T, graisse) + esp; }); });
};
const aPlat = (peindre: (p: CanvasRenderingContext2D) => void) => { const c = toileDe(PL * E, PH * E), p = c.getContext('2d')!; p.scale(E, E); peindre(p); return c; };
export const LIBELLES: [string, string] = ['COUPES', 'PIXELS'], TAILLE_LIBELLE = GROS;
/** la question et les deux mots des compteurs, écrits une fois pour toutes sur la photo de la table (g est au repère de la vidéo) */
export const ecrireQuestion = (g: CanvasRenderingContext2D, texte: string, t: Table) => {
  const A = t.encre, L = question(texte, t), der = L.lignes[L.lignes.length - 1], nombres = L.lignes.some((M) => M.some((m) => /\d/.test(m))), k = der.length - (/^[?!…]+$/.test(der[der.length - 1]) ? 2 : 1), vif = (i: number, j: number, m: string) => nombres ? /\d/.test(m) : i === L.lignes.length - 1 && j >= k;
  const poser = (p: CanvasRenderingContext2D, dy: number, col?: string) => { ecrire(p, L, A.police, A.graisse, (i, j, m) => col || (vif(i, j, m) ? A.vif : A.lettre), dy); p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = `800 ${GROS}px ${BRICOLAGE}`; p.fillStyle = col || A.mot; ([[LIBELLES[0], COUPES], [LIBELLES[1], PIXELS]] as const).forEach(([m, X]) => p.fillText(m.split('').join(' '), milieu(X as number[]), MOTS + dy)); };
  if (t.genre === 'ardoise') { const q = enCraie(`pixels|${texte}|${A.chiffre}`, PL * E, PH * E, (p) => { p.scale(E, E); poser(p, 0); }, 1); coucher(g, q.c, 0, 0, t.haut); g.globalAlpha = .55; coucher(g, aPlat((p) => poser(p, 0)), 0, 0, t.haut); g.globalAlpha = 1; }
  else { const clair = t.reponse === '#3f1f10'; coucher(g, aPlat((p) => { if (t.genre === 'bois') { poser(p, 2, clair ? 'rgba(20,8,2,.55)' : 'rgba(255,232,196,.6)'); poser(p, -1.4, clair ? 'rgba(255,245,220,.25)' : 'rgba(30,12,2,.5)'); } else poser(p, 2, 'rgba(255,255,255,.75)'); poser(p, 0); }), 0, 0, t.haut); }
};
/** la plaque de la réponse, écrite une fois : son dessin, et son coin dans la vidéo */
export const plaque = (photo: CanvasImageSource, boite: number[], texte: string, t: Table) => {
  const [x, y, l, h] = boite, c = toileDe(Math.ceil(l), Math.ceil(h)), g = c.getContext('2d')!; g.drawImage(photo, 0, 0, l, h); g.translate(-x, -y); const L = reponse(texte, t), sombre = t.reponse[1] !== 'f';
  coucher(g, aPlat((p) => { ecrire(p, L, BRICOLAGE, 800, () => sombre ? 'rgba(255,240,205,.55)' : 'rgba(40,8,14,.45)', sombre ? 2 : 3); ecrire(p, L, BRICOLAGE, 800, () => t.reponse); }), 0, 0, .157); return c;
};

/* ---------- les rouleaux de chiffres ---------- */
type Ruban = {net: HTMLCanvasElement; file: HTMLCanvasElement; jour: HTMLCanvasElement};
const RUBANS = new Map<string, Ruban>(), CL = CASE.l, CH = CASE.h;
const ruban = (col: string): Ruban => {
  const deja = RUBANS.get(col); if (deja) return deja; const net = toileDe(CL, CH * 11), g = net.getContext('2d')!; g.font = '900 88px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; for (let i = 0; i <= 10; i++) { g.save(); g.translate(CL / 2, CH * (i + .5) + 4); g.scale(.96, 1.08); g.fillText(String(i % 10), 0, 0); g.restore(); }
  const file = toileDe(CL, CH * 11), f = file.getContext('2d')!, n = 21; f.globalAlpha = 1.7 / n; for (let k = 0; k < n; k++) f.drawImage(net, 0, (k - (n - 1) / 2) * 3.6);     // le même, quand il tourne trop vite pour l'œil : chaque chiffre s'étire
  const jour = toileDe(CL, CH), j = jour.getContext('2d')!, d = j.createLinearGradient(0, 0, 0, CH), clair = parseInt(col.slice(1, 3), 16) > 160; ([[0, .72], [.16, .28], [.34, 0], [.68, 0], [.86, .26], [1, .66]] as const).forEach(([a, b]) => d.addColorStop(a, clair ? `rgba(6,6,8,${b})` : `rgba(82,66,44,${b * .62})`)); j.fillStyle = d; j.fillRect(0, 0, CL, CH);
  const R = {net, file, jour}; RUBANS.set(col, R); return R;
};
/** un nombre sur ses rouleaux : v = ce qui est écrit (il peut être entre deux), vite = de combien il monte pendant une image */
const compter = (g: CanvasRenderingContext2D, X: number[], v: number, vite: number, image: number, t: Table) => {
  const {net, file, jour} = ruban(t.encre.chiffre), n = X.length, H = t.haut + .03; for (let i = 0; i < n; i++) {
    const r = n - 1 - i, p = 10 ** r, q = v / p, bas = Math.floor(q + 1e-9), tourne = Math.max(0, Math.min(1, (q - bas) * p - (p - 1))), file_ = vite / p > 1.2, vide = r > 0 && v < p - (tourne > 0 ? 1 : 0) && bas === 0 && tourne === 0, pos = file_ ? (image * .37 + r * .61) % 1 * 10 : (bas % 10) + tourne, y = pos * CH, h = Math.min(CH, CH * 11 - y);
    const A = auMur(X[i], CASE.y, H), B = auMur(X[i] + CL, CASE.y, H), C = auMur(X[i], CASE.y + CH, H); g.save(); g.transform((B[0] - A[0]) / CL, 0, (C[0] - A[0]) / CH, (C[1] - A[1]) / CH, A[0], A[1]); g.beginPath(); g.rect(3, 2, CL - 6, CH - 4); g.clip();
    g.globalAlpha = vide ? .18 : 1; const c = file_ ? file : net; g.drawImage(c, 0, y, CL, h, 0, 0, CL, h); if (h < CH) g.drawImage(c, 0, CH, CL, CH - h, 0, h, CL, CH - h); g.globalAlpha = 1; g.drawImage(jour, 0, 0); g.restore();
  }
};
export const peindreComptes = (g: CanvasRenderingContext2D, t: Table, coupes: number, pixels: number, vite: number, image: number) => { compter(g, COUPES, coupes, 0, image, t); compter(g, PIXELS, pixels, vite, image, t); };
/** la place des mots dans la vidéo, pour ceux qui les relisent */
export const reperes = (t: Table) => { const f = (x: number, y: number) => { const [X, Y, k] = auMur(x, y, t.haut); return {x: X, y: Y, k: k * PK}; }; return {titre: f(PL / 2, 132), reponse: f(PL / 2, 137), coupes: f(milieu(COUPES), MOTS), pixels: f(milieu(PIXELS), MOTS), nc: f(milieu(COUPES), CASE.y + CH / 2), np: f(milieu(PIXELS), CASE.y + CH / 2)}; };
