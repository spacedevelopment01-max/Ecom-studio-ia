/* scene.ts : une image de la découpe, à n'importe quel instant. Rien n'est gardé d'une image à l'autre : la même seconde donne toujours la même image. */
import {ecranVide, effacer, GX, GZ, JOUR, lignes, ombreAuSol, ombreDe, PAS, projeter, PXU, reduire, RX, RZ, type Ecran, type Lumiere, type Vue} from './rendu';
import {CHUTE, des, dessusDe, enfoui, NU, NV, orienter, peindreMorceau, plusBas, poserSur, poses, profondeur, rayon, reliefDe, surface, type Forme, type Morceaux, type Peintre, type Tranches} from './morceaux';
import {INTERIEURS} from './chairs';
import {ombreLame, type Coupe, type Place} from './couteau';

/** la photo de l'objet entier, prise dans l'atelier par la même caméra, deux fois plus grande que l'écran ; boite = [x, y (dans l'image de 1160 × 2062), largeur, hauteur] */
export type Photo = {px: Uint32Array; l: number; h: number; x: number; y: number};
export type Objet = {nom: string; F: Forme; photo: Photo; peau: Uint32Array; pl: number; ph: number; lieu: Float32Array; prof: Float32Array; dessus: Float32Array; ombre: Float32Array};
const VUE1: Vue = {zoom: 1, cx: 540, cy: 960};

/** l'objet prêt à être coupé : pour chaque point de sa photo, l'endroit de sa peau qu'on voit (x, y, z autour du centre) */
export const preparerObjet = (nom: string, F: Forme, boite: number[], photo: Uint32Array, peau: Uint32Array, pl: number, ph: number): Objet => {
  const [bx, by, l, h] = boite, lieu = new Float32Array(l * h * 3), prof = new Float32Array(l * h), {P} = surface(F), E: Ecran = {l, h, q: 2, x0: bx - 40, y0: by - 71, px: new Uint32Array(1), z: prof, haut: 0, bas: -1}, B = F.R[1];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = (j * (NU + 1) + i) * 3, b = a + 3, d = a + (NU + 1) * 3, e = d + 3; for (const [p, q, r] of [[a, b, d], [e, d, b]]) {
      const A = projeter(E, VUE1, P[p], P[p + 1] + B, P[p + 2]), C = projeter(E, VUE1, P[q], P[q + 1] + B, P[q + 2]), D = projeter(E, VUE1, P[r], P[r + 1] + B, P[r + 2]), ux = C[0] - A[0], uy = C[1] - A[1], vx = D[0] - A[0], vy = D[1] - A[1], det = ux * vy - uy * vx; if (det > -1e-4) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], C[0], D[0]) - .5)), x1 = Math.min(l - 1, Math.ceil(Math.max(A[0], C[0], D[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], C[1], D[1]) - .5)), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], C[1], D[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5 - A[0], Y = y + .5 - A[1], u = (X * vy - Y * vx) / det, v = (Y * ux - X * uy) / det; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const w = A[2] + u * (C[2] - A[2]) + v * (D[2] - A[2]), k = y * l + x; if (w <= prof[k]) continue; prof[k] = w; for (let c = 0; c < 3; c++) lieu[k * 3 + c] = P[p + c] + u * (P[q + c] - P[p + c]) + v * (P[r + c] - P[p + c]); }
    }
  }
  // le bord et la queue du fruit, que la forme relevée ne couvre pas : ils prennent la place du point le plus proche
  for (let tour = 0; tour < 90; tour++) { let n = 0; const voisin = (k: number, v: number) => { prof[k] = -prof[v]; lieu[k * 3] = lieu[v * 3]; lieu[k * 3 + 1] = lieu[v * 3 + 1]; lieu[k * 3 + 2] = lieu[v * 3 + 2]; n++; }; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const k = y * l + x; if (prof[k] !== 0 || photo[k] >>> 24 < 8) continue; if (y < h - 1 && prof[k + l] > 0) voisin(k, k + l); else if (x > 0 && prof[k - 1] > 0) voisin(k, k - 1); else if (x < l - 1 && prof[k + 1] > 0) voisin(k, k + 1); else if (y > 0 && prof[k - l] > 0) voisin(k, k - l); } for (let k = 0; k < prof.length; k++) if (prof[k] < 0) prof[k] = -prof[k]; if (!n) break; }
  return {nom, F, photo: {px: photo, l, h, x: bx - 40, y: by - 71}, peau, pl, ph, lieu, prof, dessus: dessusDe(F), ombre: ombreEntiere(F)};
};

