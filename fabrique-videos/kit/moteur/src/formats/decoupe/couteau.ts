/* couteau.ts : le couteau de la découpe. Ses photos (une par sens de coupe) viennent de l'atelier ; ici, on sait où il est à chaque instant, on le
   pose à sa place, on l'étire quand il va vite (le flou de son geste, calculé d'un trait, jamais des copies de lui-même), et on cache, point
   par point, ce qui passe derrière le fruit. Tout ne dépend que de l'instant. */
import {GX, GZ, JOUR, PAS, projeter, RX, RZ, type Ecran, type Vue} from './rendu';

const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (x: number) => { const t = borne(x); return t * t * (3 - 2 * t); };
const VUE1: Vue = {zoom: 1, cx: 540, cy: 960}, ECRAN = {q: 1, x0: 0, y0: 0} as Ecran;

/* ---------- les coupes d'une manche ---------- */
/** axe : 0 = le long du fruit, 1 = en hauteur, 2 = en profondeur ; v = la place du plan (depuis le centre ; depuis la planche pour la hauteur) ; tc = l'instant où elle est faite */
export type Coupe = {axe: 0 | 1 | 2; v: number; t0: number; tc: number; d: number};
/** d'abord de gauche à droite, puis de l'arrière vers l'avant, puis de bas en haut ; mêmes instants que le son (outils/physique/decoupe.py) */
export const lesCoupes = (axes: number[], R: number[], debut: number, dc: number): Coupe[] => {
  const total = axes[0] + axes[1] + axes[2], d = dc / total, L: Coupe[] = [];
  for (const axe of [0, 2, 1] as const) for (let i = 0; i < axes[axe]; i++) { const t0 = debut + dc * L.length / total, v = 2 * R[axe] * (i + 1) / (axes[axe] + 1); L.push({axe, v: axe === 1 ? v : v - R[axe], t0, tc: t0 + d * .55, d}); }
  return L;
};

/* ---------- où est le couteau ---------- */
/** p : son plan ; h : la hauteur du tranchant (ou, pour une coupe à plat, sa place de droite à gauche) ; ox, oy : ce qui l'écarte encore de l'image, en points */
export type Place = {axe: 0 | 1 | 2; p: number; h: number; ox: number; oy: number};
export type Geste = {L: Coupe[]; R: number[]; premiere: boolean};
const LOIN = [980, -760] as const, RAPIDE = .17;
const entree = (k: number): [number, number] => { const e = 1 - borne(k), c = e * e; return [LOIN[0] * c, LOIN[1] * c]; };   // k = 0 dehors, 1 arrivé
export const placeLame = (G: Geste, t: number): Place | null => {
  const {L, R} = G, n = L.length, H = 2 * R[1] + .16, dr = R[0] + .62, ga = -R[0] - .2, a = L[0], z = L[n - 1];
  if (t < a.tc) {   // il arrive (ou il attend déjà au-dessus, à la première image), puis il tombe
    const tombe = Math.min(.2, a.d * .55 + .06), haut = H + .2, k = borne((t - (a.tc - tombe)) / tombe), [ox, oy] = G.premiere ? [0, 0] : entree((t - .34) / .3); if (!G.premiere && t < .34) return null;
    return {axe: a.axe, p: a.v, h: haut * (1 - k * k) + (1 - k) * .03 * Math.sin(t * 4), ox, oy};
  }
  if (t >= z.tc) { const k = (t - z.tc) / .26, c = k * k; if (k > 1) return null; return z.axe === 1 ? {axe: 1, p: z.v, h: ga - 1.2 * k, ox: -1500 * c, oy: 420 * c} : {axe: z.axe, p: z.v, h: H * Math.sin(Math.min(1, k) * Math.PI / 2), ox: LOIN[0] * c, oy: LOIN[1] * c}; }
  let i = 0; while (i < n - 1 && t >= L[i + 1].tc) i++; const A = L[i], B = L[i + 1], u = (t - A.tc) / (B.tc - A.tc), d = B.tc - A.tc;
  if (A.axe === B.axe && A.axe !== 1) return {axe: A.axe, p: A.v + (B.v - A.v) * doux((u - .15) / .7), h: H * Math.sin(Math.PI * u), ox: 0, oy: 0};
  if (A.axe === B.axe) { const s = u < .45 ? 1 - (1 - u / .45) ** 2 : 1 - ((u - .45) / .55) ** 2; return {axe: 1, p: A.v + (B.v - A.v) * doux((u - .2) / .5), h: ga + (dr - ga) * s, ox: 0, oy: 0}; }
  // il change de sens : si c'est lent, il sort et revient ; sinon, le temps d'un éclair, il est déjà de l'autre côté
  const lent = d > RAPIDE; if (u < .5) { const k = u / .5, c = lent ? k * k : 0; return {axe: A.axe, p: A.v, h: H * Math.sin(Math.PI / 2 * k), ox: LOIN[0] * c, oy: LOIN[1] * c}; }
  const k = (u - .5) / .5, [ox, oy] = lent ? entree(k / .55) : [0, 0], c = lent ? borne((k - .5) / .5) : k; return B.axe === 1 ? {axe: 1, p: B.v, h: dr + (ga - dr) * c * c, ox, oy} : {axe: B.axe, p: B.v, h: H * (1 - c * c), ox, oy};
};

