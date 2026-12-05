import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// 5 décembre 2026 : le paquet 2.83 contenait des vidéos d'essai et des images du vendeur (donnees/a-ecouter, donnees/clap-reseaux)
describe("un paquet de Clap n'emporte rien du dossier donnees, sauf l'état de départ et les réglages", () => {
  it("seuls donnees/etat-depart.json et donnees/reglages.json partent", () => {
    const s = fs.readFileSync(path.join(__dirname, "../fabrique-videos/kit/emballer.sh"), "utf8");
    expect(s).toContain("DONNEES_LIVREES = {'donnees/etat-depart.json', 'donnees/reglages.json'}");
    expect(s).toMatch(/if r\.startswith\('donnees\/'\) and r not in DONNEES_LIVREES: continue/);
  });
});
