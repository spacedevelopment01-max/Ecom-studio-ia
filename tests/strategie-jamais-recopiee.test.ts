/**
 * LA STRATÉGIE N'EST JAMAIS RECOPIÉE (29 novembre 2026, essai réel : le plan de l'accueil dessiné reprenait presque mot pour
 * mot le positionnement, « L'univers raconte la ville vécue plutôt que la ville visitée… » devenu « La ville vécue plutôt
 * que la ville visitée : … »). Seules l'accroche et la signature peuvent être reprises telles quelles dans un texte pour le
 * visiteur ; les autres champs guident les textes. Contrôle sans IA : plus de 5 mots consécutifs repris d'un de ces champs
 * (casse, ponctuation, accents et apostrophes ignorés) est un défaut. Aucun appel : la stratégie réelle de Havane (fixture).
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { HAVANE, chargerHavane } from "./havane-plan-fixtures";
import type { StrategieV2 } from "@/lib/syna-agent/angles-v2/dossier";

process.env.STUDIO_SYNA_AGENT = "1";

/** Les noms des clients d'essai : jamais dans une consigne envoyée à l'IA. */
const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex|Toulouse/i;
const STRATEGIE: StrategieV2 = HAVANE.parcours.angles.list.find((a: { id: string }) => a.id === HAVANE.parcours.angleChoice.id).strategie;
/** La phrase de l'essai réel, reprise du positionnement. */
const RECOPIE = "La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers.";