/* ---------- la photo d'une lame, étirée le long de son geste ---------- */
/** px : ses points (transparence comprise) ; x, y : son coin, en points de la vidéo ; k : combien de points de photo pour un point de vidéo */
export type Lame = {px: Uint8ClampedArray; l: number; h: number; x: number; y: number; k: number; bords: Int32Array; demi?: Lame};
const moitie = (px: Uint8ClampedArray, l: number, h: number) => { const L = l >> 1, H = h >> 1, d = new Uint8ClampedArray(L * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const p = (j * 2 * l + i * 2) * 4, Q = [p, p + 4, p + l * 4, p + l * 4 + 4], a = px[Q[0] + 3] + px[Q[1] + 3] + px[Q[2] + 3] + px[Q[3] + 3], o = (j * L + i) * 4; if (!a) continue; for (let c = 0; c < 3; c++) d[o + c] = (px[Q[0] + c] * px[Q[0] + 3] + px[Q[1] + c] * px[Q[1] + 3] + px[Q[2] + c] * px[Q[2] + 3] + px[Q[3] + c] * px[Q[3] + 3]) / a; d[o + 3] = a / 4; } return d; };
/** la lame, et la même deux fois plus petite : quand elle file, l'œil ne voit qu'une traînée, et l'image se calcule quatre fois plus vite */
export const preparerLame = (px: Uint8ClampedArray, l: number, h: number, x: number, y: number, k: number, entiere = true): Lame => {
  const bords = new Int32Array(h * 2); for (let j = 0; j < h; j++) { let a = 0, b = l - 1; while (a < l && px[(j * l + a) * 4 + 3] < 4) a++; while (b > a && px[(j * l + b) * 4 + 3] < 4) b--; bords[2 * j] = a; bords[2 * j + 1] = b; } return {px, l, h, x, y, k, bords, demi: entiere ? preparerLame(moitie(px, l, h), l >> 1, h >> 1, x, y, k / 2, false) : undefined};
};
/** où se pose le pied d'une lame (là où son tranchant touche le milieu de la planche ; à plat, sa hauteur de photo) */
const pied = (V: Vue, axe: number, p: number, h: number) => axe === 0 ? projeter(ECRAN, V, p, h, 0) : axe === 2 ? projeter(ECRAN, V, 0, h, p) : projeter(ECRAN, V, h, p, 0);
const PIED = [pied(VUE1, 0, 0, 0), pied(VUE1, 1, .95, 0), pied(VUE1, 2, 0, 0)];

