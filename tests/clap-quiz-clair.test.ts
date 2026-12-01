// Clap 2.61 (fabrique-videos/kit) : chaque question de quiz (et chaque affirmation de vrai ou faux) se comprend seule, à la
// première lecture ; le contrôleur bloque une question qu'on ne comprend pas.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
describe("des questions de quiz claires", () => {
  it("la recette d'écriture le demande, avec un mauvais et un bon exemple", () => {
    const e = fs.readFileSync(path.join(KIT, "recettes/ecriture.md"), "utf8");
    expect(e).toContain("**Chaque question se comprend seule, à la première lecture, par quelqu'un qui ne connaît pas le sujet**");
    expect(e).toContain("une affirmation qu'on ne comprend pas à la première lecture");
    expect(e).toContain("**L'explication après la réponse** est une vraie phrase");
  });
  it("le contrôleur bloque une question qu'on ne comprend pas", () => {
    const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(s).toContain("Une question qu'on ne comprend pas = bloquant");
    expect(s).toContain("sans mot de métier inexpliqué ni bout de phrase ; sinon = bloquant");
  });
});
