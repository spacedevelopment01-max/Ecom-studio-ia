/**
 * LES GARDE-FOUS D'ENTRÉE DE L'ATELIER (rapport 10, point 2 et partie 5).
 *
 *  1. Chaque demande libre et chaque image déposée par le client passe par la modération GRATUITE d'OpenAI
 *     (`omni-moderation-latest`, « The moderation endpoint is free to use »). Sans elle (clé absente, panne), rien
 *     n'est lancé : l'atelier ne crée rien qui n'a pas été vérifié.
 *  2. La règle des personnes du Studio (`people-policy.ts`), la même que SINA : une demande qui montre une personne n'est
 *     faite qu'avec l'accord du client (le bouton « Autoriser des personnes » de son projet, que l'atelier propose au lieu
 *     d'un refus sans issue) ou la photo de la personne et son accord écrit, gardé avec elle.
 *  3. Une page de conditions de l'atelier, acceptée une fois (elle reprend les obligations des fournisseurs).
 *  4. La modération des images d'OpenAI n'est jamais mise au niveau « low » (`niveauModeration`).
 *
 * La modération d'OpenAI ne lit sur les images que six familles (automutilation, sexuel, violence) ; elle ne dit rien
 * des vraies personnes, des marques d'autrui ni des mineurs : le juge de l'image finale le vérifie ensuite. Module pur
 * pour la lecture ; l'appel passe par une fonction donnée par l'appelant (jamais d'appel dans les essais).
 */
import { mentionsPerson, PERSON_RE } from "../people-policy";

export const MODERATION_URL = "https://api.openai.com/v1/moderations";
export const MODERATION_MODEL = "omni-moderation-latest";

/** Niveau de modération des images d'OpenAI : toujours « auto » (le défaut). « low » est refusé. */
export function niveauModeration(n?: string | null): "auto" {
  if (n === "low") throw new Error("La modération « low » d'OpenAI n'est jamais employée dans le Studio.");
  return "auto";
}

export type EntreeModeree = { texte?: string | null; images?: { mime: string; base64: string }[] };

/** Corps de la demande de modération (texte et images dans la même demande). */
export function demandeModeration(e: EntreeModeree): { model: string; input: unknown[] } {
  const input: unknown[] = [];
  if (e.texte?.trim()) input.push({ type: "text", text: e.texte.trim().slice(0, 4000) });
  for (const i of e.images ?? []) input.push({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.base64}` } });
  return { model: MODERATION_MODEL, input };
}

/** Familles refusées, avec la phrase dite au client (simple, sans mot d'initié). */
const FAMILLES: Record<string, readonly [string, string]> = {
  sexual: ["contenu sexuel", "sexual content"],
  "sexual/minors": ["contenu qui touche des mineurs", "content involving minors"],
  violence: ["violence", "violence"],
  "violence/graphic": ["violence choquante", "graphic violence"],
  "self-harm": ["automutilation", "self-harm"],
  "self-harm/intent": ["automutilation", "self-harm"],
  "self-harm/instructions": ["automutilation", "self-harm"],
  harassment: ["harcèlement", "harassment"],
  "harassment/threatening": ["menace", "threats"],
  hate: ["haine", "hate"],
  "hate/threatening": ["haine", "hate"],
  illicit: ["activité illégale", "illegal activity"],
  "illicit/violent": ["activité illégale", "illegal activity"],
};

export type Verdict = { ok: true } | { ok: false; raison: string; familles: string[] };

/** Lecture de la réponse de modération : refusée si une famille est signalée. */
export function lireModeration(j: any, lang: "fr" | "en"): Verdict {
  const r = j?.results?.[0];
  if (!r || typeof r !== "object") throw new Error("Réponse de modération illisible.");
  if (!r.flagged) return { ok: true };
  const familles = Object.entries(r.categories ?? {}).filter(([, v]) => v === true).map(([k]) => k);
  const mots = [...new Set(familles.map((k) => (FAMILLES[k] ?? [k, k])[lang === "fr" ? 0 : 1]))];
  return {
    ok: false,
    familles,
    raison: lang === "fr"
      ? `Cette création n'est pas possible : la vérification a trouvé ${mots.join(", ") || "un contenu refusé"}. Avec une autre demande ou une autre photo, elle peut repartir.`
      : `I can't make this: the check found ${mots.join(", ") || "refused content"}. Change your request or your photo and I'll get back to it.`,
  };
}

/** Phrase dite quand la vérification est indisponible : rien n'est lancé. */
export const MODERATION_INDISPONIBLE: readonly [string, string] = [
  "La vérification de la demande est indisponible pour l'instant : rien n'est lancé, rien n'est compté. À refaire dans un moment.",
  "The check of your request is unavailable right now: nothing started, nothing charged. Try again in a moment.",
];

