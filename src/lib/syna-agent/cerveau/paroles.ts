/**
 * CE QU'IL A DIT (22 décembre 2026). Rien n'entre dans sa fiche qu'il n'ait dit : cette règle reste. Le garde-fou d'avant la
 * tenait mal. Il ne regardait que son dernier message et se contentait d'un seul mot en commun : il refusait « ni nom ni
 * logo », dit deux messages plus tôt, et « oui à tout » après une proposition de SINA (conversation jouée du 22 décembre :
 * six refus de suite, une carte acceptée pour rien, une cliente qui se lasse) ; et il laissait passer une phrase inventée
 * autour d'un seul mot vrai.
 *
 * Maintenant : tout ce qu'il a écrit compte, à n'importe quel moment ; quand son dernier message est un accord (« oui à
 * tout », un bouton cliqué), ce que SINA venait de lui proposer compte aussi ; et au moins la moitié des mots, et tous les
 * nombres, doivent s'y trouver.
 */
import { lastMessages } from "../store";

/** Sans accents ni majuscules, comme le texte d'`entendu`. */
export const enPlat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").toLowerCase();
const motsDe = (t: string) => new Set(enPlat(t).match(/[a-z]{4,}/g) ?? []);
const nombresDe = (t: string) => new Set((t.match(/\d+/g) ?? []).map((x) => x.replace(/^0+(?=\d)/, "")));

/** Un accord : il dit oui à ce qu'on vient de lui proposer, sans commencer par un refus. */
const ACCORD = /\b(?:oui|ouais|ok|okay|d'accord|dac|parfait|nickel|impec(?:cable)?|c'est (?:ca|bon|juste|exact|tout a fait ca)|tout a fait|je valide|on valide|ca me va|ca marche|vas[- ]y|allez|carrement|bien sur|exactement|voila|tres bien|top)\b/;
export const estUnAccord = (texte: string): boolean => { const t = enPlat(texte).trim(); return !/^(?:non|nan|pas du tout|surtout pas)\b/.test(t) && ACCORD.test(t); };

export type Paroles = { texte: string; mots: Set<string>; nombres: Set<string> };

/** Tout ce qu'il a écrit dans ce fil, et ce qu'il vient d'accepter. `null` : il n'a encore rien écrit. */
export function entendu(cid: string): Paroles | null {
  const lignes = lastMessages(cid, 400), siens = lignes.filter((m) => m.role === "user" && !m.content?.discussion && String(m.content?.text ?? "").trim());
  if (!siens.length) return null;
  const dernier = siens[siens.length - 1], dit = String(dernier.content.text);
  const parts = siens.map((m) => String(m.content.text));
  const avant = lignes.filter((m) => m.role === "assistant" && m.seq < dernier.seq && (m.content?.message || m.content?.question)).at(-1)?.content;
  const choix = (avant?.question?.choices ?? []) as string[];
  if (avant && (estUnAccord(dit) || choix.some((c) => enPlat(c).trim() === enPlat(dit).trim()))) parts.push(String(avant.message ?? ""), String(avant.question?.text ?? ""));
  const texte = parts.join("\n");
  return { texte: enPlat(texte), mots: motsDe(texte), nombres: nombresDe(texte) };
}

/** Cette valeur vient-elle de lui ? Au moins la moitié de ses mots, et tous ses nombres. */
export function estDit(e: Paroles | null, valeur: string): boolean {
  if (!e) return true;
  const v = valeur.trim();
  if (!v || e.texte.includes(enPlat(v))) return true;
  if ([...nombresDe(v)].some((x) => !e.nombres.has(x))) return false;
  const mots = [...motsDe(v)];
  return mots.length ? mots.filter((m) => e.mots.has(m)).length / mots.length >= 0.5 : nombresDe(v).size > 0;
}
