/**
 * Domaine « la boutique et le site » : un site sur mesure complet, monté avec les sections de SINA et les photos du projet,
 * pour une boutique (Braise) et pour un métier de services (Bécane), des articles de blog, et des demandes reçues.
 * Aucune IA : les textes sont écrits ici, comme un rédacteur les rendrait. Relançable.
 */
import type { Contexte } from "../studio.mts";

type Piece = { id: string; c?: string; textes?: [string, string][]; photos?: string[] };
type Site = { business: "products" | "services"; tenue: Record<string, string>; entete: Piece; pied: Piece; extras?: Piece[]; pages: { key: string; label: string; pieces: Piece[] }[] };

const LEGAL: [string, string][] = [
  ["[À compléter : politique de confidentialité]", "Vos données servent à répondre à vos messages et à préparer vos commandes. Elles ne sont jamais vendues."],
  ["[À compléter : cookies utilisés]", "Seuls les cookies nécessaires au panier et à la connexion sont posés."],
];

const CAFE: Site = {
  business: "products",
  tenue: { titres: "gras", bouton: "droit", cadre: "droit", fond: "uni", petits: "normal", signe: "la flamme sous la cafetière" },
  entete: { id: "tn-entete-liens", c: "classique" },
  pied: { id: "tn-pied-complet", c: "colonnes", textes: [
    ["Des thés en feuilles entières, pour les pauses qui comptent.", "Du café torréfié à la commande, pour les matins qui comptent."], ["Ton e-mail", "Votre e-mail"], ["Tous les mélanges", "Tous les cafés"],
    ["Paiement : [À compléter : moyens de paiement acceptés]", "Paiement par carte bancaire"],
  ] },
  extras: [{ id: "tn-annonce", c: "centre", textes: [["[À compléter : message du moment]", "Livraison offerte dès 45 € d'achat"]] }],
  pages: [
    { key: "home", label: "Accueil", pieces: [
      { id: "tn-ouverture", c: "dans-la-photo", photos: ["planche-A-hero.png"], textes: [
        ["Thés et infusions bio", "Café torréfié à la commande"], ["Le thé vert au jasmin", "Le café en grains de Braise"], ["Pose ton écran.", "La cuisine"], ["Respire.", "sent déjà bon."],
        ["Quelques minutes, une tasse chaude, plus rien d'autre. Le reste de la journée attendra.", "Vous ouvrez le sachet, et la pièce change d'odeur. Le café a quelques jours, pas quelques mois."], ["Choisir mon mélange", "Choisir mon café"],
      ] },
      { id: "tn-produits", c: "grille", textes: [["Les mélanges.", "Les cafés du moment."]] },
      { id: "tn-atouts", c: "lignes", textes: [["Tout est bio", "Torréfié à la commande"], ["Du thé, des fleurs, rien d'autre.", "Jamais de stock qui attend."], ["Assemblé à la main", "Par petites quantités"], ["Par petites quantités, à la commande.", "Une cuisson surveillée, du début à la fin."], ["En vrac", "En grains ou moulu"], ["Dans un sachet qui se referme.", "Pour la cafetière que vous avez."]] },
      { id: "tn-texte-photo", c: "photo-gauche", photos: ["planche-C-hero.png"], textes: [
        ["Des feuilles entières.", "Sept heures du matin."], ["Rien de broyé.", "L'italienne chante."],
        ["Ouvre le sachet : tu vois des feuilles, pas de la poussière. Dans l'eau chaude, elles se déplient lentement. Regarde-les faire, la pause a déjà commencé.", "Le gaz s'allume, l'eau monte, et la maison se réveille à l'odeur. C'est pour ce moment-là que nous torréfions : un café rond, franc, qui se boit encore brûlant."],
      ] },
      { id: "tn-guide-choix", c: "volets", photos: ["planche-B-hero.png", "planche-A-hero.png", "planche-A-object.png"], textes: [
        ["À chaque envie, le sien", "À chaque matin, le sien"], ["Lequel est fait", "Lequel est fait"], ["pour toi&nbsp;?", "pour vous&nbsp;?"], ["Pars de ce qui compte le plus pour toi.", "Partez de la tasse que vous aimez."],
        ["Je veux le plus simple", "Je le veux léger"], ["Pourquoi celui-ci répond à cette envie, en une phrase.", "Agrumes et fleurs, pour les méthodes douces."], ["Nom du premier produit", "Torréfaction claire"], ["[À compléter : prix]", "14,50 €"],
        ["Je veux le plus complet", "Je le veux corsé"], ["Pourquoi celui-ci répond à cette envie, en une phrase.", "Cacao et noisette grillée, pour l'espresso et l'italienne."], ["Nom du deuxième produit", "Torréfaction foncée"], ["[À compléter : prix]", "13,50 €"],
        ["Je veux l'offrir", "Je veux l'offrir"], ["Pourquoi celui-ci répond à cette envie, en une phrase.", "Trois sachets, du plus clair au plus foncé."], ["Nom du troisième produit", "Coffret découverte"], ["[À compléter : prix]", "36 €"],
      ] },
      { id: "tn-comment", c: "lignes", textes: [["Trois gestes, une tasse.", "Trois gestes, un bon café."], ["Choisis ton mélange", "Choisissez votre café"], ["Selon l'heure, selon l'humeur.", "Clair pour les matins longs, foncé pour les matins pressés."], ["Verse l'eau chaude", "Dites votre cafetière"], ["[À compléter : température et durée]", "En grains, ou moulu juste ce qu'il faut."], ["Pose ton écran", "Ouvrez le sachet"], ["Le reste attendra que la tasse soit vide.", "Le reste attendra que la tasse soit vide."], ["Choisir mon mélange", "Choisir mon café"]] },
      { id: "tn-emotion", c: "phrase-sur-photo", photos: ["planche-B-hero.png"], textes: [["La journée s'arrête", "La journée commence"], ["à la première gorgée.", "à la première gorgée."]] },
      { id: "tn-engagements", c: "liste", textes: [["Ce qu'on te doit.", "Ce que nous vous devons."], ["Du thé, des fleurs, rien d'autre.", "Du café, rien d'autre."], ["La liste tient sur une ligne.", "Aucun mélange caché, aucun arôme."], ["Aucun arôme ajouté.", "La date sur chaque sachet."], ["Ce que tu sens vient de la feuille.", "Vous savez quand il a été torréfié."], ["Un sachet qui se referme.", "Un sachet qui se referme."], ["Le parfum reste dedans.", "Le parfum reste dedans."], ["[À compléter : qui répond]", "C'est la personne qui torréfie qui vous écrit."]] },
      { id: "tn-questions", c: "filets", textes: [["Avant de choisir.", "Avant de choisir."], ["Combien de tasses dans un sachet ?", "En grains ou moulu ?"], ["[À compléter : nombre de tasses]", "En grains si vous avez un moulin : le parfum tient plus longtemps. Sinon, dites-nous votre cafetière, nous moulons pour elle."], ["Et s'il ne me plaît pas ?", "Et s'il ne me plaît pas ?"], ["[À compléter : retours]", "Écrivez-nous : nous cherchons ensemble celui qui vous ira mieux."], ["À l'abri de la lumière, dans son sachet refermé.", "À l'abri de la lumière, dans son sachet refermé. Pas au réfrigérateur."]] },
      { id: "tn-infolettre", c: "bande", textes: [["Un mélange de saison, une recette, une histoire de feuilles. Rien d'autre.", "Un café qui arrive, une façon de le préparer. Rien d'autre."], ["Ton e-mail", "Votre e-mail"], ["Tu te désinscris quand tu veux.", "Vous vous désinscrivez quand vous voulez."]] },
    ] },
    { key: "shop", label: "Les cafés", pieces: [
      { id: "tn-catalogue", c: "grille", textes: [["Tous les mélanges.", "Tous les cafés."], ["Thés, rooibos, infusions : choisis selon le moment.", "Clair, foncé ou en coffret : choisissez selon vos matins."], ["Aucun mélange ne réunit tous ces choix. Enlève un filtre, ou repars de l'ensemble.", "Aucun café ne réunit tous ces choix. Retirez un filtre, ou repartez de l'ensemble."], ["Voir tous les mélanges", "Voir tous les cafés"]] },
      { id: "tn-garanties", c: "lignes", textes: [["[À compléter : moyens acceptés]", "Carte bancaire, paiement sécurisé."]] },
    ] },
    { key: "product", label: "Fiche produit", pieces: [
      { id: "tn-achat", c: "simple", textes: [["Le thé", "Le café"], ["Des feuilles fines et de vraies fleurs de jasmin, pour une tasse douce qui s'ouvre dès que l'eau chaude la touche.", "Un café torréfié à la commande, qui parfume la cuisine dès l'ouverture du sachet."]] },
      { id: "tn-description", c: "sans-titre", textes: [["La pause de l'après-midi, quand on veut ralentir sans s'endormir.", "La première tasse du matin, celle qu'on ne partage pas."], ["Du thé vert, des fleurs de jasmin. Rien d'autre.", "Du café en grains. Rien d'autre."], ["[À compléter : quantité, température, durée]", "Une cuillère bombée par tasse, une eau frémissante, jamais bouillante."]] },
      { id: "tn-pour-qui", c: "listes", textes: [["Fait pour toi si…", "Fait pour vous si…"], ["Tu cherches une vraie pause dans l'après-midi.", "Vous aimez sentir le café avant de le boire."], ["Tu aimes les parfums de fleurs, tout en douceur.", "Vous avez une italienne, un filtre ou une machine à grains."], ["Tu bois ton thé sans sucre.", "Vous buvez votre café sans sucre."], ["Pas fait pour toi si…", "Pas fait pour vous si…"], ["Tu veux un thé corsé, qui réveille.", "Votre machine ne prend que des capsules."], ["Tu n'aimes pas les notes fleuries.", "Vous achetez votre café pour six mois."]] },
      { id: "tn-preparation", c: "liste", photos: ["planche-C-hero.png"], textes: [["Comment le préparer.", "Comment le préparer."], ["Ce qu'il faut avoir sous la main avant de commencer.", "Votre cafetière, propre, et de l'eau fraîche."], ["[À compléter : quantité]", "une cuillère bombée par tasse"], ["[À compléter : durée]", "trois à quatre minutes"], ["Le moment où tout est prêt, en une phrase.", "L'odeur arrive avant la tasse."]] },
    ] },
    { key: "about", label: "Notre histoire", pieces: [
      { id: "tn-histoire", c: "titre-photo-texte", photos: ["planche-A-hero.png"], textes: [["Braise est né d'une envie simple : une vraie pause, sans écran, avec quelque chose de bon dans la tasse.", "Braise est né d'une envie simple : un café qu'on sent avant de le voir."], ["[À compléter : l'histoire de la personne, son métier, son lieu]", "La machine tourne à Pau, dans un petit atelier. Chaque cuisson se fait à l'oreille et au nez, sachet après sachet."], ["[À compléter : prénom de la personne]", "L'atelier Braise"]] },
      { id: "tn-citation", c: "couleur" },
    ] },
    { key: "journal", label: "Le journal", pieces: [{ id: "tn-journal", c: "cartes", textes: [["Des recettes, des gestes, des histoires de feuilles.", "Des recettes, des gestes, des histoires de café."]] }] },
    { key: "article", label: "Article", pieces: [{ id: "tn-article", c: "colonne" }] },
    { key: "aide", label: "Aide", pieces: [{ id: "tn-suivi", c: "deux-parties", textes: [["Donne le numéro reçu par e-mail : on te dit où elle se trouve.", "Donnez le numéro reçu par e-mail : nous vous disons où elle se trouve."], ["Ton e-mail", "Votre e-mail"], ["[À compléter : conditions de retour]", "14 jours pour changer d'avis."], ["[À compléter : délai]", "deux jours ouvrés"]] }] },
    { key: "contact", label: "Contact", pieces: [{ id: "tn-contact", c: "formulaire-puis-carte", textes: [["Écris-nous.", "Écrivez-nous."], ["Une question sur un mélange, une commande en cours : nous lisons tout.", "Une question sur un café, une commande en cours : nous lisons tout."], ["[À compléter : délai]", "deux jours ouvrés"], ["Ton nom", "Votre nom"], ["Ton e-mail", "Votre e-mail"], ["Ton message", "Votre message"], ["Horaires : [À compléter]", "Horaires : du lundi au vendredi, 9 h – 17 h"]] }] },
    { key: "legal", label: "Informations légales", pieces: [{ id: "tn-legal", c: "volets", textes: LEGAL }] },
    { key: "compte", label: "Mon compte", pieces: [{ id: "tn-compte", c: "simple", textes: [["Ton compte.", "Votre compte."], ["Retrouve tes commandes et tes adresses.", "Retrouvez vos commandes et vos adresses."], ["Ton e-mail", "Votre e-mail"], ["Ton mot de passe", "Votre mot de passe"]] }] },
    { key: "cart", label: "Panier", pieces: [{ id: "tn-panier", c: "empile", textes: [["Ton panier.", "Votre panier."], ["Livraison : [À compléter]", "Livraison offerte dès 45 € d'achat."]] }] },
    { key: "404", label: "Page introuvable", pieces: [{ id: "tn-404", photos: ["planche-C-hero.png"] }] },
  ],
};

