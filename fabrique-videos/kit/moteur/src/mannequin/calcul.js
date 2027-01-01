// Le pont entre les poses (corps.js, poses.js, scene.js) et le calcul point par point (mannequin.c, compilé dans calcul-wasm.js).
// Tout se passe sur le processeur : aucune carte graphique, la même image sur tous les ordinateurs.
import {WASM} from './calcul-wasm.js';
const NF = 36, CO = {chauve: 0, queue: 1, chignon: 1, court: 2, carre: 3}; let X = null, pret = null;
export const charger = () => pret || (pret = WebAssembly.instantiate(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)), {}).then((m) => { X = m.instance.exports; const g = new Float32Array(X.memory.buffer, X.gamma_(), 4097); for (let i = 0; i <= 4096; i++) g[i] = 255 * Math.pow(i / 4096, 1 / 2.2); }));
export const estPret = () => !!X;
/** la place où écrire la profondeur du lieu, `l` × `h` points, avant d'appeler `dessiner` */
export const profondeur = (l, h) => new Float32Array(X.memory.buffer, X.prof(), l * h);
/** les corps et les objets, en `l` × `h` points, cachés par ce qui est devant eux dans le lieu ; le reste est transparent, avec leur ombre */
export function dessiner(formes, cam, lum, l, h) {
	const mem = X.memory.buffer, F = new Float32Array(mem, X.formes(), 400 * NF); F.fill(0); const gr = {}; for (const f of formes) (gr[f.g] = gr[f.g] || []).push(f); const L = Object.values(gr).flat().slice(0, 400), V = new Float32Array(mem, X.visages(), 16 * 24); let nv = 0;
	L.forEach((f, i) => { const b = i * NF, R = f.R || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], a = f.t ? f.c : f.a, e = f.t ? (f.h || [0, 0, 0]) : f.b; F.set([f.t, f.g, f.k ?? 0.001, f.m || 0, ...a, ...e, f.t ? f.r : f.ra, f.rb || 0, ...R[0], ...R[1], ...R[2], ...(f.j || [0, 0, 0]), f.rj || 0, CO[f.coiffure] || 0, ...(f.teinte || [0, 0, 0]), -1], b);
		if (f.t === 1 && nv < 16) { const v = f.visage || {}; F[b + 29] = nv; V.set([v.sourcil || 0, v.hauteur || 0, v.bouche || 0, (v.ouvert || 0) + (v.parle || 0) * 0.055, v.yeux ?? 1, v.regard?.[0] || 0, v.regard?.[1] || 0, v.larme || 0, v.biais || 0, v.largeur || 1], nv * 24); nv++; } });
	new Float32Array(mem, X.regles(), 40).set([...cam.p, ...cam.vers, ...(cam.haut || [0, 1, 0]), cam.focale, cam.dx || 0, cam.dy || 0, ...lum.cle, lum.force, ...lum.couleur, ...lum.ciel, ...lum.sol, ...lum.bord, lum.bordForce, ...lum.bordCouleur, lum.durete || 0.13, lum.ombre || 0.75]);
	X.preparer(L.length); X.dessiner(l, h, 1, 1); return new Uint8ClampedArray(mem, X.sortie(), l * h * 4);
}
