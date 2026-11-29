/**
 * LA PLANCHE EN VRAI : CE QUE FAIT LE CODE SEUL, SANS OPENAI (plan accepté du 25 novembre 2026 ; voir planche-en-vrai.ts).
 *
 * - les huit versions du logo (ni compact ni empilé), d'après assembler-planche.py (preuves, branche du chef d'orchestre), tirées du logo au fond
 *   retiré par le Studio (`logoDetoure` : creux des lettres compris) ;
 * - la séparation du symbole et du nom, sur le masque d'encre d'assembler-planche.py (le masque du fond retiré ne sert
 *   qu'au fond) ; si elle n'est pas fiable, le symbole complet est gardé, et c'est dit ;
 * - les favicons 32, 64 et 512, et l'avatar ;
 * - la palette : la médiane des pixels de chaque pastille de la planche choisie, puis le code écrit sous la pastille sur
 *   l'aperçu quand la couleur peinte en est proche (`paletteRetenue`, 26 novembre 2026 : ces codes retenus font foi) ;
 *   les rôles donnés par le code ;
 * - la police de mise en page de l'aperçu (Nunito Sans) pour tout ce qui n'est pas le spécimen des polices de la marque ;
 * - les polices : le nom lu sur la planche, cherché dans le catalogue du Studio (FONT_FILES, assets/fonts) ; absente,
 *   la plus proche du catalogue, et SINA le dit ; aucune source en ligne ;
 * - les blocs de texte, redessinés avec les textes de l'inventaire ;
 * - le badge : un anneau et un texte autour du symbole du logo, jamais un pictogramme inventé ;
 * - l'assemblage en 3072 × 4608 : le décor agrandi deux fois, les images posées dans leurs cases, les publications entières.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createCanvas, GlobalFonts, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import { FONT_FILES } from "../theme/render";
import { FONT_DIR } from "../media/fonts";
import { lignesDuTexte } from "./phrase-sous-le-nom";
import { ECHELLE, TAILLE_DEMO, TAILLE_EN_VRAI, policesDeLApercu, policesDeLaMarque, rognerLesMargesBlanches, sansTitreEnHaut, type Boite, type EtatPlancheEnVrai, type Inventaire, type NomElement, type PoliceDeLInventaire } from "./planche-en-vrai";

// ---------------------------------------------------------------- couleurs

export type RGB = [number, number, number];
export const hexDe = (c: readonly number[]) => `#${c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
export const rgbDe = (h: string): RGB => { const n = parseInt(h.replace("#", "").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const luminance = (h: string) => { const [r, g, b] = rgbDe(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
const saturation = (h: string) => { const [r, g, b] = rgbDe(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };
const mediane = (v: number[]) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };

// ---------------------------------------------------------------- le logo : masque, symbole et nom

type Rgba = { data: Buffer; w: number; h: number };
const rgba = async (png: Buffer): Promise<Rgba> => { const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };
const versPng = (r: Rgba) => sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } }).png().toBuffer();
function boiteOpaque(r: Rgba, x0 = 0, y0 = 0, x1 = r.w, y1 = r.h): [number, number, number, number] | null {
  let a = x1, b = y1, c = -1, d = -1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (r.data[(y * r.w + x) * 4 + 3] >= 20) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return c < 0 ? null : [a, b, c + 1, d + 1];
}
function decouper(r: Rgba, b: [number, number, number, number]): Rgba {
  const w = b[2] - b[0], h = b[3] - b[1], out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) r.data.copy(out, y * w * 4, ((b[1] + y) * r.w + b[0]) * 4, ((b[1] + y) * r.w + b[2]) * 4);
  return { data: out, w, h };
}

export type Separation = { symbole: Buffer; nom: Buffer | null; fiable: boolean; raison: string | null; sens: "dessus" | "gauche" | null };

/**
 * LE MASQUE D'ENCRE du logo (assembler-planche.py, branche du chef d'orchestre) : le logo posé sur du blanc, puis chaque
 * point compté comme encre selon sa noirceur (plus clair que 235 : rien ; plus foncé que 120 : de l'encre pleine ; entre
 * les deux, en proportion). Il ne sert qu'à TROUVER le symbole et le nom : les pixels gardés viennent toujours du logo au
 * fond retiré (`logoDetoure`), dont le masque ne sert qu'au fond (ses franges presque transparentes empêchaient de voir le
 * blanc entre le symbole et le nom). Un logo très clair, sans encre lisible ainsi, prend son masque d'opacité (au moins 128).
 */
function masqueDEncre(r: Rgba): Uint8Array {
  const m = new Uint8Array(r.w * r.h);
  let n = 0;
  for (let i = 0; i < r.w * r.h; i++) {
    const a = r.data[i * 4 + 3] / 255;
    // Le point posé sur du blanc, en gris.
    const v = 255 * (1 - a) + a * (0.299 * r.data[i * 4] + 0.587 * r.data[i * 4 + 1] + 0.114 * r.data[i * 4 + 2]);
    m[i] = v > 235 ? 0 : v < 120 ? 255 : Math.round(((235 - v) * 255) / 115);
    if (m[i] >= 20) n++;
  }
  if (n < r.w * r.h * 0.002) for (let i = 0; i < r.w * r.h; i++) m[i] = r.data[i * 4 + 3] >= 128 ? 255 : 0;
  return m;
}
const ENCRE = 20;
function boiteDEncre(m: Uint8Array, w: number, b: [number, number, number, number]): [number, number, number, number] | null {
  let a = b[2], c = b[3], d = -1, e = -1;
  for (let y = b[1]; y < b[3]; y++) for (let x = b[0]; x < b[2]; x++) if (m[y * w + x] >= ENCRE) { if (x < a) a = x; if (y < c) c = y; if (x > d) d = x; if (y > e) e = y; }
  return d < 0 ? null : [a, c, d + 1, e + 1];
}

/**
 * LES LIGNES DE LA PHRASE sous le nom, sur le masque d'encre d'un logo rogné à son encre : les blocs de lignes pleines du
 * bas qui sont des lignes de texte (au moins deux fois et demie plus larges que hautes, chacune sous 20 % de la hauteur du
 * logo, faites de plusieurs signes : un trait plein sous une lettre n'en est pas une), sous une bande vide d'au moins 1,2 % de la hauteur, la phrase au plus moitié moins haute que ce qui est au-dessus.
 * Rend [haut de la phrase, bas du logo, bas de ce qui est au-dessus] ; null sans phrase nette.
 */
function lignesDeLaPhrase(m: Uint8Array, w: number, h: number): [number, number, number] | null {
  const vide = (y: number) => { for (let x = 0; x < w; x++) if (m[y * w + x] >= ENCRE) return false; return true; };
  const blocs: [number, number][] = [];
  let deb = -1;
  for (let y = 0; y <= h; y++) { const v = y >= h || vide(y); if (!v && deb < 0) deb = y; if (v && deb >= 0) { blocs.push([deb, y]); deb = -1; } }
  // Une ligne de texte a plusieurs signes (au moins trois suites de colonnes pleines) ; un trait plein n'en est pas une.
  const signes = (y0: number, y1: number) => { let n = 0, dans = false; for (let x = 0; x < w; x++) { let plein = false; for (let y = y0; y < y1; y++) if (m[y * w + x] >= ENCRE) { plein = true; break; } if (plein && !dans) n++; dans = plein; } return n; };
  let i = blocs.length;
  while (i > 1) {
    const [y0, y1] = blocs[i - 1], b = boiteDEncre(m, w, [0, y0, w, y1]);
    if (!b || (b[2] - b[0]) / (b[3] - b[1]) < 2.5 || b[3] - b[1] > h * 0.2 || signes(y0, y1) < 3) break;
    i--;
  }
  if (i >= blocs.length || i < 1) return null;
  const d = blocs[i - 1][1], f = blocs[i][0];
  if (f - d < h * 0.012) return null;
  const a = boiteDEncre(m, w, [0, 0, w, d]), b = boiteDEncre(m, w, [0, f, w, h]);
  if (!a || !b || b[3] - b[1] > (a[3] - a[1]) / 2) return null;
  return [f, h, d];
}
/**
 * UNE LETTRE DU NOM, pas un symbole : la partie gauche a le haut du nom (à 12 % près) et presque sa hauteur (de 80 à 125 %),
 * et l'écart qui la sépare du nom n'est pas plus grand qu'une fois et demie le plus grand écart entre les lettres du nom (ou, sans écart
 * entre elles, que 35 % de la hauteur du nom).
 */
function uneLettreDuNom(m: Uint8Array, w: number, zoneA: [number, number, number, number], zoneB: [number, number, number, number]): boolean {
  const a = boiteDEncre(m, w, zoneA), b = boiteDEncre(m, w, zoneB);
  if (!a || !b) return false;
  const ha = a[3] - a[1], hb = b[3] - b[1], H = Math.max(ha, hb);
  // Le même haut ; une hauteur proche (un trait sous une lettre, comme un soulignement, l'allonge un peu).
  if (Math.abs(a[1] - b[1]) > H * 0.12 || ha / hb < 0.8 || ha / hb > 1.25) return false;
  let plusGrand = 0, run = 0;
  for (let x = b[0]; x < b[2]; x++) {
    let videCol = true;
    for (let y = b[1]; y < b[3]; y++) if (m[y * w + x] >= ENCRE) { videCol = false; break; }
    if (videCol) run++; else { plusGrand = Math.max(plusGrand, run); run = 0; }
  }
  const ecart = b[0] - a[2];
  return ecart <= Math.max(1.5 * plusGrand, 0.35 * hb);
}

/**
 * LE SYMBOLE ET LE NOM, séparés comme dans assembler-planche.py : sur le masque d'encre, la plus grande bande vide entre
 * le symbole et le nom ; HORIZONTALE pour un logo empilé (le symbole au-dessus du nom), VERTICALE pour un logo en ligne (le
 * symbole à gauche du nom). Une ligne (ou une colonne) est vide quand aucun point n'y atteint l'encre. Les bandes sont
 * essayées de la plus grande à la plus petite, dans les deux sens ; la première qui donne une séparation fiable est
 * gardée. Fiable seulement si la bande fait au moins 1,5 % du côté, si les deux parties pèsent chacune au moins 8 % de
 * l'encre, si le nom est nettement plus large que haut et si le symbole est d'une forme ramassée. Sinon : le symbole
 * complet (le logo entier), et c'est dit.
 */
export async function separerSymbole(logoDetoure: Buffer): Promise<Separation> {
  const r0 = await rgba(logoDetoure), m0 = masqueDEncre(r0), bb = boiteDEncre(m0, r0.w, [0, 0, r0.w, r0.h]);
  if (!bb) return { symbole: logoDetoure, nom: null, fiable: false, raison: "logo vide", sens: null };
  const r = decouper(r0, bb), m = new Uint8Array(r.w * r.h);
  for (let y = 0; y < r.h; y++) m.set(m0.subarray((bb[1] + y) * r0.w + bb[0], (bb[1] + y) * r0.w + bb[2]), y * r.w);
  const encreDe = (b: [number, number, number, number]) => { let s = 0; for (let y = b[1]; y < b[3]; y++) for (let x = b[0]; x < b[2]; x++) s += m[y * r.w + x]; return s; };
  const total = encreDe([0, 0, r.w, r.h]);
  const entier = async (raison: string): Promise<Separation> => ({ symbole: await versPng(r), nom: null, fiable: false, raison, sens: null });
  /** Les bandes vides intérieures (jamais au bord), de la plus grande à la plus petite. */
  const bandes = (n: number, vide: (i: number) => boolean) => {
    const out: [number, number][] = [];
    let deb = -1;
    for (let i = 0; i <= n; i++) {
      const v = i < n && vide(i);
      if (v && deb < 0) deb = i;
      if (!v && deb >= 0) { if (deb > 0 && i < n) out.push([deb, i]); deb = -1; }
    }
    return out.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  };
  const ligneVide = (y: number) => { for (let x = 0; x < r.w; x++) if (m[y * r.w + x] >= ENCRE) return false; return true; };
  const colonneVide = (x: number) => { for (let y = 0; y < r.h; y++) if (m[y * r.w + x] >= ENCRE) return false; return true; };
  const essais: { sens: "dessus" | "gauche"; a: [number, number, number, number]; b: [number, number, number, number]; part: number }[] = [
    ...bandes(r.h, ligneVide).map(([d, f]) => ({ sens: "dessus" as const, a: [0, 0, r.w, d] as [number, number, number, number], b: [0, f, r.w, r.h] as [number, number, number, number], part: (f - d) / r.h })),
    ...bandes(r.w, colonneVide).map(([d, f]) => ({ sens: "gauche" as const, a: [0, 0, d, r.h] as [number, number, number, number], b: [f, 0, r.w, r.h] as [number, number, number, number], part: (f - d) / r.w })),
  ].sort((x, y) => y.part - x.part);
  // LA PHRASE SOUS LE NOM ET LES LETTRES DU NOM (27 novembre 2026, essai réel de Havane, point 6 : le code prenait le « H »
  // du nom, avec « SACS », le premier mot de la phrase coupée, pour un symbole ; sur l'aperçu, le symbole était un chevron
  // posé dans le nom). Les lignes de la phrase (`lignesDeLaPhrase`) ne comptent pas pour chercher le symbole : une coupe
  // verticale qui passe dans la phrase n'est jamais une séparation ; une partie gauche qui n'est faite que de lettres du nom (le
  // même haut, presque la même hauteur, un écart pas plus grand que ceux qui séparent les lettres du nom) non plus.
  const phrase = lignesDeLaPhrase(m, r.w, r.h);
  const sansPhrase: [number, number, number, number] = [0, 0, r.w, phrase ? phrase[0] : r.h];
  for (const e of essais) {
    if (e.part < 0.015) continue;
    const ba = boiteDEncre(m, r.w, e.a), bb2 = boiteDEncre(m, r.w, e.b);
    if (!ba || !bb2) continue;
    const pa = encreDe(ba) / total, pb = encreDe(bb2) / total;
    const rapportA = (ba[2] - ba[0]) / (ba[3] - ba[1]), rapportB = (bb2[2] - bb2[0]) / (bb2[3] - bb2[1]);
    if (pa < 0.08 || pb < 0.08) continue;
    if (rapportB < 1.8 || rapportA < 0.33 || rapportA > 3) continue;
    if (phrase && e.sens === "gauche" && ba[3] > phrase[0]) continue;
    if (phrase && e.sens === "dessus" && bb2[1] >= phrase[0]) continue;
    if (e.sens === "gauche" && uneLettreDuNom(m, r.w, [e.a[0], 0, e.a[2], sansPhrase[3]], [e.b[0], 0, e.b[2], sansPhrase[3]])) continue;
    // Les pixels du logo au fond retiré, découpés aux boîtes d'encre (les franges du fond retiré n'y entrent pas).
    return { symbole: await versPng(decouper(r, ba)), nom: await versPng(decouper(r, bb2)), fiable: true, raison: null, sens: e.sens };
  }
  return entier("aucune séparation nette entre un symbole et le nom");
}

/**
 * LA MARQUE ET SA PHRASE (essai réel d'Écume, 26 novembre 2026) : quand le symbole ne se sépare pas du nom (un mot-symbole
 * avec ses bulles et sa vague), la phrase écrite sous le logo se sépare souvent, elle : la plus basse bande vide
 * horizontale, sous laquelle il ne reste que des lignes de texte fines (au moins deux fois et demie plus larges que hautes,
 * moins d'un tiers de la hauteur). Le logo horizontal de l'aperçu met alors la marque à gauche et la phrase à droite.
 * Null quand il n'y a pas de phrase nette.
 */
export async function separerLaPhrase(logoDetoure: Buffer): Promise<{ marque: Buffer; phrase: Buffer } | null> {
  const r0 = await rgba(logoDetoure), m0 = masqueDEncre(r0), bb = boiteDEncre(m0, r0.w, [0, 0, r0.w, r0.h]);
  if (!bb) return null;
  const r = decouper(r0, bb), m = new Uint8Array(r.w * r.h);
  for (let y = 0; y < r.h; y++) m.set(m0.subarray((bb[1] + y) * r0.w + bb[0], (bb[1] + y) * r0.w + bb[2]), y * r.w);
  const l = lignesDeLaPhrase(m, r.w, r.h);
  if (!l) return null;
  const a = boiteDEncre(m, r.w, [0, 0, r.w, l[2]]), b = boiteDEncre(m, r.w, [0, l[0], r.w, r.h]);
  if (!a || !b) return null;
  return { marque: await versPng(decouper(r, a)), phrase: await versPng(decouper(r, b)) };
}
/** Le logo horizontal sans symbole séparé : la marque à gauche, la phrase à droite, centrée sur sa hauteur. */
async function marqueEtPhrase(marque: Buffer, phrase: Buffer): Promise<Buffer> {
  const a = await img(marque), p = await img(phrase), hp = Math.round(a.height * 0.34), wp = Math.round((p.width * hp) / p.height), g = Math.round(a.height * 0.12);
  const c = createCanvas(a.width + g + wp, a.height), x = c.getContext("2d");
  dessiner(x, a, 0, 0, a.width, a.height); dessiner(x, p, a.width + g, (a.height - hp) / 2, wp, hp);
  return c.encode("png");
}
/**
 * UNE VERSION REPRISE DE L'APERÇU (essai réel d'Écume, 26 novembre 2026) : sans symbole séparable, l'icône, le
 * favicon et le badge de la planche choisie sont des dessins que le logo seul ne donne pas (« É » et ses bulles, la vague,
 * le sceau). Ils sont repris de leur tuile de l'aperçu, agrandis quatre fois, le fond de la tuile retiré (le fond est la
 * couleur médiane du pourtour ; un point s'en écartant de plus de 40 niveaux est plein, en fondu entre 12 et 40).
 */
export async function versionDepuisLApercu(tuile: Buffer): Promise<Buffer> {
  const m = await sharp(tuile).metadata(), w = (m.width ?? 1) * 4, h = (m.height ?? 1) * 4;
  const { data } = await sharp(tuile).resize(w, h, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const c: number[][] = [[], [], []], add = (x: number, y: number) => { const i = (y * w + x) * 3; for (let k = 0; k < 3; k++) c[k].push(data[i + k]); };
  for (let x = 0; x < w; x += 2) { add(x, 2); add(x, h - 3); }
  for (let y = 0; y < h; y += 2) { add(2, y); add(w - 3, y); }
  const f = c.map(mediane), out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const d = Math.max(Math.abs(data[i * 3] - f[0]), Math.abs(data[i * 3 + 1] - f[1]), Math.abs(data[i * 3 + 2] - f[2]));
    out[i * 4] = data[i * 3]; out[i * 4 + 1] = data[i * 3 + 1]; out[i * 4 + 2] = data[i * 3 + 2];
    out[i * 4 + 3] = d >= 40 ? 255 : d <= 12 ? 0 : Math.round(((d - 12) * 255) / 28);
  }
  const r: Rgba = { data: out, w, h }, b = boiteOpaque(r);
  return versPng(b ? decouper(r, [Math.max(0, b[0] - 4), Math.max(0, b[1] - 4), Math.min(w, b[2] + 4), Math.min(h, b[3] + 4)]) : r);
}
/** Les versions reprises de l'aperçu quand le symbole ne se sépare pas : leurs tuiles (logo-5, logo-6, logo-10). */
export const VERSIONS_DE_L_APERCU = ["icone", "favicon", "badge"] as const satisfies readonly VersionDuLogoPre[];
type VersionDuLogoPre = "icone" | "favicon" | "badge";
/**
 * LA TUILE DE CHAQUE VERSION SUR L'APERÇU : les dix cases de la disposition (logo-1 à logo-10), dans l'ordre de la planche
 * d'avant le 27 novembre 2026 (principal, horizontal, empilé, compact, icône, favicon, monochrome foncé, monochrome clair,
 * inversé, badge). Le logo empilé (logo-3) et le logo compact (logo-4) ne sont plus faits ni montrés nulle part : leurs
 * cases ne servent plus. Une planche à huit cases (`panneauxDuBloc01`) range ses cases sous ces mêmes noms.
 */
export const TUILE_DE_LA_VERSION: Record<VersionDuLogo, string> = {
  "logo-principal": "logo-1", "logo-horizontal": "logo-2", icone: "logo-5", favicon: "logo-6",
  "monochrome-fonce": "logo-7", "monochrome-clair": "logo-8", inverse: "logo-9", badge: "logo-10",
};
/** Les cases de l'aperçu qui ne servent plus (le logo empilé et le logo compact, retirés le 27 novembre 2026). */
export const TUILES_RETIREES = ["logo-3", "logo-4"] as const;
/** Les versions faites par le code dont la tuile est comparée à celle de l'aperçu avant d'être posée (`tuilesDuBloc01`). */
export const VERSIONS_COMPAREES_A_L_APERCU = ["logo-horizontal", "monochrome-fonce", "monochrome-clair", "inverse"] as const satisfies readonly VersionDuLogo[];
/** La tuile du bloc 01 de chaque version sur l'aperçu. */
export const tuileDeLaVersion = (v: VersionDuLogo): string => TUILE_DE_LA_VERSION[v];

