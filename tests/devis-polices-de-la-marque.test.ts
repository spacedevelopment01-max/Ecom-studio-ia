/**
 * LE DOCUMENT DANS LES POLICES DE LA MARQUE (23 décembre 2026, engagement 9 : « avec son style »). Titre et nom dans la police des titres, le reste
 * dans celle des textes si elle se lit en petit ; sinon DM Sans, jamais une lettre manquante. Le fichier n'embarque que les lettres écrites. Une
 * facture déjà faite ne change pas.
 */
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { id, run } from "@/lib/db";
import { contenu } from "@/lib/gestion/contenu";
import { pdfDuDocument, policesDuDocument, sha } from "@/lib/gestion/fichier";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, type Action, type Brouillon } from "@/lib/gestion/modele";
import { pdf, type Habillage } from "@/lib/gestion/pdf";
import { ecritTout, lirePolice, reduire, seLitEnPetit } from "@/lib/gestion/police-pdf";
import { lecture, modifier, obtenir } from "@/lib/gestion/store";

const marque = (heading: string, body: string) => JSON.stringify({ name: "Maison Lou", palette: { primary: "#7A2E1D" }, fonts: { heading, body } });
async function projet(brand: string | null, nom = "Paul Durand") {
  const pid = project(await account(), "services") as string, auj = jour();
  if (brand) run("UPDATE projects SET brand_json=? WHERE id=?", brand, pid);
  const agir = (a: Action) => modifier(pid, action.parse(a)), e = lecture(pid).entreprise;
  agir({ op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Maison Lou", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test", conditions: "À réception", factureTva: false } });
  const clientId = agir({ op: "client", id: id(), version: 0, valeur: { ...nouveauClient, nom, email: "p@exemple.fr", adresse: "2 rue du Port" } });
  const emis = (type: Brouillon["type"]) => { const cle = agir({ op: "brouillon", id: id(), version: 0, valeur: { type, clientId, objet: "Tableau", operation: "services", commande: "", execution: auj, echeance: decalage(auj, 30), livraison: "", notes: "", lignes: [{ libelle: "Pose", milli: 1000, unite: "forfait", tva: 0, prixHT: 80000, remise: 0 }], travail: nouveauTravail, ...reglagesDocument } }); agir({ op: "emettre", id: cle, version: 1 }); return cle; };
  return { pid, emis };
}
/** Les polices embarquées, sans l'étiquette de six lettres d'une police réduite. */
const polices = (b: Buffer) => [...new Set([...b.toString("latin1").matchAll(/\/FontName\/([A-Z]{6}\+)([\w-]+)/g)].map((m) => m[2]))].sort();

describe("les polices de la marque", () => {
  it("se choisissent par leur nom de marque : titres toujours, textes seulement s'ils se lisent en petit", async () => {
    const de = (heading: string, body: string) => policesDuDocument("aucun", { heading, body });
    expect(await de("playfair_display_n7", "inter_n4")).toEqual({ titres: "PlayfairDisplay-700.ttf", textes: { r: "Inter-400.ttf", b: "Inter-700.ttf" } });
    // Une écriture à la main, une chasse fixe ou une police d'une seule graisse n'écrit pas un tableau de prix.
    expect(await de("pacifico_n4", "caveat_n4")).toEqual({ titres: "Pacifico-400.ttf" });
    expect(await de("archivo_black_n4", "space_mono_n4")).toEqual({ titres: "ArchivoBlack-400.ttf" });
    expect(await de("inconnue_n4", "newsreader_n4")).toEqual({});
    expect(await policesDuDocument("aucun", null)).toEqual({});
    const dm = lirePolice("DMSans-400.ttf").f, lit = (f: string) => seLitEnPetit(lirePolice(f).f, dm);
    expect(["Inter-400.ttf", "Poppins-400.ttf", "Lora-400.ttf", "Merriweather-400.ttf"].map(lit)).toEqual([true, true, true, true]);
    // Trop petite, trop large, ou des chiffres de hauteurs différentes : un montant ne se lirait pas d'un coup d'œil.
    expect(["Cormorant-400.ttf", "Unbounded-400.ttf", "Raleway-400.ttf", "PlayfairDisplay-400.ttf"].map(lit)).toEqual([false, false, false, false]);
  });

  it("écrivent le devis ; une lettre qu'elles n'ont pas remet tout le texte en DM Sans, jamais un carré vide", async () => {
    const a = await projet(marque("playfair_display_n7", "inter_n4"));
    expect(polices((await pdfDuDocument(a.pid, a.emis("devis"))).octets)).toEqual(["Inter-400", "Inter-700", "PlayfairDisplay-700"]);
    const sans = await projet(null);
    expect(polices((await pdfDuDocument(sans.pid, sans.emis("devis"))).octets)).toEqual(["DMSans-400", "DMSans-700"]);
    // « œ » et « € » manquent à Italiana : le titre d'un devis n'en a pas besoin, le nom de l'entreprise, si.
    const c = contenu(obtenir(a.pid, lecture(a.pid).documents[0].id)), h: Habillage = { titres: "Italiana-400.ttf" };
    expect(ecritTout(lirePolice("Italiana-400.ttf").f, "Les Sœurs")).toBe(false);
    expect(polices(await pdf(c, { habillage: h }))).toContain("Italiana-400");
    expect(polices(await pdf({ ...c, emetteur: "Les Sœurs Martin\n7 rue de Test" }, { habillage: h }))).toEqual(["DMSans-400", "DMSans-700"]);
    expect(polices(await pdf(c, { habillage: { titres: "Absente.ttf", textes: { r: "../../package.json", b: "x" } } }))).toEqual(["DMSans-400", "DMSans-700"]);
  });

  it("une facture déjà faite garde son fichier quand la marque change de police", async () => {
    const p = await projet(marque("anton_n4", "poppins_n4")), f = p.emis("facture"), avant = (await pdfDuDocument(p.pid, f)).octets;
    expect(polices(avant)).toEqual(["Anton-400", "Poppins-400", "Poppins-700"]);
    run("UPDATE projects SET brand_json=? WHERE id=?", marque("lora_n4", "lora_n4"), p.pid);
    expect(sha((await pdfDuDocument(p.pid, f)).octets)).toBe(sha(avant));
  });
});

