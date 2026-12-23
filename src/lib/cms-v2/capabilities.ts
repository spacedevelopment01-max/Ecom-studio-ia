/**
 * CMS Engine V2 — registre central des capacités RÉELLES de chaque plateforme (phase 11A).
 * Alimente l'interface (onglet Boutique › Exporter) et le Quality Gate. Statuts :
 *  SUPPORTED : développé et vérifié au niveau indiqué ;  PARTIAL : fonctionne avec des limites écrites ;
 *  EXPORT : fichier à importer par le client (pas d'envoi direct) ;  KIT : dossier de reconstruction (pas un thème) ;
 *  UNVERIFIED : développé mais jamais exécuté là où il faudrait (ex. vraie boutique) ;  UNSUPPORTED : non disponible.
 * « verified » = niveau de preuve le plus élevé obtenu pour cette capacité (jamais une simulation présentée comme réelle).
 */
import type { CmsPlatform } from "./types";

export type CapabilityStatus = "SUPPORTED" | "PARTIAL" | "EXPORT" | "KIT" | "UNVERIFIED" | "UNSUPPORTED";
/** Provenance d'une vérification, de la plus faible à la plus forte. */
export type Provenance = "static" | "automated" | "browser_local" | "installed_local" | "real_platform" | "human";
export const PROVENANCE_ORDER: Provenance[] = ["static", "automated", "browser_local", "installed_local", "real_platform", "human"];

export type CapabilityKey =
  | "theme_generation" | "native_export" | "installation" | "native_editing" | "api_connection" | "direct_push"
  | "products" | "cart" | "checkout" | "seo" | "animations" | "forms" | "multilingual";

export type Capability = { status: CapabilityStatus; verified: Provenance | null; note: { fr: string; en: string } };
export type PlatformEntry = {
  platform: CmsPlatform;
  label: string;
  delivery: "theme" | "kit";
  target: { fr: string; en: string };
  capabilities: Record<CapabilityKey, Capability>;
  limits: { fr: string; en: string }[];
};

const c = (status: CapabilityStatus, verified: Provenance | null, fr: string, en: string): Capability => ({ status, verified, note: { fr, en } });

