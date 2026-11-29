/**
 * La carte d'une stratégie (29 novembre 2026, ses mots devant la carte de l'essai : « Ça doit être plus facile à lire et à
 * comprendre et plus jolie dans l'ergonomie »), sur les vrais textes de l'essai (tests/fixtures/angles-v2-essai) : le
 * résumé de la vérification après coup est lu ; sans lui, ou phrase refusée, la première phrase de chaque partie ; aucune
 * marque de mise en forme montrée ; trois conditions au plus ; le bouton n'est jamais coupé. Aucun appel réel.
 */
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

type Essai = { texte: string; conditionsDuRelecteur: string[][]; controlesDuRelecteur: Record<string, { ok: boolean; detail: string }>[] };
const essai = (c: string) => JSON.parse(fs.readFileSync(`tests/fixtures/angles-v2-essai/${c}.json`, "utf8")) as Essai;
const VIDE = { pourQui: "", ceQuiLesDecide: "", ceQuIlsRessentiront: "", ideeDeCampagne: "" };

describe("angles v2 : la carte d'une stratégie", async () => {
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const C = await import("@/lib/syna-agent/angles-v2/carte");
  const { AngleCards, BOUTON_CHOISIR, couleursDeLaCarte } = await import("@/components/studio/angle-cards");
  const { contrast } = await import("@/lib/color");

  const relu = (e: Essai, cartes?: Partial<typeof VIDE>[]) => ({ strategies: e.conditionsDuRelecteur.map((conditions, i) => ({
    ...Object.fromEntries(["titre", "clientele", "psychologie", "pourquoi", "emotion", "positionnement", "signature", "accroche", "campagne"].map((c) => [c, ""])),
    controles: Object.fromEntries((Object.keys(VS.REGLES) as (keyof typeof VS.REGLES)[]).map((r) => [r, e.controlesDuRelecteur[i][VS.REGLES[r]] ?? { ok: true, detail: "" }])),
    conditions, carte: { ...VIDE, ...cartes?.[i] },
  })) }) as never;
  const o = { faits: "", mixte: true, personnesPermises: false };
  const BON = { pourQui: "Celles et ceux qui choisissent leurs accessoires au coup de cœur.", ceQuiLesDecide: "Voir le cabas porté avec une tenue proche de la leur.", ceQuIlsRessentiront: "Le plaisir immédiat de se projeter.", ideeDeCampagne: "Deux photos de la même tenue, avec puis sans le cabas." };
  const vue = (strategies: ReturnType<typeof VS.strategiesVerifiees>["strategies"], marque?: unknown) => renderToStaticMarkup(createElement(AngleCards, { angles: {
    methode: "v2", marque: marque ?? null, recommendedId: null, sourceCount: 0, chosen: null,
    list: strategies.map((s) => ({ id: s.id, title: s.titre, audience: s.clientele, message: s.accroche, emotion: s.emotion, proofsToConfirm: s.conditions, strategie: s })),
  } as never, busy: false, onChoose: () => undefined }));
  const texteMontre = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\u00a0/g, " ");

  it("le résumé de la vérification après coup est lu, demandé dans sa sortie, et montré tel quel", () => {
    expect(VS.RELECTEUR_SYSTEM).toMatch(/4\. carte : le résumé que le client lit en dix secondes, fidèle au texte de la stratégie, sans rien inventer/);
    const e = essai("havane");
    const { strategies } = VS.strategiesVerifiees(relu(e, [BON]), e.texte, o);
    expect(strategies[0].carte).toEqual(BON);
    const { lignes, deSecours } = C.lignesDeLaCarte(strategies[0]);
    expect(lignes).toEqual(BON);
    expect(deSecours).toEqual([]);
    const html = vue(strategies);
    for (const l of Object.values(BON)) expect(html).toContain(l.replace(/'/g, "&#x27;"));
    for (const titre of ["Pour qui", "Ce qui les décide", "Ce qu&#x27;ils ressentiront", "Une idée de campagne"]) expect(html.split(titre).length - 1).toBe(3);
  });

  it("la forme reste large : un résumé absent ou trop long ne fait jamais échouer la relecture", () => {
    const base = { controles: Object.fromEntries(Object.keys(VS.REGLES).map((r) => [r, { ok: true, detail: "" }])) };
    expect(VS.RelecteurSchema.parse({ strategies: [base, base, base] }).strategies[0].carte).toEqual(VIDE);
    expect(() => VS.RelecteurSchema.parse({ strategies: [0, 1, 2].map(() => ({ ...base, carte: { ...VIDE, pourQui: "x".repeat(900) } })) })).not.toThrow();
  });

  it("solution de secours : sans résumé, la première phrase de chaque partie (un titre seul est complété)", () => {
    for (const c of ["havane", "fil-dor"]) {
      const e = essai(c);
      const { strategies } = VS.strategiesVerifiees(relu(e), e.texte, o);
      for (const s of strategies) {
        expect(s.carte).toBeUndefined();
        const { lignes, deSecours } = C.lignesDeLaCarte(s);
        expect(deSecours).toHaveLength(4);
        expect(lignes.pourQui).toBe(C.phrasesDe(s.clientele)[0]);
        expect(lignes.ceQuIlsRessentiront).toBe(C.premierePhrase(s.emotion));
        for (const l of Object.values(lignes)) { expect(l.length).toBeGreaterThan(10); expect(l).not.toMatch(/[*#`]/); }
        // « Même tenue ». : le nom de la campagne seul ne suffit pas, la phrase suivante le complète.
        expect(lignes.ideeDeCampagne.split(/[.!?…]\s/).length).toBeGreaterThan(1);
      }
    }
    expect(C.phrasesDe("Elles se demandent « De quel sac ai-je besoin ? » le matin. Puis autre chose.")).toEqual(["Elles se demandent « De quel sac ai-je besoin ? » le matin.", "Puis autre chose."]);
    expect(C.phrasesDe("Une note : « Dans ma tête, elle s’arrêtait ici. » Un trait marque la hauteur.")).toEqual(["Une note : « Dans ma tête, elle s’arrêtait ici. »", "Un trait marque la hauteur."]);
  });

  it("une phrase du résumé trop longue, mise en forme, d'initié ou avec un chiffre inventé : la ligne retombe sur la première phrase", () => {
    const e = essai("havane");
    const mauvais = {
      pourQui: "Les personnes " + "qui aiment beaucoup les beaux objets ".repeat(5) + ".",
      ceQuiLesDecide: "**Le cabas** porté avec leur tenue.",
      ceQuIlsRessentiront: "Le positionnement émotionnel de la marque.",
      ideeDeCampagne: "Un film de 45 secondes sur le cabas.",
    };
    const { strategies } = VS.strategiesVerifiees(relu(e, [mauvais]), e.texte, o);
    expect(strategies[0].carte).toBeUndefined();
    const { deSecours } = C.lignesDeLaCarte({ ...strategies[0], carte: mauvais });
    expect(deSecours).toEqual(["pourQui", "ceQuiLesDecide", "ceQuIlsRessentiront", "ideeDeCampagne"]);
    expect(C.refusDeLaPhrase(mauvais.pourQui, e.texte)).toBe("trop longue");
    expect(C.refusDeLaPhrase(mauvais.ceQuiLesDecide, e.texte)).toBe("marque de mise en forme");
    expect(C.refusDeLaPhrase(mauvais.ceQuIlsRessentiront, e.texte)).toBe("mot d'initié");
    expect(C.refusDeLaPhrase(mauvais.ideeDeCampagne, e.texte)).toBe("chiffre absent du texte créé");
    expect(C.refusDeLaPhrase("Une phrase. Puis une autre.", e.texte)).toBe("plus d'une phrase");
    // Une ligne refusée seule ne fait pas tomber les autres.
    const melange = C.lignesDeLaCarte({ ...strategies[0], carte: { ...BON, ceQuiLesDecide: mauvais.ceQuiLesDecide } });
    expect(melange.deSecours).toEqual(["ceQuiLesDecide"]);
    expect(melange.lignes.pourQui).toBe(BON.pourQui);
  });

  it("aucune marque de mise en forme dans le texte montré (l'essai en portait huit sur les cartes)", () => {
    const e = essai("havane");
    expect(e.texte).toContain("**« Je sais déjà avec quoi je le porterais. »**");
    const html = vue(VS.strategiesVerifiees(relu(e), e.texte, o).strategies);
    expect(texteMontre(html)).not.toMatch(/[*`]|(^|\s)#{1,6}\s|__/);
    expect(texteMontre(html)).toContain("« Je sais déjà avec quoi je le porterais. »");
    expect(C.sansMarques("**Gras** et _italique_ et `code`")).toBe("Gras et italique et code");
    // Aucun guillemet ni deux-points seul en début de ligne : les espaces de la typographie française sont insécables.
    expect(C.insecables("« Même ailleurs, c'est chez moi. » Puis : la suite ?")).toBe("« Même ailleurs, c'est chez moi. » Puis : la suite ?");
    expect(html).not.toMatch(/« | »/);
  });

  it("trois conditions au plus, dans l'encadré doux ; celle des chiffres à prouver reste toujours", () => {
    const quatre = ["Une.", "Deux.", "Trois.", "Ces chiffres ne seront écrits qu'une fois prouvés : 12 €."];
    expect(C.conditionsDeLaCarte(quatre)).toEqual(["Une.", "Deux.", "Ces chiffres ne seront écrits qu'une fois prouvés : 12 €."]);
    expect(C.conditionsDeLaCarte(["**Une.**", "Une."])).toEqual(["Une."]);
    // La condition sur les chiffres, en mots simples ; un dossier d'avant garde la sienne, reconnue de même.
    expect(VS.conditionsDedoublonnees([], { promesse: "à prouver avant d'être écrit : 12 €, 25 €" })).toEqual(["Ces chiffres ne seront écrits qu'une fois prouvés : 12 €, 25 €."]);
    expect(C.conditionsDeLaCarte(["Une.", "Deux.", "Trois.", "Ce qui suit doit être prouvé avant d'être écrit : 8 €."])[2]).toBe("Ce qui suit doit être prouvé avant d'être écrit : 8 €.");
    for (const c of ["havane", "fil-dor"]) {
      const e = essai(c), html = vue(VS.strategiesVerifiees(relu(e), e.texte, o).strategies);
      const encadres = html.match(/<aside[^>]*data-angle-conditions[\s\S]*?<\/aside>/g) ?? [];
      expect(encadres.length).toBeGreaterThan(0);
      for (const a of encadres) { expect(a).toContain("Avant de lancer cet angle"); expect((a.match(/<li/g) ?? []).length).toBeLessThanOrEqual(3); }
    }
    expect(VS.RELECTEUR_SYSTEM).toMatch(/trois au plus, les plus importantes/);
  });

  it("le détail complet est replié, avec des titres en mots simples", () => {
    const e = essai("havane"), html = vue(VS.strategiesVerifiees(relu(e), e.texte, o).strategies);
    expect(html.match(/<details/g)).toHaveLength(3);
    expect(html).not.toMatch(/<details[^>]* open/);
    for (const t of ["La clientèle", "Ce qui la pousse à acheter", "Pourquoi ta marque", "L&#x27;émotion", "Comment ta marque se place", "La campagne", "Voir le détail"]) expect(html).toContain(t);
    expect(texteMontre(html)).not.toMatch(/psychologie|positionnement/i);
  });

  it("le haut aux couleurs et aux polices de la marque du client, lisible", () => {
    const marque = { couleurs: { light: "#EADCC9", dark: "#0D3B2E", primary: "#C4672B", secondary: "#9BAE94", accent: "#4B3A2E" }, titres: { family: "Montserrat", file: "Montserrat-700.ttf", weight: 700 }, textes: { family: "Playfair Display", file: "PlayfairDisplay-400.ttf", weight: 400 } };
    const e = essai("havane"), html = vue(VS.strategiesVerifiees(relu(e), e.texte, o).strategies, marque);
    expect(html).toContain("background:#0D3B2E");
    expect(html).toContain('font-family:&quot;SINA Montserrat&quot;');
    expect(html).toContain("/api/syna/fonts/Montserrat-700.ttf");
    const k = couleursDeLaCarte(marque as never);
    expect(contrast(k.sombre, k.clair)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(k.bouton, k.texteDuBouton)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(k.encre, k.corps)).toBeGreaterThanOrEqual(7);
    // Sans marque : des couleurs neutres, toujours lisibles.
    const n = couleursDeLaCarte(null);
    expect(contrast(n.bouton, n.texteDuBouton)).toBeGreaterThanOrEqual(4.5);
  });

  it("jamais un bouton coupé : « Choisir cet angle » grandit, passe à la ligne, et rien autour ne le rogne", () => {
    expect(BOUTON_CHOISIR).toContain("min-h-12");
    expect(BOUTON_CHOISIR).toContain("whitespace-normal");
    expect(BOUTON_CHOISIR).toContain("w-full");
    expect(BOUTON_CHOISIR).not.toMatch(/(^|\s)h-\d|truncate|whitespace-nowrap|overflow-/);
    const e = essai("havane"), html = vue(VS.strategiesVerifiees(relu(e), e.texte, o).strategies);
    expect(html.match(/data-angle-pick=/g)).toHaveLength(3);
    // Ni la carte, ni son pied, ni la grille ne rognent leur contenu (l'ombre du bouton se voit en entier).
    for (const tag of html.match(/<(article|div)[^>]*(data-angle=|data-angle-pied|data-angles-grille)[^>]*>/g) ?? []) expect(tag).not.toMatch(/overflow-(hidden|clip)/);
    const src = fs.readFileSync("src/components/studio/angle-cards.tsx", "utf8");
    expect(src.slice(src.indexOf("function StrategyCards"), src.indexOf("export const BOUTON_CHOISIR"))).not.toMatch(/overflow-(hidden|clip)|truncate|line-clamp/);
  });
});