/** une couche de peinture : r, v, b, a (déjà multipliés par a) pour chaque point d'un rectangle de l'écran */
export type Couche = {x: number; y: number; l: number; h: number; c: Float32Array};
let T0: Float32Array = new Float32Array(0), T1: Float32Array = T0, T2: Float32Array = T0;
const prendre = (T: Float32Array, n: number) => T.length >= n ? T : new Float32Array(Math.ceil(n * 1.15));

/** étale une couche le long d'une direction : `trajet` = où elle est, de proche en proche, pendant que l'image se prend (en points, depuis sa place) */
export const etaler = (C: Couche, trajet: [number, number][]): Couche => {
  let far = 0, fx = 0, fy = 0; for (const [x, y] of trajet) { const d = Math.hypot(x - trajet[0][0], y - trajet[0][1]); if (d > far) { far = d; fx = x - trajet[0][0]; fy = y - trajet[0][1]; } } const m0 = trajet[trajet.length >> 1];
  if (far < 1) { if (!m0[0] && !m0[1]) return C; return {...C, x: C.x + Math.round(m0[0]), y: C.y + Math.round(m0[1])}; }
  const debout = Math.abs(fy) >= Math.abs(fx), m = debout ? fx / fy : fy / fx, P = trajet.map(([x, y]) => debout ? y : x), S: [number, number][] = [], fin = P.length - 1, droit = P.every((p, i) => Math.abs(p - P[0] - (P[fin] - P[0]) * i / fin) < 1 + far * .05); for (let i = droit ? fin : 1; i <= fin; i++) { const av = P[droit ? 0 : i - 1]; let a = Math.min(av, P[i]), b = Math.max(av, P[i]); if (b - a < 1) { const c = (a + b) / 2; a = c - .5; b = c + .5; } S.push([a, b]); }
  const dMin = Math.floor(Math.min(...S.map((s) => s[0]))), dMax = Math.ceil(Math.max(...S.map((s) => s[1]))), {l, h} = C, w = 1 / S.length;
  if (debout) {   // des colonnes, un peu penchées si le geste penche : la colonne c passe par x = c + m × (y - milieu)
    const L = l, H = h + dMax - dMin, jm = h / 2; T1 = prendre(T1, (h + 1) * L * 4); const Q = T1; Q.fill(0, 0, L * 4);
    for (let j = 0; j < h; j++) { const s = m * (j - jm), si = Math.floor(s), f = s - si, o = j * L * 4; for (let i = 0; i < L; i++) { const a = i + si, k = o + i * 4, q = k + L * 4; for (let c = 0; c < 4; c++) { const v = m === 0 ? C.c[k + c] : (a >= 0 && a < L ? C.c[o + a * 4 + c] * (1 - f) : 0) + (a + 1 >= 0 && a + 1 < L ? C.c[o + a * 4 + 4 + c] * f : 0); Q[q + c] = Q[k + c] + v; } } }
    T2 = prendre(T2, H * L * 4); const R = T2; R.fill(0, 0, H * L * 4);
    for (let y = 0; y < H; y++) for (const [a, b] of S) {
      const p = y + dMin + .5 - a, q = y + dMin + .5 - b, g = w / (b - a), p0 = borne(Math.floor(p), 0, h), q0 = borne(Math.floor(q), 0, h), pf = p <= 0 || p >= h ? 0 : p - p0, qf = q <= 0 || q >= h ? 0 : q - q0; if (p <= 0 || q >= h) continue;
      const A = p0 * L * 4, B = Math.min(h, p0 + 1) * L * 4, D = q0 * L * 4, E = Math.min(h, q0 + 1) * L * 4, o = y * L * 4; for (let i = 0; i < L * 4; i++) { const v = Q[A + i] + (Q[B + i] - Q[A + i]) * pf - Q[D + i] - (Q[E + i] - Q[D + i]) * qf; if (v > 1e-4) R[o + i] += v * g; }
    }
    if (Math.abs(m) < .004) return {x: C.x + Math.round(m0[0]), y: C.y + dMin, l: L, h: H, c: R};
    // on redresse : chaque ligne retrouve sa place
    const ex = Math.ceil(Math.abs(m) * (H + Math.abs(dMin) + h)) + 2, W = L + 2 * ex; T0 = prendre(T0, H * W * 4); const Z = T0; Z.fill(0, 0, H * W * 4); for (let y = 0; y < H; y++) { const s = m * (y + dMin - jm), si = Math.floor(s), f = s - si; for (let i = 0; i < L; i++) { const k = (y * L + i) * 4, o = (y * W + i + si + ex) * 4; if (R[k + 3] <= 0) continue; for (let c = 0; c < 4; c++) { Z[o + c] += R[k + c] * (1 - f); Z[o + 4 + c] += R[k + c] * f; } } }
    return {x: C.x - ex, y: C.y + dMin, l: W, h: H, c: Z};
  }
  // des lignes, un peu penchées : la ligne r passe par y = r + m × (x - milieu)
  const L = l + dMax - dMin, im = l / 2, ey = Math.ceil(Math.abs(m) * (L + Math.abs(dMin) + l)) + 2, H = h + 2 * ey; T1 = prendre(T1, (l + 1) * 4); T2 = prendre(T2, H * L * 4); const Q = T1, R = T2; R.fill(0, 0, H * L * 4);
  for (let r = -ey; r < h + ey; r++) {
    let vide = true; Q.fill(0, 0, 4); for (let i = 0; i < l; i++) { const s = r + m * (i - im), j = Math.floor(s), f = s - j, k = i * 4; for (let c = 0; c < 4; c++) { const v = (j >= 0 && j < h ? C.c[(j * l + i) * 4 + c] * (1 - f) : 0) + (j + 1 >= 0 && j + 1 < h ? C.c[((j + 1) * l + i) * 4 + c] * f : 0); if (v > 0) vide = false; Q[k + 4 + c] = Q[k + c] + v; } } if (vide) continue;
    for (let x = 0; x < L; x++) { let v0 = 0, v1 = 0, v2 = 0, v3 = 0; for (const [a, b] of S) { const p = borne(x + dMin + .5 - a, 0, l), q = borne(x + dMin + .5 - b, 0, l); if (p <= q) continue; const g = w / (b - a), p0 = Math.min(l - 1, Math.floor(p)), q0 = Math.min(l - 1, Math.floor(q)), pf = p - p0, qf = q - q0, A = p0 * 4, D = q0 * 4; v0 += (Q[A] + (Q[A + 4] - Q[A]) * pf - Q[D] - (Q[D + 4] - Q[D]) * qf) * g; v1 += (Q[A + 1] + (Q[A + 5] - Q[A + 1]) * pf - Q[D + 1] - (Q[D + 5] - Q[D + 1]) * qf) * g; v2 += (Q[A + 2] + (Q[A + 6] - Q[A + 2]) * pf - Q[D + 2] - (Q[D + 6] - Q[D + 2]) * qf) * g; v3 += (Q[A + 3] + (Q[A + 7] - Q[A + 3]) * pf - Q[D + 3] - (Q[D + 7] - Q[D + 3]) * qf) * g; }
      if (v3 <= .01) continue; const s = r + m * (x + dMin - im) + ey, j = Math.floor(s), f = s - j, o = (j * L + x) * 4; if (j >= 0 && j < H) { const e = 1 - f; R[o] += v0 * e; R[o + 1] += v1 * e; R[o + 2] += v2 * e; R[o + 3] += v3 * e; } if (j + 1 >= 0 && j + 1 < H) { const q = o + L * 4; R[q] += v0 * f; R[q + 1] += v1 * f; R[q + 2] += v2 * f; R[q + 3] += v3 * f; } }
  }
  return {x: C.x + dMin, y: C.y - ey, l: L, h: H, c: R};
};

