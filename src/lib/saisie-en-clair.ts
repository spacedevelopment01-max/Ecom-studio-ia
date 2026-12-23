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
  key: ["clé d'accès", "access key"], token: ["clé d'accès", "access key"], secret: ["clé secrète", "secret key"], confirm: ["confirmation", "confirmation"], confirmation: ["confirmation", "confirmation"],
};
type Souci = { code?: string; message?: string; path?: PropertyKey[]; origin?: string; minimum?: number | bigint; maximum?: number | bigint; inclusive?: boolean; expected?: string; format?: string; prefix?: string };

/** Le message écrit par l'outil de contrôle quand personne ne lui a donné de phrase. */
const PAR_DEFAUT = /^(?:Too (?:small|big)|Invalid|Unrecognized|Expected|Required|Not a valid|Number must|String must|Array must)\b/;
const mot = (k: PropertyKey | undefined) => (typeof k === "string" && Object.hasOwn(MOTS, k) ? L(...MOTS[k]) : "");

function leChamp(chemin: PropertyKey[]): string {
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
      return L("ce n'est pas écrit comme attendu", "not written as expected");
    case "invalid_value": return L("ce choix n'est pas proposé ici", "this choice isn't offered here");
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