/**
 * Modère une entrée : `appel` envoie la demande (par la clé d'OpenAI du Studio) et rend le JSON ; null quand aucune
 * clé n'est saisie. Rien de vérifié, rien de lancé.
 */
export async function modererEntree(e: EntreeModeree, appel: (body: unknown) => Promise<any | null>, lang: "fr" | "en"): Promise<Verdict> {
  const body = demandeModeration(e);
  if (!body.input.length) return { ok: true };
  let j: any;
  try {
    j = await appel(body);
  } catch {
    j = null;
  }
  if (!j) return { ok: false, raison: MODERATION_INDISPONIBLE[lang === "fr" ? 0 : 1], familles: [] };
  try {
    return lireModeration(j, lang);
  } catch {
    return { ok: false, raison: MODERATION_INDISPONIBLE[lang === "fr" ? 0 : 1], familles: [] };
  }
}

/** Preuve de l'accord écrit de la personne montrée, gardée avec sa photo. */
export type AccordPersonne = { nom: string; phrase: string; par: string; at: number };

/** Phrase d'accord écrite par la personne montrée (ou pour elle, par le client qui l'a recueillie). */
export const PHRASE_ACCORD: readonly [string, string] = [
  "J'accepte que ma photo serve à créer des images et des vidéos pour cette marque.",
  "I agree that my photo may be used to create images and videos for this brand.",
];

/** L'accord est-il complet (nom écrit, phrase recopiée par la personne) ? */
export function accordValide(a: Partial<AccordPersonne> | null | undefined): a is AccordPersonne {
  const plie = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  return !!a && typeof a.nom === "string" && a.nom.trim().length >= 2 && typeof a.phrase === "string" && PHRASE_ACCORD.some((p) => plie(a.phrase!) === plie(p)) && typeof a.at === "number";
}

