/* morceaux.ts : ce que donne une manche. L'objet coupé par ses plans, chaque morceau avec sa vraie forme (un bout de peau, une face de chair),
   où il tombe, comment il tourne, où il se pose dans le tas. Tout vient des chiffres de medias/decoupe.json : rien n'est tiré au hasard ailleurs. */
import {eclairer, face, faceBord, partCiel, partJour, projeter, BORNES, DEVANT, DIST, DROITE, GX, GZ, HAUT, PAS, PXU, RX, RZ, type Ecran, type Lumiere, type Vue} from './rendu';
import {chairDe, INTERIEURS} from './chairs';

/** la forme d'un objet, relevée dans l'atelier : la distance du centre à la peau dans 96 × 48 directions, et ses demi-tailles */
export type Forme = {R: [number, number, number]; rayons: number[]};
export const NU = 96, NV = 48;
export const des = (graine: number) => { let s = Math.abs(Math.round(graine)) % 2147483646 + 1; for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; };

/** la distance à la peau dans la direction (x, y, z) */
export const rayon = (F: Forme, x: number, y: number, z: number) => {
  const T = F.rayons, r = Math.sqrt(x * x + y * y + z * z); if (r < 1e-9) return T[0]; let u = Math.atan2(z, x) / (2 * Math.PI) * NU - .5, v = Math.acos(y / r) / Math.PI * NV - .5; if (u < 0) u += NU; v = v < 0 ? 0 : v > NV - 1.001 ? NV - 1.001 : v;
  const i = Math.floor(u) % NU, j = Math.floor(v), a = u - Math.floor(u), b = v - j, I = i + 1 === NU ? 0 : i + 1, k = j * NU; return (T[k + i] * (1 - a) + T[k + I] * a) * (1 - b) + (T[k + NU + i] * (1 - a) + T[k + NU + I] * a) * b;
};
/** 0 au centre, 1 sur la peau, plus grand dehors */
export const profondeur = (F: Forme, x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z) / rayon(F, x, y, z);

export type Morceaux = {
  n: number; k: [number, number, number]; s: [number, number, number]; cote: number; monte: number; F: Forme;
  de: Int32Array;            // pour chaque case, son morceau (une miette est rattachée à son voisin)
  cel: Int32Array; bord: Uint8Array;       // la case de chaque morceau ; 1 = il porte de la peau
  a: Float32Array; b: Float32Array; axe: Float32Array; ang: Float32Array; fin: Float32Array;   // départ, arrivée (3 par morceau), l'axe et l'angle du tour complet, l'orientation posée (9)
  t: Float32Array; emp: (Empreinte | null)[];     // quand il se détache ; la place qu'il prend, vu de dessus (les gros)
  jour: Float32Array; creux: Float32Array; peau: Int32Array[] | null;
};
export const CHUTE = .55;

/** les cases gardées : un morceau existe s'il a assez de chair (au moins un point sur 27) ; même règle que outils/physique/decoupe.py */
export const casesDe = (F: Forme, axes: [number, number, number]) => {
  const k = axes.map((v) => v + 1) as [number, number, number], s = k.map((v, c) => 2 * F.R[c] / v), garde = new Uint8Array(k[0] * k[1] * k[2]), P = [-.36, 0, .36]; let n = 0;
  for (let l = 0; l < k[2]; l++) for (let j = 0; j < k[1]; j++) for (let i = 0; i < k[0]; i++) {
    const x = -F.R[0] + s[0] * (i + .5), y = -F.R[1] + s[1] * (j + .5), z = -F.R[2] + s[2] * (l + .5); let ok = profondeur(F, x, y, z) <= 1;
    for (let q = 0; q < 27 && !ok; q++) ok = profondeur(F, x + P[q % 3] * s[0], y + P[Math.floor(q / 3) % 3] * s[1], z + P[Math.floor(q / 9)] * s[2]) <= 1;
    if (ok) { garde[i + k[0] * (j + k[1] * l)] = 1; n++; }
  }
  return {k, s: s as [number, number, number], garde, n};
};

const tourne = (x: number, y: number, z: number, a: number, M: Float64Array | Float32Array, o = 0) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; M[o] = t * x * x + c; M[o + 1] = t * x * y - s * z; M[o + 2] = t * x * z + s * y; M[o + 3] = t * x * y + s * z; M[o + 4] = t * y * y + c; M[o + 5] = t * y * z - s * x; M[o + 6] = t * x * z - s * y; M[o + 7] = t * y * z + s * x; M[o + 8] = t * z * z + c; };
/** les 24 façons de poser un cube (la face du dessous d'abord) */
const POSES = (() => { const L: number[][] = []; for (let p = 0; p < 6; p++) for (const s of [1, -1]) for (const t of [1, -1]) { const P = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]][p], pair = p < 3 ? 1 : -1, M = [0, 0, 0, 0, 0, 0, 0, 0, 0]; M[P[0]] = s; M[3 + P[1]] = t; M[6 + P[2]] = s * t * pair; L.push(M); } return L; })();

