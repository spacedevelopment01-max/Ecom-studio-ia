/**
 * LE PREMIER APPEL NORMAL PART TOUJOURS (29 novembre 2026, après le plan des publications de Havane refusé deux fois avant
 * tout appel). Règle : un plafond d'appel laisse toujours partir l'appel normal ; il se calcule par la formule de llmJson
 * sur la vraie demande, jamais d'une valeur fixe. Ce test, sans aucun appel, mesure le premier appel de chaque étape où un
 * plafond d'appel ou de tâche s'applique, avec la fiche de Havane portée à la taille maximale que la consigne de la
 * stratégie permet (angles-v2/communication.ts) : le plan des publications (stratège, juge, reprise, seconde lecture), les
 * publicités (rédaction), le site (concepteur, juge de l'originalité, second regard, rédaction des sections, direction
 * photo). Chaque appel est calculé par la formule de la réservation (même route, même demande, même schéma, même mémoire :
 * d'une heure en différé, au double du prix d'entrée), au comptage du raté (un jeton pour deux signes) ; il échoue si cet
 * appel ne tient pas sous son plafond d'appel ET sous celui de sa tâche. Les chiffres vont dans
 * docs/studio/plafonds-des-premiers-appels.json.
 */
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { chargerHavane, compteurPrudent, long, rejouerLePlan } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

