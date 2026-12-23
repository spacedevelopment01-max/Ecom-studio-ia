/**
 * LES PLANS DE SITE DES DEUX CLIENTS DU PARCOURS ENTIER (une cliente qui fabrique un fauteuil, un plombier), tels qu'un concepteur les
 * rendrait : chaque fait écrit ici est un fait donné par le client dans l'essai. Inventés pour les essais, jamais envoyés à une IA.
 */
import type { PlanPage, SectionDuPlan } from "@/lib/syna-agent/dessin/methode";
import { S } from "./site-dessine-atelier";

const FAUTEUIL = "Alcôve terracotta";
export const PLAN_FAUTEUIL: PlanPage = {
  idee: "Le calme du soir, quand on se pose enfin.",
  sections: [
    S("L'ouverture", "ouverture en grande photo pleine, le titre en bas à gauche", "photo", ["Le soir, quand on se pose enfin.", "Un fauteuil en tissu terracotta dont les bords remontent autour de toi.", "Voir le fauteuil"], { photo: "Le fauteuil près d'une fenêtre, une lampe basse allumée, la nuit tombe dehors.", produit: FAUTEUIL, format: "paysage" }),
    S("Un coin à soi", "grand texte centré, sans photo", "doux", ["Un coin à toi, même en appartement.", "Le canapé est pris ? Ta place t'attend."]),
    S("Le fauteuil", "photo haute à gauche, texte à droite", "clair", ["Un seul modèle, à 690 €.", "Celui qu'on a voulu garder.", "Choisir ce fauteuil"], { photo: "Le fauteuil de trois quarts contre un mur à la chaux, lumière du matin.", produit: FAUTEUIL, format: "portrait" }),
    S("Le tissu", "photo large, une phrase courte dessous", "clair", ["Le tissu, de tout près."], { photo: "Gros plan d'un tissu terracotta épais, lumière de côté.", format: "paysage" }),
    S("Le geste", "texte à gauche, photo carrée à droite", "clair", ["Tu t'assois, et les bords remontent.", "Il ne reste qu'à ouvrir ton livre."], { photo: "Un livre ouvert et une tasse sur un guéridon, un plaid clair à côté.", format: "carre" }),
    S("Qui le fait", "grand texte centré, sans photo", "sombre", ["Fabriqué par une seule personne.", "Claire le fait elle-même, à Roubaix.", "Lire son histoire"]),
    S("Avant de commander", "questions en volets, une colonne étroite", "doux", ["Avant de commander", "Quand arrive-t-il ?", "Il est livré à domicile en 3 semaines, pour 49 €.", "Et si je change d'avis ?", "Tu as 14 jours pour le rendre."]),
    S("Ce soir", "photo pleine assombrie, texte centré", "photo", ["Et si ta place était libre, ce soir ?", "Voir le fauteuil"], { photo: "Un salon sombre, une seule lampe allumée, un tapis épais.", format: "paysage" }),
  ],
  morceaux: [[1, 2, 3], [4, 5], [6, 7, 8]], entete: "logo-centre", pied: "grand-nom", allure: { titres: "fins", bouton: "pilule", cadre: "droit" }, google: { titre: "Fauteuil enveloppant en tissu terracotta, fait à Roubaix", description: "Un fauteuil enveloppant en tissu terracotta, fabriqué à Roubaix par une seule personne, pour avoir un coin à soi." },
};
export const PAGES_FAUTEUIL: Record<string, SectionDuPlan[]> = {
  product: [
    S("De près", "photo haute à gauche, texte à droite", "clair", ["Il t'entoure sans te serrer.", "Les bords montent juste ce qu'il faut."], { photo: "Le fauteuil vu de côté, un accoudoir au premier plan.", produit: FAUTEUIL, format: "portrait", propre: true }),
    S("Sa couleur", "grand texte centré, sans photo", "couleur de la marque", ["Terracotta, comme un mur au soleil.", "Une couleur qui réchauffe la pièce."], { propre: true }),
    S("Dans la pièce", "photo large, une phrase courte dessous", "clair", ["Il lui faut une fenêtre et un peu de silence."], { photo: "Un angle de salon vide, un parquet clair, une fenêtre haute.", format: "paysage", propre: true }),
    S("La fabrication", "texte à gauche, photo carrée à droite", "doux", ["Le tissu d'abord, la forme ensuite.", "La même personne le coupe, le coud et le monte."], { photo: "Des ciseaux de tapissier et un rouleau de tissu sur un établi.", format: "carre", propre: false }),
    S("La livraison", "questions en volets, une colonne étroite", "clair", ["Chez toi, sans surprise", "Comment est-il livré ?", "À domicile, en 3 semaines, pour 49 €.", "Je peux le rendre ?", "Oui, pendant 14 jours."], { propre: false }),
    S("Une question ?", "bandeau de texte centré avec un bouton", "sombre", ["Un doute sur la place qu'il prend ?", "Nous écrire"], { propre: false }),
  ],
  about: [S("Claire", "photo haute à gauche, texte à droite", "clair", ["Claire fabrique un fauteuil. Un seul.", "Elle voulait un endroit pour lire, elle ne l'a pas trouvé."], { photo: "Un tablier de toile accroché près d'une fenêtre d'atelier.", format: "portrait" }), S("Pourquoi un seul", "grand texte centré, sans photo", "sombre", ["Un modèle, mais le bon.", "On préfère bien faire une chose."]), S("Roubaix", "photo large, une phrase courte dessous", "clair", ["Tout se passe rue des Tisserands."], { photo: "Une rue de briques au petit matin, des volets clairs.", format: "paysage" }), S("La suite", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Le mieux, c'est encore de le voir.", "Voir le fauteuil"])],
  contact: [S("Écrire", "titre et coordonnées à gauche, formulaire à droite", "clair", ["Une question sur le fauteuil ?", "C'est Claire qui te répond.", "Ton nom", "Ton e-mail", "Ton message", "Envoyer"]), S("L'atelier", "photo large, une phrase courte dessous", "doux", ["Un mot suffit pour commencer."], { photo: "Une boîte aux lettres en métal sur un mur de briques.", format: "paysage" })],
  aide: [S("Les questions", "questions en volets, une colonne étroite", "clair", ["Les questions qui reviennent", "Où est-il fabriqué ?", "À Roubaix, par Claire.", "Qui paie le retour ?", "Le retour est à ta charge."]), S("Pas trouvé ?", "bandeau de texte centré avec un bouton", "doux", ["Ta réponse n'est pas là ?", "Nous écrire"])],
};

export const PLAN_PLOMBIER: PlanPage = {
  idee: "Le prix est dit avant de commencer.",
  sections: [
    S("L'ouverture", "ouverture en grande photo pleine, le titre en bas à gauche", "photo", ["Une fuite ? Le prix est dit avant de commencer.", "Réparation de fuites et salles de bain, autour de Lyon.", "Demander un devis"], { photo: "Un robinet en laiton dans la lumière du matin, des gouttes sur la pierre.", format: "paysage" }),
    S("Les prestations", "liste des prestations en lignes, prix à droite", "clair", ["Ce que je fais", "Deux métiers, et rien d'autre."], { vit: "prestations" }),
    S("Comment ça se passe", "photo haute à gauche, texte à droite", "doux", ["Vous appelez, je vous dis combien.", "Ensuite seulement, je prends la route."], { photo: "Une caisse à outils ouverte sur un carrelage clair.", format: "portrait" }),
    S("Assuré", "grand texte centré, sans photo", "couleur de la marque", ["Assurance décennale MAAF, contrat 0000.", "Ce que je pose est couvert."]),
    S("La salle de bain", "photo large, une phrase courte dessous", "clair", ["Une salle de bain refaite, du plan à la dernière finition."], { photo: "Une salle de bain claire, un lavabo de pierre, une serviette pliée.", format: "paysage" }),
    S("Où je me déplace", "grand titre et villes en ligne", "clair", ["Je viens chez vous"], { vit: "villes" }),
    S("Avant d'appeler", "questions en volets, une colonne étroite", "doux", ["Avant d'appeler", "Combien coûte une fuite ?", "Le déplacement et la première heure sont à 90 €.", "Et une salle de bain ?", "Elle se chiffre après une visite."]),
    S("Appeler", "photo pleine assombrie, texte centré", "photo", ["De l'eau par terre ?", "Demander un devis"], { photo: "Des tuyaux de cuivre neufs rangés contre un mur, lumière rasante.", format: "paysage" }),
  ],
  morceaux: [[1, 2, 3], [4, 5], [6, 7, 8]], entete: "services", pied: "services", allure: { titres: "gras", bouton: "droit", cadre: "droit" }, google: { titre: "Plombier autour de Lyon : fuites et salles de bain", description: "Réparation de fuites et rénovation de salles de bain autour de Lyon, avec un prix dit avant de commencer." },
};
export const PAGES_PLOMBIER: Record<string, SectionDuPlan[]> = {
  prestations: [S("Ce que je fais", "grand titre à gauche, une phrase à droite", "doux", ["Deux prestations, expliquées.", "Vous savez ce que vous payez."]), S("Les prix", "liste des prestations en lignes, prix à droite", "clair", ["Les prix"], { vit: "prestations" }), S("La fuite", "photo haute à gauche, texte à droite", "clair", ["Trouver la fuite, puis la réparer.", "Dans cet ordre, le jour même."], { photo: "Un joint neuf et une clé posés sur un chiffon propre.", format: "portrait" }), S("La salle de bain, étape par étape", "grand texte centré, sans photo", "sombre", ["Un plan, un devis, puis les travaux.", "Rien ne commence sans votre accord."]), S("Les matières", "texte à gauche, photo carrée à droite", "clair", ["Du laiton, du cuivre, de la pierre.", "Des pièces qui se réparent."], { photo: "Des raccords en laiton alignés sur un établi.", format: "carre" }), S("On en parle ?", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Un doute avant d'appeler ?", "Demander un devis"])],
  devis: [S("Demander un devis", "grand titre à gauche, une phrase à droite", "doux", ["Dites-moi ce qui se passe.", "Je vous réponds avec un prix."])],
  about: [S("Marc", "photo haute à gauche, texte à droite", "clair", ["Marc Delaunay, plombier à Lyon.", "Il répare, il pose, et il explique."], { photo: "Une veste de travail accrochée près d'une porte.", format: "portrait" }), S("Sa règle", "grand texte centré, sans photo", "sombre", ["Pas de surprise sur la facture.", "Le prix est dit, puis il est tenu."]), S("Le métier", "photo large, une phrase courte dessous", "clair", ["Un travail propre, qu'on ne remarque plus."], { photo: "Un sol propre après un chantier, un seau retourné.", format: "paysage" }), S("La suite", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Une fuite, un projet ?", "Demander un devis"])],
  contact: [S("Appeler", "titre et coordonnées à gauche, formulaire à droite", "clair", ["Le plus rapide, c'est d'appeler.", "Sinon, laissez-moi un mot.", "Votre nom", "Votre e-mail", "Votre message", "Envoyer"]), S("Quand", "grand titre à gauche, une phrase à droite", "doux", ["Du lundi au vendredi.", "De 8 h à 18 h."])],
  aide: [S("Les questions", "questions en volets, une colonne étroite", "clair", ["Ce qu'on me demande souvent", "Vous venez jusqu'où ?", "À Lyon et dans ses environs.", "Vous êtes assuré ?", "Oui, assurance décennale MAAF, contrat 0000."]), S("Pas trouvé ?", "bandeau de texte centré avec un bouton", "doux", ["Votre question n'est pas là ?", "Demander un devis"])],
};

/** Ce qu'ils ajoutent à leur site une fois construit : une page, ou une partie d'une page qui existe (la demande du Studio dit laquelle). */
const page = (o: object) => ({ sous: null, apres: null, google: null, ...o });
export const ajoutPlombier = (prompt: string) => (/À PENSER : UNE PAGE DE PLUS/.test(prompt) ? page({
  compris: "J'ajoute une page sur la recherche de fuite : comment je la trouve, combien ça coûte, et comment me joindre.", nom: "Recherche de fuite", idee: "Une fuite se trouve avant de se réparer.", sous: "prestations",
  sections: [
    S("Une fuite se cherche", "ouverture en grande photo pleine, le titre en bas à gauche", "photo", ["Une fuite, ça se cherche.", "L'eau sort rarement là où le tuyau est percé.", "Demander un devis"], { photo: "Un tuyau de cuivre dégagé dans un mur, une lampe de travail posée à côté.", format: "paysage" }),
    S("Comment je la trouve", "photo haute à gauche, texte à droite", "clair", ["Je coupe l'eau, puis je remonte jusqu'à elle.", "Je vous montre l'endroit avant d'ouvrir quoi que ce soit."], { photo: "Une clé et un joint neuf posés sur un chiffon propre.", format: "portrait" }),
    S("Le prix", "grand texte centré, sans photo", "couleur de la marque", ["90 €, déplacement compris.", "C'est le prix du déplacement et de la première heure."]),
    S("Avant d'appeler", "questions en volets, une colonne étroite", "doux", ["Avant d'appeler", "Que faire en attendant ?", "Fermez l'arrivée d'eau, puis ouvrez un robinet en bas.", "Vous venez jusqu'où ?", "À Lyon et dans ses environs."]),
    S("Appeler", "bandeau de texte centré avec un bouton", "sombre", ["De l'eau là où il n'en faut pas ?", "Demander un devis"]),
  ],
  google: { titre: "Recherche de fuite à Lyon, un prix dit avant de commencer", description: "Une fuite se cherche avant de se réparer. Déplacement et première heure à 90 €, à Lyon et dans ses environs, avec un prix dit avant." },
}) : page({
  compris: "J'ajoute une partie sur la façon dont se passe un chantier, juste avant les questions.", nom: "Un chantier avec moi", idee: "Savoir à quoi s'attendre.", apres: 6,
  sections: [S("Un chantier avec moi", "texte à gauche, photo carrée à droite", "doux", ["Vous savez toujours où on en est.", "Un plan, un devis, puis les travaux. Rien ne commence sans votre accord.", "Demander un devis"], { photo: "Un plan de salle de bain déroulé sur un carrelage clair, un mètre posé dessus.", format: "carre" })],
}));
export const ajoutFauteuil = (prompt: string) => (/À PENSER : UNE PAGE DE PLUS/.test(prompt) ? page({
  compris: "J'ajoute une page sur la livraison : quand il arrive, comment, et ce qui se passe s'il ne te va pas.", nom: "La livraison", idee: "Il arrive chez toi, sans surprise.",
  sections: [
    S("Jusque chez toi", "grand titre à gauche, une phrase à droite", "doux", ["Il arrive jusque chez toi.", "À domicile, en 3 semaines, pour 49 €."]),
    S("Le voyage", "photo haute à gauche, texte à droite", "clair", ["Il voyage entier.", "Tu n'as rien à monter, juste une place à lui faire."], { photo: "Une entrée claire, un tapis roulé contre le mur, la porte ouverte.", format: "portrait" }),
    S("Et s'il ne va pas", "questions en volets, une colonne étroite", "doux", ["Et s'il ne te va pas ?", "Je peux le rendre ?", "Oui, pendant 14 jours."]),
    S("Le choisir", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Tu lui as trouvé une place ?", "Voir le fauteuil"]),
  ],
  google: { titre: "Livraison du fauteuil Alcôve : à domicile, en 3 semaines", description: "Ton fauteuil arrive entier, à domicile, en 3 semaines, pour 49 €. Et tu as 14 jours pour le rendre s'il ne te va pas." },
}) : page({
  compris: "J'ajoute une partie sur la livraison, là où on se la demande.", nom: "La livraison", idee: "Savoir quand il arrive.", apres: 5,
  sections: [S("La livraison", "texte à gauche, photo carrée à droite", "doux", ["Trois semaines, et il est à toi.", "Livré à domicile, pour 49 €."], { photo: "Une entrée claire, une couverture pliée sur un banc, la porte ouverte.", format: "carre" })],
}));
