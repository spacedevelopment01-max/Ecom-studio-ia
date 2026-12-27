/* lame.ts : le couteau de « Devine l'image en pixels ». Ses photos (une pour les colonnes, une pour les lignes) viennent de l'atelier : elles montrent
   la lame au moment où son fil touche la table, au milieu. Ici, on sait où elle est à chaque instant et on la remet à sa place, dans la même
   perspective. Elle glisse dans son propre plan, qui passe par la coupe : on la voit donc entrer dans le pavé exactement sur la ligne. */
import {etaler, type Couche, type Image} from '../decoupe/couteau';
import {borne, CE, CONTACT, contact, COTE, DIST, doux, GLISSE, HAUT, mele, PD, place, projeter, SE, TRAVERSE, ZO, type Etape} from './table';
import {ZONE} from './carres';

/** de combien la lame penche : assez pour qu'on voie son plat, qui prend le jour */
const PENTE = {x: 40 * Math.PI / 180, z: 22 * Math.PI / 180}, SIN = {x: Math.sin(PENTE.x), z: Math.sin(PENTE.z)}, COS = {x: Math.cos(PENTE.x), z: Math.cos(PENTE.z)}, TAN = {x: SIN.x / COS.x, z: SIN.z / COS.z};
/** v : la ligne de coupe ; s : de combien la lame est remontée dans son plan (0 : son fil touche la table) ; r : de combien elle a reculé, du côté du manche */
export type Pose = {axe: 'x' | 'z'; v: number; s: number; r: number};
export const SURFACE = {x: HAUT / COS.x, z: HAUT / COS.z};     // son fil affleure le dessus du pavé
const LOIN = 5.2, LENT = .17;

/** l'instant où la lame entre dans le pavé */
export const entree = (e: Etape) => e.t + (e.d || 0) * (CONTACT - TRAVERSE);
const leve = (e: Etape) => SURFACE[e.axe!] + borne((e.d || .3) * 1.1, .09, .40);
/** quand elle est levée, la lame est tirée vers le manche ; elle repart en avant en coupant, comme une main qui tranche */
const tire = (e: Etape) => .62 * borne((e.d || .3) / .4, .1, 1), ENTRE = .18;
export const poseA = (E: Etape[], t: number): Pose | null => {
  const n = E.length - 1; let c = 1, b = n; while (c < b) { const m = (c + b + 1) >> 1; if (t >= E[m].t) c = m; else b = m - 1; }
  const e = E[c], axe = e.axe!, d = e.d || .3, k = (t - e.t) / d, v = place(e.cut!), h = leve(e), g = tire(e), ici = Math.min(g, ENTRE), av = c > 1 ? E[c - 1] : null, ap = c < n ? E[c + 1] : null, tourne = av && av.axe !== axe, part = !ap || ap.axe !== axe;
  if (k < 0) return {axe, v, s: h + .02 * Math.sin(t * 5), r: g};     // il attend, juste au-dessus
  if (k < GLISSE) { const q = k / GLISSE; if (tourne) return {axe, v, s: h, r: g + (d > LENT ? LOIN * (1 - q) ** 3 : 0)}; return {axe, v: mele(av ? place(av.cut!) : v, v, doux(q)), s: mele(av ? leve(av) : h, h, q), r: mele(av ? tire(av) : g, g, q)}; }
  if (k < CONTACT - TRAVERSE) { const q = (k - GLISSE) / (CONTACT - TRAVERSE - GLISSE); return {axe, v, s: mele(h, SURFACE[axe], q * q), r: mele(g, ici, q * q)}; }
  if (k < CONTACT) { const q = (k - CONTACT + TRAVERSE) / TRAVERSE; return {axe, v, s: SURFACE[axe] * (1 - q), r: ici * (1 - q)}; }
  if (!ap) { const u = t - contact(e); if (u > .5) return null; return {axe, v, s: h * (1 - (1 - borne(u / .10)) ** 2), r: LOIN * 1.2 * borne((u - .05) / .34) ** 2}; }
  const q = borne((k - CONTACT) / (1 - CONTACT)), m = 1 - (1 - q) ** 2; return {axe, v, s: h * m, r: g * m + (part && d > LENT ? LOIN * borne((q - .25) / .75) ** 2 : 0)};
};

