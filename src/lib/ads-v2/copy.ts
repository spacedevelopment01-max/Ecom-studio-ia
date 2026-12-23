/**
 * Rédaction des annonces (Ads V2) : une accroche, un texte principal (accroche → bénéfice concret → preuve →
 * appel), un titre, une description, un bouton et une seconde accroche pour le test A/B, par angle.
 *
 *  - version locale (forfait sans IA, ou repli) : construite sur la MATIÈRE de l'angle (fait confirmé, usage,
 *    objection et sa réponse…), sans rien inventer ; naturelle, mais sobre ;
 *  - version IA (concepteur-rédacteur) : un seul appel pour toute la série, une seule reprise avec les défauts
 *    exacts relevés par le contrôle des affirmations ; ce qui reste fautif repasse à la version locale.
 */
import { z } from "zod";
import type { Lang } from "../i18n";
import { charter, langName } from "../ai/prompts";
import { CTAS } from "./platforms";
import type { AdCopy, AdInsight, AnglePlan, AngleType } from "./types";
import { REGLE_DE_LA_RECOPIE } from "../syna-agent/angles-v2/communication";

const count = (t: string) => t.split(/\s+/).filter(Boolean).length;
const DANGLING = /\s+(de|des|du|la|le|les|d'|l'|un|une|et|ou|où|à|au|aux|en|pour|avec|sur|dans|chez|par|sans|qui|que|dont|quand|ce|cette|ces|sa|son|ses|votre|vos|est|sont|ne|se|plus|of|the|a|an|and|or|to|for|with|on|in|that|when|where|your|is|are)$/i;
const sansFin = (t: string) => { let x = t.replace(/[\s,;:·—–-]+$/, ""); while (DANGLING.test(x)) x = x.replace(DANGLING, "").replace(/[\s,;:·—–-]+$/, ""); return x; };
/** Les morceaux d'une phrase qui se lisent seuls (« La pièce maîtresse — Le salon enfin fini » en a deux). */
const morceaux = (t: string) => t.split(/\s+[—–·-]\s+|\s*[:;]\s+|[.!?…]+\s+/).map((x) => x.trim()).filter(Boolean);
/** Un texte trop long garde sa partie la plus longue qui tient en entier ; à défaut, il s'arrête à un mot, jamais sur un mot de liaison. */
const cut = (t: string, n: number) => (t.length <= n ? t : morceaux(t).filter((x) => x.length <= n && count(x) >= 2).sort((a, b) => b.length - a.length)[0] ?? sansFin(t.slice(0, n + 1).replace(/\s+\S*$/, "")));
/** Accroche limitée à `n` mots, jamais coupée au milieu d'une idée (« … acier et ») : une accroche « tête : nom » trop
 * longue garde la partie qui tient en entier ; sinon les mots de liaison laissés en fin sont retirés. */
export const words = (t: string, n: number) => {
  if (count(t) <= n) return t;
  const parts = t.split(/\s*:\s*/).filter(Boolean);
  const whole = parts.length > 1 ? [...parts].reverse().find((x) => count(x) >= 2 && count(x) <= n) : undefined;
  if (whole) return whole;
  const entier = morceaux(t).filter((x) => count(x) >= 3 && count(x) <= n).sort((a, b) => count(b) - count(a))[0];
  return entier ?? sansFin(t.split(/\s+/).filter(Boolean).slice(0, n).join(" "));
};
const lowerFirst = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
const noDot = (t: string) => t.trim().replace(/[.!?…]+$/, "");

/** Bouton adapté à l'angle et au mode de contact (choisi dans la liste des régies). */
export function ctaFor(i: AdInsight, a: AnglePlan, lang: Lang): string {
  const list = CTAS[i.business][lang];
  if (i.business === "services") return i.contactMode === "quote" ? list[1] : i.contactMode === "call" ? list[2] : i.contactMode === "booking" ? list[0] : list[3];
  const byType: Partial<Record<AngleType, number>> = { demonstration: 3, detail: 3, offer: 1, gift: 1, proof: 2, objection: 2 };
  return list[byType[a.type] ?? 0];
}

