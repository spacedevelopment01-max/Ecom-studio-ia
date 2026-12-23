/**
 * Démonstration du thème sur mesure à tenue (14 novembre 2026 ; demande du propriétaire : « refaire toute les sections
 * qui manque […] tu dois faire tout ce qu'on a dit pour la partie thème avec sina »). Deux sites COMPLETS montés par le
 * Studio avec les nouvelles sections et les données du client : un électricien (site de services) et une boutique de
 * yoga à quatre produits et deux familles. Les textes sont ceux qu'un rédacteur rendrait (écrits ici à la main), les
 * photos sont celles de la démonstration, les clients et leurs valeurs (prix, téléphone, adresse) sont inventés pour
 * l'essai. Aucune IA, aucun appel réel.
 *
 * Toujours : chaque texte d'exemple est remplacé (aucun mot de la maison de thé ne reste), aucune photo d'exemple ne
 * reste, les vraies données sont posées, et le site entier part en boutique sans refus.
 * Avec DEMO_OUT=<dossier> : chaque page est capturée sur téléphone et sur ordinateur (DEMO_NET=1 : téléphone deux fois
 * plus fin), puis le thème Shopify est rendu par l'aperçu Liquid du Studio.
 */
import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FICHE_COMPLETE } from "./fiche-entreprise-essai";

process.env.STUDIO_SYNA_AGENT = "1";

type Inst = { id: string; construction?: string; texts?: [string, string][]; photos?: [string, string][] };
type Site = {
  brand: unknown; tenue: Record<string, string>; business: "products" | "services";
  /** Photos du client : nom → fichier (dossier des photos de la démonstration). */
  photos: Record<string, string>;
  pages: { key: string; label: string; sections: Inst[] }[]; header: Inst; footer: Inst; extras?: Inst[];
};

const SECTION_PHOTOS = path.join(process.cwd(), "public", "sections", "photos");

// ---------------------------------------------------------------- un électricien (site de services)