describe("le premier appel normal de chaque étape part sous son plafond d'appel et sous celui de sa tâche (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const T = await import("@/lib/syna-agent/custom-theme/tools");
  const B = await import("@/lib/syna-agent/custom-theme/brand");
  const X = await import("@/lib/syna-agent/custom-theme/site-job");
  const K = await import("@/lib/syna-agent/custom-theme/knowledge");
  const DS = await import("@/lib/syna-agent/custom-theme/design");
  const { OriginalitySchema } = await import("@/lib/syna-agent/custom-theme/originality");
  const { SecondRegardSchema } = await import("@/lib/syna-agent/custom-theme/second-regard");
  const ADS = await import("@/lib/ads-v2/engine");
  const AE = await import("@/lib/ads-v2/estimate");
  const { loadProject } = await import("@/lib/projects");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { id } = await import("@/lib/db");
  const fr = <R,>(fn: () => Promise<R>) => runWithLang({ ui: "fr", content: "fr" } as never, fn);
  const eur = (m: number | null) => (m == null ? null : Math.round(m / 10) / 100_000);
  const lignes: Record<string, unknown>[] = [];
  const noter = (etape: string, x: { max: number; plafondAppel: number | null; plafondTache: number; ancienPlafondAppel?: number | null; borne?: number; signes?: number; jetons?: number; memoire?: number }) => {
    lignes.push({ etape, coutMaxCalcule: eur(x.max), plafondDAppel: eur(x.plafondAppel), plafondDeTache: eur(x.plafondTache), ...(x.ancienPlafondAppel !== undefined ? { ancienPlafondDAppel: eur(x.ancienPlafondAppel) } : {}), ...(x.borne != null ? { borneAuPlus: eur(x.borne) } : {}), signes: x.signes, jetons: x.jetons, prixDEntreeMultiplie: x.memoire });
    expect(x.max, `${etape} : sous son plafond d'appel`).toBeLessThanOrEqual(x.plafondAppel ?? Infinity);
    expect(x.max, `${etape} : sous le plafond de sa tâche`).toBeLessThanOrEqual(x.plafondTache);
  };
  /** Une étape lancée pour de vrai jusqu'à son premier appel, mesuré puis arrêté (rien n'est réservé ni envoyé). */
  async function premierAppel(fn: () => Promise<unknown>): Promise<import("@/lib/ai/llm").AppelMesure> {
    let premier: import("@/lib/ai/llm").AppelMesure | null = null;
    llm.mesureDesAppels.compter = compteurPrudent;
    llm.mesureDesAppels.repondre = (m) => { premier ??= m; throw new Error("ARRET_DE_MESURE"); };
    try { await fn().catch(() => null); } finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; }
    expect(premier, "l'étape n'a fait aucun appel").not.toBeNull();
    return premier!;
  }

  it("toutes les étapes, fiche de taille maximale", async () => {
    // ---------------------------------------------------------------- le plan des publications (la tâche entière)
    for (const [comptage, compter] of [["un jeton pour deux signes", compteurPrudent], ["un jeton par octet", llm.jetonsAuPlus]] as const) {
      const { appels, erreur, payload } = await rejouerLePlan({ enrichir: true, compter });
      expect(erreur).toBeNull();
      expect(appels.map((a) => a.promptKey)).toEqual(["syna-posts-plan-1", "syna-posts-judge-1", "syna-posts-fix-1", "syna-posts-judge-1"]);
      const anciens = [PP.postsPlanCallCapMicro(), PP.postsJudgeCallCapMicro(), PP.postsPlanCallCapMicro(), PP.postsJudgeCallCapMicro()];
      const noms = ["la stratège", "le juge", "la reprise", "la seconde lecture"];
      appels.forEach((a, i) => {
        expect(a.refus, noms[i]).toBeNull();
        noter(`publications — ${noms[i]} (${comptage})`, { max: a.detail.totalMicro, plafondAppel: a.plafondDeLAppel, plafondTache: payload.capMicro, ancienPlafondAppel: anciens[i], signes: a.detail.signes, jetons: a.detail.jetonsComptes, memoire: a.detail.multiplicateurDEntree });
      });
    }

    const t = await chargerHavane({ enrichir: true });
    const p = loadProject(t.pid);

    // ---------------------------------------------------------------- les publicités (la rédaction, premier appel de texte)
    const e = AE.campaignEstimate(p, { count: 3 });
    const pub = await premierAppel(() => fr(() => tr.withTrace({ projectId: t.pid, costCapMicro: e.capMicro, annonceMicro: e.estimateMicro }, () => ADS.runAdEngineV2(null, t.pid, { count: 3, maxCostEur: e.capMicro / 1e6 }))));
    expect(pub.promptKey).toBe("ads-v2-copy");
    expect(pub.refus).toBeNull();
    noter("publicités — la rédaction", { max: pub.detail.totalMicro, plafondAppel: pub.plafondDeLAppel, plafondTache: e.capMicro, signes: pub.detail.signes, jetons: pub.detail.jetonsComptes, memoire: pub.detail.multiplicateurDEntree });

    // ---------------------------------------------------------------- le site : le concepteur (premier appel de la tâche, en différé)
    const q = X.siteQuote({ business: "products", products: 3 });
    const jobId = id();
    const ctx: any = { user: t.user, conversationId: t.cid, runId: `run-${jobId}`, projectId: t.pid, attachment: () => null };
    const conception = await premierAppel(() => fr(() => tr.withTrace({ jobId, projectId: t.pid, costCapMicro: q.maxMicro, annonceMicro: q.probableMicro }, () => llm.enDiffere(() => T.runDesign(ctx, { jobId } as never, { kind: "full" })))));
    expect(conception.promptKey).toBe("syna-custom-design-3");
    expect(conception.refus).toBeNull();
    noter("site — le concepteur", { max: conception.detail.totalMicro, plafondAppel: conception.plafondDeLAppel, plafondTache: q.maxMicro, ancienPlafondAppel: DS.DESIGN_CAP_MICRO * DS.DESIGN_CALLS_MAX + T.designKnowledge(false).max, signes: conception.detail.signes, jetons: conception.detail.jetonsComptes, memoire: conception.detail.multiplicateurDEntree });

    // ---------------------------------------------------------------- le site : les deux relecteurs, à leur demande la plus longue
    // La demande la plus longue que le devis prévoit pour chacun (SECOND_REGARD_PROMPT_TOKENS, ORIGINALITY_PROMPT_TOKENS, à
    // trois signes par jeton comme le Studio les compte), avec la vraie consigne et les vrais cahiers.
    const qui = { userId: t.user.id, projectId: t.pid, jobId, usageKey: `${jobId}:mesure` };
    const avis = [
      { etape: "site — le juge de l'originalité", call: T.appelDuJugeDeLOriginalite({ ...qui, prompt: long("Le dossier, les références et les deux pages à juger.", T.ORIGINALITY_PROMPT_TOKENS * 3) }), schema: OriginalitySchema, ancien: T.originalityCapMicro() + K.knowledgeCapMicro("juge", "quality_control", 1) },
      { etape: "site — le second regard", call: T.appelDuSecondRegard({ ...qui, prompt: long("Le dossier, les preuves et toutes les sections des pages importantes.", T.SECOND_REGARD_PROMPT_TOKENS * 3) }), schema: SecondRegardSchema, ancien: T.secondRegardCapMicro() + K.knowledgeCapMicro("secondRegard", "quality_control", 1) },
    ];
    for (const a of avis) {
      const reel = await fr(() => tr.withTrace({ jobId, projectId: t.pid }, () => llm.enDiffere(() => llm.plafondDuPremierAppel(a.call, a.schema, {}, compteurPrudent))));
      const plafond = await fr(() => tr.withTrace({ jobId, projectId: t.pid }, () => llm.enDiffere(() => T.plafondDeLAvis(a.call, a.schema))));
      noter(a.etape, { max: reel.totalMicro, plafondAppel: plafond, plafondTache: q.maxMicro, ancienPlafondAppel: a.ancien, signes: reel.signes, jetons: reel.jetonsComptes, memoire: reel.multiplicateurDEntree });
    }

    // ---------------------------------------------------------------- le site : la rédaction d'une page et la direction photo
    // Plafond de la tâche seulement (le devis du site) : une page de dix sections, avec le dossier et le plan ; une section
    // avec son dossier et son code (12 000 signes au plus).
    const ecrits = [
      { etape: "site — la rédaction d'une page (dix sections)", call: B.appelDesTextesDUnePage({ ...qui, context: long("Le dossier de la marque et le plan du site.", 30_000), prompt: long("Les dix sections de la page, chacune avec sa demande.", 30_000), sections: 10 }), schema: B.PageWriteSchema },
      { etape: "site — la direction photo d'une section", call: B.appelDeLaDirectionPhoto({ ...qui, prompt: long("Le dossier, la section et son code actuel.", 30_000) }), schema: B.PhotoBriefSchema },
    ];
    for (const a of ecrits) {
      const reel = await fr(() => tr.withTrace({ jobId, projectId: t.pid }, () => llm.enDiffere(() => llm.plafondDuPremierAppel(a.call, a.schema, { strict: true }, compteurPrudent))));
      noter(a.etape, { max: reel.totalMicro, plafondAppel: null, plafondTache: q.maxMicro, signes: reel.signes, jetons: reel.jetonsComptes, memoire: reel.multiplicateurDEntree });
    }

    fs.writeFileSync("docs/studio/plafonds-des-premiers-appels.json", `${JSON.stringify({
      note: "Mesuré sans appel par tests/plafonds-des-premiers-appels.test.ts (29 novembre 2026), fiche de Havane portée à la taille maximale. Euros. coutMaxCalcule : la formule de la réservation de llmJson au comptage du raté (un jeton pour deux signes, ou un jeton par octet quand c'est dit). plafondDAppel : celui que le code applique maintenant (le coût maximal de la vraie demande, entrée comptée au plus). ancienPlafondDAppel : le plafond fixe d'avant.",
      devisDesPublications: { probable: eur(PP.postsPlanTypicalMicro()), maximum: eur(PP.postsPlanMaxMicro()), arretAuDouble: eur(2 * PP.postsPlanTypicalMicro()) },
      appels: lignes,
    }, null, 1)}\n`);
  }, 180_000);
});
