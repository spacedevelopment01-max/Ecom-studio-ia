/**
 * Ce que la loi demande d'afficher avec un produit (22 décembre 2026, règles 14, 25 et 35) :
 *  - hors alimentaire : le fabricant (nom, adresse postale, courriel), le responsable dans l'Union s'il est ailleurs, la
 *    référence et les avertissements (règlement 2023/988, article 19) ;
 *  - vendu au poids ou au volume : le prix au kilo ou au litre ;
 *  - alimentaire : aucune promotion au-dessus de 34 % (« deux achetés, un offert » au plus).
 * Pur : ni base, ni appel. Un seul endroit écrit ces lignes, l'aperçu, les exports et l'envoi en boutique les reprennent.
 */
import type { ProductData } from "./catalog";

type Fiche = Pick<ProductData, "title"> & Partial<Pick<ProductData, "productType" | "categories" | "tags" | "alimentaire" | "securite" | "contenance" | "price">>;

const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ALIMENT = /\b(alimentaire|epicerie|aliments?|nourriture|gourmandises?|thes?|infusions?|tisanes?|cafes?|chocolats?|biscuits?|gateaux?|bonbons?|confiseries?|confitures?|miels?|huiles? d'olive|vinaigres?|epices?|condiments?|sauces?|sirops?|jus|vins?|bieres?|spiritueux|fromages?|charcuteries?|saucissons?|pates seches|cereales|granola|pains?|patisseries?|macarons?|conserves?|complements? alimentaires?|food|grocery|teas?|coffees?|snacks?)\b/;
// Un objet qui sert à manger ou à boire n'est pas un aliment.
const OBJET = /\b(tasses?|mugs?|theieres?|cafetieres?|infuseurs?|filtres?|boites?|moulins?|carafes?|verres?|bols?|assiettes?|planches?|couteaux?|sacs?|affiches?|bougies?|savons?|livres?|coffrets? vides?|machines?|bouilloires?|accessoires?|croquettes?|gamelles?|t-shirts?)\b/;

/** Le produit se mange-t-il ou se boit-il ? La réponse du client l'emporte ; sinon, les mots de sa fiche. */
export function estAlimentaire(d: Fiche): boolean {
  if (typeof d.alimentaire === "boolean") return d.alimentaire;
  const nom = plat(d.title);
  if (OBJET.test(nom)) return false;
  return ALIMENT.test(nom) || ALIMENT.test(plat([d.productType ?? "", ...(d.categories ?? []), ...(d.tags ?? [])].join(" ; ")));
}

/** Plus forte remise permise sur un aliment, en pourcentage. */
export const REMISE_MAX_ALIMENT = 34;
/** « 2 achetés, 1 offert » vaut 33,3 % : une unité offerte sur les trois emportées. */
export const remiseOfferte = (achetes: number, offerts: number) => (offerts / (achetes + offerts)) * 100;

export const UNITES = ["g", "kg", "ml", "cl", "l"] as const;
export type Unite = (typeof UNITES)[number];
const EN_BASE: Record<Unite, { par: "kg" | "L"; facteur: number }> = { g: { par: "kg", facteur: 0.001 }, kg: { par: "kg", facteur: 1 }, ml: { par: "L", facteur: 0.001 }, cl: { par: "L", facteur: 0.01 }, l: { par: "L", facteur: 1 } };

/** Prix d'un kilo ou d'un litre, en centimes : le prix divisé par la quantité. */
export function prixALUnite(prix: number | null | undefined, c: ProductData["contenance"] | undefined): { centimes: number; par: "kg" | "L" } | null {
  if (prix == null || !c || !(c.quantite > 0)) return null;
  const u = EN_BASE[c.unite];
  return { centimes: Math.round(prix / (c.quantite * u.facteur)), par: u.par };
}
const montant = (centimes: number, devise = "EUR") => new Intl.NumberFormat("fr-FR", { style: "currency", currency: devise }).format(centimes / 100).replace(/\u202f/g, " ");
/** « 250 g · 24,00 € le kilo ». */
export function lignePrixUnite(prix: number | null | undefined, c: ProductData["contenance"] | undefined, devise = "EUR"): string {
  const u = prixALUnite(prix, c);
  return u && c ? `${String(c.quantite).replace(".", ",")} ${c.unite === "l" ? "L" : c.unite} · ${montant(u.centimes, devise)} ${u.par === "kg" ? "le kilo" : "le litre"}` : "";
}

/** Ce qu'il manque avant de vendre, en mots simples (vide : rien). */
export function manquePourVendre(d: Fiche): string[] {
  if (estAlimentaire(d)) return [];
  const s = d.securite, out: string[] = [];
  if (!s?.fabricant) out.push("le nom du fabricant");
  if (!s?.adresse) out.push("son adresse postale");
  if (!s?.courriel) out.push("son courriel");
  return out;
}

const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const REPERE = "es-infos-produit";
/** Les lignes obligatoires, à la suite de la description : rien ne s'écrit pour ce que le client n'a pas donné. */
export function blocObligatoire(d: Fiche & { currency?: string }, prix = d.price): string {
  const unite = lignePrixUnite(prix, d.contenance, d.currency), s = d.securite;
  const l: string[] = [];
  if (s?.fabricant) l.push(`Fabricant : ${[s.fabricant, s.adresse, s.courriel].filter(Boolean).map(e).join(", ")}`);
  if (s?.responsableUE) l.push(`Responsable dans l'Union européenne : ${e(s.responsableUE)}`);
  if (s?.reference) l.push(`Référence : ${e(s.reference)}`);
  if (s?.avertissements) l.push(`Avertissements : ${e(s.avertissements)}`);
  if (!unite && !l.length) return "";
  return `<div class="${REPERE}">${unite ? `<p>${e(unite)}</p>` : ""}${l.length ? `<h3>Fabricant et sécurité</h3>${l.map((x) => `<p>${x}</p>`).join("")}` : ""}</div>`;
}
/** Le même bloc à la suite des repères du bloc d'achat (site fait par SINA) : visible sans l'ouvrir ni le chercher. */
export function avecBlocObligatoire(html: string, bloc: string): string {
  if (!bloc || html.includes(REPERE)) return html;
  const boite = `<div class="tn-infos-loi" style="font-size:.86em;line-height:1.5;margin-top:1.1em">${bloc}</div>`;
  return /<ul class="tn-reperes">/.test(html) ? html.replace(/(<ul class="tn-reperes">[\s\S]*?<\/ul>)/, (_m, u: string) => u + boite) : html.replace(/<\/section>\s*$/, () => `${boite}</section>`);
}
/** Dans Shopify, ces lignes voyagent à la fin de la description du produit : le bloc d'achat les y relit. */
export const BLOC_OBLIGATOIRE_SHOPIFY = `{%- if product.description contains '<div class="${REPERE}">' -%}<div class="${REPERE}">{{ product.description | split: '<div class="${REPERE}">' | last }}{%- endif -%}`;
/** La description telle qu'elle part : celle du client, puis les lignes obligatoires (jamais deux fois). */
export function descriptionComplete(d: Fiche & { description_html: string; currency?: string }, prix = d.price): string {
  const bloc = blocObligatoire(d, prix);
  return sansBloc(d.description_html) + bloc;
}
export const sansBloc = (html: string) => (html.includes(REPERE) ? html.replace(new RegExp(`<div class="${REPERE}">[\\s\\S]*?</div>`, "g"), "") : html);
