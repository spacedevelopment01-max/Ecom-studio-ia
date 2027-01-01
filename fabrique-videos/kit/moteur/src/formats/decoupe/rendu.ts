/* rendu.ts : la découpe satisfaisante, peinte point par point. Aucune 3D de la carte graphique : elle se monte sur n'importe quel ordinateur.
   La caméra est fixe, la même que celle de l'atelier (fabrique-videos/atelier3d/decoupes.py). Chaque morceau est fait de petites faces ; la
   plus proche cache les autres ; tout est peint deux fois plus grand, puis réduit : les bords sont nets. */

export const AZ = 36 * Math.PI / 180, PENTE = 23 * Math.PI / 180, DIST = 12, PXU = 300, HAUT = 1.02;
const ca = Math.cos(AZ), sa = Math.sin(AZ), cp = Math.cos(PENTE), sp = Math.sin(PENTE);
/** la caméra vue depuis la planche (x le long du fruit, y en haut, z vers nous) : sa droite, son dessus, son devant */
export const DROITE = [ca, 0, sa], DESSUS = [sa * sp, cp, -ca * sp], DEVANT = [sa * cp, -sp, -ca * cp];
/** où est la fenêtre de la cuisine, vue depuis la planche */
export const JOUR = (() => { const X = -6.2, Y = -2.6, Z = 5.7, v = [X * ca + Y * sa, Z, X * sa - Y * ca], n = Math.hypot(v[0], v[1], v[2]); return v.map((q) => q / n); })();

export type Vue = {zoom: number; cx: number; cy: number};
/** x0, y0 : le coin de la zone peinte, en points de l'écran ; l, h : sa taille, déjà multipliée par q */
/** haut, bas : les lignes déjà peintes (on n'efface et on ne réduit qu'elles) */
export type Ecran = {l: number; h: number; q: number; x0: number; y0: number; px: Uint32Array; z: Float32Array; haut: number; bas: number};
export const ecranVide = (x0: number, y0: number, l: number, h: number, q = 2): Ecran => ({l: l * q, h: h * q, q, x0, y0, px: new Uint32Array(l * h * q * q), z: new Float32Array(l * h * q * q), haut: h * q, bas: -1});
export const effacer = (E: Ecran) => { if (E.bas >= E.haut) { E.px.fill(0, E.haut * E.l, (E.bas + 1) * E.l); E.z.fill(0, E.haut * E.l, (E.bas + 1) * E.l); } E.haut = E.h; E.bas = -1; };
export const lignes = (E: Ecran, a: number, b: number) => { if (a < E.haut) E.haut = a; if (b > E.bas) E.bas = b; };

/** un point de la planche -> [x, y] en points de la zone peinte, et 1 / distance (plus grand = plus près) */
export const projeter = (E: Ecran, V: Vue, x: number, y: number, z: number): [number, number, number] => {
  const w = DIST + x * DEVANT[0] + (y - HAUT) * DEVANT[1] + z * DEVANT[2], k = PXU * DIST * V.zoom / w;
  return [(V.cx + (x * DROITE[0] + z * DROITE[2]) * k - E.x0) * E.q, (V.cy - (x * DESSUS[0] + (y - HAUT) * DESSUS[1] + z * DESSUS[2]) * k - E.y0) * E.q, 1 / w];
};
/** l'inverse, sur un plan horizontal à la hauteur y : [x, z] */
export const auSol = (V: Vue, X: number, Y: number, y = 0): [number, number] => {
  const a = (X - V.cx) / (PXU * DIST * V.zoom), b = -(Y - V.cy) / (PXU * DIST * V.zoom), h = y - HAUT;
  // droite·p = a·w ; dessus·p = b·w ; w = DIST + devant·p, avec p = (x, h, z)
  const m = DROITE[0] - a * DEVANT[0], n = DROITE[2] - a * DEVANT[2], p = a * (DIST + h * DEVANT[1]);
  const q = DESSUS[0] - b * DEVANT[0], r = DESSUS[2] - b * DEVANT[2], s = b * (DIST + h * DEVANT[1]) - h * DESSUS[1], d = m * r - n * q;
  return [(p * r - n * s) / d, (m * s - p * q) / d];
};

