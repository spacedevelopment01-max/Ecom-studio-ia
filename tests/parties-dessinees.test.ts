/**
 * LES PARTIES DESSINÉES (23 décembre 2026, le propriétaire : « tous les nouveaux thèmes des clients seront montés grâce aux images et
 * au codage »). Ce qu'écrit le modèle de code devient un vrai site : rien de dangereux n'entre, le style d'une partie ne sort pas de
 * cette partie, les produits et les prix sont ceux du client, tout se retouche au clic et part en boutique. Aucune IA.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { ATELIER, PIECES, siteDessineExemple } from "./site-dessine-exemple";
process.env.STUDIO_SYNA_AGENT = "1";

describe("le HTML d'une partie est rangé avant d'entrer dans le site", () => {
  const ranger = async (html: string, o: Record<string, unknown> = {}) => (await import("@/lib/syna-agent/custom-theme/dessinees")).rangerPartie(html, { pages: ["home", "shop", "contact", "legal"], photos: { "1": { src: "/api/files/a1", width: 1200, height: 800 } }, premiere: false, h1: false, nom: "Essai", ...o });

  it("rien de dangereux ni de caché : scripts, styles, gestes écrits, adresses extérieures, balises inconnues", async () => {
    const r = await ranger(`<section class="x" onclick="vol()" id="a"><script>vol()</script><style>.x{}</style><h2 style="color:red;--n:3" onmouseover="x()">Bonjour</h2><marquee>Un mot</marquee><a href="https://ailleurs.example" data-go="shop">Voir</a><iframe src="//x"></iframe><svg><path d="M0"/></svg></section>`);
    expect(r.html).not.toMatch(/script|<style|onclick="vol|onmouseover|ailleurs|iframe|svg|marquee|id="|color:red/);
    expect(r.html).toContain(`style="--n:3"`);
    expect(r.html).toContain("Un mot");
    expect(r.html).toMatch(/^<section class="dz dz-x">/);
  });

  it("chaque lien mène à une vraie page ; un lien inconnu est rendu en clair et corrigé par ses mots ; un bouton seul devient un lien", async () => {
    const r = await ranger(`<section><a data-go="boutique">Voir la boutique</a><button>Nous écrire</button><a href="tel:0612345678">Appelez l'atelier</a><a href="tel:0612345678">06 12 34 56 78</a></section>`);
    expect(r.html).toMatch(/<a data-go="shop" href="#" onclick="return false">Voir la boutique<\/a>/);
    expect(r.html).toMatch(/<a [^>]*data-go="contact"[^>]*>Nous écrire<\/a>/);
    expect(r.defauts.join()).toContain("« boutique »");
    // Un bouton d'appel garde ses mots ; un numéro écrit, lui, vient de la fiche du client.
    expect(r.html).toMatch(/data-info="telephone" data-garder>Appelez l'atelier/);
    expect(r.html).toMatch(/data-info="telephone">06 12/);
  });

  it("une photo inventée est refusée, les vraies ont leur adresse et leur taille ; un seul grand titre par page", async () => {
    const r = await ranger(`<section><h1>Un</h1><img data-photo="P1" alt="Le tour"><img data-photo="P9" alt="?"><img src="https://x.test/a.jpg"></section>`);
    expect(r.html).toContain(`src="/api/files/a1" width="1200" height="800"`);
    expect((r.html.match(/<img/g) ?? []).length).toBe(1);
    expect(r.defauts).toHaveLength(2);
    expect(r.html).toContain("<h2>Un</h2>");
    expect((await ranger(`<section><h2>Un</h2></section>`, { h1: true })).html).toContain("<h1>Un</h1>");
  });

  it("une liste garde un seul modèle de carte et refuse un champ qui n'existe pas", async () => {
    const r = await ranger(`<section><div data-liste="produits"><a><b data-champ="nom"></b><i data-champ="etoiles"></i></a><a><b>Faux produit</b></a></div><div data-liste="magie"><p data-modele>x</p></div></section>`);
    expect(r.html).toContain("data-modele");
    expect(r.html).not.toContain("Faux produit");
    expect(r.defauts.join()).toMatch(/« etoiles »/);
    expect(r.defauts.join()).toMatch(/« magie »/);
  });
});

describe("le style d'une partie ne sort jamais de cette partie", () => {
  const feuille = async (css: string, racine = `.dz[data-ct="s1"]`) => (await import("@/lib/syna-agent/custom-theme/dessinees")).rangerFeuille(css, racine);

  it("chaque règle est rangée sous son repère, dans les écrans comme en dehors", async () => {
    const { css } = await feuille(`.carte,h2:hover{color:red}@media (max-width:600px){.carte{display:grid}}:scope{padding:0}body .x{margin:0}`);
    expect(css).toContain(`.ctw .dz[data-ct="s1"] .dz-carte`);
    expect(css).toContain(`.ctw .dz[data-ct="s1"].dz-carte`);
    expect(css).toMatch(/@media \(max-width:600px\)\{\.ctw \.dz\[data-ct="s1"\] \.dz-carte/);
    expect(css).toContain(`.ctw .dz[data-ct="s1"]{padding:0}`);
    for (const regle of css.replace(/@media[^{]*\{/g, "").split("}").filter(Boolean)) for (const s of regle.split("{")[0].split(",")) expect(s.trim()).toMatch(/^\.ctw /);
  });

  it("des règles écrites l'une dans l'autre se rangent aussi", async () => {
    const { css } = await feuille(`.carte{color:red;&:hover{color:blue}.nom{margin:0}@media (max-width:600px){color:green}}`);
    expect(css).toContain(`.ctw .dz[data-ct="s1"] .dz-carte:hover,.ctw .dz[data-ct="s1"].dz-carte:hover{color:blue}`);
    expect(css).toContain(`.ctw .dz[data-ct="s1"] .dz-carte .dz-nom,`);
    expect(css).toMatch(/@media \(max-width:600px\)\{\.ctw \.dz\[data-ct="s1"\] \.dz-carte[^{]*\{color:green\}\}/);
  });

  it("ni adresse extérieure, ni élément collé à l'écran, ni police étrangère, ni texte caché ; deux animations du même nom ne se gênent pas", async () => {
    const { css, retires } = await feuille(`@import "x.css";@font-face{font-family:X;src:url(x)}.a{background:url(https://x);position:fixed;font-family:"Comic Sans",cursive;z-index:9999;animation:monte 1s}.a::before{content:"Promotion -50 %"}.b{font:700 14px/1.2 Arial,sans-serif}.c::after{content:"→"}@keyframes monte{from{opacity:0}to{opacity:1}}`);
    expect(css).not.toMatch(/@import|@font-face|url\(|fixed|Comic|9999|Promotion|Arial/);
    expect(css).toContain(`content:"→"`);
    expect(css).toContain("font-family:var(--f-ui)");
    expect(css).toMatch(/font:700 14px\/1\.2 var\(--f-ui\)/);
    const nom = /@keyframes ([\w-]+)/.exec(css)![1];
    expect(css).toContain(`animation:${nom} 1s`);
    expect(css).toMatch(/\{from\{opacity:0\}to\{opacity:1\}\}/);
    expect(retires.length).toBeGreaterThan(3);
    await expect(feuille(".a{color:red")).resolves.toBeTruthy();
    await expect(feuille("}.a{color:red}")).rejects.toThrow(/ne se lit pas/);
  });
});

describe("le site dessiné vit avec les données du client", () => {
  let pid = "", rev = 0, uidProduits = "", uidAtelier = "";
  const R = () => import("@/lib/syna-agent/custom-theme/render"), S = () => import("@/lib/syna-agent/custom-theme/theme"), P = () => import("@/lib/projects"), E = () => import("@/lib/syna-agent/custom-theme/edition");
  const rendu = async () => { const r = await R(), p = (await P()).loadProject(pid); return r.renderCustomTheme(p, (await S()).loadCustomTheme(pid)!, { embed: true }); };
  const partie = (html: string, uid: string) => new RegExp(`<section data-ct="${uid}"[\\s\\S]*?</section>`).exec(html)![0];

  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures");
    const { saveAsset } = await import("@/lib/library"), { default: sharp } = await import("sharp"), C = await import("@/lib/products/catalog");
    const u = await account(); pid = await project(u);
    const image = async (nom: string, fond: string, role = "site") => (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 600, channels: 3, background: fond } }).jpeg().toBuffer(), name: nom, mime: "image/jpeg", role, origin: "generated" } as any)).id;
    const vue = await image("assiette.jpg", "#99aabb", "original");
    for (const [title, price, photo] of [["Assiette plate", 3200, vue], ["Bol du matin", 2400, vue], ["Carafe", null, null]] as const) C.createProduct(pid, { title, price, status: "active", images: photo ? [{ assetId: photo, alt: "" }] : [], categories: ["Table"], description_html: "<p>Tournée à la main, une par une.</p>" } as any);
    const { run } = await import("@/lib/db");
    run("UPDATE projects SET settings_json=json_set(COALESCE(settings_json,'{}'),'$.company',json(?)) WHERE id=?", JSON.stringify({ email: "bonjour@essai.test", shipping: "Expédié sous 48 h" }), pid);
    const t = await siteDessineExemple([await image("table.jpg", "#775533"), await image("tour.jpg", "#335577"), await image("bols.jpg", "#557733")]);
    rev = (await S()).saveCustomTheme(pid, t).rev;
    const home = t.pages.find((p) => p.key === "home")!;
    uidProduits = home.sections.find((s) => s.nom === PIECES.nom)!.uid; uidAtelier = home.sections.find((s) => s.nom === ATELIER.nom)!.uid;
  }, 120_000);

  it("les cartes montrent les vrais produits, leur prix et leur page ; un produit sans photo garde sa place", async () => {
    const h = partie(await rendu(), uidProduits);
    expect((h.match(/class="dz-carte"/g) ?? []).length).toBe(3);
    expect(h).toContain("Assiette plate"); expect(h).toMatch(/32 ?€|32\u00a0€/); expect(h).toContain("Ta photo ici"); expect(h).toContain("À compléter : prix");
    expect(h).not.toMatch(/data-champ|data-modele|data-liste/);
    expect(h).toContain(`data-go="product`);
  });

  it("un prix changé au catalogue change sur le site, sans toucher au site", async () => {
    const C = await import("@/lib/products/catalog"), p = C.listProducts(pid).find((x) => x.data.title === "Bol du matin")!;
    C.updateProduct(pid, p.id, { ...p.data, price: 2900 } as any);
    expect(partie(await rendu(), uidProduits)).toMatch(/29[ \u00a0]€/);
  });

  it("une information de l'entreprise vient de sa fiche ; celle qui manque est dite, jamais inventée", async () => {
    const h = await rendu();
    expect(h).toContain("Expédié sous 48 h");
    expect(h).toContain(`href="mailto:bonjour@essai.test"`);
    expect(h).toContain("À compléter : téléphone");
  });

  it("un texte de la partie se change au clic ; un prix, lui, renvoie au catalogue", async () => {
    const e = await E(), s = await S(), t = s.loadCustomTheme(pid)!;
    const vise = { path: "div:nth-child(1) > div:nth-child(2) > h2:nth-child(1)", tag: "h2", text: "La terre, l'eau, vingt minutes." }, lu: any = e.decrire(pid, t, uidAtelier, vise);
    expect(lu.champs[0].valeur).toBe("La terre, l'eau, vingt minutes.");
    rev = e.modifierSonSite(pid, e.GESTE.parse({ action: "textes", uid: uidAtelier, ...vise, champs: [{ i: lu.champs[0].i, avant: lu.champs[0].valeur, valeur: "La terre et le feu" }] }), rev).rev;
    expect(partie(await rendu(), uidAtelier)).toContain("La terre et le feu");
    expect((e.decrire(pid, s.loadCustomTheme(pid)!, uidProduits, { path: "div:nth-child(1) > div:nth-child(2) > a:nth-child(1) > span:nth-child(3)", tag: "span", text: "32 €" }) as any).origine).toBe("catalogue");
    expect(e.sectionVue(s.loadCustomTheme(pid)!, uidAtelier)!.titre).toBe("L'atelier");
  });

  it("en boutique, les produits sont lus en direct, et ce que le client a masqué ou recoloré part avec le site", async () => {
    const e = await E(), I = await import("@/lib/syna-agent/custom-theme/install"), O = await import("@/lib/theme/ops");
    rev = e.modifierSonSite(pid, e.GESTE.parse({ action: "masquer", uid: uidAtelier, path: "div:nth-child(1) > div:nth-child(2) > p:nth-child(3)" }), rev).rev;
    rev = e.modifierSonSite(pid, e.GESTE.parse({ action: "couleur", uid: uidAtelier, path: "div:nth-child(1) > div:nth-child(2) > p:nth-child(2)", tag: "p", text: "", couleur: "#aa3300" }), rev).rev;
    const { spec } = I.customThemeExport(pid, { dropMissing: true }), liquid = (uid: string) => spec.customSections[`es-custom-${uid}`].liquid;
    expect(liquid(uidProduits)).toMatch(/\{%- for product in collections\.all\.products limit: 4 -%\}<a class="dz-carte" href="\{\{ product\.url \}\}">/);
    expect(liquid(uidProduits)).toContain("{{ product.price | money }}");
    expect(liquid(uidProduits)).not.toContain("Assiette plate");
    expect(liquid(uidAtelier)).not.toContain("Le bord garde la trace des doigts");
    expect(liquid(uidAtelier)).toContain("<p hidden></p>");
    expect(liquid(uidAtelier)).toContain("#aa3300");
    expect(liquid(uidAtelier)).toContain(`data-ct="${uidAtelier}"`);
    for (const [k, s] of Object.entries(spec.customSections)) expect(O.validateCustomSection(s.liquid), k).toBeNull();
    // Le style commun du site part une fois, avec l'en-tête.
    expect(Object.values(spec.customSections).filter((s) => s.liquid.includes(".dz-ouverture") || s.liquid.includes("--marge")).length).toBeGreaterThan(0);
  });
});