/**
 * UNE VERSION EN HAUTE DÉFINITION SUR LA PLANCHE (26 novembre 2026) : la planche en vrai reste identique à l'aperçu. La
 * version refaite (fond retiré) est posée dans sa tuile comme le dessin de l'aperçu : sur le fond de la tuile sans son encre
 * (`fondSansEncre`), la boîte de son encre (même critère, `estEncre` à 60 niveaux, sur le fond de la tuile) calée sur celle
 * de l'aperçu. Puis la tuile composée, ramenée à la taille de l'aperçu, est comparée à l'aperçu (les deux adoucis d'un
 * flou de 0,8 pixel, pour ne pas compter le grain ni l'adoucissement des bords) : un point changé l'est de plus de
 * SEUIL_DE_LA_CASE_EN_HD.niveaux sur un canal. La version n'est gardée sur la planche que si ses proportions sont celles
 * de l'encre de l'aperçu (à 8 % près) et que la part de points changés ne dépasse pas SEUIL_DE_LA_CASE_EN_HD.part ;
 * sinon la tuile garde l'aperçu agrandi, et la haute définition ne sert qu'aux fichiers à télécharger. Pourquoi : à la
 * taille de la planche, l'aperçu agrandi deux fois est déjà net ; une version refaite qui changerait la case (un dessin
 * déplacé, agrandi, d'une autre couleur) se verrait davantage que le gain de netteté.
 */
export const SEUIL_DE_LA_CASE_EN_HD = { niveaux: 48, part: 0.05, proportions: 0.08 } as const;
export async function caseDuLogoEnHd(d0: Buffer, W: number, t: Boite, hd: Buffer): Promise<{ png: Buffer; part: number; garde: boolean; raison: string | null }> {
  const f = fondDe(d0, W, t), fr = rgbDe(f), tw = t[2] - t[0], th = t[3] - t[1];
  // UN DESSIN PÂLE EST UNE ENCRE (27 novembre 2026, essai réel de Havane : le monochrome clair, sauge sur la page crème, était
  // dit « sans aucune encre » alors que son fichier se voit). Sans encre franche (`estEncre`), l'encre pâle compte : un point
  // à plus de 24 niveaux du fond de la tuile, sur un canal, dans la tuile comme dans la version (bords de la tuile exclus).
  // La boîte de l'encre de la version, posée sur le fond de la tuile, au même critère que l'aperçu.
  const r = await rgba(hd);
  const boiteDeLaVersion = (encre: (px: number[]) => boolean) => {
    let a = r.w, c = r.h, dd = -1, e = -1;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const i = (y * r.w + x) * 4, al = r.data[i + 3] / 255;
      const px = [0, 1, 2].map((k) => Math.round(r.data[i + k] * al + fr[k] * (1 - al)));
      if (encre(px)) { if (x < a) a = x; if (y < c) c = y; if (x > dd) dd = x; if (y > e) e = y; }
    }
    return { a, c, dd, e };
  };
  let { a, c, dd, e } = boiteDeLaVersion((px) => estEncre(px[0], px[1], px[2], fr, 60));
  const pale = dd < 0;
  if (pale) ({ a, c, dd, e } = boiteDeLaVersion((px) => Math.max(Math.abs(px[0] - fr[0]), Math.abs(px[1] - fr[1]), Math.abs(px[2] - fr[2])) > 24));
  const ink = (pale ? boiteDuDessin(d0, W, [t[0] + 3, t[1] + 3, t[2] - 3, t[3] - 3], f) : boiteDEncreDeLApercu(d0, W, t, f)) ?? t;
  const fondPng = await fondSansEncre(d0, W, t, f);
  const cv = createCanvas(tw * S, th * S), x = cv.getContext("2d");
  x.drawImage(await img(fondPng), 0, 0, tw * S, th * S);
  if (dd < 0) return { png: await cv.encode("png"), part: 1, garde: false, raison: "aucune encre dans la version refaite" };
  const hw = dd + 1 - a, hh = e + 1 - c, iw = ink[2] - ink[0], ih = ink[3] - ink[1];
  // La version entière, à l'échelle où son encre couvre celle de l'aperçu (contenue, centrée), jamais déformée.
  const k = Math.min((iw * S) / hw, (ih * S) / hh);
  const ox = ((ink[0] + ink[2]) / 2 - t[0]) * S - ((a + dd + 1) / 2) * k, oy = ((ink[1] + ink[3]) / 2 - t[1]) * S - ((c + e + 1) / 2) * k;
  x.drawImage(await img(hd), ox, oy, r.w * k, r.h * k);
  const png = await cv.encode("png");
  const ecartDesProportions = Math.abs(hw / hh - iw / ih) / (iw / ih);
  const nous = await sharp(png).resize(tw, th, { kernel: "lanczos3" }).removeAlpha().blur(0.8).raw().toBuffer();
  const eux = await sharp(d0, { raw: { width: W, height: d0.length / 3 / W, channels: 3 } }).extract({ left: t[0], top: t[1], width: tw, height: th }).blur(0.8).raw().toBuffer();
  let n = 0;
  for (let i = 0; i < tw * th; i++) if (Math.max(Math.abs(nous[i * 3] - eux[i * 3]), Math.abs(nous[i * 3 + 1] - eux[i * 3 + 1]), Math.abs(nous[i * 3 + 2] - eux[i * 3 + 2])) > SEUIL_DE_LA_CASE_EN_HD.niveaux) n++;
  const part = n / (tw * th);
  const raison = ecartDesProportions > SEUIL_DE_LA_CASE_EN_HD.proportions ? `ses proportions changent la case (écart ${Math.round(ecartDesProportions * 100)} %)` : part > SEUIL_DE_LA_CASE_EN_HD.part ? `elle change visiblement la case (${Math.round(part * 1000) / 10} % des points)` : null;
  return { png, part, garde: !raison, raison };
}
/**
 * Les tuiles du bloc 01 posées en haute définition sur la planche (`caseDuLogoEnHd`) et celles qui gardent l'aperçu agrandi
 * (les versions reprises de l'aperçu, et les versions en haute définition qui changeraient visiblement leur case). Rend
 * aussi une note par version en haute définition.
 */
export async function tuilesDuBloc01(o: { demo: Buffer; boites: ReadonlyMap<string, Boite>; versions: Record<VersionDuLogo, Buffer>; depuisLApercu: readonly VersionDuLogo[]; enHd?: readonly VersionDuLogo[] }): Promise<{ tuilesDeLApercu: VersionDuLogo[]; tuilesEnHd: Map<VersionDuLogo, Buffer>; notes: string[] }> {
  const tuilesDeLApercu = [...o.depuisLApercu], tuilesEnHd = new Map<VersionDuLogo, Buffer>(), notes: string[] = [];
  const parLeCode = VERSIONS_COMPAREES_A_L_APERCU.filter((v) => !tuilesDeLApercu.includes(v) && o.boites.has(tuileDeLaVersion(v)) && o.versions[v]);
  if (!o.enHd?.length && !parLeCode.length) return { tuilesDeLApercu, tuilesEnHd, notes };
  const demoPng = (await sharp(o.demo).metadata()).width === TAILLE_DEMO.w ? o.demo : await sharp(o.demo).resize(TAILLE_DEMO.w, TAILLE_DEMO.h, { fit: "fill" }).png().toBuffer();
  const { data, info } = await sharp(demoPng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // LES VERSIONS FAITES PAR LE CODE, COMPARÉES À LEUR TUILE (27 novembre 2026, essai réel de Mouture : le logo horizontal, les
  // monochromes et l'inversé de la planche en vrai n'étaient pas ceux de l'aperçu). Sur la planche, une version faite par le
  // code n'est posée que si elle ne change pas visiblement sa case (même mesure que les versions en haute définition,
  // `caseDuLogoEnHd`) ; sinon sa tuile garde l'aperçu agrandi, tel que le client l'a vu. Ses fichiers à télécharger restent
  // ceux du code, en haute définition.
  for (const v of parLeCode) {
    const c = await caseDuLogoEnHd(data, info.width, o.boites.get(tuileDeLaVersion(v))!, o.versions[v]);
    if (c.garde) tuilesEnHd.set(v, c.png); else tuilesDeLApercu.push(v);
    notes.push(`${v} fait par le code : ${c.garde ? `posé sur la planche (${Math.round(c.part * 1000) / 10} % des points changés)` : `la planche garde l'aperçu agrandi (${c.raison}) ; la version du code sert aux fichiers à télécharger`}`);
  }
  for (const v of o.enHd ?? []) {
    const t = o.boites.get(TUILE_DE_LA_VERSION[v] ?? "");
    if (!t) { tuilesDeLApercu.push(v); continue; }
    const c = await caseDuLogoEnHd(data, info.width, t, o.versions[v]);
    if (c.garde) tuilesEnHd.set(v, c.png); else tuilesDeLApercu.push(v);
    notes.push(`${v} en haute définition : ${c.garde ? `posé sur la planche (${Math.round(c.part * 1000) / 10} % des points changés)` : `la planche garde l'aperçu agrandi (${c.raison}) ; la haute définition sert aux fichiers à télécharger`}`);
  }
  return { tuilesDeLApercu, tuilesEnHd, notes };
}

/** La couleur du logo : la médiane de ses pixels opaques (son encre principale). */
export async function couleurDuLogo(logo: Buffer): Promise<string> {
  const r = await rgba(logo), c: number[][] = [[], [], []];
  for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] >= 200) { c[0].push(r.data[i]); c[1].push(r.data[i + 1]); c[2].push(r.data[i + 2]); }
  return hexDe(c.map(mediane));
}

// ---------------------------------------------------------------- les huit versions

/**
 * LES VERSIONS DU LOGO (27 novembre 2026, essai réel de Havane ; les mots du propriétaire : « En même temps logo Compact et
 * logo empiler j'en veux plus sur la planche et nul part »). Huit versions : ni logo compact, ni logo empilé, ni sur la
 * planche, ni dans l'onglet Marque, ni dans le zip, ni ailleurs. Un ancien projet qui a encore leurs fichiers ne les montre
 * plus (`estUneVersionDuLogo`).
 */
export const VERSIONS_DU_LOGO = ["logo-principal", "logo-horizontal", "icone", "favicon", "monochrome-fonce", "monochrome-clair", "inverse", "badge"] as const;
export type VersionDuLogo = (typeof VERSIONS_DU_LOGO)[number];
/** Une version encore faite et montrée (un ancien projet garde peut-être « logo-compact » ou « logo-empile » : jamais montrés). */
export const estUneVersionDuLogo = (v: string): v is VersionDuLogo => (VERSIONS_DU_LOGO as readonly string[]).includes(v);
export const LIBELLE_DES_VERSIONS: Record<VersionDuLogo, { fr: string; en: string }> = {
  "logo-principal": { fr: "Logo principal", en: "Main logo" }, "logo-horizontal": { fr: "Logo horizontal", en: "Horizontal logo" },
  icone: { fr: "Icône seule", en: "Icon" }, favicon: { fr: "Favicon", en: "Favicon" },
  "monochrome-fonce": { fr: "Monochrome foncé", en: "Dark monochrome" }, "monochrome-clair": { fr: "Monochrome clair", en: "Light monochrome" },
  inverse: { fr: "Inversé sur fond sombre", en: "Reversed on dark" }, badge: { fr: "Badge / sceau", en: "Badge / seal" },
};

type Img = Awaited<ReturnType<typeof loadImage>>;
const img = (b: Buffer) => loadImage(b);
async function teinte(png: Buffer, couleur: string): Promise<Buffer> {
  const i = await img(png), c = createCanvas(i.width, i.height), x = c.getContext("2d");
  x.drawImage(i, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = couleur; x.fillRect(0, 0, i.width, i.height);
  return c.encode("png");
}
const dessiner = (x: SKRSContext2D, i: Img, dx: number, dy: number, w: number, h: number) => x.drawImage(i, dx, dy, w, h);
function arrondi(x: SKRSContext2D, x0: number, y0: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath();
}
async function horizontal(sym: Buffer, nom: Buffer): Promise<Buffer> {
  const s = await img(sym), n = await img(nom), h = Math.round(n.height * 1.35), sw = Math.round((s.width * h) / s.height), g = Math.round(n.height * 0.35);
  const c = createCanvas(sw + g + n.width, h), x = c.getContext("2d");
  dessiner(x, s, 0, 0, sw, h); dessiner(x, n, sw + g, (h - n.height) / 2, n.width, n.height);
  return c.encode("png");
}
async function carre(signe: Buffer, fond: string, rayon: number, marge: number, t = 1024): Promise<Buffer> {
  const s = await img(signe), c = createCanvas(t, t), x = c.getContext("2d");
  arrondi(x, 0, 0, t, t, t * rayon); x.fillStyle = fond; x.fill();
  const k = (t * (1 - 2 * marge)) / Math.max(s.width, s.height);
  dessiner(x, s, (t - s.width * k) / 2, (t - s.height * k) / 2, s.width * k, s.height * k);
  return c.encode("png");
}
async function inverse(logoClair: Buffer, fond: string): Promise<Buffer> {
  const l = await img(logoClair), w = Math.round(l.width * 1.35), h = Math.round(l.height * 1.45), c = createCanvas(w, h), x = c.getContext("2d");
  arrondi(x, 0, 0, w, h, w * 0.06); x.fillStyle = fond; x.fill();
  dessiner(x, l, (w - l.width) / 2, (h - l.height) / 2, l.width, l.height);
  return c.encode("png");
}

// ---------------------------------------------------------------- les monochromes d'un logo à aplats

/**
 * UN LOGO À APLATS (27 novembre 2026, essai réel de Mouture, étape 5 ; constat du chef d'orchestre : « Monochrome foncé,
 * monochrome clair et inversé sont illisibles. Le code peint tout l'hexagone d'une seule couleur, et le nom disparaît. »).
 * Un badge rempli (un aplat sombre, des lettres claires dedans) perd son nom quand toute sa silhouette est peinte d'une seule
 * couleur. Le logo est à aplats quand ses points pleins se rangent en deux tons nets : le seuil de luminosité qui les sépare
 * le mieux (méthode d'Otsu), deux parts d'au moins 8 % chacune, et 0,35 au moins entre leurs luminosités moyennes (de 0 à 1).
 * Rend ce seuil, ou null pour un logo d'un seul ton (un trait, des lettres seules) : sa silhouette teinte reste lisible.
 */
export async function logoAAplats(logo: Buffer): Promise<{ seuil: number; partClaire: number } | null> {
  const r = await rgba(logo), hist = new Array<number>(256).fill(0);
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] >= 200) { hist[Math.round(0.2126 * r.data[i] + 0.7152 * r.data[i + 1] + 0.0722 * r.data[i + 2])]++; n++; }
  if (n < 100) return null;
  let total = 0;
  for (let k = 0; k < 256; k++) total += k * hist[k];
  let w0 = 0, s0 = 0, best = -1, seuil = 128;
  for (let k = 0; k < 255; k++) {
    w0 += hist[k]; s0 += k * hist[k];
    const w1 = n - w0;
    if (!w0 || !w1) continue;
    const m0 = s0 / w0, m1 = (total - s0) / w1, v = w0 * w1 * (m0 - m1) ** 2;
    if (v > best) { best = v; seuil = k + 0.5; }
  }
  let a = 0, sa = 0, b = 0, sb = 0;
  for (let k = 0; k < 256; k++) if (k < seuil) { a += hist[k]; sa += k * hist[k]; } else { b += hist[k]; sb += k * hist[k]; }
  if (!a || !b || a / n < 0.08 || b / n < 0.08 || (sb / b - sa / a) / 255 < 0.35) return null;
  // LES PARTS CLAIRES SONT ENFERMÉES DANS L'APLAT (27 novembre 2026, essai réel de Havane, point 7 : des lettres foncées, un
  // trait cognac et la frange claire laissée par le fond retiré passaient pour un logo à aplats ; l'inversé ne gardait que
  // la frange et le trait, et le nom, foncé sur la bande foncée, était illisible). Dans un vrai logo à aplats, les lettres
  // claires sont dans l'aplat : en partant d'un point clair, dans les quatre directions, le premier point qui n'est plus
  // clair est un point plein de l'aplat, jamais le vide. Une frange, au bord du dessin, touche le vide ; un trait de
  // couleur posé à côté des lettres aussi. Au moins la moitié des points clairs doivent être enfermés.
  if (partEnfermee(r, seuil) < 0.5) return null;
  return { seuil, partClaire: b / n };
}
/**
 * La part des points clairs (pleins, au-dessus du seuil) enfermés dans l'aplat, dans les quatre directions. Le dehors est
 * le vide relié au bord de l'image (rempli depuis les bords) : les fins creux que le fond retiré laisse autour des lettres,
 * à l'intérieur de l'aplat, ne sont pas le dehors et se traversent, comme les points à demi transparents.
 */
