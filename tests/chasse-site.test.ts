/**
 * « Ce qui est changé dans l'onglet doit se voir sur le site » (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de
 * défauts »). Biens, carte, catalogue, réglages d'une section, pages, publication et site fait par SINA : chaque défaut trouvé en suivant les écrans a son
 * essai, par les mêmes adresses que l'écran. Aucun réseau, aucune IA.
 */
import sharp from "sharp";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
const qui: { user: any } = { user: null };
vi.mock("@/lib/auth", async (vrai) => ({ ...(await vrai<object>()), currentUser: async () => qui.user, requireUser: async () => qui.user }));
import { createBien, getBien, missingForPublication, setBienStatus, updateBien } from "@/lib/biens";
import { addCategory, createItem, setItemStatus, updateItem } from "@/lib/contenus/carte";
import { withContenus } from "@/lib/contenus";
import { runWithLang } from "@/lib/i18n-server";
import { withAccessScope } from "@/lib/access-scope";
import { saveAsset } from "@/lib/library";
import { createProduct, listProducts, moveProduct, withStudioProducts } from "@/lib/products/catalog";
import { grantProjectPlan } from "@/lib/project-subscriptions";
import { currentTheme, loadProject, saveThemeVersion, themeVersion } from "@/lib/projects";
import { setSetting } from "@/lib/settings";
import { publishSite, renderSite } from "@/lib/sites/publish";
import { serveSite } from "@/lib/sites/serve";
import { studioAddress } from "@/lib/sites/store";
import { allumerLAssistante, ficheAssistante } from "@/lib/suivi/assistante";
import { photosConseillees } from "@/lib/suivi/ma-fiche-google";
import { tenueMetiers } from "@/lib/syna-agent/custom-theme/tenue-data";
import { parsePrice } from "@/lib/theme/atelier-nuance";
import { compileTheme } from "@/lib/theme/compile";
import { applyOps } from "@/lib/theme/ops";
import { duplicatePage, updatePage } from "@/lib/theme/pages";
import { paPrice } from "@/lib/theme/parenthese";
import { renderPage } from "@/lib/theme/render";
import { sectionSchema, type MenuLink, type ThemeSpec } from "@/lib/theme/spec";
import { demoProject } from "./demo-fixtures";
import { sampleSpec, serviceSpec } from "./fixtures";
import { seedHoldout } from "./lot1-holdout-fixtures";
import { completeSite, fictiveContact, payingUser, servicesSite } from "./sites-fixtures";

beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const fr = <T>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f), ctx = (pid: string) => ({ params: Promise.resolve({ id: pid }) }) as never;
const demande = (corps: unknown, method = "POST") => new Request("http://localhost/x", { method, headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) });
const lu = async (r: Response): Promise<{ statut: number; [cle: string]: any }> => ({ statut: r.status, ...(await r.json() as object) });
const image = (couleur: string) => sharp({ create: { width: 640, height: 480, channels: 3, background: couleur } }).jpeg().toBuffer();
const photo = async (pid: string, uid: string, couleur: string) => (await saveAsset({ projectId: pid, userId: uid, data: await image(couleur), name: `${couleur}.jpg`, mime: "image/jpeg", origin: "upload", status: "approved" })).id;
const texte = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");
const page = (spec: ThemeSpec, chemin: string) => fr(() => renderPage({ spec, base: "", files: compileTheme(spec), cart: [] }, chemin, new URLSearchParams()));