const ELECTRICIEN: Site = {
  business: "services",
  brand: {
    name: "Courant Clair", nameStatus: "validated", alternatives: [], tagline: "", positioning: "Un électricien qui explique ce qu'il fait et qui repart quand tout fonctionne.", audience: "", personality: ["franche", "soignée"],
    tone: { voice: "Vouvoiement, phrases courtes.", do: [], dont: [] },
    palette: { primary: "#F2B33D", secondary: "#D9E1E6", accent: "#F2B33D", light: "#EEF2F4", dark: "#10202E" },
    fonts: { heading: "space_grotesk", body: "work_sans" }, logo: { concept: "", status: "proposed" },
  },
  tenue: { titres: "gras", bouton: "droit", cadre: "droit", fond: "uni", petits: "machine", signe: "l'interrupteur" },
  photos: { depannage: "sv-depannage.jpg", spots: "sv-spots.jpg", cuisine: "sv-cuisine.jpg", sdb: "sv-sdb.jpg", exterieur: "sv-exterieur.jpg", reno: "sv-reno.jpg", avant: "sv-avant.jpg", apres: "sv-apres.jpg", quartier: "im-quartier.jpg" },
  header: { id: "tn-entete", construction: "gauche" },
  footer: { id: "tn-pied", texts: [[">Livraison<", ">Demander un devis<"], [">Retours<", ">Nous trouver<"]] },
  pages: [
    { key: "home", label: "Accueil", sections: [
      { id: "tn-ouverture-metier", construction: "appel", photos: [["be-coupe.jpg", "depannage"]], texts: [
        ["Le métier, en trois mots · [À compléter : ville]", "Électricien · Lyon et alentours"], ["Le titre qui met en confiance,<br>en quelques mots.", "La lumière revient.<br>Le calme aussi."],
        ["Ce qui est fait ici, pour qui, et ce qu'on y gagne, en une ou deux phrases.", "Une panne, un tableau qui saute, une pièce à éclairer : vous appelez, on vous dit quand on vient, et on repart quand tout fonctionne."],
        ['data-go="reservation">Prendre rendez-vous', 'data-go="devis">Demander un devis'],
      ] },
      { id: "tn-prestations", construction: "liste", photos: [["be-salon.jpg", "spots"]], texts: [
        ["Les prestations.", "Ce que nous faisons."], ["Comment commence un rendez-vous, en une phrase.", "Chaque chantier commence par une visite : on regarde, on mesure, on vous explique."],
        ['data-go="reservation">Prendre rendez-vous', 'data-go="devis">Demander un devis'],
      ] },
      { id: "tn-exemples-prix", construction: "colonnes", texts: [
        ["Un premier cas réel, en quelques mots", "Tableau électrique remis aux normes"], ["Le point de départ, et ce qui a été fait.", "Appartement ancien : tableau remplacé, protections posées, circuits repérés."],
        ["Un deuxième cas réel, bien différent", "Éclairage d'une cuisine ouverte"], ["Ce qui était demandé, et comment ça a été réglé.", "Spots encastrés, suspensions au-dessus de l'îlot, variateurs."],
        ["Un troisième cas réel, plus important", "Borne de recharge à domicile"], ["Ce qui explique son prix, en une phrase.", "Borne murale dans le garage, ligne dédiée, mise en service."],
        ["[À compléter : prix]", "1 480 €"], ["[À compléter : ville et durée]", "Lyon 3e · deux jours"], ["[À compléter : prix]", "2 150 €"], ["[À compléter : ville et durée]", "Villeurbanne · trois jours"],
        ["[À compléter : prix]", "1 290 €"], ["[À compléter : ville et durée]", "Caluire · une demi-journée"],
      ] },
      { id: "tn-realisations", construction: "grille", photos: [["sv-cuisine.jpg", "cuisine"], ["sv-sdb.jpg", "sdb"], ["sv-exterieur.jpg", "exterieur"], ["sv-spots.jpg", "spots"]], texts: [
        ["Ce que ces réalisations ont en commun, en une phrase.", "De la lumière posée chez des gens d'ici, pièce après pièce."],
        ["Nom de la première réalisation", "Cuisine ouverte"], ["Ce qui a été fait, en une phrase précise.", "Suspensions au-dessus de l'îlot, spots encastrés, variateurs."], ["Nom de la deuxième réalisation", "Salle de bains"], ["Ce qui était demandé, et le résultat.", "Miroir rétroéclairé, éclairage de la douche."],
        ["Nom de la troisième réalisation", "Allée du jardin"], ["Le détail dont on est fier.", "Bornes basses et appliques, allumage au crépuscule."], ["Nom de la quatrième réalisation", "Séjour"], ["Ce qui la rend différente des autres.", "Corniche lumineuse et spots orientables."],
        ["[À compléter : ville]", "Lyon 6e"], ["[À compléter : ville]", "Bron"], ["[À compléter : ville]", "Caluire"], ["[À compléter : ville]", "Villeurbanne"],
      ] },
      { id: "tn-avant-apres", construction: "cote-a-cote", photos: [["sv-avant.jpg", "avant"], ["sv-apres.jpg", "apres"]], texts: [["Nom de la première réalisation", "Séjour et cuisine ouverte"], ["Ce qui a été fait, en une phrase précise.", "Éclairage repensé, suspensions, bandeau lumineux au plafond."], ["[À compléter : ville et durée du chantier]", "Lyon 7e · quatre jours"]] },
      { id: "tn-deroule", construction: "frise", texts: [["Ce qui est regardé avant de chiffrer, en une phrase.", "On regarde le tableau, on mesure, on comprend vos habitudes."], ["Écrit, ligne par ligne. Délai d'envoi : [À compléter]", "Écrit, ligne par ligne, sous trois jours."], ["Comment ça se passe, et ce qui est vérifié à la fin.", "On pose, on teste chaque circuit avec vous, on nettoie avant de partir."]] },
      { id: "tn-zone", construction: "villes", photos: [["im-quartier.jpg", "quartier"]] },
      { id: "tn-urgence" },
    ] },
    { key: "devis", label: "Demander un devis", sections: [
      { id: "tn-devis", construction: "etapes", texts: [
        ["Parlez-nous<br>de votre projet.", "Parlez-nous<br>de votre installation."], ["Nom de la première prestation", "Tableau électrique"], ["Nom de la deuxième prestation", "Éclairage d'une pièce"], ["Nom de la troisième prestation", "Borne de recharge"], ["Nom de la quatrième prestation", "Dépannage"],
        ["Le devis : [À compléter : gratuit ou payant, délai de réponse]", "Le devis est gratuit. Vous le recevez sous trois jours."],
      ] },
    ] },
    { key: "contact", label: "Nous trouver", sections: [
      { id: "tn-acces", construction: "horaires", photos: [["rs-salle.jpg", "reno"]], texts: [
        ["Venir nous voir.", "Passer à l'atelier."], ["[À compléter : parking le plus proche]", "Deux places devant l'atelier."], ["[À compléter : étage, ascenseur, accès en fauteuil]", "De plain-pied, sans marche."], ["[À compléter : arrêt le plus proche]", "Tram T1, arrêt à deux pas."],
      ] },
    ] },
  ],
};
const ELECTRICIEN_PROFIL = {
  services: [{ name: "Tableau électrique remis aux normes", price: "Sur devis", duration: "une à deux journées" }, { name: "Éclairage d'une pièce", price: "Sur devis", duration: "selon la pièce" }, { name: "Borne de recharge à domicile", price: "Sur devis", duration: "une demi-journée" }, { name: "Dépannage", price: "Déplacement : 90 €", duration: "dans la journée" }],
  // Numéro de la tranche réservée aux œuvres de fiction : il n'appartient à personne.
  phone: "04 65 71 00 12", address: "12 rue des Ateliers, 69000 Lyon", hours: "Du lundi au vendredi 8 h – 18 h ; samedi 9 h – 12 h", area: "Lyon, Villeurbanne, Bron, Caluire, Vénissieux et Oullins",
};

// ---------------------------------------------------------------- une boutique de yoga (quatre produits, deux familles)

