/**
 * LES GRANDS MOMENTS QUI COMPTENT POUR SON MÉTIER (23 décembre 2026), engagement 3 de la référence (partie 14) : « SINA tient le
 * calendrier des moments qui comptent pour son métier et sa région. » Tout est ici, sans base et sans IA : les moments et leurs
 * dates calculées, les métiers et les quelques moments qui ont vraiment un sens pour chacun, et ce qu'une campagne contient.
 *
 * LA RÈGLE, la même pour tous :
 *  1. le métier vient des mots de son activité ; le métier qui en a le plus gagne, le plus précis d'abord à égalité ;
 *  2. un métier a deux à cinq moments, jamais tous : un plombier n'a pas de Saint-Valentin, il a les premiers froids ;
 *  3. un moment qui demande quelque chose de précis (une terrasse, la climatisation) ne se propose que si ce mot est dans son
 *     activité ;
 *  4. les dates propres à la France (soldes, fêtes des mères et des pères, Épiphanie…) seulement pour un client en France ; les
 *     saisons seulement là où elles sont les mêmes qu'ici ;
 *  5. deux campagnes dont les publications se mélangeraient : une seule, celle qui compte le plus pour ce métier ;
 *  6. un métier que le Studio ne reconnaît pas : une boutique garde Noël et le vendredi noir, un service n'a rien. Les
 *     professions de santé, du droit et du funéraire n'ont jamais de campagne : leur communication est encadrée ;
 *  7. sa région, c'est lui qui la connaît : il ajoute ses dates à lui (le marché du village, la braderie, l'anniversaire de la
 *     boutique), et leur campagne se prépare comme celle d'une fête.
 */
import { feteDesMeres, feteDesPeres, nieme, paques, soldes, vendrediNoir, type Moment as DecorDuCiel } from "../ciel/moments";
import { plat } from "../syna-agent/faits-a-montrer";

/** Une phrase dans les deux langues : [français, anglais]. */
export type Phrase = readonly [fr: string, en: string];
type LaDate = { mois: number; jour: number };

export type CleMoment =
  | "nouvelleAnnee" | "epiphanie" | "soldesHiver" | "chandeleur" | "saintValentin" | "feteDesGrandsMeres" | "printemps" | "paques" | "feteDesMeres"
  | "premieresChaleurs" | "feteDesPeres" | "soldesEte" | "departsEnVacances" | "rentree" | "mariages" | "journeeDesAnimaux" | "premiersFroids" | "halloween"
  | "toussaint" | "sainteCatherine" | "vendrediNoir" | "noel" | "reveillon"
  /** Une date qu'il a ajoutée lui-même. */
  | "aLui";

export type MomentDeSaison = {
  nom: Phrase;
  /** « ta campagne de la Saint-Valentin » : le nom avec son petit mot, en français. */
  de: string;
  date: (an: number) => LaDate;
  /** Les jours qui suivent encore (les soldes durent quatre semaines). */
  jours?: number;
  /** Une saison n'a pas de jour exact : « vers le 15 octobre », jamais « le 15 octobre ». */
  repere?: true;
  /** Un moment qui va d'un jour à un autre, tous deux fixés : « du 6 janvier au 2 février ». */
  periode?: true;
  /** Où ce moment existe : partout, en France seulement, ou dans les pays qui ont les mêmes saisons. */
  ou: "partout" | "france" | "saisons";
  /** Le décor du ciel pendant ce moment (`ciel/moments.ts`). */
  ciel?: DecorDuCiel;
  /** Les mots qui le reconnaissent dans le texte d'une publication (l'étoile : le début d'un mot). Jamais un mot du métier. */
  mots: string[];
};

const le = (mois: number, jour: number) => () => ({ mois, jour });
export const MOMENTS_DE_SAISON: Record<Exclude<CleMoment, "aLui">, MomentDeSaison> = {
  nouvelleAnnee: { nom: ["Nouvelle année", "New year"], de: "de la nouvelle année", date: le(1, 1), jours: 14, ou: "partout", ciel: "nouvelAn", mots: ["nouvelle annee", "nouvel an", "bonne annee", "resolution*", "1er janvier", "premier janvier", "new year"] },
  epiphanie: { nom: ["Épiphanie", "Epiphany"], de: "de l'Épiphanie", date: le(1, 6), ou: "france", mots: ["epiphanie", "galette* des rois", "feve*", "frangipane", "epiphany"] },
  soldesHiver: { nom: ["Soldes d'hiver", "Winter sales"], de: "des soldes d'hiver", date: (an) => soldes(an).hiver, jours: 27, periode: true, ou: "france", ciel: "soldes", mots: ["solde*", "winter sale*"] },
  chandeleur: { nom: ["Chandeleur", "Candlemas"], de: "de la Chandeleur", date: le(2, 2), ou: "france", mots: ["chandeleur", "candlemas"] },
  saintValentin: { nom: ["Saint-Valentin", "Valentine's Day"], de: "de la Saint-Valentin", date: le(2, 14), ou: "partout", ciel: "saintValentin", mots: ["valentin*", "14 fevrier", "14 february"] },
  feteDesGrandsMeres: { nom: ["Fête des grands-mères", "Grandmothers' Day"], de: "de la fête des grands-mères", date: (an) => ({ mois: 3, jour: nieme(an, 3, 0, 1) }), ou: "france", mots: ["grands-mere*", "grand-mere*", "mamie*", "grandmother*"] },
  printemps: { nom: ["Retour des beaux jours", "Return of the fine days"], de: "des beaux jours", date: le(3, 20), jours: 21, repere: true, ou: "saisons", ciel: "printemps", mots: ["printemps", "beaux jours", "spring"] },
  paques: { nom: ["Pâques", "Easter"], de: "de Pâques", date: paques, ou: "partout", mots: ["paques", "easter"] },
  feteDesMeres: { nom: ["Fête des mères", "Mother's Day"], de: "de la fête des mères", date: feteDesMeres, ou: "france", ciel: "feteDesMeres", mots: ["fete des mere*", "maman*", "mother's day"] },
  premieresChaleurs: { nom: ["Premières chaleurs", "First hot days"], de: "des premières chaleurs", date: le(6, 1), jours: 14, repere: true, ou: "saisons", mots: ["chaleur*", "canicule*", "avant l'ete", "summer"] },
  feteDesPeres: { nom: ["Fête des pères", "Father's Day"], de: "de la fête des pères", date: feteDesPeres, ou: "france", ciel: "feteDesPeres", mots: ["fete des pere*", "papa*", "father's day"] },
  soldesEte: { nom: ["Soldes d'été", "Summer sales"], de: "des soldes d'été", date: (an) => soldes(an).ete, jours: 27, periode: true, ou: "france", ciel: "soldes", mots: ["solde*", "summer sale*"] },
  departsEnVacances: { nom: ["Départs en vacances", "Summer getaway"], de: "des départs en vacances", date: le(7, 5), jours: 14, repere: true, ou: "saisons", mots: ["vacances", "depart en*", "holiday*"] },
  rentree: { nom: ["Rentrée", "Back to school and work"], de: "de la rentrée", date: le(9, 1), jours: 14, repere: true, ou: "france", mots: ["rentree", "septembre", "back to"] },
  mariages: { nom: ["Mariages de l'an prochain", "Next year's weddings"], de: "des mariages de l'an prochain", date: le(9, 20), jours: 14, repere: true, ou: "saisons", mots: ["mariage*", "maries", "wedding*"] },
  journeeDesAnimaux: { nom: ["Journée mondiale des animaux", "World Animal Day"], de: "de la journée des animaux", date: le(10, 4), ou: "partout", mots: ["journee mondiale des animaux", "journee des animaux", "4 octobre", "animal day"] },
  premiersFroids: { nom: ["Premiers froids", "First cold days"], de: "des premiers froids", date: le(10, 15), jours: 21, repere: true, ou: "saisons", mots: ["froid*", "hiver", "winter", "cold"] },
  halloween: { nom: ["Halloween", "Halloween"], de: "d'Halloween", date: le(10, 31), ou: "partout", ciel: "halloween", mots: ["halloween", "citrouille*"] },
  toussaint: { nom: ["Toussaint", "All Saints' Day"], de: "de la Toussaint", date: le(11, 1), ou: "france", mots: ["toussaint", "chrysanthem*", "all saints*"] },
  sainteCatherine: { nom: ["Sainte-Catherine", "Saint Catherine's Day"], de: "de la Sainte-Catherine", date: le(11, 25), ou: "france", mots: ["sainte-catherine", "sainte catherine", "saint catherine*"] },
  vendrediNoir: { nom: ["Vendredi noir", "Black Friday"], de: "du vendredi noir", date: vendrediNoir, jours: 3, periode: true, ou: "partout", ciel: "soldes", mots: ["vendredi noir", "black friday", "cyber*"] },
  noel: { nom: ["Noël", "Christmas"], de: "de Noël", date: le(12, 25), ou: "partout", ciel: "noel", mots: ["noel", "fetes de fin d'annee", "sapin*", "christmas"] },
  reveillon: { nom: ["Réveillon du Nouvel An", "New Year's Eve"], de: "du réveillon", date: le(12, 31), ou: "partout", ciel: "nouvelAn", mots: ["reveillon*", "saint-sylvestre", "31 decembre", "new year's eve"] },
};