/** l'ombre de l'objet entier sur la planche : on regarde, depuis la planche, ce qu'il cache de la fenêtre et du ciel (il est rond dessous : la lumière y passe) */
const ombreEntiere = (F: Forme) => {
  const n = 3, L = Math.ceil(GX / n) + 1, M = Math.ceil(GZ / n) + 1, C = new Float32Array(L * M), B = F.R[1], RMAX = Math.hypot(F.R[0], F.R[1], F.R[2]) * 1.05, D: number[][] = [], a0 = Math.atan2(JOUR[2], JOUR[0]), e0 = Math.asin(JOUR[1]);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = a0 + i * .28, e = e0 + j * .26; D.push([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a), .66 / 9]); }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .1, e = [.35, .8, 1.25][i % 3]; D.push([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a), .34 / 12]); }
  for (let j = 0; j < M; j++) for (let i = 0; i < L; i++) {
    const x = (i * n + .5) * PAS - RX, z = (j * n + .5) * PAS - RZ; let s = 0;
    for (const [dx, dy, dz, w] of D) { const b = x * dx - B * dy + z * dz, c = x * x + B * B + z * z - RMAX * RMAX, d = b * b - c; let vu = 1; if (d > 0) { const e = Math.sqrt(d), t0 = Math.max(.01, -b - e), t1 = -b + e; if (t1 > t0) { const m = Math.max(4, Math.ceil((t1 - t0) / .14)); for (let q = 0; q <= m; q++) { const t = t0 + (t1 - t0) * q / m, p = profondeur(F, x + dx * t, dy * t - B, z + dz * t); if (p < 1) { vu = 0; break; } if (p < 1.12) vu = Math.min(vu, (p - 1) / .12); } } } s += w * vu; }
    C[j * L + i] = .14 + .86 * s;
  }
  const R = new Float32Array(GX * GZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const a = i / n, b = j / n, p = Math.floor(a), q = Math.floor(b), fx = a - p, fy = b - q, k = q * L + p; R[j * GX + i] = (C[k] * (1 - fx) + C[k + 1] * fx) * (1 - fy) + (C[k + L] * (1 - fx) + C[k + L + 1] * fx) * fy; } return R;
};

/** où passe chaque trait de couteau sur la photo, et quel morceau on voit en chaque point. Un trait est une vraie entaille : le fond sombre, et la chair
 *  claire de chaque côté ; large quand les morceaux sont gros, d'un cheveu quand il y en a des milliers, et de la même largeur partout sur la peau */