function partEnfermee(r: Rgba, seuil: number): number {
  const w = r.w, h = r.h, etat = new Uint8Array(w * h); // 0 : vide ; 1 : aplat (plein et sombre) ; 2 : clair (plein et clair) ; 3 : à demi transparent ; 4 : dehors
  for (let i = 0; i < w * h; i++) {
    const a = r.data[i * 4 + 3];
    if (a < 30) continue;
    etat[i] = a < 200 ? 3 : 0.2126 * r.data[i * 4] + 0.7152 * r.data[i * 4 + 1] + 0.0722 * r.data[i * 4 + 2] >= seuil ? 2 : 1;
  }
  const file = new Int32Array(w * h);
  let debut = 0, fin = 0;
  const pousser = (i: number) => { if (etat[i] === 0) { etat[i] = 4; file[fin++] = i; } };
  for (let x = 0; x < w; x++) { pousser(x); pousser((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { pousser(y * w); pousser(y * w + w - 1); }
  while (debut < fin) { const i = file[debut++], x = i % w; if (x > 0) pousser(i - 1); if (x < w - 1) pousser(i + 1); if (i >= w) pousser(i - w); if (i < w * (h - 1)) pousser(i + w); }
  let clairs = 0, enfermes = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    if (etat[y * w + x] !== 2) continue;
    clairs++;
    const ferme = (dx: number, dy: number) => { let xx = x + dx, yy = y + dy; while (xx >= 0 && yy >= 0 && xx < w && yy < h && etat[yy * w + xx] !== 1 && etat[yy * w + xx] !== 4) { xx += dx; yy += dy; } return xx >= 0 && yy >= 0 && xx < w && yy < h && etat[yy * w + xx] === 1; };
    if (ferme(1, 0) && ferme(-1, 0) && ferme(0, 1) && ferme(0, -1)) enfermes++;
  }
  return clairs ? enfermes / clairs : 0;
}
/**
 * LE MONOCHROME AUX CREUX d'un logo à aplats : un seul ton, et les parts claires du dessin (les lettres, la flamme, les
 * filets) deviennent des creux. Le nom reste lisible sur n'importe quel fond, qui se voit dans les lettres. `garder` :
 * « sombres » (le monochrome foncé et le clair : l'aplat est peint, les lettres sont creusées) ou « claires » (l'inversé :
 * sur le fond sombre, seules les lettres et les filets sont peints, l'aplat devient le fond). Le passage d'un ton à l'autre
 * est adouci sur 24 niveaux de luminosité, pour garder des bords nets sans marches.
 */
export async function monochromeAuxCreux(logo: Buffer, couleur: string, seuil: number, garder: "sombres" | "claires" = "sombres"): Promise<Buffer> {
  const r = await rgba(logo), [cr, cg, cb] = rgbDe(couleur), out = Buffer.alloc(r.data.length);
  for (let i = 0; i < r.data.length; i += 4) {
    const l = 0.2126 * r.data[i] + 0.7152 * r.data[i + 1] + 0.0722 * r.data[i + 2];
    const clair = Math.max(0, Math.min(1, (l - (seuil - 12)) / 24));
    const part = garder === "sombres" ? 1 - clair : clair;
    out[i] = cr; out[i + 1] = cg; out[i + 2] = cb; out[i + 3] = Math.round(r.data[i + 3] * part);
  }
  return versPng({ data: out, w: r.w, h: r.h });
}
/** Le contraste de deux luminosités relatives (WCAG), de 1 à 21. */
const contrasteWcag = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const lumRel = (r: number, g: number, b: number) => { const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/**
 * LE NOM RESTE-T-IL LISIBLE dans une version d'un logo à aplats ? Le contraste mesuré entre les lettres et ce qui les
 * entoure : la version est posée sur `fond` (le fond où elle sert), puis la luminosité médiane des points qui sont des
 * lettres dans le logo d'origine (sa part claire, à l'intérieur de la silhouette) est comparée à celle des points de
 * l'aplat qui les entoure (sa part sombre). Contraste WCAG, de 1 (rien ne se voit) à 21. La version est ramenée à la taille
 * du logo d'origine (les deux points à la même place).
 */
export async function contrasteDesLettres(original: Buffer, version: Buffer, fond: string, seuil: number): Promise<number> {
  const o = await rgba(original), v = await rgba(await sharp(version).resize(o.w, o.h, { fit: "fill" }).png().toBuffer()), f = rgbDe(fond);
  const lettres: number[] = [], autour: number[] = [];
  for (let i = 0; i < o.data.length; i += 4) {
    if (o.data[i + 3] < 230) continue;
    const l = 0.2126 * o.data[i] + 0.7152 * o.data[i + 1] + 0.0722 * o.data[i + 2];
    if (Math.abs(l - seuil) < 30) continue;
    const a = v.data[i + 3] / 255, px = [0, 1, 2].map((k) => v.data[i + k] * a + f[k] * (1 - a));
    (l > seuil ? lettres : autour).push(lumRel(px[0], px[1], px[2]));
  }
  if (!lettres.length || !autour.length) return 1;
  return contrasteWcag(mediane(lettres), mediane(autour));
}
/** Le contraste minimal entre les lettres d'une version et ce qui les entoure : 3, le seuil WCAG des grands textes. */
export const CONTRASTE_MIN_DES_LETTRES = 3;
/**
 * LE LOGO SE VOIT-IL SUR SON FOND ? (27 novembre 2026, essai réel de Havane, point 7 : l'inversé posait des lettres foncées
 * sur la bande foncée.) La version est posée sur `fond`, ramenée à la taille du logo d'origine ; parmi les points pleins du
 * dessin d'origine (opacité de 90 % au moins), la part de ceux dont la couleur rendue a, avec le fond, un contraste WCAG
 * d'au moins CONTRASTE_MIN_DES_LETTRES. Une version lisible montre tout son dessin : PART_VISIBLE_MIN au moins.
 */
export async function partVisibleSurLeFond(original: Buffer, version: Buffer, fond: string): Promise<number> {
  const o = await rgba(original), v = await rgba(await sharp(version).resize(o.w, o.h, { fit: "fill" }).png().toBuffer()), f = rgbDe(fond), lf = lumRel(f[0], f[1], f[2]);
  let n = 0, vus = 0;
  for (let i = 0; i < o.data.length; i += 4) {
    if (o.data[i + 3] < 230) continue;
    n++;
    const a = v.data[i + 3] / 255, px = [0, 1, 2].map((k) => v.data[i + k] * a + f[k] * (1 - a));
    if (contrasteWcag(lumRel(px[0], px[1], px[2]), lf) >= CONTRASTE_MIN_DES_LETTRES) vus++;
  }
  return n ? vus / n : 0;
}
export const PART_VISIBLE_MIN = 0.6;

// ---------------------------------------------------------------- les polices du catalogue

let enregistrees = false;
const ALIAS = (cle: string, poids: number) => `envrai-${cle}-${poids}`;
function enregistrerLesPolices() {
  if (enregistrees) return;
  for (const [cle, f] of Object.entries(FONT_FILES)) for (const [poids, fichier] of Object.entries(f.files)) {
    const p = path.join(FONT_DIR, fichier);
    if (fs.existsSync(p)) GlobalFonts.registerFromPath(p, ALIAS(cle, Number(poids)));
  }
  enregistrees = true;
}
/**
 * `remplacee` : la police prise n'est pas celle nommée sur la planche ; `pourquoi` : « absente » (pas dans le catalogue) ou
 * « genre » (nommée, mais son spécimen montrait un autre genre d'écriture : la police suit l'aperçu que le client a vu).
 * `genreLu` : le genre lu sur le spécimen, quand il contredit la police nommée.
 */
export type PoliceChoisie = { cle: string; famille: string; fichier: string; poids: number; handle: string; lue: string; remplacee: boolean; pourquoi?: "absente" | "genre" | "apercu"; genreLu?: PoliceDeLInventaire["genre"] };
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const AFFICHE = new Set(["anton", "bebas_neue", "archivo_black", "alfa_slab_one", "abril_fatface", "righteous", "unbounded", "oswald", "yeseva_one"]);
/**
 * LE GENRE DE CHAQUE POLICE DU CATALOGUE, tiré de façon sûre du catalogue lui-même (FONT_FILES, src/lib/theme/render.ts) :
 * sa famille de secours (« serif », « cursive » pour une écriture manuscrite, « monospace » pour la chasse fixe, sinon sans
 * empattements), et les polices d'affiche nommées ici. Aucune police n'est devinée à son nom.
 */
export function genreDu(cle: string): PoliceDeLInventaire["genre"] {
  if (AFFICHE.has(cle)) return "affiche";
  const fb = FONT_FILES[cle]?.fallback;
  return fb === "serif" ? "serif" : fb === "cursive" ? "manuscrite" : fb === "monospace" ? "chasse-fixe" : "sans";
}
const GENRES: PoliceDeLInventaire["genre"][] = ["serif", "sans", "manuscrite", "chasse-fixe", "affiche"];
/**
 * LA LISTE DES POLICES DU CATALOGUE, PAR GENRE, donnée à l'inventaire (26 novembre 2026) : seulement les noms des
 * polices, rangés par genre ; aucun exemple d'essai.
 */
export function catalogueDesPolicesParGenre(): string {
  const parGenre = GENRES.map((g) => `${g} : ${Object.keys(FONT_FILES).filter((k) => genreDu(k) === g).map((k) => FONT_FILES[k].family).join(", ")}`);
  return `Les polices du catalogue du Studio, par genre (pour procheDuCatalogue) :\n${parGenre.join("\n")}`;
}
/** Quelques polices courantes hors du catalogue, et la plus proche du catalogue (dessin voisin). */
const VOISINES: Record<string, string> = {
  helvetica: "inter", helveticaneue: "inter", arial: "inter", roboto: "inter", sfpro: "inter", lato: "lato", opensans: "open_sans", gothambook: "montserrat", gotham: "montserrat",
  proximanova: "montserrat", futura: "jost", avenir: "nunito_sans", avenirnext: "nunito_sans", gillsans: "work_sans", sourcesanspro: "source_sans_3", nunito: "nunito",
  garamond: "cormorant_garamond", ebgaramond: "cormorant_garamond", georgia: "lora", timesnewroman: "libre_baskerville", baskerville: "libre_baskerville", didot: "bodoni_moda",
  bodoni: "bodoni_moda", cormorantgaramond: "cormorant_garamond", playfair: "playfair_display", dmserif: "dm_serif_display", ptserif: "merriweather", sourceserifpro: "merriweather",
  greatvibes: "allura", parisienne: "allura", lobster: "pacifico", amatic: "caveat", couriernew: "ibm_plex_mono", courier: "ibm_plex_mono",
};
/**
 * Le genre lu sur le spécimen contredit-il celui de la police nommée ? Une écriture manuscrite ou à chasse fixe ne se
 * confond avec rien d'autre ; une police d'affiche se lit aussi bien comme une police à empattements ou sans : pas de
 * contradiction entre elles. Le même genre : jamais.
 */
export function genresContradictoires(lu: PoliceDeLInventaire["genre"], catalogue: PoliceDeLInventaire["genre"]): boolean {
  if (lu === catalogue) return false;
  const souple = (g: string) => g === "serif" || g === "sans";
  if ((lu === "affiche" && souple(catalogue)) || (catalogue === "affiche" && souple(lu))) return false;
  return true;
}
const DEFAUT_DU_GENRE: Record<PoliceDeLInventaire["genre"], string> = { serif: "lora", sans: "inter", manuscrite: "dancing_script", "chasse-fixe": "ibm_plex_mono", affiche: "bebas_neue" };
const trigrammes = (t: string) => { const s = new Set<string>(); for (let i = 0; i + 3 <= t.length; i++) s.add(t.slice(i, i + 3)); return s; };
const dice = (a: string, b: string) => { const A = trigrammes(a), B = trigrammes(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return (2 * n) / (A.size + B.size); };
/**
 * La police lue sur la planche, cherchée dans le catalogue du Studio : trouvée, elle est prise telle quelle ; absente, la
 * plus proche du catalogue (une voisine connue, puis le nom le plus proche du même genre, puis la police de base du genre),
 * et c'est dit (`remplacee`). Aucune source en ligne.
 *
 * LA POLICE SUIT L'APERÇU QUE LE CLIENT A VU (chef d'orchestre, 26 novembre 2026, essai réel d'Écume : « Nunito » écrit
 * sur la planche B, mais son spécimen montré en écriture manuscrite). Quand le genre lu sur le spécimen contredit celui de
 * la police nommée (`genresContradictoires`), ou celui de sa voisine connue, la police prise est celle du catalogue la plus
 * proche du spécimen : le nom le plus proche dans le genre lu, sinon la police de base de ce genre ; son vrai nom est
 * affiché (`famille`), elle est comptée remplacée (`pourquoi` : « genre ») et SINA le dit. Le genre concorde : rien ne change.
 */
export function policeDuCatalogue(lue: PoliceDeLInventaire, poidsVoulu: number): PoliceChoisie {
  const n = plat(lue.nom);
  const nommee = Object.keys(FONT_FILES).find((k) => plat(FONT_FILES[k].family) === n);
  // LE CHOIX DE L'INVENTAIRE (26 novembre 2026, « identique en visuel ») : la police de la liste du catalogue qui ressemble
  // le plus au spécimen montré. Pris seulement s'il est dans le catalogue et dans le genre lu ; sinon, la règle d'avant.
  //
  // UNE POLICE NOMMÉE ET AU CATALOGUE N'EST JAMAIS REMPLACÉE (27 novembre 2026, essai réel de Mouture, étape 5 : « Montserrat »
  // nommée et au catalogue, lue « sans », remplacée par « Nunito », le choix de l'inventaire). Quand son genre est compatible
  // avec le genre lu sur le spécimen, la police nommée l'emporte sur le choix de l'inventaire. L'exception déjà décidée reste :
  // quand le genre lu la contredit (« Nunito » montrée en écriture manuscrite), le choix de l'inventaire est pris.
  const choisie = lue.procheDuCatalogue ? Object.keys(FONT_FILES).find((k) => plat(FONT_FILES[k].family) === plat(lue.procheDuCatalogue!)) : undefined;
  const nommeeCompatible = !!nommee && !genresContradictoires(lue.genre, genreDu(nommee));
  if (choisie && !nommeeCompatible && !genresContradictoires(lue.genre, genreDu(choisie))) {
    const pourquoiChoix: PoliceChoisie["pourquoi"] = !nommee ? "absente" : genresContradictoires(lue.genre, genreDu(nommee)) ? "genre" : choisie !== nommee ? "apercu" : undefined;
    const fc = FONT_FILES[choisie], pc = Object.keys(fc.files).map(Number).sort((a, b) => Math.abs(a - poidsVoulu) - Math.abs(b - poidsVoulu))[0];
    return { cle: choisie, famille: fc.family, fichier: fc.files[pc], poids: pc, handle: `${choisie}_n${String(pc)[0]}`, lue: lue.nom.trim(), remplacee: !!pourquoiChoix, ...(pourquoiChoix === "genre" ? { pourquoi: pourquoiChoix, genreLu: lue.genre } : pourquoiChoix ? { pourquoi: pourquoiChoix } : {}) };
  }
  let cle = nommee;
  let pourquoi: PoliceChoisie["pourquoi"] = cle ? undefined : "absente";
  if (cle && genresContradictoires(lue.genre, genreDu(cle))) { cle = undefined; pourquoi = "genre"; }
  if (!cle && pourquoi === "absente") {
    const voisine = Object.entries(VOISINES).find(([k]) => n === k || (k.length >= 5 && n.startsWith(k)))?.[1];
    if (voisine && FONT_FILES[voisine] && !genresContradictoires(lue.genre, genreDu(voisine))) cle = voisine;
  }
  const remplacee = !!pourquoi;
  if (!cle) {
    const memeGenre = Object.keys(FONT_FILES).filter((k) => genreDu(k) === lue.genre);
    const best = memeGenre.map((k) => ({ k, s: dice(n, plat(FONT_FILES[k].family)) })).sort((a, b) => b.s - a.s)[0];
    cle = best && best.s >= 0.25 ? best.k : DEFAUT_DU_GENRE[lue.genre];
  }
  const f = FONT_FILES[cle], poids = Object.keys(f.files).map(Number).sort((a, b) => Math.abs(a - poidsVoulu) - Math.abs(b - poidsVoulu))[0];
  return { cle, famille: f.family, fichier: f.files[poids], poids, handle: `${cle}_n${String(poids)[0]}`, lue: lue.nom.trim(), remplacee, ...(pourquoi === "genre" ? { pourquoi, genreLu: lue.genre } : pourquoi ? { pourquoi } : {}) };
}
/**
 * Les polices de la marque (le site, l'onglet Marque, la charte) : ses titres et ses textes lus sur les grandes phrases de
 * l'aperçu (`policesDeLaMarque`), jamais sur la seule place dans le spécimen ; la planche en vrai, elle, garde l'ordre du
 * spécimen (`polices`). Sans inventaire, les polices de la planche telles quelles.
 */
export function policesChoisiesDeLaMarque(polices: NonNullable<EtatPlancheEnVrai["polices"]>, inventaire?: Inventaire | null): NonNullable<EtatPlancheEnVrai["polices"]> {
  if (!inventaire) return polices;
  const m = policesDeLaMarque(inventaire), s = policesDeLApercu(inventaire);
  if (m.titres.nom === s.titres.nom && m.textes.nom === s.textes.nom) return polices;
  return { titres: policeDuCatalogue(m.titres, 700), textes: policeDuCatalogue(m.textes, 400) };
}
/**
 * LA MARQUE DÉJÀ ENREGISTRÉE, RELUE SUR L'INVENTAIRE GARDÉ (29 novembre 2026). Une marque rangée avant la correction des
 * rôles (Havane : titres en Montserrat, textes en Playfair Display, l'ordre du spécimen) garde ses polices à l'envers tant
 * qu'aucune nouvelle planche en vrai n'est faite. Sans aucun appel, ses polices sont relues ici avec la règle des rôles lue
 * sur toute la planche (`policesChoisiesDeLaMarque`, sur l'inventaire gardé dans `plancheEnVrai`), mais seulement quand
 * elles sont encore exactement celles que la planche en vrai a écrites dans l'ordre du spécimen : une police changée depuis
 * (par le client, ou déjà rangée dans le bon rôle) reste telle quelle. Sans planche en vrai, sans polices ou sans inventaire
 * gardé, la marque est lue telle qu'elle est enregistrée.
 */
export function policesDeLaMarqueEnregistree<F extends { heading: string; body: string }>(fonts: F | null | undefined, ev?: Pick<EtatPlancheEnVrai, "polices" | "inventaire"> | null): F | null | undefined {
  if (!fonts || !ev?.polices || !ev.inventaire) return fonts;
  if (fonts.heading !== ev.polices.titres.handle || fonts.body !== ev.polices.textes.handle) return fonts;
  try {
    const m = policesChoisiesDeLaMarque(ev.polices, ev.inventaire);
    return m === ev.polices ? fonts : { ...fonts, heading: m.titres.handle, body: m.textes.handle };
  } catch { return fonts; }
}
const fonte = (p: Pick<PoliceChoisie, "cle" | "poids">, taille: number, poids?: number) => {
  enregistrerLesPolices();
  const f = FONT_FILES[p.cle], w = poids == null ? p.poids : Object.keys(f.files).map(Number).sort((a, b) => Math.abs(a - poids) - Math.abs(b - poids))[0];
  return `${Math.round(taille)}px "${ALIAS(p.cle, w)}"`;
};

/**
 * LA POLICE DE MISE EN PAGE (essai réel d'Écume, 26 novembre 2026 : la police des textes de la marque, une écriture
 * manuscrite, servait aussi aux titres des blocs, aux noms et aux codes de la palette, aux légendes et au badge ; tout
 * devenait illisible). Les titres de blocs, les libellés, les codes, les légendes et le badge gardent la police de la mise
 * en page de l'aperçu, en lettres simples : la disposition est la même pour toutes les marques, écrite dans une linéale
 * ronde ; la plus proche du catalogue du Studio est Nunito Sans. Les polices de la marque ne servent que dans leur
 * spécimen (bloc 03).
 */
export const POLICE_DE_MISE_EN_PAGE = { cle: "nunito_sans", poids: 400 } as const;
/** Les graisses de la mise en page : titres des blocs, noms des couleurs et badge en gras ; codes et légendes en normal. */
export const GRAISSE_DE_MISE_EN_PAGE = { titre: 800, nom: 800, code: 600, legende: 400 } as const;
/** La police de mise en page, à une taille et une graisse (toujours une police du catalogue, jamais celle de la marque). */
export const fonteDeMiseEnPage = (taille: number, poids: number = POLICE_DE_MISE_EN_PAGE.poids) => fonte(POLICE_DE_MISE_EN_PAGE, taille, poids);

// ---------------------------------------------------------------- le badge

/**
 * LE TEXTE DU BAS DU BADGE, comme sur la planche : la ligne descriptive du logo (la phrase sous le nom choisie par le
 * client) si elle existe ; sinon le métier court (« les plantes d'intérieur » : écrit sans son article sur le sceau) ; à
 * défaut des deux, la signature de la marque. Vide : rien en bas.
 */
export function texteDuBasDuBadge(o: { ligneDuLogo?: string | readonly string[] | null; metierCourt?: string | null; signature?: string | readonly string[] | null }): string {
  // Une phrase de plusieurs lignes (« A / B », des retours à la ligne, ou ses lignes) : ses lignes, à la suite, jamais le « / ».
  const enLignes = (t: string | readonly string[] | null | undefined) => (typeof t === "string" ? [t] : [...(t ?? [])]).flatMap((x) => lignesDuTexte(String(x))).join(" ");
  const ligne = enLignes(o.ligneDuLogo);
  if (ligne) return ligne;
  const court = (o.metierCourt ?? "").trim().replace(/^(la|le|les)\s+|^l['’]/i, "").trim();
  if (court) return court;
  return enLignes(o.signature);
}

/** LE BADGE, refait par le code : un anneau et un texte autour du symbole du logo ; jamais un pictogramme inventé. */
export async function badge(symbole: Buffer, couleur: string, haut: string, bas: string, police: Pick<PoliceChoisie, "cle" | "poids">, t = 1024): Promise<Buffer> {
  const c = createCanvas(t, t), x = c.getContext("2d");
  x.strokeStyle = couleur; x.lineWidth = t * 0.011; x.beginPath(); x.arc(t / 2, t / 2, t / 2 - t * 0.012, 0, Math.PI * 2); x.stroke();
  const s = await img(await teinte(symbole, couleur)), k = (t * 0.36) / Math.max(s.width, s.height);
  dessiner(x, s, (t - s.width * k) / 2, (t - s.height * k) / 2, s.width * k, s.height * k);
  const arc = (texte0: string, rayon: number, taille0: number, enHaut: boolean) => {
    if (!texte0) return;
    // Un texte long est écrit plus petit (jusqu'aux deux tiers), puis coupé à un mot entier : il tient toujours sur son
    // arc, sans lettres serrées les unes sur les autres.
    const largeur = (t: string, taille: number) => { x.font = fonte(police, taille, 700); return [...t].reduce((s, l) => s + x.measureText(l).width + taille * 0.12, 0); };
    const place = rayon * Math.PI * 0.9;
    let texte = texte0, taille = taille0;
    if (largeur(texte, taille) > place) taille = Math.max(taille0 * 0.66, (taille0 * place) / largeur(texte, taille0));
    while (largeur(texte, taille) > place && texte.includes(" ")) texte = texte.slice(0, texte.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "");
    x.font = fonte(police, taille, 700); x.fillStyle = couleur; x.textAlign = "center"; x.textBaseline = "middle";
    const lettres = [...texte], larg = lettres.map((l) => x.measureText(l).width + taille * 0.12), total = larg.reduce((a, b) => a + b, 0);
    const angle = Math.min(total / rayon, Math.PI * 0.95);
    let a = (enHaut ? -Math.PI / 2 : Math.PI / 2) + (enHaut ? -angle / 2 : angle / 2);
    for (let i = 0; i < lettres.length; i++) {
      const pas = (larg[i] / total) * angle, m = a + (enHaut ? pas / 2 : -pas / 2);
      x.save(); x.translate(t / 2 + rayon * Math.cos(m), t / 2 + rayon * Math.sin(m)); x.rotate(enHaut ? m + Math.PI / 2 : m - Math.PI / 2); x.fillText(lettres[i], 0, 0); x.restore();
      a += enHaut ? pas : -pas;
    }
  };
  arc(haut.toUpperCase(), t * 0.39, t * 0.07, true);
  arc(bas.toUpperCase(), t * 0.4, t * 0.045, false);
  return c.encode("png");
}

/**
 * LES HUIT VERSIONS DU LOGO (assembler-planche.py, sans le compact ni l'empilé depuis le 27 novembre 2026), en PNG haute
 * définition sur fond transparent, à partir du logo au fond retiré. Avec une séparation fiable : l'icône et le favicon
 * montrent le symbole seul, l'horizontal le symbole à gauche du nom (essai réel du 25 novembre 2026). Sans séparation
 * fiable (`symboleComplet`), l'icône, le favicon et le badge reprennent ce que montre l'aperçu, ou le logo entier, jamais
 * un bout du logo (essai réel de Havane, point 6) ; et c'est dit. `bas` : le texte du bas du badge (`texteDuBasDuBadge`).
 */
export async function versionsDuLogo(o: {
  logo: Buffer; separation: Separation; couleur: string; sombre: string; clair: string; monoClair: string; nom: string; bas: string; police: Pick<PoliceChoisie, "cle" | "poids">;
  /** Les tuiles du bloc 01 de l'aperçu (`TUILE_DE_LA_VERSION`) : sans symbole séparable, l'icône, le favicon et le badge en sont repris. */
  tuiles?: ReadonlyMap<string, Buffer>;
  /**
   * Les versions refaites en haute définition et gardées (fond retiré) : elles remplacent l'agrandissement de leur tuile
   * (26 novembre 2026, option des petites versions en haute définition).
   */
  hd?: ReadonlyMap<VersionDuLogo, Buffer>;
}): Promise<{ versions: Record<VersionDuLogo, Buffer>; symboleComplet: boolean; symbole: Buffer; depuisLApercu: VersionDuLogo[]; enHd: VersionDuLogo[] }> {
  const sep = o.separation.fiable && o.separation.nom ? o.separation : null;
  const r = await rgba(o.logo), bb = boiteOpaque(r), logo = bb ? await versPng(decouper(r, bb)) : o.logo;
  const symbole = sep ? sep.symbole : logo, nom = sep?.nom ?? null;
  const blanc = "#FFFFFF";
  // Sans symbole séparable : la marque et sa phrase pour l'horizontal ; l'icône, le favicon et le badge repris de leur
  // tuile de l'aperçu (jamais le logo entier en tout petit, jamais un bout du logo).
  const phrase = sep ? null : await separerLaPhrase(o.logo);
  const depuisLApercu: VersionDuLogo[] = [], enHd: VersionDuLogo[] = [];
  const apercu = async (v: VersionDuLogoPre, sinon: () => Promise<Buffer>) => {
    const t = sep ? undefined : o.tuiles?.get(TUILE_DE_LA_VERSION[v]);
    if (!t) return sinon();
    // Refaite en haute définition et gardée : son fichier est celui-là, jamais l'agrandissement.
    const h = o.hd?.get(v);
    if (h) { enHd.push(v); return h; }
    depuisLApercu.push(v);
    return versionDepuisLApercu(t);
  };
  // LE LOGO HORIZONTAL QUE LE CODE NE SAIT PAS COMPOSER (27 novembre 2026, essai réel de Mouture : « Le logo horizontal est
  // identique au principal. Sur l'aperçu, c'est le symbole à gauche et le nom à droite. ») : sans symbole séparable ni phrase
  // séparable, il est repris de sa tuile de l'aperçu ; sans tuile, la règle d'avant (le logo complet). Une version de mise
  // en page que le code rend identique au logo principal, ou illisible (logo à aplats, même taille que le principal,
  // contraste des lettres sous CONTRASTE_MIN_DES_LETTRES), est reprise de sa tuile de l'aperçu, pour tout client.
  const sinonDeLApercu = async (v: VersionDuLogo, png: Buffer): Promise<Buffer> => {
    const t = o.tuiles?.get(tuileDeLaVersion(v));
    if (!t) return png;
    let illisible = false;
    if (!png.equals(logo)) {
      const a = await logoAAplats(logo), m = await sharp(png).metadata(), l = await sharp(logo).metadata();
      illisible = !!a && m.width === l.width && m.height === l.height && (await contrasteDesLettres(logo, png, "#FFFFFF", a.seuil)) < CONTRASTE_MIN_DES_LETTRES;
      if (!illisible) return png;
    }
    depuisLApercu.push(v);
    return versionDepuisLApercu(t);
  };
  const horizontalDeLApercu = () => sinonDeLApercu("logo-horizontal", logo);
  // UN LOGO HORIZONTAL TROP ALLONGÉ EST ILLISIBLE (27 novembre 2026, essai réel de Havane : la marque et sa longue phrase sur
  // une seule ligne, 18 fois plus large que haute ; le fichier à télécharger était minuscule, « écart 375 % » sur la planche).
  // Plus de deux fois plus allongé que le dessin de sa tuile de l'aperçu (`TROP_ALLONGE`), montré à la taille des autres
  // versions, ses lettres font moins de la moitié de celles de l'aperçu : il est repris de sa tuile, comme sur la planche,
  // fichiers compris. Sans tuile, la version du code reste.
  const horizontalLisible = async (png: Buffer): Promise<Buffer> => {
    const t = o.tuiles?.get(tuileDeLaVersion("logo-horizontal"));
    if (!t) return png;
    const tuile = await versionDepuisLApercu(t), m = await sharp(png).metadata(), mt = await sharp(tuile).metadata();
    if ((m.width! / m.height!) <= TROP_ALLONGE * (mt.width! / mt.height!)) return png;
    depuisLApercu.push("logo-horizontal");
    return tuile;
  };
  // LES MONOCHROMES ET L'INVERSÉ D'UN LOGO À APLATS (`logoAAplats`) : un seul ton aux creux, le nom lisible ; mesuré
  // (`contrasteDesLettres`), et repris de la tuile de l'aperçu s'il ne l'est pas. Un logo d'un seul ton garde sa silhouette teinte.
  const aplats = await logoAAplats(logo);
  const lisibleOuApercu = async (v: VersionDuLogo, png: Buffer, mesure: Buffer, fond: string): Promise<Buffer> => {
    if (!aplats) return png;
    const c = await contrasteDesLettres(logo, mesure, fond, aplats.seuil);
    if (c >= CONTRASTE_MIN_DES_LETTRES) return png;
    const t = o.tuiles?.get(tuileDeLaVersion(v));
    if (!t) return png;
    depuisLApercu.push(v);
    return versionDepuisLApercu(t);
  };
  const monoFonce = aplats ? await monochromeAuxCreux(logo, "#222222", aplats.seuil) : await teinte(logo, "#222222");
  const monoClair = aplats ? await monochromeAuxCreux(logo, o.monoClair, aplats.seuil) : await teinte(logo, o.monoClair);
  const clairsSurSombre = aplats ? await monochromeAuxCreux(logo, blanc, aplats.seuil, "claires") : await teinte(logo, blanc);
  // SUR FOND SOMBRE, LE LOGO EST TOUJOURS CLAIR ET LISIBLE (27 novembre 2026, essai réel de Havane, point 7) : le contraste
  // de l'inversé est mesuré (`partVisibleSurLeFond`, sur le fond où il sert). Un logo d'un seul ton dont le dessin ne se
  // voit pas assez sur le fond sombre est repris de sa tuile de l'aperçu ; sans tuile, sa silhouette entière, en blanc, sur
  // le fond sombre (ou sur un gris très foncé, si le sombre de la marque est trop clair pour le blanc).
  const inverseLisible = async (): Promise<Buffer> => {
    const png = await inverse(clairsSurSombre, o.sombre);
    if (aplats) return lisibleOuApercu("inverse", png, clairsSurSombre, o.sombre);
    if ((await partVisibleSurLeFond(logo, clairsSurSombre, o.sombre)) >= PART_VISIBLE_MIN) return png;
    const t = o.tuiles?.get(tuileDeLaVersion("inverse"));
    if (t) { depuisLApercu.push("inverse"); return versionDepuisLApercu(t); }
    const blancPlein = await teinte(logo, blanc);
    return inverse(blancPlein, (await partVisibleSurLeFond(logo, blancPlein, o.sombre)) >= PART_VISIBLE_MIN ? o.sombre : FOND_SOMBRE_DE_SECOURS);
  };
  const versions: Record<VersionDuLogo, Buffer> = {
    "logo-principal": logo,
    "logo-horizontal": sep && nom ? (sep.sens === "gauche" ? logo : await horizontal(symbole, nom)) : phrase ? await horizontalLisible(await marqueEtPhrase(phrase.marque, phrase.phrase)) : await horizontalDeLApercu(),
    icone: await apercu("icone", async () => carre(await teinte(symbole, blanc), o.sombre, 0.18, 0.2)),
    favicon: await apercu("favicon", async () => carre(await teinte(symbole, blanc), o.sombre, 0.22, 0.16)),
    // Le foncé sert sur un fond clair (le clair de la marque), le clair sur un fond foncé (le gris du monochrome foncé :
    // le « sombre » d'une marque peut être une couleur vive) : chacun est mesuré là où il sert.
    "monochrome-fonce": await lisibleOuApercu("monochrome-fonce", monoFonce, monoFonce, o.clair),
    "monochrome-clair": await lisibleOuApercu("monochrome-clair", monoClair, monoClair, "#222222"),
    inverse: await inverseLisible(),
    badge: await apercu("badge", async () => badge(symbole, o.couleur, o.nom, o.bas, o.police)),
  };
  // Le symbole de la marque (le site, l'avatar) : le symbole séparé ; sans lui, l'icône reprise de l'aperçu (ou refaite en
  // haute définition) ; sinon le logo entier, jamais un bout du logo.
  const iconeDeLApercu = !sep && (depuisLApercu.includes("icone") || enHd.includes("icone"));
  return { versions, symboleComplet: !sep, symbole: iconeDeLApercu ? versions.icone : symbole, depuisLApercu, enHd };
}
/** Un logo horizontal plus allongé que ce facteur fois le dessin de sa tuile de l'aperçu est illisible à la taille des autres. */
export const TROP_ALLONGE = 2;
/** Le fond de l'inversé quand le sombre de la marque est trop clair pour un logo blanc. */
export const FOND_SOMBRE_DE_SECOURS = "#1C1C1C";

/** Les favicons 32, 64 et 512, et l'avatar des réseaux (le symbole sur le fond clair de la marque). */
export async function faviconsEtAvatar(favicon: Buffer, symbole: Buffer, clair: string): Promise<{ f32: Buffer; f64: Buffer; f512: Buffer; avatar: Buffer }> {
  const taille = (t: number) => sharp(favicon).resize(t, t, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" }).png().toBuffer();
  const s = await img(symbole), t = 1024, c = createCanvas(t, t), x = c.getContext("2d");
  x.fillStyle = clair; x.fillRect(0, 0, t, t);
  const k = (t * 0.62) / Math.max(s.width, s.height);
  dessiner(x, s, (t - s.width * k) / 2, (t - s.height * k) / 2, s.width * k, s.height * k);
  return { f32: await taille(32), f64: await taille(64), f512: await taille(512), avatar: await c.encode("png") };
}

// ---------------------------------------------------------------- la palette mesurée

/**
 * LA PALETTE MESURÉE sur la planche choisie (taille des cases) : pour chaque pastille, le disque est retrouvé autour de
 * sa place (les pixels qui s'écartent du fond du panneau), puis sa couleur est la MÉDIANE de ses pixels, canal par canal,
 * au cœur du disque. Ces codes font foi.
 */
export async function mesurerLaPalette(planche: Buffer, pastilles: readonly [number, number, number][]): Promise<string[]> {
  const m = await sharp(planche).metadata();
  const png = m.width === TAILLE_DEMO.w && m.height === TAILLE_DEMO.h ? planche : await sharp(planche).resize(TAILLE_DEMO.w, TAILLE_DEMO.h, { fit: "fill" }).png().toBuffer();
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, px = (x: number, y: number) => { const i = (y * W + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
  return pastilles.map(([cx, cy, r]) => {
    const R = Math.round(r * 1.6), x0 = Math.max(0, cx - R), x1 = Math.min(W - 1, cx + R), y0 = Math.max(0, cy - R), y1 = Math.min(H - 1, cy + R);
    const bord: number[][] = [];
    for (let x = x0; x <= x1; x++) { bord.push(px(x, y0), px(x, y1)); }
    for (let y = y0; y <= y1; y++) { bord.push(px(x0, y), px(x1, y)); }
    const fond = [0, 1, 2].map((k) => mediane(bord.map((p) => p[k])));
    let sx = 0, sy = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = px(x, y); if (Math.hypot(p[0] - fond[0], p[1] - fond[1], p[2] - fond[2]) > 25) { sx += x; sy += y; n++; } }
    // Un disque presque de la couleur du fond (un blanc cassé sur un panneau clair) : sa place mesurée.
    const ccx = n > r * r ? sx / n : cx, ccy = n > r * r ? sy / n : cy, cr = r * 0.6;
    const c: number[][] = [[], [], []];
    for (let y = Math.round(ccy - cr); y <= Math.round(ccy + cr); y++) for (let x = Math.round(ccx - cr); x <= Math.round(ccx + cr); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || Math.hypot(x - ccx, y - ccy) > cr) continue;
      const p = px(x, y); c[0].push(p[0]); c[1].push(p[1]); c[2].push(p[2]);
    }
    return hexDe(c.map(mediane));
  });
}

/** Le passage en Lab (D65) d'un code couleur. */
function lab(h: string): [number, number, number] {
  const f = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = rgbDe(h).map(f);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const t = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116);
  return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
}
/** L'écart perceptuel entre deux couleurs (CIEDE2000) : sous 2,3 l'œil ne voit pas la différence. */
export function ecartPerceptuel(a: string, b: string): number {
  const [L1, a1, b1] = lab(a), [L2, a2, b2] = lab(b), rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2, Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
  const hp = (x: number, y: number) => { if (x === 0 && y === 0) return 0; const h = Math.atan2(y, x) / rad; return h < 0 ? h + 360 : h; };
  const h1 = hp(ap1, b1), h2 = hp(ap2, b2), dL = L2 - L1, dC = Cp2 - Cp1;
  let dh = 0; if (Cp1 * Cp2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh * rad) / 2), Lm = (L1 + L2) / 2, Cpm = (Cp1 + Cp2) / 2;
  let hm = h1 + h2; if (Cp1 * Cp2 !== 0) hm = Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTh = 30 * Math.exp(-(((hm - 275) / 25) ** 2)), Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2), Sc = 1 + 0.045 * Cpm, Sh = 1 + 0.015 * Cpm * T, Rt = -Math.sin(2 * dTh * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}
/**
 * LE SEUIL DES CODES ÉCRITS (26 novembre 2026) : un code écrit sous une pastille est gardé quand la couleur peinte en est
 * à un écart perceptuel de 10 au plus. Le dessinateur peint la pastille avec un grain, une lumière et une compression qui
 * la déplacent de quelques unités (sur l'essai réel d'Écume, de 0,7 à 3,2 entre les codes écrits et les couleurs
 * mesurées) ; 10, c'est encore la même couleur pour l'œil, la même famille de teinte ; au-delà, le code écrit ne décrit
 * plus la pastille (un code d'une autre pastille, une faute de frappe) et la mesure fait foi.
 */
export const SEUIL_DU_CODE_ECRIT = 10;
/** Les codes couleur écrits sur la case de la palette, lus par l'inventaire, dans l'ordre (de gauche à droite). */
export const codesEcritsDeLaPalette = (textes: readonly string[]): string[] => textes.flatMap((t) => [...t.matchAll(/#[0-9A-F]{6}\b/gi)].map((m) => m[0].toUpperCase()));
/**
 * LA PALETTE RETENUE (essai réel d'Écume, 26 novembre 2026 : l'aperçu écrivait #C44912, #D97A52, #F6E8DA, #A7B89B,
 * #8C6F4E, la planche en vrai écrivait les mesures, #C7470C… ; le client a vu les premiers). Pour chaque pastille : le code
 * écrit dessous sur l'aperçu, quand la couleur peinte en est proche (`SEUIL_DU_CODE_ECRIT`), et la pastille est peinte de
 * ce code ; la mesure seulement si l'aperçu n'écrit pas de code, ou si le code écrit est loin de la couleur peinte. Ces
 * codes font foi partout ensuite (la marque, le site, l'onglet Marque).
 */
export function paletteRetenue(mesurees: readonly string[], ecrits: readonly string[]): { hex: string[]; source: ("ecrit" | "mesure")[]; ecarts: (number | null)[] } {
  const hex: string[] = [], source: ("ecrit" | "mesure")[] = [], ecarts: (number | null)[] = [];
  // Les codes écrits ne valent, dans l'ordre, que s'il y en a un par pastille.
  const parPastille = ecrits.length === mesurees.length ? ecrits : [];
  mesurees.forEach((m, i) => {
    const e = parPastille[i], d = e ? ecartPerceptuel(m, e) : null;
    ecarts.push(d == null ? null : Math.round(d * 10) / 10);
    if (e && d != null && d <= SEUIL_DU_CODE_ECRIT) { hex.push(e); source.push("ecrit"); } else { hex.push(m.toUpperCase()); source.push("mesure"); }
  });
  return { hex, source, ecarts };
}

export type RolesDeLaPalette = { light: string; dark: string; primary: string; secondary: string; accent: string };
/**
 * LES RÔLES, donnés par le code : le fond est la plus claire ; le bouton est la plus saturée des autres (la couleur qui
 * porte la marque) ; le texte est la plus foncée de ce qui reste, ou l'encre de la planche si elle est trop claire pour
 * être lue (luminance au-dessus de 0,35) ; la surface est la plus claire du reste, l'accent la dernière.
 */
export function rolesDeLaPalette(hex: readonly string[], encre = "#1C2A24"): RolesDeLaPalette {
  const l = [...new Set(hex.map((h) => h.toUpperCase()))];
  while (l.length < 5) l.push(l.length % 2 ? "#FFFFFF" : encre);
  const light = [...l].sort((a, b) => luminance(b) - luminance(a))[0];
  const primary = l.filter((h) => h !== light).sort((a, b) => saturation(b) - saturation(a) || luminance(a) - luminance(b))[0];
  const reste = l.filter((h) => h !== light && h !== primary).sort((a, b) => luminance(a) - luminance(b));
  const dark0 = reste[0], reste2 = reste.slice(1).sort((a, b) => luminance(b) - luminance(a));
  return { light, dark: luminance(dark0) > 0.35 ? encre : dark0, primary, secondary: reste2[0] ?? light, accent: reste2[1] ?? dark0 };
}
/** La couleur du monochrome clair : la couleur de la palette entre clair et foncé la plus proche d'une teinte douce. */
export const monoClairDe = (hex: readonly string[]) => [...hex].filter((h) => luminance(h) > 0.4 && luminance(h) < 0.85).sort((a, b) => Math.abs(luminance(a) - 0.62) - Math.abs(luminance(b) - 0.62))[0] ?? "#A0A0A0";

// ---------------------------------------------------------------- l'assemblage en 3072 × 4608

export type BlocDeTexte = { lignes: string[] };
export type AssemblageEntree = {
  /** La planche de démonstration choisie (1536 × 2304). */
  demo: Buffer;
  /** Les cases recalées, sur la démonstration. */
  boites: ReadonlyMap<string, Boite>;
  pastilles: readonly [number, number, number][];
  /** Les images refaites et gardées, au format final ; une image absente garde l'aperçu agrandi. */
  images: ReadonlyMap<NomElement, Buffer>;
  versions: Record<VersionDuLogo, Buffer>;
  palette: { hex: string; nom: string; mots: string[] }[];
  polices: { titres: PoliceChoisie; textes: PoliceChoisie };
  signature: string[];
  titres: ReadonlyMap<string, string>;
  /** Les blocs à redessiner (null : le décor est gardé, ses textes ayant passé le contrôle). */
  blocs: ReadonlyMap<"ton" | "seo", BlocDeTexte | null>;
  encre: string;
  /** Les versions reprises de l'aperçu (`versionsDuLogo`, `depuisLApercu`) : leur tuile garde l'aperçu agrandi, comme le décor. */
  tuilesDeLApercu?: readonly VersionDuLogo[];
  /** Tous les textes du haut sont portés par le logo (son nom, sa phrase) : le haut est effacé en entier, rien n'y est ajouté. */
  hautDansLeLogo?: boolean;
  /** Les phrases de présentation des deux polices, lues sous leur nom dans le spécimen de l'aperçu (titres, textes). */
  typos?: readonly [string | null | undefined, string | null | undefined];
  /** Les lignes de mots lues sous chaque pastille de l'aperçu (`lignesDesMotsLues`), dans l'ordre des pastilles. */
  motsLus?: readonly (readonly string[] | null)[];
  /**
   * Les petites versions du logo refaites en haute définition et gardées sur la planche (`caseDuLogoEnHd`) : leur
   * tuile, déjà composée à la taille de la planche en vrai, remplace l'aperçu agrandi.
   */
  tuilesEnHd?: ReadonlyMap<VersionDuLogo, Buffer>;
};
/**
 * LA ZONE D'UN TITRE À REDESSINER, mesurée sur l'aperçu (essai réel d'Écume, 26 novembre 2026 : aux blocs 08 et 09,
 * l'ancien titre restait visible sous le nouveau, et au bloc 10 un « r » égaré traînait au bout ; la planche choisie ne
 * pose pas ses titres au pixel près de la case fixe). Partant de la case du titre : les lignes voisines qui portent de
 * l'encre (un point à plus de 50 niveaux du fond) sont prises, jusqu'à 10 pixels au-dessus et au-dessous ; puis, vers la
 * droite, les colonnes d'encre qui suivent avec un écart de 3 pixels au plus (une lettre du même mot ; l'espace avant le
 * tiret du sous-titre est plus large), jusqu'à 120 pixels. Rend la zone (taille de l'aperçu) ; elle est effacée en entier,
 * avec 2 pixels de marge, avant d'écrire.
 */
export function zoneDuTitre(data: Buffer, W: number, H: number, b: Boite, fond: string): Boite {
  const f = rgbDe(fond), encre = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) > 50; };
  const ligne = (y: number, x0: number, x1: number) => { for (let x = x0; x < x1; x++) if (encre(x, y)) return true; return false; };
  const [x0, , x1] = b;
  let y0 = b[1], y1 = b[3];
  for (let k = 0; k < 10 && y0 > 0 && ligne(y0 - 1, x0, x1); k++) y0--;
  for (let k = 0; k < 10 && y1 < H && ligne(y1, x0, x1); k++) y1++;
  const colonne = (x: number) => { for (let y = y0; y < y1; y++) if (encre(x, y)) return true; return false; };
  // L'encre réelle : de sa première colonne dans la case à sa dernière, au-delà de la case tant que les lettres se suivent.
  let debut = -1, fin = -1, vide = 0;
  for (let x = x0; x < Math.min(W, b[2] + 120); x++) {
    if (colonne(x)) { if (debut < 0) debut = x; fin = x + 1; vide = 0; } else if (x >= x1 && ++vide > 3) break;
  }
  return debut < 0 ? [x0, y0, x1, y1] : [debut, y0, fin, y1];
}
/**
 * La hauteur des lettres de l'ancien titre : les lignes de la zone où l'encre est dense (au moins 8 % de la ligne la plus
 * chargée ; un accent isolé n'en fait pas partie). Rend le haut et le bas des capitales, en pixels de l'aperçu.
 */
export function lettresDuTitre(data: Buffer, W: number, z: Boite, fond: string): { haut: number; bas: number } {
  const f = rgbDe(fond), compte: number[] = [];
  for (let y = z[1]; y < z[3]; y++) { let n = 0; for (let x = z[0]; x < z[2]; x++) { const i = (y * W + x) * 3; if (Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) > 50) n++; } compte.push(n); }
  const max = Math.max(1, ...compte), dense = compte.map((n) => n >= max * 0.08);
  // Le plus long bloc de lignes denses (les capitales).
  let best: [number, number] = [0, compte.length], deb = -1;
  for (let i = 0; i <= dense.length; i++) { if (i < dense.length && dense[i]) { if (deb < 0) deb = i; } else if (deb >= 0) { if (i - deb > best[1] - best[0] || best[1] - best[0] === compte.length) best = [deb, i]; deb = -1; } }
  return { haut: z[1] + best[0], bas: z[1] + best[1] };
}
/**
 * LE FOND DE L'APERÇU, SANS SON ENCRE (26 novembre 2026, essai réel d'Écume : le haut effacé en aplat perdait les ombres de
 * feuillage). Une zone de l'aperçu à nettoyer garde son fond : les points d'encre (à plus de `seuil` niveaux du fond, élargis
 * de 4 pixels) sont remplacés par le fond voisin (moyenne floue des seuls points de fond, rayon d'une douzaine de pixels, puis d'une quarantaine au cœur des grandes lettres) ;
 * les autres points restent ceux de l'aperçu. Rend la zone agrandie deux fois (PNG), prête à poser.
 */
/**
 * UN POINT D'ENCRE sur le fond d'une case de l'aperçu : loin du fond (plus de `seuil` niveaux) ET d'une autre couleur (la
 * vivacité, écart entre le plus fort et le plus faible canal, différente de plus de 60) ou nettement plus foncé ou plus
 * clair (plus de 120 niveaux de luminosité). Une ombre douce de feuillage, de la même couleur que le fond en plus sombre,
 * n'est pas de l'encre : elle reste.
 */
export function estEncre(r: number, g: number, b: number, f: readonly number[], seuil: number): boolean {
  if (Math.max(Math.abs(r - f[0]), Math.abs(g - f[1]), Math.abs(b - f[2])) <= seuil) return false;
  const viv = Math.max(r, g, b) - Math.min(r, g, b), vivF = Math.max(f[0], f[1], f[2]) - Math.min(f[0], f[1], f[2]);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b, lumF = 0.299 * f[0] + 0.587 * f[1] + 0.114 * f[2];
  return Math.abs(viv - vivF) > 60 || Math.abs(lum - lumF) > 120;
}
export async function fondSansEncre(data: Buffer, W: number, b: Boite, fond: string, seuil = 40): Promise<Buffer> {
  const w = b[2] - b[0], h = b[3] - b[1], f = rgbDe(fond), n = w * h;
  const px = Buffer.alloc(n * 3), encre = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((b[1] + y) * W + b[0] + x) * 3, j = y * w + x;
    px[j * 3] = data[i]; px[j * 3 + 1] = data[i + 1]; px[j * 3 + 2] = data[i + 2];
    encre[j] = estEncre(data[i], data[i + 1], data[i + 2], f, seuil) ? 1 : 0;
  }
  const masque = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (encre[y * w + x]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) masque[yy * w + xx] = 1; }
  const connu = Buffer.alloc(n * 3), poids = Buffer.alloc(n * 3);
  for (let j = 0; j < n; j++) if (!masque[j]) { connu[j * 3] = px[j * 3]; connu[j * 3 + 1] = px[j * 3 + 1]; connu[j * 3 + 2] = px[j * 3 + 2]; poids.fill(255, j * 3, j * 3 + 3); }
  const flou = async (buf: Buffer, sigma: number) => { const r = await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).blur(sigma).raw().toBuffer({ resolveWithObject: true }); if (r.info.channels !== 3) throw new Error("flou : 3 canaux attendus"); return r.data; };
  // Deux rayons : le proche (une douzaine de pixels), puis le large (une quarantaine) au cœur des grandes lettres.
  const A = await flou(connu, 12), K = await flou(poids, 12), A2 = await flou(connu, 40), K2 = await flou(poids, 40);
  const out = Buffer.alloc(n * 3);
  for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) out[j * 3 + k] = !masque[j] ? px[j * 3 + k] : K[j * 3] > 24 ? Math.min(255, Math.round((A[j * 3 + k] * 255) / K[j * 3])) : K2[j * 3] > 2 ? Math.min(255, Math.round((A2[j * 3 + k] * 255) / K2[j * 3])) : f[k];
  return sharp(out, { raw: { width: w, height: h, channels: 3 } }).resize(w * S, h * S, { kernel: "lanczos3" }).png().toBuffer();
}
/** Pose le fond de l'aperçu sans son encre sur une zone de la planche en vrai. */
async function nettoyer(x: SKRSContext2D, data: Buffer, W: number, b: Boite, fond: string, seuil?: number) {
  const z: Boite = [Math.max(0, Math.round(b[0])), Math.max(0, Math.round(b[1])), Math.min(W, Math.round(b[2])), Math.round(b[3])];
  if (z[2] - z[0] < 2 || z[3] - z[1] < 2) return;
  x.drawImage(await img(await fondSansEncre(data, W, z, fond, seuil)), z[0] * S, z[1] * S, (z[2] - z[0]) * S, (z[3] - z[1]) * S);
}
/** La boîte de l'encre d'une case de l'aperçu (un point à plus de 60 niveaux de son fond) ; null si presque rien. */
function boiteDEncreDeLApercu(data: Buffer, W: number, b: Boite, fond: string): Boite | null {
  const f = rgbDe(fond);
  let a = b[2], c = b[3], d = -1, e = -1;
  for (let y = b[1]; y < b[3]; y++) for (let x = b[0]; x < b[2]; x++) {
    const i = (y * W + x) * 3;
    if (estEncre(data[i], data[i + 1], data[i + 2], f, 60)) { if (x < a) a = x; if (y < c) c = y; if (x > d) d = x; if (y > e) e = y; }
  }
  return d < 0 ? null : [a, c, d + 1, e + 1];
}
/** La boîte du dessin d'une tuile de l'aperçu, pâle compris : un point à plus de `seuil` niveaux du fond, sur un canal. */
export function boiteDuDessin(data: Buffer, W: number, b: Boite, fond: string, seuil = 24): Boite | null {
  const f = rgbDe(fond);
  let a = b[2], c = b[3], d = -1, e = -1;
  for (let y = b[1]; y < b[3]; y++) for (let x = b[0]; x < b[2]; x++) {
    const i = (y * W + x) * 3;
    if (Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) > seuil) { if (x < a) a = x; if (y < c) c = y; if (x > d) d = x; if (y > e) e = y; }
  }
  return d < 0 ? null : [a, c, d + 1, e + 1];
}
/**
 * LA LÉGENDE D'UNE CASE, sous la rangée du bloc 01 : dans la zone, les colonnes qui portent de l'encre forment des mots ;
 * deux groupes séparés par plus de 8 colonnes vides sont deux légendes. Rend la boîte du groupe le plus proche du milieu de
 * la case (jamais la fin de la légende voisine), ou null.
 */
