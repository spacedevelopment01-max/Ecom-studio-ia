/**
 * LE PDF D'UN DOCUMENT COMMERCIAL, écrit par le Studio sans service payant ni bibliothèque de plus : A4, polices de la marque ou
 * du Studio incorporées (`police-pdf.ts`), logo du client, et le format PDF/A-3 (norme ISO 19005-3), celui que demande une facture électronique
 * mixte. Le fichier de données « factur-x.xml » est joint à l'intérieur quand il existe.
 */
import { createHash } from "node:crypto";
import { zlibSync } from "fflate";
import type { Font } from "opentype.js";
import sharp from "sharp";
import type { Contenu } from "./contenu";
import { ecritTout, lirePolice, nomReduit, reduire, seLitEnPetit } from "./police-pdf";

/** `n` : le nom de la police dans le fichier ; `glyphes` : les lettres écrites, les seules embarquées. */
type Police = { nom: string; octets: Buffer; f: Font; glyphes: Map<number, string> };
const police = (fichier: string): Police => ({ nom: fichier.replace(/\.ttf$/i, "").replace(/[^A-Za-z0-9-]/g, ""), ...lirePolice(fichier), glyphes: new Map() });
/** Les deux graisses du Studio, quand la marque n'en a pas qui conviennent. */
const SECOURS = { r: "DMSans-400.ttf", b: "DMSans-700.ttf" };
const L = 595.28,
  H = 841.89,
  MARGE = 46,
  LARGE = L - 2 * MARGE;
const n = (x: number) => (Math.round(x * 100) / 100).toString();
const propre = (s: string) =>
  s
    .replace(/[\u202f\u00a0\u2009\t]/g, " ")
    .replace(/\u2212/g, "–")
    .replace(/[\u0000-\u0009\u000b-\u001f\u200b-\u200f\ufeff]/g, "");
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `titres` et `textes` : les fichiers des polices de la marque (`assets/fonts`), gardés seulement s'ils conviennent à ce document. */
export type Habillage = { logo?: Buffer | null; couleur?: string; titres?: string; textes?: { r: string; b: string } };
export type Joint = { nom: string; octets: Buffer; profil: string };

/** Une couleur de marque lisible sur blanc ; trop claire, le vert sombre du Studio la remplace. */
export function encre(couleur?: string): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(couleur ?? "");
  const rvb = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : [];
  const l = rvb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = l.length ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : 1;
  return 1.05 / (lum + 0.05) >= 4.5 ? (rvb as [number, number, number]) : [0.08, 0.27, 0.215];
}

