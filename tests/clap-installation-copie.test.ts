// Clap 2.72 (fabrique-videos/kit) : l'installation sous Windows recopie TOUT le code. Les paquets donnent la même date à tous
// leurs fichiers ; robocopy sautait alors un fichier de même taille et de même date que l'ancien : VERSION est resté « 2.37 »
// chez le propriétaire pendant des semaines de mises à jour (3 décembre 2026), et un fichier de code modifié sans changer de
// taille aurait pu rester ancien. Sur Mac, tar remplace toujours.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

describe("l'installation recopie tout le code", () => {
  it("Windows : robocopy avec /IS /IT pour le code, jamais pour les données", () => {
    const ps = fs.readFileSync(path.join(KIT, "installer.ps1"), "utf8");
    expect(ps).toMatch(/robocopy\.exe "\$SRC" "\$CLAP" \/E \/IS \/IT \/XD "\$SRC\\donnees" "\$SRC\\systeme"/);
    expect(ps).toMatch(/robocopy\.exe "\$SRC\\donnees" "\$CLAP\\donnees" \/E \/XC \/XN \/XO/);   // tes données : jamais écrasées
  });
  it("Mac : tar remplace les fichiers", () => {
    expect(fs.readFileSync(path.join(KIT, "installer.sh"), "utf8")).toContain("(cd \"$SRC\" && tar cf - --exclude=./donnees --exclude=./systeme");
  });
});
