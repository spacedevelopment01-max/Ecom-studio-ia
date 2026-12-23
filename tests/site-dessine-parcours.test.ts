/**
 * LE SITE D'UN CLIENT, DU PREMIER DESSIN AU VRAI SITE (23 décembre 2026 ; ses mots : « créer des images du thème et toutes les pages et
 * une fois validé, les coder », « tous les nouveaux thèmes des clients seront montés grâce aux images et au codage »). Les trois temps,
 * pour une boutique et pour une entreprise de services inventées, avec la vraie tâche du Studio : seuls les fournisseurs sont imités
 * (`site-dessine-atelier.ts`). Aucun appel payant, aucun navigateur.
 */
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PLAN_BOUTIQUE, PLAN_SERVICES, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ dessins: [] as { prompt: string; roles: string[] }[], photos: [] as { prompt: string; roles: string[]; aspect: string }[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number, i: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + (i * 37) % 120, g: 90 + (i * 53) % 120, b: 80 + (i * 71) % 120 } } }).png().toBuffer();
  return { ...(await orig<object>()),
    aiSitePageMockup: async (_c: unknown, x: { prompt: string; references: { role: string }[] }) => { images.dessins.push({ prompt: x.prompt, roles: x.references.map((r) => r.role) }); return png(256, 384, images.dessins.length); },
    aiSitePhoto: async (_c: unknown, x: { prompt: string; references: { role: string }[]; aspect: string }) => { images.photos.push({ prompt: x.prompt, roles: x.references.map((r) => r.role), aspect: x.aspect }); return png(x.aspect === "2:3" ? 256 : 384, x.aspect === "3:2" ? 256 : 384, images.photos.length + 20); } };
});
const { client, contient, E, fr, one, outil, T, tache, Th } = await import("./site-dessine-client"), { loadProject } = await import("@/lib/projects");
type Client = import("./site-dessine-client").Client;

