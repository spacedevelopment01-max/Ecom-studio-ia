// Clap 2.61 (fabrique-videos/kit) : chaque question de quiz (et chaque affirmation de vrai ou faux) se comprend seule, à la
// première lecture ; le contrôleur bloque une question qu'on ne comprend pas.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
describe("des questions de quiz claires", () => {
  it("la recette des jeux le demande, avec un mauvais et un bon exemple", () => {
    const e = fs.readFileSync(path.join(KIT, "recettes/jeux.md"), "utf8");   // 3.33 : les règles des quatre jeux ont leur recette
    expect(e).toContain("**Chacune se comprend seule, à la première lecture, par quelqu'un qui ne connaît pas le sujet**");
    expect(e).toMatch(/Mauvais : « 1933 .* Bon : « Le rugissement/);
    expect(e).toContain("**La réponse, puis son pourquoi en une vraie phrase**");
  });
  it("le contrôleur bloque une question qu'on ne comprend pas", () => {
    const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(s).toContain("Une question qu'on ne comprend pas = bloquant");
    expect(s).toContain("sans mot de métier inexpliqué ni bout de phrase ; sinon = bloquant");
  });
});
