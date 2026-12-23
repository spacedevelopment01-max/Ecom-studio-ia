/**
 * TOUT EST RELIÉ (22 décembre 2026). Le propriétaire : « elle doit savoir que si le client veut un prix pour un produit et ben
 * qu'elle doit modifier toute la publicité à côté ». Un fait change une fois : tout ce qui l'écrivait encore à l'ancienne façon
 * se retrouve, se montre sur une seule carte et se corrige d'un bloc, visuels compris. Aucun appel à l'IA, aucune dépense.
 */
import { describe, expect, it, vi } from "vitest";
import type { AdDocument } from "@/lib/ad-doc/types";
import type { CustomTheme } from "@/lib/syna-agent/custom-theme/theme";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jeton.token ? { value: jeton.token } : undefined) }) }));

describe("Tout est relié", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { all, id, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { createProduct, getProduct, updateProduct } = await import("@/lib/products/catalog");
  const { currentTheme, loadProject, saveBrand, saveServices, saveThemeVersion } = await import("@/lib/projects");
  const { saveCompany } = await import("@/lib/syna-agent/activity");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { contentHash } = await import("@/lib/social-v2/approval");
  const { saveAsset } = await import("@/lib/library");
  const { latestDoc, saveAndRender } = await import("@/lib/ad-doc/store");
  const theme = await import("@/lib/syna-agent/custom-theme/theme");
  const P = await import("@/lib/syna-agent/partout");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  async function setup(kind: "services" | "products" = "products") {
    const user = await account(), pid = project(user, kind) as string, cid = threadFor(user, pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), attachment: () => null };
    const outil = (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    /** La carte, l'accord, l'écriture, puis ce qui la suit : le même chemin que SINA. */
    const accepter = (nom: string, args: object) => fr(async () => {
      const t = getTool(nom)!, a = t.args.parse(args), carte = t.review!(ctx, a), r = await t.run({ ...ctx, approvedState: carte.stateHash }, a);
      return { carte, r: (await t.apres?.(ctx, a, r)) ?? r };
    });
    const publication = (o: { titre?: string; texte: string; statut?: string; le?: number; media?: string[] }) => {
      const x = { id: id(), network: "instagram", format: "image", title: o.titre ?? "", caption: o.texte, hashtags: "", link: null, media: JSON.stringify(o.media ?? []) }, h = contentHash(x), statut = o.statut ?? "draft", ok = ["approved", "scheduled"].includes(statut);
      run("INSERT INTO posts(id,project_id,network,format,status,scheduled_at,title,caption,hashtags,media,brief,publish_key,created_at,updated_at,engine,content_hash,approved_hash,approved_at) VALUES(?,?,?,?,?,?,?,?,?,?,'{}',?,?,?,'v2',?,?,?)", x.id, pid, x.network, x.format, statut, o.le ?? null, x.title, x.caption, x.hashtags, x.media, `essai:${x.id}`, now(), now(), h, ok ? h : null, ok ? now() : null);
      return x.id;
    };
    const lue = (pid2: string) => one<{ caption: string; status: string; scheduled_at: number | null; approved_hash: string | null; media: string }>("SELECT * FROM posts WHERE id=?", pid2)!;
    const article = (titre: string, corps: string, statut = "draft") => { const x = id(); run("INSERT INTO blog_articles(id,project_id,user_id,title,slug,body_html,excerpt,meta_title,meta_description,status,language,tags,created_at,updated_at) VALUES(?,?,?,?,?,?,'','','',?,'fr','[]',?,?)", x, pid, user.id, titre, x, corps, statut, now(), now()); return x; };
    const site = (sections: [string, string, string][]) => {
      const cls = (sid: string) => theme.sectionHtml({ id: sid, uid: "x" } as never).match(/^\s*<(?:section|footer|header|div)\b[^>]*\bclass="([^"]*)"/)?.[1];
      theme.saveCustomTheme(pid, { version: 1, family: "classique", style: "x", header: null, footer: null, search: null, pages: [{ key: "home", label: "Accueil", sections: sections.map(([uid, sid, h]) => ({ uid, id: sid, html: `<section class="${cls(sid)}">${h}</section>` })) }] } as unknown as CustomTheme);
    };
    const section = (uid: string) => theme.sectionHtml(theme.findSection(theme.loadCustomTheme(pid)!, uid)!.s);
    const visuel = async (textes: string[], cle = `ad:${id()}`) => {
      const doc = { version: 1, width: 400, height: 400, background: "#ffffff", safe: { top: 20, bottom: 20, side: 20 }, format: { platform: null, aspect: "1:1" }, brand: { name: "Essai", palette: { dark: "#101010", light: "#ffffff", primary: "#204060", secondary: "#eeeeee", accent: "#c04020" }, fonts: null }, meta: { conceptId: null, source: "engine", createdFrom: null },
        layers: textes.map((text, i) => ({ id: `t${i}`, name: `Texte ${i}`, role: "headline", kind: "text", x: 20, y: 20 + i * 60, w: 360, h: 50, rotation: 0, opacity: 1, visible: true, locked: false, text, color: "#101010", font: { family: "Inter", weight: 600, size: 28 }, align: "left", lineHeight: 1.2, letterSpacing: 0, shadow: null, maxLines: 2, uppercase: false })) } as unknown as AdDocument;
      await saveAndRender(pid, user.id, cle, doc, "essai");
      return cle;
    };
    return { user, pid, cid, ctx, outil, accepter, publication, lue, article, site, section, visuel };
  }

  it("la nouvelle valeur s'écrit dans la même tournure que l'ancienne", () => {
    for (const [modele, centimes, attendu] of [
      ["24 €", 2900, "29 €"], ["24,00 €", 2900, "29,00 €"], ["24€", 2990, "29,90€"], ["€24.00", 2990, "€29.90"], ["24 euros", 2900, "29 euros"],
      ["1 490 €", 159000, "1 590 €"], ["1490 €", 159000, "1590 €"], ["990 €", 129000, "1\u00a0290 €"], ["19,90 €", 2200, "22,00 €"],
    ] as const) expect(P.ecrirePrix(modele, centimes), modele).toBe(attendu);
  });

  it("dans une page : les textes, les descriptions d'images et les liens de contact ; jamais le code", async () => {
    const s = await setup(), x = createProduct(s.pid, { title: "Bougie Figue", price: 2400 }), p = loadProject(s.pid);
    const prix = P.regleDuFait(p, { quoi: "prix", produit: x.id, ancien: 24, nouveau: 29 });
    const h = '<p>La bougie, 24&nbsp;€ (124 € le lot, 24,90 € avec l\'étui)</p><img alt="Bougie à 24 €" src="/24 €.png"><script>var p="24 €"</script><style>.a::after{content:"24 €"}</style><s>au lieu de 24 €</s>';
    const r = P.appliquerHtml(h, prix);
    expect(r.texte).toBe('<p>La bougie, 29\u00a0€ (124 € le lot, 24,90 € avec l\'étui)</p><img alt="Bougie à 29 €" src="/24 €.png"><script>var p="24 €"</script><style>.a::after{content:"24 €"}</style><s>au lieu de 24 €</s>');
    expect(r.gardes).toBe(1);
    // Un passage qui ne change pas n'est jamais réécrit, même s'il contient des caractères codés.
    expect(P.appliquerHtml("<p>Fil &amp; lin, c&#39;est doux&nbsp;!</p>", prix).texte).toBe("<p>Fil &amp; lin, c&#39;est doux&nbsp;!</p>");
    const mail = P.regleDuFait(p, { quoi: "texte", ancien: "bonjour@ancien.fr", nouveau: "salut@neuf.fr" });
    expect(P.appliquerHtml('<a href="mailto:bonjour@ancien.fr?subject=Bonjour">bonjour@ancien.fr</a> pasbonjour@ancien.fr', mail).texte).toBe('<a href="mailto:salut@neuf.fr?subject=Bonjour">salut@neuf.fr</a> pasbonjour@ancien.fr');
    const tel = P.regleDuFait(p, { quoi: "texte", ancien: "06 12 34 56 78", nouveau: "07 98 76 54 32" });
    expect(P.appliquerHtml('<a href="tel:+33612345678">06.12.34.56.78</a> ou +33 6 12 34 56 78', tel).texte).toBe('<a href="tel:+33798765432">07 98 76 54 32</a> ou +33 7 98 76 54 32');
  });

  it("un nom garde ses majuscules, ne touche pas les mots voisins et ne se double jamais", async () => {
    const s = await setup(), p = loadProject(s.pid), r = (ancien: string, nouveau: string, t: string) => P.regleDuFait(p, { quoi: "texte", ancien, nouveau }).appliquer(t).texte;
    expect(r("Mûre", "Framboise", "MÛRE, la maison Mûre. Une mûre sauvage, des Mûres.")).toBe("FRAMBOISE, la maison Framboise. Une mûre sauvage, des Mûres.");
    expect(r("infusion", "tisane", "Infusion du soir : une infusion douce.")).toBe("Tisane du soir : une tisane douce.");
    expect(r("Fil", "Fil d'Or", "Fil d'Or, cousu main.")).toBe("Fil d'Or, cousu main.");
    expect(r("Fil", "Fil d'Or", "Chez Fil, tout est cousu main.")).toBe("Chez Fil d'Or, tout est cousu main.");
  });

  it("ce que Google affiche de chaque page suit aussi, et s'annule", async () => {
    const s = await setup(), bougie = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" });
    s.site([["s0000000a", "tn-ouverture", "<h1>Bougie Figue</h1><p>Coulée à la main.</p>"]]);
    const t = theme.loadCustomTheme(s.pid)!; t.pages[0].seo = { title: "Bougie Figue à 24 € | Lune", description: "Coulée à la main.\nLivrée chez vous." }; theme.saveCustomTheme(s.pid, t);
    const google = () => theme.loadCustomTheme(s.pid)!.pages[0].seo;
    const { r, carte } = await s.accepter("studio.apply", { edits: [{ kind: "price", productId: bougie.id, price: 29 }, { kind: "partout", fait: { quoi: "prix", produit: bougie.id, ancien: 24, nouveau: 29 } }] });
    expect(r.ok, r.summary).toBe(true);
    expect(carte.preview).toContain("site · Accueil, dans Google\nBougie Figue à 24 € | Lune");
    expect(google()).toEqual({ title: "Bougie Figue à 29 € | Lune", description: "Coulée à la main.\nLivrée chez vous." });
    await s.accepter("studio.undo", { revisionIds: all<{ id: string }>("SELECT id FROM syna_revisions WHERE conversation_id=? AND target='site:textes'", s.cid).map((x) => x.id) });
    expect(google()!.title).toBe("Bougie Figue à 24 € | Lune");
  });

  it("les annonces d'une campagne suivent aussi ; une campagne rangée ne bouge pas", async () => {
    const { saveManualCampaign } = await import("@/lib/campaigns/manual");
    const s = await setup(), bougie = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" });
    const campagne = (name: string) => saveManualCampaign(loadProject(s.pid), s.user as never, { name, objective: "Ventes", networks: ["instagram"], plan: { ads: [{ angle: "Le soir", hook: "", primary: "Bougie Figue, 24 €. Une heure à toi.", headline: "La Bougie Figue", cta: "Découvrir", media: [{ id: "m" }] }] }, status: "draft" }).id;
    const vive = campagne("Rentrée"), rangee = campagne("Hiver");
    run("UPDATE campaigns SET status='archived' WHERE id=?", rangee);
    const plan = (x: string) => JSON.parse(one<{ plan: string }>("SELECT plan FROM campaigns WHERE id=?", x)!.plan).ads[0];
    const { r, carte } = await s.accepter("studio.apply", { edits: [{ kind: "price", productId: bougie.id, price: 29 }, { kind: "partout", fait: { quoi: "prix", produit: bougie.id, ancien: 24, nouveau: 29 } }] });
    expect(r.ok, r.summary).toBe(true);
    expect(carte.preview).toContain("24 €");
    expect(plan(vive)).toMatchObject({ primary: "Bougie Figue, 29 €. Une heure à toi.", headline: "La Bougie Figue", media: [{ id: "m" }], cta: "Découvrir" });
    expect(plan(rangee).primary).toContain("24 €");
  });

  it("un prix change : une seule carte montre chaque phrase, et tout suit d'un bloc, publicité et publication validée comprises", async () => {
    const s = await setup(), bougie = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" }), autre = createProduct(s.pid, { title: "Diffuseur Cèdre", price: 2400, status: "active" });
    s.site([["s0000000a", "tn-ouverture", "<h1>Bougie Figue</h1><p>Coulée à la main, 24 €.</p>"], ["s0000000b", "tn-bande", "<p>Diffuseur Cèdre, 24 €. Bougie Figue, 24 €.</p>"]]);
    const sharp = (await import("sharp")).default, photo = await saveAsset({ userId: s.user.id, projectId: s.pid, role: "original", origin: "upload", mime: "image/png", name: "bougie.png", data: await sharp({ create: { width: 1080, height: 1080, channels: 3, background: "#224466" } }).png().toBuffer() });
    const prevue = s.publication({ titre: "Le soir", texte: "Bougie Figue, 24 €. Une heure rien qu'à toi.", statut: "approved", le: now() + 5 * 86_400_000, media: [photo.id] });
    // Le prix du catalogue est un fait confirmé : une publication qui le dit n'est plus refusée.
    const { checkPost } = await import("@/lib/social-v2/quality");
    expect(checkPost(loadProject(s.pid), prevue).blocking).toEqual([]);
    const partie = s.publication({ texte: "Bougie Figue, 24 € seulement", statut: "published" });
    const billet = s.article("Choisir sa bougie", "<p>La Bougie Figue coûte 24 € et dure 45 heures.</p>", "published");
    const pub = await s.visuel(["Bougie Figue", "24 €"]), rendu = latestDoc(s.pid, pub)!.version.renderedAssetId;
    const fait = { quoi: "prix", produit: bougie.id, ancien: 24, nouveau: 29 } as const;

    const vu = (await s.outil("partout.chercher", { produit: bougie.id, prix: 29 })).data as { endroits: { cle: string; aRegarder?: string; extraits: string[]; etat?: string }[]; aSavoir: string[] };
    expect(vu.endroits.filter((e) => !e.aRegarder).map((e) => e.cle.split(":")[0]).sort()).toEqual(["article", "publication", "site", "visuel"]);
    // Deux produits au même prix dans la même phrase : quelqu'un doit regarder.
    expect(vu.endroits.find((e) => e.cle === "site:s0000000b")?.aRegarder).toContain("Diffuseur Cèdre");
    expect(vu.endroits.find((e) => e.cle.startsWith("publication"))).toMatchObject({ etat: "validée", extraits: ["Bougie Figue, 24 €. Une heure rien qu'à toi. → Bougie Figue, 29 €. Une heure rien qu'à toi."] });
    expect(vu.aSavoir.join(" ")).toContain("1 publication déjà partie");

    const { carte, r } = await s.accepter("studio.apply", { edits: [{ kind: "price", productId: bougie.id, price: 29 }, { kind: "partout", fait }] });
    expect(carte.items.filter((i) => !i.note)).toHaveLength(5);
    // Ce que la carte ne change pas se dit sur la carte, sans compter comme un changement.
    expect(carte.items.find((i) => i.note)?.detail).toMatch(/^Pas encore changé, à regarder ensemble : /);
    expect(carte.preview).toContain("Coulée à la main, 24 €. → ");
    expect(r.ok, r.summary).toBe(true);
    expect(r.summary).toContain("1 visuel refait");
    expect(getProduct(s.pid, bougie.id).data.price).toBe(2900);
    expect(getProduct(s.pid, autre.id).data.price).toBe(2400);
    expect(s.section("s0000000a")).toContain("Coulée à la main, 29 €.");
    expect(s.section("s0000000b")).toContain("Bougie Figue, 24 €.");
    const apres = s.lue(prevue);
    expect(apres).toMatchObject({ caption: "Bougie Figue, 29 €. Une heure rien qu'à toi.", status: "approved" });
    expect(apres.scheduled_at).toBeGreaterThan(now());
    expect(s.lue(partie).caption).toContain("24 €");
    expect(one<{ body_html: string; status: string }>("SELECT body_html,status FROM blog_articles WHERE id=?", billet)).toMatchObject({ status: "published" });
    expect(one<{ body_html: string }>("SELECT body_html FROM blog_articles WHERE id=?", billet)!.body_html).toContain("coûte 29 €");
    const neuf = latestDoc(s.pid, pub)!;
    expect(neuf.doc.layers.map((l) => (l as { text: string }).text)).toEqual(["Bougie Figue", "29 €"]);
    expect(neuf.version.renderedAssetId).toBeTruthy();
    expect(neuf.version.renderedAssetId).not.toBe(rendu);

    // « Finalement, non » : tout revient, prix compris.
    const points = all<{ id: string }>("SELECT id FROM syna_revisions WHERE conversation_id=? AND restored_at IS NULL", s.cid).map((x) => x.id);
    expect(points).toHaveLength(5);
    await s.accepter("studio.undo", { revisionIds: points });
    expect(getProduct(s.pid, bougie.id).data.price).toBe(2400);
    expect(s.section("s0000000a")).toContain("24 €.");
    expect(s.lue(prevue).caption).toContain("24 €");
    expect((latestDoc(s.pid, pub)!.doc.layers[1] as { text: string }).text).toBe("24 €");
  });

  it("le prix écrit partout est celui de la fiche, jamais un troisième ; un endroit disparu arrête tout", async () => {
    const s = await setup(), x = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" }), post = s.publication({ texte: "Bougie Figue, 24 €" });
    const fait = { quoi: "prix", produit: x.id, ancien: 24, nouveau: 27 } as const;
    await expect(s.accepter("studio.apply", { edits: [{ kind: "partout", fait }] })).rejects.toThrow(/doit être celui de la fiche/);
    updateProduct(s.pid, x.id, { price: 2700 });
    await expect(s.accepter("studio.apply", { edits: [{ kind: "partout", fait, endroits: ["publication:partie"] }] })).rejects.toThrow(/a changé depuis/);
    await s.accepter("studio.apply", { edits: [{ kind: "partout", fait, endroits: [`publication:${post}`] }] });
    expect(s.lue(post).caption).toBe("Bougie Figue, 27 €");
    await expect(s.accepter("studio.apply", { edits: [{ kind: "partout", fait }] })).rejects.toThrow(/n'est plus écrite nulle part/);
  });

  it("« le tapis » suffit à le reconnaître ; ce qui demande un coup d'œil ne bloque jamais le prix, et SINA sait quoi lire", async () => {
    const s = await setup(), x = createProduct(s.pid, { title: "Tapis de yoga rose poudré", price: 6900, status: "active" });
    createProduct(s.pid, { title: "Brique de yoga en liège", price: 2400, status: "active" });
    const dit = s.publication({ texte: "Le matin est à toi. Le tapis est à 69 €, et la journée attend." });
    const vague = s.publication({ texte: "Pour 69 €, offre-toi une pause." }), livraison = s.publication({ texte: "Tapis roulé, livraison offerte dès 69 €." });
    const fait = { quoi: "prix", produit: x.id, ancien: 69, nouveau: 75 } as const, vus = P.chercherPartout(s.pid, fait).endroits;
    expect(vus.filter((e) => e.sur).map((e) => e.cle)).toEqual([`publication:${dit}`]);
    const { r } = await s.accepter("studio.apply", { edits: [{ kind: "price", productId: x.id, price: 75 }, { kind: "partout", fait }] });
    expect(getProduct(s.pid, x.id)!.data.price).toBe(7500);
    expect(s.lue(dit).caption).toContain("Le tapis est à 75 €");
    expect(s.lue(vague).caption).toContain("69 €");
    expect(((r.data as { aRegarder: { cle: string }[] }).aRegarder).map((e) => e.cle).sort()).toEqual([`publication:${vague}`, `publication:${livraison}`].sort());
    expect(r.hint).toContain("endroits");
    // Seul, sans rien de sûr : il dit quoi lire, jamais « rien à corriger ».
    await expect(s.accepter("studio.apply", { edits: [{ kind: "partout", fait }] })).rejects.toThrow(/Rien de sûr à corriger tout seul.*publication:/);
    await s.accepter("studio.apply", { edits: [{ kind: "partout", fait, endroits: [`publication:${vague}`] }] });
    expect(s.lue(vague).caption).toBe("Pour 75 €, offre-toi une pause.");
  });

  it("changé par le client dans un onglet : le Studio s'en souvient, SINA le sait, et « laisser comme ça » se respecte", async () => {
    const s = await setup(), x = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" }), post = s.publication({ texte: "Bougie Figue, 24 €" });
    expect(P.aCorriger(s.pid)).toEqual([]);
    updateProduct(s.pid, x.id, { price: 2600 });
    updateProduct(s.pid, x.id, { price: 2900, title: "Bougie Figue noire" });
    // Le premier ancien prix se corrige vers le prix d'aujourd'hui, pas vers celui d'entre les deux ; le nom suit aussi.
    const l = P.aCorriger(s.pid);
    expect(l.map((r) => r.fait)).toEqual(expect.arrayContaining([{ quoi: "prix", produit: x.id, ancien: 24, nouveau: 29 }, { quoi: "texte", ancien: "Bougie Figue", nouveau: "Bougie Figue noire" }]));
    expect(await fr(() => P.restesEnArriere(s.pid))).toMatch(/les publications \(1\)/);
    await s.accepter("studio.apply", { edits: [{ kind: "partout", fait: l.find((r) => r.fait.quoi === "texte")!.fait }] });
    expect(s.lue(post).caption).toBe("Bougie Figue noire, 24 €");
    const reste = P.aCorriger(s.pid);
    expect(reste).toHaveLength(1);
    P.laisserCommeCa(s.pid, reste[0].changements);
    expect(P.aCorriger(s.pid)).toEqual([]);
  });

  it("la constellation dit la même chose que la carte : le vrai nom de chaque support, le même produit reconnu, et le même « laisser comme ça »", async () => {
    const { priceAlerts } = await import("@/lib/syna-agent/price-impact");
    const s = await setup(), x = createProduct(s.pid, { title: "Tapis de yoga rose poudré", price: 6900, status: "active" });
    createProduct(s.pid, { title: "Brique en liège", price: 2400, status: "active" });
    const cle = await s.visuel(["Le tapis Souple, 69 €"]);
    s.publication({ titre: "Offre", texte: "Le tapis passe à 49 € au lieu de 69 €" });
    updateProduct(s.pid, x.id, { price: 7490 });
    const vues = await fr(() => priceAlerts(s.pid));
    // Ni référence technique à l'écran, ni question inutile quand « le tapis » ne peut être que lui, ni ancien prix écrit exprès.
    expect(vues).toMatchObject([{ area: "publicites", id: cle, label: "Publicité 1:1", linked: true, previous: 6900, current: 7490 }]);
    expect((await fr(() => P.aCorriger(s.pid)))[0].endroits.map((e) => [e.nom, e.sur])).toEqual([["Publicité 1:1", true]]);
    P.laisserCommeCa(s.pid, P.aCorriger(s.pid)[0].changements);
    expect(priceAlerts(s.pid)).toEqual([]);
  });

  it("une prestation, une marque, un e-mail et un numéro : la même chose pour un métier de service", async () => {
    const s = await setup("services");
    saveServices(s.pid, { ...loadProject(s.pid).services, services: [{ name: "Révision complète", price: "90 €", duration: "1 h", description: "Freins, vitesses et roues." }] } as never);
    const cle = loadProject(s.pid).services.services[0].key!;
    saveBrand(s.pid, { ...(loadProject(s.pid).brand ?? {}), name: "Bécane", palette: {}, tone: { voice: "" } } as never);
    saveCompany(s.pid, { email: "bonjour@becane.fr", phone: "06 12 34 56 78" });
    const a = s.publication({ texte: "Bécane : révision complète à 90 €. Écris à bonjour@becane.fr ou appelle le 06 12 34 56 78." });
    const sv = loadProject(s.pid).services;
    saveServices(s.pid, { ...sv, services: sv.services.map((x) => ({ ...x, price: "110 €" })) });
    saveBrand(s.pid, { ...loadProject(s.pid).brand!, name: "Roue Libre" });
    saveCompany(s.pid, { email: "salut@rouelibre.fr", phone: "07 11 22 33 44" });
    const l = P.aCorriger(s.pid);
    expect(l.map((r) => r.fait)).toEqual(expect.arrayContaining([
      { quoi: "prix", prestation: cle, ancien: 90, nouveau: 110 }, { quoi: "texte", ancien: "Bécane", nouveau: "Roue Libre" },
      { quoi: "texte", ancien: "bonjour@becane.fr", nouveau: "salut@rouelibre.fr" }, { quoi: "texte", ancien: "06 12 34 56 78", nouveau: "07 11 22 33 44" },
    ]));
    for (const f of l.map((r) => r.fait)) await s.accepter("studio.apply", { edits: [{ kind: "partout", fait: f }] });
    expect(s.lue(a).caption).toBe("Roue Libre : révision complète à 110 €. Écris à salut@rouelibre.fr ou appelle le 07 11 22 33 44.");
    expect(P.aCorriger(s.pid)).toEqual([]);
  });

  it("un prix gravé dans une image ne s'efface pas : elle est signalée, avec sa publication", async () => {
    const s = await setup(), x = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" }), sharp = (await import("sharp")).default;
    const data = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#224466" } }).png().toBuffer();
    const image = await saveAsset({ userId: s.user.id, projectId: s.pid, role: "social", origin: "generated", mime: "image/png", name: "soir.png", data, meta: { aiPost: { texts: { headline: "Le soir, 24 €", subline: "Bougie Figue", cta: "Je la veux" } } } } as never);
    const post = s.publication({ texte: "Bougie Figue", media: [image.id] });
    const r = P.chercherPartout(s.pid, { quoi: "prix", produit: x.id, ancien: 24, nouveau: 29 });
    expect(r.endroits).toEqual([]);
    expect(r.aRefaire).toEqual([{ assetId: image.id, nom: "Image « Le soir, 24 € »", postId: post, textes: [{ avant: "Le soir, 24 €", apres: "Le soir, 29 €" }] }]);
  });

  it("un site sur un thème du Studio : textes, blocs et pages se corrigent en une seule version", async () => {
    const s = await setup("services"), { serviceSpec } = await import("./fixtures"), spec = structuredClone(serviceSpec("atelier-nuance" as never));
    // Un texte dans une section, et un autre dans une page : deux endroits, une seule nouvelle version du site.
    const [modele, page] = Object.entries(spec.templates).find(([m]) => m.startsWith("index"))!, sections = Object.values(page.sections);
    const porte = sections.find((x) => Object.values(x.settings).some((v) => typeof v === "string" && /\s/.test(v)))!, k = Object.entries(porte.settings).find(([, v]) => typeof v === "string" && /\s/.test(v))![0];
    porte.settings[k] = "Écris à ancien@essai.fr";
    spec.store.pages = [{ handle: "infos", title: "Infos", template_suffix: "", body_html: '<p>Contact : <a href="mailto:ancien@essai.fr">ancien@essai.fr</a></p>' }];
    void modele;
    saveThemeVersion(s.pid, spec, "essai", "system");
    const avant = currentTheme(s.pid)!.version.number;
    const { r } = await s.accepter("studio.apply", { edits: [{ kind: "partout", fait: { quoi: "texte", ancien: "ancien@essai.fr", nouveau: "neuf@essai.fr" } }] });
    expect(r.ok).toBe(true);
    const t = currentTheme(s.pid)!;
    expect(t.version.number).toBe(avant + 1);
    expect(JSON.stringify(t.spec)).not.toContain("ancien@essai.fr");
    expect(JSON.stringify(t.spec)).toContain("neuf@essai.fr");
  });

  it("des horaires qui changent : le site suit, ce qui est dit autrement se relit, et ce qui vit dehors se rappelle", async () => {
    const s = await setup("services"), avant = loadProject(s.pid).services;
    saveServices(s.pid, { ...avant, hours: "Du mardi au samedi, de 9 h à 19 h" });
    s.site([["contact", "tn-ouverture", "<p>Du mardi au samedi, de 9 h à 19 h</p>"], ["acces", "tn-bande", "<p>Le salon vous accueille. Fermé le lundi, et le dimanche après 12 h.</p>"]]);
    expect(P.aCorriger(s.pid)).toEqual([]);
    saveServices(s.pid, { ...loadProject(s.pid).services, hours: "Du mercredi au samedi, de 10 h à 19 h" });
    const [f] = await fr(() => P.aCorriger(s.pid));
    expect(f.endroits.map((e) => [e.cle, e.sur, e.extraits[0].apres])).toEqual([["site:contact", true, "Du mercredi au samedi, de 10 h à 19 h"]]);
    expect(f.aSavoir[0]).toContain("la fiche Google, les pages sur les réseaux, la messagerie vocale");
    expect(f.aSavoir.join(" ")).toContain("Le site parle aussi d'horaires avec d'autres mots, à relire : « Fermé le lundi, et le dimanche après 12 h");
  });
});

