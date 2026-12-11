// Clap 2.48 (fabrique-videos/kit) : une banque d'environ 1 500 bruitages libres de droits (CC0 ou fabriqués par le calcul), en
// catégories, choisis pour que les vidéos d'une chaîne ne se ressemblent pas, et joués chacun un peu différemment.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("la banque de bruitages", () => {
  const C = JSON.parse(lire("moteur/public/bruitages/catalogue.json"));
  it("plus de 500 sons, chacun gardé à l'écoute par le propriétaire (décembre 2026), en plus de 150 situations, présents sur le disque, réglés et décrits", () => {
    expect(C.length).toBeGreaterThan(500);
    expect(new Set(C.map((x: any) => x.categorie)).size).toBeGreaterThan(150);
    for (const x of C) { expect(x.gain).toBeGreaterThan(0); expect(x.gain).toBeLessThanOrEqual(4); expect(typeof x.entendu).toBe("string"); }
    for (const x of C) expect(fs.existsSync(path.join(KIT, "moteur/public", x.fichier))).toBe(true);
    expect(lire("moteur/public/bruitages/LICENCES.txt")).toMatch(/CC0 1\.0/);
    const nb = (c: string) => C.filter((x: any) => x.categorie === c).length;
    expect(nb("passage")).toBeGreaterThanOrEqual(2);
  });
  it("le montage joue les sons de la banque, chacun un peu plus grave ou plus aigu selon son moment", () => {
    const f = lire("moteur/src/Film.tsx");
    expect(f).toMatch(/staticFile\(banque \? n : `sons\/\$\{n\}\.wav`\)/);
    expect(f).toMatch(/playbackRate=\{banque \? variation\(n, s\) : 1\}/);
    const ligne = f.slice(f.indexOf("const variation"), f.indexOf("\n", f.indexOf("const variation"))).replace(/: (string|number)/g, "");
    const variation = new Function(ligne + "\nreturn variation;")();
    const v = [0, 1, 2, 3, 4, 5].map((t) => variation("bruitages/verre/verre-035.mp3", t));
    for (const x of v) { expect(x).toBeGreaterThanOrEqual(0.96); expect(x).toBeLessThanOrEqual(1.04); }
    expect(new Set(v).size).toBeGreaterThan(3);
    expect(variation("a", 1)).toBe(variation("a", 1));
  });
  it("les consignes (2.52) : peu de bruitages, chacun répond à ce qu'on voit, au bon volume, choisis avec l'outil", () => {
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/\*\*Les bruitages : peu, logiques, et sous la voix\.\*\*/);
    expect(c).toMatch(/\*\*Jamais pour décorer une phrase, souligner un mot ou faire apparaître un texte, un émoji ou une image\*\*/);
    expect(c).toMatch(/un pour chaque action qu'on voit et qui fait du bruit, \*\*toutes\*\*/);
    expect(c).toMatch(/python3 outils\/bruitages\.py --placer <dossier> --compte <compte>/);
  });
});