export const couper = (F: Forme, axes: [number, number, number], accord: number, vague: number, graine: number, peauFine: boolean): Morceaux => {
  const {k, s, garde, n} = casesDe(F, axes), h = des(graine * 31 + axes[0] * 7 + axes[1]), cote = Math.cbrt(s[0] * s[1] * s[2]), [A, B, C] = F.R, de = new Int32Array(garde.length).fill(-1), cel = new Int32Array(n), bord = new Uint8Array(n);
  let m = 0; for (let c = 0; c < garde.length; c++) if (garde[c]) { de[c] = m; cel[m++] = c; }
  // une miette (une case presque vide) reste collée à son voisin, du côté du milieu
  for (let c = 0; c < garde.length; c++) if (!garde[c]) { let i = c % k[0], j = Math.floor(c / k[0]) % k[1], l = Math.floor(c / k[0] / k[1]); for (let q = 0; q < 200 && !garde[i + k[0] * (j + k[1] * l)]; q++) { const u = (i + .5) / k[0] - .5, v = (j + .5) / k[1] - .5, w = (l + .5) / k[2] - .5; if (Math.abs(u) >= Math.abs(v) && Math.abs(u) >= Math.abs(w)) i += u > 0 ? -1 : 1; else if (Math.abs(v) >= Math.abs(w)) j += v > 0 ? -1 : 1; else l += w > 0 ? -1 : 1; } de[c] = de[i + k[0] * (j + k[1] * l)]; }
  const a = new Float32Array(3 * n), b = new Float32Array(3 * n), axe = new Float32Array(3 * n), ang = new Float32Array(n), fin = new Float32Array(9 * n), t = new Float32Array(n), S0: Morceaux = {n, k, s, cote, monte: cote, F, de, cel, bord, a, b, axe, ang, fin, t, emp: [], jour: new Float32Array(n), creux: new Float32Array(n), peau: null};
  for (let p = 0; p < n; p++) {
    const c = cel[p], i = c % k[0], j = Math.floor(c / k[0]) % k[1], l = Math.floor(c / k[0] / k[1]), x = -A + s[0] * (i + .5), y = s[1] * (j + .5), z = -C + s[2] * (l + .5); a[3 * p] = x; a[3 * p + 1] = y; a[3 * p + 2] = z; t[p] = accord + vague * (x + A) / (2 * A) + .08 * (.3 * y / (2 * B) + .7 * h());
    for (let q = 0; q < 8 && !bord[p]; q++) if (profondeur(F, x + (q & 1 ? .5 : -.5) * s[0], y - B + (q & 2 ? .5 : -.5) * s[1], z + (q & 4 ? .5 : -.5) * s[2]) > 1) bord[p] = 1;
  }
  // ---------- comment chacun se pose : sur une face de chair quand il porte de la peau (une peau ronde ne tient pas à plat) ----------
  const gros = cote > .16, M = new Float64Array(9);
  for (let p = 0; p < n; p++) {
    const x = a[3 * p], y = a[3 * p + 1], z = a[3 * p + 2], kc = cel[p], ci = kc % k[0], cj = Math.floor(kc / k[0]) % k[1], cl = Math.floor(kc / k[0] / k[1]), chair6 = [ci > 0, ci < k[0] - 1, cj > 0, cj < k[1] - 1, cl > 0, cl < k[2] - 1]; let P = POSES[Math.floor(h() * 24)];
    if (bord[p]) for (let q = 0; q < 40; q++) { const ax = P[3] ? 0 : P[4] ? 1 : 2, sens = P[3 + ax], u = ax === 0 ? x : ax === 1 ? y - B : z; if (chair6[ax * 2 + (sens > 0 ? 0 : 1)] && (sens > 0 ? u >= -.01 : u <= .01)) break; P = POSES[Math.floor(h() * 24)]; }
    const lacet = h() * 1.57, pen = cote > .25 ? 0 : gros ? .1 : .5, c1 = Math.cos(lacet), s1 = Math.sin(lacet), pa = h() * 6.28; tourne(Math.cos(pa), 0, Math.sin(pa), pen * h(), M);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { const y0 = c1 * P[q] + s1 * P[6 + q], y1 = P[3 + q], y2 = -s1 * P[q] + c1 * P[6 + q]; fin[9 * p + 3 * r + q] = M[3 * r] * y0 + M[3 * r + 1] * y1 + M[3 * r + 2] * y2; }
    const o = 9 * p, tr = fin[o] + fin[o + 4] + fin[o + 8], an = Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2))); let u = fin[o + 7] - fin[o + 5], w = fin[o + 2] - fin[o + 6], g = fin[o + 3] - fin[o + 1], N = Math.hypot(u, w, g);
    if (N < 1e-4) { if (an < 1) { u = 1; w = 0; g = 0; } else { u = Math.sqrt(Math.max(0, (fin[o] + 1) / 2)); w = Math.sqrt(Math.max(0, (fin[o + 4] + 1) / 2)) * (fin[o + 1] < 0 ? -1 : 1); g = Math.sqrt(Math.max(0, (fin[o + 8] + 1) / 2)) * (fin[o + 2] < 0 ? -1 : 1); if (u < 1e-3 && fin[o + 5] < 0) g = -Math.abs(g); } N = Math.hypot(u, w, g) || 1; }
    axe[3 * p] = u / N; axe[3 * p + 1] = w / N; axe[3 * p + 2] = g / N; ang[p] = an + (y > B * .9 && h() < .7 ? 2 * Math.PI : 0);
  }
  // ---------- le tas : chacun tombe à l'aplomb, essaie autour de lui, et reste là où il est le plus bas sans trop rouler ----------
  const H = new Float32Array(GX * GZ), ordre = Array.from({length: n}, (_, p) => p).sort((p, q) => t[p] - t[q] || a[3 * p + 1] - a[3 * q + 1]), emp: (Empreinte | null)[] = new Array(n).fill(null), K = gros ? 90 : 34, LX = 2.05, LZ = 1.62, or = 2.39996, i0 = Math.max(1, Math.round(cote / PAS)), c0 = -Math.floor(i0 / 2), monte = Math.min(cote, cote * cote * cote / (i0 * i0 * PAS * PAS) / .8);
  for (const p of ordre) {
    const x = a[3 * p], y = a[3 * p + 1], z = a[3 * p + 2], pousse = .1 + .3 * y / (2 * B), d = Math.hypot(x, z) || 1, f = h() * 6.28, serre = gros ? .8 : .5, sx = x * serre + x / d * pousse * h() + Math.cos(f) * .08, sz = z * serre + z / d * pousse * h() + Math.sin(f) * .08, f0 = h() * 6.28, mx = LX - cote * .6, mz = LZ - cote * .6; let bx = 0, bz = 0, by = 9, best = 1e9;
    const e = gros ? empreinte(S0, p, fin) : null; emp[p] = e;
    for (let q = 0; q < K; q++) {
      const r = Math.sqrt(q / K) * (gros ? 1.6 : 1.75), X = Math.max(-mx, Math.min(mx, sx + r * Math.cos(f0 + q * or))), Z = Math.max(-mz, Math.min(mz, sz + r * Math.sin(f0 + q * or))), loin = Math.hypot(X - sx, (Z - sz) * 1.08) * .84; if (loin >= best) continue; let v = 0;
      if (e) { const I = Math.round((X + RX) / PAS) - e.c, J = Math.round((Z + RZ) / PAS) - e.c; for (let m = 0; m < e.l * e.l; m++) if (e.bas[m] < 9) { const c = (J + Math.floor(m / e.l)) * GX + I + m % e.l, w = H[c] - e.bas[m]; if (w > v) v = w; } }
      else { const I = Math.floor((X + RX) / PAS) + c0, J = Math.floor((Z + RZ) / PAS) + c0; let hm = 0, som = 0; for (let g = 0; g < i0; g++) for (let m = 0; m < i0; m++) { const w = H[(J + g) * GX + I + m]; som += w; if (w > hm) hm = w; } v = Math.max(cote / 2, .4 * hm + .6 * som / (i0 * i0) + monte / 2); }
      if (v + loin < best) { best = v + loin; bx = X; bz = Z; by = v; }
    }
    b[3 * p] = bx; b[3 * p + 1] = by; b[3 * p + 2] = bz; poserSur(H, e, bx, by, bz, cote, monte);
  }
  // le tas se place au milieu de l'image (la vague vient de gauche : il penche un peu) ; il glisse d'un nombre entier de pas, rien ne se décale dedans
  let g0 = 1e9, g1 = -1e9; const Q = {q: 1, x0: 0, y0: 0} as Ecran, W: Vue = {zoom: 1, cx: 0, cy: 0}; for (let p = 0; p < n; p++) { const X = projeter(Q, W, b[3 * p], b[3 * p + 1], b[3 * p + 2])[0]; if (X < g0) g0 = X; if (X > g1) g1 = X; }
  const gl = -(g0 + g1) / 2 / PXU, di = Math.round(gl * DROITE[0] / PAS), dj = Math.round(gl * DROITE[2] / PAS);
  if (di || dj) { for (let p = 0; p < n; p++) { b[3 * p] += di * PAS; b[3 * p + 2] += dj * PAS; } H.fill(0); for (let p = 0; p < n; p++) poserSur(H, emp[p], b[3 * p], b[3 * p + 1], b[3 * p + 2], cote, monte); }
  const S: Morceaux = {...S0, emp, monte}, m1 = plusBas(H, cote);
  for (let p = 0; p < n; p++) { const o = 3 * p, y = b[o + 1] + cote * .5; if (y < m1[caseDe(b[o], b[o + 2])] - cote * 1.7) continue; S.jour[p] = partJour(H, b[o], y, b[o + 2]); S.creux[p] = partCiel(H, b[o], y, b[o + 2]); }
  if (peauFine) S.peau = repartirPeau(S); return S;
};

