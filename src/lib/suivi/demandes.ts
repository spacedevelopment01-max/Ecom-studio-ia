/**
 * LA BOÎTE DES DEMANDES, COMPLÉTÉE (22 novembre 2026, recherche 08, points 4 et 5). Les demandes elles-mêmes sont celles
 * que le site reçoit déjà (`sites/requests.ts`) ; ce module ajoute, PAR LE CODE et sans aucun appel à l'IA :
 *  - le tri en quatre cases (devis, rendez-vous, question, urgence), chacune avec sa raison en une ligne ; une demande que
 *    le code ne sait pas classer va dans « à regarder », jamais dans une case au hasard (4.4) ;
 *  - le résumé à cinq champs (qui, quoi, où, quand, coordonnées), un champ vide écrit « non donné » ;
 *  - les liens pour envoyer la réponse prête d'un geste (4.3) : SMS écrit selon le téléphone (`&body=` sur iPhone,
 *    `?body=` sur Android), WhatsApp (`wa.me`, numéro international sans « + »), e-mail ; sur ordinateur, seulement
 *    « copier », WhatsApp et e-mail (le lien SMS n'y fait rien). Rien ne part sans l'appui du client.
 * La réponse prête, elle, s'écrit dans `mots-prets.ts`, avec les vraies informations du professionnel.
 * Le tri, le résumé, l'e-mail et « copier » sont ALLUMÉS (réglage `suivi.demandes`), comme les liens SMS et WhatsApp depuis
 * le 22 décembre 2026 (réglage `suivi.envoiGeste`, « 0 » les retire). L'essai sur un vrai iPhone et un vrai Android de 2026
 * reste à faire : Apple ne garantit pas le texte prérempli d'un SMS, qui est donc toujours copié aussi.
 */
import { L } from "../i18n-server";
import { liensEnvoiBruts, type Appareil, type Liens } from "./liens-envoi";
import { suiviAllume } from "./reglages";

