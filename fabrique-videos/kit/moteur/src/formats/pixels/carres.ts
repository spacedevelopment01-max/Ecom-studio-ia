/* carres.ts : le pavé, peint point par point. Chaque carré a ses bords ronds, sa rainure et son éclat : la lumière au bord d'un carré a été mesurée
   dans l'atelier (lumiere.ts), puis elle est posée ici sur toutes les couleurs et à toutes les tailles, du pavé entier au plus petit carré. Aucune 3D
   de la carte graphique. Tout ne dépend que de l'instant. */
import {auHasard, bords, borne, CE, COTE, FIN, HAUT, ligne, moyenne, place, projeter, SE, type Etape} from './table';
import {LUMIERES, type Lumiere, type Matiere} from './lumiere';

/** la zone peinte, en points de la vidéo */
export const ZONE = {x: 60, y: 420, l: 960, h: 940};
const K0 = projeter(0, HAUT, 0)[2], KV = 242.8, R4 = ZONE.h * 4 + 80;   // points par unité au milieu du pavé, en largeur et en profondeur
/** la profondeur et l'échelle de chaque quart de ligne de la zone, sur le dessus du pavé */
const ZR = new Float32Array(R4), KR0 = new Float32Array(R4); for (let r = 0; r < R4; r++) { const [z, k] = ligne(ZONE.y + .5 + (r - 40) / 4); ZR[r] = z; KR0[r] = k; }
const haut = (z: number) => projeter(0, HAUT, z)[1];

/* ---------- la lumière selon la distance au bord ---------- */
const OCT = 8, LT = 1024; type Tables = {D: Float32Array; S: Float32Array; z: number};     // z : la largeur du bord rond, en points
/** un éclat s'ajoute à la lumière, pas aux couleurs de l'écran : mesuré s, il éclaire un point moyen de tant */
const eclat = (v: number) => 255 * ((.2 + v ** 2.2) ** (1 / 2.2) - .2 ** (1 / 2.2));
const FAITES = new Map<string, Tables>();
/** w : la largeur de la bande, en unités (une petite bande a de petits bords) ; k : points par unité. Chaque valeur est la moyenne sur un point : aucun scintillement, même sur les plus petits carrés */
const table = (m: Matiere, nom: Exclude<keyof Lumiere, 'zone' | 'tranche'>, w: number, k: number): Tables => {
  const cle = `${m}|${nom}|${w.toFixed(4)}|${k | 0}`, deja = FAITES.get(cle); if (deja) return deja; const L = LUMIERES[m], [PD_, PS] = L[nom], n = PD_.length, q = Math.max(1, 2 * L.zone / (.8 * w)), fin = PD_[n - 1], D = new Float32Array(LT), S = new Float32Array(LT), brille = borne(w * k / 170, .10, .8), sub = 8, plat = eclat(PS[n - 1]);
  const lire = (T: number[], d: number) => { const u = Math.max(0, d) / .2 * n - .5, i = Math.max(0, Math.min(n - 1, Math.floor(u))), f = borne(u - i); return T[i] + (T[Math.min(n - 1, i + 1)] - T[i]) * f; };
  for (let i = 0; i < LT; i++) { let a = 0, b = 0; for (let s = 0; s < sub; s++) { const d = q * (i / OCT - .5 + (s + .5) / sub) / k; a += lire(PD_, d); b += lire(PS, d); } D[i] = a / sub / fin; S[i] = Math.max(0, eclat(b / sub) - plat) * brille; }
  const T = {D, S, z: L.zone / q * k}; FAITES.set(cle, T); return T;
};
/** la matière de près : un grain très léger, qui ne bouge pas */
const GRAINS = new Map<Matiere, Int8Array>();
const grain = (m: Matiere) => {
  const deja = GRAINS.get(m); if (deja) return deja; const n = 256, G = new Int8Array(n * n), T = new Float32Array(n * n), [gros, petit] = {gelee: [3, 2], savon: [7, 2], mat: [6, 5]}[m];
  for (const [pas, force] of [[64, gros], [32, gros * .6], [8, petit * .7], [1, petit]] as const) { const q = n / pas; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / pas, b = y / pas, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), h = (p: number, r: number) => auHasard(p % q, r % q, pas) * 2 - 1; T[y * n + x] += force * (pas === 1 ? h(i, j) : (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv); } }
  for (let i = 0; i < n * n; i++) G[i] = Math.max(-40, Math.min(40, Math.round(T[i]))); GRAINS.set(m, G); return G;
};

