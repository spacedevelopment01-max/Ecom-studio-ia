/**
 * LES PLAFONDS DE LA COMMUNICATION AVEC LA STRATÉGIE CHOISIE (29 novembre 2026), remesurés SANS AUCUN APPEL : la fiche
 * enrichie de la stratégie (consigne, limites, affirmations confirmées) et l'angle actif joint à chaque écriture allongent
 * les demandes du site, du plan des publications et des publicités. Ce test mesure ce qui est ajouté (signes, jetons
 * estimés, coût au tarif de la route), et garde que le devis annoncé, la réserve de chaque appel et l'arrêt au double
 * (depense-annoncee.ts) tiennent toujours : aucune marge ne passe sous zéro. Il écrit les chiffres dans
 * docs/studio/angles-v2-plafonds-communication.json.
 *
 * Le client est inventé (des tasses en grès, une boutique ; puis la même marque en entreprise de services).
 *
 * Limite de cette mesure (29 novembre 2026, plan des publications de Havane refusé avant tout appel) : elle compte
 * l'entrée à trois signes par jeton, au prix d'écriture en mémoire de cinq minutes (× 1,25), sans le schéma de sortie, et
 * sur une demande sans les modèles du secteur ni la direction de la planche ; le juge du plan n'y est pas mesuré. Or le plan
 * part en différé (mémoire d'une heure, × 2) et le vrai comptage est plus haut. La mesure qui fait foi pour les plafonds
 * d'appel est tests/plafonds-des-premiers-appels.test.ts (la formule de llmJson, sur la vraie demande).
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { series } from "./sina-routes-fixtures";
import type { StrategieV2 } from "@/lib/syna-agent/angles-v2/dossier";

process.env.STUDIO_SYNA_AGENT = "1";

describe("plafonds de la communication avec la stratégie choisie (sans appel)", async () => {
  const { one, run } = await import("@/lib/db");
  const { setJsonSetting } = await import("@/lib/settings");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { activeStrategy, strategyContextFor } = await import("@/lib/marketing-strategy");
  const { loadProject } = await import("@/lib/projects");
  const { routeLlm, callCostBoundMicro, estimateCallMicro, withSelectedStrategy } = await import("@/lib/ai/llm");
  const { account } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const C = await import("@/lib/syna-agent/angles-v2/chaine");
  const DO = await import("@/lib/syna-agent/angles-v2/dossier");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const CO = await import("@/lib/syna-agent/angles-v2/communication");
  const B = await import("@/lib/syna-agent/custom-theme/brand");
  const T = await import("@/lib/syna-agent/custom-theme/tools");
  const X = await import("@/lib/syna-agent/custom-theme/site-job");
  const SR = await import("@/lib/syna-agent/custom-theme/second-regard");
  const DS = await import("@/lib/syna-agent/custom-theme/design");
  const OR = await import("@/lib/syna-agent/custom-theme/originality");
  const LK = await import("@/lib/syna-agent/custom-theme/looks");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const PK = await import("@/lib/syna-agent/posts-knowledge");
  const AE = await import("@/lib/ads-v2/estimate");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const tool = (name: string) => getTool(name)!;
  const ctxFor = (ctx: any) => { ctx.projectId = one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id ?? null; return ctx; };
  const call = async (name: string, ctx: any, args: unknown) => fr(() => tool(name).run(ctxFor(ctx), tool(name).args.parse(args)));
  setJsonSetting("sina.angles.v2", true);

  // Une stratégie longue (au plus long de ce que la consigne garde) et une étude aux douze affirmations confirmées.
  const long = (base: string, n: number) => `${base} ${"Une phrase de plus, comme le créatif en écrit. ".repeat(Math.ceil(n / 47))}`.slice(0, n);
  const strategie = (i: 1 | 2 | 3): StrategieV2 => ({
    id: `strategie-${i}`, titre: long(`Stratégie ${i} — la tasse du matin`, 160), clientele: long("Les personnes pour qui le premier café est le seul moment calme.", 400),
    psychologie: long("Elles veulent un geste à elles.", 400), pourquoi: long("Une tasse tournée à la main se reconnaît.", 400), emotion: long("Le calme d'avant le bruit.", 240),
    positionnement: long("La marque du premier geste de la journée.", 300), signature: long("Le matin commence ici", 158) + ".", accroche: long("Le café a meilleur goût dans celle-là", 198) + ".",
    campagne: long("Une série d'affiches : une tasse fumante sur un rebord de fenêtre, à l'aube.", 500),
    conditions: [long("Une vraie photo de la tasse fumante avant de publier.", 300), long("Montrer l'atelier seulement avec ses photos.", 300), long("Annoncer la scène jouée.", 300)],
    controles: Object.values(VS.REGLES).map((r) => ({ regle: r, ok: true, detail: "", parLeCode: false })),
  });
  const PAGE = "https://etude.example/arts-de-la-table";

  async function client(business: "products" | "services") {
    const user = await account();
    const cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `run-${Date.now()}-${Math.random()}`, projectId: null, attachment: () => null };
    await call("start.answer", ctx, { answers: [{ field: "business", value: "products" }, { field: "offer", value: "Des tasses en grès tournées à la main dans mon atelier, émaillées une par une." }] });
    await call("start.answer", ctx, { answers: [
      { field: "existing", value: "Rien, je pars de zéro." }, { field: "audience", value: "Des femmes et des hommes qui aiment les beaux objets du quotidien." }, { field: "image", value: "Simple, chaleureux." },
      { field: "setup", value: "5 produits" }, { field: "market", value: "En ligne, France." }, { field: "price", value: "32 € la tasse" }, { field: "difference", value: "Chaque tasse est tournée à la main." },
      { field: "taste", status: "none" }, { field: "photos", value: "Pas de photos pour l'instant." }, { field: "language", value: "Français seulement" }, { field: "contact", status: "later" }, { field: "platform", value: "shopify" },
    ] });
    expect((await (await import("./faits-fixtures")).avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}))).ok).toBe(true);
    const strategies = [strategie(1), strategie(2), strategie(3)], list = strategies.map(C.angleDeLaStrategie);
    J.updateJourney(cid, (x) => {
      x.identities = { list: series(3), issues: [], comparison: "", at: Date.now(), round: 1 } as never;
      x.identityChoice = { key: "A", mix: {}, at: Date.now() };
      for (const n of [1, 2, 3]) J.setStep(x, n, "done");
      x.anglesExpliques = { at: Date.now() };
      x.angles = { methode: "v2", list, shown: list.map((a) => ({ id: a.id })), recommendedId: null, recommendation: "", sourceCount: 12, at: Date.now(), round: 1 } as never;
      J.setStep(x, 4, "review");
    });
    const pid = one<any>("SELECT project_id FROM agent_conversations WHERE id=?", cid).project_id as string;
    if (business === "services") run("UPDATE projects SET business_type='services' WHERE id=?", pid);
    DO.ecrireDossier(pid, (d) => {
      d.verification = { lignes: Array.from({ length: 20 }, (_, k) => ({ affirmation: long(`${40 + k} % des acheteurs d'arts de la table citent un critère numéro ${k}`, 220), url: PAGE, verdict: "confirme" as const, portee: "mars 2025, 2 000 Français, France", note: "", parLeCode: false })), at: Date.now() };
      d.tours = [{ round: 1, texte: "…", reponseId: "r", strategies, issues: [], at: Date.now() }];
    });
    expect((await call("angles.choose", ctx, { angleId: "strategie-1" })).ok).toBe(true);
    return { pid, cid, user };
  }

  /** Un appel : ce que les signes ajoutés coûtent au tarif de sa route (probable : jetons lus ; réserve : la borne de l'appel). */
  const prix = (task: "strategy" | "quality_control" | "ad_creative", routing: any, ajoutSignes: number, sortie: number) => {
    const r = routeLlm({ task, routing });
    const jetons = Math.ceil(ajoutSignes / 3); // la convention prudente du Studio (avisCapMicro : signes / 3)
    const base = 20_000;
    const reserve = callCostBoundMicro(r.provider, r.model, base + jetons, sortie, r.effort ?? null)! - callCostBoundMicro(r.provider, r.model, base, sortie, r.effort ?? null)!;
    const probable = estimateCallMicro(r.provider, r.model, jetons, 0)!;
    return { route: `${r.provider}`, jetons, probable, reserve };
  };
  const eur = (m: number) => Math.round(m / 10) / 100_000; // micro-euros → euros, 4 décimales

  it("le site, le plan des publications et les publicités : ce qui est ajouté, et les marges sous les plafonds et sous l'arrêt au double", async () => {
    const out: Record<string, unknown> = {};
    for (const business of ["products", "services"] as const) {
      const t = await client(business);
      const p = loadProject(t.pid), j = J.journeyOf(t.cid);
      const active = activeStrategy(t.pid)!;
      // L'angle actif joint à chaque écriture : avant (les conditions seules, aucune preuve ; aucun pour un service), après.
      const avantContexte = business === "services" ? "" : strategyContextFor({ ...active, angle: { ...active.angle, limits: strategie(1).conditions, sources: [] } });
      const apresContexte = withSelectedStrategy({ task: "strategy", userId: t.user.id, projectId: t.pid, prompt: "x" } as never).context ?? "";
      expect(apresContexte).toContain(CO.LIMITES_DE_LA_METHODE[1]);
      // La fiche (brandBrief) : avant (les lignes de l'angle d'avant), après (la consigne de la stratégie).
      const avantFiche = await fr(() => B.brandBrief(p, { ...j, angles: { ...j.angles!, methode: undefined } } as never));
      const apresFiche = await fr(() => B.brandBrief(p, j));
      const consigne = CO.consigneDeLaStrategie(CO.communicationDuProjet(t.pid, j)!);
      expect(consigne.length).toBeLessThanOrEqual(CO.CONSIGNE_MAX_SIGNES);
      // Le second regard garde sa fenêtre d'avant : la consigne n'y prend pas la place des faits.
      const regard = CO.dossierSansLaConsigne(apresFiche, t.pid, j);
      expect(regard).not.toContain("STRATÉGIE MARKETING CHOISIE");
      const ajoutFiche = Math.max(0, apresFiche.length - avantFiche.length), ajoutContexte = apresContexte.length - avantContexte.length;
      const ajoutRegard = Math.max(0, Math.min(6000, regard.length) - Math.min(6000, avantFiche.length)) + ajoutContexte + 300;

      // ---------------------------------------------------------------- le site
      T.customPhotoDeps.unit = () => 150_000;
      try {
        const q = X.siteQuote({ business, products: 5 }), g = X.siteSizeGuess({ business, products: 5 });
        const ecriture = { difficulty: "complex", prefer: B.siteCopyModel() };
        const parAppel = {
          conception: prix("strategy", { difficulty: "complex" }, ajoutFiche + ajoutContexte, 64_000),
          plan: prix("strategy", ecriture, ajoutFiche + ajoutContexte, B.SITE_PLAN_OUTPUT_TOKENS),
          section: prix("strategy", ecriture, ajoutFiche + ajoutContexte, 14_000),
          relecture: prix("quality_control", { difficulty: "complex" }, ajoutFiche + ajoutContexte, 8_000),
          photos: prix("strategy", ecriture, ajoutFiche + ajoutContexte, 6_000),
          secondRegard: prix("quality_control", { difficulty: "complex" }, ajoutRegard, 8_000),
          originalite: prix("quality_control", { difficulty: "complex" }, ajoutFiche + ajoutContexte, 8_000),
        };
        const appelsMax = { conception: DS.DESIGN_CALLS_MAX, plan: 1, section: g.sections + B.MAX_COPY_FIXES + B.MAX_PHOTO_FIXES, relecture: 1 + LK.LOOK_PAGES_MAX, photos: 1, secondRegard: SR.SECOND_REGARD_CALLS_MAX, originalite: OR.ORIGINALITY_CALLS_MAX };
        const appelsUsuels = { conception: 2, plan: 1, section: g.sectionsUsual + T.COPY_FIXES_TYPICAL, relecture: 1 + LK.LOOK_PAGES_MAX, photos: 1, secondRegard: 1, originalite: 1 };
        const somme = (k: "probable" | "reserve", n: Record<string, number>) => Object.entries(parAppel).reduce((s, [e, v]) => s + v[k] * n[e], 0);
        const ajoutProbable = somme("probable", appelsUsuels), ajoutPire = somme("reserve", appelsMax);
        const probable = q.probableMicro!, plafond = q.maxMicro, arret = 2 * probable;
        // Chaque appel garde sa réserve : le plus haut mesuré, plus ce qui est ajouté, reste sous la part de l'appel.
        const parts = [
          { etape: "section", mesureMax: 140_000, part: B.SECTION_TEXT_CAP_MICRO, ajout: parAppel.section.reserve },
          { etape: "plan", mesureMax: T.SITE_PLAN_TYPICAL_MICRO, part: B.SITE_PLAN_CAP_MICRO, ajout: parAppel.plan.reserve },
          { etape: "relecture des textes", mesureMax: T.COPY_REVIEW_TYPICAL_MICRO, part: B.COPY_REVIEW_CAP_MICRO, ajout: parAppel.relecture.reserve },
          { etape: "relecture des photos", mesureMax: 198_000, part: B.PHOTO_REVIEW_CAP_MICRO, ajout: parAppel.relecture.reserve },
          { etape: "conception", mesureMax: DS.DESIGN_TYPICAL_MICRO, part: DS.DESIGN_CAP_MICRO, ajout: parAppel.conception.reserve },
          { etape: "second regard", mesureMax: Math.round(T.secondRegardCapMicro() / 1.15), part: T.secondRegardCapMicro(), ajout: parAppel.secondRegard.reserve },
        ].map((x) => ({ ...x, marge: x.part - x.mesureMax - x.ajout }));
        for (const x of parts) expect(x.marge, `${business} : ${x.etape}`).toBeGreaterThanOrEqual(0);
        // L'arrêt au double : le probable, plus tout l'ajouté au pire, reste sous l'arrêt ; le probable ajouté tient dans le plafond annoncé.
        expect(probable + ajoutPire).toBeLessThanOrEqual(arret);
        expect(probable + ajoutProbable).toBeLessThanOrEqual(plafond);
        out[`site-${business}`] = {
          signes: { ficheAvant: avantFiche.length, ficheApres: apresFiche.length, consigne: consigne.length, contexteAvant: avantContexte.length, contexteApres: apresContexte.length, ajoutParAppel: ajoutFiche + ajoutContexte, ajoutSecondRegard: ajoutRegard },
          jetonsAjoutesParAppel: parAppel.section.jetons,
          devis: { probable: eur(probable), plafondAnnonce: eur(plafond), arretAuDouble: eur(arret) },
          ajoute: { probable: eur(ajoutProbable), pire: eur(ajoutPire), probableApres: eur(probable + ajoutProbable), partDuProbable: Math.round((ajoutProbable / probable) * 1000) / 10 },
          margeSousLArret: eur(arret - probable - ajoutPire), margeSousLePlafond: eur(plafond - probable - ajoutProbable),
          reserves: parts.map((x) => ({ etape: x.etape, part: eur(x.part), mesureMax: eur(x.mesureMax), ajout: eur(x.ajout), marge: eur(x.marge) })),
        };
      } finally { delete T.customPhotoDeps.unit; }

      // ---------------------------------------------------------------- le plan des publications (la demande entière, mesurée)
      const angles = PP.chosenAngles(j);
      const sys = PK.postsEducated(PP.POSTS_PLAN_SYSTEM, "stratege");
      const demande = (fiche: string, contexte: string) => sys.length + PP.postsPlanPrompt(fiche, angles, [], { people: false }).length + contexte.length;
      const avant = demande(avantFiche, avantContexte), apres = demande(apresFiche, apresContexte);
      const r = routeLlm({ task: "strategy", routing: { difficulty: "complex" } });
      const borne = (signes: number) => callCostBoundMicro(r.provider, r.model, Math.ceil(signes / 3), 7000, r.effort ?? null)!;
      const partPlan = PP.postsPlanCallCapMicro(), probablePlan = PP.postsPlanTypicalMicro();
      const ajoutPlan = estimateCallMicro(r.provider, r.model, Math.ceil((apres - avant) / 3), 0)!;
      expect(borne(apres)).toBeLessThanOrEqual(partPlan);
      // Le plan, sa relecture et une reprise : le probable, plus l'ajouté au pire sur les trois appels, reste sous l'arrêt.
      expect(probablePlan + 3 * (borne(apres) - borne(avant))).toBeLessThanOrEqual(2 * probablePlan);
      out[`publications-${business}`] = {
        signes: { avant, apres }, jetons: { avant: Math.ceil(avant / 3), apres: Math.ceil(apres / 3) },
        devis: { probable: eur(probablePlan), partDeLAppel: eur(partPlan), arretAuDouble: eur(2 * probablePlan) },
        reserveDeLAppel: { avant: eur(borne(avant)), apres: eur(borne(apres)), marge: eur(partPlan - borne(apres)) },
        ajoute: { probable: eur(ajoutPlan), pireTroisAppels: eur(3 * (borne(apres) - borne(avant))) },
        margeSousLArret: eur(2 * probablePlan - probablePlan - 3 * (borne(apres) - borne(avant))),
      };

      // ---------------------------------------------------------------- les publicités (l'angle actif joint à la rédaction)
      const e = AE.campaignEstimate(p, { count: 3 });
      const pub = prix("ad_creative", { difficulty: "complex", deliverable: "ad_v2" }, ajoutContexte, 6000);
      // La rédaction (et une reprise) et la relecture lisent l'angle actif ; le devis compte 24 000 jetons pour la rédaction.
      const ajoutPub = 3 * pub.reserve;
      expect(pub.jetons).toBeLessThan(24_000 * 0.25);
      expect(e.estimateMicro + ajoutPub).toBeLessThanOrEqual(2 * e.estimateMicro);
      expect(e.estimateMicro + 3 * pub.probable).toBeLessThanOrEqual(e.capMicro);
      out[`publicites-${business}`] = {
        signes: { contexteAvant: avantContexte.length, contexteApres: apresContexte.length }, jetonsAjoutes: pub.jetons,
        devis: { probable: eur(e.estimateMicro), reserve: eur(e.capMicro), arretAuDouble: eur(2 * e.estimateMicro) },
        ajoute: { probable: eur(3 * pub.probable), pire: eur(ajoutPub) }, margeSousLArret: eur(2 * e.estimateMicro - e.estimateMicro - ajoutPub),
      };
    }
    fs.writeFileSync("docs/studio/angles-v2-plafonds-communication.json", `${JSON.stringify(out, null, 1)}\n`);
  }, 120_000);
});