export function legendeDeLaCase(data: Buffer, W: number, zone: Boite, fond: string, milieu: number): Boite | null {
  const f = rgbDe(fond), groupes: [number, number][] = [];
  let debut = -1, fin = -1;
  for (let x = zone[0]; x < zone[2]; x++) {
    let encre = false;
    for (let y = zone[1]; y < zone[3] && !encre; y++) { const i = (y * W + x) * 3; encre = estEncre(data[i], data[i + 1], data[i + 2], f, 60); }
    if (!encre) continue;
    if (debut >= 0 && x - fin > 8) { groupes.push([debut, fin + 1]); debut = -1; }
    if (debut < 0) debut = x;
    fin = x;
  }
  if (debut >= 0) groupes.push([debut, fin + 1]);
  if (!groupes.length) return null;
  const loin = (g: [number, number]) => (milieu < g[0] ? g[0] - milieu : milieu > g[1] ? milieu - g[1] : 0);
  const g = groupes.reduce((m, x) => (loin(x) < loin(m) ? x : m));
  return boiteDEncreDeLApercu(data, W, [g[0], zone[1], g[1], zone[3]], fond);
}
/**
 * LES ENCRES DU HAUT, colonne par colonne (27 novembre 2026, essai réel de Mouture : sous le logo de la planche en vrai
 * restaient des débris du titre voisin, « D », « à », et le logo était déplacé ; l'aperçu pose le début de son titre dans
 * la case du haut). Les colonnes qui portent de l'encre (`estEncre` à 60 niveaux) sont groupées en blocs séparés par plus
 * de 6 colonnes vides. Le logo est le bloc le plus grand (surface de sa boîte) ; un trait fin du décor (au plus 4 colonnes,
 * sur au moins 40 % de la hauteur, comme le filet qui sépare le logo du titre) est gardé tel quel ; les autres blocs sont
 * des débris, effacés. Rend les boîtes (taille de l'aperçu).
 */