/* ---------- la même perspective, ailleurs ---------- */
type M9 = number[];     // une homographie : (x, y, 1) -> (u, v, w)
/** le plan de la lame dans cette pose, et de combien elle s'est écartée de sa photo */
const REPOS = {x: {axe: 'x', v: HAUT * TAN.x, s: 0, r: 0} as Pose, z: {axe: 'z', v: -HAUT * TAN.z, s: 0, r: 0} as Pose};
const ecart = (p: Pose) => p.axe === 'x' ? [p.v - HAUT * TAN.x + p.s * SIN.x, p.s * COS.x, p.r] : [-p.r, p.s * COS.z, p.v + HAUT * TAN.z - p.s * SIN.z];
/** un point (a, b) de l'image, dans le plan de la pose p : [x, y, z, 1] multipliés par un même nombre positif */
const auPlan = (p: Pose, a: number, b: number): [number, number, number, number] => {
  const T = TAN[p.axe], [N, D] = p.axe === 'x' ? [p.v + T * DIST * SE, a + T * (SE + b * CE)] : [DIST * (CE + T * SE) + ZO - p.v, CE + T * SE + b * (T * CE - SE)];
  return [a * N, (DIST * D - N) * SE - b * N * CE + HAUT * D, (DIST * D - N) * CE + b * N * SE + ZO * D, D];
};
const image = ([x, y, z, d]: number[], o: number[], m: number[]) => { const X = x + (m[0] - o[0]) * d, Y = y + (m[1] - o[1]) * d - HAUT * d, Z = z + (m[2] - o[2]) * d - ZO * d, w = DIST * d - Z * CE - Y * SE; return [X, Z * SE - Y * CE, w]; };
/** où était, sur l'image de la pose `de`, ce qu'on voit au point (X, Y) quand la lame est dans la pose `a` */
const passage = (a: Pose, de: Pose): M9 => { const o = ecart(a), m = ecart(de), F = (u: number, v: number) => image(auPlan(a, u, v), o, m), [O, U, V] = [F(0, 0), F(1, 0), F(0, 1)], H: M9 = []; for (let i = 0; i < 3; i++) { const p = (U[i] - O[i]) / PD, q = (V[i] - O[i]) / PD; H.push(p, q, O[i] - 540 * p - 960 * q); } return [0, 1, 2].map((j) => PD * H[j] + 540 * H[6 + j]).concat([0, 1, 2].map((j) => PD * H[3 + j] + 960 * H[6 + j]), H.slice(6)); };
const va = (H: M9, X: number, Y: number): [number, number] => { const w = H[6] * X + H[7] * Y + H[8]; return [(H[0] * X + H[1] * Y + H[2]) / w, (H[3] * X + H[4] * Y + H[5]) / w]; };

/* ---------- la photo ---------- */
/** px : ses points ; x, y : son coin dans la vidéo ; k : points de photo pour un point de vidéo ; bords : où commence et où finit la lame, ligne par ligne */
export type Photo = {px: Uint8ClampedArray; l: number; h: number; x: number; y: number; k: number; demi?: Photo};
const moitie = (P: Photo): Photo => { const {px, l, h} = P, L = l >> 1, H = h >> 1, d = new Uint8ClampedArray(L * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const p = (j * 2 * l + i * 2) * 4, Q = [p, p + 4, p + l * 4, p + l * 4 + 4], a = px[Q[0] + 3] + px[Q[1] + 3] + px[Q[2] + 3] + px[Q[3] + 3], o = (j * L + i) * 4; if (!a) continue; for (let c = 0; c < 3; c++) d[o + c] = (px[Q[0] + c] * px[Q[0] + 3] + px[Q[1] + c] * px[Q[1] + 3] + px[Q[2] + c] * px[Q[2] + 3] + px[Q[3] + c] * px[Q[3] + 3]) / a; d[o + 3] = a / 4; } return {px: d, l: L, h: H, x: P.x, y: P.y, k: P.k / 2}; };
export const preparer = (px: Uint8ClampedArray, l: number, h: number, x: number, y: number, k: number): Photo => { const P = {px, l, h, x, y, k}; return {...P, demi: moitie(P)}; };

