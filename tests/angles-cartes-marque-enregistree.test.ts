/**
 * Les cartes des angles d'une marque DÉJÀ ENREGISTRÉE avant la correction des rôles des polices (29 novembre 2026, accord
 * écrit du propriétaire : la police des titres de la marque est celle qui écrit les grandes phrases de la planche). Havane,
 * rangée par l'essai de la planche en vrai avec ses polices dans l'ordre du spécimen (titres Montserrat, textes Playfair
 * Display), doit avoir ses cartes en Playfair Display pour le nom, l'accroche et les titres, et en Montserrat pour les textes,
 * sans nouvelle planche ni aucun appel : la marque est relue sur l'inventaire gardé dans le parcours.
 *
 * Vraies données, copiées telles quelles de la branche claude/essais-complets (commit b063370) :
 *  - tests/fixtures/angles-v2-rejeu/{havane,fil-dor}-strategies.json : les trois stratégies du rejeu des vérifications
 *    (docs/studio/essais-complets/angles-v2/rejeu/<client>/dossier.json, dernier tour) ;
 *  - tests/fixtures/angles-v2-rejeu/havane-palette.json : la palette de la planche en vrai de Havane
 *    (docs/studio/essais-complets/images/maroquinerie/5-planche-en-vrai/palette.json) ;
 *  - tests/fixtures/maroquinerie-planche-en-vrai/{inventaire-reponse,polices}.json : l'inventaire gardé et les polices de
 *    la planche en vrai de Havane (même dossier).
 * Fil d'Or n'a ni planche en vrai ni marque enregistrée (identité minimale de l'essai) : ses cartes gardent les couleurs et
 * l'écriture du Studio.
 */
import fs from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

describe("cartes des angles : la marque déjà enregistrée relue sur l'inventaire gardé", async () => {
  const { run } = await import("@/lib/db");
  const { account, project } = await import("./conversation209-fixtures");
  const { anglesViewOf, marqueDesCartes } = await import("@/lib/syna-agent/angles");
  const { angleDeLaStrategie } = await import("@/lib/syna-agent/angles-v2/chaine");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const P = await import("@/lib/syna-agent/planche-en-vrai");
  const { AngleCards } = await import("@/components/studio/angle-cards");
  type Journey = import("@/lib/syna-agent/journey").Journey;
  const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
  const inventaire = P.InventaireSchema.parse(lire("tests/fixtures/maroquinerie-planche-en-vrai/inventaire-reponse.json"));
  const polices = lire("tests/fixtures/maroquinerie-planche-en-vrai/polices.json").choisies as NonNullable<import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai["polices"]>;
  const roles = lire("tests/fixtures/angles-v2-rejeu/havane-palette.json").roles as Record<string, string>;

  /** Le projet de Havane tel que l'essai l'a rangé : la marque aux polices de l'ordre du spécimen. */
  async function havane(fonts = { heading: polices.titres.handle, body: polices.textes.handle }) {
    const u = await account(), pid = project(u) as string;
    run("UPDATE projects SET name='Havane', brand_json=? WHERE id=?", JSON.stringify({ name: "Havane", palette: roles, fonts, logo: {} }), pid);
    return pid;
  }
  const parcours = (strategies: unknown[], enVrai?: unknown) => ({
    angles: { methode: "v2", list: (strategies as Parameters<typeof angleDeLaStrategie>[0][]).map(angleDeLaStrategie), shown: (strategies as { id: string }[]).map((s) => ({ id: s.id })), recommendedId: null, recommendation: "", sourceCount: 0, at: 1, round: 1 },
    ...(enVrai ? { plancheEnVrai: enVrai } : {}),
  }) as unknown as Journey;

  it("la marque de Havane est bien rangée à l'envers par l'essai (titres Montserrat, textes Playfair Display)", () => {
    expect([polices.titres.handle, polices.textes.handle]).toEqual(["montserrat_n7", "playfair_display_n4"]);
  });

  it("Havane : nom, accroche et titres en Playfair Display, textes en Montserrat, sans nouvelle planche", async () => {
    const pid = await havane();
    const j = parcours(lire("tests/fixtures/angles-v2-rejeu/havane-strategies.json"), { polices, inventaire, elements: [], logos: [], palette: [] });
    const vue = anglesViewOf(j, pid)!;
    expect(vue.marque?.titres).toMatchObject({ family: "Playfair Display", weight: 700 });
    expect(vue.marque?.textes).toMatchObject({ family: "Montserrat", weight: 400 });
    expect(vue.marque?.couleurs).toMatchObject({ dark: "#0D3B2E", primary: "#C4672B", light: "#EADCC9" });
    // Rendu : la carte (ses textes) en Montserrat ; le nom de l'angle, l'accroche, les titres du détail et le bouton en Playfair Display.
    const html = renderToStaticMarkup(h(AngleCards, { angles: vue as never, busy: false, onChoose: () => {} }));
    expect(html).toContain("font-family:&quot;SINA Playfair Display&quot;");
    expect(html.match(/<article[^>]*font-family:&quot;SINA Montserrat&quot;/g)).toHaveLength(3);
    for (const m of html.match(/<p[^>]*data-angle-hook[^>]*>/g)!) expect(m).toContain("SINA Playfair Display");
    for (const m of html.match(/<button[^>]*data-angle-pick[^>]*>/g)!) expect(m).toContain("SINA Playfair Display");
    expect(html).toContain("L’allure");
  });

  it("une marque déjà rangée dans le bon rôle, ou changée depuis, reste telle qu'elle est", async () => {
    const ev = { polices, inventaire } as never;
    expect(C.policesDeLaMarqueEnregistree({ heading: "playfair_display_n7", body: "montserrat_n4" }, ev)).toEqual({ heading: "playfair_display_n7", body: "montserrat_n4" });
    expect(C.policesDeLaMarqueEnregistree({ heading: "inter_n7", body: "inter_n4" }, ev)).toEqual({ heading: "inter_n7", body: "inter_n4" });
    expect(C.policesDeLaMarqueEnregistree({ heading: "montserrat_n7", body: "playfair_display_n4" }, ev)).toEqual({ heading: "playfair_display_n7", body: "montserrat_n4" });
    // Le client a gardé une autre police de titres : ses cartes la gardent.
    const pid = await havane({ heading: "inter_n7", body: "playfair_display_n4" });
    expect(marqueDesCartes(pid, { polices, inventaire } as never)?.titres?.family).toBe("Inter");
  });

  it("sans inventaire gardé, ou sans planche en vrai, la marque est lue telle qu'elle est enregistrée (c'est dit)", async () => {
    const pid = await havane();
    expect(marqueDesCartes(pid, { polices } as never)?.titres?.family).toBe("Montserrat");
    expect(marqueDesCartes(pid, null)?.titres?.family).toBe("Montserrat");
    expect(C.policesDeLaMarqueEnregistree(undefined, { polices, inventaire } as never)).toBeUndefined();
  });

  it("Fil d'Or : sans marque enregistrée, les cartes gardent les couleurs et l'écriture du Studio", async () => {
    const u = await account(), pid = project(u, "services") as string;
    const vue = anglesViewOf(parcours(lire("tests/fixtures/angles-v2-rejeu/fil-dor-strategies.json")), pid)!;
    expect(vue.marque).toBeNull();
    expect(vue.list.map((a) => a.title)).toEqual(["Celle-là, pas une autre — Le plaisir des retrouvailles", "Le vêtement qui se fait oublier — Le luxe de penser à autre chose", "Je l’avais en tête — La fierté de porter son idée"]);
  });
});
