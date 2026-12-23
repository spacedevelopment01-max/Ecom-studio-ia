/**
 * Plan du studio pour le client : les espaces rangés dans l'ordre où l'on s'en sert (votre projet → créer → diffuser),
 * chacun avec UNE phrase qui dit à quoi il sert, et les outils avancés (prompts, fichiers, connexions) rangés à part,
 * repliés tant qu'on ne s'en sert pas. Toutes les fonctions restent accessibles : rien n'est supprimé, seulement rangé.
 */
import { contenusDuMetier, type ContenusDuMetier } from "./metier-contenus";

export type SpaceId = "pilote" | "gestion" | "produit" | "marque" | "imprimes" | "strategie" | "boutique" | "catalogue" | "biens" | "carte" | "realisations" | "rendez-vous" | "atelier" | "images" | "videos" | "publications" | "calendrier" | "publicites" | "blog" | "prompts" | "fichiers" | "connexions";
export type SpaceGroup = "projet" | "creer" | "diffuser" | "avance";
type Business = "products" | "services" | undefined;
type T2 = [fr: string, en: string];

export const SPACE_GROUPS: { id: SpaceGroup; label: T2; /** Groupe replié par défaut (outils avancés). */ folded?: boolean }[] = [
  { id: "projet", label: ["Votre projet", "Your project"] },
  { id: "creer", label: ["Créer", "Create"] },
  { id: "diffuser", label: ["Diffuser", "Publish"] },
  { id: "avance", label: ["Outils avancés", "Advanced tools"], folded: true },
];

export const SPACES: { id: SpaceId; group: SpaceGroup; purpose: T2; purposeServices?: T2; /** Espace regroupé dans un autre (sous-menu de celui-ci) : pas d'entrée propre dans le menu. */ within?: SpaceId }[] = [
  { id: "pilote", group: "projet", purpose: ["Où en est votre projet avec SINA, étape par étape.", "Where your project stands with SINA, step by step."] },
  { id: "gestion", group: "projet", purpose: ["Calculez vos marges, recevez les demandes, suivez vos clients, devis, factures et règlements.", "Work out margins, receive requests and track customers, quotes, invoices and payments."] },
  { id: "produit", group: "creer", purpose: ["Les informations de votre produit : tout le reste s'en sert.", "Your product details: everything else builds on them."], purposeServices: ["Vos prestations, votre zone, vos horaires et vos coordonnées.", "Your services, area, hours and contact details."] },
  { id: "strategie", group: "creer", purpose: ["Les angles de votre marque : à qui vous parlez, avec quelle émotion et quelle promesse.", "Your brand angles: who you speak to, with which emotion and which promise."] },
  { id: "marque", group: "creer", purpose: ["Nom, logo, couleurs et polices : l'identité de toute la marque.", "Name, logo, colours and fonts: the identity of the whole brand."] },
  { id: "imprimes", group: "creer", within: "marque", purpose: ["Votre code à scanner, votre carte, vos étiquettes et vos affiches, prêts pour l'imprimeur.", "Your scan code, card, labels and posters, ready for the printer."] },
  { id: "boutique", group: "creer", purpose: ["Votre boutique en ligne : aperçu, retouches et mise en ligne.", "Your online store: preview, edits and going live."], purposeServices: ["Votre site : aperçu, retouches et mise en ligne.", "Your website: preview, edits and going live."] },
  { id: "catalogue", group: "creer", purpose: ["Vos produits : photos, prix, variantes, références et stock, saisis une fois ; la boutique, les exports et vos boutiques connectées s'en servent.", "Your products: photos, prices, variants, SKUs and stock, entered once; the store, the exports and your connected stores use them."] },
  { id: "biens", group: "creer", purpose: ["Vos biens à vendre et à louer : une fiche par bien, ses photos, sa publication. Le site les affiche tout seul.", "Your properties for sale and rent: one listing each, its photos, its publication. The website shows them by itself."] },
  { id: "carte", group: "creer", purpose: ["Votre carte : catégories et plats, prix, allergènes déclarés, disponibilité. Le site l'affiche tout seul.", "Your menu: categories and dishes, prices, declared allergens, availability. The website shows it by itself."] },
  { id: "realisations", group: "creer", purpose: ["Vos chantiers : photos, demande, travail réalisé, avant / après. L'accueil, la page Réalisations et la fiche de chaque projet les affichent toutes seules.", "Your jobs: photos, request, work done, before / after. The home page, the Projects page and each project page show them by themselves."] },
  { id: "rendez-vous", group: "creer", purpose: ["Vos prestations, horaires, intervenants et réservations : tout le planning du site au même endroit.", "Your services, hours, staff and bookings: the whole website schedule in one place."] },
  { id: "atelier", group: "creer", purpose: ["L'atelier : votre vrai produit dans de belles images et des vidéos qui vendent, avec SINA, le prix sur chaque bouton.", "The workshop: your real product in beautiful images and videos that sell, with SINA, the price on every button."], purposeServices: ["L'atelier : votre métier en belles images et en vidéos qui donnent envie, avec SINA, le prix sur chaque bouton.", "The workshop: your trade in beautiful images and inviting videos, with SINA, the price on every button."] },
  { id: "images", group: "creer", purpose: ["Votre banque d'images, sans texte : vos photos, photos libres et images créées.", "Your image bank, no text: your photos, royalty-free photos and created images."] },
  { id: "videos", group: "creer", purpose: ["Votre banque de vidéos, sans texte : vos plans, plans libres et plans créés.", "Your video bank, no text: your clips, royalty-free clips and created clips."] },
  { id: "publications", group: "diffuser", purpose: ["Écrire, relire et publier d'un geste. Rien ne part sans vous.", "Write, review and post in one tap. Nothing goes out without you."] },
  { id: "calendrier", group: "diffuser", within: "publications", purpose: ["Vos publications, jour par jour.", "Your posts, day by day."] },
  { id: "publicites", group: "diffuser", purpose: ["Vos publicités en images et en vidéo, et tout ce qu'il faut pour les lancer vous-même.", "Your image and video ads, and everything you need to launch them yourself."] },
  { id: "blog", group: "diffuser", purpose: ["Des articles pour être trouvé sur Google.", "Articles to be found on Google."] },
  { id: "prompts", group: "avance", purpose: ["Des demandes déjà écrites pour votre métier, à envoyer à SINA.", "Requests already written for your trade, to send to SINA."] },
  { id: "fichiers", group: "avance", purpose: ["Tous les fichiers du projet, rangés par dossier.", "All the project files, sorted into folders."] },
  { id: "connexions", group: "avance", purpose: ["Relier votre boutique Shopify, WooCommerce ou PrestaShop.", "Link your Shopify, WooCommerce or PrestaShop store."], purposeServices: ["Ce que le Studio relie pour vous.", "What the Studio links for you."] },
];