/* ---------- les couleurs des carrés après i coups ---------- */
/** k : de l'ancienne couleur (0) à la nouvelle (1), pour les deux bandes qu'on vient de séparer */
export const couleurs = (E: Etape[], som: Float64Array, i: number, k: number): {bx: number[]; bz: number[]; C: Uint32Array} => {
  const {x: bx, z: bz} = bords(E, i), nx = bx.length - 1, nz = bz.length - 1, C = new Uint32Array(nx * nz), e = E[i], amp = .035 * borne(Math.min(COTE / nx, COTE / nz) * K0 / 40, .12, 1);
  for (let j = 0; j < nz; j++) for (let c = 0; c < nx; c++) {
    const x0 = bx[c], x1 = bx[c + 1], z0 = bz[j], z1 = bz[j + 1], f = 1 + amp * (auHasard(x0, z0) * 2 - 1); let r = moyenne(som, x0, x1, z0, z1, 0), v = moyenne(som, x0, x1, z0, z1, 1), b = moyenne(som, x0, x1, z0, z1, 2);
    if (k < 1 && i > 0) { const [a0, a1, p, q] = e.axe === 'x' ? [x0, x1, x1 === e.cut ? x0 : bx[c - 1], x1 === e.cut ? bx[c + 2] : x1] : [z0, z1, z1 === e.cut ? z0 : bz[j - 1], z1 === e.cut ? bz[j + 2] : z1]; if (a0 === e.cut || a1 === e.cut) { const m = (n: number) => e.axe === 'x' ? moyenne(som, p, q, z0, z1, n) : moyenne(som, x0, x1, p, q, n); r = m(0) + (r - m(0)) * k; v = m(1) + (v - m(1)) * k; b = m(2) + (b - m(2)) * k; } }
    C[j * nx + c] = Math.min(255, b * f) << 16 | Math.min(255, v * f) << 8 | Math.min(255, r * f);
  }
  return {bx, bz, C};
};

/* ---------- le pavé ---------- */
/** ce qui le bouge : o = de combien la coupe s'ouvre (en unités, de chaque côté) ; houle = la hauteur de la vague (en unités) et depuis quand elle court ; ombre = la bande où la lame cache le jour */
export type Geste = {axe: 'x' | 'z'; c: number; o: number; houle: number; dt: number; ombre?: {axe: 'x' | 'z'; a: number; b: number; f: number; flou: number} | null};
const ecarter = (b: number[], c: number, o: number): [Float32Array, Float32Array] => { const n = b.length - 1, G = new Float32Array(n), D = new Float32Array(n), va = (p: number, cote: number) => p + (Math.abs(p - c) < 1e-6 ? cote * o : Math.sign(p - c) * o * Math.exp(-Math.abs(p - c) / .5)); for (let i = 0; i < n; i++) { G[i] = va(place(b[i]), 1); D[i] = va(place(b[i + 1]), -1); } return [G, D]; };
/** la vague qui part de la coupe : sa hauteur et sa pente à la distance d */
const vague = (d: number, h: number, dt: number): [number, number] => { const a = Math.abs(d), p = dt * 17 - a * 3.2; if (h < 1e-4 || p <= 0) return [0, 0]; const e = h * Math.exp(-dt / .2 - a / .9); return [e * Math.sin(p), -Math.sign(d) * e * (3.2 * Math.cos(p) + Math.sin(p) / .9)]; };
const nappeX = (x: number) => 1 - .022 * x, nappeZ = (z: number) => 1 - .020 * z;     // la fenêtre est derrière, à gauche
/** l'éclat d'un bord s'éteint dans les coins, qui sont ronds eux aussi : chaque carré a le sien */
const coin = (d: number) => borne((d - .35) * 1.5);
/** les coins du pavé : derrière, on voit le rond du dessus ; devant, celui du pied */
const arrondi = (e: number) => e < .05 ? .05 - Math.sqrt(Math.max(0, .05 ** 2 - (.05 - Math.max(0, e)) ** 2)) : 0;
const passe = (x: number, O: NonNullable<Geste['ombre']>) => { const d = Math.max(O.a - x, x - O.b); return d >= O.flou ? 1 : 1 - O.f * (1 - borne(.5 + d / O.flou / 2) ** 2 * (3 - 2 * borne(.5 + d / O.flou / 2))); };

