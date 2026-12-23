/**
 * SINA — étape 9, publications (carte des spécialistes, lot 5) : la stratège des contenus écrit le plan des 3 groupes,
 * le Studio le contrôle sans IA, un juge séparé le juge, une reprise au plus ; les images passent ensuite par le moteur
 * de publications du Studio. L'étape se ferme et s'ouvre par un réglage (« sina.etapes_ouvertes »). Aucun appel d'IA.
 */
import { afterEach, describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA — étape 9 : le plan des publications, jugé avant toute image", async () => {
  const { all, json, one } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { loadProject } = await import("@/lib/projects");
  const { createUser } = await import("@/lib/auth");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const { chooseGeneralistForTest } = await import("./strategy-choice-fixture");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool, toolVisible, toolCatalog } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const P = await import("@/lib/syna-agent/posts-plan");
  const { routedCatalog } = await import("@/lib/syna-agent/conversation");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const scope = { inJourney: true, legacyMockups: false };

  afterEach(() => { setSetting("sina.etapes_ouvertes", null); for (const k of ["plan", "judge", "fix"] as const) delete P.postsPlanDeps[k]; });

  const group = (o: Partial<import("@/lib/syna-agent/posts-plan").PostGroup> = {}) => ({
    angleId: "generalist", subject: "conseil" as const, title: "Thé du matin : trois gestes simples", points: ["Chauffe l'eau sans la faire bouillir", "Laisse infuser sans regarder l'heure", "Bois la première gorgée assis"], cta: "À garder pour demain matin",
    caption: "Le matin n'a pas besoin d'aller vite. Trois gestes, une tasse chaude, et la journée commence à ton rythme, avant le bruit et les écrans.",
    hashtags: ["#thedumatin", "#rituelthe", "#pausethe"], visual: "Photographie d'ambiance vue de trois quarts : une tasse en grès fumante posée sur une table en bois près d'une fenêtre, lumière dorée du matin, la partie gauche reste calme pour le titre.",
    look: "Plan rapproché, tons chauds et dorés, photo d'ambiance.", product: null, ...o,
  });
  const three = () => [group(), group({ subject: "coulisses", title: "Dans l'atelier : le tri des feuilles", hashtags: ["#atelierthe", "#feuillesdethe", "#savoirfaire"], look: "Plan large, tons verts, photo de lieu." }), group({ subject: "question", title: "Sucré ou nature : ton camp ?", hashtags: ["#teamthe", "#thenature", "#debatthe"], look: "Vue de dessus, tons clairs, composition graphique." })];
  const keepAll = { groups: [0, 1, 2].map((index) => ({ groupe: index + 1, verdict: "garde", why: "Il tient.", fixes: [] })), overall: "Trois publications nettes." };

  /** Projet réel du Studio (stratégie choisie), fil au parcours avancé jusqu'à l'étape 9, angle « generalist » choisi. */
  async function ready() {
    const u = await createUser(`sina-posts-${Date.now()}-${Math.random()}@test.fr`, "motdepasse-test", "SINA");
    const p = loadProject(seedImageFixture(u.id, "cosmetic"));
    grantProjectPlan(p.id, "dominer");
    chooseGeneralistForTest(p.id);
    const user = one<any>("SELECT * FROM users WHERE id=?", u.id);
    const cid = threadFor(user, p.id);
    J.updateJourney(cid, (x) => {
      x.outside = false;
      for (let n = 0; n <= 8; n++) J.setStep(x, n, "done");
      x.angles = { list: [{ id: "generalist", title: "La pause qui t'appartient", audience: "Adultes fatigués", motivation: "Un instant à soi", message: "Cinq minutes rien qu'à toi.", emotion: "sérénité", proofsToConfirm: [], arguments: [], sources: [], goal: "", why: "", story: "Un matin ordinaire.", show: "", organicExample: "", cta: "" }], recommendedId: "generalist", recommendation: "", sourceCount: 5, at: 1 } as any;
      x.angleChoice = { id: "generalist", ids: ["generalist"], at: 1 };
    });
    const ctx = { user, conversationId: cid, runId: `run-${Math.random()}`, projectId: p.id, attachment: () => null } as any;
    const job = (payload: object = {}) => ({ job: { id: `job-${Math.random()}` }, payload: { projectId: p.id, conversationId: cid, capMicro: P.POSTS_PLAN_MAX_MICRO, ...payload }, progress: () => undefined, step: async (_k: string, fn: () => Promise<unknown>) => fn() }) as any;
    return { p, cid, ctx, job, user };
  }

  it("fermée par le propriétaire, l'étape 9 n'est ni annoncée prête, ni proposée ; il l'ouvre par un réglage (ouverte au départ depuis le 22 décembre 2026)", () => {
    expect([J.stepReady(8), J.stepReady(9)]).toEqual([true, true]);
    setJsonSetting("sina.etapes_ouvertes", []);
    expect(J.stepReady(9)).toBe(false);
    for (const name of ["posts.plan", "posts.create", "posts.validate"]) expect(toolVisible(name, scope)).toBe(false);
    expect(toolCatalog(true, scope)).not.toMatch(/### posts\.plan/);
    expect(toolCatalog(true, scope)).toMatch(/### posts\.list/); // les outils d'avant restent
    const j = J.emptyJourney();
    for (let n = 0; n <= 8; n++) J.setStep(j, n, "done");
    expect(J.journeyContext(j)).toMatch(/L'étape 9 \(« .* »\) n'est pas encore disponible/);
    // Ouverte par le propriétaire, et seulement elle : les autres restent fermées, un numéro inconnu ne s'ouvre pas.
    setJsonSetting("sina.etapes_ouvertes", [9, 14]);
    expect(J.stepReady(9)).toBe(true);
    expect(J.stepReady(10)).toBe(false);
    expect(J.stepReady(14)).toBe(false);
    expect(J.stepAvailable(j, 9)).toBe(true);
    expect(toolVisible("posts.plan", scope)).toBe(true);
    expect(J.journeyContext(j)).toMatch(/Publications : aucun plan encore/);
    expect(J.journeyContext(j)).toMatch(/Étape 9 \(3 groupes de publications\)[\s\S]*LE PLAN D'ABORD[\s\S]*jamais « ma stratège »/);
    // La consigne de l'étape peut être donnée à part, gardée en mémoire avec les notices (22 novembre 2026) : elle
    // n'est alors plus dans ce qui change à chaque pas, et elle reste la même à chaque pas de l'étape.
    expect(J.journeyContext(j, { guideAPart: true })).not.toMatch(/LE PLAN D'ABORD/);
    expect(J.journeyContext(j, { guideAPart: true })).toMatch(/Publications : aucun plan encore/);
    expect(J.guideDeLEtape(j)).toBe(J.STEP_GUIDES[9]);
    // Étape 0 : ses consignes fixes (« Faire connaissance. Ton but… ») sont aussi données à part, et plus dans le contexte.
    expect(J.guideDeLEtape(J.emptyJourney())).toMatch(/^Faire connaissance\. Ton but/);
    expect(J.journeyContext(J.emptyJourney(), { guideAPart: true })).not.toMatch(/Faire connaissance\. Ton but/);
    expect(J.journeyContext(J.emptyJourney())).toMatch(/Faire connaissance\. Ton but/);
    expect(J.guideDeLEtape({ ...J.emptyJourney(), outside: true } as any)).toBe("");
    expect(routedCatalog(true, scope, 9)).toMatch(/### posts\.plan — module publications/);
    setSetting("sina.etapes_ouvertes", "n'importe quoi");
    expect(J.stepReady(9)).toBe(false);
  });

  it("contrôles sans IA du plan : angle inconnu, hashtags (nombre, génériques vides), produit absent, même sujet, personne non autorisée", async () => {
    const { p } = await ready();
    expect(P.cleanHashtags(["the", "#the", "##Thé du matin", "#matin"])).toEqual(["#the", "#Théduma tin".replace(" ", ""), "#matin"]);
    const facts = { angleIds: ["generalist"], products: ["Sérum Éclat"], people: false };
    expect(P.planIssues(p, three(), facts)).toEqual([]);
    const bad = [group({ angleId: "inconnu" }), group({ subject: "conseil", title: "Autre titre : autre promesse", hashtags: ["#love", "#thedumatin", "#rituelthe", "#pausethe", "#matincalme"], product: "Produit inventé" }), group({ subject: "question", title: "Sucré ou nature : ton camp ?", hashtags: ["#un", "#deux"], visual: "Photographie d'une femme souriante qui tient une tasse près d'une fenêtre, lumière du matin, la partie gauche reste calme pour le titre." })];
    const issues = P.planIssues(p, bad, facts).map((x) => `${x.index}:${x.issue}`).join("\n");
    expect(issues).toMatch(/0:angle « inconnu » inconnu/);
    expect(issues).toMatch(/1:hashtags génériques vides à remplacer : #love/);
    expect(issues).toMatch(/1:produit « Produit inventé » absent du catalogue/);
    expect(issues).toMatch(/1:même sujet que le groupe 1/);
    // De 0 à 3 mots-dièse (décision du 22 novembre 2026 ; avant : 3 à 5, et 2 étaient refusés).
    expect(issues).not.toMatch(/2:2 mots-dièse/);
    expect(issues).toMatch(/1:5 mots-dièse : 3 au plus/);
    expect(P.planIssues(p, [group({ hashtags: [] })], facts)).toEqual([]);
    expect(P.planIssues(p, [group({ hashtags: ["#a1", "#b2", "#c3", "#d4", "#e5", "#f6"] })], facts).map((x) => x.issue).join("\n")).toMatch(/6 mots-dièse : 3 au plus/);
    // Aucun ordre au lecteur, ni en fin de texte ni dans la pastille (décision du 22 novembre 2026).
    const ordres = P.planIssues(p, [group({ cta: "Enregistre ce mémo", caption: "Le matin n'a pas besoin d'aller vite. Trois gestes, une tasse chaude, et la journée commence à ton rythme. Commande ton thé maintenant." })], facts).map((x) => x.issue).join("\n");
    expect(ordres).toMatch(/le texte finit sur un ordre au lecteur \(« Commande ton thé maintenant\. »\)/);
    expect(ordres).toMatch(/l'appel « Enregistre ce mémo » est un ordre au lecteur/);
    expect(issues).toMatch(/2:la photo décrit une personne/);
    expect(P.planIssues(p, bad, { ...facts, people: true }).map((x) => x.issue).join("\n")).not.toMatch(/décrit une personne/);
  });

  it("savoir de métier absent : le plan s'arrête avant tout appel payant et le dit", async () => {
    const { job } = await ready();
    const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), "sina-savoir-vide-"));
    const before = process.env.SINA_SAVOIR_DIR;
    process.env.SINA_SAVOIR_DIR = empty;
    let calls = 0;
    P.postsPlanDeps.plan = async () => { calls++; return { groups: three() }; };
    P.postsPlanDeps.judge = async () => { calls++; return keepAll; };
    try {
      await expect(fr(() => P.runPostsPlanJob(job()))).rejects.toThrow(/ne peut pas commencer[\s\S]*Cahier de métier introuvable/);
      expect(calls).toBe(0);
    } finally {
      if (before === undefined) delete process.env.SINA_SAVOIR_DIR; else process.env.SINA_SAVOIR_DIR = before;
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });

  it("plan gardé : le juge lit les trois groupes en entier, le plan arrive dans le parcours, l'étape passe « à valider »", async () => {
    const { cid, job } = await ready();
    J.updateJourney(cid,x=>{x.profiles={revision:1,list:[{network:"instagram",audience:"Parents actifs",bio:"Soin du visage",formats:["image","reel"],topics:["Le geste du matin","Dans les coulisses de la marque"],perWeek:2}]};});
    const seen: Record<string, string[]> = { plan: [], judge: [] };
    let fixes = 0;
    P.postsPlanDeps.plan = async (prompt) => { seen.plan.push(prompt); return { groups: three() }; };
    P.postsPlanDeps.judge = async (prompt) => { seen.judge.push(prompt); return keepAll; };
    P.postsPlanDeps.fix = async () => { fixes++; return { groups: [] }; };
    const out: any = await fr(() => P.runPostsPlanJob(job()));
    expect(fixes).toBe(0);
    expect(seen.judge).toHaveLength(1);
    expect(seen.plan[0]).toContain("Le geste du matin");
    expect(seen.judge[0]).toContain("Dans les coulisses de la marque");
    expect(seen.plan[0]).toMatch(/ANGLES CHOISIS PAR LE CLIENT \(angleId exact\) :\n- generalist \(angle principal\) · « La pause qui t'appartient » · émotion : sérénité/);
    expect(seen.plan[0]).toMatch(/PERSONNES : aucune dans les photos/);
    // La stratège reçoit les modèles de publication du secteur du client (un sérum : soin de la peau), le juge ce qui
    // est à éviter dans ce secteur ; aucun compte où ces modèles ont été vus (aucune adresse) ne passe.
    expect(seen.plan[0]).toMatch(/MODÈLES DE PUBLICATION DU SECTEUR « soin de la peau, cosmétiques, parfum »/);
    expect(seen.plan[0]).not.toMatch(/https?:\/\//);
    expect(seen.judge[0]).toMatch(/SECTEUR DU CLIENT : « soin de la peau, cosmétiques, parfum »[\s\S]*À ÉVITER DANS CE SECTEUR/);
    expect(out.secteur).toBe("soin de la peau, cosmétiques, parfum");
    for (const g of three()) expect(seen.judge[0]).toContain(g.title);
    expect(P.POSTS_PLAN_SYSTEM).toMatch(/TROIS groupes sans aucune ressemblance/);
    expect(P.POSTS_JUDGE_SYSTEM).toMatch(/Tu ne réécris rien/);
    const j = J.journeyOf(cid);
    expect(j.posts).toMatchObject({ round: 1, judged: "juges", overall: "Trois publications nettes.", notes: [] });
    expect(j.posts!.groups.map((g) => g.title)).toEqual(three().map((g) => g.title));
    expect(j.posts!.groups.some((g) => g.doubt)).toBe(false);
    expect(j.steps[9]?.status).toBe("review");
    expect(out).toMatchObject({ relus: true, avis: "Trois publications nettes." });
  });

  it("un groupe refusé par le juge et un autre par les contrôles : UNE reprise, relue ; ce qui reste refusé garde le doute", async () => {
    const { cid, job } = await ready();
    setJsonSetting("sina.etapes_ouvertes", [9]);
    const first = three();
    first[1] = { ...first[1], hashtags: ["#love", "#atelierthe", "#feuillesdethe"] };
    const judges: string[] = [], fixPrompts: string[] = [];
    P.postsPlanDeps.plan = async () => ({ groups: first });
    P.postsPlanDeps.judge = async (prompt) => {
      judges.push(prompt);
      return judges.length === 1
        ? { groups: [{ groupe: 1, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 2, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 3, verdict: "reprendre", why: "C'est une question vide, on n'apprend rien.", fixes: ["Pose une question qui révèle une habitude du lecteur."] }], overall: "Deux tiennent." }
        : { groups: [{ groupe: 2, verdict: "garde", why: "Corrigé.", fixes: [] }, { groupe: 3, verdict: "reprendre", why: "Toujours une question vide.", fixes: ["Repars d'un moment précis de la journée."] }], overall: "Le troisième reste faible." };
    };
    P.postsPlanDeps.fix = async (prompt) => { fixPrompts.push(prompt); return { groups: [{ groupe: 2, group: { ...first[1], hashtags: ["#atelierthe", "#feuillesdethe", "#savoirfaire"] } }, { groupe: 3, group: { ...first[2], title: "Matin ou soir : ton heure du thé ?" } }] }; };
    await fr(() => P.runPostsPlanJob(job()));
    expect(fixPrompts).toHaveLength(1);
    expect(fixPrompts[0]).toMatch(/GROUPES À RÉÉCRIRE :[\s\S]*hashtags génériques vides à remplacer : #love[\s\S]*Pose une question qui révèle une habitude du lecteur\./);
    expect(fixPrompts[0]).toMatch(/GROUPES GARDÉS \(ne leur ressemble pas\) :\n\[\{"groupe":1/);
    // La reprise garde la consigne de la stratège (cahiers relus en mémoire) ; ce qu'elle doit faire est dans la demande.
    expect(fixPrompts[0]).toContain(P.POSTS_FIX_ASK);
    // Le juge relit seulement ce qui a été réécrit.
    expect(judges).toHaveLength(2);
    expect(judges[1]).toMatch(/les groupes 2 et 3 viennent d'être réécrits/);
    const plan = J.journeyOf(cid).posts!;
    expect(plan.groups[1].hashtags).not.toContain("#love");
    expect(plan.groups[1].doubt).toBeUndefined();
    expect(plan.groups[2]).toMatchObject({ title: "Matin ou soir : ton heure du thé ?", doubt: "Toujours une question vide." });
    expect(plan.overall).toBe("Le troisième reste faible.");
    // SINA le lit dans son contexte, et le dira à la première personne.
    expect(J.journeyContext(J.journeyOf(cid))).toMatch(/Tu doutes de : groupe 3 « Matin ou soir : ton heure du thé \? » \(Toujours une question vide\.\)/);
  });

  it("juge en panne : le plan est montré comme non relu ; reprise en panne : le doute reste ; un second plan ne reprend pas les titres du premier", async () => {
    const { cid, job } = await ready();
    P.postsPlanDeps.plan = async () => ({ groups: three() });
    P.postsPlanDeps.judge = async () => { throw new Error("modèle indisponible"); };
    await fr(() => P.runPostsPlanJob(job()));
    expect(J.journeyOf(cid).posts).toMatchObject({ round: 1, judged: "non_juges" });
    expect(J.journeyOf(cid).posts!.notes.join(" ")).toMatch(/plan non jugé \(modèle indisponible\)/);
    const plans: string[] = [];
    P.postsPlanDeps.plan = async (prompt) => { plans.push(prompt); return { groups: three() }; };
    P.postsPlanDeps.judge = async () => ({ groups: [{ groupe: 1, verdict: "reprendre", why: "Trop proche d'une publicité.", fixes: ["Donne un vrai conseil, vérifiable."] }, { groupe: 2, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 3, verdict: "garde", why: "Il tient.", fixes: [] }], overall: "" });
    P.postsPlanDeps.fix = async () => { throw new Error("coupure"); };
    await fr(() => P.runPostsPlanJob(job({ guidance: "Plus drôle, moins sage." })));
    const plan = J.journeyOf(cid).posts!;
    expect(plan.round).toBe(2);
    expect(plan.groups[0].doubt).toBe("Trop proche d'une publicité.");
    expect(plan.notes.join(" ")).toMatch(/reprise non faite \(coupure\)/);
    expect(plans[0]).toMatch(/PLAN PRÉCÉDENT \(le client n'en veut plus[\s\S]*- Thé du matin : trois gestes simples/);
    expect(plans[0]).toMatch(/DEMANDE DU CLIENT \(ses mots, prioritaire\) : « Plus drôle, moins sage\. »/);
  });

  it("outils : refusés tant que l'étape est fermée ; ouverte, posts.create pose les publications dans le moteur du Studio et lance SA production", async () => {
    const { p, cid, ctx } = await ready();
    const plan = getTool("posts.plan")!, create = getTool("posts.create")!, validate = getTool("posts.validate")!;
    setJsonSetting("sina.etapes_ouvertes", []);
    expect(await fr(() => plan.run(ctx, {}))).toMatchObject({ ok: false, summary: expect.stringMatching(/pas encore ouverte/) });
    expect(await fr(() => create.run(ctx, create.args.parse({ networks: ["instagram"] })))).toMatchObject({ ok: false });
    setJsonSetting("sina.etapes_ouvertes", [9]);
    expect(await fr(() => plan.estimate!(ctx, {}))).toMatchObject({ maxMicro: P.postsPlanMaxMicro(), probableMicro: P.postsPlanTypicalMicro() });
    // Le devis compte la lecture des cahiers de métier et des modèles du secteur.
    expect(P.postsPlanMaxMicro()).toBeGreaterThan(P.POSTS_PLAN_MAX_MICRO);
    expect(P.postsPlanTypicalMicro()).toBeGreaterThan(P.POSTS_PLAN_TYPICAL_MICRO);
    expect(await fr(() => create.run(ctx, create.args.parse({ networks: ["instagram"] })))).toMatchObject({ ok: false, summary: expect.stringMatching(/Aucun plan de publications encore/) });
    // Le plan lancé : une tâche, étape « en cours ».
    const started: any = await fr(() => plan.run(ctx, {}));
    expect(started.jobs).toHaveLength(1);
    expect(one<any>("SELECT type FROM jobs WHERE id=?", started.jobs[0]).type).toBe("syna.posts.plan");
    // Plan prêt (posé comme l'aurait fait la tâche) : les images sur deux réseaux.
    J.updateJourney(cid, (x) => { x.posts = { round: 1, groups: three(), judged: "juges", overall: "", notes: [], at: 1 }; J.setStep(x, 9, "review"); });
    expect(await fr(() => validate.run(ctx, {}))).toMatchObject({ ok: false, summary: expect.stringMatching(/Aucune publication n'a encore son image/) });
    const args = create.args.parse({ networks: ["instagram", "facebook"] });
    const est: any = await fr(() => create.estimate!(ctx, args));
    expect(est.maxMicro).toBeGreaterThanOrEqual(est.probableMicro);
    expect(est.probableMicro).toBeGreaterThan(0);
    // Une image par format, pas par réseau (22 novembre 2026) : Instagram et Facebook, en 4:5, partagent la leur.
    expect(est.label).toMatch(/3 publications créées pour Instagram et Facebook \(3 images, la même pour les réseaux au même format\)/);
    expect(await fr(() => create.estimate!(ctx, create.args.parse({ networks: ["instagram", "facebook", "linkedin"] })))).toMatchObject({ label: expect.stringMatching(/\(6 images, la même pour les réseaux au même format\)/) });
    const made: any = await fr(() => create.run(ctx, args));
    expect(made.ok, made.summary).toBe(true);
    const created = J.journeyOf(cid).posts!.created!;
    expect(created.postIds).toHaveLength(6);
    expect(created.networks).toEqual(["instagram", "facebook"]);
    const rows = all<any>(`SELECT network,title,caption,hashtags,group_id,plan_id,brief,engine FROM posts WHERE id IN (${created.postIds.map(() => "?").join(",")})`, ...created.postIds);
    expect(new Set(rows.map((r) => r.group_id)).size).toBe(3); // un groupe = une publication déclinée par réseau
    expect(rows.every((r) => r.group_id === r.plan_id && r.engine === "v2")).toBe(true);
    expect(new Set(rows.map((r) => r.network))).toEqual(new Set(["instagram", "facebook"]));
    expect(rows.map((r) => json<any>(r.brief, {}).serie).sort()).toEqual(["Les coulisses", "Les coulisses", "Un conseil", "Un conseil", "Une question à la communauté", "Une question à la communauté"]);
    expect(rows.every((r) => /#\w+/.test(r.hashtags))).toBe(true);
    const job = one<any>("SELECT type,payload FROM jobs WHERE id=?", made.jobs[0]);
    expect(job.type).toBe("social.v2.produce");
    expect(json<any>(job.payload, {})).toMatchObject({ projectId: p.id, allowPaid: true, approvedEstimateMicro: est.probableMicro, maxCostEur: est.maxMicro / 1e6 });
    expect(json<any>(job.payload, {}).ids.sort()).toEqual([...created.postIds].sort());
    // Le moteur paie une image par groupe : la seconde adaptation, au même format, reprend la même (gratuite).
    const { estimateProduction, cleDePartage } = await import("@/lib/social-v2/production");
    const { loadProject } = await import("@/lib/projects");
    const devis = estimateProduction(loadProject(p.id), created.postIds, { estimate: () => 100, probable: () => 60, aiActive: true }, { allowPaid: true, aiImages: 60 });
    expect([devis.paid, devis.free, devis.estimateMicro]).toEqual([3, 3, 180]);
    // Après la création, aucun des groupes ne peut être facturé une nouvelle fois.
    await expect(fr(async () => create.estimate!(ctx, args))).rejects.toThrow(/déjà leur image demandée/);
    const autre = { id: "x", network: "instagram", format: "image", title: "t", caption: "c", pillar: null, objective: null, headline: "Titre", scheduled_at: null, group_id: "g" } as any;
    expect(cleDePartage(autre)).toBe(cleDePartage({ ...autre, network: "facebook", caption: "autre texte" }));
    expect(cleDePartage({ ...autre, headline: "Autre titre" })).not.toBe(cleDePartage(autre));
    expect(cleDePartage({ ...autre, aspect: "1:1" })).not.toBe(cleDePartage(autre));
    expect(cleDePartage({ ...autre, group_id: null })).toBeNull();
    // Pas deux fois : les publications de ce plan existent déjà.
    expect(await fr(() => create.run(ctx, args))).toMatchObject({ ok: false, summary: expect.stringMatching(/déjà été créées/) });
  });
});
