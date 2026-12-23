/**
 * L'ATELIER D'UN MÉTIER DE SERVICES (23 décembre 2026). Vu à l'écran chez un plombier : « Réparation de fuites et rénovation de salles de bain, à
 * domi, comme dans une campagne » (un mot coupé en grand), et « mettre mon produit dans une scène » pour quelqu'un qui n'en vend pas.
 */
import { describe, expect, it } from "vitest";
import { nomDuProduit } from "@/lib/atelier/service";
import { GESTES, gestePour } from "@/lib/atelier/gestes";
import { ameliorerDemande, conseilOutil } from "@/lib/atelier/conseil";
import { spacePurpose } from "@/lib/studio-nav";
import type { GesteId } from "@/lib/atelier/outils";

const projet = (business: "services" | "products", nom: string, marque = "Alcôve") => ({ business, product: { name: nom, nameStatus: "provided" }, brand: { name: marque } }) as never;
describe("l'atelier d'un métier", () => {
  it("le grand titre : la marque d'un métier, le produit d'une boutique, jamais un mot coupé", () => {
    expect(nomDuProduit(projet("services", "Réparation de fuites et rénovation de salles de bain, à domicile"))).toBe("Alcôve");
    expect(nomDuProduit(projet("services", "Réparation de fuites", ""))).toBeNull();
    expect(nomDuProduit(projet("products", "Fauteuil Alcôve"))).toBe("Fauteuil Alcôve");
    expect(nomDuProduit(projet("products", "Fauteuil enveloppant en laine bouclée, pieds en chêne massif, fait main en France"))).toBe("Fauteuil enveloppant en laine bouclée");
    const long = nomDuProduit(projet("products", "Grande lampe de lecture articulée en laiton brossé avec son abat-jour en lin naturel"))!;
    expect("Grande lampe de lecture articulée en laiton brossé avec son abat-jour en lin naturel".split(" ")).toEqual(expect.arrayContaining(long.split(" ")));
    expect(long).not.toMatch(/ (?:de|en|avec|son)$/);
  });
  it("aucun geste ne parle d'un produit à un métier de services", () => {
    for (const g of Object.keys(GESTES) as GesteId[]) {
      const x = gestePour(g, true);
      expect([...x.nom, ...x.aide, ...(x.demande?.label ?? []), ...(x.demande?.exemple ?? [])].join(" "), g).not.toMatch(/produit|product|catalogue/i);
      expect(conseilOutil(g, [], "fr", true)).not.toMatch(/produit/);
      expect(gestePour(g, false)).toBe(GESTES[g]);
    }
    expect(ameliorerDemande("mon atelier", { couleurs: [], geste: "scene", services: true }, "fr").texte).not.toMatch(/produit/);
    expect(spacePurpose("atelier", "fr", "services")).not.toMatch(/produit/);
    expect(spacePurpose("atelier", "fr", "products")).toMatch(/votre vrai produit/);
  });
});