describe("la stratégie jamais recopiée : la fonction partagée", async () => {
  const CO = await import("@/lib/syna-agent/angles-v2/communication");

  it("6 mots consécutifs repris d'un champ = défaut ; 5 = permis ; casse, accents, ponctuation et apostrophes ignorés", () => {
    expect(STRATEGIE.positionnement).toContain("la ville vécue plutôt que la ville visitée");
    const r = CO.recopieDeLaStrategie(RECOPIE, STRATEGIE);
    expect(r).toEqual([{ suite: "La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers", champ: "positionnement" }]);
    // Exactement 6 mots à la suite : défaut.
    expect(CO.recopieDeLaStrategie("Ici, la ville vécue plutôt que la mer.", STRATEGIE).map((x) => x.suite)).toEqual(["la ville vécue plutôt que la"]);
    // 5 mots à la suite : permis.
    expect(CO.recopieDeLaStrategie("Ici, la ville vécue plutôt que rêvée.", STRATEGIE)).toEqual([]);
    // Normalisé : majuscules, accents retirés, virgule ajoutée.
    expect(CO.recopieDeLaStrategie("LA VILLE VECUE, plutot que la ville visitee", STRATEGIE).map((x) => x.champ)).toEqual(["positionnement"]);
    // Apostrophes droites ou typographiques : les mêmes mots (le pourquoi de la stratégie).
    expect(CO.recopieDeLaStrategie("Ici, c'est de là que vient l'objet du matin.", STRATEGIE).map((x) => x.champ)).toEqual(["pourquoi"]);
    // Chaque champ qui ne se recopie jamais : la psychologie, la clientèle, l'émotion, l'exemple de campagne.
    expect(CO.recopieDeLaStrategie("Ils veulent garder une place, dans leur vie actuelle.", STRATEGIE).map((x) => x.champ)).toEqual(["psychologie"]);
    expect(CO.recopieDeLaStrategie("Pour les anciens habitants, personnes qui y ont étudié.", STRATEGIE).map((x) => x.champ)).toEqual(["clientele"]);
    expect(CO.recopieDeLaStrategie("Même ailleurs, c'est encore un peu chez moi.", STRATEGIE).map((x) => x.champ)).toEqual(["emotion"]);
    expect(CO.recopieDeLaStrategie("La lumière sur les briques de son ancienne rue.", STRATEGIE).map((x) => x.champ)).toEqual(["campagne"]);
    expect(CO.recopieDeLaStrategie(RECOPIE, null)).toEqual([]);
  });

  it("l'accroche et la signature se reprennent telles quelles, même quand un autre champ les contient", () => {
    expect(CO.recopieDeLaStrategie(STRATEGIE.accroche, STRATEGIE)).toEqual([]);
    expect(CO.recopieDeLaStrategie(STRATEGIE.signature, STRATEGIE)).toEqual([]);
    // L'accroche recopiée dans le positionnement reste permise, mot pour mot.
    const s1 = { ...STRATEGIE, positionnement: `${STRATEGIE.positionnement} ${STRATEGIE.accroche}` };
    expect(CO.recopieDeLaStrategie(`« ${STRATEGIE.accroche} »`, s1)).toEqual([]);
    // Une signature qui reprend le positionnement : permise comme signature, un défaut sans elle.
    const phrase = "Havane, la maroquinerie des Toulousains de cœur.";
    expect(CO.recopieDeLaStrategie(phrase, STRATEGIE).map((x) => x.champ)).toEqual(["positionnement"]);
    expect(CO.recopieDeLaStrategie(phrase, { ...STRATEGIE, signature: phrase })).toEqual([]);
  });

  it("la consigne commune le dit en une ligne, sans nom ni exemple d'essai ; le contrôle commun du site et des réseaux la relève", () => {
    expect(CO.REGLE_DE_LA_RECOPIE).toMatch(/consigne pour toi, jamais un texte à recopier/);
    expect(CO.REGLE_DE_LA_RECOPIE).toMatch(/seules l'accroche et la signature peuvent être reprises telles quelles/);
    expect(CO.REGLE_DE_LA_RECOPIE).not.toMatch(ESSAIS);
    const consigne = CO.consigneDeLaStrategie({ strategie: STRATEGIE, confirmees: [], limites: [...CO.LIMITES_DE_LA_METHODE], etudeNonConfirmee: [] });
    expect(consigne).toContain(CO.REGLE_DE_LA_RECOPIE);
    expect(consigne.length).toBeLessThanOrEqual(CO.CONSIGNE_MAX_SIGNES);
    const controle = CO.controleDesLimites({ strategie: STRATEGIE, confirmees: [], limites: [], etudeNonConfirmee: [] });
    expect(controle(RECOPIE)).toEqual([{ term: "La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers", label: CO.RECOPIE_LABEL }]);
    expect(controle(STRATEGIE.accroche)).toEqual([]);
  });
});

describe("la stratégie jamais recopiée : le plan de l'accueil dessiné", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const CO = await import("@/lib/syna-agent/angles-v2/communication");
  const section = (nom: string, textes: string[]) => ({ nom, pourquoi: "x", disposition: "Une seule phrase en très grand, centrée.", fond: "clair", textes, photo: null, produit: null, format: null });
  const plan = () => ({ idee: "Une page pour ceux qui gardent leur ville avec eux.", sections: [section("Ouverture", [STRATEGIE.accroche, "Voir les pièces"]), section("La ville", [RECOPIE]), section("Signature", [STRATEGIE.signature])], morceaux: [[1], [2], [3]] }) as never as import("@/lib/syna-agent/dessin/methode").PlanPage;

  it("le juge du plan a la règle dans sa consigne, sans nom d'essai ; le code lui donne les recopies relevées", () => {
    expect(M.JUGE_SYSTEM).toContain(CO.REGLE_DE_LA_RECOPIE);
    expect(M.JUGE_SYSTEM).toMatch(/une phrase qui RECOPIE la stratégie marketing du dossier/);
    const l = M.recopiesDuPlan(plan(), STRATEGIE);
    // L'accroche et la signature ne sont jamais relevées ; la phrase du positionnement, si.
    expect(l.map((x) => [x.section, x.texte])).toEqual([[2, RECOPIE]]);
    const ajout = M.recopiesPourLeJuge(l);
    expect(ajout).toMatch(/RECOPIES DE LA STRATÉGIE RELEVÉES PAR LE STUDIO/);
    expect(ajout).toContain("- section 2 : « La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers » (le positionnement)");
    expect(M.recopiesPourLeJuge([])).toBe("");
    expect(M.recopiesDuPlan(plan(), null)).toEqual([]);
  });

  it("la correction du juge posée, plus rien n'est relevé ; ce qui reste est signalé dans le compte rendu de la tâche", () => {
    const corrige = M.appliquerJugement(plan(), { corrections: [{ section: 2, avant: RECOPIE, apres: "Les rues où l'on rentrait le soir, et qui suivent partout.", pourquoi: "recopie du positionnement" }], avis: "" });
    expect(M.recopiesDuPlan(corrige.plan, STRATEGIE)).toEqual([]);
    const job = fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8");
    expect(job).toContain("${recopiesPourLeJuge(recopiesDuPlan(plan0, strategie))}");
    expect(job).toMatch(/const recopies = recopiesDuPlan\(plan, strategie\)/);
    expect(job).toContain("...(recopies.length ? { recopies } : {})");
    // Les autres pages de son site : même relevé donné au juge, même compte rendu.
    const site = fs.readFileSync("src/lib/syna-agent/dessin/site.ts", "utf8");
    expect(site).toContain("${recopiesPourLeJuge(recopiesDuPlan(bout, strategie))}");
    expect(site).toContain("...(recopies.length ? { recopies } : {})");
  });
});