export function encresDuHaut(data: Buffer, W: number, b: Boite, fond: string): { logo: Boite | null; traits: Boite[]; debris: Boite[] } {
  const f = rgbDe(fond), w = b[2] - b[0], haut = new Array<number>(w).fill(-1), bas = new Array<number>(w).fill(-1);
  for (let x = 0; x < w; x++) for (let y = b[1]; y < b[3]; y++) {
    const i = (y * W + b[0] + x) * 3;
    if (estEncre(data[i], data[i + 1], data[i + 2], f, 60)) { if (haut[x] < 0) haut[x] = y; bas[x] = y + 1; }
  }
  const blocs: Boite[] = [];
  let debut = -1, fin = -1;
  const clore = () => { if (debut < 0) return; let y0 = b[3], y1 = b[1]; for (let x = debut; x < fin; x++) if (haut[x] >= 0) { y0 = Math.min(y0, haut[x]); y1 = Math.max(y1, bas[x]); } blocs.push([b[0] + debut, y0, b[0] + fin, y1]); debut = -1; };
  for (let x = 0; x < w; x++) {
    if (haut[x] >= 0) { if (debut < 0) debut = x; fin = x + 1; }
    else if (debut >= 0 && x - fin > 6) clore();
  }
  clore();
  if (!blocs.length) return { logo: null, traits: [], debris: [] };
  const aire = (c: Boite) => (c[2] - c[0]) * (c[3] - c[1]);
  const logo = blocs.reduce((m, c) => (aire(c) > aire(m) ? c : m));
  const trait = (c: Boite) => c[2] - c[0] <= 4 && c[3] - c[1] >= (b[3] - b[1]) * 0.4;
  const autres = blocs.filter((c) => c !== logo);
  return { logo, traits: autres.filter(trait), debris: autres.filter((c) => !trait(c)) };
}
const S = ECHELLE;
const X = (b: Boite): Boite => [b[0] * S, b[1] * S, b[2] * S, b[3] * S];
/** La couleur médiane du pourtour intérieur d'une case : le fond de son panneau. */
export function fondDe(data: Buffer, W: number, b: Boite): string {
  const c: number[][] = [[], [], []], add = (x: number, y: number) => { const i = (y * W + x) * 3; c[0].push(data[i]); c[1].push(data[i + 1]); c[2].push(data[i + 2]); };
  for (let x = b[0] + 2; x < b[2] - 2; x += 2) { add(x, b[1] + 2); add(x, b[3] - 3); }
  for (let y = b[1] + 2; y < b[3] - 2; y += 2) { add(b[0] + 2, y); add(b[2] - 3, y); }
  return hexDe(c.map(mediane));
}
/** La marge la plus petite d'une version du logo dans sa tuile (part de chaque côté). */
export const MARGE_MIN_DE_TUILE = 0.05;
/**
 * La place d'une version du logo dans sa tuile : réduite si besoin, jamais agrandie au-delà de la tuile, jamais déformée
 * (même rapport des côtés), jamais coupée ; elle tient entière dans la tuile moins sa marge (au moins MARGE_MIN_DE_TUILE),
 * en pixels entiers, pour qu'aucun bord adouci ne déborde.
 */
export function poseDansLaTuile(w: number, h: number, b: Boite, marge = MARGE_MIN_DE_TUILE): { x: number; y: number; w: number; h: number; interieur: Boite } {
  const W = b[2] - b[0], H = b[3] - b[1], m = Math.max(marge, MARGE_MIN_DE_TUILE);
  const ix0 = Math.ceil(b[0] + W * m), iy0 = Math.ceil(b[1] + H * m), ix1 = Math.floor(b[2] - W * m), iy1 = Math.floor(b[3] - H * m);
  const k = Math.min((ix1 - ix0) / w, (iy1 - iy0) / h);
  const pw = Math.max(1, Math.floor(w * k)), ph = Math.max(1, Math.floor(h * k));
  return { x: ix0 + Math.floor((ix1 - ix0 - pw) / 2), y: iy0 + Math.floor((iy1 - iy0 - ph) / 2), w: pw, h: ph, interieur: [ix0, iy0, ix1, iy1] };
}
async function poserDansLaTuile(x: SKRSContext2D, png: Buffer, b: Boite, marge: number) {
  const i = await img(png), r = poseDansLaTuile(i.width, i.height, b, marge);
  x.save(); x.beginPath(); x.rect(r.interieur[0], r.interieur[1], r.interieur[2] - r.interieur[0], r.interieur[3] - r.interieur[1]); x.clip();
  dessiner(x, i, r.x, r.y, r.w, r.h); x.restore();
}
/**
 * La place d'une version dans une case refaite, à la taille de son dessin sur l'aperçu (`dessin`, dans la tuile `source`) :
 * contenue dans la boîte du dessin, jamais déformée ; centrée dans la nouvelle case `cible` (aperçu, à l'échelle 1), au même
 * milieu vertical que sur l'aperçu ; jamais au-delà de la case moins MARGE_MIN_DE_TUILE.
 */
export function poseCommeLApercu(w: number, h: number, cible: Boite, source: Boite, dessin: Boite): { x: number; y: number; w: number; h: number } {
  const W = cible[2] - cible[0], H = cible[3] - cible[1];
  const dw = Math.min(dessin[2] - dessin[0], W * (1 - 2 * MARGE_MIN_DE_TUILE)), dh = Math.min(dessin[3] - dessin[1], H * (1 - 2 * MARGE_MIN_DE_TUILE));
  const k = Math.min(dw / w, dh / h), pw = w * k, ph = h * k;
  const my = cible[1] + ((dessin[1] + dessin[3]) / 2 - source[1]);
  const y = Math.min(Math.max(my - ph / 2, cible[1] + H * MARGE_MIN_DE_TUILE), cible[3] - H * MARGE_MIN_DE_TUILE - ph);
  return { x: cible[0] + (W - pw) / 2, y, w: pw, h: ph };
}
/**
 * La boîte de ce qui se voit d'une version (fond retiré) : les colonnes et les lignes dont au moins 2 % des points sont
 * opaques (alpha de 128 ou plus) ; un reste de fond presque transparent ou un point isolé n'en élargit jamais la boîte.
 */
export async function boiteVisible(png: Buffer): Promise<Boite | null> {
  const r = await rgba(png), cols = new Array<number>(r.w).fill(0), rows = new Array<number>(r.h).fill(0);
  for (let y = 0; y < r.h; y++) for (let xx = 0; xx < r.w; xx++) if (r.data[(y * r.w + xx) * 4 + 3] >= 128) { cols[xx]++; rows[y]++; }
  const xs = cols.flatMap((n, i) => (n >= Math.max(1, r.h * 0.02) ? [i] : [])), ys = rows.flatMap((n, i) => (n >= Math.max(1, r.w * 0.02) ? [i] : []));
  return xs.length && ys.length ? [xs[0], ys[0], xs.at(-1)! + 1, ys.at(-1)! + 1] : null;
}
async function poserCommeLApercu(x: SKRSContext2D, png: Buffer, cible: Boite, source: Boite, dessin: Boite) {
  const i = await img(png), v = (await boiteVisible(png)) ?? [0, 0, i.width, i.height];
  // Ce qui se voit de la version prend la place du dessin de l'aperçu ; ses bords transparents débordent sans rien montrer.
  const p = poseCommeLApercu(v[2] - v[0], v[3] - v[1], cible, source, dessin), k = p.w / (v[2] - v[0]);
  dessiner(x, i, Math.round((p.x - v[0] * k) * S), Math.round((p.y - v[1] * k) * S), Math.round(i.width * k * S), Math.round(i.height * k * S));
}
/**
 * Le dessin d'une tuile est-il sa carte elle-même (un aplat qui remplit la tuile, comme l'inversé sur fond sombre) ? Oui
 * quand il couvre au moins 90 % de la tuile dans les deux sens et que le pourtour intérieur de sa boîte est d'une seule
 * couleur, loin du fond de la tuile. Rend sa couleur, le rayon de ses coins (aperçu, échelle 1) et la boîte de ce qu'il
 * porte (mesurée sur l'aplat) ; null sinon.
 */