describe("une boutique : ses dessins, ses pages, son vrai site", () => {
  let c: Client;
  beforeAll(async () => { c = await client(false); }, 60_000);

  it("premier temps : l'accueil pensé, relu, dessiné, puis tout s'arrête ; son état est gardé en entier", async () => {
    const a = repondre(PLAN_BOUTIQUE);
    images.dessins.length = 0; images.photos.length = 0;
    const { res } = await tache(c, { phase: "dessins" }, a);
    expect(res.etape).toBe("dessins");
    expect(images.dessins).toHaveLength(4); expect(images.photos).toHaveLength(0);
    const s = E.siteDessine(c.pid)!;
    expect(s.accueil.dessins.map((d) => d.nom)).toEqual(["1-haut", "2-milieu", "3-bas", "tel-1"]);
    expect(s.accueil.plan.sections).toHaveLength(9);
    expect(s.pages).toBeNull(); expect(E.tempsSuivant(s)).toBe("pages");
    // L'en-tête du dessin est celui que le site aura, avec SES pages dans le menu.
    expect(images.dessins[0].prompt).toMatch(/EN-TÊTE : le logo au centre/);
    expect(images.dessins[0].prompt).toMatch(/« La boutique ».*« À propos ».*« Contact ».*« Questions »/);
    // La liste des produits se dessine avec ses vraies lignes, et rien n'invente un produit sans photo.
    expect(images.dessins[0].prompt).toContain("« Assiette plate, 32 € »");
    expect(images.dessins[0].prompt).toMatch(/PRODUITS SANS PHOTO : « Carafe »/);
  }, 60_000);

  it("un changement demandé avec ses mots : seul le dessin concerné est refait, à partir de celui qu'il a vu", async () => {
    const avant = E.siteDessine(c.pid)!, nouvelle = { ...PLAN_BOUTIQUE.sections[3], textes: ["Le grès, et rien d'autre.", ...PLAN_BOUTIQUE.sections[3].textes.slice(1)] };
    images.dessins.length = 0;
    const { res } = await tache(c, { phase: "dessins", change: true, retouches: "le titre du milieu, dis plutôt le grès et rien d'autre" }, repondre(PLAN_BOUTIQUE, { retouche: { compris: "Il veut un autre titre au milieu de l'accueil : je l'écris.", changements: [{ page: "home", section: 4, nouvelle }], dessins: [] } }));
    expect(res).toMatchObject({ etape: "dessins", change: true, refaits: ["2-milieu"], gardees: [] });
    expect(images.dessins).toHaveLength(1);
    expect(images.dessins[0].roles.filter((r) => r.startsWith("depart:"))).toHaveLength(1);
    expect(images.dessins[0].prompt).toMatch(/LE CLIENT A VU CE DESSIN ET DEMANDE UN CHANGEMENT[\s\S]*le grès et rien d'autre[\s\S]*« Le grès, et rien d'autre\. »/);
    const s = E.siteDessine(c.pid)!;
    expect(s.accueil.plan.sections[3].textes[0]).toBe("Le grès, et rien d'autre.");
    expect(s.accueil.dessins[1].image).not.toBe(avant.accueil.dessins[1].image);
    expect(s.accueil.dessins[1].avant).toEqual([avant.accueil.dessins[1].image]);
    for (const i of [0, 2, 3]) expect(s.accueil.dessins[i].image).toBe(avant.accueil.dessins[i].image);
  }, 60_000);

  it("deuxième temps : toutes ses autres pages, pensées ensemble, dessinées dans l'allure de l'accueil ; une page oubliée se redemande seule", async () => {
    const a = repondre(PLAN_BOUTIQUE, { pagesOubliees: ["contact"] });
    images.dessins.length = 0;
    const { res } = await tache(c, { phase: "pages" }, a);
    const s = E.siteDessine(c.pid)!;
    expect(s.pages!.liste.map((x) => x.cle)).toEqual(["shop", "product", "about", "contact", "aide"]);
    expect(a.appels.filter((x) => x.cle === "syna-dessin-plan-pages-1")).toHaveLength(2);
    expect(a.appels.filter((x) => x.cle === "syna-dessin-plan-pages-1")[1].prompt).not.toContain("cle « about »");
    // La fiche est écrite pour le produit vedette ; la pièce qui fonctionne a une vraie façon.
    expect(a.appels.find((x) => x.cle === "syna-dessin-plan-pages-1")!.prompt).toContain("écrite pour « Assiette plate »");
    expect(s.pages!.liste.find((x) => x.cle === "product")!.facon).toBe("tn-achat:simple");
    expect(s.pages!.liste.find((x) => x.cle === "product")!.dessins).toHaveLength(2);
    // Chaque dessin reçoit le logo et le haut de l'accueil validé ; le second dessin d'une page reçoit le premier.
    for (const d of images.dessins) expect(d.roles.slice(0, 2)).toEqual(["logo", "accueil"]);
    const suite = images.dessins.filter((d) => d.roles.includes("suite"));
    expect(suite.length).toBeGreaterThanOrEqual(2);
    for (const d of suite) expect(d.prompt).toMatch(/AUCUN logo ni en-tête dans ce dessin/);
    expect(images.dessins.some((d) => /BLOC QUI FONCTIONNE « acheter »[\s\S]*« Assiette plate », son prix « 32 € »/.test(d.prompt))).toBe(true);
    expect(res.dessins).toHaveLength(images.dessins.length);
    expect(E.tempsSuivant(s)).toBe("site");
  }, 60_000);

  it("troisième temps : photos, code, contrôles, une reprise ; le vrai site est posé, écrit, sans rien d'inventé", async () => {
    const a = repondre(PLAN_BOUTIQUE, { photoRefusee: "Une main apparaît au bord de la table.", oublier: ["À propos", 3], inventer: ["La boutique", "Livraison offerte dans toute la France dès demain."], regard: (p) => (p === "Accueil" ? [{ partie: 3, quoi: "La photo touche le texte.", corriger: "Plus d'espace entre les deux." }] : []) });
    images.photos.length = 0;
    const { res, cp } = await tache(c, { phase: "site" }, a);
    expect(res.etape).toBe("site");
    const t = Th.loadCustomTheme(c.pid)!;
    expect(t.methode).toBe("dessin");
    expect(t.pages.map((p) => p.key)).toEqual(expect.arrayContaining(["home", "shop", "product", "about", "contact", "aide", "cart", "compte", "legal", "404"]));
    const d = await import("@/lib/syna-agent/custom-theme/dessinees");
    expect(t.pages.find((p) => p.key === "home")!.sections.filter((x) => d.estDessinee(x))).toHaveLength(9);
    // La pièce qui fonctionne est à sa place : en haut de la fiche, après l'ouverture de la boutique.
    expect(t.pages.find((p) => p.key === "product")!.sections[0].id).toBe("tn-achat");
    expect(t.pages.find((p) => p.key === "shop")!.sections[1].id).toBe("tn-catalogue");
    expect(t.header).toMatchObject({ id: "tn-entete-liens", construction: "logo-centre" }); expect(t.footer).toMatchObject({ id: "tn-pied-complet", construction: "grand-nom" });
    // La photo refusée est refaite UNE fois, avec le défaut dit ; la partie oubliée et la phrase inventée sont reprises.
    expect(images.photos.filter((x) => /CETTE PHOTO EST REFAITE[\s\S]*Une main apparaît/.test(x.prompt))).toHaveLength(1);
    const corriger = a.appels.filter((x) => x.cle === "syna-dessin-corriger-1");
    expect(corriger.find((x) => x.prompt.includes("PAGE « À propos »"))!.prompt).toMatch(/Partie 3 : cette partie n'a pas été écrite/);
    expect(corriger.find((x) => x.prompt.includes("PAGE « La boutique »"))!.prompt).toMatch(/pas dans le plan, à retirer : « Livraison offerte dans toute la France dès demain\. »/);
    expect(corriger.find((x) => x.prompt.includes("PAGE « Accueil »"))!.prompt).toMatch(/Partie 3 : La photo touche le texte\. → Plus d'espace entre les deux/);
    const tout = JSON.stringify(t);
    expect(tout).not.toContain("Livraison offerte dans toute la France");
    expect(t.pages.find((p) => p.key === "about")!.sections).toHaveLength(4);
    // Plus aucun texte d'exemple : chaque pièce a ses mots ; ce qui reste ne vient que du client.
    expect(tout).not.toMatch(/Brindi/);
    expect(res.reste.filter((x: string) => !/À compléter|photos? de tes produits|photo/i.test(x))).toEqual([]);
    expect(Object.keys(cp)).toContain("code:home");
    expect(E.tempsSuivant(E.siteDessine(c.pid))).toBe("fini");
  }, 120_000);

  it("une fiche par produit : ses mots, sa photo ; ce qui n'est pas vrai pour lui n'y est pas", () => {
    const t = Th.loadCustomTheme(c.pid)!, fiches = t.pages.filter((p) => /^product/.test(p.key));
    expect(fiches.map((p) => p.product)).toEqual(["assiette-plate", "bol-du-matin", "carafe"]);
    const bol = JSON.stringify(fiches[1].sections), carafe = JSON.stringify(fiches[2].sections);
    expect(bol).toContain("Bol du matin : à prendre en main."); expect(bol).not.toContain("26 cm de large");
    // La carafe n'a pas de vraie photo : la partie qui montrait le produit en photo ne s'y montre pas, aucune photo n'est inventée.
    expect(carafe).not.toContain("Elle tient toute seule"); expect(images.photos.some((x) => /« Carafe »/.test(x.prompt))).toBe(false);
    const uids = Th.allSections(t).map((x) => x.s.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it("le site passe les contrôles du Studio, s'affiche avec ses vraies données et part en boutique", async () => {
    const t = Th.loadCustomTheme(c.pid)!, { siteKind } = await import("@/lib/syna-agent/custom-theme/tools"), { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install");
    expect(Th.checkCustomTheme(t, siteKind(outil(c))).filter((x) => x.level === "bloquant").map((x) => x.text)).toEqual([]);
    const html = renderCustomTheme(loadProject(c.pid), t);
    contient(html, ["Assiette plate", "32 €", "La table du dimanche, tous les jours."]);
    const ex = customThemeExport(c.pid);
    if (process.env.VOIR) (await import("node:fs")).writeFileSync(process.env.VOIR, JSON.stringify({ sections: ex.spec.customSections, pages: t.pages.map((x) => ({ key: x.key, ids: x.sections.map((y) => [y.id, y.uid]) })), html }));
    expect(ex.problems.filter((x) => /refusée par le contrôle|thème :/.test(x.text))).toEqual([]);
    expect(Object.values(ex.spec.customSections).length).toBeGreaterThan(20);
  }, 60_000);

  it("ce qu'elle montre : ses dessins page par page, puis où en est le vrai site ; jamais le mot « maquette »", async () => {
    const v = await fr(async () => T.dessinVoirTool.run(outil(c), {})) as { ok: boolean; data: Record<string, any>; summary: string; hint: string };
    expect(v).toMatchObject({ ok: true, data: { etape: "site" } });
    expect(v.summary).toMatch(/onglet Boutique/); expect(v.hint).toContain("custom.show");
    const pages = one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? AND json_extract(payload,'$.phase')='pages' AND status='done'", c.pid)!;
    const p = await fr(async () => T.dessinVoirTool.run(outil(c), { tache: pages.id })) as typeof v;
    expect(p.data.images.map((x: { page: string }) => x.page)).toEqual(expect.arrayContaining(["La boutique", "Fiche produit", "À propos", "Contact", "Questions"]));
    expect(p.summary).not.toMatch(/maquette/i);
  });
});

describe("une entreprise de services : le même chemin", () => {
  it("ses prestations, sa page de devis, ni panier ni boutique, ni page que personne ne verrait", async () => {
    const c = await client(true), a = repondre(PLAN_SERVICES);
    await tache(c, { phase: "dessins" }, a); await tache(c, { phase: "pages" }, a);
    expect(E.siteDessine(c.pid)!.pages!.liste.map((x) => x.cle)).toEqual(["prestations", "devis", "about", "contact", "aide"]);
    const { res } = await tache(c, { phase: "site" }, a), t = Th.loadCustomTheme(c.pid)!;
    expect(t.pages.map((p) => p.key)).toEqual(["home", "prestations", "devis", "about", "contact", "aide", "legal", "404"]);
    expect(t.pages.find((p) => p.key === "devis")!.sections.map((x) => x.id)).toContain("tn-devis");
    expect(t.header!.id).toBe("tn-entete-services"); expect(t.footer!.id).toBe("tn-pied-services"); expect(t.search).toBeNull();
    const { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), html = renderCustomTheme(loadProject(c.pid), t);
    contient(html, ["Taille douce", "180 €", "Amboise", "02 00 00 00 00"]);
    expect(/<main[\s\S]*Ajouter au panier[\s\S]*<\/main>/.test(html)).toBe(false);
    expect(res.reste.filter((x: string) => !/À compléter|photo/i.test(x))).toEqual([]);
    // Une entreprise de services valide son site sans qu'une règle de boutique ne le bloque.
    const { siteKind } = await import("@/lib/syna-agent/custom-theme/tools");
    expect(Th.checkCustomTheme(t, siteKind(outil(c))).filter((x) => x.level === "bloquant").map((x) => x.text)).toEqual([]);
  }, 120_000);
});
