/**
 * UN CHAMP MAL REMPLI, DIT AVEC DES MOTS SIMPLES (23 décembre 2026). Vu en remplissant chaque fenêtre : la vérification d'une saisie répondait
 * « Une information n'est pas correcte : url (Too small: expected string to have >=4 characters) ». Une seule façon de le dire, pour tout le Studio :
 * le champ par son nom et ce qu'on attend ; jamais un nom technique, jamais un mot d'anglais dans l'écran français. Ni « tu » ni « vous » : la phrase
 * sert aux écrans comme à SINA.
 */
import { L, uiLang } from "./i18n-server";

type Mot = [fr: string, en: string];
const MOTS: Record<string, Mot> = {
  name: ["nom", "name"], nom: ["nom", "name"], firstName: ["prénom", "first name"], lastName: ["nom de famille", "last name"], label: ["nom", "name"], title: ["titre", "title"], titre: ["titre", "title"], headline: ["titre", "headline"], subline: ["sous-titre", "subheading"],
  text: ["texte", "text"], texte: ["texte", "text"], body: ["texte", "text"], bodyHtml: ["texte", "text"], description: ["description", "description"], short: ["description courte", "short description"], summary: ["résumé", "summary"], excerpt: ["extrait", "excerpt"], note: ["note", "note"], message: ["message", "message"],
  instruction: ["demande", "request"], request: ["demande", "request"], correction: ["demande", "request"], guidance: ["demande", "request"], prompt: ["demande", "request"], feedback: ["remarque", "comment"], reason: ["raison", "reason"], raison: ["raison", "reason"],
  email: ["adresse e-mail", "email address"], courriel: ["adresse e-mail", "email address"], password: ["mot de passe", "password"], phone: ["téléphone", "phone"], address: ["adresse", "address"], adresse: ["adresse", "address"], area: ["zone", "area"], sector: ["secteur", "sector"],
  url: ["adresse Internet", "web address"], link: ["lien", "link"], lien: ["lien", "link"], href: ["lien", "link"], src: ["lien", "link"], sourceUrl: ["adresse Internet", "web address"], bookingUrl: ["lien de réservation", "booking link"], hostname: ["nom de domaine", "domain name"], domaine: ["nom de domaine", "domain name"], handle: ["adresse de la page", "page address"], slug: ["adresse de la page", "page address"],
  price: ["prix", "price"], prix: ["prix", "price"], compareAt: ["prix barré", "crossed-out price"], priceText: ["prix écrit", "written price"], amount: ["montant", "amount"], montant: ["montant", "amount"], stock: ["stock", "stock"], quantity: ["quantité", "quantity"], quantite: ["quantité", "quantity"], count: ["nombre", "number"], variants: ["tailles et couleurs", "variants"], variantes: ["tailles et couleurs", "variants"],
  category: ["catégorie", "category"], categoryId: ["catégorie", "category"], hashtags: ["mots-dièses", "hashtags"], caption: ["légende", "caption"], topic: ["sujet", "topic"], sujet: ["sujet", "topic"], subject: ["sujet", "subject"], keyword: ["mot recherché", "search word"], cta: ["texte du bouton", "button text"], tagline: ["phrase de marque", "tagline"], audience: ["clientèle", "audience"],
  date: ["date", "date"], startDate: ["date de début", "start date"], endDate: ["date de fin", "end date"], scheduledAt: ["date", "date"], at: ["date", "date"], time: ["heure", "time"], from: ["début", "start"], to: ["fin", "end"], duration: ["durée", "duration"], durationS: ["durée", "duration"], period: ["période", "period"], days: ["jours", "days"], openDays: ["jours d'ouverture", "opening days"],
  hours: ["horaires", "opening hours"], services: ["prestations", "services"], staff: ["qui reçoit", "staff"], closures: ["fermetures", "closures"], lunchSlots: ["créneaux du midi", "lunch slots"], dinnerSlots: ["créneaux du soir", "dinner slots"], capacity: ["couverts", "covers"], minParty: ["plus petite table", "smallest party"], maxParty: ["plus grande table", "largest party"], party: ["nombre de personnes", "party size"],
  photo: ["photo", "photo"], photos: ["photos", "photos"], image: ["image", "image"], images: ["images", "images"], alt: ["description de la photo", "photo description"], allergens: ["allergènes", "allergens"], need: ["besoin du client", "client's need"], work: ["travail réalisé", "work done"], location: ["lieu", "place"],
  surface: ["surface", "floor area"], land: ["terrain", "land"], rooms: ["pièces", "rooms"], bedrooms: ["chambres", "bedrooms"], features: ["atouts", "features"], lots: ["lots de la copropriété", "units in the building"], charges: ["charges", "service charges"], annee: ["année", "year"], prixHors: ["prix hors honoraires", "price before fees"],
  // Gestion : l'entreprise, les clients, les devis et les factures (24 décembre 2026 : une fiche refusée pour un SIREN mal tapé ne disait pas lequel des vingt champs corriger).
  siret: ["SIREN ou SIRET", "SIREN or SIRET number"], tva: ["TVA", "VAT"], telephone: ["téléphone", "phone"], forme: ["forme juridique, capital et registre", "legal form, capital and register"], conditions: ["conditions et moyens de paiement", "payment terms"], penalites: ["pénalités de retard", "late payment penalties"], escompte: ["remise si le client paie en avance", "early payment discount"], exemption: ["mention de franchise de TVA", "VAT exemption wording"], factureTva: ["TVA facturée ou non", "whether VAT is charged"], plateforme: ["plateforme agréée", "approved platform"], mediateur: ["médiateur de la consommation", "consumer mediator"], iban: ["IBAN", "IBAN"],
  assurance: ["assurance", "insurance"], assureur: ["assureur", "insurer"], assureurContact: ["coordonnées de l'assureur", "insurer's contact details"], assureurZone: ["zone couverte par l'assurance", "area covered by the insurance"], sapNumero: ["numéro de services à la personne", "personal services number"], sapMode: ["façon d'intervenir", "way of working"], source: ["d'où vient l'accord", "where the consent comes from"], facturation: ["adresse de facturation", "billing address"],
  libelle: ["nom de la ligne", "line name"], unite: ["unité", "unit"], milli: ["quantité", "quantity"], prixHT: ["prix hors taxes", "price excluding VAT"], remise: ["remise", "discount"], metier: ["métier", "trade"], tauxHoraireTTC: ["prix de l'heure", "hourly rate"], decompteTemps: ["façon de compter le temps", "how time is counted"], deplacement: ["déplacement", "travel"], tri: ["tri des déchets", "waste sorting"], collecte: ["lieu de dépôt des déchets", "waste collection point"], cout: ["coût", "cost"], coordonnees: ["coordonnées", "contact details"], couverture: ["zone couverte", "area covered"], objet: ["objet", "subject"], operation: ["nature de l'opération", "type of transaction"], livraison: ["livraison", "delivery"], commande: ["numéro de commande", "order number"], execution: ["date de la prestation", "service date"], echeance: ["échéance", "due date"], notes: ["notes", "notes"], lignes: ["lignes", "lines"], prixDevis: ["prix du devis", "quote price"], acompte: ["acompte", "deposit"], lieuAccord: ["lieu de l'accord", "place of agreement"], reference: ["référence", "reference"], taux: ["taux", "rate"], moyen: ["moyen de paiement", "payment method"], paiement: ["paiement", "payment"], motif: ["motif", "reason"], ttc: ["montant TTC", "amount including VAT"], base: ["base", "base"],
  produit: ["produit", "product"], portFacture: ["livraison payée par le client", "shipping paid by the customer"], achat: ["achat ou fabrication", "purchase or making cost"], port: ["livraison que vous payez", "shipping you pay"], emballage: ["emballage", "packaging"], autres: ["autres coûts", "other costs"], minutes: ["temps passé", "time spent"], heure: ["ce que vaut votre heure", "your hourly value"], fraisFixes: ["frais fixes par carte", "fixed card fee"], commission: ["commission par carte", "card commission"], taxes: ["cotisations", "contributions"], publicite: ["publicité", "advertising"], objectif: ["objectif", "goal"], ventes: ["ventes", "sales"], cible: ["objectif", "goal"], but: ["ce que vous visez", "what you're aiming for"],
  // Ce que vend le client, ses biens, ses comptes, son site et ses publications.
  supplier: ["fournisseur", "supplier"], vatRate: ["taux de TVA", "VAT rate"], amountHt: ["montant hors taxes", "amount excluding VAT"], frequency: ["fréquence", "frequency"], day: ["jour", "day"], paidAt: ["date de paiement", "payment date"],
  vendor: ["marque du produit", "product brand"], productType: ["type de produit", "product type"], tags: ["étiquettes", "tags"], options: ["choix proposés", "options"], values: ["choix proposés", "options"], sku: ["référence", "reference"], barcode: ["code-barres", "barcode"], weightGrams: ["poids", "weight"], contenance: ["contenance", "volume"], fabricant: ["fabricant", "manufacturer"], responsableUE: ["responsable dans l'Union européenne", "EU responsible person"], avertissements: ["avertissements", "warnings"], description_html: ["description", "description"],
  city: ["ville", "city"], postalCode: ["code postal", "postcode"], rent: ["loyer", "rent"], deposit: ["dépôt de garantie", "security deposit"], fees: ["honoraires", "fees"], floor: ["étage", "floor"], exteriors: ["extérieurs", "outdoor spaces"], availability: ["disponibilité", "availability"], dpe: ["diagnostic énergétique", "energy rating"], ges: ["gaz à effet de serre", "greenhouse gas rating"], propertyTax: ["taxe foncière", "property tax"], neighborhood: ["quartier", "neighbourhood"], mentions: ["mentions", "notices"], energie: ["dépenses d'énergie", "energy costs"], min: ["minimum", "minimum"], max: ["maximum", "maximum"],
  seoTitle: ["titre pour Google", "title for Google"], metaTitle: ["titre pour Google", "title for Google"], metaDescription: ["phrase pour Google", "description for Google"], question: ["question", "question"], answer: ["réponse", "answer"], reponse: ["réponse", "answer"], auteur: ["nom du client", "customer's name"], avis: ["avis", "review"], idea: ["idée", "idea"], tone: ["ton", "tone"], voice: ["ton", "tone"], story: ["histoire", "story"], goal: ["objectif", "goal"], offer: ["offre", "offer"], offre: ["offre", "offer"], avoid: ["mot à éviter", "word to avoid"], use: ["mot à dire à la place", "word to use instead"], slots: ["heures", "times"], weekdays: ["jours", "days"], perDay: ["publications par jour", "posts per day"], jour: ["date", "date"], networks: ["réseaux", "networks"], platforms: ["réseaux", "networks"], timezone: ["fuseau horaire", "time zone"], color: ["couleur", "colour"], colors: ["couleurs", "colours"], facts: ["informations", "details"], value: ["réponse", "answer"], consigne: ["demande", "request"], demande: ["demande", "request"], retouches: ["demande", "request"],
  shop: ["adresse de la boutique", "store address"], clientId: ["identifiant de l'application (« Client ID »)", "app ID (“Client ID”)"], clientSecret: ["secret de l'application (« Client secret »)", "app secret (“Client secret”)"],
  mots: ["mots", "words"], positioning: ["positionnement", "positioning"], boardId: ["tableau", "board"], privacy: ["qui voit la vidéo", "who sees the video"], centre: ["cadrage de la photo", "photo framing"], folderId: ["dossier", "folder"],
  // Les publications, leur rythme et leurs chiffres.
  network: ["réseau", "network"], connectionId: ["compte relié", "connected account"], media: ["photos et vidéos", "photos and videos"], editorial: ["contenu de la publication", "post content"], vues: ["vues", "views"], reactions: ["réactions", "reactions"], clics: ["clics", "clicks"], brief: ["ce que vous voulez dire", "what you want to say"], coverAssetId: ["image de couverture", "cover image"], priority: ["thèmes prioritaires", "priority topics"], formatMix: ["formats", "formats"], formats: ["formats", "formats"], focus: ["produits à mettre en avant", "products to highlight"], exclude: ["produits à laisser de côté", "products to leave out"], horizonDays: ["jours préparés d'avance", "days prepared ahead"], paidCapEurWeek: ["plafond de la semaine", "weekly cap"], aspect: ["format de l'image", "image format"], secondes: ["durée", "length"], musique: ["musique", "music"], fin: ["fin", "end"], quote: ["citation", "quote"], author: ["auteur", "author"],
  // Une vidéo réglée scène par scène, une campagne.
  still: ["ce qu'on voit", "what we see"], motion: ["mouvement", "movement"], line: ["phrase de la marque", "brand line"], voiceEnd: ["phrase dite", "spoken line"], offreFin: ["fin de l'offre", "offer end"], objective: ["objectif", "goal"],
  // Rendez-vous, biens, prestations en plus, pages.
  plusBas30: ["prix le plus bas des 30 derniers jours", "lowest price of the last 30 days"], detail: ["détail", "detail"], places: ["lieux proches", "nearby places"], before: ["photo d'avant", "before photo"], plan: ["forfait", "plan"], honoraires: ["honoraires", "fees"], copropriete: ["copropriété", "co-ownership"], service: ["prestation", "service"], newHandle: ["adresse de la page", "page address"], map: ["plan", "map"], le: ["date", "date"], compris: ["ce qui est compris", "what is included"], duree: ["durée", "length"], validite: ["durée de validité", "validity"], reglement: ["façon de régler", "payment"], montants: ["montants", "amounts"], phrase: ["phrase", "sentence"], skills: ["ce que réalise la personne", "what this person does"], modes: ["sur place ou en visio", "in person or by video"], contactMode: ["façon de vous joindre", "way to reach you"], contactModes: ["façons de vous joindre", "ways to reach you"],
  key: ["clé d'accès", "access key"], token: ["clé d'accès", "access key"], secret: ["clé secrète", "secret key"], confirm: ["confirmation", "confirmation"], confirmation: ["confirmation", "confirmation"],
};
type Souci = { code?: string; message?: string; path?: PropertyKey[]; origin?: string; minimum?: number | bigint; maximum?: number | bigint; inclusive?: boolean; expected?: string; format?: string; prefix?: string };

