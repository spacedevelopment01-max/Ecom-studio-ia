/**
 * Méthode « dessiner puis coder » apprise à SINA (19 novembre 2026 ; toutes les pages du site depuis le 23 décembre 2026) : le plan de
 * toute la page d'abord, le juge des faits, les dessins (ordinateur en trois morceaux, premier écran du téléphone), les photos, le code de
 * chaque page, les contrôles. Chaque leçon payée lors d'un essai réel reste vérifiée ici. Sans IA. Le parcours entier est dans
 * `site-dessine-parcours.test.ts`.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

const plan = (n = 9) => ({
  idee: "Raconter la journée du client, du matin au soir.",
  sections: Array.from({ length: n }, (_x, i) => ({ nom: `Section ${i + 1}`, pourquoi: "Une question.", disposition: `Disposition numéro ${i + 1}, précise.`, fond: i % 2 ? "sombre" : "clair", textes: [`Titre ${i + 1}`, `Texte ${i + 1}`], photo: i % 3 ? null : `Photo ${i + 1}` })),
  morceaux: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
});
const id = { marque: "Marque", couleurs: "couleur principale #FFD23F", polices: "Titres en Archivo Black", menu: ["Tarifs", "Contact"], telephone: "06 00 00 00 00", horaires: null, zone: null, liensPied: ["Mentions légales"] };

const lire = (f: string) => fs.readFileSync(`src/lib/syna-agent/dessin/${f}.ts`, "utf8");
describe("dessiner puis coder : la méthode", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const J = await import("@/lib/syna-agent/dessin/job");
  const C = await import("@/lib/syna-agent/dessin/code");

  it("le plan a 8 à 10 sections, et personne ne les impose : la consigne donne seulement le nombre", () => {
    expect(M.PlanSchema.safeParse(plan(9)).success).toBe(true);
    expect(M.PlanSchema.safeParse(plan(7)).success).toBe(false);
    expect(M.PlanSchema.safeParse(plan(11)).success).toBe(false);
    expect(M.PLAN_SYSTEM).toMatch(/8 à 10 sections/);
    expect(M.PLAN_SYSTEM).toMatch(/c'est TOI qui les choisis/);
  });

  it("le juge corrige un texte faux, en retire un, et rétablit le nom d'une prestation ; une correction introuvable est comptée, jamais devinée", () => {
    const p = plan();
    p.sections[1].textes = ["Son atelier a deux roues.", "Il travaille seul.", "Freins qui couinent"];
    const r = M.appliquerJugement(p, { avis: "x", corrections: [
      { section: 2, avant: "Son atelier a deux roues.", apres: "Son atelier a trois roues.", pourquoi: "dossier" },
      { section: 2, avant: "Il travaille seul.", apres: "", pourquoi: "jamais dit" },
      { section: 2, avant: "Freins qui couinent", apres: "Réglage des freins et des vitesses", pourquoi: "nom exact" },
      { section: 5, avant: "introuvable", apres: "x", pourquoi: "" },
    ] });
    expect(r.plan.sections[1].textes).toEqual(["Son atelier a trois roues.", "Réglage des freins et des vitesses"]);
    expect(r.appliquees).toBe(3);
    expect(r.ignorees).toBe(1);
    expect(p.sections[1].textes).toHaveLength(3);
  });

  it("les trois morceaux du dessin : ceux du plan s'ils couvrent chaque section une fois, sinon trois parts égales", () => {
    expect(M.morceauxSurs(plan())).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
    expect(M.morceauxSurs({ ...plan(), morceaux: [[1, 2], [2, 3], [4]] })).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
    expect(M.morceauxSurs({ ...plan(8), morceaux: [[1], [2], [3]] })).toEqual([[1, 2, 3], [4, 5, 6], [7, 8]]);
  });

  it("les dessins : le logo seulement au premier et au dernier de l'ordinateur ; le milieu sans en-tête ; le seul écran du téléphone avec la liste exacte de ses sections", () => {
    const c = M.consignesDessins(plan(), id);
    expect(c.map((x) => x.nom)).toEqual(["1-haut", "2-milieu", "3-bas", "tel-1"]);
    expect(c[0].refs.map((r) => r.cle)).toEqual(["logo"]);
    // Le morceau d'avant, joint pour la continuité (« suite »), jamais pour être redessiné (29 novembre 2026).
    expect(c[1].refs).toEqual([{ cle: "1-haut", role: "suite" }]);
    expect(c[1].prompt).toMatch(/AUCUN logo ni en-tête dans ce morceau/);
    expect(c[2].prompt).toMatch(/le logo ne va QUE dans le pied de page/);
    expect(c[0].prompt).toContain("SECTION 1 « Section 1 »");
    expect(c[0].prompt).not.toContain("SECTION 4 ");
    // Le seul écran dessiné (30 novembre 2026) : l'en-tête du téléphone et l'ouverture seule, sans pied de page.
    expect(c[3].prompt).toMatch(/Puis EXACTEMENT cette section, une seule fois :/);
    expect(c[3].prompt).toContain("SECTION 1 ");
    expect(c[3].prompt).not.toContain("SECTION 2 ");
    expect(c[3].prompt).not.toMatch(/PIED DE PAGE/);
    // L'écran : ses sections, et seulement elles.
    for (const x of c.slice(3)) for (let n = 1; n <= 9; n++) expect(x.prompt.includes(`SECTION ${n} `), `${x.nom} ${n}`).toBe(x.sections.includes(n));
  });

  it("le code reçoit chaque partie avec tous ses textes, ses photos numérotées et leur format, où mènent ses boutons et les seules coordonnées connues ; le plan a toujours raison sur le dessin", () => {
    const d = C.demandeDeCode({ page: { cle: "home", nom: "Accueil", idee: "Du matin au soir." }, sections: plan().sections as never, ids: [1, 2, 3, 4, 5, 6, 7, 8, 9], photos: [{ n: 1, page: "home", section: 1, description: "Une cour.", src: "/api/files/x", assetId: "x", width: 1600, height: 1067 }], destinations: C.destinations([{ cle: "contact", nom: "Contact" }]), vivants: {}, produits: [], infos: ["email"], images: "1 à 3 = la page sur ordinateur" });
    expect(d).toContain("« Titre 9 »");
    expect(d).toContain("- P1 (1600x1067, paysage), pour la partie 1 : Une cour.");
    expect(d).toContain("contact (Contact)");
    expect(d).toContain("COORDONNÉES CONNUES (data-info) : email. Une autre manque au dossier : tu ne la poses pas.");
    for (const x of [C.CODE_ACCUEIL_SYSTEM, C.CODE_PAGE_SYSTEM, C.CORRIGER_SYSTEM]) { expect(x).toMatch(/RESPONSIVE PARFAIT/); expect(x).toMatch(/les dessins ont des fautes, le plan a toujours raison/); expect(x).toMatch(/boutons d'au moins 48 px de haut et vus en entier avec leur bord et leur ombre/); }
    expect(M.slugMarque("Bécane")).toBe("becane");
  });

  it("le prix de chaque temps : ce qu'il y a à faire pour lui, au change en vigueur, jamais en euros pour le client ; un plafond qui laisse partir le dernier appel", () => {
    // Le plan au probable mesuré dans le dernier essai réel de Havane (havane-3 : 0,1816 €) ; le juge, passé au niveau élevé, coûte plus que
    // les 0,0583 € mesurés au niveau faible.
    expect(J.DESSIN_COUTS.plan.probable).toBe(182_000);
    expect(J.DESSIN_COUTS.juge.probable).toBeGreaterThan(58_300);
    const p = J.coutsProbables(), petit = J.siteCodeQuote({ pages: 5, photos: 0, autresProduits: 0 }), photos = J.siteCodeQuote({ pages: 5, photos: 9, autresProduits: 0 }), fiches = J.siteCodeQuote({ pages: 5, photos: 9, autresProduits: 40 });
    expect(photos.probableMicro! - petit.probableMicro!).toBeGreaterThanOrEqual(9 * (p.image + p.relecturePhoto) + p.planchePhotos);
    // Au plus quatre fiches écrites, une photo chacune : quarante produits de plus ne coûtent pas dix fois plus.
    expect(fiches.probableMicro! - photos.probableMicro!).toBeLessThan(2 * (4 * (p.image + p.relecturePhoto) + p.fiches));
    const pages = J.pagesQuote([{ dessins: 1 }, { dessins: 2 }, { dessins: 2 }]);
    expect(pages.probableMicro).toBe(p.planPages + p.jugePages + Math.round(5 * (p.dessin + p.relecture) * 1.25));
    for (const q of [J.dessinsQuote(), pages, petit, photos, fiches, J.retoucheQuote(4)]) { expect(q.maxMicro).toBeGreaterThan(q.probableMicro!); expect(q.studioMaxMicro).toBe(0); expect(q.label).not.toMatch(/€|maquette|plafond/i); }
    // Essai réel du 19 novembre 2026 : un plafond de dessin sous la réserve du Studio (0,186 €) a arrêté la tâche.
    expect(J.imageMaxMicro()).toBeGreaterThanOrEqual(J.DESSIN_COUTS.image.max);
    expect(J.DESSIN_COUTS.image.max).toBeGreaterThanOrEqual(186_047);
    expect(lire("outils-de-tache")).toMatch(/const plafond = plafondDuDessin\(texte, c\.refs\.map\(\(r\) => r\.role\), c\.aspect\)[,;]/);
    // Jamais sous la réserve ordinaire d'un dessin, et au moins la réserve de sa vraie demande.
    expect(J.plafondDuDessin("x", ["logo"])).toBe(J.imageMaxMicro());
    expect(J.plafondDuDessin("é".repeat(40_000), ["logo", "style", "style", "scene", "scene", "scene", "scene"])).toBeGreaterThan(J.imageMaxMicro());
  });

  it("l'identité : le nom lisible des polices ; le logo clair pour les fonds sombres", async () => {
    expect(J.nomPolice("archivo_black_n4")).toBe("Archivo Black");
    expect(J.nomPolice("work_sans_n4")).toBe("Work Sans");
    const png = await sharp({ create: { width: 2, height: 1, channels: 4, background: { r: 26, g: 31, b: 58, alpha: 1 } } }).png().toBuffer();
    const { data } = await sharp(await J.logoClair(png, "#FFF6E0")).raw().toBuffer({ resolveWithObject: true });
    expect([data[0], data[1], data[2]]).toEqual([255, 246, 224]);
  });

  it("le code est fait par Sol 6.2 par défaut, avec assez de place, déposé puis relevé ; une réponse coupée n'est jamais relancée toute seule", () => {
    expect(J.codeModel()).toEqual({ provider: "openai", model: "gpt-6.2-sol", effort: "high" });
    expect(J.CODE_OUTPUT_TOKENS).toBeGreaterThanOrEqual(48_000);
    // Un seul endroit envoie les appels de texte des trois temps : la règle vaut pour tous.
    expect(lire("outils-de-tache")).toContain("const demande = { nouvelleSiChangee: true, sansRelanceCoupee: true,");
    for (const f of ["job", "site"]) expect(lire(f), f).not.toMatch(/\bllmJson\(/);
    expect(lire("site")).toMatch(/arrierePlan: true, maxTokens: CODE_OUTPUT_TOKENS/);
    const llm = fs.readFileSync("src/lib/ai/llm.ts", "utf8");
    expect(llm).toContain('if (r.stop === "max_tokens" && call.sansRelanceCoupee) throw new ReponseInexploitable(REPONSE_COUPEE(), true);');
    expect(llm).toContain("if (cut && call.sansRelanceCoupee) throw new ReponseInexploitable(REPONSE_COUPEE(), true);");
  });
});

describe("dessiner puis coder : les corrections de l'essai réel du 19 novembre 2026", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode"), C = await import("@/lib/syna-agent/dessin/code");
  it("rien n'est ajouté au code : une phrase absente du plan relu est vue et reprise ; le juge traque un service que le client ne propose pas", () => {
    expect(M.JUGE_SYSTEM).toMatch(/un SERVICE ou une offre que le dossier ne propose pas[^;]*urgence/);
    const attendus = ["Demain matin, laisse ta bécane", "Le devis d'abord."];
    expect(C.textesEnTrop(`<section><h2>Demain matin,<br>laisse ta bécane</h2><p>Une urgence ? Appelle-moi tout de suite</p><p>Le devis d'abord.</p><b data-champ="nom"></b></section>`, attendus)).toEqual(["Une urgence ? Appelle-moi tout de suite"]);
    // Ce que le Studio remplit (un nom de produit, une adresse) n'est jamais pris pour une invention : il est connu.
    expect(C.textesEnTrop("<p>Un grand sac de tous les jours</p>", [...attendus, "Un grand sac de tous les jours"])).toEqual([]);
    expect(C.rangerLaPage([{ section: 1, html: "<section><h2>Le devis d'abord.</h2><p>Livraison offerte partout en France.</p></section>", css: "" }], { cle: "home", sections: [{ nom: "Le devis", pourquoi: "x", disposition: "Un grand texte.", fond: "clair", textes: ["Le devis d'abord."], photo: null }] as never, ids: [1], pages: ["home"], photos: [], h1: true, enTete: true, vivants: [] }).rangees[0].defauts.join(" ")).toContain("cette phrase n'est pas dans le plan, à retirer : « Livraison offerte partout en France. »");
  });

  it("le code garde le sujet entier dans son cadre, sur téléphone comme sur ordinateur, sans rond décoratif derrière un titre", () => {
    expect(C.RESPONSIVE).toMatch(/son sujet y reste ENTIER/);
    expect(C.RESPONSIVE).toMatch(/aucun rond décoratif derrière un titre/);
    expect(C.RESPONSIVE).toMatch(/aucune arche ni demi-lune autour d'une photo/);
    expect(C.CODE_ACCUEIL_SYSTEM).toMatch(/La première partie est l'ouverture : elle porte le seul h1/);
    // Le nom, la photo et le prix d'un produit ne viennent que de sa fiche : jamais un produit sans sa vraie photo, jamais un prix recopié.
    expect(C.LE_CADRE).toMatch(/Le nom et le prix d'un produit ne s'écrivent jamais en dur/);
  });

  it("SINA a sous les yeux ses dessins et le code affiché avant d'en parler", async () => {
    const A = await import("@/lib/syna-agent/attachments");
    expect(typeof A.accueilDessineImages).toBe("function");
    expect(A.ACCUEIL_DESSINE_FENETRE_MS).toBe(2 * 60 * 60_000);
    expect(fs.readFileSync("src/lib/syna-agent/attachments.ts", "utf8")).toContain("for (const im of await accueilDessineImages(projectId).catch(() => [])) if (out.length < 10) out.push(im);");
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toContain("|Accueil dessiné)/");
    expect(fs.readFileSync("src/lib/syna-agent/dessin/tools.ts", "utf8")).toContain("te sont joints : regarde-les toi-même avant d'en parler");
  });
});

describe("dessiner puis coder : les corrections de l'essai sur Atelier Vasco (19 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  it("une correction du juge qui cite la question et sa réponse les retire toutes les deux", () => {
    const p = plan();
    p.sections[7].textes = ["Vos questions", "Puis-je renvoyer mon sac ?", "Oui, dans les 14 jours.", "Combien coûte la livraison en Europe ?", "[À compléter : tarif]"];
    const r = M.appliquerJugement(p, { avis: "x", corrections: [{ section: 8, avant: "« Combien coûte la livraison en Europe ? » « [À compléter : tarif] »", apres: "", pourquoi: "sans réponse" }] });
    expect(r.plan.sections[7].textes).toEqual(["Vos questions", "Puis-je renvoyer mon sac ?", "Oui, dans les 14 jours."]);
    expect(r.appliquees).toBe(1);
  });

  it("jamais un blanc à remplir ni un « [À compléter] » sur l'accueil : retirés sans IA, la question avec sa réponse vide", async () => {
    const p = plan();
    p.sections[2].textes = ["__ / __ / ____", "Il y a une date dans ce sac.", "Frappée le __ / __ / ____ dans la doublure.", "Combien coûte l'envoi ?", "[À compléter : tarif]", "Merci."];
    const r = M.nettoyerPlan(p);
    expect(r.plan.sections[2].textes).toEqual(["Il y a une date dans ce sac.", "Frappée le dans la doublure.", "Merci."]);
    expect(r.retires).toHaveLength(4);
    expect(M.PLAN_SYSTEM).toMatch(/Jamais un blanc à remplir/);
    expect(M.PLAN_SYSTEM).toMatch(/La photo de l'ouverture est une scène d'ensemble de l'univers de la marque, jamais un emplacement vide/);
    expect((await import("@/lib/syna-agent/dessin/code")).LE_CADRE).toMatch(/jamais une place vide/);
  });

  it("les textes des autres pages passent par le même nettoyage que l'accueil, après le juge", () => {
    // Avec les prix, les noms et les numéros d'aujourd'hui (`faits-du-jour.ts`).
    expect(lire("job")).toMatch(/net = nettoyerPlan\(faitsDuJour\(p, [^\n]*\.plan\(juge\.plan\)\)/);
    expect(lire("site")).toMatch(/const juge = appliquerJugement\(bout, jugement\), jour = [^\n]*plans = remettre\(nettoyerPlan\(juge\.plan\)\.plan\)\.map\(\(x\) => jour\.plan\(x\)\);/);
    // Un changement demandé sur ses dessins aussi, et ce qu'il ajoute : les textes neufs sont relus, puis nettoyés.
    expect(lire("site")).toMatch(/nettoyerPlan\([^\n]*appliquerJugement\(\{ sections: neuves\.map/);
    expect(lire("ajout-tache")).toMatch(/const juge = appliquerJugement\(accord\.plan, jugement\), plan = nettoyerPlan\([^\n]*\.plan\(juge\.plan\)\)\.plan;/);
  });

  it("un produit sans photo garde sa carte avec « Ta photo ici », son nom et son prix : jamais une carte cachée, jamais un produit inventé (essai réel Braise)", async () => {
    const { remplirPartie } = await import("@/lib/syna-agent/custom-theme/dessinees");
    const html = remplirPartie(`<section class="dz"><div data-liste="produits"><a data-modele><img data-champ="photo" alt=""><b data-champ="nom"></b><span data-champ="prix"></span></a></div></section>`, { marque: "Marque", pages: ["home", "product"], site: { products: [{ title: "Avec photo", price: "12 €", image: "/a.webp", go: "p:avec" }, { title: "Sans photo", price: "9,50 €", image: null, go: "p:sans" }] } as never })!;
    expect(html).toContain("Avec photo"); expect(html).toContain("Sans photo"); expect(html.replace(/\u00a0/g, " ")).toContain("9,50 €");
    expect(html.match(/Ta photo ici/g)).toHaveLength(1);
    // Le code envoyé au navigateur ne dépend d'aucune aide de l'outil de compilation (essai réel : « __name is not defined »).
    expect(fs.readFileSync("src/lib/syna-agent/custom-theme/shots.ts", "utf8")).toContain('await page.evaluate("window.__name=(f)=>f");');
  });
});

describe("dessiner puis coder : SINA crée toutes les photos du site, sauf celles des produits (19 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const J = await import("@/lib/syna-agent/dessin/job");
  it("le plan dit, pour chaque photo, le produit mis en scène et son format ; une valeur mal formée ne fait rien perdre", async () => {
    const p = plan();
    (p.sections[0] as any).produit = "Cabas Lune"; (p.sections[0] as any).format = "paysage";
    (p.sections[3] as any).format = "rond";
    const r = M.PlanSchema.parse(p);
    expect(r.sections[0]).toMatchObject({ produit: "Cabas Lune", format: "paysage" });
    expect(r.sections[3].format).toBeNull();
    expect(M.PLAN_SYSTEM).toMatch(/CHAQUE photo du site est créée pour sa section/);
    expect(M.PLAN_SYSTEM).toMatch(/un produit sans photo n'apparaît dans AUCUNE photo/);
    expect((await import("@/lib/syna-agent/dessin/code")).LE_CADRE).toMatch(/Seulement les photos de la liste, chacune UNE fois, dans SA partie/);
  });

  it("une photo créée par partie, la vraie photo du produit en modèle, le dessin pour l'allure ; ses propres photos d'abord ; l'état des photos lu dans le catalogue", async () => {
    const site = lire("site");
    expect(site).toContain("aiSitePhoto({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${cle}` }");
    expect(site).toContain("Aucun produit de la marque n'apparaît dans cette photo (un produit ne s'invente jamais).");
    expect(lire("dossier")).toContain("PHOTOS DES PRODUITS, ÉTAT ACTUEL DU CATALOGUE (fait foi, avant toute note plus ancienne)");
    const media = fs.readFileSync("src/lib/ai/media-providers.ts", "utf8");
    expect(media).toContain('export async function aiSitePhoto(ctx: Ctx, input: { prompt: string; references: { role: "product" | "style"; data: Buffer }[]; aspect: "1:1" | "2:3" | "3:2" })');
    // Une photo à lui (envoyée, ou créée avec sa planche) prend la place sans être recréée ni repayée.
    expect(site).toContain("const aCreer = voulues.filter((v) => !posees.has(cleDe(v)) && v.s.photo");
    expect(J.PHOTOS_ACCUEIL).toBe(8);
  });
});

describe("dessiner puis coder : corrections du second essai sur Atelier Vasco (19 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode"), C = await import("@/lib/syna-agent/dessin/code"), R = await import("@/lib/syna-agent/dessin/regard");
  const job = lire("job"), site = lire("site");
  it("les photos sont créées par OpenAI (route imposée), variées sur tout le site, dans la couleur exacte du produit, puis regardées ensemble sur une planche", () => {
    expect(site).toContain("() => withQuotedImageRoute(mockupImageRoute(), () => aiSitePhoto(");
    expect(site).toContain("LES AUTRES PHOTOS DU SITE (la tienne est NETTEMENT différente");
    expect(site).toContain("dans EXACTEMENT la même couleur que sur sa photo (jamais une autre teinte)");
    expect(M.PLAN_SYSTEM).toMatch(/Les photos VARIENT d'une section à l'autre/);
    expect(R.PLANCHE_SYSTEM.length).toBeGreaterThan(200);
  });
  it("les dessins reçoivent les vraies photos des produits ; le titre ne passe jamais sur le produit", () => {
    expect(job).toContain('...nommes.map((x) => ({ role: "scene" as const, data: assetData(getAsset(x.photo)!) }))');
    // Un écran du téléphone ne reçoit que les photos des produits que ses sections nomment ; l'ordinateur, toutes.
    expect(job).toContain('const nommes = c.appareil === "telephone" ? avecPhoto.filter(');
    expect(job).toContain("Chaque produit dessiné est EXACTEMENT l'un d'eux");
    expect(C.RESPONSIVE).toMatch(/Un texte posé sur une photo va sur sa partie calme[^.]*jamais sur le produit ni sur le sujet/);
  });
  it("SINA ne promet jamais ce que son outil ne fait pas", async () => {
    const { SYNA_SYSTEM } = await import("@/lib/syna-agent/prompt");
    expect(SYNA_SYSTEM).toMatch(/Tu ne lui promets jamais une étape que l'outil ne fait pas/);
    expect(lire("tools")).toContain("Cet outil ne change ni son logo, ni ses prix, ni ses produits.");
  });
});

describe("dessiner puis coder : une boutique a toujours le panier dans l'en-tête (remarque du propriétaire, 19 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  it("le panier est dans l'en-tête d'une boutique, dessiné et vrai ; jamais pour un service", async () => {
    const boutique = { ...id, boutique: true }, { libSection } = await import("@/lib/syna-agent/custom-theme/library");
    expect(M.consignesDessins(plan(), boutique)[0].prompt).toMatch(/l'icône du PANIER/);
    expect(M.consignesDessins(plan(), id)[0].prompt).not.toMatch(/PANIER/);
    // L'en-tête n'est plus écrit par le modèle de code : c'est une pièce du Studio, avec ou sans panier selon le métier.
    const { withMenu } = await import("@/lib/syna-agent/custom-theme/menu");
    const enTete = (b: boolean) => withMenu(libSection(M.coqueDuPlan({}, { boutique: b, familles: 2, produits: 5 }).entete.piece)!.html, [{ label: "Contact", to: "contact" }] as never, { boutique: b });
    expect(enTete(true)).toMatch(/tn-pan/); expect(enTete(false)).not.toMatch(/tn-pan\b/);
    for (const e of M.coquesPossibles({ boutique: true, familles: 2, produits: 5 }).entetes) expect(libSection(e.piece)!.html, e.cle).toMatch(/tn-pan/);
  });
  it("un produit mis en scène est comparé à sa vraie photo par celui qui relit, le modèle le plus fort ; refusé deux fois, sa vraie photo prend la place", async () => {
    const R = await import("@/lib/syna-agent/dessin/regard"), site = lire("site");
    expect(R.RELECTURE_PHOTO_SYSTEM).toMatch(/est-ce bien le MÊME \(forme, proportions, couleur, matière, chaque détail visible\), en UN seul exemplaire/);
    expect(R.photoGardee({ note: 10, fidele: false, grave: false, defauts: ["silhouette changée"], avis: "" })).toBe(false);
    expect(site).toMatch(/promptKey: "syna-dessin-photo-relecture-1"[^\n]*prefer: \{ provider: fort\.provider, model: fort\.model, effort: "high" \}/);
    // Le tout, sur un vrai site d'essai : tests/photos-du-site-relues.test.ts.
  });
  it("jamais un bouton vide : interdit au code, mesuré sur chaque page affichée (essai réel : un bouton sans texte après une correction)", async () => {
    const C = await import("@/lib/syna-agent/dessin/code");
    expect(C.LE_CADRE).toMatch(/JAMAIS un bouton, un lien ni un titre vide/);
    expect(fs.readFileSync("src/lib/syna-agent/custom-theme/shots.ts", "utf8")).toContain('out.push({ uid, quoi: "un bouton ou un lien sans texte" })');
  });
});

describe("dessiner puis coder : SINA l'a appris", async () => {
  it("l'arrêt au plafond d'une création se dit clairement : ce n'est pas le budget du client (essai réel : SINA avait compris l'inverse)", async () => {
    const { CostCapReached } = await import("@/lib/ai/trace");
    const m = new CostCapReached(1, 2, 3).message;
    expect(m).toMatch(/^plafond de dépense atteint : l'appel suivant n'a pas été envoyé/);
    expect(m).toMatch(/le budget d'IA du client n'est pas épuisé/);
  });

  it("son cahier est lu par ses trois spécialistes, sans la partie des mesures ni aucun exemple d'un client d'essai", async () => {
    const K = await import("@/lib/syna-agent/custom-theme/knowledge");
    for (const who of ["dessinateur", "jugeDessin", "codeur"] as const) expect(K.themeKnowledge(who), who).toMatch(/DESSINER PUIS CODER UNE PAGE/);
    const t = K.themeKnowledge("codeur");
    expect(t).toMatch(/réfléchir à toute la page/i);
    expect(t).not.toMatch(/Mesures de l'essai/);
    expect(t).not.toMatch(/vélo|Bécane|freins|roues/i);
  });

  it("ses outils sont branchés, la tâche de fond aussi, et sa consigne en parle", async () => {
    const { TOOL_LIST } = await import("@/lib/syna-agent/tools");
    expect(TOOL_LIST.map((x) => x.name)).toEqual(expect.arrayContaining(["site.dessiner", "site.dessin.voir"]));
    expect(TOOL_LIST.find((x) => x.name === "site.dessiner")!.kind).toBe("generate");
    expect(fs.readFileSync("worker/handlers.ts", "utf8")).toContain('"syna.dessin": async (ctx) =>');
    const { SYNA_SYSTEM } = await import("@/lib/syna-agent/prompt");
    expect(SYNA_SYSTEM).toMatch(/page par page, en trois temps \(site\.dessiner, une carte à chaque temps, rien sans sa réponse\)[^\n]*Aucun modèle tout fait/);
    expect(fs.readFileSync("src/components/studio/syna-thread.tsx", "utf8")).toContain("<DessinsDuSite");
  });
});

describe("dessiner puis coder : la relecture d'une photo peut partir", async () => {
  const J = await import("@/lib/syna-agent/dessin/job");
  const { maxCostMicro } = await import("@/lib/ai/llm");
  const { RelecturePhotoSchema } = await import("@/lib/syna-agent/dessin/regard");

  it("son plafond couvre la réserve que le Studio prend avant l'envoi (essai réel Braise : 0,04 € bloquait les six contrôles)", async () => {
    // La photo en grand, celle du produit et la consigne : moins de 8 000 jetons d'entrée ; la réserve compte 8 000 jetons de sortie au moins.
    const reserve = await maxCostMicro("claude-opus-5-6", { system: [{ type: "text", text: "x" }], messages: [{ role: "user", content: "x" }], max_tokens: 8000 }, RelecturePhotoSchema, async () => 8000);
    expect(reserve).toBeGreaterThan(100_000);
    expect(J.DESSIN_COUTS.relecturePhoto.max).toBeGreaterThanOrEqual(reserve);
  });
});

describe("dessiner puis coder : un accueil coupé se reprend sans repayer (essai réel Braise du 20 novembre 2026)", async () => {
  const T = await import("@/lib/syna-agent/dessin/tools");
  const { run } = await import("@/lib/db");
  const { account } = await import("./conversation209-fixtures");

  it("la dernière création arrêtée EN ROUTE se reprend (une étape faite, quelle que soit la panne) ; le prix est ce qui reste", async () => {
    const u = await account();
    const pid = `p-dessin-coupe-${Date.now()}`;
    run("INSERT INTO projects(id,user_id,name,status,created_at,updated_at) VALUES(?,?,?,?,?,?)", pid, u.id, "Essai", "active", Date.now(), Date.now());
    expect(T.dessinCoupe(pid)).toBeNull();
    const t = Date.now();
    const etapes = JSON.stringify({ plan: {}, juge: {}, "dessin:1-haut": "a", "photo:home:1": {}, "code:home": {}, "code:contact": {}, "regard:home": {} });
    // Panne du Studio après le code (essai réel : le contrôle d'affichage a planté) : reprise possible.
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,progress,message,error,attempts,max_attempts,run_at,created_at,updated_at,finished_at,checkpoint) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", `j1-${pid}`, u.id, pid, "syna.dessin", "Accueil", JSON.stringify({ projectId: pid, consigne: "Envie" }), "failed", 0.9, "page.evaluate: ReferenceError: __name is not defined", "page.evaluate: ReferenceError: __name is not defined", 2, 2, t, t, t, t, etapes);
    const c = T.dessinCoupe(pid)!;
    expect(c).toMatchObject({ id: `j1-${pid}`, payload: { consigne: "Envie" } });
    expect(T.ouArrete(c.etapes)).toBe("déjà fait et gardé : le plan des pages, sa relecture, des dessins, des photos, le code de l'accueil, le code d'autres pages, le regard sur les pages");
    // Refusée avant toute étape (rien de fait) : rien à reprendre, une nouvelle création.
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,progress,message,error,attempts,max_attempts,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", `j2-${pid}`, u.id, pid, "syna.dessin", "Accueil", "{}", "failed", 0, "Refusé", "Il faut d'abord le logo de la marque.", 2, 2, t + 1, t + 1, t + 1, t + 1);
    expect(T.dessinCoupe(pid)).toBeNull();
    const loop = (await import("node:fs")).readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(loop).toContain("${repriseAccueil(r.project_id, results)}");
    expect(loop).toMatch(/Ne dis jamais que la reprise est impossible ni que tu ne sais pas où il s'est arrêté/);
    const q = T.repriseDessinQuote({ probableMicro: 2_000_000, maxMicro: 3_400_000, label: "x" }, 1_200_000);
    expect(q.probableMicro).toBe(800_000);
    expect(q.maxMicro).toBe(2_200_000);
    expect(T.repriseDessinQuote({ probableMicro: 2_000_000, maxMicro: 3_400_000, label: "x" }, 1_950_000).probableMicro).toBe(400_000);
    expect(T.dessinTool.description).toMatch(/relancer:true quand un temps s'est arrêté en route : il reprend là où il en était, ce qui est fait n'est pas repayé/);
  });
});

describe("dessiner puis coder : le juge refuse une citation qui n'est pas mot pour mot", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  it("une phrase signée du client ou de ses clients reprend ses mots exacts, ou elle est retirée (essai réel Braise)", () => {
    expect(M.JUGE_SYSTEM).toMatch(/une CITATION \(entre guillemets, signée, ou présentée comme les mots du client ou de ses clients/);
    expect(M.JUGE_SYSTEM).toMatch(/elle reprend ses mots exacts, ou elle est retirée/);
  });
});

describe("dessiner puis coder : une correction du juge citée entre guillemets est bien posée (essai réel Braise)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  it("le passage entre « » est retrouvé sans ses guillemets dans le plan", () => {
    const p = { idee: "x", morceaux: [[1], [2], [3]], sections: [
      { nom: "Semaine", pourquoi: "q", disposition: "d", fond: "sombre", textes: ["Mercredi", "Tout part, sans exception."], photo: null },
      { nom: "Marché", pourquoi: "q", disposition: "d", fond: "clair", textes: ["Mes habitués me disent que le café sent encore.", "Léa, au marché chaque samedi depuis 2023"], photo: null },
    ] } as any;
    const r = M.appliquerJugement(p, { avis: "", corrections: [
      { section: 1, avant: "« Tout part, sans exception. »", apres: "« Tout part. »", pourquoi: "promesse" },
      { section: 2, avant: "« Léa, au marché chaque samedi depuis 2023 »", apres: "", pourquoi: "signature trompeuse" },
    ] } as any);
    expect(r).toMatchObject({ appliquees: 2, ignorees: 0 });
    expect(r.plan.sections[0].textes).toEqual(["Mercredi", "Tout part."]);
    expect(r.plan.sections[1].textes).toEqual(["Mes habitués me disent que le café sent encore."]);
  });
});

describe("dessiner puis coder : prix jamais coupés, photos jamais trop recadrées (essai réel Braise, 20 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const fs = await import("node:fs");
  it("espace insécable entre le nombre et « € », « % », « kg », « g » ; rien d'autre n'est touché", () => {
    expect(M.insecables("250 g à 9,50 € · 1 kg à 32 €")).toBe("250 g à 9,50 € · 1 kg à 32 €");
    expect(M.insecables("{% if x %}grand garde 5 gens{% endif %}")).toBe("{% if x %}grand garde 5 gens{% endif %}");
    expect(M.nettoyerPlan({ idee: "x", morceaux: [[1], [2], [3]], sections: [{ nom: "a", pourquoi: "q", disposition: "d", fond: "clair", textes: ["1 kg à 32 €"], photo: null }] } as any).plan.sections[0].textes).toEqual(["1 kg à 32 €"]);
    // Dans les parties codées, dans les mots des pièces du Studio, et dans les prix lus sur ses fiches.
    expect(lire("code")).toContain("partieDuSite(uid, s.nom, insecables(r.html), css, s.pourquoi)");
    expect(lire("code").match(/insecables\(t\)\.replace/g)).toHaveLength(2);
    expect(fs.readFileSync("src/lib/syna-agent/custom-theme/dessinees.ts", "utf8")).toContain('champ === "prix" ? esc(v).replace(');
  });
  it("le cadre d'une photo garde ses proportions ; la part visible est mesurée sur chaque page affichée, et la partie reprise", async () => {
    const C = await import("@/lib/syna-agent/dessin/code");
    expect(C.RESPONSIVE).toMatch(/jamais plus d'un quart de la photo coupé, jamais le haut d'un produit ni son nom/);
    const shots = fs.readFileSync("src/lib/syna-agent/custom-theme/shots.ts", "utf8");
    expect(shots).toContain('c.objectFit !== "cover"');
    expect(shots).toContain("if (garde < 67) out.push(");
    expect(lire("site")).toContain("if (vu) for (const x of mesures(vu.defauts, c)) noter(x.n, x.quoi);");
  });
});

describe("dessiner puis coder : le niveau de réflexion du code se règle (20 novembre 2026)", async () => {
  const J = await import("@/lib/syna-agent/dessin/job");
  const { setSetting } = await import("@/lib/settings");
  it("« site.code_effort » donne le niveau ; sans réglage (ou une valeur inconnue) : élevé, décision du propriétaire", () => {
    try {
      expect(J.codeModel()).toEqual({ provider: "openai", model: "gpt-6.2-sol", effort: "high" });
      setSetting("site.code_effort", "medium");
      expect(J.codeModel()).toEqual({ provider: "openai", model: "gpt-6.2-sol", effort: "medium" });
      setSetting("site.code_effort", "maximum");
      expect(J.codeModel()).toEqual({ provider: "openai", model: "gpt-6.2-sol", effort: "high" });
    } finally { setSetting("site.code_effort", null); }
  });
  it("jamais de panier pour un métier de services : ni sur les dessins, ni dans l'en-tête, ni dans ses pages (essai réel Bécane)", async () => {
    const M = await import("@/lib/syna-agent/dessin/methode"), P = await import("@/lib/syna-agent/dessin/pages"), { libSection } = await import("@/lib/syna-agent/custom-theme/library");
    const services = { ...id, boutique: false };
    expect(JSON.stringify(M.consignesDessins(plan(9) as any, services as any))).toMatch(/aucun panier ni icône de compte/);
    const { withMenu } = await import("@/lib/syna-agent/custom-theme/menu");
    for (const e of M.coquesPossibles({ boutique: false, familles: 0, produits: 0 }).entetes) expect(withMenu(libSection(e.piece)!.html, [{ label: "Contact", to: "contact" }] as never, { boutique: false }), e.cle).not.toMatch(/tn-pan\b/);
    const pages = P.pagesDuSite({ boutique: false, produits: 0, biens: 0, plats: 0, realisations: 0, rendezVous: false });
    expect([...pages.dessinees, ...pages.pretes].map((x) => x.cle)).not.toContain("cart");
  });
});
