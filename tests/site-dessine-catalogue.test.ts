/**
 * LE SITE SUIT SON CATALOGUE (23 décembre 2026). Un produit ajouté une fois le site construit montrait la fiche écrite pour un autre (« 26 cm
 * de large » sous une bougie) ; un produit retiré laissait la sienne, avec le prix d'un autre. Chaque produit a maintenant sa fiche tout de
 * suite, sans IA, dans l'aperçu comme dans sa boutique ; et SINA peut l'écrire pour lui dans la mise en page validée. Vraies tâches du
 * Studio, fournisseurs imités. Aucun appel payant, aucun navigateur.
 */
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { planDeLAjout, PLAN_BOUTIQUE, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number) => { const i = images.n++; return sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + (i * 37) % 120, g: 90 + (i * 53) % 120, b: 80 + (i * 71) % 120 } } }).png().toBuffer(); };
  return { ...(await orig<object>()), aiSitePageMockup: async () => png(256, 384), aiSitePhoto: async () => png(384, 256) };
});
const { client, contient, fr, one, outil, sansDefaut, T, tache, Th, X } = await import("./site-dessine-client");
const F = await import("@/lib/syna-agent/custom-theme/fiches-du-catalogue"), S = await import("@/lib/syna-agent/custom-theme/site-du-client"), R = await import("@/lib/syna-agent/custom-theme/render"), Ed = await import("@/lib/syna-agent/custom-theme/edition"), In = await import("@/lib/syna-agent/custom-theme/install"), C = await import("@/lib/products/catalog"), M = await import("@/lib/syna-agent/custom-theme/menu"), { getTool } = await import("@/lib/syna-agent/registry"), { loadProject } = await import("@/lib/projects"), { saveAsset } = await import("@/lib/library");
type Client = import("./site-dessine-client").Client;
type Rendu = { ok: boolean; summary: string; hint?: string; internal?: boolean; jobs?: string[]; data?: Record<string, any> };
const geste = (c: Client, a: Record<string, unknown>) => fr(async () => T.dessinTool.run(outil(c), a as never)) as Promise<Rendu>;
const devis = (c: Client, a: Record<string, unknown>) => fr(async () => T.dessinTool.estimate!(outil(c), a as never));
async function jouer(c: Client, r: Rendu, atelier: ReturnType<typeof repondre>) {
  expect(r.ok, r.summary).toBe(true);
  const j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...a } = JSON.parse(j.payload);
  return tache(c, a, atelier, { jobId: j.id, capMicro });
}
const rendu = (c: Client) => fr(async () => R.renderCustomTheme(loadProject(c.pid), Th.loadCustomTheme(c.pid)!));
/** Ce qu'un visiteur lit sur une page de l'aperçu. */
const page = (html: string, cle: string) => (new RegExp(`<main class="tb-pg" data-pg="${cle}"[\\s\\S]*?</main>`).exec(html)?.[0] ?? "").replace(/[\u00a0\u202f]/g, " ");
const liquide = (x: ReturnType<typeof In.customThemeExport>, modele: string) => x.spec.templates[modele].order.map((k) => x.spec.customSections[x.spec.templates[modele].sections[k].type]?.liquid ?? "").join("\n");
const ajouter = async (c: Client, titre: string, prix: number, dit: string, photos = 1) => {
  const l = []; for (let i = 0; i < photos; i++) l.push({ assetId: (await saveAsset({ projectId: c.pid, userId: c.uid, data: await sharp({ create: { width: 800, height: 800, channels: 3, background: `#${(0x446688 + i * 4_000).toString(16)}` } }).png().toBuffer(), name: `${titre}-${i}.png`, mime: "image/png", role: "original", origin: "upload" } as never)).id, alt: "" });
  return C.createProduct(c.pid, { title: titre, price: prix, status: "active", images: l, categories: ["Maison"], description_html: `<p>${dit}</p>` } as never);
};
const BOUGIE = "product-bougie-du-soir", DE_L_ASSIETTE = /26 cm|Elle tient toute seule|Four, micro-ondes/;