const VELO: Site = {
  business: "services",
  tenue: { titres: "gras", bouton: "pilule", cadre: "arrondi", fond: "uni", petits: "normal", signe: "le garde-boue jaune" },
  entete: { id: "tn-entete-services", c: "services" },
  pied: { id: "tn-pied-services", textes: [["Une question, un projet&nbsp;? Appelle : on te répond, et on te dit quand on vient.", "Un vélo qui grince&nbsp;? Appelez : nous vous disons quand nous passons."]] },
  pages: [
    { key: "home", label: "Accueil", pieces: [
      { id: "tn-ouverture-metier", c: "photo-pleine", photos: ["planche-A-hero.png"], textes: [["Salon de coiffure · [À compléter : ville]", "Réparation de vélos à domicile · Lyon"], ["Le temps", "Votre vélo repart."], ["de souffler.", "Vous, vous restez au chaud."], ["Une coupe pensée pour toi, un soin, un café. Tu ressors léger, sans avoir regardé l'heure.", "L'atelier vient dans votre cour, avec les pièces. Vous descendez le vélo, vous remontez finir votre café."]] },
      { id: "tn-prestations", c: "liste", photos: ["planche-B-hero.png"], textes: [["La carte du salon.", "Ce que je répare."], ["Chaque rendez-vous commence par un vrai échange, devant le miroir.", "Chaque réparation commence par un regard sur le vélo, avec vous."]] },
      { id: "tn-deroule", c: "chiffres", textes: [["Vous nous appelez", "Vous décrivez le vélo"], ["Vous décrivez le besoin. On vous dit tout de suite si c'est pour nous.", "Un bruit, une roue voilée, un frein mou : quelques mots suffisent."], ["On vient voir", "Je viens chez vous"], ["Une visite sur place pour regarder le tableau, mesurer, comprendre vos habitudes.", "Le triporteur se gare devant la porte, avec le pied d'atelier et les pièces courantes."], ["Vous recevez le devis", "Vous connaissez le prix"], ["Écrit, ligne par ligne. Délai d'envoi : [À compléter]", "Annoncé avant de dévisser quoi que ce soit."], ["On fait le chantier", "Vous repartez"], ["On pose, on teste chaque circuit avec vous, on nettoie avant de partir.", "On fait un tour ensemble, et le vélo ne grince plus."]] },
      { id: "tn-realisations", c: "grille", photos: ["planche-A-hero.png", "planche-B-hero.png", "planche-C-hero.png", "planche-A-object.png"], textes: [["Nos derniers chantiers.", "Les dernières réparations."], ["De la lumière posée chez des gens d'ici, pièce après pièce.", "Des vélos de ville, de course, de famille, remis en route chez leurs propriétaires."], ["Cuisine ouverte", "Vélo de course"], ["Suspensions au-dessus de l'îlot, spots encastrés, variateurs.", "Transmission complète, réglage au millimètre."], ["[À compléter : ville]", "Lyon 6e"], ["Salle de bains", "Vélo de ville"], ["Miroir rétroéclairé, éclairage de la douche.", "Freins neufs et roue dévoilée."], ["[À compléter : ville]", "Villeurbanne"], ["Allée du jardin", "Vélo de grand-père"], ["Bornes basses et appliques, allumage au crépuscule.", "Remis en route après dix ans de cave."], ["[À compléter : ville]", "Lyon 3e"], ["Séjour", "Vélo cargo"], ["Corniche lumineuse et spots orientables.", "Chaîne et plaquettes changées."], ["[À compléter : ville]", "Caluire"], ["Parler de votre projet", "Parler de votre vélo"]] },
      { id: "tn-texte-photo", c: "photo-droite", photos: ["planche-C-hero.png"], textes: [["Des feuilles entières.", "Pas de file d'attente."], ["Rien de broyé.", "Pas de vélo à porter."], ["Ouvre le sachet : tu vois des feuilles, pas de la poussière. Dans l'eau chaude, elles se déplient lentement. Regarde-les faire, la pause a déjà commencé.", "L'atelier tient dans un triporteur jaune. Il se gare devant chez vous, on ouvre la caisse, et la réparation se fait sous vos yeux."], ["Lire notre histoire", "Lire l'histoire de Bécane"]] },
      { id: "tn-zone", c: "villes", photos: ["planche-B-hero.png"], textes: [["Nous venons", "Je viens"], ["jusqu'à vous.", "jusque chez vous."]] },
      { id: "tn-questions", c: "filets", textes: [["Avant de choisir.", "Avant de réserver."], ["Combien de tasses dans un sachet ?", "Faut-il être là ?"], ["[À compléter : nombre de tasses]", "Oui, le temps de me montrer le vélo et de l'essayer à la fin."], ["Et s'il ne me plaît pas ?", "Et si la pièce manque ?"], ["[À compléter : retours]", "Je la commande et je repasse, sans nouveau déplacement à payer."], ["Comment le conserver ?", "Quels vélos réparez-vous ?"], ["À l'abri de la lumière, dans son sachet refermé.", "Tous : ville, course, enfant, cargo."]] },
      { id: "tn-urgence", c: "bandeau", textes: [["Plus de courant&nbsp;?", "Un pneu à plat&nbsp;?"], ["Appelez. On vous dit tout de suite quand on peut passer.", "Appelez. Je vous dis tout de suite quand je peux passer."]] },
    ] },
    { key: "prestations", label: "Prestations", pieces: [{ id: "tn-prestations", c: "cartes", photos: ["planche-C-hero.png"], textes: [["La carte du salon.", "Les réparations et leurs prix."], ["Chaque rendez-vous commence par un vrai échange, devant le miroir.", "Le prix est annoncé avant de commencer."]] }] },
    { key: "reservation", label: "Rendez-vous", pieces: [{ id: "tn-rdv", c: "colonne", photos: ["planche-A-object.png"], textes: [["Prends rendez-vous.", "Prenez rendez-vous."], ["Dis-nous ce qui te ferait plaisir et quand tu es libre. Nous te rappelons pour fixer l'heure.", "Dites-moi ce qui ne va pas et quand vous êtes là. Je vous rappelle pour fixer l'heure."], ["Ton prénom et ton nom", "Votre prénom et votre nom"], ["Ton téléphone", "Votre téléphone"], ["C'est une demande : le salon te rappelle pour confirmer le jour et l'heure.", "C'est une demande : je vous rappelle pour confirmer le jour et l'heure."]] }] },
    { key: "devis", label: "Demander un devis", pieces: [{ id: "tn-devis", c: "courte", textes: [["de vos murs.", "de votre vélo."], ["Quelques lignes suffisent. Nous vous rappelons pour convenir d'une visite, puis vous recevez un devis écrit et détaillé.", "Quelques lignes suffisent. Je vous rappelle, puis vous recevez un devis écrit et détaillé."], ["Votre projet", "Votre vélo"], ["Les travaux", "La réparation"], ["Quelques mots sur le chantier (facultatif)", "Quelques mots sur le vélo (facultatif)"], ["La ville du chantier", "Votre ville"], ["Le devis : [À compléter : gratuit ou payant, délai de réponse]", "Le devis est gratuit."]] }] },
    { key: "about", label: "Notre histoire", pieces: [{ id: "tn-histoire", c: "titre-photo-texte", photos: ["planche-A-object.png"], textes: [["Bécane est né d'une envie simple : une vraie pause, sans écran, avec quelque chose de bon dans la tasse.", "Bécane est né d'une envie simple : qu'un vélo cassé ne reste pas à la cave."], ["[À compléter : l'histoire de la personne, son métier, son lieu]", "Théo répare des vélos à Lyon, dans les cours et sur les trottoirs, avec son triporteur jaune."], ["[À compléter : prénom de la personne]", "Théo"]] }] },
    { key: "contact", label: "Contact", pieces: [
      { id: "tn-contact", c: "formulaire-puis-carte", textes: [["Écris-nous.", "Écrivez-moi."], ["Une question sur un mélange, une commande en cours : nous lisons tout.", "Une question sur votre vélo : je lis tout."], ["[À compléter : délai]", "un jour ouvré"], ["Ton nom", "Votre nom"], ["Ton e-mail", "Votre e-mail"], ["Ton message", "Votre message"]] },
      { id: "tn-horaires", c: "tableau" },
    ] },
    { key: "legal", label: "Informations légales", pieces: [{ id: "tn-legal", c: "volets", textes: LEGAL }] },
    { key: "404", label: "Page introuvable", pieces: [{ id: "tn-404", photos: ["planche-B-hero.png"] }] },
  ],
};
const PROFIL_VELO = {
  services: [{ name: "Révision complète", price: "45 €", duration: "une heure" }, { name: "Crevaison", price: "18 €", duration: "vingt minutes" }, { name: "Réglage des freins", price: "25 €", duration: "trente minutes" }, { name: "Dévoilage d'une roue", price: "30 €", duration: "trente minutes" }],
  phone: "04 00 00 03 30", address: "27 quai des Brotteaux, 69006 Lyon", hours: "Du mardi au samedi 9 h – 18 h", area: "Lyon, Villeurbanne, Bron, Caluire", email: "bonjour@becane.example",
};
const ARTICLES: Record<string, { titre: string; chapo: string; corps: string; etat: string; photo?: string }[]> = {
  cafe: [
    { titre: "Pourquoi un café a besoin de quelques jours", chapo: "Trop jeune, il pique. Trop vieux, il s'éteint. Entre les deux, il y a la bonne semaine.", etat: "ready", photo: "planche-A-hero.png", corps: "<p>Le grain sort de la machine, encore chaud. L'odeur remplit l'atelier, et l'envie est grande de le boire tout de suite.</p><h2>Laissez-le respirer</h2><p>Un café tout juste torréfié relâche du gaz pendant quelques jours. L'eau peine à le traverser, et la tasse manque de rondeur.</p><p>Attendez une petite semaine, puis buvez-le dans le mois.</p>" },
    { titre: "L'italienne sans amertume", chapo: "Le feu doux change tout.", etat: "ready", photo: "planche-C-hero.png", corps: "<p>L'amertume vient presque toujours d'un feu trop fort.</p><h2>De l'eau déjà chaude</h2><p>Versez de l'eau chaude dans la base, gardez le feu doux, et retirez la cafetière dès qu'elle chante.</p>" },
    { titre: "Moudre pour sa cafetière", chapo: "", etat: "draft", corps: "<p>Gros pour le filtre, fin pour l'espresso.</p>" },
  ],
  velo: [{ titre: "Trois bruits qui annoncent une panne", chapo: "Un vélo prévient toujours avant de s'arrêter.", etat: "ready", photo: "planche-B-hero.png", corps: "<p>Un grincement, un claquement, un frottement : chacun dit quelque chose.</p><h2>Le claquement</h2><p>À chaque tour de pédale, il vient souvent du boîtier. N'attendez pas.</p>" }],
};

