// Le pont entre la mise en scène (poses.js, scene.js) et le calcul de l'image (combat.c, compilé dans calcul-wasm.js). Tout se passe sur le processeur.
import {WASM} from './calcul-wasm.js';
let X = null, pret = null, lireFichier = null, lireImage = null; export let CORPS = null, GESTES = null;
const TY = {f4: Float32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array, u4: Uint32Array};
/** un fichier de tables (paquet.py) → {infos, t(nom)} */
export function ouvrir(buf) { const n = new DataView(buf).getUint32(0, true), infos = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); return {infos, t: (k) => { const [t, o, c] = infos.tables[k]; return new TY[t](buf, 4 + n + o, c); }, a: (k) => k in infos.tables}; }
export const memoire = (T, p, n) => new T(X.memory.buffer, p, n);
const octets = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** `fichier(nom)` rend un ArrayBuffer, `image(nom)` rend {data (RVBA), w, h} : la page et les essais ne lisent pas pareil */
export const charger = (fichier, image) => pret || (pret = (async () => { lireFichier = fichier; lireImage = image; const [m, c, g, f, mt, gl] = await Promise.all([WebAssembly.instantiate(octets(WASM), {}), fichier('corps.bin'), fichier('gestes.bin'), image('fumees.webp').catch(() => null), image('matieres.webp').catch(() => null), image('terre.webp').catch(() => null)]); X = m.instance.exports; X.demarrer(); for (let i = 0; X.volume(i); i++); CORPS = ouvrir(c); GESTES = ouvrir(g);
	if (mt) { const T = 512; for (let k = 0; k < mt.w / T; k++) { const D = memoire(Uint8Array, X.carreau(k), T * T * 4), d = mt.data; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const o = (y * T + x) * 4, i = (y * mt.w + k * T + x) * 4; D[o] = d[i]; D[o + 1] = d[i + 1]; D[o + 2] = d[i + 2]; D[o + 3] = d[i + T * mt.w * 4]; } X.carreauPret(k); } }
	if (gl) memoire(Uint8Array, X.globe(gl.w), gl.w * gl.w * 4).set(gl.data);
	if (f) { const w = f.w / 2, h = f.h / 2; for (let k = 0; k < 2; k++) { const T = memoire(Uint8Array, X.planche(k, w, h, 8, 4, 32), w * h * 4), d = f.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, i = (y * f.w + x + k * w) * 4; T[o] = d[i]; T[o + 1] = d[i + 1]; T[o + 2] = d[i + 2]; T[o + 3] = d[i + h * f.w * 4]; } } } return X; })());