export type Traits = {cel: Int32Array; plan: Uint8Array; force: Uint8Array};
export const tracer = (O: Objet, S: Morceaux): Traits => {
  const n = O.prof.length, l = O.photo.l, U = O.lieu, cel = new Int32Array(n), plan = new Uint8Array(n * 3), force = new Uint8Array(n * 3), {R} = S.F, large = Math.max(1.3, Math.min(5.2, S.cote * PXU * .03)), dur = Math.min(255, 30 + S.cote * PXU * 7);
  for (let p = 0; p < n; p++) {
    if (!O.prof[p]) { cel[p] = -1; continue; } let c = 0, m = 1; const g = p % l && O.prof[p - 1] ? p - 1 : p, d = (p + 1) % l && p + 1 < n && O.prof[p + 1] ? p + 1 : p, h = p >= l && O.prof[p - l] ? p - l : p, b = p + l < n && O.prof[p + l] ? p + l : p;
    for (let a = 0; a < 3; a++) {
      const f = (U[p * 3 + a] + R[a]) / S.s[a], i = Math.max(0, Math.min(S.k[a] - 1, Math.floor(f))), q = Math.round(f); c += i * m; m *= S.k[a]; if (q <= 0 || q >= S.k[a]) continue;
      const gx = d > g ? (U[d * 3 + a] - U[g * 3 + a]) / (d - g) : 0, gy = b > h ? (U[b * 3 + a] - U[h * 3 + a]) / ((b - h) / l) : 0, pente = Math.max(1e-4, Math.min(.0065, Math.sqrt(gx * gx + gy * gy))), e = 1 - Math.abs(f - q) * S.s[a] / pente / large; if (e > 0) { plan[p * 3 + a] = q; force[p * 3 + a] = e * dur; }
    }
    cel[p] = S.de[c];
  }
  return {cel, plan, force};
};

