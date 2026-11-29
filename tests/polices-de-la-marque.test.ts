/**
 * Les polices de la marque lues sur les grandes phrases de l'aperçu (29 novembre 2026, demande du chef d'orchestre :
 * « Vérifie lesquelles sont vraiment sur sa planche, pour les titres et pour les textes […] Si le Studio les a mises à
 * l'envers ailleurs (lecture des rôles, onglet Marque, site), corrige-le à la source »). Sur les vrais fichiers des essais
 * (tests/fixtures/maroquinerie-planche-en-vrai, copiés tels quels de docs/studio/essais-complets/images/maroquinerie/
 * 5-planche-en-vrai, branche claude/essais-complets, commit 04dd5567 ; tests/fixtures/torrefacteur-planche-en-vrai) : le
 * spécimen de l'aperçu nomme Montserrat la première, à gauche, mais toutes les grandes phrases de la planche (l'ouverture,
 * les publications, le site) sont écrites en Playfair Display. Aucun appel.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("les polices de la marque, lues sur les titres de l'aperçu", async () => {
  const P = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const S = await import("@/lib/syna-agent/brand-sheet");
  const { runWithLang } = await import("@/lib/i18n-server");
  const lire = (f: string) => P.InventaireSchema.parse(JSON.parse(fs.readFileSync(f, "utf8")));
  const havane = lire("tests/fixtures/maroquinerie-planche-en-vrai/inventaire-reponse.json");
  const mouture = lire("tests/fixtures/torrefacteur-planche-en-vrai/inventaire-reponse.json");
  const choisiesALEssai = JSON.parse(fs.readFileSync("tests/fixtures/maroquinerie-planche-en-vrai/polices.json", "utf8")).choisies;

  it("Havane : le spécimen garde son ordre (Montserrat à gauche), la marque prend Playfair Display pour ses titres", () => {
    expect(P.caseLue(havane, "typographies")?.textes[0]).toBe("Montserrat");
    expect(P.policesDeLApercu(havane).titres.nom).toBe("Montserrat");
    const m = P.policesDeLaMarque(havane);
    expect([m.titres.nom, m.textes.nom]).toEqual(["Playfair Display", "Montserrat"]);
    // À l'essai, la marque avait été rangée à l'envers : Montserrat en titres, Playfair Display en textes.
    expect([choisiesALEssai.titres.famille, choisiesALEssai.textes.famille]).toEqual(["Montserrat", "Playfair Display"]);
    const marque = C.policesChoisiesDeLaMarque(choisiesALEssai, havane);
    expect(marque.titres).toMatchObject({ famille: "Playfair Display", poids: 700, handle: "playfair_display_n7", remplacee: false });
    expect(marque.textes).toMatchObject({ famille: "Montserrat", poids: 400, handle: "montserrat_n4", remplacee: false });
  });

  it("Mouture : même aperçu (Montserrat nommée la première), mêmes grandes phrases en Playfair Display", () => {
    expect(P.policesDeLApercu(mouture).titres.nom).toBe("Montserrat");
    expect(P.policesDeLaMarque(mouture).titres.nom).toBe("Playfair Display");
  });

  it("le genre des grandes phrases relevé par l'inventaire décide ; un mot « titre » sur l'aperçu fait foi ; sinon l'ordre reste", () => {
    expect(P.INVENTAIRE_SYSTEM).toContain("grandsTitres : le genre");
    expect(P.policesDeLaMarque({ ...havane, grandsTitres: "sans" }).titres.nom).toBe("Montserrat");
    expect(P.policesDeLaMarque({ ...havane, grandsTitres: "serif" }).titres.nom).toBe("Playfair Display");
    const avec = (textes: string[], polices = havane.polices) => ({ ...havane, polices, cases: havane.cases.map((c) => (c.case === "typographies" ? { ...c, textes } : c)) });
    expect(P.policesDeLaMarque(avec(["Titres : Montserrat", "Textes : Playfair Display"])).titres.nom).toBe("Montserrat");
    // L'inventaire lit les rôles dans l'ordre du spécimen : rien ne change.
    const memeOrdre = { titres: havane.polices.textes, textes: havane.polices.titres };
    expect(P.policesDeLaMarque(avec(["Montserrat", "Playfair Display"], memeOrdre)).titres.nom).toBe("Montserrat");
    // Les polices de la planche telles quelles quand rien ne change, ou sans inventaire.
    expect(C.policesChoisiesDeLaMarque(choisiesALEssai, avec(["Montserrat", "Playfair Display"], memeOrdre))).toBe(choisiesALEssai);
    expect(C.policesChoisiesDeLaMarque(choisiesALEssai, null)).toBe(choisiesALEssai);
  });

  it("l'onglet Marque et la marque du projet (site, charte) prennent les mêmes rôles", () => {
    const ev = { planche: { id: "p", w: 3072, h: 4608 }, logos: [], palette: [], polices: choisiesALEssai, inventaire: havane, elements: [] } as never as import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai;
    const vue = runWithLang({ ui: "fr", content: "fr" }, () => S.vueEnVrai(ev, "pid", (id) => `/f/${id}`))!;
    expect(vue.polices.map((p) => [p.role, p.famille])).toEqual([["titres", "Playfair Display"], ["textes", "Montserrat"]]);
    const src = fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8");
    expect(src).toContain("m = policesChoisiesDeLaMarque(polices, inventaire);");
    expect(src).toContain("fonts: { heading: m.titres.handle, body: m.textes.handle }");
    expect(src.match(/marqueRelueSurLaPlanche\([^)]*inventaire\)/g)).toHaveLength(2);
  });
});
