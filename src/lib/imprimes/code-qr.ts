/**
 * LE CODE À SCANNER, FABRIQUÉ PAR LE STUDIO (23 décembre 2026, engagement 14). La norme ISO/CEI 18004 en une page : du texte en octets, la
 * correction d'erreur (un code sale ou rayé se lit encore), les huit masques et leurs pénalités. Aucune bibliothèque de plus, aucun service :
 * un code imprimé doit marcher des années. `tests/imprimes-code.test.ts` le relit avec un lecteur écrit à part, depuis l'image.
 */

/** M répare 15 % du dessin abîmé, Q 25 % (ce qui part chez l'imprimeur), H 30 % (un véhicule, dehors). */
export type Solidite = "M" | "Q" | "H";
/** Octets de correction par bloc, puis nombre de blocs, pour les tailles 1 à 10 : une adresse du Studio n'en demande jamais plus. */
const CORRECTION: Record<Solidite, number[]> = { M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24], H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28] };
const BLOCS: Record<Solidite, number[]> = { M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5], Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8], H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8] };
const NIVEAU: Record<Solidite, number> = { M: 0, Q: 3, H: 2 };

const cotes = (v: number) => 17 + 4 * v;
/** Les cases qui portent des données, une fois retirés les repères, les lignes de rythme et les informations du format. */
function casesDeDonnees(v: number): number {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
  return n;
}
const octetsEnTout = (v: number) => Math.floor(casesDeDonnees(v) / 8);
const octetsUtiles = (v: number, s: Solidite) => octetsEnTout(v) - CORRECTION[s][v - 1] * BLOCS[s][v - 1];

// ---------------------------------------------------------------- le corps à 256 éléments (x⁸ + x⁴ + x³ + x² + 1)
function fois(a: number, b: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((b >>> i) & 1) * a; }
  return z;
}
function diviseur(degre: number): number[] {
  const r = Array<number>(degre).fill(0);
  r[degre - 1] = 1;
  let racine = 1;
  for (let i = 0; i < degre; i++) { for (let j = 0; j < degre; j++) { r[j] = fois(r[j], racine); if (j + 1 < degre) r[j] ^= r[j + 1]; } racine = fois(racine, 2); }
  return r;
}
/** Les octets de correction d'un bloc (reste de la division par le polynôme générateur). */
export function correction(donnees: readonly number[], degre: number): number[] {
  const g = diviseur(degre), r = Array<number>(degre).fill(0);
  for (const b of donnees) { const f = b ^ r.shift()!; r.push(0); g.forEach((c, i) => { r[i] ^= fois(c, f); }); }
  return r;
}

/** Les données du code, blocs entrelacés, corrections à la suite. */
function motsDuCode(octets: Uint8Array, v: number, s: Solidite): number[] {
  const bits: number[] = [], pousser = (n: number, l: number) => { for (let i = l - 1; i >= 0; i--) bits.push((n >>> i) & 1); }, place = octetsUtiles(v, s) * 8;
  pousser(4, 4); // des octets
  pousser(octets.length, v < 10 ? 8 : 16);
  for (const o of octets) pousser(o, 8);
  pousser(0, Math.min(4, place - bits.length));
  pousser(0, (8 - (bits.length % 8)) % 8);
  for (let rempli = 0xec; bits.length < place; rempli ^= 0xec ^ 0x11) pousser(rempli, 8);
  const mots = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
  const blocs = BLOCS[s][v - 1], ec = CORRECTION[s][v - 1], tout = octetsEnTout(v), courts = blocs - (tout % blocs), court = Math.floor(tout / blocs) - ec;
  const lus: { d: number[]; c: number[] }[] = [];
  for (let i = 0, k = 0; i < blocs; i++) { const d = mots.slice(k, k + court + (i < courts ? 0 : 1)); k += d.length; lus.push({ d, c: correction(d, ec) }); }
  const sortie: number[] = [];
  for (let i = 0; i <= court; i++) for (const b of lus) if (i < b.d.length) sortie.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of lus) sortie.push(b.c[i]);
  return sortie;
}