describe("un bien, son adresse et ce qui lui manque", () => {
  let u: any, pid = "", bien = "", handle = "";
  beforeAll(async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); });
    u = await payingUser("chasse-biens"); ({ pid } = await servicesSite(u.id, "maison-horizon", "Agence des essais"));
    const mentions = { honoraires: { charge: "vendeur" as const, prixHors: null }, energie: { min: 900, max: 1250, annee: 2023, nonSoumis: false }, copropriete: { concerne: false, lots: null, charges: null, procedure: null, detail: "" } };
    const b = createBien(u.id, pid, { transaction: "vente", data: { title: "Maison de l'essai", city: "Nantes", postalCode: "44000", sector: "Chantenay", address: "7 rue des Essais", surface: 98, price: 412000, dpe: "C", ges: "B", mentions, photos: [{ assetId: await photo(pid, u.id, "#aa5533"), alt: "Façade" }] } });
    bien = b.id; handle = setBienStatus(pid, b.id, "published").handle;
  }, 120_000);
  const fiche = async (v: "exacte" | "secteur" | "masquee") => { updateBien(pid, bien, { data: { addressVisibility: v } }); const spec = withContenus(currentTheme(pid)!.spec as ThemeSpec, pid); return { html: (await page(spec, `/pages/bien/${handle}`)).html, liste: (await page(spec, "/pages/acheter")).html, sina: tenueMetiers(pid).biens![0], dit: fr(() => ficheAssistante(pid)).map((x) => x.sujet).find((x) => x.includes("Maison de l'essai"))! }; };

  it("« Adresse exacte » la montre sur la fiche, sur le site de SINA et à l'assistante", async () => {
    const f = await fiche("exacte");
    expect(texte(f.html)).toContain("7 rue des Essais, Nantes");
    expect([f.sina.address, f.sina.city, f.sina.sector]).toEqual(["7 rue des Essais", "Nantes", "Chantenay"]);
    expect(f.dit).toContain("7 rue des Essais, Nantes");
  });
  it("« Ville et secteur » garde l'adresse pour lui ; la recherche « Ville ou secteur » trouve le secteur", async () => {
    const f = await fiche("secteur");
    expect(f.html).not.toContain("7 rue des Essais");
    expect(texte(f.html)).toContain("Nantes");
    expect(f.liste).toMatch(/data-city="nantes chantenay"/);
    expect(f.sina.address).toBe("");
  });
  it("« Rien » ne laisse ni la ville, ni le secteur, ni un lien ou une phrase à trou", async () => {
    const f = await fiche("masquee"), t = texte(f.html);
    for (const x of ["7 rue des Essais", "Nantes", "Chantenay", "44000"]) { expect(t, x).not.toContain(x); expect(texte(f.liste), x).not.toContain(x); }
    expect(f.html).not.toMatch(/\?ville="/);
    expect(t).not.toMatch(/ à (?:vendre|louer)? ?à\s*[.·]|·\s*·/);
    expect([f.sina.address, f.sina.city, f.sina.sector]).toEqual(["", "", ""]);
    expect(f.dit).not.toMatch(/Nantes|, \)|\(, /);
    // Le Studio garde ce qu'il a écrit : il peut le remontrer.
    expect(getBien(pid, bien).data).toMatchObject({ city: "Nantes", address: "7 rue des Essais" });
  });
  it("ce qui manque se dit dans la langue de l'écran", () => {
    const d = createBien(u.id, pid, { transaction: "vente" }).data;
    expect(runWithLang({ ui: "en", content: "fr" }, () => missingForPublication("vente", d)).slice(-3)).toEqual(["who pays the agency fees", "the energy and climate classes", "the estimated energy cost and the year of the prices"]);
    expect(fr(() => missingForPublication("vente", d)).slice(-3)[0]).toBe("qui paie les honoraires");
  });
});

describe("la carte dont plus aucun plat ne se montre", () => {
  it("n'affiche jamais les plats d'origine du thème, ni épuisée ni retirée", async () => {
    const u = await payingUser("chasse-carte"), pid = seedHoldout(u.id, 2, "Restaurant des essais");
    fictiveContact(pid);
    const menus = (s: ThemeSpec) => Object.values(s.templates).flatMap((t) => Object.values(t.sections)).filter((x) => x.type === "ts-menu"), spec = serviceSpec("table-saison" as never) as ThemeSpec;
    for (const m of menus(spec)) { m.blocks = { d1: { type: "item", settings: { name: "Le plat du thème", price: "14 €" } } } as never; m.block_order = ["d1"]; }
    saveThemeVersion(pid, spec, "test", "user");
    const nu = currentTheme(pid)!.spec as ThemeSpec;
    expect(menus(nu).length).toBeGreaterThan(0);
    const plat = createItem(pid, { categoryId: addCategory(pid, "Plats").id, name: "Risotto aux cèpes", price: 19, allergens: "lait" });
    const vue = () => menus(withContenus(currentTheme(pid)!.spec as ThemeSpec, pid)), noms = () => vue().flatMap((x) => Object.values(x.blocks ?? {})).map((b) => String(b.settings.name ?? b.settings.title));
    // Rien n'a jamais été mis en ligne : le modèle du thème reste, comme avant.
    expect(vue()).toEqual(menus(nu));
    setItemStatus(pid, plat.id, "published");
    expect(noms()).toEqual(["Plats", "Risotto aux cèpes"]);
    updateItem(pid, plat.id, { available: false });
    expect(noms()).toEqual([]);
    expect(vue().every((x) => x.disabled)).toBe(true);
    updateItem(pid, plat.id, { available: true }); setItemStatus(pid, plat.id, "withdrawn");
    expect([noms(), vue().every((x) => x.disabled)]).toEqual([[], true]);
  }, 60_000);
});

