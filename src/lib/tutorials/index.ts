import type { TutorialDef } from "./types";
import { activite, atelier, biens, blog, boutique, calendrier, carte, catalogue, connexions, fichiers, gestion, images, imprimes, marque, produit, prompts, publications, publicites, realisations, rendezvous, site, strategie, videos } from "./guides";

export type { Bi, TutorialDef } from "./types";

/**
 * Un guide par onglet ; « Activité » et « Site » remplacent « Produit » et « Boutique » pour une entreprise de services. Le tableau de
 * bord n'en a pas : SINA y guide le client elle-même.
 */
export const TUTORIALS = {
  gestion, produit, activite, strategie, marque, imprimes, boutique, site, catalogue, biens, carte, realisations, "rendez-vous": rendezvous,
  atelier, images, videos, publications, calendrier, publicites, blog, prompts, fichiers, connexions,
} satisfies Record<string, TutorialDef>;
export type TutorialId = keyof typeof TUTORIALS;
export const TUTORIAL_IDS = Object.keys(TUTORIALS) as TutorialId[];
export const guide = (id: TutorialId): TutorialDef => TUTORIALS[id];

/** Le guide de l'onglet affiché, selon le type d'activité du projet. */
export function tutorialFor(tab: string, business?: "products" | "services"): TutorialId | null {
  if (business === "services" && tab === "produit") return "activite";
  if (business === "services" && tab === "boutique") return "site";
  return tab in TUTORIALS ? (tab as TutorialId) : null;
}

/** Projet de démonstration filmé pour chaque guide. */
export const tutorialBusiness = (id: TutorialId): "products" | "services" => (["activite", "site", "biens", "carte", "realisations", "rendez-vous"].includes(id) ? "services" : "products");

/** L'onglet du Studio que montre un guide. */
export const tutorialTab = (id: TutorialId) => (id === "activite" ? "produit" : id === "site" ? "boutique" : id);

/**
 * Fichiers publiés : public/tutorials/<id>[.en].mp4 / .jpg / .json (minutage des étapes). Les bloqueurs de publicité suppriment les
 * adresses contenant « publicite », « ads »… : le guide de l'onglet Publicités est publié sous un nom neutre.
 */
export const tutorialSlug = (id: TutorialId) => (id === "publicites" ? "campagnes" : id);
export const tutorialFile = (id: TutorialId, lang: "fr" | "en", ext: "mp4" | "jpg" | "json") => `/tutorials/${tutorialSlug(id)}${lang === "en" ? ".en" : ""}.${ext}`;
export type TutorialTiming = { duration: number; steps: number[] };
