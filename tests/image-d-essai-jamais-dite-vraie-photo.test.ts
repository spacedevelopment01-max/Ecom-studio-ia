import fs from "node:fs";
import { describe, expect, it } from "vitest";

// Une image d'essai (studio privé d'essai) n'est jamais présentée comme la vraie photo du client : ni au photographe, ni au contrôleur.
describe("l'image d'essai d'un produit", () => {
  const src = fs.readFileSync("src/lib/syna-agent/dessin/site.ts", "utf8");
  it("le photographe et le contrôleur de fidélité savent que ce n'est qu'une image d'essai", () => {
    expect(src).toContain('fidèle à ${o.produit.essai ? "son image jointe" : "sa vraie photo jointe"}');
    expect(src).toContain('Image 1 : ${o.produit.essai ? "son image de référence (créée d\'après sa fiche pour l\'essai)" : "sa VRAIE photo"}');
  });
  it("elle est rangée à part, jamais parmi les photos du client", () => {
    expect(src).toContain("role: ROLE_IMAGE_D_ESSAI");
    expect(src).toMatch(/imageDEssai: \{ jobId: ctx\.job\.id, produit: x\.titre/);
  });
});
