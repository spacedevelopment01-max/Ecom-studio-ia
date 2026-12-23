/**
 * UNE PAGE OU UNE PARTIE DE PLUS SUR UN SITE DESSINÉ (23 décembre 2026 ; ses mots : « tous les nouveaux thèmes des clients seront montés
 * grâce aux images et au codage »). Avant, ce que le client ajoutait à son site fini venait d'une bibliothèque de pièces toutes faites. Elle se
 * dessine maintenant comme le reste : pensée avec son site sous les yeux, relue, montrée, puis construite et posée seule. Vraies tâches du
 * Studio, fournisseurs imités (`site-dessine-atelier.ts`). Aucun appel payant, aucun navigateur.
 */
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { planDeLAjout, PLAN_BOUTIQUE, PLAN_SERVICES, repondre, S } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ dessins: [] as { prompt: string; roles: string[]; aspect?: string }[], photos: [] as { prompt: string; aspect: string }[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number, i: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + (i * 37) % 120, g: 90 + (i * 53) % 120, b: 80 + (i * 71) % 120 } } }).png().toBuffer();
  return { ...(await orig<object>()),
    aiSitePageMockup: async (_c: unknown, x: { prompt: string; aspect?: string; references: { role: string }[] }) => { images.dessins.push({ prompt: x.prompt, roles: x.references.map((r) => r.role), aspect: x.aspect }); return png(256, 384, images.dessins.length); },
    aiSitePhoto: async (_c: unknown, x: { prompt: string; references: { role: string }[]; aspect: string }) => { images.photos.push({ prompt: x.prompt, aspect: x.aspect }); return png(384, 256, images.photos.length + 40); } };
});
const { client, E, fr, one, outil, run, T, tache, Th, X, sansDefaut } = await import("./site-dessine-client");
const Aj = await import("@/lib/syna-agent/dessin/ajout"), P = await import("@/lib/syna-agent/dessin/pages"), D = await import("@/lib/syna-agent/custom-theme/dessinees"), C = await import("@/lib/syna-agent/dessin/couts");
type Client = import("./site-dessine-client").Client;
type Rendu = { ok: boolean; summary: string; hint?: string; internal?: boolean; jobs?: string[]; data?: Record<string, any> };
const geste = (c: Client, a: Record<string, unknown>) => fr(async () => T.dessinTool.run(outil(c), a as never)) as Promise<Rendu>;
const devis = (c: Client, a: Record<string, unknown>) => fr(async () => T.dessinTool.estimate!(outil(c), a as never));
/** La tâche que le geste vient de lancer, jouée comme le ferait le travailleur. */
async function jouer(c: Client, r: Rendu, atelier: ReturnType<typeof repondre>) {
  expect(r.ok, r.summary).toBe(true);
  const j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...a } = JSON.parse(j.payload);
  return tache(c, a, atelier, { jobId: j.id, capMicro });
}
const faire = async (services: boolean) => { const c = await client(services), a = repondre(services ? PLAN_SERVICES : PLAN_BOUTIQUE); for (const phase of ["dessins", "pages", "site"] as const) await tache(c, { phase }, a); return c; };
const sansPage = (t: ReturnType<typeof Th.loadCustomTheme>, cle: string) => JSON.stringify({ pages: t!.pages.filter((p) => p.key !== cle), header: t!.header, search: t!.search, tenue: t!.tenue, feuille: t!.dessin!.feuille });

