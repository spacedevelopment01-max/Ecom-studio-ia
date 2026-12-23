/**
 * Le réglage d'essai des produits dessinés : allumé SEULEMENT dans le studio privé d'essai (scripts/syna-recette, qui pose
 * le plafond de l'essai `STUDIO_ESSAI_PLAFOND_EUROS`) ET par le réglage explicite `STUDIO_ESSAI_PRODUITS_DESSINES` mis à « 1 ».
 * Jamais allumé par défaut : sur un vrai projet, sans ces deux variables, un produit sans photo n'est jamais dessiné.
 */
export function produitsDessinesALEssai(env: Record<string, string | undefined> = process.env): boolean {
  return env.STUDIO_ESSAI_PRODUITS_DESSINES?.trim() === "1" && !!env.STUDIO_ESSAI_PLAFOND_EUROS?.trim();
}
