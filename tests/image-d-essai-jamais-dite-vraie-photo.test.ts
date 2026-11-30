import fs from "node:fs";
import { describe, expect, it } from "vitest";

// Une image d'essai n'est jamais présentée comme la vraie photo du client, même dans le message d'une photo refusée.
describe("photo refusée sur un produit d'essai", () => {
  const src = fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8");
  it("le message dit « son image d'essai » quand le produit n'a qu'une image d'essai", () => {
    expect(src).toMatch(/\$\{x\.essai \? "son image d'essai" : "sa vraie photo"\} est posée à la place/);
    expect(src).toMatch(/\$\{prod\.essai \? "son image d'essai" : "la vraie photo"\} est posée par prudence/);
    expect(src).not.toMatch(/— sa vraie photo est posée à la place`/);
  });
  it("le résultat garde la marque d'essai de la photo refusée", () => {
    expect(src).toMatch(/assetId: c\.id, \.\.\.\(c\.essai \? \{ essai: true \} : \{\}\)/);
  });
});
