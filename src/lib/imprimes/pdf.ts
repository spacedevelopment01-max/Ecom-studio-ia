/**
 * LE FICHIER DE L'IMPRIMEUR (23 décembre 2026, engagement 14) : la vraie taille, les couleurs en quatre encres, le fond perdu, les traits de
 * coupe, et les trois boîtes que lisent ses machines (papier, fond perdu, coupe). Aucune police à fournir : les mots sont des contours.
 * Aucune transparence : un logo en image emporte avec lui ce qui se trouve dessous, dans les mêmes encres, et son cadre ne se voit pas.
 */
import { createHash } from "node:crypto";
import { zlibSync } from "fflate";
import sharp from "sharp";
import { deplacer, dessousDe, ligneEnTraces, pointsDe, police, type Cmd, type Op, type Page } from "./dessin";

const MM = 72 / 25.4;
/** Autour du fond perdu, la place des traits de coupe et de la ligne d'information. */
const TOUR = 8;
const n4 = (x: number) => String(Math.round(x * 1000) / 1000);
const hexa = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Les couleurs dans les quatre encres, par la même conversion que les photos : un logo posé sur un aplat ne montre jamais son cadre. */
async function encres(couleurs: string[]): Promise<Map<string, number[]>> {
  const l = [...new Set(couleurs)], out = new Map<string, number[]>();
  if (!l.length) return out;
  const d = await sharp(Buffer.from(l.flatMap(hexa)), { raw: { width: l.length, height: 1, channels: 3 } }).toColourspace("cmyk").raw().toBuffer();
  l.forEach((c, i) => out.set(c, [...d.subarray(i * 4, i * 4 + 4)].map((v) => v / 255)));
  return out;
}
/** Un texte presque noir s'imprime à l'encre noire seule : quatre encres superposées sur une petite lettre baveraient. */
export function noirSeul(c: string): number[] | null {
  const v = hexa(c), haut = Math.max(...v), moyenne = v.reduce((a, b) => a + b, 0) / 3;
  return haut <= 72 && haut - Math.min(...v) <= 30 ? [0, 0, 0, Math.min(1, 1 - (moyenne / 255) * 0.6)] : null;
}

