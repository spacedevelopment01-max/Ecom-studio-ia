/**
 * LA LUNE DE L'OBJECTIF DU MOIS (référence, partie 15 ; 23 décembre 2026) : une vraie lune, avec ses mers, ses cratères et la lueur
 * de la Terre sur sa partie sombre. Sa part éclairée est exactement l'avancement de l'objectif : la lumière tourne autour d'une
 * sphère, comme dans le ciel. Atteint, elle est pleine, dorée, et son halo s'ouvre.
 *
 * Même règle que le moteur : ni React ni rien du Studio ici, et chaque dessin lourd n'est fait qu'une fois, puis recopié.
 */
import { graine, type Point } from "@/lib/ciel/forme";

export type LuneDuCiel = { /** L'avancement, de 0 à 1. */ part: number; /** L'objectif est atteint : pleine et lumineuse. */ atteinte: boolean };
/** Ce qu'on en voit à l'instant : `eclat` monte de 0 à 1 quand elle devient pleine (elle s'allume, elle ne saute pas). */
export type LuneVue = { part: number; eclat: number };

/** La lumière reçue par un point de la sphère (n : sa direction, z vers nous) quand la part `f` du disque est éclairée, par la droite. */
export function eclairement(nx: number, nz: number, f: number): number {
  const c = 2 * Math.min(1, Math.max(0, f)) - 1, s = Math.sqrt(1 - c * c);
  return nx * s + nz * c;
}
const doux = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// ------------------------------------------------------------------------------------------------ la surface
type Surface = { n: number; clarte: Float32Array; pente: Float32Array };
const surfaces = new Map<number, Surface>();
/** Les mers sombres, les cratères et le grain, tirés d'une graine fixe : c'est la même lune pour tout le monde. */
function surface(n: number): Surface {
  const deja = surfaces.get(n);
  if (deja) return deja;
  const r = graine("la lune"), g = Array.from({ length: 1024 }, () => r()), l = (a: number, b: number, t: number) => a + (b - a) * t;
  const bruit = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), u = doux(0, 1, x - xi), v = doux(0, 1, y - yi), h = (a: number, b: number) => g[(((a * 37 + b * 101) % 1024) + 1024) % 1024]; return l(l(h(xi, yi), h(xi + 1, yi), u), l(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  const nuage = (x: number, y: number) => bruit(x, y) * 0.5 + bruit(x * 2.1 + 9, y * 2.1 + 4) * 0.28 + bruit(x * 4.3 + 2, y * 4.3 + 7) * 0.14 + bruit(x * 9 + 5, y * 9 + 1) * 0.08;
  const crateres = Array.from({ length: 30 }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.9; return { x: Math.cos(a) * d, y: Math.sin(a) * d, t: 0.025 + r() * r() * 0.13 }; });
  const clarte = new Float32Array(n * n), haut = new Float32Array(n * n), pente = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1, k = j * n + i;
    if (x * x + y * y > 1.03) continue;
    const mer = doux(0.44, 0.58, nuage(x * 1.9 + 5.2, y * 1.9 + 2.6)) * doux(1.12, 0.6, Math.hypot(x + 0.1, y + 0.1));
    let c = 0.98 - mer * 0.36 + (nuage(x * 7 + 3, y * 7) - 0.5) * 0.14, h = (bruit(x * 5 + 2, y * 5 + 8) - 0.5) * 0.035;
    for (const q of crateres) {
      const d = Math.hypot(x - q.x, y - q.y) / q.t;
      if (d > 1.6) continue;
      const bord = Math.exp(-(((d - 1) / 0.3) ** 2)), fond = doux(1, 0.3, d);
      c += bord * 0.045 - fond * 0.05; h += (bord * 0.5 - fond * 0.5) * q.t * 0.42;
    }
    clarte[k] = c; haut[k] = h;
  }
  // La pente vers la droite : près de l'ombre, chaque cratère prend un bord éclairé et un bord noir.
  for (let j = 0; j < n; j++) for (let i = 1; i < n - 1; i++) pente[j * n + i] = ((haut[j * n + i + 1] - haut[j * n + i - 1]) * n) / 4;
  const s = { n, clarte, pente };
  surfaces.set(n, s);
  return s;
}