describe("la boutique, par les adresses de l'écran", () => {
  let u: any, pid = "", tapis = "", ops: typeof import("@/app/api/projects/[id]/theme/ops/route"), ajout: typeof import("@/app/api/projects/[id]/theme/sections/route"), reglages: typeof import("@/app/api/projects/[id]/theme/section/route"), pages: typeof import("@/app/api/projects/[id]/theme/pages/route"), theme: typeof import("@/app/api/projects/[id]/theme/route"), catalogue: typeof import("@/app/api/projects/[id]/catalog/route"), apercu: typeof import("@/app/preview/[id]/v/[vid]/[[...path]]/route");
  const spec = () => currentTheme(pid)!.spec as ThemeSpec, numero = () => currentTheme(pid)!.version.number;
  /** Une section de l'accueil qui a un réglage de ce genre. */
  const avec = (genre: string) => { for (const id of spec().templates.index.order) { const s = spec().templates.index.sections[id], d = sectionSchema(spec(), s.type)?.settings.find((x) => x.type === genre && x.default !== undefined); if (d) return { section: id, key: d.id!, defaut: d.default }; } throw new Error(`aucun réglage « ${genre} »`); };
  const geste = async (o: object) => lu(await fr(() => ops.POST(demande({ ops: [{ template: "index", ...o }], summary: "Essai" }), ctx(pid)))), gardee = (id: string) => spec().templates.index.sections[id];
  /** Un envoi dont le contenu arrive quand on le décide : le premier de deux gestes faits au même instant. */
  const lent = (corps: unknown, quand: Promise<unknown>) => new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, duplex: "half", body: new ReadableStream({ async start(c) { await quand; c.enqueue(new TextEncoder().encode(JSON.stringify(corps))); c.close(); } }) } as RequestInit);

  beforeAll(async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); });
    u = await payingUser("chasse-boutique"); pid = seedHoldout(u.id, 0, "Boutique des essais"); grantProjectPlan(pid, "dominer"); qui.user = u;
    fr(() => saveThemeVersion(pid, sampleSpec("atelier", "multi", { rich: true }), "Départ", "user"));
    tapis = createProduct(pid, { title: "Tapis en liège", price: 7400, images: [{ assetId: await photo(pid, u.id, "#335577"), alt: "Tapis" }] }).id;
    createProduct(pid, { title: "Brique en liège", price: 2400 });
    for (const p of listProducts(pid)) (await import("@/lib/products/catalog")).updateProduct(pid, p.id, { status: "active" });
    [ops, ajout, reglages, pages, theme, catalogue, apercu] = await Promise.all([import("@/app/api/projects/[id]/theme/ops/route"), import("@/app/api/projects/[id]/theme/sections/route"), import("@/app/api/projects/[id]/theme/section/route"), import("@/app/api/projects/[id]/theme/pages/route"), import("@/app/api/projects/[id]/theme/route"), import("@/app/api/projects/[id]/catalog/route"), import("@/app/preview/[id]/v/[vid]/[[...path]]/route")]);
  }, 120_000);
  beforeEach(() => { qui.user = u; });

  it("vidé, un nombre reprend sa valeur d'origine ; déjà au bon réglage, ce n'est ni une erreur ni une version de plus", async () => {
    const r = avec("range"), autre = Number(r.defaut) + (sectionSchema(spec(), gardee(r.section).type)!.settings.find((x) => x.id === r.key)!.step ?? 1);
    expect((await geste({ op: "set_setting", section: r.section, key: r.key, value: autre })).statut).toBe(200);
    expect(gardee(r.section).settings[r.key]).toBe(autre);
    const n = numero(), encore = await geste({ op: "set_setting", section: r.section, key: r.key, value: autre });
    expect([encore.statut, encore.unchanged, numero()]).toEqual([200, true, n]);
    expect((await geste({ op: "set_setting", section: r.section, key: r.key, value: null })).statut).toBe(200);
    expect(gardee(r.section).settings).not.toHaveProperty(r.key);
    // Un vrai refus reste un refus.
    expect((await geste({ op: "set_setting", section: r.section, key: r.key, value: "beaucoup" })).statut).toBe(400);
  });

  it("deux gestes au même instant sont gardés tous les deux, quel que soit celui qui arrive en premier", async () => {
    const [une, deux] = spec().templates.index.order;
    let partir = () => {};
    const attente = new Promise<void>((r) => (partir = r));
    const premier = fr(() => ops.POST(lent({ ops: [{ op: "toggle_section", template: "index", section: une, disabled: true }] }, attente), ctx(pid)));
    await new Promise((r) => setTimeout(r, 30));
    expect((await geste({ op: "toggle_section", section: deux, disabled: true })).statut).toBe(200);
    partir();
    expect((await premier).status).toBe(200);
    expect([gardee(une).disabled, gardee(deux).disabled]).toEqual([true, true]);
    // Une section ajoutée pendant qu'une autre se remontre.
    let ajouter = () => {};
    const attente2 = new Promise<void>((r) => (ajouter = r)), avant = spec().templates.index.order.length;
    const ajoutee = fr(() => ajout.POST(lent({ type: "fam:specialty.faq", template: "index" }, attente2), ctx(pid)));
    await new Promise((r) => setTimeout(r, 30));
    await geste({ op: "toggle_section", section: une, disabled: false });
    ajouter();
    const r = await lu(await ajoutee);
    expect(r.statut, r.error).toBe(200);
    expect([spec().templates.index.order.length, !!gardee(une).disabled]).toEqual([avant + 1, false]);
  });

  it("un produit, un menu ou une page se choisit par son nom", async () => {
    const section = spec().templates.index.order[0], r = await lu(await fr(() => reglages.GET(new Request(`http://localhost/x?template=index&section=${section}`), ctx(pid))));
    expect(r.choix.product.map((x: any) => x.label)).toEqual(["Tapis en liège", "Brique en liège"]);
    expect(r.choix.link_list.map((x: any) => x.value)).toContain("main-menu");
    expect(r.choix.page.length).toBe(spec().store.pages.length);
  });

  it("« Fiche produit » et « Mises en page des produits » parlent des produits du Catalogue, et la mise en page choisie est celle du site", async () => {
    const h = listProducts(pid)[0].handle, t = await lu(await fr(() => theme.GET(new Request("http://localhost/x"), ctx(pid))));
    expect(t.current.product.handle).toBe(h);
    const vue = await lu(await fr(() => pages.GET(new Request("http://localhost/x"), ctx(pid))));
    expect(vue.products.map((x: any) => x.title)).toEqual(["Tapis en liège", "Brique en liège"]);
    // L'aperçu du modèle, avant de le choisir.
    const { previewSegment } = await import("@/lib/theme/preview-access"), vid = previewSegment("model-produit-essentiel", u.id, pid);
    const a = await fr(() => apercu.GET(new Request(`http://localhost/preview/${pid}/v/${vid}/products/${h}?produit=${h}`), { params: Promise.resolve({ id: pid, vid, path: ["products", h] }) }));
    expect(a.status).toBe(200);
    const agir = async (b: object) => lu(await fr(() => pages.POST(demande({ version: currentTheme(pid)!.version.id, ...b }), ctx(pid))));
    const r = await agir({ action: "add_product_layout", model: "produit-essentiel", product: h });
    expect(r.statut, r.error).toBe(200);
    const surLeSite = () => withStudioProducts(spec(), pid).store.product.template_suffix || null;
    expect([listProducts(pid)[0].data.templateSuffix, surLeSite(), r.products[0].layout]).toEqual([r.layout, r.layout, r.layout]);
    expect(spec().templates[`product.${r.layout}`]).toBeTruthy();
    expect((await agir({ action: "assign_layout", product: h, layout: null })).statut).toBe(200);
    expect(surLeSite()).toBeNull();
  }, 60_000);

  it("l'ordre du Catalogue se retrouve partout dans le Studio, et « Monter » ne ment plus dans la liste des produits", async () => {
    const noms = () => loadProject(pid).catalog.map((x) => x.name);
    expect(noms()).toEqual(["Tapis en liège", "Brique en liège"]);
    moveProduct(pid, tapis, "down");
    expect(noms()).toEqual(["Brique en liège", "Tapis en liège"]);
    const cle = loadProject(pid).catalog[1].key, r = await lu(await fr(() => catalogue.PATCH(demande({ move: { key: cle, dir: "up" } }, "PATCH"), ctx(pid))));
    expect(r.items.map((x: any) => x.name)).toEqual(["Tapis en liège", "Brique en liège"]);
    expect(listProducts(pid).map((p) => p.data.title)).toEqual(["Tapis en liège", "Brique en liège"]);
  });
});