/** « la Saint-Valentin », « les soldes d'hiver », « Noël » : le nom au milieu d'une phrase, en français. */
export const avecArticle = (mo: MomentDeSaison) => mo.de.replace(/^des /, "les ").replace(/^du /, "le ").replace(/^d(?:e |')/, "");

/** Les pays où le printemps, les chaleurs et les premiers froids tombent aux mêmes mois qu'ici. */
const MEMES_SAISONS = new Set(["FR", "BE", "CH", "LU", "MC", "DE", "NL", "GB", "IT", "ES", "PT", "CA", "US"]);
const existe = (m: MomentDeSaison, pays: string) => m.ou === "partout" || (m.ou === "france" ? pays === "FR" || pays === "MC" : MEMES_SAISONS.has(pays));

// ---------------------------------------------------------------------------------------------- ce qu'une campagne contient

/**
 * Une publication prévue : son jour (compté depuis la date du moment ; `limite` : au plus tard), son rôle, ce qu'elle dit.
 * `{avant}` : ce que ce métier met en avant ; `{conseil}` : le conseil de ce métier à cette saison.
 */
export type Role = { ecart: number; limite: number; titre: Phrase; quoi: Phrase };
export type Genre = "cadeau" | "commande" | "gourmand" | "table" | "rendezvous" | "travaux" | "depart" | "reprise" | "soldes" | "vendrediNoir" | "conseil" | "evenement";
export type PlanDuGenre = { publications: readonly [Role, Role, Role]; /** La question de l'offre : c'est lui qui décide, l'exemple n'est qu'un exemple. */ offre: Phrase; exemple: Phrase };

const role = (ecart: number, limite: number, titre: Phrase, quoi: Phrase): Role => ({ ecart, limite, titre, quoi });
export const GENRES: Record<Genre, PlanDuGenre> = {
  cadeau: {
    publications: [
      role(-16, -4, ["L'idée cadeau", "The gift idea"], ["On montre {avant}, et à qui ça fera plaisir.", "We show {avant}, and who will love it."]),
      role(-9, -3, ["L'envie", "The desire"], ["Le cadeau prêt à offrir, en gros plan, dans une belle lumière.", "The gift ready to give, up close, in beautiful light."]),
      role(-5, -2, ["Le dernier jour pour commander", "The last day to order"], ["La date limite pour l'avoir à temps. C'est toi qui me la donnes.", "The deadline to get it in time. You give me the date."]),
    ],
    offre: ["Une attention pour l'occasion ?", "A little something for the occasion?"], exemple: ["Par exemple : l'emballage cadeau offert", "For example: free gift wrapping"],
  },
  commande: {
    publications: [
      role(-15, -4, ["Ce que tu proposes", "What you offer"], ["On montre {avant}, et comment commander.", "We show {avant}, and how to order."]),
      role(-8, -3, ["Le bon conseil", "The right advice"], ["Comment bien choisir, en quelques mots simples.", "How to choose well, in a few simple words."]),
      role(-4, -1, ["Les dernières commandes", "Last orders"], ["Jusqu'à quel jour on peut commander. C'est toi qui me donnes la date.", "The last day to order. You give me the date."]),
    ],
    offre: ["Une attention pour ceux qui commandent tôt ?", "A little something for early orders?"], exemple: ["Par exemple : la livraison offerte dans ta commune", "For example: free delivery in your town"],
  },
  gourmand: {
    publications: [
      role(-10, -3, ["L'annonce", "The announcement"], ["On montre {avant} : à partir de quel jour, et comment réserver.", "We show {avant}: from which day, and how to book."]),
      role(-5, -2, ["Les coulisses", "Behind the scenes"], ["Comment c'est fait chez toi : la pâte, le four, les bons ingrédients.", "How it's made at your place: the dough, the oven, the good ingredients."]),
      role(-1, 0, ["C'est demain", "It's tomorrow"], ["Un dernier mot : tes horaires, et ce qu'on peut encore réserver.", "One last word: your hours, and what can still be booked."]),
    ],
    offre: ["Un petit plus pour ceux qui réservent ?", "A little extra for those who book?"], exemple: ["Par exemple : une part de plus dès six parts réservées", "For example: one extra slice when six are booked"],
  },
  table: {
    publications: [
      role(-16, -4, ["Le menu", "The menu"], ["On montre {avant} : ce qu'on mange, le prix, les heures de service.", "We show {avant}: what's served, the price, the service times."]),
      role(-9, -3, ["L'assiette", "The plate"], ["Un plat en gros plan, celui qui donne envie de réserver.", "One dish up close, the one that makes people want to book."]),
      role(-4, -1, ["Les dernières tables", "The last tables"], ["Ce qu'il reste à réserver : le vrai nombre, celui que tu me donnes.", "What's left to book: the real number, the one you give me."]),
    ],
    offre: ["Une attention pour ceux qui réservent ?", "A little something for those who book?"], exemple: ["Par exemple : le café offert à la fin du repas", "For example: a free coffee at the end of the meal"],
  },
  rendezvous: {
    publications: [
      role(-16, -4, ["Tes créneaux", "Your slots"], ["On montre {avant}, et comment réserver.", "We show {avant}, and how to book."]),
      role(-9, -3, ["Le résultat", "The result"], ["Ce que ça change, montré sur un vrai travail de chez toi.", "The difference it makes, shown on real work of yours."]),
      role(-5, -1, ["Les dernières places", "The last slots"], ["Ce qu'il reste dans ton agenda : les vrais créneaux, ceux que tu me donnes.", "What's left in your diary: the real slots, the ones you give me."]),
    ],
    offre: ["Une attention pour l'occasion ?", "A little something for the occasion?"], exemple: ["Par exemple : une carte cadeau à glisser dans une enveloppe", "For example: a gift card to slip into an envelope"],
  },
  travaux: {
    publications: [
      role(-16, 2, ["Le conseil", "The advice"], ["Un conseil que tu donnes souvent : {conseil}.", "Advice you often give: {conseil}."]),
      role(-9, 9, ["Ton travail", "Your work"], ["On montre {avant}, sur un vrai chantier à toi.", "We show {avant}, on one of your real jobs."]),
      role(-3, 16, ["Tes délais", "Your lead times"], ["Sous combien de jours tu peux passer : le vrai délai, celui que tu me donnes.", "How soon you can come: the real delay, the one you give me."]),
    ],
    offre: ["Un geste pour ceux qui s'y prennent tôt ?", "A gesture for those who plan ahead?"], exemple: ["Par exemple : le déplacement offert dans ta commune", "For example: a free call-out in your town"],
  },
  depart: {
    publications: [
      role(-9, 3, ["Le premier pas", "The first step"], ["Par quoi on commence avec toi, dit simplement.", "Where to start with you, in simple words."]),
      role(-3, 8, ["Comment ça se passe", "How it works"], ["{Avant}, du début à la fin : on sait à quoi s'attendre.", "{Avant}, from start to finish: people know what to expect."]),
      role(4, 14, ["Les places qu'il reste", "The places left"], ["Les vraies places, celles que tu me donnes, et comment s'inscrire.", "The real places left, the ones you give me, and how to sign up."]),
    ],
    offre: ["Un geste pour ceux qui commencent ?", "A gesture for beginners?"], exemple: ["Par exemple : une première séance d'essai", "For example: a first trial session"],
  },
  reprise: {
    publications: [
      role(-9, 3, ["L'envie de s'y mettre", "The urge to start"], ["Le petit moment où tout commence, avec {avant}.", "The little moment when it all starts, with {avant}."]),
      role(-3, 8, ["Bien commencer", "Starting well"], ["Ce qu'il faut pour débuter, et rien de plus.", "What you need to begin, and nothing more."]),
      role(4, 14, ["Tenir dans la durée", "Keeping it up"], ["Un conseil simple pour continuer quand l'élan retombe.", "One simple tip to keep going when motivation fades."]),
    ],
    offre: ["Un geste pour ceux qui s'y remettent ?", "A gesture for those getting back into it?"], exemple: ["Par exemple : la livraison offerte pendant une semaine", "For example: free delivery for a week"],
  },
  soldes: {
    publications: [
      role(-3, -1, ["Le rendez-vous", "Save the date"], ["Le jour où ça commence, et ce qui sera soldé.", "The day it starts, and what will be on sale."]),
      role(0, 2, ["C'est ouvert", "It's open"], ["Tes vraies baisses, avec le prix d'avant : le plus bas des 30 derniers jours, c'est la loi.", "Your real price cuts, with the previous price: the lowest of the last 30 days, that's the law."]),
      role(14, 21, ["Ce qu'il reste", "What's left"], ["Les pièces encore là : les vraies, celles de ton stock.", "The items still available: the real ones, from your stock."]),
    ],
    offre: ["Qu'est-ce que tu soldes, et de combien ?", "What are you putting on sale, and by how much?"], exemple: ["Par exemple : les pièces de l'été dernier, moins 30 %", "For example: last summer's pieces, 30% off"],
  },
  vendrediNoir: {
    publications: [
      role(-5, -1, ["L'annonce", "The announcement"], ["Ce qui sera en promotion, et quand.", "What will be on offer, and when."]),
      role(0, 0, ["Le jour même", "The day itself"], ["Tes offres sont ouvertes, avec le prix d'avant : le plus bas des 30 derniers jours, c'est la loi en Europe.", "Your offers are open, with the previous price: the lowest of the last 30 days, that's the law in Europe."]),
      role(3, 3, ["Le dernier jour", "The last day"], ["Lundi soir, c'est fini : un mot à ceux qui hésitent.", "It ends Monday night: a word for those who hesitate."]),
    ],
    offre: ["Qu'est-ce que tu mets en promotion, et de combien ?", "What are you putting on offer, and by how much?"], exemple: ["Par exemple : ton produit vedette, moins 20 %", "For example: your star product, 20% off"],
  },
  conseil: {
    publications: [
      role(-14, 3, ["La bonne question", "The right question"], ["La question que tes clients se posent en ce moment, et ta réponse : {conseil}.", "The question your customers ask right now, and your answer: {conseil}."]),
      role(-7, 9, ["Un vrai exemple", "A real example"], ["On montre {avant}, raconté simplement.", "We show {avant}, told simply."]),
      role(0, 16, ["Le premier échange", "The first conversation"], ["Comment te parler, et ce que la personne saura en repartant.", "How to talk to you, and what people will know when they leave."]),
    ],
    offre: ["Un geste pour les nouveaux venus ?", "A gesture for newcomers?"], exemple: ["Par exemple : un premier échange gratuit", "For example: a free first conversation"],
  },
  evenement: {
    publications: [
      role(-16, -3, ["L'annonce", "The announcement"], ["Ce qui se passe, où et quand : tout se comprend en une image.", "What's happening, where and when: understood in a single image."]),
      role(-9, -2, ["L'avant-goût", "The preview"], ["Un aperçu de {avant}, en vrai.", "A glimpse of {avant}, for real."]),
      role(-2, -1, ["C'est bientôt", "It's soon"], ["Un dernier mot : le jour, les heures, l'adresse.", "One last word: the day, the times, the address."]),
    ],
    offre: ["Un petit plus pour ceux qui viennent ?", "A little extra for those who come?"], exemple: ["Par exemple : une surprise pour les premiers arrivés", "For example: a surprise for the first to arrive"],
  },
};
/** La nouvelle année se prépare autour du 1er janvier, jamais la veille de Noël. */
const JOURS_A_PART: Partial<Record<CleMoment, readonly [readonly [number, number], readonly [number, number], readonly [number, number]]>> = { nouvelleAnnee: [[-4, 5], [3, 9], [9, 16]] };
export const rolesDe = (moment: CleMoment, genre: Genre): readonly Role[] => GENRES[genre].publications.map((r, i) => { const x = JOURS_A_PART[moment]?.[i]; return x ? { ...r, ecart: x[0], limite: x[1] } : r; });

// ---------------------------------------------------------------------------------------------- les métiers et leurs moments

export type MomentDuMetier = {
  moment: CleMoment; genre: Genre;
  /** Pourquoi ce moment compte pour lui, dit par SINA. Jamais un chiffre : le Studio n'en a pas de vérifié. */
  pourquoi: Phrase;
  /** Ce qu'il met en avant (« tes bouquets à réserver ») : dans les publications et en premier sur son site. */
  avant: Phrase;
  conseil?: Phrase;
  /** Proposé seulement si un de ces mots est dans son activité ; `sauf` : jamais si l'un de ceux-là y est. */
  si?: string[];
  sauf?: string[];
};
export type Metier = { cle: string; nom: Phrase; pour: "produits" | "services" | "tous"; mots: string[]; /** Du plus important au moins important. */ moments: MomentDuMetier[] };
const m = (moment: Exclude<CleMoment, "aLui">, genre: Genre, pourquoi: Phrase, avant: Phrase, plus: { conseil?: Phrase; si?: string[]; sauf?: string[] } = {}): MomentDuMetier => ({ moment, genre, pourquoi, avant, ...plus });

const PROMOS: Phrase = ["Ce week-end-là, on compare et on attend les bonnes affaires. Tu choisis d'y être ou non, avec de vraies baisses.", "That weekend, people compare and wait for good deals. You choose whether to take part, with real price cuts."];

/** Un photographe d'architecture ou de plats ne fait pas de séances en famille. */
const PHOTO_DE_METIER = ["architecture", "culinaire*", "corporate", "produit*", "immobili*", "packshot*", "industriel*"];

/** Du plus précis au plus large : à nombre de mots égal, le premier gagne. */
export const METIERS: Metier[] = [
  // Leur communication est encadrée (santé, droit) ou demande une retenue que le code ne sait pas tenir (deuil) : rien, jamais.
  { cle: "reserve", nom: ["profession réglementée", "regulated profession"], pour: "services", moments: [], mots: ["medecin*", "dentiste*", "cabinet dentaire", "kinesitherap*", "kine", "infirmi*", "sage-femme*", "orthophon*", "podolog*", "psychologue*", "psychiatre*", "psychotherap*", "osteopath*", "veterinaire*", "pharmaci*", "cabinet medical", "clinique", "avocat*", "notaire*", "huissier*", "commissaire* de justice", "pompes funebres", "funerai*", "obseques"] },
  { cle: "reserve", nom: ["profession réglementée", "regulated profession"], pour: "produits", moments: [], mots: ["pharmacie", "medicament*", "funerai*", "obseques", "cercueil*"] },

  { cle: "fleuriste", nom: ["fleuriste", "florist"], pour: "tous", mots: ["fleuriste*", "bouquet*", "fleurs fraiches", "fleurs coupees", "fleurs sechees", "fleurs de saison", "art floral", "composition* florale*", "floral*"], moments: [
    m("saintValentin", "cadeau", ["On offre des fleurs ce jour-là, et beaucoup s'y prennent au dernier moment. Ceux qui réservent tôt te laissent le temps de bien faire.", "People give flowers that day, and many leave it to the last minute. Early bookings give you time to do it well."], ["tes bouquets de la Saint-Valentin", "your Valentine's bouquets"]),
    m("feteDesMeres", "cadeau", ["Pour sa mère, on pense souvent à un bouquet : autant qu'on pense à toi.", "For their mother, people often think of a bouquet: let them think of you."], ["tes bouquets de la fête des mères", "your Mother's Day bouquets"]),
    m("toussaint", "commande", ["On fleurit ses morts à la Toussaint : dire tôt ce que tu prépares rend service.", "People bring flowers to graves at All Saints': saying early what you're preparing is a real help."], ["tes chrysanthèmes et tes compositions", "your chrysanthemums and arrangements"]),
    m("noel", "commande", ["Les tables et les maisons se décorent : un centre de table ou une couronne se commandent à l'avance.", "Tables and homes get decorated: centrepieces and wreaths are ordered ahead."], ["tes couronnes et tes centres de table", "your wreaths and centrepieces"]),
  ] },
  { cle: "chocolat", nom: ["chocolatier, confiseur", "chocolate and sweets maker"], pour: "produits", mots: ["chocolat*", "confiserie*", "confiseur*", "praline*", "bonbon*", "nougat*", "caramel*", "truffe*"], moments: [
    m("noel", "cadeau", ["À Noël, on offre du chocolat et on en met sur la table : c'est le moment de montrer tes boîtes.", "At Christmas people give chocolate and put it on the table: it's time to show your boxes."], ["tes boîtes de Noël", "your Christmas boxes"]),
    m("paques", "cadeau", ["Des œufs, des lapins, des cloches : à Pâques, tout le monde cherche du chocolat.", "Eggs, bunnies, bells: at Easter everyone is looking for chocolate."], ["tes chocolats de Pâques", "your Easter chocolates"]),
    m("saintValentin", "cadeau", ["Une boîte de chocolats : un cadeau simple, qui dit beaucoup.", "A box of chocolates: a simple gift that says a lot."], ["ta boîte de la Saint-Valentin", "your Valentine's box"]),
    m("feteDesMeres", "cadeau", ["Un cadeau qui fait plaisir à coup sûr, et que toute la famille partage.", "A gift that's sure to please, and that the whole family shares."], ["ton coffret de la fête des mères", "your Mother's Day box"]),
  ] },
  { cle: "boulangerie", nom: ["boulangerie, pâtisserie", "bakery"], pour: "tous", mots: ["boulang*", "patiss*", "pains", "viennoiserie*", "gateau*", "brioche*", "levain", "galette* des rois", "entremets", "macaron*"], moments: [
    m("epiphanie", "gourmand", ["En janvier, on cherche une bonne galette près de chez soi : montre la tienne avant.", "In January, people look for a good galette nearby: show yours first."], ["tes galettes", "your galettes"]),
    m("noel", "commande", ["Le dessert de Noël se réserve : ceux qui commandent tôt te laissent t'organiser.", "Christmas dessert is booked ahead: early orders let you get organised."], ["tes bûches et tes desserts de fête", "your Yule logs and festive desserts"]),
    m("paques", "gourmand", ["Le repas de Pâques finit par un dessert : on le choisit quelques jours avant.", "Easter lunch ends with a dessert, chosen a few days before."], ["tes desserts de Pâques", "your Easter desserts"]),
    m("feteDesMeres", "gourmand", ["Le déjeuner de la fête des mères appelle un beau gâteau.", "Mother's Day lunch calls for a beautiful cake."], ["ton gâteau de la fête des mères", "your Mother's Day cake"]),
  ] },
  { cle: "creperie", nom: ["crêperie", "crêperie"], pour: "services", mots: ["creperie*", "crepe*", "bilig"], moments: [
    m("chandeleur", "table", ["C'est la fête des crêpes : ta journée à toi.", "It's pancake day: your own day."], ["ton menu de la Chandeleur", "your Candlemas menu"]),
    m("feteDesMeres", "table", ["On sort déjeuner en famille ce dimanche-là.", "Families go out for lunch that Sunday."], ["ton menu de la fête des mères", "your Mother's Day menu"]),
    m("printemps", "table", ["Aux premiers beaux jours, on cherche une place dehors.", "On the first fine days, people look for a table outside."], ["ta terrasse", "your terrace"], { si: ["terrasse*"] }),
  ] },
  { cle: "restaurant", nom: ["restaurant, traiteur", "restaurant, caterer"], pour: "services", mots: ["restaurant*", "restauration*", "bistrot*", "bistro", "brasserie*", "pizzeria*", "cantine*", "plat* a emporter", "food truck", "traiteur*", "table d'hotes", "gastronom*", "menu du jour", "plat* du jour", "service du midi", "chef* a domicile", "cuisine de saison", "cuisine maison", "cuisine du marche", "cuisine italienne", "bar a vins", "tapas"], moments: [
    m("saintValentin", "table", ["Un dîner à deux se réserve : on choisit la table avant de choisir le plat.", "Dinner for two is booked ahead: people pick the table before the dish."], ["ton menu de la Saint-Valentin", "your Valentine's menu"]),
    m("feteDesMeres", "table", ["On emmène sa mère déjeuner ce dimanche-là, souvent en famille.", "People take their mother out to lunch that Sunday, often as a family."], ["ton menu de la fête des mères", "your Mother's Day menu"]),
    m("noel", "commande", ["Les repas de fête se commandent à l'avance : dire tôt ce que tu prépares aide tout le monde à s'organiser.", "Festive meals are ordered ahead: saying early what you're preparing helps everyone plan."], ["ta carte des fêtes", "your festive menu"], { si: ["traiteur*", "a emporter"] }),
    m("reveillon", "table", ["Le dîner du 31 se réserve des semaines avant.", "Dinner on the 31st is booked weeks ahead."], ["ton menu du réveillon", "your New Year's Eve menu"]),
    m("printemps", "table", ["Aux premiers beaux jours, on cherche une place dehors.", "On the first fine days, people look for a table outside."], ["ta terrasse", "your terrace"], { si: ["terrasse*"] }),
  ] },

  { cle: "cafe-lieu", nom: ["café, salon de thé", "café, tea room"], pour: "services", mots: ["cafe", "salon de the", "coffee shop", "brunch*", "torref*", "gouter*"], moments: [
    m("feteDesMeres", "table", ["Un goûter ou un brunch en famille : une jolie façon de fêter sa mère.", "Afternoon tea or brunch with the family: a lovely way to celebrate a mother."], ["ta table de la fête des mères", "your Mother's Day table"]),
    m("epiphanie", "gourmand", ["En janvier, on partage une galette avec une boisson chaude.", "In January, people share a galette with a hot drink."], ["ta galette à partager", "your galette to share"]),
    m("printemps", "table", ["Aux premiers beaux jours, on cherche une place dehors.", "On the first fine days, people look for a table outside."], ["ta terrasse", "your terrace"], { si: ["terrasse*"] }),
  ] },

  { cle: "bijoux", nom: ["bijoux", "jewellery"], pour: "produits", mots: ["bijou*", "joaill*", "bague*", "collier*", "bracelet*", "boucle* d'oreille*", "pendentif*", "alliance*"], moments: [
    m("noel", "cadeau", ["Un bijou se choisit avec soin : montrer tes pièces tôt laisse le temps de trouver la bonne.", "Jewellery is chosen with care: showing your pieces early leaves time to find the right one."], ["les pièces à offrir à Noël", "the pieces to give at Christmas"]),
    m("saintValentin", "cadeau", ["On cherche un cadeau qui reste : un bijou en est un.", "People look for a gift that lasts: jewellery is one."], ["tes bijoux de la Saint-Valentin", "your Valentine's jewellery"]),
    m("feteDesMeres", "cadeau", ["Un bijou qu'elle portera longtemps, avec une belle histoire à raconter.", "A piece she'll wear for years, with a lovely story to tell."], ["les bijoux à offrir à sa mère", "the jewellery to give a mother"]),
    m("feteDesGrandsMeres", "cadeau", ["Peu de marques y pensent, et c'est un joli moment pour offrir.", "Few brands think of it, and it's a lovely time to give."], ["une idée pour les grands-mères", "an idea for grandmothers"]),
  ] },
  { cle: "cosmetique", nom: ["cosmétique, soin", "cosmetics"], pour: "produits", mots: ["cosmetique*", "savon*", "parfum*", "shampoing*", "creme* visage", "creme* pour le visage", "huile* essentielle*", "soin* du visage", "soin* de la peau", "maquillage", "serum*", "baume*"], moments: [
    m("noel", "cadeau", ["Un coffret de soins s'offre facilement : reste à le montrer tôt.", "A care gift set is easy to give: it just needs to be shown early."], ["tes coffrets de Noël", "your Christmas gift sets"]),
    m("feteDesMeres", "cadeau", ["Un moment rien que pour elle : c'est ce qu'on veut lui offrir.", "A moment just for her: that's what people want to give."], ["ton coffret de la fête des mères", "your Mother's Day gift set"]),
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
    m("saintValentin", "cadeau", ["Un parfum, un soin : des cadeaux qu'on choisit pour quelqu'un.", "A fragrance, a treatment: gifts chosen for someone."], ["tes idées de la Saint-Valentin", "your Valentine's ideas"], { si: ["parfum*", "bougie*", "massage*"] }),
  ] },
  { cle: "cuir", nom: ["maroquinerie", "leather goods"], pour: "produits", mots: ["maroquin*", "cuir*", "sellier*", "portefeuille*", "ceinture*", "porte-carte*", "cartable*", "sac* en cuir"], moments: [
    m("noel", "cadeau", ["Un objet en cuir se garde des années : c'est un cadeau dont on se souvient.", "A leather piece is kept for years: a gift people remember."], ["les pièces à offrir à Noël", "the pieces to give at Christmas"]),
    m("feteDesPeres", "cadeau", ["Un portefeuille, une ceinture : on cherche un beau cadeau pour son père, et on ne sait pas toujours quoi.", "A wallet, a belt: people want a beautiful gift for their father and don't always know what."], ["les pièces à offrir à son père", "the pieces to give a father"]),
    m("feteDesMeres", "cadeau", ["Un sac ou une pochette qu'elle gardera longtemps.", "A bag or pouch she'll keep for years."], ["les pièces à offrir à sa mère", "the pieces to give a mother"]),
    m("rentree", "reprise", ["En septembre, on change de sac et on repart du bon pied.", "In September, people change bags and start afresh."], ["les sacs de tous les jours", "the everyday bags"], { si: ["sac", "cartable*", "besace*"] }),
  ] },
  { cle: "fait-main", nom: ["création faite main", "handmade craft"], pour: "produits", mots: ["fait* main", "fait* a la main", "ceram*", "poterie*", "potier*", "ebenist*", "verrier*", "tissage*", "tisserand*", "artisan d'art", "artisanat*", "gravure*", "broderie*", "macrame*", "tricot*", "couture*", "gres"], moments: [
    m("noel", "cadeau", ["Une pièce faite à la main prend du temps : ceux qui choisissent tôt sont sûrs de l'avoir.", "A handmade piece takes time: those who choose early are sure to get it."], ["les pièces à offrir à Noël", "the pieces to give at Christmas"]),
    m("feteDesMeres", "cadeau", ["Une pièce unique, faite de tes mains : voilà un cadeau qu'on n'offre pas deux fois.", "A one-off piece made by hand: a gift you don't give twice."], ["les pièces à offrir à sa mère", "the pieces to give a mother"]),
    m("saintValentin", "cadeau", ["On cherche un cadeau qui ne ressemble à aucun autre.", "People look for a gift like no other."], ["les pièces à offrir à deux", "the pieces to give to a loved one"]),
    m("feteDesPeres", "cadeau", ["On manque souvent d'idées pour un père : une belle pièce faite main en est une.", "People often run out of ideas for a father: a beautiful handmade piece is one."], ["les pièces à offrir à son père", "the pieces to give a father"]),
  ] },
  { cle: "animaux", nom: ["produits pour animaux", "pet products"], pour: "produits", mots: ["chien*", "chat", "chaton*", "chiot*", "pour animaux", "animaux de compagnie", "animalerie*", "croquette*", "litiere*", "gamelle*", "laisse*", "aquarium*", "equitation", "cavalier*"], moments: [
    m("noel", "cadeau", ["Leur compagnon fait partie de la famille : lui aussi a son cadeau.", "Their companion is part of the family: it gets a gift too."], ["les cadeaux pour leur animal", "the gifts for their pet"]),
    m("journeeDesAnimaux", "reprise", ["Une journée entière pour parler d'eux, le 4 octobre.", "A whole day to talk about them, on 4 October."], ["ce qui fait du bien à leur animal", "what's good for their pet"]),
    m("premieresChaleurs", "reprise", ["Eux aussi souffrent de la chaleur : tes conseils servent à ce moment-là.", "They suffer from the heat too: that's when your advice helps."], ["ce qui les aide quand il fait chaud", "what helps them in the heat"]),
  ] },
  { cle: "enfants", nom: ["enfants, jouets", "children, toys"], pour: "produits", mots: ["jouet*", "peluche*", "jeux de societe", "jeux educatifs", "jeux pour enfants", "puericulture", "bebe*", "poussette*", "doudou*", "vetements enfant*", "montessori"], moments: [
    m("noel", "cadeau", ["C'est la liste au Père Noël : les parents choisissent bien avant le 24.", "It's the letter to Santa: parents choose well before the 24th."], ["les cadeaux de la liste de Noël", "the gifts for the Christmas list"]),
    m("rentree", "reprise", ["Nouvelle classe, nouveau rythme : les familles s'équipent.", "New class, new rhythm: families stock up."], ["ce qu'il faut pour la rentrée", "what's needed for back to school"]),
    m("vendrediNoir", "vendrediNoir", ["Beaucoup de parents font leurs achats de Noël ce week-end-là. Tu choisis d'y être ou non, avec de vraies baisses.", "Many parents do their Christmas shopping that weekend. You choose whether to take part, with real price cuts."], ["tes offres du vendredi noir", "your Black Friday offers"]),
  ] },
  { cle: "jardin", nom: ["jardin, plantes", "garden, plants"], pour: "produits", mots: ["jardin*", "graines", "semence*", "plantes", "pepinier*", "arbuste*", "terreau*", "potager*", "rosier*", "bulbe*"], moments: [
    m("printemps", "conseil", ["On ressort au jardin, et on se demande quoi planter.", "People go back to the garden and wonder what to plant."], ["ce qu'on plante au printemps", "what to plant in spring"], { conseil: ["quoi planter maintenant, et comment", "what to plant now, and how"] }),
    m("sainteCatherine", "conseil", ["« À la Sainte-Catherine, tout bois prend racine » : c'est le moment des arbres et des arbustes.", "The old French saying goes that everything takes root on Saint Catherine's Day: it's time for trees and shrubs."], ["les arbres et les arbustes à planter", "the trees and shrubs to plant"], { conseil: ["pourquoi planter un arbre en novembre", "why plant a tree in November"] }),
    m("feteDesMeres", "cadeau", ["Une plante dure plus longtemps qu'un bouquet.", "A plant lasts longer than a bouquet."], ["les plantes à offrir", "the plants to give"]),
  ] },
  { cle: "velo-boutique", nom: ["vélo", "bikes"], pour: "produits", mots: ["velo*", "cycliste*", "cyclisme", "trottinette*", "vtt", "sacoche*"], moments: [
    m("printemps", "reprise", ["On ressort son vélo aux beaux jours, et on s'aperçoit de ce qui manque.", "Bikes come out with the fine days, and people notice what's missing."], ["ce qu'il faut pour rouler", "what you need to ride"]),
    m("rentree", "reprise", ["En septembre, beaucoup essaient d'aller au travail à vélo.", "In September, many try cycling to work."], ["ce qu'il faut pour aller travailler à vélo", "what you need to cycle to work"]),
    m("noel", "cadeau", ["On cherche quoi offrir à celui qui ne quitte pas son vélo.", "People wonder what to give someone who never leaves their bike."], ["les cadeaux pour ceux qui roulent", "the gifts for those who ride"]),
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
  ] },
  { cle: "sport", nom: ["sport", "sport"], pour: "produits", mots: ["yoga", "pilates", "fitness", "running", "course a pied", "musculation", "sport*", "randonnee*", "surf", "escalade", "legging*", "brassiere*"], moments: [
    m("nouvelleAnnee", "reprise", ["En janvier, on se promet de bouger : c'est le moment de donner envie, sans faire la leçon.", "In January people promise themselves to move: it's time to inspire, without lecturing."], ["ce qu'il faut pour s'y remettre", "what you need to get going again"]),
    m("rentree", "reprise", ["En septembre, on reprend ses habitudes, et le sport avec.", "In September people get back to their routines, sport included."], ["ce qu'il faut pour reprendre", "what you need to start again"]),
    m("noel", "cadeau", ["On cherche un cadeau utile pour celui ou celle qui fait du sport.", "People look for a useful gift for someone who does sport."], ["les cadeaux pour ceux qui bougent", "the gifts for active people"]),
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
    m("soldesEte", "soldes", ["Les soldes d'été font de la place avant la rentrée.", "The summer sales make room before September."], ["tes soldes d'été", "your summer sales"]),
  ] },
  { cle: "mode", nom: ["mode", "fashion"], pour: "produits", mots: ["vetement*", "robe*", "chemise*", "pantalon*", "manteau*", "pret-a-porter", "lingerie", "maillot* de bain", "chaussure*", "basket*", "sac* a main", "chapeau*", "foulard*", "echarpe*", "marque de mode", "mode feminine", "mode masculine", "mode enfant*", "t-shirt*", "tee-shirt*", "pull*", "sweat*", "streetwear"], moments: [
    m("soldesHiver", "soldes", ["Tes clients attendent les soldes : autant leur dire tôt ce qui les attend chez toi.", "Your customers are waiting for the sales: tell them early what to expect from you."], ["tes soldes d'hiver", "your winter sales"]),
    m("soldesEte", "soldes", ["Tes clients attendent les soldes : autant leur dire tôt ce qui les attend chez toi.", "Your customers are waiting for the sales: tell them early what to expect from you."], ["tes soldes d'été", "your summer sales"]),
    m("noel", "cadeau", ["Un vêtement s'offre quand on sait lequel choisir : aide-les.", "Clothes make great gifts when you know which to pick: help them choose."], ["les pièces à offrir à Noël", "the pieces to give at Christmas"]),
    m("rentree", "reprise", ["On range l'été et on refait sa garde-robe.", "Summer goes away and people refresh their wardrobe."], ["ta collection d'automne", "your autumn collection"]),
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
  ] },
  { cle: "high-tech", nom: ["high-tech", "tech"], pour: "produits", mots: ["telephone*", "smartphone*", "ordinateur*", "casque* audio", "ecouteur*", "enceinte* bluetooth", "coque*", "objet* connecte*", "jeux video", "chargeur*", "high-tech", "informatique"], moments: [
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
    m("noel", "cadeau", ["On compare beaucoup avant d'offrir : tes explications simples font la différence.", "People compare a lot before giving: your simple explanations make the difference."], ["tes idées cadeaux de Noël", "your Christmas gift ideas"]),
    m("rentree", "reprise", ["Études, bureau : on s'équipe en septembre.", "Studies, office: people gear up in September."], ["ce qu'il faut pour la rentrée", "what's needed in September"]),
    m("soldesHiver", "soldes", ["Tes clients attendent les soldes : autant leur dire tôt ce qui les attend chez toi.", "Your customers are waiting for the sales: tell them early what to expect from you."], ["tes soldes d'hiver", "your winter sales"]),
  ] },
  { cle: "livres-papeterie", nom: ["livres, papeterie", "books, stationery"], pour: "produits", mots: ["librairie*", "papeterie*", "carnet*", "agenda*", "bande* dessinee*", "roman", "stylo*", "affiche", "carterie"], moments: [
    m("noel", "cadeau", ["Un livre ou un beau carnet : on sait toujours à qui l'offrir.", "A book or a beautiful notebook: you always know who to give it to."], ["tes idées à offrir à Noël", "your gift ideas for Christmas"]),
    m("rentree", "reprise", ["Un carnet neuf, un agenda : on aime commencer septembre avec du beau.", "A new notebook, a diary: people like to start September with something beautiful."], ["ce qu'il faut pour la rentrée", "what's needed in September"]),
    m("feteDesMeres", "cadeau", ["Un cadeau qui parle à celle qui le reçoit.", "A gift that speaks to the one who receives it."], ["une idée pour sa mère", "an idea for a mother"]),
  ] },
  { cle: "maison", nom: ["maison, décoration", "home, decoration"], pour: "produits", mots: ["decoration*", "deco", "meuble*", "luminaire*", "lampe*", "vaisselle", "linge de maison", "linge de lit", "bougie*", "tapis", "coussin*", "ustensile*", "couteau*", "casserole*", "poele*", "arts de la table", "cuisine"], moments: [
    m("noel", "cadeau", ["On offre pour la maison, et on dresse une belle table : deux raisons de te montrer.", "People give gifts for the home and set a beautiful table: two reasons to show yourself."], ["tes idées de Noël pour la maison", "your Christmas ideas for the home"]),
    m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
    m("soldesHiver", "soldes", ["En janvier, on se remet bien chez soi, et les soldes tombent à pic.", "In January people settle back in at home, and the sales come at the right time."], ["tes soldes d'hiver", "your winter sales"]),
    m("feteDesMeres", "cadeau", ["Un bel objet pour la maison, qu'elle verra tous les jours.", "A beautiful object for the home, that she'll see every day."], ["les objets à offrir à sa mère", "the objects to give a mother"]),
    m("soldesEte", "soldes", ["Les soldes d'été font de la place pour tes nouveautés.", "The summer sales make room for your new pieces."], ["tes soldes d'été", "your summer sales"]),
  ] },
  { cle: "epicerie", nom: ["épicerie, boissons", "fine food, drinks"], pour: "produits", mots: ["epicerie*", "confiture*", "miel", "huile* d'olive", "vin", "caviste*", "biere*", "conserve*", "fromage*", "charcut*", "epice", "cafe", "torref*", "infusion*", "tisane*", "thes", "sirop*", "spiritueux", "aperitif*", "terroir*", "biscuit*", "gourmand*", "gourmet*"], moments: [
    m("noel", "cadeau", ["On offre de bonnes choses et on reçoit du monde : un coffret tout prêt aide à choisir.", "People give good things and have guests over: a ready-made gift box helps them choose."], ["un coffret à offrir à Noël", "a gift box for Christmas"]),
    m("feteDesPeres", "cadeau", ["Quelque chose de bon, à partager : un cadeau facile à choisir pour un père.", "Something good, to share: an easy gift to choose for a father."], ["un coffret pour les pères", "a gift box for fathers"]),
    m("feteDesMeres", "cadeau", ["Un petit plaisir de tous les jours, bien emballé.", "A little everyday pleasure, beautifully wrapped."], ["un coffret pour les mères", "a gift box for mothers"]),
  ] },

  { cle: "plombier", nom: ["plombier, chauffagiste", "plumber, heating engineer"], pour: "services", mots: ["plomb*", "chauffag*", "chaudiere*", "climatis*", "pompe* a chaleur", "ramon*", "sanitaire*", "fuite*"], moments: [
    m("premiersFroids", "travaux", ["Aux premiers froids, tout le monde rallume en même temps, et les pannes arrivent ensemble. Ceux que tu vois avant passent un hiver tranquille.", "On the first cold days everyone switches the heating on at once, and breakdowns come together. Those you see earlier get a quiet winter."], ["l'entretien du chauffage", "heating maintenance"], { conseil: ["ce qu'il faut vérifier avant de rallumer son chauffage", "what to check before switching the heating back on"] }),
    m("premieresChaleurs", "travaux", ["Une climatisation se pose avant les chaleurs, pas pendant.", "Air conditioning is installed before the heat, not during it."], ["la pose et l'entretien de la climatisation", "air-conditioning installation and servicing"], { conseil: ["ce qu'il faut nettoyer avant de rallumer sa climatisation", "what to clean before switching the air conditioning back on"], si: ["climatis*", "pompe* a chaleur"] }),
    m("departsEnVacances", "travaux", ["Avant de partir, on pense à la valise, rarement à la vanne d'arrivée d'eau.", "Before leaving, people think of the suitcase, rarely of the water valve."], ["tes interventions rapides", "your quick call-outs"], { conseil: ["les gestes simples avant de fermer la maison pour l'été", "the simple steps before closing the house for summer"] }),
  ] },
  { cle: "electricien", nom: ["électricien", "electrician"], pour: "services", mots: ["electricien*", "electricite", "tableau* electrique*", "borne* de recharge", "domotique", "depannage electrique", "installation* electrique*", "mise* aux normes"], moments: [
    m("premiersFroids", "travaux", ["Quand on rallume les radiateurs, une installation fatiguée se fait remarquer.", "When radiators go back on, a tired installation makes itself known."], ["la vérification de l'installation", "checking the installation"], { conseil: ["les signes d'une installation à faire vérifier", "the signs that an installation needs checking"] }),
    m("departsEnVacances", "travaux", ["On part l'esprit tranquille quand la maison est en sécurité.", "People leave with peace of mind when the house is safe."], ["la mise en sécurité de la maison", "making the house safe"], { conseil: ["ce qu'on débranche avant de partir, et ce qu'on laisse allumé", "what to unplug before leaving, and what to leave on"] }),
  ] },
  { cle: "exterieur", nom: ["toiture, façade, jardin", "roofing, facades, gardens"], pour: "services", mots: ["couvreur*", "toiture*", "zinguer*", "gouttiere*", "paysag*", "facade*", "facadier*", "elagu*", "jardinier*", "entretien de jardin*", "pisciniste*", "construction de piscine*", "entretien de piscine*", "cloture*", "terrassement"], moments: [
    m("printemps", "travaux", ["Aux beaux jours, on regarde sa maison du dehors, et on appelle pour les travaux de l'été.", "With the fine days, people look at their house from outside and call about summer works."], ["tes chantiers d'extérieur", "your outdoor jobs"], { conseil: ["ce qu'il faut regarder dehors après l'hiver", "what to check outside after winter"] }),
    m("premiersFroids", "travaux", ["La pluie et le vent trouvent toujours le point faible : autant passer avant.", "Rain and wind always find the weak spot: better to come first."], ["la vérification avant l'hiver", "the check before winter"], { conseil: ["ce qu'il faut faire vérifier avant les pluies d'automne", "what to have checked before the autumn rains"] }),
  ] },
  { cle: "serrurier", nom: ["serrurier", "locksmith"], pour: "services", mots: ["serrur*", "blindage*", "porte* blindee*", "ouverture* de porte*"], moments: [
    m("departsEnVacances", "travaux", ["Avant de fermer pour deux semaines, on pense enfin à sa serrure.", "Before closing up for two weeks, people finally think of their lock."], ["la vérification des portes et des serrures", "checking doors and locks"], { conseil: ["comment savoir si sa serrure protège encore", "how to tell whether a lock still protects"] }),
  ] },
  { cle: "batiment", nom: ["travaux du bâtiment", "building works"], pour: "services", mots: ["macon*", "menuis*", "peintre* en batiment", "peintre* decorateur*", "peinture interieure", "ravalement*", "plaquiste*", "carrel*", "renovation*", "isolation*", "parquet*", "cuisiniste*", "charpent*", "artisan* du batiment", "salle* de bain*", "volet*", "porte* de garage", "portail*", "travaux"], moments: [
    m("printemps", "travaux", ["Au printemps, on se décide pour les travaux qu'on repousse depuis l'hiver.", "In spring, people decide on the works they put off all winter."], ["tes derniers chantiers", "your latest jobs"], { conseil: ["par quoi commencer quand on veut refaire une pièce", "where to start when redoing a room"] }),
    m("premiersFroids", "travaux", ["Au premier froid, on sent les courants d'air.", "On the first cold day, people feel the draughts."], ["l'isolation et les fenêtres", "insulation and windows"], { conseil: ["comment repérer par où passe le froid", "how to find where the cold gets in"], si: ["isolation*", "fenetre*", "menuis*"] }),
    m("rentree", "travaux", ["En septembre, on veut être bien chez soi avant l'hiver.", "In September, people want to feel good at home before winter."], ["les travaux à finir avant Noël", "the works to finish before Christmas"], { conseil: ["combien de temps prend un chantier, étape par étape", "how long a job takes, step by step"] }),
  ] },
  { cle: "coiffure-beaute", nom: ["coiffure, beauté", "hair and beauty"], pour: "services", mots: ["coiff*", "barbier*", "barbe*", "institut de beaute", "estheti*", "onglerie*", "ongles", "manucure*", "epilation*", "maquill*", "cils", "coloration*", "balayage*", "soin* du visage"], moments: [
    m("noel", "rendezvous", ["Avant les fêtes, tout le monde veut être beau la même semaine.", "Before the holidays, everyone wants to look good the same week."], ["tes rendez-vous d'avant les fêtes", "your pre-holiday appointments"]),
    m("feteDesMeres", "rendezvous", ["Une carte cadeau, c'est du temps pour elle.", "A gift card is time just for her."], ["tes cartes cadeaux", "your gift cards"]),
    m("feteDesPeres", "rendezvous", ["Une coupe et une barbe faites par toi : un cadeau qu'il ne s'offre pas.", "A haircut and beard trim by you: a gift he won't buy himself."], ["tes cartes cadeaux pour les pères", "your gift cards for fathers"], { si: ["barb*", "homme*"] }),
    m("premieresChaleurs", "rendezvous", ["Avant l'été, on prend soin de soi.", "Before summer, people take care of themselves."], ["tes soins d'avant l'été", "your pre-summer treatments"]),
    m("saintValentin", "rendezvous", ["On se prépare pour un dîner, ou on offre un moment.", "People get ready for a dinner, or give a treat."], ["tes rendez-vous de la Saint-Valentin", "your Valentine's appointments"]),
  ] },
  { cle: "immobilier", nom: ["immobilier", "real estate"], pour: "services", mots: ["immobili*", "agence immobiliere", "gestion locative", "maisons a vendre", "appartements a vendre", "vente de biens"], moments: [
    m("printemps", "conseil", ["Au printemps, les maisons se montrent sous leur meilleur jour, et les projets se décident.", "In spring, houses look their best and projects get decided."], ["un bien à vendre", "a property for sale"], { conseil: ["par quoi commencer avant de vendre", "where to start before selling"] }),
    m("rentree", "conseil", ["En septembre, ceux qui ont réfléchi tout l'été appellent.", "In September, those who spent the summer thinking call."], ["un bien vendu ou à vendre", "a property sold or for sale"], { conseil: ["comment bien estimer sa maison", "how to value a house properly"] }),
  ] },
  { cle: "architecte", nom: ["architecture, intérieur", "architecture, interiors"], pour: "services", mots: ["architect*", "decorat* d'interieur", "decoration d'interieur", "maitrise d'oeuvre", "design d'interieur"], moments: [
    m("nouvelleAnnee", "conseil", ["En janvier, on décide des projets de l'année : une maison à agrandir, une pièce à repenser.", "In January, people decide on the year's projects: a house to extend, a room to rethink."], ["un de tes projets", "one of your projects"], { conseil: ["quand commencer pour habiter l'année suivante", "when to start in order to move in the following year"] }),
    m("rentree", "conseil", ["En septembre, on veut lancer pour de bon le projet imaginé pendant l'été.", "In September, people want to launch the project imagined over the summer."], ["un de tes projets", "one of your projects"], { conseil: ["comment se passe un projet, du premier dessin aux clés", "how a project goes, from the first sketch to the keys"] }),
  ] },
  { cle: "velo-atelier", nom: ["réparation de vélos", "bike repair"], pour: "services", mots: ["velo*", "reparation de cycles", "trottinette*"], moments: [
    m("printemps", "rendezvous", ["On ressort les vélos aux beaux jours, tous en même temps.", "Bikes come out with the fine days, all at once."], ["ta révision de printemps", "your spring service"]),
    m("rentree", "rendezvous", ["En septembre, beaucoup essaient d'aller au travail à vélo.", "In September, many try cycling to work."], ["la remise en état avant la rentrée", "the tune-up before September"]),
    m("premiersFroids", "rendezvous", ["La nuit tombe tôt : éclairage et freins comptent plus que jamais.", "It gets dark early: lights and brakes matter more than ever."], ["la vérification de l'éclairage et des freins", "checking lights and brakes"]),
  ] },
  { cle: "garage", nom: ["garage", "garage"], pour: "services", mots: ["garage", "garagiste*", "mecanicien*", "mecanique", "carross*", "pneu*", "vidange*", "automobile*", "voiture*", "controle technique"], moments: [
    m("departsEnVacances", "rendezvous", ["On prend la route avec toute la famille : c'est le moment de faire vérifier sa voiture.", "The whole family hits the road: it's time to get the car checked."], ["le contrôle avant le départ", "the pre-trip check"]),
    m("premiersFroids", "rendezvous", ["Batterie, pneus, essuie-glaces : le premier froid choisit les voitures qui ne démarrent pas.", "Battery, tyres, wipers: the first cold picks the cars that won't start."], ["la vérification d'avant l'hiver", "the pre-winter check"]),
  ] },
  { cle: "photographe", nom: ["photographe, vidéaste", "photographer"], pour: "services", mots: ["photograph*", "videaste*", "seance* photo*", "reportage* photo*", "portrait*"], moments: [
    m("mariages", "conseil", ["Les mariages de l'an prochain se réservent à l'automne.", "Next year's weddings are booked in autumn."], ["un mariage que tu as photographié", "a wedding you photographed"], { conseil: ["quand réserver son photographe de mariage", "when to book a wedding photographer"], si: ["mariage*"] }),
    m("noel", "rendezvous", ["Une séance en famille maintenant, et les photos sont prêtes à offrir.", "A family session now, and the photos are ready to give."], ["tes séances en famille", "your family sessions"], { sauf: PHOTO_DE_METIER }),
    m("feteDesMeres", "rendezvous", ["Une photo de ses enfants : le cadeau qu'une mère garde.", "A photo of her children: the gift a mother keeps."], ["tes séances en famille", "your family sessions"], { sauf: PHOTO_DE_METIER }),
    m("rentree", "conseil", ["En septembre, les entreprises refont leurs portraits et leurs images.", "In September, companies refresh their portraits and images."], ["un reportage fait pour une entreprise", "a shoot done for a company"], { conseil: ["comment se prépare une séance de portraits", "how to prepare a portrait session"], si: ["entreprise*", "professionnel*", "corporate"] }),
  ] },
  { cle: "evenement", nom: ["mariages, réceptions", "weddings, events"], pour: "services", mots: ["mariage*", "evenementiel*", "wedding*", "dj", "animation de soiree*", "location de salle*", "salle* de reception", "lieu* de reception"], moments: [
    m("mariages", "conseil", ["Les mariages de l'an prochain se décident à l'automne : les dates partent vite.", "Next year's weddings are decided in autumn: dates go fast."], ["une fête que tu as réussie", "a celebration you made a success"], { conseil: ["par quoi commencer quand on prépare un mariage", "where to start when planning a wedding"] }),
    m("reveillon", "commande", ["Entreprises et familles cherchent encore un lieu ou une animation pour les fêtes.", "Companies and families are still looking for a venue or entertainment for the holidays."], ["tes soirées de fin d'année", "your end-of-year parties"], { si: ["soiree*", "dj", "animation*", "salle*"] }),
  ] },
  { cle: "hebergement", nom: ["gîte, hôtel", "guest house, hotel"], pour: "services", mots: ["gite*", "chambre* d'hote*", "hotel*", "camping*", "location* saisonniere*", "maison* d'hotes", "sejour*", "hebergement*"], moments: [
    m("saintValentin", "rendezvous", ["Un week-end à deux s'offre et se réserve à l'avance.", "A weekend for two is given and booked ahead."], ["ton week-end à deux", "your weekend for two"]),
    m("printemps", "rendezvous", ["Avec les jours fériés de mai, on cherche où partir quelques jours.", "With the public holidays in May, people look for a few days away."], ["tes séjours de printemps", "your spring stays"]),
    m("departsEnVacances", "rendezvous", ["Il y a toujours des vacances décidées au dernier moment.", "Some holidays are always decided at the last minute."], ["tes dernières semaines d'été", "your last summer weeks"]),
    m("reveillon", "rendezvous", ["Passer le Nouvel An ailleurs, ça se réserve.", "Spending New Year's somewhere else needs booking."], ["ton séjour du Nouvel An", "your New Year's stay"]),
  ] },
  { cle: "soin-des-animaux", nom: ["soin et garde d'animaux", "pet care"], pour: "services", mots: ["toilett*", "pension* canine*", "pension* pour animaux", "educat* canin*", "chien*", "chat", "animaux"], moments: [
    m("premieresChaleurs", "rendezvous", ["Quand il fait chaud, leur poil compte : on s'en occupe avant.", "When it's hot, their coat matters: it's best dealt with before."], ["ton rendez-vous d'avant l'été", "your pre-summer appointment"]),
    m("noel", "rendezvous", ["Leur compagnon aussi se prépare pour les fêtes.", "Their companion gets ready for the holidays too."], ["tes rendez-vous d'avant les fêtes", "your pre-holiday appointments"]),
    m("journeeDesAnimaux", "conseil", ["Une journée entière pour parler d'eux, le 4 octobre.", "A whole day to talk about them, on 4 October."], ["un animal dont tu t'es bien occupé", "a pet you took good care of"], { conseil: ["le geste simple qui leur fait du bien", "the simple gesture that does them good"] }),
    m("departsEnVacances", "rendezvous", ["Avant de partir, on cherche quelqu'un de confiance pour son animal.", "Before leaving, people look for someone they trust with their pet."], ["tes places de garde pour l'été", "your summer boarding places"], { si: ["pension*", "garde"] }),
  ] },
  { cle: "bien-etre", nom: ["coach, bien-être", "coaching, well-being"], pour: "services", mots: ["coach*", "yoga", "pilates", "meditation*", "sophrolog*", "naturopath*", "massage*", "bien-etre", "developpement personnel", "salle de sport", "remise en forme", "reflexolog*", "hypno*", "relaxation"], moments: [
    m("nouvelleAnnee", "depart", ["En janvier, on veut changer quelque chose, et on cherche quelqu'un pour l'aider.", "In January people want to change something and look for someone to help."], ["une séance avec toi", "a session with you"]),
    m("rentree", "depart", ["En septembre, on reprend un rythme : c'est là qu'on s'inscrit.", "In September people settle into a rhythm: that's when they sign up."], ["une séance avec toi", "a session with you"]),
    m("feteDesMeres", "rendezvous", ["Une heure rien que pour elle : le cadeau qu'elle ne s'offre pas.", "An hour just for her: the gift she won't buy herself."], ["tes cartes cadeaux", "your gift cards"], { si: ["massage*", "bien-etre", "soin*", "reflexolog*"] }),
    m("noel", "rendezvous", ["Offrir un moment de calme, dans une période qui en manque.", "Giving a moment of calm, in a season that lacks it."], ["tes cartes cadeaux", "your gift cards"], { si: ["massage*", "bien-etre", "soin*", "reflexolog*"] }),
  ] },
  { cle: "cours", nom: ["cours, formation", "lessons, training"], pour: "services", mots: ["formation*", "formateur*", "formatrice*", "cours particulier*", "cours de", "cours d'*", "soutien scolaire", "professeur*", "auto-ecole*", "ecole de*", "ateliers creatifs", "stage*"], moments: [
    m("rentree", "depart", ["En septembre, on choisit ses activités de l'année.", "In September, people choose their activities for the year."], ["un premier cours", "a first lesson"]),
    m("nouvelleAnnee", "depart", ["En janvier, on a envie d'apprendre quelque chose de nouveau.", "In January, people want to learn something new."], ["un premier cours", "a first lesson"]),
  ] },
  { cle: "aide-a-domicile", nom: ["aide à domicile, ménage", "home help, cleaning"], pour: "services", mots: ["aide* a domicile", "aide menager*", "menage*", "services a la personne", "garde d'enfant*", "repassage", "nettoyage*", "femme de menage"], moments: [
    m("rentree", "rendezvous", ["En septembre, les familles s'organisent pour toute l'année.", "In September, families get organised for the whole year."], ["tes créneaux de la rentrée", "your September slots"]),
    m("printemps", "rendezvous", ["C'est le moment du grand ménage : beaucoup aimeraient de l'aide.", "It's spring-cleaning time: many would love some help."], ["ton grand ménage de printemps", "your spring clean"], { si: ["menage*", "nettoyage*"] }),
  ] },
  { cle: "reparation", nom: ["réparation, retouche", "repairs, alterations"], pour: "services", mots: ["repar*", "cordonn*", "horlog*", "retouche*", "depann*", "restauration de meubles", "tapissier*"], moments: [
    m("rentree", "rendezvous", ["En septembre, on remet ses affaires en état plutôt que d'en racheter.", "In September, people get their things repaired rather than buying new."], ["ce que tu remets à neuf", "what you make as good as new"]),
    m("premiersFroids", "rendezvous", ["On ressort les bottes et les manteaux, et on voit ce qu'il faut réparer.", "Boots and coats come out, and people see what needs repairing."], ["tes réparations d'avant l'hiver", "your pre-winter repairs"], { si: ["cordonn*", "chaussure*", "retouche*", "manteau*"] }),
  ] },
  { cle: "conseil", nom: ["conseil, services aux entreprises", "consulting, business services"], pour: "services", mots: ["consultant*", "conseil* aux entreprises", "conseil* en*", "agence web", "agence de communication", "graphiste*", "developpeur*", "freelance*", "comptab*", "marketing", "referencement", "ressources humaines", "site* internet", "communication"], moments: [
    m("nouvelleAnnee", "conseil", ["En janvier, les budgets sont neufs et les projets se lancent.", "In January, budgets are fresh and projects get launched."], ["un travail fait pour un client", "a job done for a client"], { conseil: ["par quoi commencer cette année", "where to start this year"] }),
    m("rentree", "conseil", ["En septembre, on rouvre les dossiers laissés avant l'été.", "In September, people reopen the files left before summer."], ["un travail fait pour un client", "a job done for a client"], { conseil: ["ce qu'on peut encore finir avant la fin de l'année", "what can still be finished before the end of the year"] }),
  ] },
];
/** Une boutique dont le métier n'est pas reconnu : les deux moments où l'on achète partout. Un service inconnu n'a rien. */
const BOUTIQUE: Metier = { cle: "boutique", nom: ["boutique en ligne", "online store"], pour: "produits", mots: [], moments: [
  m("noel", "cadeau", ["C'est la période où l'on cherche des idées à offrir : montre les tiennes tôt.", "It's the time people look for gift ideas: show yours early."], ["tes idées cadeaux de Noël", "your Christmas gift ideas"]),
  m("vendrediNoir", "vendrediNoir", PROMOS, ["tes offres du vendredi noir", "your Black Friday offers"]),
] };

/** Quand ses mots ne disent rien, le secteur qu'il a choisi (`project-types.ts`) ; « conseil » mêle avocats et comptables : rien. */
const DU_SECTEUR: Record<string, string> = { beaute: "cosmetique", mode: "mode", bijoux: "bijoux", maison: "maison", hightech: "high-tech", sport: "sport", alimentation: "epicerie", enfants: "enfants", animaux: "animaux", artisanat: "fait-main", batiment: "batiment", bienetre: "coiffure-beaute", coaching: "bien-etre", restauration: "restaurant", immobilier: "immobilier", formation: "cours", evenementiel: "evenement", domicile: "aide-a-domicile", agence: "conseil" };

const lus = new Map<string, RegExp>();
/** Le mot est-il dans ce texte sans accents ? Une étoile vaut la suite d'un mot (« composition* florale* ») ; le pluriel est compris. */
export function contient(texte: string, mot: string): boolean {
  let r = lus.get(mot);
  if (!r) lus.set(mot, (r = new RegExp(`(?<![\\p{L}])${plat(mot).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "\\p{L}*")}(?:s|x)?(?![\\p{L}])`, "u")));
  return r.test(texte);
}

export type Activite = { activite: string; business?: string | null; secteur?: string | null };
/** Son métier, d'après les mots de son activité, puis son secteur. `null` : rien à proposer (un service que le Studio ne reconnaît pas). */
export function metierDe(o: Activite): Metier | null {
  const t = plat(o.activite), genre = o.business === "services" ? "services" : o.business === "products" ? "produits" : null, siens = METIERS.filter((x) => x.pour === "tous" || !genre || x.pour === genre);
  if (!t.trim()) return null;
  const vus = siens.map((x) => ({ x, n: x.mots.filter((mot) => contient(t, mot)).length })).filter((v) => v.n);
  // Un médecin qui parle aussi de sport reste un médecin : la retenue passe avant le nombre de mots.
  const reserve = o.secteur === "sante" ? METIERS[0] : vus.find((v) => v.x.cle === "reserve")?.x;
  return reserve ?? vus.sort((a, b) => b.n - a.n)[0]?.x ?? siens.find((x) => x.cle === DU_SECTEUR[o.secteur ?? ""]) ?? (genre === "produits" ? BOUTIQUE : null);
}

// ---------------------------------------------------------------------------------------------- les dates

const JOUR = 86_400_000;
export const numeroDuJour = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) / JOUR;
export const jourPlus = (ymd: string, n: number) => new Date((numeroDuJour(ymd) + n) * JOUR).toISOString().slice(0, 10);
const enYmd = (an: number, d: LaDate) => `${an}-${String(d.mois).padStart(2, "0")}-${String(d.jour).padStart(2, "0")}`;

/** Proposée trois semaines avant. */
export const JOURS_AVANT = 21;
/** Entre son accord et la première publication : le temps d'écrire, de créer les images et de les relire avec lui. */
export const JOURS_POUR_PREPARER = 2;
/** Une date à lui : le marché du village, la braderie, l'anniversaire de sa boutique. Sans année : elle revient chaque année. */
export type DateALui = { id: string; nom: string; mois: number; jour: number; annee: number | null };
const PETITS_MOTS = new Set(["notre", "votre", "leurs", "avant", "apres", "chez", "pour", "dans", "avec", "toute", "toutes"]);
function dateALui(d: DateALui): { mo: MomentDeSaison; du: MomentDuMetier } {
  const nom = `« ${d.nom} »`, mots = plat(d.nom).split(/[^\p{L}0-9]+/u).filter((x) => x.length >= 5 && !PETITS_MOTS.has(x));
  return {
    mo: { nom: [d.nom, d.nom], de: nom, date: (an) => ({ mois: d.mois, jour: Math.min(d.jour, new Date(Date.UTC(an, d.mois, 0)).getUTCDate()) }), ou: "partout", mots: mots.length ? mots : [plat(d.nom)] },
    du: { moment: "aLui", genre: "evenement", pourquoi: ["Ta date à toi, celle que le calendrier de tout le monde ne connaît pas : tes clients ne la trouveront que si tu la leur dis.", "Your own date, the one no general calendar knows: your customers will only hear of it if you tell them."], avant: [`ce que tu prépares pour ${nom}`, `what you're preparing for “${d.nom}”`] },
  };
}

export type Occasion = { /** « noel-2026 » : une fois par an. */ cle: string; moment: CleMoment; mo: MomentDeSaison; annee: number; debut: string; fin: string; du: MomentDuMetier; /** L'identifiant de sa date à lui. */ aLui?: string };

/** Les occasions de son métier entre deux jours, dans l'ordre des dates. Quand les publications de deux campagnes se mélangeraient, une seule reste. */
export function occasions(o: Activite & { pays?: string; du: string; au: string; siennes?: readonly DateALui[] }): Occasion[] {
  const metier = metierDe(o), pays = o.pays ?? "FR", t = plat(o.activite);
  if (metier?.cle === "reserve") return [];
  const connu = (x: MomentDuMetier) => MOMENTS_DE_SAISON[x.moment as Exclude<CleMoment, "aLui">];
  const siens = (metier?.moments ?? []).map((x, rang) => ({ x, rang })).filter(({ x }) => existe(connu(x), pays) && (!x.si || x.si.some((mot) => contient(t, mot))) && !x.sauf?.some((mot) => contient(t, mot)));
  const an = Number(o.du.slice(0, 4)), dernier = Number(o.au.slice(0, 4)), toutes: (Occasion & { rang: number; de: number; a: number })[] = [];
  // Une année de chaque côté : Noël et la nouvelle année se comparent d'une année à l'autre.
  for (let y = an - 1; y <= dernier + 1; y++) for (const { x, rang } of siens) {
    const mo = connu(x), debut = enYmd(y, mo.date(y)), roles = rolesDe(x.moment, x.genre), n = numeroDuJour(debut);
    toutes.push({ cle: `${x.moment}-${y}`, moment: x.moment, mo, annee: y, debut, fin: jourPlus(debut, mo.jours ?? 0), du: x, rang, de: n + roles[0].ecart, a: n + roles[2].ecart });
  }
  const gardees: typeof toutes = [];
  for (const x of [...toutes].sort((a, b) => a.rang - b.rang || a.debut.localeCompare(b.debut))) if (!gardees.some((g) => g.de <= x.a && x.de <= g.a)) gardees.push(x);
  // Ses dates à lui passent toujours, même à côté d'une fête : c'est lui qui les a voulues.
  const aLui = (o.siennes ?? []).flatMap((d) => (d.annee ? [d.annee] : Array.from({ length: dernier - an + 3 }, (_, i) => an - 1 + i)).map((y): Occasion => { const { mo, du } = dateALui(d), debut = enYmd(y, mo.date(y)); return { cle: `lui.${d.id}-${y}`, moment: "aLui", mo, annee: y, debut, fin: debut, du, aLui: d.id }; }));
  return [...gardees.map(({ rang: _r, de: _d, a: _a, ...x }): Occasion => x), ...aLui].filter((x) => x.fin >= o.du && x.debut <= o.au).sort((a, b) => a.debut.localeCompare(b.debut));
}

/** Le jour de Noël et le 1er janvier, personne ne publie : la publication passe au lendemain. */
const auCalme = (n: number) => (/-(?:12-25|01-01)$/.test(new Date(n * JOUR).toISOString().slice(0, 10)) ? n + 1 : n);
/**
 * Les trois jours de publication : ceux du plan. Quand il reste moins de temps, la première part dès qu'elle peut être prête, et les
 * deux autres se répartissent avec un peu d'air, jamais le même jour, jamais après la limite de leur rôle. `null` : trop tard pour
 * bien faire, on ne propose plus.
 */
export function joursPrevus(x: Pick<Occasion, "debut" | "moment" | "du">, aujourdhui: string): [string, string, string] | null {
  const base = numeroDuJour(x.debut), tot = numeroDuJour(aujourdhui) + JOURS_POUR_PREPARER, roles = rolesDe(x.moment, x.du.genre);
  let [a, b, c] = roles.map((r) => auCalme(base + r.ecart));
  if (a < tot) {
    a = auCalme(tot);
    c = auCalme(Math.max(c, Math.min(base + roles[2].limite, a + 4)));
    if (b <= a + 1 || b >= c) b = auCalme(Math.min(base + roles[1].limite, Math.round((a + c) / 2)));
  }
  if (a > base + roles[0].limite || b <= a || c <= b || c > base + roles[2].limite + 1) return null;
  return [a, b, c].map((n) => new Date(n * JOUR).toISOString().slice(0, 10)) as [string, string, string];
}

const jourEtMois = (ymd: string, lang: "fr" | "en", annee: boolean) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) }).format(new Date(`${ymd}T12:00:00Z`)).replace(/^1 /, lang === "en" ? "1 " : "1er ");
/** « le 14 février », « vers le 15 octobre », « du 6 janvier au 2 février » ; l'année se dit quand ce n'est pas celle d'aujourd'hui. */
export function quandEnClair(x: Pick<Occasion, "mo" | "debut" | "fin">, lang: "fr" | "en", aujourdhui?: string): string {
  const mo = x.mo, an = aujourdhui?.slice(0, 4), debut = jourEtMois(x.debut, lang, !!an && x.debut.slice(0, 4) !== an);
  if (mo.repere) return lang === "en" ? `around ${debut}` : `vers le ${debut}`;
  if (!mo.periode) return lang === "en" ? `on ${debut}` : `le ${debut}`;
  const fin = jourEtMois(x.fin, lang, !!an && x.fin.slice(0, 4) !== an), n = Number(x.debut.slice(8)), court = x.debut.slice(0, 7) !== x.fin.slice(0, 7) ? jourEtMois(x.debut, lang, false) : n === 1 && lang === "fr" ? "1er" : String(n);
  return lang === "en" ? `from ${court} to ${fin}` : `du ${court} au ${fin}`;
}