/** Ce qui s'écrit d'une façon précise : un exemple dit mieux que « pas comme attendu ». */
const EXEMPLES: Record<string, Mot> = {
  siret: ["9 ou 14 chiffres, sans espace", "9 or 14 digits, no spaces"], telephone: ["un numéro, comme 06 12 34 56 78", "a phone number, such as +33 6 12 34 56 78"], phone: ["un numéro, comme 06 12 34 56 78", "a phone number, such as +33 6 12 34 56 78"],
  color: ["une couleur, comme #336699", "a colour, such as #336699"], slots: ["une heure valable, comme 09:30", "a valid time, such as 09:30"], time: ["une heure valable, comme 09:30", "a valid time, such as 09:30"], from: ["une heure valable, comme 09:30", "a valid time, such as 09:30"], to: ["une heure valable, comme 18:30", "a valid time, such as 18:30"],
  handle: ["des lettres minuscules, des chiffres et des tirets", "lowercase letters, digits and hyphens"], slug: ["des lettres minuscules, des chiffres et des tirets", "lowercase letters, digits and hyphens"],
  ...Object.fromEntries(["date", "startDate", "endDate", "jour", "le", "execution", "echeance", "paidAt"].map((k) => [k, ["une date valable", "a valid date"]])),
};
const exemple = (chemin: PropertyKey[]) => { const k = chemin.findLast((x): x is string => typeof x === "string"); return k && Object.hasOwn(EXEMPLES, k) ? L(...EXEMPLES[k]) : ""; };