/** la place que prend un gros morceau, vu de dessus : sous chaque point, son dessous et son dessus (depuis son centre) ; c = la moitié du carré, l = son côté */
export type Empreinte = {l: number; c: number; bas: Float32Array; haut: Float32Array};
const empreinte = (S: Morceaux, p: number, fin: Float32Array): Empreinte => {
  const c = Math.ceil(S.cote * .74 / PAS), l = 2 * c + 1, bas = new Float32Array(l * l).fill(99), haut = new Float32Array(l * l).fill(-99), o = 9 * p, [A, B, C] = S.F.R, q = S.cel[p], px = -A + S.s[0] * (q % S.k[0] + .5), py = -B + S.s[1] * (Math.floor(q / S.k[0]) % S.k[1] + .5), pz = -C + S.s[2] * (Math.floor(q / S.k[0] / S.k[1]) + .5), n = 9, r = S.cote * .74;
  for (let j = 0; j < l; j++) for (let i = 0; i < l; i++) for (let k = 0; k <= 2 * n; k++) { const x = (i - c) * PAS, z = (j - c) * PAS, y = (k - n) / n * r, u = fin[o] * x + fin[o + 3] * y + fin[o + 6] * z, v = fin[o + 1] * x + fin[o + 4] * y + fin[o + 7] * z, w = fin[o + 2] * x + fin[o + 5] * y + fin[o + 8] * z; if (Math.abs(u) > S.s[0] * .51 || Math.abs(v) > S.s[1] * .51 || Math.abs(w) > S.s[2] * .51 || S.bord[p] && profondeur(S.F, px + u, py + v, pz + w) > 1.01) continue; const m = j * l + i, e = r / n / 2; if (y - e < bas[m]) bas[m] = y - e; if (y + e > haut[m]) haut[m] = y + e; }
  return {l, c, bas, haut};
};
const caseDe = (x: number, z: number) => Math.max(0, Math.min(GZ - 1, Math.floor((z + RZ) / PAS))) * GX + Math.max(0, Math.min(GX - 1, Math.floor((x + RX) / PAS)));
export const poserSur = (H: Float32Array, e: Empreinte | null, x: number, y: number, z: number, cote: number, monte: number) => {
  if (e) { const I = Math.round((x + RX) / PAS) - e.c, J = Math.round((z + RZ) / PAS) - e.c; for (let j = 0; j < e.l; j++) for (let i = 0; i < e.l; i++) { const m = e.haut[j * e.l + i]; if (m < -9) continue; const a = I + i, b = J + j; if (a >= 0 && b >= 0 && a < GX && b < GZ && y + m > H[b * GX + a]) H[b * GX + a] = y + m; } return; }
  const n = Math.max(1, Math.round(cote / PAS)), c = -Math.floor(n / 2), I = Math.floor((x + RX) / PAS) + c, J = Math.floor((z + RZ) / PAS) + c, h = y + monte / 2; for (let j = J; j < J + n; j++) for (let i = I; i < I + n; i++) if (i >= 0 && j >= 0 && i < GX && j < GZ && h > H[j * GX + i]) H[j * GX + i] = h;
};
/** en chaque point, le plus bas du voisinage (à un bon morceau à la ronde) : un morceau plus enfoncé que ça ne se voit pas */
export const plusBas = (H: Float32Array, cote: number) => { const n = Math.max(1, Math.ceil(cote * 1.3 / PAS)), T = new Float32Array(H.length), R = new Float32Array(H.length); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { let m = 9; for (let a = -n; a <= n; a++) { const v = i + a < 0 || i + a >= GX ? 0 : H[j * GX + i + a]; if (v < m) m = v; } T[j * GX + i] = m; } for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { let m = 9; for (let b = -n; b <= n; b++) { const v = j + b < 0 || j + b >= GZ ? 0 : T[(j + b) * GX + i]; if (v < m) m = v; } R[j * GX + i] = m; } return R; };
export const enfoui = (B: Float32Array, S: Morceaux, p: number) => S.b[3 * p + 1] + S.cote * .5 < B[caseDe(S.b[3 * p], S.b[3 * p + 2])] - S.cote * 1.6;

