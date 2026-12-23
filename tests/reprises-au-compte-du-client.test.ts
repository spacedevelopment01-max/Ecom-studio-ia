/**
 * LES REPRISES DE QUALITÉ AU COMPTE DU CLIENT (30 novembre 2026). Décision du propriétaire, relayée : à la question « Tu
 * veux que toutes les reprises, partout dans le Studio, soient payées par le client ? », sa réponse : « Oui » ; avant :
 * « J'ai dit que j'allais le studio prenais en charge les erreurs, c'est sur le compte des clients ».
 *
 *  1. Chaque reprise de qualité part sur le budget du client, comme le premier essai (aucune n'est plus à la charge du
 *     Studio) ; une panne technique reste à la charge du Studio.
 *  2. Le prix annoncé compte la part probable des reprises, au taux mesuré ; le plafond les compte toutes.
 *  3. Son budget du mois ne suffit plus en route : la tâche s'arrête avant l'appel, garde ce qui est fait, et SINA lui
 *     demande s'il veut continuer, par le même arrêt que la dépense annoncée.
 * Tout est simulé : aucun appel payant.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("les taux des reprises : chacun dit d'où il vient", async () => {
  const R = await import("@/lib/syna-agent/reprises-comptees");
  it("chaque taux a sa source ; un taux non mesuré le dit ; les taux mesurés sont ceux des essais réels", () => {
    for (const [k, t] of Object.entries(R.TAUX_DES_REPRISES)) {
      expect(t.source.length, k).toBeGreaterThan(20);
      expect(t.taux, k).toBeGreaterThan(0);
      if (!t.mesure) expect(t.source, k).toMatch(/non mesuré|estimé/);
    }
    expect(R.TAUX_DES_REPRISES.planche).toMatchObject({ taux: 0.8, mesure: true });
    expect(R.TAUX_DES_REPRISES.enVrai).toMatchObject({ taux: 9 / 17, mesure: true });
    expect(R.TAUX_DES_REPRISES.logoEnHd).toMatchObject({ taux: 1 / 3, mesure: true });
    expect(R.TAUX_DES_REPRISES.esquisses).toMatchObject({ taux: 1, mesure: true });
    expect(R.TAUX_DES_REPRISES.produitEnVrai).toMatchObject({ taux: 1, mesure: true });
  });
  it("le prix reprises comprises : le probable ajoute la part, le plafond toutes les reprises", () => {
    expect(R.avecLesReprises({ maxMicro: 1000, probableMicro: 400 }, { max: 900, probable: 300 }, { reprises: 2, taux: 0.5 })).toEqual({ maxMicro: 2800, probableMicro: 550 });
    expect(R.avecLesReprises({ maxMicro: 1000, probableMicro: 400 }, { max: 900, probable: 300 }, { reprises: 0, taux: 0.5 })).toEqual({ maxMicro: 1000, probableMicro: 400 });
  });
});

describe("le prix annoncé compte la part probable des reprises ; le plafond les compte toutes ; la borne du Studio ne change pas", async () => {
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const PM = await import("@/lib/syna-agent/planche-de-marque-tache");
  const EV = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const { TAUX_DES_REPRISES: T } = await import("@/lib/syna-agent/reprises-comptees");
  const { REMPLACEMENTS_MAX } = await import("@/lib/syna-agent/esquisses");
  const { borneDuStudio } = await import("@/lib/ai/borne-du-studio");
  it("la recherche des esquisses : un tour de remplacement au probable, trois au plafond, avec la réécriture du métier", () => {
    const d = G.devisDeLaRecherche(), p = G.devisDeLaRecherche({ metier: false });
    const metier = (d.maxMicro - p.maxMicro) / 2;
    // Le plafond : le premier passage, les trois tours, le métier et sa réécriture.
    expect(Math.abs(p.maxMicro - (1 + REMPLACEMENTS_MAX) * p.repriseMicro)).toBeLessThanOrEqual(2);
    expect(d.probableMicro).toBeGreaterThan(d.premierProbableMicro);
    expect(p.probableMicro - p.premierProbableMicro).toBeGreaterThanOrEqual(Math.floor(T.esquisses.taux * (p.repriseProbableMicro - p.repriseProbableMicro / 2)) - 2);
    // La borne du Studio est celle d'avant (elle ne sert plus qu'aux pannes) : sur le premier passage.
    expect(d.studioMaxMicro).toBe(Math.ceil(borneDuStudio(Math.ceil(metier + d.repriseMicro), false, d.repriseMicro, REMPLACEMENTS_MAX) + metier));
  });
  it("les logos finis, les planches, la planche en vrai et ses produits : une reprise entière au plafond, sa part au probable", () => {
    for (const n of [1, 2, 3, 4]) {
      const f = G.devisDesFinalisations(n);
      expect(Math.abs(f.maxMicro - 2 * f.repriseMicro)).toBeLessThanOrEqual(2);
      expect(f.probableMicro).toBeGreaterThan(f.premierProbableMicro);
      expect(f.studioMaxMicro).toBe(borneDuStudio(f.repriseMicro, false, f.repriseMicro, 1));
    }
    for (const n of [2, 3, 4]) {
      const q = PM.devisDesPlanchesDeMarque(n);
      expect(Math.abs(q.maxMicro - 2 * q.repriseMicro)).toBeLessThanOrEqual(2);
      // La part mesurée : 4 planches refusées sur 5 dans les essais réels.
      expect(q.probableMicro - q.premierProbableMicro).toBeGreaterThanOrEqual(Math.floor(T.planche.taux * PM.PRIX_MESURE_DE_LA_PLANCHE * 1_000_000 * n));
    }
    const ev = EV.devisDeLaPlancheEnVrai();
    expect(Math.abs(ev.probableMicro - (ev.premierProbableMicro + T.enVrai.taux * ev.repriseProbableMicro))).toBeLessThanOrEqual(2);
    const pr = EV.devisDesProduitsEnVrai(3);
    expect(pr.maxMicro).toBeGreaterThanOrEqual(2 * (pr.studioMaxMicro) - 2);
    const hd = EV.devisDesLogosEnHd();
    expect(hd.maxMicro).toBe(2 * hd.repriseMicro);
  });
  it("les publications, la fiche Google et les images de la marque : le probable compte leur reprise", async () => {
    const E = await import("@/lib/ai/estimate");
    const D = await import("@/lib/social-v2/deps");
    expect(D.aiPostEstimate()).toBeGreaterThanOrEqual(E.aiPostProbableMicro());
    expect(fs.readFileSync("src/lib/ai/estimate.ts", "utf8")).toContain("return toMicro(visuel * (1 + TAUX_DES_REPRISES.publication.taux) + concept);");
    const { getTool } = await import("@/lib/syna-agent/registry");
    const avis = await getTool("google.avis")!.estimate!({} as never, {} as never);
    expect(avis.maxMicro).toBe(2 * Math.round(avis.maxMicro / 2));
    // Le probable : une réponse au prix d'ordinaire et sa réécriture à sa part ; c'était le pire cas, plus de vingt fois trop (23 décembre 2026).
    const { estimateCallMicro } = await import("@/lib/ai/llm"), { TEXT_MODEL_BY_TIER } = await import("@/lib/orchestrator/policy");
    expect(avis.probableMicro).toBe(Math.ceil(estimateCallMicro("anthropic", TEXT_MODEL_BY_TIER.strong, 2_500, 500)! * (1 + T.avisGoogle.taux)));
    expect(avis.probableMicro).toBeLessThan(avis.maxMicro / 10);
    const C = await import("@/lib/syna-agent/brand-chain");
    const un = C.boardImagesQuote(1, undefined, ["hero"] as never, []);
    expect(un.maxMicro).toBeGreaterThanOrEqual(3 * un.repriseMicro! - 2);
  });
  it("le site sur mesure comptait déjà ses reprises de textes et de photos dans son prix : il ne change pas", () => {
    const src = fs.readFileSync("src/lib/syna-agent/custom-theme/site-job.ts", "utf8");
    expect(src).toContain("COPY_FIXES_TYPICAL * SECTION_TEXT_TYPICAL_MICRO");
    expect(src).toContain("PHOTO_REVIEW_TYPICAL_MICRO + PHOTO_FIX_TYPICAL_MICRO");
  });
});

describe("chaque reprise de qualité part sur le budget du client ; une panne technique reste au Studio", async () => {
  const { chargeDuStudio } = await import("@/lib/ai/trace");
  it("le métier réécrit, la réponse à un avis réécrite : jamais à la charge du Studio", async () => {
    const G = await import("@/lib/syna-agent/logo-graphistes");
    const vu: boolean[] = [];
    const ai: any = { metier: async (_d: string, tour: number) => { vu.push(chargeDuStudio()); return tour === 1 ? { metier: "", court: "", piste: "savoir-faire" } : { metier: "une savonnerie artisanale qui vend en ligne des savons solides", court: "la savonnerie artisanale", piste: "savoir-faire" }; } };
    await G.ecrireLeMetier(ai, { nom: "Écume", activite: "savonnerie", kind: "produits" });
    expect(vu).toEqual([false, false]);
    const F = await import("@/lib/suivi/fiche-google");
    const { account, project } = await import("./conversation209-fixtures");
    const u = await account(), pid = project(u) as string;
    const charges: boolean[] = [];
    F.ficheGoogleDeps.ecrire = async () => { charges.push(chargeDuStudio()); return { reponse: charges.length === 1 ? "Merci beaucoup, à bientôt ! Contactez-nous au 06 12 34 56 78. Lucie" : "Merci Paul pour votre mot sur la mousse douce de nos savons, cela nous touche. Lucie" }; };
    try { await F.reponseAvis({ id: pid, userId: u.id, name: "Écume" }, { auteur: "Paul", texte: "La mousse douce de vos savons est parfaite.", note: 5 }, "Lucie"); } catch { /* la relecture du code peut refuser : seul compte qui paie */ }
    finally { F.ficheGoogleDeps.ecrire = undefined; }
    expect(charges.length).toBe(2);
    expect(charges).toEqual([false, false]);
  });
  it("plus aucune reprise de qualité ne passe par la charge du Studio dans le code ; seules les anciennes tâches « 0 % » et les essais du propriétaire la gardent", () => {
    for (const f of ["src/lib/syna-agent/custom-theme/brand.ts", "src/lib/social-v2/ai-post.ts", "src/lib/suivi/fiche-google.ts", "src/lib/syna-agent/brand-images.ts", "src/lib/syna-agent/esquisses.ts", "src/lib/syna-agent/logo-finalisation.ts", "src/lib/syna-agent/planche-de-marque.ts", "src/lib/syna-agent/planche-en-vrai.ts", "src/lib/syna-agent/logo-graphistes.ts", "src/lib/syna-agent/planche-de-marque-tache.ts"])
      expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/aLaChargeDuStudio\(/);
    const loop = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(loop).not.toContain("aLaChargeDuStudio(() => reason(");
    expect(loop).toContain("out: await reason(user, r, jobId, step, deps, reviewNote(draft, review.issues))");
    // Les anciennes tâches dont la carte disait « 0 % » (le worker les exécute selon leur charge) ; la reprise d'un essai du
    // propriétaire (scripts) ; les pannes techniques (callTry > 0, dépôt abandonné).
    expect(fs.readFileSync("worker/index.ts", "utf8")).toContain("selonLaCharge(ctx.payload, () => handlers[job.type](ctx))");
    expect(fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8").match(/aLaChargeDuStudio\(/g)).toHaveLength(1);
    expect(fs.readFileSync("src/lib/ai/llm.ts", "utf8")).toContain("const reprisDuStudio = callTry > 0 || chargeDuStudio();");
    // Aucune nouvelle tâche n'est plus lancée « à la charge du Studio ».
    for (const f of ["src/lib/syna-agent/tools/identity.ts", "src/lib/syna-agent/tools/logo.ts"]) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/studio: true|studioKeys:/);
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).not.toContain("À ma charge : 0 % de ton budget, rien n'est compté pour toi.");
  });
});

