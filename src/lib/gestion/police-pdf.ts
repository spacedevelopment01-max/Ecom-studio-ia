/**
 * LES POLICES D'UN DEVIS OU D'UNE FACTURE (23 décembre 2026, engagement 9 : « avec son style »). Le document s'écrit avec les polices de la marque
 * quand elles s'y prêtent, en DM Sans sinon :
 *  - la police des titres écrit le titre et le nom de l'entreprise, si elle a toutes les lettres qu'il faut ;
 *  - celle des textes écrit le reste, si elle se lit en petit : pas une écriture à la main, ni trop large pour un tableau, des chiffres de même
 *    hauteur (un montant doit se lire d'un coup d'œil), une vraie graisse, et chaque lettre du document. Sinon, tout le texte reste en DM Sans.
 * Le fichier n'embarque que les lettres écrites : une police d'un million d'octets n'en pèse plus que quelques milliers, et le PDF reste conforme.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as opentypeModule from "opentype.js";
import type { Font } from "opentype.js";

// opentype.js : exports nommés sous Next.js, export par défaut sous Node (voir `logo-v2/construct.ts`).
const formes: Record<string, unknown> = opentypeModule;
const analyser = ("parse" in formes ? formes.parse : (formes["default"] as { parse: unknown }).parse) as (b: ArrayBuffer) => Font;
const lues = new Map<string, { octets: Buffer; f: Font }>();
/** Un fichier de `assets/fonts`, lu une seule fois. */
export function lirePolice(fichier: string): { octets: Buffer; f: Font } {
  let p = lues.get(fichier);
  if (!p) {
    const octets = readFileSync(path.join(process.cwd(), "assets/fonts", path.basename(fichier)));
    lues.set(fichier, (p = { octets, f: analyser(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer) }));
  }
  return p;
}

/** A-t-elle chaque lettre de ce texte ? Un carré vide au milieu d'un nom ne part jamais chez un client. */
export const ecritTout = (f: Font, texte: string) => [...new Set(texte)].every((c) => /\s/.test(c) || f.charToGlyph(c).index > 0);
const EXEMPLE = "Désignation, quantité, prix unitaire : 1 450,00 € pour la rénovation";
const largeur = (f: Font) => [...EXEMPLE].reduce((l, c) => l + (f.charToGlyph(c).advanceWidth ?? 0), 0) / f.unitsPerEm;
/** Se lit-elle à neuf points, dans un tableau de montants ? */
export function seLitEnPetit(f: Font, reference: Font): boolean {
  const boite = (c: string) => f.charToGlyph(c).getBoundingBox(), chiffres = [..."0123456789"].map(boite), hauts = chiffres.map((b) => b.y2), large = largeur(f) / largeur(reference);
  return boite("x").y2 / f.unitsPerEm >= 0.45 && large >= 0.85 && large <= 1.15 && Math.min(...hauts) >= 0.9 * Math.max(...hauts) && Math.min(...chiffres.map((b) => b.y1)) >= -0.06 * f.unitsPerEm;
}

/** Les tables dont un lecteur de PDF a besoin ; le reste (noms, crénage, variantes) ne sert pas ici. */
const TABLES = ["cvt ", "fpgm", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "prep"];
const somme = (b: Buffer) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (i + 4 <= b.length ? b.readUInt32BE(i) : Buffer.concat([b.subarray(i), Buffer.alloc(4)]).readUInt32BE(0))) >>> 0; return s; };
const plein = (b: Buffer) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
/**
 * La police réduite aux glyphes écrits. Leurs numéros ne changent pas (le PDF les cite) : les autres deviennent vides. Une lettre accentuée est
 * souvent faite de deux dessins : ses morceaux sont gardés avec elle. `null` : ce n'est pas une police à contours TrueType, on la garde entière.
 */
