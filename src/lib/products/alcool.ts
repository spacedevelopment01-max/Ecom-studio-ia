/** Un produit alcoolisé, d'après les mots de sa fiche : le site doit dire l'interdiction aux mineurs et le message sanitaire. */
type Fiche = { title: string; productType?: string | null; categories?: string[]; tags?: string[] };
const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ALCOOL = /\b(vins?|bieres?|spiritueux|whisk(?:e?y|ies)|gins?|rhums?|vodkas?|champagnes?|cidres?|cremants?|cognacs?|armagnacs?|liqueurs?|aperitifs? alcoolises?|digestifs?|eaux?[- ]de[- ]vie|tequilas?|mezcals?|pastis|vermouths?|ipa)\b/;
const PAS_UNE_BOISSON = /\b(sans alcool|verres?|tire[- ]bouchons?|decapsuleurs?|carafes?|caves? a|casiers?|portes?[- ]bouteilles?|couleur|vinaigres?|terrines?|confits?|gelees?|sauces?|bougies?|affiches?|livres?|savons?|sacs?|coffrets? vides?|seaux?|rafraichisseurs?|cuves?)\b/;
export function estAlcoolise(p: Fiche): boolean {
  const titre = plat(p.title);
  if (PAS_UNE_BOISSON.test(titre)) return false;
  return ALCOOL.test(titre) || ALCOOL.test(plat([p.productType ?? "", ...(p.categories ?? [])].join(" ; ")));
}