const SOUPLE_DIR = path.join(process.cwd(), "public", "theme-assets", "souple");
const YOGA: Site = {
  business: "products",
  brand: {
    name: "Souple", nameStatus: "validated", alternatives: [], tagline: "", positioning: "Quatre essentiels de yoga aux couleurs douces, pour pratiquer chez soi.", audience: "", personality: ["douce", "soignée"],
    tone: { voice: "Vouvoiement, phrases courtes.", do: [], dont: [] },
    palette: { primary: "#C98A55", secondary: "#EFE1DD", accent: "#C98A55", light: "#FDF8F1", dark: "#35041B" },
    fonts: { heading: "playfair_display", body: "jost" }, logo: { concept: "", status: "proposed" },
  },
  tenue: { titres: "fins", bouton: "pilule", cadre: "niche", fond: "uni", petits: "normal", signe: "la courbe du tapis roulé" },
  photos: {
    accueil: "02-accueil-espace.webp", espace: "11-tapis-pouf.webp", piece: "10-tapis-piece.webp", tasse: "19-journal-tasse.webp", roule: "ambiance-06.webp", sangle: "04-sangle-principale.webp", colis: "23-colis-ouvert.webp",
    amb1: "ambiance-01.webp", amb3: "ambiance-03.webp", amb4: "ambiance-04.webp", amb5: "ambiance-05.webp", art1: "17-journal-coin-pouf.webp", art2: "28-journal-feuillage.webp", art3: "20-article-coin-pratique.webp",
    tapis: "tapis-01.webp", tapis2: "tapis-02.webp", tapis3: "tapis-03.webp", brique: "brique-01.webp", sangleP: "sangle-01.webp", anneau: "anneau-01.webp",
  },
  header: { id: "tn-entete", construction: "centre" },
  footer: { id: "tn-pied-complet", construction: "grand-nom", texts: [
    ["La promesse de la marque, en une phrase.", "Des essentiels de yoga aux couleurs douces."], ["Ton e-mail", "Votre e-mail"], ["Toute la boutique", "Tous les produits"],
    ["Paiement : [À compléter : moyens de paiement acceptés]", "Paiement par carte bancaire"],
  ] },
  extras: [{ id: "tn-annonce", texts: [["[À compléter : message du moment]", "Livraison offerte dès 60 € d'achat"]] }],
  pages: [
    { key: "home", label: "Accueil", sections: [
      { id: "tn-ouverture-carte", photos: [["hero.jpg", "accueil"]], texts: [
        ["Le titre qui donne envie,<br>en quelques mots.", "Déroulez le tapis.<br>Le reste attendra."], ["Ce que la marque propose, et pour quels moments.", "Quatre essentiels aux couleurs douces, pour une pratique qui vous ressemble."], ["Voir ce qu'on propose", "Voir les essentiels"],
      ] },
      { id: "tn-rayons", construction: "bandes" },
      { id: "tn-texte-photo", construction: "carte-a-cheval", photos: [["infusion.jpg", "espace"]], texts: [
        ["Un fait fort et vrai,<br>en quelques mots.", "Un coin à vous.<br>Même petit."],
        ["Ce qu'on voit, ce qu'on touche, ce que ça change : deux ou trois phrases vraies qui prolongent le titre.", "Un tapis déroulé près de la fenêtre, et la pièce change. Plus besoin d'attendre le bon moment ni la bonne salle : la séance commence là où vous êtes."],
      ] },
      { id: "tn-produits", texts: [["À découvrir.", "Les quatre essentiels."]] },
      { id: "tn-engagements", construction: "deux-colonnes", texts: [
        ["Ce qu'on te doit.", "Ce que nous vous devons."], ["Un premier engagement, tenu.", "Des matières agréables sous la main."], ["Ce qu'il veut dire, en une courte phrase.", "Du liège pour la brique, une surface douce pour le tapis."],
        ["Un deuxième engagement, tenu aussi.", "Des couleurs qui apaisent."], ["Comment chacun peut le vérifier.", "Rose poudré, prune, liège naturel."], ["Un troisième engagement vrai.", "Des objets qui vont ensemble."], ["Ce que ça change pour toi, concrètement.", "Le tapis, la brique, la sangle, l'anneau."],
        ["[À compléter : qui répond]", "C'est une personne qui vous écrit."],
      ] },
      { id: "tn-citation-photo", construction: "voile", photos: [["bureau.jpg", "piece"]], texts: [["Une phrase courte, posée sur l'image.", "La première respiration, et la journée ralentit."], ["[À compléter : qui le dit]", "L'équipe Souple"]] },
      { id: "tn-garanties", construction: "bande", texts: [["[À compléter : moyens acceptés]", "Carte bancaire, paiement sécurisé."]] },
      { id: "tn-infolettre-photo", construction: "a-cote", photos: [["tasse.jpg", "tasse"]], texts: [
        ["Les nouveautés, un conseil utile, les coulisses. Rien d'autre.", "Une séance à essayer, une couleur qui arrive, un conseil pour tenir la posture. Rien d'autre."], ["Ton e-mail", "Votre e-mail"], ["Tu te désinscris quand tu veux.", "Vous vous désinscrivez quand vous voulez."],
      ] },
    ] },
    { key: "shop", label: "La boutique", sections: [
      { id: "tn-catalogue", construction: "grille", texts: [
        ["Toute la boutique.", "Les essentiels."], ["Ce qu'on trouve ici, dit en une phrase.", "Un tapis, une brique, une sangle, un anneau : de quoi pratiquer partout."],
        ["Aucun produit ne réunit tous ces choix. Enlève un filtre, ou repars de l'ensemble.", "Aucun produit ne réunit tous ces choix. Retirez un filtre, ou repartez de l'ensemble."], ["Voir toute la boutique", "Voir tous les produits"],
      ] },
    ] },
    { key: "product", label: "Fiche produit", sections: [
      { id: "tn-achat", texts: [
        ["<small>Le genre du produit</small>", "<small>Le tapis</small>"], ["<h1>Nom du premier produit</h1>", "<h1>Tapis de yoga</h1>"],
        ["Ce que c'est, et ce que ça change, en deux phrases qui le font ressentir.", "Une surface douce qui accroche juste ce qu'il faut, un rose poudré qui repose les yeux : il se déroule, et la séance commence."],
        // La pastille prend la vraie teinte du produit (variable « --teinte »), pas la couleur de la marque.
        ['<i></i><span>Le format choisi</span>', '<i style="--teinte:#C9A3AA"></i><span>Rose poudré</span>'],
      ] },
      { id: "tn-fiche-technique", construction: "tuiles", texts: [
        ["Le produit, dit en quelques mots", "Tapis de yoga antidérapant"], ["<span>Origine</span>", "<span>Couleur</span>"], ["[À compléter : région et pays]", "Rose poudré"], ["<span>Fabrication</span>", "<span>Surface</span>"], ["[À compléter : lieu et méthode]", "Douce, antidérapante"],
        ["Son format", "Ses mesures"], ["<span>Poids net</span>", "<span>Longueur</span>"], ["[À compléter : poids]", "183 cm"], ["<span>Contenance</span>", "<span>Largeur</span>"], ["<b>[À compléter]</b>", "<b>61 cm</b>"], ["<span>Emballage</span>", "<span>Épaisseur</span>"], ["[À compléter : matière et fermeture]", "6 mm"],
        ["À la maison", "Au quotidien"], ["<span>Entretien ou conservation</span>", "<span>Entretien</span>"], ["[À compléter : ce qu'il faut faire]", "Une éponge humide, puis à l'air"], ["<span>Durée de vie</span>", "<span>Rangement</span>"], ["[À compléter : durée]", "Roulé, avec sa sangle"],
      ] },
      { id: "tn-colis", construction: "liste", photos: [["sachet-bois.jpg", "roule"], ["infuseur.jpg", "sangle"], ["rooibos.jpg", "colis"]], texts: [
        ["Tout ce que tu reçois, pièce par pièce.", "Tout ce que vous recevez, pièce par pièce."], ["Le produit", "Le tapis, roulé"], ["Ce que c'est, en une phrase qui donne envie.", "Roulé serré, prêt à être déroulé."],
        ["Ce qui l'accompagne", "Sa sangle de transport"], ["À quoi ça sert, en quelques mots.", "Elle le tient roulé et se passe à l'épaule."], ["Une attention en plus", "Un colis en carton"], ["[À compléter : laquelle]", "Du papier de soie, rien d'autre autour."],
        ["Une pièce de plus", "La brique en liège"], ["[À compléter : prix]", "19 €"], ["Le paquet cadeau", "L'anneau Pilates"], ["[À compléter : prix]", "29 €"],
      ] },
      { id: "tn-pour-qui", construction: "panneaux", texts: [
        ["Fait pour toi si…", "Fait pour vous si…"], ["Une situation où ce choix tombe juste.", "Vous pratiquez chez vous, deux ou trois fois par semaine."], ["Une habitude ou un goût de ton client.", "Vous aimez un appui souple sous les genoux."], ["Ce qu'il attend vraiment, avec ses mots.", "Vous voulez un tapis qui reste beau, déroulé dans le salon."],
        ["Pas fait pour toi si…", "Pas fait pour vous si…"], ["Un besoin auquel ce choix ne répond pas.", "Vous cherchez un tapis de voyage, très fin et très léger."], ["Un goût auquel il ne convient pas.", "Vous pratiquez un yoga très dynamique, en salle chauffée."],
      ] },
      { id: "tn-avis", construction: "liste", texts: [["Ils l'ont choisi.", "Ils l'ont déroulé."]] },
    ] },
    { key: "journal", label: "Le journal", sections: [{ id: "tn-journal", construction: "cartes", texts: [["Ce qu'on lit ici, dit en une phrase.", "Des séances, des gestes, de quoi pratiquer un peu mieux."]] }] },
    { key: "article", label: "Article", sections: [{ id: "tn-article" }] },
    { key: "about", label: "Notre histoire", sections: [
      { id: "tn-manifeste", texts: [
        ["Ce que la marque défend,<br>en une phrase.", "On ne vend pas un tapis.<br>On vend un moment à soi."],
        ["Ce que la marque a vu autour d'elle, et qui l'a décidée à commencer.", "Un moment où personne ne vous demande rien. Le tapis se déroule, le souffle ralentit, les épaules redescendent."],
        ["Ce qu'elle a choisi de faire autrement, et pour qui.", "Nous avons créé Souple pour cela. Pas pour remplir un placard d'accessoires : pour que ce moment existe encore, quelque part dans la journée."],
        ["Ce qu'elle promet, sans rien exagérer.", "Alors nous faisons simple. Quatre objets, de belles matières, et le temps qu'il faut."], ["[À compléter : signature]", "L'équipe Souple"],
      ] },
      { id: "tn-mosaique", construction: "une-grande", photos: [["tasse-fruits.jpg", "amb1"], ["trois-bols.jpg", "amb3"], ["fenetre.jpg", "amb4"], ["infuseur.jpg", "amb5"]], texts: [
        ["En images.", "Chez vous."], ["Un premier moment vrai", "Le matin, au calme"], ["Un deuxième moment vrai", "Le dimanche, sans bruit"], ["Un détail vu de près", "Près de la fenêtre"], ["Un geste de tous les jours", "Tout est là"],
      ] },
    ] },
    { key: "aide", label: "Aide", sections: [
      { id: "tn-suivi", texts: [
        ["Donne le numéro reçu par e-mail : on te dit où elle se trouve.", "Donnez le numéro reçu par e-mail : nous vous disons où elle se trouve."], ["Ton e-mail", "Votre e-mail"],
        ["[À compléter : conditions de retour]", "30 jours pour changer d'avis."], ["Réponse sous [À compléter : délai]", "Réponse sous deux jours ouvrés."],
      ] },
    ] },
    { key: "cart", label: "Panier", sections: [{ id: "tn-panier", texts: [["Ton panier.", "Votre panier."], ["Livraison : [À compléter]", "Livraison offerte dès 60 € d'achat."]] }] },
  ],
};
/** Catalogue de la boutique : prix de démonstration de la marque (tests/souple-fixtures.ts), deux familles. */
const YOGA_PRODUITS: { title: string; photos: string[]; price: number; family: string }[] = [
  { title: "Tapis de yoga", photos: ["tapis", "tapis2", "tapis3"], price: 5900, family: "Tapis" }, { title: "Brique de yoga", photos: ["brique"], price: 1900, family: "Accessoires" },
  { title: "Sangle de yoga", photos: ["sangleP"], price: 1500, family: "Accessoires" }, { title: "Anneau Pilates", photos: ["anneau"], price: 2900, family: "Accessoires" },
];
const YOGA_ARTICLES: { title: string; excerpt: string; tag: string; cover: string; body: string }[] = [
  { title: "Dix minutes au réveil", excerpt: "Trois postures, pas une de plus, pour commencer la journée sans la brusquer.", tag: "Séance", cover: "art1", body: "<p>Le réveil sonne, et tout le corps proteste. Dix minutes suffisent pour le réconcilier avec la journée.</p><h2>Commencez assis</h2><p>Asseyez-vous sur le tapis, le dos droit, et laissez le souffle s'allonger. Rien d'autre.</p><blockquote>« Ce n'est pas la durée qui compte. C'est d'y revenir. »</blockquote><p>Puis une torsion douce, une posture de l'enfant, et vous êtes debout.</p>" },
  { title: "À quoi sert vraiment une brique", excerpt: "Elle ne sert pas à tricher : elle rapproche le sol.", tag: "Geste", cover: "art2", body: "<p>Une brique rapproche le sol de vos mains.</p>" },
  { title: "Faire de la place chez soi", excerpt: "Deux mètres carrés, un peu de lumière, et l'habitude s'installe.", tag: "Carnet", cover: "art3", body: "<p>Il ne faut pas une pièce. Il faut un coin.</p>" },
];