export function carteDuDessin(data: Buffer, W: number, tuile: Boite, dessin: Boite): { couleur: string; rayon: number; dessin: Boite | null } | null {
  const tw = tuile[2] - tuile[0], th = tuile[3] - tuile[1], dw = dessin[2] - dessin[0], dh = dessin[3] - dessin[1];
  if (dw < tw * 0.9 || dh < th * 0.9) return null;
  const interieur: Boite = [dessin[0] + 6, dessin[1] + 6, dessin[2] - 6, dessin[3] - 6];
  const couleur = fondDe(data, W, interieur), c = rgbDe(couleur);
  // Le pourtour intérieur est-il uni ? Au moins 90 % de ses points à 24 niveaux au plus de sa couleur.
  let n = 0, p = 0;
  const point = (px: number, py: number) => { const i = (py * W + px) * 3; n++; if (Math.max(Math.abs(data[i] - c[0]), Math.abs(data[i + 1] - c[1]), Math.abs(data[i + 2] - c[2])) <= 24) p++; };
  for (let px = interieur[0] + 2; px < interieur[2] - 2; px += 2) { point(px, interieur[1] + 2); point(px, interieur[3] - 3); }
  for (let py = interieur[1] + 2; py < interieur[3] - 2; py += 2) { point(interieur[0] + 2, py); point(interieur[2] - 3, py); }
  if (!n || p / n < 0.9 || Math.abs(luminance(couleur) - luminance(fondDe(data, W, tuile))) < 0.25) return null;
  // Le rayon des coins : la diagonale du coin haut gauche jusqu'au premier point de l'aplat.
  let r = 0;
  for (let k = 0; k < Math.min(dw, dh) / 2; k++) { const i = ((dessin[1] + k) * W + dessin[0] + k) * 3; if (Math.max(Math.abs(data[i] - c[0]), Math.abs(data[i + 1] - c[1]), Math.abs(data[i + 2] - c[2])) <= 24) { r = Math.round(k / (1 - Math.SQRT1_2)); break; } }
  return { couleur, rayon: Math.min(r, Math.min(dw, dh) / 2), dessin: boiteDuDessin(data, W, interieur, couleur, 40) };
}
/** Une version posée seule dans sa tuile, sur fond transparent (canevas de la tuile et d'un pourtour) : pour les contrôles. */
export async function rendreDansLaTuile(png: Buffer, tuile: Boite, marge: number, pourtour = 16): Promise<{ png: Buffer; interieur: Boite }> {
  const b: Boite = [pourtour, pourtour, pourtour + tuile[2] - tuile[0], pourtour + tuile[3] - tuile[1]];
  const c = createCanvas(b[2] + pourtour, b[3] + pourtour), x = c.getContext("2d");
  await poserDansLaTuile(x, png, b, marge);
  return { png: await c.encode("png"), interieur: poseDansLaTuile(1, 1, b, marge).interieur };
}
async function poser(x: SKRSContext2D, png: Buffer, b: Boite, marge = 0) {
  const i = await img(png), W = b[2] - b[0], H = b[3] - b[1], k = Math.min((W * (1 - 2 * marge)) / i.width, (H * (1 - 2 * marge)) / i.height);
  dessiner(x, i, b[0] + (W - i.width * k) / 2, b[1] + (H - i.height * k) / 2, i.width * k, i.height * k);
}
/** La part de la largeur du bandeau entier fondue de chaque côté ; les bandes nettoyées passent sous ce fondu. */
export const FONDU_DU_BANDEAU = 0.04;
/** Pose une image entière (contenue, centrée), ses bords gauche et droit fondus sur `part` de sa largeur. */
async function poserFondu(x: SKRSContext2D, png: Buffer, b: Boite, part: number) {
  const i = await img(png), W = b[2] - b[0], H = b[3] - b[1], k = Math.min(W / i.width, H / i.height), w = Math.round(i.width * k), h = Math.round(i.height * k);
  const c = createCanvas(w, h), cx = c.getContext("2d");
  cx.drawImage(i, 0, 0, w, h);
  if (w < W - 2) {
    const g = cx.createLinearGradient(0, 0, w, 0), p = Math.max(0.001, Math.min(0.45, part));
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(p, "rgba(0,0,0,1)"); g.addColorStop(1 - p, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
    cx.globalCompositeOperation = "destination-in"; cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  }
  x.drawImage(c, b[0] + Math.round((W - w) / 2), b[1] + Math.round((H - h) / 2));
}
async function couvrir(x: SKRSContext2D, png: Buffer, b: Boite, rayon = 14 * S) {
  const i = await img(png), W = b[2] - b[0], H = b[3] - b[1], k = Math.max(W / i.width, H / i.height), sw = W / k, sh = H / k;
  x.save(); arrondi(x, b[0], b[1], W, H, rayon); x.clip();
  x.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, b[0], b[1], W, H); x.restore();
}
/** La part coupée de chaque côté quand une image de w × h couvre une case de W × H (sans être déformée). */
export const coupeDuPleinCadre = (w: number, h: number, W: number, H: number) => { const k = Math.max(W / w, H / h); return Math.max(1 - W / k / w, 1 - H / k / h) / 2; };
/** Le bandeau d'ouverture n'est posé en plein cadre que s'il n'y perd pas plus de 1,5 % de chaque côté. */
export const COUPE_MAX_DU_BANDEAU = 0.015;
/** Les mots d'une couleur, séparés par des virgules, renvoyés à la ligne pour tenir dans la largeur donnée (trois lignes au plus). */
export function lignesDesMots(x: SKRSContext2D, mots: readonly string[], f: string, largeur: number): string[] {
  x.font = f;
  const out: string[] = [];
  for (const [i, m] of mots.map((w) => w.trim()).filter(Boolean).entries()) {
    const suite = i < mots.length - 1 ? `${m},` : m, cur = out.at(-1);
    if (cur != null && x.measureText(`${cur} ${suite}`).width <= largeur) out[out.length - 1] = `${cur} ${suite}`; else out.push(suite);
  }
  return out.slice(0, 3).map((l, i, a) => (i === a.length - 1 ? l.replace(/,$/, "") : l));
}
function texte(x: SKRSContext2D, t: string, px: number, py: number, f: string, couleur: string, align: CanvasTextAlign = "left", maxW?: number) {
  x.font = f; x.fillStyle = couleur; x.textAlign = align; x.textBaseline = "middle";
  if (maxW) x.fillText(t, px, py, maxW); else x.fillText(t, px, py);
}

/**
 * LE SPÉCIMEN DU BLOC 03 MESURÉ SUR L'APERÇU (essai réel d'Écume, 26 novembre 2026 ; constat du chef d'orchestre : « Le
 * spécimen du bloc 03 est trop pâle. Sacramento est presque illisible, et les lignes sous Poppins sont plus pâles et plus
 * petites que sur l'aperçu. Le spécimen doit avoir la couleur, la taille et le contraste de l'aperçu. »). Chaque colonne
 * de la case (la police des titres à gauche du filet, à 51,9 % de la largeur ; celle des textes à droite) est lue ligne à
 * ligne : un point d'encre est à plus de 60 niveaux du fond ; une ligne d'encre en porte au moins 2 ; les bandes séparées
 * de plus de 2 lignes vides sont des lignes de texte. Il en faut exactement cinq (le nom, sa phrase, les capitales, les
 * minuscules, les chiffres), sinon la colonne n'est pas lue (null) et garde la mise en page d'avant. Pour chaque ligne : sa
 * place (haut, bas, gauche, en pixels de l'aperçu), son encre (la médiane des 10 % de points les plus foncés : la couleur
 * pleine des lettres, pas leur bord adouci) et son épaisseur de trait (deux fois l'aire de l'encre sur son pourtour).
 */
export type LigneDuSpecimen = { haut: number; bas: number; gauche: number; couleur: string; epaisseur: number };
export const SEUIL_D_ENCRE_DU_SPECIMEN = 60;
/**
 * L'épaisseur moyenne d'un trait, en pixels : `part(x, y)` dit combien un point est couvert d'encre (0 le fond, 1 l'encre
 * pleine). L'aire est la somme des parts (un bord adouci compte pour sa part) ; le pourtour est le nombre de côtés entre un
 * point d'encre (part d'au moins 0,35) et un point qui n'en est pas ; un trait de longueur L et d'épaisseur e a une aire de
 * e × L et un pourtour de 2 × L : l'épaisseur vaut deux fois l'aire sur le pourtour (un filet d'un pixel vaut 1).
 */
export function epaisseurDuTrait(part: (x: number, y: number) => number, x0: number, y0: number, x1: number, y1: number): number {
  let aire = 0, bord = 0;
  const dedans = (x: number, y: number) => x >= x0 && y >= y0 && x < x1 && y < y1 && part(x, y) >= 0.35;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const p = part(x, y);
    if (p >= 0.1) aire += Math.min(1, p);
    if (p < 0.35) continue;
    for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) if (!dedans(u, v)) bord++;
  }
  return bord ? (2 * aire) / bord : 0;
}
/**
 * LES LIGNES DE TEXTE D'UNE COLONNE DE L'APERÇU (commun au spécimen et aux textes sous la palette) : un point d'encre est
 * à plus de SEUIL_D_ENCRE_DU_SPECIMEN niveaux du fond ; une ligne d'encre en porte au moins 2 ; les bandes séparées de plus
 * de 2 lignes vides sont des lignes de texte ; un grain isolé (une bande de moins de 3 lignes) n'en est pas une. Pour
 * chaque ligne : sa place (haut, bas, gauche, droite), son encre (la médiane des 10 % de points les plus foncés) et son
 * épaisseur de trait.
 */
export function lignesDUneColonne(data: Buffer, W: number, fond: string, a: number, z: number, y0: number, y1: number): (LigneDuSpecimen & { droite: number; plein: string })[] {
  const f = rgbDe(fond), ecart = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])); };
  const encre = (x: number, y: number) => ecart(x, y) > SEUIL_D_ENCRE_DU_SPECIMEN;
  const bandes: [number, number][] = [];
  let debut = -1, vide = 0;
  for (let y = y0; y <= y1; y++) {
    let n = 0;
    if (y < y1) for (let x = a; x < z; x++) if (encre(x, y)) n++;
    if (n >= 2) { if (debut < 0) debut = y; vide = 0; } else if (debut >= 0 && ++vide > 2) { bandes.push([debut, y - vide + 1]); debut = -1; vide = 0; }
  }
  if (debut >= 0) bandes.push([debut, y1]);
  return bandes.filter(([h, d]) => d - h >= 3).map(([haut, bas]) => {
    const pts: [number, number, number, number][] = [];
    let gauche = z, droite = a;
    for (let y = haut; y < bas; y++) for (let x = a; x < z; x++) if (encre(x, y)) { const i = (y * W + x) * 3; pts.push([data[i], data[i + 1], data[i + 2], 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]]); if (x < gauche) gauche = x; if (x + 1 > droite) droite = x + 1; }
    pts.sort((p, q) => p[3] - q[3]);
    const fonce = pts.slice(0, Math.max(1, Math.round(pts.length * 0.1)));
    const couleur = hexDe([0, 1, 2].map((k) => mediane(fonce.map((p) => p[k])))), c = rgbDe(couleur);
    // L'encre pleine (27 novembre 2026) : la médiane des 2 % de points les plus foncés, le cœur des traits, jamais leur bord
    // adouci ; un petit texte de l'aperçu n'atteint presque jamais son encre ailleurs.
    const coeurDesTraits = pts.slice(0, Math.max(1, Math.round(pts.length * PART_DE_L_ENCRE_PLEINE)));
    const pleinHex = hexDe([0, 1, 2].map((k) => mediane(coeurDesTraits.map((p) => p[k]))));
    const plein = Math.max(1, Math.abs(c[0] - f[0]), Math.abs(c[1] - f[1]), Math.abs(c[2] - f[2]));
    return { haut, bas, gauche, droite, couleur, plein: pleinHex, epaisseur: epaisseurDuTrait((u, v) => ecart(u, v) / plein, a, haut, z, bas) };
  });
}
export function lignesDuSpecimen(data: Buffer, W: number, b: Boite, fond: string): [LigneDuSpecimen[] | null, LigneDuSpecimen[] | null] | null {
  const filet = Math.round(b[0] + (b[2] - b[0]) * 0.519);
  const colonne = (a: number, z: number): LigneDuSpecimen[] | null => {
    const lignes = lignesDUneColonne(data, W, fond, a, z, b[1] + 3, b[3] - 3);
    return lignes.length === 5 ? lignes.map(({ droite: _d, ...l }) => l) : null;
  };
  const g = colonne(b[0] + 4, filet - 4), d = colonne(filet + 4, b[2] - 4);
  return g || d ? [g, d] : null;
}

/**
 * LES PETITS TEXTES SOUS LES PASTILLES, MESURÉS SUR L'APERÇU (26 novembre 2026 ; constat du chef d'orchestre sur Écume :
 * « les petits textes sous les couleurs de la palette sont plus pâles que sur l'aperçu »). Avant, le code et les mots
 * étaient écrits en gris pâle fixe (#5A605C) à des tailles fixes. Maintenant, sous chaque pastille (sa colonne va jusqu'à
 * mi-chemin des pastilles voisines), le code lit les lignes de l'aperçu, comme pour le spécimen : le nom, le code de la
 * couleur, puis une à trois lignes de mots. Pour chacune : sa place (haut, bas, gauche, droite), son encre et sa hauteur.
 * Moins de trois lignes, ou plus de cinq : la colonne n'est pas lue (null) et garde la mise en page d'avant.
 */
export type LigneDeLaPalette = { haut: number; bas: number; gauche: number; droite: number; couleur: string;
  /** L'encre pleine de la ligne (le cœur de ses traits) et l'épaisseur de son trait, en pixels de l'aperçu. */
  plein?: string; epaisseur?: number };
/** La part des points d'encre les plus foncés qui donne l'encre pleine d'une ligne (le cœur des traits). */
export const PART_DE_L_ENCRE_PLEINE = 0.02;
export function lignesSousLesPastilles(data: Buffer, W: number, b: Boite, pastilles: readonly [number, number, number][], fond: string): (LigneDeLaPalette[] | null)[] {
  return pastilles.map(([cx, cy, r], i) => {
    const prec = pastilles[i - 1], suiv = pastilles[i + 1];
    const a = Math.max(b[0] + 2, Math.round(prec ? (prec[0] + cx) / 2 : cx - (suiv ? (suiv[0] - cx) / 2 : r * 1.3)));
    const z = Math.min(b[2] - 2, Math.round(suiv ? (suiv[0] + cx) / 2 : cx + (prec ? (cx - prec[0]) / 2 : r * 1.3)));
    const l = lignesDUneColonne(data, W, fond, a + 1, z - 1, Math.round(cy + r + 6), b[3] - 2);
    return l.length >= 3 && l.length <= 5 ? l.map(({ haut, bas, gauche, droite, couleur, plein, epaisseur }) => ({ haut, bas, gauche, droite, couleur, plein, epaisseur })) : null;
  });
}
/** La taille (en pixels de la planche en vrai) qui donne au texte `t` la hauteur d'encre de sa ligne mesurée. */
function tailleDeLaLigne(x: SKRSContext2D, t: string, f100: string, l: LigneDeLaPalette): number {
  x.textAlign = "left"; x.textBaseline = "alphabetic"; x.font = f100;
  const m = x.measureText(t);
  return (100 * (l.bas - l.haut) * S) / Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
}
/**
 * Une ligne sous une pastille redessinée sur sa ligne mesurée, à la taille donnée (la même pour toutes les lignes du même
 * rôle, comme sur l'aperçu : la médiane des tailles mesurées) : centrée sur le milieu mesuré, le bas de ses lettres sur le
 * bas mesuré. Trop large pour sa colonne, elle est resserrée.
 *
 * NETTE ET À L'ENCRE PLEINE (27 novembre 2026, essai réel de Mouture ; constat du chef d'orchestre sur le bloc 02 : les
 * codes et les légendes « un peu flous et pâles ») : l'encre des petites lignes (le code et les mots, `petit`) est l'encre
 * pleine de la ligne (le cœur de ses traits, `PART_DE_L_ENCRE_PLEINE`), jamais la moyenne de ses bords adoucis ; le nom,
 * en gras, atteint son encre sur l'aperçu et la garde ; la ligne est posée sur des pixels entiers (une
 * position à demi-pixel étale chaque trait sur deux pixels, plus pâles) ; jamais d'opacité réduite. Le trait garde la
 * graisse de la mise en page (l'épaisseur mesurée sur un petit texte de l'aperçu compte son flou : l'épaissir d'autant
 * le mettrait en gras, ce que l'aperçu ne montre pas).
 */
function ligneDeLaPalette(x: SKRSContext2D, t: string, f100: string, l: LigneDeLaPalette, largeur: number, taille: number, petit: boolean) {
  x.textAlign = "left"; x.textBaseline = "alphabetic"; x.globalAlpha = 1;
  const font = f100.replace(/\b100px\b/, `${(Math.round(taille * 10) / 10).toString()}px`);
  x.font = font;
  const mm = x.measureText(t), w = mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight, k = w > largeur ? largeur / w : 1;
  const milieu = ((l.gauche + l.droite) / 2) * S, encre = petit ? l.plein ?? l.couleur : l.couleur;
  const px = Math.round(milieu - (w * k) / 2 + mm.actualBoundingBoxLeft * k), py = Math.round(l.bas * S - mm.actualBoundingBoxDescent);
  ecrireLaLigne(x, t, font, px, py, encre, k < 1 ? mm.width * k : undefined);
}
/** Une ligne écrite d'une seule encre, opaque. */
function ecrireLaLigne(x: SKRSContext2D, t: string, font: string, px: number, py: number, encre: string, maxW: number | undefined) {
  x.font = font; x.fillStyle = encre; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.globalAlpha = 1;
  if (maxW) x.fillText(t, px, py, maxW); else x.fillText(t, px, py);
}
/**
 * Les mots d'une couleur répartis sur `n` lignes, comme sur l'aperçu : les lignes lues à l'inventaire quand elles sont
 * `n` ; sinon renvoyés à la ligne par la largeur, et, si cela ne donne pas `n` lignes, répartis à parts égales.
 */
export function motsSurNLignes(mots: readonly string[], n: number, lues?: readonly string[] | null, aLaLargeur?: readonly string[]): string[] {
  if (lues && lues.length === n) return [...lues];
  if (aLaLargeur && aLaLargeur.length === n) return [...aLaLargeur];
  const m = mots.map((w) => w.trim()).filter(Boolean), out: string[] = [];
  for (let i = 0; i < n; i++) {
    const part = m.slice(Math.round((i * m.length) / n), Math.round(((i + 1) * m.length) / n));
    if (part.length) out.push(part.join(", ") + (i < n - 1 ? "," : ""));
  }
  return out;
}
/** L'épaisseur ajoutée au trait au plus, en part de la hauteur de la ligne (une écriture fine épaissie, jamais en pâté). */
export const EPAISSISSEMENT_MAX = 0.08;
/** La place d'une ligne du spécimen à une police : la taille donne la hauteur voulue, le contour déborde de sa moitié. */
type PoseDeLigne = { font: string; px: number; py: number; ajout: number };
function poseDeLigne(x: SKRSContext2D, t: string, aLaTaille: (h: number) => string, gauche: number, haut: number, H: number, ajout: number): PoseDeLigne {
  // Le contour déborde de la moitié de son épaisseur de chaque côté : les lettres sont réduites d'autant, la hauteur totale
  // reste celle de l'aperçu.
  const epais = ajout > 0.3, font = aLaTaille(epais ? H - ajout : H);
  x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.font = font;
  const mm = x.measureText(t), d = epais ? ajout / 2 : 0;
  return { font, px: gauche + mm.actualBoundingBoxLeft + d, py: haut + mm.actualBoundingBoxAscent + d, ajout: epais ? ajout : 0 };
}
function dessinerLigne(x: SKRSContext2D, t: string, p: PoseDeLigne, couleur: string, largeur: number) {
  x.font = p.font; x.fillStyle = couleur; x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.fillText(t, p.px, p.py, largeur);
  if (p.ajout) { x.strokeStyle = couleur; x.lineWidth = p.ajout; x.lineJoin = "round"; x.strokeText(t, p.px, p.py, largeur); }
}
/**
 * Une ligne du spécimen redessinée sur sa ligne mesurée : la taille donne aux lettres la hauteur de l'aperçu (de l'encre la
 * plus haute à la plus basse de ce texte-là), posée au même haut et au même bord gauche, dans l'encre mesurée. Quand son
 * trait rendu à sa taille finale est plus fin que celui de l'aperçu agrandi deux fois (une écriture manuscrite déliée devient
 * presque invisible), il est épaissi d'un contour de la même encre, du manque (mesuré sur la ligne rendue à part, en noir sur
 * blanc, trois fois de suite pour tenir compte du contour), sans dépasser EPAISSISSEMENT_MAX de la hauteur. Trop large
 * pour sa colonne, elle est resserrée, jamais rapetissée.
 */
function ligneDuSpecimen(x: SKRSContext2D, t: string, f100: string, l: LigneDuSpecimen, limite: number) {
  // Les mesures dépendent de l'alignement du contexte (la palette écrit centré, au milieu) : toujours à gauche, sur la ligne de base.
  x.textAlign = "left"; x.textBaseline = "alphabetic"; x.font = f100;
  const m = x.measureText(t), h100 = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  const H = (l.bas - l.haut) * S, largeur = Math.max(8, (limite - l.gauche) * S), voulu = l.epaisseur * S;
  const aLaTaille = (h: number) => f100.replace(/\b100px\b/, `${(Math.round(((100 * h) / h100) * 10) / 10).toString()}px`);
  // Le trait rendu, mesuré à part : la ligne seule, en noir sur blanc, avec son contour.
  const trait = (ajout: number) => {
    const p = poseDeLigne(x, t, aLaTaille, 4, 4, H, ajout), w = Math.ceil(largeur + 8), hh = Math.ceil(H + 8), c = createCanvas(w, hh), cx = c.getContext("2d");
    cx.fillStyle = "#FFFFFF"; cx.fillRect(0, 0, w, hh); dessinerLigne(cx, t, p, "#000000", largeur);
    const px = cx.getImageData(0, 0, w, hh).data;
    return epaisseurDuTrait((a, b) => (255 - px[(b * w + a) * 4]) / 255, 0, 0, w, hh);
  };
  let ajout = 0;
  for (let k = 0; k < 3; k++) {
    const manque = voulu - trait(ajout);
    if (manque <= 0.15) break;
    ajout = Math.min(H * EPAISSISSEMENT_MAX, ajout + manque);
  }
  dessinerLigne(x, t, poseDeLigne(x, t, aLaTaille, l.gauche * S, l.haut * S, H, ajout), l.couleur, largeur);
}