export async function enPdf(pages: Page[], o: { titre: string; auteur: string; date?: Date; /** La ligne écrite hors de la coupe, pour l'imprimeur. */ note?: (p: Page) => string }): Promise<Buffer> {
  const objets: Buffer[] = [], ajouter = (x: string | Buffer) => objets.push(typeof x === "string" ? Buffer.from(x, "latin1") : x);
  const flux = (dico: string, octets: Uint8Array, compresser = true) => {
    const corps = compresser ? zlibSync(octets, { level: 9 }) : octets;
    return ajouter(Buffer.concat([Buffer.from(`<<${dico}${compresser ? "/Filter/FlateDecode" : ""}/Length ${corps.length}>>\nstream\n`, "latin1"), Buffer.from(corps), Buffer.from("\nendstream", "latin1")]));
  };
  ajouter(""); ajouter(""); // 1 : catalogue ; 2 : pages
  const cmjn = await encres(pages.flatMap((p) => p.ops.flatMap((x) => (x.k === "trace" ? [x.couleur] : []))));
  const coupe = ajouter("[/Separation/CutContour/DeviceCMYK<</FunctionType 2/Domain[0 1]/C0[0 0 0 0]/C1[0 1 0 0]/N 1>>]");
  const numeros: number[] = [];
  for (const p of pages) {
    const f = p.o.fondPerdu, m = f + TOUR, L = (p.l + 2 * m) * MM, H = (p.h + 2 * m) * MM;
    const X = (x: number) => n4((x + m) * MM), Y = (y: number) => n4(H - (y + m) * MM);
    const tracer = (c: Cmd[]) => c.map((k) => { if (k[0] === "Z") return "h"; const v = k.slice(1) as number[]; return v.map((q, i) => (i % 2 ? Y(q) : X(q))).join(" ") + (k[0] === "M" ? " m" : k[0] === "L" ? " l" : " c"); }).join("\n");
    // Rien ne déborde du fond perdu : la place des traits de coupe reste blanche.
    const ops: string[] = ["q", tracer([["M", -f, -f], ["L", p.l + f, -f], ["L", p.l + f, p.h + f], ["L", -f, p.h + f], ["Z"]]), "W n"], images: [string, number][] = [];
    let derniere = "";
    for (const op of p.ops) {
      if (op.k === "decoupe") continue;
      const dans = op.coupe ? ["q", tracer(op.coupe), "W n"] : [];
      if (op.k === "trace") {
        // Le noir fin s'imprime par-dessus la couleur, sans la percer : aucun filet blanc autour des lettres si une encre se décale.
        const noir = op.fin ? noirSeul(op.couleur) : null, e = `${(noir ?? cmjn.get(op.couleur)!).map(n4).join(" ")} k /${noir ? "Dessus" : "Normal"} gs`;
        if (e !== derniere) ops.push(e);
        derniere = e;
        ops.push(...dans, tracer(op.c), op.pair ? "f*" : "f", ...(op.coupe ? ["Q"] : []));
        continue;
      }
      const nom = `I${images.length}`, b = op.boite;
      images.push([nom, await image(p, op, flux)]);
      ops.push(...(dans.length ? dans : ["q"]), `${n4(b.l * MM)} 0 0 ${n4(b.h * MM)} ${X(b.x)} ${Y(b.y + b.h)} cm /${nom} Do`, "Q");
    }
    ops.push("Q");
    // Le trait que suit la machine à découper : une encre à part, au nom que toutes connaissent, qui ne s'imprime pas.
    for (const op of p.ops) if (op.k === "decoupe") ops.push("/Coupe CS 1 SCN 0.25 w", tracer(op.c), "S");
    // Les traits de coupe : aux quatre coins, hors du fond perdu, dans les quatre encres pour servir aussi de repère.
    const a = f + 1.5, b = a + 5;
    ops.push("1 1 1 1 K 0.25 w", ...[[0, -1], [p.l, 1]].flatMap(([x, sx]) => [[0, -1], [p.h, 1]].flatMap(([y, sy]) => [`${X(x + sx * a)} ${Y(y)} m ${X(x + sx * b)} ${Y(y)} l S`, `${X(x)} ${Y(y + sy * a)} m ${X(x)} ${Y(y + sy * b)} l S`])));
    const note = o.note?.(p);
    if (note) { const t = ligneEnTraces(note, { police: police("DMSans-400.ttf"), taille: 5, couleur: "#000000" }), e = Math.min(1, (p.l - 6) / t.l); ops.push("0 0 0 0.8 k", tracer(deplacer(t.c, e, 3, p.h + f + 5.2)), "f"); }
    const contenu = flux("", Buffer.from(ops.join("\n"), "latin1")), boite = (d: number) => `[${[X(-d), Y(p.h + d), X(p.l + d), Y(-d)].join(" ")}]`;
    numeros.push(ajouter(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n4(L)} ${n4(H)}]/BleedBox${boite(f)}/TrimBox${boite(0)}/Resources<</ColorSpace<</Coupe ${coupe} 0 R>>/ExtGState<</Dessus<</OP true/op true/OPM 1>>/Normal<</OP false/op false/OPM 0>>>>${images.length ? `/XObject<<${images.map(([k, i]) => `/${k} ${i} 0 R`).join("")}>>` : ""}/ProcSet[/PDF/ImageC]>>/Contents ${contenu} 0 R>>`));
  }
  const texte = (s: string) => "<FEFF" + Buffer.from(s, "utf16le").swap16().toString("hex").toUpperCase() + ">", quand = "D:" + (o.date ?? new Date()).toISOString().slice(0, 19).replace(/[-:T]/g, "") + "Z";
  const info = ajouter(`<</Title ${texte(o.titre)}/Author ${texte(o.auteur)}/Producer(E-COM STUDIO IA)/Creator(E-COM STUDIO IA)/CreationDate(${quand})/ModDate(${quand})/Trapped/False>>`);
  objets[0] = Buffer.from("<</Type/Catalog/Pages 2 0 R/Lang(fr-FR)>>", "latin1");
  objets[1] = Buffer.from(`<</Type/Pages/Kids[${numeros.map((x) => `${x} 0 R`).join(" ")}]/Count ${numeros.length}>>`, "latin1");
  const sortie: Buffer[] = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let position = sortie[0].length;
  const adresses = objets.map((x, i) => { const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), x, Buffer.from("\nendobj\n", "latin1")]), ici = position; sortie.push(b); position += b.length; return ici; });
  const cle = createHash("md5").update(Buffer.concat(sortie)).digest("hex");
  sortie.push(Buffer.from(`xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${adresses.map((a) => `${String(a).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objets.length + 1}/Root 1 0 R/Info ${info} 0 R/ID[<${cle}><${cle}>]>>\nstartxref\n${position}\n%%EOF\n`, "latin1"));
  return Buffer.concat(sortie);
}

/** Une photo part en quatre encres, à 300 points par pouce au plus ; un logo, sans aucune perte, posé sur sa couleur. */
async function image(p: Page, op: Extract<Op, { k: "photo" }>, flux: (dico: string, octets: Uint8Array, compresser?: boolean) => number): Promise<number> {
  const s = await pointsDe(op, op.sur ? 600 : 300), dico = (i: { width: number; height: number }) => `/Type/XObject/Subtype/Image/Width ${i.width}/Height ${i.height}/ColorSpace/DeviceCMYK/BitsPerComponent 8`;
  // Deux temps : d'abord les couleurs de l'écran, posées sur le fond ; puis les encres.
  let rvb = await s.toColourspace("srgb").png({ compressionLevel: 1 }).toBuffer();
  if (op.sur) {
    const { width: l, height: h } = await sharp(rvb).metadata();
    rvb = await sharp(dessousDe(p, op, { l: l!, h: h! }), { unlimited: true }).resize(l!, h!, { fit: "fill" }).flatten({ background: op.sur }).composite([{ input: rvb }]).png({ compressionLevel: 1 }).toBuffer();
    const { data, info } = await sharp(rvb).removeAlpha().toColourspace("cmyk").raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error(`logo : ${info.channels} encres au lieu de 4`);
    return flux(dico(info), data);
  }
  const { data, info } = await sharp(rvb).toColourspace("cmyk").jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
  // Ce format range ses quatre encres à l'envers : sans « Decode », la photo sortirait en négatif.
  return flux(`${dico(info)}/Filter/DCTDecode/Decode[1 0 1 0 1 0 1 0]`, data, false);
}
