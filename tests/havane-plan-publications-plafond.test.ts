/**
 * LE RATÉ RÉEL DU PLAN DES PUBLICATIONS (29 novembre 2026, essai des publications sur la base Havane, angle
 * « L'appartenance » choisi) : posts.plan partait, puis échouait deux fois de suite AVANT tout appel, « plafond de dépense
 * atteint … C'est le plafond de CETTE création ». Le premier appel (la stratège) était refusé par son plafond fixe
 * (0,4123 €) : sa vraie demande coûtait plus au pire, par la formule de la réservation (mémoire d'une heure en différé, au
 * double du prix d'entrée ; schéma imposé compté en entrée ; savoir compté au vrai nombre de jetons).
 *
 * Rejoué ici sans aucun appel, sur la vraie fiche de Havane et ses vrais réglages (tarifs, modèles) : chaque appel du plan
 * est mesuré par la formule de llmJson, avec l'entrée comptée au plus (un jeton par octet), et sa réponse est donnée par le
 * test. Le plan, le juge, la reprise et la seconde lecture partent tous sous leur plafond d'appel et sous celui de la tâche ;
 * le devis (probable et maximum de la carte) ne change pas ; un refus s'explique terme à terme.
 */
import { describe, expect, it, vi } from "vitest";
import { HAVANE, auChangeDuJourDeLEssai, chargerHavane, compteurPrudent, rejouerLePlan as rejouer } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

describe("le plan des publications de Havane : le premier appel part sous son plafond (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const PP = await import("@/lib/syna-agent/posts-plan");

  it("les plafonds et le devis sont bien ceux relevés dans la base réelle", async () => {
    await chargerHavane();
    const r = HAVANE.reservesRelevees;
    // Relevés le 29 novembre 2026 : recalculés au change de ce jour-là (0,86). La stratège n'a pas changé ; le juge lit au niveau
    // élevé depuis le 23 décembre 2026, et ses cahiers se comptent au prix de son modèle : son plafond et le coût probable montent.
    await auChangeDuJourDeLEssai(() => {
      expect(PP.postsPlanCallCapMicro()).toBe(r.postsPlanCallCapMicro);
      expect(PP.postsJudgeCallCapMicro()).toBeGreaterThan(r.postsJudgeCallCapMicro + 100_000);
      expect(PP.postsPlanMaxMicro()).toBe(2 * (PP.postsPlanCallCapMicro() + PP.postsJudgeCallCapMicro()));
      expect(PP.postsPlanTypicalMicro()).toBeGreaterThan(r.postsPlanTypicalMicro + 43_000);
      expect(PP.postsPlanTypicalMicro()).toBeLessThan(r.postsPlanTypicalMicro + 100_000);
    });
    expect(HAVANE.tachesDuPlan[0].payload).toMatchObject({ capMicro: r.postsPlanMaxMicro, annonceMicro: r.postsPlanTypicalMicro });
    expect(HAVANE.tachesDuPlan.map((x: any) => x.error)).toEqual([expect.stringContaining("C'est le plafond de CETTE création"), expect.stringContaining("C'est le plafond de CETTE création")]);
  });

  it("la stratège, le juge, la reprise et la seconde lecture partent tous, même à l'entrée comptée au plus ; la demande de la stratège dépasse l'ancien plafond fixe", async () => {
    const { appels, erreur, payload } = await rejouer({ compter: llm.jetonsAuPlus });
    expect(erreur).toBeNull();
    expect(appels.map((a) => a.promptKey)).toEqual(["syna-posts-plan-1", "syna-posts-judge-1", "syna-posts-fix-1", "syna-posts-judge-1"]);
    for (const a of appels) {
      expect(a.refus, a.promptKey!).toBeNull();
      expect(a.detail.totalMicro).toBeLessThanOrEqual(a.plafondDeLAppel!);
      expect(a.plafondDeLAppel!).toBeLessThanOrEqual(payload.capMicro);
    }
    // La demande de la stratège : sans écriture en mémoire depuis le 29 novembre 2026 (jamais relue), schéma compté ; à l'entrée
    // comptée au plus, encore plus chère que l'ancien plafond fixe.
    const plan = appels[0].detail;
    expect(plan.multiplicateurDEntree).toBe(1);
    expect(plan.jetonsDuSchema).toBeGreaterThan(1000);
    expect(plan.totalMicro).toBeGreaterThan(PP.postsPlanCallCapMicro());
  });

  it("au comptage du raté (un jeton pour deux signes), un refus de la stratège s'explique terme à terme", async () => {
    const { appels } = await rejouer({ compter: compteurPrudent });
    const plan = appels[0];
    expect(plan.refus).toBeNull();
    // Le même appel, sous un plafond juste en dessous de son coût maximal : refusé avant l'envoi, et le journal dit pourquoi
    // (le 29 novembre 2026, avec la mémoire d'une heure, l'ancien plafond fixe le refusait ainsi).
    const refuse = plan.detail.totalMicro - 1, e = new tr.CostCapReached(0, plan.detail.totalMicro, refuse);
    const journal = llm.journalDuRefus("syna-posts-plan-1", plan.detail, e);
    for (const mot of [`coût maximal ${plan.detail.totalMicro}`, `comptés ${plan.detail.jetonsComptes}`, `schéma ${plan.detail.jetonsDuSchema}`, `${plan.detail.signes} signes`, "× 1 ×", `sortie ${plan.detail.jetonsDeSortie}`, `plafond qui refuse ${refuse}`]) expect(journal).toContain(mot);
    expect(journal).not.toContain(llm.routeLlm({ task: "strategy", routing: { difficulty: "complex" } } as never).model);
    expect(journal).not.toContain("cle-de-test");
  });

  it("la fiche portée à sa taille maximale : le premier appel part encore, sous le plafond de la tâche", async () => {
    const { appels, erreur, payload } = await rejouer({ enrichir: true, compter: llm.jetonsAuPlus });
    expect(erreur).toBeNull();
    for (const a of appels) { expect(a.refus, a.promptKey!).toBeNull(); expect(a.detail.totalMicro).toBeLessThanOrEqual(Math.min(a.plafondDeLAppel!, payload.capMicro)); }
  });

  it("la même marque sans angle marketing (son choix) : le plan part aussi, sous ses plafonds", async () => {
    const { appels, erreur, payload } = await rejouer({ sansAngle: true, compter: compteurPrudent });
    expect(erreur).toBeNull();
    expect(appels[0].promptKey).toBe("syna-posts-plan-1");
    for (const a of appels) { expect(a.refus, a.promptKey!).toBeNull(); expect(a.detail.totalMicro).toBeLessThanOrEqual(Math.min(a.plafondDeLAppel!, payload.capMicro)); }
  });
});
