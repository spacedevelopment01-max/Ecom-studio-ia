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
  it("Windows : la nouvelle version est vérifiée sur le disque, recopiée sinon, et l'installation s'arrête si l'ancienne reste", () => {
    const ps = fs.readFileSync(path.join(KIT, "installer.ps1"), "utf8");
    const i = ps.indexOf('robocopy.exe "$SRC" "$CLAP"'), bloc = ps.slice(i, ps.indexOf("à la racine", i));
    expect(bloc).toContain('if ($vIci -ne $vNouvelle) {');
    expect(bloc).toContain("Copy-Item -LiteralPath $_.FullName -Destination $CLAP -Recurse -Force");
    expect(bloc).toMatch(/@\("donnees", "systeme"\) -notcontains \$_\.Name/);   // tes données ne sont jamais recopiées
    expect(bloc).toContain('throw "Clap $vNouvelle n\'a pas pu remplacer Clap $vIci dans $CLAP"');
  });
  it("les paquets portent la date où ils sont faits (toujours plus récents que l'installation qu'ils remplacent)", () => {
    const e = fs.readFileSync(path.join(KIT, "emballer.sh"), "utf8");
    expect(e).not.toContain("DATE = (2026, 11, 30, 12, 0, 0)");
    expect(e).toContain("DATE = _t.gmtime()[:5]");
  });
  it("Mac : tar remplace les fichiers", () => {
    expect(fs.readFileSync(path.join(KIT, "installer.sh"), "utf8")).toContain("(cd \"$SRC\" && tar cf - --exclude=./donnees --exclude=./systeme");
  });
});
