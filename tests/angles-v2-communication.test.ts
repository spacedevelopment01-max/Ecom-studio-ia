/**
 * UNE FOIS SON ANGLE CHOISI (méthode retenue du 28 novembre 2026, docs/studio/METHODE-ANGLES-RETENUE.md) : toute la
 * communication se construit autour de la stratégie choisie. Ce que reçoivent le site, les textes, les publications, les
 * publicités et la direction photo : la stratégie mot pour mot, les conditions de la vérification en limites (contrôlées
 * par le code là où c'est possible) et les SEULES affirmations de l'étude au verdict « confirmé ». Sans angle, rien n'en
 * parle. Aucune recherche n'est refaite : tout est lu dans la mémoire du projet (angles.v2.dossier).
 *
 * Aucun appel réel : la chaîne des angles n'est pas lancée (son accès à l'IA est un faux qui casse s'il est appelé) ; les
 * stratégies et l'étude vérifiée sont posées dans le parcours et la mémoire comme les laisse la chaîne. Le client est
 * inventé (des tasses en grès).
 */
import { afterEach, describe, expect, it } from "vitest";
import { series } from "./sina-routes-fixtures";
import type { LigneVerifiee, StrategieV2, VerdictDocumentaire } from "@/lib/syna-agent/angles-v2/dossier";

process.env.STUDIO_SYNA_AGENT = "1";

