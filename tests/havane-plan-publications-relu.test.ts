/**
 * LE PLAN DES PUBLICATIONS DE HAVANE, ÉCRIT LE 29 NOVEMBRE 2026 (angle « L'appartenance », 0,42 € pour le plan, 1,27 € pour
 * tout le cas) : ce que l'essai a montré, corrigé et rejoué ici sans aucun appel, sur la vraie base de Havane.
 *  1. La seconde lecture n'était pas partie (« plafond de la création ») : la reprise avait été montrée sans relecture.
 *  2. SINA avait dit au client les doutes de la première lecture, déjà corrigés par la reprise.
 *  3. Chaque appel du plan écrivait 23 000 à 30 000 jetons en mémoire d'une heure, jamais relus.
 *  4. « product » était vide dans les trois groupes, alors que deux photos montraient un portefeuille et un cabas.
 *  5. Le message de l'arrêt au double se contredisait (« déjà pris environ 0,6 % … annoncé environ 0,8 % »).
 * Les jetons et les coûts de l'essai sont ceux de son relevé (appels.json de l'essai, branche des essais complets).
 */
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { HAVANE, auChangeDuJourDeLEssai, chargerHavane, rejouerLePlan } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

/** Un comptage proche du vrai (l'essai : 29 290 jetons pour la lecture, environ 76 000 signes) et un peu au-dessus. */
const compteReel = (d: unknown) => Math.ceil(JSON.stringify(d ?? "").length / 2.2);
/** Les coûts réels de l'essai (relevé de la tâche), avec la mémoire d'une heure : stratège, première lecture, reprise. */
const COUTS_DE_L_ESSAI = { plan: 168_139, judge: 96_860, fix: 155_514 };
/** Les jetons réels de l'essai (entrée, écrits en mémoire, sortie), en différé à moitié prix. */
const JETONS = { plan: [5679, 29813, 6490], judge: [6296, 22994, 806], fix: [9865, 29940, 4134] } as const;

