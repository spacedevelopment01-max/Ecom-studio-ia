/**
 * UN LECTEUR DE CODE À SCANNER, POUR LES ESSAIS (engagement 14). Il ne partage RIEN avec le générateur du Studio (`src/lib/imprimes/code-qr.ts`) : ses
 * tables sont recopiées de la norme ISO/CEI 18004, son calcul est écrit autrement (logarithmes, correction des erreurs). Il part de l'image finie,
 * comme un téléphone : il cherche les trois repères, redresse la grille, lit les cases, répare ce qui est abîmé, puis rend le texte.
 */
import sharp from "sharp";

type Niveau = "L" | "M" | "Q" | "H";
/** Par taille : octets de correction par bloc, puis [nombre de blocs, octets de données] par groupe (tableau 9 de la norme). */
const BLOCS: Record<Exclude<Niveau, "L">, [number, ...[number, number][]][]> = {
  M: [[10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]],
  Q: [[13, [1, 13]], [22, [1, 22]], [18, [2, 17]], [26, [2, 24]], [18, [2, 15], [2, 16]], [24, [4, 19]], [18, [2, 14], [4, 15]], [22, [4, 18], [2, 19]], [20, [4, 16], [4, 17]], [24, [6, 19], [2, 20]]],
  H: [[17, [1, 9]], [28, [1, 16]], [22, [2, 13]], [16, [4, 9]], [22, [2, 11], [2, 12]], [28, [4, 15]], [26, [4, 13], [1, 14]], [26, [4, 14], [2, 15]], [24, [4, 12], [4, 13]], [28, [6, 15], [2, 16]]],
};
/** Centres des petits repères (annexe E). */
const PETITS: number[][] = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const MASQUE: ((i: number, j: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0, (i) => i % 2 === 0, (_i, j) => j % 3 === 0, (i, j) => (i + j) % 3 === 0,
  (i, j) => ((i >> 1) + Math.trunc(j / 3)) % 2 === 0, (i, j) => (i * j) % 2 + (i * j) % 3 === 0, (i, j) => ((i * j) % 2 + (i * j) % 3) % 2 === 0, (i, j) => ((i + j) % 2 + (i * j) % 3) % 2 === 0,
];
const DEUX_BITS: Record<string, Niveau> = { "01": "L", "00": "M", "11": "Q", "10": "H" };

/** Les 32 informations de format possibles, par division écrite en suites de 0 et de 1 (annexe C). */
export const FORMATS_POSSIBLES: { bits: string; niveau: Niveau; masque: number }[] = Object.entries(DEUX_BITS).flatMap(([b, niveau]) => Array.from({ length: 8 }, (_, masque) => {
  const donnees = b + masque.toString(2).padStart(3, "0"), g = "10100110111";
  let reste = donnees + "0000000000";
  while (reste.replace(/^0+/, "").length >= g.length) { reste = reste.replace(/^0+/, ""); reste = [...reste].map((c, i) => (i < g.length ? String(Number(c) ^ Number(g[i])) : c)).join(""); }
  const mot = donnees + reste.replace(/^0+/, "").padStart(10, "0");
  return { bits: [...mot].map((c, i) => String(Number(c) ^ Number("101010000010010"[i]))).join(""), niveau, masque };
}));

// ---------------------------------------------------------------- la correction des erreurs, par logarithmes
const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x *= 2; if (x > 255) x ^= 285; }
const mul = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0), inv = (a: number) => EXP[(255 - LOG[a]) % 255];
const val = (p: number[], x: number) => p.reduceRight((s, c) => mul(s, x) ^ c, 0); // du plus petit degré au plus grand
/** Répare un bloc (données puis correction). null : trop abîmé. */
export function reparer(bloc: number[], ec: number): { bloc: number[]; reparees: number } | null {
  const n = bloc.length, r = [...bloc], syndromes = (m: number[]) => Array.from({ length: ec }, (_, i) => m.reduce((s, c) => mul(s, EXP[i]) ^ c, 0)), S = syndromes(r);
  if (S.every((x) => !x)) return { bloc: r, reparees: 0 };
  // Berlekamp et Massey : le polynôme qui localise les erreurs.
  let C = [1], B = [1], L = 0, m = 1, b = 1;
  for (let k = 0; k < ec; k++) {
    let d = S[k];
    for (let i = 1; i <= L; i++) d ^= mul(C[i] ?? 0, S[k - i]);
    if (!d) { m++; continue; }
    const T = [...C], f = mul(d, inv(b));
    B.forEach((c, i) => { C[i + m] = (C[i + m] ?? 0) ^ mul(f, c); });
    C = Array.from(C, (x) => x ?? 0);
    if (2 * L <= k) { L = k + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  if (L * 2 > ec) return null;
  const places = Array.from({ length: n }, (_, i) => i).filter((i) => val(C, EXP[(255 - i) % 255]) === 0);
  if (places.length !== L) return null;
  const omega = Array.from({ length: ec }, (_, i) => { let s = 0; for (let j = 0; j <= i; j++) s ^= mul(C[j] ?? 0, S[i - j]); return s; });
  for (const i of places) {
    const x1 = EXP[(255 - i) % 255], derive = C.reduce((s, c, k) => (k % 2 ? s ^ mul(c, EXP[(LOG[x1] * (k - 1)) % 255]) : s), 0);
    r[n - 1 - i] ^= mul(EXP[i % 255], mul(val(omega, x1), inv(derive)));
  }
  return syndromes(r).every((x) => !x) ? { bloc: r, reparees: L } : null;
}

// ---------------------------------------------------------------- de la grille au texte
export type Lu = { texte: string; taille: number; niveau: Niveau; masque: number; reparees: number };
/** Lit une grille de cases (vrai : noire). */
export function lireGrille(noir: boolean[][]): Lu {
  const n = noir.length, v = (n - 17) / 4;
  if (!Number.isInteger(v) || v < 1 || v > 10) throw new Error(`grille de ${n} cases`);
  const bit = (y: number, x: number) => (noir[y][x] ? "1" : "0");
  const un = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]].map(([y, x]) => bit(y, x)).join("");
  const deux = [...Array.from({ length: 7 }, (_, k) => bit(n - 1 - k, 8)), ...Array.from({ length: 8 }, (_, k) => bit(8, n - 8 + k))].join("");
  const ecart = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;
  const f = FORMATS_POSSIBLES.map((x) => ({ ...x, d: Math.min(ecart(un, x.bits), ecart(deux, x.bits)) })).sort((a, b) => a.d - b.d)[0];
  if (f.d > 3) throw new Error("informations de format illisibles");
  if (f.niveau === "L") throw new Error("niveau L inattendu");
  const reserve = (y: number, x: number) => (y < 9 && x < 9) || (y < 9 && x >= n - 8) || (y >= n - 8 && x < 9) || y === 6 || x === 6 || (v >= 7 && ((y < 6 && x >= n - 11) || (x < 6 && y >= n - 11)))
    || PETITS[v - 1].some((a) => PETITS[v - 1].some((b) => !((a === 6 && b === 6) || (a === 6 && b === n - 7) || (a === n - 7 && b === 6)) && Math.abs(y - a) <= 2 && Math.abs(x - b) <= 2));
  let bits = "", monte = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let k = 0; k < n; k++) { const y = monte ? n - 1 - k : k; for (const x of [c, c - 1]) if (!reserve(y, x)) bits += noir[y][x] !== MASQUE[f.masque](y, x) ? "1" : "0"; }
    monte = !monte;
  }
  const mots = (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)), [ec, ...groupes] = BLOCS[f.niveau][v - 1], tailles = groupes.flatMap(([nb, t]) => Array<number>(nb).fill(t));
  const blocs = tailles.map(() => [] as number[]);
  let i = 0;
  for (let k = 0; k < Math.max(...tailles); k++) tailles.forEach((t, b) => { if (k < t) blocs[b].push(mots[i++]); });
  for (let k = 0; k < ec; k++) blocs.forEach((b) => b.push(mots[i++]));
  let reparees = 0;
  const donnees = blocs.flatMap((b, k) => { const r = reparer(b, ec); if (!r) throw new Error("bloc trop abîmé"); reparees += r.reparees; return r.bloc.slice(0, tailles[k]); });
  const suite = donnees.map((x) => x.toString(2).padStart(8, "0")).join(""), l = v < 10 ? 8 : 16;
  if (suite.slice(0, 4) !== "0100") throw new Error(`mode ${suite.slice(0, 4)} inattendu`);
  const nb = parseInt(suite.slice(4, 4 + l), 2), octets = Uint8Array.from({ length: nb }, (_, k) => parseInt(suite.slice(4 + l + k * 8, 12 + l + k * 8), 2));
  return { texte: new TextDecoder("utf-8", { fatal: true }).decode(octets), taille: v, niveau: f.niveau, masque: f.masque, reparees };
}