export async function remplir(c: Contexte): Promise<void> {
  const S = await import(`${c.repo}/src/lib/syna-agent/custom-theme/theme`) as typeof import("../../../src/lib/syna-agent/custom-theme/theme");
  const M = await import(`${c.repo}/src/lib/syna-agent/custom-theme/menu`) as typeof import("../../../src/lib/syna-agent/custom-theme/menu");
  const R = await import(`${c.repo}/src/lib/syna-agent/custom-theme/render`) as typeof import("../../../src/lib/syna-agent/custom-theme/render");
  const A = await import(`${c.repo}/src/lib/syna-agent/activity`) as typeof import("../../../src/lib/syna-agent/activity");
  const { tenueSection } = await import(`${c.repo}/src/lib/syna-agent/custom-theme/tenue`) as typeof import("../../../src/lib/syna-agent/custom-theme/tenue");
  const { saveServices, loadProject } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  await c.fr(() => {
    const photo = (pid: string, nom: string) => c.db.one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND name=? AND deleted_at IS NULL ORDER BY created_at LIMIT 1", pid, nom)?.id;
    for (const [cle, site] of [["cafe", CAFE], ["velo", VELO]] as const) {
      const x = c.clients[cle];
      if (!x || S.loadCustomTheme(x.pid)) continue;
      if (cle === "velo") saveServices(x.pid, { ...loadProject(x.pid).services, ...PROFIL_VELO } as never);
      const op = (p: Piece) => (p.c ? { construction: p.c } : {});
      const t = S.applyStructure({ version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() } as never, [
        ...site.pages.flatMap((pg) => [{ op: "page", key: pg.key, label: pg.label }, ...pg.pieces.map((p) => ({ op: "add", page: pg.key, section: p.id, ...op(p) }))]),
        { op: "shell", slot: "header", section: site.entete.id, ...op(site.entete) }, { op: "shell", slot: "footer", section: site.pied.id, ...op(site.pied) },
        { op: "tenue", tenue: site.tenue }, ...(site.extras ?? []).map((p) => ({ op: "extra", section: p.id })),
      ] as never) as unknown as { pages: { key: string; sections: { html: string; clientTexts?: boolean }[] }[]; header: { html: string }; footer: { html: string }; extras?: { html: string }[]; menu?: unknown };
      const ecrire = (s: { html: string; clientTexts?: boolean }, p: Piece) => {
        let h = tenueSection(p.id)!.html.replace(/Brindi/g, x.nom);
        for (const [a, b] of p.textes ?? []) { if (!h.includes(a)) console.log(`Site de ${x.nom}, ${p.id} : texte d'exemple absent « ${a} »`); h = h.replace(a, () => b); }
        let i = 0;
        h = h.replace(/photos\/[\w-]+\.\w+/g, (m) => { const n = p.photos?.length ? p.photos[i++ % p.photos.length] : null, a = n && photo(x.pid, n); return a ? `/api/files/${a}` : m; });
        s.html = h; s.clientTexts = true;
      };
      for (const pg of site.pages) pg.pieces.forEach((p, i) => ecrire(t.pages.find((q) => q.key === pg.key)!.sections[i], p));
      ecrire(t.header, site.entete); ecrire(t.footer, site.pied);
      (site.extras ?? []).forEach((p, i) => ecrire(t.extras![i], p));
      t.menu = M.validMenu(t as never, M.proposeMenu(t as never, R.menuProducts(x.pid), site.business)).menu;
      S.saveCustomTheme(x.pid, t as never);
    }
    // Site choisi, étape 7 du parcours : le Studio s'ouvre, le client modifie son site lui-même.
    for (const cle of ["cafe", "velo"]) {
      const x = c.clients[cle], conv = x && c.db.all<{ id: string; state_json: string | null }>("SELECT id, state_json FROM agent_conversations WHERE project_id=?", x.pid).find((r) => JSON.parse(r.state_json ?? "{}").parcours);
      if (!conv) continue;
      const etat = JSON.parse(conv.state_json!), j = etat.parcours;
      if (j.customChosenAt) continue;
      for (const n of [0, 1, 2, 3, 4, 5, 6]) j.steps[n] = { ...(j.steps[n] ?? {}), status: "done" };
      j.steps[7] = { ...(j.steps[7] ?? {}), status: "todo" }; j.customChosenAt = Date.now();
      c.db.run("UPDATE agent_conversations SET state_json=? WHERE id=?", JSON.stringify(etat), conv.id);
    }
    // La boutique de café a donné toute sa fiche ; l'atelier de vélos n'a pas fini la sienne (les deux états se voient).
    const cafe = c.clients.cafe;
    if (cafe) A.saveCompany(cafe.pid, { legalName: "Braise Café", forme: "SARL", capital: "5 000 €", registre: "RCS Lyon", siret: "123 456 789 00012", directeur: "Camille Essai", email: "bonjour@braise.essai.test", phone: "04 00 00 00 00", address: "1 rue des Essais, 69001 Lyon", shipping: "Colissimo, 2 à 4 jours ouvrés, 4,90 €, offerte dès 45 €", returns: "14 jours après la réception, renvoi à la charge du client", mediateur: "Médiateur d'essai, 2 rue du Conseil, 75002 Paris, mediateur.essai.test", hebergeur: "Shopify, adresse d'essai, téléphone d'essai" });
    for (const [cle, liste] of Object.entries(ARTICLES)) {
      const x = c.clients[cle];
      if (!x || c.db.one("SELECT 1 FROM blog_articles WHERE project_id=?", x.pid)) continue;
      const user = c.db.one<{ owner: string }>("SELECT user_id owner FROM projects WHERE id=?", x.pid)!.owner;
      liste.forEach((a, i) => c.db.run("INSERT INTO blog_articles (id, project_id, user_id, title, slug, excerpt, body_html, tags, cover_asset_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        `essai-${x.pid}-${i}`, x.pid, user, a.titre, a.titre.normalize("NFD").replace(/[^\w\s-]/g, "").trim().toLowerCase().replace(/\s+/g, "-"), a.chapo, a.corps, "[]", a.photo ? photo(x.pid, a.photo) ?? null : null, a.etat, c.jours(-i - 1), c.jours(-i - 1)));
    }
  });
}