describe("le plan des publications de Havane : relu avant d'être montré, sans mémoire payée pour rien, son vrai produit (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const J = await import("@/lib/syna-agent/journey");
  const { priceFor, usdToEur } = await import("@/lib/ai/config");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <R,>(fn: () => Promise<R> | R) => runWithLang({ ui: "fr", content: "fr" } as never, async () => fn());
  const modele = llm.routeLlm({ task: "strategy", routing: { difficulty: "complex" } } as never).model;
  /** Le coût d'un appel en différé (moitié prix), avec ou sans écriture en mémoire d'une heure. */
  const cout = ([entree, memoire, sortie]: readonly number[], ecrite: boolean) => {
    const p = priceFor("anthropic", modele) as { inputPerM: number; outputPerM: number };
    return Math.round((((entree + memoire * (ecrite ? llm.CACHE_WRITE_1H_RATIO : 1)) * p.inputPerM + sortie * p.outputPerM) / 1e6) * 0.5 * usdToEur() * 1e6);
  };
  const cleDe = (m: import("@/lib/ai/llm").AppelMesure, n: number) => (m.promptKey === "syna-posts-judge-1" ? (n === 0 ? "judge" : "judge2") : m.promptKey!.replace(/^syna-posts-|-1$/g, ""));

  it("1. la seconde lecture part toujours : sa réserve est comptée dès le départ, et chaque appel se mesure au déjà dépensé", async () => {
    let lectures = 0;
    // Les coûts de l'essai à ses jetons réels, sans la mémoire payée pour rien, inscrits après chaque appel.
    const { appels, erreur, payload, t } = await rejouerLePlan({ compter: compteReel, depense: (m) => { const k = cleDe(m, lectures); if (m.promptKey === "syna-posts-judge-1") lectures++; return k === "judge2" ? 0 : cout(JETONS[k as keyof typeof JETONS], false); } });
    expect(erreur).toBeNull();
    expect(appels.map((a) => a.promptKey)).toEqual(["syna-posts-plan-1", "syna-posts-judge-1", "syna-posts-fix-1", "syna-posts-judge-1"]);
    for (const a of appels) expect(a.refus, a.promptKey!).toBeNull();
    const deja = cout(JETONS.plan, false) + cout(JETONS.judge, false) + cout(JETONS.fix, false), seconde = appels[3];
    // La cause : avant, le coût maximal de la seconde lecture seule lui servait de plafond, face au déjà dépensé PLUS ce
    // coût (essai : 420 513 µ€ déjà dépensés) ; maintenant, son plafond est le déjà dépensé plus son coût maximal.
    expect(seconde.plafondDeLAppel!).toBeGreaterThanOrEqual(deja + seconde.detail.totalMicro);
    expect(seconde.plafondDeLAppel!).toBeLessThanOrEqual(payload.capMicro);
    // La réserve : après la stratège, la place d'une lecture reste ; après la reprise, celle de la seconde lecture aussi.
    expect(appels[0].plafondDeLAppel! + appels[1].detail.totalMicro).toBeLessThanOrEqual(payload.capMicro);
    expect(appels[2].plafondDeLAppel! + seconde.detail.totalMicro).toBeLessThanOrEqual(payload.capMicro);
    const plan = J.journeyOf(t.cid).posts!;
    expect(plan.nonRelu).toBeUndefined();
    expect(plan.notes.join(" ")).not.toMatch(/reprise non relue/);
    // Les coûts réels de l'essai (mémoire d'une heure comprise), avec l'annonce d'origine : la seconde lecture aurait fait
    // dépasser le double de l'annonce ; la tâche s'arrête alors et demande, elle ne montre rien.
    lectures = 0;
    const essai = await rejouerLePlan({ compter: compteReel, depense: (m) => { const k = cleDe(m, lectures); if (m.promptKey === "syna-posts-judge-1") lectures++; return k === "judge2" ? 0 : COUTS_DE_L_ESSAI[k as keyof typeof COUTS_DE_L_ESSAI]; } });
    expect(essai.erreur).toBeInstanceOf(tr.DepassementDeLAnnonce);
    expect(J.journeyOf(essai.t.cid).posts).toBeUndefined();
  });

  it("1. l'arrêt au double reste : si la seconde lecture le ferait dépasser, la tâche s'arrête, rien n'est montré, et le oui la reprend là", async () => {
    let lectures = 0;
    const depense = (m: import("@/lib/ai/llm").AppelMesure) => { const k = cleDe(m, lectures); if (m.promptKey === "syna-posts-judge-1") lectures++; return k === "judge2" ? 0 : k === "fix" ? 400_000 : COUTS_DE_L_ESSAI[k as keyof typeof COUTS_DE_L_ESSAI]; };
    const r = await rejouerLePlan({ compter: compteReel, depense });
    expect(r.erreur).toBeInstanceOf(tr.DepassementDeLAnnonce);
    expect(r.appels.at(-1)).toMatchObject({ promptKey: "syna-posts-judge-1", refus: expect.any(tr.DepassementDeLAnnonce) });
    // Rien n'est montré : ni plan non relu présenté comme fini, ni doute d'une lecture d'avant.
    expect(J.journeyOf(r.t.cid).posts).toBeUndefined();
    expect([...r.etapes.keys()]).toEqual(["plan", "judge:1", "fix"]);
    // Son oui : la tâche reprend là où elle s'est arrêtée (les étapes finies gardées), l'annonce relevée.
    tr.arretParLAnnonce(r.jobId);
    const deja = tr.depensesDeLaTache(r.jobId).client;
    const suite = await rejouerLePlan({ compter: compteReel, depense, reprise: { t: r.t, jobId: r.jobId, etapes: r.etapes, annonceMicro: deja + r.payload.annonceMicro } });
    expect(suite.erreur).toBeNull();
    expect(suite.appels.map((a) => a.promptKey)).toEqual(["syna-posts-judge-1"]);
    expect(J.journeyOf(r.t.cid).posts!.nonRelu).toBeUndefined();
  });

  it("1 et 2. la seconde lecture vraiment impossible : le plan est dit « non relu », jamais prêt ; les doutes périmés ne sont jamais montrés", async () => {
    const t = await chargerHavane();
    const { one } = await import("@/lib/db");
    const user = one<any>("SELECT * FROM users WHERE id=?", t.user.id);
    const groupes = PP.groupesAuPlusLong(HAVANE.parcours.angleChoice.id).map((g, i) => ({ ...g, title: `Groupe ${i + 1} : un titre`, product: null, visual: `Une photo calme du groupe ${i + 1}, sur un établi en bois, lumière du matin, aucune personne.`, subject: (["coulisses", "question", "usage"] as const)[i] }));
    let lectures = 0;
    PP.postsPlanDeps.plan = async () => ({ groups: groupes });
    PP.postsPlanDeps.judge = async () => {
      if (++lectures > 1) throw new tr.CostCapReached(420_513, 439_830, 439_830);
      return { groups: [{ groupe: 1, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 2, verdict: "reprendre", why: "La description de la photo est coupée en pleine phrase.", fixes: ["Termine la description."] }, { groupe: 3, verdict: "reprendre", why: "Le portefeuille ajouté fait double produit.", fixes: ["Retire le portefeuille."] }], overall: "Deux groupes à reprendre." };
    };
    PP.postsPlanDeps.fix = async () => ({ groups: [1, 2].map((index) => ({ groupe: index + 1, group: { ...groupes[index], title: `Groupe ${index + 1} : réécrit` } })) });
    try {
      const ctx: any = { job: { id: `job-${Math.random()}` }, payload: { ...t.payload }, progress() {}, step: async (_k: string, fn: () => Promise<unknown>) => fn() };
      const out: any = await fr(() => PP.runPostsPlanJob(ctx));
      const j = J.journeyOf(t.cid), plan = j.posts!;
      expect(plan.nonRelu).toEqual([1, 2]);
      // Les doutes de la première lecture portaient sur l'ancien texte : jamais montrés sur le texte réécrit.
      expect(plan.groups.map((g) => g.doubt ?? null)).toEqual([null, null, null]);
      expect(out).toMatchObject({ relus: false });
      // Pas montré comme fini : l'étape reste en cours ; SINA le dit en une phrase ; aucune image ne se crée.
      expect(j.steps[9]).toMatchObject({ status: "doing", note: "plan des publications non relu" });
      const contexte = J.postsStepContext(j).join("\n");
      expect(contexte).toMatch(/PAS ENCORE RELU : les groupes 2 et 3 ont été réécrits et n'ont pas pu être relus\. Ne le présente JAMAIS comme prêt ; dis-le-lui en une phrase/);
      expect(contexte).not.toMatch(/coupée|double produit|Tu doutes/);
      const { getTool } = await import("@/lib/syna-agent/registry");
      const ctxOutil = { user, conversationId: t.cid, runId: `run-${Math.random()}`, projectId: t.pid, attachment: () => null } as any;
      const create = getTool("posts.create")!;
      expect(await fr(() => create.run(ctxOutil, create.args.parse({ networks: ["instagram"] })))).toMatchObject({ ok: false, summary: expect.stringMatching(/pas encore été relu en entier/) });
      // Relu ensuite, sans rien réécrire : seuls les groupes non relus sont relus ; le plan devient prêt.
      const planTool = getTool("posts.plan")!;
      expect(await fr(() => planTool.estimate!(ctxOutil, {}))).toMatchObject({ probableMicro: PP.postsRelectureTypicalMicro(), maxMicro: PP.postsRelectureMaxMicro() });
      const lance: any = await fr(() => planTool.run(ctxOutil, {}));
      const tache = one<any>("SELECT payload FROM jobs WHERE id=?", lance.jobs[0]);
      expect(JSON.parse(tache.payload)).toMatchObject({ relire: true });
      const relus: string[] = [];
      PP.postsPlanDeps.judge = async (prompt) => { relus.push(prompt); return { groups: [{ groupe: 2, verdict: "garde", why: "Corrigé.", fixes: [] }, { groupe: 3, verdict: "garde", why: "Corrigé.", fixes: [] }], overall: "Le plan tient." }; };
      PP.postsPlanDeps.plan = async () => { throw new Error("la relecture ne réécrit rien"); };
      await fr(() => PP.runPostsPlanJob({ ...ctx, job: { id: `job-${Math.random()}` }, payload: JSON.parse(tache.payload) }));
      expect(relus).toHaveLength(1);
      expect(relus[0]).toMatch(/les groupes 2 et 3 viennent d'être réécrits/);
      const relu = J.journeyOf(t.cid);
      expect(relu.posts!.nonRelu).toBeUndefined();
      expect(relu.posts!.round).toBe(plan.round);
      expect(relu.steps[9]?.status).toBe("review");
    } finally { for (const k of ["plan", "judge", "fix"] as const) delete PP.postsPlanDeps[k]; }
  });

  it("2. la reprise relue : seuls les doutes de la dernière lecture sont montrés (ceux de la première, déjà corrigés, disparaissent)", async () => {
    const t = await chargerHavane();
    const groupes = PP.groupesAuPlusLong(HAVANE.parcours.angleChoice.id).map((g, i) => ({ ...g, title: `Groupe ${i + 1} : un titre`, product: null, visual: `Une photo calme du groupe ${i + 1}, sur un établi en bois, lumière du matin, aucune personne.`, subject: (["coulisses", "question", "usage"] as const)[i] }));
    let lectures = 0;
    PP.postsPlanDeps.plan = async () => ({ groups: groupes });
    PP.postsPlanDeps.judge = async () => (++lectures === 1
      ? { groups: [{ groupe: 1, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 2, verdict: "reprendre", why: "La description est coupée ; #toulouse est trop général.", fixes: ["Termine la description ; #toulousaindecoeur."] }, { groupe: 3, verdict: "reprendre", why: "Le portefeuille fait double produit.", fixes: ["Retire le portefeuille."] }], overall: "Deux à reprendre." }
      : { groups: [{ groupe: 2, verdict: "garde", why: "Corrigé.", fixes: [] }, { groupe: 3, verdict: "garde", why: "Corrigé.", fixes: [] }], overall: "La série tient." });
    PP.postsPlanDeps.fix = async () => ({ groups: [1, 2].map((index) => ({ groupe: index + 1, group: { ...groupes[index], title: `Groupe ${index + 1} : réécrit` } })) });
    try {
      await fr(() => PP.runPostsPlanJob({ job: { id: `job-${Math.random()}` }, payload: { ...t.payload }, progress() {}, step: async (_k: string, fn: () => Promise<unknown>) => fn() } as any));
      const j = J.journeyOf(t.cid);
      expect(lectures).toBe(2);
      expect(j.posts!.groups.some((g) => g.doubt)).toBe(false);
      expect(j.posts!.nonRelu).toBeUndefined();
      expect(J.postsStepContext(j).join("\n")).not.toMatch(/Tu doutes|coupée|portefeuille|PAS ENCORE RELU/);
      expect(j.steps[9]?.status).toBe("review");
    } finally { for (const k of ["plan", "judge", "fix"] as const) delete PP.postsPlanDeps[k]; }
  });

  it("3. aucun appel du plan n'écrit en mémoire : coût de chaque appel de l'essai, avant et après", async () => {
    const { appels } = await rejouerLePlan({ compter: compteReel });
    for (const a of appels) expect(a.detail.multiplicateurDEntree, a.promptKey!).toBe(1);
    // La demande ne porte aucun point de mémoire.
    const demande = llm.headBlocks({ task: "strategy", teteUnique: true, context: "contexte", reference: "référence" } as never);
    expect(JSON.stringify(demande)).not.toMatch(/cache_control/);
    // Chaque appel de l'essai, à ses jetons réels et au change de ce jour-là : l'écriture en mémoire d'une heure valait 2 fois
    // le prix d'entrée.
    await auChangeDuJourDeLEssai(() => {
      expect(cout(JETONS.plan, true)).toBe(COUTS_DE_L_ESSAI.plan);
      expect(cout(JETONS.judge, true)).toBe(COUTS_DE_L_ESSAI.judge);
      expect(cout(JETONS.fix, true)).toBe(COUTS_DE_L_ESSAI.fix);
      expect([cout(JETONS.plan, false), cout(JETONS.judge, false), cout(JETONS.fix, false)]).toEqual([116_860, 57_310, 104_017]);
    });
    // Relue une fois, la mémoire d'une heure coûte encore plus qu'une simple lecture (2 + 0,05 contre 2).
    expect(llm.CACHE_WRITE_1H_RATIO + llm.cacheReadRatio(modele)).toBeGreaterThan(2);
  });

  it("3. la conversation de SINA garde sa mémoire d'une heure : sur les 15 pas de l'essai, c'est la moins chère", async () => {
    // [écart avec le pas d'avant (s), entrée, lue, écrite, sortie] : les 15 pas de conversation de l'essai.
    const pas = [[null, 2724, 0, 16415, 117], [4, 4137, 7371, 13423, 300], [7, 5765, 20794, 864, 802], [24, 4270, 21658, 376, 1307], [62, 4094, 7371, 12186, 467], [18, 4094, 19557, 114, 913], [12, 4091, 19671, 161, 442], [24, 4472, 19832, 538, 1013], [17, 4838, 20370, 0, 1082], [65, 4144, 20370, 155, 106], [22, 4471, 20525, 347, 851], [15, 4811, 20872, 0, 832], [2854, 4145, 20872, 141, 423], [404, 5190, 21013, 605, 1420], [20, 5566, 21618, 0, 1203]] as const;
    const p = priceFor("anthropic", modele) as { inputPerM: number; outputPerM: number }, e = (n: number) => (n * p.inputPerM * usdToEur()) / 1e6, s = (n: number) => (n * p.outputPerM * usdToEur()) / 1e6;
    const lu = llm.cacheReadRatio(modele);
    // Au change du jour de l'essai, comme son relevé.
    const [uneHeure, sansMemoire, cinqMinutes] = await auChangeDuJourDeLEssai(() => [
      pas.reduce((t, [, i, r, w, o]) => t + e(i + 2 * w + lu * r) + s(o), 0),
      pas.reduce((t, [, i, r, w, o]) => t + e(i + r + w) + s(o), 0),
      pas.reduce((t, [g, i, r, w, o]) => t + e(g != null && g <= 300 ? i + 1.25 * w + lu * r : i + 1.25 * (w + r)) + s(o), 0),
    ]);
    expect([uneHeure, sansMemoire, cinqMinutes].map((x) => Math.round(x * 1e4) / 1e4)).toEqual([0.7807, 1.4806, 0.8367]);
    expect(uneHeure).toBeLessThan(cinqMinutes);
    const loop = (await import("node:fs")).readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(loop.match(/memoireLongue: true/g)).toHaveLength(2);
  });

  it("4. le vrai produit : la photo qui montre un portefeuille ou un cabas doit le désigner, le juge et le code le refusent sinon", async () => {
    const t = await chargerHavane();
    const produits = PP.produitsDuPlan(t.pid, t.cid);
    // Le catalogue de Havane est vide ; ses produits sont ceux qu'il a nommés, sans photo.
    expect(produits).toEqual([{ id: null, nom: "Sac cabas", photo: null }, { id: null, nom: "Portefeuille", photo: null }, { id: null, nom: "Ceinture", photo: null }]);
    // Les photos de l'essai, mot pour mot (groupes 2 et 3), avec « product » vide.
    const essai = { visual: "Photo de plain-pied, format 4:5, focale moyenne. Rue résidentielle calme en brique rose toulousaine, sans monument, à l'heure dorée. En bas à droite, sur le rebord profond d'une fenêtre en brique, un portefeuille en cuir naturel, refermé, à plat, entier et net, à sa forme, sa taille (11 x 9 cm) et sa teinte exactes, sans marquage inventé.", concept: undefined };
    const cabas = { visual: "Photo vue exactement du dessus, format 4:5. Sur une table en zinc gris clair mat, près d'une fenêtre, un cabas en cuir noir posé ouvert, entier et inchangé, au centre un peu vers le bas, ses deux anses couchées.", concept: undefined };
    const atelier = { visual: "Photo en très gros plan, format 4:5, objectif macro. Sur un établi en bois ancien, une pince de sellier en bois tient serrée une bande de cuir couleur cognac ; deux aiguilles pendent au bout d'un fil de lin ciré beige.", concept: undefined };
    const noms = produits.map((x) => x.nom);
    expect(PP.produitsMontres(essai, noms)).toEqual(["Portefeuille"]);
    expect(PP.produitsMontres(cabas, noms)).toEqual(["Sac cabas"]);
    expect(PP.produitsMontres(atelier, noms)).toEqual([]);
    const p = (await import("@/lib/projects")).loadProject(t.pid);
    const groupe = (o: object) => ({ angleId: "strategie-3", subject: "question" as const, title: "Toulouse : la rue qu'on garde en tête", points: [], cta: "Et toi, c'est quelle rue ?", caption: "Pas le Capitole. Une rue à toi, celle où la brique devenait rose à l'heure où tu rentrais, et que tu gardes avec toi.", hashtags: ["#toulousaindecoeur"], look: "Scène de rue de plain-pied, palette brique rose.", product: null, ...o });
    const issues = (g: object) => PP.planIssues(p, [groupe(g) as never], { angleIds: ["strategie-3"], products: noms, people: false }).map((x) => x.issue).join("\n");
    expect(issues(essai)).toMatch(/la photo montre « Portefeuille » sans le désigner : product = son nom exact/);
    expect(issues({ ...essai, product: "Portefeuille" })).toBe("");
    expect(issues(atelier)).toBe("");
    // La stratège reçoit ses produits et sait lesquels n'ont pas de photo ; le juge a l'épreuve du produit.
    const prompt = PP.postsPlanPrompt("fiche", PP.chosenAngles(J.journeyOf(t.cid)), noms, { people: false, sansPhoto: noms });
    expect(prompt).toMatch(/PRODUITS DU CLIENT \(nom exact pour « product », obligatoire dès que la photo en montre un\) : « Sac cabas » \(sans photo pour l'instant : jamais dessiné, « Ta photo ici » tient sa place\)/);
    expect(PP.POSTS_PLAN_SYSTEM).toMatch(/LE PRODUIT : une photo qui montre un produit du client[\s\S]*sa VRAIE photo qui sert à créer l'image/);
    expect(PP.POSTS_JUDGE_SYSTEM).toMatch(/7\. LE PRODUIT\. Une photo[\s\S]*sans le désigner dans « produit » par son nom exact : à reprendre/);
  });

  it("4. posts.create : un produit désigné avec sa photo l'emporte jusqu'à la création de l'image ; sans photo, « Ta photo ici », rien de dessiné", async () => {
    const t = await chargerHavane();
    const { one, json, all } = await import("@/lib/db");
    const { saveAsset } = await import("@/lib/library");
    const { createProduct } = await import("@/lib/products/catalog");
    const { setJsonSetting } = await import("@/lib/settings");
    const { grantProjectPlan } = await import("./communication-choice-fixture");
    grantProjectPlan(t.pid, "dominer");
    setJsonSetting("sina.etapes_ouvertes", [9]);
    const photo = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#8a5a3a" } }).jpeg().toBuffer();
    const a = await saveAsset({ projectId: t.pid, userId: t.user.id, data: photo, name: "cabas.jpg", mime: "image/jpeg", role: "original", origin: "upload" });
    const cabas = createProduct(t.pid, { title: "Sac cabas", images: [{ assetId: a.id }] } as any);
    const produits = PP.produitsDuPlan(t.pid, t.cid);
    expect(produits[0]).toEqual({ id: cabas.id, nom: "Sac cabas", photo: a.id });
    expect(produits.find((x) => x.nom === "Portefeuille")).toEqual({ id: null, nom: "Portefeuille", photo: null });
    const { produitDuGroupe } = await import("@/lib/syna-agent/tools/posts");
    const qui = { id: t.pid, userId: t.user.id };
    const base = { angleId: "strategie-3", subject: "usage" as const, title: "Cabas : un mardi matin", points: [], cta: "Et toi, il y a quoi dedans ?", caption: "x".repeat(80), hashtags: [], look: "Vue de dessus, gris froid.", concept: undefined };
    const avec = produitDuGroupe(qui, { ...base, visual: "Vue du dessus, un cabas en cuir noir posé ouvert sur une table en zinc.", product: "sac cabas" }, produits);
    expect(avec).toMatchObject({ attente: null, binding: { schema: 1, people: "none", product: { productId: cabas.id, version: cabas.version }, references: [{ assetId: a.id }] } });
    expect(produitDuGroupe(qui, { ...base, visual: "Un portefeuille en cuir naturel sur un rebord.", product: "Portefeuille" }, produits).attente).toMatch(/« Portefeuille » attend ta photo : « Ta photo ici » tient sa place/);
    expect(produitDuGroupe(qui, { ...base, visual: "Un portefeuille en cuir naturel sur un rebord.", product: null }, produits).attente).toMatch(/la photo montre « Portefeuille » sans le désigner/);
    expect(produitDuGroupe(qui, { ...base, visual: "Un établi, une alène, du fil de lin.", product: null }, produits)).toEqual({ binding: null, attente: null, produit: null });
    // Le plan entier, prêt et relu : le groupe du cabas part avec sa photo, celui du portefeuille attend la sienne.
    const groupes = [
      { ...base, subject: "coulisses" as const, title: "Point sellier : deux aiguilles", visual: "Un établi en bois, une alène, du fil de lin ciré, lumière rasante.", product: null },
      { ...base, subject: "question" as const, title: "Toulouse : la rue qu'on garde", visual: "Un portefeuille en cuir naturel posé sur un rebord de brique rose.", product: "Portefeuille" },
      { ...base, visual: "Vue du dessus, un cabas en cuir noir posé ouvert sur une table en zinc.", product: "Sac cabas" },
    ];
    J.updateJourney(t.cid, (x) => { for (let n = 0; n <= 8; n++) J.setStep(x, n, "done"); x.posts = { round: 1, groups: groupes, judged: "juges", overall: "", notes: [], at: 1 }; J.setStep(x, 9, "review"); });
    const user = one<any>("SELECT * FROM users WHERE id=?", t.user.id);
    const ctx = { user, conversationId: t.cid, runId: `run-${Math.random()}`, projectId: t.pid, attachment: () => null } as any;
    const { getTool } = await import("@/lib/syna-agent/registry");
    const create = getTool("posts.create")!;
    const args = create.args.parse({ networks: ["instagram", "facebook"] });
    const devis: any = await fr(() => create.estimate!(ctx, args));
    expect(devis.label).toMatch(/^les publications 1 et 3 créées pour Instagram et Facebook \(2 images.*; 2 attend la photo de ton produit$/);
    const fait: any = await fr(() => create.run(ctx, args));
    expect(fait.ok, fait.summary).toBe(true);
    expect(fait.summary).toMatch(/En attente de sa photo, rien de créé : groupe 2 \(« Portefeuille » attend ta photo/);
    const rows = all<any>(`SELECT id,network,brief,group_id FROM posts WHERE id IN (${J.journeyOf(t.cid).posts!.created!.postIds.map(() => "?").join(",")})`, ...J.journeyOf(t.cid).posts!.created!.postIds);
    expect(rows).toHaveLength(4);
    const duCabas = rows.filter((r) => json<any>(r.brief, {}).nativeBinding);
    expect(duCabas).toHaveLength(2);
    expect(duCabas.every((r) => json<any>(r.brief, {}).nativeBinding.references[0].assetId === a.id)).toBe(true);
    // La création de l'image reçoit bien SA photo comme référence (moteur des publications), et la même image sert aux deux
    // réseaux au même format.
    const { nativeSocialSubject } = await import("@/lib/social-v2/native-subject");
    const { productionPost, cleDePartage } = await import("@/lib/social-v2/production") as any;
    const { loadProject } = await import("@/lib/projects");
    const lu = productionPost ? productionPost(t.pid, duCabas[0].id) : null;
    const brief = lu ?? { ...json<any>(duCabas[0].brief, {}), nativeBinding: json<any>(duCabas[0].brief, {}).nativeBinding, media: "[]" };
    const sujet = nativeSocialSubject(loadProject(t.pid), brief);
    expect(sujet?.reference).toBe(a.id);
    expect(sujet?.subject).toMatchObject({ kind: "product", referenceAssetId: a.id });
    if (lu) expect(cleDePartage(productionPost(t.pid, duCabas[1].id))).toBe(cleDePartage(lu));
    // La photo arrive après la première commande. Seul le portefeuille est chiffré et lancé.
    expect(J.journeyOf(t.cid).posts!.created!.waitingGroups).toEqual([2]);
    expect(await fr(() => getTool("posts.validate")!.run(ctx, {}))).toMatchObject({ ok: false, summary: expect.stringMatching(/photos des groupes 2/) });
    const b = await saveAsset({ projectId: t.pid, userId: t.user.id, data: photo, name: "portefeuille.jpg", mime: "image/jpeg", role: "original", origin: "upload" });
    createProduct(t.pid, { title: "Portefeuille", images: [{ assetId: b.id }] } as any);
    // Un autre réseau pour celle-ci : c'est son choix, au prix de sa carte (la limite « mêmes réseaux » est retirée depuis le 23 décembre 2026).
    expect(await fr(() => create.estimate!(ctx, create.args.parse({ networks: ["tiktok"] })))).toMatchObject({ label: expect.stringMatching(/^la publication 2 créée pour TikTok/) });
    expect(await fr(() => create.estimate!(ctx, args))).toMatchObject({ label: expect.stringMatching(/^la publication 2 créée pour Instagram et Facebook \(1 image/) });
    const reprise: any = await fr(() => create.run(ctx, args));
    expect(reprise.ok, reprise.summary).toBe(true);
    const fin = J.journeyOf(t.cid).posts!.created!;
    expect(fin.waitingGroups).toBeUndefined();
    expect(fin.previousJobs).toEqual(fait.jobs);
    expect(new Set(fin.postIds).size).toBe(6);
    expect(fin.postIds.slice(-2)).toEqual(json<any>(one<any>("SELECT payload FROM jobs WHERE id=?", fin.jobId).payload, {}).ids);
    expect((await fr(() => create.run(ctx, args))).ok).toBe(false);
    setJsonSetting("sina.etapes_ouvertes", null);
  });

  it("5. l'arrêt au double se dit sans contradiction, en pourcentage, en tutoyant, avec l'annonce qu'il a lue", async () => {
    const { phraseDuDepassement, annonceLue } = await import("@/lib/syna-agent/depense-annoncee");
    const t = await chargerHavane();
    // Le cas de l'essai : déjà utilisé SOUS l'annonce ; c'est la réserve de l'étape suivante qui fait dépasser le double.
    const phrase = await fr(() => phraseDuDepassement(t.user.id, t.pid, { depenseMicro: 265_000, annonceMicro: 334_854 }));
    expect(phrase).toMatch(/^Pour ce travail, j'ai déjà utilisé (environ|moins de) [\d,]+[\s\u00a0\u202f]%[\s\u00a0\u202f]de ton budget IA du mois, et je t'avais annoncé (environ|moins de) [\d,]+[\s\u00a0\u202f]%[\s\u00a0\u202f]de ton budget IA du mois ; l'étape suivante pourrait me faire aller bien au-delà de ce que je t'avais annoncé, alors je me suis arrêtée avant de la lancer ; ce qui est fait est gardé, et je continue seulement si tu me dis oui : tu veux que je continue \?$/);
    expect(phrase).not.toMatch(/plus que prévu|alors que|€|plafond|au plus|pire|\b(vous|votre)\b/i);
    expect(phrase.split(/(?<=[.!?])\s/)).toHaveLength(1);
    // Après un premier oui, l'annonce relevée en coulisses n'est jamais attribuée au client : il a lu celle d'origine.
    expect(annonceLue({ payload: JSON.stringify({ annonceMicro: 600_000, annonceDOrigineMicro: 334_854 }) }, 600_000)).toBe(334_854);
    expect(annonceLue({ payload: JSON.stringify({ annonceMicro: 334_854 }) }, 334_854)).toBe(334_854);
    const jobs = await import("@/lib/jobs");
    const { id, run, now } = await import("@/lib/db");
    const jid = id();
    run("INSERT INTO jobs(id,user_id,project_id,type,label,status,payload,attempts,max_attempts,created_at,updated_at,run_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", jid, t.user.id, t.pid, PP.POSTS_PLAN_JOB, "Plan", "running", JSON.stringify({ ...t.payload, annonceMicro: 600_000, annonceDOrigineMicro: 334_854 }), 1, 2, now(), now(), now());
    await tr.withTrace({ jobId: jid, projectId: t.pid, annonceMicro: 600_000 }, async () => {
      tr.recordCall({ userId: t.user.id, projectId: t.pid, jobId: jid, task: "strategy", provider: "anthropic", requestedModel: "rejeu", unit: "tokens", costMicro: 700_000, status: "ok" });
      expect(() => tr.assertSousLeDoubleDeLAnnonce(700_000, 600_000, 600_000, jid)).toThrow(tr.DepassementDeLAnnonce);
    });
    const { attendreLAccordDeLaTache } = await import("@/lib/syna-agent/depense-annoncee");
    expect(attendreLAccordDeLaTache(jid)).toBe(true);
    expect(jobs.getJob(jid)!.message).toBe(await fr(() => phraseDuDepassement(t.user.id, t.pid, { depenseMicro: 700_000, annonceMicro: 334_854 })));
  });
});