/** Le message écrit par l'outil de contrôle quand personne ne lui a donné de phrase. */
const PAR_DEFAUT = /^(?:Too (?:small|big)|Invalid|Unrecognized|Expected|Required|Not a valid|Number must|String must|Array must)\b/;
const mot = (k: PropertyKey | undefined) => (typeof k === "string" && Object.hasOwn(MOTS, k) ? L(...MOTS[k]) : "");

function leChamp(chemin: PropertyKey[]): string {
  // Un devis attend son client ; une connexion, l'identifiant de son application : le même mot dans le code, pas pour lui.
  if (chemin.at(-1) === "clientId" && chemin.includes("valeur")) return L("client", "customer");
  const i = chemin.findLastIndex((k) => !!mot(k));
  if (i < 0) return "";
  const ligne = chemin.slice(0, i).findLastIndex((k) => typeof k === "number"), groupe = ligne > 0 ? mot(chemin[ligne - 1]) : "";
  return groupe ? L(`${mot(chemin[i])} (${groupe}, ligne ${Number(chemin[ligne]) + 1})`, `${mot(chemin[i])} (${groupe}, line ${Number(chemin[ligne]) + 1})`) : mot(chemin[i]);
}

/** Ce qu'on attend, ou null quand ce n'est pas une saisie du client (la page a envoyé autre chose que prévu). */
function attendu(s: Souci): string | null {
  const min = Number(s.minimum), max = Number(s.maximum), n = (x: number) => x.toLocaleString(L("fr-FR", "en-GB"));
  switch (s.code) {
    case "too_small":
      if (s.origin === "string") return min <= 1 ? L("à remplir", "to fill in") : L(`${n(min)} caractères au moins`, `at least ${n(min)} characters`);
      if (s.origin === "array" || s.origin === "set") return L(`${n(min)} au moins`, `at least ${n(min)}`);
      return s.inclusive === false ? L(`plus grand que ${n(min)}`, `more than ${n(min)}`) : L(`${n(min)} au moins`, `${n(min)} or more`);
    case "too_big":
      if (s.origin === "string") return L(`${n(max)} caractères au plus`, `${n(max)} characters at most`);
      return s.inclusive === false ? L(`plus petit que ${n(max)}`, `less than ${n(max)}`) : L(`${n(max)} au plus`, `${n(max)} at most`);
    case "invalid_type":
      if (/received (?:undefined|null)/.test(s.message ?? "")) return L("à remplir", "to fill in");
      if (s.expected === "int") return L("un nombre entier, sans virgule", "a whole number");
      if (s.expected === "number") return L("un nombre", "a number");
      if (s.expected === "date") return L("une date valable", "a valid date");
      return null;
    case "invalid_format":
      if (s.format === "email") return L("une adresse complète, comme nom@exemple.fr", "a complete address, such as name@example.com");
      if (s.format === "url") return L("une adresse complète, qui commence par https://", "a complete address starting with https://");
      if (/^(?:date|datetime)$/.test(s.format ?? "")) return L("une date valable", "a valid date");
      if (s.format === "time") return L("une heure valable, comme 09:30", "a valid time, such as 09:30");
      if (s.format === "starts_with" && s.prefix) return L(`doit commencer par « ${s.prefix} »`, `must start with "${s.prefix}"`);
      return exemple(s.path ?? []) || L("ce n'est pas écrit comme attendu", "not written as expected");
    case "invalid_value": return L("ce choix n'est pas proposé ici", "this choice isn't offered here");
    // Une règle à nous, sans phrase (une date qui n'existe pas, un IBAN faux) : le champ est nommé, sinon le client ne sait pas lequel reprendre.
    case "custom": return leChamp(s.path ?? []) ? exemple(s.path ?? []) || L("ce n'est pas écrit comme attendu", "not written as expected") : null;
    default: return null;
  }
}