/** Version locale, honnête, construite uniquement sur la matière de l'angle. */
export function localCopy(i: AdInsight, a: AnglePlan, lang: Lang, limits: { hookWords: number; headline: number; description: number; primaryFirstLine: number }): AdCopy {
  const en = lang === "en";
  const t = (fr: string, e: string) => (en ? e : fr);
  const name = i.offerName;
  const [head, tail] = a.material.split(/\s*(?:→|:)\s*/, 2);
  const proof = i.facts.find((f) => !a.material.includes(f.value));
  const proofLine = proof ? `${proof.label} : ${proof.value}.` : "";
  let hook = "";
  let body = "";
  let headline = "";
  let hookB: string | null = null;
  switch (a.type) {
    case "demonstration":
      hook = i.business === "services" ? noDot(head) : t(`${name}, ${lowerFirst(noDot(a.material))}`, `${name}: ${lowerFirst(noDot(a.material))}`);
      body = tail ? `${noDot(tail)}.` : t(`${name} à l'œuvre, sans filtre.`, `${name} at work, no filter.`);
      headline = i.business === "services" ? noDot(head) : t(`${name} en action`, `${name} in action`);
      hookB = t(`En vrai : ${lowerFirst(noDot(head))}`, `For real: ${lowerFirst(noDot(head))}`);
      break;
    case "detail":
      hook = tail ? t(`${noDot(head)} : ${lowerFirst(noDot(tail))}`, `${noDot(head)}: ${lowerFirst(noDot(tail))}`) : noDot(a.material);
      body = t(`Un détail qui change tout au quotidien.`, `A detail you notice every day.`);
      headline = t(`${name}, de près`, `${name}, up close`);
      hookB = t(`De près : ${lowerFirst(noDot(tail ?? head))}`, `Up close: ${lowerFirst(noDot(tail ?? head))}`);
      break;
    case "use_case":
      hook = noDot(a.material);
      body = t(`${name}, pensé pour ce moment-là.`, `${name}, made for that moment.`);
      headline = t(`${name}, au quotidien`, `${name}, every day`);
      break;
    case "problem_solution":
      hook = noDot(a.material);
      body = i.difference ? `${noDot(i.difference)}.` : t(`${name} y répond simplement.`, `${name} answers it simply.`);
      headline = t(`La réponse : ${name}`, `The answer: ${name}`);
      hookB = i.difference ? noDot(i.difference) : null;
      break;
    case "objection":
      hook = noDot(head);
      body = `${noDot(tail ?? "")}.`;
      headline = cut(noDot(tail ?? name), limits.headline);
      break;
    case "proof":
      hook = noDot(a.material);
      body = t(`C'est vérifiable, et c'est ce qui compte.`, `It's verifiable, and that's what matters.`);
      headline = cut(noDot(a.material), limits.headline);
      break;
    case "origin_craft":
      hook = tail ? noDot(tail) : noDot(a.material);
      body = t(`${name} : ${lowerFirst(noDot(a.material))}.`, `${name}: ${lowerFirst(noDot(a.material))}.`);
      headline = t(`Le savoir-faire ${i.brand}`, `${i.brand} craftsmanship`);
      break;
    case "gift":
      hook = t(`Une idée à offrir : ${name}`, `A gift idea: ${name}`);
      body = proof ? `${proof.label} : ${proof.value}.` : t(`Simple à offrir, utile tous les jours.`, `Easy to give, useful every day.`);
      headline = t(`${name}, à offrir`, `${name}, to give`);
      break;
    case "local_trust":
      // « Lyon et ses environs », « le Rhône », « toute la France » : l'endroit s'écrit tel que le client l'a dit, sans préposition devinée.
      hook = `${i.category.label.charAt(0).toUpperCase()}${i.category.label.slice(1)}${t(" : ", ": ")}${a.material}`;
      body = t(`Où : ${a.material}.`, `Where: ${a.material}.`);
      headline = cut(`${i.brand} · ${a.material}`, limits.headline);
      hookB = t(`Près de chez vous : ${a.material}`, `Near you: ${a.material}`);
      break;
    case "offer":
      hook = noDot(a.material);
      body = t(`Offre proposée par ${i.brand}, selon ses conditions.`, `Offer from ${i.brand}, subject to its terms.`);
      headline = cut(noDot(a.material), limits.headline);
      break;
  }
  // Une publicité par type de client : elle prend l'accroche et l'argument de SON angle.
  // Le nom de l'angle est un repère entre le Studio et lui : il ne sert jamais de titre à ses clients.
  if (a.client?.message) { hook = a.client.message; headline = a.client.featured || headline; }
  if (a.client?.argument && !body.includes(a.client.argument)) body = `${noDot(a.client.argument)}.`;
  const primaryFirst = cut(`${noDot(hook)}.`, limits.primaryFirstLine);
  // Sans type de client : l'angle choisi du projet (avec un type de client, jamais son accroche répétée partout).
  const selected = a.client ? undefined : i.marketingStrategy?.angleId==='generalist'?undefined:i.marketingStrategy?.angle;
  if (selected) { hook = selected.examples.hero; headline = selected.messages[a.type.length % Math.max(1, selected.messages.length)] || selected.examples.hero; }
  const primary = [primaryFirst, selected?.examples.advertisement, body !== primaryFirst ? body : "", proofLine && !body.includes(proofLine) && a.type !== "gift" ? proofLine : ""].filter(Boolean).join("\n\n");
  return {
    // L'accroche de son angle, deux ou trois mots de trop : mieux vaut la phrase entière que la phrase coupée.
    hook: a.client?.message && count(hook) <= limits.hookWords + 3 ? noDot(hook) : words(hook, limits.hookWords),
    primary,
    headline: cut(headline, limits.headline),
    description: cut(i.brand, limits.description),
    cta: ctaFor(i, a, lang),
    hookB: hookB ? words(hookB, limits.hookWords) : null,
  };
}

// ---------------------------------------------------------------- version IA (un appel pour la série)

