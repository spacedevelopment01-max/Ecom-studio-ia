// Clap 2.57 (fabrique-videos/kit) : les SMS lus à deux voix sont gratuits quand la chaîne a une voix gratuite ; la page ne
// dit « la voix se paie » qu'avec ElevenLabs, et la consigne de Clap donne une voix gratuite aux deux personnages.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), c = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");

describe("SMS lus à deux voix", () => {
  it("la page dit gratuit avec une voix gratuite", () => {
    const bloc = p.slice(p.indexOf("<span>Lues à deux voix</span>"), p.indexOf("<span>Lues à deux voix</span>") + 400);
    expect(bloc).toContain("E.voix_chaine?.moteur === 'qwen'");
    expect(bloc).toContain("une voix pour chaque personnage, choisie pour lui. Gratuit.");
    expect(p).not.toContain("Comme un petit sketch. La voix se paie.</small>");
  });
  it("la consigne donne une voix gratuite aux deux personnages", () => {
    expect(c).toContain("**les deux personnages ont une voix gratuite**");
  });
  it("le moteur des voix sait faire un sketch tout en voix gratuites", () => {
    const v = fs.readFileSync(path.join(KIT, "outils/voix.py"), "utf8");
    expect(v).toMatch(/def gratuite\(dossier, voix\)[\s\S]*dialogue\.json[\s\S]*all\(g\)/);
  });
});
