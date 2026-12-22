/**
 * Exemple du sac de voyage (thème sur mesure à tenue, 13 novembre 2026) : une marque brute, faite pour servir. Les mêmes
 * sections que le fauteuil, d'autres constructions et une autre tenue : le site n'a rien de commun à l'œil. Photos de la
 * démonstration TRAVERSE (public/theme-assets/traverse), recadrées pour leur emplacement. Aucun chiffre ni promesse
 * inventés : ce que le dossier ne donne pas reste « [À compléter] ». Aucun appel réel.
 */
import path from "node:path";
import type { Instance } from "./tenue-fauteuil-fixtures";

export const SAC_DIR = path.join(process.cwd(), "public", "theme-assets", "traverse");
export const SAC_BRAND = {
  name: "Traverse", nameStatus: "validated", alternatives: [], tagline: "", positioning: "Un sac de voyage modulable, pour partir sans rien porter à la main.", audience: "", personality: ["franche", "utile"],
  tone: { voice: "Tutoiement, phrases très courtes.", do: [], dont: [] },
  palette: { primary: "#4B5230", secondary: "#D9D1BC", accent: "#4B5230", light: "#E8E1CF", dark: "#14140F" },
  fonts: { heading: "archivo_black", body: "archivo" }, logo: { concept: "", status: "proposed" },
} as const;
export const SAC_TENUE = { titres: "gras", bouton: "etiquette", cadre: "droit", fond: "toile", petits: "machine", signe: "l'étiquette cousue et la sangle" } as const;
export const SAC_PRODUCT = "Sac de voyage Traverse kaki";
/** Photos du produit (catalogue), dans l'ordre de la galerie. */
export const SAC_PRODUCT_PHOTOS = ["produit-01.webp", "produit-02.webp", "produit-03.webp"];
/** Photos de scène et de détail, nommées par leur emplacement ; jamais deux fois la même. */
export const SAC_SCENES: Record<string, { file: string; crop?: [number, number, number, number] }> = {
  ouverture: { file: "ambiance-01.webp", crop: [0.1556, 0, 0.8621, 1] },
  sangle: { file: "detail-boucle.webp", crop: [0.0227, 0.4045, 0.9091, 0.6136] },
  "detail-poche": { file: "detail-poche.webp" }, "detail-poignee": { file: "detail-poignee.webp" }, "detail-cote": { file: "produit-04.webp" },
  "emotion-accueil": { file: "hero-gare.webp" }, emotion: { file: "paysage.webp" },
  "place-train": { file: "train.webp" }, "place-lac": { file: "lac.webp" },
  histoire: { file: "ambiance-07.webp" }, introuvable: { file: "ambiance-10.webp" },
};

const q = (a: [string, string, string, string, string, string]): [string, string][] => [["Avant de choisir.", a[0]], ["La question que tes clients posent le plus ?", a[1]], ["[À compléter : ta réponse]", a[2]], ["Et si je change d'avis ?", a[3]], ["La question qui fait hésiter avant de choisir ?", a[4]], ["[À compléter : ta réponse]", a[5]]];

