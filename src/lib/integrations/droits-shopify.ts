/**
 * LES DROITS QU'UNE BOUTIQUE SHOPIFY DONNE AU STUDIO (23 décembre 2026). Une seule liste pour les trois endroits qui en parlent : ce que le code
 * vérifie quand la boutique est reliée (`shopify-app.ts`), la ligne que le client colle dans son application (`tab-connexions.tsx`), et la liaison
 * directe (`social/oauth.ts`). Écrite à la main à trois endroits, elle en oubliait : il suivait le guide, puis lisait « il manque des droits ».
 * Sans dépendance au serveur : l'écran la lit aussi.
 */
export const DROITS_SHOPIFY: { droit: string; pourquoi: string }[] = [
  { droit: "write_themes", pourquoi: "installer votre thème" },
  { droit: "write_products", pourquoi: "créer vos produits et vos collections" },
  { droit: "read_locations", pourquoi: "lire vos entrepôts pour le stock" },
  { droit: "write_inventory", pourquoi: "poser votre stock" },
  { droit: "write_publications", pourquoi: "rendre vos produits visibles dans votre boutique" },
  { droit: "write_online_store_pages", pourquoi: "créer vos pages" },
  { droit: "write_online_store_navigation", pourquoi: "créer vos menus" },
  { droit: "write_legal_policies", pourquoi: "remplir vos pages légales" },
  { droit: "write_files", pourquoi: "envoyer votre logo et vos images" },
  { droit: "write_discounts", pourquoi: "créer vos remises" },
  // Le suivi du mois (recherche 08) : ses ventes, ses acheteurs et ses visites, en lecture seule.
  { droit: "read_orders", pourquoi: "lire vos ventes" },
  { droit: "read_all_orders", pourquoi: "lire vos ventes de plus de 60 jours" },
  { droit: "read_reports", pourquoi: "lire vos visites" },
];
/** Un droit accordé en écriture vaut aussi la lecture (« write_x » couvre « read_x »). */
export function droitsManquants(accordes: string[]): { droit: string; pourquoi: string }[] {
  const set = new Set(accordes.map((x) => x.trim()).filter(Boolean));
  return DROITS_SHOPIFY.filter((d) => !set.has(d.droit) && !(d.droit.startsWith("read_") && set.has(d.droit.replace(/^read_/, "write_"))));
}
/** La ligne à coller telle quelle dans « Access ». */
export const DROITS_A_COLLER = DROITS_SHOPIFY.map((d) => d.droit).join(", ");