/**
 * L'ASSEMBLAGE (assembler-planche.py) : la démonstration agrandie deux fois sert de décor ; le haut (logo et signature),
 * les huit versions du logo, la palette mesurée et les typographies sont posés par le code ; les images refaites sont
 * posées dans leurs cases (photos en plein cadre, écrans et publications ENTIERS, à leurs proportions) ; les titres et les
 * blocs à redessiner le sont avec les textes de l'inventaire. Rend la planche en vrai, 3072 × 4608.
 */
/**
 * LA RANGÉE DU BLOC 01 (27 novembre 2026, ni logo compact ni logo empilé ; « les cases libérées ne laissent pas de vide ») :
 * pour chacune des huit versions, sa case sur l'aperçu (`source`) et sa case sur la planche en vrai (`cible`). Une planche à
 * huit cases garde les siennes. Une planche d'avant, à dix cases (celles du logo empilé et du logo compact y sont), répartit
 * les huit cases gardées sur toute la rangée : les écarts de l'aperçu entre deux cases voisines sont gardés (celui qui
 * remplace une case retirée prend l'écart le plus courant de la rangée), et chaque case grandit en proportion de sa largeur.
 * `voisines` : les cases de l'aperçu de part et d'autre (pour les marges d'une tuile reprise telle quelle).
 */
export function rangeeDuBloc01(boites: ReadonlyMap<string, Boite>): { refaite: boolean; lignes: { version: VersionDuLogo; source: Boite; cible: Boite; voisines: [Boite | undefined, Boite | undefined] }[] } {
  const num = (v: VersionDuLogo) => Number(TUILE_DE_LA_VERSION[v].slice(5));
  const gardees = VERSIONS_DU_LOGO.flatMap((v) => { const b = boites.get(TUILE_DE_LA_VERSION[v]); return b ? [{ version: v, source: b, n: num(v) }] : []; });
  const refaite = TUILES_RETIREES.some((t) => boites.has(t)) && gardees.length > 1;
  const toutes = Array.from({ length: 10 }, (_, i) => boites.get(`logo-${i + 1}`)).filter((b): b is Boite => !!b).sort((a, b) => a[0] - b[0]);
  let cibles = gardees.map((g) => g.source);
  if (refaite) {
    const ecarts = toutes.slice(1).map((b, i) => b[0] - toutes[i][2]).sort((a, b) => a - b), courant = ecarts[ecarts.length >> 1] ?? 5;
    const x0 = toutes[0][0], x1 = toutes.at(-1)![2];
    const gaps = gardees.slice(1).map((g, i) => (g.n === gardees[i].n + 1 ? g.source[0] - gardees[i].source[2] : courant));
    const largeurs = gardees.map((g) => g.source[2] - g.source[0]), place = x1 - x0 - gaps.reduce((a, b) => a + b, 0), total = largeurs.reduce((a, b) => a + b, 0);
    let x = x0;
    cibles = gardees.map((g, i) => { const w = i === gardees.length - 1 ? x1 - x : Math.round((largeurs[i] * place) / total); const c: Boite = [x, g.source[1], x + w, g.source[3]]; x += w + (gaps[i] ?? 0); return c; });
  }
  const lignes = gardees.map((g, i) => {
    const av = boites.get(`logo-${g.n - 1}`), ap = boites.get(`logo-${g.n + 1}`);
    return { version: g.version, source: g.source, cible: cibles[i], voisines: [av, ap] as [Boite | undefined, Boite | undefined] };
  });
  return { refaite, lignes };
}
/** La bande des légendes sous la rangée du bloc 01 : du bas des cases à 40 pixels plus bas, sans toucher le titre du bloc 02. */
export function bandeDesLegendes(boites: ReadonlyMap<string, Boite>): Boite | null {
  const tuiles = [...boites.entries()].filter(([n]) => /^logo-\d+$/.test(n)).map(([, t]) => t);
  if (!tuiles.length) return null;
  const bas = Math.max(...tuiles.map((t) => t[3])), titre = boites.get("titre-02");
  const fin = Math.min(bas + 40, titre ? titre[1] - 6 : bas + 40);
  return fin - bas > 8 ? [Math.max(0, Math.min(...tuiles.map((t) => t[0])) - 8), bas + 1, Math.min(TAILLE_DEMO.w, Math.max(...tuiles.map((t) => t[2])) + 8), fin] : null;
}
/**
 * LE PANNEAU CLAIR AU DÉBUT D'UN BANDEAU (27 novembre 2026, essai réel de Havane, point 8) : sur une image (`data`, RVB, de
 * largeur `W`), dans la boîte `b`, les colonnes du bord gauche dont au moins 75 % des points sont à 24 niveaux au plus de
 * `fond` (la couleur de la page) ; le panneau s'arrête à la première suite de 4 colonnes qui n'en ont plus la moitié. Rend
 * sa largeur, ou 0 quand il n'y en a pas de net (moins de 2 % de la largeur, ou plus de 40 %), ou que le fond est foncé.
 */
export function largeurDuPanneauClair(data: Buffer, W: number, b: Boite, fond: string): number {
  const f = rgbDe(fond);
  if (luminance(fond) < 0.55) return 0;
  const w = b[2] - b[0], part = (x: number) => { let n = 0, p = 0; for (let y = b[1]; y < b[3]; y += 2) { n++; const i = (y * W + x) * 3; if (Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) <= 24) p++; } return n ? p / n : 0; };
  let fin = 0, sous = 0;
  for (let x = b[0]; x < b[2]; x++) {
    const q = part(x);
    if (q >= 0.75) { fin = x - b[0] + 1; sous = 0; continue; }
    if (q < 0.5 && ++sous >= 4) break;
  }
  return fin >= w * 0.02 && fin <= w * 0.4 ? fin : 0;
}
/** L'image refaite du bandeau sans son panneau clair du bord gauche (la couleur de ses premières colonnes), sinon telle quelle. */
export async function sansPanneauClair(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const c: number[][] = [[], [], []];
  for (let y = 0; y < info.height; y += 2) for (let x = 0; x < 3; x++) { const i = (y * info.width + x) * 3; for (let k = 0; k < 3; k++) c[k].push(data[i + k]); }
  const l = largeurDuPanneauClair(data, info.width, [0, 0, info.width, info.height], hexDe(c.map(mediane)));
  return l ? sharp(png).extract({ left: l, top: 0, width: info.width - l, height: info.height }).png().toBuffer() : png;
}
/** La part haute de la case « haut » réservée au logo (la signature commence en dessous, vers 79 %). */
export const HAUT_DU_LOGO = 0.76;
export async function assemblerLaPlanche(o: AssemblageEntree): Promise<Buffer> {
  const demoPng = (await sharp(o.demo).metadata()).width === TAILLE_DEMO.w ? o.demo : await sharp(o.demo).resize(TAILLE_DEMO.w, TAILLE_DEMO.h, { fit: "fill" }).png().toBuffer();
  const { data: d0, info } = await sharp(demoPng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const fond = (b: Boite) => fondDe(d0, info.width, b);
  const fondAutour = (b: Boite) => fondDe(d0, info.width, [Math.max(0, b[0] - 5), Math.max(0, b[1] - 5), Math.min(info.width, b[2] + 5), Math.min(info.height, b[3] + 5)]);
  const grand = await sharp(demoPng).resize(TAILLE_EN_VRAI.w, TAILLE_EN_VRAI.h, { kernel: "lanczos3" }).png().toBuffer();
  const c = createCanvas(TAILLE_EN_VRAI.w, TAILLE_EN_VRAI.h), x = c.getContext("2d");
  x.drawImage(await img(grand), 0, 0);
  const B = (n: string) => o.boites.get(n);
  // Les polices de la marque ne servent que dans leur spécimen (bloc 03) ; tout le reste est écrit dans la police de mise
  // en page de l'aperçu, en lettres simples.
  const pT = o.polices.titres, pX = o.polices.textes, gris = "#5A605C", mp = fonteDeMiseEnPage, G = GRAISSE_DE_MISE_EN_PAGE;

  // LE PANNEAU CLAIR DU BANDEAU (27 novembre 2026, essai réel de Havane, point 8) : sur l'aperçu, le grand logo du haut
  // déborde dans la case du bandeau, sur un panneau de la couleur de la page, avant la photo ; l'image refaite en haute
  // définition en faisait un panneau avec un second logo, entier, posé au milieu du bandeau. Ce panneau revient au haut :
  // le logo y est cherché et posé en entier, l'image refaite perd son panneau clair (`sansPanneauClair`) et n'est posée que
  // sur la photo.
  const haut0 = B("haut"), ob0 = B("ouverture-planche"), ouv0 = o.images.get("ouverture-planche");
  const panneau = haut0 && ob0 && ouv0 && ob0[0] - haut0[2] <= 8 ? largeurDuPanneauClair(d0, info.width, ob0, fond(haut0)) : 0;
  const haut: Boite | undefined = haut0 && ob0 && panneau ? [haut0[0], haut0[1], ob0[0] + panneau, haut0[3]] : haut0;
  if (haut) {
    const h = X(haut), W = h[2] - h[0], H = h[3] - h[1], f = fond(haut), signature = o.signature.filter((l) => l.trim());
    // Sans signature lue, seule la place du logo est effacée : la ligne de la démonstration sous le logo est gardée telle
    // quelle (jamais une case vidée de son texte). Quand tous les textes du haut sont portés par le logo, le haut est
    // effacé en entier et le logo est posé à la place exacte du logo de l'aperçu (la boîte de son encre) : rien ne s'ajoute.
    // Quand tout le haut est porté par le logo : le logo de l'aperçu est le plus grand bloc d'encre (`encresDuHaut`) ; le
    // filet fin du décor reste tel que l'aperçu le montre ; seuls le logo et les débris du titre voisin sont effacés, avec
    // une marge de 4 pixels, sur le fond de l'aperçu (photo comprise) ; le reste de la case garde l'aperçu tel quel.
    const encres = o.hautDansLeLogo && !signature.length ? encresDuHaut(d0, info.width, haut, f) : null;
    const ink = encres?.logo ?? null;
    if (encres?.logo) {
      for (const e of [encres.logo, ...encres.debris]) await nettoyer(x, d0, info.width, [Math.max(haut[0], e[0] - 4), Math.max(haut[1], e[1] - 4), Math.min(haut[2], e[2] + 4), Math.min(haut[3], e[3] + 4)], f);
    } else {
      // Le fond de l'aperçu (ses ombres de feuillage) est gardé : seule l'encre de l'ancien logo et de ses lignes est retirée.
      await nettoyer(x, d0, info.width, [haut[0], haut[1], haut[2], haut[1] + (signature.length || o.hautDansLeLogo ? haut[3] - haut[1] : (haut[3] - haut[1]) * HAUT_DU_LOGO)], f);
    }
    const plausible = ink && (ink[2] - ink[0]) * (ink[3] - ink[1]) >= (haut[2] - haut[0]) * (haut[3] - haut[1]) * 0.1;
    await poser(x, o.versions["logo-principal"], plausible ? X(ink!) : [h[0] + W * 0.146, h[1] + H * 0.078, h[2] - W * 0.142, h[1] + H * 0.727]);
    signature.slice(0, 2).forEach((l, i) => texte(x, l, h[0] + W / 2, h[1] + H * (0.794 + i * 0.067), mp(H * 0.044, G.code), o.encre, "center", W * 0.9));
  }
  // Le bandeau d'ouverture de la planche (sans le panneau clair rendu au haut).
  const ob: Boite | undefined = ob0 && panneau ? [ob0[0] + panneau, ob0[1], ob0[2], ob0[3]] : ob0, ouv = ouv0 && panneau ? await sansPanneauClair(ouv0) : ouv0;
  // Déjà rogné avant sa relecture (`rognerLesMargesBlanches`), puis posé sans jamais être déformé : en plein cadre quand
  // le plein cadre n'en coupe presque rien ; sinon entier, sur le fond de la case, pour qu'aucun texte près d'un bord ne
  // soit coupé.
  // LA COUTURE ENTRE LE HAUT ET LE BANDEAU (27 novembre 2026, essai réel de Mouture : un trait vertical restait à gauche de
  // l'accroche, le bout des lettres du titre de l'aperçu posé entre les deux cases) : les colonnes entre la case du haut et
  // celle du bandeau sont nettoyées de leur encre, sur le fond de l'aperçu.
  if (ob && ouv && haut && haut[2] < ob[0] && ob[0] - haut[2] <= 8) await nettoyer(x, d0, info.width, [haut[2], ob[1], ob[0], ob[3]], fondAutour([haut[2], ob[1], ob[0], ob[3]]));
  if (ob && ouv) {
    const r = await rognerLesMargesBlanches(ouv), m = await sharp(r).metadata(), b = X(ob);
    const k = Math.min((b[2] - b[0]) / m.width!, (b[3] - b[1]) / m.height!);
    if (coupeDuPleinCadre(m.width!, m.height!, b[2] - b[0], b[3] - b[1]) <= COUPE_MAX_DU_BANDEAU) await couvrir(x, r, b, 0);
    else if (m.height! * k < b[3] - b[1] - 2 * S) {
      // LA PHOTO NE DÉBORDE JAMAIS DE SON CADRE (27 novembre 2026, essai réel de Havane, point 8 : l'image entière, plus
      // large que la case, laissait voir au-dessus et au-dessous la photo floue de l'aperçu). Plus large que la case : elle
      // est posée entière, et les bandes du dessus et du dessous prennent la couleur de la page, jamais la photo de l'aperçu.
      x.fillStyle = haut ? fond(haut) : fond(ob); x.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      await poser(x, r, b);
    } else {
      // LE FOND DU BANDEAU EST CELUI DE L'APERÇU, PHOTO COMPRISE (27 novembre 2026, essai réel de Mouture : de chaque côté de
      // l'image entière, un aplat crème remplaçait la photo de l'aperçu). Les bandes de part et d'autre de l'image gardent
      // l'aperçu sans son encre (ses textes retirés, `fondSansEncre`) ; l'image entière est posée dessus, ses bords fondus
      // sur 4 % de sa largeur pour qu'aucune couture ne se voie. Jamais rognée. Chaque bande est nettoyée sur son propre
      // fond (la photo d'un côté, le crème de l'autre) : un texte clair sur la photo est retiré, la photo reste.
      const k = Math.min((b[2] - b[0]) / m.width!, (b[3] - b[1]) / m.height!), bande = Math.ceil(((b[2] - b[0]) - m.width! * k) / 2 / S + (m.width! * k * FONDU_DU_BANDEAU) / S) + 2;
      if (bande > 2) for (const z of [[ob[0], ob[1], Math.min(ob[2], ob[0] + bande), ob[3]], [Math.max(ob[0], ob[2] - bande), ob[1], ob[2], ob[3]]] as Boite[]) await nettoyer(x, d0, info.width, z, fond(z));
      await poserFondu(x, r, b, FONDU_DU_BANDEAU);
    }
  }
  // Les huit versions du logo (ni compact ni empilé), sur la rangée du bloc 01 (`rangeeDuBloc01`) : sur une planche d'avant,
  // à dix cases, les huit cases gardées se répartissent sur toute la rangée, sans vide, et chaque légende de l'aperçu suit
  // sa case ; sur une planche à huit cases, chaque version garde la sienne.
  const MARGES: Partial<Record<VersionDuLogo, number>> = { favicon: 0.3, icone: 0.2, badge: 0.06, inverse: 0.05 };
  const rangee = rangeeDuBloc01(o.boites);
  const tuiles = [...o.boites.entries()].filter(([n]) => /^logo-\d+$/.test(n)).map(([, t]) => t);
  if (tuiles.length && rangee.lignes.length) {
    // La rangée des tuiles est d'abord effacée (fond de la page, un peu au-delà des tuiles) : un logo de la démonstration
    // plus grand que sa tuile n'en dépasse plus ; quand la rangée est refaite, les légendes de l'aperçu aussi (elles sont
    // reposées sous leur case). Le trait entre le favicon et les monochromes est redessiné sur une planche à huit cases, où
    // il est à sa place ; jamais sur une rangée refaite (27 novembre 2026, essai réel de Havane : sur la rangée des huit cases
    // gardées d'une planche à dix, ce trait restait entre le favicon et le monochrome foncé, reste d'une case retirée).
    const u: Boite = [Math.max(0, Math.min(...tuiles.map((t) => t[0])) - 8), Math.max(0, Math.min(...tuiles.map((t) => t[1])) - 6), Math.min(TAILLE_DEMO.w, Math.max(...tuiles.map((t) => t[2])) + 8), Math.min(TAILLE_DEMO.h, Math.max(...tuiles.map((t) => t[3])) + 6)];
    const legendes = rangee.refaite ? bandeDesLegendes(o.boites) : null;
    const fondLegendes = legendes ? fond(legendes) : null;
    const ux = X(u);
    x.fillStyle = fond(u); x.fillRect(ux[0], ux[1], ux[2] - ux[0], ux[3] - ux[1]);
    if (legendes && fondLegendes) { const lx = X(legendes); x.fillStyle = fondLegendes; x.fillRect(lx[0], lx[1], lx[2] - lx[0], lx[3] - lx[1]); }
    const fav = rangee.lignes.find((r) => r.version === "favicon"), mono = rangee.lignes.find((r) => r.version === "monochrome-fonce");
    if (!rangee.refaite && fav && mono && mono.source[0] - fav.source[2] > 6) { const sx = ((fav.cible[2] + mono.cible[0]) / 2) * S; x.strokeStyle = "#D7D3CB"; x.lineWidth = 2; x.beginPath(); x.moveTo(sx, (fav.cible[1] + 6) * S); x.lineTo(sx, (fav.cible[3] + 14) * S); x.stroke(); }
    const grandImg = o.tuilesDeLApercu?.length || legendes ? await img(grand) : null;
    for (const { version: v, source: t, cible, voisines } of rangee.lignes) {
      const f = fond(t), b = X(cible), meme = cible.every((c, k) => c === t[k]);
      // Une version reprise de l'aperçu : sa tuile agrandie, telle que le client l'a vue.
      // Elle prend aussi la moitié de l'espace qui la sépare de ses voisines (au plus 8 pixels de l'aperçu), et les 6 pixels
      // effacés au-dessus et au-dessous de la rangée (27 novembre 2026, essai réel de Mouture : un fin trait clair restait au
      // bord des tuiles reprises, la rangée effacée ne tombant pas exactement sur le panneau de l'aperçu). Dans une rangée
      // refaite, la tuile est posée sur sa nouvelle case : la carte de son fond, puis son dessin, à sa taille, centré.
      if (grandImg && o.tuilesDeLApercu?.includes(v)) {
        if (meme) {
          const [av, ap] = voisines;
          const g = av && t[0] - av[2] <= 16 ? Math.min(8, (t[0] - av[2]) / 2) : 0, d = ap && ap[0] - t[2] <= 16 ? Math.min(8, (ap[0] - t[2]) / 2) : 0;
          const e = X([Math.max(0, t[0] - g), Math.max(0, t[1] - 6), Math.min(TAILLE_DEMO.w, t[2] + d), Math.min(TAILLE_DEMO.h, t[3] + 6)]);
          x.drawImage(grandImg, e[0], e[1], e[2] - e[0], e[3] - e[1], e[0], e[1], e[2] - e[0], e[3] - e[1]);
        } else {
          x.fillStyle = f; arrondi(x, b[0], b[1], b[2] - b[0], b[3] - b[1], 20 * S); x.fill();
          // Un dessin pâle (un monochrome clair sur sa carte) compte aussi : un point à plus de 24 niveaux de la carte.
          const dessin = boiteDuDessin(d0, info.width, [t[0] + 3, t[1] + 3, t[2] - 3, t[3] - 3], f);
          // UN DESSIN QUI EST LA CARTE ELLE-MÊME (27 novembre 2026, essai réel de Havane, point 12 : l'inversé sur fond sombre,
          // dont l'aperçu remplit toute la tuile de son aplat sombre, posé à sa taille dans une case plus large, laissait une
          // bande claire de chaque côté). Sa carte est redessinée à la largeur de la nouvelle case, de la couleur de l'aplat,
          // avec les mêmes marges que sur l'aperçu ; puis le dessin qu'elle porte, à sa taille, centré.
          const carte = dessin ? carteDuDessin(d0, info.width, t, dessin) : null;
          if (carte) {
            const c = X([cible[0] + (dessin![0] - t[0]), cible[1] + (dessin![1] - t[1]), cible[2] - (t[2] - dessin![2]), cible[3] - (t[3] - dessin![3])]);
            x.fillStyle = carte.couleur; arrondi(x, c[0], c[1], c[2] - c[0], c[3] - c[1], carte.rayon * S); x.fill();
          }
          const ink = carte ? carte.dessin : dessin;
          if (ink) {
            const e = X([Math.max(t[0], ink[0] - 2), Math.max(t[1], ink[1] - 2), Math.min(t[2], ink[2] + 2), Math.min(t[3], ink[3] + 2)]), w = e[2] - e[0], h = e[3] - e[1];
            const k = Math.min(1, (b[2] - b[0]) / w, (b[3] - b[1]) / h);
            x.drawImage(grandImg, e[0], e[1], w, h, b[0] + ((b[2] - b[0]) - w * k) / 2, b[1] + ((b[3] - b[1]) - h * k) / 2 + ((e[1] + e[3]) / 2 - (X(t)[1] + X(t)[3]) / 2), w * k, h * k);
          }
        }
      } else {
        // Une version refaite en haute définition, gardée sur la planche : sa tuile composée (`caseDuLogoEnHd`), à sa place.
        const enHd = meme ? o.tuilesEnHd?.get(v) : undefined;
        if (enHd) x.drawImage(await img(enHd), b[0], b[1], b[2] - b[0], b[3] - b[1]);
        else {
          x.fillStyle = f; arrondi(x, b[0], b[1], b[2] - b[0], b[3] - b[1], 20 * S); x.fill();
          // À LA TAILLE DE SON DESSIN SUR L'APERÇU (27 novembre 2026, essai réel de Havane : dans la rangée refaite, le favicon
          // en haute définition, posé avec la marge fixe de sa tuile, était deux fois plus petit que sur l'aperçu, et l'icône
          // plus grande) : la version tient dans la boîte du dessin de sa tuile de l'aperçu, centrée dans sa nouvelle case, à la
          // même hauteur. Sans dessin mesurable : la marge de sa tuile, comme avant.
          const dessin = meme ? null : boiteDuDessin(d0, info.width, [t[0] + 3, t[1] + 3, t[2] - 3, t[3] - 3], f);
          if (dessin) await poserCommeLApercu(x, o.versions[v], cible, t, dessin);
          // Chaque version tient entière dans sa tuile, avec sa marge : réduite si besoin, jamais déformée ni coupée.
          else await poserDansLaTuile(x, o.versions[v], b, MARGES[v] ?? 0.14);
        }
      }
      // La légende de l'aperçu, reposée sous sa nouvelle case, centrée, à sa hauteur.
      if (legendes && fondLegendes && grandImg && !meme) {
        const zone: Boite = [Math.max(0, t[0] - 3), legendes[1], Math.min(TAILLE_DEMO.w, t[2] + 3), legendes[3]];
        const ink = legendeDeLaCase(d0, info.width, zone, fondLegendes, (t[0] + t[2]) / 2);
        if (ink) {
          const e = X([ink[0] - 1, ink[1] - 1, ink[2] + 1, ink[3] + 1]), w = e[2] - e[0];
          const cx = ((cible[0] + cible[2]) / 2) * S, k = Math.min(1, ((cible[2] - cible[0]) * S) / w);
          x.drawImage(grandImg, e[0], e[1], w, e[3] - e[1], cx - (w * k) / 2, e[1], w * k, (e[3] - e[1]) * k);
        }
      }
    }
  }
  // La palette, couleurs mesurées sur la planche.
  const pal = B("palette");
  if (pal) {
    const b = X(pal), fPal = fond(pal);
    // Les lignes sous chaque pastille, mesurées sur l'aperçu avant d'effacer (place, hauteur des lettres, encre).
    const mesurees = lignesSousLesPastilles(d0, info.width, pal, o.pastilles, fPal);
    // Ce que chaque ligne mesurée porte : le nom, le code, puis les mots (répartis comme sur l'aperçu).
    const textesDes = o.pastilles.map(([, , r], i) => {
      const p = o.palette[i], l = mesurees[i];
      if (!p?.nom || !l) return null;
      const mots = motsSurNLignes(p.mots, l.length - 2, o.motsLus?.[i], lignesDesMots(x, p.mots, mp(23, G.legende), r * 2.4 * S));
      return [[p.nom, mp(100, G.nom)], [p.hex, mp(100, G.code)], ...mots.map((m) => [m, mp(100, G.legende)])] as [string, string][];
    });
    // Une taille par rôle (le nom, le code, les mots) : la médiane des tailles mesurées, car l'aperçu écrit chaque rôle à
    // une seule taille.
    const tailles = [0, 1, 2].map((role) => mediane(textesDes.flatMap((t, i) => (t ?? []).flatMap(([s0, f], k) => (Math.min(k, 2) === role ? [tailleDeLaLigne(x, s0, f, mesurees[i]![k])] : [])))));
    x.fillStyle = fPal; x.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    o.pastilles.forEach(([cx, cy, r], i) => {
      const p = o.palette[i];
      if (!p) return;
      x.beginPath(); x.arc(cx * S, cy * S, r * S, 0, Math.PI * 2); x.fillStyle = p.hex; x.fill();
      if (luminance(p.hex) > 0.9) { x.strokeStyle = "#E4E0D8"; x.lineWidth = 2; x.stroke(); }
      const l = mesurees[i], t = textesDes[i];
      if (l && t) {
        // Le nom, le code et les lignes de mots, chacun à sa place, à la hauteur des lettres et dans l'encre de l'aperçu.
        // La taille du rôle, sans s'écarter de plus de 5 % de celle que la ligne mesurée demande (la mesure d'une petite
        // ligne de l'aperçu varie d'un pixel).
        t.forEach(([s0, f], k) => { const m = tailles[Math.min(k, 2)]; ligneDeLaPalette(x, s0, f, l[k], (r * 2.4 - 2) * S, Math.min(m * 1.05, Math.max(m * 0.95, tailleDeLaLigne(x, s0, f, l[k]))), k >= 1); });
        return;
      }
      if (p.nom) texte(x, p.nom, cx * S, (cy + 68) * S, mp(26, G.nom), o.encre, "center", r * 2.4 * S);
      texte(x, p.hex, cx * S, (cy + 89) * S, mp(24, G.code), gris, "center");
      // Les mots de l'aperçu, tous (« Chaleur, énergie, bienveillance »), à la suite, renvoyés à la ligne comme sur l'aperçu.
      lignesDesMots(x, p.mots, mp(23, G.legende), r * 2.4 * S).forEach((m, k) => texte(x, m, cx * S, (cy + 112 + k * 18) * S, mp(23, G.legende), gris, "center", r * 2.4 * S));
    });
  }
  // Les typographies, avec les vraies polices du catalogue.
  const ty = B("typographies");
  if (ty) {
    const b = X(ty), W = b[2] - b[0], H = b[3] - b[1], fTy = fond(ty);
    // Les lignes du spécimen mesurées sur l'aperçu (place, hauteur des lettres, encre, épaisseur), avant d'effacer.
    const mesure = lignesDuSpecimen(d0, info.width, ty, fTy);
    x.fillStyle = fTy; x.fillRect(b[0], b[1], W, H);
    for (const [k, p] of [[0, pT], [1, pX]] as const) {
      const lignes = mesure?.[k];
      if (lignes) {
        // Les cinq lignes de l'aperçu (le nom, sa phrase, capitales, minuscules, chiffres), chacune redessinée à sa place,
        // à la hauteur de ses lettres, dans l'encre et l'épaisseur mesurées.
        const desc = o.typos?.[k]?.trim();
        const textes: [string | undefined, string][] = [
          [p.famille, fonte(p, 100, k === 0 ? p.poids : 500)], [desc, mp(100, G.legende)],
          ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", fonte(p, 100, 400)], ["abcdefghijklmnopqrstuvwxyz", fonte(p, 100, 400)], ["0123456789", fonte(p, 100, 400)],
        ];
        const limite = k === 0 ? ty[0] + (ty[2] - ty[0]) * 0.519 - 8 : ty[2] - 8;
        textes.forEach(([t, f100], i) => { if (t) ligneDuSpecimen(x, t, f100, lignes[i], limite); });
        continue;
      }
      const x0 = b[0] + (k === 0 ? 22 * S : W * 0.567);
      texte(x, p.famille, x0, b[1] + 30 * S, fonte(p, 64, k === 0 ? p.poids : 500), o.encre, "left", W * 0.42);
      // Sa phrase de présentation, comme sur l'aperçu, en police de mise en page.
      const desc = o.typos?.[k]?.trim();
      if (desc) texte(x, desc, x0, b[1] + 62 * S, mp(24, G.legende), gris, "left", W * 0.42);
      for (const [i, l] of ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", "0123456789"].entries()) texte(x, l, x0, b[1] + (122 + i * 22) * S, fonte(p, 28, 400), o.encre, "left", W * 0.42);
    }
    x.strokeStyle = "#D7D3CB"; x.lineWidth = 2; x.beginPath(); x.moveTo(b[0] + W * 0.519, b[1] + 22 * S); x.lineTo(b[0] + W * 0.519, b[3] - 15 * S); x.stroke();
  }
  // Les images refaites : photos en plein cadre ; écrans et publications entiers, à leurs proportions.
  // LE TITRE D'UN BLOC N'EST JAMAIS EFFACÉ (27 novembre 2026, essai réel de Havane : « 08 SITE WEB – … » et « 09 PACKAGING &
  // SUPPORTS – … » disparus de la planche réassemblée). Une image n'est jugée que sur les textes de sa seule zone ; le titre
  // n'y est plus attendu, mais il reste sur la planche : la case d'une image s'arrête sous le titre écrit dans son haut
  // (`titreEnHautDeLaCase`, à la découpe), le titre de l'aperçu reste au-dessus, et une image refaite qui porte encore ce
  // titre en haut (refaite d'après un aperçu d'avant) est posée sans lui (`sansTitreEnHaut`), jamais deux fois.
  const image = async (n: NomElement) => { const im = o.images.get(n); return im ? sansTitreEnHaut(im) : undefined; };
  for (const n of ["produit-1", "produit-2", "produit-3", "emballage", "reference-1", "reference-2", "reference-3", "reference-4", "reference-5", "reference-6"] as const) {
    const b = B(n), im = await image(n);
    if (b && im) await couvrir(x, im, X(b));
  }
  for (const n of ["site-ordinateur", "site-telephone", "publication-1x1", "publication-4x5", "publication-9x16"] as const) {
    const b = B(n), im = await image(n);
    if (!b || !im) continue;
    const bb = X(b);
    // Le fond de la case : celui qui l'entoure sur l'aperçu (la page ou le panneau), jamais une couleur prise dans l'image.
    x.fillStyle = fondAutour(b); arrondi(x, bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1], 18); x.fill();
    await poser(x, im, bb);
  }
  // Les titres, redessinés avec les textes de l'inventaire.
  for (const [n, t] of o.titres) {
    const b = B(n);
    if (!b || !t.trim()) continue;
    const f = fond(b), z = zoneDuTitre(d0, info.width, info.height, b, f), l = lettresDuTitre(d0, info.width, z, f);
    // Le titre redessiné a la hauteur de capitales de l'ancien, posé sur sa ligne de base, sans lettres espacées.
    const T = t.toUpperCase(), capH = Math.max(4, l.bas - l.haut) * S;
    x.font = mp(100, G.titre);
    const m100 = x.measureText(T), cap100 = Math.max(1, x.measureText("H").actualBoundingBoxAscent);
    let taille = (100 * capH) / cap100;
    const largeur = (m100.width * taille) / 100, place = (z[2] - z[0]) * S;
    // Un ancien titre qui dépasse à droite de sa case a été lu coupé par l'inventaire (« PACKAGING & SUPPORT » pour
    // « PACKAGING & SUPPORTS ») ; un texte lu nettement plus court que lui aussi : il ne le remplace jamais, l'aperçu garde
    // son titre tel quel, rien n'est perdu ni inventé.
    if (z[2] > b[2] + 2 || largeur < place * 0.9) continue;
    if (largeur > place) taille *= place / largeur;
    // La zone de l'ancien titre, mesurée sur l'aperçu, et sa case sont effacées en entier (2 pixels de marge) avant d'écrire.
    const zz = X([Math.min(z[0], b[0]) - 2, Math.min(z[1], b[1]) - 2, Math.max(z[2], b[2]) + 2, Math.max(z[3], b[3]) + 2]);
    await nettoyer(x, d0, info.width, [zz[0] / S, zz[1] / S, zz[2] / S, zz[3] / S], f, 50);
    x.font = mp(taille, G.titre); x.fillStyle = o.encre; x.textAlign = "left"; x.textBaseline = "alphabetic";
    x.fillText(T, z[0] * S, l.bas * S, (z[2] - z[0]) * S);
  }
  // Les blocs de texte qui n'ont pas passé le contrôle : redessinés avec les textes corrigés.
  for (const [n, bloc] of o.blocs) {
    const b = B(n);
    const lignes = (bloc?.lignes ?? []).map((l) => l.trim()).filter(Boolean).slice(0, 12);
    // Un bloc sans aucune ligne n'est jamais effacé : le décor de la démonstration reste.
    if (!b || !lignes.length) continue;
    const bb = X(b), W = bb[2] - bb[0], H = bb[3] - bb[1];
    await nettoyer(x, d0, info.width, b, fond(b), 50);
    const pas = Math.min(H / (lignes.length + 1), 34 * S);
    lignes.forEach((l, i) => texte(x, l, bb[0] + 20 * S, bb[1] + pas * (i + 0.9), i === 0 ? mp(pas * 0.62, G.titre) : mp(pas * 0.5, G.legende), i === 0 ? o.encre : gris, "left", W - 40 * S));
  }
  return c.encode("png");
}

/**
 * LE BAS DE LA CARTE D'UN PRODUIT (27 novembre 2026, essai réel de Havane, point 11 : l'image du produit 2, à l'écran,
 * gardait le bas de sa carte, son nom et le rond de son bouton). Sur la planche, une photo de produit est parfois posée sur
 * une carte : sous la photo, une bande claire et unie, puis le nom du produit et un bouton. L'image refaite à l'identique
 * les reprend. Montrée seule, elle s'arrête à la photo : en partant du bas, les lignes de la carte (au moins 25 % de leurs
 * points à 20 niveaux au plus de la couleur du bas, une couleur claire), dont au moins une ligne entièrement unie (97 %),
 * sur 3 à 30 % de la hauteur, sous une photo, sont retirées. Sans carte nette, l'image ne change pas.
 */
export async function sansLeBasDeCarte(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, c: number[][] = [[], [], []];
  for (let y = H - 3; y < H; y++) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 3; for (let k = 0; k < 3; k++) c[k].push(data[i + k]); }
  const f = c.map(mediane);
  if (luminance(hexDe(f)) < 0.7) return png;
  const part = (y: number) => { let p = 0, n = 0; for (let x = 0; x < W; x += 2) { n++; const i = (y * W + x) * 3; if (Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) <= 20) p++; } return p / n; };
  let y = H - 1, unie = false;
  while (y >= 0) { const q = part(y); if (q < 0.25) break; if (q >= 0.97) unie = true; y--; }
  const haut = y + 1;
  if (!unie || y < 0 || H - haut < H * 0.03 || H - haut > H * 0.3) return png;
  return sharp(png).extract({ left: 0, top: 0, width: W, height: haut }).png().toBuffer();
}
/**
 * LE ROGNAGE AU CONTENU (26 novembre 2026, onglet Marque d'Écume ; le propriétaire : « Sinon c'est pas trop mal juste mieux
 * découper les images ») : une image à télécharger ou à montrer est découpée au plus juste de son contenu. Le fond est mesuré
 * (la couleur médiane du pourtour) ; les lignes et les colonnes du bord qui n'ont que ce fond (à 14 niveaux près sur 98 % de
 * leurs points) partent, jamais une ligne du milieu ; il reste une marge minime (`marge` pixels, de son vrai fond). Une
 * image sans fond autour (une photo pleine) ne change pas.
 */
