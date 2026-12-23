/**
 * Langues du studio (interface et contenus créés). Fichier utilisable côté navigateur et serveur.
 * Deux langues distinctes :
 * - la langue de l'interface (choix du visiteur, cookie « ecs-lang ») ;
 * - la langue des contenus d'un projet (réglage du projet, remplaçable action par action).
 */
export type Lang = "fr" | "en";

export const LANGS: { id: Lang; label: string; short: string; flag: string }[] = [
  { id: "fr", label: "Français", short: "FR", flag: "🇫🇷" },
  { id: "en", label: "English", short: "EN", flag: "🇬🇧" },
];

export const LANG_COOKIE = "ecs-lang";
/** En-tête envoyé par le studio pour créer un contenu dans une autre langue que celle du projet. */
export const CONTENT_LANG_HEADER = "x-content-lang";

export const isLang = (v: unknown): v is Lang => v === "fr" || v === "en";

/**
 * « 3 photo(s) » ne se dit pas à un client : la marque du pluriel suit le nombre qui la précède dans la même phrase (« 1 photo »,
 * « 3 photos prêtes ») ; sans nombre, c'est le pluriel. Un mot qui change en entier s'écrit avec ses deux formes : « 1 photo(s)
 * (est|sont) prête(s) ». Une seule règle, pour tous les écrans et toutes les réponses du Studio.
 */
const PLURIEL = /(?<=\p{L})\((s|x|es)\)|\(([\p{L}'’ ]+)\|([\p{L}'’ ]+)\)/gu;
export function accorder(texte: string, lang: Lang): string {
  if (!texte.includes("(") || !texte.match(PLURIEL)) return texte;
  return texte.replace(PLURIEL, (_m, fin: string | undefined, seul: string | undefined, plusieurs: string | undefined, i: number) => {
    const phrase = texte.slice(0, i).split(/[.!?;:\n]\s/).at(-1)!, nombres = [...phrase.matchAll(/(?<![\p{L}\d])(\d+(?:[.,]\d+)?)(?=[\s\u00a0\u202f])/gu)];
    const n = nombres.length ? Number(nombres.at(-1)![1].replace(",", ".")) : 2;
    const un = lang === "en" ? n === 1 : n < 2;
    return un ? seul ?? "" : plusieurs ?? fin!;
  });
}
const dit = <T,>(x: T, lang: Lang): T => (typeof x === "string" ? (accorder(x, lang) as T) : x);

/** Choisit la version de la langue demandée. */
export const pick = <T,>(lang: Lang, fr: T, en: T): T => (lang === "en" ? dit(en, "en") : dit(fr, "fr"));

/** Locale Intl / date-fns correspondante. */
export const intlLocale = (lang: Lang) => (lang === "en" ? "en-GB" : "fr-FR");
/** Le premier du mois s'écrit « 1er janvier » ; les dates du navigateur disent « 1 janvier ». */
export const premierDuMois = (date: string) => date.replace(/(?<!\d)1 (?=(?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc))/giu, "1er ");

/** Langue préférée d'après l'en-tête Accept-Language : français si demandé en premier, anglais sinon. */
export function langFromAcceptLanguage(h: string | null | undefined): Lang {
  if (!h) return "fr";
  const first = h.split(",")[0]?.trim().toLowerCase() ?? "";
  if (first.startsWith("fr")) return "fr";
  if (first.startsWith("en")) return "en";
  // Aucune langue précise (« * ») : français, la langue d'origine du studio.
  if (!/[a-z]{2}/i.test(first)) return "fr";
  return /\bfr\b/.test(h.toLowerCase()) ? "fr" : "en";
}

/** Lit la langue dans une chaîne de cookies (« a=1; ecs-lang=en »). */
export function langFromCookieHeader(cookie: string | null | undefined): Lang | null {
  const m = /(?:^|;\s*)ecs-lang=(fr|en)\b/.exec(cookie ?? "");
  return m ? (m[1] as Lang) : null;
}