export const moteur = () => X;
// ——— un lieu : sa photo, son sol, sa lumière ———
let LIEU = null, enRoute = null, PAN = 0, SOL = 0, cote = [0, 0], ENV = null;
export const lieu = () => LIEU;
const TAILLES = [[256, 128], [128, 64], [64, 32], [48, 24], [32, 16], [24, 12], [16, 8]];
export async function chargerLieu(nom) {
	while (enRoute) await enRoute; if (LIEU?.nom === nom) return LIEU; let fini; enRoute = new Promise((ok) => (fini = ok));
	try { const [p, s, r, l, j] = await Promise.all([lireImage(nom + '.webp'), lireImage(nom + '-sol.webp'), lireImage(nom + '-relief.webp'), lireFichier(nom + '.lum'), lireFichier(nom + '.json')]), J = JSON.parse(new TextDecoder().decode(new Uint8Array(j)));
		if (!PAN || p.w !== cote[0] || p.h !== cote[1]) { PAN = X.panorama(p.w, p.h, J.v[0], J.v[1]); cote = [p.w, p.h]; } else X.cadrer(J.v[0], J.v[1]); memoire(Uint8Array, PAN, p.w * p.h * 4).set(p.data); if (!SOL) SOL = X.terre(s.w); const S = memoire(Uint8Array, SOL, s.w * s.w * 4); S.set(s.data); for (let i = 0; i < s.w * s.w; i++) S[i * 4 + 3] = r.data[i * 4]; X.lieuPret();
		if (!ENV) ENV = TAILLES.map(([w, h], i) => X.milieu(i, w, h)); const b = new Uint8Array(l); let o = 0; TAILLES.forEach(([w, h], i) => { const E = memoire(Float32Array, ENV[i], w * h * 3); for (let k = 0; k < w * h; k++, o += 4) { const e = Math.pow(2, b[o + 3] - 128) / 256; E[k * 3] = (b[o] + 0.5) * e; E[k * 3 + 1] = (b[o + 1] + 0.5) * e; E[k * 3 + 2] = (b[o + 2] + 0.5) * e; } }); const moy = [0, 0, 0]; for (let i = 0; i < s.w * s.w; i += 7) for (let c = 0; c < 3; c++) moy[c] += Math.pow(s.data[i * 4 + c] / 255, 2.2); const nb = Math.ceil(s.w * s.w / 7), ter = moy.map((v, c) => v / nb * J.teinte[c]), e = (ter[0] + ter[1] + ter[2]) / 3; LIEU = {nom, ...J, terre: ter, poudre: ter.map((v) => (v * .78 + e * .22) * 1.35 + .03)}; return LIEU;
	} finally { enRoute = null; fini(); }
}
// ——— les maillages ———
let nMail = 0; const copier = (T, a, n = a.length) => { const p = X.reserver(n * T.BYTES_PER_ELEMENT); memoire(T, p, n).set(a); return p; };
let COMMUN = null; const commun = () => COMMUN || (COMMUN = {tri: copier(Uint32Array, CORPS.t('tri')), os: copier(Uint8Array, CORPS.t('os')), mat: copier(Uint8Array, CORPS.t('mat')), poids: copier(Float32Array, Float32Array.from(CORPS.t('poids'), (v) => v / 255))});
/** un maillage libre : {p, n, tri, os?, poids?, ao?, mat?} ; rend son numéro */
export function maillage(m) { const k = nMail++; X.maillage(k, m.p.length / 3, m.tri.length / 3, copier(Float32Array, m.p), copier(Float32Array, m.n), m.os ? copier(Uint8Array, m.os) : 0, m.poids ? copier(Float32Array, m.poids) : 0, copier(Uint32Array, m.tri), m.ao ? copier(Uint8Array, m.ao) : 0, m.mat ? copier(Uint8Array, m.mat) : 0); return k; }
/** la peau d'un combattant : sa propre copie, pour que son visage bouge sans toucher à l'autre */
export function peau(corps) { const c = commun(), P = Float32Array.from(CORPS.t(corps), (v) => v / 16000), N = Float32Array.from(CORPS.t(corps + '_n'), (v) => v / 32000), ao = copier(Uint8Array, CORPS.t(corps + '_ao')), k = nMail++, p = copier(Float32Array, P), n = copier(Float32Array, N); X.maillage(k, P.length / 3, CORPS.t('tri').length / 3, p, n, c.os, c.poids, c.tri, ao, c.mat); return {k, p, repos: P, corps}; }
const EXPR = ['colere', 'cri', 'sourire', 'clos'];
export function visage(q, e) { const M = memoire(Float32Array, q.p, q.repos.length); q.touches = q.touches || [...new Set(EXPR.flatMap((x) => [...CORPS.t('x_' + x + '_i')]))]; for (const i of q.touches) { M[i * 3] = q.repos[i * 3]; M[i * 3 + 1] = q.repos[i * 3 + 1]; M[i * 3 + 2] = q.repos[i * 3 + 2]; } for (const x of EXPR) { const v = e[x] || 0; if (!v) continue; const u = v / 300000, I = CORPS.t('x_' + x + '_i'), D = CORPS.t('x_' + x); for (let j = 0; j < I.length; j++) { const i = I[j] * 3; M[i] += D[j * 3] * u; M[i + 1] += D[j * 3 + 1] * u; M[i + 2] += D[j * 3 + 2] * u; } } }