/** Texte normal, gras, et titre dans la police des titres de la marque. */
type Voix = "r" | "b" | "t";
class Feuille {
  pages: string[][] = [];
  y = 0;
  constructor(readonly teinte: [number, number, number], readonly polices: Record<Voix, Police>) {
    this.page();
  }
  page() {
    this.pages.push([]);
    this.y = MARGE;
  }
  place(h: number) {
    if (this.y + h > H - 62) {
      this.page();
      return true;
    }
    return false;
  }
  largeur(s: string, taille: number, p: Voix = "r") {
    const f = this.polices[p].f;
    let l = 0;
    for (const c of propre(s)) l += f.charToGlyph(c).advanceWidth ?? 0;
    return (l / f.unitsPerEm) * taille;
  }
  /** De combien ces lettres descendent sous la ligne, en part de leur taille. */
  jambe(s: string, p: Voix) {
    const f = this.polices[p].f;
    return Math.max(0, ...[...propre(s)].map((c) => -f.charToGlyph(c).getBoundingBox().y1)) / f.unitsPerEm;
  }
  couper(s: string, large: number, taille: number, p: Voix = "r") {
    const sortie: string[] = [];
    for (const para of propre(s).split("\n")) {
      let ligne = "";
      for (let mot of para.split(" ")) {
        while (this.largeur(mot, taille, p) > large) {
          let k = mot.length - 1;
          while (k > 1 && this.largeur(mot.slice(0, k), taille, p) > large) k--;
          if (ligne) sortie.push(ligne);
          ligne = "";
          sortie.push(mot.slice(0, k));
          mot = mot.slice(k);
        }
        const essai = ligne ? ligne + " " + mot : mot;
        if (this.largeur(essai, taille, p) > large) {
          sortie.push(ligne);
          ligne = mot;
        } else ligne = essai;
      }
      sortie.push(ligne);
    }
    return sortie;
  }
  texte(
    s: string,
    x: number,
    y: number,
    taille: number,
    o: { p?: Voix; droite?: boolean; couleur?: [number, number, number]; page?: number } = {},
  ) {
    const p = this.polices[o.p ?? "r"],
      net = propre(s);
    let hex = "";
    for (const c of net) {
      const g = p.f.charToGlyph(c);
      const i = g.index || p.f.charToGlyph(" ").index;
      p.glyphes.set(i, g.index ? c : " ");
      hex += i.toString(16).padStart(4, "0");
    }
    const gauche = o.droite ? x - this.largeur(net, taille, o.p) : x;
    this.pages[o.page ?? this.pages.length - 1].push(
      `BT ${(o.couleur ?? [0.1, 0.13, 0.2]).map(n).join(" ")} rg /${(o.p ?? "r").toUpperCase()} ${n(taille)} Tf 1 0 0 1 ${n(gauche)} ${n(H - y)} Tm <${hex}> Tj ET`,
    );
  }
  trait(y: number, epais = 0.6, couleur: number[] = [0.82, 0.85, 0.88], x1 = MARGE, x2 = L - MARGE) {
    this.pages.at(-1)!.push(`${couleur.map(n).join(" ")} RG ${n(epais)} w ${n(x1)} ${n(H - y)} m ${n(x2)} ${n(H - y)} l S`);
  }
  fond(x: number, y: number, l: number, h: number, couleur: number[]) {
    this.pages.at(-1)!.push(`${couleur.map(n).join(" ")} rg ${n(x)} ${n(H - y - h)} ${n(l)} ${n(h)} re f`);
  }
  /** Un paragraphe qui passe à la page suivante sans rien perdre. */
  paragraphe(
    s: string,
    taille: number,
    o: { p?: Voix; x?: number; large?: number; couleur?: [number, number, number] } = {},
  ) {
    const inter = taille * 1.42;
    for (const l of this.couper(s, o.large ?? LARGE, taille, o.p)) {
      this.place(inter);
      this.y += inter;
      if (l) this.texte(l, o.x ?? MARGE, this.y, taille, o);
    }
  }
}

async function logoEnPixels(logo?: Buffer | null) {
  if (!logo) return null;
  try {
    // PDF/A-3 accepte la transparence, mais un fond blanc se lit partout pareil.
    const img = sharp(logo, { density: 300 }).trim().flatten({ background: "#ffffff" }).resize({
      width: 720,
      height: 260,
      fit: "inside",
      withoutEnlargement: true,
    });
    const { data, info } = await img.removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    return info.channels === 3 && info.width > 8 ? { data, l: info.width, h: info.height } : null;
  } catch {
    return null;
  }
}

/** Les polices de ce document : celles de la marque si elles écrivent chaque lettre et se lisent, sinon DM Sans. Une seule décision par document. */
function lesPolices(c: Contenu, h: Habillage | undefined): Record<Voix, Police> {
  const secours = { r: police(SECOURS.r), b: police(SECOURS.b) };
  const essayer = (fichier: string | undefined, bon: (f: Font) => boolean): Police | null => { try { const p = fichier ? police(fichier) : null; return p && bon(p.f) ? p : null; } catch { return null; } };
  const tout = propre([...Object.values(c).filter((x) => typeof x === "string"), ...c.colonnes, ...c.lignes.flat(), ...c.sommes.flatMap((x) => [x.nom, x.valeur])].join(" ") + " N° Document de travail, à ne pas transmettre · Émetteur Page sur 0123456789"), titres = propre([c.nom, c.emetteur.split("\n")[0], c.formulaire.split("\n")[0]].join(" "));
  const r = essayer(h?.textes?.r, (x) => seLitEnPetit(x, secours.r.f) && ecritTout(x, tout)), b = r && essayer(h?.textes?.b, (x) => ecritTout(x, tout));
  const texte = r && b ? { r, b } : secours;
  return { ...texte, t: essayer(h?.titres, (x) => ecritTout(x, titres)) ?? texte.b };
}