export function reduire(octets: Buffer, ecrits: Iterable<number>): Buffer | null {
  const tables = new Map<string, Buffer>();
  for (let i = 0, n = octets.readUInt16BE(4); i < n; i++) { const o = 12 + i * 16, debut = octets.readUInt32BE(o + 8); tables.set(octets.toString("latin1", o, o + 4), octets.subarray(debut, debut + octets.readUInt32BE(o + 12))); }
  const glyf = tables.get("glyf"), loca = tables.get("loca"), maxp = tables.get("maxp"), hhea = tables.get("hhea");
  if (!glyf || !loca || !maxp || !hhea || !tables.has("head") || !tables.has("hmtx")) return null;
  const head = Buffer.from(tables.get("head")!), nombre = maxp.readUInt16BE(4), long = head.readInt16BE(50) === 1, ou = (g: number) => (long ? loca.readUInt32BE(g * 4) : loca.readUInt16BE(g * 2) * 2);
  const gardes = new Set<number>([0, ...ecrits].filter((g) => g < nombre));
  for (const g of gardes) {
    const debut = ou(g);
    if (ou(g + 1) <= debut || glyf.readInt16BE(debut) >= 0) continue;
    for (let p = debut + 10, suite = true; suite; ) {
      const f = glyf.readUInt16BE(p);
      gardes.add(glyf.readUInt16BE(p + 2));
      p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
      suite = !!(f & 0x20);
    }
  }
  const dessins: Buffer[] = [], adresses = Buffer.alloc((nombre + 1) * 4), mesures = Buffer.from(tables.get("hmtx")!), avances = hhea.readUInt16BE(34);
  let position = 0;
  for (let g = 0; g < nombre; g++) {
    adresses.writeUInt32BE(position, g * 4);
    if (gardes.has(g)) { const d = plein(glyf.subarray(ou(g), ou(g + 1))); dessins.push(d); position += d.length; }
    // La dernière avance vaut pour tous les glyphes qui suivent : elle reste.
    else if (g < avances - 1) mesures.writeUInt32BE(0, g * 4);
  }
  adresses.writeUInt32BE(position, nombre * 4);
  head.writeInt16BE(1, 50);
  head.writeUInt32BE(0, 8);
  const neuves: Record<string, Buffer | undefined> = { ...Object.fromEntries(tables), glyf: Buffer.concat(dessins), loca: adresses, head, hmtx: mesures }, gardees = TABLES.filter((t) => neuves[t]);
  const n = gardees.length, puissance = 2 ** Math.floor(Math.log2(n)), entete = Buffer.alloc(12 + n * 16), corps: Buffer[] = [];
  entete.writeUInt32BE(0x00010000, 0);
  entete.writeUInt16BE(n, 4);
  entete.writeUInt16BE(puissance * 16, 6);
  entete.writeUInt16BE(Math.log2(puissance), 8);
  entete.writeUInt16BE((n - puissance) * 16, 10);
  let place = entete.length, tete = 0;
  gardees.forEach((t, i) => {
    const b = neuves[t]!, o = 12 + i * 16;
    entete.write(t, o, "latin1");
    entete.writeUInt32BE(somme(b), o + 4);
    entete.writeUInt32BE(place, o + 8);
    entete.writeUInt32BE(b.length, o + 12);
    if (t === "head") tete = place;
    corps.push(plein(b));
    place += plein(b).length;
  });
  const sortie = Buffer.concat([entete, ...corps]);
  sortie.writeUInt32BE((0xb1b0afba - somme(sortie)) >>> 0, tete + 8);
  return sortie;
}
/** « KQZTRB+DMSans-Bold » : six lettres tirées des glyphes gardés, la marque d'une police réduite dans un PDF. */
export const nomReduit = (nom: string, ecrits: number[]) => [...createHash("sha256").update(nom + ":" + ecrits.join(",")).digest().subarray(0, 6)].map((x) => String.fromCharCode(65 + (x % 26))).join("") + "+" + nom;
