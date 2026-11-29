/**
 * LES DÉFAUTS DES DESSINS DE L'ACCUEIL (essai réel du 29 novembre 2026, une maroquinerie sans aucune photo de produit),
 * corrigés sans aucun appel :
 *  1. sans vraie photo, la place d'un produit est un cadre « Ta photo ici », jamais un produit dessiné ; au studio privé
 *     d'essai seulement, avec un réglage explicite jamais allumé par défaut, il est dessiné d'après sa fiche (ses teintes) ;
 *  2. le téléphone se dessine en un seul écran étroit (9:16), une colonne, avec l'en-tête du téléphone ;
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

  it("2. le téléphone : un seul écran étroit (9:16), une seule colonne, l'en-tête du téléphone ; l'ordinateur en 2:3", async () => {
    const c = M.consignesDessins(planDeLEssai(), identite, { produits });
    expect(c.map((x) => x.aspect)).toEqual(["2:3", "2:3", "2:3", "9:16", "9:16"]);
    expect(c.map((x) => x.appareil)).toEqual(["ordinateur", "ordinateur", "ordinateur", "telephone", "telephone"]);
    for (const x of c.slice(3)) {
      expect(x.prompt).toContain("UN SEUL écran de téléphone, long et étroit, qui remplit toute l'image");
      expect(x.prompt).toContain("UNE SEULE COLONNE sur toute la largeur de l'écran");
      expect(x.prompt).toContain("jamais deux ou trois colonnes côte à côte, jamais plusieurs écrans");
      expect(x.prompt).not.toMatch(/TROIS écrans|côte à côte, sans cadre/);
    }
    expect(c[3].prompt).toContain("EN-TÊTE DU TÉLÉPHONE, en haut de l'écran, sur une seule ligne : le logo à gauche ; à droite l'icône du PANIER, puis le menu replié en trois traits ; aucun lien du menu écrit en toutes lettres.");
    expect(c[3].prompt).toContain("L'image 2 est la page sur ORDINATEUR : jointe seulement pour les couleurs, les polices et l'allure des photos ; sa mise en page en colonnes n'est jamais reprise.");
    expect(c[4].prompt).toContain("PIED DE PAGE sur fond sombre, en une seule colonne");
    // Le format demandé à OpenAI : un portrait étroit, plus étroit que l'ordinateur.
    const { mockupImageRoute } = await import("@/lib/syna-agent/mockup-code/tools");
    const modele = mockupImageRoute().model;
    const [w, h] = MP.openaiSize(modele, "9:16").split("x").map(Number), [w2, h2] = MP.openaiSize(modele, "2:3").split("x").map(Number);
    expect(w / h).toBeLessThan(w2 / h2);
    const media = fs.readFileSync("src/lib/ai/media-providers.ts", "utf8");
    expect(media).toContain('return generateImage(ctx, { text: input.prompt, aspect: input.aspect ?? "2:3",');
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain("{ prompt: texte, references: refs, aspect: c.aspect }");
  });

  it("3. chaque section une seule fois par version ; le morceau d'avant joint pour la continuité, jamais redessiné", () => {
    const plan = planDeLEssai(), c = M.consignesDessins(plan, identite, { produits });
    const dans = (x: { prompt: string }) => plan.sections.map((_s, i) => i + 1).filter((n) => x.prompt.includes(`SECTION ${n} « `));
    const ordi = c.slice(0, 3).flatMap(dans), tel = c.slice(3).flatMap(dans);
    expect(ordi).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(tel).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const x of c) expect(dans(x)).toEqual(x.sections);
    // Seul le morceau d'avant est joint (jamais le haut de la page pour la fin), avec le rôle « suite ».
    expect(c.map((x) => x.refs.map((r) => `${r.cle}:${r.role}`))).toEqual([["logo:logo"], ["haut:suite"], ["logo:logo", "milieu:suite"], ["logo:logo", "haut:allure"], ["logo:logo", "tel1:suite"]]);
    expect(c[2].prompt).toContain("L'image 2 est le morceau d'avant de la page, DÉJÀ dessiné : elle sert seulement à garder la même largeur, les mêmes marges, les mêmes polices et la même allure ; aucune de ses sections n'est redessinée ici (déjà dessinées : 1 « Ouverture », 2 « Les trois pièces »");
    expect(c[2].prompt).toContain("il COMMENCE directement par la section 7");
    expect(c[4].prompt).toContain("l'écran COMMENCE directement par la section 6");
    expect(c[0].prompt).toContain("L'image s'arrête nettement à la fin de la section 3 ; les sections 4 « Fait main »");
    // L'image jointe en « suite » est annoncée comme déjà dessinée, jamais « à reproduire fidèlement ».
    const r = MP.imageReferencePrompt("x", ["logo", "suite", "allure"]);
    expect(r).toContain("image 2 : la partie de la même page DÉJÀ dessinée, jointe seulement pour garder la même allure (largeur, marges, polices, couleurs) : n'en redessine aucune section");
    expect(r).toContain("image 3 : la même page sur ordinateur, jointe seulement pour les couleurs, les polices et l'allure des photos : n'en reprends jamais la mise en page ni les colonnes");
    expect(r).not.toMatch(/image [23]: (suite|allure) \(essential, reproduce faithfully\)/);
  });

  it("4. le logo joint est posé tel quel, sans mot ajouté ; le relecteur le compare", () => {
    const c = M.consignesDessins(planDeLEssai(), identite, { produits });
    for (const x of c.filter((y) => y.refs.some((r) => r.cle === "logo"))) expect(x.prompt).toContain("Le LOGO fourni (image 1) est posé tel quel, sans aucun mot ajouté, retiré ou changé, sans aucune ligne de texte en plus autour de lui");
    expect(M.demandeDeRelecture(planDeLEssai(), c[0], { produits })).toContain("LOGO : celui de l'image 2, posé tel quel, sans mot ajouté ni retiré.");
    expect(M.RELECTURE_DESSIN_SYSTEM).toMatch(/- logo : le logo dessiné n'est pas celui de l'image 2 \(un mot ajouté, retiré ou changé/);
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
    expect(d3).toContain("SECTIONS DESSINÉES DANS UN AUTRE DESSIN, qui ne doivent PAS être ici : 1 « Ouverture », 2 « Les trois pièces »");
    expect(d4).toContain("DESSIN : vue TÉLÉPHONE (UN seul écran étroit, une seule colonne), morceau 4-tel-haut.");
    expect(d4).toContain("EN-TÊTE : celui du téléphone (le logo à gauche, le menu replié en trois traits à droite)");
    expect(d1).toContain("« Sac cabas » SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici »");
    expect(d1).toContain(`PRIX : tels qu'écrits dans les textes attendus ; « ${M.PRIX_A_COMPLETER} » est juste.`);
    // Refusé : la même consigne, avec au début ce qu'il faut corriger.
    const v = { defauts: [{ regle: "produit" as const, detail: "Le portefeuille est dessiné en vert." }, { regle: "produit" as const, detail: "Le portefeuille est dessiné en vert" }], avis: "x" };
    expect(M.consigneCorrigee("CONSIGNE", v)).toBe("Corrige uniquement : Le portefeuille est dessiné en vert ; garde tout le reste à l'identique.\nCONSIGNE");
  });
});