describe("son budget du mois ne suffit plus en route : la tâche s'arrête proprement et SINA lui demande", async () => {
  const billing = await import("@/lib/billing");
  const { id, json, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { withTrace, BudgetDuMoisAtteintEnRoute, DepassementDeLAnnonce, arreteeParLAnnonce, depensesDeLaTache } = await import("@/lib/ai/trace");
  const { attendreLAccordDeLaTache, phraseDuDepassement, previewDeLaSuite } = await import("@/lib/syna-agent/depense-annoncee");
  const { assertAiAllowed } = await import("@/lib/ai/access");
  const jobs = await import("@/lib/jobs");
  const { account, project } = await import("./conversation209-fixtures");
  const { budgetInsuffisant } = await import("@/lib/syna-agent/loop");
  const { accountKeyFor } = await import("@/lib/project-billing");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const meta = { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" };
  const abonne = async () => {
    const u = await account();
    billing.getSubscription(u.id);
    run("UPDATE subscriptions SET status='active', plan='vendre', billing='month' WHERE user_id=?", u.id);
    billing.alignPeriod(u.id, Date.now());
    billing.syncAllowance(u.id);
    return u;
  };
  it("une reprise refusée faute de budget, au milieu d'une tâche : l'appel ne part pas, la tâche attend son accord, ce qui est fait est gardé", async () => {
    const u = await abonne(), pid = project(u) as string;
    const job = jobs.enqueue({ userId: u.id, projectId: pid, type: "syna.brand", payload: { projectId: pid, capMicro: 5_000_000, annonceMicro: 1_000_000 } });
    run("UPDATE jobs SET status='running' WHERE id=?", job.id);
    let err: unknown;
    await withTrace({ jobId: job.id, projectId: pid, costCapMicro: 5_000_000, annonceMicro: 1_000_000 }, async () => {
      const rid = billing.reserve(u.id, 400_000, { ...meta, projectId: pid });
      billing.settle(rid, 300_000, null, "premier essai");
      // Son budget du mois est épuisé : la reprise suivante ne peut pas être réservée.
      run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0 WHERE user_id = ?", accountKeyFor(u.id, pid));
      try { billing.reserve(u.id, 400_000, { ...meta, projectId: pid }); } catch (e) { err = e; }
    });
    expect(err).toBeInstanceOf(BudgetDuMoisAtteintEnRoute);
    expect(err).toBeInstanceOf(DepassementDeLAnnonce); // le même arrêt que la dépense annoncée, une seule façon de faire
    expect((err as Error).message).not.toMatch(/€|vous|votre|moteur local/);
    expect(depensesDeLaTache(job.id).client).toBe(300_000);
    expect(arreteeParLAnnonce(job.id)).toBeTruthy();
    // Le worker : la tâche est mise en attente de son accord, avec la phrase de SINA.
    expect(await fr(() => attendreLAccordDeLaTache(job.id))).toBe(true);
    const j = jobs.getJob(job.id)!;
    expect(j.status).toBe("paused");
    expect(jobs.attenteDAccordDe(j)).toMatchObject({ depenseMicro: 300_000, cause: "budget" });
    expect(j.message).toMatch(/^Pour ce travail, j'ai déjà utilisé .* ; ton budget IA du mois ne suffit plus pour l'étape suivante, alors je me suis arrêtée avant de la lancer ; ce qui est fait est gardé, et je continue dès que ton budget le permet .* : tu veux que je continue \?$/);
    expect(j.message).not.toMatch(/€|vous|au plus|plafond/);
    // Oui : elle reprend là où elle s'est arrêtée.
    expect(jobs.leverLAttenteDAccord(job.id)).toBe(true);
    expect(json<any>(jobs.getJob(job.id)!.payload, {}).attenteAccord).toBeUndefined();
  });
  it("le premier appel d'une tâche, sans rien de fait : l'erreur du budget comme avant (rien n'est mis en attente)", async () => {
    const u = await abonne(), pid = project(u) as string, jobId = `job-${id()}`;
    run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0 WHERE user_id = ?", accountKeyFor(u.id, pid));
    let err: unknown;
    await withTrace({ jobId, projectId: pid, costCapMicro: 5_000_000 }, async () => { try { billing.reserve(u.id, 400_000, { ...meta, projectId: pid }); } catch (e) { err = e; } });
    expect(err).toBeInstanceOf(billing.UnsentBudgetError);
    expect(arreteeParLAnnonce(jobId)).toBeNull();
  });
  it("le contrôle d'accès, au milieu d'une tâche commencée : le même arrêt", async () => {
    const u = await abonne(), pid = project(u) as string, jobId = `job-${id()}`;
    let err: unknown;
    await withTrace({ jobId, projectId: pid, costCapMicro: 5_000_000 }, async () => {
      billing.settle(billing.reserve(u.id, 200_000, { ...meta, projectId: pid }), 200_000, null, "premier");
      run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0, reserved = 0, reserved_topup = 0 WHERE user_id = ?", accountKeyFor(u.id, pid));
      try { assertAiAllowed(u.id, pid); } catch (e) { err = e; }
    });
    expect(err).toBeInstanceOf(BudgetDuMoisAtteintEnRoute);
  });
  it("la phrase et la carte : tutoyées, sans montant ni pire cas ; la carte du « je continue ? » dit la même chose", async () => {
    const u = await abonne();
    const p = await fr(() => phraseDuDepassement(u.id, null, { depenseMicro: 300_000, annonceMicro: 1_000_000, cause: "budget" }));
    expect(p).toMatch(/ton budget IA du mois ne suffit plus/);
    expect(p).not.toMatch(/€|vous|au plus|plafond|je t'avais annoncé/);
    const sans = await fr(() => phraseDuDepassement(u.id, null, { depenseMicro: 300_000, annonceMicro: 1_000_000 }));
    expect(sans).toMatch(/je t'avais annoncé/);
    expect(await fr(() => previewDeLaSuite("budget"))).toMatch(/dès que ton budget IA du mois le permet/);
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toContain("preview: previewDeLaSuite(a.cause)");
  });
  it("la carte n'exige plus d'avoir tout le plafond (toutes les reprises) : le double du coût probable suffit", async () => {
    const u = await abonne();
    run("UPDATE wallets SET monthly_allowance = 10000000, monthly_used = 7000000, topup_balance = 0, reserved = 0, reserved_topup = 0 WHERE user_id = ?", u.id);
    // Il reste 3 € : un travail à 1 € probable et 5 € au plafond part ; à 2 € probable, non.
    expect(await fr(() => budgetInsuffisant(u.id, null, 5_000_000, 1_000_000))).toBeNull();
    expect(await fr(() => budgetInsuffisant(u.id, null, 5_000_000, 2_000_000))).toMatch(/^Pas lancé, rien n'est payé/);
    expect(await fr(() => budgetInsuffisant(u.id, null, 2_500_000))).toBeNull();
    expect(await fr(() => budgetInsuffisant(u.id, null, 3_500_000))).toMatch(/^Pas lancé/);
  });
});
