// Clap 2.68 (fabrique-videos/kit) : dans une vidéo avec voix, les bruitages et les sons des jeux un quart plus bas (environ
// -2,5 dB) ; « un peu, mais pas de beaucoup » (le propriétaire, 2 décembre 2026). Sans voix, rien ne change.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("les sons sous la voix", () => {
  it("un quart plus bas avec une voix, inchangés sans voix", () => {
    const n = lire("moteur/src/niveau-sons.ts");
    expect(n).toContain("export const NIVEAU_SONS = AVEC_VOIX ? 0.75 : 1;");
    expect(n).toContain("import minutage from './courante/minutage.json';");
  });
  it("tous les sons passent par ce niveau : bruitages, tic-tac, sons des jeux, ambiance des histoires qui font peur", () => {
    expect(lire("moteur/src/Film.tsx")).toContain("(v ?? (banque ? 0.3 : 0.4)) * NIVEAU_SONS * Math.min(1,");
    const b = lire("moteur/src/formats/base.tsx");
    expect(b).toContain("volume={volume * NIVEAU_SONS}");
    expect(b).toContain("volume={s.v * NIVEAU_SONS}");
    expect(lire("moteur/src/formats/peur.tsx").match(/volume=\{volume \* NIVEAU_SONS\}/g)?.length).toBe(2);
  });
});
