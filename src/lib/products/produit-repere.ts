/**
 * CE QUE VEND UNE BOUTIQUE SANS PRODUIT À PART (24 décembre 2026). Montée avec SINA, elle a tout au Catalogue et rien dans l'ancienne case « produit » : chercher
 * une photo de son univers n'avait aucun mot à chercher et s'arrêtait sur une erreur, et ses plans vidéo se cherchaient avec le nom de sa marque. Sa première
 * fiche dit alors son univers.
 */
import type { Project } from "../projects";

export function produitRepere(p: Pick<Project, "product" | "catalog">): Project["product"] {
  const c = p.product.name?.trim() || p.product.category?.trim() ? null : p.catalog?.[0];
  return c ? { ...p.product, name: c.name, category: c.category, summary: c.description } : p.product;
}
