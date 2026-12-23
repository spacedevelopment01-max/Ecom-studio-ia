/**
 * LE DESSIN D'UN IMPRIMÉ (23 décembre 2026, engagement 14). Tout est en millimètres, depuis le coin haut gauche du papier une fois coupé.
 * Les mots sont tracés en contours avec la vraie police de la marque : l'imprimeur n'a aucune police à installer, et l'écran, l'image et le
 * PDF montrent exactement la même chose, puisqu'ils partent du même dessin. Une photo garde ses points jusqu'au papier : le PDF la prend à
 * 300 points par pouce au plus, l'écran en reçoit une petite.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import * as opentypeModule from "opentype.js";
import type { Font, Glyph } from "opentype.js";
import sharp from "sharp";
import { insecables } from "../typographie";
import { FONT_DIR } from "../media/fonts";
import { codeAScanner, contourDuCode, type Solidite } from "./code-qr";

export const PT = 25.4 / 72;
/** Au-delà, en points, une lettre est un aplat : le noir seul y paraîtrait gris à côté du logo. */
const PETIT = 24;
export type Cmd = ["M" | "L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];
export type Boite = { x: number; y: number; l: number; h: number };
export type Photo = { octets: Buffer; l: number; h: number };
export type Op =
  | { k: "trace"; c: Cmd[]; couleur: string; pair?: boolean; /** De petits mots, ou le code à scanner : un noir fin s'imprime à l'encre noire seule, sans bavure de couleur. */ fin?: boolean; coupe?: Cmd[] }
  | { k: "photo"; photo: Photo; /** La partie gardée, de 0 à 1. */ part: Boite; boite: Boite; /** Un logo en image : posé sans perte sur sa couleur de fond. */ sur?: string; coupe?: Cmd[] }
  | { k: "decoupe"; c: Cmd[] };

// ---------------------------------------------------------------- les polices
// opentype.js : exports nommés sous Next.js, export par défaut sous Node (voir `logo-v2/construct.ts`).
const formes: Record<string, unknown> = opentypeModule;
const lirePolice = ("parse" in formes ? formes.parse : (formes["default"] as { parse: unknown }).parse) as (b: ArrayBuffer) => Font;
const lues = new Map<string, Font>();
export function police(fichier: string): Font {
  let f = lues.get(fichier);
  if (!f) {
    const o = readFileSync(path.join(FONT_DIR, path.basename(fichier)));
    lues.set(fichier, (f = lirePolice(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer)));
  }
  return f;
}
/** Une lettre absente de la police de la marque (un « œ », un « € ») s'écrit dans celle du Studio, jamais en carré vide. */
const SECOURS = "DMSans-500.ttf";

/** `taille` en points d'imprimeur ; `espace` : l'écart ajouté entre les lettres, en part de la taille. */
export type Encre = { police: Font; taille: number; couleur: string; interligne?: number; espace?: number };

/** L'approche entre deux lettres (« AV », « To »), telle que la police la donne ; une police qui n'en dit rien n'en a pas. */
type Position = { getDefaultScriptName(): string; getKerningTables(script: string): unknown[]; getKerningValue(t: unknown[], a: number, b: number): number };
const approches = new WeakMap<Font, (a: Glyph, b: Glyph) => number>();
function approche(f: Font) {
  let g = approches.get(f);
  if (!g) {
    const p = (f as unknown as { position?: Position }).position;
    let tables: unknown[] = [];
    try { tables = p?.getKerningTables(p.getDefaultScriptName()) ?? []; } catch { /* une table que la bibliothèque ne lit pas */ }
    approches.set(f, (g = (a, b) => { try { return (tables.length ? p!.getKerningValue(tables, a.index, b.index) : f.getKerningValue(a, b)) || 0; } catch { return 0; } }));
  }
  return g;
}
/** Les contours d'une ligne de texte, à partir de sa ligne de base, et sa largeur. */
export function ligneEnTraces(s: string, e: Encre): { c: Cmd[]; l: number } {
  const c: Cmd[] = [], mm = e.taille * PT, entre = approche(e.police);
  let x = 0, avant: Glyph | null = null;
  for (const lettre of s) {
    let f = e.police, g = f.charToGlyph(lettre);
    if (!g.index) { f = police(SECOURS); g = f.charToGlyph(lettre); if (!g.index) continue; }
    else if (avant) x += (entre(avant, g) / f.unitsPerEm) * mm;
    avant = f === e.police ? g : null;
    let px = 0, py = 0;
    for (const k of g.getPath(x, 0, mm).commands) {
      if (k.type === "Z") c.push(["Z"]);
      else if (k.type === "M" || k.type === "L") c.push([k.type, k.x, k.y]);
      else if (k.type === "C") c.push(["C", k.x1, k.y1, k.x2, k.y2, k.x, k.y]);
      else c.push(["C", px + (2 / 3) * (k.x1 - px), py + (2 / 3) * (k.y1 - py), k.x + (2 / 3) * (k.x1 - k.x), k.y + (2 / 3) * (k.y1 - k.y), k.x, k.y]);
      if (k.type !== "Z") { px = k.x; py = k.y; }
    }
    x += ((g.advanceWidth ?? 0) / f.unitsPerEm + (e.espace ?? 0)) * mm;
  }
  return { c, l: Math.max(0, x - (s ? (e.espace ?? 0) * mm : 0)) };
}
export const largeur = (s: string, e: Encre): number => ligneEnTraces(s, e).l;

/**
 * Les lignes d'un texte dans une largeur ; `coupe` : un mot seul est plus large que la place. `partager` : une adresse trop longue passe à la
 * ligne là où l'œil l'attend, avant son « @ », après un tiret ou un point.
 */
export function enLignes(texte: string, e: Encre, l: number, partager = false): { lignes: string[]; coupe: boolean } {
  let coupe = false;
  const vues = new Map<string, number>(), lg = (s: string) => { let v = vues.get(s); if (v === undefined) vues.set(s, (v = largeur(s, e))); return v; };
  // Un point de séparation reste avec ce qui le précède, et ne pend pas au bout d'une ligne.
  const lignes = insecables(texte.trim()).replace(/ · /g, "\u00a0· ").split("\n").flatMap((para) => {
    const sortie: string[] = [];
    let ligne = "";
    for (const mot of para.split(/ +/)) (partager && lg(mot) > l ? mot.split(/(?=@)|(?<=[-./])/) : [mot]).forEach((bout, i) => {
      if (lg(bout) > l) coupe = true;
      const essai = ligne ? `${ligne}${i ? "" : " "}${bout}` : bout;
      if (ligne && lg(essai) > l) { sortie.push(ligne); ligne = bout; } else ligne = essai;
    });
    return [...sortie, ligne].map((x, i, t) => (i < t.length - 1 ? x.replace(/\u00a0·$/, "") : x));
  });
  return { lignes, coupe };
}
/** Des lignes de longueurs proches : la largeur se resserre tant que leur nombre ne change pas (jamais un mot seul à la fin). */
function equilibrer(texte: string, e: Encre, l: number, partager: boolean): string[] {
  const large = enLignes(texte, e, l, partager).lignes;
  if (large.length < 2) return large;
  let bas = l * 0.45, haut = l, garde = large;
  for (let i = 0; i < 7; i++) { const m = (bas + haut) / 2, r = enLignes(texte, e, m, partager); if (!r.coupe && r.lignes.length === large.length) { haut = m; garde = r.lignes; } else bas = m; }
  return garde;
}

/** Hauteur d'une majuscule, en part de la taille : le haut d'un texte se cale sur ses lettres, pas sur le vide au-dessus. */
const majuscule = (f: Font) => ((f.tables.os2 as { sCapHeight?: number } | undefined)?.sCapHeight || f.unitsPerEm * 0.7) / f.unitsPerEm;

// ---------------------------------------------------------------- les formes
export const cadre = (x: number, y: number, l: number, h: number, r = 0): Cmd[] => {
  const q = Math.min(r, l / 2, h / 2), k = q * 0.5523;
  if (q <= 0) return [["M", x, y], ["L", x + l, y], ["L", x + l, y + h], ["L", x, y + h], ["Z"]];
  return [["M", x + q, y], ["L", x + l - q, y], ["C", x + l - q + k, y, x + l, y + q - k, x + l, y + q], ["L", x + l, y + h - q], ["C", x + l, y + h - q + k, x + l - q + k, y + h, x + l - q, y + h],
    ["L", x + q, y + h], ["C", x + q - k, y + h, x, y + h - q + k, x, y + h - q], ["L", x, y + q], ["C", x, y + q - k, x + q - k, y, x + q, y], ["Z"]];
};
export const rond = (cx: number, cy: number, r: number): Cmd[] => cadre(cx - r, cy - r, 2 * r, 2 * r, r);
export const deplacer = (c: Cmd[], e: number, dx: number, dy: number): Cmd[] => c.map((k) => (k[0] === "Z" ? k : ([k[0], ...k.slice(1).map((v, i) => (v as number) * e + (i % 2 ? dy : dx))] as Cmd)));
export function boiteDe(c: Cmd[]): Boite {
  let a = Infinity, b = Infinity, d = -Infinity, f = -Infinity;
  for (const k of c) for (let i = 1; i < k.length; i += 2) { const x = k[i] as number, y = k[i + 1] as number; a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); f = Math.max(f, y); }
  return c.some((k) => k.length > 1) ? { x: a, y: b, l: d - a, h: f - b } : { x: 0, y: 0, l: 0, h: 0 };
}

