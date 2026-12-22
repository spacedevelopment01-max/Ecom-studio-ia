import { describe, it, expect } from "vitest";
import type { AdDocument } from "@/lib/ad-doc/types";
import type { CustomTheme } from "@/lib/syna-agent/custom-theme/theme";
import type { ToolContext } from "@/lib/syna-agent/types";
import type { StepOutput } from "@/lib/syna-agent/loop";
import type { LlmCall } from "@/lib/ai/llm";

process.env.STUDIO_SYNA_AGENT = "1";

describe("Étape 3 de SINA, actions entre les espaces du Studio", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, one, run, now, all } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { getProduct, createProduct, updateProduct } = await import("@/lib/products/catalog");
  const { loadProject, saveBrand } = await import("@/lib/projects");
  const { saveAsset, getAsset, createFolder } = await import("@/lib/library");
  const { getTool, toolVisible } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getRun, lastMessages, pendingOf } = await import("@/lib/syna-agent/store");
  const { runAgent, submitMessage, decidePending } = await import("@/lib/syna-agent/loop");
  const { dashboardOf } = await import("@/lib/syna-agent/dashboard");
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
    const send = async (text: string, discussion: boolean, fn: (n: number, call: LlmCall) => StepOutput) => {
      const r = submitMessage(user, cid, { requestId: id(), text, discussion });
      let n = 0;
      await fr(() => runAgent(r.id, r.job_id!, { reason: async (call) => fn(n++, call) }));
      return getRun(r.id)!;
    };
    const revisions = async () =>
      ((await tool("project.history")).data as { revisions: { revisionId: string; tool: string }[] }).revisions;
    async function approved(name: string, args: object) {
      return fr(async () => {
        const t = getTool(name)!,
          a = t.args.parse(args);
        return t.run({ ...ctx, approvedState: t.confirmationState!(ctx, a) }, a);
      });
    }
    const apply = (...edits: object[]) => approved("studio.apply", { edits });
    const undo = (...revisionIds: string[]) => approved("studio.undo", { revisionIds });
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
    return { user, pid, cid, ctx, tool, send, revisions, apply, undo, decide, image };
  }
  const done = { message: "Je t’écoute.", actions: [], done: true };
  const action = (tool: string, args: Record<string, unknown> = {}) => ({
    message: "",
    actions: [{ tool, args }],
    done: false,
  });

  const revisions = (cid: string) =>
    all<{ id: string; target: string }>(
      "SELECT id,target FROM syna_revisions WHERE conversation_id=? AND restored_at IS NULL AND tool='studio.apply' ORDER BY rowid",
      cid,
    );
  const price = (productId: string, percent = 15) => ({ kind: "price", productId, percent });
  const draft = async (s: Awaited<ReturnType<typeof setup>>, media: string[] = []) => {
    await s.tool("posts.draft", { title: "Guide", network: "instagram", format: "image", caption: "Nos fruits", media });
    return one<{ id: string; caption: string; status: string }>(
      "SELECT * FROM posts WHERE project_id=? ORDER BY rowid DESC LIMIT 1",
      s.pid,
    )!;
  };
  const brand = async (s: Awaited<ReturnType<typeof setup>>) => {
    const r = await s.tool("brand.save", { name: "Mûre", tagline: "En direct du verger" });
    expect(r.ok, r.summary).toBe(true);
    return loadProject(s.pid).brand!;
  };
  it("présente une seule carte, vérifie les variantes, met à jour la constellation et restaure deux cibles seulement", async () => {
    const s = await setup();
    const old = await s.image("ancien.png"),
      next = await s.image("nouveau.png");
    const b = await brand(s);
    saveBrand(s.pid, { ...b, validated: [], logo: { concept: "verger", status: "provided", assetId: old.id } });
    const gift = createProduct(s.pid, {
      title: "Coffret",
      price: 2000,
      options: [{ name: "Format", values: ["Duo", "Trio"] }],
      variants: [{ options: ["Trio"], price: 2490, stock: 12 }],
    });
    const jam = createProduct(s.pid, { title: "Framboise", price: 790 });
    const post = await draft(s);
    const edits = [
      { kind: "logo", assetId: next.id },
      { kind: "palette", colors: { primary: "#193644" } },
      { kind: "brand", field: "positioning", text: "Coffrets de saison" },
      price(gift.id),
      price(jam.id),
      { kind: "post", postId: post.id, caption: "Un écrin pour les fruits de saison" },
    ];
    const simulation = await s.tool("studio.preview", { edits });
    expect(simulation.ok).toBe(true);
    expect(JSON.stringify(simulation.data)).toContain("28,64\u00a0€");
    const request = await s.send("Change logo et couleurs, monte les tarifs de 15 % et adapte ce brouillon", false, (n) =>
      n ? done : action("studio.apply", { edits }),
    );
    const card = pendingOf(request);
    expect(card, JSON.stringify(lastMessages(s.cid, 3))).toMatchObject({ tool: "studio.apply", reason: "sensitive" });
    expect(card!.preview).toContain("20\u00a0€ → 23\u00a0€");
    expect(card!.preview).toContain("nouveau.png");
    expect(card!.items).toHaveLength(6);
    expect(card!.items![0].logos).toEqual([old.id, next.id]);
    expect(card!.items![1].swatches?.[1]).toContain("#193644");
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { StudioReview } = await import("@/components/studio/sina-review");
    const markup = renderToStaticMarkup(createElement(StudioReview, { items: card!.items!, undo: false }));
    expect(markup).toContain("data-sina-studio-review");
    expect(markup).toContain("/api/files/" + next.id);
    expect(markup).toContain("#193644");
    expect(
      await runAgent(request.id, request.job_id!, {
        reason: async () => {
          throw Error("appel interdit");
        },
      }),
    ).toMatchObject({ skipped: true });
    expect(getProduct(s.pid, gift.id).data.price).toBe(2000);
    expect(loadProject(s.pid).brand!.logo.assetId).toBe(old.id);
    expect(revisions(s.cid)).toHaveLength(0);
    await s.decide(request.id);
    expect(getProduct(s.pid, gift.id).data.price, JSON.stringify(lastMessages(s.cid, 2))).toBe(2300);
    expect(getProduct(s.pid, gift.id).variants.map((v) => v.price)).toEqual([null, 2864]);
    expect(getProduct(s.pid, jam.id).data.price).toBe(909);
    expect(loadProject(s.pid).brand!.positioning).toBe("Coffrets de saison");
    const { companyMemory } = await import("@/lib/syna-agent/company-memory");
    expect(JSON.stringify(companyMemory(s.pid))).toContain("Coffrets de saison");
    expect(all("SELECT * FROM syna_changes WHERE run_id=? AND verified=1", request.id)).toHaveLength(6);
    expect(loadProject(s.pid).brand!.logo.assetId).toBe(next.id);
    expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", post.id)?.caption).toMatch(/écrin/);
    const points = revisions(s.cid);
    expect(points).toHaveLength(6);
    expect(dashboardOf(s.pid)?.network?.reviews.some((x) => x.zone === "publications")).toBe(true);
    expect((await s.revisions()).filter((r) => r.tool === "studio.apply")).toHaveLength(6);
    const back = await s.send("Rétablis le premier logo et les prix du coffret uniquement.", false, (n) =>
      n ? done : { ...action("studio.undo", { revisionIds: [points[0].id, points[3].id] }), intent: "restauration" },
    );
    expect(pendingOf(back)?.preview).toContain("ancien.png");
    expect(pendingOf(back)?.preview).not.toContain("Framboise");
    await s.decide(back.id);
    expect(loadProject(s.pid).brand!.logo.assetId).toBe(old.id);
    expect(loadProject(s.pid).brand!.palette.primary).toBe("#193644");
    expect(getProduct(s.pid, gift.id).variants[1]).toMatchObject({ price: 2490, stock: 12 });
    expect(getProduct(s.pid, gift.id).data.price).toBe(2000);
    expect(getProduct(s.pid, jam.id).data.price).toBe(909);
    expect(revisions(s.cid)).toHaveLength(4);
    await expect(s.undo(points[0].id)).rejects.toThrow();
  });
  it("refuse les accords absents, modifiés, périmés et les autres projets", async () => {
    const s = await setup(),
      b = await setup();
    const p = createProduct(s.pid, { title: "Coffret", price: 2000 }),
      other = createProduct(b.pid, { title: "Coffret", price: 3500 });
    const t = getTool("studio.apply")!,
      args = { edits: [price(p.id)] };
    await expect(s.tool("studio.apply", args)).rejects.toThrow();
    const approvedState = t.confirmationState!(s.ctx, args);
    expect(() => t.run({ ...s.ctx, approvedState }, { edits: [price(p.id, 60)] })).toThrow();
    await expect(s.apply(price(other.id))).rejects.toThrow();
    expect(() => t.confirmationState!({ ...s.ctx, conversationId: b.cid }, args)).toThrow();
    const r = await s.send("Augmente le prix du coffret", false, (n) => (n ? done : action("studio.apply", args)));
    updateProduct(s.pid, p.id, { version: p.version, price: 3100 });
    await s.decide(r.id);
    expect(getProduct(s.pid, p.id).data.price).toBe(3100);
    expect(revisions(s.cid)).toHaveLength(0);
    expect(lastMessages(s.cid, 3).some((m) => m.content.ok === false)).toBe(true);
    await s.apply(price(p.id));
    const [rev] = revisions(s.cid);
    await expect(b.undo(rev.id)).rejects.toThrow();
    updateProduct(s.pid, p.id, { price: 3920 });
    await expect(s.undo(rev.id)).rejects.toThrow();
    expect(getProduct(s.pid, p.id).data.price).toBe(3920);
  });
  it("n’écrit rien après refus, pendant une discussion, dans un tour mixte ou si la cible est verrouillée", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Pot", price: 790 });
    await brand(s);
    const edits = [price(p.id), { kind: "brand", field: "tagline", text: "Été" }];
    const r = await s.send("Mets à jour", false, (n) => (n ? done : action("studio.apply", { edits })));
    await s.decide(r.id, false);
    const discussion = await s.send("On en parle seulement ?", true, (n) => (n ? done : action("studio.apply", { edits })));
    expect(pendingOf(discussion)).toBeNull();
    const mixed = await s.send("Modifie le prix et la signature", false, (n) =>
      n
        ? done
        : {
            message: "",
            done: false,
            actions: [
              { tool: "catalogue.update", args: { productId: p.id, fields: { price: 1 } } },
              { tool: "studio.apply", args: { edits } },
            ],
          },
    );
    expect(pendingOf(mixed)).toBeNull();
    run(
      "UPDATE agent_conversations SET state_json=json_set(state_json,'$.verrous.marque',json(?)) WHERE id=?",
      JSON.stringify({ pose: now(), preuve: "user", historique: [] }),
      s.cid,
    );
    const locked = await s.send("Change la signature", false, (n) => (n ? done : action("studio.apply", { edits })));
    expect(pendingOf(locked)).toBeNull();
    expect(locked.status).toBe("done");
    expect(getProduct(s.pid, p.id).data.price).toBe(790);
    expect(revisions(s.cid)).toHaveLength(0);
    expect(loadProject(s.pid).brand!.tagline).toBe("En direct du verger");
  });
  it("annule les écritures et le journal si le dernier élément échoue ou si une relecture diverge", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Pot", price: 800 }),
      post = await draft(s);
    for (const sql of [
      "SELECT RAISE(ABORT,'arrêt simulé')",
      "UPDATE studio_products SET data_json=json_set(data_json,'$.price',3) WHERE id='" + p.id + "'",
    ]) {
      run("CREATE TEMP TRIGGER echec AFTER UPDATE OF caption ON posts BEGIN " + sql + "; END");
      try {
        await expect(s.apply(price(p.id), { kind: "post", postId: post.id, caption: "Nouvelle légende" })).rejects.toThrow();
      } finally {
        run("DROP TRIGGER echec");
      }
      expect(getProduct(s.pid, p.id)).toEqual(p);
      expect(revisions(s.cid)).toHaveLength(0);
      expect(one("SELECT 1 FROM syna_price_changes WHERE project_id=?", s.pid)).toBeFalsy();
      expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", post.id)?.caption).toBe(post.caption);
    }
  });
  it("filtre les intentions et les arguments ambigus et interdit les doublons", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Pot", price: 790 });
    const scope = { inJourney: true, legacyMockups: false, discussion: true };
    for (const name of ["studio.apply", "studio.undo", "studio.render"]) expect(toolVisible(name, scope)).toBe(false);
    for (const name of ["studio.inspect", "studio.performance", "studio.preview"]) expect(toolVisible(name, scope)).toBe(true);
    expect(getTool("studio.apply")!.args.safeParse({ edits: [{ kind: "publish", postId: "x" }] }).success).toBe(false);
    expect(getTool("studio.apply")!.args.safeParse({ edits: [{ ...price(p.id), approvedState: "x" }] }).success).toBe(false);
    await expect(s.apply(price(p.id), price(p.id))).rejects.toThrow();
    await expect(s.apply({ ...price(p.id), price: 23 })).rejects.toThrow();
    expect(getProduct(s.pid, p.id)).toEqual(p);
  });
  it("relie le profil de services, deux textes sur le site et le rangement des médias sans changer les liens", async () => {
    const s = await setup("services");
    await s.tool("services.profile", {
      services: [
        { name: "Pose", duration: "1 h", price: "90 €" },
        { name: "Conseil", price: "35 €" },
      ],
    });
    const entries = (await s.tool("studio.inspect", { area: "services" })).data as { serviceId: string }[];
    const photo = await s.image("chantier.png"),
      folder = createFolder(s.pid, "Réalisations", null);
    const theme = await import("@/lib/syna-agent/custom-theme/theme");
    const uid = "s0000000a",
      uid2 = "s0000000b";
    const html = '<a href="/Pose" title="Pose"><span>Pose sous 48 h</span></a><script>var x="Pose"</script>';
    const wrap = (id: string, inside: string) => {
      const original = theme.sectionHtml({ id, uid } as Parameters<typeof theme.sectionHtml>[0]);
      const cls = original.match(/^\s*<(?:section|footer|header|div)\b[^>]*\bclass="([^"]*)"/)?.[1];
      return '<section class="' + cls + '">' + inside + "</section>";
    };
    theme.saveCustomTheme(s.pid, {
      version: 1,
      family: "classique",
      style: "x",
      header: null,
      footer: null,
      search: null,
      pages: [
        {
          key: "home",
          label: "Accueil",
          sections: [
            { uid, id: "tn-ouverture", html: wrap("tn-ouverture", html) },
            { uid: uid2, id: "tn-bande", html: wrap("tn-bande", "<p>Fais ton devis</p>") },
          ],
        },
      ],
    } as unknown as CustomTheme);
    function content(id: string) {
      return theme.sectionHtml(theme.findSection(theme.loadCustomTheme(s.pid)!, id)!.s);
    }
    await expect(s.apply({ kind: "site", uid, edits: [{ find: "/Pose", replace: "/ailleurs" }] })).rejects.toThrow();
    await expect(s.apply({ kind: "site", uid, edits: [{ find: "var x", replace: "var y" }] })).rejects.toThrow();
    const result = await s.apply(
      { kind: "service", serviceId: entries[0].serviceId, price: "110 €", duration: "1 h 30" },
      { kind: "service", serviceId: entries[1].serviceId, price: "45 €" },
      { kind: "site", uid, edits: [{ find: "Pose sous 48 h", replace: "Pose sur rendez-vous" }] },
      { kind: "site", uid: uid2, edits: [{ find: "Fais ton devis", replace: "Réserve ta visite" }] },
      { kind: "file", assetId: photo.id, name: "vitrine.png", folderId: folder.id },
    );
    expect(result.changes).toHaveLength(5);
    expect(content(uid)).toContain("Pose sur rendez-vous");
    expect(content(uid)).toContain('href="/Pose"');
    expect(content(uid2)).toContain("Réserve ta visite");
    expect(loadProject(s.pid).services.services.map((x) => x.price)).toEqual(["110 €", "45 €"]);
    expect(getAsset(photo.id)).toMatchObject({ name: "vitrine.png", folder_id: folder.id });
    const points = revisions(s.cid);
    await s.undo(points[0].id, points[2].id, points[4].id);
    expect(content(uid)).toContain("Pose sous 48 h");
    expect(content(uid2)).toContain("Réserve ta visite");
    expect(loadProject(s.pid).services.services.map((x) => x.price)).toEqual(["90 €", "45 €"]);
    expect(getAsset(photo.id)?.name).toBe("chantier.png");
  });
  it("conserve les brouillons, refuse les articles publiés, filtre les balises et n’invente aucune mesure", async () => {
    const s = await setup(),
      aid = id(),
      campaignId = id();
    run(
      "INSERT INTO blog_articles(id,project_id,user_id,title,body_html,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
      aid,
      s.pid,
      s.user.id,
      "Coulisses",
      "<p>été</p>",
      now(),
      now(),
    );
    run(
      "INSERT INTO campaigns(id,project_id,name,objective,networks,status,brief,plan,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
      campaignId,
      s.pid,
      "Été",
      "Visites",
      '["meta"]',
      "draft",
      '{"language":"fr"}',
      '{"keep":true}',
      now(),
      now(),
    );
    const article = {
      kind: "article",
      articleId: aid,
      bodyHtml: "<p>Une recette</p><script>mauvais()</script>",
      metaTitle: "Les fruits",
    };
    await s.apply(article, { kind: "campaign", campaignId, name: "Rentrée", objective: "Demandes" });
    const view = (await s.tool("studio.inspect", { area: "articles", id: aid })).data;
    expect(view).toMatchObject({ status: "draft", metaTitle: "Les fruits", bodyHtml: "<p>Une recette</p>" });
    expect(one("SELECT status,name,plan FROM campaigns WHERE id=?", campaignId)).toMatchObject({
      status: "draft",
      name: "Rentrée",
      plan: '{"keep":true}',
    });
    const points = revisions(s.cid);
    run("UPDATE blog_articles SET status='published' WHERE id=?", aid);
    await expect(s.undo(...points.map((x) => x.id))).rejects.toThrow();
    expect(revisions(s.cid)).toHaveLength(2);
    await s.undo(points[1].id);
    expect(one("SELECT name FROM campaigns WHERE id=?", campaignId)).toMatchObject({ name: "Été" });
    const perf = await s.tool("studio.performance", { from: "2026-01-01", to: "2026-12-01" });
    expect(perf.data).toMatchObject({ hostedSite: null, socialAllTime: { platforms: [] } });
    const overview = await s.tool("studio.inspect", { area: "overview" });
    expect(overview.data).toMatchObject({ autoPublish: false });
  });
  it("décale une publication manuelle et vérifie les deux dates, sans envoi ni changement d’approbation", async () => {
    const s = await setup(),
      a = await s.image("publication.png");
    const post = await draft(s, [a.id]);
    const { planCalendar, readCalendar } = await import("@/lib/syna-agent/calendar");
    const cal = planCalendar(loadProject(s.pid), { days: 7, perDay: 1, networks: ["instagram"], times: ["10:00"] });
    const entry = cal.entries.find((e) => e.ref === post.id)!;
    await expect(s.apply({ kind: "post", postId: post.id, caption: "Contournement" })).rejects.toThrow();
    await s.apply({ kind: "calendar", entryId: entry.id, ymd: entry.ymd, time: "14:30" });
    const updated = readCalendar(s.pid)!.entries.find((e) => e.id === entry.id)!;
    expect(updated.time).toBe("14:30");
    expect(one("SELECT scheduled_at,status FROM posts WHERE id=?", post.id)).toMatchObject({
      scheduled_at: updated.at,
      status: post.status,
    });
    await s.undo(revisions(s.cid)[0].id);
    expect(readCalendar(s.pid)!.entries.find((e) => e.id === entry.id)!.time).toBe("10:00");
    expect(one("SELECT 1 FROM jobs WHERE project_id=? AND type LIKE '%publish%'", s.pid)).toBeFalsy();
  });
  it("retouche deux documents, produit un fichier image local et retrouve le montage précédent", async () => {
    const s = await setup(),
      p = loadProject(s.pid),
      asset = await s.image("premier.png");
    const { conversationMotionDocument } = await import("@/lib/video-v2/conversation-motion");
    const { latestVideo, saveVideoVersion } = await import("@/lib/video-v2/store");
    const { saveVersion, latestDoc } = await import("@/lib/ad-doc/store");
    const video = conversationMotionDocument(
      p,
      {
        aspect: "9:16",
        purpose: "organic",
        music: "none",
        line: "",
        cta: "",
        scenes: [{ durationS: 3, camera: "static", title: "Bonjour", titleColor: "#ffffff", place: "top" }],
      },
      [asset.id],
    );
    const vk = "vid:" + id(),
      ak = "ad:" + id();
    const doc: AdDocument = {
      version: 1,
      width: 1080,
      height: 1080,
      background: "#ffffff",
      safe: { top: 50, bottom: 50, side: 50 },
      format: { platform: "meta_feed", aspect: "1:1" },
      layers: [
        {
          id: "title",
          name: "Titre",
          role: "title",
          kind: "text",
          x: 50,
          y: 50,
          w: 900,
          h: 120,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          anchor: { h: "left", v: "top" },
          text: "Titre fictif",
          font: { family: "Inter", weight: 600, size: 60, italic: false },
          color: "#111111",
          align: "left",
          lineHeight: 1.2,
          letterSpacing: 0,
          uppercase: false,
          autoFit: null,
          shadow: null,
        },
      ],
      brand: { name: p.name, palette: {}, fonts: { heading: "Inter", body: "Inter" } },
      meta: { source: "user", conceptId: null, createdFrom: null },
    };

    saveVideoVersion(p.id, vk, video);
    saveVersion(p.id, ak, doc);
    const clipId = video.clips[0].id;
    const detail = await s.tool("studio.inspect", { area: "video", id: vk });
    expect(detail.data).toMatchObject({ clips: [{ id: clipId, durationS: 3 }] });
    const result = await s.apply(
      {
        kind: "visual",
        docKey: ak,
        ops: [
          { op: "text", id: "title", text: "Nouveau titre" },
          { op: "color", id: "title", color: "#774499" },
        ],
      },
      { kind: "video", docKey: vk, ops: [{ op: "duration", clipId, durationS: 4.5 }] },
    );
    expect(result.changes).toHaveLength(2);
    expect(latestDoc(p.id, ak)?.doc.layers[0]).toMatchObject({ text: "Nouveau titre", color: "#774499" });
    expect(latestVideo(p.id, vk)?.doc.clips[0].durationS).toBe(4.5);
    expect(one("SELECT 1 FROM jobs WHERE project_id=?", s.pid)).toBeFalsy();
    await expect(s.tool("studio.render", { kind: "visual", docKey: ak, version: 1 })).rejects.toThrow();
    const image = await s.tool("studio.render", { kind: "visual", docKey: ak, version: 2 });
    expect(getAsset((image.data as { assetId: string }).assetId)).toMatchObject({ project_id: p.id, kind: "image" });
    await s.undo(...revisions(s.cid).map((x) => x.id));
    expect(latestVideo(p.id, vk)?.doc.clips[0].durationS).toBe(3);
    expect(latestDoc(p.id, ak)?.doc.layers[0]).toMatchObject({ text: "Titre fictif" });
    const launch = await s.tool("studio.render", { kind: "video", docKey: vk, version: 3 });
    expect(launch.jobs).toHaveLength(1);
    expect(one("SELECT type,status FROM jobs WHERE id=?", launch.jobs![0])).toMatchObject({
      type: "video.v2.render",
      status: "queued",
    });
    await expect(s.apply({ kind: "video", docKey: vk, ops: [{ op: "duration", clipId, durationS: 2 }] })).rejects.toThrow();
    const { renderLatest } = await import("@/lib/video-v2/engine");
    const { expectedVersionId } = JSON.parse(
      one<{ payload: string }>("SELECT payload FROM jobs WHERE id=?", launch.jobs![0])!.payload,
    );
    expect(expectedVersionId).toBe(latestVideo(s.pid, vk)!.version.id);
    const mp4 = await renderLatest(null, p.id, vk, { scale: 0.25, fps: 6, expectedVersionId });
    expect(getAsset(mp4.videoAssetId)).toMatchObject({ project_id: s.pid, mime: "video/mp4" });
    await expect(renderLatest(null, p.id, vk, { scale: 0.25, fps: 6, expectedVersionId })).rejects.toThrow();
  }, 45000);
  it("distingue la fiche du tarif, les variantes héritées et la correction de stock ultérieure", async () => {
    const s = await setup();
    const p = createProduct(s.pid, {
      title: "Coffret",
      price: 2400,
      options: [{ name: "Format", values: ["Duo", "Trio"] }],
      variants: [{ options: ["Trio"], price: 3000, stock: 5 }],
    });
    const duo = p.variants[0],
      trio = p.variants[1];
    await s.apply(
      {
        kind: "product",
        productId: p.id,
        title: "Les Vergers",
        descriptionHtml: "<p>Série limitée</p>",
        seoTitle: "Coffrets français",
      },
      { ...price(p.id), variantIds: [duo.id] },
    );
    expect(getProduct(s.pid, p.id).variants.map((v) => v.price)).toEqual([2760, 3000]);
    expect((await s.tool("studio.inspect", { area: "products", id: p.id })).data).toMatchObject({
      title: "Les Vergers",
      seo: { title: "Coffrets français" },
    });
    const points = revisions(s.cid);
    await s.tool("catalogue.stock", { variantId: trio.id, stock: 4 });
    await s.undo(points[1].id);
    expect(getProduct(s.pid, p.id).variants[0].price).toBeNull();
    expect(getProduct(s.pid, p.id).variants[1].stock).toBe(4);
    expect(getProduct(s.pid, p.id).data.title).toBe("Les Vergers");
    await s.undo(points[0].id);
    expect(getProduct(s.pid, p.id).data.title).toBe("Coffret");
    await expect(s.apply({ ...price(p.id), variantIds: [id()] })).rejects.toThrow();
  });
  it("refuse les médias écartés et les choix validés, même avec une autre modification dans le lot", async () => {
    const s = await setup(),
      b = await brand(s);
    const bad = await s.image("écartée.png");
    run(
      "INSERT OR REPLACE INTO syna_visual_choices(project_id,asset_id,version,digest,choice,reason,updated_at) VALUES(?,?,?,?,?,?,?)",
      s.pid,
      bad.id,
      bad.version,
      "digest",
      "exclude",
      "mauvaise étiquette",
      now(),
    );
    await expect(s.apply({ kind: "logo", assetId: bad.id })).rejects.toThrow();
    saveBrand(s.pid, { ...b, nameStatus: "validated", validated: ["fonts"] });
    await expect(s.apply({ kind: "brand", field: "name", text: "Mon verger" })).rejects.toThrow();
    expect(loadProject(s.pid).brand!.name).toBe(b.name);
    await expect(
      s.apply({ kind: "brand", field: "voice", text: "Doux" }, { kind: "fonts", heading: "Inter", body: "Lato" }),
    ).rejects.toThrow();
    expect(loadProject(s.pid).brand!.tone.voice).toBe(b.tone.voice);
    expect(revisions(s.cid)).toHaveLength(0);
  });
  it("n’inscrit aucun changement si le journal de la conversation est indisponible", async () => {
    const s = await setup(),
      p = createProduct(s.pid, { title: "Mirabelle", price: 700 });
    const r = await s.send("Augmente le prix", false, (n) => (n ? done : action("studio.apply", { edits: [price(p.id)] })));
    run(
      "CREATE TEMP TRIGGER panne_journal BEFORE INSERT ON syna_changes BEGIN SELECT RAISE(ABORT,'journal indisponible'); END",
    );
    try {
      await s.decide(r.id);
    } finally {
      run("DROP TRIGGER panne_journal");
    }
    expect(revisions(s.cid)).toHaveLength(0);
    expect(getProduct(s.pid, p.id).data.price).toBe(700);
    expect(lastMessages(s.cid, 3).some((m) => m.content.ok === false)).toBe(true);
  });
  it("isole les visites dans le temps et par projet et distingue zéro d’une statistique absente", async () => {
    const s = await setup(),
      b = await setup(),
      post = await draft(s);
    const { ensureSiteTables } = await import("@/lib/sites/store");
    const { compterVue } = await import("@/lib/sites/visites");
    const { recordMetrics } = await import("@/lib/social-v2/analytics");
    ensureSiteTables();
    run(
      "INSERT INTO site_publications(id,project_id,user_id,number,theme_version_id,spec_hash,theme_fingerprint,code_commit,status,pages,bytes,manifest_sha,origin,created_at) VALUES(?,?,?,1,'x','x','x','x','ready',1,1,'x','test',?)",
      id(),
      s.pid,
      s.user.id,
      now(),
    );
    compterVue(s.pid, "/accueil", Date.parse("2026-03-08"));
    compterVue(s.pid, "/hier", Date.parse("2026-03-07"));
    compterVue(b.pid, "/prive", Date.parse("2026-03-08"));
    recordMetrics(post.id, { views: 24, clicks: 0 }, "test");
    const perf = await s.tool("studio.performance", { from: "2026-03-08", to: "2026-03-08" });
    expect(perf.data).toMatchObject({
      hostedSite: { views: 1, requests: 0, topPages: [{ page: "/accueil" }] },
      socialAllTime: { platforms: [{ metrics: { clicks: 0, views: 24, engagement: null } }] },
    });
    await expect(s.tool("studio.performance", { from: "2026-03-09", to: "2026-03-08" })).rejects.toThrow();
  });
});