/* ---------- ce qui gicle à chaque coupe ---------- */
/** une goutte (ou une miette) : quand elle part, d'où, à quelle vitesse, sa grosseur, sa couleur, si elle brille, et où et quand elle retombe */
export type Goutte = {t: number; p: [number, number, number]; v: [number, number, number]; r: number; c: [number, number, number]; brille: number; sol: number; x: number; z: number};
const POIDS = 17;
/** combien chacun gicle, et de quoi : du jus, ou des miettes qui ne mouillent pas */
const GICLE: Record<string, [number, 'jus' | 'miette']> = {pomme: [2, 'jus'], orange: [4, 'jus'], citron: [4, 'jus'], citronvert: [4, 'jus'], kiwi: [3, 'jus'], pasteque: [4, 'jus'], oignon: [2, 'jus'], grenade: [4, 'jus'], avocat: [1, 'jus'], concombre: [3, 'jus'], savon: [3, 'miette'], terre: [4, 'jus'], bonbon: [3, 'miette'], gateau: [3, 'miette']};
export const lesGouttes = (nom: string, F: Forme, coupes: Coupe[], graine: number, teinte?: string): Goutte[] => {
  const [nb, quoi] = GICLE[nom] || [3, 'jus'], h = des(graine * 17 + coupes.length), L: Goutte[] = [], [A, B, C] = F.R, jus = nom === 'savon' && teinte ? [1, 3, 5].map((i) => parseInt(teinte.slice(i, i + 2), 16)) : INTERIEURS[nom].jus, n = Math.max(1, Math.round(nb * (coupes.length < 30 ? 1.5 : coupes.length < 80 ? 1 : .6)));
  for (const c of coupes) for (let i = 0; i < n; i++) {
    const a = (.12 + .76 * h()) * Math.PI, s = h() < .5 ? -1 : 1, e = .75 + .5 * h(); let p: [number, number, number], v: [number, number, number];
    if (c.axe === 1) { const z = (h() * 1.6 - .8) * C, k = Math.sqrt(Math.max(.05, 1 - (z / C) ** 2 - ((c.v - B) / B) ** 2 * .9)); p = [-A * k * .96, c.v, z]; v = [-(1.4 + 2.6 * h()), .8 + 2.6 * h(), z * 1.2 + (h() - .5) * 1.4]; }
    else { const u = Math.cos(a), w = Math.sin(a), q = c.v, d = c.axe === 0 ? rayon(F, q, w * .8, u * .8) : rayon(F, u * .8, w * .8, q), g = Math.sqrt(Math.max(.04, d * d - q * q)) * .97, y = B + w * g; p = c.axe === 0 ? [q, y, u * g] : [u * g, y, q]; const o = s * (.5 + 1.9 * h()), l = u * (.9 + 1.5 * h()), m = 1.5 + 3.1 * h(); v = c.axe === 0 ? [o, m, l] : [l, m, o]; }
    v = [v[0] * e, v[1] * e, v[2] * e]; const y0 = Math.max(.02, p[1]), sol = (v[1] + Math.sqrt(v[1] * v[1] + 2 * POIDS * y0)) / POIDS, r = (.011 + .019 * h() * h()) * (quoi === 'miette' ? 1.05 : 1), t = quoi === 'miette' ? .8 + .3 * h() : .92 + .12 * h();
    L.push({t: c.tc - .012 + .02 * h(), p: [p[0], y0, p[2]], v, r, c: [jus[0] * t, jus[1] * t, jus[2] * t], brille: quoi === 'jus' ? 1 : 0, sol, x: p[0] + v[0] * sol, z: p[2] + v[2] * sol});
  }
  return L;
};
/** une goutte sur l'image : une petite boule claire, étirée le long de son vol (d'un bout à l'autre de ce qu'elle parcourt pendant que l'image se prend) */
const jeter = (E: Ecran, V: Vue, A: number[], B: number[], r: number, c: number[], brille: number) => {
  const [xa, ya, w] = projeter(E, V, A[0], A[1], A[2]), [xb, yb] = projeter(E, V, B[0], B[1], B[2]), R = Math.max(1.2, r * PXU * 12 * V.zoom * w * E.q), X = (xa + xb) / 2, Y = (ya + yb) / 2, d = Math.hypot(xb - xa, yb - ya), ux = d > .1 ? (xb - xa) / d : 1, uy = d > .1 ? (yb - ya) / d : 0, e = R + Math.min(d / 2, R * 2.4), g = R * Math.sqrt(R / e) ** .5, x0 = Math.max(0, Math.floor(X - e)), x1 = Math.min(E.l - 1, Math.ceil(X + e)), y0 = Math.max(0, Math.floor(Y - e)), y1 = Math.min(E.h - 1, Math.ceil(Y + e)); lignes(E, y0, y1);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const p = i + .5 - X, q = j + .5 - Y, a = (p * ux + q * uy) / e, b = (q * ux - p * uy) / g, s = a * a + b * b; if (s > 1) continue; const k = j * E.l + i; if (E.z[k] > w) continue; const m = Math.sqrt(1 - s), nx = a * ux - b * uy, ny = a * uy + b * ux;
    const l = .66 + .44 * Math.max(0, -.5 * nx - .62 * ny + .6 * m) + (brille ? .2 * Math.max(0, .5 * nx + .6 * ny) : 0), f = brille ? 200 * Math.max(0, -.46 * nx - .6 * ny + .66 * m) ** 22 : 0; E.z[k] = w; E.px[k] = 0xff000000 | Math.min(255, c[2] * l + f) << 16 | Math.min(255, c[1] * l + f) << 8 | Math.min(255, c[0] * l + f);
  }
};
/** celles qui volent à l'instant u (un peu allongées par leur vitesse), et la trace mouillée de celles qui sont tombées */
const gicler = (E: Ecran, V: Vue, L: Goutte[], u: number, C: Float32Array): Float32Array => {
  let R: Float32Array | null = null; for (const g of L) {
    const t = u - g.t; if (t <= 0) continue;
    if (t < g.sol) { const ou = (q: number) => [g.p[0] + g.v[0] * q, Math.max(g.r, g.p[1] + g.v[1] * q - POIDS / 2 * q * q), g.p[2] + g.v[2] * q]; jeter(E, V, ou(Math.max(0, t - .006)), ou(t + .006), g.r, g.c, g.brille); continue; }
    if (!g.brille) { const P = [g.x, g.r * .8, g.z]; jeter(E, V, P, P, g.r, g.c, 0); continue; } if (Math.abs(g.x) > 2.4 || Math.abs(g.z) > 1.72) continue;
    if (!R) R = new Float32Array(C); const e = g.r * 2.3, x0 = Math.floor((g.x - e + RX) / PAS), z0 = Math.floor((g.z - e + RZ) / PAS), n = Math.ceil(2 * e / PAS) + 1; for (let b = z0; b <= z0 + n; b++) for (let a = x0; a <= x0 + n; a++) { if (a < 0 || b < 0 || a >= GX || b >= GZ) continue; const d = Math.hypot((a + .5) * PAS - RX - g.x, (b + .5) * PAS - RZ - g.z) / e; if (d < 1.4) R[b * GX + a] *= 1 - .2 * Math.max(0, Math.min(1, (1.4 - d) / .8)); }
  }
  return R || C;
};

