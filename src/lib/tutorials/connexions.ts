import type { TutorialDef } from "./types";

const tutorial: TutorialDef = {
  title: { fr: "Connexions", en: "Connections" },
  // La vidéo montre l'ancien écran (22 décembre 2026) : le guide écrit seul, jusqu'à ce qu'elle soit refilmée.
  aRefilmer: true,
  summary: { fr: "Relier votre boutique Shopify, WooCommerce ou PrestaShop.", en: "Link your Shopify, WooCommerce or PrestaShop store." },
  steps: [
    { fr: "Vous avez déjà une boutique en ligne ? Touchez « Relier » à côté de son nom.", en: "You already have an online store? Tap \"Link\" next to its name." },
    { fr: "La fenêtre vous dit, étape par étape, où trouver l'accès dans votre boutique. Le Studio ne demande jamais votre mot de passe.", en: "The window tells you, step by step, where to find the access in your store. The Studio never asks for your password." },
    { fr: "Une fois reliée, votre boutique apparaît ici avec son état. « Ne plus relier » retire l'accès quand vous voulez.", en: "Once linked, your store appears here with its status. \"Unlink\" removes the access whenever you want." },
    { fr: "Pour vos réseaux sociaux, rien à relier : le Studio prépare, et vous publiez d'un geste.", en: "For your social networks, nothing to link: the Studio prepares, and you publish in one tap." },
  ],
  faq: [
    { q: { fr: "Ma boutique refuse l'accès.", en: "My store refuses the access." }, a: { fr: "Recopiez l'adresse et les accès sans espace, puis vérifiez que tous les droits demandés sont donnés.", en: "Copy the address and the access keys again without spaces, then check that all requested permissions are granted." } },
  ],
};
export default tutorial;