export async function rognerAuContenu(png: Buffer, marge = 6): Promise<Buffer> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // Le fond mesuré : la couleur la plus fréquente du pourtour (par paliers de 8 niveaux), puis la médiane de ses points.
  const compte = new Map<number, number[][]>();
  const add = (x: number, y: number) => { const i = (y * W + x) * 3, k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3); const l = compte.get(k) ?? []; l.push([data[i], data[i + 1], data[i + 2]]); compte.set(k, l); };
  for (let x = 0; x < W; x += 2) { add(x, 0); add(x, 1); add(x, H - 1); add(x, H - 2); }
  for (let y = 0; y < H; y += 2) { add(0, y); add(1, y); add(W - 1, y); add(W - 2, y); }
  const dominante = [...compte.values()].sort((a, b) => b.length - a.length)[0] ?? [[255, 255, 255]];
  const pourtour = [...compte.values()].reduce((n, l) => n + l.length, 0);
  // Une image pleine (aucune couleur ne domine son pourtour) ne change pas.
  if (dominante.length < pourtour * 0.25) return png;
  const f = [0, 1, 2].map((k) => mediane(dominante.map((p) => p[k])));
  // Le contenu : un point à plus de 24 niveaux du fond (un léger changement de teinte, la page autour d'un panneau, n'en est pas).
  const contenu = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(Math.abs(data[i] - f[0]), Math.abs(data[i + 1] - f[1]), Math.abs(data[i + 2] - f[2])) > 24; };
  const parLigne = new Array<number>(H).fill(0), parColonne = new Array<number>(W).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (contenu(x, y)) { parLigne[y]++; parColonne[x]++; }
  // Une ligne ou une colonne ne compte que si elle porte au moins 3 points de contenu (un grain isolé n'en est pas).
  const y0 = parLigne.findIndex((n) => n >= 3), x0 = parColonne.findIndex((n) => n >= 3);
  if (y0 < 0 || x0 < 0) return png;
  const y1 = H - [...parLigne].reverse().findIndex((n) => n >= 3), x1 = W - [...parColonne].reverse().findIndex((n) => n >= 3);
  if (y0 === 0 && x0 === 0 && y1 === H && x1 === W) return png;
  const a = Math.max(0, x0 - marge), b = Math.max(0, y0 - marge), r = Math.min(W, x1 + marge), d = Math.min(H, y1 + marge);
  if (r - a < 8 || d - b < 8) return png;
  return sharp(png).extract({ left: a, top: b, width: r - a, height: d - b }).png().toBuffer();
}
/**
 * LE SITE EN UNE SEULE IMAGE (26 novembre 2026, le propriétaire devant l'onglet Marque d'Écume : « L'ordi et le téléphone
 * ne sont pas obligés d'être découpés si ? ») : tout le contenu du bloc du site, l'ordinateur, le téléphone et ce qui les
 * accompagne, pris sur la planche en vrai assemblée, sans son titre ; puis rogné au contenu. Null sans les deux cases.
 */
export async function imageDuSite(planche: Buffer, boites: ReadonlyMap<string, Boite>, titre?: Boite | null, voisins: { droite?: Boite | null; dessous?: Boite | null } = {}): Promise<Buffer | null> {
  const o = boites.get("site-ordinateur"), t = boites.get("site-telephone");
  if (!o || !t) return null;
  const m = await sharp(planche).metadata(), k = (m.width ?? TAILLE_EN_VRAI.w) / TAILLE_DEMO.w;
  // Le bloc du site : sous la ligne de son titre et de sa pastille (12 pixels), jusqu'au bloc voisin à droite et au titre du
  // bloc suivant en dessous, sinon 40 pixels autour des deux cases ; puis rogné au contenu.
  const haut = titre ? titre[3] + 12 : Math.min(o[1], t[1]) - 40;
  const droite = voisins.droite ? voisins.droite[0] - 4 : Math.max(o[2], t[2]) + 40, bas = voisins.dessous ? voisins.dessous[1] - 8 : Math.max(o[3], t[3]) + 40;
  const b: Boite = [Math.max(0, Math.min(o[0], t[0]) - 20), Math.max(0, Math.min(haut, Math.min(o[1], t[1]))), Math.max(droite, Math.max(o[2], t[2])), Math.max(bas, Math.max(o[3], t[3]))];
  const z = b.map((v) => Math.round(v * k)) as Boite;
  const W = m.width ?? 0, H = m.height ?? 0;
  const [a, c, r, d] = [Math.max(0, z[0]), Math.max(0, z[1]), Math.min(W, z[2]), Math.min(H, z[3])];
  // Un titre de bloc écrit plus bas que sa case fixe, dans le haut du bloc, n'est jamais pris avec le site (`sansTitreEnHaut`).
  return rognerAuContenu(await sansTitreEnHaut(await sharp(planche).extract({ left: a, top: c, width: r - a, height: d - c }).png().toBuffer()));
}

/** Une petite planche de test, fabriquée par le code (pour les essais) : un fond, des pastilles aux couleurs données. */
export async function plancheDeTest(pastilles: readonly [number, number, number][], couleurs: readonly string[], fond = "#F9F8F4"): Promise<Buffer> {
  const c = createCanvas(TAILLE_DEMO.w, TAILLE_DEMO.h), x = c.getContext("2d");
  x.fillStyle = fond; x.fillRect(0, 0, TAILLE_DEMO.w, TAILLE_DEMO.h);
  pastilles.forEach(([cx, cy, r], i) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = couleurs[i] ?? "#888888"; x.fill(); });
  return c.encode("png");
}
