/**
 * Le prénom du client (15 décembre 2026, ses mots : « non, SINA garde le tutoiement et donne le prénom aussi de temps en
 * temps »). SINA tutoie le client et l'appelle par son prénom de temps en temps : pour saluer, pour une bonne nouvelle,
 * pour une décision importante ; jamais dans deux réponses de suite.
 *
 * D'où vient le prénom, sans jamais le deviner :
 *  1. ce que le client a écrit lui-même à SINA (« je m'appelle Marie », « moi c'est Marie », « mon prénom est Marie »,
 *     « appelle-moi Marie ») : c'est le plus sûr, il passe en premier ;
 *  2. sinon le nom de son compte (le champ « Prénom ou nom » de l'inscription), seulement quand il a au moins deux mots :
 *     le prénom est le premier mot écrit normalement (« Marie Dupont », « DUPONT Marie »). Un seul mot ne sert pas : ce
 *     peut être un nom de famille seul.
 * Jamais le nom de l'entreprise ou de la marque. Sans prénom sûr : SINA ne l'invente pas et ne le demande pas pour ça.
 */
import { lastMessages } from "./store";

const MOT = /^[\p{Lu}][\p{Ll}]+(?:[-'’][\p{Lu}]?[\p{Ll}]+)*$/u;
const PAS_UN_PRENOM = new Set(["Monsieur", "Madame", "Mademoiselle", "Bonjour", "Salut", "Le", "La", "Les", "Un", "Une", "Mon", "Ma", "Société", "Entreprise", "Atelier", "Maison", "Boutique"]);

/** Un mot qui s'écrit comme un prénom (« Marie », « Jean-Luc », « Anne-Sophie »), sinon null. */
function commePrenom(mot: string | undefined): string | null {
  const m = (mot ?? "").trim().replace(/[.,;:!?]+$/, "");
  if (m.length < 2 || m.length > 30 || !MOT.test(m) || PAS_UN_PRENOM.has(m)) return null;
  return m;
}

/** Le prénom tiré du nom du compte : au moins deux mots ; le premier écrit normalement (pas tout en majuscules). */
export function prenomDuCompte(nom: string | null | undefined): string | null {
  const mots = String(nom ?? "").trim().split(/\s+/).filter(Boolean);
  if (mots.length < 2) return null;
  for (const m of mots) { const p = commePrenom(m); if (p) return p; }
  return null;
}

const SE_PRESENTE = /(?:je m['’]appelle|moi,? c['’]est|mon prénom(?: c['’]est| est|,| :)|appelle[- ]moi|tu peux m['’]appeler)\s+([\p{L}'’-]+)/giu;

/** Le prénom que le client a écrit lui-même dans ses messages (le dernier dit l'emporte), sinon null. */
export function prenomDit(textes: string[]): string | null {
  let dernier: string | null = null;
  for (const t of textes) for (const m of String(t ?? "").matchAll(SE_PRESENTE)) {
    const brut = m[1];
    const p = commePrenom(brut.charAt(0).toUpperCase() + brut.slice(1));
    if (p && brut.charAt(0) === brut.charAt(0).toUpperCase()) dernier = p;
  }
  return dernier;
}

const pareil = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

/** Le prénom sûr du client, et d'où il vient ; jamais le nom de l'entreprise ou de la marque. */
export function prenomDuClient(o: { nomDuCompte?: string | null; messagesDuClient: string[]; nomsDeLEntreprise?: (string | null | undefined)[] }): { prenom: string; source: "dit" | "compte" } | null {
  const interdits = (o.nomsDeLEntreprise ?? []).filter((x): x is string => !!x && !!x.trim()).flatMap((x) => [x.trim(), ...x.trim().split(/\s+/)]);
  const garde = (p: string | null) => (p && !interdits.some((x) => pareil(x, p)) ? p : null);
  const dit = garde(prenomDit(o.messagesDuClient));
  if (dit) return { prenom: dit, source: "dit" };
  const compte = garde(prenomDuCompte(o.nomDuCompte));
  return compte ? { prenom: compte, source: "compte" } : null;
}

/** Le prénom figure-t-il dans ce message (mot entier, accents et majuscules ignorés) ? */
export function contientLePrenom(message: string, prenom: string): boolean {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const p = norm(prenom).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\p{L})${p}(?!\\p{L})`, "u").test(norm(message));
}

/**
 * La ligne donnée à SINA à chaque réponse. Le prénom n'est donné que s'il est sûr ET qu'elle ne l'a pas écrit dans sa
 * réponse précédente : ainsi, jamais deux réponses de suite avec le prénom.
 */
export function lignePrenom(prenom: { prenom: string } | null, derniereReponseDeSina: string | null | undefined): string {
  if (!prenom) return "Prénom du client : inconnu. Ne lui en donne aucun, ne l'invente pas et ne le lui demande pas pour ça.";
  if (derniereReponseDeSina && contientLePrenom(derniereReponseDeSina, prenom.prenom))
    return "Prénom du client : tu l'as écrit dans ta réponse précédente ; cette fois, ne l'appelle pas par son prénom.";
  return `Prénom du client : ${prenom.prenom}. Tu peux l'appeler par son prénom de temps en temps, au bon moment : pour le saluer, pour une bonne nouvelle, pour une décision importante ; pas à chaque message.`;
}

/** Tout ce qu'il faut pour la ligne du prénom, relu dans le fil de la conversation. */
export function lignePrenomDuFil(o: { conversationId: string; nomDuCompte?: string | null; nomsDeLEntreprise?: (string | null | undefined)[] }): string {
  const fil = lastMessages(o.conversationId, 400);
  const messagesDuClient = fil.filter((m) => m.role === "user").map((m) => String(m.content?.text ?? ""));
  const derniere = [...fil].reverse().find((m) => m.role === "assistant" && m.content?.message);
  const prenom = prenomDuClient({ nomDuCompte: o.nomDuCompte, messagesDuClient, nomsDeLEntreprise: o.nomsDeLEntreprise });
  return lignePrenom(prenom, derniere ? String(derniere.content.message) : null);
}
