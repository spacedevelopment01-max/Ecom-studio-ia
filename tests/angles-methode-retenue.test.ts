/**
 * Les angles marketing, méthode retenue par le propriétaire le 28 novembre 2026 (« Parfait donc incorpore cette façon de
 * faire dans sina ») : docs/studio/METHODE-ANGLES-RETENUE.md. Aucun appel réel : la demande déposée, la recherche, la
 * création et les deux vérifications sont simulées. Le client est inventé (des tasses en grès).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { series } from "./sina-routes-fixtures";

process.env.STUDIO_SYNA_AGENT = "1";

describe("angles, méthode retenue", async () => {
  const { one } = await import("@/lib/db");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { claimNext, completeJob, JobContext } = await import("@/lib/jobs");
  const { activeStrategy, assertStrategyChosen } = await import("@/lib/marketing-strategy");
  const { account } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const F = await import("@/lib/syna-agent/faits-a-montrer");
  const M = await import("@/lib/syna-agent/models");
  const D = await import("@/lib/ai/reponse-differee");
  const C = await import("@/lib/syna-agent/angles-v2/chaine");
  const K = await import("@/lib/syna-agent/angles-v2/consignes");
  const R = await import("@/lib/syna-agent/angles-v2/recherche");
  const VE = await import("@/lib/syna-agent/angles-v2/verification-etude");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const DO = await import("@/lib/syna-agent/angles-v2/dossier");
  const DV = await import("@/lib/syna-agent/angles-v2/devis");
  const X = await import("@/lib/syna-agent/angles-v2/explication");
  const P = await import("@/lib/syna-agent/prompt");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const tool = (name: string) => getTool(name)!;
  const ctxFor = (ctx: any) => { ctx.projectId = one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id ?? null; return ctx; };
  const call = async (name: string, ctx: any, args: unknown) => fr(() => tool(name).run(ctxFor(ctx), tool(name).args.parse(args)));
  const estimate = async (ctx: any, args: unknown = {}) => fr(() => tool("angles.propose").estimate!(ctxFor(ctx), args as never));

  // Le Studio prêt pour la méthode : le réglage allumé, le modèle de la création confirmé et tarifé (aucune vraie clé : rien ne part).
  setJsonSetting("sina.angles.v2", true);
  setSetting("provider.openai.apiKey", "sk-faux-pour-les-tests", true);
  setJsonSetting("ai.prices", { "openai:gpt-6.2-sol": { unit: "tokens", inputPerM: 2, cachedInputPerM: 0.2, outputPerM: 10 }, "openai:web_search": { unit: "call", perCall: 0.01 } });
  setJsonSetting("ai.textModels", { "openai:gpt-6.2-sol": { confirmedAt: Date.now() } });
  afterEach(() => { C.anglesV2Deps.ai = undefined; VE.pagesDeps.lire = undefined; });

  const MOTS_DU_PROPRIETAIRE = "« Parfait donc incorpore cette façon de faire dans sina, penses à faire corriger les problème de l'étape d'avant qu'on avais pas fait faire et je veux aussi que le client puisse choisir de ne pas choisir d'angle marketing avant même de les faires et bien-sûr leur expliquer ce que veux dire angle marketing pour faire leur choix »";

  /** Fil à l'étape des angles : fiche confirmée, marque validée, un fait donné et un fait à ne pas montrer. */
  async function atAngles() {
    const user = await account();
    const cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `run-${Date.now()}-${Math.random()}`, projectId: null, attachment: () => null };
    await call("start.answer", ctx, { answers: [{ field: "business", value: "products" }, { field: "offer", value: "Des tasses en grès tournées à la main dans mon atelier, émaillées une par une." }] });
    await call("start.answer", ctx, { answers: [
      { field: "existing", value: "Rien, je pars de zéro." }, { field: "audience", value: "Des femmes et des hommes qui aiment les beaux objets du quotidien." }, { field: "image", value: "Simple, chaleureux." },
      { field: "setup", value: "5 produits" }, { field: "market", value: "En ligne, France." }, { field: "price", value: "32 € la tasse" }, { field: "difference", value: "Chaque tasse est tournée à la main." },
      { field: "taste", status: "none" }, { field: "photos", value: "Pas de photos pour l'instant." }, { field: "language", value: "Français seulement" }, { field: "contact", status: "later" }, { field: "platform", value: "shopify" },
    ] });
    expect((await (await import("./faits-fixtures")).avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}))).ok).toBe(true);
    F.enregistrerLesFaits(cid, [{ sujet: "annee", etat: "donne", valeur: "2021" }, { sujet: "ville", etat: "ne_montre_pas", valeur: "Kerlouan-sur-Mer" }]);
    J.updateJourney(cid, (x) => {
      x.identities = { list: series(3), issues: [], comparison: "", at: Date.now(), round: 1 } as never;
      x.identityChoice = { key: "A", mix: {}, at: Date.now() };
      for (const n of [1, 2, 3]) J.setStep(x, n, "done");
      J.setStep(x, 4, "todo");
    });
    return { user, cid, ctx, pid: one<any>("SELECT project_id FROM agent_conversations WHERE id=?", cid).project_id as string };
  }

  // ---------------------------------------------------------------- l'étude et les stratégies simulées

  const PAGE_STAT = "https://etude.example/arts-de-la-table", PAGE_FORUM = "https://www.reddit.com/r/ceramique/tasse";
  const ETUDE = [
    "# Le marché des tasses artisanales",
    "",
    `| Constat | Conséquence |`,
    `|---|---|`,
    `| 61 % des acheteurs d'arts de la table en 2025 citent la solidité ([etude.example](${PAGE_STAT})) | Montrer l'épaisseur. |`,
    `| Le prix moyen d'une tasse artisanale est de 28 € ([etude.example](${PAGE_STAT})) | Rester lisible. |`,
    `Des acheteurs disent garder leur tasse préférée pendant des années ([reddit.com](${PAGE_FORUM})).`,
  ].join("\n");
  const citer = (texte: string, url: string, n: number) => { let k = -1; for (let i = 0; i <= n; i++) k = texte.indexOf(`([`, k + 1); const fin = texte.indexOf("))", k) + 2; return { url, titre: "", debut: k, fin }; };
  const reponseDeRecherche = (): any => ({ id: "resp_recherche", status: "completed", model: M.ANGLES_V2_MODELS.recherche.model, usage: { input: 120_000, cachedInput: 0, output: 7_000, reasoning: 2_000 }, texte: ETUDE, citations: [citer(ETUDE, PAGE_STAT, 0), citer(ETUDE, PAGE_STAT, 1), citer(ETUDE, PAGE_FORUM, 2)], recherches: [{ statut: "completed", type: "search", requete: "tasse artisanale avis", url: null, sources: [PAGE_STAT, PAGE_FORUM] }], incomplet: null });
  const STRATEGIES = [
    "Trois façons de vendre la même tasse.",
    "",
    "## 1. Le rituel — La tasse du premier café",
    "",
    "**Clientèle recherchée.** Les personnes pour qui le premier café est le seul moment calme de la journée.",
    "",
    "**Psychologie et motivation profonde.** Elles veulent un geste à elles, que rien ne vient presser.",
    "",
    "**Pourquoi elles choisiraient la marque.** Une tasse tournée à la main se reconnaît les yeux fermés.",
    "",
    "**Émotion à provoquer.** Le calme d'avant le bruit.",
    "",
    "**Positionnement global.** La marque du premier geste de la journée.",
    "",
    "**Signature :** « Le matin commence ici. »  ",
    "**Accroche :** « Le café a meilleur goût dans celle-là. »",
    "",
    "**Campagne — « Avant le bruit ».** Une série d'affiches : une tasse fumante sur un rebord de fenêtre, à l'aube.",
    "",
    "## 2. Le geste qu'on offre — Une tasse pour quelqu'un",
    "",
    "**Clientèle recherchée.** Les personnes qui cherchent un cadeau qui dure.",
    "",
    "**Psychologie et motivation profonde.** Elles veulent qu'on pense à elles chaque matin.",
    "",
    "**Pourquoi elles choisiraient la marque.** Chaque pièce est unique.",
    "",
    "**Émotion à provoquer.** La tendresse.",
    "",
    "**Positionnement global.** La tasse à offrir.",
    "",
    "**Signature :** « Pensée pour toi. »  ",
    "**Accroche :** « Garantie à vie, comme ce qu'on ressent. »",
    "",
    "**Campagne — « Le paquet ».** Une femme tend un paquet à son amie, qui l'ouvre en souriant.",
    "",
    "## 3. L'atelier — Voir naître sa tasse",
    "",
    "**Clientèle recherchée.** Les curieux du fait main, femmes et hommes, qui aiment savoir d'où viennent les objets.",
    "",
    "**Psychologie et motivation profonde.** Ils veulent une histoire vraie derrière l'objet.",
    "",
    "**Pourquoi ils choisiraient la marque.** Le tour, l'émail, la cuisson : tout se fait dans un atelier.",
    "",
    "**Émotion à provoquer.** L'émerveillement devant le geste.",
    "",
    "**Positionnement global.** La marque qui montre son atelier.",
    "",
    "**Signature :** « Fait de terre et de patience. »  ",
    "**Accroche :** « Découvre la main qui a tourné ta tasse. »",
    "",
    "**Campagne — « Une journée au tour ».** Un film au plus près de la terre qui monte entre deux paumes.",
  ].join("\n");
  const ok = { ok: true, detail: "" };
  const relu = () => ({ strategies: [0, 1, 2].map((i) => ({ titre: "", clientele: "", psychologie: "", pourquoi: "", emotion: "", positionnement: "", signature: "", accroche: "", campagne: "", controles: Object.fromEntries(Object.keys(VS.REGLES).map((r) => [r, ok])), conditions: i === 0 ? ["Une vraie photo de la tasse fumante, à l'aube, avant de publier."] : [] })) });

  type Journal = { deposes: { etape: string; usageKey: string; corps: any; maxMicro: number }[]; juges: { etape: string; system: string; prompt: string }[] };
  const fauxAi = (log: Journal) => () => ({
    deposer: async (d: any) => { log.deposes.push(d); return d.etape === "recherche" ? reponseDeRecherche() : { ...reponseDeRecherche(), id: "resp_creation", citations: [], recherches: [], texte: STRATEGIES }; },
    juger: async (d: any) => {
      log.juges.push(d);
      if (d.etape === "etude") return d.schema.parse({ lignes: [{ id: "a1", verdict: "confirme", portee: "2025, 1 000 Français, France", note: "" }, { id: "a2", verdict: "confirme", portee: "", note: "" }] });
      return d.schema.parse(relu());
    },
  });
  const pages = () => { VE.pagesDeps.lire = async (url: string) => url === PAGE_STAT ? { texte: `${"Étude des arts de la table. ".repeat(10)} En 2025, 61 % des acheteurs citent la solidité. Le prix moyen relevé est de 25 €.` } : { texte: null, pourquoi: "illisible" as const }; };

  /** Lance l'outil (après l'accord du client), puis exécute la tâche de fond avec les appels simulés. */
  async function creer(t: Awaited<ReturnType<typeof atAngles>>, args: unknown = {}) {
    const log: Journal = { deposes: [], juges: [] };
    C.anglesV2Deps.ai = fauxAi(log) as never;
    pages();
    const started = await call("angles.propose", t.ctx, args);
    expect(started.ok, started.summary).toBe(true);
    const job = claimNext([C.SINA_ANGLES_V2_JOB])!;
    expect(job.id).toBe(started.jobs![0]);
    const result = await fr(() => C.runSinaAnglesV2Job(new JobContext(job)));
    completeJob(job.id, result);
    return { log, result, angles: J.journeyOf(t.cid).angles! };
  }

  // ---------------------------------------------------------------- les consignes

  it("les deux demandes du propriétaire sont gardées au caractère près, sans exemple d'un projet d'essai", () => {
    const md = fs.readFileSync("docs/sina-savoir/angles-demandes-du-proprietaire.md", "utf8");
    const blocs = [...md.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
    // Empreintes des textes des essais du 28 novembre 2026 (H1 et F1 sans la fiche, H5 avant « CE QUE L'ON SAIT »).
    expect(blocs.map((b) => crypto.createHash("sha256").update(b).digest("hex"))).toEqual([
      "b3793aeb13fc77c5a255f7aa80af773062f66243eb6e372fc267f7e707f56607",
      "a3ee063cc770bea09f08584e49d8bd37d586c629eb2c8bc69d209c5c33c0ca11",
      "2b317c2a0a2eecba720b2acf14fb7c37d96f5e3ba51e72ec012523ab3f165859",
    ]);
    const d = K.demandesDuProprietaire();
    expect(d.creative).toMatch(/^À partir de ta compréhension de cette entreprise[\s\S]*N'invente aucune caractéristique du produit ou de l'entreprise\.$/);
    for (const b of Object.values(d)) expect(b).not.toMatch(/Havane|Fil d.Or|Poppy|Mouture|Toulouse|Nantes|cabas|retouche/i);
  });

  it("recherche et création par le même modèle (« La recherche par sol pas par astra »), vérifications par d'autres", () => {
    const corps = R.corpsDeLaRecherche("consigne", "BE");
    expect(M.ANGLES_V2_MODELS.recherche.model).toBe(M.ANGLES_V2_MODELS.creation.model);
    expect(corps.model).toBe(M.ANGLES_V2_MODELS.creation.model);
    expect(JSON.stringify(M.ANGLES_V2_MODELS)).not.toMatch(/astra/i);
    expect(corps).toEqual({
      model: M.ANGLES_V2_MODELS.creation.model, input: "consigne", reasoning: { effort: "high" },
      tools: [{ type: "web_search", search_context_size: "high", external_web_access: true, user_location: { type: "approximate", country: "BE" } }],
      tool_choice: "required", include: ["web_search_call.action.sources"], max_tool_calls: 16, max_output_tokens: 16000,
    });
    expect(M.ANGLES_V2_MODELS.creation.effort).toBe("max");
    // Celui qui fait n'est jamais celui qui juge : les deux vérifications passent par d'autres modèles.
    const s = M.sinaModels();
    for (const m of [s[DV.VERIFICATIONS.etude.tier], s[DV.VERIFICATIONS.strategies.tier]]) expect(m.model).not.toBe(M.ANGLES_V2_MODELS.creation.model);
  });

  // ---------------------------------------------------------------- la demande déposée, jamais renvoyée

  it("la demande part une seule fois ; après une coupure, la même réponse est relue, jamais redemandée", async () => {
    const user = await account();
    const vus: { method: string; url: string }[] = [];
    let etat = "in_progress";
    const avant = { ...D.depotDeps };
    D.depotDeps.attendre = async () => {}; D.depotDeps.intervalleMs = 30_000; D.depotDeps.patienceMs = 0;
    D.depotDeps.fetch = (async (url: string, init: any) => {
      vus.push({ method: init?.method ?? "GET", url });
      if (init?.method === "POST") { expect(JSON.parse(init.body)).toMatchObject({ background: true, store: true }); return new Response(JSON.stringify({ id: "resp_abc", status: "queued" }), { status: 200 }); }
      if (init?.method === "DELETE") return new Response("{}", { status: 200 });
      return new Response(JSON.stringify({ id: "resp_abc", status: etat, model: M.ANGLES_V2_MODELS.creation.model, usage: { input_tokens: 6000, output_tokens: 14000 }, output: [{ type: "message", content: [{ type: "output_text", text: "Trois stratégies.", annotations: [] }] }] }), { status: 200 });
    }) as never;
    try {
      const d = { userId: user.id, projectId: null, task: "strategy" as const, usageKey: `essai:${user.id}`, promptKey: "essai", corps: { model: M.ANGLES_V2_MODELS.creation.model, input: "x" }, maxMicro: 400_000 };
      // La patience dépassée : la tâche s'arrête en gardant l'identifiant (rien n'est renvoyé).
      await expect(D.demandeDeposee(d)).rejects.toBeInstanceOf(D.ReponseEncoreEnCours);
      expect(vus.filter((v) => v.method === "POST")).toHaveLength(1);
      // Reprise : lecture de la même réponse, aucun nouveau dépôt.
      etat = "completed"; D.depotDeps.patienceMs = 60_000;
      const r = await D.demandeDeposee(d);
      expect(r.texte).toBe("Trois stratégies.");
      expect(vus.filter((v) => v.method === "POST")).toHaveLength(1);
      expect(vus.some((v) => v.method === "GET" && v.url.endsWith("/responses/resp_abc"))).toBe(true);
      // Facturée au réel (6 000 jetons lus, 14 000 écrits au tarif du modèle), une seule fois.
      expect(one<{ n: number }>("SELECT COUNT(*) n FROM usage_events WHERE user_id=?", user.id)?.n).toBe(1);
      // Acquise : rendue sans aucun appel.
      const n = vus.length;
      expect((await D.demandeDeposee(d)).texte).toBe("Trois stratégies.");
      expect(vus.length).toBe(n);
    } finally { Object.assign(D.depotDeps, avant); }
  });

  // ---------------------------------------------------------------- ce que voit le client

  it("avant toute dépense : l'explication appliquée à son activité, puis « je ne veux pas d'angle »", async () => {
    const t = await atAngles();
    // Rien ne se lance sans l'explication.
    const tot = await call("angles.propose", t.ctx, {});
    expect(tot.ok).toBe(false);
    expect(tot.hint).toMatch(/angles\.expliquer/);
    const e = await call("angles.expliquer", t.ctx, {});
    expect(e.ok).toBe(true);
    expect(e.summary).toMatch(/Un angle marketing, c'est une façon de donner envie/);
    expect(e.summary).toMatch(/Tu peux aussi ne pas en faire/);
    expect(e.summary).toMatch(/environ [\d,.]+\s%\sde ton budget IA du mois/u);
    expect(e.summary).not.toMatch(/au plus|maximum|€/);
    expect(e.summary).not.toMatch(/Havane|Fil d.Or|Poppy|Mouture/);
    expect((e.data as any).choix).toEqual(["Je veux mes trois angles", "Je ne veux pas d'angle"]);
    // Appliquée à son activité : plusieurs produits (aucun nom donné) → toute sa marque ; un seul produit, des prestations.
    expect(e.summary).toMatch(/toute ta marque/);
    expect(X.explicationDesAngles({ services: false, produits: ["Tasse du matin"], nom: "Grès" }, "x")).toMatch(/ton produit, Tasse du matin/);
    expect(X.explicationDesAngles({ services: true, produits: [], nom: "Grès" }, "x")).toMatch(/ton activité et tes prestations/);
    // « Je ne veux pas d'angle » : l'étape est passée, SINA continue avec sa marque seule.
    const s = await call("angles.passer", t.ctx, { mots: "Je ne veux pas d'angle" });
    expect(s.ok).toBe(true);
    const j = J.journeyOf(t.cid);
    expect(j.steps[4].status).toBe("skipped");
    expect(j.sansAngle?.mots).toBe("Je ne veux pas d'angle");
    expect(J.etapeDesAnglesPassee(j)).toBe(true);
    expect(J.currentStep(j)).toBe(5);
    expect(J.anglesV2StepContext(j)[0]).toMatch(/ne pas faire d'angle marketing[\s\S]*sauf s'il les demande/);
    // Ses publications se font sur sa marque, sans clientèle visée ni accroche d'angle.
    const angles = PP.chosenAngles(j);
    expect(angles).toEqual([expect.objectContaining({ id: PP.SANS_ANGLE_ID, sansAngle: true })]);
    expect(PP.postsPlanPrompt("fiche", angles, [], { people: false })).toMatch(/PAS D'ANGLE MARKETING \(choix du client\)[\s\S]*sans viser une clientèle particulière/);
    // Son site peut se faire (le thème aussi) : aucun angle actif n'est exigé.
    expect(() => assertStrategyChosen(t.pid)).not.toThrow();
    // Il peut demander ses angles plus tard.
    expect((await estimate(t.ctx)).probableMicro).toBeGreaterThan(0);
  });

  it("le choix d'en faire : la carte n'annonce que le coût probable ; la recherche reçoit sa fiche et ses faits, jamais ce qu'il ne veut pas montrer", async () => {
    const t = await atAngles();
    await call("angles.expliquer", t.ctx, {});
    const q = await estimate(t.ctx);
    const d = DV.devisDesAnglesV2({ avecRecherche: true })!;
    expect(q).toMatchObject({ maxMicro: d.maxMicro, probableMicro: d.probableMicro });
    expect(q.probableMicro!).toBeLessThan(q.maxMicro);
    const { log, angles, result } = await creer(t);
    const recherche = log.deposes.find((x) => x.etape === "recherche")!;
    expect(recherche.usageKey).toBe(C.cleDeLaRecherche(t.pid));
    expect(recherche.corps.input).toContain(`Mon entreprise s'appelle ${series(3)[0].name}.`);
    expect(recherche.corps.input).toContain("« Des tasses en grès tournées à la main dans mon atelier, émaillées une par une. »");
    expect(recherche.corps.input).toContain("Mes prix : « 32 € la tasse ».");
    expect(recherche.corps.input).toContain("« 2021 »");
    expect(recherche.corps.input).toContain("Ma clientèle, telle que je la vois : « Des femmes et des hommes qui aiment les beaux objets du quotidien. »");
    expect(recherche.corps.input).toContain(K.demandesDuProprietaire().rechercheProduits);
    for (const x of log.deposes.map((y) => y.corps.input).concat(log.juges.map((y) => y.prompt))) expect(x).not.toContain("Kerlouan-sur-Mer");
    // La création : la demande créative MOT POUR MOT, puis les faits, puis l'étude et sa vérification, et rien d'autre.
    const creation = log.deposes.find((x) => x.etape === "creation")!;
    expect(creation.corps).toEqual({ model: M.ANGLES_V2_MODELS.creation.model, input: creation.corps.input, reasoning: { effort: "max" }, max_output_tokens: 32000 });
    const attendu = [K.demandesDuProprietaire().creative, "", `=== CE QUE L'ON SAIT DE ${F.nomEnCapitales(series(3)[0].name)} (donné par la marque) ===`, "", K.faitsPourLaCreation(K.ficheDesAngles(J.journeyOf(t.cid), t.pid)), "", "=== DOSSIER DOCUMENTAIRE ===", "", "--- ÉTUDE DE MARCHÉ ---", "", ETUDE, "", "--- VÉRIFICATION DE L'ÉTUDE ---", "", DO.verificationEnClair(DO.lireDossier(t.pid).verification)].join("\n") + "\n";
    expect(creation.corps.input).toBe(attendu);
    // La vérification documentaire : chiffre retrouvé sur la page, chiffre absent, Reddit non vérifiable.
    const v = DO.lireDossier(t.pid).verification!;
    expect(v.lignes.map((l) => l.verdict)).toEqual(["confirme", "absent", "non_verifiable"]);
    expect(v.lignes[1].note).toMatch(/« 28 » non retrouvé sur la page/);
    expect(v.lignes[2].note).toMatch(/Reddit, Etsy/);
    // Trois stratégies, mot pour mot, avec leurs conditions ; les accroches ne sont jamais réécrites.
    expect(angles.methode).toBe("v2");
    expect(angles.list.map((a) => a.id)).toEqual(["strategie-1", "strategie-2", "strategie-3"]);
    expect(angles.list[0].strategie).toMatchObject({ titre: "Le rituel — La tasse du premier café", signature: "Le matin commence ici.", accroche: "Le café a meilleur goût dans celle-là.", clientele: "Les personnes pour qui le premier café est le seul moment calme de la journée." });
    expect(angles.list[0].strategie!.conditions).toEqual(["Une vraie photo de la tasse fumante, à l'aube, avant de publier."]);
    // Le code a le dernier mot : cadeau, promesse sans preuve, personne sans accord, ordre au lecteur.
    const regles = (i: number) => angles.list[i].strategie!.controles.filter((c) => !c.ok).map((c) => c.regle);
    expect(regles(0)).toEqual([]);
    expect(regles(1)).toEqual(expect.arrayContaining([VS.REGLES.cadeau, VS.REGLES.promesse, VS.REGLES.personnes]));
    expect(angles.list[1].strategie!.accroche).toBe("Garantie à vie, comme ce qu'on ressent.");
    expect(regles(2)).toEqual([VS.REGLES.ordre]);
    expect(J.journeyOf(t.cid).steps[4].status).toBe("review");
    expect(result.etude.reutilisee).toBe(false);
    // Une nouvelle proposition ne refait JAMAIS la recherche.
    const again = await creer(t, { redo: "Je voudrais des clientèles plus jeunes." });
    expect(again.log.deposes.map((x) => x.etape)).toEqual(["creation"]);
    expect(again.log.deposes[0].usageKey).toBe(C.cleDeLaCreation(t.pid, 2));
    expect(again.log.deposes[0].corps.input).toMatch(/=== CE QUE LE CLIENT DEMANDE POUR CETTE NOUVELLE PROPOSITION \(ses mots\) ===\n\nJe voudrais des clientèles plus jeunes\.\n$/);
    expect(again.log.juges.map((x) => x.etape)).toEqual(["strategies"]);
    expect(DV.devisDesAnglesV2({ avecRecherche: false })!.probableMicro).toBeLessThan(d.probableMicro);
  });

  it("le choix d'une stratégie : elle devient l'angle actif du projet, que lisent le site et les publications", async () => {
    const t = await atAngles();
    await call("angles.expliquer", t.ctx, {});
    await creer(t);
    const c = await call("angles.choose", t.ctx, { angleId: "strategie-3" });
    expect(c.ok, c.summary).toBe(true);
    const j = J.journeyOf(t.cid);
    expect(j.angleChoice?.id).toBe("strategie-3");
    expect(j.steps[4].status).toBe("done");
    const active = activeStrategy(t.pid)!;
    expect(active.angleId).toBe("strategie-3");
    // Son accroche commence par un ordre au lecteur (« Découvre … ») : la stratégie est gardée, l'accroche n'est jamais
    // reprise telle quelle dans la communication (règle du propriétaire : aucun ordre au lecteur) ; la signature reste.
    expect(active.angle).toMatchObject({ title: "L'atelier — Voir naître sa tasse", messages: ["Fait de terre et de patience."] });
    expect(PP.chosenAngles(j)[0]).toMatchObject({ id: "strategie-3", message: "" });
    expect(j.angles!.list[2].strategie!.accroche).toBe("Découvre la main qui a tourné ta tasse.");
  });

  it("SINA lit la nouvelle méthode quand le réglage est allumé : plus de « sûr, émotion, audacieux »", () => {
    expect(P.systemeDeSina(false)).toBe(P.SYNA_SYSTEM);
    const v2 = P.systemeDeSina(true);
    expect(v2).toContain(P.LIGNE_DES_ANGLES_V2);
    expect(v2).not.toMatch(/un sûr, un d'émotion, un audacieux/);
    expect(J.anglesV2StepContext({ steps: {}, start: {} } as never).join(" ")).toMatch(/AVANT TOUTE DÉPENSE, appelle angles\.expliquer/);
  });

  it("l'arrêt au double tient à chaque étape : la réserve au pire, ajoutée à tout ce qui a pu être dépensé, reste dessous", () => {
    for (const avecRecherche of [true, false]) {
      const d = DV.devisDesAnglesV2({ avecRecherche })!;
      const etapes = DV.reservesAuPire(d);
      expect(etapes.map((x) => x.etape)).toEqual(avecRecherche ? ["recherche", "verificationEtude", "creation", "verificationStrategies"] : ["creation", "verificationStrategies"]);
      for (const x of etapes) expect(x.cumulMicro, `${avecRecherche ? "premier passage" : "nouvelle proposition"} : ${x.etape}`).toBeLessThanOrEqual(2 * d.probableMicro);
      // Le probable n'est pas remonté pour tenir : il reste la somme des probables mesurés ou estimés.
      expect(d.probableMicro).toBe(Object.values(d.parties).reduce((t, p) => t + p.probableMicro, 0));
    }
    // Les réglages figés restent : 16 000 jetons pour la recherche, 32 000 pour la création.
    expect(R.RECHERCHE.maxOutputTokens).toBe(16_000);
    // Les vérifications ne redemandent jamais une réponse coupée plus longue (une seule réserve par appel).
    expect(fs.readFileSync("src/lib/syna-agent/angles-v2/chaine.ts", "utf8")).toContain("maxTokens: v.max, maxOutputTokens: v.max, sansRelanceCoupee: true");
  });

  it("l'arrêt au double tient à tout taux de change : la création mesurée le 28 novembre 2026 (0,86) suit le change en vigueur, comme les réserves et la facture", () => {
    try {
      for (const change of [DV.MESURES_DES_ANGLES.creation.change, 0.929887, 1.2]) {
        setJsonSetting("billing.usdToEur", change);
        for (const avecRecherche of [true, false]) {
          const d = DV.devisDesAnglesV2({ avecRecherche })!;
          expect(d.parties.creation.probableMicro).toBe(Math.ceil(140_000 * (change / 0.86)));
          for (const x of DV.reservesAuPire(d)) expect(x.margeMicro, `${change}, ${avecRecherche ? "premier passage" : "nouvelle proposition"} : ${x.etape}`).toBeGreaterThanOrEqual(0);
        }
      }
    } finally { setSetting("billing.usdToEur", null); }
  });

  // ---------------------------------------------------------------- l'épreuve scellée

  it("angles-methode-retenue : les mots du propriétaire sont ceux de l'épreuve", async () => {
    const { EPREUVES } = await import("./epreuves/catalogue");
    expect(EPREUVES.find((e) => e.id === "angles-methode-retenue")!.verdict).toContain(MOTS_DU_PROPRIETAIRE);
  });
});
