/* chairs.ts : l'intérieur de ce qu'on coupe. Une fonction par objet : pour n'importe quel point (x, y, z autour du centre, d = 0 au centre et 1
   sur la peau), sa couleur et son éclat. La même fonction peint la tranche que le couteau vient d'ouvrir et chaque face des morceaux. */

// ---------- deux bruits qui se répètent, calculés une fois ----------
const hasard = (graine: number) => { let s = graine % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const N1 = 32, N2 = 48, CASES = 6;
let NUAGE: Float32Array | null = null, GRAINS: Float32Array | null = null, ECARTS: Float32Array | null = null;
const preparer = () => {
  if (NUAGE) return; const h = hasard(77); NUAGE = new Float32Array(N1 ** 3); for (let i = 0; i < NUAGE.length; i++) NUAGE[i] = h();
  const P = new Float32Array(CASES ** 3 * 3); for (let i = 0; i < P.length; i++) P[i] = h(); GRAINS = new Float32Array(N2 ** 3); ECARTS = new Float32Array(N2 ** 3); const u = CASES / N2;
  for (let c = 0; c < N2; c++) for (let b = 0; b < N2; b++) for (let a = 0; a < N2; a++) {
    const x = a * u, y = b * u, z = c * u, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f1 = 9, f2 = 9;
    for (let r = -1; r <= 1; r++) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const m = (((k + r + CASES) % CASES) * CASES * CASES + ((j + q + CASES) % CASES) * CASES + ((i + p + CASES) % CASES)) * 3, dx = i + p + P[m] - x, dy = j + q + P[m + 1] - y, dz = k + r + P[m + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const n = c * N2 * N2 + b * N2 + a; f1 = Math.sqrt(f1); GRAINS[n] = f1; ECARTS[n] = Math.sqrt(f2) - f1;
  }
};
const lire = (T: Float32Array, n: number, x: number, y: number, z: number) => {
  let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); const a = x - i, b = y - j, c = z - k; i = (i % n + n) % n; j = (j % n + n) % n; k = (k % n + n) % n; const I = i + 1 === n ? 0 : i + 1, J = (j + 1 === n ? 0 : j + 1) * n, K = (k + 1 === n ? 0 : k + 1) * n * n; j *= n; k *= n * n;
  return ((T[k + j + i] * (1 - a) + T[k + j + I] * a) * (1 - b) + (T[k + J + i] * (1 - a) + T[k + J + I] * a) * b) * (1 - c) + ((T[K + j + i] * (1 - a) + T[K + j + I] * a) * (1 - b) + (T[K + J + i] * (1 - a) + T[K + J + I] * a) * b) * c;
};
/** un nuage doux, de 0 à 1 (une bosse par unité) */
export const nuage = (x: number, y: number, z: number) => lire(NUAGE!, N1, x, y, z);
/** des cellules serrées (une par unité) : la distance au grain le plus proche (0 au milieu du grain, environ 0,7 au bord) */
const grains = (x: number, y: number, z: number) => lire(GRAINS!, N2, x * N2 / CASES, y * N2 / CASES, z * N2 / CASES);
/** les mêmes cellules : 0 sur la paroi entre deux grains, puis de plus en plus grand vers l'intérieur */
const parois = (x: number, y: number, z: number) => lire(ECARTS!, N2, x * N2 / CASES, y * N2 / CASES, z * N2 / CASES);
const sauts = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** de 0 (en a) à 1 (en b), en douceur ; a peut être plus grand que b */
const pente = (a: number, b: number, x: number) => { const t = (x - a) / (b - a); return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };

type C3 = [number, number, number];
const vers = (R: Float64Array, c: C3, k: number) => { if (k <= 0) return; if (k > 1) k = 1; R[0] += (c[0] - R[0]) * k; R[1] += (c[1] - R[1]) * k; R[2] += (c[2] - R[2]) * k; };
const met = (R: Float64Array, c: C3, g: number) => { R[0] = c[0]; R[1] = c[1]; R[2] = c[2]; R[3] = g; };
const fois = (R: Float64Array, k: number) => { R[0] *= k; R[1] *= k; R[2] *= k; };

/** R : la demi-taille de l'objet ; la peau est posée par le moteur (d ≥ 1 - peau) */
export type Chair = (x: number, y: number, z: number, d: number, R: Float64Array) => void;
export type Interieur = {chair: (R: number[], teinte?: string) => Chair; peau: number; jus: C3; tendre: number; coupe: C3};

const agrume = (ecorce: C3, blanc: C3, jus1: C3, jus2: C3, paroi: C3, pepins: number, epais: number) => (T: number[]): Chair => {
  const n = 10; return (x, y, z, d, R) => {
    const r = Math.hypot(y / T[1], z / T[2]), a = Math.atan2(z, y), g0 = nuage(x * 3, y * 3, z * 3);
    if (d > 1 - epais * .5) { met(R, ecorce, 60); const o = grains(x * 15, y * 15, z * 15); fois(R, .84 + .3 * o); vers(R, blanc, pente(1 - epais * .32, 1 - epais * .5, d)); return; }   // l'écorce et ses petites poches d'huile
    const s = (a + Math.PI) / (2 * Math.PI) * n + .22 * (nuage(x * 1.3 + 5, 0, 0) - .5), k = Math.floor(s), f = s - k, bord = Math.min(f, 1 - f) * 2 * Math.PI / n * r, c0 = .075 + .03 * g0;
    met(R, blanc, 26); fois(R, .96 + .06 * nuage(x * 22, y * 22, z * 22));
    const dedans = pente(1 - epais + .012, 1 - epais - .012, d) * pente(c0, c0 + .02, r) * pente(.012, .022, bord); if (dedans <= 0) return;
    // les petites poches de jus : longues, tournées vers le milieu
    const u = r * 3.6 + 9 * sauts(k), v = (f - .5) * r * 9.5, w = x * 9 + 3 * k, p = parois(u, v, w), q = grains(u, v, w), e = sauts(Math.floor(u * 1.3) * 7 + Math.floor(v * 1.7) * 13 + k * 31);
    const j: C3 = [jus1[0], jus1[1], jus1[2]], B = [R[0], R[1], R[2], R[3]]; met(R, j, 70); vers(R, jus2, .85 * pente(.62, .12, q) * (.6 + .4 * e)); vers(R, paroi, .62 * pente(.10, 0, p)); R[3] = 60 + 150 * pente(.42, .1, q) * (e > .45 ? 1 : .35);
    vers(R, paroi, .55 * pente(.05, .02, bord)); vers(R, paroi, .5 * pente(1 - epais - .05, 1 - epais - .012, d));
    if (pepins && r > .1 && r < .5) { const m = Math.floor(x * 3.1 + sauts(k) * 3), h = sauts(k * 17 + m * 5); if (h < pepins) { const E = Math.hypot((r - .25) / .115, (f - .5) * r * 2 * Math.PI / n / .042, (x * 3.1 + sauts(k) * 3 - m - .5) / 3.1 / .07); if (E < 1) { met(R, [236, 218, 166], 130); fois(R, 1.02 - .3 * E * E); } } }
    for (let c = 0; c < 4; c++) R[c] = B[c] + (R[c] - B[c]) * dedans;
  };
};

const hexa = (c: string): C3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as C3;
export const INTERIEURS: Record<string, Interieur> = {
  pomme: {peau: .012, jus: [250, 240, 200], tendre: .34, coupe: [120, 92, 52], chair: (T) => (x, y, z, d, R) => {
    const r = Math.hypot(x, z), h = y / T[1], g = nuage(x * 26, y * 26, z * 26), n = nuage(x * 5, y * 5, z * 5); met(R, [252, 243, 212], 34 + 90 * pente(.62, .95, g)); vers(R, [246, 236, 176], .8 * pente(.72, 1, d) + .25 * (n - .4)); fois(R, .955 + .06 * g);
    const f = Math.atan2(z, x) / (2 * Math.PI) * 5, a = (f - Math.round(f)) * 2 * Math.PI / 5, A = r * Math.cos(a), B = r * Math.sin(a), e = Math.hypot(r / .5, (h + .02) / .56); vers(R, [196, 190, 112], .5 * pente(.035, .008, Math.abs(e - 1)));
    vers(R, [236, 224, 170], .35 * pente(1, .6, e)); vers(R, [178, 158, 96], .7 * pente(.05, .02, r) * pente(.9, .6, Math.abs(h)));
    const c = Math.hypot((A - .20) / .155, B / .06, h / .27); if (c < 1) { met(R, [222, 196, 132], 110); fois(R, 1.04 - .42 * pente(.35, .92, c)); const s = Math.hypot((A - .185) / .098, B / .047, (h - .015) / .165); if (s < 1) { met(R, [104, 52, 24], 190); fois(R, 1.3 - .75 * s); } }
  }},
  orange: {peau: .004, jus: [255, 176, 40], tendre: .4, coupe: [176, 92, 16], chair: agrume([248, 138, 12], [255, 238, 204], [255, 150, 14], [255, 196, 66], [255, 226, 160], 0, .15)},
  citron: {peau: .004, jus: [250, 240, 130], tendre: .4, coupe: [176, 150, 30], chair: agrume([252, 210, 30], [255, 251, 226], [248, 222, 84], [255, 244, 160], [255, 252, 220], .34, .16)},
  citronvert: {peau: .004, jus: [214, 236, 130], tendre: .4, coupe: [92, 122, 26], chair: agrume([92, 150, 20], [240, 248, 208], [186, 214, 88], [222, 238, 150], [244, 252, 214], 0, .1)},
  kiwi: {peau: .012, jus: [170, 210, 70], tendre: .34, coupe: [62, 92, 20], chair: (T) => (x, y, z, d, R) => {
    const r = Math.hypot(y / T[1], z / T[2]), a = Math.atan2(z, y), g = nuage(x * 24, y * 24, z * 24), n = nuage(x * 4, Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9), c = .20 + .05 * (n - .5) + .03 * Math.cos(2 * a), bout = pente(.72, .95, Math.abs(x) / T[0]);
    met(R, [122, 178, 38], 60 + 130 * pente(.6, .95, g)); vers(R, [160, 205, 70], pente(.95, .5, d) * .75); const m = 34, k = a / (2 * Math.PI) * m + .35 * (nuage(r * 9, a * 2 + 20, x * 3) - .5), s = Math.abs(k - Math.round(k)) * 2;
    vers(R, [206, 230, 124], .75 * pente(.55, .05, s) * pente(c, c + .1, r) * pente(.86, .5, d)); vers(R, [88, 146, 26], .5 * pente(.35, .9, 1 - s) * pente(.9, .6, d)); fois(R, .95 + .08 * g);
    vers(R, [240, 240, 204], pente(c + .035, c - .03, r) * (1 - bout)); if (r < c) fois(R, .97 + .05 * g);
    const j = Math.floor(k + .5), q = sauts(j * 3.7 + 2), X = x * 10.5 + q * 7, i = Math.floor(X), h = sauts(i * 13.1 + j * 7.3), ou = c + .085 + .13 * h, e = Math.hypot((r - ou) / .038, (k - Math.round(k)) / m * 2 * Math.PI * r / .0165, (X - i - .5) / 10.5 / .034); if (e < 1.35 && h > .1 && bout < .6) { if (e < 1) { met(R, [30, 22, 26], 210); fois(R, 1.5 - .8 * e); } else vers(R, [214, 232, 140], .6); }
  }},
  pasteque: {peau: .018, jus: [250, 96, 96], tendre: .32, coupe: [74, 12, 14], chair: (T) => (x, y, z, d, R) => {
    const r = Math.hypot(y / T[1], z / T[2]), a = Math.atan2(z, y), g = nuage(x * 21, y * 21, z * 21), n = nuage(x * 5, y * 5, z * 5), b = d + .02 * (n - .5); met(R, [230, 40, 52], 60 + 150 * pente(.58, .95, g)); vers(R, [250, 104, 96], .42 * pente(.45, .85, nuage(x * 9, Math.cos(a) * 7 + 9, Math.sin(a) * 7 + r * 3 + 9))); fois(R, .9 + .16 * g);
    vers(R, [252, 150, 132], pente(.76, .865, b)); vers(R, [246, 246, 214], pente(.85, .9, b)); vers(R, [190, 218, 134], pente(.925, .97, b)); if (b > .87) { R[3] = 46; return; }
    const m = 11, k = a / (2 * Math.PI) * m, j = Math.floor(k), q = sauts(j * 5.3 + 1), X = x * 5.2 + q * 6, i = Math.floor(X), h = sauts(i * 11.7 + j * 3.1), h2 = sauts(i * 5.1 + j * 17.9), ou = .5 + .2 * h2, e = Math.hypot((r - ou) / .072, (k - j - .5 + .5 * (h - .5)) / m * 2 * Math.PI * r / .036, (X - i - .5) / 5.2 / .05);
    if (h > .34 && e < 1.25) { if (e < 1) { met(R, h2 > .86 ? [246, 226, 196] : [38, 22, 20], 220); fois(R, 1.45 - .75 * e); } else vers(R, [252, 150, 140], .5); }
  }},
  oignon: {peau: .012, jus: [240, 214, 236], tendre: .42, coupe: [120, 40, 90], chair: () => (x, y, z, d, R) => {
    const n = nuage(x * 3, y * 3, z * 3), g = nuage(x * 24, y * 24, z * 24), L = [1.02, .90, .775, .65, .53, .415, .305, .2, .1, 0], e = d + .02 * (n - .5); let i = 0; while (i < 8 && e < L[i + 1]) i++; const k = (e - L[i + 1]) / (L[i] - L[i + 1]);   // k : 0 au bord intérieur de la couche, 1 au bord extérieur
    met(R, [250, 243, 248], 70 + 110 * pente(.6, .95, g)); vers(R, [226, 178, 216], (.55 + .1 * (i % 2)) * pente(.35, .95, k)); vers(R, [160, 44, 118], .92 * pente(.86, .97, k)); vers(R, [214, 220, 190], .22 * pente(.5, 0, e)); fois(R, .97 + .05 * g); vers(R, [255, 250, 255], .5 * pente(.16, .04, k));
  }},
  grenade: {peau: .014, jus: [210, 24, 50], tendre: .3, coupe: [110, 12, 26], chair: (T) => (x, y, z, d, R) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), n = nuage(x * 4, y * 4, z * 4), g = nuage(x * 23, y * 23, z * 23), b = d + .03 * (n - .5); met(R, [250, 232, 186], 34); fois(R, .95 + .08 * g); if (b > .955) { vers(R, [226, 120, 84], pente(.955, .985, b)); return; }
    const k = a / (2 * Math.PI) * 6 + .3 * (nuage(y * 2 + 3, 0, 4) - .5), f = Math.abs(k - Math.round(k) + 0) * 2 * Math.PI / 6 * r, h = Math.abs(y / T[1] - .18 + .12 * n), mur = Math.min(f, h * .9, .885 - b + .02 * n, r - .035); if (mur < .02) { vers(R, [255, 240, 204], .5); return; }
    const p = parois(x * 7.6, y * 7.6, z * 7.6), q = grains(x * 7.6, y * 7.6, z * 7.6), v = pente(.03, .11, p); if (v <= 0) return; const c = sauts(Math.floor(x * 7.6) * 3 + Math.floor(y * 7.6) * 7 + Math.floor(z * 7.6) * 11); vers(R, [150 + 50 * c, 8, 30], v); vers(R, [240, 60, 78], .7 * v * pente(.5, .2, q) * pente(.05, .3, q)); vers(R, [248, 206, 190], .85 * pente(.17, .1, q)); R[3] = 90 + 150 * pente(.5, .25, q);
  }},
  avocat: {peau: .018, jus: [226, 226, 130], tendre: .38, coupe: [116, 104, 40], chair: (T) => (x, y, z, d, R) => {
    const g = nuage(x * 16, y * 16, z * 16), X = x - .20 * T[0], p = Math.hypot(X / .56, y / .53, z / .53), n = nuage(x * 5, y * 5, z * 5);
    if (p < 1) { if (p > .945) { met(R, [104, 60, 30], 120); fois(R, .85 + .4 * n); } else { met(R, [232, 190, 146], 60); vers(R, [214, 150, 104], .7 * pente(.55, .95, p)); vers(R, [246, 214, 176], .5 * n); fois(R, .95 + .08 * g); vers(R, [150, 92, 60], .8 * pente(.022, .008, Math.abs(z + .02 * n))); } return; }
    met(R, [246, 236, 150], 60 + 60 * g); vers(R, [214, 218, 96], pente(.62, .86, d)); vers(R, [138, 172, 52], pente(.84, .97, d)); vers(R, [252, 246, 178], .6 * pente(1.12, 1, p)); fois(R, .965 + .05 * g);
  }},
  concombre: {peau: .024, jus: [222, 240, 190], tendre: .4, coupe: [40, 62, 22], chair: (T) => (x, y, z, d, R) => {
    const r = Math.hypot(y / T[1], z / T[2]), a = Math.atan2(z, y), g = nuage(x * 22, y * 22, z * 22), c = .60 + .045 * Math.cos(3 * a) + .03 * (nuage(x * 4, y * 4, z * 4) - .5); met(R, [228, 239, 192], 50 + 90 * pente(.6, .95, g)); vers(R, [146, 186, 88], pente(.85, .985, d)); fois(R, .96 + .06 * g); if (r > c) return;
    vers(R, [200, 222, 140], .85 * pente(c, c - .08, r)); R[3] = 140; const k = a / (2 * Math.PI) * 3; vers(R, [240, 246, 212], .85 * pente(.055, .012, Math.abs(k - Math.round(k)) * 2 * Math.PI / 3 * r));
    const m = 6, w = a / (2 * Math.PI) * m, j = Math.floor(w), q = sauts(j * 5.3 + 2), X = x * 6.4 + q * 5, i = Math.floor(X), h = sauts(i * 11.7 + j * 3.1), e = Math.hypot((r - .37 - .05 * h) / .135, (w - j - .5) / m * 2 * Math.PI * r / .05, (X - i - .5) / 6.4 / .055); if (h > .12 && e < 1.3) { if (e < 1) { met(R, [248, 246, 218], 160); fois(R, 1.02 - .2 * e * e); } else vers(R, [172, 200, 112], .55); }
  }},
  savon: {peau: 0, jus: [255, 255, 255], tendre: .3, coupe: [120, 110, 130], chair: (T, teinte = '#b9a3e3') => { const c = hexa(teinte); return (x, y, z, d, R) => {
    const n = .30 * Math.sin(x * 3.1 + 2.2 * Math.sin(z * 2.6 + y)) + .22 * Math.sin(z * 5.3 - 2 * Math.sin(x * 2.3)) + .4 * (nuage(x * 3, y * 3, z * 3) - .5); let v = .5 + .5 * Math.sin(9 * n); v = v * v * (3 - 2 * v); met(R, c, 26); fois(R, .84 + .16 * v); vers(R, [255, 252, 248], .16 + .34 * v); fois(R, .985 + .02 * nuage(x * 25, y * 25, z * 25));
  }; }},
  // la Terre, à ses vraies proportions : la croûte, le manteau du haut (660 km), le manteau du bas (2 890 km), le noyau liquide (5 150 km), la graine
  terre: {peau: .012, jus: [255, 150, 50], tendre: .22, coupe: [40, 22, 14], chair: () => (x, y, z, d, R) => {
    const n = nuage(x * 3.2, y * 3.2, z * 3.2), n2 = nuage(x * 9 + 3 * n, y * 9, z * 9 + 3 * n), g = nuage(x * 24, y * 24, z * 24), e = d + .012 * (n - .5); met(R, [118, 80, 52], 20); if (e < .974) { met(R, [168, 48, 22], 40); vers(R, [212, 78, 26], pente(.95, .895, e) * .6 + .5 * (n2 - .5)); }
    if (e < .896) { met(R, [226, 92, 26], 60); vers(R, [250, 146, 46], .9 * pente(.35, .75, n2) * (.5 + .5 * pente(.88, .6, e))); vers(R, [190, 60, 20], .7 * pente(.05, .01, .896 - e)); } if (e < .546) { met(R, [254, 178, 44], 110); vers(R, [255, 218, 104], .9 * pente(.35, .7, n2)); vers(R, [220, 104, 20], .8 * pente(.03, .004, .546 - e)); }
    if (e < .191) { met(R, [255, 246, 212], 150); vers(R, [255, 214, 120], .8 * pente(.03, .004, .191 - e)); } fois(R, .93 + .10 * g);
  }},
  bonbon: {peau: .01, jus: [255, 255, 255], tendre: .2, coupe: [200, 190, 190], chair: () => (x, y, z, d, R) => {
    const L: C3[] = [[250, 246, 238], [255, 93, 115], [255, 159, 69], [255, 214, 72], [123, 211, 137], [63, 193, 201], [77, 141, 246], [160, 108, 213], [244, 120, 180]], e = d + .012 * (nuage(x * 3, y * 3, z * 3) - .5), g = nuage(x * 24, y * 24, z * 24), m = 11, k = Math.max(0, 1 - e) * m, i = Math.floor(k), f = k - i; met(R, L[i % L.length], 120); if (i > 0) vers(R, [255, 250, 244], .92 * pente(.16, .10, f)); vers(R, [255, 255, 255], .16 * pente(.2, 1, f)); fois(R, .96 + .07 * g);
  }},
  gateau: {peau: .012, jus: [255, 246, 232], tendre: .46, coupe: [216, 176, 150], chair: (T) => (x, y, z, d, R) => {
    const L: C3[] = [[150, 104, 206], [86, 146, 232], [104, 190, 112], [252, 214, 84], [248, 152, 66], [236, 84, 88]], r = Math.hypot(x / T[0], z / T[2]), h = (y / T[1] + 1) / 2, g = nuage(x * 22, y * 22, z * 22), n = nuage(x * 5, y * 5, z * 5); met(R, [252, 242, 226], 40); fois(R, .97 + .05 * g); if (h > .955) vers(R, [246, 142, 170], pente(.955, .968, h));
    if (r > .925 + .012 * (n - .5) || h > .92 || h < .03) return; const k = (h - .03) / .89 * 6 + .10 * (n - .5), i = Math.max(0, Math.min(5, Math.floor(k))), f = k - i; if (f > .90 && i < 5) return; const p = grains(x * 11, y * 13, z * 11), q = grains(x * 27, y * 30, z * 27); met(R, L[i], 8); fois(R, .90 + .16 * g - .30 * pente(.26, .10, p) - .16 * pente(.24, .08, q)); vers(R, [255, 250, 240], .10 * n); vers(R, [150, 90, 60], .22 * pente(.08, 0, f) + .22 * pente(.82, .90, f));
  }},
};
export const chairDe = (nom: string, R: number[], teinte?: string) => { preparer(); return INTERIEURS[nom].chair(R, teinte); };
