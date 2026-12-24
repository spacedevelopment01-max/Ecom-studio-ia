/**
 * « PRÉPARER LE SCÉNARIO » VA JUSQU'AU BOUT (23 décembre 2026). Vu en jouant le client : le bouton échouait à chaque fois. Son plafond était le
 * prix probable, plus petit que ce que l'écriture peut coûter au pire : l'appel était refusé avant l'envoi, et l'écran n'en disait rien.
 * L'écriture est jouée par la doublure des fournisseurs : aucun appel, aucune dépense.
 */
import { afterAll, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ user: null as never as { id: string } }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => session.user, currentUser: async () => session.user }));

describe("le scénario d'une vidéo guidée", async () => {
  process.env.ANTHROPIC_API_KEY = "doublure";
  const vrai = globalThis.fetch;
  // @ts-expect-error module d'essai, sans types
  await import("../scripts/essai-client/doublure.mjs");
  afterAll(() => { globalThis.fetch = vrai; delete process.env.ANTHROPIC_API_KEY; });
  const { createUser } = await import("@/lib/auth");
  const { id, one, run } = await import("@/lib/db");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const { setSetting } = await import("@/lib/settings");
  const { saveAsset } = await import("@/lib/library");
  const sharp = (await import("sharp")).default;
  const { JobContext, claimNext, completeJob, failJob, getJob } = await import("@/lib/jobs");
  const { runForUser } = await import("@/lib/ai/access");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { withTrace } = await import("@/lib/ai/trace");
  const { handlers } = await import("../worker/handlers");
  const route = await import("@/app/api/projects/[id]/creative/video/route");
  setSetting("ai.prices.checkedAt", String(Date.now()));

  async function client(photo = true) {
    const u = await createUser(`scenario-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
    const pid = seedImageFixture(u.id, "restaurant"); grantProjectPlan(pid, "dominer");
    // La vidéo part de ses vraies photos : sans elles, le devis dit non et l'écriture ne se paie pas.
    if (photo) await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#775533" } }).png().toBuffer(), name: "salle.png", mime: "image/png", role: "original", origin: "upload", status: "approved", meta: {} });
    const ctx = { params: Promise.resolve({ id: pid }) }, demande = { as: "post", generation: "staged", scenes: 3, totalS: 15 };
    const envoyer = async (b: object) => { const r = await route.POST(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...demande, ...b }) }), ctx); return { statut: r.status, ...(await r.json()) }; };
    const lire = async () => (await route.GET(new Request("http://localhost"), ctx)).json();
    /** Comme la tâche de fond : au nom du client, sous le plafond écrit dans la tâche. */
    const jouer = async (jid: string) => { const j = claimNext(["video.scenario"])!; expect(j.id).toBe(jid); const plafond = JSON.parse(j.payload).costCapMicro as number; try { const r = await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(u.id, () => withTrace({ jobId: j.id, projectId: pid, costCapMicro: plafond }, () => handlers["video.scenario"](new JobContext(j))), "normal", pid)); completeJob(j.id, r); } catch (e) { failJob({ ...getJob(j.id)!, attempts: 9 } as never, e); } return getJob(j.id)!; };
    return { pid, envoyer, lire, jouer };
  }

  it("le prix annoncé reste le coût probable ; le plafond de la tâche laisse partir l'écriture, et le scénario arrive", async () => {
    const c = await client(), q = await c.envoyer({ action: "quote" });
    expect(q.scriptMicro).toBeGreaterThan(0);
    expect(q.scriptCapMicro).toBeGreaterThan(q.scriptMicro);
    const p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro });
    expect(p.statut, p.error).toBe(200);
    const fini = await c.jouer(p.scenarioJobId);
    expect([fini.status, fini.error]).toEqual(["done", null]);
    const lu = await c.lire();
    expect(lu.ecritureRatee).toBeNull();
    expect(lu.scenarios[0].scenario.scenes).toHaveLength(3);
    expect(lu.scenarios[0].approvalToken).toBeTruthy();
    // Filmé, il n'est plus proposé à reprendre ; une vidéo qui n'a pas abouti le rend.
    const filmee = id(), film = (status: string) => run("INSERT OR REPLACE INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES(?,?,?,'video.scenes','Vidéo',?,?,?,?,?)", filmee, session.user.id, c.pid, JSON.stringify({ request: { approval: { scenario: lu.scenarios[0].scenario, scenarioJobId: p.scenarioJobId } } }), status, Date.now(), Date.now(), Date.now());
    film("done"); expect((await c.lire()).scenarios).toEqual([]);
    film("failed"); expect((await c.lire()).scenarios).toHaveLength(1);
  });

  it("une vidéo qui ne peut pas se faire ne fait jamais payer son scénario : la raison est dite, rien ne part", async () => {
    const c = await client(false), q = await c.envoyer({ action: "quote" });
    expect(q.allowed).toBe(false);
    const p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro });
    expect(p.statut).toBe(402);
    expect(p.error).toBe(q.reason);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=?", c.pid)!.n).toBe(0);
  });

  it("une écriture qui échoue se dit à l'écran, en mots simples, et peut se redemander", async () => {
    const c = await client(), q = await c.envoyer({ action: "quote" }), p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro });
    run("UPDATE jobs SET status='failed', error='Résultat incertain chez openai:x (Connection error.) Vérifiez la consommation chez le fournisseur' WHERE id=?", p.scenarioJobId);
    const { ecritureRatee } = await c.lire();
    expect(ecritureRatee.id).toBe(p.scenarioJobId);
    expect(ecritureRatee.raison).not.toMatch(/openai|fournisseur|Connection/);
    expect((await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro, scenarioJobId: p.scenarioJobId })).statut).toBe(200);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=? AND type='video.scenario'", c.pid)!.n).toBe(2);
    expect((await c.lire()).ecritureRatee).toBeNull();
  });

  it("une phrase dite trop longue pour sa scène se dit avant l'accord, tant qu'il peut encore la raccourcir ; rien ne part", async () => {
    const { rememberPreference } = await import("@/lib/video-v2/creative-memory");
    run("UPDATE jobs SET status='cancelled' WHERE status='queued'"); // ce que l'essai d'avant a laissé en attente
    const c = await client();
    for (const [k, v] of [["voice", "on"], ["voiceId", "openai:nova"], ["voiceConsent", "synthetic"]] as const) rememberPreference(c.pid, k, v);
    const q = await c.envoyer({ action: "quote" }), p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro });
    await c.jouer(p.scenarioJobId);
    const { scenario } = (await c.lire()).scenarios[0], avec = (mots: number) => ({ ...scenario, voiceEnd: "", scenes: scenario.scenes.map((s: object, k: number) => ({ ...s, voice: k === 1 ? "mot ".repeat(mots).trim() : "" })) });
    const refus = await c.envoyer({ action: "plan", draftPlan: avec(40), scenarioJobId: p.scenarioJobId });
    expect([refus.statut, refus.error, refus.approvalToken]).toEqual([400, expect.stringContaining("dans la scène 2 est trop longue pour sa durée"), undefined]);
    const court = await c.envoyer({ action: "plan", draftPlan: avec(6), scenarioJobId: p.scenarioJobId });
    expect([court.statut, !!court.approvalToken]).toEqual([200, true]);
    // Écrite trop longue par l'IA et validée telle quelle : dit au moment de lancer, sans rien lancer.
    run("DELETE FROM memory WHERE project_id=? AND value LIKE '%scenario%'", c.pid);
    const ecrit = JSON.parse(one<{ result: string }>("SELECT result FROM jobs WHERE id=?", p.scenarioJobId)!.result);
    run("UPDATE jobs SET result=? WHERE id=?", JSON.stringify({ ...ecrit, scenario: avec(40) }), p.scenarioJobId);
    const signe = (await c.lire()).scenarios.find((x: { scenario: { scenes: { voice: string }[] } }) => x.scenario.scenes[1].voice.length > 100);
    const lance = await c.envoyer({ action: "create", approvalToken: signe.approvalToken, approvedEstimateMicro: 1e9 });
    expect([lance.statut, lance.error]).toEqual([400, expect.stringContaining("dans la scène 2 est trop longue")]);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=? AND type='video.scenes'", c.pid)!.n).toBe(0);
  });
});
