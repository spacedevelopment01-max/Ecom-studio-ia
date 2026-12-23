/**
 * « Retours 14 jours, à ma charge » : le client parle de lui, mais c'est l'acheteur qui le lit sur le site, et « ma charge » devient la sienne :
 * tout le contraire (23 décembre 2026). Ses conditions de livraison et de retour gardent ses mots, dites du côté de la boutique.
 */
const PAIRES: [RegExp, string][] = [
  [/(?<!\p{L})à ma charge(?!\p{L})/giu, "à notre charge"], [/(?<!\p{L})à mes frais(?!\p{L})/giu, "à nos frais"],
  [/(?<!\p{L})je paie(?!\p{L})/giu, "nous payons"], [/(?<!\p{L})je prends en charge(?!\p{L})/giu, "nous prenons en charge"], [/(?<!\p{L})je rembourse(?!\p{L})/giu, "nous remboursons"], [/(?<!\p{L})j['’]offre(?!\p{L})/giu, "nous offrons"],
  [/(?<!\p{L})à la charge (?:du client|de l['’]acheteur|de l['’]acheteuse)(?!\p{L})/giu, "à votre charge"], [/(?<!\p{L})aux frais (?:du client|de l['’]acheteur|de l['’]acheteuse)(?!\p{L})/giu, "à vos frais"],
  [/\bat my (?:expense|cost)\b/gi, "at our expense"], [/\bI pay\b/g, "we pay"],
];
export function luParLAcheteur(x: string): string {
  const y = PAIRES.reduce((s, [a, b]) => s.replace(a, b), x);
  return y !== x && /^\p{Lu}/u.test(x) ? y.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : y;
}