export type Case = "devis" | "rendez-vous" | "question" | "urgence" | "a-regarder";
export type Tri = { case: Case; raison: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const URGENCE = /\b(urgente?s?|urgences?|fuites?|inond\w*|degats? des eaux|plus d'eau|plus (?:de courant|d'electricite|de chauffage)|en panne|panne|bloquee?s? dehors|enfermee?s?|odeur de gaz|au plus vite|tout de suite|aujourd'hui meme|ce soir)\b/;
const DEVIS = /\b(devis|estimations?|chiffrages?|chiffrer|combien (?:ca|cela) (?:couterait|coute)|tarifs? pour|prix pour)\b/;
const RDV = /\b(rendez-vous|rdv|reserver|reservations?|disponibilites?|creneaux?|passer (?:vous )?voir|prendre (?:un )?rendez-?\s?vous)\b/;
const QUESTION = /\?|\b(est-ce que|pouvez-vous|savez-vous|avez-vous|quels? sont|quand|ou se trouve|comment)\b/;

/** Le tri d'une demande, avec la raison (le mot trouvé) ; l'urgence passe avant tout. */
export function trierDemande(fields: Record<string, string>, kind?: "contact" | "devis"): Tri {
  const texte = norm(Object.entries(fields).filter(([k]) => !/^(email|phone|telephone|tel|name|nom|prenom)$/i.test(k)).map(([, v]) => v).join(" "));
  const u = texte.match(URGENCE);
  if (u) return { case: "urgence", raison: L(`le message dit « ${u[0]} »`, `the message says "${u[0]}"`) };
  const d = texte.match(DEVIS);
  if (d) return { case: "devis", raison: L(`le message demande « ${d[0]} »`, `the message asks for "${d[0]}"`) };
  if (kind === "devis") return { case: "devis", raison: L("envoyée par le formulaire de devis", "sent through the quote form") };
  const r = texte.match(RDV);
  if (r) return { case: "rendez-vous", raison: L(`le message parle de « ${r[0]} »`, `the message mentions "${r[0]}"`) };
  const q = texte.match(QUESTION);
  if (q) return { case: "question", raison: L("le message pose une question", "the message asks a question") };
  return { case: "a-regarder", raison: L("je ne sais pas la classer : à regarder", "I can't sort it: to look at") };
}

/**
 * Une urgence se dit partout où il l'apprend : l'alerte du Studio, le titre de l'e-mail (engagement 7 : « une urgence le prévient tout de
 * suite »). Avec le mot qui le dit ; `null` : ce n'en est pas une, ou le tri est fermé dans les réglages.
 */
export function urgenceDite(fields: Record<string, string>, kind?: "contact" | "devis"): string | null {
  const t = suiviAllume("demandes") ? trierDemande(fields, kind) : null;
  return t?.case === "urgence" ? t.raison : null;
}

export type Resume = { qui: string; quoi: string; ou: string; quand: string; coordonnees: string; /** La prestation choisie dans la liste du formulaire, quand il y en a une. */ prestation?: string };
const pick = (f: Record<string, string>, re: RegExp) => Object.entries(f).filter(([k, v]) => re.test(k) && v.trim()).map(([, v]) => v.trim());

/** Le résumé à cinq champs, lu dans les champs du formulaire ; rien de deviné : un champ absent est « non donné ». */
export function resumerDemande(fields: Record<string, string>): Resume {
  const nd = L("non donné", "not given");
  const prestation = pick(fields, /^(prestation|service|sujet|subject|objet)$/i).join(", "), quoi = pick(fields, /^(body|message|demande|projet|details?|besoin)$/i).join(" ").replace(/\s+/g, " ") || prestation;
  return {
    qui: pick(fields, /^(name|nom|prenom|first_?name|last_?name)$/i).join(" ") || nd,
    quoi: quoi ? (quoi.length > 220 ? `${quoi.slice(0, 217)}…` : quoi) : nd,
    ou: pick(fields, /^(adresse|address|ville|city|code_?postal|zip|lieu|commune)$/i).join(", ") || nd,
    quand: pick(fields, /^(date|quand|delai|when|creneau|jour|heure|moment|arrivee|depart)$/i).join(", ") || nd,
    coordonnees: [...pick(fields, /^email$/i), ...pick(fields, /^(phone|telephone|tel|portable|mobile)$/i)].join(" · ") || nd,
    ...(prestation && prestation !== quoi ? { prestation } : {}),
  };
}

/** Qui écrit, lu une seule fois pour le carnet, le devis et la réponse : prénom puis nom, e-mail, téléphone, lieu. Vide quand ce n'est pas donné. */
export function personneDeLaDemande(fields: Record<string, string>, emailRecu?: string | null) {
  const un = (re: RegExp) => pick(fields, re)[0] ?? "";
  const prenom = un(/^(prenom|first_?name)$/i), nom = un(/^(name|nom|full_?name|last_?name)$/i);
  return {
    nom: [prenom, nom].filter(Boolean).join(" "), email: (emailRecu || un(/^email$/i)).trim().toLowerCase(), telephone: un(/^(phone|telephone|tel|portable|mobile)$/i),
    adresse: pick(fields, /^(adresse|address|ville|city|code_?postal|zip|lieu|commune)$/i).join(", "),
  };
}

export { appareilDe, numeroInternational, LONGUEUR_MAX_REPONSE, type Appareil, type Liens } from "./liens-envoi";

/** Les liens d'un geste pour une réponse prête. Le texte est encodé ; rien ne part sans que le client appuie. */
export function liensEnvoi(texte: string, a: { telephone?: string | null; email?: string | null; sujet?: string; appareil: Appareil }): Liens {
  return liensEnvoiBruts(texte, { ...a, sujet: a.sujet ?? L("Votre demande", "Your request") });
}

const CIVILITE = /^(m\.?|mr\.?|monsieur|mme\.?|madame|mlle\.?|mademoiselle)\s+(?=\S)/i;
/** Un nom de maison n'a pas de prénom : « Bonjour Studio, » ne se dit pas. */
const MAISON = /^(?:studio|cabinet|soci[eé]t[eé]|sarl|sas|sasu|eurl|sci|association|asso|atelier|mairie|commune|[eé]cole|coll[eè]ge|lyc[eé]e|garage|restaurant|h[oô]tel|r[eé]sidence|syndic|syndicat|copropri[eé]t[eé]|agence|entreprise|maison|boutique|camping|clinique|pharmacie|club|comit[eé]|ets|[eé]tablissements?|groupe|the|company)$/i;
/** Le prénom à dire, dans le champ prénom, sinon au début du nom complet ; « MARTIN Julie » donne « Julie », « Mme Roux » « Madame Roux ». */
function appel(fields: Record<string, string>): string {
  const prenom = pick(fields, /^(prenom|first_?name)$/i)[0], nom = pick(fields, /^(name|nom|full_?name)$/i)[0] ?? "", civil = CIVILITE.exec(nom)?.[1].toLowerCase();
  if (prenom) return prenom;
  if (civil) return `${civil.startsWith("mm") || civil === "madame" ? L("Madame", "Ms") : civil.startsWith("ml") || civil === "mademoiselle" ? L("Mademoiselle", "Miss") : L("Monsieur", "Mr")} ${nom.replace(CIVILITE, "")}`;
  const mots = nom.split(/\s+/).filter(Boolean), crie = (x: string) => /\p{L}{2}/u.test(x) && x === x.toLocaleUpperCase("fr");
  if (!mots.length || MAISON.test(mots[0])) return "";
  return (crie(mots[0]) ? mots.find((x) => !crie(x) && /\p{L}{2}/u.test(x)) : undefined) ?? mots[0];
}
/** La salutation d'une réponse, au prénom quand il est donné ; la suite est dans `mots-prets.ts`. */
export function debutReponse(fields: Record<string, string>): string {
  const nom = appel(fields);
  return L(nom ? `Bonjour ${nom},\n\n` : "Bonjour,\n\n", nom ? `Hello ${nom},\n\n` : "Hello,\n\n");
}
