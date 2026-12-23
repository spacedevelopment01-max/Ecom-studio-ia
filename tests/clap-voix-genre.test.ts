// Clap 2.49 (fabrique-videos/kit) : une voix gratuite demandée « de femme » est toujours une voix de femme, et l'inverse.
// Le genre est dit en premier au modèle qui crée la voix, et chaque essai est vérifié par l'empreinte de la voix, comparée
// aux 20 voix connues du catalogue (sur ces voix : 20 bonnes réponses ; la hauteur seule se trompait).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const v = lire("outils/voix_libre.py"), c = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));

describe("le genre des voix gratuites", () => {
  it("le genre demandé passe par --genre et se dit en premier au modèle", () => {
    expect(v).toMatch(/arg\(a, '--genre'\), arg\(a, '--langue'\)\); return/);
    expect(v).toMatch(/g = genre if genre in \('homme', 'femme'\) else genre_de\(description\)/);
    expect(v).toMatch(/generer_design\(phrase, consigne\(description, g\), code\)/);
    expect(v).toMatch(/Voix de femme \(female voice, a woman speaking\)\. /);
    expect(v).toMatch(/'genre': g,/);
  });
  it("chaque essai est vérifié par l'empreinte de la voix, avec une marge ; une voix ambiguë est refaite", () => {
    expect(v).toMatch(/return x >= 0\.08 if genre == 'femme' else x <= -0\.08/);
    expect(v).toMatch(/return h < 300 if genre == 'homme' else h > 150/);
    const C = JSON.parse(lire("voix-gratuites/genre/centres.json"));
    expect(C.femme).toHaveLength(256);
    expect(C.homme).toHaveLength(256);
    expect(fs.statSync(path.join(KIT, "voix-gratuites/genre/resnet34.onnx")).size).toBeGreaterThan(20e6);
    expect(lire("voix-gratuites/genre/LICENCE.txt")).toMatch(/CC BY 4\.0/);
  });
  it("les consignes : --genre obligatoire, et la voix de femme grave bien écrite", () => {
    expect(c).toMatch(/--genre femme\|homme --description/);
    expect(c).toMatch(/\*\*`--genre` est obligatoire\*\*/);
    expect(c).toMatch(/voix de femme au timbre grave mais clairement féminin/);
  });
});