/** la lame à la taille et à la place de l'image (deux points voisins fondus) ; `marge` : ce qu'on garde autour de l'écran pour l'étaler */
const tirer = (P: Lame, axe: number, a: number[], ox: number, oy: number, marge: number, q: number): Couche | null => {
  const b = PIED[axe], g = a[2] / b[2] * a[3], X0 = a[0] + ox + (P.x - b[0]) * g, Y0 = a[1] + oy + (P.y - b[1]) * g, x0 = Math.max(-marge, Math.floor(X0)), y0 = Math.max(-marge, Math.floor(Y0)), x1 = Math.min(1080 / q + marge, Math.ceil(X0 + P.l / P.k * g)), y1 = Math.min(1920 / q + marge, Math.ceil(Y0 + P.h / P.k * g)), l = x1 - x0, h = y1 - y0; if (l <= 0 || h <= 0) return null;
  T0 = prendre(T0, l * h * 4); const c = T0, e = P.k / g, px = P.px, W = P.l; c.fill(0, 0, l * h * 4);
  for (let y = 0; y < h; y++) {
    const v = (y + y0 + .5 - Y0) * e - .5, j = Math.floor(v); if (j < 0 || j >= P.h - 1) continue; const fy = v - j, i0 = Math.min(P.bords[2 * j], P.bords[2 * j + 2]) - 1, i1 = Math.max(P.bords[2 * j + 1], P.bords[2 * j + 3]) + 1, xa = Math.max(0, Math.floor((i0 + .5) / e + X0 - x0)), xb = Math.min(l - 1, Math.ceil((i1 + .5) / e + X0 - x0));
    for (let x = xa; x <= xb; x++) {
      const u = (x + x0 + .5 - X0) * e - .5, i = Math.floor(u); if (i < 0 || i >= W - 1) continue; const fx = u - i, k = (j * W + i) * 4, m = k + W * 4, A = px[k + 3] * (1 - fx) * (1 - fy) / 255, B = px[k + 7] * fx * (1 - fy) / 255, C = px[m + 3] * (1 - fx) * fy / 255, D = px[m + 7] * fx * fy / 255, s = A + B + C + D; if (s <= 0) continue;
      const o = (y * l + x) * 4; c[o] = px[k] * A + px[k + 4] * B + px[m] * C + px[m + 4] * D; c[o + 1] = px[k + 1] * A + px[k + 5] * B + px[m + 1] * C + px[m + 5] * D; c[o + 2] = px[k + 2] * A + px[k + 6] * B + px[m + 2] * C + px[m + 6] * D; c[o + 3] = s;
    }
  }
  return {x: x0, y: y0, l, h, c};
};

