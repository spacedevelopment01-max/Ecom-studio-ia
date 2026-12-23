/**
 * Un bouton du site ne mène jamais nulle part, et ce qui manque se nomme (23 décembre 2026).
 *  - « M'y installer », « Voir le fauteuil » : le rédacteur oubliait leur destination, ils ramenaient à l'accueil jusque dans la boutique ;
 *  - un geste (ajouter au panier), un téléphone, un réseau social ou l'itinéraire gardent leur rôle ;
 *  - une information qui manque porte son nom (« largeur, hauteur »), jamais « une information » quand la page le dit.
 */
import { describe, expect, it } from "vitest";
import { destinationProbable, liensSansAdresse } from "@/lib/syna-agent/custom-theme/destination-probable";
import { trousDe } from "@/lib/syna-agent/custom-theme/to-shopify";
import { defautDuCatalogue } from "@/lib/theme/catalog-export";
import { CAPABILITIES } from "@/lib/cms-v2/capabilities";
import { gesteDit } from "@/lib/atelier/modeles-videos";
import { vouvoyer } from "@/components/studio/vouvoyer";

const BOUTIQUE = ["home", "shop", "product", "cart", "about", "contact", "aide", "legal", "compte"], SERVICES = ["home", "prestations", "devis", "about", "contact", "aide", "legal"];

describe("un bouton sans destination mène là où ses mots l'annoncent", () => {
  it("une boutique : l'envie mène au produit ou à la boutique, jamais à l'accueil", () => {
    for (const mots of ["M'y installer", "Voir le fauteuil", "Lui faire une place", "Le choisir"]) expect(["shop", "product"], mots).toContain(destinationProbable(mots, BOUTIQUE));
    // Sans page « Boutique », la fiche du seul produit.
    expect(destinationProbable("M'y installer", ["home", "product-fauteuil", "contact"])).toBe("product-fauteuil");
    expect(destinationProbable("Suivre ma livraison", BOUTIQUE)).toBe("aide");
    expect(destinationProbable("Notre histoire", BOUTIQUE)).toBe("about");
    expect(destinationProbable("Gérer mes cookies", BOUTIQUE)).toBe("legal:cookies");
  });
  it("une activité de services : on demande, on n'achète pas", () => {
    expect(destinationProbable("Retrouver une salle de bain au calme", SERVICES)).toBe("devis");
    expect(destinationProbable("Demander mon devis", SERVICES)).toBe("devis");
    expect(destinationProbable("Découvrir nos prestations", SERVICES)).toBe("prestations");
    expect(destinationProbable("Réserver un créneau", ["home", "rendez-vous", "contact"])).toBe("rendez-vous");
  });
  it("un geste, une coordonnée, un réseau ou l'itinéraire ne sont jamais détournés", () => {
    for (const mots of ["Ajouter au panier", "Envoyer", "Passer commande", "Me connecter", "Instagram", "06 12 34 56 78", "bonjour@exemple.fr", "Voir l'itinéraire", "Visa", ""]) expect(destinationProbable(mots, BOUTIQUE), mots).toBeNull();
  });
  it("les liens que le Studio remplit lui-même ne sont pas lus comme oubliés", () => {
    const html = `<a class="tn-bt" href="#" onclick="return false">M&rsquo;y installer →</a><a href="#" data-go="shop">La boutique</a><a href="#" data-tn-itineraire>Voir l'itinéraire</a><a href="#" data-tn-tel>Appeler</a><a href="#" data-tn-fermer>Fermer</a><a href="https://exemple.fr">Ailleurs</a>`;
    expect(liensSansAdresse(html)).toEqual(["M&rsquo;y installer", "M’y installer"]);
  });
});

describe("ce qui manque se nomme", () => {
  it("le nom vient des mots qui annoncent l'information, de sa ligne ou de sa colonne", () => {
    expect(trousDe("<p>Livraison : [À compléter]<br>Retours : [À compléter]</p>")).toEqual(["livraison", "retours"]);
    expect(trousDe("<table><tr><td><b>A</b>Largeur</td><td>[À compléter]</td></tr><tr><td>Hauteur d'assise</td><td>[À compléter]</td></tr></table>")).toEqual(["largeur", "hauteur d'assise"]);
    expect(trousDe("<table><thead><tr><th>Taille</th><th>Poitrine</th></tr></thead><tbody><tr><th>M</th><td>[À compléter]</td></tr></tbody></table>")).toEqual(["poitrine"]);
    expect(trousDe("<table><tbody><tr><th>Lundi</th><td>[À compléter]</td></tr><tr><th>Mardi</th><td>[À compléter]</td></tr></tbody></table>")).toEqual(["horaires", "horaires"]);
    expect(trousDe("<dl><div><dt>Terrain</dt><dd>[À compléter]</dd></div></dl><li><b>[À compléter]</b><small>Surface habitable</small></li>")).toEqual(["terrain", "surface habitable"]);
    expect(trousDe("<p>[À compléter : qui le dit]</p>")).toEqual(["qui le dit"]);
    expect(trousDe("<p>[À compléter]</p>")).toEqual(["une information"]);
  });
  it("à l'écran, la note vouvoie", () => {
    expect(vouvoyer("Les packs : la section reste cachée : c'est ta boutique qui applique les remises, pas le site. Crée d'abord dans ta boutique : x. Puis dis-le à SINA")).toBe("Les packs : la section reste cachée : c'est votre boutique qui applique les remises, pas le site. Créez d'abord dans votre boutique : x. Puis dites-le à SINA");
    expect(vouvoyer("Remises : Tu as confirmé avoir créé : x")).toBe("Remises : Vous avez confirmé avoir créé : x");
  });
});

describe("installer son site, en mots simples", () => {
  it("aucun mot de technicien dans ce que le client lit de chaque plateforme", () => {
    const lus = Object.values(CAPABILITIES).flatMap((p) => [p.target.fr, ...Object.values(p.capabilities).map((c) => c.note.fr), ...p.limits.map((l) => l.fr)]);
    for (const x of lus) expect(x, x).not.toMatch(/\b(?:ZIP|CSV|SKU|OAuth|JSON|Theme Check|gabarits?|métachamps?|canoniques?|sch[ée]mas?|module compagnon|phase 11|OS 2\.0|H1|en local|axes?|URL|kit)\b/);
  });
  it("un catalogue refusé dit quel produit et quoi faire", () => {
    const spec = { store: { business: "products", product: { handle: "fauteuil-alcove", title: "Le fauteuil Alcôve" }, products: [] } } as any;
    expect(defautDuCatalogue(new Error("catalog_options_limit: fauteuil-alcove (4 > 3)"), spec, "fr")).toMatch(/^« Le fauteuil Alcôve » a trop d'options/);
    expect(defautDuCatalogue(new Error("catalog_sku_collision: REF-1"), spec, "fr")).toMatch(/même référence \(« REF-1 »\)/);
    expect(defautDuCatalogue(new Error("autre chose"), spec, "fr")).toBeNull();
  });
  it("un scénario de vidéo sans mouvement écrit ne fait plus tomber la vidéo", () => { expect(gesteDit(undefined)).toBeNull(); expect(gesteDit("Travelling latéral")?.id).toBe("travelling"); });
});
