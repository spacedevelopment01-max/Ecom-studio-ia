/**
 * COMPRENDRE UN MÉTIER ET UN PRODUIT À SES MOTS (23 décembre 2026). Sans IA, avant toute création : ce que le Studio reconnaît choisit les
 * photos, les recherches et les onglets. Un avocat devenait « expert-comptable », un restaurateur de pianos un restaurant, un guide qui fait
 * « découvrir » sa région un couvreur, un fauteuil « enveloppant » un article de sport (« vélo »). Reconnaître juste, ou garder ses mots.
 */
import { describe, expect, it } from "vitest";
import { metierCherche, resolveTrade, tradeOf } from "@/lib/brain/trade";
import { guessSector } from "@/lib/engine/local";
import { resolveProductCategory } from "@/lib/image-v2/categories";
import { contenusDuMetier } from "@/lib/metier-contenus";
import { productNouns } from "@/lib/stock/stock-clip";

const METIERS: Record<string, string[]> = {
  restaurant: ["Restauration rapide, burgers maison", "Restauration", "Restaurateur à Lille", "Restaurant végétarien", "Bistrot de quartier"],
  traiteur: ["Traiteur pour mariages", "Chef à domicile"],
  "peintre en bâtiment": ["Peintre en bâtiment", "Peinture intérieure et papier peint"],
  couvreur: ["Couvreur zingueur", "Nettoyage de toitures", "Réparation de fuites de toiture"],
  paysagiste: ["Paysagiste", "Entretien de jardins et élagage", "Tonte de pelouses"],
  photographe: ["Photographe de mariage", "Photographe de paysages"],
  "coach sportif": ["Coach sportif à domicile", "Préparateur physique"],
  avocat: ["Avocat en droit du travail", "Cabinet d'avocats"],
  notaire: ["Notaire"],
  "expert-comptable": ["Expert-comptable", "Cabinet comptable"],
  "agent immobilier": ["Agent immobilier", "Agence immobilière familiale"],
  mécanicien: ["Garage automobile", "Carrossier"],
  esthéticienne: ["Institut de beauté", "Onglerie", "Massage bien-être"],
  plombier: ["Plombier chauffagiste", "Débouchage de canalisations", "Réparation de chaudières", "Recherche de fuites d'eau", "Réparation de fuites et rénovation de salles de bain"],
  électricien: ["Électricien", "Électricité générale"],
  ostéopathe: ["Ostéopathe"],
  kinésithérapeute: ["Cabinet de kinésithérapie"],
  "agent d'entretien": ["Ménage à domicile", "Nettoyage de bureaux"],
  maçon: ["Maçonnerie à Mâcon"],
};
/** Aucun métier connu : ses mots à lui, jamais un métier voisin. */
const SES_MOTS = ["Restauration de pianos anciens", "Restauratrice de tableaux", "Restauration et rénovation de meubles", "Cours de peinture pour enfants", "Guide touristique", "Je vous fais découvrir la Bretagne en kayak", "Coach de vie", "Coach scolaire", "Diagnostic immobilier", "Pose de portes de garage", "Institut de formation aux langues", "Réparation de vélos électriques", "Nettoyage de voitures à domicile", "Fleuriste", "Architecte", "Réparation de cuisinières à gaz"];

const PRODUITS: Record<string, string[]> = {
  furniture: ["Fauteuil enveloppant en tissu terracotta", "Canapé modulable", "Table basse en chêne", "Bureau assis debout", "Matelas mémoire de forme"],
  home_decor: ["Bougie parfumée", "Tapis berbère", "Affiches vintage encadrées", "Besoin d'une lampe de chevet douce", "Parure de lit en lin", "Vase en céramique"],
  kitchen: ["Théière en fonte", "Planche à découper en noyer", "Tasse avec décor floral", "Bol en grès", "Poêle en inox"],
  appliances: ["Machine à café", "Aspirateur robot", "Purificateur d'air"],
  accessories: ["Chapeau de paille tressé main", "Trousse de transport pour instruments", "Sac à dos de randonnée", "Porte-clés", "Lunettes de soleil", "Bague de fiançailles", "Valise cabine"],
  fashion: ["Robe de mariée", "Pull col roulé", "Chaussettes en laine mérinos", "Maillot de bain"],
  cosmetics: ["Savon surgras au lait de chèvre", "Shampoing solide", "Rouge à lèvres", "Lait auto-bronzant"],
  sport: ["Tapis de yoga", "Casque de vélo", "Gourde isotherme", "Canne à pêche", "Trottinette électrique"],
  tech: ["Casque audio sans fil", "Bracelet connecté", "Tablette tactile", "Coque de téléphone"],
  food: ["Thé noir de Ceylan", "Tablette de chocolat noir", "Café en grains", "Miel de lavande", "Huile d’olive"],
  pets: ["Brosse pour chien", "Lit pour chat", "Croquettes pour chien", "Arbre à chat"],
  toys: ["Jouets en bois", "Doudou lapin", "Jeu de société"],
  baby: ["Porte-bébé", "Poussette compacte", "Couches lavables"],
  plants: ["Plantes d'intérieur", "Graines potagères"],
  music: ["Guitare acoustique", "Partitions de piano"],
  books: ["Livre pour enfants", "Livre de cuisine"],
  auto: ["Pièces détachées auto", "Housse de siège voiture"],
  tools: ["Perceuse sans fil", "Outils de jardin"],
  stationery: ["Carnet en papier recyclé", "Peinture à l'huile, tubes", "Laine à tricoter"],
};