const str = z.preprocess((v) => (v == null ? "" : String(v)), z.string());
export const CopySetSchema = z.object({
  ads: z.array(z.object({ angle: str, hook: str, hookB: str.optional(), primary: str, headline: str, description: str, cta: str, sub: str.optional(), visual: str.optional() })).min(1),
});
export type CopySet = z.infer<typeof CopySetSchema>;

export function copySystem(lang: Lang, i: AdInsight, ctas: string[], limits: { hookWords: number; primaryFirstLine: number; headline: number; description: number }): string {
  return `${charter(lang)}

Rôle : concepteur-rédacteur senior d'une agence de publicité (niveau 2026). Tu écris des annonces qui arrêtent le défilement et vendent, sans jamais mentir.
Pour CHAQUE angle donné (dans l'ordre), une annonce qui exploite SA matière et rien d'autre :
- « hook » : TITRE DE L'AFFICHE, posé en très grand sur l'image : 2 à 7 mots (${limits.hookWords} au plus), rythmé, mémorable, propre à ${i.offerName} ; une ou deux phrases très courtes terminées par un point sont bienvenues (ex. « Léger au départ. Grand à l'arrivée. », « Le goût revient. »). AUCUN ORDRE DONNÉ AU LECTEUR (règle du propriétaire) : jamais d'impératif ni d'appel en tête d'accroche ; une scène, une sensation ou un fait à la place. Pas de question vague, pas de slogan creux, aucune promesse non confirmée ;
- « hookB » : une seconde accroche du même angle pour un test A/B, vraiment différente ;
- « primary » : PREMIÈRE LIGNE de ${limits.primaryFirstLine} caractères au plus qui porte l'accroche, puis 1 ou 2 phrases courtes : bénéfice concret, puis preuve (fait confirmé du contexte) ;
- « headline » : ${limits.headline} caractères au plus, sans « ! » ni « ? » ; « description » : ${limits.description} caractères au plus ;
- « cta » : exactement l'un de : ${ctas.join(" | ")} ;
- « sub » : ligne secondaire sous le titre, 45 caractères au plus, faits confirmés seulement, souvent 2 ou 3 éléments séparés par « • » (ex. « Café en grains • Torréfaction artisanale », « Conception • Construction • Rénovation ») ;
- « visual » : la photographie publicitaire idéale en une phrase (sujet, décor, lumière, ambiance), sans texte ni personne inventée.
La matière d'un angle (son type de client, ce qu'il veut, son émotion, son argument) guide l'annonce : ${REGLE_DE_LA_RECOPIE}
Interdits absolus : chiffre, durée, garantie, certification, avis, note, promotion, urgence ou superlatif absents du contexte ; allégation de santé ; attribut personnel (« vous êtes… », « votre acné ») ; MAJUSCULES ; « !! ». Une matière manquante se signale par « [À compléter : …] », jamais inventée.
Ton de la marque : ${i.tone.join(", ") || "naturel"}${i.premium ? " — marque premium : sobriété, précision, aucune exagération" : ""}.
Langue des annonces : ${langName(lang)}.`;
}

export function copyPrompt(i: AdInsight, angles: AnglePlan[], feedback?: string): string {
  return `Produit / activité : ${i.offerName} (${i.category.label}). Marque : ${i.brand}.
Audience : ${i.audience.declared ?? i.audience.persona ?? "large (adultes)"}.${i.audience.adultsOnly ? " Produit pour enfants : on parle aux parents et à l'entourage adulte." : ""}
Faits confirmés : ${i.facts.map((f) => `${f.label} : ${f.value}`).join(" ; ") || "aucun"}.
${i.offer ? `Offre réelle configurée : ${i.offer}.\n` : "Aucune offre ni promotion configurée.\n"}Angles (un par annonce, dans l'ordre) :
${angles.map((a, k) => `${k + 1}. ${a.type} — matière : ${a.material} — levier : ${a.lever}${a.client ? ` — POUR : ${a.client.name} (${a.client.who})${a.client.wants ? ` ; ce qu'il veut : ${a.client.wants}` : ""}${a.client.featured ? ` ; à mettre en avant : ${a.client.featured}` : ""}${a.client.argument ? ` ; argument : ${a.client.argument}` : ""}${a.client.message ? ` ; accroche de son angle : « ${a.client.message} »` : ""}${a.client.emotion ? ` ; émotion : ${a.client.emotion}` : ""}${a.client.chosen ? " (angle choisi par le client)" : " (angle en réserve)"}` : ""}`).join("\n")}${angles.some((a) => a.client) ? "\nChaque annonce parle à SON type de client (« POUR ») et à lui seul : ses mots, sa situation, son envie ; jamais deux annonces pour le même type de client." : ""}
${feedback ? `\nCORRECTIONS EXIGÉES sur la version précédente (toutes, sans rien inventer) :\n${feedback}\n` : ""}Réponds { "ads": [ { "angle": "…", "hook": "…", "hookB": "…", "primary": "…", "headline": "…", "description": "…", "cta": "…", "sub": "…", "visual": "…" } ] }.`;
}