export async function pdf(c: Contenu, o: { habillage?: Habillage; joint?: Joint | null; date?: Date } = {}): Promise<Buffer> {
  const teinte = encre(o.habillage?.couleur),
    f = new Feuille(teinte, lesPolices(c, o.habillage)),
    gris: [number, number, number] = [0.36, 0.4, 0.47],
    pale = teinte.map((x) => 0.93 + x * 0.07);
  const logo = await logoEnPixels(o.habillage?.logo);

  // L'en-tête : le logo ou le nom à gauche, le titre à droite.
  let bas = MARGE + 24;
  if (logo) {
    const e = Math.min(165 / logo.l, 56 / logo.h),
      l = logo.l * e,
      h = logo.h * e;
    f.pages[0].push(`q ${n(l)} 0 0 ${n(h)} ${n(MARGE)} ${n(H - MARGE - h)} cm /Logo Do Q`);
    bas = Math.max(bas, MARGE + h);
  } else {
    const nom = f.couper(c.emetteur.split("\n")[0], 250, 15, "t").slice(0, 2);
    nom.forEach((x, i) => f.texte(x, MARGE, MARGE + 16 + i * 19, 15, { p: "t", couleur: teinte }));
  }
  // Une police de titre très large se réduit : « Facture d'acompte » ne touche jamais le logo. Une écriture aux longues jambes pousse la ligne d'après.
  const taille = Math.min(21, (21 * 240) / f.largeur(c.nom, 21, "t"));
  f.texte(c.nom, L - MARGE, MARGE + 18, taille, { p: "t", droite: true, couleur: teinte });
  let yd = MARGE + 18 + Math.max(17, f.jambe(c.nom, "t") * taille + 10.5);
  for (const s of [c.numero ? "N° " + c.numero : "Document de travail, à ne pas transmettre", c.date, c.delai].filter(Boolean)) {
    f.texte(s, L - MARGE, yd, 9.5, { droite: true, p: s === c.delai ? "b" : "r", couleur: s === c.delai ? undefined : gris });
    yd += 14;
  }
  f.y = Math.max(bas, yd) + 10;
  f.trait(f.y, 1.6, teinte);
  f.y += 8;

  // Émetteur et client côte à côte.
  const col = (LARGE - 26) / 2;
  const blocs = [c.emetteur, c.destinataire].map((s) => {
    const [tete, ...suite] = s.split("\n");
    return { tete: f.couper(tete, col, 10.5, "b"), suite: f.couper(suite.join("\n"), col, 9) };
  });
  const y0 = f.y;
  let fin = y0;
  blocs.forEach((b, i) => {
    const x = MARGE + i * (col + 26);
    let y = y0 + 13;
    f.texte(i ? "Client" : "Émetteur", x, y, 8, { couleur: teinte, p: "b" });
    for (const l of b.tete) f.texte(l, x, (y += 15), 10.5, { p: "b" });
    for (const l of b.suite) f.texte(l, x, (y += 12.6), 9);
    fin = Math.max(fin, y);
  });
  f.y = fin + 10;
  const [objet, ...details] = c.operation.split("\n");
  f.paragraphe(objet, 11.5, { p: "b" });
  if (details.length) f.paragraphe(details.join("\n"), 9, { couleur: gris });
  f.y += 12;

  // Le tableau. La désignation prend la place restante, les nombres s'alignent à droite.
  const autres = c.colonnes.slice(1).map((nom, i) => {
    const l = Math.max(f.largeur(nom, 8.5, "b"), ...c.lignes.map((x) => f.largeur(x[i + 1], 9))) + 14;
    return Math.min(l, 112);
  });
  const large = [LARGE - autres.reduce((a, b) => a + b, 0) - 16, ...autres];
  const bords = large.reduce<number[]>((a, l, i) => [...a, (a.at(-1) ?? MARGE + 8) + (i ? l : l)], []);
  const tete = () => {
    f.fond(MARGE, f.y, LARGE, 21, pale);
    c.colonnes.forEach((nom, i) =>
      i
        ? f.texte(nom, bords[i], f.y + 14, 8.5, { p: "b", droite: true, couleur: teinte })
        : f.texte(nom, MARGE + 8, f.y + 14, 8.5, { p: "b", couleur: teinte }),
    );
    f.y += 21;
  };
  f.place(60);
  tete();
  for (const ligne of c.lignes) {
    const cellules = ligne.map((s, i) => f.couper(s, (i ? large[i] - 10 : large[0] - 8), 9));
    const h = Math.max(...cellules.map((x) => x.length)) * 12.4 + 11;
    if (f.place(h)) tete();
    cellules.forEach((ls, i) =>
      ls.forEach((s, k) =>
        i
          ? f.texte(s, bords[i], f.y + 14.5 + k * 12.4, 9, { droite: true })
          : f.texte(s, MARGE + 8, f.y + 14.5 + k * 12.4, 9),
      ),
    );
    f.y += h;
    f.trait(f.y);
  }

  // Les totaux, gardés ensemble.
  const lt = 290,
    xt = L - MARGE - lt;
  const blocsSommes = c.sommes.map((s) => ({ ...s, l: f.couper(s.nom, lt - 100, s.fort ? 12 : 9.2, s.fort ? "b" : "r") }));
  f.y += 8;
  f.place(blocsSommes.reduce((a, s) => a + (s.fort ? 32 : s.l.length * 12 + 5), 0));
  for (const s of blocsSommes) {
    if (s.fort) {
      f.y += 5;
      f.fond(xt, f.y, lt, 27, pale);
      f.texte(s.nom, xt + 10, f.y + 18, 12, { p: "b", couleur: teinte });
      f.texte(s.valeur, L - MARGE - 10, f.y + 18, 13, { p: "b", droite: true, couleur: teinte });
      f.y += 27;
    } else {
      s.l.forEach((x, i) => f.texte(x, xt + 10, f.y + 12 + i * 12, 9.2, { couleur: gris }));
      f.texte(s.valeur, L - MARGE - 10, f.y + 12, 9.2, { droite: true });
      f.y += s.l.length * 12 + 5;
    }
  }
  if (c.accord) {
    f.place(c.signe ? 30 : 84);
    f.y += 18;
    f.texte(c.accord, xt + 10, f.y, 9.2, { p: "b" });
    f.y += c.signe ? 6 : 62;
  }
  f.y += 14;
  f.place(40);
  f.trait(f.y, 0.6);
  f.y += 4;
  f.paragraphe(c.conditions, 8.2, { couleur: gris });
  if (c.formulaire) {
    f.page();
    const [t, ...suite] = c.formulaire.split("\n");
    f.paragraphe(t, 13, { p: "t", couleur: teinte });
    for (const s of suite) {
      f.y += 9;
      f.paragraphe(s, 9.5);
    }
  }
  const pied = [c.emetteur.split("\n")[0], c.titre].join(" · ");
  f.pages.forEach((_, i) => {
    f.texte(f.couper(pied, LARGE - 70, 7.5)[0], MARGE, H - 30, 7.5, { couleur: gris, page: i });
    f.texte(`Page ${i + 1} sur ${f.pages.length}`, L - MARGE, H - 30, 7.5, { couleur: gris, droite: true, page: i });
  });
  return assembler(f, c, logo, o.joint ?? null, o.date ?? new Date());
}