describe("une police réduite aux lettres écrites", () => {
  it("garde les dessins et les mesures de ces lettres, accents compris, sous les mêmes numéros ; le reste est vide", async () => {
    for (const fichier of ["DMSans-400.ttf", "Merriweather-400.ttf", "Inter-400.ttf", "Pacifico-400.ttf"]) {
      const { octets, f } = lirePolice(fichier), ecrits = [..."Émargé, 1 450,00 €"].map((c) => f.charToGlyph(c).index), r = reduire(octets, ecrits)!;
      const tables = (b: Buffer) => new Map(Array.from({ length: b.readUInt16BE(4) }, (_, i) => { const o = 12 + i * 16; return [b.toString("latin1", o, o + 4), b.subarray(b.readUInt32BE(o + 8), b.readUInt32BE(o + 8) + b.readUInt32BE(o + 12))] as const; }));
      const [t0, t1] = [tables(octets), tables(r)], long = t0.get("head")!.readInt16BE(50) === 1, l0 = (g: number) => (long ? t0.get("loca")!.readUInt32BE(g * 4) : t0.get("loca")!.readUInt16BE(g * 2) * 2), l1 = (g: number) => t1.get("loca")!.readUInt32BE(g * 4);
      for (const g of ecrits) { const d = t0.get("glyf")!.subarray(l0(g), l0(g + 1)); expect(t1.get("glyf")!.subarray(l1(g), l1(g) + d.length).equals(d), `${fichier} ${g}`).toBe(true); }
      const vide = f.charToGlyph("Z").index;
      expect([l1(vide + 1) - l1(vide), t1.get("maxp")!.readUInt16BE(4)]).toEqual([0, t0.get("maxp")!.readUInt16BE(4)]);
      expect(r.length).toBeLessThan(octets.length / 2);
      // La somme de contrôle du fichier entier est celle que demande le format.
      let s = 0; for (let i = 0; i < r.length; i += 4) s = (s + r.readUInt32BE(i)) >>> 0;
      expect(s).toBe(0xb1b0afba);
    }
  });
  it("un document entier pèse peu, même avec une police lourde", async () => {
    const a = await projet(marque("merriweather_n7", "merriweather_n4")), { octets } = await pdfDuDocument(a.pid, a.emis("devis"));
    expect(octets.length).toBeLessThan(60_000);
    const brut = octets.toString("latin1"), i = brut.indexOf("/Length1 "), debut = brut.indexOf("stream\n", i) + 7, long = Number(/\/Length (\d+)>>/.exec(brut.slice(i, debut))![1]);
    expect(inflateSync(octets.subarray(debut, debut + long)).length).toBe(Number(/\/Length1 (\d+)/.exec(brut.slice(i))![1]));
  });
});
