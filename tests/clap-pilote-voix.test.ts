// Clap 2.50 (fabrique-videos/kit) : pour Pilote, le client choisit la voix gratuite (rien à payer, pas de plafond) ou une
// voix ElevenLabs (payante, avec son plafond), et laquelle. Changer de genre de voix avec Pilote en marche l'arrête : il
// redemande l'accord, avec le plafond qui va avec.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");

describe("la voix de Pilote", () => {
  it("la fenêtre et le panneau de Pilote proposent voix gratuite ou ElevenLabs, et la voix précise", () => {
    expect(p).toMatch(/function choixVoixPilote\(\)/);
    expect(p.match(/\$\{choixVoixPilote\(\)\}/g)?.length).toBe(2);
    expect(p).toMatch(/data-a="modeVoixPilote" data-v="gratuite"/);
    expect(p).toMatch(/data-a="modeVoixPilote" data-v="eleven"/);
    expect(p).toMatch(/Enregistre d’abord ta clé ElevenLabs : Coulisses › Argent et clés\./);
    expect(p).toMatch(/onchange="A\.voixPilote\(this\.value\)"/);
  });
  it("le plafond n'apparaît que pour une voix ElevenLabs, avec le plafond conseillé", () => {
    expect(p).toMatch(/\$\{E\.voix_gratuite \? '' : `<label class="ch">Plafond de voix par mois \(€\) <small class="note">conseillé :/);
    expect(p).toMatch(/E\.voix_gratuite \? `<input type="hidden" id="dl_plafond" value="0">` : `<label class="ch">Plafond de voix par mois \(€\) <small class="note">conseillé :/);
  });
  it("changer de genre de voix avec Pilote en marche l'arrête et rouvre l'accord", () => {
    expect(p).toMatch(/if \(relancer\) await poster\('\/api\/pilote', \{actif: false/);
    expect(p).toMatch(/if \(relancer\) \{ G\.dialogue = 'pilote'; dessinerDialogue\(\); \}/);
  });
  it("le serveur accepte Paul, la voix par défaut, même s'il n'a pas été proposé", () => {
    expect(s).toMatch(/if \(!vx && d\.voix === 'MBIQRZjHPU6xEjGuB3b8'\) vx = \{id: d\.voix, nom: 'Paul'/);
  });
});