/** Les boucles d'un tracé, chacune avec sa surface et son milieu. */
export function boucles(c: Cmd[]): { c: Cmd[]; points: [number, number][]; aire: number }[] {
  const out: Cmd[][] = [];
  for (const k of c) { if (k[0] === "M" || !out.length) out.push([]); out.at(-1)!.push(k); }
  return out.map((b) => {
    const points = b.flatMap((k): [number, number][] => (k.length > 1 ? [[k[k.length - 2] as number, k[k.length - 1] as number]] : []));
    return { c: b, points, aire: Math.abs(points.reduce((s, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return s + x * v - u * y; }, 0)) / 2 };
  });
}
export const dedans = (x: number, y: number, p: [number, number][]): boolean => p.reduce((d, [a, b], i) => { const [u, v] = p[(i + p.length - 1) % p.length]; return b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a ? !d : d; }, false);

/** Le tracé d'un logo vectoriel, chaque couleur à part. null : il porte autre chose que des aplats (dégradé, contour au trait, image). */
export type Trace = { formes: { c: Cmd[]; couleur: string; pair: boolean }[]; boite: Boite };
export function lireSvg(svg: string): Trace | null {
  if (/<(image|linearGradient|radialGradient|filter|mask|pattern|text|use|style|circle|rect|ellipse|polygon|line)\b|\btransform=|stroke="(?!none)/i.test(svg)) return null;
  const formesLues: Trace["formes"] = [];
  for (const m of svg.matchAll(/<path\b([^>]*)>/g)) {
    const d = /\sd="([^"]+)"/.exec(m[1])?.[1], couleur = /\sfill="(#[0-9a-f]{6})"/i.exec(m[1])?.[1], c = d ? tracesDe(d) : null;
    if (!d || !couleur || !c) return null;
    formesLues.push({ c, couleur, pair: /fill-rule="evenodd"/.test(m[1]) });
  }
  return formesLues.length ? { formes: formesLues, boite: boiteDe(formesLues.flatMap((f) => f.c)) } : null;
}
function tracesDe(d: string): Cmd[] | null {
  const lus = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [], out: Cmd[] = [];
  let i = 0, x = 0, y = 0, dx = 0, dy = 0, geste = "";
  const n = () => Number(lus[i++]);
  while (i < lus.length) {
    if (/^[a-z]$/i.test(lus[i])) geste = lus[i++];
    const r = geste === geste.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (geste.toUpperCase()) {
      case "M": x = n() + ox; y = n() + oy; dx = x; dy = y; out.push(["M", x, y]); geste = r ? "l" : "L"; break;
      case "L": x = n() + ox; y = n() + oy; out.push(["L", x, y]); break;
      case "H": x = n() + ox; out.push(["L", x, y]); break;
      case "V": y = n() + oy; out.push(["L", x, y]); break;
      case "C": { const p = [n() + ox, n() + oy, n() + ox, n() + oy, n() + ox, n() + oy]; [x, y] = [p[4], p[5]]; out.push(["C", p[0], p[1], p[2], p[3], x, y]); break; }
      case "Q": { const a = n() + ox, b = n() + oy, u = n() + ox, v = n() + oy; out.push(["C", x + (2 / 3) * (a - x), y + (2 / 3) * (b - y), u + (2 / 3) * (a - u), v + (2 / 3) * (b - v), u, v]); [x, y] = [u, v]; break; }
      case "Z": out.push(["Z"]); x = dx; y = dy; break;
      default: return null;
    }
    if (!Number.isFinite(x + y)) return null;
  }
  return out;
}

