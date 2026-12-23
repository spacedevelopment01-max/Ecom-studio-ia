import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { codeAScanner, contourDuCode, correction, type Solidite } from "@/lib/imprimes/code-qr";
import { enImage, Page } from "@/lib/imprimes/dessin";
import { FORMATS_POSSIBLES, lireGrille, lireImage, reparer } from "./lecteur-de-code";

/** Le code à scanner (engagement 14), relu depuis l'image par un lecteur écrit à part. */
const page = (texte: string, o: { solidite?: Solidite; encre?: string; plaque?: string | false; papier?: string } = {}) => { const p = new Page("essai", 60, 60, { fondPerdu: 0, marge: 0 }); p.fond(o.papier ?? "#FFFFFF"); p.code(texte, 8, 8, 44, { encre: o.encre, plaque: o.plaque, solidite: o.solidite }); return p; };
const adresse = "https://studio.exemple.fr/q/k7m2p9-c";

describe("le lecteur d'essai lui-même", () => {
  it("retrouve les valeurs écrites dans la norme", () => {
    const f = (n: string, m: number) => FORMATS_POSSIBLES.find((x) => x.niveau === n && x.masque === m)!.bits;
    expect([f("L", 0), f("M", 0), f("Q", 0), f("H", 0)]).toEqual(["111011111000100", "101010000010010", "011010101011111", "001011010001001"]);
    expect(new Set(FORMATS_POSSIBLES.map((x) => x.bits)).size).toBe(32);
  });
  it("répare autant d'erreurs que la norme le promet, et dit quand c'est trop", () => {
    const donnees = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], bloc = [...donnees, 196, 35, 39, 119, 235, 215, 231, 226, 93, 23];
    const abimer = (n: number) => bloc.map((x, i) => (i % 5 === 0 && i / 5 < n ? x ^ 0x5a : x));
    expect(reparer(bloc, 10)).toEqual({ bloc, reparees: 0 });
    expect(reparer(abimer(5), 10)).toEqual({ bloc, reparees: 5 });
    expect(reparer(bloc.map((x, i) => (i < 9 ? x ^ (i + 1) : x)), 10)?.bloc).not.toEqual(bloc);
  });
});

describe("le code du Studio", () => {
  it("calcule la correction de l'exemple de la norme", () => {
    expect(correction([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
  it.each(["M", "Q", "H"] as const)("se relit depuis l'image à toutes ses tailles, solidité %s", async (solidite) => {
    const vues = new Set<number>();
    for (const n of [4, 9, 14, 20, 28, 36, 44, 52, 60, 70, 82, 95, 110, 119]) {
      const texte = ("https://" + "studio-marque.fr/q/".repeat(12)).slice(0, n);
      let m: boolean[][];
      try { m = codeAScanner(texte, solidite); } catch { continue; }
      vues.add((m.length - 17) / 4);
      const lu = await lireImage(await enImage(page(texte, { solidite }), 900));
      expect(lu).toMatchObject({ texte, niveau: solidite, taille: (m.length - 17) / 4, reparees: 0 });
    }
    expect([...vues]).toEqual(solidite === "M" ? [1, 2, 3, 4, 5, 6, 7] : expect.arrayContaining([1, 2, 3, 4, 5, 6, 7, 8]));
  });
  it("garde les accents, et refuse une adresse trop longue plutôt que d'écrire un code faux", async () => {
    expect((await lireImage(await enImage(page("https://café-braisé.fr/à-table")))).texte).toBe("https://café-braisé.fr/à-table");
    expect(() => codeAScanner(`https://exemple.fr/${"a".repeat(400)}`)).toThrow(/trop longue/);
  });
  it("se lit dans l'encre d'une marque, à même un papier crème ou sur une plaque posée sur une couleur vive", async () => {
    expect((await lireImage(await enImage(page(adresse, { encre: "#4A1530", plaque: false, papier: "#FBF6F1" }), 700))).texte).toBe(adresse);
    expect((await lireImage(await enImage(page(adresse, { encre: "#1B1F23", plaque: "#FFFFFF", papier: "#F5553C" }), 700))).texte).toBe(adresse);
  });
  it("se lit de travers, flou et mal éclairé, comme sur la photo d'un téléphone", async () => {
    const image = await enImage(page(adresse), 1000), ombre = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><defs><linearGradient id="o"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="1000" height="1000" fill="url(#o)"/></svg>`);
    const photo = await sharp(await sharp(image).composite([{ input: ombre }]).png().toBuffer()).rotate(8, { background: "#b8b0a4" }).blur(2).resize(640).jpeg({ quality: 45 }).toBuffer();
    expect((await lireImage(photo)).texte).toBe(adresse);
  });
  it("se lit encore quand une partie est tachée ou rayée, et le lecteur compte ce qu'il a réparé", async () => {
    const m = codeAScanner(adresse, "H"), n = m.length;
    // Une tache en plein milieu : 12 % du dessin.
    const c = Math.round(Math.sqrt(n * n * 0.12)), d = Math.floor((n - c) / 2), tachee = m.map((l, y) => l.map((b, x) => (y >= d && y < d + c && x >= d && x < d + c ? true : b))), lu = lireGrille(tachee);
    expect(lu.texte).toBe(adresse);
    expect(lu.reparees).toBeGreaterThan(5);
    const image = await sharp(await enImage(page(adresse, { solidite: "Q" }), 900)).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><path d="M300 520 L620 470" stroke="#ffffff" stroke-width="16"/></svg>`) }]).png().toBuffer();
    expect((await lireImage(image)).texte).toBe(adresse);
  });
  it("dessine chaque case noire une fois, d'un seul tracé, sans filet blanc entre elles", async () => {
    const m = codeAScanner(adresse), aire = Math.abs(contourDuCode(m).reduce((s, b) => s + b.reduce((q, [x, y], i) => { const [u, v] = b[(i + 1) % b.length]; return q + x * v - u * y; }, 0), 0)) / 2;
    expect(aire).toBe(m.flat().filter(Boolean).length);
  });
});