const JR = new Int16Array(R4), DR = new Float32Array(R4), SR = new Float32Array(R4), AR = new Float32Array(R4), KR = new Float32Array(R4), IR = new Float32Array(R4), FR = new Float32Array(R4), COL = new Int16Array(ZONE.l), DX = new Int32Array(ZONE.l), SX = new Float32Array(ZONE.l), FX = new Float32Array(ZONE.l), AX = new Float32Array(ZONE.l), MONTE = new Int32Array(ZONE.l);
export type Carres = {bx: number[]; bz: number[]; C: Uint32Array};
/** peint le pavé dans P (une image de la taille de la zone) ; rend ses lignes peintes. relief : 1 = de vrais carrés, 0 = tout lisse */
export const peindrePave = (P: Uint32Array, m: Matiere, {bx, bz, C}: Carres, G: Geste): [number, number] => {
  const L = ZONE.l, nx = bx.length - 1, nz = bz.length - 1, [Gx, Dx] = ecarter(bx, G.axe === 'x' ? G.c : 99, G.axe === 'x' ? G.o : 0), [Gz, Dz] = ecarter(bz, G.axe === 'z' ? G.c : 99, G.axe === 'z' ? G.o : 0), T = LUMIERES[m].tranche, nt = T[0].length, O = G.ombre, grains = grain(m); P.fill(0); JR.fill(-1); AR.fill(0);
  // les lignes : à quelle bande appartient chaque quart de ligne, et la lumière qu'elle reçoit
  const leve = (z: number) => G.axe === 'z' ? vague(z - G.c, G.houle, G.dt) : [0, 0], bas = (z: number) => haut(z) - leve(z)[0] * CE * K0, r0 = (Y: number) => (Y - ZONE.y - .5) * 4 + 40, Yh = bas(Gz[0]), Yd = bas(Dz[nz - 1]), Yf = projeter(0, 0, Dz[nz - 1])[1];
  for (let j = 0; j < nz; j++) {
    const w = place(bz[j + 1]) - place(bz[j]), Ya = bas(Gz[j]), Yb = bas(Dz[j]), A = table(m, j ? 'derriere' : 'bord_derriere', w, KV), B = table(m, j < nz - 1 ? 'devant' : 'bord_devant', w, KV), a = Math.max(0, Math.ceil(r0(Ya))), b = Math.min(R4, Math.ceil(r0(Yb)));
    for (let r = a; r < b; r++) { const Y = ZONE.y + .5 + (r - 40) / 4, ia = Math.min(LT - 1, (Y - Ya) * OCT | 0), ib = Math.min(LT - 1, (Yb - Y) * OCT | 0), z = ZR[r]; JR[r] = j; KR[r] = KR0[r]; DR[r] = A.D[ia] * B.D[ib] * nappeZ(z) * (1 + .8 * leve(z)[1]) * (O && O.axe === 'z' ? passe(z, O) : 1); SR[r] = A.S[ia] + B.S[ib]; FR[r] = coin(Math.min(Y - Ya, Yb - Y) / A.z); IR[r] = arrondi(z - Gz[0]); }
    // entre deux bandes qui s'écartent, on voit la tranche de celle de derrière ; devant le pavé, toute sa tranche
    const Yn = j < nz - 1 ? bas(Gz[j + 1]) : Yf, c = Math.min(R4, Math.ceil(r0(Yn))), hautT = (Yf - Yd) || 1; for (let r = b; r < c; r++) { const Y = ZONE.y + .5 + (r - 40) / 4, u = borne((Y - Yb) / hautT), g = j < nz - 1 ? (1 - .75 * borne((Y - Yb) / Math.max(1, Yn - Yb))) : 1, i = Math.min(nt - 1, u * nt | 0); JR[r] = j; KR[r] = KR0[Math.max(0, Math.min(R4 - 1, b - 1))] * (1 - .031 * u); DR[r] = T[0][i] * g; SR[r] = 0; FR[r] = 0; IR[r] = j < nz - 1 ? 0 : arrondi((Yf - Y) / (SE * K0)); }
  }
  const fin = Math.min(R4, Math.ceil(r0(Yf) + 2)), deb = Math.max(0, Math.floor(r0(Yh) - 2)); for (let r = deb; r < fin; r++) { const Y = ZONE.y + .5 + (r - 40) / 4; AR[r] = borne(Math.min(Y + .5, Yf) - Math.max(Y - .5, Yh)); if (JR[r] < 0) { const q = Y < Yh ? Math.min(R4 - 1, Math.ceil(r0(Yh))) : Math.ceil(r0(Yf)) - 1; JR[r] = JR[q]; DR[r] = DR[q]; SR[r] = SR[q]; FR[r] = FR[q]; KR[r] = KR[q]; IR[r] = IR[q]; } }
  // les colonnes, refaites toutes les quatre lignes (l'échelle change très peu de l'une à l'autre)
  const TX = Array.from({length: nx}, (_, c) => { const w = place(bx[c + 1]) - place(bx[c]); return [table(m, c ? 'gauche' : 'bord_gauche', w, K0), table(m, c < nx - 1 ? 'droite' : 'bord_droite', w, K0)] as const; }), onde = G.axe === 'x' && G.houle * Math.exp(-G.dt / .2) > .002;
  MONTE.fill(0); if (onde) for (let X = 0; X < L; X++) MONTE[X] = Math.round(vague((X + ZONE.x + .5 - 540) / K0 - G.c, G.houle, G.dt)[0] * CE * K0 * 4);
  const y0 = Math.max(0, (deb - 40 >> 2) - 8), y1 = Math.min(ZONE.h - 1, (fin - 40 >> 2) + 8); let xa = 0, xb = -1, tranche = false;
  for (let y = y0; y <= y1; y++) {
    const rm = y * 4 + 40, r_ = Math.max(deb, Math.min(fin - 1, rm)), enBas = ZONE.y + y + .5 > Yd;
    if (y === y0 || (y & 3) === 0 || enBas !== tranche || IR[r_] > .007) {
      tranche = enBas; const k = KR[r_], ins = IR[r_] * k, x0 = 540 + Gx[0] * k + ins - ZONE.x, x1 = 540 + Dx[nx - 1] * k - ins - ZONE.x; xa = Math.max(0, Math.floor(x0)); xb = Math.min(L - 1, Math.ceil(x1) - 1);
      for (let c = 0; c < nx; c++) {
        const Xa = 540 + Gx[c] * k - ZONE.x, Xb = 540 + Dx[c] * k - ZONE.x, Xn = c < nx - 1 ? 540 + Gx[c + 1] * k - ZONE.x : Xb, [A, B] = TX[c], milieu = (Xb + Xn) / 2, large = Math.max(1, (Xn - Xb) / 2), a = Math.max(xa, Math.ceil((c ? Xa - (Xa - (540 + Dx[c - 1] * k - ZONE.x)) / 2 : Xa - 1) - .5)), b = Math.min(xb + 1, Math.ceil((c < nx - 1 ? milieu : Xb + 1) - .5));
        for (let X = a; X < b; X++) {
          const p = X + .5, da = p - Xa, db = Xb - p, x = (p + ZONE.x - 540) / k; COL[X] = c; let d: number, s: number;
          if (da < 0 && c) { const u = -da / Math.max(1, (Xa - (540 + Dx[c - 1] * k - ZONE.x)) / 2); d = A.D[0] + (.34 - .26 * u - A.D[0]) * borne(-da); s = 0; } else if (db < 0 && c < nx - 1) { const u = -db / large; d = B.D[0] + (.46 - .38 * u - B.D[0]) * borne(-db); s = 0; }
          else { const ia = Math.min(LT - 1, Math.max(0, da) * OCT | 0), ib = Math.min(LT - 1, Math.max(0, db) * OCT | 0); d = A.D[ia] * B.D[ib]; s = A.S[ia] + B.S[ib]; }
          FX[X] = coin(Math.min(da, db) / A.z); d *= nappeX(x); if (O && O.axe === 'x') d *= passe(x, O); if (onde) d *= 1 + .8 * vague(x - G.c, G.houle, G.dt)[1]; DX[X] = d * 1024; SX[X] = s;
        }
      }
      AX.fill(1, xa, xb + 1); if (xb >= xa) { AX[xa] = Math.min(AX[xa], borne(xa + 1 - x0)); AX[xb] = Math.min(AX[xb], borne(x1 - xb)); }
    }
    const gy = (y & 255) << 8; for (let X = xa; X <= xb; X++) {
      const r = rm + MONTE[X]; if (r < deb || r >= fin) continue; const al = AR[r] * AX[X]; if (al <= 0) continue; const q = C[JR[r] * nx + COL[X]], u = Math.max(0, DX[X] * DR[r] + grains[gy | (X & 255)] * 4) | 0, s = SX[X] * FR[r] + SR[r] * FX[X];
      let R = ((q & 255) * u >> 10) + s, V = ((q >> 8 & 255) * u >> 10) + s, B = ((q >> 16) * u >> 10) + s; if (R > 255) R = 255; if (V > 255) V = 255; if (B > 255) B = 255; P[y * L + X] = (al >= 1 ? 255 : al * 255) << 24 | B << 16 | V << 8 | R;
    }
  }
  return [y0, y1];
};