describe("comprendre un métier et un produit", () => {
  it("chaque métier reconnu porte son vrai nom", () => {
    for (const [nom, textes] of Object.entries(METIERS)) for (const x of textes) expect(resolveTrade(x).labels.fr, x).toBe(nom);
  });
  it("un métier que le Studio ne connaît pas garde ses mots, jamais ceux d'un voisin", () => {
    for (const x of SES_MOTS) { const t = resolveTrade(x); expect(["generic", "sector"], x).toContain(t.source); expect(x.startsWith(t.labels.fr), `${x} → ${t.labels.fr}`).toBe(true); }
    expect(resolveTrade("Artiste peintre, portraits à l'huile").labels.fr).toBe("Artiste peintre");
    // L'onglet « Carte » n'arrive pas chez un restaurateur de meubles.
    expect(contenusDuMetier({ business: "services", texte: "Restauration de meubles anciens" }).carte).toBe(false);
    expect(contenusDuMetier({ business: "services", texte: "Restauration rapide" }).carte).toBe(true);
  });
  it("son titre décide ; ses clients et ses prestations ne changent pas son métier", () => {
    const de = (category: string, summary = "", services: string[] = []) => tradeOf({ product: { category, name: category, summary }, services: { services: services.map((name) => ({ name })) } }).labels.fr;
    expect(de("Fleuriste", "Je fleuris les restaurants et les hôtels", ["Décoration de restaurants"])).toBe("Fleuriste");
    expect(de("Artisan du bâtiment", "", ["Plomberie", "Chauffage"])).toBe("plombier");
    expect(de("Plombier", "", ["Pose de carrelage"])).toBe("plombier");
    expect(de("", "Plombier à Lyon")).toBe("plombier");
    const cherche = (category: string) => metierCherche({ product: { category } });
    expect([cherche("Onglerie"), cherche("Barbier"), cherche("Réparation de fuites"), cherche("Pose de parquet")]).toEqual(["Onglerie", "Barbier", "plombier", "Pose de parquet"]);
    // La ville se cherche à part, une seule fois.
    expect([cherche("Plombier à Tours"), cherche("Fleuriste de mariage à Nantes"), cherche("Coach sportif à domicile")]).toEqual(["Plombier", "Fleuriste de mariage", "coach sportif"]);
  });
  it("chaque produit va dans sa famille", () => {
    for (const [famille, textes] of Object.entries(PRODUITS)) for (const x of textes) expect(resolveProductCategory({ name: x }).id, x).toBe(famille);
    expect(resolveProductCategory({ summary: "Tableaux de bord qui rendent les données lisibles" }).source).toBe("generic");
  });
  it("le secteur suit la même liste ; rien n'est deviné quand rien n'est sûr", () => {
    expect(guessSector("Fauteuil enveloppant en tissu terracotta")).toBe("maison");
    expect(guessSector("Chapeau de paille")).toBe("mode");
    expect(guessSector("Bague de fiançailles")).toBe("bijoux");
    expect(guessSector("Objet mystère")).toBeNull();
    expect(guessSector("Transformation de vêtements", "services")).toBeNull();
    expect(guessSector("Dépannage informatique", "services")).toBe("agence");
    expect(guessSector("Toilettage pour chiens", "services")).toBe("domicile");
  });
  it("une vidéo libre cherche le bon objet", () => {
    expect(productNouns("Fauteuil enveloppant")).toEqual(["armchair"]);
    expect(productNouns("Casque de vélo")).toEqual(["bicycle"]);
    expect(productNouns("Tablette de chocolat")).toEqual(["chocolate"]);
  });
});
