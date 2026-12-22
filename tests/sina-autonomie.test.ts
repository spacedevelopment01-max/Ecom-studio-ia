import { describe, it, expect } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";
import type { StepOutput } from "@/lib/syna-agent/loop";
import type { LlmCall } from "@/lib/ai/llm";

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA, missions vérifiées et initiatives", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, one, run, all } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { getProduct, createProduct, updateProduct } = await import("@/lib/products/catalog");

  const { saveAsset } = await import("@/lib/library");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getRun, lastMessages, pendingOf } = await import("@/lib/syna-agent/store");
  const { runAgent, submitMessage, decidePending, threadView, resumeMission, respondInitiative, stopRun } =
    await import("@/lib/syna-agent/loop");

  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  async function setup(kind: "services" | "products" = "products") {
    const user = await account(),
      pid = project(user, kind) as string;
    const cid = threadFor(user, pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), attachment: () => null };
    const tool = (name: string, args: object = {}) =>
      fr(async () => {
        const t = getTool(name)!;
        return t.run(ctx, t.args.parse(args));
      });
    const send = async (text: string, discussion: boolean, fn: (n: number, call: LlmCall) => StepOutput, mission = false) => {
      const r = submitMessage(user, cid, { requestId: id(), text, discussion, mission });
      let n = 0;
      await fr(() => runAgent(r.id, r.job_id!, { reason: async (call) => fn(n++, call) }));
      return getRun(r.id)!;
    };
    const decide = async (rid: string, approve = true) => {
      decidePending(user, cid, { pendingId: pendingOf(getRun(rid)!)!.id, approve });
      await fr(() => runAgent(rid, getRun(rid)!.job_id!, { reason: async () => done }));
      return getRun(rid)!;
    };
    const image = async (name: string) => {
      const sharp = (await import("sharp")).default;
      const data = await sharp({ create: { width: 96, height: 96, channels: 3, background: "#287463" } })
        .png()
        .toBuffer();
      return saveAsset({ userId: user.id, projectId: pid, role: "original", origin: "upload", mime: "image/png", name, data });
    };
    return { user, pid, cid, tool, send, decide, image };
  }
  const done = { message: "Je t’écoute.", actions: [], done: true };
  const action = (tool: string, args: Record<string, unknown> = {}) => ({
    message: "",
    actions: [{ tool, args }],
    done: false,
  });

  type Fixture = Awaited<ReturnType<typeof setup>>;
  const view = (s: Fixture) => threadView(s.user, s.cid);
  const posts = (s: Fixture) =>
    all<{ id: string; title: string; caption: string; status: string }>(
      "SELECT * FROM posts WHERE project_id=? ORDER BY rowid",
      s.pid,
    );
  const draft = (num: number, caption = "Goûte nos abricots") =>
    action("posts.draft", { title: "Guide " + num, network: "instagram", format: "image", caption });
  const steps = (...tools: string[]) => ({
    goal: "Améliorer ma boutique",
    steps: tools.map((tool) => ({ tool, title: "Préparer " + tool })),
  });
  const again = async (rid: string, fn: (n: number, call: LlmCall) => StepOutput = () => done) => {
    let n = 0;
    await fr(() => runAgent(rid, getRun(rid)!.job_id!, { reason: async (call) => fn(n++, call) }));
    return getRun(rid)!;
  };
  it("empêche une conclusion prématurée et vérifie chaque résultat du plan automatique", async () => {
    const s = await setup();
    const r = await s.send("Regarde mon catalogue et rédige deux brouillons.", false, (n) =>
      n === 0
        ? {
            ...action("catalogue.list"),
            mission: {
              goal: "Préparer les deux publications",
              steps: [
                { tool: "catalogue.list", title: "Relire le catalogue" },
                { tool: "posts.draft", title: "Rédiger les brouillons", count: 2 },
              ],
            },
          }
        : n === 1
          ? { ...done, message: "Fausse réussite" }
          : n === 2
            ? { ...draft(1), actions: [...draft(1).actions, ...draft(2).actions] }
            : done,
    );
    expect(r.status, r.error ?? "").toBe("done");
    expect(view(s).mission).toMatchObject({ complete: true, steps: [{ status: "verified" }, { done: 2, status: "verified" }] });
    expect(lastMessages(s.cid, 40).map((x) => x.content.message)).not.toContain("Fausse réussite");
    expect(posts(s)).toHaveLength(2);
    expect(posts(s).every((p) => p.status !== "published")).toBe(true);
  });
  it("transmet le prix relu pour deux brouillons privés, sans le transmettre au prestataire", async () => {
    const shop = await setup(), service = await setup("services");
    const item = createProduct(shop.pid, { title: "Coffret du verger", price: 2900 });
    updateProduct(shop.pid, item.id, { price: 2850 });
    // Raisonnement simulé. Le tarif doit provenir du résultat transmis dans le fil.
    const r = await shop.send("Relis mon catalogue et prépare une recette et un conseil pour Instagram.", false, (n, call) => {
      if (!n) return {
        ...action("catalogue.list"),
        mission: { goal: "Préparer deux brouillons", steps: [
          { title: "Relire les prix", tool: "catalogue.list" },
          { title: "Rédiger", tool: "posts.draft", count: 2 },
        ] },
      };
      if (n !== 1) return done;
      const read = call.history?.find((line) => line.includes("[résultat catalogue.list"));
      const price = read?.match(/"price":([0-9.]+)/)?.[1];
      if (!price) return done;
      const euros = Number(price).toFixed(2).replace(".", ",") + " €";
      return { message: "", done: false, actions: [
        ...draft(1, "Recette de tarte aux abricots. Coffret du verger à " + euros).actions,
        ...draft(2, "Conseil de conservation du Coffret du verger à " + euros).actions,
      ] };
    }, true);
    expect(r.status).toBe("done");
    const reopened = threadView(shop.user, threadFor(shop.user, shop.pid));
    expect(reopened.mission?.complete).toBe(true);
    const saved = posts(shop);
    expect(saved.map((p) => p.caption)).toEqual([expect.stringMatching(/^Recette.*28,50 €/), expect.stringMatching(/^Conseil.*28,50 €/)]);
    expect(saved.every((p) => p.status === "review")).toBe(true);
    expect(one("SELECT 1 FROM posts WHERE project_id=? AND (scheduled_at IS NOT NULL OR remote_id IS NOT NULL)", shop.pid)).toBeUndefined();
    const discussion: string[] = [];
    await service.send("Tarif horaire ou forfait pour mes prestations ?", true, (n, call) => {
      discussion.push(JSON.stringify(call));
      return n ? done : action("catalogue.list");
    });
    expect(discussion.length).toBeGreaterThan(1);
    expect(discussion.some((input) => input.includes(item.id) || input.includes("Coffret du verger"))).toBe(false);
    expect(one("SELECT 1 FROM syna_changes WHERE conversation_id=?", service.cid)).toBeUndefined();
    expect(posts(service)).toHaveLength(0);
    expect(posts(shop)).toEqual(saved);
  });
  it("n'accepte aucune écriture hors plan, dépendance inversée ou après réussite", async () => {
    const s = await setup();
    const r = await s.send(
      "Lis le catalogue, puis écris un brouillon.",
      false,
      (n) =>
        n === 0
          ? { ...draft(1), mission: steps("catalogue.list", "posts.draft") }
          : n === 1
            ? action("catalogue.list")
            : n === 2
              ? action("files.folder", { name: "Refusé" })
              : n === 3
                ? draft(2)
                : draft(3),
      true,
    );
    expect(r.status, r.error ?? "").toBe("done");
    expect(posts(s).map((x) => x.title)).toEqual(["Guide 2"]);
    expect(one("SELECT 1 FROM folders WHERE project_id=? AND name='Refusé'", s.pid)).toBeUndefined();
    expect(view(s).mission?.complete).toBe(true);
  });
  it("bloque une étape défaillante et sa dépendance mais avance sur un brouillon indépendant", async () => {
    const s = await setup(),
      bad = action("files.folder", { name: "" });
    const r = await s.send(
      "Prépare des dossiers et un brouillon.",
      false,
      (n) =>
        n === 0
          ? {
              ...bad,
              mission: {
                goal: "Des dossiers et un brouillon",
                steps: [
                  { tool: "files.folder", title: "Dossier" },
                  { tool: "catalogue.list", title: "Relire ensuite" },
                  { tool: "posts.draft", title: "Brouillon", after: [] },
                ],
              },
            }
          : n === 1
            ? bad
            : draft(n),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_user");
    expect(view(s).mission?.steps.map((x) => x.status)).toEqual(["blocked", "later", "verified"]);
    expect(posts(s)).toHaveLength(1);
    expect(view(s).mission?.complete).toBe(false);
  });
  it("reprend après une précision dans le même fil, une seule fois et avec le bon compte", async () => {
    const s = await setup(),
      other = await setup();
    const r = await s.send(
      "Prépare un brouillon pour mon catalogue",
      false,
      (n) =>
        !n
          ? { ...action("catalogue.list"), mission: steps("catalogue.list", "posts.draft") }
          : { ...done, done: false, message: "", question: { text: "Quelle saveur ?", choices: ["Fraise", "Figue"] } },
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_user");
    expect(view(s).mission?.resumable).toBe(true);
    const choice = { runId: r.id, step: r.step, answer: "Figue" };
    expect(() => resumeMission(other.user, s.cid, choice)).toThrow();
    expect(() => resumeMission(s.user, s.cid, { ...choice, step: 0 })).toThrow();
    resumeMission(s.user, s.cid, choice);
    expect(() => resumeMission(s.user, s.cid, choice)).toThrow();
    expect((await again(r.id, (n) => (n ? done : draft(1, "Figue")))).status).toBe("done");
    expect(posts(s)[0].caption).toBe("Figue");
    expect(view(s).mission?.complete).toBe(true);
    expect(lastMessages(s.cid, 40).filter((x) => x.content.tool === "catalogue.list")).toHaveLength(1);
  });
  it("conserve le plan au-delà de 12 tours et ignore l'ancien travailleur et les doublons", async () => {
    const s = await setup();
    const r = await s.send(
      "Rédige treize brouillons",
      false,
      (n) =>
        n === 0
          ? {
              ...draft(n),
              mission: { goal: "Treize brouillons", steps: [{ tool: "posts.draft", title: "Rédaction", count: 13 }] },
            }
          : n === 1
            ? draft(0)
            : draft(n),
      true,
    );
    expect(r.status, r.error ?? "").toBe("queued");
    expect(posts(s)).toHaveLength(11);
    expect(await runAgent(r.id, "ancien")).toMatchObject({ skipped: true });
    const end = await again(r.id, (n) => (n < 2 ? draft(12 + n) : done));
    expect(end.status, end.error ?? "").toBe("done");
    expect(new Set(posts(s).map((p) => p.title)).size).toBe(13);
    expect(view(s).mission).toMatchObject({ complete: true, steps: [{ done: 13 }] });
  }, 30000);
  it("met en pause les tentatives sans progrès et interdit une reprise après une nouvelle demande", async () => {
    const s = await setup();
    const r = await s.send(
      "Prépare la suite",
      false,
      (n) => (n === 0 ? { ...done, mission: steps("posts.draft") } : done),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_user");
    expect(r.step).toBe(3);
    expect(view(s).mission?.resumable).toBe(true);
    await s.send("Autre sujet", true, () => done);
    expect(() => resumeMission(s.user, s.cid, { runId: r.id, step: r.step })).toThrow();
    expect(posts(s)).toHaveLength(0);
  });
  it("refuse un plan cyclique, une publication externe ou un mode incompatible", async () => {
    const s = await setup();
    expect(() => submitMessage(s.user, s.cid, { requestId: id(), text: "stop", mission: true, discussion: true })).toThrow();
    const r = await s.send(
      "Fais des brouillons",
      false,
      (n) => ({
        ...draft(1),
        mission: n
          ? steps("posts.publish")
          : { goal: "Essai", steps: [{ title: "Impossible", tool: "posts.draft", after: [1] }] },
      }),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_user");
    expect(posts(s)).toHaveLength(0);
    await s.send("Discutons", true, () => ({ ...draft(1), mission: steps("posts.draft") }));
    expect(view(s).mission).toBeNull();
    expect(posts(s)).toHaveLength(0);
  });
  it("ne passe jamais outre un refus, même via une autre étape de même nature", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Mûre", price: 1000 });
    const r = await s.send(
      "Modifie le prix",
      false,
      () => ({
        ...action("studio.apply", { edits: [{ kind: "price", productId: p.id, percent: 10 }] }),
        mission: {
          goal: "Adapter le catalogue",
          steps: [
            { title: "Prix", tool: "studio.apply" },
            { title: "Tarif", tool: "studio.apply", after: [] },
          ],
        },
      }),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_confirmation");
    expect(getProduct(s.pid, p.id)?.data.price).toBe(1000);
    await s.decide(r.id, false);
    expect(view(s).mission?.steps.map((x) => x.status)).toEqual(["blocked", "blocked"]);
    expect(getProduct(s.pid, p.id)?.data.price).toBe(1000);
    expect(view(s).run?.status).toBe("waiting_user");
  });
  it("vérifie la révision réelle avant de créer le brouillon suivant", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Mûre", price: 1000 });
    const r = await s.send(
      "Monte de 10 % puis fais une publication",
      false,
      () => ({
        ...action("studio.apply", { edits: [{ kind: "price", productId: p.id, percent: 10 }] }),
        mission: steps("studio.apply", "posts.draft"),
      }),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_confirmation");
    decidePending(s.user, s.cid, { approve: true, pendingId: pendingOf(r)!.id });
    await again(r.id, (n) => (n ? done : draft(1, "Mûre à 11 €")));
    expect(view(s).mission?.complete).toBe(true);
    expect(getProduct(s.pid, p.id)?.data.price).toBe(1100);
    expect(posts(s)).toHaveLength(1);
  });
  async function alertFixture(caption = "Le panier Verger à 20 €") {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Verger", price: 2000 });
    await s.tool("posts.draft", draft(1, caption).actions[0].args);
    updateProduct(s.pid, p.id, { price: 2300 });
    return { ...s, p };
  }
  it("suggère une correction vérifiable, conserve le texte avant accord et corrige sans modèle ni publication", async () => {
    const s = await alertFixture();
    const card = view(s).initiative;
    expect(card?.kind).toBe("price");
    expect(card?.prompt).toBeUndefined();
    expect(card?.key).toHaveLength(64);
    respondInitiative(s.user, s.cid, card!.key, true);
    const r = view(s).run!;
    expect(r.status).toBe("waiting_confirmation");
    // Dans la même tournure que l'ancien : « 20 € » devient « 23 € ».
    expect(JSON.stringify(r.pending!.items)).toContain("à 20 € → Le panier Verger à 23 €");
    expect(posts(s)[0].caption).toContain("20 €");
    expect(() => respondInitiative(s.user, s.cid, card!.key, true)).toThrow();
    let calls = 0;
    decidePending(s.user, s.cid, { approve: true, pendingId: r.pending!.id });
    await again(r.id, () => {
      calls++;
      return done;
    });
    expect(calls).toBe(0);
    expect(posts(s)[0].caption).toBe("Le panier Verger à 23 €");
    expect(posts(s)[0].status).not.toBe("published");
    expect(view(s).initiative?.kind).not.toBe("price");
  });
  it("retire les suggestions ignorées, refuse les accès croisés et recalcule si le tarif évolue", async () => {
    const s = await alertFixture(),
      other = await setup();
    const card = view(s).initiative!;
    expect(() => respondInitiative(other.user, s.cid, card.key, false)).toThrow();
    respondInitiative(s.user, s.cid, card.key, false);
    expect(view(s).initiative).toBeUndefined();
    expect(() => respondInitiative(s.user, s.cid, card.key, true)).toThrow();
    updateProduct(s.pid, s.p.id, { price: 2500 });
    expect(view(s).initiative?.key).not.toBe(card.key);
  });
  it("refuse une correction obsolète à la validation", async () => {
    const s = await alertFixture(),
      key = view(s).initiative!.key;
    respondInitiative(s.user, s.cid, key, true);
    const rid = view(s).run!.id;
    updateProduct(s.pid, s.p.id, { price: 2800 });
    await s.decide(rid, true);
    expect(posts(s)[0].caption).toContain("20 €");
    expect(view(s).initiative?.key).not.toBe(key);
  });
  it("exige un devis pour une création payante même avec un plan et ne relance rien après refus", async () => {
    const s = await setup();
    // Une carte ne s'affiche que pour un geste qui partirait : sa fiche de départ est validée.
    const { emptyJourney, setStep } = await import("@/lib/syna-agent/journey"), parcours = emptyJourney();
    setStep(parcours, 0, "done");
    run("UPDATE agent_conversations SET state_json=json_set(COALESCE(state_json,'{}'),'$.parcours',json(?)) WHERE id=?", JSON.stringify(parcours), s.cid);
    const r = await s.send(
      "Prépare ma marque",
      false,
      () => ({ ...action("identity.propose", { guidance: "Prépare ma marque." }), mission: steps("identity.propose") }),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_confirmation");
    expect(pendingOf(r)?.reason).toBe("cost");
    expect(pendingOf(r)?.preview).toContain("%");
    expect(() => resumeMission(s.user, s.cid, { runId: r.id, step: r.step })).toThrow();
    await s.decide(r.id, false);
    expect(one("SELECT 1 FROM jobs WHERE project_id=? AND type='syna.brand'", s.pid)).toBeUndefined();
    expect(view(s).mission?.steps[0].status).toBe("blocked");
  });
  it("ne remplit pas deux créneaux avec un même texte présenté à deux heures différentes", async () => {
    const s = await setup();
    const same = (scheduledAt: number) => action("posts.draft", { ...draft(1).actions[0].args, scheduledAt });
    await s.send(
      "Deux brouillons",
      false,
      (n) =>
        n === 0
          ? { ...same(1), mission: { goal: "Deux conseils", steps: [{ tool: "posts.draft", title: "Rédaction", count: 2 }] } }
          : n === 1
            ? same(2)
            : n === 2
              ? draft(2)
              : done,
      true,
    );
    expect(posts(s).map((x) => x.title)).toEqual(["Guide 1", "Guide 2"]);
    expect(view(s).mission?.complete).toBe(true);
  });
  it("distingue un coffret de l’annonce d’une offre", async () => {
    const s = await alertFixture("Le coffret Verger à 20 €");
    expect(view(s).initiative?.kind).toBe("price");
    expect(view(s).initiative?.prompt).toBeUndefined();
    const t = await alertFixture("Offre limitée Verger à 20 €");
    expect(view(t).initiative?.prompt).toBeTruthy();
  });
  it("se limite à un conseil pour un ancien prix promotionnel", async () => {
    const s = await alertFixture("Verger en promotion à 20 €");
    const card = view(s).initiative!;
    expect(card?.prompt).toBeTruthy();
    expect(() => respondInitiative(s.user, s.cid, card.key, true)).toThrow();
    expect(posts(s)[0].caption).toContain("20 €");
  });
  async function film() {
    const s = await setup(),
      a = await s.image("Verger");
    const r = await s.send(
      "Monte le film",
      false,
      () => ({
        ...action("video.montage", {
          purpose: "organic",
          aspect: "1:1",
          music: "none",
          scenes: [{ assetId: a.id, durationS: 1.6 }],
        }),
        mission: steps("video.montage", "posts.draft"),
      }),
      true,
    );
    expect(r.status, r.error ?? "").toBe("waiting_jobs");
    expect(view(s).mission?.steps[0].status).toBe("waiting");
    const jid = JSON.parse(r.waiting_jobs!)[0];
    const complete = (result: any) => run("UPDATE jobs SET status='done',result=? WHERE id=?", JSON.stringify(result), jid);
    return { s, r, jid, complete };
  }
  it("attend le montage réel, puis reprend en conservant le lien vers le MP4", async () => {
    const { s, r, jid, complete } = await film();
    const { docKey, expectedVersionId } = JSON.parse(one("SELECT payload FROM jobs WHERE id=?", jid)!.payload);
    expect(expectedVersionId).toBeTruthy();
    const { renderLatest } = await import("@/lib/video-v2/engine");
    const { videoDelivery } = await import("@/lib/media/delivery-check");
    const mp4 = await renderLatest(null, s.pid, docKey, { scale: 0.25, fps: 6, expectedVersionId });
    const delivery = await videoDelivery(s.pid, mp4.videoAssetId);
    complete({ ...mp4, delivery });
    await again(r.id, (n) => (n ? done : draft(1)));
    expect(view(s).mission?.steps[0]).toMatchObject({
      status: delivery.state === "review" ? "review" : "verified",
      assets: [mp4.videoAssetId],
    });
    expect(posts(s)).toHaveLength(delivery.state === "review" ? 0 : 1);
  }, 45000);
  it("ne prend pas une tâche finie pour une vidéo livrée", async () => {
    const { s, r, complete } = await film();
    complete({ delivery: { state: "partial", delivered: 0, expected: 1, assetIds: [] } });
    await again(r.id, () => draft(1));
    expect(view(s).mission?.steps.map((x) => x.status)).toEqual(["blocked", "later"]);
    expect(posts(s)).toHaveLength(0);
  });
  it("ne reprend jamais une mission arrêtée par le client", async () => {
    const { s, r, complete } = await film();
    stopRun(s.user, s.cid);
    complete({});
    expect((await again(r.id, () => draft(1))).status).toBe("cancelled");
    expect(posts(s)).toHaveLength(0);
  });
  it("arrête les réponses au plafond puis reprend sans refaire les premières écritures", async () => {
    const s = await setup();
    const { CostCapReached } = await import("@/lib/ai/trace");
    const { setAuthorizedBudget } = await import("@/lib/syna-agent/store");
    const r = await s.send(
      "Prépare deux textes",
      false,
      (n) => {
        if (!n)
          return {
            ...draft(1),
            mission: { goal: "Deux conseils", steps: [{ tool: "posts.draft", title: "Rédaction", count: 2 }] },
          };
        throw new CostCapReached(1, 1, 1);
      },
      true,
    );
    expect(pendingOf(r)?.tool).toBe("budget.raise");
    expect(posts(s)).toHaveLength(1);
    const resume = () => resumeMission(s.user, s.cid, { runId: r.id, step: r.step });
    setAuthorizedBudget(s.cid, 0);
    expect(resume).toThrow();
    setAuthorizedBudget(s.cid, 100000);
    resume();
    expect((await again(r.id, (n) => (n ? done : draft(2)))).status).toBe("done");
    expect(posts(s).map((x) => x.title)).toEqual(["Guide 1", "Guide 2"]);
  });
  it("n'exécute rien lors d'une réponse en arrière-plan devenue obsolète", async () => {
    const { s, r, complete } = await film();
    await s.send("Changeons de sujet", true, () => done);
    complete({ delivery: { state: "partial" } });
    let calls = 0;
    const newer = await again(r.id, () => {
      calls++;
      return draft(1);
    });
    expect(newer.status).toBe("waiting_user");
    expect(calls).toBe(0);
    expect(() => resumeMission(s.user, s.cid, { runId: r.id, step: newer.step })).toThrow();
    expect(posts(s)).toHaveLength(0);
  });
  it("bloque une vidéo nécessitant une validation et reprend après validation du média", async () => {
    const { s, r, jid, complete } = await film();
    const { docKey, expectedVersionId } = JSON.parse(one("SELECT payload FROM jobs WHERE id=?", jid)!.payload);
    const { renderLatest } = await import("@/lib/video-v2/engine");
    const { videoDelivery } = await import("@/lib/media/delivery-check");
    const mp4 = await renderLatest(null, s.pid, docKey, { scale: 0.25, fps: 6, expectedVersionId });
    run("UPDATE assets SET status='review' WHERE id=?", mp4.videoAssetId);
    complete({ ...mp4, delivery: await videoDelivery(s.pid, mp4.videoAssetId) });
    const wait = await again(r.id, () => draft(1));
    expect(posts(s)).toHaveLength(0);
    expect(view(s).mission?.steps[0].status).toBe("review");
    expect(view(s).mission?.resumable).toBe(false);
    run("UPDATE assets SET status='approved' WHERE id=?", mp4.videoAssetId);
    expect(view(s).mission?.resumable).toBe(true);
    resumeMission(s.user, s.cid, { runId: r.id, step: wait.step });
    await again(r.id, (n) => (n ? done : draft(1)));
    expect(view(s).mission?.complete).toBe(true);
    expect(posts(s)).toHaveLength(1);
  }, 45000);
  it("n'accepte aucun fichier d'un autre projet pour une mission", async () => {
    const s = await setup(),
      t = await setup();
    const a = await t.image("Privé");
    const r = await s.send(
      "Monte un film",
      false,
      () => ({
        ...action("video.montage", { purpose: "organic", aspect: "1:1", scenes: [{ assetId: a.id }] }),
        mission: steps("video.montage"),
      }),
      true,
    );
    expect(r.status).toBe("waiting_user");
    expect(one("SELECT 1 FROM jobs WHERE project_id=? AND type='video.v2.render'", s.pid)).toBeUndefined();
    expect(JSON.stringify(view(s).mission)).not.toContain(a.id);
  });
  it("signale un calendrier incomplet sans inventer des envois", async () => {
    const s = await setup();
    const a = await s.image("Abricot");
    await s.tool("posts.draft", { ...draft(1).actions[0].args, media: [a.id] });
    const result = await s.tool("calendar.plan", { days: 7, perDay: 1, networks: ["instagram"] });
    expect(result.ok, result.summary).toBe(true);
    const card = view(s).initiative;
    expect(card?.kind).toBe("calendar");
    expect(card?.prompt).toBeTruthy();
    expect(posts(s).every((x) => x.status !== "published")).toBe(true);
    respondInitiative(s.user, s.cid, card!.key, false);
    expect(view(s).initiative).toBeUndefined();
  });
  it("retrouve dans le fil la seule déclinaison manquante du dernier jour, même avec 59 textes longs", async () => {
    const s = await setup();
    const { readCalendar } = await import("@/lib/syna-agent/calendar");
    const { seedCutout } = await import("./image-v2-fixtures");
    for (let day = 1; day <= 30; day++) {
      const media = [await seedCutout(s.user.id, s.pid, "#" + (0x246000 + day * 90).toString(16))];
      for (const network of day === 30 ? ["instagram"] : ["instagram", "facebook"]) {
        const post = await s.tool("posts.draft", {
          ...draft(day, "La recette du jour ".repeat(30)).actions[0].args, network, media,
        });
        expect(post.ok, post.summary).toBe(true);
        run("UPDATE posts SET group_id=? WHERE id=?", "recette-" + day, (post.data as { id: string }).id);
      }
    }
    await s.tool("calendar.plan", { days: 30, networks: ["instagram", "facebook"] });
    const initial = readCalendar(s.pid)!;
    expect(initial.entries).toHaveLength(59);
    const source = initial.entries.at(-1)!;
    let received = "";
    const answer = await s.send("Retrouve la publication qui manque sur Facebook.", true, (n, call) => {
      if (!n) return action("calendar.read");
      received = [call.context, ...(call.history ?? [])].join("\n");
      return done;
    });
    expect(answer.status).toBe("done");
    expect(received.includes(source.ref)).toBe(true);
    expect(received.includes(source.ymd)).toBe(true);
    expect(received).toContain("sourcePostId");
    expect(readCalendar(s.pid)).toEqual(initial);
  });
  it("met en évidence les résultats comparables et écarte les sources incompatibles", async () => {
    const s = await setup();
    for (const [n, source] of [
      [1, "api"],
      [2, "manuel"],
      [3, "api"],
    ] as const) {
      await s.tool("posts.draft", draft(n).actions[0].args);
      const p = posts(s).at(-1)!;
      run("UPDATE posts SET status='published' WHERE id=?", p.id);
      run(
        "INSERT INTO post_metrics(post_id,metric,value,source,fetched_at) VALUES(?,'views',?,?,?)",
        p.id,
        n === 2 ? 999 : n * 10,
        source,
        Date.now(),
      );
      if (n === 2) expect(view(s).initiative?.kind).not.toBe("performance");
    }
    const card = view(s).initiative;
    expect(card?.kind).toBe("performance");
    expect(card?.detail).toContain("30");
    expect(card?.detail).toContain("10");
    expect(card?.detail).not.toContain("999");
    expect(card?.prompt).toBeTruthy();
  });
  it("ignore une correction refusée et ne modifie aucun texte", async () => {
    const s = await alertFixture();
    respondInitiative(s.user, s.cid, view(s).initiative!.key, true);
    const r = view(s).run!;
    await s.decide(r.id, false);
    expect(posts(s)[0].caption).toContain("20 €");
    expect(view(s).initiative).toBeUndefined();
  });
  it("ne réutilise pas une carte après changement du brouillon", async () => {
    const s = await alertFixture();
    respondInitiative(s.user, s.cid, view(s).initiative!.key, true);
    const r = view(s).run!;
    run("UPDATE posts SET caption='Mon nouveau texte' WHERE project_id=?", s.pid);
    await s.decide(r.id, true);
    expect(posts(s)[0].caption).toBe("Mon nouveau texte");
  });
});