let c: Client;
beforeAll(async () => {
  X.siteDessineDeps.controler = sansDefaut as never; X.siteDessineDeps.image = (async () => ({ statut: "non-fait", avant: null, note: null, seuil: 0, compares: 0, nonCompares: 0, changements: [], raison: "" })) as never;
  c = await client(false); const a = repondre(PLAN_BOUTIQUE);
  for (const phase of ["dessins", "pages", "site"] as const) await tache(c, { phase }, a);
}, 120_000);

describe("un produit ajouté après la construction", () => {
  it("sa fiche est là tout de suite, vraie de lui, et rien n'est enregistré ni payé", async () => {
    const avant = Th.loadCustomTheme(c.pid)!;
    expect(S.siteDuClient(c.pid)!.pages.map((p) => p.key)).toEqual(avant.pages.map((p) => p.key));
    await ajouter(c, "Bougie du soir", 2600, "Cire de colza, mèche de coton.");
    const la = page(await rendu(c), BOUGIE);
    contient(la, ["Bougie du soir", "26 €", "Cire de colza, mèche de coton.", "Tournée, séchée, cuite deux fois.", "Quand vais-je la recevoir ?", "Avec elle, sur la table"]);
    expect(la).not.toMatch(DE_L_ASSIETTE); expect(la).toContain('data-pg-produit="bougie-du-soir"');
    // Sa liste « avec elle » montre les autres, jamais elle-même ; et les cartes des autres pages mènent à sa fiche.
    expect(la.slice(la.indexOf("Avec elle, sur la table"))).not.toContain("Bougie du soir"); expect(page(await rendu(c), "shop")).toContain(`data-go="${BOUGIE}"`);
    const apres = Th.loadCustomTheme(c.pid)!;
    expect(apres.rev).toBe(avant.rev); expect(apres.pages.some((p) => p.key === BOUGIE)).toBe(false);
    // Celle de l'assiette n'a pas bougé.
    expect(page(await rendu(c), "product")).toMatch(/26 cm de large/);
  });

  it("un lien écrit vers la fiche d'un produit y mène, dans l'aperçu comme dans sa boutique", async () => {
    const t: ReturnType<typeof Th.loadCustomTheme> = JSON.parse(JSON.stringify(Th.loadCustomTheme(c.pid)));
    const html = await rendu(c);
    expect(html).toMatch(/if\(k==="p"\)\{var f=pages\.filter\(function\(x\)\{return x\.dataset\.pgProduit===arg\}\)\[0\]/);
    // Le menu refait d'après le catalogue nomme chaque produit, et ne mène jamais à la fiche d'un autre.
    expect(M.productPageKey(t!, "bougie-du-soir")).toBe("p:bougie-du-soir"); expect(M.productPageKey(S.siteDuClient(c.pid)!, "bougie-du-soir")).toBe(BOUGIE);
    expect(M.validMenu(t!, [{ label: "La bougie", to: "p:bougie-du-soir" }]).menu).toHaveLength(1);
  });

  it("en boutique, le modèle commun ne parle d'aucun produit : c'est celui que Shopify donne à tout nouveau produit", async () => {
    const x = await fr(async () => In.customThemeExport(c.pid)), commune = liquide(x, "product"), sienne = liquide(x, "product.fiche-assiette-plate");
    expect(commune).not.toMatch(DE_L_ASSIETTE); expect(commune).toContain("{{ product.title }}"); expect(commune).toContain("Tournée, séchée, cuite deux fois."); expect(commune).toMatch(/\{% ?form 'product'|\{%- ?form 'product'/);
    expect(sienne).toContain("26 cm de large");
    expect(x.productSuffixes).toMatchObject({ "assiette-plate": "fiche-assiette-plate", "bol-du-matin": "fiche-bol-du-matin", carafe: "fiche-carafe" }); expect(x.productSuffixes["bougie-du-soir"]).toBeUndefined();
    // Un lien vers une fiche mène à CE produit, qu'elle soit écrite, simple, ou la fiche du produit vedette.
    const t: NonNullable<ReturnType<typeof Th.loadCustomTheme>> = JSON.parse(JSON.stringify(Th.loadCustomTheme(c.pid))), maison = t.pages[0].sections.find((s) => s.nom)!, liens = ["product", BOUGIE, "p:bougie-du-soir", "p:carafe"];
    maison.html = maison.html!.replace(/<\/section>\s*$/, `${liens.map((l, i) => `<a href="#" onclick="return false" data-go="${l}">Lien ${i}</a>`).join("")}</section>`);
    Th.saveCustomTheme(c.pid, t, { history: false });
    const ici = (await fr(async () => In.customThemeExport(c.pid))).spec.customSections[`es-custom-${maison.uid}`].liquid;
    expect([...ici.matchAll(/href="\{\{ routes\.root_url \}\}products\/([\w-]+)">Lien/g)].map((m) => m[1])).toEqual(["assiette-plate", "bougie-du-soir", "bougie-du-soir", "carafe"]);
    // Dans l'aperçu, le même lien reste entier : la navigation du site le comprend.
    expect((await rendu(c)).match(/data-go="p:(?:bougie-du-soir|carafe)"/g)).toHaveLength(2);
    Th.saveCustomTheme(c.pid, { ...t, pages: t.pages.map((p, i) => (i ? p : { ...p, sections: p.sections.map((s) => (s === maison ? { ...s, html: s.html!.replace(/<a [^>]*>Lien \d<\/a>/g, "") } : s)) })) }, { history: false });
  });

  it("une retouche sur la fiche commune se voit partout ; une retouche sur la sienne en fait sa vraie fiche, seule", async () => {
    await ajouter(c, "Vase bas", 4100, "Grès brut, pour trois branches.");
    const ici = (cle: string, nom: string) => S.siteDuClient(c.pid)!.pages.find((p) => p.key === cle)!.sections.find((s) => s.nom === nom)!;
    const changer = (cle: string, nom: string, avant: string, apres: string) => fr(async () => getTool("custom.edit")!.run(outil(c), { uid: ici(cle, nom).uid, edits: [{ find: avant, replace: apres }] } as never)) as Promise<Rendu>;
    // La fiche de l'assiette porte la partie commune : la changer change la fiche simple des deux nouveaux.
    expect(await changer("product", "Avant de commander", "Dès qu'elle est emballée, elle part.", "Elle part le lendemain.")).toMatchObject({ ok: true });
    for (const k of [BOUGIE, "product-vase-bas"]) expect(JSON.stringify(S.siteDuClient(c.pid)!.pages.find((p) => p.key === k))).toContain("Elle part le lendemain.");
    expect(Th.loadCustomTheme(c.pid)!.pages.filter((p) => /^product/.test(p.key)).map((p) => p.product)).toEqual(["assiette-plate", "bol-du-matin", "carafe"]);
    // Celle de la bougie, retouchée : enregistrée pour elle ; celle du vase continue de suivre.
    expect(await changer(BOUGIE, "Avant de commander", "Elle part le lendemain.", "La bougie part le soir même.")).toMatchObject({ ok: true });
    const garde = Th.loadCustomTheme(c.pid)!, sienne = garde.pages.find((p) => p.product === "bougie-du-soir")!;
    expect(JSON.stringify(sienne)).toContain("La bougie part le soir même."); expect(sienne.suit).toBeUndefined();
    expect(garde.pages.some((p) => p.product === "vase-bas")).toBe(false); expect(JSON.stringify(S.siteDuClient(c.pid)!.pages.find((p) => p.key === "product-vase-bas"))).toContain("Elle part le lendemain.");
    expect(new Set(S.siteDuClient(c.pid)!.pages.flatMap((p) => p.sections.map((s) => s.uid))).size).toBe(S.siteDuClient(c.pid)!.pages.flatMap((p) => p.sections).length);
    // « Annuler » la remet comme avant : elle suit de nouveau le catalogue.
    await fr(async () => Ed.modifierSonSite(c.pid, { action: "annuler" }, garde.rev));
    expect(S.siteDuClient(c.pid)!.pages.find((p) => p.key === BOUGIE)!.suit).toBeTruthy();
  });

  it("l'onglet de son site la montre et la nomme ; elle ne se retire pas, elle part avec son produit", async () => {
    const e = await fr(async () => Ed.etatDuSite(c.pid))!, b = e!.pages.find((p) => p.key === BOUGIE)!;
    expect(b).toMatchObject({ label: "Bougie du soir", suit: true, obligatoire: true }); expect(e!.destinations.map((d) => d.vers)).toContain(BOUGIE);
    await expect(fr(async () => Ed.modifierSonSite(c.pid, { action: "page-retirer", page: BOUGIE }, e!.rev))).rejects.toThrow(/suit votre catalogue/);
    // Quand SINA ajoute elle-même un produit, elle sait que sa fiche est déjà là, et qu'elle peut l'écrire.
    const r = await fr(async () => getTool("catalogue.create")!.run(outil(c), { title: "Dessous-de-plat", price: 22 } as never)) as Rendu;
    expect(r.hint).toMatch(/Sa fiche est déjà sur son site.*site\.dessiner, fiches:\["Dessous-de-plat"\]/);
    C.archiveProduct(c.pid, C.listProducts(c.pid).find((x) => x.data.title === "Dessous-de-plat")!.id);
  });
});

describe("un produit retiré", () => {
  it("sa fiche et son lien ne se montrent plus ; elle revient avec lui, telle qu'elle était écrite", async () => {
    const bol = C.listProducts(c.pid).find((x) => x.handle === "bol-du-matin")!, menu = [{ label: "La boutique", to: "shop", children: [{ label: "Assiette plate", to: "product" }, { label: "Bol du matin", to: "product-bol-du-matin" }, { label: "Carafe", to: "product-carafe" }] }, { label: "Contact", to: "contact" }];
    const t = Th.loadCustomTheme(c.pid)!; Th.saveCustomTheme(c.pid, { ...t, menu });
    // Un menu qui nomme tous ses produits nomme aussi les nouveaux.
    expect(S.siteDuClient(c.pid)!.menu![0].children!.map((x) => x.label)).toEqual(["Assiette plate", "Bol du matin", "Carafe", "Bougie du soir", "Vase bas"]);
    C.archiveProduct(c.pid, bol.id);
    const vu = S.siteDuClient(c.pid)!;
    expect(vu.pages.some((p) => p.product === "bol-du-matin")).toBe(false); expect(vu.menu![0].children!.map((x) => x.label)).not.toContain("Bol du matin"); expect(await rendu(c)).not.toContain('data-pg="product-bol-du-matin"');
    // Une retouche pendant ce temps ne la perd pas.
    const e = (await fr(async () => Ed.etatDuSite(c.pid)))!;
    await fr(async () => Ed.modifierSonSite(c.pid, { action: "page-renommer", page: "about", label: "L'atelier" }, e.rev));
    expect(Th.loadCustomTheme(c.pid)!.pages.find((p) => p.product === "bol-du-matin")?.sections.length).toBeGreaterThan(2);
    C.updateProduct(c.pid, bol.id, { status: "active" } as never);
    expect(S.siteDuClient(c.pid)!.pages.some((p) => p.product === "bol-du-matin" && !p.suit)).toBe(true);
  });

  it("même le produit vedette : la fiche commune prend sa place, sans un mot de lui", async () => {
    const assiette = C.listProducts(c.pid).find((x) => x.handle === "assiette-plate")!;
    C.archiveProduct(c.pid, assiette.id);
    const html = await rendu(c), tout = (await fr(async () => In.customThemeExport(c.pid)));
    expect(["product", BOUGIE, "product-vase-bas"].map((k) => page(html, k)).join("")).not.toMatch(DE_L_ASSIETTE); expect(liquide(tout, "product")).not.toMatch(DE_L_ASSIETTE);
    const e = (await fr(async () => Ed.etatDuSite(c.pid)))!;
    await fr(async () => Ed.modifierSonSite(c.pid, { action: "page-renommer", page: "about", label: "Qui tourne" }, e.rev));
    C.updateProduct(c.pid, assiette.id, { status: "active" } as never);
    expect(page(await rendu(c), "product")).toMatch(/26 cm de large/);
  });
});

describe("SINA écrit la fiche d'un produit ajouté, dans la mise en page validée", () => {
  it("un nom inconnu, une fiche déjà écrite : refusés avant toute carte ; un site validé reste ouvert à ce geste", async () => {
    await expect(devis(c, { fiches: ["Théière"] })).rejects.toMatchObject({ internal: true, message: expect.stringMatching(/pas de produit en vente de ce nom.*Bougie du soir, Vase bas/) });
    await expect(devis(c, { fiches: ["Carafe"] })).rejects.toMatchObject({ internal: true, message: expect.stringMatching(/déjà écrite pour lui/) });
    expect(await fr(async () => T.dessinTool.neRefaitRien!(outil(c), { fiches: ["Bougie du soir"] } as never))).toBe(true);
    const d = await devis(c, { fiches: ["bougie"] });
    expect(d!.probableMicro!).toBeGreaterThan(100_000); expect(d!.probableMicro!).toBeLessThan(400_000);
  });

  it("ses mots, relus par un autre contre SA ligne ; ce qui est faux est corrigé ou retiré ; sa photo ; le reste ne bouge pas", async () => {
    const avant = Th.loadCustomTheme(c.pid)!;
    const a = repondre(PLAN_BOUTIQUE, { juge: (cle, prompt) => { if (cle !== "syna-dessin-juge-fiches-1") return []; const n = Number(/^(\d+)\. \[fiche de « Bougie du soir »\] « En main »/m.exec(prompt)![1]); return [{ section: n, avant: "« Le bord est épais, il garde la trace des doigts. »", apres: "", pourquoi: "Rien ne le dit de la bougie." }, { section: n, avant: "Bougie du soir : à prendre en main.", apres: "Bougie du soir, coulée à la main.", pourquoi: "Plus juste." }]; } });
    const { res } = await jouer(c, await geste(c, { fiches: ["Bougie du soir"] }), a);
    expect(res).toMatchObject({ etape: "site", fiches: [{ cle: BOUGIE, nom: "Bougie du soir" }] });
    const juge = a.appels.find((x) => x.cle === "syna-dessin-juge-fiches-1")!.prompt;
    expect(juge).toMatch(/seule leur ligne dit ce qui est vrai d'eux/); expect(juge).toMatch(/- « Bougie du soir » : 26 € ; Cire de colza, mèche de coton\./);
    expect(a.appels.map((x) => x.cle).filter((x) => !/photo/.test(x))).toEqual(["syna-dessin-fiches-1", "syna-dessin-juge-fiches-1"]);
    const t = Th.loadCustomTheme(c.pid)!, sienne = t.pages.find((p) => p.product === "bougie-du-soir")!, dit = JSON.stringify(sienne);
    expect(dit).toContain("Bougie du soir, coulée à la main."); expect(dit).not.toMatch(DE_L_ASSIETTE); expect(dit).not.toContain("trace des doigts"); expect(dit.replace(/<p data-dz-phrase><\/p>/g, "")).not.toMatch(/<p[^>]*>\s*<\/p>|\u2063/);
    expect(sienne.key).toBe(BOUGIE); expect(sienne.sections[0].id).toBe("tn-achat"); expect(sienne.sections.some((s) => s.nom === "Comment elle est faite")).toBe(true);
    // Rien d'autre n'a bougé, et la fiche du vase suit toujours le catalogue.
    const sans = (x: typeof t) => JSON.stringify(x.pages.filter((p) => p.product !== "bougie-du-soir").map((p) => [p.key, p.label, p.sections.map((s) => s.uid)]));
    expect(sans(t)).toBe(sans(avant)); expect(S.siteDuClient(c.pid)!.pages.find((p) => p.product === "vase-bas")!.suit).toBeTruthy();
    const vu = await fr(async () => T.dessinVoirTool.run(outil(c), {})) as Rendu;
    expect(vu.summary).toMatch(/La fiche de « Bougie du soir » est écrite/); expect(vu.hint).toMatch(/custom\.show/);
    const x = await fr(async () => In.customThemeExport(c.pid)); expect(x.productSuffixes["bougie-du-soir"]).toBe("fiche-bougie-du-soir");
  }, 60_000);

  it("l'appel échoue : la fiche simple reste, rien n'est cassé, et c'est dit", async () => {
    const rev = Th.loadCustomTheme(c.pid)!.rev, atelier = repondre(PLAN_BOUTIQUE), panne = { reponse: (m: { promptKey?: string }) => { if (m.promptKey === "syna-dessin-fiches-1") throw new Error("panne"); return atelier.reponse(m as never); } };
    const r = await geste(c, { fiches: ["Vase bas"] }), j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...a } = JSON.parse(j.payload);
    await expect(tache(c, a, panne as never, { jobId: j.id, capMicro })).rejects.toThrow(/garde sa fiche simple/);
    expect(Th.loadCustomTheme(c.pid)!.rev).toBe(rev); expect(S.siteDuClient(c.pid)!.pages.find((p) => p.product === "vase-bas")!.suit).toBeTruthy();
  }, 60_000);
});

describe("une partie sur la fiche de tous ses produits", () => {
  it("dite pour tous, dessinée une fois, posée sur chaque fiche écrite et sur la fiche commune ; un produit de demain l'aura aussi", async () => {
    const r = await geste(c, { ajout: { quoi: "mes délais de livraison", page: "fiches", nom: "La livraison" } }), a = repondre(PLAN_BOUTIQUE, { ajout: (p: string) => planDeLAjout(p, { apres: 2 }) });
    await jouer(c, r, a);
    expect(a.appels.find((x) => x.cle === "syna-dessin-ajout-1")!.prompt).toMatch(/fiche de TOUS ses produits : elle ne nomme et ne montre aucun produit/);
    expect(((await fr(async () => T.dessinVoirTool.run(outil(c), {}))) as Rendu).summary).toMatch(/pour toutes tes fiches produit/);
    const { res } = await jouer(c, await geste(c, { temps: "site" }), repondre(PLAN_BOUTIQUE));
    expect(res.ajout).toMatchObject({ genre: "partie", toutes: true, page: "toutes tes fiches produit" });
    await ajouter(c, "Coupelle", 1800, "Pour le sel ou les bagues.");
    const t = S.siteDuClient(c.pid)!, fiches = t.pages.filter((p) => /^product/.test(p.key));
    expect(fiches.map((p) => [p.product, p.sections.filter((s) => s.nom === "La livraison").length])).toEqual(["assiette-plate", "bol-du-matin", "carafe", "bougie-du-soir", "vase-bas", "coupelle"].map((h) => [h, 1]));
    expect(new Set(fiches.flatMap((p) => p.sections.map((s) => s.uid))).size).toBe(fiches.flatMap((p) => p.sections).length);
    expect(liquide(await fr(async () => In.customThemeExport(c.pid)), "product")).toContain("Ça part de l'atelier.");
  }, 90_000);
});

describe("les calculs, seuls", () => {
  const s = (uid: string, plus: object = {}) => ({ uid, id: "dz-partie", nom: uid, html: "<section><p>x</p></section>", css: `.ctw [data-ct="${uid}"]{color:red}`, ...plus }), achat = { uid: "s00000001", id: "tn-achat", html: "<section><p data-dz-phrase>Pour les grands repas.</p></section>" };
  const site = (plus: object = {}) => ({ version: 1, methode: "dessin", family: "classique", style: "dessin", header: null, footer: null, search: null, rev: 3, at: 0, pages: [{ key: "home", label: "Accueil", sections: [s("s0000000a")] }, { key: "product", label: "Assiette", product: "assiette", sections: [achat, s("s0000000b"), s("s0000000c", { pourTous: true })] }, { key: "contact", label: "Contact", sections: [] }], ...plus }) as never as Parameters<typeof F.avecSonCatalogue>[0];
  const P1 = { handle: "assiette", title: "Assiette" }, P2 = { handle: "bougie", title: "Bougie" };
  it("les repères sont stables d'une lecture à l'autre, la phrase écrite pour un autre s'en va, un ancien site n'est pas touché", () => {
    const avecBoutique = () => { const t = site(); return { ...t, pages: [t.pages[0], { key: "shop", label: "La boutique", sections: [] }, ...t.pages.slice(1)] }; };
    const x = F.avecSonCatalogue(avecBoutique(), [P1, P2]), y = F.avecSonCatalogue(avecBoutique(), [P1, P2]), b = x.pages.find((p) => p.key === "product-bougie")!;
    expect(x).toEqual(y); expect(x.pages.map((p) => p.key)).toEqual(["home", "shop", "product", "product-bougie", "contact"]);
    expect(b.sections).toHaveLength(2); expect(b.sections[0].html).toContain("<p data-dz-phrase></p>"); expect(b.sections[1].css).toContain(b.sections[1].uid); expect(b.sections[1].uid).toMatch(/^s[0-9a-f]{8}$/);
    expect(F.avecSonCatalogue(x, [P1, P2])).toBe(x); expect(F.sansSonCatalogue(x, avecBoutique()).pages).toEqual(avecBoutique().pages);
    const vieux = site({ methode: undefined }); expect(F.avecSonCatalogue(vieux, [P1, P2])).toBe(vieux); expect(F.pourLaBoutique(vieux)).toBe(vieux);
  });
  it("un site fait pour un seul produit : au deuxième, sa page boutique et son entrée de menu ; revenu à un, tout redevient comme avant", () => {
    const menu = [{ label: "Assiette", to: "product" }, { label: "Contact", to: "contact" }], seul = site({ menu }), x = F.avecSonCatalogue(seul, [P1, P2]);
    expect(F.avecSonCatalogue(seul, [P1])).toBe(seul); expect(x.pages.map((p) => p.key)).toEqual(["home", "shop", "product", "product-bougie", "contact"]);
    expect(x.menu).toEqual([{ label: "La boutique", to: "shop", children: [{ label: "Tout voir", to: "shop" }, { label: "Assiette", to: "product" }, { label: "Bougie", to: "product-bougie" }] }, { label: "Contact", to: "contact" }]);
    const h = x.pages[1].sections[0].html!; expect(h).toContain("<h1>La boutique</h1>"); expect(h).not.toMatch(/tn-chapo|Enlève/);
    // Enregistré entre-temps : la page se recalcule toujours, et un menu qui l'attendait retrouve la fiche du produit resté seul.
    const garde = F.sansSonCatalogue({ ...x, concept: "retouché" }, seul); expect(garde.pages.map((p) => p.key)).toEqual(["home", "product", "contact"]); expect(garde.menu![0].to).toBe("shop");
    expect(F.avecSonCatalogue(garde, [P1]).menu).toEqual(menu); expect(F.avecSonCatalogue(garde, [P1, P2]).menu).toEqual(x.menu);
  });
  it("le pied de page suit aussi, en colonnes comme sur une ligne ; et un lien vers une page calculée n'est jamais dit mort", () => {
    const a = (vers: string, mots: string, classe = "") => `<a${classe} href="#" onclick="return false" data-go="${vers}">${mots}</a>`, l = ' class="tn-l"', colonnes = `<footer><nav class="tn-cols"><div><b>La boutique</b>${a("product", "Assiette", l)}</div><div><b>L'aide</b>${a("contact", "Nous écrire", l)}</div></nav></footer>`, ligne = `<footer><nav class="tn-p-liens">${a("product", "Assiette")}${a("contact", "Nous écrire")}</nav></footer>`;
    for (const html of [colonnes, ligne]) {
      const pied = { uid: "s0000000f", id: "tn-pied-complet", html, clientTexts: true }, seul = site({ footer: pied }), x = F.avecSonCatalogue(seul, [P1, P2]), vers = (t: typeof x) => [...t.footer!.html!.matchAll(/data-go="([^"]+)">([^<]+)</g)].map((m) => `${m[2]} → ${m[1]}`);
      expect(vers(x)).toEqual(["Assiette → product", "Toute la boutique → shop", "Nous écrire → contact"]);
      const garde = F.sansSonCatalogue({ ...x, concept: "retouché" }, seul); expect(garde.pages.some((p) => p.key === "shop")).toBe(false);
      expect(Th.deadLinks(garde).map((d) => d.to)).toEqual(["shop"]); expect(Th.deadLinks(garde, x.pages.map((p) => p.key))).toEqual([]); expect(Th.deadLinks(F.avecSonCatalogue(garde, [P1, P2]))).toEqual([]);
      expect(F.avecSonCatalogue(garde, [P1, P2]).footer).toEqual(x.footer); expect(F.avecSonCatalogue(garde, [P1]).footer).toEqual(pied);
    }
  });
  it("deux produits au nom trop long pour deux clés : chacun garde sa page", () => {
    const long = "coussin-de-sol-en-lin-lave-tres-epais", l = [P1, { handle: `${long}-vert`, title: "Vert" }, { handle: `${long}-bleu`, title: "Bleu" }], x = F.avecSonCatalogue(site(), l);
    expect(new Set(x.pages.map((p) => p.key)).size).toBe(x.pages.length); expect(x.pages.filter((p) => p.suit && p.product)).toHaveLength(2);
  });
});