describe("angles, méthode retenue : la communication autour de la stratégie choisie", async () => {
  const { one } = await import("@/lib/db");
  const { setJsonSetting } = await import("@/lib/settings");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { activeStrategy } = await import("@/lib/marketing-strategy");
  const { loadProject } = await import("@/lib/projects");
  const { lintClaims } = await import("@/lib/ai/tasks");
  const { withSelectedStrategy } = await import("@/lib/ai/llm");
  const { account } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const F = await import("@/lib/syna-agent/faits-a-montrer");
  const C = await import("@/lib/syna-agent/angles-v2/chaine");
  const DO = await import("@/lib/syna-agent/angles-v2/dossier");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const CO = await import("@/lib/syna-agent/angles-v2/communication");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const B = await import("@/lib/syna-agent/custom-theme/brand");
  const A = await import("@/lib/syna-agent/angles");
  const AI = await import("@/lib/ads-v2/insight");
  const AC = await import("@/lib/ads-v2/claims");
  const AA = await import("@/lib/ads-v2/angles");
  const ACO = await import("@/lib/ads-v2/copy");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const tool = (name: string) => getTool(name)!;
  const ctxFor = (ctx: any) => { ctx.projectId = one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id ?? null; return ctx; };
  const call = async (name: string, ctx: any, args: unknown) => fr(() => tool(name).run(ctxFor(ctx), tool(name).args.parse(args)));

  setJsonSetting("sina.angles.v2", true);
  // Aucune recherche refaite : l'accès à l'IA de la chaîne casse s'il est appelé.
  const appels: string[] = [];
  const casse = () => ({ deposer: async (d: any) => { appels.push(d.etape); throw new Error("aucune recherche ne doit partir"); }, juger: async (d: any) => { appels.push(d.etape); throw new Error("aucune vérification ne doit partir"); } });
  afterEach(() => { C.anglesV2Deps.ai = undefined; });

  const PAGE = "https://etude.example/arts-de-la-table", FORUM = "https://www.reddit.com/r/ceramique/tasse";
  const CONFIRMEE = "61 % des acheteurs d'arts de la table citent la solidité";
  const ABSENTE = "Le prix moyen d'une tasse artisanale est de 28 €";
  const PARTIELLE = "42 % des acheteurs achètent leurs tasses en ligne";
  const NON_VERIFIABLE = "Des acheteurs disent garder leur tasse préférée pendant des années";
  const ok = (r: string) => ({ regle: r, ok: true, detail: "", parLeCode: false });
  const strategie = (i: 1 | 2 | 3, o: Partial<StrategieV2> = {}): StrategieV2 => ({
    id: `strategie-${i}`, titre: ["Le rituel — La tasse du premier café", "Le geste juste — La tasse qu'on garde", "L'atelier — Voir naître sa tasse"][i - 1],
    clientele: ["Les personnes pour qui le premier café est le seul moment calme de la journée.", "Les personnes qui gardent leurs objets longtemps.", "Les curieux du fait main, femmes et hommes."][i - 1],
    psychologie: "Elles veulent un geste à elles, que rien ne vient presser.", pourquoi: "Une tasse tournée à la main se reconnaît les yeux fermés.",
    emotion: ["Le calme d'avant le bruit.", "La fidélité tranquille.", "L'émerveillement devant le geste."][i - 1],
    positionnement: ["La marque du premier geste de la journée.", "La tasse qui dure.", "La marque qui montre son atelier."][i - 1],
    signature: ["Le matin commence ici.", "Faite pour rester.", "Fait de terre et de patience."][i - 1],
    accroche: ["Le café a meilleur goût dans celle-là.", "Celle qu'on ne prête pas.", "Découvre la main qui a tourné ta tasse."][i - 1],
    campagne: "Une série d'affiches : une tasse fumante sur un rebord de fenêtre, à l'aube.",
    conditions: i === 1 ? ["Une vraie photo de la tasse fumante, à l'aube, avant de publier."] : [],
    controles: Object.values(VS.REGLES).map((r) => (i === 3 && r === VS.REGLES.ordre ? { ...ok(r), ok: false, detail: "accroche qui commence par un ordre au lecteur", parLeCode: true } : ok(r))),
    ...o,
  });
  const ligne = (affirmation: string, verdict: VerdictDocumentaire, url = PAGE): LigneVerifiee => ({ affirmation, url, verdict, portee: verdict === "confirme" ? "2025, France" : "", note: "", parLeCode: false });

  /** Un fil à l'étape des angles, ses trois stratégies montrées et l'étude vérifiée gardée, comme les laisse la chaîne. */
  async function avecSesStrategies() {
    const user = await account();
    const cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `run-${Date.now()}-${Math.random()}`, projectId: null, attachment: () => null };
    await call("start.answer", ctx, { answers: [{ field: "business", value: "products" }, { field: "offer", value: "Des tasses en grès tournées à la main dans mon atelier, émaillées une par une." }] });
    await call("start.answer", ctx, { answers: [
      { field: "existing", value: "Rien, je pars de zéro." }, { field: "audience", value: "Des femmes et des hommes qui aiment les beaux objets du quotidien." }, { field: "image", value: "Simple, chaleureux." },
      { field: "setup", value: "5 produits" }, { field: "market", value: "En ligne, France." }, { field: "price", value: "32 € la tasse" }, { field: "difference", value: "Chaque tasse est tournée à la main." },
      { field: "taste", status: "none" }, { field: "photos", value: "Pas de photos pour l'instant." }, { field: "language", value: "Français seulement" }, { field: "contact", status: "later" }, { field: "platform", value: "shopify" },
    ] });
    expect((await (await import("./faits-fixtures")).avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}))).ok).toBe(true);
    F.enregistrerLesFaits(cid, [{ sujet: "annee", etat: "donne", valeur: "2021" }]);
    const strategies = [strategie(1), strategie(2), strategie(3)];
    const list = strategies.map(C.angleDeLaStrategie);
    J.updateJourney(cid, (x) => {
      x.identities = { list: series(3), issues: [], comparison: "", at: Date.now(), round: 1 } as never;
      x.identityChoice = { key: "A", mix: {}, at: Date.now() };
      for (const n of [1, 2, 3]) J.setStep(x, n, "done");
      x.anglesExpliques = { at: Date.now() };
      x.angles = { methode: "v2", list, shown: list.map((a) => ({ id: a.id })), recommendedId: null, recommendation: "", sourceCount: 2, at: Date.now(), round: 1 } as never;
      J.setStep(x, 4, "review");
    });
    const pid = one<any>("SELECT project_id FROM agent_conversations WHERE id=?", cid).project_id as string;
    DO.ecrireDossier(pid, (d) => {
      d.etude = { texte: `${CONFIRMEE}. ${ABSENTE}. ${PARTIELLE}. ${NON_VERIFIABLE}.`, affirmations: [], recherches: [], sources: [PAGE, FORUM], reponseId: "resp_recherche", modele: "m", at: Date.now() };
      d.verification = { lignes: [ligne(CONFIRMEE, "confirme"), ligne(ABSENTE, "absent"), ligne(PARTIELLE, "partiel"), ligne(NON_VERIFIABLE, "non_verifiable", FORUM)], at: Date.now() };
      d.tours = [{ round: 1, texte: "…", reponseId: "resp_creation", strategies, issues: [], at: Date.now() }];
    });
    const jobs = () => one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=?", pid)!.n;
    return { user, cid, ctx, pid, jobs };
  }

  it("le choix : l'angle actif porte la stratégie, ses limites et les seules affirmations confirmées ; aucune recherche refaite", async () => {
    const t = await avecSesStrategies();
    C.anglesV2Deps.ai = casse() as never;
    const avant = t.jobs();
    const c = await call("angles.choose", t.ctx, { angleId: "strategie-1" });
    expect(c.ok, c.summary).toBe(true);
    const a = activeStrategy(t.pid)!.angle;
    expect(a).toMatchObject({ title: "Le rituel — La tasse du premier café", audience: "Les personnes pour qui le premier café est le seul moment calme de la journée.", promise: "La marque du premier geste de la journée.", messages: ["Le café a meilleur goût dans celle-là.", "Le matin commence ici."] });
    expect(a.limits).toEqual(["Une vraie photo de la tasse fumante, à l'aube, avant de publier.", ...CO.LIMITES_DE_LA_METHODE]);
    expect(a.sources).toEqual([{ kind: "dated_source", label: "etude.example", value: CONFIRMEE, ref: PAGE, date: "2025, France" }]);
    const tout = JSON.stringify(a);
    for (const x of [ABSENTE, PARTIELLE, NON_VERIFIABLE]) expect(tout).not.toContain(x);
    // Toute écriture du projet reçoit cette stratégie (le contexte des appels au modèle), avec ses limites et ses preuves.
    const ctx = withSelectedStrategy({ task: "strategy", userId: t.user.id, projectId: t.pid, prompt: "x" } as never).context ?? "";
    expect(ctx).toContain("Aucune personne dans une image sans photo fournie par le client ou son accord écrit.");
    expect(ctx).toContain("Une scène jouée (prénoms, voix ou paroles écrites par la marque) est annoncée comme telle");
    expect(ctx).toContain(CONFIRMEE);
    expect(ctx).not.toContain(PARTIELLE);
    expect(appels).toEqual([]);
    expect(t.jobs()).toBe(avant);
  });

  it("le site et les textes : la consigne porte la stratégie, ses limites et les seules affirmations confirmées", async () => {
    const t = await avecSesStrategies();
    C.anglesV2Deps.ai = casse() as never;
    expect((await call("angles.choose", t.ctx, { angleId: "strategie-1" })).ok).toBe(true);
    const p = loadProject(t.pid), j = J.journeyOf(t.cid);
    const brief = await fr(() => B.brandBrief(p, j));
    expect(brief).toContain("STRATÉGIE MARKETING CHOISIE PAR LE CLIENT (toute sa communication se construit autour d'elle");
    for (const x of ["Le rituel — La tasse du premier café", "Les personnes pour qui le premier café est le seul moment calme de la journée.", "Elles veulent un geste à elles", "Une tasse tournée à la main se reconnaît", "Le calme d'avant le bruit.", "La marque du premier geste de la journée.", "« Le matin commence ici. »", "« Le café a meilleur goût dans celle-là. »", "Une série d'affiches"]) expect(brief).toContain(x);
    expect(brief).toMatch(/LIMITES DE CETTE STRATÉGIE[^\n]*\n- Une vraie photo de la tasse fumante, à l'aube, avant de publier\.\n- Rien n'est promis sans preuve/);
    for (const l of CO.LIMITES_DE_LA_METHODE) expect(brief).toContain(`- ${l}`);
    expect(brief).toContain(`CE QUE L'ÉTUDE DU MARCHÉ CONFIRME`);
    expect(brief).toContain(`- ${CONFIRMEE} (2025, France) [etude.example]`);
    for (const x of [ABSENTE, PARTIELLE, NON_VERIFIABLE, "28 €", "42 %"]) expect(brief).not.toContain(x);
    // Les lignes de l'angle d'avant ne doublent plus la stratégie (les conditions ne sont plus « NON confirmés »).
    expect(brief).not.toMatch(/NON confirmés, à ne JAMAIS affirmer|Angle marketing choisi : |Cible de l'angle/);
    // Le contrôle des promesses du site : un chiffre de l'étude non confirmé, un faux témoignage ; le chiffre confirmé passe.
    const html = (s: string) => `<section class="tn"><h2>Le premier café</h2><p>${s}</p></section>`;
    expect(B.unconfirmedClaims(p, html(`${PARTIELLE}, et la vôtre attend sur le rebord.`))).toEqual(["« 42 % » (chiffre de l'étude non confirmé)"]);
    expect(B.unconfirmedClaims(p, html(`${CONFIRMEE} : la vôtre est épaisse comme il faut.`))).toEqual([]);
    expect(B.unconfirmedClaims(p, html("« Je ne bois plus mon café ailleurs. » — Claire, Lyon"))[0]).toMatch(/témoignage écrit par la marque, non annoncé comme une scène jouée/);
    expect(B.unconfirmedClaims(p, html("Scène jouée : « Je ne bois plus mon café ailleurs. » — Claire"))).toEqual([]);
    // Son prix à lui n'est jamais pris pour un chiffre de l'étude.
    expect(CO.communicationDuProjet(t.pid)!.etudeNonConfirmee).toEqual(expect.arrayContaining(["42|%", "28|€"]));
    expect(CO.communicationDuProjet(t.pid)!.etudeNonConfirmee).not.toContain("61|%");
    // La direction photo du site : la clientèle, l'émotion et la campagne de la stratégie, ses limites d'image.
    const fu = { id: "x", idea: "Photographie éditoriale", light: "matin", setting: "cuisine", style: "réaliste", emotion: "calme", composition: ["plein cadre"], density: "sparse" } as const;
    const dir = B.siteArtDirection(p, fu as never, j)!;
    expect(dir).toContain("Stratégie choisie par le client, à faire ressentir dans chaque photo : « Le rituel — La tasse du premier café »");
    expect(dir).toContain("aucune personne sans photo fournie par le client ou son accord écrit ; une scène jouée est annoncée comme telle");
    // Le second regard sur la conception lit la stratégie en une ligne.
    expect(CO.strategieEnBref(CO.strategieChoisie(j)!)).toMatch(/^« Le rituel — La tasse du premier café » — pour : Les personnes pour qui/);
    expect(appels).toEqual([]);
  });

  it("une accroche qui donne un ordre au lecteur n'est jamais reprise telle quelle, ni sur le site, ni dans les publications, ni dans les publicités", async () => {
    const t = await avecSesStrategies();
    expect((await call("angles.choose", t.ctx, { angleId: "strategie-3" })).ok).toBe(true);
    const p = loadProject(t.pid), j = J.journeyOf(t.cid);
    const brief = await fr(() => B.brandBrief(p, j));
    expect(brief).not.toContain("Découvre la main");
    expect(brief).toContain("L'accroche proposée donne un ordre au lecteur : elle ne se reprend jamais telle quelle");
    expect(brief).toContain("« Fait de terre et de patience. »");
    expect(PP.chosenAngles(j)[0].message).toBe("");
    expect(A.clientTypesOf(j)[0]).toMatchObject({ angleId: "strategie-3", chosen: true, message: "" });
    expect(activeStrategy(t.pid)!.angle.examples.hero).toBe("Fait de terre et de patience.");
  });

  it("les publications : le plan reçoit la stratégie, ses limites et les seules affirmations confirmées ; le code tient les limites", async () => {
    const t = await avecSesStrategies();
    expect((await call("angles.choose", t.ctx, { angleId: "strategie-1" })).ok).toBe(true);
    const p = loadProject(t.pid), j = J.journeyOf(t.cid);
    const prompt = PP.postsPlanPrompt(await fr(() => B.brandBrief(p, j)), PP.chosenAngles(j), [], { people: false });
    expect(prompt).toContain("STRATÉGIE MARKETING CHOISIE PAR LE CLIENT");
    expect(prompt).toContain("- strategie-1 (angle principal) · « Le rituel — La tasse du premier café » · émotion : Le calme d'avant le bruit. · accroche : Le café a meilleur goût dans celle-là.");
    expect(prompt).toContain("Aucune personne dans une image sans photo fournie par le client ou son accord écrit.");
    expect(prompt).toContain(CONFIRMEE);
    for (const x of [ABSENTE, PARTIELLE, NON_VERIFIABLE]) expect(prompt).not.toContain(x);
    const groupe = (caption: string): any => ({ angleId: "strategie-1", subject: "Le premier café", title: "Le calme d'avant le bruit", points: [], cta: "", caption, hashtags: [], visual: "Une tasse fumante sur un rebord de fenêtre, à l'aube, aucune personne.", look: "", product: null });
    const issues = (caption: string) => PP.planIssues(p, [groupe(caption)], { angleIds: ["strategie-1"], products: [], people: false }).map((x) => x.issue);
    expect(issues(`${PARTIELLE}. La tienne t'attend sur le rebord.`).join(" ")).toMatch(/« 42 % » \(chiffre de l'étude non confirmé\)/);
    expect(issues(`${CONFIRMEE}. La tienne est épaisse comme il faut.`).join(" ")).not.toMatch(/chiffre de l'étude/);
    expect(issues("« Mon café n'a plus le même goût. » — Julie").join(" ")).toMatch(/témoignage écrit par la marque/);
  });

  it("les publicités : la stratégie choisie d'abord ; leurs textes sont contrôlés sur les limites", async () => {
    const t = await avecSesStrategies();
    expect((await call("angles.choose", t.ctx, { angleId: "strategie-1" })).ok).toBe(true);
    const p = loadProject(t.pid), j = J.journeyOf(t.cid);
    const types = A.clientTypesOf(j);
    expect(types.map((x) => [x.angleId, x.chosen])).toEqual([["strategie-1", true], ["strategie-2", false], ["strategie-3", false]]);
    const i = await fr(() => AI.adInsight(p));
    expect(i.marketingStrategy?.angle.limits).toEqual(expect.arrayContaining([...CO.LIMITES_DE_LA_METHODE]));
    const copie = (hook: string) => ({ hook, hookB: null, primary: hook, headline: "Le premier café", description: "Grès", cta: "En savoir plus", sub: null, visual: null });
    const limits = { hookWords: 12, primaryFirstLine: 200, headline: 60, description: 60 };
    const relevees = (hook: string) => (AC.claimIssues([{ id: "a", copy: copie(hook) }], p, i, limits).get("a") ?? []).map((x) => x.fix).join(" ");
    expect(relevees("42 % des acheteurs le font déjà.")).toMatch(/« 42 % » \(chiffre de l'étude non confirmé\)/);
    expect(relevees("61 % des acheteurs citent la solidité.")).not.toMatch(/chiffre de l'étude/);
  });

  it("sans angle (son choix), même après avoir vu ses stratégies : rien n'en parle, et ses publicités parlent de sa marque et de son offre", async () => {
    const t = await avecSesStrategies();
    C.anglesV2Deps.ai = casse() as never;
    expect((await call("angles.passer", t.ctx, { mots: "Finalement je ne veux pas d'angle" })).ok).toBe(true);
    const p = loadProject(t.pid), j = J.journeyOf(t.cid);
    expect(CO.communicationDuProjet(t.pid)).toBeNull();
    expect(CO.limitesDuProjet(t.pid)).toEqual({});
    expect(activeStrategy(t.pid)).toBeNull();
    const brief = await fr(() => B.brandBrief(p, j));
    expect(brief).not.toMatch(/STRATÉGIE MARKETING CHOISIE|LIMITES DE CETTE STRATÉGIE|CE QUE L'ÉTUDE DU MARCHÉ/);
    for (const x of ["Le rituel", "Le geste juste", "L'atelier", CONFIRMEE]) expect(brief).not.toContain(x);
    expect(PP.postsPlanPrompt(brief, PP.chosenAngles(j), [], { people: false })).toMatch(/PAS D'ANGLE MARKETING \(choix du client\)/);
    // Le chiffre de l'étude n'est contrôlé qu'avec une stratégie choisie.
    expect(lintClaims("42 % des acheteurs", p, CO.limitesDuProjet(t.pid))).toEqual([]);
    // Ses publicités : aucune clientèle des stratégies qu'il n'a pas voulues, une publicité par levier de sa marque et de
    // son offre, jamais d'idée cadeau.
    expect(A.clientTypesOf(j)).toEqual([]);
    const i = await fr(() => AI.adInsight(p));
    expect(i.marketingStrategy).toBeUndefined();
    const plan = AA.planAngles(i, 3);
    expect(plan.angles.length).toBeGreaterThan(0);
    expect(plan.angles.every((a) => a.type !== "gift" && !a.client)).toBe(true);
    const demande = ACO.copyPrompt(i, plan.angles);
    expect(demande).not.toMatch(/POUR :|accroche de son angle|angle choisi par le client/);
    expect(demande).toContain(`Marque : ${i.brand}.`);
    expect(appels).toEqual([]);
  });

  it("le témoignage joué : relevé quand il se présente comme un vrai client, jamais quand il est annoncé", () => {
    expect(CO.temoignageNonAnnonce("« Je ne bois plus mon café ailleurs. » — Claire")).toBeTruthy();
    expect(CO.temoignageNonAnnonce("Claire, 34 ans, témoigne : son café a changé.")).toBeTruthy();
    expect(CO.temoignageNonAnnonce("Mise en scène : « Je ne bois plus mon café ailleurs. » — Claire")).toBeNull();
    expect(CO.temoignageNonAnnonce("« Le matin commence ici. »")).toBeNull();
    expect(CO.temoignageNonAnnonce("Une tasse tournée à la main, à Lyon.")).toBeNull();
    expect(CO.temoignageNonAnnonce("« Le matin commence ici », Lyon, été 2025.")).toBeNull();
  });
});
