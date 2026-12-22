/**
 * Exemple du fauteuil (thème sur mesure à tenue, 13 novembre 2026) : la marque, le produit, les photos et les textes
 * des écrans faits à la main et envoyés au propriétaire (accueil, fiche produit, page introuvable, contact). Les photos
 * sont celles de la démonstration ALCÔVE (public/theme-assets/alcove), recadrées pour leur emplacement comme le serait
 * une photo créée pour lui. Sert aux tests et à la comparaison en image ; aucun appel réel.
 */
import fs from "node:fs";
import path from "node:path";

export const FAUTEUIL_BRAND = {
  name: "Alcôve", nameStatus: "validated", alternatives: [], tagline: "Une alcôve à soi.", positioning: "Un fauteuil enveloppant pour créer son coin lecture, même dans un logement partagé.", audience: "", personality: ["calme", "soignée"],
  tone: { voice: "Vouvoiement, phrases courtes.", do: [], dont: [] },
  palette: { primary: "#B4532C", secondary: "#E7D6BB", accent: "#5A3A24", light: "#F1E5D1", dark: "#38231A" },
  fonts: { heading: "instrument_serif", body: "karla" }, logo: { concept: "", status: "proposed" },
} as const;
export const FAUTEUIL_TENUE = { titres: "fins", bouton: "pilule", cadre: "niche", fond: "uni", petits: "normal", signe: "la niche du mur" } as const;

const DIR = path.join(process.cwd(), "public", "theme-assets", "alcove");
/** Photo recadrée (fractions de l'image : gauche, haut, droite, bas), ou entière. */
export async function photo(file: string, crop?: [number, number, number, number], dir = DIR): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const src = fs.readFileSync(path.join(dir, file));
  if (!crop) return sharp(src).jpeg({ quality: 92 }).toBuffer();
  const m = await sharp(src).metadata(), W = m.width!, H = m.height!;
  const left = Math.round(crop[0] * W), top = Math.round(crop[1] * H);
  return sharp(src).extract({ left, top, width: Math.min(W - left, Math.round((crop[2] - crop[0]) * W)), height: Math.min(H - top, Math.round((crop[3] - crop[1]) * H)) }).jpeg({ quality: 92 }).toBuffer();
}

/** Photos du produit (catalogue), dans l'ordre de la galerie. */
export const PRODUCT_PHOTOS = ["produit-01.webp", "produit-02.webp", "produit-03.webp", "produit-04.webp", "produit-05.webp"];
/** Photos de scène et de détail, nommées par leur emplacement. */
export const SCENES: Record<string, { file: string; crop?: [number, number, number, number] }> = {
  ouverture: { file: "ambiance-07.webp" },
  "ouverture-b": { file: "ambiance-03.webp" },
  "niche-1": { file: "produit-05.webp" }, "niche-2": { file: "ambiance-09.webp" }, "niche-3": { file: "ambiance-06.webp" },
  "detail-tissu": { file: "produit-05.webp" }, "detail-dossier": { file: "produit-04.webp" }, "detail-pieds": { file: "produit-02.webp", crop: [0.113, 0.391, 0.548, 0.984] },
  emotion: { file: "ambiance-05.webp", crop: [0.1055, 0, 0.9353, 1] },
  "place-fenetre": { file: "ambiance-03.webp", crop: [0, 0.1, 1, 0.9333] }, "place-salon": { file: "ambiance-01.webp", crop: [0.363, 0, 0.813, 1] },
  introuvable: { file: "ambiance-09.webp", crop: [0.122, 0, 0.948, 1] },
  // Pages et sections que les écrans envoyés ne montraient pas : d'autres photos, jamais deux fois la même scène.
  "emotion-accueil": { file: "ambiance-02.webp" }, "place-loft": { file: "ambiance-08.webp" }, "place-jardin": { file: "ambiance-10.webp" }, histoire: { file: "ambiance-04.webp" },
};