export const space = (id: string) => SPACES.find((s) => s.id === id);

/** Les deux espaces dont le nom change avec le métier : [boutique, entreprise de services]. */
const NOMS_SELON_LE_METIER = { produit: [["Produit", "Product"], ["Activité", "Business"]], boutique: [["Boutique", "Store"], ["Site", "Website"]] } as const satisfies Partial<Record<SpaceId, [T2, T2]>>;
/** Le nom que le client lit dans son menu : une phrase qui l'envoie dans un onglet emploie toujours celui-là. */
export const nomDeLOnglet = (id: keyof typeof NOMS_SELON_LE_METIER, business: string | null | undefined, lang: "fr" | "en"): string => NOMS_SELON_LE_METIER[id][business === "services" ? 1 : 0][lang === "en" ? 1 : 0];

/** Entrée du menu qui contient cet espace (le Calendrier est un sous-menu de Publications). */
export const navSpace = (id: string): string => space(id)?.within ?? id;

/** Thèmes dont le site prend des réservations (salon, cabinet, restaurant). */
const BOOKING_DIRECTIONS = ["atelier-nuance", "parenthese", "table-saison"];
/**
 * L'espace apparaît-il dans le menu de ce projet (#239) ? Chaque métier retrouve ses contenus et ne voit pas ceux des
 * autres : « Biens » (agence immobilière), « Carte » (restaurant), « Réalisations » (artisans), selon ce que FAIT le client
 * et ce qu'il a déjà saisi (`contenus`, voir metier-contenus), plus selon le thème de son site ; « Rendez-vous » quand le
 * site réserve ou que l'entreprise reçoit sur rendez-vous (jamais pour une boutique, qui n'en a pas l'usage) ; « Catalogue »
 * (produits) et « Connexions » (relier sa boutique) ne sont pas proposés à un site de services. Un espace masqué reste accessible
 * par son adresse : rien n'est supprimé.
 */
export function spaceVisible(id: string, p: { business?: Business; direction?: string | null; contactModes?: readonly string[]; contenus?: ContenusDuMetier | null }): boolean {
  const c = p.contenus ?? contenusDuMetier({ business: p.business, texte: "", direction: p.direction });
  if (id === "biens") return c.biens;
  if (id === "carte") return c.carte;
  if (id === "realisations") return c.realisations;
  if (id === "catalogue") return p.business !== "services";
  if (id === "connexions") return p.business !== "services"; // on n'y relie qu'une boutique (Shopify, WooCommerce, PrestaShop)
  if (id === "rendez-vous") return BOOKING_DIRECTIONS.includes(p.direction ?? "") || (p.business === "services" && !!p.contactModes?.includes("booking"));
  return true;
}

/** À quoi sert cet espace (une phrase), dans la langue de l'interface. */
export function spacePurpose(id: string, lang: "fr" | "en", business?: Business): string | null {
  const s = space(id);
  if (!s) return null;
  const p = business === "services" && s.purposeServices ? s.purposeServices : s.purpose;
  return lang === "en" ? p[1] : p[0];
}

/**
 * Le groupe « Outils avancés » est-il ouvert ? Ouvert si le client l'a ouvert lui-même (mémorisé sur l'appareil) ou
 * s'il se trouve dans l'un de ses espaces — on ne cache jamais l'endroit où l'on est.
 */
export function advancedOpen(current: string, remembered: boolean): boolean {
  return remembered || space(current)?.group === "avance";
}
