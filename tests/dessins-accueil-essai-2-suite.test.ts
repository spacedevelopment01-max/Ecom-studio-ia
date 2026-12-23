/**
 * LES SUITES DU SECOND ESSAI RÉEL DES DESSINS DE L'ACCUEIL (29 novembre 2026, Havane, sept appels de la conversation dont
 * deux pour ouvrir la notice de site.dessiner et un pour appeler site.dessin.voir). Sans aucun appel payant :
 *  1. site.dessiner et site.dessin.voir sont sous la main aux étapes du site (moins de 20 notices par étape : custom.show
 *     et custom.undo, sans argument, passent en une ligne) ; à la fin de la tâche, le Studio joint lui-même le résultat de
 *     site.dessin.voir au fil ;
 *  2. le vrai site : l'en-tête et le pied de page portent le vrai fichier du logo, jamais un logo dessiné ;
 *  3. un cadre « Ta photo ici » seulement dans une section qui MONTRE un produit, jamais dans une section d'ambiance qui le
 *     nomme dans une phrase.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { chargerHavane } from "./havane-plan-fixtures";

process.env.STUDIO_SYNA_AGENT = "1";
const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex|Toulouse|portefeuille|café/i;

describe("1. les outils des dessins sous la main, et le résultat joint par le Studio", async () => {
  const C = await import("@/lib/syna-agent/conversation");
  const { allTools, toolVisible } = await import("@/lib/syna-agent/registry");
  const scope = { inJourney: true, legacyMockups: false, routed: true } as never;

  it("site.dessiner et site.dessin.voir en notice complète aux étapes 6 (avant et après le site) et 7 ; custom.show et custom.undo en une ligne, toujours exécutables", () => {
    for (const [step, m] of [[6, {}], [6, { site: true }], [6, { site: true, choisi: true }], [7, {}], [7, { site: true, choisi: true }]] as const) {
      for (const n of ["site.dessiner", "site.dessin.voir"]) expect(C.toolInFocus(n, step, m), `${step} ${JSON.stringify(m)} ${n}`).toBe(true);
      const n = allTools().filter((t) => toolVisible(t.name, scope) && C.toolInFocus(t.name, step, m)).length;
      expect(n, `${step} ${JSON.stringify(m)}`).toBeLessThan(20);
      const cat = C.routedCatalog(true, scope, step, m);
      expect(cat).toContain("### site.dessiner — ");
      expect(cat).toContain("### site.dessin.voir — ");
    }
    // Retirées des notices complètes après la création du site : gratuites et sans argument, nommées en une ligne.
    for (const step of [6, 7]) for (const n of ["custom.show", "custom.undo"]) {
      expect(C.toolInFocus(n, step, { site: true })).toBe(false);
      expect(C.routedCatalog(true, scope, step, { site: true })).toMatch(new RegExp(`^- ${n.replace(".", "\\.")} — site : `, "m"));
      expect(toolVisible(n, scope)).toBe(true);
    }
    // Une action sans arguments part avec {} (le schéma de la réponse de SINA met {} par défaut).
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toContain("args: z.record(z.string(), z.unknown()).default({})");
  });

  it("à la fin de la tâche des dessins, le Studio joint site.dessin.voir au fil (données, images, consigne) ; une fois seulement ; rien pour une tâche en échec", async () => {
    const J = await import("@/lib/syna-agent/dessin/job");
    const { saveAsset } = await import("@/lib/library");
    const { loadProject } = await import("@/lib/projects");
    const { run, id, now, all } = await import("@/lib/db");
    const S = await import("@/lib/syna-agent/store");
    const Lp = await import("@/lib/syna-agent/loop");
    const { runWithLang } = await import("@/lib/i18n-server");
    const t = await chargerHavane({ enrichir: true });
    const ids: string[] = [];
    for (const n of ["1-haut", "2-milieu", "3-bas", "tel-1"]) ids.push((await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 190, b: 170 } } }).png().toBuffer(), name: `${n}.png`, mime: "image/png", role: "dessin", origin: "generated" } as never)).id);
    const E = await import("@/lib/syna-agent/dessin/etat"), fait = id(), rate = id(), noms = ["1-haut", "2-milieu", "3-bas", "tel-1"];
    const section = (nom: string) => ({ nom, pourquoi: "x", disposition: "Une grande photo pleine.", fond: "clair", textes: ["Un titre"], photo: null });
    E.garderSiteDessine(t.pid, { version: 1, pages: null, site: null, retouches: [], accueil: { tache: fait, at: now(), plan: { idee: "Une idée simple.", sections: [section("Ouverture"), section("Les pièces")], morceaux: [[1], [2], []] } as never, dessins: noms.map((nom, i) => ({ nom, image: ids[i], appareil: i < 3 ? "ordinateur" as const : "telephone" as const, sections: [1], defauts: [] })) } });
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", fait, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins" }), "done", now(), now(), now(), now(), JSON.stringify({ etape: "dessins", plan: { idee: "x", sections: ["Ouverture", "Les pièces"] }, juge: { corrections: 0, avis: "x" }, dessins: ids, relecture: [] }));
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)", rate, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins" }), "failed", now() - 10, now(), now(), now());
    const r = S.createRun({ conversationId: t.cid, userId: t.user.id, projectId: t.pid, requestId: id() });
    const ctx = { user: t.user, conversationId: t.cid, runId: r.id, projectId: t.pid, project: loadProject(t.pid) } as never;
    await runWithLang({ ui: "fr", content: "fr" } as never, () => Lp.joindreLAccueilDessine(r, ctx, [rate, fait]));
    await runWithLang({ ui: "fr", content: "fr" } as never, () => Lp.joindreLAccueilDessine(r, ctx, [fait]));
    const outils = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool'", t.cid).map((m) => JSON.parse(m.content_json));
    const vus = outils.filter((m) => m.tool === "site.dessin.voir");
    expect(vus).toHaveLength(1);
    expect(vus[0]).toMatchObject({ ok: true, key: `fin-de-tache:${fait}`, args: { tache: fait } });
    expect(vus[0].data.etape).toBe("dessins");
    expect(vus[0].data.images).toHaveLength(4);
    expect(vus[0].summary).toMatch(/^Les dessins de ton accueil : 2 sections/);
    expect(vus[0].hint).toMatch(/site\.dessiner avec temps:"pages"/);
    // Branché au même endroit que la fin de tâche (juste après « jobs.wait ») ; la consigne de la fin le dit à SINA.
    const src = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(src.indexOf("await joindreLAccueilDessine(r, tctx, waited);")).toBeGreaterThan(src.indexOf('tool: "jobs.wait", ok: results.every'));
    expect(Lp.AVANT_LA_SUITE_DES_DESSINS).toContain("le Studio t'a déjà joint juste après ce que rend site.dessin.voir");
    expect(Lp.AVANT_LA_SUITE_DES_DESSINS).toContain("n'appelle pas l'outil, réponds directement");
    // Les notices ne lui demandent plus d'appeler l'outil à la fin ; elle peut toujours le rappeler plus tard.
    const T = await import("@/lib/syna-agent/dessin/tools");
    expect(T.dessinTool.description).not.toMatch(/Puis site\.dessin\.voir/);
    expect(fs.readFileSync("src/lib/syna-agent/dessin/tools.ts", "utf8")).not.toMatch(/appelle site\.dessin\.voir/);
    expect(T.dessinVoirTool.name).toBe("site.dessin.voir");
  }, 60_000);
});

describe("2. le logo du vrai site : le vrai fichier, jamais un logo dessiné", () => {
  it("l'en-tête et le pied de page sont des pièces du Studio, qui portent le logo de la marque ; le modèle de code n'écrit ni l'un ni l'autre", async () => {
    const C = await import("@/lib/syna-agent/dessin/code"), M = await import("@/lib/syna-agent/dessin/methode"), { libSection } = await import("@/lib/syna-agent/custom-theme/library");
    for (const x of [C.CODE_ACCUEIL_SYSTEM, C.CODE_PAGE_SYSTEM]) expect(x).toMatch(/L'en-tête, le pied de page et (?:le menu|la pièce qui fonctionne)/);
    expect(C.LE_CADRE).toMatch(/Jamais de script, de style écrit dans une balise, de SVG, de pictogramme/);
    // Chaque en-tête et chaque pied proposés au dessinateur laissent sa place au nom, donc au vrai logo (`site-logo.test.ts` : le fichier).
    for (const boutique of [true, false]) { const c = M.coquesPossibles({ boutique, familles: 3, produits: 6, garanties: true }); expect(c.entetes.length).toBeGreaterThanOrEqual(2); for (const e of [...c.entetes, ...c.pieds]) expect(libSection(e.piece)!.html, e.cle).toMatch(/tn-nom\b|tn-geant/); }
  });
});

describe("3. « Ta photo ici » seulement là où un produit se montre", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const produits = ["Sac cabas", "Portefeuille", "Ceinture"].map((titre) => ({ titre, photo: false }));
  const section = (nom: string, disposition: string, textes: string[], produit: string | null = null) => ({ nom, pourquoi: "x", disposition, fond: "clair", textes, photo: produit || /photo/.test(disposition) ? "Une photo." : null, produit, format: null });
  const ambiance = section("Ailleurs", "Titre et paragraphe centrés en haut. En dessous, une photo carrée de taille moyenne, centrée.", ["Loin de chez soi", "Un comptoir, une autre ville, un matin gris. On sort son portefeuille, et quelque chose de la rue d'avant revient."]);
  const appel = section("Appel final", "Signature en grand titre centré, une phrase dessous, puis le bouton plein, et une large photo panoramique en bas.", ["La signature.", "Le sac cabas, le portefeuille et la ceinture se commandent en ligne.", "Choisir sa pièce"]);
  const cartes = section("Les trois pièces", "Une grille de trois cartes égales. Chaque carte montre la photo du produit, son nom, sa mesure et son prix.", ["Les trois pièces", "Sac cabas", "Portefeuille", "Ceinture"]);
  const tableau = section("Mesures", "Un tableau sobre de trois lignes.", ["Sac cabas", "38 x 30 cm", "Portefeuille", "11 x 9 cm"]);
  const scene = section("Le sac", "Une grande photo pleine largeur, le texte à droite.", ["Le sac pour tous les jours"], "Sac cabas");
  const cadres = section("Choisir", "Deux blocs empilés avec un cadre vide en haut.", ["Ta photo ici", "Ceinture"]);

  it("une section d'ambiance qui nomme un produit dans une phrase n'a aucun cadre ; une carte, une mise en scène ou un cadre déjà prévu, oui", () => {
    expect(M.produitsSansPhotoDe(ambiance, produits)).toEqual([]);
    expect(M.produitsSansPhotoDe(appel, produits)).toEqual([]);
    expect(M.produitsSansPhotoDe(tableau, produits)).toEqual([]);
    expect(M.produitsSansPhotoDe(cartes, produits).map((x) => x.titre)).toEqual(["Sac cabas", "Portefeuille", "Ceinture"]);
    expect(M.produitsSansPhotoDe(scene, produits).map((x) => x.titre)).toEqual(["Sac cabas"]);
    expect(M.produitsSansPhotoDe(cadres, produits).map((x) => x.titre)).toEqual(["Ceinture"]);
    // Un produit qui a sa vraie photo n'a jamais de cadre.
    expect(M.produitsSansPhotoDe(cartes, produits.map((x) => ({ ...x, photo: true })))).toEqual([]);
    expect(M.sectionMontreUnProduit(section("x", "Une rue moins carte postale, en photo pleine.", ["x"]))).toBe(false);
  });

  it("le dessinateur et le relecteur : le cadre dans la carte, jamais près d'une phrase d'ambiance", () => {
    const plan = { idee: "x", sections: [cartes, ambiance, appel], morceaux: [[1], [2], [3]] };
    const dit = M.decrireSections(plan, [1, 2, 3], { produits });
    const lignes = dit.split("\n");
    expect(lignes[0]).toContain("à la place de la photo de « Sac cabas », « Portefeuille », « Ceinture » : un cadre sobre et uni où est écrit « Ta photo ici »");
    expect(lignes[1]).not.toContain("Ta photo ici");
    expect(lignes[2]).not.toContain("Ta photo ici");
    expect(M.blocSansPhoto(produits, false)).toContain("Ce cadre ne va que là où une section montre ce produit (sa carte, sa fiche, sa mise en scène) ; une section d'ambiance qui le nomme seulement dans une phrase n'en a aucun.");
    const c = M.consignesDessins(plan as never, { boutique: true, marque: "Marque", couleurs: "x", polices: "x", menu: ["Accueil"], liensPied: ["Mentions légales"] }, { produits });
    const relu = M.demandeDeRelecture(plan as never, c[0], { produits });
    expect(relu).toContain("CADRES « Ta photo ici » : seulement dans les sections ci-dessus qui en mettent un (une carte, une fiche ou une mise en scène du produit) ; une section d'ambiance qui nomme un produit dans une phrase n'en a pas, et leur absence n'y est jamais un défaut.");
    expect(relu).toContain("« Sac cabas » SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici » seulement là où la liste des sections le dit");
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("un cadre « Ta photo ici » manquant là où la liste des sections en met un (une carte, une fiche, une mise en scène de ce produit), et jamais ailleurs : dans une section d'ambiance qui nomme seulement le produit dans une phrase, l'absence de cadre n'est pas un défaut");
    // Au studio d'essai (produits dessinés d'après leur fiche), la ligne des cadres n'a pas lieu d'être.
    expect(M.demandeDeRelecture(plan as never, c[0], { produits, essai: true })).not.toContain("CADRES « Ta photo ici »");
    // Aucun nom ni mot d'un client d'essai dans ce qui part au dessinateur ou au relecteur.
    for (const x of [M.RELECTURE_DESSIN_SYSTEM, M.blocSansPhoto([{ titre: "Produit A", photo: false }], false), "CADRES « Ta photo ici » : seulement dans les sections ci-dessus qui en mettent un (une carte, une fiche ou une mise en scène du produit) ; une section d'ambiance qui nomme un produit dans une phrase n'en a pas, et leur absence n'y est jamais un défaut."]) expect(x).not.toMatch(ESSAIS);
  });
});
