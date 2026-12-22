import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf-8");

// Règles du propriétaire (12 décembre 2026) : « le texte ne veut rien dire » et « adapte le texte à ceux qui ne réfléchissent pas »
describe("Clap · accroches comprises sans réfléchir", () => {
  it("le juge met 0 en clarté à une phrase qui semble absurde ou contradictoire, et à un verrou « Pourtant » qui la contredit", () => {
    const j = lire("recettes/juge-accroches.md");   // 3.33 : ses règles sont dans sa recette, que l'auteur des accroches lit aussi
    expect(j).toContain("une phrase qui semble fausse ou absurde à qui ne connaît pas la suite");
    expect(j).toContain("sans répondre et sans contredire la première (« Pourtant, … »)");
  });
  it("le juge pense au spectateur le plus distrait : une seconde de réflexion, et c'est raté", () => {
    expect(lire("outils/juge_accroches.py")).toContain("Tu es le spectateur le plus distrait.");
    expect(lire("recettes/juge-accroches.md")).toContain("une phrase qui demande une seule seconde de réflexion, même juste et bien trouvée");
  });
  it("la recette des accroches porte les deux règles", () => {
    const r = lire("recettes/accroche.md");
    expect(r).toContain("`recettes/juge-accroches.md` (les 10 points du juge : écris pour les réussir du premier coup)");
    expect(r).toContain("celui qui ne connaît rien au sujet, celui qui s'ennuie, celui qui regarde sans le son");
  });
});
