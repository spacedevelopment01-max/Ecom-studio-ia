/**
 * Les affirmations simples de l'étude (décision du chef d'orchestre après l'essai réel du 28 novembre 2026 : « Une
 * affirmation = un chiffre, un prix ou un fait, avec sa page à elle »), sur les vrais textes des deux études payées
 * (tests/fixtures/angles-v2-essai/etude-*.md, recopiés de docs/studio/essais-complets/angles-v2/ sur la branche
 * claude/essais-complets). Rejeu gratuit de la relecture des pages par le code : aucun appel au modèle, aucun
 * téléchargement (les deux pages gardées en fixtures, Insee et Rapid Couture).
 */
import fs from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

const FIX = "tests/fixtures/angles-v2-essai";
const etude = (c: string) => fs.readFileSync(`${FIX}/etude-${c}.md`, "utf8");
/** Les faits donnés par chaque client, tels que l'étude les reprend (« Je pars uniquement de vos données : … »). */
const CLIENTS = {
  havane: { marque: "Havane", faits: "Sac cabas 38 × 30 cm, 180 € ; portefeuille 11 × 9 cm, 60 € ; ceinture de 85 à 115 cm, 50 €. Créée en 2019." },
  "fil-dor": { marque: "Fil d'Or", faits: "Ourlet à partir de 12 €, retouche de robe à partir de 25 €, créations sur mesure sur devis." },
} as const;
const INSEE = "https://www.insee.fr/fr/statistiques/1405599?geo=COM-44109&simple=True&utm_source=openai";
const RAPID = "https://www.rapid-couture.com/atelier/rapidcouture-187-rue-paul-bellamy-nantes/";

