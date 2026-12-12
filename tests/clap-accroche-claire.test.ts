import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf-8");

// Règles du propriétaire (12 décembre 2026) : « le texte ne veut rien dire » et « adapte le texte à ceux qui ne réfléchissent pas »
describe("Clap · accroches comprises sans réfléchir", () => {
  it("le juge met 0 en clarté à une phrase qui semble absurde ou contradictoire, et à un verrou « Pourtant » qui la contredit", () => {
    const j = lire("outils/juge_accroches.py");
    expect(j).toContain("semble fausse, absurde ou contradictoire à qui ne connaît pas la suite");
    expect(j).toContain("« Pourtant, … »), vaut 0 en clarté");
  });
  it("le juge pense au spectateur le plus distrait : une seconde de réflexion, et c'est raté", () => {
    const j = lire("outils/juge_accroches.py");
    expect(j).toContain("Juge-la pour le spectateur le plus distrait");
    expect(j).toContain("s'il lui faut réfléchir une seule seconde pour comprendre la phrase, critère 1 = 0");
  });
  it("la recette des accroches porte les deux règles", () => {
    const r = lire("recettes/accroche.md");
    expect(r).toContain("Jamais une phrase qui semble fausse ou absurde à qui ne connaît pas la suite");
    expect(r).toContain("Écrite pour le spectateur le plus distrait");
  });
});
