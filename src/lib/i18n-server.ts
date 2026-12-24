/**
 * Langues côté serveur : chaque requête API et chaque tâche du worker s'exécute avec
 * - `ui` : la langue de l'interface de la personne (messages, erreurs, libellés de tâches) ;
 * - `content` : la langue des contenus créés (textes de boutique, images, vidéos, publications…).
 *
 * `L(fr, en)` choisit selon la langue de l'interface, `C(fr, en)` selon la langue des contenus.
 * Ces fonctions s'appellent au moment de l'exécution (jamais dans une constante de module).
 * Ce fichier ne doit pas être importé par un composant navigateur.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { CONTENT_LANG_HEADER, LANG_COOKIE, isLang, langFromAcceptLanguage, langFromCookieHeader, pick, type Lang } from "./i18n";
import { getSetting, setSetting } from "./settings";

type Store = { ui: Lang; content: Lang; contentForced: boolean };
const als = new AsyncLocalStorage<Store>();

export function runWithLang<T>(s: { ui?: Lang; content?: Lang; contentForced?: boolean }, fn: () => T): T {
  const ui = s.ui ?? "fr";
  return als.run({ ui, content: s.content ?? ui, contentForced: !!s.contentForced }, fn);
}

export const uiLang = (): Lang => als.getStore()?.ui ?? "fr";
export const contentLang = (): Lang => als.getStore()?.content ?? "fr";
/** La langue des contenus a-t-elle été choisie pour cette action (et non héritée du projet) ? */
export const contentLangForced = () => !!als.getStore()?.contentForced;
export const hasLangContext = () => !!als.getStore();

/** Texte dans la langue de l'interface. */
export const L = <T,>(fr: T, en: T): T => pick(uiLang(), fr, en);
/** Texte dans la langue des contenus créés. */
export const C = <T,>(fr: T, en: T): T => pick(contentLang(), fr, en);

/**
 * Texte dans les deux langues de l'interface : `fn` (qui utilise `L`) est évalué en français puis en anglais.
 * Sert aux textes enregistrés (résumés d'étapes, versions) qui doivent s'afficher plus tard dans la langue
 * de la personne qui les lit, et non dans celle du moment où ils ont été produits.
 */
export function inBothLangs(fn: () => string): { fr: string; en: string } {
  const s = als.getStore();
  const at = (ui: Lang) => als.run({ ui, content: s?.content ?? ui, contentForced: s?.contentForced ?? false }, fn);
  return { fr: at("fr"), en: at("en") };
}

/** Applique la langue du projet aux contenus, sauf si l'action a demandé une autre langue. */
export function setProjectContentLang(lang: Lang | undefined) {
  const s = als.getStore();
  if (s && !s.contentForced && lang) s.content = lang;
}

/** Exécute `fn` en créant les contenus dans `lang`. */
export function withContentLang<T>(lang: Lang, fn: () => T): T {
  const s = als.getStore();
  return als.run({ ui: s?.ui ?? "fr", content: lang, contentForced: true }, fn);
}

/** Langues d'une requête : cookie de l'interface (ou Accept-Language), et langue des contenus imposée par l'en-tête. */
export function langFromRequest(req: Request): { ui: Lang; content?: Lang; contentForced: boolean } {
  const ui = langFromCookieHeader(req.headers.get("cookie")) ?? langFromAcceptLanguage(req.headers.get("accept-language"));
  const h = req.headers.get(CONTENT_LANG_HEADER);
  return isLang(h) ? { ui, content: h, contentForced: true } : { ui, contentForced: false };
}

/** Langue d'interface mémorisée pour un compte (utilisée par le worker et les e-mails). */
export function userLang(userId: string | null | undefined): Lang {
  const v = userId ? getSetting(`user.${userId}.lang`) : null;
  return isLang(v) ? v : "fr";
}

/** Le français choisi se note aussi : sans trace, un appareil neuf ne pouvait pas le retrouver. */
export function setUserLang(userId: string, lang: Lang) {
  setSetting(`user.${userId}.lang`, lang);
}

/**
 * À l'ouverture d'une session : l'appareil où la langue a été choisie la donne au compte ; un appareil neuf prend celle du compte (la connexion depuis un
 * téléphone ne remet pas en français un compte passé en anglais, ni ses e-mails). Renvoie la langue à poser sur l'appareil, ou null s'il a déjà la sienne.
 */
export function accorderLaLangue(req: Request, userId: string): Lang | null {
  const duCompte = getSetting(`user.${userId}.lang`);
  if (!langFromCookieHeader(req.headers.get("cookie")) && isLang(duCompte)) return duCompte;
  setUserLang(userId, uiLang());
  return null;
}

/** Langue de l'interface dans un composant serveur ou une page (cookie, sinon Accept-Language). */
export async function serverLang(): Promise<Lang> {
  const { cookies, headers } = await import("next/headers");
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  return langFromAcceptLanguage((await headers()).get("accept-language"));
}