describe("angles v2 : l'étude découpée en affirmations simples", async () => {
  const A = await import("@/lib/syna-agent/angles-v2/affirmations-simples");
  const VE = await import("@/lib/syna-agent/angles-v2/verification-etude");
  const R = await import("@/lib/syna-agent/angles-v2/recherche");
  const DO = await import("@/lib/syna-agent/angles-v2/dossier");
  afterEach(() => { VE.pagesDeps.lire = undefined; });
  const simples = (c: keyof typeof CLIENTS) => A.affirmationsSimples(etude(c), undefined, CLIENTS[c]);
  const essai = (c: string) => JSON.parse(fs.readFileSync(`${FIX}/${c}.json`, "utf8")) as { affirmations: { id: string; texte: string; url: string; titre: string }[] };

  it("1. le nombre d'affirmations simples de chaque client, et leur répartition", () => {
    expect(A.repartition(simples("havane"))).toEqual({ total: 26, chiffres: 4, prix: 11, faits: 11, sansPage: 0 });
    expect(A.repartition(simples("fil-dor"))).toEqual({ total: 31, chiffres: 7, prix: 10, faits: 14, sansPage: 0 });
    // À l'essai : une affirmation par paragraphe cité (22 et 25), plusieurs chiffres et parfois plusieurs études chacune.
    expect(essai("havane").affirmations).toHaveLength(22);
    expect(essai("fil-dor").affirmations).toHaveLength(25);
    for (const c of ["havane", "fil-dor"] as const) for (const a of simples(c)) {
      // Un seul chiffre, un seul prix ou un seul fait : deux chiffres au plus, et seulement quand ils vont ensemble.
      expect(a.chiffres.length, a.texte).toBeLessThanOrEqual(2);
      expect(a.genre === "fait" ? a.chiffres.length === 0 : a.chiffres.length > 0, a.texte).toBe(true);
      expect(a.texte.length, a.texte).toBeLessThanOrEqual(a.phrase.length);
    }
  });

  it("2. Insee : 327 734 habitants et 175 195 ménages, chacun une affirmation, avec la page de l'Insee", () => {
    const a = simples("fil-dor");
    const habitants = a.find((x) => x.chiffres.includes("327734"))!, menages = a.find((x) => x.chiffres.includes("175195"))!;
    expect(habitants).toMatchObject({ genre: "chiffre", chiffres: ["327734"], texte: "Nantes comptait 327 734 habitants", url: INSEE });
    expect(menages).toMatchObject({ genre: "chiffre", chiffres: ["175195"], texte: "175 195 ménages en 2023.", url: INSEE });
    // L'année de la donnée reste dans sa phrase, jamais une affirmation à elle seule.
    expect(menages.phrase).toBe("Nantes comptait 327 734 habitants et 175 195 ménages en 2023.");
    expect(a.some((x) => x.chiffres.includes("2023"))).toBe(false);
    // La source nommée dans la phrase : « PagesJaunes renvoie 31 résultats » a la page de PagesJaunes, pas celle de l'Insee
    // posée à la fin du paragraphe.
    expect(new URL(a.find((x) => x.chiffres.includes("31"))!.url).hostname).toBe("www.pagesjaunes.fr");
  });

  it("3. Rapid Couture : 13 / 15 / 18 / 22 €, quatre prix, chacun avec la page de l'atelier", () => {
    const tarifs = simples("fil-dor").filter((x) => x.url.includes("rapid-couture.com"));
    expect(tarifs.map((x) => x.chiffres)).toEqual([["13"], ["15"], ["18"], ["22"]]);
    expect(tarifs.map((x) => x.texte)).toEqual([
      "Son extrait de tarifs 2025, encore affiché lors de la recherche, indique 13 € pour l’ourlet piqué de pantalon",
      "15 € pour l’invisible",
      "rubrique jupe et robe : ourlet dès 18 €",
      "reprise de largeur dès 22 €.",
    ]);
    expect(tarifs.every((x) => x.genre === "prix")).toBe(true);
  });

  it("4. Havane : 153 € et « 85 % sous 250 € », deux affirmations de la même enquête, avec sa page", () => {
    const a = simples("havane");
    const budget = a.find((x) => x.chiffres.join() === "153")!, sous = a.find((x) => x.chiffres.join() === "85,250")!;
    expect(budget).toMatchObject({ genre: "prix", texte: "L’enquête d’octobre 2023 donnait 153 € de budget moyen déclaré pour un sac à main, toutes offres confondues" });
    // Les chiffres qui vont ensemble restent ensemble : la part des répondants et son seuil.
    expect(sous).toMatchObject({ genre: "prix", texte: "et situait 85 % des répondants sous 250 €." });
    expect(budget.url).toBe("https://alliancefrancecuir.org/publication/le-cuir-plebisicite-par-les-francais/?utm_source=openai");
    expect(sous.url).toBe(budget.url);
    // L'autre enquête du même paragraphe (« un Français sur trois », 2025) est un fait à part.
    expect(a.find((x) => x.texte.startsWith("L’enquête 2025 indique aussi qu’environ un Français sur trois"))).toMatchObject({ genre: "fait", url: budget.url });
    // Les « 85 % » de l'autre étude ne sont jamais pris pour la ceinture du client « de 85 à 115 cm ».
    expect(a.find((x) => x.texte.startsWith("85 % des consommateurs interrogés"))).toMatchObject({ genre: "chiffre", chiffres: ["85"] });
  });

  it("5. les intervalles restent ensemble ; la taille de l'échantillon est la portée, pas une affirmation", () => {
    const h = simples("havane"), f = simples("fil-dor");
    expect(h.find((x) => x.texte.includes("34–40 €"))!.chiffres).toEqual(["34", "40"]);
    expect(f.find((x) => x.texte.includes("1 500 à 2 100 €"))!.chiffres).toEqual(["1500", "2100"]);
    expect(h.find((x) => x.texte.includes("71 %"))!.chiffres).toEqual(["71"]);
    expect(h.some((x) => x.chiffres.includes("2000"))).toBe(false);
  });

  it("6. ni les faits du client ni les conseils : ses prix restent les siens, sauf prêtés à quelqu'un d'autre", () => {
    const h = simples("havane"), f = simples("fil-dor");
    for (const a of [...h, ...f]) {
      expect(a.texte, a.texte).not.toMatch(/(?<![\p{L}-])(?:vous|vos|votre|je|j’)(?![\p{L}-])/iu);
      expect(a.texte).not.toMatch(/Havane|Fil d’Or/);
    }
    for (const n of ["180", "60", "50"]) expect(h.some((x) => x.chiffres.includes(n)), n).toBe(false);
    expect(f.some((x) => x.chiffres.includes("25"))).toBe(false);
    // « Tilli affiche l'ourlet simple de pantalon à 12 € » : le prix d'un concurrent, gardé.
    expect(f.filter((x) => x.chiffres.join() === "12").map((x) => x.texte.split(" ")[0])).toEqual(["Tilli", "La"]);
    // Sans le nom ni les faits du client, ses chiffres seraient des affirmations sans page.
    expect(A.repartition(A.affirmationsSimples(etude("havane"))).sansPage).toBeGreaterThan(0);
  });

  it("7. un chiffre sans page à lui est « non vérifiable », décidé par le code", async () => {
    const texte = "Le marché a grandi de 12 % selon l'enquête Kantar.\n\nEn 2024, 43 % des paiements se font en espèces selon la Banque de France ([banque-france.fr](https://www.banque-france.fr/etude)).";
    const a = A.affirmationsSimples(texte);
    expect(a.map((x) => [x.chiffres.join(), x.url])).toEqual([["12", ""], ["43", "https://www.banque-france.fr/etude"]]);
    VE.pagesDeps.lire = async () => ({ texte: `${"Étude sur les paiements. ".repeat(12)} En 2024, 43 % des paiements en point de vente.` });
    const v = await VE.verifierLEtude({ texte, affirmations: [], recherches: [], sources: [], reponseId: "r", modele: "m", at: 0 }, async () => ({ lignes: [{ id: "a2", verdict: "confirme", portee: "2024, France", note: "" }] }));
    expect(v.lignes.map((l) => [l.verdict, l.note])).toEqual([["non_verifiable", "aucune page citée pour cette affirmation"], ["confirme", ""]]);
  });

  it("8. rejeu gratuit de la relecture : chaque page lue une fois, les chiffres retrouvés avant et après, la demande bornée", async () => {
    const pages: Record<string, string> = {
      [INSEE]: VE.pageLue(fs.readFileSync(`${FIX}/insee-nantes.html`), "text/html;charset=UTF-8").texte!,
      [RAPID]: VE.pageLue(fs.readFileSync(`${FIX}/rapid-couture.html`), "text/html; charset=UTF-8").texte!,
    };
    const lues: string[] = [];
    VE.pagesDeps.lire = async (url) => { lues.push(url); return pages[url] ? { texte: pages[url] } : { texte: null, pourquoi: "illisible" }; };
    const retrouves = (as: { texte: string; url: string; chiffres?: string[] }[]) => {
      const sur = as.filter((a) => pages[a.url]);
      return { chiffres: sur.flatMap((a) => VE.chiffresCherches(a)).length, retrouves: sur.flatMap((a) => VE.chiffresCherches(a).filter((c) => VE.chiffreSurLaPage(c, pages[a.url]))).length };
    };
    // Avant : trois paragraphes rattachés à ces deux pages, avec tous leurs nombres. 11 « retrouvés » sur 12, mais quatre
    // ne prouvent rien : les années 2023 et 2025, le « 15 » de PagesJaunes lu par hasard sur la page de l'Insee, et les prix
    // du client (12 € et 25 €) lus par hasard sur celle de Rapid Couture.
    expect(retrouves(essai("fil-dor").affirmations)).toEqual({ chiffres: 12, retrouves: 11 });
    // Après : six affirmations simples, chacune avec son chiffre, toutes retrouvées sur leur page.
    expect(retrouves(simples("fil-dor"))).toEqual({ chiffres: 6, retrouves: 6 });

    let demande = "";
    const max = 16_000 * 3 - VE.VERIFICATEUR_SYSTEM.length;
    const v = await VE.verifierLEtude({ texte: etude("fil-dor"), affirmations: [], recherches: [], sources: [], reponseId: "r", modele: "m", at: 0 }, async (p) => { demande = p; return { lignes: [...p.matchAll(/^\[(a\d+)\]/gm)].map((m) => ({ id: m[1], verdict: "confirme" as const, portee: "", note: "" })) }; }, max, CLIENTS["fil-dor"]);
    // Chaque page lue une seule fois, même quand elle porte plusieurs affirmations.
    expect(lues.length).toBe(new Set(lues).size);
    // Une page, ses passages une fois, puis ses affirmations : les six chiffres partent au vérificateur, dans deux blocs.
    expect(demande.match(/^Page : /gm)).toHaveLength(2);
    expect(demande.match(/^\[a\d+\] (?:Chiffre|Prix) : /gm)).toHaveLength(6);
    expect(demande.length).toBeLessThanOrEqual(max);
    expect(demande).toContain("[a2] Chiffre : « Nantes comptait 327 734 habitants » (phrase de l'étude : « Nantes comptait 327 734 habitants et 175 195 ménages en 2023. »)");
    expect(v.lignes).toHaveLength(31);
    expect(v.lignes.filter((l) => l.verdict === "confirme")).toHaveLength(6);
    // Les autres pages ne sont pas lues ici : « non vérifiables », jamais confirmées.
    expect(v.lignes.filter((l) => l.verdict !== "confirme").every((l) => l.parLeCode && l.verdict === "non_verifiable")).toBe(true);

    // Ce que reçoit la création : lisible et fidèle, une ligne par phrase, chaque affirmation avec son verdict.
    const clair = DO.verificationEnClair(v);
    expect(clair).toContain("| Nantes comptait 327 734 habitants et 175 195 ménages en 2023. | Confirmé | — |");
    expect(clair).toContain("| Son extrait de tarifs 2025, encore affiché lors de la recherche, indique 13 € pour l’ourlet piqué de pantalon et 15 € pour l’invisible ; rubrique jupe et robe : ourlet dès 18 €, reprise de largeur dès 22 €. | Confirmé | — |");
    const melange = DO.verificationEnClair({ ...v, lignes: v.lignes.map((l) => (l.affirmation === "175 195 ménages en 2023." ? { ...l, verdict: "absent" as const, note: "« 175195 » non retrouvé sur la page" } : l)) });
    expect(melange).toContain("| Nantes comptait 327 734 habitants et 175 195 ménages en 2023. | « Nantes comptait 327 734 habitants » : Confirmé ; « 175 195 ménages en 2023. » : Absent de la page (« 175195 » non retrouvé sur la page) | — |");
  });

  it("9. une page dont aucun chiffre n'est retrouvé : « absent » par le code, sans appel au vérificateur", async () => {
    VE.pagesDeps.lire = async () => ({ texte: `${"Les tarifs de l'atelier. ".repeat(12)} Ourlet 14 €.` });
    const texte = "L'atelier Bobine affiche un ourlet à 13 € ([bobine.fr](https://bobine.fr/tarifs)).";
    let appele = false;
    const v = await VE.verifierLEtude({ texte, affirmations: [], recherches: [], sources: [], reponseId: "r", modele: "m", at: 0 }, async () => { appele = true; return { lignes: [] }; });
    expect(appele).toBe(false);
    expect(v.lignes.map((l) => [l.verdict, l.note, l.parLeCode])).toEqual([["absent", "« 13 » non retrouvé sur la page", true]]);
  });

  it("10. le texte de l'étude ne change pas ; l'étude garde ses citations et ses affirmations simples", () => {
    const texte = etude("fil-dor");
    const citations = A.citationsDuTexte(texte);
    expect(citations).toHaveLength(25);
    const e = R.etudeDeLaReponse({ id: "r", status: "completed", model: "m", usage: { input: 0, cachedInput: 0, output: 0, reasoning: 0 }, texte, citations, recherches: [], incomplet: null });
    expect(e.texte).toBe(texte);
    expect(e.citations).toEqual(citations);
    expect(e.affirmations.every((a) => "genre" in a)).toBe(true);
    expect(e.affirmations.some((a) => a.texte === "Nantes comptait 327 734 habitants")).toBe(true);
  });
});
