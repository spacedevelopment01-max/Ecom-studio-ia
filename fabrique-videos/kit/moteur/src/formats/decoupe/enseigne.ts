/* enseigne.ts : l'enseigne suspendue au premier plan. La question y est écrite, et deux compteurs à rouleaux tournent avec les coups de couteau et
   les morceaux. Elle est photographiée dans l'atelier (decoupes.py, enseigne) : ici on écrit dessus, et on fait tourner ses chiffres. */
import {largeurDe, toileDe} from '../../relief';
import {motsColles} from '../../vie';
import {enCraie} from '../billes';
import {BRICOLAGE, MANUSCRITE} from '../trait';

export type NomEnseigne = 'ardoise' | 'email' | 'bois';
type Encre = {lettre: string; vif: string; police: string; graisse: number; chiffre: string; mot: string};
export const ENCRES: Record<NomEnseigne, Encre> = {
  ardoise: {lettre: '#f6f3e8', vif: '#ffd86b', police: MANUSCRITE, graisse: 400, chiffre: '#f7f3e8', mot: '#e9e5d8'},
  email: {lettre: '#1d3a63', vif: '#c23b2c', police: BRICOLAGE, graisse: 800, chiffre: '#1b2b49', mot: '#1d3a63'},
  bois: {lettre: '#3a2112', vif: '#a5341a', police: BRICOLAGE, graisse: 800, chiffre: '#f7f3e8', mot: '#3a2112'},
};
/** où est sa photo dans la vidéo, et ses fenêtres (en points de la photo) */
export const CADRE = {x: -40, y: 60, l: 1160, h: 480}, TRINGLE = 48;
const HAUT = 302, CL = 66, CH = 88, COUPES = [0, 1, 2].map((i) => 212 + 70 * i), MORCEAUX = [0, 1, 2, 3, 4, 5].map((i) => 502 + 70 * i + (i > 2 ? 18 : 0));
const milieu = (L: number[]) => (L[0] + L[L.length - 1] + CL) / 2;

/** la question en une, deux ou trois lignes équilibrées, la plus grande possible ; jamais un « ? » seul à la ligne, jamais un nombre loin de son mot */
export const mettreEnLignes = (texte: string, E: Encre, large = 800, haut = 138, max = 62) => {
  const M = texte.trim().split(/\s+/), colle = motsColles(M), W = (a: number, b: number) => largeurDe(M.slice(a, b).join(' '), E.police, 100, E.graisse); let mieux: {T: number; L: [number, number][]} | null = null;
  for (let n = 1; n <= Math.min(4, M.length); n++) {
    let bon: [number, [number, number][]] | null = null; const essai = (a: number, L: [number, number][], pire: number) => { if (bon && pire >= bon[0]) return; if (L.length === n - 1) { const w = Math.max(pire, W(a, M.length)); if (!bon || w < bon[0]) bon = [w, [...L, [a, M.length]]]; return; } for (let b = a + 1; b <= M.length - (n - 1 - L.length); b++) if (!colle[b]) essai(b, [...L, [a, b]], Math.max(pire, W(a, b))); };
    if (n > 1 && M.length > 16 && n > 3) break; essai(0, [], 0); if (!bon) continue; const [w, L] = bon as [number, [number, number][]], T = Math.min(max, 100 * large / w, haut / (1.06 * n)); if (!mieux || T > mieux.T * 1.04) mieux = {T: Math.floor(T), L};
  }
  const {T, L} = mieux!; return {T, lignes: L.map(([a, b]) => M.slice(a, b))};
};
export type Ecrit = {texte: string; y: number}[];
/** les lignes de la question, avec leur place dans la vidéo (pour les relire) */
export const placer = (titre: string, nom: NomEnseigne) => { const E = ENCRES[nom], {T, lignes} = mettreEnLignes(titre, E), y0 = 184 - T * 1.06 * (lignes.length - 1) / 2; return {T, lignes, y: lignes.map((_, i) => y0 + i * T * 1.06)}; };
const PRETES = new Map<string, HTMLCanvasElement>();
const ecrire = (nom: NomEnseigne, photo: CanvasImageSource, titre: string, mots: [string, string]): HTMLCanvasElement => {
  const cle = [nom, titre, ...mots].join('|'), deja = PRETES.get(cle); if (deja) return deja; const c = toileDe(CADRE.l, CADRE.h), g = c.getContext('2d')!, E = ENCRES[nom], {T, lignes, y} = placer(titre, nom); g.drawImage(photo, 0, 0, CADRE.l, CADRE.h);
  // ce qui compte dans la question prend la couleur vive : ses nombres, ou à défaut ses derniers mots
  const nombres = lignes.some((L) => L.some((m) => /\d/.test(m))), der = lignes[lignes.length - 1], k = der.length - (/^[?!…]+$/.test(der[der.length - 1]) ? 2 : 1), vif = (i: number, j: number, m: string) => nombres ? /\d/.test(m) : i === lignes.length - 1 && j >= k;
  const poser = (p: CanvasRenderingContext2D, dx: number, dy: number, col?: string) => {
    p.textBaseline = 'middle'; p.textAlign = 'left'; p.font = `${E.graisse} ${T}px ${E.police}`; const esp = largeurDe(' ', E.police, T, E.graisse);
    lignes.forEach((L, i) => { let x = 580 - largeurDe(L.join(' '), E.police, T, E.graisse) / 2; L.forEach((m, j) => { p.fillStyle = col || (vif(i, j, m) ? E.vif : E.lettre); p.fillText(m, x + dx, y[i] + T * .04 + dy); x += largeurDe(m, E.police, T, E.graisse) + esp; }); });
    p.textAlign = 'center'; p.font = `800 27px ${BRICOLAGE}`; p.fillStyle = col || E.mot; [[mots[0], COUPES], [mots[1], MORCEAUX]].forEach(([m, L]) => p.fillText((m as string).split('').join(' '), milieu(L as number[]) + dx, 277 + dy));
  };
  if (nom === 'ardoise') { const q = enCraie(cle, CADRE.l, CADRE.h, (p) => poser(p, 0, 0), 1); g.drawImage(q.c, 0, 0, CADRE.l, CADRE.h); g.globalAlpha = .55; poser(g, 0, 0); g.globalAlpha = 1; }   // à la craie
  else if (nom === 'email') { poser(g, 0, 1.6, 'rgba(255,255,255,.75)'); poser(g, 0, 0); }        // peint sous l'émail
  else { poser(g, 0, 1.8, 'rgba(255,225,185,.55)'); poser(g, 0, -1.2, 'rgba(30,12,2,.55)'); poser(g, 0, 0); }     // gravé dans le bois, au fer chaud
  if (PRETES.size > 8) PRETES.clear(); PRETES.set(cle, c); return c;
};