/** une image à poser : son coin, sa taille en points, et de combien l'agrandir (2 = calculée deux fois plus petite) */
export type Image = {x: number; y: number; l: number; h: number; d: Uint8ClampedArray; q: number};
/** au-delà de ce chemin pendant une image (en points), on calcule deux fois plus petit : tout est déjà une traînée */
const FILE = 24;
/** l'image du couteau, prête à être posée sur la cuisine ; E = la scène déjà peinte (ce qui est devant lui le cache), ou rien */
export const peindreLame = (P: Lame, V: Vue, L: Place[], E: Ecran | null): Image | null => {
  const m = L[L.length >> 1], a = pied(V, m.axe, m.p, m.h), memes = L.filter((q) => q.axe === m.axe), T0 = memes.map((q): [number, number] => { const b = pied(V, q.axe, q.p, q.h); return [b[0] + q.ox - a[0] - m.ox, b[1] + q.oy - a[1] - m.oy]; }), loin = Math.max(...T0.map(([x, y]) => Math.hypot(x, y))), Q = loin * 2 > FILE ? 2 : 1, T = T0.map(([x, y]): [number, number] => [x / Q, y / Q]);
  const C0 = tirer(Q === 2 ? P.demi! : P, m.axe, [a[0] / Q, a[1] / Q, a[2], V.zoom / Q], m.ox / Q, m.oy / Q, Math.ceil(loin / Q) + 4, Q); if (!C0) return null; const C = etaler(C0, T), de = Q - 1, x0 = Math.max(-de, C.x), y0 = Math.max(-de, C.y), x1 = Math.min(1080 / Q + de, C.x + C.l), y1 = Math.min(1920 / Q + de, C.y + C.h), l = x1 - x0, h = y1 - y0; if (l <= 0 || h <= 0) return null;   // de : agrandi, le bord de l'écran s'appuie sur un vrai voisin
  const d = new Uint8ClampedArray(l * h * 4); let F: number[] | null = null;
  if (E && !m.ox && !m.oy) { const [p, q, r] = m.axe === 0 ? [[m.p, 0, -1], [m.p, 0, 1], [m.p, 2, 0]] : m.axe === 2 ? [[-1, 0, m.p], [1, 0, m.p], [0, 2, m.p]] : [[-1, m.p, 0], [1, m.p, 0], [0, m.p, 1]], A = projeter(ECRAN, V, p[0], p[1], p[2]), B = projeter(ECRAN, V, q[0], q[1], q[2]), D = projeter(ECRAN, V, r[0], r[1], r[2]), ux = B[0] - A[0], uy = B[1] - A[1], vx = D[0] - A[0], vy = D[1] - A[1], det = ux * vy - uy * vx, i = B[2] - A[2], j = D[2] - A[2], gx = (i * vy - j * uy) / det, gy = (j * ux - i * vx) / det; F = [gx, gy, A[2] - gx * A[0] - gy * A[1]]; }   // sa distance, en chaque point de l'écran
  for (let y = 0; y < h; y++) {
    const s = (y + y0 - C.y) * C.l * 4, Y = (y + y0) * Q, ey = E ? (Y - E.y0) * E.q : -1, pas = E ? E.q * Q >> 1 : 1, bas = E ? pas * E.l : 0, dans = F !== null && ey >= 0 && ey + pas < E!.h;
    for (let x = 0; x < l; x++) {
      const k = s + (x + x0 - C.x) * 4; let A = C.c[k + 3]; if (A < .003) continue; const o = (y * l + x) * 4, r = 1 / A; if (A > 1) A = 1;
      if (dans) { const X = (x + x0) * Q, ex = (X - E!.x0) * E!.q, z = E!.z, p = ey * E!.l + ex, w = F![0] * (X + Q / 2) + F![1] * (Y + Q / 2) + F![2]; let v = 0; if (ex >= 0 && ex + pas < E!.l) { if (z[p] <= w) v++; if (z[p + pas] <= w) v++; if (z[p + bas] <= w) v++; if (z[p + bas + pas] <= w) v++; if (!v) continue; A *= v / 4; } }
      d[o] = C.c[k] * r; d[o + 1] = C.c[k + 1] * r; d[o + 2] = C.c[k + 2] * r; d[o + 3] = A * 255;
    }
  }
  return {x: x0 * Q, y: y0 * Q, l, h, d, q: Q};
};