/** Un profil de couleurs sRGB minimal et complet (ICC version 2), pour que les couleurs soient les mêmes partout. */
function profilSrgb() {
  const s15 = (x: number) => {
    const b = Buffer.alloc(4);
    b.writeInt32BE(Math.round(x * 65536));
    return b;
  };
  const xyz = (...v: number[]) => Buffer.concat([Buffer.from("XYZ \0\0\0\0", "latin1"), ...v.map(s15)]);
  const texte = (s: string) => Buffer.concat([Buffer.from("text\0\0\0\0", "latin1"), Buffer.from(s + "\0", "latin1")]);
  const nom = "sRGB";
  const desc = Buffer.alloc(12 + nom.length + 1 + 4 + 4 + 2 + 1 + 67);
  desc.write("desc", 0, "latin1");
  desc.writeUInt32BE(nom.length + 1, 8);
  desc.write(nom, 12, "latin1");
  const points = 1024,
    curv = Buffer.alloc(12 + points * 2);
  curv.write("curv", 0, "latin1");
  curv.writeUInt32BE(points, 8);
  for (let i = 0; i < points; i++) {
    const x = i / (points - 1);
    curv.writeUInt16BE(Math.round(65535 * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)), 12 + i * 2);
  }
  const tags: [string, Buffer][] = [
    ["desc", desc],
    ["cprt", texte("Domaine public")],
    ["wtpt", xyz(0.9642, 1, 0.8249)],
    ["rXYZ", xyz(0.4361, 0.2225, 0.0139)],
    ["gXYZ", xyz(0.3851, 0.7169, 0.0971)],
    ["bXYZ", xyz(0.1431, 0.0606, 0.7141)],
    ["rTRC", curv],
    ["gTRC", curv],
    ["bTRC", curv],
  ];
  const table = Buffer.alloc(4 + tags.length * 12);
  table.writeUInt32BE(tags.length, 0);
  let position = 128 + table.length;
  const corps: Buffer[] = [];
  tags.forEach(([cle, v], i) => {
    const plein = Buffer.concat([v, Buffer.alloc((4 - (v.length % 4)) % 4)]);
    table.write(cle, 4 + i * 12, "latin1");
    table.writeUInt32BE(position, 8 + i * 12);
    table.writeUInt32BE(v.length, 12 + i * 12);
    corps.push(plein);
    position += plein.length;
  });
  const tete = Buffer.alloc(128);
  tete.writeUInt32BE(position, 0);
  tete.writeUInt32BE(0x02100000, 8);
  tete.write("mntrRGB XYZ ", 12, "latin1");
  [2026, 1, 1, 0, 0, 0].forEach((x, i) => tete.writeUInt16BE(x, 24 + i * 2));
  tete.write("acsp", 36, "latin1");
  [0.9642, 1, 0.8249].forEach((x, i) => s15(x).copy(tete, 68 + i * 4));
  return Buffer.concat([tete, table, ...corps]);
}