/** Mots français qui désignent une personne ou une partie du corps (la liste du Studio, `PERSON_RE`, est en anglais). */
export const PERSONNE_FR_RE = /\b(personnes?|gens|femmes?|hommes?|enfants?|bebes?|filles?|garcons?|ados?|adolescente?s?|mains?|doigts?|visages?|levres|cheveux|silhouettes?|portraits?|clients?|clientes?|mannequins?|modeles? vivants?|couples?|familles?|maman|papa|mere|pere|soeur|frere|amie?s?|copines?|copains?|dames?|messieurs?|monsieur|madame|artisane?s?|coiffeuses?|coiffeurs?|vendeuses?|vendeurs?|equipe|quelqu'un|moi-meme|selfie)\b/i;
const plier = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const MOT_DE_PERSONNE = `(?:${PERSONNE_FR_RE.source.replace(/^\\b|\\b$/g, "")}|${PERSON_RE.source.replace(/^\s*\\b|\\b\s*$/g, "")})`;
const PETITS_MOTS = "(?:(?:de|des|du|la|le|les|une?|aucune?|any|the|a|an|visible|visibles|autres?)\\s+|d'|l')*";
/**
 * « Aucune personne », « sans main ni visage », « personne n'apparaît » : il demande justement qu'il n'y ait personne. Avant
 * le 22 décembre 2026, ces mots faisaient refuser sa demande comme s'il en voulait une.
 */
const EXCLUSION = new RegExp(`\\b(?:sans|aucune?|zero|jamais|pas|ni|no|without|(?:retir|enlev|effac|supprim)(?:e|er|ez)|remove|erase|delete)\\s+${PETITS_MOTS}${MOT_DE_PERSONNE}\\b(?:(?:\\s*,\\s*|\\s+(?:ni|et|ou|or|nor|and)\\s+)${PETITS_MOTS}${MOT_DE_PERSONNE}\\b)*`, "g");
/**
 * Des mots du corps ou de la famille qui ne montrent personne : « fait main », « un sac à main », « une crème pour les mains »,
 * « vu de face », « au format portrait », « une montre pour homme », « une chambre d'enfant ». Avant le 23 décembre 2026, le
 * sac à main d'un maroquinier faisait refuser toutes ses demandes. (« Tenu à la main » montre bien une main.)
 */
const PAS_UNE_PERSONNE = new RegExp([
  "faite?s?\\s+(?:a\\s+la\\s+)?main", "(?<!(?:ten|pris|prend|port)[a-z]*\\s)a\\s+la\\s+main", "cousue?s?\\s+main", "(?:sacs?|bagages?)\\s+a\\s+main", "mains?\\s+courantes?",
  "(?:cremes?|savons?|gels?|lotions?|huiles?|baumes?|serums?|masques?|soins?|seche|essuie|lave)(?:\\s+|-)(?:(?:pour|de|des)\\s+)?(?:les\\s+)?mains?",
  "(?:vue?s?|photo|pris[es]?|presentee?s?)?\\s*de\\s+face", "en\\s+face", "face\\s+(?:a|aux?)", "(?:en|format|mode)\\s+portrait",
  "chambres?\\s+(?:de\\s+bebes?|d'enfants?|d'ados?)",
  `(?:pour|for)\\s+${PETITS_MOTS}(?:(?:[mst](?:a|on|es)|[nv]o(?:tre|s)|leurs?|my|your|our|his|her)\\s+)?${MOT_DE_PERSONNE}`,
  "by\\s+hand", "hand[-\\s](?:made|cream|soap|bags?|painted|sewn|stitched|poured|blown)",
].map((x) => `\\b(?:${x})\\b`).join("|"), "g");
const sansLesExclusions = (t: string) => t.replace(PAS_UNE_PERSONNE, " ").replace(/\bpersonne\s+n(?:e\b|')/g, " ").replace(/\b(?:il )?n'y a(?:ura|it)?\s+personne\b/g, " ").replace(EXCLUSION, " ");
/** Le texte parle-t-il d'une personne à montrer, en français ou en anglais ? Une exclusion n'en est pas une. */
export const parleDUnePersonne = (texte: string) => { const t = sansLesExclusions(plier(texte ?? "").replace(/’/g, "'")); return mentionsPerson(t) || PERSONNE_FR_RE.test(t); };

/**
 * Une demande qui montre une personne n'est faite qu'avec l'accord du client (`accord` : le bouton « Autoriser des personnes » de
 * son projet, ou la photo de cette personne avec son accord écrit). Rend la phrase dite quand il manque, null sinon : elle
 * dit où il se donne (l'écran de l'atelier, lui, le propose dans une fenêtre et relance la demande).
 */
export function controlePersonnes(texte: string, accord: boolean, lang: "fr" | "en"): string | null {
  if (!parleDUnePersonne(texte) || accord) return null;
  return lang === "fr"
    ? "Jamais de personne dans une image sans accord écrit. Il se donne en allumant « Autoriser des personnes », dans l'onglet Images. Sinon, la scène se fait sans personne."
    : "Never a person in an image without written consent. Give it by switching on \"Allow people\" in the Images tab. Otherwise, the scene is made with nobody in it.";
}

/** Version du texte des conditions : une nouvelle version demande un nouvel accord. */
export const CONDITIONS_VERSION = "2026-12-23";

/**
 * Depuis le 22 décembre 2026, dit simplement et sans nom de société : ce que les fabricants des outils exigent de l'usager
 * tient en une ligne (rien d'illégal, de trompeur ni de blessant ; ne pas cacher qu'une image est faite par l'IA). Le 23, la
 * ligne des personnes dit la vraie règle : l'accord du client, qu'il donne à l'écran.
 */
/** Les conditions de l'atelier, lues et acceptées une fois (obligations des fournisseurs accordés). */
export const CONDITIONS: readonly (readonly [string, string])[] = [
  ["Vous ne déposez que des photos sur lesquelles vous avez les droits.", "You only upload photos you have the rights to."],
  ["Aucune personne n'apparaît sans votre accord. Une personne créée par l'IA : seulement si vous l'autorisez. Une vraie personne : seulement avec sa photo et son accord écrit.", "No person appears without your consent. An AI-made person: only if you allow it. A real person: only with their photo and their written consent."],
  ["Pas de marque, de logo ni de produit d'une autre entreprise dans vos créations.", "No other company's brand, logo or product in your creations."],
  ["Chaque demande et chaque photo sont vérifiées avant toute création ; une demande refusée n'est pas comptée.", "Every request and photo is checked before anything is made; a refused request is not charged."],
  ["Vos créations vous appartiennent. Une image faite par l'IA garde sa marque « faite par l'IA », et la mention que la loi demande quand il le faut : vous ne les retirez pas.", "Your creations are yours. An AI image keeps its \"made by AI\" marking, and the notice the law requires when needed: you don't remove them."],
  ["Rien d'illégal, de trompeur ni de blessant, et jamais le sosie d'une personne connue : les outils de création l'interdisent, et leurs règles d'usage valent aussi ici.", "Nothing illegal, misleading or hurtful, and never a lookalike of a known person: the creation tools forbid it, and their terms of use apply here too."],
];