/** ce qui se passe : les coupes déjà faites sur chaque axe [x, y, z], l'instant depuis le début de la manche (la vague), la hauteur de l'objet quand il tombe, et son écrasement */
export type Etat = {t: number; faites: [number, number, number]; haut: number; ecrase: number; lame?: Place | null; gouttes?: Goutte[]; u?: number};
const poserPhoto = (E: Ecran, V: Vue, O: Objet, S: Morceaux | null, X: Traits | null, e: Etat, coupe: number[], chair: number[]) => {
  const B = O.F.R[1], a = projeter({...E, q: 1, x0: 0, y0: 0}, V, 0, 0, 0), b = projeter({...E, q: 1, x0: 0, y0: 0}, V, 0, e.haut, 0), g = V.zoom * b[2] / a[2], gx = g * (1 + e.ecrase * .5), gy = g * (1 - e.ecrase), pied = projeter({...E, q: 1, x0: 0, y0: 0}, VUE1, 0, 0, 0), P = O.photo, q = E.q;
  // le point (u, v) de la photo est à l'écran en b + (photo - pied) × g
  const X0 = b[0] + (P.x - pied[0]) * gx, Y0 = b[1] + (P.y - pied[1]) * gy, px = P.px, l = P.l, tout = !S || e.t < 1e-6; void B;
  const ya = Math.max(0, Math.ceil((Y0 - E.y0) * q - .5)), yb = Math.min(E.h - 1, Math.floor((Y0 + P.h / 2 * gy - E.y0) * q - .5)), xa = Math.max(0, Math.ceil((X0 - E.x0) * q - .5)), xb = Math.min(E.l - 1, Math.floor((X0 + P.l / 2 * gx - E.x0) * q - .5)), pas = 2 / gx / q; lignes(E, ya, yb);
  const [fx, fy, fz] = e.faites, seuil = S ? S.t : null;
  for (let y = ya; y <= yb; y++) {
    const v = Math.floor(((y + .5) / q + E.y0 - Y0) * 2 / gy); if (v < 0 || v >= P.h) continue; let u = ((xa + .5) / q + E.x0 - X0) * 2 / gx; const o = v * l;
    for (let x = xa; x <= xb; x++, u += pas) {
      const k = o + (u | 0), c = px[k]; if (c >>> 24 < 128) continue; const i = O.prof[k] * b[2] / a[2], p = y * E.l + x; if (i <= E.z[p]) continue;
      if (X) { const m = X.cel[k]; if (!tout && m >= 0 && seuil![m] <= e.t) continue; const n = k * 3; let f = 0; if (X.plan[n] && X.plan[n] <= fx) f = X.force[n]; if (X.plan[n + 1] && X.plan[n + 1] <= fy && X.force[n + 1] > f) f = X.force[n + 1]; if (X.plan[n + 2] && X.plan[n + 2] <= fz && X.force[n + 2] > f) f = X.force[n + 2];
        if (f) { const fond = f > 128 ? Math.min(256, (f - 128) * 3) : 0, bord = Math.min(200, f * 2.2), w = 256 - bord, q = 256 - fond, R = ((c & 255) * w + chair[0] * bord) * q + coupe[0] * 256 * fond >> 16, G = ((c >> 8 & 255) * w + chair[1] * bord) * q + coupe[1] * 256 * fond >> 16, B = ((c >> 16 & 255) * w + chair[2] * bord) * q + coupe[2] * 256 * fond >> 16; E.z[p] = i; E.px[p] = 0xff000000 | B << 16 | G << 8 | R; continue; } }
      E.z[p] = i; E.px[p] = c | 0xff000000;
    }
  }
};