describe("les pages et leurs menus", () => {
  const H = "/pages/notre-histoire";
  const site = (): ThemeSpec => {
    const s = JSON.parse(JSON.stringify(serviceSpec("aplat" as never))) as ThemeSpec, modele = s.store.pages[0];
    s.store.pages.push({ ...modele, handle: "notre-histoire", title: "Notre histoire", status: "published" });
    s.store.menus = {
      "main-menu": { title: "Menu", links: [{ title: "Accueil", url: "/" }, { title: "Nos métiers", url: "#", links: [{ title: "Devis", url: "/pages/devis" }] }, { title: "L'entreprise", url: "#", links: [{ title: "Contact", url: "/pages/contact" }, { title: "Notre histoire", url: H }] }, { title: "Notre histoire", url: H }, { title: "Devis", url: "/pages/devis" }] },
      footer: { title: "Pied de page", links: [{ title: "Notre histoire", url: H }, { title: "Qui nous sommes", url: H }] },
    };
    return s;
  };
  const liens = (l: MenuLink[]): string[] => l.flatMap((x) => [`${x.title} → ${x.url}`, ...liens(x.links ?? [])]), tous = (s: ThemeSpec) => Object.values(s.store.menus).flatMap((m) => liens(m.links));

  it("renommée, la page l'est dans tous les menus ; un lien qu'il avait nommé autrement garde ses mots", () => {
    const t = tous(updatePage(site(), "notre-histoire", { title: "Qui je suis" }).spec);
    expect(t.filter((x) => x === `Qui je suis → ${H}`)).toHaveLength(3);
    expect(t).toContain(`Qui nous sommes → ${H}`);
    expect(t.join()).not.toContain("Notre histoire");
  });
  it("en brouillon, elle quitte tous les menus ; remise en ligne, elle retrouve sa place dans chacun", () => {
    const depart = site(), brouillon = updatePage(depart, "notre-histoire", { status: "draft" }).spec;
    expect(tous(brouillon).join()).not.toContain(H);
    const retour = updatePage(brouillon, "notre-histoire", { status: "published" }).spec;
    expect(retour.store.menus).toEqual(depart.store.menus);
    expect(retour.store.pages.find((p) => p.handle === "notre-histoire")).not.toHaveProperty("places");
    // Renommée et changée d'adresse pendant ce temps : ses liens reviennent à jour.
    const change = updatePage(updatePage(brouillon, "notre-histoire", { title: "Mon parcours", handle: "parcours" }).spec, "parcours", { status: "published" }).spec;
    expect(tous(change).filter((x) => x === "Mon parcours → /pages/parcours")).toHaveLength(3);
    // Une copie de ce brouillon ne prend pas sa place dans les menus.
    const copie = duplicatePage(brouillon, "notre-histoire");
    expect(copie.spec.store.pages.find((p) => p.handle === copie.handle)).not.toHaveProperty("places");
  });
  it("une adresse sans lettre ni chiffre se refuse en le disant", () => {
    expect(() => updatePage(site(), "notre-histoire", { handle: " - " })).toThrow(/a besoin d'une adresse/);
  });
  it("vider une couleur remet celle du thème", () => {
    const s = site(), k = sectionSchema(s, "ap-cards")!.settings.find((d) => d.type === "color")?.id, bloc = sectionSchema(s, "ap-cards")!.blocks.find((b) => b.settings?.some((d) => d.type === "color")), cle = k ?? bloc!.settings!.find((d) => d.type === "color")!.id!;
    s.templates.index.sections.cartes = { type: "ap-cards", settings: {}, ...(k ? {} : { blocks: { b1: { type: bloc!.type, settings: {} } }, block_order: ["b1"] }) }; s.templates.index.order.push("cartes");
    const vise = { op: "set_setting", template: "index", section: "cartes", key: cle, ...(k ? {} : { block: "b1" }) }, valeurs = (x: ThemeSpec) => { const c = x.templates.index.sections.cartes; return k ? c.settings : c.blocks!.b1.settings; };
    const un = applyOps(s, [{ ...vise, value: "#112233" }] as any), deux = applyOps(un.spec, [{ ...vise, value: null }] as any);
    expect([valeurs(un.spec)[cle], deux.rejected, cle in valeurs(deux.spec)]).toEqual(["#112233", [], false]);
  });
});

describe("un prix écrit avec une espace", () => {
  it("« 1 200 € » s'affiche 1200 sur le site, pas 200", () => {
    expect(["1 200 €", "1\u202f200,50 €", "à partir de 1.200 €", "45 €", "12,50 €", "sur devis"].map((x) => [parsePrice(x)?.price ?? null, paPrice(x)])).toEqual([[1200, 1200], [1200.5, 1200.5], [1200, 1200], [45, 45], [12.5, 12.5], [null, null]]);
  });
});

describe("le site en ligne", () => {
  it("une page « Brouillon, non publiée » n'est pas en ligne, et rien n'y mène ; l'assistante allumée après coup se voit dès la visite suivante", async () => {
    const u = await payingUser("chasse-ligne"), { pid } = await servicesSite(u.id, "aplat", "Atelier des essais"), depart = currentTheme(pid)!.spec as ThemeSpec;
    const visee = depart.store.pages.find((p) => p.handle !== "contact" && JSON.stringify(depart.templates).includes(`/pages/${p.handle}`))!;
    expect(visee, "une page vers laquelle un bouton mène").toBeTruthy();
    const brouillon = updatePage(depart, visee.handle, { status: "draft" }).spec, r = await fr(() => renderSite(brouillon, "https://essai.test"));
    expect([...(await fr(() => renderSite(depart, "https://essai.test"))).pages.keys()]).toContain(`/pages/${visee.handle}`);
    expect([...r.pages.keys()]).not.toContain(`/pages/${visee.handle}`);
    for (const [chemin, html] of r.pages) expect(html, chemin).not.toMatch(new RegExp(`href="/pages/${visee.handle}["#?]`));

    fr(() => saveThemeVersion(pid, brouillon, "Une page en brouillon", "user"));
    await fr(() => publishSite(pid, u.id));
    const host = studioAddress(pid)!.hostname, visite = (chemin: string, repere?: string) => withAccessScope({ kind: "http" }, () => serveSite(new Request(`https://${host}${chemin}`, { headers: { host, ...(repere ? { "if-none-match": repere } : {}) } }), host, chemin));
    expect((await visite(`/pages/${visee.handle}`)).status).toBe(404);
    setSetting("suivi.assistante", "1");
    try {
      const sans = await visite("/"), repere = sans.headers.get("etag")!;
      expect((await visite("/", repere)).status).toBe(304);
      expect(await sans.text()).not.toContain("data-assistante-ia");
      allumerLAssistante(pid, true);
      const apres = await visite("/", repere);
      expect(apres.status).toBe(200);
      expect(await apres.text()).toContain("data-assistante-ia");
    } finally { setSetting("suivi.assistante", null); }
  }, 180_000);
});

describe("le site fait par SINA", () => {
  it("chaque version porte son nom entier, et un lien nommé par le client garde ses mots en le disant", async () => {
    const { account, project } = await import("./conversation209-fixtures"), E = await import("@/lib/syna-agent/custom-theme/edition"), S = await import("@/lib/syna-agent/custom-theme/theme");
    const u = await account(), pid = await project(u, "services");
    let t = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], menu: [], rev: 0, at: Date.now() } as never;
    t = S.applyStructure(t, [{ op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-prestations" }, { op: "page", key: "about", label: "Notre histoire" }, { op: "add", page: "about", section: "tn-presentation" }, { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces" }] as never) as never;
    S.saveCustomTheme(pid, { ...(t as object), menu: [{ label: "Qui suis-je", to: "about" }, { label: "Contact", to: "contact" }] } as never);
    const geste = (g: object) => fr(() => E.modifierSonSite(pid, E.GESTE.parse(g), E.etatDuSite(pid)!.rev)), menu = () => E.etatDuSite(pid)!.menu.map((m: any) => m.label);
    expect(geste({ action: "page-renommer", page: "about", label: "Mon parcours" }).dit).toBe("Page renommée. Dans le menu, son lien garde le nom que vous lui aviez donné : « Qui suis-je ».");
    expect(geste({ action: "page-renommer", page: "contact", label: "Me joindre" }).dit).toBe("Page renommée, dans le menu aussi.");
    expect(menu()).toEqual(["Qui suis-je", "Me joindre"]);
    const neuve = geste({ action: "page-ajouter", label: "Nos tarifs" }).page!;
    geste({ action: "page-retirer", page: neuve });
    expect(E.etatDuSite(pid)!.actuelle.quoi).toBe("Page retirée, et son lien enlevé du menu");
  }, 60_000);
});