// ---------------------------------------------------------------- la page
export type Place = "gauche" | "milieu" | "droite";
export type Calage = "haut" | "milieu" | "bas";
export type Ecrit = { mots: string; boite: Boite; taille: number; /** Il suit un cercle : sa boîte est celle du cercle. */ rond?: boolean };

export class Page {
  ops: Op[] = [];
  /** Tout ce qui est écrit, et où : c'est ce que les essais relisent (rien trop près du bord, rien de minuscule). */
  ecrits: Ecrit[] = [];
  /** Les codes posés, avec la taille d'une case : sous 0,35 mm, un téléphone ne la voit plus. */
  codes: (Boite & { pas: number })[] = [];
  /** Ce qui n'a pas pu tenir : dit au client, jamais coupé en silence. */
  alertes: string[] = [];
  constructor(readonly nom: string, readonly l: number, readonly h: number, readonly o: { fondPerdu: number; marge: number; /** Une étiquette ronde se découpe sur ce tracé. */ forme?: Cmd[]; /** Des lettres collées sur un véhicule : sa couleur se voit à l'écran, jamais dans le fichier de l'imprimeur. */ dessous?: string }) {}

  trace(c: Cmd[], couleur: string, o: { pair?: boolean; fin?: boolean; /** Rien ne dépasse de cette forme. */ coupe?: Cmd[] } = {}) { this.ops.push({ k: "trace", c, couleur, ...o }); }
  rect(x: number, y: number, l: number, h: number, couleur: string, rayon = 0) { this.trace(cadre(x, y, l, h, rayon), couleur); }
  /** Une couleur qui touche un bord va jusqu'au bout du fond perdu : aucun filet blanc après la coupe. */
  aplat(x: number, y: number, l: number, h: number, couleur: string) {
    const f = this.o.fondPerdu, bord = 0.01, g = x <= bord ? f : 0, t = y <= bord ? f : 0, d = x + l >= this.l - bord ? f : 0, b = y + h >= this.h - bord ? f : 0;
    this.rect(x - g, y - t, l + g + d, h + t + b, couleur);
  }
  fond(couleur: string) { this.aplat(0, 0, this.l, this.h, couleur); }