describe("Tout est relié, depuis un onglet", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { createProduct, updateProduct } = await import("@/lib/products/catalog");
  const route = await import("@/app/api/projects/[id]/partout/route");
  const { sha256 } = await import("@/lib/secrets");
  const session = (userId: string) => { jeton.token = id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jeton.token), userId, now() + 3_600_000, now()); };
  const lire = async (pid: string) => (await (await route.GET(new Request("http://localhost/api"), { params: Promise.resolve({ id: pid }) })).json()) as { aCorriger: import("@/app/api/projects/[id]/partout/route").PartoutVu[] };
  const envoyer = async (pid: string, body: object) => { const r = await route.POST(new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: pid }) }); return { statut: r.status, ...(await r.json()) as { corriges?: number; revisions?: string[]; error?: string } }; };

  it("le client change un prix à la main, corrige d'un clic, annule d'un clic ; un texte modifié entre-temps se relit d'abord", async () => {
    const user = await account(), pid = project(user) as string, x = createProduct(pid, { title: "Bougie Figue", price: 2400, status: "active" }), post = id();
    run("INSERT INTO posts(id,project_id,network,format,status,title,caption,hashtags,media,brief,publish_key,created_at,updated_at,engine) VALUES(?,?,'instagram','image','draft','','Bougie Figue, 24 €','','[]','{}',?,?,?,'v2')", post, pid, post, now(), now());
    session(user.id);
    expect((await lire(pid)).aCorriger).toEqual([]);
    updateProduct(pid, x.id, { price: 2900 });
    const [v] = (await lire(pid)).aCorriger;
    expect(v).toMatchObject({ sujet: "le prix de « Bougie Figue », 24 € → 29 €", endroits: [{ cle: `publication:${post}`, sur: true }] });
    expect(JSON.stringify(v)).not.toContain('"edit"');
    const corps = { action: "corriger", fait: v.fait, endroits: v.endroits.map((e) => e.cle), empreinte: v.empreinte };
    run("UPDATE posts SET caption='Bougie Figue, 24 €, ce soir' WHERE id=?", post);
    expect((await envoyer(pid, corps)).statut).toBe(409);
    const [w] = (await lire(pid)).aCorriger, r = await envoyer(pid, { ...corps, empreinte: w.empreinte });
    expect(r).toMatchObject({ statut: 200, corriges: 1 });
    expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", post)!.caption).toBe("Bougie Figue, 29 €, ce soir");
    expect((await lire(pid)).aCorriger).toEqual([]);
    expect((await envoyer(pid, { action: "annuler", revisions: r.revisions })).statut).toBe(200);
    expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", post)!.caption).toBe("Bougie Figue, 24 €, ce soir");
    const [z] = (await lire(pid)).aCorriger;
    expect((await envoyer(pid, { action: "laisser", changements: z.changements })).statut).toBe(200);
    expect((await lire(pid)).aCorriger).toEqual([]);
    // Personne d'autre ne voit ni ne corrige ce projet.
    session((await account()).id);
    expect((await envoyer(pid, corps)).statut).toBeGreaterThanOrEqual(400);
  });
});