const phases = new Map<string, HTMLCanvasElement>();
/** La lune à cet avancement, dessinée une fois puis gardée (deux cents crans : l'œil n'en voit pas le passage). */
function phase(f: number, atteinte: boolean, n: number): HTMLCanvasElement {
  const cran = Math.round(f * 200), cle = `${n}:${cran}:${atteinte ? 1 : 0}`, deja = phases.get(cle);
  if (deja) return deja;
  if (phases.size > 260) phases.clear();
  const s = surface(n), c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d")!, img = x.createImageData(n, n), plein = atteinte ? [255, 239, 192] : [247, 240, 224];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1, v = ((j + 0.5) / n) * 2 - 1, rr = Math.hypot(u, v), k = j * n + i;
    if (rr > 1 + 2 / n) continue;
    // Le relief ne se voit que près de l'ombre, là où la lumière rase le sol.
    const z = Math.sqrt(Math.max(0, 1 - rr * rr)), e = eclairement(u, z, cran / 200), rasant = Math.max(0, 1 - Math.abs(e) / 0.4), jour = doux(-0.03, 0.16, e - s.pente[k] * 0.24 * rasant * rasant) * (0.84 + 0.16 * z);
    // La partie sombre n'est jamais noire : la lueur de la Terre la laisse deviner, un peu plus claire vers le bord.
    const nuit = 0.2 + 0.1 * (1 - z), a = s.clarte[k], q = k * 4;
    for (let m = 0; m < 3; m++) img.data[q + m] = Math.min(255, plein[m] * a * jour * (atteinte ? 1.04 : 1) + [96, 124, 190][m] * a * nuit * (1 - jour));
    img.data[q + 3] = 255 * Math.min(1, Math.max(0, ((1 - rr) * n) / 2 + 0.5));
  }
  x.putImageData(img, 0, 0);
  phases.set(cle, c);
  return c;
}
let halo: HTMLCanvasElement | null = null;
function leHalo(): HTMLCanvasElement {
  if (halo) return halo;
  halo = document.createElement("canvas"); halo.width = halo.height = 192;
  const x = halo.getContext("2d")!, g = x.createRadialGradient(96, 96, 0, 96, 96, 96);
  g.addColorStop(0, "rgba(255,232,178,1)"); g.addColorStop(0.2, "rgba(255,216,142,.6)"); g.addColorStop(0.45, "rgba(255,198,112,.17)"); g.addColorStop(1, "rgba(255,190,100,0)");
  x.fillStyle = g; x.fillRect(0, 0, 192, 192);
  return halo;
}

/** Dessine la lune, centrée en `p`, de rayon `r` (en pixels). `calme` : rien ne bouge. */
export function dessinerLune(x: CanvasRenderingContext2D, p: Point, r: number, l: LuneVue, t: number, o: { calme: boolean; leger: boolean }): void {
  const f = Math.min(1, Math.max(0, l.part)), e = Math.min(1, Math.max(0, l.eclat)), souffle = o.calme ? 1 : 0.92 + 0.08 * Math.sin(t * 0.9), h = r * (2.6 + 1.2 * f + 1.7 * e);
  x.save(); x.globalCompositeOperation = "lighter";
  x.globalAlpha = (0.1 + 0.26 * f + 0.28 * e) * souffle;
  x.drawImage(leHalo(), p.x - h, p.y - h, h * 2, h * 2);
  if (e > 0) {
    // L'anneau que la pleine lune ouvre dans l'air froid, et la poussière qu'elle allume autour d'elle.
    x.globalAlpha = 0.26 * souffle * e; x.strokeStyle = "rgb(255,226,170)"; x.lineWidth = Math.max(0.8, r * 0.028);
    x.beginPath(); x.arc(p.x, p.y, r * 2.35, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "rgb(255,244,220)";
    for (let i = 0; i < (o.leger ? 7 : 14); i++) {
      const a = i * 2.399 + (o.calme ? 0 : t * 0.03), d = r * (1.55 + ((i * 7) % 10) * 0.12);
      x.globalAlpha = (0.35 + 0.35 * Math.sin(i * 1.7 + (o.calme ? 0 : t * 1.4))) * 0.9 * e;
      x.beginPath(); x.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, Math.max(0.6, r * 0.045), 0, Math.PI * 2); x.fill();
    }
  }
  x.restore();
  // Le disque, lui, est plein : une lune cache les étoiles qui sont derrière elle.
  const n = r <= 18 ? 72 : r <= 30 && !o.leger ? 112 : o.leger ? 96 : 176;
  x.save(); x.imageSmoothingQuality = "high";
  x.drawImage(phase(f, false, n), p.x - r, p.y - r, r * 2, r * 2);
  if (e > 0) { x.globalAlpha = e; x.drawImage(phase(1, true, n), p.x - r, p.y - r, r * 2, r * 2); }
  x.restore();
}