let TAMPON = new Float32Array(0);
/** la lame dans la pose p, calculée au pas q (2 = deux fois plus petit) ; marge : ce qu'on garde autour de l'écran pour l'étaler */
const tirer = (F: Photo, p: Pose, q: number, marge: number): Couche | null => {
  const R = REPOS[p.axe], H = passage(p, R), G = passage(R, p), {l: W, k, px} = F, coins = [[0, 0], [W, 0], [0, F.h], [W, F.h]].map(([i, j]) => va(G, F.x + i / k, F.y + j / k)), X = coins.map((c) => c[0] / q), Y = coins.map((c) => c[1] / q);
  const x0 = Math.max(-marge, Math.floor(Math.min(...X))), y0 = Math.max(-marge, Math.floor(Math.min(...Y))), x1 = Math.min(Math.ceil(1080 / q) + marge, Math.ceil(Math.max(...X))), y1 = Math.min(Math.ceil(1920 / q) + marge, Math.ceil(Math.max(...Y))), l = x1 - x0, h = y1 - y0; if (l <= 0 || h <= 0) return null;
  if (TAMPON.length < l * h * 4) TAMPON = new Float32Array(Math.ceil(l * h * 4.6)); const c = TAMPON; c.fill(0, 0, l * h * 4);
  // de l'écran à la photo, d'un trait
  const A = [0, 1, 2].map((j) => (H[j] - F.x * H[6 + j]) * k), B = [0, 1, 2].map((j) => (H[3 + j] - F.y * H[6 + j]) * k), D = [H[6], H[7], H[8]];
  for (let y = 0; y < h; y++) {
    const Yq = (y + y0 + .5) * q; let a = A[0] * (x0 + .5) * q + A[1] * Yq + A[2], b = B[0] * (x0 + .5) * q + B[1] * Yq + B[2], d = D[0] * (x0 + .5) * q + D[1] * Yq + D[2]; const da = A[0] * q, db = B[0] * q, dd = D[0] * q; let o = y * l * 4;
    for (let x = 0; x < l; x++, o += 4, a += da, b += db, d += dd) {
      const u = a / d - .5, v = b / d - .5; if (u < 0 || v < 0) continue; const i = u | 0, j = v | 0; if (i >= W - 1 || j >= F.h - 1) continue; const m = (j * W + i) * 4, n = m + W * 4; if (!(px[m + 3] | px[m + 7] | px[n + 3] | px[n + 7])) continue;
      const fx = u - i, fy = v - j, P = px[m + 3] * (1 - fx) * (1 - fy), Q = px[m + 7] * fx * (1 - fy), S = px[n + 3] * (1 - fx) * fy, T = px[n + 7] * fx * fy, s = P + Q + S + T; c[o] = (px[m] * P + px[m + 4] * Q + px[n] * S + px[n + 4] * T) / 255; c[o + 1] = (px[m + 1] * P + px[m + 5] * Q + px[n + 1] * S + px[n + 5] * T) / 255; c[o + 2] = (px[m + 2] * P + px[m + 6] * Q + px[n + 2] * S + px[n + 6] * T) / 255; c[o + 3] = s / 255;
    }
  }
  return {x: x0, y: y0, l, h, c};
};