/** ce qui est posé sur la planche à l'instant t (depuis le début de la vague), vu de dessus */
export const poses = (S: Morceaux, t: number): Float32Array => { const H = new Float32Array(GX * GZ); for (let p = 0; p < S.n; p++) if (S.t[p] + CHUTE <= t) poserSur(H, S.emp[p], S.b[3 * p], S.b[3 * p + 1], S.b[3 * p + 2], S.cote, S.monte); return H; };
/** le même, avec ce qui tient encore debout */
export const reliefDe = (S: Morceaux, t: number, H0: Float32Array, dessus: Float32Array): Float32Array => {
  const H = H0.slice(); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const y = dessus[j * GX + i]; if (y <= H[j * GX + i]) continue; const x = (i + .5) * PAS - RX, z = (j + .5) * PAS - RZ, ci = Math.floor((x + S.F.R[0]) / S.s[0]), cl = Math.floor((z + S.F.R[2]) / S.s[2]); if (ci < 0 || cl < 0 || ci >= S.k[0] || cl >= S.k[2]) continue; const p = S.de[ci + S.k[0] * (Math.floor(S.k[1] / 2) + S.k[1] * cl)]; if (p >= 0 && S.t[p] > t) H[j * GX + i] = y; } return H;
};
/** le dessus de l'objet entier, vu d'en haut (0 = la planche) */
export const dessusDe = (F: Forme): Float32Array => {
  const H = new Float32Array(GX * GZ), B = F.R[1]; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = (i + .5) * PAS - RX, z = (j + .5) * PAS - RZ; if (Math.abs(x) > F.R[0] || Math.abs(z) > F.R[2]) continue; for (let y = B * 1.3; y > -B; y -= .05) if (profondeur(F, x, y, z) <= 1) { H[j * GX + i] = y + B; break; } } return H;
};