  ligne(s: string, x: number, y: number, e: Encre, place: Place = "gauche"): number {
    const net = insecables(s), t = ligneEnTraces(net, e), gx = place === "gauche" ? x : place === "droite" ? x - t.l : x - t.l / 2;
    if (net.trim()) {
      const c = deplacer(t.c, 1, gx, y);
      this.ops.push({ k: "trace", c, couleur: e.couleur, fin: e.taille <= PETIT });
      this.ecrits.push({ mots: net, boite: boiteDe(c), taille: e.taille });
    }
    return t.l;
  }
  /**
   * Un texte dans sa place : la plus grande taille qui y tient, entre `mini` et `e.taille`, en lignes équilibrées. S'il n'y tient pas, il
   * est écrit quand même à la plus petite taille et la page le dit. Rend la place vraiment prise.
   */
  bloc(texte: string, b: Boite, e: Encre, o: { mini?: number; place?: Place; calage?: Calage; lignes?: number; /** Une phrase par ligne quand les lettres restent grandes : « Du mouvement. À » se lit mal. */ phrases?: boolean } = {}): Boite {
    if (!texte.trim()) return { ...b, h: 0 };
    const inter = e.interligne ?? 1.2, cap = majuscule(e.police), mini = Math.min(o.mini ?? e.taille, e.taille), haut = (n: number, t: number) => (n - 1) * t * PT * inter + cap * t * PT, bas = 0.24;
    const sousLigne = /[gjpqyç,;(]/;
    const tient = (s: string, t: number, partager: boolean, max: number) => { const r = enLignes(s, { ...e, taille: t }, b.l, partager); return !r.coupe && r.lignes.length <= max && haut(r.lignes.length, t) + (r.lignes.some((l) => sousLigne.test(l)) ? bas * t * PT : 0) <= b.h + 0.01; };
    /** La plus grande taille où ce texte tient à sa place ; zéro quand même la plus petite déborde. */
    const auPlus = (s: string, partager = false, max = o.lignes ?? 99): number => {
      if (tient(s, e.taille, partager, max)) return e.taille;
      if (!tient(s, mini, partager, max)) return 0;
      let a = mini, c = e.taille;
      for (let i = 0; i < 12; i++) { const m = (a + c) / 2; if (tient(s, m, partager, max)) a = m; else c = m; }
      return a;
    };
    let taille = auPlus(texte), partager = false;
    if (o.phrases) {
      const s = texte.trim().replace(/([.!?…])\s+(?=\S)/g, "$1\n"), t = s === texte.trim() ? 0 : auPlus(s), entieres = t ? auPlus(s, false, Math.min(o.lignes ?? 99, s.split("\n").length)) : 0;
      if (t && t >= taille * 0.6) { texte = s; taille = entieres >= t * 0.8 ? entieres : t; }
    }
    if (!taille) { partager = true; taille = auPlus(texte, true); if (!taille) { this.alertes.push(texte.trim()); taille = mini; } }
    const encre = { ...e, taille }, lignes = equilibrer(texte, encre, b.l, partager), h = haut(lignes.length, taille), pas = taille * PT * inter;
    let y = b.y + cap * taille * PT + (o.calage === "bas" ? b.h - h : o.calage === "milieu" ? (b.h - h) / 2 : 0);
    // Un « p » ou une virgule descendent sous la ligne, un « É » monte au-dessus : la marge de sécurité compte pour eux aussi.
    const pied = y + (lignes.length - 1) * pas + (sousLigne.test(lignes.at(-1)!) ? bas : 0.02) * taille * PT - (this.h - this.o.marge), tete = this.o.marge - (y - (cap + (/[ÀÂÉÈÊËÎÏÔÙÛÜ]/.test(lignes[0]) ? 0.24 : 0.04)) * taille * PT);
    if (!this.o.forme) y += pied > 0 ? -pied : tete > 0 ? tete : 0;
    const y0 = y - cap * taille * PT, x = o.place === "droite" ? b.x + b.l : o.place === "milieu" ? b.x + b.l / 2 : b.x;
    let l = 0;
    for (const s of lignes) { l = Math.max(l, this.ligne(s, x, y, encre, o.place)); y += pas; }
    return { x: o.place === "droite" ? x - l : o.place === "milieu" ? x - l / 2 : x, y: y0, l, h };
  }

  /** Une photo qui remplit sa place : `centre` (0 à 1) reste dedans. Au bord du papier, elle va jusqu'au fond perdu. */
  photo(p: Photo, b: Boite, centre = { x: 0.5, y: 0.5 }, rayon = 0) {
    const f = this.o.fondPerdu, g = b.x <= 0.01 ? f : 0, t = b.y <= 0.01 ? f : 0, d = b.x + b.l >= this.l - 0.01 ? f : 0, q = b.y + b.h >= this.h - 0.01 ? f : 0;
    const boite = { x: b.x - g, y: b.y - t, l: b.l + g + d, h: b.h + t + q };
    this.ops.push({ k: "photo", photo: p, part: partQuiRemplit(p, boite, centre), boite, ...(rayon ? { coupe: cadre(boite.x, boite.y, boite.l, boite.h, rayon) } : {}) });
  }

  /**
   * Le code à scanner : toujours foncé sur clair, avec sa marge vide de quatre cases, sans laquelle un téléphone ne le trouve pas. Sur une
   * plaque, la marge est dedans ; posé à même un papier clair (`plaque: false`), elle est autour, et rien ne doit y entrer.
   */
  code(texte: string, x: number, y: number, cote: number, o: { encre?: string; plaque?: string | false; rayon?: number; solidite?: Solidite } = {}) {
    const m = codeAScanner(texte, o.solidite), marge = o.plaque === false ? 0 : 4, pas = cote / (m.length + 2 * marge);
    if (o.plaque !== false) this.rect(x, y, cote, cote, o.plaque ?? "#FFFFFF", o.rayon ?? 0);
    this.trace(contourDuCode(m).flatMap((b): Cmd[] => [...b.map(([a, c], i): Cmd => [i ? "L" : "M", x + (a + marge) * pas, y + (c + marge) * pas]), ["Z"]]), o.encre ?? "#111111", { pair: true, fin: true });
    this.codes.push({ x, y, l: cote, h: cote, pas });
  }
}

/** La plus grande partie de la photo qui a la forme de sa place, autour du point qui compte. */
export function partQuiRemplit(p: { l: number; h: number }, b: { l: number; h: number }, centre = { x: 0.5, y: 0.5 }): Boite {
  const r = p.l / p.h, f = b.l / b.h, l = r > f ? f / r : 1, h = r > f ? 1 : r / f;
  return { x: Math.min(1 - l, Math.max(0, centre.x - l / 2)), y: Math.min(1 - h, Math.max(0, centre.y - h / 2)), l, h };
}
/** Combien de points de la photo tombent dans un pouce de papier : sous 150, l'œil voit les carrés. */
export const finesse = (op: { photo: { l: number; h: number }; part: Boite; boite: Boite }): number => Math.floor(Math.min((op.photo.l * op.part.l) / (op.boite.l / 25.4), (op.photo.h * op.part.h) / (op.boite.h / 25.4)));

/** La photo coupée à sa partie, à la finesse demandée, jamais agrandie. */
export async function pointsDe(op: Extract<Op, { k: "photo" }>, dpi: number) {
  const { photo: p, part: q, boite: b } = op, left = Math.min(p.l - 1, Math.round(q.x * p.l)), top = Math.min(p.h - 1, Math.round(q.y * p.h));
  const coupe = sharp(p.octets, { failOn: "none" }).rotate().extract({ left, top, width: Math.max(1, Math.min(p.l - left, Math.round(q.l * p.l))), height: Math.max(1, Math.min(p.h - top, Math.round(q.h * p.h))) });
  return coupe.resize({ width: Math.round((b.l / 25.4) * dpi), height: Math.round((b.h / 25.4) * dpi), fit: "fill", withoutEnlargement: true });
}

// ---------------------------------------------------------------- l'écran
const c3 = (n: number) => String(Math.round(n * 1000) / 1000);
export const enD = (c: Cmd[]) => c.map((k) => k[0] + k.slice(1).map((v) => c3(v as number)).join(" ")).join("");
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** La page en image vectorielle : ce que voit le client, coupée à sa vraie taille. `dpi` : la finesse des photos dedans ; `points` : sa taille à l'écran. */
export async function enSvg(p: Page, o: { dpi?: number; titre?: string; points?: { l: number; h: number } } = {}): Promise<string> {
  const defs: string[] = [], corps: string[] = [];
  let n = 0;
  if (p.o.forme) defs.push(`<clipPath id="forme"><path d="${enD(p.o.forme)}"/></clipPath>`);
  for (const op of p.ops) {
    if (op.k === "decoupe") continue;
    const id = `c${n++}`, dans = op.coupe ? ` clip-path="url(#${id})"` : "";
    if (op.coupe) defs.push(`<clipPath id="${id}"><path d="${enD(op.coupe)}"/></clipPath>`);
    if (op.k === "trace") { corps.push(`<path d="${enD(op.c)}" fill="${op.couleur}"${op.pair ? ' fill-rule="evenodd"' : ""}${dans}/>`); continue; }
    const s = await pointsDe(op, o.dpi ?? 110), img = op.sur ? await s.png().toBuffer() : await s.jpeg({ quality: 82 }).toBuffer();
    corps.push(`<image x="${c3(op.boite.x)}" y="${c3(op.boite.y)}" width="${c3(op.boite.l)}" height="${c3(op.boite.h)}" preserveAspectRatio="none" href="data:image/${op.sur ? "png" : "jpeg"};base64,${img.toString("base64")}"${dans}/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c3(p.l)} ${c3(p.h)}" width="${o.points?.l ?? `${c3(p.l)}mm`}" height="${o.points?.h ?? `${c3(p.h)}mm`}" role="img"><title>${xml(o.titre ?? p.nom)}</title>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${p.o.dessous ? `<rect width="${c3(p.l)}" height="${c3(p.h)}" fill="${p.o.dessous}"/>` : ""}<g${p.o.forme ? ' clip-path="url(#forme)"' : ""}>${corps.join("")}</g></svg>`;
}
/** Ce qui se trouve déjà sous une image posée : le papier et les formes, vus par sa fenêtre. */
export const dessousDe = (p: Page, op: Extract<Op, { k: "photo" }>, points: { l: number; h: number }): Buffer => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[op.boite.x, op.boite.y, op.boite.l, op.boite.h].map(c3).join(" ")}" width="${points.l}" height="${points.h}" preserveAspectRatio="none">${p.ops.slice(0, p.ops.indexOf(op)).map((o, i) => (o.k !== "trace" ? "" : `${o.coupe ? `<clipPath id="d${i}"><path d="${enD(o.coupe)}"/></clipPath>` : ""}<path d="${enD(o.c)}" fill="${o.couleur}"${o.pair ? ' fill-rule="evenodd"' : ""}${o.coupe ? ` clip-path="url(#d${i})"` : ""}/>`)).join("")}</svg>`);
/** La même page en une image simple, à envoyer par message. */
export async function enImage(p: Page, cote = 1600): Promise<Buffer> {
  const e = cote / Math.max(p.l, p.h), points = { l: Math.round(p.l * e), h: Math.round(p.h * e) };
  const s = sharp(Buffer.from(await enSvg(p, { dpi: e * 25.4, points })), { unlimited: true }).resize({ width: points.l, height: points.h, fit: "fill" });
  return p.o.forme ? s.png().toBuffer() : s.flatten({ background: "#ffffff" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
}