// ---------------------------------------------------------------- de l'image à la grille
/** Cherche un code dans une image (n'importe où, tournée de quelques degrés) et le lit. */
export async function lireImage(image: Buffer): Promise<Lu> {
  const { data, info } = await sharp(image).flatten({ background: "#ffffff" }).greyscale().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, pas = info.channels;
  // Le seuil suit la lumière autour de chaque point : un code sur un papier crème, ou dans l'ombre, se lit pareil.
  const somme = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let l = 0; for (let x = 0; x < W; x++) { l += data[(y * W + x) * pas]; somme[(y + 1) * (W + 1) + x + 1] = somme[y * (W + 1) + x + 1] + l; } }
  const erreurs: string[] = [];
  for (const rayon of [Math.max(12, Math.round(Math.max(W, H) / 24)), Math.max(W, H)]) {
    const noir = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const a = Math.max(0, x - rayon), b = Math.min(W, x + rayon + 1), c = Math.max(0, y - rayon), d = Math.min(H, y + rayon + 1), s = somme[d * (W + 1) + b] - somme[c * (W + 1) + b] - somme[d * (W + 1) + a] + somme[c * (W + 1) + a];
      return data[(y * W + x) * pas] < (s / ((b - a) * (d - c))) * 0.9 && data[(y * W + x) * pas] < 150;
    };
    const bon = (r: number[]) => { const t = r.reduce((a, b) => a + b, 0), u = t / 7; return t >= 7 && [1, 1, 3, 1, 1].every((k, i) => Math.abs(r[i] - k * u) <= Math.max(k * u * 0.5, 1)); };
    /** Depuis un point du centre, les cinq bandes d'un repère le long d'une direction ; rend le milieu et la largeur. */
    const croiser = (x: number, y: number, dx: number, dy: number): { x: number; y: number; t: number } | null => {
      const cote = (s: number) => { const r = [0, 0, 0]; let k = s > 0 ? 0 : 1; for (let e = 0; e < 3; e++) while (noir(Math.round(x + dx * s * k), Math.round(y + dy * s * k)) === (e !== 1)) { r[e]++; k++; if (r[e] > W) return null; } return r; };
      const p = cote(1), m = cote(-1);
      if (!p || !m) return null;
      const r = [m[2], m[1], m[0] + p[0], p[1], p[2]];
      if (!bon(r)) return null;
      const milieu = (p[0] - 1 - m[0]) / 2;
      return { x: x + dx * milieu, y: y + dy * milieu, t: r.reduce((a, b) => a + b, 0) };
    };
    const reperes: { x: number; y: number; t: number; n: number }[] = [];
    for (let y = 0; y < H; y++) {
      const debuts: number[] = [], longs: number[] = [];
      let avant = false, debut = 0;
      for (let x = 0; x <= W; x++) { const b = x < W && noir(x, y); if (b !== avant || x === W) { debuts.push(debut); longs.push(x - debut); debut = x; avant = b; } }
      for (let k = 1; k + 4 < longs.length; k += 2) {
        if (!bon(longs.slice(k, k + 5))) continue;
        const cx = debuts[k + 2] + (longs[k + 2] - 1) / 2, a = croiser(Math.round(cx), y, 0, 1), c = a && croiser(Math.round(a.x), Math.round(a.y), 1, 0);
        if (!a || !c || Math.abs(a.t - c.t) > Math.max(a.t, c.t) * 0.4) continue;
        const p = { x: c.x + 0.5, y: a.y + 0.5, t: (a.t + c.t) / 2 }, deja = reperes.find((r) => Math.hypot(r.x - p.x, r.y - p.y) < p.t / 3);
        if (deja) { deja.x = (deja.x * deja.n + p.x) / (deja.n + 1); deja.y = (deja.y * deja.n + p.y) / (deja.n + 1); deja.t = (deja.t * deja.n + p.t) / (deja.n + 1); deja.n++; } else reperes.push({ ...p, n: 1 });
      }
    }
    // Trois repères de même taille, en équerre.
    const trios: { a: (typeof reperes)[0]; b: (typeof reperes)[0]; c: (typeof reperes)[0]; e: number }[] = [];
    for (const a of reperes) for (const b of reperes) for (const c of reperes) {
      if (a === b || b === c || a === c) continue;
      const ab = [b.x - a.x, b.y - a.y], ac = [c.x - a.x, c.y - a.y], l1 = Math.hypot(ab[0], ab[1]), l2 = Math.hypot(ac[0], ac[1]);
      if (ab[0] * ac[1] - ab[1] * ac[0] <= 0) continue;
      const e = Math.abs(l1 - l2) / l1 + Math.abs((ab[0] * ac[0] + ab[1] * ac[1]) / (l1 * l2)) + Math.max(Math.abs(a.t - b.t), Math.abs(a.t - c.t)) / a.t;
      if (e < 0.5) trios.push({ a, b, c, e });
    }
    for (const { a, b, c } of trios.sort((x, y) => x.e - y.e).slice(0, 12)) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x), u = ((a.t + b.t + c.t) / 3 / 7) * Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))), d = (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y)) / 2;
      const estime = (d / u + 7 - 17) / 4;
      for (const v of [Math.round(estime), Math.round(estime) + 1, Math.round(estime) - 1].filter((x) => x >= 1 && x <= 10)) {
        const n = 17 + 4 * v, k = n - 7;
        try {
          return lireGrille(Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => {
            const p = (x - 3) / k, q = (y - 3) / k, px = a.x + (b.x - a.x) * p + (c.x - a.x) * q, py = a.y + (b.y - a.y) * p + (c.y - a.y) * q;
            return noir(Math.floor(px), Math.floor(py));
          })));
        } catch (e) { erreurs.push((e as Error).message); }
      }
    }
    if (!trios.length) erreurs.push(`${reperes.length} repère(s) trouvé(s)`);
  }
  throw new Error(`aucun code lu dans l'image : ${[...new Set(erreurs)].join(" ; ")}`);
}
