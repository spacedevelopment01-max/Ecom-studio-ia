/**
 * Les corrections de la nouvelle chaîne des angles après l'essai réel du 28 novembre 2026 (deux clients, 1,73 €), sur les
 * vrais fichiers de l'essai (tests/fixtures/angles-v2-essai/) : le nom de la marque donné au vérificateur, une condition
 * par sujet, les chiffres de mise en scène, les marques de mise en forme, les sources relues, et la relecture des pages.
 * Aucun appel réel, aucun téléchargement.
 */
import fs from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

const FIX = "tests/fixtures/angles-v2-essai";
type Essai = { texte: string; conditionsDuRelecteur: string[][]; controlesDuRelecteur: Record<string, { ok: boolean; detail: string }>[]; conditionsMontrees: string[][]; affirmations: { id: string; texte: string; url: string; titre: string }[] };
const essai = (c: string) => JSON.parse(fs.readFileSync(`${FIX}/${c}.json`, "utf8")) as Essai;

describe("angles v2 : corrections de l'essai réel", async () => {
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const VE = await import("@/lib/syna-agent/angles-v2/verification-etude");
  const K = await import("@/lib/syna-agent/angles-v2/consignes");
  const D = await import("@/lib/ai/reponse-differee");
  const R = await import("@/lib/syna-agent/angles-v2/recherche");
  afterEach(() => { VE.pagesDeps.lire = undefined; VE.pagesDeps.pdf = undefined; });

  /** La réponse du relecteur telle qu'elle était à l'essai (conditions et contrôles du modèle seuls). */
  const reluALEssai = (e: Essai) => ({ strategies: e.conditionsDuRelecteur.map((conditions, i) => ({
    ...Object.fromEntries(["titre", "clientele", "psychologie", "pourquoi", "emotion", "positionnement", "signature", "accroche", "campagne"].map((c) => [c, ""])),
    controles: Object.fromEntries((Object.keys(VS.REGLES) as (keyof typeof VS.REGLES)[]).map((r) => [r, e.controlesDuRelecteur[i][VS.REGLES[r]] ?? { ok: true, detail: "" }])),
    conditions,
  })) }) as never;
  const FICHE_HAVANE = { nom: "Havane", services: false, offre: "Maroquinerie artisanale : sacs, portefeuilles et ceintures en cuir", produits: ["Sac cabas", "Portefeuille", "Ceinture"], prix: "Sac cabas 180 €, portefeuille 60 €, ceinture 50 €", mentions: [], clientele: "Des femmes et des hommes", interdits: [] };

  it("1. le nom de la marque arrive au vérificateur des stratégies comme un fait, avec l'offre et les faits donnés", () => {
    const faits = K.faitsPourLaVerification(FICHE_HAVANE);
    expect(faits).toContain("« Havane »");
    expect(faits).toContain("Maroquinerie artisanale");
    expect(faits).toContain("180 €");
    const demande = VS.demandeAuRelecteur({ faits, verification: "# Vérification", texte: essai("havane").texte, mixte: true, personnesPermises: false });
    expect(demande.split("# Ce que le Studio sait")[0]).toContain("Nom de la marque, choisi et validé par le client : « Havane »");
    // La création, elle, garde ses faits tels quels (la demande du propriétaire mot pour mot, aucune règle de plus).
    expect(K.faitsPourLaCreation(FICHE_HAVANE)).not.toContain("Nom de la marque");
    // Le code connaît les mêmes faits : les prix donnés ne sont jamais « à prouver ».
    expect(VS.controlesDuCode({ titre: "t", clientele: "c", psychologie: "", pourquoi: "", emotion: "", positionnement: "", signature: "Havane.", accroche: "Le cabas à 180 €.", campagne: "" }, { faits, mixte: false, personnesPermises: true }).promesse).toBeUndefined();
    // Une condition qui fait confirmer le nom de la marque n'est jamais montrée (carte 1 du premier client à l'essai).
    const e = essai("havane");
    expect(e.conditionsMontrees[0][0]).toMatch(/^Confirme que « Havane » est bien le nom de ta marque/);
    const { strategies } = VS.strategiesVerifiees(reluALEssai(e), e.texte, { faits, mixte: true, personnesPermises: false });
    for (const s of strategies) expect(s.conditions.join(" ")).not.toMatch(/nom de ta marque/);
  });

  it("2. une seule condition par sujet : celle du relecteur sur les personnes et les scènes jouées, celle du code à défaut", () => {
    for (const c of ["havane", "fil-dor"]) {
      const e = essai(c);
      // À l'essai : la condition du relecteur sur les personnes, puis la même écrite par le code, sur chaque carte.
      for (const montrees of e.conditionsMontrees) expect(montrees.some((x) => x.startsWith("La campagne montre des personnes"))).toBe(true);
      const { strategies } = VS.strategiesVerifiees(reluALEssai(e), e.texte, { faits: "", mixte: true, personnesPermises: false });
      strategies.forEach((s, i) => {
        expect(s.conditions.filter((x) => x.startsWith("La campagne montre des personnes"))).toHaveLength(0);
        expect(s.conditions.filter((x) => x.startsWith("Les paroles à la première personne sont écrites par la marque"))).toHaveLength(0);
        // Les conditions du relecteur sur un autre sujet restent toutes (hypothèses, double sens).
        for (const x of e.conditionsDuRelecteur[i].filter((t) => /hypoth[èe]se|se lise pas/.test(t))) expect(s.conditions).toContain(x);
        // Le contrôle du code reste en défaut : seule la condition en double disparaît.
        expect(s.controles.find((k) => k.regle === VS.REGLES.personnes)?.ok).toBe(false);
      });
    }
    // Sans condition du relecteur sur le sujet : celle du code est écrite.
    expect(VS.conditionsDedoublonnees(["Considère cette clientèle comme une hypothèse."], { personnes: "x" })).toEqual(["Considère cette clientèle comme une hypothèse.", "La campagne montre des personnes : je ne le fais qu'avec une photo que tu me donnes ou ton accord écrit."]);
    // Jamais deux fois la même.
    expect(VS.conditionsDedoublonnees(["Fournis une photo.", "Fournis une photo."], {})).toEqual(["Fournis une photo."]);
  });

  it("3. l'heure d'une scène et la durée d'un film ne sont jamais des chiffres à prouver ; les faits et promesses le restent", () => {
    const e = essai("fil-dor");
    expect(e.conditionsMontrees[1]).toContain("Ce qui suit doit être prouvé avant d'être écrit : 8 h, 02, 20.");
    const { strategies } = VS.strategiesVerifiees(reluALEssai(e), e.texte, { faits: "", mixte: true, personnesPermises: false });
    expect(strategies[1].accroche).toContain("À 8 h");
    expect(strategies[1].campagne).toContain("Un film de 20 secondes");
    expect(strategies[1].conditions.join(" ")).not.toMatch(/prouvé avant d'être écrit|une fois prouvés/);
    expect(strategies[1].controles.find((k) => k.regle === VS.REGLES.promesse)?.parLeCode).toBe(false);
    const vide = { titre: "", clientele: "", psychologie: "", pourquoi: "", emotion: "", positionnement: "", signature: "" };
    for (const campagne of ["Un plan de 3 secondes sur la main, épisode 2, scène 1, à 20:30.", "Spot de 15 s, tourné vers 7 h du matin."]) expect(VS.controlesDuCode({ ...vide, accroche: "Le matin.", campagne }, { faits: "", mixte: false, personnesPermises: true }).promesse).toBeUndefined();
    for (const [accroche, attendu] of [["Livré en 48 h.", "48 h"], ["Garantie 2 ans.", "2 ans"], ["Noté 4,8 par nos clients.", "4,8"], ["Déjà 300 clients.", "300"], ["−20 % sur tout.", "20 %"], ["Depuis 2019.", "2019"]] as const) {
      expect(VS.controlesDuCode({ ...vide, accroche, campagne: "" }, { faits: "", mixte: false, personnesPermises: true }).promesse).toContain(attendu);
    }
  });

  it("4. aucune marque de mise en forme ne reste sur les cartes ; les mots sont ceux du créatif", () => {
    const e = essai("havane");
    expect((e.texte.match(/\*\*«/g) ?? []).length).toBeGreaterThan(0);
    const { strategies } = VS.strategiesVerifiees(reluALEssai(e), e.texte, { faits: "", mixte: true, personnesPermises: false });
    for (const s of strategies) for (const c of ["titre", "clientele", "psychologie", "pourquoi", "emotion", "positionnement", "signature", "accroche", "campagne"] as const) {
      expect(s[c]).not.toMatch(/\*|__|`|^#|^\s*[-•]\s/);
      // Mot pour mot : chaque partie se lit dans la réponse du créatif, marques ôtées.
      expect(VS.recopieMotPourMot(s[c], e.texte)).toBe(true);
    }
    expect(strategies[0].pourquoi).toContain("« Je sais déjà avec quoi je le porterais. »");
    expect(strategies[0].accroche).toBe("Même tenue. Pas la même allure.");
    expect(VS.sansMiseEnForme("## Titre\n- **« Un »** et *deux*, __trois__, `quatre` et #nantes")).toBe("Titre\n« Un » et deux, trois, quatre et #nantes");
  });

  it("5a. les sources de la recherche sont redemandées à chaque lecture de la réponse déposée", async () => {
    expect(D.adresseDeLecture("resp_abc", ["web_search_call.action.sources"])).toBe("https://api.openai.com/v1/responses/resp_abc?include[]=web_search_call.action.sources");
    expect(D.adresseDeLecture("resp_abc")).toBe("https://api.openai.com/v1/responses/resp_abc");
    // La réponse relue à l'essai du chef d'orchestre, sans les sources (lecture sans « include ») : les pages ouvertes et
    // citées deviennent quand même les sources de l'étude, jamais une liste vide.
    const brute = JSON.parse(fs.readFileSync(`${FIX}/reponse-relue-sans-sources.json`, "utf8"));
    const r = D.reponseGardee(brute);
    expect(r.recherches.flatMap((x) => x.sources)).toEqual([]);
    expect(r.citations.length).toBe(2);
    const etude = R.etudeDeLaReponse(r);
    expect(etude.sources.length).toBeGreaterThanOrEqual(2);
    expect(etude.sources).toContain(r.recherches.find((x) => x.type === "open_page")!.url);
    for (const c of r.citations) expect(etude.sources).toContain(c.url);
    // Avec les sources rendues par l'outil (forme de l'API), elles viennent en premier.
    brute.output[0].action.sources = [{ type: "url", url: "https://source.example/a" }];
    expect(R.etudeDeLaReponse(D.reponseGardee(brute)).sources[0]).toBe("https://source.example/a");
  });

  it("5a. la lecture de la demande déposée porte include[]=web_search_call.action.sources", async () => {
    const vus: string[] = [];
    const avant = { ...D.depotDeps };
    const { account } = await import("./conversation209-fixtures");
    const { setJsonSetting, setSetting } = await import("@/lib/settings");
    const M = await import("@/lib/syna-agent/models");
    setSetting("provider.openai.apiKey", "sk-faux-pour-les-tests", true);
    setJsonSetting("ai.prices", { [`openai:${M.ANGLES_V2_MODELS.recherche.model}`]: { unit: "tokens", inputPerM: 2, cachedInputPerM: 0.2, outputPerM: 10 }, "openai:web_search": { unit: "call", perCall: 0.01 } });
    setJsonSetting("ai.textModels", { [`openai:${M.ANGLES_V2_MODELS.recherche.model}`]: { confirmedAt: Date.now() } });
    D.depotDeps.attendre = async () => {}; D.depotDeps.patienceMs = 60_000;
    D.depotDeps.fetch = (async (url: string, init: any) => {
      vus.push(`${init?.method ?? "GET"} ${url}`);
      if (init?.method === "POST") return new Response(JSON.stringify({ id: "resp_src", status: "queued" }), { status: 200 });
      if (init?.method === "DELETE") return new Response("{}", { status: 200 });
      return new Response(JSON.stringify({ id: "resp_src", status: "completed", model: M.ANGLES_V2_MODELS.recherche.model, usage: { input_tokens: 10, output_tokens: 10 }, output: [{ type: "web_search_call", status: "completed", action: { type: "search", query: "q", sources: [{ type: "url", url: "https://source.example/b" }] } }, { type: "message", content: [{ type: "output_text", text: "Étude.", annotations: [] }] }] }), { status: 200 });
    }) as never;
    try {
      const user = await account();
      const r = await D.demandeDeposee({ userId: user.id, projectId: null, task: "strategy", usageKey: `sources:${user.id}`, promptKey: "essai", corps: R.corpsDeLaRecherche("consigne"), maxMicro: 900_000 });
      expect(vus.filter((v) => v.startsWith("GET"))).toEqual(["GET https://api.openai.com/v1/responses/resp_src?include[]=web_search_call.action.sources"]);
      expect(r.recherches[0].sources).toEqual(["https://source.example/b"]);
    } finally { Object.assign(D.depotDeps, avant); }
  });

  it("5b. la page est lue comme une personne la lit : ni scripts ni styles, les chiffres retrouvés (« 327 734 » après « 2023 »)", () => {
    const insee = VE.pageLue(fs.readFileSync(`${FIX}/insee-nantes.html`), "text/html;charset=UTF-8");
    const rapid = VE.pageLue(fs.readFileSync(`${FIX}/rapid-couture.html`), "text/html; charset=UTF-8");
    const e = essai("fil-dor");
    const nantes = e.affirmations.find((a) => a.texte.includes("327 734"))!, tarifs = e.affirmations.find((a) => a.texte.includes("13 € pour l’ourlet piqué"))!;
    // La population et les ménages de Nantes : l'ancienne lecture collait l'année au nombre (« 2023327734 »).
    expect(VE.chiffresDe(nantes.texte)).toEqual(expect.arrayContaining(["327734", "175195"]));
    expect(VE.chiffreSurLaPage("327734", insee.texte!)).toBe(true);
    expect(VE.chiffreSurLaPage("175195", insee.texte!)).toBe(true);
    // Les tarifs de l'atelier : les passages montrés au vérificateur sont les tarifs, jamais le code de la page.
    const passages = VE.passagesDeLaPage(tarifs, rapid.texte!, 900);
    expect(passages).toMatch(/Ourlets piqués 13/);
    expect(passages).not.toMatch(/[{};]|function|var\(/);
    for (const c of ["13", "15", "18", "22"]) expect(VE.chiffreSurLaPage(c, rapid.texte!)).toBe(true);
  });

  it("5b. normalisation des chiffres : espaces fines, insécables, points de milliers, virgules, zéros inutiles, entités", () => {
    const page = (t: string) => VE.pageLue(Buffer.from(`<html><head><style>.a{color:#189}</style><script>var x = 2100;</script></head><body><p>${"Texte de la page. ".repeat(15)}</p><p>${t}</p></body></html>`), "text/html").texte!;
    expect(VE.chiffreSurLaPage("1200", page("1&#8239;200 €"))).toBe(true);
    expect(VE.chiffreSurLaPage("1200", page("1&nbsp;200&nbsp;€"))).toBe(true);
    expect(VE.chiffreSurLaPage("1200", page("1.200€"))).toBe(true);
    expect(VE.chiffreSurLaPage("189", page("189,00 €"))).toBe(true);
    expect(VE.chiffreSurLaPage("4.5", page("4,50 sur 5"))).toBe(true);
    expect(VE.chiffresDe("un ourlet à 189,00 € et 1 200 clients")).toEqual(["189", "1200"]);
    // Ce qui n'est que du code de la page ne prouve rien.
    expect(VE.chiffreSurLaPage("189", page("rien"))).toBe(false);
    expect(VE.chiffreSurLaPage("2100", page("rien"))).toBe(false);
    // Deux nombres voisins ne se collent jamais.
    expect(VE.chiffreSurLaPage("2023", page("en 2023 327 734 habitants"))).toBe(true);
  });

  it("5b. les données en coulisses (prix chargés par un script) sont lues, jamais le code ; un PDF est lu en texte", () => {
    const html = `<html><body><p>${"Boutique de l'atelier. ".repeat(15)}</p><script type="application/json">{"product":{"name":"Cabas Lili en cuir","formattedPrice":"210,00 €","css":"display:none;width:10px"}}</script></body></html>`;
    const t = VE.pageLue(Buffer.from(html), "text/html").texte!;
    expect(t).toContain("Cabas Lili en cuir");
    expect(VE.chiffreSurLaPage("210", t)).toBe(true);
    expect(t).not.toMatch(/display:none/);
    VE.pagesDeps.pdf = () => `${"Étude de la filière. ".repeat(12)} 85 % des consommateurs veulent voir et toucher.`;
    const pdf = VE.pageLue(Buffer.from("%PDF-1.7 ..."), "application/pdf");
    expect(VE.chiffreSurLaPage("85", pdf.texte!)).toBe(true);
    VE.pagesDeps.pdf = () => null;
    expect(VE.pageLue(Buffer.from("%PDF-1.7 ..."), "application/pdf")).toEqual({ texte: null, pourquoi: "pdf" });
  });
});