/* une face : un parallélogramme (coin, côté u, côté v ; x, y en points, i = 1 / distance), son image (off, et de combien avancer pour un pas
   en u et en v ; nu, nv = le nombre de points de l'image dans chaque sens), la lumière qu'elle reçoit (r, v, b ; 256 = la couleur telle
   quelle), l'éclat mouillé (sr, sv, sb), et la clarté de coin en coin (m0, mu, mv). Un point d'image à 0 = rien (hors du fruit).
   bornes : des droites en plus, [c, cu, cv] ≥ 0. */
export const BORNES = new Float64Array(36);
export function face(E: Ecran, x0: number, y0: number, i0: number, ux: number, uy: number, ui: number, vx: number, vy: number, vi: number, T: Uint32Array, off: number, pu: number, pv: number, nu: number, nv: number,
  gr: number, gv: number, gb: number, sr: number, sv: number, sb: number, m0 = 1, mu = 0, mv = 0, nb = 0, e0 = 1, eu = 0, ev = 0) {
  const det = ux * vy - uy * vx; if (det > -.02) return;   // vue de dos, ou par la tranche
  const l = E.l, h = E.h, Z = E.z, P = E.px, a = uy < 0 ? uy : 0, b = vy < 0 ? vy : 0, c = uy > 0 ? uy : 0, d = vy > 0 ? vy : 0;
  let ya = Math.ceil(y0 + a + b - .5), yb = Math.floor(y0 + c + d - .5); if (ya < 0) ya = 0; if (yb >= h) yb = h - 1; if (ya > yb) return; if (ya < E.haut) E.haut = ya; if (yb > E.bas) E.bas = yb;
  const du = vy / det, dv = -uy / det, duy = -vx / det, dvy = ux / det, di = ui * du + vi * dv, dm = mu * du + mv * dv, FU = nu * 65536, FV = nv * 65536, DU = Math.round(du * FU), DV = Math.round(dv * FV), plat = mu === 0 && mv === 0 && eu === 0 && ev === 0, de = eu * du + ev * dv;
  const gr0 = gr * m0, gv0 = gv * m0, gb0 = gb * m0, gR = gr0 | 0, gV = gv0 | 0, gB = gb0 | 0;
  for (let y = ya; y <= yb; y++) {
    const yy = y + .5 - y0, u0 = yy * duy + (.5 - x0) * du, v0 = yy * dvy + (.5 - x0) * dv; let xa = 0, xb = l - 1;
    if (du > 1e-9) { const p = Math.ceil(-u0 / du), q = Math.ceil((1 - u0) / du) - 1; if (p > xa) xa = p; if (q < xb) xb = q; } else if (du < -1e-9) { const p = Math.floor((1 - u0) / du) + 1, q = Math.floor(-u0 / du); if (p > xa) xa = p; if (q < xb) xb = q; } else if (u0 < 0 || u0 >= 1) continue;
    if (dv > 1e-9) { const p = Math.ceil(-v0 / dv), q = Math.ceil((1 - v0) / dv) - 1; if (p > xa) xa = p; if (q < xb) xb = q; } else if (dv < -1e-9) { const p = Math.floor((1 - v0) / dv) + 1, q = Math.floor(-v0 / dv); if (p > xa) xa = p; if (q < xb) xb = q; } else if (v0 < 0 || v0 >= 1) continue;
    for (let k = 0; k < nb && xa <= xb; k++) {
      const c1 = BORNES[k * 3 + 1], c2 = BORNES[k * 3 + 2], A = c1 * du + c2 * dv, B = BORNES[k * 3] + c1 * u0 + c2 * v0;
      if (A > 1e-12) { const p = Math.ceil(-B / A); if (p > xa) xa = p; } else if (A < -1e-12) { const q = Math.floor(-B / A); if (q < xb) xb = q; } else if (B < 0) xb = -1;
    }
    if (xa > xb) continue;
    const u = u0 + xa * du, v = v0 + xa * dv; let p = y * l + xa, i = i0 + u * ui + v * vi, U = Math.floor(u * FU), W = Math.floor(v * FV); const e = y * l + xb;
    if (U < 0) U = 0; if (W < 0) W = 0; if (U + DU * (xb - xa) >= FU) U -= U + DU * (xb - xa) - FU + 1; if (W + DV * (xb - xa) >= FV) W -= W + DV * (xb - xa) - FV + 1; if (DU < 0 && U + DU * (xb - xa) < 0) U -= U + DU * (xb - xa); if (DV < 0 && W + DV * (xb - xa) < 0) W -= W + DV * (xb - xa);
    if (plat) for (; p <= e; p++, i += di, U += DU, W += DV) {
      if (i <= Z[p]) continue; const t = T[off + (U >> 16) * pu + (W >> 16) * pv]; if (t === 0) continue; const g = t >>> 24;
      let R = ((t & 255) * gR + g * sr) >> 8, G = ((t >> 8 & 255) * gV + g * sv) >> 8, B = ((t >> 16 & 255) * gB + g * sb) >> 8; if (R > 255) R = 255; if (G > 255) G = 255; if (B > 255) B = 255; Z[p] = i; P[p] = 0xff000000 | B << 16 | G << 8 | R;
    } else for (let m = m0 + u * mu + v * mv, s = e0 + u * eu + v * ev; p <= e; p++, i += di, U += DU, W += DV, m += dm, s += de) {
      if (i <= Z[p]) continue; const t = T[off + (U >> 16) * pu + (W >> 16) * pv]; if (t === 0) continue; const g = s > 0 ? (t >>> 24) * s : 0;
      let R = ((t & 255) * gr * m + g * sr) >> 8, G = ((t >> 8 & 255) * gv * m + g * sv) >> 8, B = ((t >> 16 & 255) * gb * m + g * sb) >> 8; if (R > 255) R = 255; if (G > 255) G = 255; if (B > 255) B = 255; Z[p] = i; P[p] = 0xff000000 | B << 16 | G << 8 | R;
    }
  }
}

