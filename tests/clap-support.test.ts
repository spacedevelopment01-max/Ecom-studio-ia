// Clap 2.43 (fabrique-videos/kit) : « Écrire au support » (shortsclap@gmail.com), avec un court rapport sans rien de personnel.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("le support", () => {
  it("le serveur donne l'adresse et un rapport anonyme, même sans licence", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/const SUPPORT = 'shortsclap@gmail\.com';/);
    expect(s).toMatch(/'GET \/api\/rapport'\(req, res\) \{ envoyer\(res, 200, JSON\.stringify\(\{adresse: SUPPORT, rapport: rapportSupport\(\)\}\)\); \}/);
    expect(s).toMatch(/const OUVERT_SANS_LICENCE = new Set\(\[[^\]]*'GET \/api\/rapport'/);
    const f = s.slice(s.indexOf("function anonyme("), s.indexOf("function rapportSupport()"));
    expect(f).toMatch(/os\.homedir\(\)/);
    expect(f).toMatch(/\[e-mail\]/);
    expect(f).toMatch(/\[clé\]/);
  });
  it("la page a son panneau « Écrire au support » et l'adresse partout où un client peut bloquer", () => {
    const p = lire("app/page.html");
    expect(p).toMatch(/function panneauSupport\(\)/);
    expect(p).toMatch(/mailto:\$\{SUPPORT\}\?subject=/);
    for (const f of ["installer.ps1", "installer.sh", "lanceurs/fenetre/Clap.cs", "app/page.html"]) expect(lire(f), f).toContain("shortsclap@gmail.com");
    expect(lire("app/serveur.mjs")).not.toMatch(/écris au vendeur/);
  });
});