describe("avant que son site soit construit : ce qu'il demande en plus rejoint ses dessins", () => {
  it("rien n'est dessiné : son accueil d'abord, et c'est dit sans carte de prix", async () => {
    const c = await client(false);
    await expect(devis(c, { ajout: { quoi: "une page pour mes ateliers", nom: "Les ateliers" } })).rejects.toMatchObject({ internal: true, message: expect.stringMatching(/accueil d'abord/) });
    expect(await geste(c, { ajout: { quoi: "une page pour mes ateliers" } })).toMatchObject({ ok: false, internal: true });
  });

  it("l'accueil est dessiné : la page demandée est pensée et dessinée avec toutes les autres, et garde sa place dans le menu et le pied du vrai site", async () => {
    const c = await client(false), a = repondre(PLAN_BOUTIQUE, { pages: { ...(await import("./site-dessine-atelier")).PAR_PAGE_ESSAI, "les-ateliers": planDeLAjout("À PENSER : UNE PAGE DE PLUS").sections } });
    await tache(c, { phase: "dessins" }, a);
    const sans = await devis(c, { temps: "pages" }), avec = await devis(c, { ajout: { quoi: "une page pour mes ateliers du samedi", nom: "Les ateliers" } });
    expect(avec!.probableMicro!).toBeGreaterThan(sans!.probableMicro!);
    const { res } = await jouer(c, await geste(c, { ajout: { quoi: "une page pour mes ateliers du samedi", nom: "Les ateliers" } }), a);
    expect(res.etape).toBe("pages");
    expect(a.appels.find((x) => x.cle === "syna-dessin-plan-pages-1")!.prompt).toMatch(/cle « les-ateliers », page « Les ateliers » : Ce que le client a demandé, avec ses mots : « une page pour mes ateliers du samedi »/);
    const s = E.siteDessine(c.pid)!;
    expect(s.pages!.liste.map((x) => x.cle)).toEqual(["shop", "product", "about", "contact", "aide", "les-ateliers"]);
    // Un changement demandé sur cette page-là se fait comme sur les autres : elle est bien connue du Studio.
    images.dessins.length = 0;
    const page = s.pages!.liste.at(-1)!, r = await tache(c, { phase: "pages", change: true, retouches: "un titre plus court pour les ateliers" }, repondre(PLAN_BOUTIQUE, { retouche: { compris: "Il veut un titre plus court sur la page des ateliers : je l'écris.", changements: [{ page: "les-ateliers", section: 1, nouvelle: { ...page.sections[0], textes: ["Le samedi, à l'atelier.", page.sections[0].textes[1]] } }], ajouts: null, dessins: [] } }));
    expect(r.res.refaits).toEqual(["les-ateliers-1"]); expect(images.dessins).toHaveLength(1);
    await tache(c, { phase: "site" }, a);
    const t = Th.loadCustomTheme(c.pid)!;
    expect(t.pages.map((p) => p.key)).toContain("les-ateliers");
    expect(t.menu!.map((m) => m.to)).toEqual(["shop", "les-ateliers", "about", "aide", "contact"].filter((k) => t.menu!.some((m) => m.to === k)));
    expect(t.menu!.some((m) => m.to === "les-ateliers")).toBe(true);
    expect(t.footer!.html).toContain('data-go="les-ateliers"');
    // Il refait tout son site : la page qu'il avait demandée revient avec les autres, sans qu'il ait à la redire ; retirée de son site, non.
    await tache(c, { phase: "dessins" }, a);
    expect(E.siteDessine(c.pid)!.voulues).toMatchObject([{ cle: "les-ateliers", nom: "Les ateliers" }]);
    const carte = await fr(async () => T.dessinTool.preview!(outil(c), { temps: "pages" } as never));
    expect(carte).toMatch(/avec « Les ateliers » comme sur ton site d'avant/); expect((await devis(c, { temps: "pages" }))!.probableMicro).toBe(avec!.probableMicro);
    await tache(c, { phase: "pages" }, a);
    expect(E.siteDessine(c.pid)!.pages!.liste.map((x) => x.cle)).toContain("les-ateliers");
    expect(E.pagesARetrouver({ ...E.siteDessine(c.pid)!, site: { tache: "x", at: 1 } }, ["home", "contact"])).toEqual([]);
  }, 180_000);

  it("une page qui rejoint son menu a un nom : sans lui, SINA le demande au lieu d'en prendre un au hasard", async () => {
    const c = await client(false); await tache(c, { phase: "dessins" }, repondre(PLAN_BOUTIQUE));
    await expect(devis(c, { ajout: { quoi: "une page pour mes ateliers du samedi" } })).rejects.toMatchObject({ internal: true, message: expect.stringMatching(/Donne-lui un nom/) });
  }, 60_000);

  it("une partie de plus sur un dessin : elle rejoint celui de sa voisine, seul refait ; les numéros des autres suivent", async () => {
    const c = await client(false), a = repondre(PLAN_BOUTIQUE);
    await tache(c, { phase: "dessins" }, a);
    const avant = E.siteDessine(c.pid)!, nouvelle = S("La livraison", "texte à gauche, photo carrée à droite", "couleur de la marque", ["Ça part de l'atelier.", "Chaque pièce voyage calée dans du papier."]);
    // SINA dit ce qu'il veut ajouter ; le Studio en fait un changement sur ses dessins, au prix d'un changement.
    const prix = await devis(c, { ajout: { quoi: "ma livraison", page: "home" } });
    expect(prix!.probableMicro).toBe(C.retoucheQuote(4).probableMicro);
    images.dessins.length = 0;
    const { res } = await jouer(c, await geste(c, { ajout: { quoi: "ma livraison", page: "home" } }), repondre(PLAN_BOUTIQUE, { retouche: { compris: "Il veut parler de sa livraison : je l'ajoute avant les questions.", changements: [], ajouts: [{ page: "home", apres: 6, nouvelle }], dessins: [] } }));
    expect(res).toMatchObject({ etape: "dessins", change: true, refaits: ["2-milieu"] });
    const s = E.siteDessine(c.pid)!;
    expect(s.accueil.plan.sections.map((x) => x.nom)).toEqual([...PLAN_BOUTIQUE.sections.slice(0, 6), nouvelle, ...PLAN_BOUTIQUE.sections.slice(6)].map((x) => x.nom));
    expect(s.accueil.dessins.map((d) => d.sections)).toEqual([[1, 2, 3], [4, 5, 6, 7], [8, 9, 10], [1]]);
    expect(s.accueil.plan.morceaux).toEqual([[1, 2, 3], [4, 5, 6, 7], [8, 9, 10]]);
    expect(images.dessins).toHaveLength(1); expect(images.dessins[0].prompt).toContain("« Ça part de l'atelier. »");
    for (const i of [0, 2, 3]) expect(s.accueil.dessins[i].image).toBe(avant.accueil.dessins[i].image);
  }, 60_000);
});

describe("ce qui se calcule, sans IA", () => {
  const plan = { sections: Array.from({ length: 6 }, (_x, i) => S(`Partie ${i + 1}`, "texte centré", "clair", [`Texte ${i + 1}`])) };
  const dessins = [{ nom: "x-1", sections: [1, 2, 3], appareil: "ordinateur" as const }, { nom: "x-2", sections: [4, 5, 6], appareil: "ordinateur" as const }];
  const r = (o: object) => ({ compris: "je change", changements: [], ajouts: null, dessins: [], ...o }) as never;

  it("deux parties posées au même endroit gardent leur ordre ; une page pleine le dit au lieu de les perdre", () => {
    const a = P.appliquerRetouche("x", plan, r({ ajouts: [{ page: "x", apres: 3, nouvelle: S("A", "liste en lignes", "doux", ["a"]) }, { page: "x", apres: 3, nouvelle: S("B", "liste en lignes", "doux", ["b"]) }] }), dessins, 1);
    expect(a.plan.sections.map((s) => s.nom)).toEqual(["Partie 1", "Partie 2", "Partie 3", "A", "B", "Partie 4", "Partie 5", "Partie 6"]);
    expect(a.dessins.map((d) => d.sections)).toEqual([[1, 2, 3, 4, 5], [6, 7, 8]]); expect(a.refaire).toEqual(["x-1"]); expect(a.ajoutees).toEqual(["A", "B"]);
    const pleine = P.appliquerRetouche("x", { sections: Array.from({ length: 12 }, () => plan.sections[0]) }, r({ ajouts: [{ page: "x", apres: 2, nouvelle: S("En trop", "liste en lignes", "doux", ["c"]) }] }), dessins, 1);
    expect(pleine.pleines).toEqual(["En trop"]); expect(pleine.plan.sections).toHaveLength(12);
  });

  it("une partie retirée ne fait plus glisser les autres d'un dessin à l'autre : chacune reste où il l'a vue", () => {
    const page = P.pageEnPlus({ cle: "x", nom: "X", quoi: "essai" }, 6), a = P.appliquerRetouche("x", { ...plan, cle: "x", idee: "une idée" }, r({ changements: [{ page: "x", section: 2, nouvelle: null }] }), dessins, 1);
    expect(P.dessinsDeLaPage(page, a.plan as never, a.dessins.map((d) => d.sections)).map((g) => g.map((b) => ("partie" in b ? b.partie : "pièce")))).toEqual([[1, 3], [4, 5, 6]]);
  });

  it("la clé d'une page : tirée de son nom, jamais celle d'une page du Studio ni d'une page qui existe", () => {
    expect(P.cleDUnePage("Nos ateliers d'été", [])).toBe("nos-ateliers-d-ete");
    expect(P.cleDUnePage("Contact", ["contact"])).toBe("page-contact");
    expect(P.cleDUnePage("Ateliers", ["ateliers", "ateliers-2"])).toBe("ateliers-3");
    expect(P.cleDUnePage("Product care", [])).toBe("page-product-care"); expect(P.cleDUnePage("???", [])).toBe("page");
  });

  it("le menu reçoit la page sous la sienne, ou avant ce qui parle de lui ; plein, elle va dans le pied et c'est dit", async () => {
    const { menuAvecLaPage, ENTREES_DU_MENU } = await import("@/lib/syna-agent/custom-theme/menu"), menu = [{ label: "Prestations", to: "prestations" }, { label: "Mon histoire", to: "about" }, { label: "Contact", to: "contact" }];
    expect(menuAvecLaPage(menu, { cle: "fuite", nom: "Recherche de fuite", sous: "prestations" }).menu[0]).toEqual({ label: "Prestations", to: "prestations", children: [{ label: "Tout voir", to: "prestations" }, { label: "Recherche de fuite", to: "fuite" }] });
    expect(menuAvecLaPage(menu, { cle: "ateliers", nom: "Ateliers" }).menu.map((m) => m.label)).toEqual(["Prestations", "Ateliers", "Mon histoire", "Contact"]);
    const plein = Array.from({ length: ENTREES_DU_MENU }, (_x, i) => ({ label: `P${i}`, to: `p${i}` }));
    expect(menuAvecLaPage(plein, { cle: "ateliers", nom: "Ateliers" })).toEqual({ menu: plein, dansLeMenu: false });
  });

  it("le style commun d'un site d'avant se relit sans ses repères : les classes restent celles du site", () => {
    const brut = ":root{--marge:20px}\n.partie{padding:10px}\n@media (max-width:600px){.bouton{width:100%}}", range = D.rangerFeuille(brut, ".dz").css;
    const relu = Aj.feuilleDuSite({ site: { tache: "t", at: 1 } }, { dessin: { feuille: range, pages: {}, tache: "t" } } as never);
    expect(relu).toContain(":root{--marge:20px}"); expect(relu).toContain(".dz-partie{padding:10px}"); expect(relu).not.toMatch(/\.ctw|\.dz[\s{]/);
    expect(D.rangerFeuille(relu, ".dz").css).toBe(range);
  });
});

describe("son site est construit : ce qu'il ajoute se dessine, puis se construit seul", () => {
  let c: Client;
  beforeAll(async () => { c = await faire(true); }, 120_000);

  it("la bibliothèque de pièces toutes faites n'est plus une porte : une partie ou une page neuve se dessine", async () => {
    const { customThemeTools } = await import("@/lib/syna-agent/custom-theme/tools"), structure = customThemeTools.find((x) => x.name === "custom.structure")!, sections = customThemeTools.find((x) => x.name === "custom.sections")!, avant = Th.loadCustomTheme(c.pid)!;
    for (const ops of [[{ op: "add", page: "home", section: "tn-citation" }], [{ op: "page", key: "ateliers", label: "Ateliers" }], [{ op: "page", key: "ateliers", label: "Ateliers" }, { op: "add", page: "ateliers", section: "tn-texte-photo" }]])
      expect(await fr(async () => structure.run(outil(c), { ops } as never))).toMatchObject({ ok: false, internal: true, summary: expect.stringMatching(/site\.dessiner avec ajout/) });
    expect(Th.loadCustomTheme(c.pid)!.rev).toBe(avant.rev);
    // Ce qui fonctionne se pose toujours : une demande de rendez-vous, ses avis.
    expect(await fr(async () => structure.run(outil(c), { ops: [{ op: "add", page: "contact", section: "tn-rdv" }] } as never))).toMatchObject({ ok: true });
    const l = await fr(async () => sections.run(outil(c), {} as never)) as Rendu, ids = Object.values(l.data!.roles as Record<string, { id: string }[]>).flat().map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["tn-rdv", "tn-avis"])); expect(ids).not.toContain("tn-citation"); expect(l.hint).toMatch(/site\.dessiner avec ajout/);
    await fr(async () => customThemeTools.find((x) => x.name === "custom.undo")!.run(outil(c), {} as never));
  });

  it("une page pour une prestation : pensée avec son site sous les yeux, relue, dessinée ; son site n'a pas bougé", async () => {
    const a = repondre(PLAN_SERVICES, { ajout: planDeLAjout("À PENSER : UNE PAGE DE PLUS, qu'il appelle « Taille des haies »", { sous: "prestations" }) }), avant = Th.loadCustomTheme(c.pid)!;
    images.dessins.length = 0; images.photos.length = 0;
    const prix = await devis(c, { ajout: { quoi: "une page pour la taille des haies", nom: "Taille des haies" } });
    expect(prix!.probableMicro!).toBeLessThan(0.6 * 1_000_000 * 1.2);
    const { res } = await jouer(c, await geste(c, { ajout: { quoi: "une page pour la taille des haies, avec le prix et comment me joindre", nom: "Taille des haies" } }), a);
    expect(res).toMatchObject({ etape: "ajout", genre: "page", nom: "Taille des haies" });
    const demande = a.appels.find((x) => x.cle === "syna-dessin-ajout-1")!.prompt;
    // Son site d'aujourd'hui, partie par partie, ses vraies prestations, ses mots.
    expect(demande).toMatch(/SON SITE TEL QU'IL EST :\nPAGE « Accueil » \(cle home\) :\n1\. « L'ouverture » : Votre arbre a encore de belles années\./);
    expect(demande).toContain("(une pièce qui fonctionne)"); expect(demande).toContain("Taille douce"); expect(demande).toContain("« une page pour la taille des haies, avec le prix et comment me joindre »");
    expect(demande).toMatch(/pour sous : .*prestations \(Prestations\)/);
    // Celui qui juge les faits passe avant le moindre dessin, et connaît sa demande.
    expect(a.appels.findIndex((x) => x.cle === "syna-dessin-juge-ajout-1")).toBeGreaterThan(-1);
    expect(images.dessins).toHaveLength(2); expect(images.dessins[0].roles.slice(0, 2)).toEqual(["logo", "accueil"]); expect(images.dessins[0].aspect).toBe("2:3"); expect(images.photos).toHaveLength(0);
    expect(Th.loadCustomTheme(c.pid)!.rev).toBe(avant.rev);
    const s = E.siteDessine(c.pid)!;
    expect(s.ajout!.page).toMatchObject({ cle: "taille-des-haies", nom: "Taille des haies", enPlus: { sous: "prestations" } }); expect(E.tempsSuivant(s)).toBe("site");
    // SINA le sait à chaque message, et ne montre que lui.
    expect(E.dessinsPourSina(s, true).join("\n")).toMatch(/Une page de plus est dessinée, « Taille des haies »[\s\S]*temps:"site" la construit seule[\s\S]*laisser:true/);
    const v = await fr(async () => T.dessinVoirTool.run(outil(c), {})) as Rendu;
    expect(v.data!.images).toHaveLength(2); expect(v.summary).toMatch(/Le dessin de ta page « Taille des haies »\. Rien n'est encore construit/); expect(`${v.summary}`).not.toMatch(/maquette/i);
  }, 60_000);

  it("il veut un changement : seul son dessin est refait, à partir de celui qu'il a vu", async () => {
    const avant = E.siteDessine(c.pid)!, premiere = avant.ajout!.page.sections[0];
    images.dessins.length = 0;
    const { res } = await jouer(c, await geste(c, { retouches: "le titre, dis plutôt vos haies, droites et nettes" }), repondre(PLAN_SERVICES, { retouche: { compris: "Il veut un autre titre : je l'écris.", changements: [{ page: "taille-des-haies", section: 1, nouvelle: { ...premiere, textes: ["Vos haies, droites et nettes.", premiere.textes[1]] } }], ajouts: null, dessins: [] } }));
    expect(res).toMatchObject({ etape: "ajout", change: true, refaits: ["taille-des-haies-1"] });
    expect(images.dessins).toHaveLength(1); expect(images.dessins[0].roles).toContain("depart:le dessin que le client a vu");
    const s = E.siteDessine(c.pid)!;
    expect(s.ajout!.page.sections[0].textes[0]).toBe("Vos haies, droites et nettes."); expect(s.accueil).toEqual(avant.accueil); expect(s.pages).toEqual(avant.pages);
  }, 60_000);

  it("« ça me va » : elle seule est construite et posée ; menu, pied et Google à jour ; ce qu'il a retouché entre-temps reste", async () => {
    const a = repondre(PLAN_SERVICES), devisSite = await devis(c, { temps: "site" });
    // Le prix d'une page, pas celui d'un site.
    expect(devisSite!.probableMicro!).toBeLessThan(C.siteCodeQuote({ pages: 5, photos: 10, autresProduits: 0 }).probableMicro! / 3);
    expect(await fr(async () => T.dessinTool.preview!(outil(c), {}))).toMatch(/Ta page « Taille des haies »[\s\S]*Le reste de ton site ne bouge pas/);
    const r = await geste(c, {}), t0 = Th.loadCustomTheme(c.pid)!;
    // Pendant qu'elle construit, il change un mot de son accueil.
    const { res } = await (async () => { const j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...x } = JSON.parse(j.payload);
      return tache(c, x, a, { jobId: j.id, capMicro, etape: (k) => { if (k !== "code:taille-des-haies") return; const t = Th.loadCustomTheme(c.pid)!; t.pages[0].sections[0].html = t.pages[0].sections[0].html!.replace("Votre arbre a encore de belles années.", "Votre arbre a de belles années devant lui."); Th.saveCustomTheme(c.pid, t); } }); })();
    expect(res).toMatchObject({ etape: "site", ajout: { genre: "page", nom: "Taille des haies", dansLeMenu: true }, photos: { creees: 1 } });
    const t = Th.loadCustomTheme(c.pid)!, page = t.pages.find((p) => p.key === "taille-des-haies")!;
    expect(a.appels.map((x) => x.cle).filter((k) => /code-accueil|plan-pages|syna-dessin-mots|fiches/.test(k))).toEqual([]);
    expect(page.sections).toHaveLength(4); expect(page.sections.every((s) => D.estDessinee(s))).toBe(true); expect(page.seo?.title).toMatch(/Atelier poterie/);
    expect(JSON.stringify(page)).toContain("Vos haies, droites et nettes."); expect((JSON.stringify(page).match(/<h1/g) ?? []).length).toBe(1);
    expect(t.menu!.find((m) => m.to === "prestations")!.children!.map((x) => x.to)).toEqual(["prestations", "taille-des-haies"]);
    expect(t.footer!.html).toContain('data-go="taille-des-haies"');
    // Rien d'autre n'a bougé, et son mot à lui est resté.
    expect(JSON.stringify(t.pages[0])).toContain("Votre arbre a de belles années devant lui.");
    expect(sansPage(t, "taille-des-haies").replace("Votre arbre a de belles années devant lui.", "Votre arbre a encore de belles années.")).toBe(sansPage(t0, "taille-des-haies"));
    expect(t.pages.map((p) => p.key).slice(-3)).toEqual(["taille-des-haies", "legal", "404"]);
    // Le modèle de code a reçu le style commun du site : mêmes boutons, mêmes titres.
    expect(a.appels.find((x) => x.cle === "syna-dessin-code-page-1")!.prompt).toMatch(/STYLE COMMUN DU SITE \(déjà en place\) :\n:root\{--marge/);
    const s = E.siteDessine(c.pid)!;
    expect(s.ajout).toBeNull(); expect(s.pages!.liste.map((x) => x.cle)).toContain("taille-des-haies"); expect(E.tempsSuivant(s)).toBe("fini");
    const v = await fr(async () => T.dessinVoirTool.run(outil(c), {})) as Rendu;
    expect(v.summary).toMatch(/Ta page « Taille des haies » est sur ton site, et dans ton menu\./); expect(v.hint).toMatch(/quand il le mettra à jour/);
    // Annuler la retire d'un geste.
    const { customThemeTools } = await import("@/lib/syna-agent/custom-theme/tools");
    await fr(async () => customThemeTools.find((x) => x.name === "custom.undo")!.run(outil(c), {} as never));
    expect(Th.loadCustomTheme(c.pid)!.pages.some((p) => p.key === "taille-des-haies")).toBe(false);
  }, 90_000);

  it("une partie de plus sur son accueil : posée juste après celle qu'il a montrée, un titre de second rang, le reste intact", async () => {
    const t0 = Th.loadCustomTheme(c.pid)!, montree = t0.pages[0].sections[2], a = repondre(PLAN_SERVICES);
    images.dessins.length = 0; images.photos.length = 0;
    expect(await geste(c, { ajout: { quoi: "mes déplacements", page: "Accueil", apres: "s00000000" } })).toMatchObject({ ok: false, internal: true });
    const { res } = await jouer(c, await geste(c, { ajout: { quoi: "comment le bois repart", page: "Accueil", apres: montree.uid } }), a);
    expect(res).toMatchObject({ etape: "ajout", genre: "partie" });
    expect(a.appels.find((x) => x.cle === "syna-dessin-ajout-1")!.prompt).toMatch(/UNE PARTIE DE PLUS sur la page « Accueil » \(cle home\)[\s\S]*Le client a montré la partie 3/);
    // Un seul dessin, en largeur, sans en-tête ni pied ; ses voisines sont dites, jamais dessinées.
    expect(images.dessins).toHaveLength(1); expect(images.dessins[0].aspect).toBe("3:2");
    expect(images.dessins[0].prompt).toMatch(/MAQUETTE D'UNE SEULE PARTIE[\s\S]*juste après « Regarder d'abord » et juste avant « Une taille douce »[\s\S]*ni en-tête, ni pied de page/);
    const { res: fait } = await jouer(c, await geste(c, { temps: "site" }), a);
    expect(fait.ajout).toMatchObject({ genre: "partie", nom: "La livraison", page: "Accueil" });
    const t = Th.loadCustomTheme(c.pid)!, neuve = t.pages[0].sections[3];
    expect(t.pages[0].sections).toHaveLength(t0.pages[0].sections.length + 1); expect(neuve.nom).toBe("La livraison"); expect(neuve.html).toMatch(/<h2/); expect(neuve.html).not.toMatch(/<h1/);
    expect(t.pages[0].sections.filter((x) => x.uid !== neuve.uid).map((x) => x.html)).toEqual(t0.pages[0].sections.map((x) => x.html));
    expect(a.appels.find((x) => x.cle === "syna-dessin-code-page-1")!.prompt).toMatch(/tu écris seulement la partie que le client y ajoute/);
    // Sa photo est cadrée comme son plan le dit : ce n'est pas l'ouverture de l'accueil.
    expect(images.photos.at(-1)!.aspect).toBe("1:1");
    expect(a.appels.find((x) => x.cle === "syna-dessin-regard-1")!.prompt).toMatch(/Une seule partie est NEUVE/);
    const s = E.siteDessine(c.pid)!;
    expect(s.accueil.plan.sections.at(-1)!.nom).toBe("La livraison"); expect(s.accueil.dessins.at(-1)).toMatchObject({ nom: "home-plus-1", sections: [s.accueil.plan.sections.length] });
  }, 90_000);

  it("il change d'avis : le dessin est laissé de côté, gratuitement, et rien n'attend plus", async () => {
    await jouer(c, await geste(c, { ajout: { quoi: "une page pour mes ateliers" } }), repondre(PLAN_SERVICES));
    expect(E.ajoutEnAttente(E.siteDessine(c.pid))).not.toBeNull();
    expect((await devis(c, { laisser: true }))!.maxMicro).toBe(0);
    expect(await geste(c, { laisser: true })).toMatchObject({ ok: true, summary: expect.stringMatching(/laissée de côté/) });
    expect(E.ajoutEnAttente(E.siteDessine(c.pid))).toBeNull(); expect(E.dessinsPourSina(E.siteDessine(c.pid), true)).toEqual([]);
    expect(await geste(c, { laisser: true })).toMatchObject({ ok: false, internal: true });
  }, 60_000);

  it("coupée après la pose, elle reprend sans rien refaire : la page n'est posée qu'une fois, le site n'est jamais reconstruit", async () => {
    await jouer(c, await geste(c, { ajout: { quoi: "une page pour mes ateliers", nom: "Mes ateliers" } }), repondre(PLAN_SERVICES));
    const r = await geste(c, { temps: "site" }), j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...x } = JSON.parse(j.payload);
    const { X: site } = await import("./site-dessine-client");
    await expect(tache(c, x, repondre(PLAN_SERVICES), { jobId: j.id, capMicro, etape: (k) => { if (k === "garde") throw new Error("coupure"); } })).rejects.toThrow("coupure");
    const cp = JSON.parse(one<{ checkpoint: string }>("SELECT checkpoint FROM jobs WHERE id=?", j.id)!.checkpoint), rev = Th.loadCustomTheme(c.pid)!.rev, a = repondre(PLAN_SERVICES);
    expect(E.siteDessine(c.pid)!.ajout).toBeNull();
    const { res } = await tache(c, x, a, { jobId: j.id, capMicro, checkpoint: cp });
    expect(res.ajout).toMatchObject({ genre: "page", nom: "Mes ateliers" }); expect(a.appels).toEqual([]);
    expect(Th.loadCustomTheme(c.pid)!.rev).toBe(rev); expect(Th.loadCustomTheme(c.pid)!.pages.filter((p) => p.key === "mes-ateliers")).toHaveLength(1);
    expect(site.siteDessineDeps.controler).toBe(sansDefaut);
  }, 90_000);

  it("ce qui existe déjà ne se refait pas : la page du même nom, une page pratique, un changement sur de vieux dessins", async () => {
    for (const [a, dit] of [[{ ajout: { quoi: "une page contact", nom: "Contact" } }, /Il a déjà une page « Contact »/], [{ ajout: { quoi: "un mot de plus", page: "legal" } }, /page pratique/], [{ ajout: { quoi: "un mot", page: "introuvable" } }, /n'existe pas sur son site\. Ses pages : home \(Accueil\)/], [{ retouches: "le titre plus court" }, /Son vrai site est construit : ses dessins ne servent plus/]] as const) {
      expect(await geste(c, a)).toMatchObject({ ok: false, internal: true, summary: expect.stringMatching(dit) });
      await expect(devis(c, a)).rejects.toMatchObject({ internal: true });
    }
  });

  it("son site validé est verrouillé : y ajouter une page, la reprendre, la construire ou la laisser passe ; le redessiner reste refusé", async () => {
    const V = await import("@/lib/syna-agent/verrous"), Pc = await import("@/lib/syna-agent/journey"), passe = (x: Record<string, unknown>) => fr(async () => V.refusVerrou(c.cid, "site.dessiner", T.dessinTool.neRefaitRien!(outil(c), x as never)));
    Pc.updateJourney(c.cid, (j) => { Pc.setStep(j, 6, "done"); });
    expect(V.apresValidation(c.cid, "custom.choose", { ok: true, summary: "Site validé." })).toBe("site");
    for (const x of [{}, { temps: "accueil" }, { temps: "site" }, { retouches: "un titre plus court" }, { relancer: true }]) expect(await passe(x), JSON.stringify(x)).toMatchObject({ ok: false, summary: expect.stringMatching(/son site est validé par le client et verrouillé\./) });
    expect(await passe({ ajout: { quoi: "une page pour mes ateliers" } })).toBeNull();
    await jouer(c, await geste(c, { ajout: { quoi: "une page pour mes ateliers", nom: "Le samedi" } }), repondre(PLAN_SERVICES));
    for (const x of [{ temps: "site" }, {}, { retouches: "un titre plus court" }, { laisser: true }]) expect(await passe(x), JSON.stringify(x)).toBeNull();
    for (const x of [{ temps: "accueil" }, { temps: "pages" }]) expect(await passe(x), JSON.stringify(x)).toMatchObject({ ok: false });
    // Coupée en route, elle se reprend aussi, sans rouvrir son site.
    const id = one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1", c.pid)!.id;
    run("UPDATE jobs SET status='failed', finished_at=?, checkpoint=? WHERE id=?", Date.now(), JSON.stringify({ "plan-ajout": 1 }), id);
    expect(await passe({ relancer: true })).toBeNull();
    run("UPDATE jobs SET status='done' WHERE id=?", id);
    await geste(c, { laisser: true });
    expect(await passe({ temps: "site" })).toMatchObject({ ok: false });
  }, 60_000);

  it("l'onglet de son site montre ce dessin-là, et lui seul", async () => {
    await jouer(c, await geste(c, { ajout: { quoi: "ma façon de faire", page: "about" } }), repondre(PLAN_SERVICES));
    const s = E.siteDessine(c.pid)!;
    expect(E.dessinsMontres(s, "ajout")).toHaveLength(1); expect(E.dessinsMontres(s, "ajout")[0].nom).toBe("La livraison (À propos)");
    const { etatDuSite } = await import("@/lib/syna-agent/custom-theme/edition");
    expect(etatDuSite(c.pid)!.dessine).toBe(true);
    await geste(c, { laisser: true });
  }, 60_000);
});

describe("ce que SINA en sait", () => {
  it("le geste arrive aussi pendant le suivi, et la notice dit le chemin", async () => {
    const { cahier } = await import("@/lib/syna-agent/cerveau/cahiers"), { NOTICES, MOTS } = await import("@/lib/syna-agent/cerveau/notices");
    for (const n of ["duree", "commerce", "mise-en-ligne"] as const) expect([...cahier(n).outils, ...cahier(n).aussi ?? []]).toContain("site.dessiner");
    expect(NOTICES["site.dessiner"]).toMatch(/ajout : une page ou une partie de plus[\s\S]*laisser:true/); expect(NOTICES["custom.structure"]).toMatch(/se dessine : site\.dessiner, ajout/);
    expect(MOTS["site.dessiner"]).toMatch(/ajouter/);
  });
});
void run; void X;