describe("« Brouillon, pas visible » au Catalogue", () => {
  it("quitte aussi le site fait par SINA : ses cartes, son menu et son bloc d'achat ; sans rien en vente, l'aperçu garde ses brouillons", async () => {
    const { menuProducts, productPhotosStamp, tenueBuyData, tenueProducts } = await import("@/lib/syna-agent/custom-theme/render"), { updateProduct } = await import("@/lib/products/catalog");
    const { account, project } = await import("./conversation209-fixtures"), pid = project(await account()) as string;
    const un = createProduct(pid, { title: "Tasse en grès", price: 2400 } as never), deux = createProduct(pid, { title: "Bol en grès", price: 1900 } as never);
    const montres = () => ({ cartes: tenueProducts(pid).map((x) => x.title), menu: menuProducts(pid).map((x) => x.title), achat: tenueBuyData(pid)?.title });
    expect(montres()).toEqual({ cartes: ["Tasse en grès", "Bol en grès"], menu: ["Tasse en grès", "Bol en grès"], achat: "Tasse en grès" });
    const repere = productPhotosStamp(pid);
    updateProduct(pid, un.id, { status: "draft" });
    expect(montres()).toEqual({ cartes: ["Bol en grès"], menu: ["Bol en grès"], achat: "Bol en grès" });
    // L'aperçu ouvert se recharge : son repère change avec l'état d'un produit.
    expect(productPhotosStamp(pid)).not.toBe(repere);
    updateProduct(pid, deux.id, { status: "draft" });
    expect(montres().cartes).toContain("Tasse en grès");
  });
});

describe("la fiche Google", () => {
  it("une seule vraie photo se propose déjà ; le logo, lui, n'en est pas une", async () => {
    const u = await payingUser("chasse-google"), pid = seedHoldout(u.id, 2, "Atelier sans logo"), vues = () => fr(() => photosConseillees(loadProject(pid))).filter((x) => !x.logo).map((x) => x.id);
    expect(vues()).toEqual([]);
    const une = (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 900, channels: 3, background: "#557" } }).jpeg().toBuffer(), name: "atelier.jpg", mime: "image/jpeg", role: "lifestyle", origin: "upload" })).id;
    expect(vues()).toEqual([une]);
    await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 900, channels: 3, background: "#fff" } }).png().toBuffer(), name: "logo.png", mime: "image/png", role: "social-avatar", origin: "generated" });
    expect(fr(() => photosConseillees(loadProject(pid)))[0].logo).toBe(true);
    expect(vues()).toEqual([une]);
  });
});