/** Ce que le client lit (fenêtre « Installer votre site ») : des mots simples, ce qu'il a, ce qu'il lui reste à faire. Le détail technique reste dans le code. */
const SITE_ENTIER: [string, string] = ["Votre site entier : toutes ses pages, ses textes, ses photos et ses couleurs.", "Your whole site: every page, its text, photos and colours."];
const ANIME: [string, string] = ["Apparitions, survols et menus animés, comme dans l'aperçu.", "Reveals, hovers and animated menus, as in the preview."];
export const CAPABILITIES: Record<CmsPlatform, PlatformEntry> = {
  shopify: {
    platform: "shopify",
    label: "Shopify",
    delivery: "theme",
    target: { fr: "Pour toutes les boutiques Shopify actuelles.", en: "For every current Shopify store." },
    capabilities: {
      theme_generation: c("SUPPORTED", "automated", ...SITE_ENTIER),
      native_export: c("SUPPORTED", "automated", "Fichier contrôlé avec l'outil officiel de Shopify.", "File checked with Shopify's official tool."),
      installation: c("UNVERIFIED", null, "Installation : pas encore essayée sur une vraie boutique Shopify.", "Installation: not tried on a real Shopify store yet."),
      native_editing: c("SUPPORTED", "automated", "Textes, images, couleurs et dispositions se changent dans l'éditeur de Shopify.", "Text, images, colours and layouts can be changed in Shopify's editor."),
      api_connection: c("UNVERIFIED", null, "Connexion à votre boutique : prête, pas encore essayée sur une vraie boutique.", "Connection to your store: ready, not tried on a real store yet."),
      direct_push: c("UNVERIFIED", null, "Envoi direct dans votre boutique, seulement avec votre accord : pas encore essayé sur une vraie boutique.", "Direct upload to your store, only with your approval: not tried on a real store yet."),
      products: c("EXPORT", "automated", "Vos produits, leurs variantes et leurs photos, dans un fichier à importer. Shopify accepte trois options par produit au plus ; une photo qui ne suit pas s'ajoute à la main.", "Your products, variants and photos, in a file to import. Shopify accepts up to three options per product; a photo that doesn't follow is added by hand."),
      cart: c("PARTIAL", "browser_local", "Panier essayé dans l'aperçu, pas encore sur une vraie boutique.", "Cart tried in the preview, not on a real store yet."),
      checkout: c("UNVERIFIED", null, "Paiement : c'est celui de Shopify, vous l'activez dans votre compte Shopify.", "Checkout: it's Shopify's own, you turn it on in your Shopify account."),
      seo: c("PARTIAL", "automated", "Titres et descriptions de vos pages pour Google et pour le partage ; ceux des fiches produit se relisent dans Shopify.", "Page titles and descriptions for Google and sharing; review those of product pages in Shopify."),
      animations: c("SUPPORTED", "browser_local", ...ANIME),
      forms: c("SUPPORTED", "automated", "Contact et inscription : les messages arrivent à l'adresse e-mail de votre boutique Shopify.", "Contact and sign-up: messages go to your Shopify store's email address."),
      multilingual: c("PARTIAL", "automated", "Une seule langue, français ou anglais ; les autres s'ajoutent avec les outils de Shopify.", "One language, French or English; add others with Shopify's tools."),
    },
    limits: [
      { fr: "Le site n'a pas encore été installé sur une vraie boutique : regardez chaque page avant de la publier.", en: "The site hasn't been installed on a real store yet: look at every page before publishing." },
    ],
  },
  woocommerce: {
    platform: "woocommerce",
    label: "WordPress / WooCommerce",
    delivery: "theme",
    target: { fr: "Pour WordPress 6.5 ou plus récent, avec WooCommerce 9 pour vendre.", en: "For WordPress 6.5 or newer, with WooCommerce 9 to sell." },
    capabilities: {
      theme_generation: c("SUPPORTED", "automated", ...SITE_ENTIER),
      native_export: c("SUPPORTED", "automated", "Fichier à envoyer dans WordPress, menu Apparence › Thèmes.", "File to upload in WordPress, Appearance › Themes."),
      installation: c("SUPPORTED", "installed_local", "Installation réussie sur un WordPress d'essai.", "Installed successfully on a trial WordPress."),
      native_editing: c("SUPPORTED", "installed_local", "Les réglages de chaque partie se changent dans WordPress, menu Apparence › Éditeur.", "Each section's settings can be changed in WordPress, Appearance › Editor."),
      api_connection: c("UNSUPPORTED", null, "Pas de connexion directe à WordPress.", "No direct connection to WordPress."),
      direct_push: c("UNSUPPORTED", null, "Envoi direct : WordPress ne le permet pas, vous installez le fichier vous-même.", "Direct upload: not possible with WordPress, you install the file yourself."),
      products: c("EXPORT", "installed_local", "Vos produits, leurs variantes, leurs prix et leurs photos s'importent depuis le site installé ; ils arrivent en brouillon, vous les publiez quand tout est bon.", "Your products, variants, prices and photos are imported from the installed site; they arrive as drafts, you publish them when ready."),
      cart: c("SUPPORTED", "installed_local", "Panier de WooCommerce : essayé sur un WordPress d'essai.", "WooCommerce cart: tried on a trial WordPress."),
      checkout: c("PARTIAL", "installed_local", "Page de commande de WooCommerce ; le moyen de paiement se règle dans WooCommerce, il n'a pas été essayé.", "WooCommerce checkout page; the payment method is set up in WooCommerce and hasn't been tried."),
      seo: c("PARTIAL", "installed_local", "Titres de vos pages et description de vos photos ; une extension de référencement ajoute le reste pour Google.", "Page titles and photo descriptions; an SEO plugin adds the rest for Google."),
      animations: c("SUPPORTED", "installed_local", ...ANIME),
      forms: c("SUPPORTED", "installed_local", "Contact et inscription : les messages arrivent dans WordPress, menu Outils.", "Contact and sign-up: messages arrive in WordPress, Tools menu."),
      multilingual: c("PARTIAL", "automated", "Une seule langue ; pour en ajouter, il faut une extension WordPress.", "One language; add others with a WordPress plugin."),
    },
    limits: [
      { fr: "Fiche produit, boutique, panier et commande : ce sont les pages de WooCommerce, aux couleurs de votre site. Leur disposition peut différer de l'aperçu.", en: "Product page, shop, cart and checkout are WooCommerce pages in your site's colours. Their layout may differ from the preview." },
      { fr: "Le site n'a pas encore été installé chez un hébergeur : regardez chaque page avant de la publier.", en: "The site hasn't been installed with a web host yet: look at every page before publishing." },
      { fr: "Aucun paiement n'a été essayé : faites une commande d'essai avant d'ouvrir.", en: "No payment has been tried: place a test order before opening." },
    ],
  },
  prestashop: {
    platform: "prestashop",
    label: "PrestaShop",
    delivery: "theme",
    target: { fr: "Pour PrestaShop 8.1, avec son thème « Classic » installé.", en: "For PrestaShop 8.1, with its “Classic” theme installed." },
    capabilities: {
      theme_generation: c("SUPPORTED", "automated", ...SITE_ENTIER),
      native_export: c("SUPPORTED", "automated", "Fichier à importer dans PrestaShop, menu Apparence › Thème et logo.", "File to import in PrestaShop, Design › Theme & Logo."),
      installation: c("SUPPORTED", "installed_local", "Installation réussie sur un PrestaShop d'essai.", "Installed successfully on a trial PrestaShop."),
      native_editing: c("PARTIAL", "installed_local", "Produits, prix, stocks, commandes et messages se gèrent dans PrestaShop ; les textes et la mise en page se changent ici, puis vous installez le nouveau fichier.", "Products, prices, stock, orders and messages are managed in PrestaShop; text and layout are changed here, then you install the new file."),
      api_connection: c("UNSUPPORTED", null, "Pas de connexion directe à PrestaShop.", "No direct connection to PrestaShop."),
      direct_push: c("UNSUPPORTED", null, "Envoi direct : PrestaShop ne le permet pas, vous installez le fichier vous-même.", "Direct upload: not possible with PrestaShop, you install the file yourself."),
      products: c("EXPORT", "installed_local", "Vos produits, leurs variantes et leurs photos s'importent depuis le site installé ; ils arrivent désactivés, vous les activez quand tout est bon. Les stocks sont à régler.", "Your products, variants and photos are imported from the installed site; they arrive inactive, you turn them on when ready. Stock levels need setting."),
      cart: c("SUPPORTED", "installed_local", "Panier de PrestaShop : essayé sur un PrestaShop d'essai.", "PrestaShop cart: tried on a trial PrestaShop."),
      checkout: c("PARTIAL", "installed_local", "Page de commande de PrestaShop ; le moyen de paiement se règle dans PrestaShop, il n'a pas été essayé.", "PrestaShop checkout page; the payment method is set up in PrestaShop and hasn't been tried."),
      seo: c("PARTIAL", "installed_local", "Titres et langue de vos pages ; les descriptions des fiches produit se règlent dans PrestaShop.", "Page titles and language; product page descriptions are set in PrestaShop."),
      animations: c("SUPPORTED", "installed_local", ...ANIME),
      forms: c("SUPPORTED", "installed_local", "Contact et inscription : les messages arrivent dans PrestaShop.", "Contact and sign-up: messages arrive in PrestaShop."),
      multilingual: c("PARTIAL", "installed_local", "La boutique peut avoir plusieurs langues, mais les textes du site restent dans une seule.", "The shop can have several languages, but the site's text stays in one."),
    },
    limits: [
      { fr: "Fiche produit, catégories, panier et commande : ce sont les pages de PrestaShop, aux couleurs de votre site. Leur disposition peut différer de l'aperçu.", en: "Product page, categories, cart and checkout are PrestaShop pages in your site's colours. Their layout may differ from the preview." },
      { fr: "Le site n'a pas encore été installé chez un hébergeur : regardez chaque page avant de la publier.", en: "The site hasn't been installed with a web host yet: look at every page before publishing." },
    ],
  },
  wix: kitEntry("wix", "Wix"),
  squarespace: kitEntry("squarespace", "Squarespace"),
};