// ---------- la peau : les petits carreaux de la surface, rangés par morceau ----------
let SURF: {F: Forme; P: Float32Array; N: Float32Array} | null = null;
/** les coins de la surface ((NU + 1) × (NV + 1)) et de quel côté elle regarde */
export const surface = (F: Forme) => {
  if (SURF && SURF.F === F) return SURF; const P = new Float32Array((NU + 1) * (NV + 1) * 3), N = new Float32Array(P.length), q = (j: number, i: number) => (j * (NU + 1) + i) * 3;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = i / NU * 2 * Math.PI, b = Math.max(.0005, Math.min(.9995, j / NV)) * Math.PI, x = Math.sin(b) * Math.cos(a), y = Math.cos(b), z = Math.sin(b) * Math.sin(a), r = rayon(F, x, y, z), o = q(j, i); P[o] = x * r; P[o + 1] = y * r; P[o + 2] = z * r; }
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const o = q(j, i), a = q(j, (i + 1) % NU), b = q(j, (i + NU - 1) % NU), c = q(Math.min(NV, j + 1), i), d = q(Math.max(0, j - 1), i), ux = P[c] - P[d], uy = P[c + 1] - P[d + 1], uz = P[c + 2] - P[d + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * P[o] + y * P[o + 1] + z * P[o + 2] < 0) { x = -x; y = -y; z = -z; } const n = Math.hypot(x, y, z) || 1; if (n < 1e-9 || !(j > 0 && j < NV)) { const r = Math.hypot(P[o], P[o + 1], P[o + 2]); x = P[o]; y = P[o + 1]; z = P[o + 2]; N[o] = x / r; N[o + 1] = y / r; N[o + 2] = z / r; } else { N[o] = x / n; N[o + 1] = y / n; N[o + 2] = z / n; } }
  return (SURF = {F, P, N});
};
/** pour chaque morceau, ses carreaux de peau : [carreau, quels côtés de la case le coupent (6 bits), case], à la suite */
const repartirPeau = (S: Morceaux) => {
  const {P} = surface(S.F), L: number[][] = Array.from({length: S.n}, () => []), R = S.F.R, [kx, ky, kz] = S.k;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const c = [(j * (NU + 1) + i) * 3, (j * (NU + 1) + i + 1) * 3, ((j + 1) * (NU + 1) + i) * 3, ((j + 1) * (NU + 1) + i + 1) * 3], lo = [9, 9, 9], hi = [-9, -9, -9]; for (const o of c) for (let q = 0; q < 3; q++) { const v = P[o + q]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
    const g = [0, 1, 2].map((q) => [Math.max(0, Math.floor((lo[q] + R[q]) / S.s[q])), Math.min([kx, ky, kz][q] - 1, Math.floor((hi[q] + R[q]) / S.s[q]))]);
    for (let l = g[2][0]; l <= g[2][1]; l++) for (let m = g[1][0]; m <= g[1][1]; m++) for (let n = g[0][0]; n <= g[0][1]; n++) { const cel = n + kx * (m + ky * l), p = S.de[cel]; if (p < 0) continue; let b = 0; [n, m, l].forEach((v, q) => { if (lo[q] < -R[q] + v * S.s[q] && v > 0) b |= 1 << 2 * q; if (hi[q] > -R[q] + (v + 1) * S.s[q] && v < [kx, ky, kz][q] - 1) b |= 2 << 2 * q; }); L[p].push(j * NU + i, b, cel); }
  }
  return L.map((v) => Int32Array.from(v));
};

// ---------- les images de la chair : chaque plan de coupe, peint une fois ----------
export type Tranches = {T: number; pix: Uint32Array; base: [number, number, number]; pas: [number, number, number]; taille: [number, number, number]; G: number; prof: Float32Array; pbase: number[]; pl: number[]; seuil: number};
export const trancher = (S: Morceaux, nom: string, teinte: string | undefined, budget = 1.6e6): Tranches => {
  const {F, k, s} = S, R = F.R, faces = (k[0] - 1) * k[1] * k[2] + (k[1] - 1) * k[0] * k[2] + (k[2] - 1) * k[0] * k[1], T = Math.max(2, Math.min(192, Math.round(Math.sqrt(budget / faces)))), f = chairDe(nom, R, teinte), I = INTERIEURS[nom], C = new Float64Array(4);
  const taille: [number, number, number] = [k[2] * T * k[1] * T, k[0] * T * k[2] * T, k[0] * T * k[1] * T], pas: [number, number, number] = [k[2] * T, k[0] * T, k[0] * T], base: [number, number, number] = [0, (k[0] - 1) * taille[0], (k[0] - 1) * taille[0] + (k[1] - 1) * taille[1]], pix = new Uint32Array(base[2] + (k[2] - 1) * taille[2]), G = Math.max(1, Math.min(6, Math.floor(T / 2))), pbase: number[] = [], plan: number[] = [], grilles: Float32Array[] = []; let fait = 0;
  for (let ax = 0; ax < 3; ax++) for (let q = 1; q < k[ax]; q++) {
    // axe x : u le long de z, v le long de y ; axe y : u = x, v = z ; axe z : u = x, v = y
    const au = ax === 0 ? 2 : 0, av = ax === 1 ? 2 : 1, L = k[au] * T, H = k[av] * T, w = -R[ax] + q * s[ax], P = [0, 0, 0], o0 = base[ax] + (q - 1) * taille[ax]; P[ax] = w;
    // la profondeur, calculée tous les G points puis étalée (elle change doucement)
    const LG = Math.ceil(L / G) + 2, HG = Math.ceil(H / G) + 2, Dg = new Float32Array(LG * HG); for (let y = 0; y < HG; y++) for (let x = 0; x < LG; x++) { P[au] = -R[au] + (x * G + .5) * s[au] / T; P[av] = -R[av] + (y * G + .5) * s[av] / T; Dg[y * LG + x] = profondeur(F, P[0], P[1], P[2]); } if (q === 1) { pbase.push(fait); plan.push(LG, LG * HG); } fait += Dg.length; grilles.push(Dg);
    for (let y = 0; y < H; y++) {
      const gy = Math.floor(y / G), fy = (y - gy * G) / G; P[av] = -R[av] + (y + .5) * s[av] / T;
      for (let x = 0; x < L; x++) {
        const gx = Math.floor(x / G), fx = (x - gx * G) / G, g = gy * LG + gx, d = (Dg[g] * (1 - fx) + Dg[g + 1] * fx) * (1 - fy) + (Dg[g + LG] * (1 - fx) + Dg[g + LG + 1] * fx) * fy; if (d > 1.16) continue;
        P[au] = -R[au] + (x + .5) * s[au] / T; f(P[0], P[1], P[2], Math.min(d, 1 - I.peau - .002), C); let r = C[0], v = C[1], b = C[2];
        // un trait à peine plus sombre au bord de chaque morceau : la marque du couteau
        if (T > 5) { const u = x % T, m = y % T; if (u === 0 || m === 0 || u === T - 1 || m === T - 1) { r *= .84; v *= .82; b *= .80; } }
        pix[o0 + y * L + x] = (Math.max(1, Math.min(255, C[3] | 0)) << 24 | (b > 255 ? 255 : b) << 16 | (v > 255 ? 255 : v) << 8 | (r > 255 ? 255 : r)) >>> 0;
      }
    }
  }
  const prof = new Float32Array(fait); let o = 0; for (const g of grilles) { prof.set(g, o); o += g.length; }
  return {T, pix, base, pas, taille, G, prof, pbase, pl: plan, seuil: 1 - I.peau};
};