const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1], M = new Float64Array(9);
/** la zone de l'écran qu'on repeint */
export const ZONE = {x: 0, y: 460, l: 1080, h: 1340};
let E0: Ecran | null = null;
export const peindreScene = (V: Vue, L: Lumiere, O: Objet, S: Morceaux | null, X: Tranches | null, T: Traits | null, e: Etat, D: Uint8ClampedArray, q = 2) => {
  if (!E0 || E0.q !== q) E0 = ecranVide(ZONE.x, ZONE.y, ZONE.l, ZONE.h, q); const E = E0, I = INTERIEURS[O.nom]; effacer(E);
  const vague = S !== null && X !== null && e.t > 0; let C = O.ombre;
  if (vague) {
    const s = S!, t = e.t, H0 = poses(s, t), H = reliefDe(s, t, H0, O.dessus), bas = plusBas(H0, s.cote), Q: Peintre = {E, V, S: L, tendre: I.tendre, H, peau: O.peau, pl: O.pl, ph: O.ph}, gros = s.cote > .16, [kx, ky, kz] = s.k;
    for (let p = s.n - 1; p >= 0; p--) {   // ceux de devant d'abord : ce qu'ils cachent n'est plus calculé
      const o = 3 * p, d = t - s.t[p];
      if (d >= CHUTE) { if (!gros && enfoui(bas, s, p)) continue; peindreMorceau(Q, s, X!, p, s.b[o], s.b[o + 1], s.b[o + 2], s.fin, 9 * p, .985, gros ? 1 : s.jour[p], gros ? 1 : s.creux[p], gros ? 1 : 0); continue; }
      if (d > 0) {
        const k = d / CHUTE, saut = .10 + .16 * ((p * 7919) % 97) / 97; orienter(s, p, k, M); let y = s.a[o + 1] + saut * k - (s.a[o + 1] + saut - s.b[o + 1]) * k * k; const bas = (Math.abs(M[3]) * s.s[0] + Math.abs(M[4]) * s.s[1] + Math.abs(M[5]) * s.s[2]) / 2 * (1 - k * k * k * k * k * k); if (y < bas) y = bas;
        const w = k < .6 ? 0 : (k - .6) / .4; peindreMorceau(Q, s, X!, p, s.a[o] + (s.b[o] - s.a[o]) * k, y, s.a[o + 2] + (s.b[o + 2] - s.a[o + 2]) * k, M, 0, 1 - .015 * k, gros ? 1 : 1 + (s.jour[p] - 1) * w, gros ? 1 : 1 + (s.creux[p] - 1) * w, gros ? w : 0); continue;
      }
      // encore debout : seulement les faces que ses voisins partis ont découvertes
      const c = s.cel[p], i = c % kx, j = Math.floor(c / kx) % ky, l = Math.floor(c / kx / ky); let f = 0; const parti = (n: number) => { const m = s.de[n]; return m >= 0 && m !== p && s.t[m] <= t; };
      if (i > 0 && parti(c - 1)) f |= 1; if (j < ky - 1 && parti(c + kx)) f |= 8; if (l < kz - 1 && parti(c + kx * ky)) f |= 32; if (f) peindreMorceau(Q, s, X!, p, s.a[o], s.a[o + 1], s.a[o + 2], ID, 0, 1, 1, 1, 1, f, true);
    }
    // l'ombre : celle des morceaux posés, et ce qui reste de celle de l'objet debout (la fenêtre est à gauche : elle part en dernier à droite)
    C = ombreDe(H0); const A = s.F.R[0], debut = s.t.reduce((m, v) => v < m ? v : m, 9), fin = s.t.reduce((m, v) => v > m ? v : m, 0), front = -A - .3 + (2 * A + 1.4) * (t - debut) / (fin - debut + .1); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const w = Math.max(0, Math.min(1, ((i + .5) * PAS - RX - front) / .9 + .5)); if (w > 0) C[j * GX + i] *= 1 - (1 - O.ombre[j * GX + i]) * w; }
  } else if (e.haut > 0) { const f = Math.max(.12, 1 - e.haut * .45); C = O.ombre.map((v) => 1 - (1 - v) * f); }
  poserPhoto(E, V, O, S, T, e, I.coupe, I.jus); if (e.lame) C = ombreLame(C, e.lame); if (e.gouttes && e.u !== undefined) C = gicler(E, V, e.gouttes, e.u, C); return {E, vu: reduire(E, ombreAuSol(E, V, C), D)};
};