function kitEntry(platform: "wix" | "squarespace", label: string): PlatformEntry {
  const no = (fr: string, en: string) => c("UNSUPPORTED", null, fr, en);
  return {
    platform,
    label,
    delivery: "kit",
    target: { fr: `À reconstruire dans ${label}, en suivant le guide.`, en: `To rebuild in ${label}, following the guide.` },
    capabilities: {
      theme_generation: c("KIT", "automated", "Dossier complet : pages, textes, photos, couleurs, polices et guide.", "Complete folder: pages, text, photos, colours, fonts and a guide."),
      native_export: no(`${label} n'accepte pas l'import d'un site.`, `${label} doesn't accept imported sites.`),
      installation: no(`Le site se refait à la main dans l'éditeur de ${label}.`, `The site is rebuilt by hand in ${label}'s editor.`),
      native_editing: c("KIT", null, `Une fois refait, le site se modifie dans l'éditeur de ${label}.`, `Once rebuilt, the site is edited in ${label}'s editor.`),
      api_connection: no(`Pas de connexion directe à ${label}.`, `No direct connection to ${label}.`),
      direct_push: no("Pas d'envoi direct.", "No direct upload."),
      products: c("KIT", null, `Textes et liste de vos produits, à saisir dans ${label}.`, `Text and list of your products, to enter in ${label}.`),
      cart: no(`Panier : celui de ${label}, à régler là-bas.`, `Cart: ${label}'s own, to set up there.`),
      checkout: no(`Paiement : celui de ${label}, à régler là-bas.`, `Checkout: ${label}'s own, to set up there.`),
      seo: c("KIT", null, "Titres et descriptions pour Google, fournis dans le dossier.", "Titles and descriptions for Google, provided in the folder."),
      animations: no(`Animations à refaire avec les outils de ${label}.`, `Animations to recreate with ${label}'s tools.`),
      forms: no(`Formulaires : ceux de ${label}, à régler là-bas.`, `Forms: ${label}'s own, to set up there.`),
      multilingual: c("KIT", null, "Textes dans la langue de votre projet.", "Text in your project's language."),
    },
    limits: [{ fr: `Ce n'est pas un site prêt à installer : il est à refaire dans ${label}.`, en: `This isn't a ready-to-install site: it must be rebuilt in ${label}.` }],
  };
}

/** Une plateforme ne peut être dite « installable » que si elle livre un vrai thème. */
export const isInstallable = (p: CmsPlatform) => CAPABILITIES[p].delivery === "theme";
