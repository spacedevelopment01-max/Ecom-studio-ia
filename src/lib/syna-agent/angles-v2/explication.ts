/**
 * CE QU'EST UN ANGLE MARKETING, DIT AU CLIENT AVANT TOUTE DÉPENSE (demande du propriétaire du 28 novembre 2026, mot pour
 * mot : « je veux aussi que le client puisse choisir de ne pas choisir d'angle marketing avant même de les faires et
 * bien-sûr leur expliquer ce que veux dire angle marketing pour faire leur choix »).
 *
 * L'explication part de SA définition (docs/studio/METHODE-ANGLES-RETENUE.md), dite en mots simples et appliquée à
 * l'activité du client : un seul produit, plusieurs produits, ou des prestations. Jamais un exemple tiré d'un projet
 * d'essai : le seul exemple est le sien (son produit, sa marque, son activité). Écrite par le code, sans appel payant.
 */
import { L } from "../../i18n-server";
import type { FicheDesAngles } from "./consignes";

/** La définition du propriétaire, mot pour mot (28 novembre 2026). */
export const DEFINITION_DU_PROPRIETAIRE = "« Un angle marketing est une stratégie permettant de rendre une marque et son offre désirables auprès d'une typologie de clientèle précise, en s'appuyant sur ses envies, ses besoins, ses émotions, ses aspirations, ses frustrations et ses motivations d'achat. Les différents angles doivent chercher à séduire des clientèles différentes avec la même marque et la même offre commerciale. »";

export type Activite = "monoproduit" | "multiproduit" | "services";
/** Un seul produit, plusieurs produits, ou des prestations : d'après ce qu'il a dit (ses noms de produits, son offre). */
export function activiteDe(f: Pick<FicheDesAngles, "services" | "produits" | "unSeul">): Activite {
  if (f.services) return "services";
  return f.produits.length === 1 || (!f.produits.length && f.unSeul) ? "monoproduit" : "multiproduit";
}

/** Sur quoi porte la réflexion, selon l'activité (mots du propriétaire). */
const SUR_QUOI = {
  monoproduit: (p: string) => L(`ton produit${p ? `, ${p}` : ""}`, `your product${p ? `, ${p}` : ""}`),
  multiproduit: () => L("toute ta marque, pas un produit à la fois", "your whole brand, not one product at a time"),
  services: () => L("ton activité et tes prestations", "your business and your services"),
} as const;

/**
 * L'explication, en quelques phrases simples, tutoyées, à dire telle quelle (ou presque) au client : ce qu'est un angle,
 * appliqué à son activité, ce que SINA ferait, et le choix qui reste le sien. `cout` : « environ 9 % de ton budget IA du
 * mois », le coût probable seul (jamais un plafond).
 */
export function explicationDesAngles(f: Pick<FicheDesAngles, "services" | "produits" | "nom" | "unSeul">, cout: string): string {
  const a = activiteDe(f), quoi = a === "monoproduit" ? SUR_QUOI.monoproduit(f.produits[0] ?? "") : SUR_QUOI[a]();
  const marque = f.nom ? `« ${f.nom} »` : L("ta marque", "your brand");
  return L(
    [
      `Un angle marketing, c'est une façon de donner envie de ${marque} à un type de clients précis, en partant de ce qu'ils désirent, de ce qui leur manque, de ce qui les touche et de ce qui les décide à acheter.`,
      `Ta marque et ton offre restent les mêmes : ce qui change d'un angle à l'autre, c'est la personne à qui tu parles, et la raison pour laquelle elle a envie de toi.`,
      `Pour toi, la réflexion porte sur ${quoi}.`,
      `Si tu veux, je fais une vraie recherche sur ton marché, puis je te propose trois angles pour trois clientèles différentes ; tu en choisis un, et toute ta communication se construit autour de lui (ton site, tes textes, tes publications, tes publicités). Cela prend une dizaine de minutes et ${cout}.`,
      `Tu peux aussi ne pas en faire : je continue avec ta marque seule, et tu pourras me les demander plus tard.`,
    ].join(" "),
    [
      `A marketing angle is a way to make ${marque} desirable to one precise kind of customer, starting from what they want, what they miss, what moves them and what makes them buy.`,
      "Your brand and your offer stay the same: what changes from one angle to another is who you talk to, and why they want you.",
      `For you, the thinking is about ${quoi}.`,
      `If you like, I do real research on your market, then I offer you three angles for three different kinds of customers; you pick one and all your communication is built around it (your site, texts, posts, ads). It takes about ten minutes and ${cout}.`,
      "You can also skip them: I carry on with your brand alone, and you can ask me for them later.",
    ].join(" "),
  );
}
