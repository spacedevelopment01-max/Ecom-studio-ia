/**
 * LES DÉFAUTS DES DESSINS DE L'ACCUEIL (essai réel du 29 novembre 2026, une maroquinerie sans aucune photo de produit),
 * corrigés sans aucun appel :
 *  1. sans vraie photo, la place d'un produit est un cadre « Ta photo ici », jamais un produit dessiné ; au studio privé
 *     d'essai seulement, avec un réglage explicite jamais allumé par défaut, il est dessiné d'après sa fiche (ses teintes) ;
 *  2. le téléphone se dessine écran par écran (9:16, à la taille réelle), tout empilé en une colonne ; l'en-tête au
 *     premier écran, l'appel final et le pied de page au dernier ;
 *  3. chaque morceau reçoit SES sections et seulement elles, le morceau d'avant pour la continuité ;
 *  4. le logo joint est posé tel quel, sans mot ajouté ;
 *  5. un prix donné « environ » s'affiche « [À compléter : prix exact] » (plan, contrôle du code, juge) ;
 *  6. le juge du plan refuse une phrase qui ne dit rien ;
 *  7. la relecture de chaque dessin contrôle tout cela.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex|tanné/i;

/** Le plan de l'essai réel (sections utiles, textes mot pour mot), avant le nettoyage du Studio. */
const planDeLEssai = () => ({
  idee: "Une page qui raconte la ville vécue, pour que les pièces faites main apparaissent comme ce qu'on garde de la ville.",
  sections: [
    { nom: "Ouverture", pourquoi: "x", disposition: "Grande photo pleine largeur, sur toute la hauteur de l'écran, titre à gauche.", fond: "photo", textes: ["SACS · PORTEFEUILLES · CEINTURES", "J’ai quitté Toulouse. Pas tout à fait.", "Voir les trois pièces"], photo: "Une rue de quartier vide en brique rose.", produit: null, format: "paysage" as const },
    { nom: "Les trois pièces", pourquoi: "x", disposition: "Un titre centré, puis une grille de trois cartes de même taille. Chaque carte montre la photo du produit au format portrait, son nom, son prix et un lien souligné.", fond: "clair", textes: ["Trois pièces, pour tous les jours", "Sac cabas", "Environ 180 €", "Voir le Sac cabas", "Portefeuille", "Environ 60 €", "Voir le Portefeuille", "Ceinture", "Environ 50 €", "Voir la Ceinture"], photo: null, produit: null, format: null },
    { nom: "La ville vécue", pourquoi: "x", disposition: "Une seule phrase en très grand, centrée sur une colonne étroite.", fond: "couleur de la marque", textes: ["La ville vécue plutôt que la ville visitée.", "HAVANE · TOULOUSE"], photo: null, produit: null, format: null },
    { nom: "Fait main", pourquoi: "x", disposition: "Deux colonnes : la photo à gauche, le texte à droite.", fond: "crème", textes: ["Fait main à Toulouse", "DEPUIS 2019"], photo: "Un établi en bois clair vu de dessus.", produit: null, format: "portrait" as const },
    { nom: "La matière", pourquoi: "x", disposition: "Une photo large en bandeau, puis trois colonnes de texte.", fond: "clair", textes: ["Le cuir", "Cuir de France", "Tannage végétal"], photo: "Trois peaux de cuir roulées sur une table.", produit: null, format: "paysage" as const },
    { nom: "Mesures et teintes", pourquoi: "x", disposition: "Un tableau sobre de trois lignes, puis une ligne de teintes.", fond: "crème", textes: ["Sac cabas", "38 x 30 cm", "Portefeuille", "11 x 9 cm", "Ceinture", "de 85 à 115 cm"], photo: null, produit: null, format: null },
    { nom: "Ailleurs", pourquoi: "x", disposition: "Deux colonnes inversées : le texte à gauche, la photo à droite.", fond: "sombre", textes: ["Ailleurs, un peu chez soi"], photo: "Le comptoir en zinc d'un café.", produit: null, format: "portrait" as const },
    { nom: "Sur Instagram", pourquoi: "x", disposition: "Un bloc centré et étroit avec une photo carrée.", fond: "clair", textes: ["Havane est sur Instagram"], photo: "Des toits de tuiles rouges.", produit: null, format: "carre" as const },
    { nom: "Toulouse avec soi", pourquoi: "x", disposition: "Une photo pleine largeur assez basse, assombrie à gauche.", fond: "photo", textes: ["Havane. Toulouse avec soi.", "Choisir sa pièce"], photo: "Une porte cochère en bois.", produit: null, format: "paysage" as const },
  ],
  morceaux: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
});
const identite = { boutique: true, marque: "Marque", couleurs: "couleur principale #C4672B, sombre #0D3B2E", polices: "Titres en Montserrat", menu: ["Accueil", "À propos", "Contact"], liensPied: ["Mentions légales"] };
const produits = ["Sac cabas", "Portefeuille", "Ceinture"].map((titre, i) => ({ titre, photo: false, mesure: ["38 x 30 cm", "11 x 9 cm", "de 85 à 115 cm"][i], teintes: "naturel, cognac et noir", matiere: "cuir de vachette pleine fleur" }));