/* une face qui porte le bord du fruit : D donne la profondeur (1 = la peau) sur une grille plus lâche ; le bord est calculé en chaque point, il est donc
   toujours net. (gx, gy) : le coin de la face dans cette grille ; droit = u suit les lignes de l'image. seuil : où commence le trait de peau, de la couleur (pr, pv, pb). */
export function faceBord(E: Ecran, x0: number, y0: number, i0: number, ux: number, uy: number, ui: number, vx: number, vy: number, vi: number, T: Uint32Array, off: number, pas: number, n: number, droit: boolean, D: Float32Array, doff: number, dl: number, gx: number, gy: number, G: number, seuil: number,
  gr: number, gv: number, gb: number, sr: number, sv: number, sb: number, pr: number, pv: number, pb: number, m0 = 1, mu = 0, mv = 0) {
  const det = ux * vy - uy * vx; if (det > -.02) return; const l = E.l, h = E.h, Z = E.z, P = E.px, a = uy < 0 ? uy : 0, b = vy < 0 ? vy : 0, c = uy > 0 ? uy : 0, d = vy > 0 ? vy : 0;
  let ya = Math.ceil(y0 + a + b - .5), yb = Math.floor(y0 + c + d - .5); if (ya < 0) ya = 0; if (yb >= h) yb = h - 1; if (ya > yb) return; if (ya < E.haut) E.haut = ya; if (yb > E.bas) E.bas = yb;
  const du = vy / det, dv = -uy / det, duy = -vx / det, dvy = ux / det, di = ui * du + vi * dv, dm = mu * du + mv * dv, dX = (droit ? du : dv) * n, dY = (droit ? dv : du) * n;
  for (let y = ya; y <= yb; y++) {
    const yy = y + .5 - y0, u0 = yy * duy + (.5 - x0) * du, v0 = yy * dvy + (.5 - x0) * dv; let xa = 0, xb = l - 1;
    if (du > 1e-9) { const p = Math.ceil(-u0 / du), q = Math.ceil((1 - u0) / du) - 1; if (p > xa) xa = p; if (q < xb) xb = q; } else if (du < -1e-9) { const p = Math.floor((1 - u0) / du) + 1, q = Math.floor(-u0 / du); if (p > xa) xa = p; if (q < xb) xb = q; } else if (u0 < 0 || u0 >= 1) continue;
    if (dv > 1e-9) { const p = Math.ceil(-v0 / dv), q = Math.ceil((1 - v0) / dv) - 1; if (p > xa) xa = p; if (q < xb) xb = q; } else if (dv < -1e-9) { const p = Math.floor((1 - v0) / dv) + 1, q = Math.floor(-v0 / dv); if (p > xa) xa = p; if (q < xb) xb = q; } else if (v0 < 0 || v0 >= 1) continue;
    if (xa > xb) continue; const u = u0 + xa * du, v = v0 + xa * dv; let p = y * l + xa, i = i0 + u * ui + v * vi, X = (droit ? u : v) * n, Y = (droit ? v : u) * n, m = m0 + u * mu + v * mv; const e = y * l + xb;
    for (; p <= e; p++, i += di, X += dX, Y += dY, m += dm) {
      if (i <= Z[p]) continue; const x = (gx + X - .5) / G, z = (gy + Y - .5) / G, I = x < 0 ? 0 : x | 0, J = z < 0 ? 0 : z | 0, fx = x - I, fy = z - J, k = doff + J * dl + I, w = (D[k] * (1 - fx) + D[k + 1] * fx) * (1 - fy) + (D[k + dl] * (1 - fx) + D[k + dl + 1] * fx) * fy; if (w > 1) continue;
      let R, V, B; if (w > seuil) { R = pr * gr * m >> 8; V = pv * gv * m >> 8; B = pb * gb * m >> 8; } else { const tx = X < 0 ? 0 : X >= n ? n - 1 : X | 0, ty = Y < 0 ? 0 : Y >= n ? n - 1 : Y | 0, t = T[off + ty * pas + tx], g = t >>> 24; R = ((t & 255) * gr * m + g * sr) >> 8; V = ((t >> 8 & 255) * gv * m + g * sv) >> 8; B = ((t >> 16 & 255) * gb * m + g * sb) >> 8; }
      if (R > 255) R = 255; if (V > 255) V = 255; if (B > 255) B = 255; Z[p] = i; P[p] = 0xff000000 | B << 16 | V << 8 | R;
    }
  }
}