function assembler(
  f: Feuille,
  c: Contenu,
  logo: { data: Buffer; l: number; h: number } | null,
  joint: Joint | null,
  date: Date,
) {
  const objets: Buffer[] = [];
  const ajouter = (x: string | Buffer) => objets.push(typeof x === "string" ? Buffer.from(x, "latin1") : x);
  const flux = (dico: string, octets: Uint8Array, compresser = true) => {
    const corps = compresser ? zlibSync(octets, { level: 9, mtime: 0 } as never) : octets;
    return ajouter(
      Buffer.concat([
        Buffer.from(`<<${dico}${compresser ? "/Filter/FlateDecode" : ""}/Length ${corps.length}>>\nstream\n`, "latin1"),
        Buffer.from(corps),
        Buffer.from("\nendstream", "latin1"),
      ]),
    );
  };
  const unicode = (s: string) => "<FEFF" + Buffer.from(propre(s), "utf16le").swap16().toString("hex").toUpperCase() + ">";
  ajouter(""); // 1 : catalogue
  ajouter(""); // 2 : pages
  const refs: Record<string, number> = {};
  for (const [cle, p] of [
    ["R", f.polices.r],
    ["B", f.polices.b],
    // Sans police de titre à elle, la marque prend le gras du texte : une seule police dans le fichier.
    ...(f.polices.t === f.polices.b ? [] : [["T", f.polices.t] as const]),
  ] as const) {
    const u = 1000 / p.f.unitsPerEm,
      os2 = p.f.tables.os2,
      head = p.f.tables.head;
    const ids = [...p.glyphes.keys()].sort((a, b) => a - b),
      reduite = reduire(p.octets, ids),
      nom = reduite ? nomReduit(p.nom, ids) : p.nom;
    const fichier = flux(`/Length1 ${(reduite ?? p.octets).length}`, reduite ?? p.octets);
    const desc = ajouter(
      `<</Type/FontDescriptor/FontName/${nom}/Flags 32/FontBBox[${[head.xMin, head.yMin, head.xMax, head.yMax].map((x: number) => Math.round(x * u)).join(" ")}]/ItalicAngle 0/Ascent ${Math.round(p.f.ascender * u)}/Descent ${Math.round(p.f.descender * u)}/CapHeight ${Math.round((os2.sCapHeight || 700) * u)}/StemV ${cle === "R" ? 80 : 140}/FontFile2 ${fichier} 0 R>>`,
    );
    const w = ids.map((i) => `${i}[${Math.round((p.f.glyphs.get(i).advanceWidth ?? 0) * u * 100) / 100}]`).join("");
    const cid = ajouter(
      `<</Type/Font/Subtype/CIDFontType2/BaseFont/${nom}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/CIDToGIDMap/Identity/DW 500/W[${w}]>>`,
    );
    const paires = ids.map(
      (i) => `<${i.toString(16).padStart(4, "0")}> <${Buffer.from(p.glyphes.get(i)!, "utf16le").swap16().toString("hex")}>`,
    );
    let cmap =
      "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n";
    for (let i = 0; i < paires.length; i += 100) {
      const lot = paires.slice(i, i + 100);
      cmap += `${lot.length} beginbfchar\n${lot.join("\n")}\nendbfchar\n`;
    }
    cmap += "endcmap CMapName currentdict /CMap defineresource pop end end";
    const versTexte = flux("", Buffer.from(cmap, "latin1"));
    refs[cle] = ajouter(
      `<</Type/Font/Subtype/Type0/BaseFont/${nom}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${versTexte} 0 R>>`,
    );
  }
  const image = logo
    ? flux(
        `/Type/XObject/Subtype/Image/Width ${logo.l}/Height ${logo.h}/ColorSpace/DeviceRGB/BitsPerComponent 8`,
        logo.data,
      )
    : 0;
  const ressources = ajouter(
    `<</Font<<${Object.entries({ T: refs.B, ...refs }).map(([cle, x]) => `/${cle} ${x} 0 R`).join("")}>>${image ? `/XObject<</Logo ${image} 0 R>>` : ""}/ProcSet[/PDF/Text/ImageC]>>`,
  );
  const pages = f.pages.map((ops) => {
    const contenu = flux("", Buffer.from(ops.join("\n"), "latin1"));
    return ajouter(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(L)} ${n(H)}]/Resources ${ressources} 0 R/Contents ${contenu} 0 R>>`,
    );
  });
  const icc = flux("/N 3", profilSrgb());
  const sortie = ajouter(
    `<</Type/OutputIntent/S/GTS_PDFA1/OutputConditionIdentifier(sRGB)/Info(sRGB IEC61966-2.1)/DestOutputProfile ${icc} 0 R>>`,
  );
  const iso = date.toISOString().slice(0, 19) + "Z",
    dpdf = "D:" + iso.replace(/[-:TZ]/g, "") + "Z",
    titre = propre(c.titre),
    auteur = propre(c.emetteur.split("\n")[0]);
  let fichierJoint = 0;
  if (joint) {
    const donnees = flux(
      `/Type/EmbeddedFile/Subtype/text#2Fxml/Params<</ModDate(${dpdf})/Size ${joint.octets.length}>>`,
      joint.octets,
    );
    fichierJoint = ajouter(
      `<</Type/Filespec/F(${joint.nom})/UF(${joint.nom})/AFRelationship/Alternative/Desc ${unicode("Données de la facture, format Factur-X")}/EF<</F ${donnees} 0 R/UF ${donnees} 0 R>>>>`,
    );
  }
  const xmp = `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xml(titre)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xml(auteur)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><pdf:Producer>E-COM STUDIO IA</pdf:Producer><xmp:CreatorTool>E-COM STUDIO IA</xmp:CreatorTool><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate></rdf:Description>
${
  joint
    ? `<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${[
        ["DocumentFileName", "The name of the embedded XML document"],
        ["DocumentType", "The type of the hybrid document in capital letters, e.g. INVOICE or ORDER"],
        ["Version", "The actual version of the standard applying to the embedded XML document"],
        ["ConformanceLevel", "The conformance level of the embedded XML document"],
      ]
        .map(
          ([x, d]) =>
            `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${x}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${d}</pdfaProperty:description></rdf:li>`,
        )
        .join("")}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>${joint.nom}</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>${joint.profil}</fx:ConformanceLevel></rdf:Description>`
    : ""
}
</rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  const meta = flux("/Type/Metadata/Subtype/XML", Buffer.from(xmp, "utf8"), false);
  const info = ajouter(
    `<</Title ${unicode(titre)}/Author ${unicode(auteur)}/Producer(E-COM STUDIO IA)/Creator(E-COM STUDIO IA)/CreationDate(${dpdf})/ModDate(${dpdf})>>`,
  );
  objets[0] = Buffer.from(
    `<</Type/Catalog/Pages 2 0 R/Lang(fr-FR)/Metadata ${meta} 0 R/OutputIntents[${sortie} 0 R]/ViewerPreferences<</DisplayDocTitle true>>${fichierJoint ? `/AF[${fichierJoint} 0 R]/Names<</EmbeddedFiles<</Names[(${joint!.nom}) ${fichierJoint} 0 R]>>>>` : ""}>>`,
    "latin1",
  );
  objets[1] = Buffer.from(
    `<</Type/Pages/Kids[${pages.map((p) => p + " 0 R").join(" ")}]/Count ${pages.length}>>`,
    "latin1",
  );
  const morceaux: Buffer[] = [Buffer.from("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let position = morceaux[0].length;
  const adresses = objets.map((o, i) => {
    const bloc = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), o, Buffer.from("\nendobj\n", "latin1")]);
    const ici = position;
    morceaux.push(bloc);
    position += bloc.length;
    return ici;
  });
  const cle = createHash("md5").update(Buffer.concat(morceaux)).digest("hex");
  morceaux.push(
    Buffer.from(
      `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${adresses.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${objets.length + 1}/Root 1 0 R/Info ${info} 0 R/ID[<${cle}><${cle}>]>>\nstartxref\n${position}\n%%EOF\n`,
      "latin1",
    ),
  );
  return Buffer.concat(morceaux);
}
