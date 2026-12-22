/**
 * SINA agent (#492) — boucle, registre commun, droits, accords, budget, reprise et pièces jointes.
 * Le modèle est SIMULÉ (aucun appel IA) : il lit la base comme le ferait le modèle après ses outils de lecture.
 * Chaque test part du fil (submitMessage → exécution) et vérifie l'effet DANS LE PROJET, pas un message « c'est fait ».
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

// Maquettes images : aucune image payante pendant les tests (planche simulée, plafond fixe).
const mockupCalls = vi.hoisted(() => ({ n: 0, prompts: [] as string[], refs: [] as number[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => ({
  ...(await orig<object>()),
  siteMockupMaxMicro: () => 200_000,
  aiSiteMockup: async (_ctx: unknown, input: { prompt: string; logo?: Buffer | null; product?: Buffer | null }) => {
    mockupCalls.n++; mockupCalls.prompts.push(input.prompt); mockupCalls.refs.push([input.logo, input.product].filter(Boolean).length);
    const { default: sharp } = await import("sharp");
    return sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 180, b: 160 } } }).png().toBuffer();
  },
}));

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA agent — un fil, des outils natifs, des changements vérifiés", async () => {
  // Le logo est dessiné par le modèle imposé des logos (23 novembre 2026) : le devis de la marque prend son tarif par image.
  await (await import("./tarif-logo-fixture")).tarifDuModeleDesLogos();
  const { createUser } = await import("@/lib/auth");
  const { json, one, all, run } = await import("@/lib/db");
  const { loadProject, currentTheme } = await import("@/lib/projects");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { getAsset, assetData, saveAsset } = await import("@/lib/library");
  const { runAdEngineV2 } = await import("@/lib/ads-v2/engine");
  const { latestDoc } = await import("@/lib/ad-doc/store");
  const { buildShop } = await import("@/lib/engine/shop");
  const { createProduct, getProduct, listProducts } = await import("@/lib/products/catalog");
  const { seedImageFixture, seedCutout } = await import("./image-v2-fixtures");
  const { mockAdDeps } = await import("./ads-v2-mock");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const { chooseGeneralistForTest } = await import("./strategy-choice-fixture");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { submitMessage, runAgent, decidePending, threadView, stopRun } = await import("@/lib/syna-agent/loop");
  const { saveAttachment } = await import("@/lib/syna-agent/attachments");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { latestVideo } = await import("@/lib/video-v2/store");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  /** Projet réel du Studio : visuel publicitaire en calques, site construit, produit à deux variantes. */
  async function shop(label: string) {
    const u = await createUser(`syna-${label}-${Date.now()}@test.fr`, "motdepasse-test", "SINA");
    const p = loadProject(seedImageFixture(u.id, "cosmetic"));
    grantProjectPlan(p.id, "dominer");
    const cutId = await seedCutout(u.id, p.id), cut = assetData(getAsset(cutId)!);
    const logoPng = await sharp({ create: { width: 400, height: 120, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } } }).png().toBuffer();
    const logo = await saveAsset({ projectId: p.id, userId: u.id, data: logoPng, name: "logo.png", mime: "image/png", role: "logo", origin: "generated" });
    const { deps } = mockAdDeps({ userId: u.id, projectId: p.id, cutout: { id: cutId, data: cut }, logo: { id: logo.id, data: logoPng } });
    const r = await fr(() => runAdEngineV2(null, p.id, { count: 1, platforms: ["meta_feed"] }, deps));
    const o = r.outcomes.find((x) => x.aspect === "1:1")!;
    const docKey = json<any>(getAsset(o.assetId!)!.meta, {}).adV2.docKey as string;
    chooseGeneralistForTest(p.id);
    await fr(() => buildShop(null, p.id, { useAi: false }));
    const product = createProduct(p.id, { title: "Sérum Éclat", price: 3500, options: [{ name: "Couleur", values: ["Noir", "Sable"] }], variants: [{ options: ["Noir"], price: 3500 }, { options: ["Sable"], price: 3500 }] } as any);
    const user = one<any>("SELECT * FROM users WHERE id=?", u.id);
    // Boutique déjà construite dans le Studio (créée avant ce fil) : projet existant, hors parcours de création.
    run("UPDATE projects SET created_at=? WHERE id=?", Date.now() - 3_600_000, p.id);
    const cid = threadFor(user, p.id);
    return { user, p, docKey, product, cid, logoAsset: loadProject(p.id).brand?.logo.assetId ?? null };
  }

  /** Exécute le fil jusqu'à une pause (question, accord, tâches de fond) avec le modèle simulé. */
  async function send(user: any, cid: string, text: string, reason: (step: number) => any, attachmentIds?: string[]) {
    const r = submitMessage(user, cid, { requestId: `req-${Math.random()}`, text, attachmentIds });
    await fr(() => runAgent(r.id, r.job_id!, { reason: async (call) => { expect(call.task).toBe("agent_conversation"); return reason(getRun(r.id)!.step - 1); } }));
    return getRun(r.id)!;
  }

  function homeHeading(pid: string) {
    const spec: any = currentTheme(pid)!.spec, t = spec.templates.index;
    for (const id of t.order) { const s = t.sections[id]; for (const k of ["heading", "title"]) if (typeof s.settings?.[k] === "string") return { section: id, key: k, value: s.settings[k] as string }; }
    throw new Error("titre d'accueil introuvable");
  }
  const textLayer = (doc: any) => doc.layers.find((l: any) => l.kind === "text" && (l.role === "subtitle" || l.role === "title"));

  it("une phrase, plusieurs modules : logo gardé, titre d'accueil, prix de la version noire, publicité adaptée — tout relu", async () => {
    const s = await shop("multi");
    const aiCallsBefore = one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls")!.n;
    const before = { heading: homeHeading(s.p.id), version: currentTheme(s.p.id)!.version.number, ad: latestDoc(s.p.id, s.docKey)!.version.version, sable: getProduct(s.p.id, s.product.id).variants.find((v) => v.options[0] === "Sable")!.price };
    const run = await send(s.user, s.cid, "Garde mon logo, change le titre de l'accueil en « L'éclat au naturel », mets le prix de la version noire à 39 € et adapte la publicité à ce prix.", (step) => {
      if (step === 0) return { message: "Je repère les éléments.", actions: [{ tool: "catalogue.list", args: { query: "noire" } }, { tool: "site.outline", args: {} }, { tool: "ads.list", args: {} }, { tool: "brand.read", args: {} }], done: false };
      if (step === 1) {
        const h = homeHeading(s.p.id), layer = textLayer(latestDoc(s.p.id, s.docKey)!.doc);
        return { message: "J'applique les trois modifications.", actions: [
          { tool: "start.note", args: { notes: [{ sujet: "logo", value: "Garde mon logo", genre: "aime", portee: "logo" }] } },
          { tool: "site.edit", args: { ops: [{ op: "set_setting", template: "index", section: h.section, key: h.key, value: "L'éclat au naturel" }], summary: "Titre de l'accueil" } },
          { tool: "catalogue.update", args: { productId: s.product.id, variants: [{ options: ["Noir"], price: 39 }] } },
          { tool: "ads.edit", args: { docKey: s.docKey, ops: [{ op: "text", id: layer.id, text: "39 € seulement" }] } },
        ], done: false };
      }
      return { message: "Fait : accueil, prix de la version noire et publicité mis à jour ; logo inchangé.", actions: [], done: true };
    });
    expect(run.status).toBe("done");
    // Effets réels, relus dans les modules natifs.
    const p = loadProject(s.p.id);
    expect(homeHeading(p.id).value).toBe("L'éclat au naturel");
    expect(currentTheme(p.id)!.version.number).toBe(before.version + 1);
    const prod = getProduct(p.id, s.product.id);
    expect(prod.variants.find((v) => v.options[0] === "Noir")!.price).toBe(3900);
    expect(prod.variants.find((v) => v.options[0] === "Sable")!.price).toBe(before.sable);
    const ad = latestDoc(p.id, s.docKey)!;
    expect(ad.version.version).toBe(before.ad + 1);
    expect(JSON.stringify(ad.doc.layers)).toContain("39 € seulement");
    expect(p.brand?.logo.assetId ?? null).toBe(s.logoAsset);
    // Changements vérifiés par module, visibles dans le fil ; réponses de SINA conservées.
    const view = threadView(s.user, s.cid);
    const modules = all<{ module: string; verified: number }>("SELECT module,verified FROM syna_changes WHERE conversation_id=?", s.cid);
    expect(new Set(modules.map((m) => m.module))).toEqual(new Set(["parcours", "site", "catalogue", "publicités"]));
    expect(modules.every((m) => m.verified === 1)).toBe(true);
    expect(view.messages.filter((m) => m.role === "assistant").map((m) => m.content.message)).toContain("Je repère les éléments.");
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls")!.n).toBe(aiCallsBefore);
  });

  it("plusieurs produits correspondent : SINA pose UNE question et ne modifie rien", async () => {
    const s = await shop("ambigu");
    createProduct(s.p.id, { title: "Crème Noire", price: 2000 } as any);
    const run = await send(s.user, s.cid, "Mets le noir à 39 €.", (step) => {
      if (step === 0) return { actions: [{ tool: "catalogue.list", args: { query: "noir" } }], message: "", done: false };
      const found = listProducts(s.p.id).filter((x) => JSON.stringify(x).toLowerCase().includes("noir"));
      expect(found.length).toBe(2);
      return { message: "Deux produits correspondent.", actions: [], question: { text: "Lequel voulez-vous modifier ?", choices: found.map((x) => x.data.title) }, done: false };
    });
    expect(run.status).toBe("waiting_user");
    expect(getProduct(s.p.id, s.product.id).variants.every((v) => v.price === 3500)).toBe(true);
  });

  it("action sensible : accord explicite, puis exécution exacte ; refus = rien ne change", async () => {
    const s = await shop("accord");
    const run = await send(s.user, s.cid, "Archive le sérum.", (step) => step === 0 ? { actions: [{ tool: "catalogue.archive", args: { productId: s.product.id } }], message: "", done: false } : { message: "Archivé.", actions: [], done: true });
    expect(run.status).toBe("waiting_confirmation");
    expect(getProduct(s.p.id, s.product.id).status).toBe("active");
    const pending = JSON.parse(run.pending_json!);
    decidePending(s.user, s.cid, { pendingId: pending.id, approve: true });
    await fr(() => runAgent(run.id, getRun(run.id)!.job_id!, { reason: async () => ({ message: "Archivé, vérifié.", actions: [], done: true }) }));
    expect(getProduct(s.p.id, s.product.id).status).toBe("archived");
    expect(getRun(run.id)!.status).toBe("done");
  });

  it("toute dépense, même dans le budget de ses réponses : SINA s'arrête et demande l'accord avec le prix, sans rien lancer", async () => {
    const s = await shop("budget");
    // Une carte ne s'affiche que pour un geste qui partirait : sa fiche de départ est validée.
    const { emptyJourney, setStep } = await import("@/lib/syna-agent/journey"), parcours = emptyJourney();
    setStep(parcours, 0, "done");
    one("UPDATE agent_conversations SET state_json=json_set(COALESCE(state_json,'{}'),'$.parcours',json(?)) WHERE id=? RETURNING 1", JSON.stringify(parcours), s.cid);
    const jobsBefore = one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE type='syna.brand'")!.n;
    const run = await send(s.user, s.cid, "Refais toute ma marque.", () => ({ actions: [{ tool: "identity.propose", args: { guidance: "Refais toute ma marque." } }], message: "", done: false }));
    expect(run.status).toBe("waiting_confirmation");
    expect(JSON.parse(run.pending_json!).reason).toBe("cost");
    expect(JSON.parse(run.pending_json!).preview).toMatch(/%/); // le prix, en % du budget IA
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE type='syna.brand'")!.n).toBe(jobsBefore);
  });

  it("« Arrêter » pendant la réflexion de SINA : aucune action ne part, et la demande n'est jamais relancée", async () => {
    const s = await shop("arret");
    const r = submitMessage(s.user, s.cid, { requestId: "stop-1", text: "Passe le sable à 41 €." });
    await fr(() => runAgent(r.id, r.job_id!, { reason: async () => { stopRun(s.user, s.cid); return { message: "", actions: [{ tool: "catalogue.update", args: { productId: s.product.id, variants: [{ options: ["Sable"], price: 41 }] } }], done: false }; } }));
    expect(getRun(r.id)!.status).toBe("cancelled");
    const tools = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE run_id=? AND role='tool'", r.id);
    expect(tools.length).toBe(0); // rien d'exécuté
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE type='syna.agent' AND status IN ('queued','running') AND payload LIKE ?", `%${r.id}%`)!.n).toBe(0);
  });

  it("budget des réponses atteint, avec l'ancien cerveau : il se relève par le réglage, pas comme une action", async () => {
    const s = await shop("relevement");
    const { run: dbRun } = await import("@/lib/db"), { setSetting } = await import("@/lib/settings");
    setSetting("sina.cerveau", JSON.stringify({ mode: "formulaire" }));
    const r = submitMessage(s.user, s.cid, { requestId: "raise-1", text: "Bonjour" });
    dbRun("UPDATE syna_runs SET status='waiting_confirmation', pending_json=? WHERE id=?", JSON.stringify({ id: "pb", tool: "budget.raise", args: {}, reason: "budget", preview: "", createdAt: Date.now() }), r.id);
    try { expect(() => decidePending(s.user, s.cid, { pendingId: "pb", approve: true })).toThrow(/Augmente le budget/); }
    finally { dbRun("DELETE FROM settings WHERE key='sina.cerveau'"); }
  });

  it("reprise après coupure : une écriture acquise n'est jamais rejouée", async () => {
    const s = await shop("reprise");
    let calls = 0;
    const r = submitMessage(s.user, s.cid, { requestId: "rep-1", text: "Prix du sable à 41 €." });
    const reason = async () => { calls++; if (calls === 1) return { message: "", actions: [{ tool: "catalogue.update", args: { productId: s.product.id, variants: [{ options: ["Sable"], price: 41 }] } }], done: false }; throw new Error("coupure simulée"); };
    await expect(fr(() => runAgent(r.id, r.job_id!, { reason }))).rejects.toThrow("coupure simulée");
    const v1 = getProduct(s.p.id, s.product.id).version;
    // Même exécution reprise : l'étape acquise (clé 0:0) n'est pas réécrite.
    one("UPDATE syna_runs SET status='queued', step=0 WHERE id=? RETURNING 1", r.id);
    await fr(() => runAgent(r.id, r.job_id!, { reason: async () => (getRun(r.id)!.step === 1 ? { message: "", actions: [{ tool: "catalogue.update", args: { productId: s.product.id, variants: [{ options: ["Sable"], price: 41 }] } }], done: false } : { message: "OK", actions: [], done: true }) }));
    expect(getProduct(s.p.id, s.product.id).version).toBe(v1);
    expect(getProduct(s.p.id, s.product.id).variants.find((v) => v.options[0] === "Sable")!.price).toBe(4100);
  });

  it("vidéo de référence jointe : plans mesurés, rythme repris par le montage publicitaire", async () => {
    const s = await shop("rythme");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "syna-ref-"));
    const ref = path.join(dir, "reference.mp4");
    // Trois plans nets : 1 s rouge, 2 s bleu, 1,5 s blanc.
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=320x240:d=1:r=25", "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=2:r=25", "-f", "lavfi", "-i", "color=c=white:s=320x240:d=1.5:r=25", "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0", "-pix_fmt", "yuv420p", ref]);
    const at = await saveAttachment(s.user, s.cid, { name: "reference.mp4", type: "video/mp4", data: fs.readFileSync(ref) });
    expect(at.analysis.shotCount).toBe(3);
    expect(at.analysis.shots.map((x: number) => Math.round(x * 2) / 2)).toEqual([1, 2, 1.5]);
    const images = all<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL LIMIT 3", s.p.id).map((x) => x.id);
    expect(images.length).toBe(3);
    await send(s.user, s.cid, "Fais une publicité vidéo avec le rythme de cette vidéo.", (step) => step === 0
      ? { actions: [{ tool: "video.montage", args: { purpose: "ad", aspect: "1:1", scenes: images.map((assetId) => ({ assetId })), line: "", cta: "", music: "pulse", rhythmFromAttachmentId: at.id } }], message: "", done: false }
      : { message: "Montage au rythme de la référence.", actions: [], done: true }, [at.id]);
    const toolMsg = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool'", s.cid).map((m) => JSON.parse(m.content_json));
    expect(toolMsg.find((m) => m.tool === "video.montage")?.summary).toMatch(/au rythme de ta vidéo de référence/);
    const change = one<{ after_json: string }>("SELECT after_json FROM syna_changes WHERE conversation_id=? AND module='vidéos'", s.cid)!;
    const { docKey, durations } = JSON.parse(change.after_json);
    expect(durations.map((x: number) => Math.round(x * 2) / 2)).toEqual([1, 2, 1.5]);
    const doc: any = latestVideo(s.p.id, docKey)!.doc;
    expect(doc.clips.map((c: any) => Math.round(c.durationS * 2) / 2)).toEqual([1, 2, 1.5]);
  });

  it("une création attendue qui échoue réveille SINA, qui voit l'échec et conclut (jamais bloquée)", async () => {
    const s = await shop("echec");
    const images = all<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL LIMIT 2", s.p.id).map((x) => x.id);
    const r = submitMessage(s.user, s.cid, { requestId: "echec-1", text: "Fais une petite vidéo." });
    let seen: any = null;
    const reason = async (call: any) => {
      const step = getRun(r.id)!.step - 1;
      if (step === 0) return { message: "", actions: [{ tool: "video.montage", args: { purpose: "organic", aspect: "1:1", scenes: images.map((assetId) => ({ assetId })), line: "", cta: "", music: "none" } }], done: false };
      seen = [...(call.history ?? []), call.prompt].join("\n");
      return { message: "Le rendu a échoué ; je vous propose de relancer.", actions: [], done: true };
    };
    await fr(() => runAgent(r.id, r.job_id!, { reason }));
    const waiting = getRun(r.id)!;
    expect(waiting.status).toBe("waiting_jobs");
    const [render] = JSON.parse(waiting.waiting_jobs);
    one("UPDATE jobs SET status='failed', error='rendu impossible (simulé)' WHERE id=? RETURNING 1", render);
    // La tâche avait déjà dépensé avant d'échouer (essais réels du 7 novembre : 0,29 € puis 0,95 € dits « non débités »).
    one("INSERT INTO ai_calls(id,created_at,user_id,project_id,job_id,task,provider,requested_model,unit,cost,status) VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING 1", `cout-${render}`, Date.now(), s.user.id, s.p.id, render, "strategy", "anthropic", "test", "request", 290_000, "ok");
    await fr(() => runAgent(r.id, getRun(r.id)!.job_id!, { reason }));
    expect(getRun(r.id)!.status).toBe("done");
    expect(seen).toContain("jobs.wait");
    expect(seen).toContain("ÉCHEC");
    const waitMsg = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool'", s.cid).map((m) => JSON.parse(m.content_json)).find((m) => m.tool === "jobs.wait")!;
    expect(waitMsg.summary).toMatch(/Coût réellement dépensé par la tâche en échec : ≈.\d+(,\d)?.% de ton budget IA\./);
    expect(waitMsg.hint).toMatch(/ne dis jamais que rien n'a été débité/); // consigne pour SINA seule
    expect(waitMsg.data[0].coutReelMicro).toBe(290_000);
  });

  it("pendant une création en arrière-plan, le client peut parler à SINA ; le résultat n'est présenté qu'une fois sa réponse finie", async () => {
    const s = await shop("arriere-plan");
    const images = all<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL LIMIT 2", s.p.id).map((x) => x.id);
    const events = () => all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='event'", s.cid).map((m) => JSON.parse(m.content_json).kind);
    const r1 = submitMessage(s.user, s.cid, { requestId: "fond-1", text: "Fais une petite vidéo." });
    await fr(() => runAgent(r1.id, r1.job_id!, { reason: async () => ({ message: "", actions: [{ tool: "video.montage", args: { purpose: "organic", aspect: "1:1", scenes: images.map((assetId) => ({ assetId })), line: "", cta: "", music: "none" } }], done: false }) }));
    expect(getRun(r1.id)!.status).toBe("waiting_jobs");
    const [render] = JSON.parse(getRun(r1.id)!.waiting_jobs);
    // Dans le fil : une création tourne en arrière-plan, et le client peut écrire.
    let view = await fr(() => threadView(s.user, s.cid));
    expect(view.background).toBe(true);
    expect(view.run).toMatchObject({ id: r1.id, status: "waiting_jobs" });

    // Un nouveau message est accepté (aucun refus « SINA travaille encore »), et la création n'est ni annulée ni oubliée.
    const r2 = submitMessage(s.user, s.cid, { requestId: "fond-2", text: "Au fait, je livre en 48 heures." });
    expect(r2.id).not.toBe(r1.id);
    expect(r2.status).toBe("queued");
    expect(getRun(r1.id)!.status).toBe("waiting_jobs");
    expect(JSON.parse(getRun(r1.id)!.waiting_jobs)).toEqual([render]);
    expect(events()).not.toContain("pending_dropped");
    // Le même message renvoyé (même identifiant) ne crée pas une seconde demande.
    expect(submitMessage(s.user, s.cid, { requestId: "fond-2", text: "Au fait, je livre en 48 heures." }).id).toBe(r2.id);
    // Pendant que SINA lui répond, la vue montre cette réponse en cours (plus « arrière-plan seul »), et un autre
    // message attend son tour : là, c'est bien le refus 409.
    view = await fr(() => threadView(s.user, s.cid));
    expect(view.background).toBe(false);
    expect(view.run).toMatchObject({ id: r2.id });
    let refused: any = null;
    try { await fr(() => submitMessage(s.user, s.cid, { requestId: "fond-3", text: "Et aussi…" })); } catch (e) { refused = e; }
    expect(refused?.status).toBe(409);
    expect(String(refused?.message)).toMatch(/SINA travaille encore sur ta demande précédente/);

    // La création se termine alors que SINA n'a pas fini de répondre : la demande en attente ne reprend pas encore.
    one("UPDATE jobs SET status='done' WHERE id=? RETURNING 1", render);
    let early = false;
    const held = await fr(() => runAgent(r1.id, getRun(r1.id)!.job_id!, { reason: async () => { early = true; return { message: "Ta vidéo est prête.", actions: [], done: true }; } }));
    expect(early).toBe(false);
    expect(held).toMatchObject({ runId: r1.id, waiting: [render] });
    expect(getRun(r1.id)!.status).toBe("waiting_jobs"); // elle reste « en attente » pendant qu'elle surveille
    expect(JSON.parse(getRun(r1.id)!.waiting_jobs)).toEqual([render]);
    expect(all("SELECT 1 FROM syna_messages WHERE conversation_id=? AND role='tool' AND content_json LIKE '%jobs.wait%'", s.cid)).toEqual([]);

    // SINA répond au client : son contexte lui dit qu'une création tourne, et qu'elle n'a rien à relancer.
    let during = "";
    await fr(() => runAgent(r2.id, r2.job_id!, { reason: async (call) => { during = call.context ?? ""; return { message: "C'est noté : livraison en 48 heures. Je te préviens dès que ta vidéo est prête.", actions: [], done: true }; } }));
    expect(during).toMatch(/^# Une création est en cours en arrière-plan\n/);
    expect(during).toMatch(/Tu n'as rien à relancer : n'appelle AUCUN outil de création, et ne présente jamais un résultat que tu n'as pas encore\./);
    expect(during).toMatch(/réponds d'abord à ce qu'il dit/);
    expect(getRun(r2.id)!.status).toBe("done");
    expect(getRun(r1.id)!.status).toBe("waiting_jobs");
    view = await fr(() => threadView(s.user, s.cid));
    expect(view.background).toBe(true);
    expect(view.run).toMatchObject({ id: r1.id });

    // Sa réponse finie, la demande en attente reprend et présente le résultat ; plus de note d'arrière-plan.
    let after = "", seen = "";
    await fr(() => runAgent(r1.id, getRun(r1.id)!.job_id!, { reason: async (call) => { after = call.context ?? ""; seen = [...(call.history ?? []), call.prompt].join("\n"); return { message: "Ta vidéo est prête.", actions: [], done: true }; } }));
    expect(seen).toContain("jobs.wait");
    expect(seen).toContain("Au fait, je livre en 48 heures."); // elle a tout le fil sous les yeux, sa réponse comprise
    expect(after).not.toMatch(/Une création est en cours en arrière-plan/);
    expect(getRun(r1.id)!.status).toBe("done");
    view = await fr(() => threadView(s.user, s.cid));
    expect(view.background).toBe(false);
    // Tout est fini : le client écrit de nouveau sans attendre.
    expect(submitMessage(s.user, s.cid, { requestId: "fond-4", text: "Merci !" }).status).toBe("queued");
  });

  it("un refus pendant le devis d'un outil est lu par SINA, l'exécution continue", async () => {
    const s = await shop("refus");
    let seen = "";
    // Un outil payant dont le devis échoue (les outils du Pilote, qui servaient d'exemple, ont été retirés au lot 3).
    const { getTool } = await import("@/lib/syna-agent/registry");
    const tool0 = getTool("angles.propose")!, estimate = tool0.estimate;
    tool0.estimate = () => { throw new Error("L'étape précédente doit d'abord être validée."); };
    try {
      const run = await send(s.user, s.cid, "Lance mes angles.", (step) => step === 0
        ? { message: "", actions: [{ tool: "angles.propose", args: {} }], done: false }
        : (seen = "vu", { message: "L'étape précédente doit d'abord être validée : voulez-vous que je la valide ?", actions: [], question: { text: "Je valide l'étape précédente ?", choices: ["Oui", "Non"] }, done: false }));
      expect(run.status).toBe("waiting_user");
      expect(seen).toBe("vu");
      const tool = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool'", s.cid).map((m) => JSON.parse(m.content_json)).find((m) => m.tool === "angles.propose");
      expect(tool.ok).toBe(false);
      expect(tool.summary).toMatch(/Refus avant exécution/);
    } finally { tool0.estimate = estimate; }
  });


  it("maquettes images : refusées sans identité visuelle, puis une planche par direction avec logo et photo en références", async () => {
    const s = await shop("maquettes");
    const { run: dbRun } = await import("@/lib/db");
    const brand = loadProject(s.p.id).brand as any;
    dbRun("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ ...brand, logo: { ...(brand?.logo ?? {}), assetId: null } }), s.p.id);
    const refused = await send(s.user, s.cid, "Fais-moi les maquettes.", (step) => step === 0 ? { message: "", actions: [{ tool: "site.mockup_images", args: { directions: [{ name: "Urbain", style: "sobre" }] } }], done: false } : { message: "Il faut d'abord l'identité.", actions: [], done: true });
    expect(refused.status).toBe("done");
    expect(mockupCalls.n).toBe(0);
    const failed = all<any>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool'", s.cid).map((r) => JSON.parse(r.content_json)).find((c) => c.tool === "site.mockup_images");
    expect(failed.ok).toBe(false);
    expect(failed.summary).toMatch(/identité visuelle|brand.create/);
    const logoId = one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND role='logo' ORDER BY created_at LIMIT 1", s.p.id)!.id;
    dbRun("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ ...brand, logo: { ...(brand?.logo ?? {}), assetId: logoId } }), s.p.id);
    const before = all<any>("SELECT id FROM assets WHERE project_id=? AND role='mockup'", s.p.id).length;
    const asked = await send(s.user, s.cid, "Maintenant les maquettes.", (step) => step === 0 ? { message: "", actions: [{ tool: "site.mockup_images", args: { directions: [{ name: "Urbain", style: "sobre et contrasté" }, { name: "Voyage", style: "chaleureux" }] } }], done: false } : { message: "Voici les deux maquettes.", actions: [], done: true });
    // Création payante : rien ne part avant l'accord du client sur la carte de prix.
    expect(asked.status).toBe("waiting_confirmation");
    expect(mockupCalls.n).toBe(0);
    decidePending(s.user, s.cid, { pendingId: JSON.parse(asked.pending_json!).id, approve: true });
    await fr(() => runAgent(asked.id, getRun(asked.id)!.job_id!, { reason: async () => ({ message: "Voici les deux maquettes.", actions: [], done: true }) }));
    const done = getRun(asked.id)!;
    // Le premier refus et la génération validée ont des identifiants aléatoires. Lire la réponse du tour approuvé.
    const toolMsgs = all<any>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND run_id=? AND role='tool' ORDER BY seq", s.cid, asked.id).map((r) => JSON.parse(r.content_json)).filter((c) => c.tool === "site.mockup_images");
    expect(toolMsgs.at(-1).ok).toBe(true);
    expect(done.status).toBe("done");
    expect(mockupCalls.n).toBe(2);
    expect(mockupCalls.refs.every((n) => n >= 1)).toBe(true);
    expect(mockupCalls.prompts[0]).toMatch(/Accueil.*Fiche produit.*Panier/);
    const assets = all<any>("SELECT id, meta FROM assets WHERE project_id=? AND role='mockup'", s.p.id);
    expect(assets.length - before).toBe(2);
    const view = threadView(s.user, s.cid) as any;
    expect(JSON.stringify(view)).toContain("maquette 1 — Urbain");
  });

  it("le droit au projet est relu : un autre compte ne peut pas lire ni écrire dans le fil", async () => {
    const s = await shop("droits");
    const other = await createUser(`intrus-${Date.now()}@test.fr`, "motdepasse-test", "X");
    expect(() => threadView(other as any, s.cid)).toThrow();
    expect(() => submitMessage(other as any, s.cid, { requestId: "x", text: "Supprime tout" })).toThrow();
  });

  it("étape 6 : la phrase « je ne peux pas vérifier le rendu » est retirée (l'image est jointe ; essais réels du 8 novembre)", async () => {
    const { withoutBlindClaim } = await import("@/lib/syna-agent/loop");
    expect(withoutBlindClaim("La retouche est faite. Je ne peux pas confirmer à l'œil la nouvelle image : ouvre-la dans Fichiers. Le coût est de 0,2 %."))
      .toBe("La retouche est faite. Le coût est de 0,2 %.");
    expect(withoutBlindClaim("La retouche est faite. Donc je ne peux pas confirmer les changements.")).toBe("La retouche est faite.");
    expect(withoutBlindClaim("Le panier est refait. Je ne peux pas le vérifier à l'œil.")).toBe("Le panier est refait.");
    expect(withoutBlindClaim("C'est fait. Je ne vois pas les rendus ici : ouvre B02 dans Fichiers.")).toBe("C'est fait.");
    expect(withoutBlindClaim("Je ne peux pas vérifier le rendu ici.")).toBe("Je ne peux pas vérifier le rendu ici."); // jamais un message vide
    expect(withoutBlindClaim("Le journal est empilé. Les petits caractères du pied de page sont difficiles à lire.")).toBe("Le journal est empilé. Les petits caractères du pied de page sont difficiles à lire.");
  });
});