/* la lumière de la cuisine, mesurée dans l'atelier : pour une face qui regarde dans une direction, ce qui lui vient de la fenêtre et du reste
   de la pièce (sur une chair blanche), et l'éclat d'une face mouillée. */
export type Lumiere = {g: number; chair_fenetre: number[]; chair_reste: number[]; mouille_fenetre: number[]; mouille_reste: number[]};
/** la partie droite de la courbe reste telle quelle ; au-dessus, la clarté s'arrondit au lieu de brûler */
const epaule = (v: number) => v < .8 ? v : .8 + .42 * (1 - Math.exp((.8 - v) / .42));
const OEIL = 1 / 2.2, CHAUD = [1.10, 1.0, .82];     // à l'ombre, c'est la planche et la chair d'à côté qui éclairent : une lumière chaude, jamais un gris froid
/** remplit R : [r, v, b] = ce qui multiplie la couleur (256 = telle quelle), [3, 4, 5] = l'éclat ; jour = la part de fenêtre vue (0 à 1),
    creux = la part de ciel vue ; tendre = la part de lumière qui traverse la chair (0 à 1) */
export const eclairer = (S: Lumiere, nx: number, ny: number, nz: number, jour: number, creux: number, tendre: number, R: Float64Array) => {
  const X = nx * DROITE[0] + ny * DROITE[1] + nz * DROITE[2], Y = nx * DESSUS[0] + ny * DESSUS[1] + nz * DESSUS[2], G = S.g, a = Math.max(0, Math.min(G - 1.001, (X + 1) / 2 * (G - 1))), b = Math.max(0, Math.min(G - 1.001, (1 - Y) / 2 * (G - 1))), i = Math.floor(a), j = Math.floor(b), fx = a - i, fy = b - j, k = (j * G + i) * 3, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, q = G * 3;
  for (let c = 0; c < 3; c++) {
    const K = k + c, lire = (T: number[]) => T[K] * w0 + T[K + 3] * w1 + T[K + q] * w2 + T[K + q + 3] * w3, d = lire(S.chair_fenetre) * jour + lire(S.chair_reste) * creux * CHAUD[c], m = [.86, .80, .72][c] * (.35 + .65 * jour) * (.4 + .6 * creux);
    R[c] = 256 * Math.pow(epaule(d * (1 - tendre) + m * tendre), OEIL); R[c + 3] = 256 * Math.pow(Math.min(1.2, lire(S.mouille_fenetre) * jour + lire(S.mouille_reste) * creux), OEIL);
  }
};

