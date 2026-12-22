/**
 * QUI HÉBERGE LE SITE DE CE CLIENT ? La loi l'écrit dans les mentions légales, et le client n'en sait rien : le Studio héberge les sites
 * des entreprises de services, Shopify héberge les boutiques Shopify. La réponse se remplit donc seule ; ce qu'il a écrit lui-même passe
 * avant ; seule une boutique WooCommerce ou PrestaShop, installée ailleurs, a besoin qu'on le lui demande.
 */
import { loadProject } from "../projects";
import { entrepriseDuStudio } from "../legal-studio";

/** Coordonnées publiées par Shopify, lues sur shopify.com/fr/legal/legal-notice le 22 décembre 2026. */
export const SHOPIFY = "Shopify Inc., 151 rue O'Connor, rez-de-chaussée, Ottawa (Ontario) K2P 2L8, Canada, téléphone +1 613 241 2828";

export type Hebergeur = { texte: string; de: "client" | "studio" | "shopify" };
export function hebergeurDuSite(projectId: string, ecrit?: string | null): Hebergeur | null {
  if (ecrit?.trim()) return { texte: ecrit.trim(), de: "client" };
  const p = loadProject(projectId);
  if (p.business === "services") { const texte = entrepriseDuStudio().host; return texte ? { texte, de: "studio" } : null; }
  return p.platform === "shopify" ? { texte: SHOPIFY, de: "shopify" } : null;
}
/** Le client peut-il vraiment répondre à cette question ? Jamais pour un site que le Studio ou Shopify héberge. */
export function hebergeurADemander(projectId: string): boolean {
  const p = loadProject(projectId);
  return p.business !== "services" && p.platform !== "shopify";
}