/** son ombre sur la planche : une bande douce, du côté opposé à la fenêtre, plus légère quand il monte ; elle assombrit la carte de lumière C (rend une copie) */
export const ombreLame = (C: Float32Array, m: Place): Float32Array => {
  if (Math.abs(m.ox) > 420) return C; const h = m.axe === 1 ? m.p : m.h, y = h + .3, dx = -JOUR[0] / JOUR[1] * y, dz = -JOUR[2] / JOUR[1] * y, [xa, za, xb, zb] = m.axe === 0 ? [m.p, -1.6, m.p, 3.3] : m.axe === 2 ? [-1.6, m.p, 3.3, m.p] : [m.h + .4, -1.6, m.h + .4, 3.3], ox = m.ox / 300, R = new Float32Array(C), r0 = m.axe === 1 ? .42 : .06, r1 = r0 + .14 + .16 * h, f = .46 / (1 + 1.1 * h), ux = xb - xa, uz = zb - za, n = ux * ux + uz * uz;
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = (i + .5) * PAS - RX - dx - ox - xa, z = (j + .5) * PAS - RZ - dz - za, t = borne((x * ux + z * uz) / n), d = Math.hypot(x - t * ux, z - t * uz); if (d < r1) R[j * GX + i] *= 1 - f * (1 - doux((d - r0) / (r1 - r0))); }
  return R;
};