/* le relief de ce qu'il y a sur la planche, vu de dessus : il dit où la fenêtre est cachée (les ombres) et où la lumière entre mal (les creux) */
export const RX = 2.7, RZ = 2.1, PAS = .04, GX = Math.round(2 * RX / PAS), GZ = Math.round(2 * RZ / PAS);
const DIRS_JOUR = [-16, 0, 16].map((d) => { const a = Math.atan2(JOUR[2], JOUR[0]) + d * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; }), DIRS_CIEL = Array.from({length: 8}, (_, k) => [Math.cos(k * Math.PI / 4 + .2), Math.sin(k * Math.PI / 4 + .2)]);
const PAS_JOUR = [.06, .12, .2, .3, .44, .62, .86, 1.2, 1.7], PAS_CIEL = [.06, .14, .28, .52, .9];
const haut = (H: Float32Array, x: number, z: number) => { const i = Math.floor((x + RX) / PAS), j = Math.floor((z + RZ) / PAS); return i < 0 || j < 0 || i >= GX || j >= GZ ? 0 : H[j * GX + i]; };
const ELEV = Math.asin(JOUR[1]), E0 = ELEV - .27, E1 = ELEV + .27;
/** la part de la fenêtre qu'on voit depuis ce point (0 à 1) */
export const partJour = (H: Float32Array, x: number, y: number, z: number) => { let s = 0; for (const [a, b] of DIRS_JOUR) { let t = -9; for (const d of PAS_JOUR) { const p = (haut(H, x + a * d, z + b * d) - y) / d; if (p > t) t = p; } const e = t <= 0 ? 0 : Math.atan(t); s += e <= E0 ? 1 : e >= E1 ? 0 : (E1 - e) / (E1 - E0); } return s / 3; };
/** la part de ciel qu'on voit depuis ce point (0 à 1) */
export const partCiel = (H: Float32Array, x: number, y: number, z: number) => { let s = 0; for (const [a, b] of DIRS_CIEL) { let t = 0; for (const d of PAS_CIEL) { const p = (haut(H, x + a * d, z + b * d) - y) / d; if (p > t) t = p; } s += 1 - t * t / (1 + t * t); } return s / 8; };

/** la lumière qui reste sur la planche, vue de dessus (1 = pleine lumière) : à l'ombre de H ; sous un morceau, jamais tout à fait noir */
export const ombreDe = (H: Float32Array): Float32Array => {
  const C = new Float32Array(GX * GZ).fill(1); let a = 0; for (; a < H.length; a++) if (H[a] > 0) break; if (a === H.length) return C;
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = (i + .5) * PAS - RX, z = (j + .5) * PAS - RZ; C[j * GX + i] = .16 + .84 * (.34 * partCiel(H, x, 0, z) + .66 * partJour(H, x, 0, z)); }
  return adoucir(C);
};
const adoucir = (C: Float32Array) => { const R = new Float32Array(C.length).fill(1); for (let j = 1; j < GZ - 1; j++) for (let i = 1; i < GX - 1; i++) { const k = j * GX + i; R[k] = (C[k] * 4 + (C[k - 1] + C[k + 1] + C[k - GX] + C[k + GX]) * 2 + C[k - GX - 1] + C[k - GX + 1] + C[k + GX - 1] + C[k + GX + 1]) / 16; } return R; };