/** Tout le site de l'exemple : chaque section, sa construction, ses textes [exemple de la bibliothèque, texte de la marque] et ses photos [photo d'exemple, scène]. */
export const SAC_SITE: { key: string; label: string; sections: Instance[] }[] = [
  { key: "home", label: "Accueil", sections: [
    { id: "tn-ouverture", construction: "titre-geant", texts: [["Ce que la marque propose", "Sac de voyage modulable"], ["Le produit ou la prestation en vedette", "Le sac Traverse"], ["Le titre qui donne envie,<br>en quelques mots.", "Tout tient.<br>Tu pars."], ["Ce que le visiteur vient chercher ici, dit simplement, en une ou deux phrases courtes.", "Une poche pour chaque chose, des sangles qui serrent le tout, plus rien à porter à la main. Vendredi soir, tu n'as qu'à fermer la porte."], ["Voir ce qu'on propose", "Partir léger"]], photos: [["photos/hero.jpg", "ouverture"]] },
    { id: "tn-bande", construction: "encadree", photos: [["photos/infusion.jpg", "sangle"]] }, // encadrée : jamais deux photos pleine largeur sur l'accueil (18 novembre 2026)
    { id: "tn-de-pres", construction: "avec-titre", texts: [["De près.", "Regarde de près."], ["Un premier détail, en quelques mots.", "L'étiquette cousue, la poche devant."], ["Un deuxième détail, vu de tout près.", "Une poignée, deux curseurs."], ["Une matière, un geste, une finition.", "Des sangles sur les côtés."]], photos: [["photos/seches.jpg", "detail-poche"], ["photos/jasmin.jpg", "detail-poignee"], ["photos/infuseur.jpg", "detail-cote"]] },
    { id: "tn-produits", texts: [["À découvrir.", "Le sac."]] },
    { id: "tn-atouts", texts: [["Un premier atout vrai", "Une poche devant"], ["Ce qu'il change, en une courte phrase.", "Ce que tu sors dix fois reste sous la main."], ["Un deuxième atout vrai", "Des sangles sur les côtés"], ["Un fait que tout le monde peut vérifier.", "Tu serres, plus rien ne bouge."], ["Un troisième atout vrai", "Deux bretelles"], ["La précision qui rassure.", "Tes mains restent libres."]] },
    { id: "tn-emotion", texts: [["Une phrase courte<br>qui fait ressentir le moment.", "Le quai, le lac.<br>Rien dans les mains."]], photos: [["photos/fenetre.jpg", "emotion-accueil"]] },
    // Dix sections au moins sur l'accueil et la fiche produit (cahier « ordre et variété », 16 novembre 2026) : les sections suivantes ont été ajoutées aux écrans d'origine.
    { id: "tn-garanties", texts: [["Sans mauvaise surprise.", "Sans mauvaise surprise."]] },
    { id: "tn-pour-qui", texts: [["Soyons francs.", "Soyons francs."], ["Une situation où ce choix tombe juste.", "Tu pars deux ou trois jours, pas trois semaines."], ["Une habitude ou un goût de ton client.", "Tu veux garder les mains libres."], ["Ce qu'il attend vraiment, avec ses mots.", "Tu prends le train plus souvent que l'avion."], ["Un besoin auquel ce choix ne répond pas.", "Tu cherches une valise à roulettes."], ["Un goût auquel il ne convient pas.", "Tu emportes un costume sans le plier."]] },
    { id: "tn-questions", texts: q(["Tes questions.", "Passe-t-il en cabine ?", "[À compléter : dimensions]", "Puis-je le renvoyer ?", "Comment le nettoyer ?", "[À compléter : entretien]"]) },
    { id: "tn-final", texts: [["La dernière phrase,<br>celle qui décide.", "Ferme la porte.<br>Le reste suit."], ["Voir ce qu'on propose", "Partir léger"]] },
  ] },
  { key: "product", label: "Fiche produit", sections: [
    { id: "tn-achat", texts: [["<small>Le genre du produit</small>", "<small>Le sac</small>"], [">Nom du premier produit</h1>", ">Traverse kaki</h1>"], ["Ce que c'est, et ce que ça change, en deux phrases qui le font ressentir.", "Une grande poche, une poche devant, des sangles qui serrent le tout. Tu le fermes, tu pars."], ["Le format choisi", "Toile kaki"], [">Ajouter au panier</a><ul", ">Le prendre</a><ul"]], photos: [["photos/sachet.jpg", "produit"]] },
    { id: "tn-description", texts: [["À quel moment il sert, et ce qu'il change.", "Porter tout ton week-end sur le dos, sans rien à la main."], ["Ce qu'il y a dedans", "Ce qu'on voit"], ["Ce qui le compose, dit clairement.", "Une toile kaki, une étiquette cousue, une poche devant, des sangles noires à boucle sur les côtés, deux bretelles."], ["Comment s'en servir", "Comment le remplir"], ["[À compléter : ses gestes, dans l'ordre]", "[À compléter : volume et rangement des poches]"]] },
    { id: "tn-places", texts: [["Là où il trouve sa place.", "Où il te suit."], ["Les moments où il fait la différence.", "Nos photos le montrent à chacune de ces places."], ["Un premier moment vrai", "Dans le train"], ["Un deuxième moment vrai", "Au bord du lac"]], photos: [["photos/nl-tasse.jpg", "place-train"], ["photos/film-affiche.jpg", "place-lac"]] },
    { id: "tn-emotion", texts: [["Une phrase courte<br>qui fait ressentir le moment.", "Tout est dedans.<br>Tu regardes dehors."]], photos: [["photos/fenetre.jpg", "emotion"]] },
    { id: "tn-mesures", construction: "sac", texts: [["<td>Poids</td>", "<td>Poids à vide</td>"]] },
    // Dix sections au moins sur l'accueil et la fiche produit (cahier « ordre et variété », 16 novembre 2026) : les sections suivantes ont été ajoutées aux écrans d'origine.
    { id: "tn-atouts", construction: "numeros", texts: [["Un premier atout vrai", "Il s'ouvre en grand"], ["Ce qu'il change, en une courte phrase.", "Tout se voit d'un seul coup d'œil."], ["Un deuxième atout vrai", "Il se porte de deux façons"], ["Un fait que tout le monde peut vérifier.", "Sur le dos ou à la main."], ["Un troisième atout vrai", "Il se range à plat"], ["La précision qui rassure.", "Vide, il tient sous un lit."]] },
    { id: "tn-citation", texts: [["Une phrase vraie de la marque, celle qu'on retient.", "Tout ce qu'on emporte tient dans une seule fermeture."]] },
    { id: "tn-engagements", texts: [["Ce qu'on te doit.", "Ce qu'on te doit."], ["Un premier engagement, tenu.", "Un sac montré tel qu'il est."], ["Ce qu'il veut dire, en une courte phrase.", "Nos photos sont celles du vrai sac."], ["Un deuxième engagement, tenu aussi.", "Aucune promesse en l'air."], ["Comment chacun peut le vérifier.", "Ce qui n'est pas encore sûr est écrit « à compléter »."], ["Un troisième engagement vrai.", "Un colis bien fermé."], ["Ce que ça change pour toi, concrètement.", "La toile arrive propre."]] },
    { id: "tn-questions", texts: q(["Avant de le prendre.", "Combien de jours tient-il ?", "[À compléter : volume]", "Et s'il ne me convient pas ?", "Résiste-t-il à la pluie ?", "[À compléter : matière et traitement]"]) },
    { id: "tn-final", texts: [["La dernière phrase,<br>celle qui décide.", "Le train part.<br>Toi aussi."], ["Voir ce qu'on propose", "Le prendre"]] },
  ] },
  { key: "cart", label: "Panier", sections: [{ id: "tn-panier", texts: [["Ton panier.", "Ton panier."]], photos: [["photos/sachet.jpg", "produit"]] }] },
  { key: "compte", label: "Mon compte", sections: [{ id: "tn-compte", texts: [["Ton compte.", "Ton compte."]] }] },
  { key: "about", label: "Notre histoire", sections: [{ id: "tn-histoire", texts: [["D'où ça vient.", "D'où vient Traverse."], // Le nom de la marque est déjà posé par le Studio quand le rédacteur reçoit la section.
    ["L'envie qui a tout fait commencer, en une ou deux phrases vraies.", "Traverse est né d'un constat simple : on part mieux quand tout tient dans un seul sac."]], photos: [["photos/bureau.jpg", "histoire"]] }] },
  { key: "contact", label: "Contact", sections: [{ id: "tn-contact", texts: [["Une question, une demande en cours : nous lisons tout.", "Une question sur le sac, une commande en cours : nous lisons tout."]] }] },
  { key: "aide", label: "Aide", sections: [{ id: "tn-questions", texts: q(["Besoin d'aide ?", "Où est ma commande ?", "[À compléter : suivi de commande]", "Comment vous joindre ?", "Quels moyens de paiement ?", "[À compléter : moyens de paiement]"]) }] },
  { key: "legal", label: "Informations légales", sections: [{ id: "tn-legal", texts: [["<h1>Informations légales</h1>", "<h1>Informations légales</h1>"]] }] },
  { key: "404", label: "Page introuvable", sections: [{ id: "tn-404", texts: [["Cette page<br>n'est plus là.", "Cette page<br>a raté son train."], ["Elle a été retirée, ou son adresse a changé. Tout le reste t'attend.", "Elle n'existe plus, ou son adresse a changé. Le sac, lui, t'attend toujours."], ["Retour à l'accueil", "Revenir à l'accueil"], [">Boutique<", ">Voir le sac<"], [">Contact<", ">Nous écrire<"]], photos: [["photos/bol.jpg", "introuvable"]] }] },
];
export const SAC_HEADER: Instance = { id: "tn-entete", construction: "sangle", texts: [[">Accueil<", ">Accueil<"]] };
export const SAC_FOOTER: Instance = { id: "tn-pied", texts: [[">Livraison<", ">Livraison<"]] };
