/**
 * LES RÈGLES FRANÇAISES D'UNE PUBLICATION (docs/studio/recherches-2026-12-22/regles.md). Trois contrôles, sans IA :
 *  - « soldes » ne s'écrit que pendant les soldes, à la date où la publication paraît ;
 *  - des aliments ne se vendent pas avec plus de 34 % de réduction (« deux achetés, un offert » au mieux), jusqu'au
 *    15 avril 2028 ;
 *  - une image créée n'est jamais présentée comme une preuve (« avant et après », « photo réelle », « résultat obtenu »).
 * Module pur : il reçoit ce qu'il juge.
 */
import { formatInTimeZone } from "date-fns-tz";
import { soldes } from "../ciel/moments";

const JOUR = 86_400_000;
const numero = (an: number, mois: number, jour: number) => Date.UTC(an, mois - 1, jour) / JOUR;
export const FIN_PLAFOND_ALIMENTS = Date.UTC(2028, 3, 15, 22);

/** Les soldes sont-ils ouverts à cette date (France métropolitaine, quatre semaines, dès 8 h le premier jour) ? */
export function pendantLesSoldes(at: number, tz = "Europe/Paris"): boolean {
  const [an, mois, jour, heure] = formatInTimeZone(at, tz, "yyyy-M-d-H").split("-").map(Number), n = numero(an, mois, jour), s = soldes(an);
  return [s.hiver, s.ete].some((d) => { const debut = numero(an, d.mois, d.jour); return n >= debut && n < debut + 28 && (n > debut || heure >= 8); });
}

/** « Soldes », « en solde », « soldé » ; jamais « solde de compte », « solde restant » ni « nos soldats ». */
const SOLDES = /(?<![\p{L}\p{N}])(?:soldes|en solde|soldé(?:e|s|es)?)(?![\p{L}\p{N}])/iu;
export const parleDeSoldes = (texte: string) => SOLDES.test(texte);

const LOT_EXCESSIF = /(?:\b1|\bune?)\s+(?:\p{L}+\s+){0,3}acheté(?:e|s|es)?\s*(?:,|=|:|\+|et)?\s*(?:1|une?|le deuxième|la deuxième|le 2e|la 2e)\s+(?:\p{L}+\s+){0,2}(?:offert|gratuit)|\b(?:2|deux)\s+pour\s+(?:le prix d['’]\s*)?(?:1|une?)\b|\bmoitié prix\b/iu;
/** La plus forte réduction écrite, en pourcentage (« -40 % », « 40 % de réduction ») ; un lot trop généreux compte pour 50. */
export function reductionEcrite(texte: string): number {
  let max = LOT_EXCESSIF.test(texte) ? 50 : 0;
  for (const m of texte.matchAll(/([-−–]\s*)?(\d{1,3})\s*%(\s*(?:de\s+)?(?:remises?|réductions?|rabais|moins|offerts?|off\b))?/giu)) if (m[1] || m[3] || /(?:remises?|réductions?|rabais|promo(?:tion)?s?)[^.!?\n]{0,24}$/iu.test(texte.slice(0, m.index))) max = Math.max(max, Number(m[2]));
  return max;
}

const PREUVE = /photos? (?:réelles?|non retouchées?|prises? (?:chez|par) (?:un|une|nos|mes) client)|avant\s*(?:\/|et|&|-)\s*après|résultats? (?:réels?|obtenus?|constatés?)|(?:un|une|nos|mes) client(?:e|s|es)? (?:en )?photo|la preuve en (?:images?|photos?)|voyez (?:par )?vous-mêmes? le résultat|real (?:photos?|results?)|before\s*(?:\/|and|&)\s*after/iu;
export const presenteCommePreuve = (texte: string) => PREUVE.exec(texte)?.[0] ?? null;

export type RegleManquee = { code: "soldes_hors_periode" | "aliments_34" | "image_creee_preuve"; texte: string };
export function reglesFrancaises(o: { texte: string; at: number | null; tz?: string | null; aliments: boolean; imageCreee: boolean; france?: boolean; maintenant?: number }): RegleManquee[] {
  const out: RegleManquee[] = [], quand = o.at ?? o.maintenant ?? Date.now();
  if (o.france !== false && parleDeSoldes(o.texte) && !pendantLesSoldes(quand, o.tz || "Europe/Paris")) out.push({ code: "soldes_hors_periode", texte: "Le mot « soldes » est réservé aux périodes de soldes : écrivez « offre » ou « promotion », ou changez la date" });
  if (o.france !== false && o.aliments && quand < FIN_PLAFOND_ALIMENTS && reductionEcrite(o.texte) > 34) out.push({ code: "aliments_34", texte: "Des aliments ne peuvent pas être réduits de plus de 34 % : « deux achetés, un offert » au mieux" });
  const preuve = o.imageCreee ? presenteCommePreuve(o.texte) : null;
  if (preuve) out.push({ code: "image_creee_preuve", texte: `« ${preuve} » : cette image a été créée, elle ne peut pas être présentée comme une preuve. Changez la phrase ou mettez votre propre photo` });
  return out;
}
