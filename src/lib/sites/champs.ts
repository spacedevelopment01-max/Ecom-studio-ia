/**
 * LES CHAMPS D'UN FORMULAIRE DE SITE, RANGÉS SOUS UN SEUL NOM (22 décembre 2026, parcours d'un plombier). Un site monté par SINA nomme ses
 * champs avec les mots de la marque (« La ville », « Le jour souhaité ») ; la boîte des demandes, le résumé, le devis et l'e-mail au
 * professionnel lisaient « ville » ou « date », et disaient « non donné » d'une réponse pourtant écrite. Un seul endroit traduit, à
 * l'arrivée ; ce qu'il ne reconnaît pas garde son étiquette, telle que le visiteur l'a lue. Aucune IA.
 */
const nu = (label: string) => label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").replace(/\(.*?\)|[?:*!]/g, " ").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:votre|vos|ton|ta|tes|le|la|les|un|une)\s+|l')+/, "").trim();

const SORTES: [RegExp, string][] = [
  [/^(?:e-?mail|courriel|adresse (?:e-?mail|courriel))$/, "email"],
  [/^(?:e-?mail|courriel|telephone|numero)\b.* ou\b.*(?:e-?mail|courriel|telephone|numero)$/, "contact"],
  [/^(?:numero de )?(?:telephone|portable|mobile|tel)$|^numero$/, "phone"],
  [/^(?:nom|nom complet|nom et prenom|prenom et nom|prenom et ton nom|prenom et votre nom)$/, "name"],
  [/^prenom$/, "prenom"],
  [/^code[ _]?postal$/, "code_postal"],
  [/^adresse(?: (?:du|de|des|ou)\b.*)?$/, "adresse"],
  [/^(?:ville|commune|lieu|quartier|secteur)(?: (?:du|de|des|ou)\b.*)?$/, "ville"],
  [/^jour(?: .*)?$/, "jour"], [/^date(?: .*)?$/, "date"], [/^arrivee$/, "arrivee"], [/^depart$/, "depart"], [/^heure(?: .*)?$/, "heure"],
  [/^(?:plutot|moment(?: .*)?|matin ou .*|midi ou .*|creneau(?: .*)?|vous passez)$/, "moment"],
  [/^(?:prestation|travaux|service|atelier|cours|formule)(?: (?:du|de|des|souhaitee?|choisie?)\b.*)?$/, "prestation"],
  [/^(?:message|demande|besoin|projet|description|precisions?|details?|quelques mots.*|mot (?:pour|sur)\b.*|mot)$/, "body"],
];
const IDENTITE = new Set(["email", "phone", "name", "prenom"]);
/** Le nom sous lequel le Studio lit ce champ ; une étiquette qu'il ne connaît pas reste telle quelle. Les thèmes du Studio ont déjà leurs codes (« service », « message ») : gardés. */
export function nomDuChamp(label: string): string {
  const l = nu(label), nom = SORTES.find(([r]) => r.test(l))?.[1];
  return !nom || (/^[a-z][a-z0-9_]*$/.test(label) && !IDENTITE.has(nom)) ? label : nom;
}

/** Les noms que la bibliothèque donne à ses vrais champs : ils disent ce qu'on demande, quels que soient les mots de l'étiquette. */
const DE_LA_BIBLIOTHEQUE: Record<string, string> = {
  nom: "name", prenom: "prenom", telephone: "phone", email: "email", contact: "contact", ville: "ville", adresse: "adresse", description: "body", precision: "body", mot: "body",
  jour: "jour", date: "date", moment: "moment", heure: "heure", arrivee: "arrivee", depart: "depart", prestation: "prestation", travaux: "prestation", atelier: "prestation",
  bien: "bien", avec: "avec", client: "client", couverts: "couverts", personnes: "personnes", places: "places", budget: "budget",
};
export const champDeLaBibliotheque = (nom: string | null | undefined): string | null => (nom ? DE_LA_BIBLIOTHEQUE[nom] ?? null : null);

/** Une réponse choisie dans une liste (« apres-midi ») se relit comme une phrase. */
const DITES: Record<string, string> = { matin: "le matin", midi: "à midi", "apres-midi": "l'après-midi", soir: "le soir", particulier: "un particulier", entreprise: "une entreprise" };
export const reponseDite = (champ: string, valeur: string) => (champ === "moment" || champ === "client" ? DITES[valeur] ?? valeur : valeur);
