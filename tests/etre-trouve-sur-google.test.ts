/**
 * ÊTRE TROUVÉ SUR GOOGLE, EN MOTS SIMPLES (23 décembre 2026). Un plombier lisait « Être trouvé sur « réparation de fuites et rénovation de
 * salles de bain · réparation de fuites et r lyon » », puis « maillage interne », « hreflang » et « LocalBusiness » ; et le bouton
 * « Rédiger » d'un client abonné répondait toujours par un refus. Aucun appel à l'IA.
 */
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";

const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jeton.token ? { value: jeton.token } : undefined) }) }));

/** Les mots du métier de référenceur : aucun client ne les lit. */
const JARGON = /\b(SEO|slug|hreflang|sitemap|robots\.txt|canonique|m[ée]ta-?descriptions?|maillage|s[ée]mantique|CPC|LocalBusiness|FAQPage|JSON|H1|H2|H3|audit|indexation|balises?|[ée]ditorial|cannibalisation|mots?-cl[ée]s?|requ[êe]te)\b/i;
const textesFr = (f: string) => [...fs.readFileSync(f, "utf8").matchAll(/\bt\((["`])((?:(?!\1)[^\\]|\\.)*)\1/g)].map((m) => m[2]);

describe("être trouvé sur Google", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject, saveProduct, saveServices } = await import("@/lib/projects");
  const { createProduct } = await import("@/lib/products/catalog");
  const { resolveTrade, tradeText } = await import("@/lib/brain/trade");
  const { researchKeywords } = await import("@/lib/seo-v2/keywords");
  const { seoStrategy } = await import("@/lib/seo-v2/strategy");
  const { plannedPages, sitePages } = await import("@/lib/seo-v2/pages");
  const { etreTrouve } = await import("@/lib/seo-v2/etre-trouve");
  const { enMotsSimples } = await import("@/lib/seo-v2/mots-simples");
  const { localTopics } = await import("@/lib/engine/blog");
  const { ouvrirSaSession } = await import("./onglets-repondent");
  const fr = <T>(fn: () => T | Promise<T>) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  async function artisan(offre: string, prestations: string[] = []) {
    const user = await account(), pid = project(user, "services") as string, p = loadProject(pid);
    saveProduct(pid, { ...p.product, name: offre, category: offre.split(",")[0], summary: `${offre}. Je me déplace.`, sector: "batiment" });
    saveServices(pid, { ...p.services, area: "Lyon et ses environs", phone: "04 65 71 00 12", services: prestations.map((name) => ({ name, description: "" })) });
    return { user, pid };
  }

  it("le métier est reconnu à ce qu'il répare, et jamais coupé au milieu d'un mot", async () => {
    const { pid } = await artisan("Réparation de fuites et rénovation de salles de bain, à domicile", ["Recherche et réparation de fuite", "Rénovation de salle de bain"]), p = loadProject(pid);
    expect(resolveTrade(tradeText(p), "batiment").labels.fr).toBe("plombier");
    const r = researchKeywords(p, "fr", plannedPages(p));
    expect(r.clusters[0].primary.term).toBe("plombier lyon");
    expect(etreTrouve(seoStrategy(p, "fr"), "fr").recherches).toEqual(expect.arrayContaining(["plombier lyon", "recherche et réparation de fuite lyon", "rénovation de salle de bain lyon"]));
    // Une fuite de toiture reste au couvreur ; un métier que le Studio ne connaît pas garde ses mots à lui, entiers.
    expect(resolveTrade("Réparation de fuites de toiture, couvreur").labels.fr).toBe("couvreur");
    expect(resolveTrade("Accordage et restauration de pianos anciens · Accordage et restauration de pianos anciens, chez vous", "domicile").labels.fr).toBe("Accordage et restauration de pianos anciens");
  });

  it("des idées d'articles bien écrites, pour un artisan comme pour une boutique", async () => {
    const { pid } = await artisan("Réparation de fuites et rénovation de salles de bain, à domicile", ["Recherche et réparation de fuite"]);
    const titres = (await fr(() => localTopics(loadProject(pid)))).map((x) => x.title);
    expect(titres).toContain("Plombier : les questions à poser avant de choisir");
    expect(titres.some((x) => x.startsWith("Plombier (Lyon) : comment ça se passe avec "))).toBe(true);
    for (const x of titres) expect(x).not.toMatch(/Comment se déroule|avant de choisir réparation/);
    const user = await account(), boutique = project(user, "products") as string;
    createProduct(boutique, { title: "Fauteuil Alcôve", price: 72000, status: "active" });
    expect((await fr(() => localTopics(loadProject(boutique)))).map((x) => x.title)).toContain("Fauteuil Alcôve au quotidien : où et comment en profiter");
  });

  it("ce qui manque se dit simplement, avec la phrase à compléter pour SINA", async () => {
    const { pid } = await artisan("Pose de parquet"), v = etreTrouve(seoStrategy(loadProject(pid), "fr"), "fr");
    expect(v.manque.length).toBeGreaterThan(0);
    for (const m of v.manque) { expect(m.dit).not.toMatch(JARGON); expect(m.demande).not.toMatch(JARGON); }
    expect(v.manque[0]).toEqual({ dit: "Comment se passe une prestation : les étapes, les matériaux, les délais.", demande: "Voici comment se passe une prestation chez moi : [les étapes, les matériaux, les délais]." });
    const user = await account(), boutique = loadProject(project(user, "products") as string), w = etreTrouve(seoStrategy(boutique, "fr"), "fr");
    expect(w.manque.map((m) => m.dit)).toEqual(expect.arrayContaining(["Vos conditions de livraison.", "Vos conditions de retour."]));
    expect(w.pagesAFaire).toEqual([]);
  });

  it("la page « Notre histoire » du site de SINA existe : elle n'est plus annoncée comme prévue", async () => {
    const { associatePages } = await import("@/lib/seo-v2/pages");
    const { pid } = await artisan("Pose de parquet"), planned = plannedPages(loadProject(pid));
    const histoire = { key: "page:notre-histoire", title: "Notre histoire", url: "/pages/a-propos", kind: "page" as const, status: "existing" as const };
    expect(associatePages(planned, [histoire]).get("brand:a-propos")).toEqual(histoire);
    expect(sitePages(loadProject(pid)).find((x) => x.key === "brand:a-propos")?.status).toBe("planned");
  });

  it("les contrôles d'un texte se lisent sans mot du métier", () => {
    const lus = ["titre H1 absent", "2 titres H1 (un seul attendu)", "intertitre H3 « Entretien » sans H2 au-dessus", "titre SEO ou méta-description absent", "titre SEO de 72 caractères (60 visés)", "méta-description de 190 caractères (155 visés)", "mot-clé « plombier lyon » répété 9 fois (6 % du texte)", "mot-clé « plombier lyon » absent du texte et du titre"].map(enMotsSimples);
    for (const x of lus) expect(x).not.toMatch(JARGON);
    expect(lus[1]).toBe("la page a 2 grands titres : gardez-en un seul");
    expect(enMotsSimples("affirmation non confirmée : « certifié » (label)")).toBe("à prouver ou à retirer : « certifié » (label)");
  });

  it("aucun mot de référenceur dans ce que le client lit (Blog, Produit, Activité)", () => {
    for (const f of ["src/components/studio/content-panel.tsx", "src/components/studio/etre-trouve.tsx"]) expect(textesFr(f).filter((x) => JARGON.test(x)), f).toEqual([]);
  });

  it("l'écran reçoit la vue simple ; un article commence avec le titre de l'idée choisie", async () => {
    const { user, pid } = await artisan("Réparation de fuites, à domicile", ["Recherche de fuite"]);
    jeton.token = await ouvrirSaSession(user.id);
    const lire = await import("@/app/api/projects/[id]/content/v2/route"), blog = await import("@/app/api/projects/[id]/blog/route");
    const ctx = { params: Promise.resolve({ id: pid }) } as never;
    const vue = await (await lire.GET(new Request("http://localhost/x?lang=fr"), ctx)).json();
    expect(vue.trouver.recherches[0]).toBe("plombier lyon");
    expect(vue.siteDeSina).toBe(false);
    const ecrire = (titre?: string) => blog.PUT(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", origin: "http://localhost" }, ...(titre ? { body: JSON.stringify({ titre }) } : {}) }), ctx).then((r) => r.json());
    const a = await ecrire("Plombier : les questions à poser avant de choisir"), b = await ecrire("Plombier : les questions à poser avant de choisir"), c = await ecrire();
    expect(a.article.title).toBe("Plombier : les questions à poser avant de choisir");
    expect(b.article.id).toBe(a.article.id);
    expect(c.article.id).not.toBe(a.article.id);
  });
});
