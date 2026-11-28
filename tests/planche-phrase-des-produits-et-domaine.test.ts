/**
 * LA PLANCHE DE MARQUE DE LA MAROQUINERIE, REJUGÉE PAR LE CODE SUR SES VERDICTS RÉELS (essai du 27 novembre 2026, étape 4,
 * planche A ; verdicts, texte envoyé, domaine et valeurs copiés tels quels dans tests/fixtures/havane-planches ; aucun appel).
 *  - Point 4 : la phrase du logo est aussi la liste des produits. La colonne de l'ouverture qui les liste un par ligne et le
 *    titre de référencement qui les reprend, justes, ne sont plus comptés comme la phrase mal écrite.
 *  - Point 5 : le domaine lu en double (le domaine suggéré, puis sa mention) et la phrase lue deux fois sur la boîte (sous
 *    le logo et sur la face) : deux lectures de deux lignes justes, pas des fautes du dessin.
 * Ce qui reste refusé : une lettre fausse, un mot de la phrase manquant, une autre ligne au domaine.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

const PM = await import("@/lib/syna-agent/planche-de-marque");

const X = "tests/fixtures/havane-planches";
const lire = (f: string) => JSON.parse(fs.readFileSync(`${X}/${f}`, "utf8"));
const verdict = (n: 1 | 2) => PM.VerdictRangeDeLaPlancheSchema.parse(lire(`planche-A-${n}-relecture-verdict.json`).verdict);
const DOMAINE = lire("domaine.json") as { nom: string; domaine: string; statut: "disponible" };
const VALEURS = lire("valeurs-du-metier.json").valeurs as { produits: string[] };
const PHRASE = ["SACS · PORTEFEUILLES · CEINTURES"];
const attendu = (n: 1 | 2) => ({ nom: DOMAINE.nom, annee: 2026, domaine: { domaine: DOMAINE.domaine, statut: DOMAINE.statut }, personnes: false, animaux: false, phrase: PHRASE, produits: VALEURS.produits, texte: fs.readFileSync(`${X}/planche-A-${n}-texte-envoye.txt`, "utf8") });

describe("la planche de la maroquinerie, rejugée sur ses verdicts réels", () => {
  it("essai 1 : le domaine et la phrase lus en double ne font plus refuser ; la planche est gardée", () => {
    const avant = lire("planche-A-1-relecture-verdict.json").raisons as string[];
    expect(avant).toHaveLength(2);
    const lu = PM.lectureDeLaPlanche(verdict(1), attendu(1));
    expect(lu.raisons).toEqual([]);
  });

  it("essai 2 : la colonne des produits et le titre de référencement ne sont plus la phrase mal écrite ; reste le signe à côté du nom", () => {
    const lu = PM.lectureDeLaPlanche(verdict(2), attendu(2));
    expect(lu.raisons.some((r) => r.includes("la phrase choisie par le client est mal écrite"))).toBe(false);
    expect(lu.ecartes).toEqual(expect.arrayContaining([
      "texte fait des produits du client, pas la phrase du logo, mots justes : « Ouverture, colonne de texte à droite de la photo : SACS / PORTEFEUILLES / CEINTURES »",
      "texte fait des produits du client, pas la phrase du logo, mots justes : « Bloc 10, titre SEO : Havane – Sacs · Portefeuilles · Ceintures en cuir »",
    ]));
    // La règle scellée du signe déclaré qui touche le nom (« à côté du nom … ») ne change pas.
    expect(lu.raisons).toEqual([expect.stringMatching(/^fautes : « signe déclaré isolé, mais qui touche le nom/)]);
  });

  it("le texte des produits : seulement des mots justes, tous ceux de la phrase, et seulement quand la phrase est la liste des produits", () => {
    const o = attendu(2);
    expect(PM.texteDesProduitsJuste("SACS / PORTEFEUILLES / CEINTURES", o)).toBe(true);
    expect(PM.texteDesProduitsJuste("Havane – Sacs · Portefeuilles · Ceintures en cuir", o)).toBe(true);
    // Une lettre fausse, un mot manquant, un mot étranger, une lettre illisible : la phrase reste mal écrite.
    for (const t of ["SACS / PORTEFEUILES / CEINTURES", "SACS · CEINTURES", "SACS · PORTEFEUILLES · CEINTURES · BIJOUX", "SACS · PORTEFEUILLES · CEINT[illisible]RES", "SACS · PORTE… · CEINTURES"]) expect(PM.texteDesProduitsJuste(t, o), t).toBe(false);
    // Une phrase qui n'est pas la liste des produits : rien ne change.
    expect(PM.texteDesProduitsJuste("Maroquinerie artisanale sacs", { ...o, phrase: ["MAROQUINERIE ARTISANALE"] })).toBe(false);
    expect(PM.texteDesProduitsJuste("SACS / PORTEFEUILLES / CEINTURES", { ...o, produits: undefined })).toBe(false);
    // Et dans la lecture de la planche : un mot faux à l'ouverture fait toujours refuser.
    const v = verdict(2);
    const faux = { ...v, signesIsoles: [], phrasesLues: v.phrasesLues!.map((p) => (typeof p !== "string" && p.emplacement.startsWith("Ouverture, colonne") ? { ...p, lignes: ["SACS", "PORTEFEUILES", "CEINTURES"] } : p)) };
    expect(PM.lectureDeLaPlanche(faux, o).raisons).toEqual([expect.stringContaining("la phrase choisie par le client est mal écrite (« Ouverture, colonne de texte à droite de la photo : SACS / PORTEFEUILES / CEINTURES »")]);
  });

  it("la phrase écrite plusieurs fois au même endroit : chaque fois exacte, sinon mal écrite", () => {
    expect(PM.jugerLaPhraseLue({ emplacement: "boîte", lignes: [PHRASE[0], PHRASE[0]], cachee: false }, PHRASE).juste).toBe(true);
    expect(PM.jugerLaPhraseLue({ emplacement: "boîte", lignes: [PHRASE[0], "SACS · PORTEFEUILES · CEINTURES"], cachee: false }, PHRASE).juste).toBe(false);
    expect(PM.jugerLaPhraseLue({ emplacement: "carte", lignes: ["SAVONNERIE ARTISANALE", "BULLES DE SOIN", "SAVONNERIE ARTISANALE", "BULLES DE SOIN"], cachee: false }, ["SAVONNERIE ARTISANALE", "BULLES DE SOIN"]).juste).toBe(true);
    expect(PM.jugerLaPhraseLue({ emplacement: "carte", lignes: ["SAVONNERIE ARTISANALE", "BULLES DE SOIN", "SAVONNERIE ARTISANALE"], cachee: false }, ["SAVONNERIE ARTISANALE", "BULLES DE SOIN"]).juste).toBe(false);
  });

  it("le domaine lu : le domaine suggéré puis sa mention, juste ; toute autre ligne ou lettre fausse, refusé", () => {
    const d = { domaine: "havanefrance.fr", statut: "disponible" as const };
    expect(PM.domaineLuJuste("havanefrance.fr — disponible", d)).toBe(true);
    expect(PM.domaineLuJuste("havanefrance.fr / havanefrance.fr — disponible", d)).toBe(true);
    expect(PM.domaineLuJuste("havanefrance.fr\nhavanefrance.fr - disponible", d)).toBe(true);
    for (const t of ["havanefrance.fr", "havanefrance.fr / havanefrance.fr", "havanefrance.com / havanefrance.fr — disponible", "havanefrance.fr — disponible / havanefrance.fr — disponible", "havanefrance.fr / havanefrance.fr — à vérifier", "havanefranse.fr / havanefrance.fr — disponible"]) expect(PM.domaineLuJuste(t, d), t).toBe(false);
    expect(PM.domaineLuJuste(PM.mentionDuDomaine({ domaine: null, statut: "adresse_a_choisir" } as never), { domaine: null, statut: "adresse_a_choisir" } as never)).toBe(true);
  });
});
