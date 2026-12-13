import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import type { ToolContext } from "@/lib/syna-agent/types";
import type { StepOutput } from "@/lib/syna-agent/loop";
import type { LlmCall } from "@/lib/ai/llm";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), usePathname: () => "/studio/essai/pilote" }));

describe("Mémoire d’entreprise de SINA, sans fournisseur", async () => {
  const { account, project, emptySpend } = await import("./conversation209-fixtures");
  const { id, run, now, one } = await import("@/lib/db");
  const { loadProject } = await import("@/lib/projects");
  const { createProduct, updateProduct, getProduct } = await import("@/lib/products/catalog");
  const { saveShopOffers } = await import("@/lib/syna-agent/product-features");
  const { addNotes, corrigerFiche, ficheDuFil, ficheOf } = await import("@/lib/syna-agent/fiche");
  const { getTool, toolVisible } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { companyMemory, companyContext } = await import("@/lib/syna-agent/company-memory");
  const { businessAdvice } = await import("@/lib/syna-agent/memory-domains");
  const { priceAlerts } = await import("@/lib/syna-agent/price-impact");
  const { visualLibrary, changeVisual, referenceImages } = await import("@/lib/syna-agent/visual-memory");
  const { productReferences } = await import("@/lib/image-v2/engine");
  const { productReferences: videoRefs } = await import("@/lib/video-v2/creative-memory");
  const { saveAsset } = await import("@/lib/library");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { addMessage, getRun, pendingOf, createRun, updateRun } = await import("@/lib/syna-agent/store");
  const { submitMessage, runAgent, decidePending } = await import("@/lib/syna-agent/loop");
  const { dashboardOf } = await import("@/lib/syna-agent/dashboard");
  const { ProjectDashboard } = await import("@/components/studio/project-dashboard");
  const { lookup } = await import("@/lib/syna-agent/recall");
  const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const done: StepOutput = { message: "Je t’écoute.", actions: [], done: true };
  const action = (intent: StepOutput["intent"], tool: string, args: Record<string, unknown> = {}): StepOutput => ({
    intent,
    message: "",
    done: false,
    actions: [{ tool, args }],
  });
  async function setup(withBrand = false) {
    const user = await account();
    const pid = withBrand ? (await import("./image-v2-fixtures")).seedImageFixture(user.id, "hightech") : (project(user) as string);
    if (withBrand) (await import("@/lib/project-subscriptions")).grantProjectPlan(pid, "dominer");
    const cid = threadFor(user, pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), attachment: () => null };
    const call = (name: string, args: object = {}, context = ctx) =>
      fr(() => {
        const t = getTool(name)!;
        return t.run(context, t.args.parse(args));
      });
    const send = async (text: string, fn: (n: number, c: LlmCall) => StepOutput) => {
      const r = submitMessage(user, cid, { requestId: id(), text });
      let n = 0;
      await fr(() => runAgent(r.id, r.job_id!, { reason: async (c) => fn(n++, c) }));
      return getRun(r.id)!;
    };
    const post = (caption: string, status = "draft", title = "Conseil") => {
      const key = id();
      run(
        "INSERT INTO posts(id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES(?,?,'instagram','image',?,?,?,?,?)",
        key,
        pid,
        status,
        title,
        caption,
        now(),
        now(),
      );
      return key;
    };
    return { user, pid, cid, ctx, call, send, post };
  }
  it("retrouve le dossier après six mois et sépare les entreprises et les sujets", async () => {
    const a = await setup(),
      b = await setup();
    addNotes(a.cid, [
      { sujet: "Provenance", value: "Les abricots viennent de Nyons.", domaine: "offre" },
      { sujet: "Ambiance", value: "Je refuse le fluo qui masque le fruit.", genre: "refuse", portee: "images", domaine: "identite" },
    ]);
    addNotes(b.cid, [{ sujet: "Provenance", value: "Autre société confidentielle" }]);
    const old = createRun({ conversationId: a.cid, userId: a.user.id, projectId: a.pid, requestId: id() });
    updateRun(old.id, { status: "done" });
    run("UPDATE syna_runs SET updated_at=? WHERE id=?", now() - 180 * 86400000, old.id);
    const before = emptySpend();
    const data = companyMemory(a.pid);
    expect(data.sections).toHaveLength(10);
    expect(data.sections.find((x) => x.key === "identite")?.entries[0]).toMatchObject({ state: "refused", scope: "images" });
    expect(JSON.stringify(data)).not.toContain("confidentielle");
    expect(companyContext(a.pid, "Bonjour", id())).toContain("Reprise");
    expect(JSON.stringify((await a.call("memory.brief", { domaine: "offre" })).data)).toContain("Nyons");
    expect(JSON.stringify((await a.call("memory.brief", { domaine: "offre" })).data)).not.toContain("fluo");
    await expect(a.call("memory.brief", {}, { ...a.ctx, projectId: b.pid })).rejects.toThrow();
    expect(emptySpend()).toEqual(before);
  });
  it("borne la sélection sans perdre une ancienne référence ni une correction", async () => {
    const a = await setup();
    addNotes(a.cid, [{ sujet: "Verrerie", value: "Verre satiné de Sars", domaine: "offre" }]);
    addNotes(
      a.cid,
      Array.from({ length: 60 }, (_, i) => ({ sujet: "Note " + i, value: "Description " + i + " du conditionnement. ".repeat(9) })),
    );
    const full = ficheDuFil(a.cid, a.pid);
    const short = ficheDuFil(a.cid, a.pid, { text: "Quelle verrerie pour mes pots ?", phase: 2 });
    expect(short.length).toBeLessThan(full.length / 2);
    expect(short).toContain("satiné de Sars");
    addMessage(a.cid, "user", { text: "Verre satiné de Sars" });
    addMessage(a.cid, "user", { text: "Verre de Biot" });
    addNotes(a.cid, [{ sujet: "Verrerie", value: "Verre de Biot" }]);
    expect(lookup(a.ctx, { query: "Sars" })).toEqual([]);
    corrigerFiche(a.pid, { type: "note", sujet: "Verrerie", value: "Verre soufflé de Biot" });
    expect(companyMemory(a.pid).sections.find((s) => s.key === "offre")?.entries[0]).toMatchObject({
      state: "corrected",
      value: "Verre soufflé de Biot",
    });
    corrigerFiche(a.pid, { type: "note", sujet: "Verrerie", value: null });
    expect(JSON.stringify(companyMemory(a.pid))).not.toContain("Biot");
    expect(businessAdvice("plombier", true, 0)).toContain("déplacement");
    expect(businessAdvice("coiffure", true, 0)).toContain("rendez-vous");
    expect(businessAdvice("Confitures", false, 1)).toContain("ingrédients");
    expect(businessAdvice("Vêtements", false, 2)).toContain("variantes");
  });
  it("met à jour les informations commerciales et ne diffuse pas une adresse discrète", async () => {
    const a = await setup();
    const { saveCompany } = await import("@/lib/syna-agent/activity");
    saveCompany(a.pid, {
      legalName: "Maison Bleue",
      address: "7, rue de la maison",
      addressDiscreet: true,
      shipping: "Relais offert dès 50 €",
    });
    const memory = companyMemory(a.pid);
    expect(JSON.stringify(memory)).toContain("Maison Bleue");
    expect(JSON.stringify(memory)).not.toContain("7, rue de la maison");
    expect(memory.sections.find((x) => x.key === "commerce")?.entries).toContainEqual(
      expect.objectContaining({ value: "Relais offert dès 50 €" }),
    );
    const r = await a.send("Aide-moi à choisir un coffret.", () => ({
      message: "",
      question: { text: "Pour quelle occasion ?" },
      actions: [],
      done: false,
    }));
    expect(r.status).toBe("waiting_user");
    expect(companyMemory(a.pid).resume.question).toBe("Pour quelle occasion ?");
    addNotes(a.cid, [{ sujet: "Livraison", value: "À domicile", domaine: "commerce" }]);
    corrigerFiche(a.pid, { type: "note", sujet: "Livraison", value: "À domicile", domaine: "offre" });
    expect(ficheOf(a.cid).notes[0].domaine).toBe("offre");
  });
  it("bloque une modification pendant une simulation, y compris au tour suivant", async () => {
    const a = await setup(),
      p = createProduct(a.pid, { title: "Sac Alba", price: 14900 });
    const write = action("action", "catalogue.update", { productId: p.id, expectedVersion: p.version, fields: { price: 129 } });
    const r = await a.send("Et si je passais à 129 € ?", (n) =>
      n ? write : action("exploration", "project.impact", { productId: p.id, price: 129 }),
    );
    expect(r.status).toBe("done");
    expect(getProduct(a.pid, p.id).data.price).toBe(14900);
    expect(lookup(a.ctx, { query: "passais" })[0]?.source).toBe("discussion");
    expect(lookup(a.ctx, { query: "passais" }, true)).toEqual([]);
    await a.send("Je préfère le bleu.", () => ({ ...write, intent: "preference" }));
    expect(getProduct(a.pid, p.id).data.price).toBe(14900);
    await a.send("Je préfère le bleu.", (n) =>
      n
        ? done
        : action("preference", "start.note", {
            notes: [{ genre: "aime", sujet: "Couleur", value: "Je préfère le bleu.", domaine: "identite" }],
          }),
    );
    expect(ficheOf(a.cid).notes[0]).toMatchObject({ genre: "aime", domaine: "identite" });
    expect(toolVisible("memory.brief", { discussion: true, inJourney: false, legacyMockups: false })).toBe(true);
    expect(toolVisible("memory.visual", { discussion: true, inJourney: false, legacyMockups: false })).toBe(false);
  });
  it("une décision n’est enregistrée qu’après lecture et accord, une préférence ne l’écrase pas en silence", async () => {
    const a = await setup(),
      text = "Je valide la livraison le samedi.";
    const args = { notes: [{ sujet: "Livraison", value: text, decision: true, domaine: "commerce" }] };
    const r = await a.send(text, () => action("decision", "start.note", args));
    expect(r.status).toBe("waiting_confirmation");
    expect(ficheOf(a.cid).notes).toHaveLength(0);
    expect((await a.call("start.note", args)).ok).toBe(false);
    const pending = pendingOf(r)!;
    expect(pending.preview).toContain(text);
    decidePending(a.user, a.cid, { pendingId: pending.id, approve: true });
    await fr(() => runAgent(r.id, getRun(r.id)!.job_id!, { reason: async () => done }));
    expect(ficheOf(a.cid).notes[0]).toMatchObject({ decision: true, value: text });
    const next = await a.send("Le vendredi serait mieux.", () =>
      action("preference", "start.note", { notes: [{ sujet: "Livraison", value: "Le vendredi serait mieux.", genre: "aime" }] }),
    );
    expect(next.status).toBe("waiting_confirmation");
    expect(ficheOf(a.cid).notes[0].value).toBe(text);
    corrigerFiche(a.pid, { type: "note", sujet: "Livraison", value: "Le mercredi." });
    decidePending(a.user, a.cid, { pendingId: pendingOf(next)!.id, approve: true });
    await fr(() => runAgent(next.id, getRun(next.id)!.job_id!, { reason: async () => done }));
    expect(ficheOf(a.cid).notes[0].value).toBe("Le mercredi.");
  });
  it("simule le prix, les lots et le pack fixe et détecte seulement les mentions actives", async () => {
    const a = await setup(),
      b = await setup(),
      p = createProduct(a.pid, { title: "Sac Alba", price: 14900 });
    saveShopOffers(a.pid, {
      packs: [
        { nom: "Duo", quantite: 2, remisePct: 15 },
        { nom: "Fixe", quantite: 2, prixCentimes: 24000 },
      ],
      quantity: { kind: "lots", tiers: [{ qty: 3, pct: 10 }] },
    });
    const post = a.post("Sac Alba à 149,00 €", "scheduled", "Guide Alba");
    a.post("Sac Alba à 1149 €, 1 149 €, 149,90 € ou 149 USD.");
    a.post("Ancienne annonce à 149 euros", "cancelled");
    a.post("Un autre prix à 149 EUR");
    a.post("Sac Alba 149 €", "published");
    b.post("Sac Alba à 149 €");
    for (const [v, caption] of [
      [1, "Sac Alba 149 €"],
      [2, "Sac Alba 129 €"],
    ]) {
      run(
        "INSERT INTO ad_documents(id,project_id,doc_key,version,source,doc_json,created_at) VALUES(?,?,'ad',?,'user',?,?)",
        id(),
        a.pid,
        v,
        JSON.stringify({ caption }),
        now(),
      );
    }
    const article = id();
    run(
      "INSERT INTO blog_articles(id,project_id,user_id,title,body_html,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
      article,
      a.pid,
      a.user.id,
      "Guide",
      "<p>Sac Alba à 149&nbsp;&euro;</p>",
      now(),
      now(),
    );
    expect((await a.call("project.impact", { productId: p.id, price: 129 })).data).toMatchObject({
      simulation: { mentions: expect.arrayContaining([expect.objectContaining({ area: "blog", id: article, linked: true })]) },
    });
    run("UPDATE blog_articles SET deleted_at=? WHERE id=?", now(), article);
    const result = await a.call("project.impact", { productId: p.id, price: 129 });
    expect(result.data).toMatchObject({
      simulation: {
        previous: 14900,
        current: 12900,
        delta: -2000,
        percent: -13.42,
        discountsConfirmed: false,
        packs: [{ current: 21930, savings: 3870 }, { current: 24000, fixed: true }, { current: 34830 }],
      },
    });
    expect((result.data as { simulation: { mentions: unknown[] } }).simulation.mentions).toHaveLength(3);
    expect(getProduct(a.pid, p.id).data.price).toBe(14900);
    updateProduct(a.pid, p.id, { price: 12900 });
    expect(priceAlerts(a.pid)).toHaveLength(2);
    expect(priceAlerts(a.pid)[0]).toMatchObject({ linked: true, id: post, current: 12900 });
    expect(priceAlerts(b.pid)).toEqual([]);
    const html = renderToStaticMarkup(h(ProjectDashboard, { data: dashboardOf(a.pid)! }));
    expect(html).toContain('data-memory-state="conflict"');
    expect(html).toContain("data-sina-memory");
    run("UPDATE posts SET caption='Plus de montant' WHERE id=?", post);
    expect(priceAlerts(a.pid)).toHaveLength(1);
    updateProduct(a.pid, p.id, { price: 14900 });
    // Le rétablissement retire les alertes 149. L'annonce courante restée à 129 est à vérifier à son tour.
    expect(priceAlerts(a.pid)).toMatchObject([{ area: "publicites", previous: 12900, current: 14900 }]);
    run("UPDATE ad_documents SET doc_json='{}' WHERE project_id=? AND version=2", a.pid);
    expect(priceAlerts(a.pid)).toEqual([]);
    expect(one<{ status: string }>("SELECT status FROM posts WHERE id=?", post)?.status).toBe("scheduled");
  });
  it("ne classe que des mesures comparables et sépare déclarations et statistiques", async () => {
    const a = await setup();
    addNotes(a.cid, [{ sujet: "Ventes", value: "J’ai vendu 20 pots", domaine: "resultats" }]);
    expect(companyContext(a.pid, "Quelles performances ?", id())).toContain("Pas de mesure");
    const metric = (status: string, source: string, value: number) =>
      run(
        "INSERT INTO post_metrics(post_id,metric,value,source,fetched_at) VALUES(?,'views',?,?,?)",
        a.post("Texte", status, "Recette " + value),
        value,
        source,
        now(),
      );
    metric("draft", "api", 9999);
    metric("published", "api", 23);
    metric("published", "manuel", 89);
    expect(companyMemory(a.pid).opportunity).toBeNull();
    metric("published", "api", 51);
    const m = companyMemory(a.pid);
    expect(m.opportunity).toMatchObject({ top: { value: 51 }, other: { value: 23 }, count: 2 });
    expect(m.sections.find((s) => s.key === "resultats")?.entries.map((e) => e.state)).toEqual([
      "client",
      "measured",
      "measured",
      "measured",
    ]);
    expect(renderToStaticMarkup(h(ProjectDashboard, { data: dashboardOf(a.pid)! }))).toContain('data-memory-state="idea"');
  });
  it("un devis image expiré ou sans accord ne peut pas être remplacé par une autre demande", async () => {
    const a = await setup(true);
    const settings = await import("@/lib/settings"),
      cfg = await import("@/lib/ai/config");
    const { MEDIA_MODELS } = await import("@/lib/ai/media-models");
    const saved = settings.getJsonSetting("ai.media.models", {}),
      date = settings.getSetting("ai.prices.checkedAt");
    const mock = vi.spyOn(cfg, "activeProviderKey").mockReturnValue("SIMULATION");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        throw Error("Aucun appel réseau");
      }),
    );
    try {
      settings.setSetting("ai.prices.checkedAt", String(Date.now()));
      settings.setJsonSetting(
        "ai.media.models",
        Object.fromEntries(MEDIA_MODELS.map((m) => [m.provider + ":" + m.model, { enabled: true, confirmedAt: Date.now() }])),
      );
      const args = { kind: "ambiance", topic: "Un atelier de poterie vide", count: 1 };
      const r = await a.send("Prépare cette image.", (n) => (n ? done : action("action", "images.generate", args)));
      const pending = pendingOf(r)!;
      expect(pending).toMatchObject({ reason: "cost", tool: "images.generate" });
      const ctx = { ...a.ctx, runId: r.id };
      const q = one<{ token: string }>("SELECT token FROM syna_image_quotes WHERE run_id=?", r.id)!;
      expect(q.token.length).toBeGreaterThan(30);
      expect(JSON.stringify(pending)).not.toContain(q.token);
      await expect(a.call("images.generate", args, ctx)).rejects.toThrow();
      decidePending(a.user, a.cid, { pendingId: pending.id, approve: true });
      await expect(a.call("images.generate", { ...args, topic: "Autre demande" }, ctx)).rejects.toThrow();
      run("UPDATE syna_image_quotes SET expires_at=1 WHERE run_id=?", r.id);
      await expect(a.call("images.generate", args, ctx)).rejects.toThrow();
      expect(one("SELECT id FROM jobs WHERE project_id=? AND type='image.v2'", a.pid)).toBeFalsy();
    } finally {
      settings.setJsonSetting("ai.media.models", saved);
      settings.setSetting("ai.prices.checkedAt", date ?? "");
      mock.mockRestore();
      vi.unstubAllGlobals();
    }
  });
  it("garde les références vérifiées, les refus et les versions dans les limites du projet", async () => {
    const a = await setup(),
      b = await setup(),
      p = loadProject(a.pid);
    const bytes = await sharp({ create: { width: 96, height: 96, channels: 3, background: "#ff9633" } })
      .png()
      .toBuffer();
    const asset = async (name: string) => {
      const f = await saveAsset({
        userId: a.user.id,
        projectId: a.pid,
        name,
        role: "original",
        origin: "generated",
        data: bytes,
        mime: "image/png",
      });
      run(
        "UPDATE assets SET origin='upload',meta=? WHERE id=?",
        JSON.stringify({ triage: { plain: true }, verification: { etat: "verifiee", at: now() } }),
        f.id,
      );
      return f;
    };
    const first = await asset("ancien.png"),
      chosen = await asset("courant.png");
    const input = { assetId: chosen.id, version: chosen.version, choice: "reference" as const, reason: "Respecter le flacon" };
    expect(() => changeVisual(loadProject(b.pid), input)).toThrow();
    changeVisual(p, input);
    expect(productReferences(a.pid)).toEqual([chosen.id]);
    expect(videoRefs(a.pid)[0].assetId).toBe(chosen.id);
    expect((await referenceImages(p, 2))[0]?.label).toContain(chosen.name);
    const stale = await a.send("Écarte cette photo.", () => action("action", "memory.visual", { ...input, choice: "exclude" }));
    changeVisual(p, { ...input, reason: "Dernier choix de la fiche" });
    decidePending(a.user, a.cid, { pendingId: pendingOf(stale)!.id, approve: true });
    await fr(() => runAgent(stale.id, getRun(stale.id)!.job_id!, { reason: async () => done }));
    expect(visualLibrary(p, true)[0]).toMatchObject({ choice: "reference", reason: "Dernier choix de la fiche" });
    let count = 0;
    await a.send("Montre-moi la photo du flacon", (n, c) => {
      if (!n) count = c.images?.length ?? 0;
      return done;
    });
    expect(count).toBe(1);
    changeVisual(p, { ...input, choice: "exclude", reason: "Mauvaise étiquette" });
    expect(productReferences(a.pid)).toEqual([first.id]);
    expect(videoRefs(a.pid).some((r) => r.assetId === chosen.id)).toBe(false);
    expect(visualLibrary(p, true)[0]).toMatchObject({ choice: "exclude", reason: "Mauvaise étiquette" });
    expect(await referenceImages(p, 2)).toEqual([]);
    changeVisual(p, input);
    run("UPDATE assets SET version=version+1 WHERE id=?", chosen.id);
    expect(visualLibrary(p, true)[0].choice).toBe("stale");
    expect(await referenceImages(p, 2)).toEqual([]);
    expect(() => changeVisual(p, input)).toThrow();
    run("UPDATE assets SET meta=? WHERE id=?", JSON.stringify({ verification: { etat: "refusee" } }), first.id);
    expect(productReferences(a.pid)).toEqual([]);
    run("UPDATE assets SET deleted_at=? WHERE id=?", now(), chosen.id);
    expect(visualLibrary(p)).toEqual([]);
    const peach = await asset("peche.png"),
      apple = await asset("pomme.png");
    createProduct(a.pid, { title: "Nectar de pêche", images: [{ assetId: peach.id, alt: "Pêche" }] });
    createProduct(a.pid, { title: "Jus de pomme", images: [{ assetId: apple.id, alt: "Pomme" }] });
    const taste = { assetId: peach.id, version: peach.version, choice: "reference" as const, reason: "Respecter cette capsule" };
    expect((await a.call("memory.visual", taste)).ok).toBe(false);
    const mark = await a.send("Garde la pêche comme référence.", () => action("action", "memory.visual", taste));
    expect(mark.status).toBe("waiting_confirmation");
    const approval = pendingOf(mark)!;
    expect(approval.preview).toContain(peach.name);
    decidePending(a.user, a.cid, { pendingId: approval.id, approve: true });
    await fr(() => runAgent(mark.id, getRun(mark.id)!.job_id!, { reason: async () => done }));
    expect(visualLibrary(p, true)).toMatchObject([{ id: peach.id, choice: "reference" }]);
    expect(productReferences(a.pid)).toEqual([]);
    expect(productReferences(a.pid, "Mon jus de pomme")).toEqual([apple.id]);
    expect(productReferences(a.pid, "Mon nectar de peche")).toEqual([peach.id]);
    expect(await referenceImages(p, 2, "Photo du jus de pomme")).toEqual([]);
    expect(await referenceImages(p, 2, "Photo du nectar de pêche")).toHaveLength(1);
    changeVisual(p, { ...taste, choice: "reset" });
    expect(visualLibrary(p, true)).toEqual([]);
  });
});
