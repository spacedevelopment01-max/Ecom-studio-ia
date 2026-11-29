/**
 * Suite de la communication autour de la stratégie choisie (29 novembre 2026), sans aucun appel :
 *  1. les publicités : aucun ordre donné au lecteur dans une accroche (règle du propriétaire). Les exemples à l'impératif
 *     sont retirés de la consigne de rédaction ; une accroche qui en donne un est refusée et réécrite (la reprise ciblée
 *     existante, puis la version locale) ; à défaut, elle n'est jamais montrée ;
 *  2. les entreprises de services : un angle choisi avec SINA est repris comme pour un client de produits, limites
 *     comprises (contexte joint aux écritures, analyse des publicités, site) ; un angle d'avant garde le socle sans angle.
 */
import { describe, expect, it } from "vitest";

describe("publicités sans ordre au lecteur, et angle de SINA repris pour les services", async () => {
  const { createUser } = await import("@/lib/auth");
  const { loadProject } = await import("@/lib/projects");
  const { runWithLang } = await import("@/lib/i18n-server");
  const MS = await import("@/lib/marketing-strategy");
  const SC = await import("@/lib/strategy-consumption");
  const { withSelectedStrategy } = await import("@/lib/ai/llm");
  const { adInsight } = await import("@/lib/ads-v2/insight");
  const { localCopy, copySystem, ctaFor } = await import("@/lib/ads-v2/copy");
  const { claimIssues, ordreDansLAccroche } = await import("@/lib/ads-v2/claims");
  const { planAngles } = await import("@/lib/ads-v2/angles");
  const { strictestText } = await import("@/lib/ads-v2/platforms");
  const { runAdEngineV2 } = await import("@/lib/ads-v2/engine");
  const { marketingStrategieOf } = await import("@/lib/syna-agent/angles");
  const { angleDeLaStrategie } = await import("@/lib/syna-agent/angles-v2/chaine");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const CO = await import("@/lib/syna-agent/angles-v2/communication");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { cleanCopies, mockAdDeps } = await import("./ads-v2-mock");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const u = await createUser(`ads-ordre-${Date.now()}@test.fr`, "motdepasse-test", "A");
  const fresh = (k: "cosmetic" | "artisan") => { const pid = seedImageFixture(u.id, k); grantProjectPlan(pid, "dominer"); return loadProject(pid); };
  const limits = strictestText(["meta_feed"]);

  // ---------------------------------------------------------------- 1. publicités

  it("la consigne de rédaction n'a plus d'exemple à l'impératif et dit la règle", () => {
    const p = fresh("cosmetic"), i = adInsight(p);
    const s = copySystem("fr", i, ["En savoir plus"], limits);
    for (const x of ["Partez léger", "Voyez grand", "Réveillez le goût"]) expect(s).not.toContain(x);
    expect(s).toContain("AUCUN ORDRE DONNÉ AU LECTEUR (règle du propriétaire)");
    expect(s).toContain("« Léger au départ. Grand à l'arrivée. »");
    for (const ex of ["Léger au départ.", "Grand à l'arrivée.", "Le goût revient."]) expect(ordreDansLAccroche(ex)).toBeNull();
  });

  it("le contrôle de l'ordre au lecteur sur les accroches : relevé, jamais sur une vraie question ni une scène", () => {
    for (const x of ["Réveillez le goût.", "Partez léger. Voyez grand.", "Découvre la main qui a tourné ta tasse.", "Commandez maintenant", "Offre-toi un matin calme."]) expect(ordreDansLAccroche(x), x).toBeTruthy();
    for (const x of ["Le goût revient.", "Envie d'un café plus calme ?", "Une tasse tournée à la main", "Le matin commence ici."]) expect(ordreDansLAccroche(x), x).toBeNull();
    const p = fresh("cosmetic"), i = adInsight(p);
    const copie = { hook: "Réveillez votre peau.", hookB: "Regardez de près.", primary: "Un sérum léger.", headline: "Sérum Éclat", description: "Sérum", cta: ctaFor(i, { type: "detail" } as never, "fr"), sub: null, visual: null };
    const issues = claimIssues([{ id: "a", copy: copie }], p, i, limits).get("a")!;
    expect(issues.filter((x) => x.field === "hook" || x.field === "hookB").map((x) => [x.code, x.field])).toEqual([["policy", "hook"], ["policy", "hookB"]]);
    expect(issues.find((x) => x.field === "hook")!.fix).toMatch(/donne un ordre au lecteur/);
  });

  it("la version locale n'écrit plus d'ordre ; une accroche à l'impératif est réécrite, et n'est jamais montrée", async () => {
    const p = fresh("cosmetic"), i = adInsight(p);
    for (const a of planAngles(i, 6).angles) {
      const c = localCopy(i, a, "fr", limits);
      expect(ordreDansLAccroche(c.hookB), `${a.type} : ${c.hookB}`).toBeNull();
      expect(c.primary).not.toMatch(/^Voyez /m);
    }
    // La rédaction écrit deux fois une accroche à l'impératif pour la première annonce : la reprise ciblée la signale,
    // puis la version locale la remplace ; aucune annonce gardée n'a d'accroche qui donne un ordre.
    const imperatif = (prompt: string) => ({ ads: cleanCopies(prompt).ads.map((a, k) => (k === 0 ? { ...a, hook: "Réveillez votre peau.", hookB: "Essayez-le ce soir." } : a)) });
    const { deps, log } = mockAdDeps({ userId: u.id, projectId: p.id, write: (pr) => imperatif(pr) });
    const r = await fr(() => runAdEngineV2(null, p.id, { count: 3, platforms: ["meta_feed"], copyOnly: true }, deps));
    expect(log.copyCalls).toHaveLength(2);
    expect(log.copyCalls[1]).toMatch(/CORRECTIONS EXIGÉES[\s\S]*donne un ordre au lecteur/);
    expect(r.concepts.length).toBeGreaterThan(0);
    for (const c of r.concepts) { expect(ordreDansLAccroche(c.copy.hook), c.copy.hook).toBeNull(); expect(ordreDansLAccroche(c.copy.hookB)).toBeNull(); }
    expect(r.concepts.every((c) => !/Réveillez|Essayez/.test(`${c.copy.hook} ${c.copy.hookB ?? ""}`))).toBe(true);
  });

  // ---------------------------------------------------------------- 2. services

  const strategie = { id: "strategie-2", titre: "Le geste juste", clientele: "Les personnes qui veulent un travail net, sans y penser.", psychologie: "Elles veulent qu'on s'en occupe.", pourquoi: "Un artisan qui montre son travail.", emotion: "Le soulagement.", positionnement: "L'artisan qui montre tout.", signature: "Le travail se voit.", accroche: "Le chantier fini, rien à reprendre.", campagne: "Des photos avant et après, prises par lui.", conditions: ["Ses vraies photos de chantier, avant toute publication."], controles: Object.values(VS.REGLES).map((r) => ({ regle: r, ok: true, detail: "", parLeCode: false })) };

  it("un angle d'avant (le socle d'une entreprise de services) garde son exclusion : rien n'est joint", () => {
    const p = fresh("artisan");
    expect(p.business).toBe("services");
    expect(MS.activeStrategy(p.id)?.angleId).toBe("generalist");
    expect(MS.defaultStrategy(p.id)).toBeNull();
    expect(MS.serviceAvecAngleDeSina(p.id)).toBe(false);
    expect(withSelectedStrategy({ task: "strategy", userId: u.id, projectId: p.id, prompt: "x" } as never).context ?? "").not.toContain("<strategie_marketing_active");
    expect(SC.withSiteStrategy(p.id, () => SC.strategySelection(p.id))).toBeNull();
  });

  it("un client de services qui a choisi son angle avec SINA : repris comme un client de produits, limites comprises", async () => {
    const p = fresh("artisan");
    const m = marketingStrategieOf(angleDeLaStrategie(strategie), strategie, "Pose de carrelage", [{ texte: "61 % des ménages comparent trois devis", url: "https://etude.example/devis", portee: "2025, France" }]);
    MS.activateSinaAngle(p.id, m, `essai-${p.id}`);
    expect(MS.defaultStrategy(p.id)?.angleId).toBe("strategie-2");
    expect(MS.serviceAvecAngleDeSina(p.id)).toBe(true);
    const ctx = withSelectedStrategy({ task: "strategy", userId: u.id, projectId: p.id, prompt: "x" } as never).context ?? "";
    expect(ctx).toContain('angle="strategie-2"');
    expect(ctx).toContain("Ses vraies photos de chantier, avant toute publication.");
    expect(ctx).toContain(CO.LIMITES_DE_LA_METHODE[1]);
    expect(ctx).toContain("61 % des ménages comparent trois devis");
    const i = await fr(() => adInsight(loadProject(p.id)));
    expect(i.marketingStrategy?.angle.limits).toEqual(expect.arrayContaining([...CO.LIMITES_DE_LA_METHODE]));
    expect(i.audience.declared).toBe("Les personnes qui veulent un travail net, sans y penser.");
    // Le site lit la même stratégie (le socle sans angle n'est plus imposé pour un angle de SINA).
    expect(SC.withSiteStrategy(p.id, () => SC.strategySelection(p.id))?.angleId).toBe("strategie-2");
    // Les écritures du projet passent toujours le contrôle de la stratégie à jour (comme pour un client de produits).
    expect(() => SC.assertStrategyInputsCurrent(p.id)).not.toThrow();
  });
});