/** où est le milieu de la lame, pour mesurer son geste */
const repere = (p: Pose): [number, number] => { const e = ecart(p), q = .35; const [X, Y] = p.axe === 'x' ? projeter(e[0] + q * SIN.x, e[1] + q * COS.x, e[2]) : projeter(e[0], e[1] + q * COS.z, e[2] - q * SIN.z); return [X, Y]; };
const PIED = projeter(-COTE / 2, 0, COTE / 2);     // le coin du pavé, en bas à gauche : tout près du bord, le bas de la lame qui penche ne ressort pas devant lui
const FILE = 26;     // au-delà de ce chemin pendant une image, tout n'est qu'une traînée : on calcule deux fois plus petit
/** l'image du couteau, prête à poser. L : ses poses pendant que l'image se prend ; pave : le pavé déjà peint (ce qui y est enfoncé ne se voit pas) */
export const peindreLame = (F: Record<'x' | 'z', Photo>, L: Pose[], pave: Uint32Array | null): Image | null => {
  const p = L[L.length >> 1], c = repere(p), T0 = L.filter((q) => q.axe === p.axe).map((q): [number, number] => { const [x, y] = repere(q); return [x - c[0], y - c[1]]; }), loin = Math.max(...T0.map(([x, y]) => Math.hypot(x, y))), Q = loin * 2 > FILE ? 2 : 1, C0 = tirer(Q === 2 ? F[p.axe].demi! : F[p.axe], p, Q, Math.min(700, Math.ceil(loin / Q)) + 4); if (!C0) return null;
  const C = etaler(C0, T0.map(([x, y]): [number, number] => [x / Q, y / Q])), de = Q - 1, x0 = Math.max(-de, C.x), y0 = Math.max(-de, C.y), x1 = Math.min(1080 / Q + de, C.x + C.l), y1 = Math.min(1920 / Q + de, C.y + C.h), l = x1 - x0, h = y1 - y0; if (l <= 0 || h <= 0) return null;
  // la ligne où la lame entre dans le pavé (en points de l'écran, positive au-dessus), et celle où elle dépasse devant lui
  const lin = (f: (a: number, b: number) => number) => { const O = f(0, 0), a = (f(1, 0) - O) / PD, b = (f(0, 1) - O) / PD, n = Math.hypot(a, b) || 1; return [a / n, b / n, (O - 540 * a - 960 * b) / n]; }, dessus = lin((a, b) => { const q = auPlan(p, a, b); return q[1] - HAUT * q[3]; }), avant = p.axe === 'x' ? lin((a, b) => { const q = auPlan(p, a, b); return q[2] - COTE / 2 * q[3]; }) : [0, 0, -9];
  const d = new Uint8ClampedArray(l * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const k = ((y + y0 - C.y) * C.l + x + x0 - C.x) * 4; let A = C.c[k + 3]; if (A < .003) continue; const o = (y * l + x) * 4, r = 1 / A; if (A > 1) A = 1; let e = 1;
    if (pave) { const X = (x + x0 + .5) * Q, Y = (y + y0 + .5) * Q, i = (X | 0) - ZONE.x, j = (Y | 0) - ZONE.y, al = p.axe === 'z' && Y > PIED[1] - 3 && X > PIED[0] && X < 1080 - PIED[0] ? 255 : i >= 0 && i < ZONE.l && j >= 0 && j < ZONE.h ? pave[j * ZONE.l + i] >>> 24 : 0; if (al) { const s = dessus[0] * X + dessus[1] * Y + dessus[2], q = avant[0] * X + avant[1] * Y + avant[2], cache = (1 - borne(.5 + s / Q)) * (1 - borne(.5 + q / Q)) * al / 255; A *= 1 - cache; if (s > 0 && s < 7) e = .62 + .38 * s / 7; } }
    d[o] = C.c[k] * r * e; d[o + 1] = C.c[k + 1] * r * e; d[o + 2] = C.c[k + 2] * r * e; d[o + 3] = A * 255;
  }
  return {x: x0 * Q, y: y0 * Q, l, h, d, q: Q};
};
/** l'ombre de la lame sur le pavé : le jour vient de derrière, à gauche */
export const ombreDe = (p: Pose) => { const h = p.s * COS[p.axe] - HAUT, haut = h + .62 * COS[p.axe]; if (haut <= 0 || p.r > .4) return null; const pente = p.axe === 'x' ? TAN.x + .76 : .70 - TAN.z, bas = Math.max(0, h) * pente, fin = haut * pente; return {axe: p.axe, a: p.v + bas, b: p.v + fin, f: .34 * borne(1 - h / 1.4), flou: .05 + .14 * Math.max(0, h)}; };
