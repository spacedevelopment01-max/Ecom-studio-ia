/**
 * CELUI QUI JUGE EST LE PLUS FORT, AU NIVEAU ÉLEVÉ, PARTOUT (23 décembre 2026). Trouvé en relevant tous les appels : le Studio promet que chaque
 * création est relue par le modèle le plus fort, et cinq juges étaient restés au niveau faible, ou sur un modèle plus petit (la vidéo montée, le
 * plan des publications, la campagne, l'article, la photo posée sur le site). Leur prix suit. Chaque appel est mesuré, aucun n'est envoyé.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { compteurPrudent, rejouerLePlan } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));

describe("les juges du Studio", async () => {
  const llm = await import("@/lib/ai/llm");
  const { TEXT_MODEL_BY_TIER, IMAGE_REVIEW_OUTPUT_TOKENS } = await import("@/lib/orchestrator/policy");
  const { createUser } = await import("@/lib/auth");
  const { grantProjectPlan } = await import("@/lib/project-subscriptions");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { loadProject } = await import("@/lib/projects");
  const { saveAsset } = await import("@/lib/library");
  const { runForUser } = await import("@/lib/ai/access");
  const { priceFor, usdToEur } = await import("@/lib/ai/config");
  const { setSetting } = await import("@/lib/settings");
  setSetting("ai.prices.checkedAt", String(Date.now()));
  afterEach(() => { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; });
  const LE_PLUS_FORT = { modele: TEXT_MODEL_BY_TIER.strong, effort: "high" };

  async function projet() {
    const u = await createUser(`juges-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"), pid = seedImageFixture(u.id, "cosmetic");
    grantProjectPlan(pid, "dominer");
    return { u, p: loadProject(pid) };
  }
  /** Ce que l'appel enverrait : son modèle, son niveau, sa place de sortie. */
  async function mesurer(u: { id: string }, pid: string, reponse: unknown, appel: () => Promise<unknown>) {
    const vus: import("@/lib/ai/llm").AppelMesure[] = [];
    llm.mesureDesAppels.compter = compteurPrudent;
    llm.mesureDesAppels.repondre = (m) => { vus.push(m); return reponse; };
    await runForUser(u.id, appel, "normal", pid);
    expect(vus).toHaveLength(1);
    expect(vus[0]).toMatchObject(LE_PLUS_FORT);
    expect(vus[0].detail.jetonsDeSortie).toBeGreaterThanOrEqual(IMAGE_REVIEW_OUTPUT_TOKENS);
  }

  it("la campagne, l'article, la vidéo montée et la photo posée sur le site", async () => {
    const { u, p } = await projet(), qui = { userId: u.id, projectId: p.id };
    const { aiCraftReview } = await import("@/lib/engine/ad-craft"), { aiCopyReview } = await import("@/lib/ai/tasks");
    const { realVideoDeps } = await import("@/lib/video-v2/deps"), { reviewPlacement } = await import("@/lib/preparation/media-review");
    await mesurer(u, p.id, { scores: {}, strengths: [], fixes: [] }, () => aiCraftReview(qui, p, "ads", { a: 1 }));
    await mesurer(u, p.id, { scores: {}, issues: [], brief: "" }, () => aiCopyReview(qui, p, "article de blog", { title: "Un titre" }));
    const image = await sharp({ create: { width: 64, height: 96, channels: 3, background: "#875" } }).jpeg().toBuffer(), note = Object.fromEntries(["relevance", "narrative", "visual", "continuity", "product_fidelity", "brand", "realism", "motion", "editing", "audio", "sync", "subtitles", "commercial"].map((k) => [k, 9]));
    await mesurer(u, p.id, { criteria: note, issues: [], personVisible: false, fix: { target: "none", shotId: null, instruction: "" } }, () => realVideoDeps(null, p, true).reviewVideo([image, image], "La vidéo montée.", "juge:video"));
    const photo = await saveAsset({ projectId: p.id, userId: u.id, data: image, name: "photo.jpg", mime: "image/jpeg", role: "scene", origin: "generated" });
    const lu = { pertinent: true, textSupported: true, exactProduct: true, personVisible: false, externalBrand: false, watermark: false, artifact: false, heroSuitable: true, diverseFromPrior: true, reason: "Juste.", caption: "Le flacon.", alt: "Le flacon." };
    await mesurer(u, p.id, lu, () => reviewPlacement(p, { job: { id: "tache" }, step: (_k: string, f: () => Promise<unknown>) => f(), progress() {} } as never, { slots: [], editorial: [] } as never, { key: "accueil:hero", pageKey: "accueil", sectionKey: "hero", kind: "image", source: "stock" } as never, photo).catch(() => null)); // sa preuve d'appel n'existe que pour un vrai envoi
  });

  it("le plan des publications : la stratège garde son réglage, le juge lit au niveau élevé, et sa réserve de lecture suit", async () => {
    const { appels, erreur } = await rejouerLePlan({ compter: compteurPrudent });
    expect(erreur).toBeNull();
    const juges = appels.filter((a) => a.promptKey === "syna-posts-judge-1");
    expect(juges).toHaveLength(2);
    for (const j of juges) { expect(j).toMatchObject(LE_PLUS_FORT); expect(j.detail.jetonsDeSortie).toBeGreaterThanOrEqual(IMAGE_REVIEW_OUTPUT_TOKENS); }
    // Celui qui écrit n'a pas changé de modèle (validé par de vrais essais).
    expect(appels.find((a) => a.promptKey === "syna-posts-plan-1")).toMatchObject({ modele: TEXT_MODEL_BY_TIER.strong, effort: "high" });
  });

  it("les prix annoncés suivent : une image, un article et la vidéo montée comptent la relecture du plus fort", async () => {
    const { estimateMicro, strongReviewMicro, estimateTaskMicro, capMicro, rewriteProbableMicro } = await import("@/lib/ai/estimate");
    const t = priceFor("anthropic", TEXT_MODEL_BY_TIER.strong)!, prix = (i: number, o: number) => Math.round(((i * (t as { inputPerM: number }).inputPerM + o * (t as { outputPerM: number }).outputPerM) / 1e6) * usdToEur() * 1e6);
    expect(strongReviewMicro({ input: 8000, output: 3000 })).toBe(prix(8000, 3000));
    // Le plafond d'une image créée laisse passer l'image ET sa relecture au plus long : avant, la relecture pouvait être refusée après coup.
    expect(capMicro(estimateMicro("image"))).toBeGreaterThan(prix(12_000, IMAGE_REVIEW_OUTPUT_TOKENS));
    expect(estimateMicro("blog")).toBeGreaterThanOrEqual(estimateTaskMicro("blog_writing", { input: 16000, output: 7000 }) + prix(14000, 4500) - 1);
    // Réécrire une publication n'est pas relire un article : son prix ne bouge pas.
    expect(rewriteProbableMicro()).toBe(estimateTaskMicro("social_copy", { input: 2500, output: 250 }));
  });
});
