import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { demandeDeRelecturePhoto } from "@/lib/syna-agent/dessin/regard";

// Une image d'essai (studio privé d'essai) n'est jamais présentée comme la vraie photo du client : ni au photographe, ni au contrôleur.
describe("l'image d'essai d'un produit", () => {
  const src = fs.readFileSync("src/lib/syna-agent/dessin/site.ts", "utf8");
  it("le photographe et le contrôleur de fidélité savent que ce n'est qu'une image d'essai", () => {
    expect(src).toContain('fidèle à ${o.produit.essai ? "son image jointe" : "sa vraie photo jointe"}');
    // Le relecteur regarde chaque photo seule, l'image du produit à côté (23 décembre 2026).
    const relire = (essai: boolean) => demandeDeRelecturePhoto({ page: "Accueil", partie: "La pièce", disposition: "photo à droite", voulue: "la carafe sur une table", texteDessus: false, produit: { titre: "Carafe", essai } });
    expect(relire(true)).toContain("Image 2 : l'image de référence du produit « Carafe »"); expect(relire(true)).not.toMatch(/vraie photo/i);
    expect(relire(false)).toContain("Image 2 : la VRAIE photo du produit « Carafe »");
  });
  it("elle est rangée à part, jamais parmi les photos du client", () => {
    expect(src).toContain("role: ROLE_IMAGE_D_ESSAI");
    expect(src).toMatch(/imageDEssai: \{ jobId: ctx\.job\.id, produit: x\.titre/);
  });
});