/** l'ombre portée sur l'écran : une petite image (un point pour 4) de la clarté qui reste, de 0 à 1 */
export const ombreAuSol = (E: Ecran, V: Vue, C: Float32Array) => {
  const L = Math.ceil(E.l / E.q / 4) + 2, M = Math.ceil(E.h / E.q / 4) + 2, S = new Float32Array(L * M); let haut = 1e9, bas = -1;
  for (let j = 0; j < M; j++) for (let i = 0; i < L; i++) {
    const [x, z] = auSol(V, E.x0 + i * 4, E.y0 + j * 4), a = (x + RX) / PAS - .5, b = (z + RZ) / PAS - .5, p = Math.floor(a), q = Math.floor(b); let s = 1;
    if (p >= 0 && q >= 0 && p < GX - 1 && q < GZ - 1) { const fx = a - p, fy = b - q, k = q * GX + p; s = (C[k] * (1 - fx) + C[k + 1] * fx) * (1 - fy) + (C[k + GX] * (1 - fx) + C[k + GX + 1] * fx) * fy; }
    if (s < .998) { if (j < haut) haut = j; if (j > bas) bas = j; } S[j * L + i] = Math.pow(s, OEIL);
  }
  return {S, L, M, haut: haut * 4 - 4, bas: bas * 4 + 4};
};

/** réduit la zone peinte (q × q points pour un) et y ajoute l'ombre : une image transparente, à poser sur la photo de la cuisine */
export const reduire = (E: Ecran, O: {S: Float32Array; L: number; haut: number; bas: number} | null, D: Uint8ClampedArray): [number, number] => {
  const L = E.l / E.q, H = E.h / E.q, P = E.px, l = E.l, a0 = Math.max(0, Math.min(H, E.haut >> 1, O ? O.haut : H)), b0 = Math.min(H - 1, Math.max(E.bas >> 1, O ? O.bas : -1)); D.fill(0, 0, a0 * L * 4); D.fill(0, Math.max(a0, b0 + 1) * L * 4);
  for (let y = a0; y <= b0; y++) {
    const fy = (y & 3) / 4, jo = (y >> 2) * (O ? O.L : 0);
    for (let x = 0; x < L; x++) {
      const k = (y * L + x) * 4, p = y * 2 * l + x * 2, a = P[p], b = P[p + 1], c = P[p + l], d = P[p + l + 1], n = (a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0);
      if (n === 4) { D[k] = ((a & 255) + (b & 255) + (c & 255) + (d & 255) + 2) >> 2; D[k + 1] = ((a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255) + 2) >> 2; D[k + 2] = ((a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255) + 2) >> 2; D[k + 3] = 255; continue; }
      let s = 1; if (O) { const i = jo + (x >> 2), fx = (x & 3) / 4, S = O.S; s = (S[i] * (1 - fx) + S[i + 1] * fx) * (1 - fy) + (S[i + O.L] * (1 - fx) + S[i + O.L + 1] * fx) * fy; }
      if (n === 0) { D[k] = 16; D[k + 1] = 8; D[k + 2] = 6; D[k + 3] = (1 - s) * 255; continue; }
      const v = n / 4, A = 1 - (1 - v) * s, q = v / A / n;
      D[k] = ((a & 255) + (b & 255) + (c & 255) + (d & 255)) * q; D[k + 1] = ((a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255)) * q; D[k + 2] = ((a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255)) * q; D[k + 3] = A * 255;
    }
  }
  return [a0, b0];
};