describe("la stratégie jamais recopiée : publications et publicités (Havane, son parcours réel)", async () => {
  const PP = await import("@/lib/syna-agent/posts-plan");
  const AC = await import("@/lib/ads-v2/claims");
  const AI = await import("@/lib/ads-v2/insight");
  const ACO = await import("@/lib/ads-v2/copy");
  const CO = await import("@/lib/syna-agent/angles-v2/communication");
  const { loadProject } = await import("@/lib/projects");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" } as never, async () => fn());

  it("publications : la stratège et le juge ont la règle ; planIssues relève la recopie (la stratégie lue dans son parcours), jamais l'accroche ni la signature", async () => {
    expect(PP.POSTS_PLAN_SYSTEM).toContain(CO.REGLE_DE_LA_RECOPIE);
    expect(PP.POSTS_JUDGE_SYSTEM).toContain(CO.REGLE_DE_LA_RECOPIE);
    const t = await chargerHavane();
    const p = loadProject(t.pid);
    expect(CO.strategieDuProjet(t.pid)?.positionnement).toBe(STRATEGIE.positionnement);
    const groupe = (o: object) => ({ angleId: "strategie-3", subject: "question" as const, title: "Toulouse : la rue qu'on garde en tête", points: [], cta: "Et toi, c'est quelle rue ?", caption: "Pas le Capitole. Une rue à toi, celle où la brique devenait rose à l'heure où tu rentrais.", hashtags: ["#toulousaindecoeur"], visual: "Rue de brique rose, sans personne.", look: "Scène de rue de plain-pied.", product: null, ...o });
    const issues = (g: object, o: object = {}) => PP.planIssues(p, [groupe(g) as never], { angleIds: ["strategie-3"], products: [], people: false, ...o }).map((x) => x.issue).join("\n");
    expect(issues({})).toBe("");
    expect(issues({ caption: `${RECOPIE} Et la tienne ?` })).toMatch(/« La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers » recopie le positionnement de la stratégie/);
    expect(issues({ points: ["Même ailleurs, c'est encore un peu chez moi"] })).toMatch(/recopie l'émotion de la stratégie/);
    // Une seule fois, jamais en plus comme « promesse non confirmée ».
    expect(issues({ caption: RECOPIE })).not.toMatch(/promesse non confirmée/);
    expect(issues({ title: STRATEGIE.accroche, caption: `Une rue à toi. ${STRATEGIE.signature}` })).toBe("");
    // Sans stratégie (passée vide) : rien n'est relevé.
    expect(issues({ caption: RECOPIE }, { strategie: null })).toBe("");
  });

  it("publicités : le rédacteur a la règle ; claimIssues relève la recopie dans chaque champ, l'accroche de la stratégie reste permise", async () => {
    const t = await chargerHavane();
    const p = loadProject(t.pid);
    const i = await fr(() => AI.adInsight(p));
    expect(ACO.copySystem("fr", i, ["En savoir plus"], { hookWords: 12, primaryFirstLine: 200, headline: 60, description: 60 })).toContain(CO.REGLE_DE_LA_RECOPIE);
    const copie = (o: object) => ({ hook: STRATEGIE.accroche, hookB: null, primary: "Un cabas fait main, pour les trajets de tous les jours.", headline: "Fait main", description: "Cuir", cta: "En savoir plus", sub: null, visual: null, ...o });
    const limits = { hookWords: 12, primaryFirstLine: 200, headline: 60, description: 60 };
    const releves = (o: object) => (AC.claimIssues([{ id: "a", copy: copie(o) }], p, i, limits).get("a") ?? []).filter((x) => /recopie/.test(x.fix));
    expect(releves({})).toEqual([]);
    const r = releves({ primary: `${RECOPIE} Un cabas fait main.` });
    expect(r.map((x) => [x.code, x.field, x.term])).toEqual([["policy", "primary", "La ville vécue plutôt que la ville visitée : rues de quartier, trajets familiers"]]);
    expect(r[0].fix).toMatch(/recopie le positionnement de la stratégie : garde l'idée, écris-la avec tes mots/);
    expect(AC.claimCodes(r)).toEqual(["copy_policy"]);
    // La stratégie lue dans son parcours, ou donnée ; jamais en double comme « affirmation non confirmée ».
    expect((AC.claimIssues([{ id: "a", copy: copie({ headline: "Ils veulent garder une place, dans leur vie actuelle" }) }], p, i, limits, { strategie: STRATEGIE }).get("a") ?? []).filter((x) => x.code === "unverified_claim" && /recopi/.test(x.fix))).toEqual([]);
    expect(releves({ headline: "Ils veulent garder une place, dans leur vie actuelle" }).map((x) => x.field)).toEqual(["headline"]);
    expect((AC.claimIssues([{ id: "a", copy: copie({ primary: RECOPIE }) }], p, i, limits, { strategie: null }).get("a") ?? []).filter((x) => /recopi/.test(x.fix))).toEqual([]);
  });
});