export type Instance = { id: string; construction?: string; texts?: [string, string][]; photos?: [string, string][] };
// L'étiquette ne se voit que dans la construction « titre géant » : le rédacteur l'écrit quand même, pour la marque.
const OUVERTURE: [string, string][] = [["Ce que la marque propose", "Fauteuil en tissu terracotta"], ["Le produit ou la prestation en vedette", "Le fauteuil Alcôve"], ["Le titre qui donne envie,<br>en quelques mots.", "Le soir tombe.<br>Vous aussi."], ["Ce que le visiteur vient chercher ici, dit simplement, en une ou deux phrases courtes.", "Une assise profonde, des bras qui entourent, un tissu qu'on a envie de toucher. La journée s'arrête ici."], ["Voir ce qu'on propose", "M'y installer"]];
const DE_PRES: [string, string][] = [["Un premier détail, en quelques mots.", "Un tissu à la texture visible."], ["Un deuxième détail, vu de tout près.", "Un seul arrondi, du dossier aux accoudoirs."], ["Une matière, un geste, une finition.", "Quatre pieds courts en bois brun."]];
const q = (a: [string, string, string, string, string, string]): [string, string][] => [["Avant de choisir.", a[0]], ["La question que tes clients posent le plus ?", a[1]], ["[À compléter : ta réponse]", a[2]], ["Et si je change d'avis ?", a[3]], ["[À compléter : ce qui est prévu]", "[À compléter : retours]"], ["La question qui fait hésiter avant de choisir ?", a[4]], ["[À compléter : ta réponse]", a[5]]];