/* ---------- les rouleaux de chiffres ---------- */
const RUBANS = new Map<string, {net: HTMLCanvasElement; file: HTMLCanvasElement; jour: HTMLCanvasElement}>();
const ruban = (col: string) => {
  const deja = RUBANS.get(col); if (deja) return deja; const net = toileDe(CL, CH * 11), g = net.getContext('2d')!; g.font = `900 66px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; for (let i = 0; i <= 10; i++) g.fillText(String(i % 10), CL / 2, CH * (i + .5) + 3);
  // le même, quand il tourne trop vite pour l'œil : chaque chiffre s'étire
  const file = toileDe(CL, CH * 11), f = file.getContext('2d')!, n = 19; f.globalAlpha = 1 / n * 1.7; for (let k = 0; k < n; k++) f.drawImage(net, 0, (k - (n - 1) / 2) * 3);
  const jour = toileDe(CL, CH), j = jour.getContext('2d')!, d = j.createLinearGradient(0, 0, 0, CH), clair = col !== ENCRES.email.chiffre; ([[0, .78], [.18, .34], [.38, 0], [.66, 0], [.84, .30], [1, .72]] as const).forEach(([a, b]) => d.addColorStop(a, clair ? `rgba(8,8,10,${b})` : `rgba(86,72,48,${b * .62})`)); j.fillStyle = d; j.fillRect(0, 0, CL, CH);
  const R = {net, file, jour}; RUBANS.set(col, R); return R;
};
/** un nombre sur ses rouleaux : v = ce qui est écrit (il peut être entre deux), vite = de combien il monte pendant une image */
const compter = (g: CanvasRenderingContext2D, X: number[], v: number, vite: number, image: number, col: string) => {
  const {net, file, jour} = ruban(col), n = X.length; for (let i = 0; i < n; i++) {
    const r = n - 1 - i, p = 10 ** r, x = X[i], q = v / p, bas = Math.floor(q + 1e-9), tourne = Math.max(0, Math.min(1, (q - bas) * p - (p - 1))), file_ = vite / p > 1.2, vide = r > 0 && v < p - (tourne > 0 ? 1 : 0) && bas === 0 && tourne === 0;
    const pos = file_ ? (image * .37 + r * .61) % 1 * 10 : (bas % 10) + tourne; g.globalAlpha = vide ? .2 : 1; const y = pos * CH, h = Math.min(CH, CH * 11 - y); g.drawImage(file_ ? file : net, 0, y, CL, h, x, HAUT, CL, h); if (h < CH) g.drawImage(file_ ? file : net, 0, CH, CL, CH - h, x, HAUT + h, CL, CH - h);
    g.globalAlpha = 1; g.drawImage(jour, x, HAUT);
  }
};

export type Compte = {coupes: number; morceaux: number; vite: number; image: number};
export const LIBELLES: [string, string] = ['COUPES', 'MORCEAUX'];
/** tour : de 0 (la question) à 1 (elle s'est retournée : le mot de la fin) ; dy : elle danse un peu à chaque coup */
export const peindreEnseigne = (g: CanvasRenderingContext2D, nom: NomEnseigne, photo: CanvasImageSource, question: string, fin: string, C: Compte, tour: number, dy: number, mots = LIBELLES) => {
  const dos = tour >= .5, c = ecrire(nom, photo, dos ? fin : question, mots), k = Math.abs(Math.cos(tour * Math.PI)), E = ENCRES[nom]; g.save(); g.translate(CADRE.x, CADRE.y + dy);
  if (k < .999) { g.drawImage(c, 0, 0, CADRE.l, TRINGLE, 0, 0, CADRE.l, TRINGLE); g.translate(0, TRINGLE); g.scale(1, Math.max(.02, k)); g.translate(0, -TRINGLE); g.beginPath(); g.rect(0, TRINGLE, CADRE.l, CADRE.h); g.clip(); }
  g.drawImage(c, 0, 0); compter(g, COUPES, C.coupes, 0, C.image, E.chiffre); compter(g, MORCEAUX, C.morceaux, C.vite, C.image, E.chiffre);
  if (k < .999) { g.fillStyle = `rgba(20,12,6,${((1 - k) * .4).toFixed(3)})`; g.beginPath(); g.roundRect(110, 90, 940, 340, 22); g.fill(); } g.restore();
};
/** la place des mots dans la vidéo, pour ceux qui les relisent */
export const REPERES = {coupes: {x: CADRE.x + milieu(COUPES), y: CADRE.y + 277}, morceaux: {x: CADRE.x + milieu(MORCEAUX), y: CADRE.y + 277}, chiffres: CADRE.y + HAUT + CH / 2, titre: {x: CADRE.x + 580, y: CADRE.y}};
