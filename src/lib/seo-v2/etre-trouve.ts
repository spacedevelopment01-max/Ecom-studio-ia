/**
 * ÊTRE TROUVÉ SUR GOOGLE, DIT EN MOTS SIMPLES (23 décembre 2026). Le moteur des textes pense en intentions, en maillage et en balises ;
 * le client lisait tout cela tel quel. Ici, il lit ce que ses clients tapent, ce qui lui manque, et la phrase toute prête à dire à SINA.
 * Rien n'est inventé : des pistes tirées de son projet, jamais un nombre de recherches ni une place promise.
 */
import { pick, type Lang } from "../i18n";
import type { SeoStrategy } from "./types";

export type Manque = { dit: string; demande: string };
export type EtreTrouve = { recherches: string[]; manque: Manque[]; pagesAFaire: string[] };

type Deux = readonly [fr: string, en: string];
/** Ce que le moteur note comme inconnu → ce que le client lit → ce qu'il dit à SINA (il complète entre crochets). */
const MANQUES: { si: RegExp; dit: Deux; demande: Deux }[] = [
  { si: /^détails des prestations/i, dit: ["Comment se passe une prestation : les étapes, les matériaux, les délais.", "How a job goes: the steps, the materials, the timing."], demande: ["Voici comment se passe une prestation chez moi : [les étapes, les matériaux, les délais].", "Here is how a job goes with me: [steps, materials, timing]."] },
  { si: /caractéristiques confirmées|confirmed specifications/i, dit: ["Les détails de vos produits : dimensions, matières, entretien.", "The details of your products: size, materials, care."], demande: ["Voici les détails de mon produit : [dimensions, matières, entretien].", "Here are the details of my product: [size, materials, care]."] },
  { si: /^conditions de livraison/i, dit: ["Vos conditions de livraison.", "Your delivery terms."], demande: ["Voici mes conditions de livraison : [délai, prix, pays].", "Here are my delivery terms: [time, price, countries]."] },
  { si: /^conditions de retour/i, dit: ["Vos conditions de retour.", "Your return terms."], demande: ["Voici mes conditions de retour : [délai, qui paie le renvoi].", "Here are my return terms: [time limit, who pays]."] },
  { si: /^prix$/i, dit: ["Votre prix.", "Your price."], demande: ["Mon prix est de [prix].", "My price is [price]."] },
  { si: /^zone d'intervention/i, dit: ["Les villes où vous intervenez.", "The towns you serve."], demande: ["J'interviens à [vos villes].", "I work in [your towns]."] },
  { si: /^coordonnées/i, dit: ["Comment vous joindre.", "How to reach you."], demande: ["On peut me joindre au [téléphone] ou à [adresse e-mail].", "I can be reached at [phone] or [email]."] },
  { si: /^preuves/i, dit: ["Vos garanties ou vos labels, si vous en avez.", "Your warranties or labels, if you have any."], demande: ["J'ai ces garanties ou ces labels : [lesquels].", "I have these warranties or labels: [which ones]."] },
  { si: /^catégorie du produit/i, dit: ["Ce que vous vendez, en deux mots.", "What you sell, in two words."], demande: ["Je vends [quoi, en deux mots].", "I sell [what, in two words]."] },
];

export function etreTrouve(s: Pick<SeoStrategy, "clusters" | "gaps" | "priorityPages" | "business">, lang: Lang = "fr"): EtreTrouve {
  const recherches: string[] = [], vu = new Set<string>();
  // Ce qu'on tape pour acheter ou faire appel à lui ; les questions, elles, sont des idées d'articles.
  const garder = (t: string) => { const k = t.trim().toLowerCase(); if (k && !vu.has(k) && !/ : /.test(k)) { vu.add(k); recherches.push(t.trim()); } };
  for (const c of s.clusters) if (["local", "commercial", "transactional"].includes(c.primary.intent)) garder(c.primary.term);
  for (const v of s.clusters[0]?.variants ?? []) if (["local", "transactional"].includes(v.intent)) garder(v.term);
  const manque: Manque[] = [];
  const ajouter = (m: Manque) => { if (!manque.some((x) => x.dit === m.dit)) manque.push(m); };
  for (const g of s.gaps) {
    const offre = g.match(/^(?:À confirmer : proposez-vous « (.+?) »|To confirm: do you offer "(.+?)")/);
    if (offre) { const x = offre[1] ?? offre[2]; ajouter({ dit: pick(lang, `Proposez-vous « ${x} » ? On le cherche souvent avec votre métier.`, `Do you offer "${x}"? People often search for it with your trade.`), demande: pick(lang, `Je propose aussi « ${x} ».`, `I also offer "${x}".`) }); continue; }
    const r = MANQUES.find((x) => x.si.test(g));
    if (r) ajouter({ dit: pick(lang, r.dit[0], r.dit[1]), demande: pick(lang, r.demande[0], r.demande[1]) });
  }
  return { recherches: recherches.slice(0, 6), manque: manque.slice(0, 4), pagesAFaire: s.priorityPages.filter((x) => x.kind === "service" && x.status === "planned").map((x) => x.title).slice(0, 8) };
}