// ---------- peindre un morceau ----------
/* les six faces : l'axe, le côté, puis le sens de u et de v (toujours pour que la face regarde dehors) */
const FACES = [[0, 0, 2, 1], [0, 1, 1, 2], [1, 0, 0, 2], [1, 1, 2, 0], [2, 0, 1, 0], [2, 1, 0, 1]];
const LS = new Float64Array((NU + 1) * (NV + 1) * 6), MARQUE = new Int32Array((NU + 1) * (NV + 1)), GLOSS = .55 / 4; let TOUR = 0;
const L6 = new Float64Array(6), HN = Math.hypot(DEVANT[0], DEVANT[1], DEVANT[2]);
export type Peintre = {E: Ecran; V: Vue; S: Lumiere; tendre: number; H: Float32Array | null; peau: Uint32Array; pl: number; ph: number};
/** un morceau : c = son centre, M = son orientation (9), g = son échelle ; coins = la lumière est mesurée à chaque coin (les gros morceaux) */
export const peindreMorceau = (Q: Peintre, S: Morceaux, X: Tranches, p: number, cx: number, cy: number, cz: number, M: ArrayLike<number>, o: number, g: number, jour: number, creux: number, coins: number, quelles = 63, nu = false) => {
  const {E, V} = Q, c = S.cel[p], I = [c % S.k[0], Math.floor(c / S.k[0]) % S.k[1], Math.floor(c / S.k[0] / S.k[1])], T = X.T, s = S.s; let nt = -1;
  // d'où la caméra regarde ce morceau
  const ex = -DEVANT[0] * DIST / HN - cx, ey = HAUT - DEVANT[1] * DIST / HN - cy, ez = -DEVANT[2] * DIST / HN - cz;
  for (let f = 0; f < 6; f++) {
    if (!(quelles >> f & 1)) continue; const [ax, cot, au, av] = FACES[f], q = I[ax] + cot; if (q === 0 || q === S.k[ax]) continue;   // le bord de la boîte : jamais de chair
    const sg = cot ? 1 : -1, nx = M[o + ax] * sg, ny = M[o + 3 + ax] * sg, nz = M[o + 6 + ax] * sg, ha = s[ax] / 2 * g; if (nx * ex + ny * ey + nz * ez <= ha) continue;
    const hu = s[au] / 2 * g, hv = s[av] / 2 * g, ux = M[o + au], uy = M[o + 3 + au], uz = M[o + 6 + au], vx = M[o + av], vy = M[o + 3 + av], vz = M[o + 6 + av], x0 = cx + nx * ha - ux * hu - vx * hv, y0 = cy + ny * ha - uy * hu - vy * hv, z0 = cz + nz * ha - uz * hu - vz * hv;
    const [X0, Y0, I0] = projeter(E, V, x0, y0, z0), [X1, Y1, I1] = projeter(E, V, x0 + ux * hu * 2, y0 + uy * hu * 2, z0 + uz * hu * 2), [X2, Y2, I2] = projeter(E, V, x0 + vx * hv * 2, y0 + vy * hv * 2, z0 + vz * hv * 2);
    const ta = ax === 0 ? 2 : 0, pas = X.pas[ax], off = X.base[ax] + (q - 1) * X.taille[ax] + (ax === 1 ? I[2] : I[1]) * T * pas + I[ta] * T, pu = au === ta ? 1 : pas, pv = av === ta ? 1 : pas;
    let m0 = 1, mu = 0, mv = 0; eclairer(Q.S, nx, ny, nz, jour, creux, Q.tendre, L6);
    if (coins && Q.H) {   // les gros morceaux : la lumière change d'un coin à l'autre de la face (l'ombre d'un voisin, le creux près de la planche)
      const K = [0, 0, 0, 0]; for (let w = 0; w < 4; w++) { const a = w & 1 ? 1.84 : .16, b = w & 2 ? 1.84 : .16, x = x0 + ux * hu * a + vx * hv * b + nx * .05, y = Math.max(.01, y0 + uy * hu * a + vy * hv * b + ny * .05), z = z0 + uz * hu * a + vz * hv * b + nz * .05, d = Math.max(0, nx * -.748 + ny * .64 + nz * -.176); K[w] = Math.pow(.12 + (.60 * d * partJour(Q.H, x, y, z) + .28 * partCiel(Q.H, x, y, z) * (.62 + .38 * ny)), 1 / 2.2); }
      const d = Math.max(0, nx * -.748 + ny * .64 + nz * -.176), r = Math.pow(.12 + .60 * d + .28 * (.62 + .38 * ny), 1 / 2.2); mu = (K[1] + K[3] - K[0] - K[2]) / 2 / r; mv = (K[2] + K[3] - K[0] - K[1]) / 2 / r; m0 = 1 + ((K[0] + K[1] + K[2] + K[3]) / 4 / r - 1) * coins - (mu + mv) * coins / 2; mu *= coins; mv *= coins;
    }
    if (!S.bord[p]) { face(E, X0, Y0, I0, X1 - X0, Y1 - Y0, I1 - I0, X2 - X0, Y2 - Y0, I2 - I0, X.pix, off, pu, pv, T, T, L6[0], L6[1], L6[2], L6[3] * .5, L6[4] * .5, L6[5] * .5, m0, mu, mv); continue; }
    if (nt < 0) { const x = -S.F.R[0] + s[0] * (I[0] + .5), y = -S.F.R[1] + s[1] * (I[1] + .5), z = -S.F.R[2] + s[2] * (I[2] + .5), a = Math.atan2(z, x) / (2 * Math.PI), b = Math.acos(y / Math.hypot(x, y, z)) / Math.PI; nt = Q.peau[Math.min(Q.ph - 1, Math.floor(b * Q.ph)) * Q.pl + Math.floor((a < 0 ? a + 1 : a) * Q.pl) % Q.pl] & 0xffffff; }
    faceBord(E, X0, Y0, I0, X1 - X0, Y1 - Y0, I1 - I0, X2 - X0, Y2 - Y0, I2 - I0, X.pix, off, pas, T, au === ta, X.prof, X.pbase[ax] + (q - 1) * X.pl[ax * 2 + 1], X.pl[ax * 2], I[ta] * T, (ax === 1 ? I[2] : I[1]) * T, X.G, X.seuil, L6[0], L6[1], L6[2], L6[3] * .5, L6[4] * .5, L6[5] * .5, (nt & 255) * .8, (nt >> 8 & 255) * .8, (nt >> 16 & 255) * .8, m0, mu, mv);
  }
  if (nu || !S.bord[p]) return;
  // sa peau
  const px = -S.F.R[0] + s[0] * (I[0] + .5), py = -S.F.R[1] + s[1] * (I[1] + .5), pz = -S.F.R[2] + s[2] * (I[2] + .5), {P, N} = surface(S.F);
  const pose = (x: number, y: number, z: number) => { x = (x - px) * g; y = (y - py) * g; z = (z - pz) * g; return projeter(E, V, cx + M[o] * x + M[o + 1] * y + M[o + 2] * z, cy + M[o + 3] * x + M[o + 4] * y + M[o + 5] * z, cz + M[o + 6] * x + M[o + 7] * y + M[o + 8] * z); };
  if (S.peau) {
    TOUR++; const coin = (v: number) => { const c = v * 6; if (MARQUE[v] !== TOUR) { MARQUE[v] = TOUR; const x = N[v * 3], y = N[v * 3 + 1], z = N[v * 3 + 2]; eclairer(Q.S, M[o] * x + M[o + 1] * y + M[o + 2] * z, M[o + 3] * x + M[o + 4] * y + M[o + 5] * z, M[o + 6] * x + M[o + 7] * y + M[o + 8] * z, jour, creux, .1, L6); for (let q = 0; q < 6; q++) LS[c + q] = L6[q]; } return c; };
    const L = S.peau[p], tu = Q.pl / NU, tv = Q.ph / NV; for (let w = 0; w < L.length; w += 3) {
      const k = L[w], j = Math.floor(k / NU), i = k % NU, a = (j * (NU + 1) + i) * 3, b = a + 3, d = a + (NU + 1) * 3, e = d + 3, mx = N[a] + N[e], my = N[a + 1] + N[e + 1], mz = N[a + 2] + N[e + 2], nx = M[o] * mx + M[o + 1] * my + M[o + 2] * mz, ny = M[o + 3] * mx + M[o + 4] * my + M[o + 5] * mz, nz = M[o + 6] * mx + M[o + 7] * my + M[o + 8] * mz; if (nx * ex + ny * ey + nz * ez < -.4) continue;
      const A = pose(P[a], P[a + 1], P[a + 2]), B = pose(P[b], P[b + 1], P[b + 2]), D = pose(P[d], P[d + 1], P[d + 2]), la = coin(a / 3), lb = coin(b / 3), ld = coin(d / 3), le = coin(e / 3), w3 = (q: number) => LS[la + q] + LS[lb + q] + LS[ld + q] + LS[le + q] || 1, dg = w3(1), sg = w3(4), mu = (LS[lb + 1] + LS[le + 1] - LS[la + 1] - LS[ld + 1]) * 2 / dg, mv = (LS[ld + 1] + LS[le + 1] - LS[la + 1] - LS[lb + 1]) * 2 / dg, eu = (LS[lb + 4] + LS[le + 4] - LS[la + 4] - LS[ld + 4]) * 2 / sg, ev = (LS[ld + 4] + LS[le + 4] - LS[la + 4] - LS[lb + 4]) * 2 / sg;
      let nb = 0; const bits = L[w + 1], cc = L[w + 2], J = [cc % S.k[0], Math.floor(cc / S.k[0]) % S.k[1], Math.floor(cc / S.k[0] / S.k[1])]; for (let q = 0; q < 3; q++) { const lo = -S.F.R[q] + J[q] * s[q], h = lo + s[q]; if (bits >> 2 * q & 1) { BORNES[nb * 3] = P[a + q] - lo; BORNES[nb * 3 + 1] = P[b + q] - P[a + q]; BORNES[nb++ * 3 + 2] = P[d + q] - P[a + q]; } if (bits >> 2 * q & 2) { BORNES[nb * 3] = h - P[a + q]; BORNES[nb * 3 + 1] = P[a + q] - P[b + q]; BORNES[nb++ * 3 + 2] = P[a + q] - P[d + q]; } }
      // un peu plus grand que nature : jamais de fente entre deux carreaux
      const m = .05, f = 1 + 2 * m, ux = B[0] - A[0], uy = B[1] - A[1], ui = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vi = D[2] - A[2]; for (let q = 0; q < nb; q++) { BORNES[q * 3] -= m * (BORNES[q * 3 + 1] + BORNES[q * 3 + 2]); BORNES[q * 3 + 1] *= f; BORNES[q * 3 + 2] *= f; }
      face(E, A[0] - m * (ux + vx), A[1] - m * (uy + vy), A[2] - m * (ui + vi), ux * f, uy * f, ui * f, vx * f, vy * f, vi * f, Q.peau, Math.floor(j * tv) * Q.pl + Math.floor(i * tu), 1, Q.pl, Math.floor(tu), Math.floor(tv), w3(0) / 4, dg / 4, w3(2) / 4, w3(3) * GLOSS, sg * GLOSS, w3(5) * GLOSS, 1 - (mu + mv) / 2 - m * (mu + mv), mu * f, mv * f, nb, 1 - (eu + ev) / 2 - m * (eu + ev), eu * f, ev * f);
    }
    return;
  }
  // les petits morceaux : un seul plan, posé sur la peau là où elle passe
  const l = Math.hypot(px, py, pz), r = rayon(S.F, px, py, pz) / l, qx = px * r, qy = py * r, qz = pz * r, [ux, uy, uz, vx, vy, vz, nx, ny, nz] = tangente(S.F, px / l, py / l, pz / l), h = S.cote * 1.1, a = Math.atan2(pz, px) / (2 * Math.PI), b = Math.acos(py / l) / Math.PI;
  const wx = M[o] * nx + M[o + 1] * ny + M[o + 2] * nz, wy = M[o + 3] * nx + M[o + 4] * ny + M[o + 5] * nz, wz = M[o + 6] * nx + M[o + 7] * ny + M[o + 8] * nz; if (wx * ex + wy * ey + wz * ez <= 0) return;
  const ax = qx - (ux + vx) * h, ay = qy - (uy + vy) * h, az = qz - (uz + vz) * h, A = pose(ax, ay, az), B = pose(ax + 2 * ux * h, ay + 2 * uy * h, az + 2 * uz * h), D = pose(ax + 2 * vx * h, ay + 2 * vy * h, az + 2 * vz * h), O = [ax, ay, az], U = [ux, uy, uz], W = [vx, vy, vz]; eclairer(Q.S, wx, wy, wz, jour, creux, .1, L6);
  for (let q = 0; q < 3; q++) { const m = [px, py, pz][q], e = s[q] / 2; BORNES[q * 6] = O[q] - m + e; BORNES[q * 6 + 1] = 2 * U[q] * h; BORNES[q * 6 + 2] = 2 * W[q] * h; BORNES[q * 6 + 3] = m + e - O[q]; BORNES[q * 6 + 4] = -2 * U[q] * h; BORNES[q * 6 + 5] = -2 * W[q] * h; }
  face(E, A[0], A[1], A[2], B[0] - A[0], B[1] - A[1], B[2] - A[2], D[0] - A[0], D[1] - A[1], D[2] - A[2], Q.peau, Math.min(Q.ph - 1, Math.floor(b * Q.ph)) * Q.pl + Math.floor((a < 0 ? a + 1 : a) * Q.pl) % Q.pl, 0, 0, 1, 1, L6[0], L6[1], L6[2], L6[3] * .55, L6[4] * .55, L6[5] * .55, 1, 0, 0, 6);
};
/** deux directions le long de la peau et celle qui en sort, au point de la peau vu dans la direction (x, y, z) */
const tangente = (F: Forme, x: number, y: number, z: number) => {
  let ax = -z, ay = 0, az = x, n = Math.hypot(ax, az); if (n < 1e-6) { ax = 1; az = 0; n = 1; } ax /= n; az /= n; const bx = y * az - z * ay, by = z * ax - x * az, bz = x * ay - y * ax, e = .05, pt = (dx: number, dy: number, dz: number) => { const r = rayon(F, dx, dy, dz) / Math.hypot(dx, dy, dz); return [dx * r, dy * r, dz * r]; };
  const p = pt(x + ax * e, y + ay * e, z + az * e), q = pt(x - ax * e, y - ay * e, z - az * e), r = pt(x + bx * e, y + by * e, z + bz * e), s = pt(x - bx * e, y - by * e, z - bz * e); let ux = p[0] - q[0], uy = p[1] - q[1], uz = p[2] - q[2], N = Math.hypot(ux, uy, uz); ux /= N; uy /= N; uz /= N; let wx = r[0] - s[0], wy = r[1] - s[1], wz = r[2] - s[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; N = Math.hypot(nx, ny, nz); nx /= N; ny /= N; nz /= N; if (nx * x + ny * y + nz * z < 0) { nx = -nx; ny = -ny; nz = -nz; }
  wx = ny * uz - nz * uy; wy = nz * ux - nx * uz; wz = nx * uy - ny * ux; return [ux, uy, uz, wx, wy, wz, nx, ny, nz];
};
/** l'orientation d'un morceau après une part k de son tour */
export const orienter = (S: Morceaux, p: number, k: number, M: Float64Array) => tourne(S.axe[3 * p], S.axe[3 * p + 1], S.axe[3 * p + 2], S.ang[p] * k, M);