function unSouci(s: Souci): string | null {
  const texte = (s.message ?? "").trim(), ecrit = !!texte && !PAR_DEFAUT.test(texte), champ = leChamp(s.path ?? []);
  // Une phrase écrite par nous dit mieux que la règle ce qu'il faut. Celles des fiches sont en français : l'écran anglais prend la règle.
  if (ecrit && (s.code === "custom" || uiLang() === "fr")) return /:|[.!?]$/.test(texte) || s.code !== "too_small" ? texte.replace(/[.\s]+$/, "") : `${texte} : ${L("à remplir", "to fill in")}`;
  const quoi = attendu(s);
  return quoi === null ? null : champ ? L(`${champ} : ${quoi}`, `${champ}: ${quoi}`) : quoi;
}

const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** La phrase montrée au client, à partir de ce que le contrôle a relevé (trois points au plus). */
export function saisieEnClair(soucis: readonly unknown[]): string {
  const dits = [...new Set((soucis as Souci[]).map(unSouci).filter((x): x is string => !!x))].slice(0, 3);
  if (!dits.length) return L("La demande n'a pas été comprise. Recharger la page, puis recommencer.", "The request wasn't understood. Reload the page, then try again.");
  return `${dits.length > 1 ? L("Des informations sont à corriger.", "Some details need fixing.") : L("Une information est à corriger.", "One detail needs fixing.")} ${majuscule(dits.join(L(" ; ", "; ")))}.`;
}
/** Une saisie refusée par un schéma (jamais une panne) : ses points, ou null pour toute autre erreur. */
export const soucisDeSaisie = (e: unknown): readonly unknown[] | null => (e && typeof e === "object" && "issues" in e && Array.isArray((e as { issues: unknown }).issues) ? (e as { issues: unknown[] }).issues : null);