/** Tout le site de l'exemple : chaque section, sa construction, ses textes [exemple de la bibliothèque, texte de la marque] et ses photos [photo d'exemple, scène]. */
export const SITE: { key: string; label: string; sections: Instance[] }[] = [
  { key: "home", label: "Accueil", sections: [
    { id: "tn-ouverture", construction: "dans-la-photo", texts: OUVERTURE, photos: [["photos/hero.jpg", "ouverture"]] },
    { id: "tn-de-pres", construction: "sans-titre", texts: [["De près.", "Le fauteuil, de près."], ["Un premier détail, en quelques mots.", "Le tissu."], ["Un deuxième détail, vu de tout près.", "Vu du dessus."], ["Une matière, un geste, une finition.", "Le soir."]], photos: [["photos/seches.jpg", "niche-1"], ["photos/jasmin.jpg", "niche-2"], ["photos/infuseur.jpg", "niche-3"]] },
    { id: "tn-produits", texts: [["À découvrir.", "Le fauteuil."]] },
    { id: "tn-atouts", texts: [["Un premier atout vrai", "Un seul arrondi"], ["Ce qu'il change, en une courte phrase.", "Du dossier aux accoudoirs, d'un seul tenant."], ["Un deuxième atout vrai", "Un coussin épais"], ["Un fait que tout le monde peut vérifier.", "Une assise profonde, faite pour rester."], ["Un troisième atout vrai", "Quatre pieds en bois brun"], ["La précision qui rassure.", "Courts et discrets."]] },
    { id: "tn-emotion", texts: [["Une phrase courte<br>qui fait ressentir le moment.", "Votre coin,<br>même à plusieurs."]], photos: [["photos/fenetre.jpg", "emotion-accueil"]] },
    { id: "tn-places", texts: [["Là où il trouve sa place.", "Il se pose partout."], ["Les moments où il fait la différence.", "Deux endroits où nous l'avons photographié."], ["Un premier moment vrai", "Dans un loft"], ["Un deuxième moment vrai", "Au jardin d'hiver"]], photos: [["photos/nl-tasse.jpg", "place-loft"], ["photos/film-affiche.jpg", "place-jardin"]] },
    // Dix sections au moins sur l'accueil et la fiche produit (cahier « ordre et variété », 16 novembre 2026) : les sections suivantes ont été ajoutées aux écrans d'origine.
    { id: "tn-engagements", texts: [["Ce qu'on te doit.", "Ce qu'on vous doit."], ["Un premier engagement, tenu.", "Un fauteuil montré tel qu'il est."], ["Ce qu'il veut dire, en une courte phrase.", "Nos photos sont celles du vrai fauteuil."], ["Un deuxième engagement, tenu aussi.", "Aucune promesse en l'air."], ["Comment chacun peut le vérifier.", "Ce qui n'est pas encore sûr est écrit « à compléter »."], ["Un troisième engagement vrai.", "Un colis bien protégé."], ["Ce que ça change pour toi, concrètement.", "Le tissu arrive propre."]] },
    { id: "tn-citation", texts: [["Une phrase vraie de la marque, celle qu'on retient.", "Un bon fauteuil, c'est celui dont on ne se relève pas tout de suite."]] },
    { id: "tn-questions", texts: q(["Vos questions.", "Est-il fait pour un petit espace ?", "[À compléter : dimensions]", "Puis-je le retourner ?", "Comment est-il livré ?", "[À compléter : livraison]"]) },
    { id: "tn-final", texts: [["La dernière phrase,<br>celle qui décide.", "Une alcôve à soi."], ["Voir ce qu'on propose", "Voir le fauteuil"]] },
  ] },
  { key: "product", label: "Fiche produit", sections: [
    { id: "tn-achat", texts: [["<small>Le genre du produit</small>", "<small>Le fauteuil</small>"], [">Nom du premier produit</h1>", ">Alcôve terracotta</h1>"], ["Ce que c'est, et ce que ça change, en deux phrases qui le font ressentir.", "Un dossier et des accoudoirs d'un seul arrondi, un coussin épais. Votre coin à vous, même quand le canapé est pris."], ["Le format choisi", "Tissu terracotta"], [">Ajouter au panier</a><ul", ">Lui faire une place</a><ul"]], photos: [["photos/sachet.jpg", "produit"]] },
    { id: "tn-description", texts: [["À quel moment il sert, et ce qu'il change.", "Devenir votre coin lecture, dans un logement où le canapé est à tout le monde."], ["Ce qu'il y a dedans", "Ce qu'on voit"], ["Ce qui le compose, dit clairement.", "Un dossier et des accoudoirs d'un seul arrondi autour d'un coussin d'assise épais, un tissu terracotta à la texture visible, quatre pieds courts en bois brun."], ["Comment s'en servir", "Où le mettre"], ["[À compléter : ses gestes, dans l'ordre]", "Dans votre chambre, au pied du lit, ou dans un coin de salon près d'une fenêtre."]] },
    { id: "tn-de-pres", construction: "avec-titre", texts: DE_PRES, photos: [["photos/seches.jpg", "detail-tissu"], ["photos/jasmin.jpg", "detail-dossier"], ["photos/infuseur.jpg", "detail-pieds"]] },
    { id: "tn-emotion", texts: [["Une phrase courte<br>qui fait ressentir le moment.", "Le chapitre de trop<br>se lit ici."]], photos: [["photos/fenetre.jpg", "emotion"]] },
    { id: "tn-places", texts: [["Là où il trouve sa place.", "Où le mettre."], ["Les moments où il fait la différence.", "Nos photos le montrent à chacune de ces places."], ["Un premier moment vrai", "Près d'une fenêtre"], ["Un deuxième moment vrai", "Dans le salon"]], photos: [["photos/nl-tasse.jpg", "place-fenetre"], ["photos/film-affiche.jpg", "place-salon"]] },
    { id: "tn-mesures", construction: "fauteuil", texts: [["<td>Poids</td>", "<td>Hauteur d'assise</td>"]] },
    // Dix sections au moins sur l'accueil et la fiche produit (cahier « ordre et variété », 16 novembre 2026) : les sections suivantes ont été ajoutées aux écrans d'origine.
    { id: "tn-atouts", construction: "numeros", texts: [["Un premier atout vrai", "Il enveloppe"], ["Ce qu'il change, en une courte phrase.", "Le dossier monte jusqu'aux épaules."], ["Un deuxième atout vrai", "Il se nettoie"], ["Un fait que tout le monde peut vérifier.", "Le tissu se brosse, sans produit."], ["Un troisième atout vrai", "Il se déplace"], ["La précision qui rassure.", "Une personne suffit pour le changer de pièce."]] },
    { id: "tn-citation", texts: [["Une phrase vraie de la marque, celle qu'on retient.", "On s'y assoit pour un chapitre. On y reste pour le livre."]] },
    { id: "tn-questions", texts: q(["Avant de choisir.", "Arrive-t-il monté ?", "[À compléter : montage]", "Et s'il ne va pas chez moi ?", "Comment l'entretenir ?", "[À compléter : entretien]"]) },
    { id: "tn-final", texts: [["La dernière phrase,<br>celle qui décide.", "Le canapé est pris ?<br>Tant mieux."], ["Voir ce qu'on propose", "Lui faire une place"]] },
  ] },
  { key: "cart", label: "Panier", sections: [{ id: "tn-panier", texts: [["Ton panier.", "Votre panier."]], photos: [["photos/sachet.jpg", "produit"]] }] },
  { key: "compte", label: "Mon compte", sections: [{ id: "tn-compte", texts: [["Ton compte.", "Votre compte."], ["Retrouve tes commandes et tes adresses.", "Retrouvez vos commandes et vos adresses."], ["Ton e-mail", "Votre e-mail"], ["Ton mot de passe", "Votre mot de passe"]] }] },
  { key: "about", label: "Notre histoire", sections: [{ id: "tn-histoire", texts: [["D'où ça vient.", "D'où vient Alcôve."], // Le nom de la marque est déjà posé par le Studio quand le rédacteur reçoit la section.
    ["L'envie qui a tout fait commencer, en une ou deux phrases vraies.", "Alcôve est né pour les lecteurs qui partagent leur logement : un fauteuil qui devient leur coin à eux."]], photos: [["photos/bureau.jpg", "histoire"]] }] },
  { key: "contact", label: "Contact", sections: [{ id: "tn-contact", texts: [["Écris-nous.", "Écrivez-nous."], ["Une question, une demande en cours : nous lisons tout.", "Une question sur le fauteuil, une commande en cours : nous lisons tout."], ["Ton nom", "Votre nom"], ["Ton e-mail", "Votre e-mail"], ["Ton message", "Votre message"], ["E-mail : [À compléter : e-mail]", "E-mail et téléphone : ceux du projet"]] }] },
  { key: "aide", label: "Aide", sections: [{ id: "tn-questions", texts: q(["Besoin d'aide ?", "Où est ma commande ?", "[À compléter : suivi de commande]", "Comment vous joindre ?", "Quels moyens de paiement ?", "[À compléter : moyens de paiement]"]) }] },
  { key: "legal", label: "Informations légales", sections: [{ id: "tn-legal", texts: [["<h1>Informations légales</h1>", "<h1>Informations légales</h1>"]] }] },
  { key: "404", label: "Page introuvable", sections: [{ id: "tn-404", texts: [["Cette page<br>n'est plus là.", "Cette page<br>s'est assoupie."], ["Elle a été retirée, ou son adresse a changé. Tout le reste t'attend.", "Elle n'existe plus, ou son adresse a changé. Le fauteuil, lui, vous attend toujours."], ["Retour à l'accueil", "Revenir à l'accueil"], [">Boutique<", ">Voir le fauteuil<"], [">Contact<", ">Nous écrire<"]], photos: [["photos/bol.jpg", "introuvable"]] }] },
];
// En-tête, pied de page et page légale : le rédacteur garde leurs mots (le Studio pose lui-même le nom de la marque).
export const HEADER: Instance = { id: "tn-entete", construction: "centre", texts: [[">Accueil<", ">Accueil<"]] };
export const FOOTER: Instance = { id: "tn-pied", texts: [[">Livraison<", ">Livraison<"]] };