describe("les défauts des dessins de l'accueil (essai réel du 29 novembre 2026)", async () => {
  const M = await import("@/lib/syna-agent/dessin/methode");
  const MP = await import("@/lib/ai/media-providers");

  it("1. un vrai client sans photo : chaque place de produit est un cadre « Ta photo ici », jamais un produit dessiné", () => {
    const c = M.consignesDessins(planDeLEssai(), identite, { produits, essai: false });
    for (const x of c) {
      expect(x.prompt, x.nom).toContain("PRODUITS SANS PHOTO : « Sac cabas », « Portefeuille », « Ceinture ». Aucun d'eux n'est dessiné, nulle part sur la page (ni sur une carte, ni dans une photo d'ambiance)");
      expect(x.prompt, x.nom).toContain(M.REGLES_DES_DESSINS);
      expect(x.prompt, x.nom).not.toMatch(/teintes permises|d'après sa fiche/);
    }
    // La section des cartes dit précisément où vont les cadres ; la disposition du plan ne demande plus « la photo du produit ».
    const cartes = c[0].prompt.split("\n").find((l) => l.startsWith("SECTION 2 "))!;
    expect(cartes).toContain("Chaque carte montre le cadre « Ta photo ici » au format portrait");
    expect(cartes).not.toMatch(/photo du produit/);
    expect(cartes).toContain("à la place de la photo de « Sac cabas », « Portefeuille », « Ceinture » : un cadre sobre et uni où est écrit « Ta photo ici », aucun produit dessiné dedans");
    // Le plan ne décrit jamais l'allure d'un produit sans photo.
    expect(M.PLAN_SYSTEM).toContain("La disposition et la photo ne décrivent jamais l'allure d'un produit SANS photo (forme, couleur, matière) : sa place est un cadre « Ta photo ici ».");
  });

  it("1. au studio d'essai seulement : un produit sans photo est dessiné d'après sa fiche, dans ses seules teintes", () => {
    const c = M.consignesDessins(planDeLEssai(), identite, { produits, essai: true });
    for (const x of c) {
      expect(x.prompt, x.nom).toContain(M.REGLES_DES_DESSINS_ESSAI);
      expect(x.prompt, x.nom).toContain("« Portefeuille », 11 x 9 cm, en cuir de vachette pleine fleur, teintes permises : naturel, cognac et noir, et aucune autre couleur");
      expect(x.prompt, x.nom).toContain("Les couleurs de la marque ne sont jamais celles d'un produit.");
    }
    // Le relecteur le sait : une teinte hors de la fiche est un défaut.
    const d = M.demandeDeRelecture(planDeLEssai(), c[0], { produits, essai: true });
    expect(d).toContain("« Portefeuille » sans photo : dessiné d'après sa fiche seulement, 11 x 9 cm, teintes permises : naturel, cognac et noir");
    expect(M.RELECTURE_DESSIN_SYSTEM).toMatch(/une forme, une mesure ou une teinte hors de sa fiche/);
    for (const t of [M.REGLES_DES_DESSINS_ESSAI, M.blocSansPhoto(produits, true), M.RELECTURE_DESSIN_SYSTEM]) expect(t).not.toMatch(/Havane|Toulouse/);
  });

  it("1. le réglage d'essai ne peut pas s'allumer par défaut sur un vrai projet", () => {
    // Sans variable, avec une seule des deux, ou avec une autre valeur : éteint.
    expect(M.produitsDessinesALEssai({})).toBe(false);
    expect(M.produitsDessinesALEssai({ STUDIO_ESSAI_PRODUITS_DESSINES: "1" })).toBe(false);
    expect(M.produitsDessinesALEssai({ STUDIO_ESSAI_PLAFOND_EUROS: "1" })).toBe(false);
    expect(M.produitsDessinesALEssai({ STUDIO_ESSAI_PLAFOND_EUROS: "1", STUDIO_ESSAI_PRODUITS_DESSINES: "oui" })).toBe(false);
    expect(M.produitsDessinesALEssai({ STUDIO_ESSAI_PLAFOND_EUROS: "1", STUDIO_ESSAI_PRODUITS_DESSINES: "1" })).toBe(true);
    // L'environnement des tests (celui d'un vrai projet) : éteint.
    expect(M.produitsDessinesALEssai()).toBe(false);
    // Rien dans le Studio ne pose cette variable : seule une commande du studio privé d'essai peut le faire.
    const poses: string[] = [];
    const lire = (dir: string) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${f.name}`; if (f.isDirectory()) lire(p); else if (/\.(ts|tsx|mts|cjs|mjs|js|json|sh)$/.test(f.name) && /process\.env\.STUDIO_ESSAI_PRODUITS_DESSINES\s*=(?!=)|STUDIO_ESSAI_PRODUITS_DESSINES\s*[:=]\s*["'`]?1/.test(fs.readFileSync(p, "utf8"))) poses.push(p); } };
    for (const d of ["src", "worker", "scripts"]) if (fs.existsSync(d)) lire(d);
    expect(poses).toEqual([]);
    // La tâche lit le réglage, jamais un réglage d'Administration.
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain("const essai = produitsDessinesALEssai();");
  });

  it("2. le téléphone écran par écran (« On est loin d'un rendu téléphone ») : chaque écran en 9:16, à la taille réelle, tout empilé en une colonne ; l'ordinateur en 2:3", async () => {
    const plan = planDeLEssai(), c = M.consignesDessins(plan, identite, { produits });
    // Trois morceaux d'ordinateur, puis les écrans du téléphone : le premier (en-tête et ouverture), une ou deux sections
    // par écran, le dernier (appel final et pied de page) ; six au plus.
    expect(M.ecransDuTelephone(plan)).toEqual([[1], [2], [3, 4], [5, 6], [7, 8], [9]]);
    expect(c.map((x) => x.nom)).toEqual(["1-haut", "2-milieu", "3-bas", "tel-1", "tel-2", "tel-3", "tel-4", "tel-5", "tel-6"]);
    expect(c.map((x) => x.aspect)).toEqual(["2:3", "2:3", "2:3", ...Array(6).fill("9:16")]);
    expect(c.map((x) => x.appareil)).toEqual(["ordinateur", "ordinateur", "ordinateur", ...Array(6).fill("telephone")]);
    for (const x of c.slice(3)) {
      expect(x.prompt).toContain(`UN SEUL ÉCRAN de téléphone (écran ${x.ecran!.n} sur 6), tel qu'on le voit en tenant le téléphone : l'image EST l'écran, à la largeur d'un téléphone (390 points), sans cadre ni bord de téléphone autour`);
      expect(x.prompt).toContain("TAILLE RÉELLE : le texte courant fait environ 16 points sur les 390 de large");
      expect(x.prompt).toContain("les boutons prennent toute la largeur ou presque");
      expect(x.prompt).toContain("TOUT EST EMPILÉ EN UNE SEULE COLONNE, sans exception");
      expect(x.prompt).toContain("un grand chiffre, son texte et sa photo l'un sous l'autre ; une phrase et son bouton l'un sous l'autre");
      expect(x.prompt).toContain("seule une rangée de petits boutons ou de pastilles peut tenir sur une ligne");
      expect(x.prompt).toContain("Rien n'est tassé ni réduit pour faire tenir une section");
      expect(x.prompt).not.toMatch(/TROIS écrans|long et étroit/);
    }
    expect(c[3].prompt).toContain("EN-TÊTE DU TÉLÉPHONE, en haut de l'écran, sur une seule ligne : le logo à gauche ; à droite l'icône du PANIER, puis le menu replié en trois traits ; aucun lien du menu écrit en toutes lettres.");
    expect(c[3].prompt).toContain("L'image 2 est le haut de la même page sur ORDINATEUR, DÉJÀ dessiné : jointe seulement pour les couleurs, les polices et l'allure des photos ; sa mise en page en colonnes n'est jamais reprise");
    expect(c[8].prompt).toContain("PIED DE PAGE sur fond sombre, en une seule colonne, chaque élément sous le précédent");
    for (const x of c.slice(4, 8)) expect(x.prompt).not.toMatch(/PIED DE PAGE|EN-TÊTE DU TÉLÉPHONE/);
    // Le format demandé à OpenAI : un portrait étroit, plus étroit que l'ordinateur.
    const { mockupImageRoute } = await import("@/lib/syna-agent/mockup-code/tools");
    const modele = mockupImageRoute().model;
    const [w, h] = MP.openaiSize(modele, "9:16").split("x").map(Number), [w2, h2] = MP.openaiSize(modele, "2:3").split("x").map(Number);
    expect(w / h).toBeLessThan(w2 / h2);
    const media = fs.readFileSync("src/lib/ai/media-providers.ts", "utf8");
    expect(media).toContain('return generateImage(ctx, { text: input.prompt, aspect: input.aspect ?? "2:3",');
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain("{ prompt: texte, references: refs, aspect: c.aspect }");
  });

  it("2. la répartition des écrans, sans IA : jamais une section coupée, une section lourde seule, quatre à six écrans, l'appel final avec le pied", () => {
    const sec = (textes: number) => ({ nom: "S", pourquoi: "x", disposition: "Une disposition assez longue.", fond: "clair", textes: Array(textes).fill("t"), photo: null, produit: null, format: null });
    for (const n of [8, 9, 10]) for (const lourdes of [[], [2], [2, 4], [3, 5, 7]]) {
      const plan = { sections: Array.from({ length: n }, (_x, i) => sec(lourdes.includes(i + 1) ? 12 : 3)) };
      const e = M.ecransDuTelephone(plan);
      expect(e.flat(), `${n} ${lourdes}`).toEqual(Array.from({ length: n }, (_x, i) => i + 1));
      expect(e.length).toBeGreaterThanOrEqual(M.ECRANS_DU_TELEPHONE.min);
      expect(e.length).toBeLessThanOrEqual(M.ECRANS_DU_TELEPHONE.max);
      expect(e[0]).toEqual([1]);
      expect(e[e.length - 1]).toEqual([n]);
      for (const x of e) expect(x.length).toBeLessThanOrEqual(2);
    }
    // Une section lourde est seule quand la place le permet ; sinon, avec la plus légère.
    const p = { sections: Array.from({ length: 8 }, (_x, i) => sec(i === 1 ? 12 : 2)) };
    expect(M.ecransDuTelephone(p)).toEqual([[1], [2], [3], [4, 5], [6, 7], [8]]);
  });

  it("3. chaque section une seule fois par version ; le morceau ou l'écran d'avant joint pour la continuité, jamais redessiné", () => {
    const plan = planDeLEssai(), c = M.consignesDessins(plan, identite, { produits });
    const dans = (x: { prompt: string }) => plan.sections.map((_s, i) => i + 1).filter((n) => x.prompt.includes(`SECTION ${n} « `));
    const ordi = c.slice(0, 3).flatMap(dans), tel = c.slice(3).flatMap(dans);
    expect(ordi).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(tel).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const x of c) expect(dans(x)).toEqual(x.sections);
    // Seul le morceau (ou l'écran) d'avant est joint, en « suite » ; chaque écran reçoit aussi le haut de l'ordinateur, en
    // « allure » ; le logo, au premier écran (tel quel) et au dernier (déjà clair, pour le pied de page).
    expect(c.map((x) => x.refs.map((r) => `${r.cle}:${r.role}`))).toEqual([
      ["logo:logo"], ["1-haut:suite"], ["logo-clair:logo", "2-milieu:suite"],
      ["logo:logo", "1-haut:allure"], ["tel-1:suite", "1-haut:allure"], ["tel-2:suite", "1-haut:allure"], ["tel-3:suite", "1-haut:allure"], ["tel-4:suite", "1-haut:allure"], ["logo-clair:logo", "tel-5:suite", "1-haut:allure"],
    ]);
    expect(c[2].prompt).toContain("L'image 2 est le morceau d'avant de la page, DÉJÀ dessiné : elle sert seulement à garder la même largeur, les mêmes marges, les mêmes polices et la même allure ; aucune de ses sections n'est redessinée ici (déjà dessinées : 1 « Ouverture », 2 « Les trois pièces »");
    expect(c[2].prompt).toContain("il COMMENCE directement par la section 7");
    expect(c[5].prompt).toContain("L'image 1 est l'écran d'avant sur le même téléphone, DÉJÀ dessiné");
    expect(c[5].prompt).toContain("(déjà dessinées : 1 « Ouverture », 2 « Les trois pièces »)");
    expect(c[5].prompt).toContain("l'écran COMMENCE directement par la section 3");
    expect(c[5].prompt).toContain("aucune de ses sections n'est redessinée ici, sauf celles de cet écran");
    expect(c[0].prompt).toContain("L'image s'arrête nettement à la fin de la section 3 ; les sections 4 « Fait main »");
    // Ce que chaque dessin sait déjà dessiné (pour la reprise et pour le relecteur).
    expect(c.map((x) => x.deja)).toEqual([[], [1, 2, 3], [1, 2, 3, 4, 5, 6], [], [1], [1, 2], [1, 2, 3, 4], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7, 8]]);
    // L'image jointe en « suite » est annoncée comme déjà dessinée, jamais « à reproduire fidèlement ».
    const r = MP.imageReferencePrompt("x", ["logo", "suite", "allure"]);
    expect(r).toContain("image 2 : la partie de la même page DÉJÀ dessinée, jointe seulement pour garder la même allure (largeur, marges, polices, couleurs) : n'en redessine aucune section");
    expect(r).toContain("image 3 : la même page sur ordinateur, jointe seulement pour les couleurs, les polices et l'allure des photos : n'en reprends jamais la mise en page ni les colonnes");
    expect(r).not.toMatch(/image [23]: (suite|allure) \(essential, reproduce faithfully\)/);
  });

  it("3. un dessin refait ne reprend jamais une section déjà dessinée : la reprise le redit, sans « garde tout le reste à l'identique » (essai réel : le milieu refait recommençait par l'ouverture)", () => {
    const plan = planDeLEssai(), c = M.consignesDessins(plan, identite, { produits });
    const v = { defauts: [{ regle: "texte" as const, detail: "Section 6 : l'étiquette manque." }], avis: "x" };
    const deja = c[1].deja.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", ");
    const r = M.consigneCorrigee(c[1].prompt, v, { deja, premiere: c[1].sections[0] });
    expect(r).toBe(`CE DESSIN EST REFAIT EN ENTIER, d'après la consigne qui suit (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : Section 6 : l'étiquette manque. Les images jointes ne sont ni corrigées ni recopiées : aucune des sections déjà dessinées (1 « Ouverture », 2 « Les trois pièces », 3 « La ville vécue ») n'apparaît ici, même en partie ; le dessin COMMENCE directement par la section 4.\n${c[1].prompt}`);
    expect(r).not.toMatch(/garde tout le reste à l'identique|Corrige uniquement/);
    // La consigne du morceau, reprise en entier, garde sa phrase « aucune de ses sections n'est redessinée ici ».
    expect(r).toContain("aucune de ses sections n'est redessinée ici");
    // La tâche passe ces sections à chaque reprise.
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain("consigneCorrigee(prompt, v1, c.deja.length ? { deja: c.deja.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(\", \"), premiere: c.sections[0] } : {})");
    // Le relecteur reçoit la liste des sections déjà dessinées et refuse d'en voir une, même en partie.
    const d = M.demandeDeRelecture(plan, c[1], { produits });
    expect(d).toContain("SECTIONS DÉJÀ DESSINÉES dans les dessins d'avant, qui ne doivent JAMAIS être ici, même en partie (sa photo, son titre ou son bouton) : 1 « Ouverture », 2 « Les trois pièces », 3 « La ville vécue ».");
    expect(d).toContain("SECTIONS DESSINÉES DANS UN AUTRE DESSIN, qui ne doivent PAS être ici : 7 « Ailleurs »");
    expect(d).not.toMatch(/AUTRE DESSIN, qui ne doivent PAS être ici : 1 /);
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("une section qui n'est pas dans la liste de ce dessin, surtout une section DÉJÀ dessinée avant lui, même en partie (sa photo, son titre ou son bouton)");
  });

  it("4. le logo joint est posé tel quel et en entier (toutes ses lignes) ; dans le pied de page, il est joint déjà clair sur le fond sombre ; le relecteur le compare", async () => {
    const c = M.consignesDessins(planDeLEssai(), identite, { produits, ligneDuLogo: ["LIGNE · SOUS · LE NOM"] });
    // Chaque dessin qui montre le logo le reçoit : l'en-tête (haut de l'ordinateur, premier écran) et le pied (bas, dernier écran).
    const avecLogo = c.filter((x) => x.entete || x.pied).map((x) => x.nom);
    expect(avecLogo).toEqual(["1-haut", "3-bas", "tel-1", "tel-6"]);
    for (const x of c) expect(x.refs.some((r) => r.role === "logo"), x.nom).toBe(avecLogo.includes(x.nom));
    for (const x of c.filter((y) => y.refs.some((r) => r.cle === "logo"))) expect(x.prompt).toContain("Le LOGO fourni (image 1) est posé tel quel, en ENTIER, avec TOUTES ses lignes, y compris la petite ligne sous le nom (« LIGNE · SOUS · LE NOM »), assez grand pour qu'elle reste lisible, même sur le téléphone ; jamais réduit au seul nom, sans aucun mot ajouté, retiré ou changé");
    for (const x of c.filter((y) => y.refs.some((r) => r.cle === "logo-clair"))) {
      expect(x.pied).toBe(true);
      expect(x.prompt).toContain("Le LOGO fourni (image 1) est DÉJÀ dans sa version claire, sur le fond sombre du pied de page : il est posé tel quel dans le pied de page, en ENTIER, avec TOUTES ses lignes");
    }
    // Sans phrase connue, la règle reste (toutes ses lignes), sans mot écrit.
    expect(M.consignesDessins(planDeLEssai(), identite, { produits })[0].prompt).toContain("y compris la petite ligne sous le nom, assez grand pour qu'elle reste lisible");
    // Le logo du pied : fait par le code, clair, posé sur le fond sombre de la marque, sans IA.
    const J = await import("@/lib/syna-agent/dessin/job");
    const sharp = (await import("sharp")).default;
    const fonce = await sharp({ create: { width: 40, height: 20, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 1 } } }).png().toBuffer();
    const pied = await J.logoSurFondSombre(fonce, "#FFF6E0", "#0D3B2E");
    const { data, info } = await sharp(pied).raw().toBuffer({ resolveWithObject: true });
    expect(info.width).toBeGreaterThan(40);
    expect([data[0], data[1], data[2]]).toEqual([0x0d, 0x3b, 0x2e]);
    const milieu = ((info.height >> 1) * info.width + (info.width >> 1)) * info.channels;
    expect([data[milieu], data[milieu + 1], data[milieu + 2]]).toEqual([0xff, 0xf6, 0xe0]);
    const job = fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8");
    expect(job).toContain('data: r.cle === "logo" ? logo : r.cle === "logo-clair" ? logoDuPied : assetData(getAsset(dessins[r.cle])!)');
    expect(job).toContain("phraseDuLogoFini(j?.graphistes, logoId)");
    // Le relecteur compare au logo joint, et ne cite jamais un numéro d'image dans ses défauts.
    expect(M.demandeDeRelecture(planDeLEssai(), c[0], { produits })).toContain("LOGO : le logo joint, posé tel quel, en entier avec toutes ses lignes, sans mot ajouté ni retiré.");
    expect(M.RELECTURE_DESSIN_SYSTEM).toMatch(/- logo : le logo dessiné n'est pas le logo joint \(un mot ou une ligne ajouté, retiré ou changé/);
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("sans jamais citer un numéro d'image (dis « le logo joint »)");
    // Un défaut qui cite « l'image 2 » (le logo, pour le relecteur) n'arrive jamais tel quel au dessinateur, pour qui
    // l'image 2 est un autre dessin (essai réel : le logo tronqué de l'écran d'avant a été recopié).
    expect(M.sansNumeroDImage("Dans le pied de page, il faut poser le logo complet de l'image 2, en version claire.")).toBe("Dans le pied de page, il faut poser le logo joint complet, en version claire.");
    expect(M.sansNumeroDImage("Le logo n'est pas celui de l'image 2.")).toBe("Le logo n'est pas le logo joint.");
    const r = M.consigneCorrigee("P", { defauts: [{ regle: "logo", detail: "Poser le logo complet de l'image 2." }], avis: "" });
    expect(r).not.toMatch(/image 2/);
  });

  it("2. la suite (photos et code) reprend les écrans du téléphone de la tâche des dessins, dans l'ordre, et les deux dessins d'une tâche plus ancienne", async () => {
    const J = await import("@/lib/syna-agent/dessin/job");
    const cp = (noms: string[]) => Object.fromEntries([...noms.map((n) => [`dessin:${n}`, n]), ...noms.map((n) => [`relecture:${n}`, {}]), ["dessin:tel-2:reprise", "x"], ["plan", {}]]);
    expect(J.dessinsDuTelephone(cp(["1-haut", "2-milieu", "3-bas", "tel-10", "tel-2", "tel-1"]))).toEqual(["tel-1", "tel-2", "tel-10"]);
    expect(J.dessinsDuTelephone(cp(["1-haut", "2-milieu", "3-bas", "5-tel-bas", "4-tel-haut"]))).toEqual(["4-tel-haut", "5-tel-bas"]);
    const job = fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8");
    expect(job).toContain("images: [...DESSINS_ORDINATEUR, dessinsDuTelephone(ctx.checkpoint)[0]].map(");
    expect(job).toContain("!DESSINS_ORDINATEUR.every((n) => reprises.includes(`dessin:${n}`)) || dessinsDuTelephone(cp).length < 2");
  });

  it("5. un prix donné « environ » ou en fourchette s'affiche « [À compléter : prix exact] » ; un prix exact est repris tel quel", () => {
    expect(M.prixExact("Environ 180 €")).toBe(M.PRIX_A_COMPLETER);
    expect(M.prixExact("environ 60 €")).toBe(M.PRIX_A_COMPLETER);
    expect(M.prixExact("De 40 à 60 €")).toBe(M.PRIX_A_COMPLETER);
    expect(M.prixExact("40-60 €")).toBe(M.PRIX_A_COMPLETER);
    expect(M.prixExact("À partir de 50 euros")).toBe(M.PRIX_A_COMPLETER);
    expect(M.prixExact("Le cabas, environ 180 €, cousu main.")).toBe("Le cabas, [À compléter : prix exact], cousu main.");
    for (const t of ["180 €", "de 85 à 115 cm", "38 x 30 cm", "Voir le Sac cabas", "Depuis 2019"]) expect(M.prixExact(t), t).toBe(t);
    // Le contrôle du code, après le juge : les prix approchés remplacés, la mention gardée sur l'accueil (seule permise).
    const net = M.nettoyerPlan(planDeLEssai());
    expect(net.plan.sections[1].textes).toEqual(["Trois pièces, pour tous les jours", "Sac cabas", M.PRIX_A_COMPLETER, "Voir le Sac cabas", "Portefeuille", M.PRIX_A_COMPLETER, "Voir le Portefeuille", "Ceinture", M.PRIX_A_COMPLETER, "Voir la Ceinture"]);
    expect(net.prix).toEqual(["Environ 180 €", "Environ 60 €", "Environ 50 €"]);
    expect(net.retires).toEqual([]);
    // Un autre « [À compléter] » reste retiré de l'accueil.
    const p = planDeLEssai(); p.sections[3].textes.push("[À compléter : année]");
    expect(M.nettoyerPlan(p).retires).toEqual(["[À compléter : année]"]);
    // Le plan et le juge le savent.
    expect(M.PLAN_SYSTEM).toContain("un prix que le dossier ne donne qu'à peu près (« environ », « vers », « à partir de », une fourchette) s'écrit « [À compléter : prix exact] », jamais un prix approché sur une boutique");
    expect(M.JUGE_SYSTEM).toContain("un prix approché (« environ », une fourchette) : il est remplacé par « [À compléter : prix exact] », qui est juste");
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain("const net = nettoyerPlan(juge.plan);");
  });

  it("6. le juge du plan refuse une phrase qui ne dit rien (règle générale, sans exemple d'essai)", () => {
    expect(M.JUGE_SYSTEM).toContain("une PHRASE VIDE, qui n'apprend rien au visiteur (elle annonce un sujet sans rien en dire, ou redit son titre avec d'autres mots) : elle est remplacée par le fait du dossier qu'elle annonce, ou retirée");
    expect(M.JUGE_SYSTEM).not.toMatch(ESSAIS);
    expect(M.RELECTURE_DESSIN_SYSTEM).toMatch(/une phrase qui ne dit rien au visiteur/);
  });

  it("7. la relecture de chaque dessin : les points 1 à 6, l'ouverture, les arches, les boutons, les personnes ; sans nom d'essai", () => {
    expect([...M.REGLES_DE_LA_RELECTURE]).toEqual(["produit", "telephone", "sections", "logo", "prix", "texte", "ouverture", "arche", "bouton", "personne"]);
    for (const r of M.REGLES_DE_LA_RELECTURE) expect(M.RELECTURE_DESSIN_SYSTEM).toContain(`- ${r} : `);
    expect(M.RELECTURE_DESSIN_SYSTEM).not.toMatch(ESSAIS);
    const plan = planDeLEssai(), c = M.consignesDessins(plan, identite, { produits });
    const d1 = M.demandeDeRelecture(plan, c[0], { produits }), d3 = M.demandeDeRelecture(plan, c[2], { produits }), d4 = M.demandeDeRelecture(plan, c[3], { produits });
    expect(d1).toContain("OUVERTURE : la section 1 est une grande photo pleine avec son titre posé dessus.");
    expect(d3).toContain("OUVERTURE : ce dessin ne la contient pas : la règle ne s'applique pas.");
    expect(d3).toContain("SECTIONS DÉJÀ DESSINÉES dans les dessins d'avant, qui ne doivent JAMAIS être ici, même en partie (sa photo, son titre ou son bouton) : 1 « Ouverture », 2 « Les trois pièces »");
    expect(d4).toContain("DESSIN : vue TÉLÉPHONE, UN seul écran (écran 1 sur 6), à la taille réelle d'un téléphone (texte courant vers 16 points sur 390 de large), tout empilé en une seule colonne, morceau tel-1.");
    expect(d4).toContain("EN-TÊTE : celui du téléphone (le logo à gauche, le menu replié en trois traits à droite)");
    expect(d1).toContain("« Sac cabas » SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici »");
    expect(d1).toContain(`PRIX : tels qu'écrits dans les textes attendus ; « ${M.PRIX_A_COMPLETER} » est juste.`);
    // Refusé : la même consigne, avec au début les défauts du premier essai (dédoublonnés), refaite en entier.
    const v = { defauts: [{ regle: "produit" as const, detail: "Le portefeuille est dessiné en vert." }, { regle: "produit" as const, detail: "Le portefeuille est dessiné en vert" }], avis: "x" };
    expect(M.consigneCorrigee("CONSIGNE", v)).toBe("CE DESSIN EST REFAIT EN ENTIER, d'après la consigne qui suit (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : Le portefeuille est dessiné en vert.\nCONSIGNE");
    // Le téléphone : le relecteur refuse des textes trop petits pour un vrai téléphone, toute ligne à plusieurs colonnes
    // (sauf une rangée de petits boutons ou de pastilles), une page entière tassée dans l'écran.
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("des textes trop petits pour un vrai téléphone");
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("TOUTE ligne à plusieurs colonnes, deux blocs ou plus côte à côte (un grand chiffre à côté de son texte ou de sa photo, une phrase à côté de son bouton, le nom d'une carte à côté de sa mesure, de son prix ou de son bouton, deux cartes côte à côte), sauf une rangée de petits boutons ou de pastilles");
    expect(M.RELECTURE_DESSIN_SYSTEM).toContain("une page entière tassée dans l'écran");
  });
});