// ---------------------------------------------------------------- montage

describe("démonstration : deux sites complets montés avec les sections à tenue et les données du client", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { run } = await import("@/lib/db");
  const { saveBrand, saveServices, loadProject } = await import("@/lib/projects");
  const { saveAsset } = await import("@/lib/library");
  const S = await import("@/lib/syna-agent/custom-theme/theme");
  const M = await import("@/lib/syna-agent/custom-theme/menu");
  const { tenueSection } = await import("@/lib/syna-agent/custom-theme/tenue");
  const { renderCustomTheme, linkMap, tenuePrestations, menuProducts } = await import("@/lib/syna-agent/custom-theme/render");
  const { customThemeSpec } = await import("@/lib/syna-agent/custom-theme/to-shopify");
  const { saveCompany } = await import("@/lib/syna-agent/activity"), { ficheLegale } = await import("@/lib/sites/fiche-legale");
  const { validateCustomSection, validateSpec } = await import("@/lib/theme/ops");
  const out = process.env.DEMO_OUT;
  // Avec DEMO_KEEP=<dossier> : la base et les fichiers des deux sites sont gardés, pour les ouvrir dans le Studio privé
  // (voir le clic sur l'aperçu sans aucun appel payant).
  afterAll(() => { const keep = process.env.DEMO_KEEP; if (keep && process.env.DATA_DIR) fs.cpSync(process.env.DATA_DIR, keep, { recursive: true }); });

  /** Le HTML d'une section écrit pour la marque : chaque texte d'exemple remplacé une fois, chaque photo remplacée par celle du client. */
  const fill = (x: Inst, assets: Record<string, string>, name: string) => {
    let h = tenueSection(x.id)!.html.replace(/Brindi/g, name); // le nom de la marque, comme le Studio le pose
    for (const [a, b] of x.texts ?? []) { expect(h.includes(a), `${x.id} : le texte d'exemple « ${a} » n'existe plus dans la section`).toBe(true); h = h.replace(a, () => b); }
    for (const [file, key] of x.photos ?? []) { expect(h.includes(`photos/${file}`), `${x.id} : la photo d'exemple ${file} n'existe plus`).toBe(true); expect(assets[key], `photo du client « ${key} »`).toBeTruthy(); h = h.replace(`photos/${file}`, `/api/files/${assets[key]}`); }
    return h;
  };
  async function mount(site: Site, dir: string, setup: (pid: string, userId: string, assets: Record<string, string>) => Promise<void> | void) {
    const user = await account(), pid = await project(user);
    if (site.business === "services") run("UPDATE projects SET business_type='services' WHERE id=?", pid);
    saveBrand(pid, site.brand as any);
    const assets: Record<string, string> = {};
    for (const [key, file] of Object.entries(site.photos)) assets[key] = (await saveAsset({ projectId: pid, userId: user.id, data: fs.readFileSync(path.join(dir, file)), name: file, mime: file.endsWith(".webp") ? "image/webp" : "image/jpeg", role: "original", origin: "upload" })).id;
    await setup(pid, user.id, assets);
    let t: any = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
    t = S.applyStructure(t, [
      ...site.pages.flatMap((pg) => [{ op: "page", key: pg.key, label: pg.label } as const, ...pg.sections.map((x) => ({ op: "add", page: pg.key, section: x.id, ...(x.construction ? { construction: x.construction } : {}) }) as const)]),
      { op: "shell", slot: "header", section: site.header.id, ...(site.header.construction ? { construction: site.header.construction } : {}) }, { op: "shell", slot: "footer", section: site.footer.id, ...(site.footer.construction ? { construction: site.footer.construction } : {}) },
      { op: "tenue", tenue: site.tenue }, ...(site.extras ?? []).map((x) => ({ op: "extra", section: x.id }) as const),
    ] as any);
    const write = (s: any, x: Inst) => { s.html = fill(x, assets, (site.brand as { name: string }).name); s.clientTexts = true; };
    for (const pg of site.pages) pg.sections.forEach((x, i) => write(t.pages.find((p: any) => p.key === pg.key).sections[i], x));
    write(t.header, site.header); write(t.footer, site.footer);
    (site.extras ?? []).forEach((x, i) => write(t.extras[i], x));
    // Le menu : calculé depuis les pages et le catalogue, comme SINA le propose.
    t.menu = M.validMenu(t, M.proposeMenu(t, menuProducts(pid), site.business)).menu;
    const p = loadProject(pid);
    return { pid, t, p, html: renderCustomTheme(p, t, { embed: true }), assets };
  }
  /** Le site converti pour Shopify : aucun refus, chaque section acceptée par le contrôle du Studio. */
  const shopify = (m: Awaited<ReturnType<typeof mount>>, site: Site, over: Record<string, unknown> = {}) => {
    const sv = m.p.services;
    const x = customThemeSpec(m.t, {
      name: (site.brand as any).name, palette: (site.brand as any).palette, fonts: (site.brand as any).fonts, business: site.business, products: menuProducts(m.pid), prestations: tenuePrestations(m.pid),
      company: { shipping: null, returns: null }, site: { phone: sv.phone, address: sv.address, hours: sv.hours, area: sv.area, legal: ficheLegale(m.pid) }, assetExt: () => "jpg", linkMap: linkMap(m.t), logoAssetId: null, dropMissing: false, base: null, ...over,
    });
    for (const [type, c] of Object.entries(x.spec.customSections)) expect(validateCustomSection(c.liquid), `${type} : contrôle du Studio`).toBeNull();
    return x;
  };
  /** Captures de chaque page, téléphone et ordinateur (seulement à la demande). */
  async function shoot(name: string, html: string, keys: string[]) {
    if (!out) return;
    const { shootPages } = await import("@/lib/syna-agent/custom-theme/shots");
    fs.mkdirSync(path.join(out, name), { recursive: true });
    const overflow: string[] = [];
    for (const view of ["téléphone", "ordinateur"] as const) {
      // DEMO_NET=1 : captures du téléphone deux fois plus fines, à montrer.
      const shots = await shootPages(html, keys, { view, maxHeight: 9000, quality: 88, ...(process.env.DEMO_NET && view === "téléphone" ? { scale: 2 } : {}) });
      expect(shots, "Chromium présent").not.toBeNull();
      for (const s of shots!) { fs.writeFileSync(path.join(out, name, `${s.key}__${view === "téléphone" ? "tel" : "ordi"}.jpg`), s.data); if (s.overflow > 1) overflow.push(`${s.key} · ${view} : dépasse de ${s.overflow} px`); }
    }
    expect(overflow, "rien ne dépasse de l'écran").toEqual([]);
  }

  it("un électricien : téléphone, horaires, zone et prestations du profil ; rien d'exemple ne reste ; le site part en boutique", async () => {
    const m = await mount(ELECTRICIEN, SECTION_PHOTOS, (pid) => { saveServices(pid, { ...loadProject(pid).services, ...ELECTRICIEN_PROFIL } as any); saveCompany(pid, { ...FICHE_COMPLETE, phone: ELECTRICIEN_PROFIL.phone, address: ELECTRICIEN_PROFIL.address } as any); });
    // Les données du profil sont partout où le site les montre.
    expect(m.html).toContain('href="tel:0465710012" data-tn-tel>04 65 71 00 12</a>');
    expect((m.html.match(/04 65 71 00 12/g) ?? []).length).toBeGreaterThanOrEqual(3); // ouverture, zone, bandeau d'appel
    expect(m.html).toContain("<li>Villeurbanne</li>");
    expect(m.html.replace(/\u00a0/g, " ")).toContain("<tr><th>Du lundi au vendredi</th><td>8 h – 18 h</td></tr><tr><th>Samedi</th><td>9 h – 12 h</td></tr>");
    expect(m.html).toContain("--tn-poids:700"); // tenue « gras » : la police de la marque a une graisse forte, les titres la prennent
    expect(m.html).toContain('"hdCart":"0"'); // un site de services n'a pas de panier
    expect(m.html).toMatch(/<ul class="tn-liste-p"[^>]*><li><b[^>]*>Tableau électrique remis aux normes<\/b><span>Durée : une à deux journées<\/span><i>Sur devis<\/i><\/li>/);
    expect(m.html).toContain("<option>Borne de recharge à domicile</option>"); // depuis le 17 novembre 2026 : la liste du devis reçoit les vraies prestations du profil
    expect(m.html).not.toContain("<option>Borne de recharge</option>");
    // Aucun mot de l'exemple (salon, thé, peintre), aucune photo d'exemple, rien à compléter.
    const pages = m.html.slice(m.html.indexOf('<div class="tb-wrap'), m.html.indexOf("<template"));
    expect(pages).not.toMatch(/salon|coiffage|Brindi|jasmin|vos murs|Peinture|en quelques mots|en une phrase|Nom d(?:u|e la) (?:premi|deuxi|troisi)/i);
    expect(pages).not.toMatch(/photos\/[\w-]+\.jpg/);
    expect(pages).not.toMatch(/À compléter/);
    // Le menu calculé : les pages qui existent, rien d'autre.
    expect(m.t.menu.map((x: any) => x.to)).toEqual(["devis", "contact"]);
    // Mise en boutique : aucun refus, sans avoir rien à retirer.
    const x = shopify(m, ELECTRICIEN);
    expect(x.problems.filter((q) => q.level === "bloquant").map((q) => q.text)).toEqual([]);
    expect(validateSpec(x.spec)).toEqual([]);
    const all = Object.values(x.spec.customSections).map((c) => c.liquid).join("\n");
    // Hébergé par le Studio : ses champs disent ce qu'ils demandent, la boîte des demandes les lit.
    expect(all).toMatch(/\{%- form 'contact' -%\}[^]*name="contact\[prestation\]"[^]*name="contact\[ville\]"/);
    expect(all).toContain('href="tel:0465710012"');
    await shoot("electricien", m.html, ELECTRICIEN.pages.map((pg) => pg.key));
  }, 600_000);

  it("une boutique de yoga : quatre produits, deux familles, filtres, journal, panier ; rien d'exemple ne reste ; le site part en boutique", async () => {
    const { createProduct } = await import("@/lib/products/catalog");
    const m = await mount(YOGA, SOUPLE_DIR, (pid, userId, assets) => {
      for (const x of YOGA_PRODUITS) createProduct(pid, { title: x.title, price: x.price, categories: [x.family], images: x.photos.map((k) => ({ assetId: assets[k] })) } as any);
      saveCompany(pid, { ...FICHE_COMPLETE, shipping: "Offerte dès 60 € d'achat, sinon 4,90 €. Chez vous en 2 à 4 jours ouvrés.", returns: "30 jours pour changer d'avis, produit non utilisé." });
      YOGA_ARTICLES.forEach((a, i) => run("INSERT INTO blog_articles (id, project_id, user_id, title, slug, excerpt, body_html, tags, cover_asset_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        `demo-${pid}-${i}`, pid, userId, a.title, `article-${i}`, a.excerpt, a.body, JSON.stringify([a.tag]), assets[a.cover], "ready", Date.now() - i * 1000, Date.now() - i * 1000));
    });
    const pages = m.html.slice(m.html.indexOf('<div class="tb-wrap'), m.html.indexOf("<template"));
    // Le catalogue : les quatre produits, leurs prix, leurs familles ; les filtres de la page boutique ; les familles de l'accueil.
    expect(pages).toMatch(/data-go="product" data-tn-fams="Tapis" data-tn-prix="5900"><div class="tn-ph" style="background-image:url\(\/api\/files\/[\w-]+\)"><\/div><b>Tapis de yoga<\/b><span>59 €<\/span>/);
    expect(pages).toContain('<fieldset><legend>Famille</legend><label><input type="checkbox" data-tn-fam="Tapis"><span>Tapis</span></label><label><input type="checkbox" data-tn-fam="Accessoires"><span>Accessoires</span></label></fieldset>');
    expect(pages).toMatch(/data-go="shop:Accessoires"><div class="tn-ph tn-cadre" style="background-image:url\(\/api\/files\/[\w-]+\)"><\/div><b>Accessoires<\/b><span>Brique de yoga, Sangle de yoga, Anneau Pilates<\/span>/);
    // Le menu calculé : la boutique et ses deux familles, puis les pages qui existent.
    expect(m.t.menu[0]).toEqual({ label: "La boutique", to: "shop", children: [{ label: "Tout voir", to: "shop" }, { label: "Tapis", to: "shop:Tapis" }, { label: "Accessoires", to: "shop:Accessoires" }] });
    // Bloc d'achat : le premier produit, son prix, la livraison et les retours du client.
    expect(pages).toContain('<div class="tn-prix">59 €</div>');
    expect(pages).toContain("<li>Retours : 30 jours pour changer d'avis, produit non utilisé.</li>");
    // Journal : les articles prêts, le premier ouvert sur sa page ; avis : aucun d'exemple, l'invitation seule.
    expect(pages).toContain("<b>Dix minutes au réveil</b><span>Trois postures, pas une de plus, pour commencer la journée sans la brusquer.</span>");
    expect(pages).toContain("<h1>Dix minutes au réveil</h1>");
    expect(pages).toContain('<ul data-tn-avis></ul><div class="tn-premier">');
    // Aucun mot de la maison de thé dans ce qui se lit (le code des pièces, lui, sait compter des sachets), aucune photo d'exemple, rien à compléter.
    expect(pages.replace(/<script\b[\s\S]*?<\/script>/g, "")).not.toMatch(/Brindi|jasmin|rooibos|mélange|sachet|infus|\bthé\b|\btasse\b|en quelques mots|en une phrase|Nom d(?:u|e la) (?:premi|deuxi|troisi)/i);
    expect(pages).not.toMatch(/photos\/[\w-]+\.jpg/);
    expect(pages).not.toMatch(/À compléter/);
    // Mise en boutique : aucun refus ; la page boutique, le journal et l'article lisent la boutique.
    const co = { shipping: "Offerte dès 60 € d'achat, sinon 4,90 €. Chez vous en 2 à 4 jours ouvrés.", returns: "30 jours pour changer d'avis, produit non utilisé." };
    const x = shopify(m, YOGA, { company: co });
    expect(x.problems.filter((q) => q.level === "bloquant").map((q) => q.text)).toEqual([]);
    expect(validateSpec(x.spec)).toEqual([]);
    expect(Object.keys(x.spec.templates)).toEqual(expect.arrayContaining(["index", "product", "collection", "cart", "blog", "article", "page.a-propos", "page.aide"]));
    expect(x.spec.store.collections!.map((c) => [c.handle, c.products.length])).toEqual([["tapis", 1], ["accessoires", 3]]);
    // Demande du propriétaire (16 novembre 2026) : Shopify range les modèles par catégorie ; chaque modèle a un nom clair
    // et se retrouve dans la bonne catégorie (Produits, Collections, Pages) ; chaque produit et chaque page sait le sien.
    const names = Object.keys(x.spec.templates);
    expect(names.filter((k) => k.startsWith("product.")).every((k) => /^product\.fiche-[a-z0-9-]+$/.test(k))).toBe(true);
    expect(names.filter((k) => k.startsWith("product.")).length).toBe(Object.keys(x.productSuffixes).length);
    for (const pg of x.spec.store.pages) expect(names, pg.handle).toContain(`page.${pg.template_suffix}`);
    expect(x.spec.store.pages.map((pg) => pg.handle)).toEqual(expect.arrayContaining(["a-propos", "aide"]));
    expect(names.some((k) => /^page\.(about|legal)$/.test(k))).toBe(false); // plus de nom technique en anglais
    expect(x.spec.store.collections!.every((c) => c.template_suffix === undefined)).toBe(true); // une seule page boutique : le modèle commun
    // Quand SINA dessine une page de collection pour UNE famille (clé « shop-<famille> »), elle devient le modèle de cette
    // collection, relié à elle ; les autres familles gardent le modèle commun.
    const shopPage = m.t.pages.find((pg: any) => pg.key === "shop")!;
    const own = { ...m, t: { ...m.t, pages: [...m.t.pages, { ...JSON.parse(JSON.stringify(shopPage)), key: "shop-tapis", label: "Les tapis", sections: JSON.parse(JSON.stringify(shopPage.sections)).map((sec: any, i: number) => ({ ...sec, uid: `s${(0xabc000 + i).toString(16).padStart(8, "0")}` })) }] } };
    const y = shopify(own, YOGA, { company: co });
    expect(y.problems.filter((q) => q.level === "bloquant").map((q) => q.text)).toEqual([]);
    expect(Object.keys(y.spec.templates)).toEqual(expect.arrayContaining(["collection", "collection.tapis"]));
    expect(y.spec.store.collections!.map((c) => [c.handle, c.template_suffix ?? null])).toEqual([["tapis", "tapis"], ["accessoires", null]]);
    expect(y.spec.store.pages.some((pg) => /shop/.test(pg.handle))).toBe(false); // une page de collection n'est jamais rangée dans Pages
    expect(validateSpec(y.spec)).toEqual([]);
    // Par le chemin du Studio (étape 7 de SINA) : une version de thème prête pour Shopify, NON activée, sans rien retirer.
    const I = await import("@/lib/syna-agent/custom-theme/install");
    S.saveCustomTheme(m.pid, m.t);
    const done = I.installCustomTheme(m.pid);
    expect(done.ok, JSON.stringify(done).slice(0, 900)).toBe(true);
    // Lot 4 : sans demande, la version n'est pas activée ; à la validation du site par le client, elle devient la
    // version active du moteur des thèmes (celle que le Studio met en ligne ou envoie en boutique).
    const { currentTheme } = await import("@/lib/projects");
    if (done.ok) expect(currentTheme(m.pid)?.version.id).not.toBe(done.versionId);
    const live = I.installCustomTheme(m.pid, { activate: true });
    expect(live.ok).toBe(true);
    if (live.ok) { expect(currentTheme(m.pid)?.version.id).toBe(live.versionId); expect(Object.keys(currentTheme(m.pid)!.spec.customSections).length).toBeGreaterThan(5); }
    await shoot("yoga", m.html, YOGA.pages.map((pg) => pg.key));
    // À la demande : le thème Shopify rendu par l'aperçu Liquid du Studio (accueil, boutique, fiche, journal, panier).
    if (out && done.ok) {
      const { snapshotTheme } = await import("@/lib/theme/snapshot");
      const { themeVersion } = await import("@/lib/projects");
      const { withStudioProducts, listProducts } = await import("@/lib/products/catalog");
      const full = withStudioProducts(themeVersion(m.pid, done.versionId)!.spec, m.pid);
      fs.mkdirSync(path.join(out, "shopify"), { recursive: true });
      for (const [name, url] of [["accueil", "/"], ["boutique", "/collections/all"], ["fiche", `/products/${listProducts(m.pid)[0].handle}`], ["journal", "/blogs/journal"], ["panier", "/cart"]] as const) {
        const shots = await snapshotTheme(full, url, { desktopSheets: 0, mobileSheets: 6 }).catch((e) => { fs.writeFileSync(path.join(out, "shopify", `${name}-erreur.txt`), String((e as Error).stack ?? e)); return null; });
        (shots?.mobile ?? []).forEach((data, i) => fs.writeFileSync(path.join(out, "shopify", `${name}-${i}.jpg`), data));
      }
    }
  }, 600_000);
});