/** la scène (transparente) étirée le long d'un geste, prête à poser. D : ses points, sur l points de large, à partir de la ligne y ; un geste rapide se calcule deux fois plus petit */
export const filer = (D: Uint8ClampedArray, x: number, y: number, l: number, h: number, trajet: [number, number][]): Image | null => {
  if (h < 2) return null; const Q = Math.max(...trajet.map(([a, b]) => Math.hypot(a, b))) * 2 > FILE ? 2 : 1, L = l / Q, H = Math.floor(h / Q); T0 = prendre(T0, L * H * 4); const c = T0;
  if (Q === 1) for (let i = 0; i < l * h * 4; i += 4) { const a = D[i + 3] / 255; c[i] = D[i] * a; c[i + 1] = D[i + 1] * a; c[i + 2] = D[i + 2] * a; c[i + 3] = a; }
  else for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < L; i++, o += 4) { const p = (j * 2 * l + i * 2) * 4, q = p + l * 4, a = D[p + 3], b = D[p + 7], d = D[q + 3], e = D[q + 7], s = a + b + d + e; if (!s) { c[o] = c[o + 1] = c[o + 2] = c[o + 3] = 0; continue; } for (let k = 0; k < 3; k++) c[o + k] = (D[p + k] * a + D[p + 4 + k] * b + D[q + k] * d + D[q + 4 + k] * e) / 1020; c[o + 3] = s / 1020; }
  const C = etaler({x: x / Q, y: y / Q, l: L, h: H, c}, trajet.map(([a, b]) => [a / Q, b / Q])), de = Q - 1, x0 = Math.max(-de, Math.ceil(C.x)), y0 = Math.max(-de, Math.ceil(C.y)), w = Math.min(1080 / Q + de, C.x + C.l) - x0, t = Math.min(1920 / Q + de, C.y + C.h) - y0; if (w < 1 || t < 1) return null; const lw = Math.floor(w), th = Math.floor(t), d = new Uint8ClampedArray(lw * th * 4), dx = x0 - Math.ceil(C.x), dy = y0 - Math.ceil(C.y);
  for (let j = 0; j < th; j++) for (let i = 0; i < lw; i++) { const k = ((j + dy) * C.l + i + dx) * 4, A = C.c[k + 3]; if (!(A >= .003)) continue; const o = (j * lw + i) * 4, r = 1 / A; d[o] = C.c[k] * r; d[o + 1] = C.c[k + 1] * r; d[o + 2] = C.c[k + 2] * r; d[o + 3] = Math.min(1, A) * 255; }
  return {x: x0 * Q, y: y0 * Q, l: lw, h: th, d, q: Q};
};
/** de combien de points un geste a bougé, de proche en proche, autour de son milieu */
export const trajetDe = (V: Vue, L: Place[]): [number, number][] => { const m = L[L.length >> 1], a = pied(V, m.axe, m.p, m.h); return L.map((q) => { const b = pied(V, q.axe, q.p, q.h); return [b[0] - a[0], b[1] - a[1]]; }); };