// ------------------------------------------------------------------------------------------------ sa place
type Cadre = { x0: number; y0: number; x1: number; y1: number };
const auSegment = (p: Point, a: Point, b: Point) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k); };
const auCadre = (p: Point, c: Cadre) => Math.hypot(Math.max(c.x0 - p.x, 0, p.x - c.x1), Math.max(c.y0 - p.y, 0, p.y - c.y1));
const entreCadres = (a: Cadre, b: Cadre) => Math.hypot(Math.max(a.x0 - b.x1, 0, b.x0 - a.x1), Math.max(a.y0 - b.y1, 0, b.y0 - a.y1));
/**
 * Où la poser : là où la constellation laisse le plus de place, son nom écrit dessous compris ; loin des étoiles, de leurs noms, des
 * branches et du soleil, dans le cadre. Toujours au même endroit pour une même constellation et un même écran.
 */
export function placeDeLaLune(o: { coeur: Point; soleil: number; etoiles: Point[]; rayon: Point; r: number; nom: { w: number; h: number }; noms: { w: number; h: number }; /** Le nom du projet, écrit sous son soleil. */ projet?: { w: number; h: number }; cadre: Cadre; /** Le titre et les boutons posés sur le ciel. */ prises?: Cadre[] }): Point {
  let choix = o.coeur, meilleur = -Infinity;
  const marge = o.noms.w > 105 ? 18 : 13;
  // Le nom de chaque étoile s'écrit vers l'extérieur (etiquettes.ts) : sa place n'est pas libre.
  const occupes = o.etoiles.map((e): Cadre => {
    const dx = e.x - o.coeur.x, dy = e.y - o.coeur.y, cote = Math.abs(dx) > Math.hypot(dx, dy) * 0.45, { w, h } = o.noms;
    return cote ? { x0: dx > 0 ? e.x + marge : e.x - marge - w, x1: dx > 0 ? e.x + marge + w : e.x - marge, y0: e.y - h / 2, y1: e.y + h / 2 } : { x0: e.x - w / 2, x1: e.x + w / 2, y0: dy > 0 ? e.y + marge : e.y - marge - h, y1: dy > 0 ? e.y + marge + h : e.y - marge };
  });
  if (o.projet?.w) occupes.push({ x0: o.coeur.x - o.projet.w / 2, x1: o.coeur.x + o.projet.w / 2, y0: o.coeur.y + o.soleil * 0.6, y1: o.coeur.y + o.soleil + 22 + o.projet.h });
  for (let i = 0; i < 72; i++) for (let k = 0; k < 9; k++) {
    const a = (i / 72) * Math.PI * 2, d = 0.5 + k * 0.13, p = { x: o.coeur.x + Math.cos(a) * o.rayon.x * d, y: o.coeur.y + Math.sin(a) * o.rayon.y * d };
    const c: Cadre = { x0: p.x - Math.max(o.r, o.nom.w / 2), x1: p.x + Math.max(o.r, o.nom.w / 2), y0: p.y - o.r, y1: p.y + o.r + 6 + o.nom.h };
    if (c.x0 < o.cadre.x0 || c.x1 > o.cadre.x1 || c.y0 < o.cadre.y0 || c.y1 > o.cadre.y1) continue;
    if (o.prises?.some((q) => entreCadres(q, c) < 6)) continue;
    const milieu = { x: p.x, y: (c.y0 + c.y1) / 2 };
    const libre = Math.min(
      ...o.etoiles.map((e) => auCadre(e, c) - 12), ...occupes.map((n) => entreCadres(n, c) - 4),
      ...o.etoiles.map((e) => Math.min(auSegment(p, o.coeur, e) - o.r - 4, auSegment({ x: p.x, y: c.y1 - o.nom.h / 2 }, o.coeur, e) - o.nom.h * 0.6)),
      Math.hypot(milieu.x - o.coeur.x, milieu.y - o.coeur.y) - o.soleil - o.r * 1.6 - 14,
      // Son étiquette est large : comptée depuis son milieu seulement, elle mordait sur le soleil du projet dans une carte étroite.
      auCadre(o.coeur, c) - o.soleil - 8,
    );
    // Assez de place, c'est assez : on la garde alors près de la constellation, et plutôt en haut, comme une lune.
    const note = Math.min(libre, 26) - d * 7 - (Math.sin(a) + 1) * 3;
    if (note > meilleur) { meilleur = note; choix = p; }
  }
  return choix;
}
