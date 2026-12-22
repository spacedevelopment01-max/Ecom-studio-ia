/**
 * CE QUE SINA LIT DE SON PROJET (22 décembre 2026) : des faits, jamais des ordres. Constat de l'audit : devant douze
 * esquisses numérotées, elle lisait « rien n'est encore proposé » et une page de consignes d'une autre étape ; « j'aime le
 * 3 et le 6 » n'avait rien à quoi se rattacher. Aucun appel à l'IA.
 */
import { describe, expect, it } from "vitest";

describe("SINA — où en est son projet, en faits", async () => {
  const { ouEnEtesVous } = await import("@/lib/syna-agent/cerveau/etape");
  const { emptyJourney, setStep } = await import("@/lib/syna-agent/journey");
  const { enNatif } = await import("@/lib/syna-agent/cerveau/outils");
  type J = ReturnType<typeof emptyJourney>;
  const a = (value: string) => ({ value, status: "answered" as const, source: "client" as const, at: Date.now() });
  const a_l_etape = (n: number, change: Partial<J> = {}): J => { const j = { ...emptyJourney(), ...change }; for (let i = 0; i < n; i++) setStep(j, i, "done"); setStep(j, n, "doing"); return j; };
  const esquisse = (numero: number, plus: Record<string, unknown> = {}) => ({ numero, assetId: `esq${numero}`, modele: "gpt-image", piste: `piste ${numero}`, tour: 1, recherche: 1, requestId: null, ...plus });
  const graphistes = (plus: Record<string, unknown> = {}) => ({ nom: "Écume", max: 3, esquisses: Array.from({ length: 12 }, (_, i) => esquisse(i + 1)), refusees: 0, planches: [], recherches: 1, notes: [], at: 1, ...plus }) as never;
  const noms = (plus: Record<string, unknown> = {}) => ({ list: [{ name: "Écume", why: "la mousse et la mer en un mot", detail: "", doute: null }, { name: "Salin", why: "le sel des marais", detail: "", doute: "proche d'une marque de sel" }], verifies: true, atelier: "t", count: 3, at: 1, ...plus }) as never;
  /** Ce qui ferait d'un fait un ordre : la méthode est dans les cahiers. */
  const sansOrdre = (t: string) => { expect(t).not.toMatch(/appelle |dis-lui|dis-le|propose-lui|demande-lui|ne lui redemande|NE LE REDEMANDE|n'invente|jamais à sa place|consigne|AVANT de lancer|repère/i); return t; };

  it("faire connaissance : ce qui reste à aborder, en quelques mots, puis les faits que ses images pourront écrire", () => {
    const debut = sansOrdre(ouEnEtesVous(emptyJourney()));
    expect(debut).toContain("1. Faire connaissance : en cours");
    expect(debut).toContain("[business] s'il vend des produits ou des services");
    expect(debut).toContain("[audience] qui achète, dans quelle situation");
    // Rien qui ne servirait pas encore : ni les faits à montrer, ni les sujets de son métier, avant de savoir ce qu'il vend.
    expect(debut).not.toContain("Utile aussi");
    const j = emptyJourney(); j.start = { business: a("products"), offer: a("des bols en grès tournés à la main") };
    const suite = sansOrdre(ouEnEtesVous(j, { faits: { connus: "Ville (donné : « Nantes »)", restent: [{ sujet: "formats", libelle: "Formats", question: "ses formats ou ses poids", portee: "chacun", produits: ["Bol", "Tasse"] }] }, notes: [{ sujet: "son histoire" }] }));
    expect(suite).not.toContain("[business]");
    expect(suite).toContain("Faits à montrer, déjà répondus : Ville (donné : « Nantes »).");
    expect(suite).toContain("[formats] ses formats ou ses poids (pour « Bol », « Tasse »)");
    expect(suite).toContain("comment c'est fabriqué");
    expect(suite).not.toContain("son histoire :");
    // Quand tout est abordé, elle le sait.
    for (const f of ["existing", "audience", "image", "setup", "market", "price", "difference", "taste", "photos", "language", "contact", "platform"] as const) j.start[f] = a(f === "existing" ? "non, rien" : "oui");
    expect(sansOrdre(ouEnEtesVous(j))).toContain("Tous les sujets de sa fiche ont été abordés.");
    expect(ouEnEtesVous(j)).toContain("Son résumé n'a pas encore été confirmé.");
  });

  it("la marque : le nom choisi, les esquisses par leur numéro, leurs phrases, les versions améliorées, son choix", () => {
    expect(sansOrdre(ouEnEtesVous(a_l_etape(1), { identites: 3 }))).toContain("Rien n'est encore créé. Il aura 3 identités à comparer.");
    const aChoisir = sansOrdre(ouEnEtesVous(a_l_etape(1, { nomsDeLaMarque: noms() })));
    expect(aChoisir).toContain("« Écume » (la mousse et la mer en un mot) ; « Salin » (le sel des marais ; ton doute : proche d'une marque de sel). Il n'a pas encore choisi.");
    expect(aChoisir).not.toContain("Rien n'est encore créé");
    // Un nom comparé à rien n'est dit ni vérifié ni libre.
    expect(ouEnEtesVous(a_l_etape(1, { nomsDeLaMarque: noms({ verifies: false, verification: "non_verifie", pourquoiNonVerifie: "rien_trouve" }) }))).toContain("ces noms ne sont ni vérifiés ni libres");

    const j = a_l_etape(1, { nomsDeLaMarque: noms({ choisi: "Écume" }), graphistes: graphistes({ esquisses: Array.from({ length: 12 }, (_, i) => esquisse(i + 1, i + 1 === 5 ? { phrase: { texte: "SAVONNERIE ARTISANALE / SAVONS · BAUMES", ok: true, lignes: ["SAVONNERIE ARTISANALE", "SAVONS · BAUMES"] } } : i + 1 === 7 ? { phrase: { texte: "SAVONERIE", ok: false } } : {})) }) });
    const t = sansOrdre(ouEnEtesVous(j));
    expect(t).toContain("Il a choisi « Écume ».");
    expect(t).toContain("12 esquisses de logo montrées, numérotées de 1 à 12. Il peut en garder de 2 à 3.");
    expect(t).toContain("5 « SAVONNERIE ARTISANALE / SAVONS · BAUMES » ; 7 « SAVONERIE » (orthographe pas sûre");
    expect(t).toContain("Il n'a pas encore choisi.");

    // Une deuxième planche, deux logos améliorés, puis son choix : chaque numéro reste retrouvable.
    const plus = { ...j, graphistes: graphistes({ recherches: 2, esquisses: [...Array.from({ length: 12 }, (_, i) => esquisse(i + 1)), esquisse(13, { amelioreDe: 3 }), esquisse(14, { amelioreDe: 6 }), ...Array.from({ length: 12 }, (_, i) => esquisse(i + 15, { recherche: 2 }))], logos: [{ numero: 13, ok: true, essais: 1, ameliore: true }, { numero: 5, ok: false, essais: 2, raison: "le É est mal écrit" }], choix: [13, 5], phrases: { "13": { aucune: true } } }) };
    const u = sansOrdre(ouEnEtesVous(plus));
    expect(u).toContain("26 esquisses de logo montrées, numérotées de 1 à 26, en 2 planches (1 à 12, puis 15 à 26).");
    expect(u).toContain("le 13 reprend le 3 (déjà fini, le choisir ne coûte rien) ; le 14 reprend le 6");
    expect(u).toContain("Il garde : 13 (sans phrase), 5.");
    expect(u).toContain("Logos finis : 13 ; 5 : pas réussi (le É est mal écrit).");
  });

  it("ses planches : ce qu'il voit, ce qui est gardé de côté et pourquoi, son choix, puis sa marque terminée", () => {
    const planche = (key: string, name: string, images: Record<string, unknown> | null) => ({ key, name, slogan: "La mer en savon", territory: "un marché du bord de mer", ground: "blanc", board: { idea: { belief: "se laver est un plaisir simple" }, toProve: ["le lait d'ânesse vient de Bretagne"], images } });
    const j = a_l_etape(1, { identities: { round: 1, at: 1, issues: [], comparison: "", list: [planche("A", "Écume", { logo: { id: "l1" }, hero: { id: "h1" }, site: { id: "s1" } }), planche("B", "Salin", { hero: { id: "h2" }, site: { id: "s2" } })] as never, study: { quotes: [], quoteCount: 6, sources: 9, competitors: ["Marius Fabre"], mould: "des pastels et des fleurs", substitutes: [], notFound: [] } } });
    const t = sansOrdre(ouEnEtesVous(j));
    expect(t).toContain("A « Écume », idée : se laver est un plaisir simple ; slogan « La mer en savon »");
    expect(t).toContain("à prouver : le lait d'ânesse vient de Bretagne");
    expect(t).toContain("Gardées de côté, pas montrées, parce qu'il y manque une image : B « Salin » (le logo).");
    expect(t).toContain("ce que fait toute la catégorie : des pastels et des fleurs");
    expect(t).not.toContain("ne voulait pas les finir");
    expect(ouEnEtesVous(j, { refusDeFinir: true })).toContain("Il t'a déjà dit qu'il ne voulait pas les finir pour l'instant.");

    const choisie = a_l_etape(2, { identities: j.identities, identityChoice: { key: "A", mix: { palette: "B" }, at: 1 } });
    expect(sansOrdre(ouEnEtesVous(choisie))).toContain("Il a choisi l'identité A « Écume », avec les couleurs de B.");
    const finie = a_l_etape(2, { identities: j.identities, identityChoice: { key: "A", mix: {}, at: 1 }, brandFinish: { at: 1, images: { logo: { id: "l1", w: 1, h: 1 }, object: { id: "o1", w: 1, h: 1 } } as never, issues: ["la grande scène : le savon est coupé"] } });
    const f = sansOrdre(ouEnEtesVous(finie));
    expect(f).toContain("Sa marque terminée est affichée : le logo, l'objet qui porte le logo");
    expect(f).toContain("Ce qui a raté ou reste imparfait : la grande scène : le savon est coupé.");
  });

  it("les angles, l'activité, le site : ce qui manque se nomme, ce qui bloque se dit", () => {
    expect(sansOrdre(ouEnEtesVous(a_l_etape(4)))).toContain("ce qu'est un angle marketing ne lui a pas encore été expliqué");
    expect(ouEnEtesVous(a_l_etape(4, { anglesExpliques: { at: 1 } }))).toContain("il n'a pas encore dit s'il en veut");

    expect(sansOrdre(ouEnEtesVous(a_l_etape(5)))).toContain("n'a pas encore été préparée");
    const activity = { company: {}, none: ["phone"], missing: [{ key: "address", question: "?", required: true }, { key: "siret", question: "?", required: false }], angle: null, keyMessages: [], objections: [], offer: { price: null, facts: [] }, products: [{ id: "p", title: "Savon Embruns", price: 9.5, status: "active" }, { id: "q", title: "Baume", price: null, status: "active" }], at: 1 } as never;
    const t = sansOrdre(ouEnEtesVous(a_l_etape(5, { activity })));
    expect(t).toContain("2 produits enregistrés : Savon Embruns 9,50 € ; Baume sans prix.");
    expect(t).toContain("son site ne peut pas s'en passer : Adresse [address].");
    expect(t).toContain("Facultatif, pas encore demandé : SIRET [siret].");
    expect(t).toContain("Il n'en veut pas sur son site : Téléphone.");

    const site = { at: 1, report: { pages: [], concept: null, signe: null, aRevoir: ["le bouton du menu est serré"], montage: null, pret: false, aCompleter: ["adresse e-mail"], photosPagesLimitees: null } } as never;
    const enRelecture = a_l_etape(6, { site }); setStep(enRelecture, 6, "review");
    const s = sansOrdre(ouEnEtesVous(enRelecture));
    expect(s).toContain("Son site est créé, il peut le voir et le modifier ; il ne l'a pas encore validé.");
    expect(s).toContain("informations « À compléter » : adresse e-mail | à revoir : le bouton du menu est serré");
    expect(s).not.toMatch(/[{}[\]]/);
  });

  it("ses publications commencées avant son site ne sont pas oubliées ; une étape fermée se dit", () => {
    const posts = { groups: [{ title: "a" }, { title: "b" }], round: 1 } as never;
    const t = sansOrdre(ouEnEtesVous(a_l_etape(5, { posts })));
    expect(t).toContain("Un plan de 2 publications est écrit (plus bas, en entier) ; aucune image n'est créée.");
    expect(sansOrdre(ouEnEtesVous(a_l_etape(9)))).toContain("n'est pas encore ouverte dans le Studio");
  });

  it("les outils cités portent le nom qu'elle connaît", () => {
    const t = enNatif(ouEnEtesVous(a_l_etape(2)));
    expect(t).toContain("brand_finish");
    expect(t).not.toMatch(/brand\.finish/);
  });
});