const MASQUES: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Ce qui gêne la lecture : longues bandes, pavés, faux repères, trop de noir ou de blanc. Le masque qui gêne le moins est gardé. */
function gene(m: boolean[][]): number {
  const n = m.length;
  let p = 0, noirs = 0;
  const ligne = (l: (i: number) => boolean) => {
    let suite = 1;
    for (let i = 1; i <= n; i++) { if (i < n && l(i) === l(i - 1)) suite++; else { if (suite >= 5) p += suite - 2; suite = 1; } }
    for (let i = 0; i + 7 <= n; i++) {
      if (!(l(i) && !l(i + 1) && l(i + 2) && l(i + 3) && l(i + 4) && !l(i + 5) && l(i + 6))) continue;
      const vide = (de: number) => [0, 1, 2, 3].every((k) => { const j = de + k; return j < 0 || j >= n || !l(j); });
      if (vide(i - 4) || vide(i + 7)) p += 40;
    }
  };
  for (let y = 0; y < n; y++) { ligne((x) => m[y][x]); ligne((x) => m[x][y]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) noirs++; if (x + 1 < n && y + 1 < n && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3; }
  return p + Math.floor(Math.abs((noirs * 100) / (n * n) - 50) / 5) * 10;
}

/** Le code d'un texte : une grille de cases noires (vrai) et blanches. La plus petite taille qui le contient. */
export function codeAScanner(texte: string, s: Solidite = "Q"): boolean[][] {
  const octets = new TextEncoder().encode(texte);
  const v = Array.from({ length: 10 }, (_, i) => i + 1).find((k) => 4 + (k < 10 ? 8 : 16) + octets.length * 8 <= octetsUtiles(k, s) * 8);
  if (!v) throw new Error(`Adresse trop longue pour un code à scanner (${octets.length} octets).`);
  const n = cotes(v), noir = Array.from({ length: n }, () => Array<boolean>(n).fill(false)), pris = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const poser = (x: number, y: number, b: boolean) => { if (x < 0 || y < 0 || x >= n || y >= n) return; noir[y][x] = b; pris[y][x] = true; };
  for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); poser(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v >= 2) {
    const nb = Math.floor(v / 7) + 2, pas = Math.ceil((v * 4 + 4) / (nb * 2 - 2)) * 2, centres = [6, ...Array.from({ length: nb - 1 }, (_, i) => n - 7 - i * pas).reverse()];
    centres.forEach((cx, i) => centres.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === nb - 1) || (i === nb - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3); poser(a, c, ((b >>> i) & 1) === 1); poser(c, a, ((b >>> i) & 1) === 1); }
  }
  const format = (masque: number) => {
    const d = (NIVEAU[s] << 3) | masque;
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = (i: number) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(i));
    poser(8, 7, bit(6)); poser(8, 8, bit(7)); poser(7, 8, bit(8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) poser(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) poser(8, n - 15 + i, bit(i));
    poser(8, n - 8, true);
  };
  format(0);
  const mots = motsDuCode(octets, v, s);
  let i = 0;
  for (let droite = n - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = droite - j, y = ((droite + 1) & 2) === 0 ? n - 1 - k : k;
      if (pris[y][x] || i >= mots.length * 8) continue;
      noir[y][x] = ((mots[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
      i++;
    }
  }
  const essai = (k: number) => { format(k); return noir.map((l, y) => l.map((b, x) => (pris[y][x] ? b : b !== MASQUES[k](x, y)))); };
  return MASQUES.map((_, k) => essai(k)).reduce((a, b) => (gene(b) < gene(a) ? b : a));
}

/**
 * Le contour des cases noires, en un seul tracé (une case fait 1 de côté) : dessinées une par une, elles laissent des filets blancs entre
 * elles sur certains écrans et certaines imprimantes.
 */
export function contourDuCode(m: boolean[][]): [number, number][][] {
  const noir = (x: number, y: number) => !!m[y]?.[x], suite = new Map<string, [number, number][]>(), aller = (x: number, y: number, a: number, b: number) => { const k = `${x},${y}`; suite.set(k, [...(suite.get(k) ?? []), [a, b]]); };
  m.forEach((l, y) => l.forEach((b, x) => {
    if (!b) return;
    if (!noir(x, y - 1)) aller(x, y, x + 1, y);
    if (!noir(x + 1, y)) aller(x + 1, y, x + 1, y + 1);
    if (!noir(x, y + 1)) aller(x + 1, y + 1, x, y + 1);
    if (!noir(x - 1, y)) aller(x, y + 1, x, y);
  }));
  const boucles: [number, number][][] = [];
  for (const [k, l] of suite) while (l.length) {
    const depart = k.split(",").map(Number) as [number, number], b: [number, number][] = [depart];
    let ici = l.pop()!;
    while (ici[0] !== depart[0] || ici[1] !== depart[1]) { b.push(ici); ici = suite.get(ici.join(","))!.pop()!; }
    // Les points au milieu d'un bord droit ne servent à rien.
    boucles.push(b.filter((p, i) => { const a = b[(i + b.length - 1) % b.length], c = b[(i + 1) % b.length]; return !((a[0] === p[0] && p[0] === c[0]) || (a[1] === p[1] && p[1] === c[1])); }));
  }
  return boucles;
}