/** le coup de lame qui débarrasse la planche : tout ce qui est à droite du tranchant (x = front) est poussé, et s'entasse contre lui. Trois
 *  couches, à poser dans cet ordre : l'ombre, (la lame), ce qui est poussé, ce qui n'a pas encore bougé ; rend les lignes peintes de chacune */
export const balayer = (V: Vue, L: Lumiere, O: Objet, S: Morceaux, X: Tranches, front: number, sol: Uint8ClampedArray, pousse: Uint8ClampedArray, reste: Uint8ClampedArray, q = 2) => {
  if (!E0 || E0.q !== q) E0 = ecranVide(ZONE.x, ZONE.y, ZONE.l, ZONE.h, q); const E = E0, I = INTERIEURS[O.nom], H = new Float32Array(GX * GZ), n = S.n, P = new Float32Array(n * 2), PROF = 1.0, gros = S.cote > .16;
  for (let p = 0; p < n; p++) { const x = S.b[3 * p], s = x - (front - PROF), k = s > 0 ? s / (s + PROF) : 0; P[2 * p] = s > 0 ? front - PROF + PROF * k - S.cote * .4 * k : x; P[2 * p + 1] = S.b[3 * p + 1] * (1 + .55 * k); if (P[2 * p] > -RX && P[2 * p] < RX) poserSur(H, S.emp[p], P[2 * p], P[2 * p + 1], S.b[3 * p + 2], S.cote, S.monte); }
  const bas = plusBas(H, S.cote), C = ombreLame(ombreDe(H), {axe: 0, p: front, h: 0, ox: 0, oy: 0}), Q: Peintre = {E, V, S: L, tendre: I.tendre, H, peau: O.peau, pl: O.pl, ph: O.ph}; effacer(E); const vus = [reduire(E, ombreAuSol(E, V, C), sol)];
  const passe = (bouge: boolean, D: Uint8ClampedArray) => { effacer(E); for (let p = n - 1; p >= 0; p--) { const x = P[2 * p], b = x !== S.b[3 * p]; if (b !== bouge) continue; if (!gros && x > -RX + .1 && x < RX - .1) { const m = Math.max(0, Math.min(GZ - 1, Math.floor((S.b[3 * p + 2] + RZ) / PAS))) * GX + Math.floor((x + RX) / PAS); if (P[2 * p + 1] + S.cote * .5 < bas[m] - S.cote * 1.6) continue; } peindreMorceau(Q, S, X, p, x, P[2 * p + 1], S.b[3 * p + 2], S.fin, 9 * p, .985, gros ? 1 : S.jour[p], gros ? 1 : S.creux[p], gros ? 1 : 0); } vus.push(reduire(E, null, D)); };
  passe(true, pousse); passe(false, reste); return vus;
};
