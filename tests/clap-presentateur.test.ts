// Clap 2.52 (fabrique-videos/kit) : le style « Le présentateur ». Le client compose son personnage dans l'atelier (réglage par
// réglage, aperçu animé) ou demande 3 propositions ; le même dessin sert à la page et aux vidéos ; sa bouche suit la voix.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = path.join(KIT, "moteur/src/personnage");

// le dessin, chargé comme la page le reçoit (/personnage.js)
function dessin() {
  const src = fs.readFileSync(path.join(P, "dessin.js"), "utf8")
    .replace("import OPTIONS from './options.json';", "const OPTIONS = " + fs.readFileSync(path.join(P, "options.json"), "utf8") + ";")
    .replace(/^export \{[^}]*\};?$/m, "").replace(/^export (const|function|let) /gm, "$1 ");
  return new Function(src + "\nreturn {dessinerPersonnage, OPTIONS, PAR_DEFAUT, completer, anglesPose};")();
}

describe("le personnage-présentateur", () => {
  it("chaque réglage de chaque option donne un dessin propre (pas de valeur manquante), dans toutes les poses", () => {
    const D = dessin();
    for (const [k, L] of Object.entries(D.OPTIONS) as [string, [string, string][]][]) for (const [v] of L) {
      const svg = D.dessinerPersonnage({[k]: v}, {pose: "montre", bouche: 0.6, t: 1.2});
      expect(svg).not.toMatch(/NaN|undefined/);
      expect(svg.length).toBeGreaterThan(3000);
    }
    for (const pose of ["repos", "parle", "montre", "explique", "bras_ouverts", "index", "pouce", "reflechit", "haussement"])
      for (const ex of ["neutre", "sourire", "content", "etonne", "rire", "serieux", "malicieux", "inquiet"])
        expect(D.dessinerPersonnage({espece: "renard", tenue: "robe"}, {pose, expression: ex, yeux: 0.1, bouche: 0.9, t: 3})).not.toMatch(/NaN|undefined/);
  });
  it("les formes de bouche (A à H, X) : chacune se dessine, différente des autres, et sans forme rien ne change", () => {
    const D = dessin();
    const vus = new Set<string>();
    for (const forme of ["A", "B", "C", "D", "E", "F", "G", "H", "X"]) {
      const svg = D.dessinerPersonnage({barbe: "moustache"}, {forme, bouche: 0.5, t: 1, id: "t"});
      expect(svg).not.toMatch(/NaN|undefined/);
      vus.add(svg);
    }
    expect(vus.size).toBe(9);
    const sans = D.dessinerPersonnage({}, {bouche: 0.6, t: 1});
    expect(sans).toBe(D.dessinerPersonnage({}, {bouche: 0.6, t: 1, forme: undefined}));
    expect(sans).not.toMatch(/clipPath id="bf/);
  });
  it("une config inconnue est ramenée aux valeurs permises", () => {
    const D = dessin();
    expect(D.completer({coiffure: "iroquoise", tenue: "blouse"})).toMatchObject({coiffure: D.PAR_DEFAUT.coiffure, tenue: "blouse"});
  });
  it("outils/personnage.py refuse ce qui n'est pas dans la liste et range 3 propositions au plus", () => {
    const r = (() => { try { return execFileSync("python3", ["outils/personnage.py", "--proposer", "x", '[{"nom":"A","config":{"coiffure":"iroquoise"}}]'], {cwd: KIT, encoding: "utf8"}); } catch (e: any) { return String(e.stdout); } })();
    expect(r).toMatch(/« iroquoise » n’est pas dans la liste/);
    const o = JSON.parse(execFileSync("python3", ["outils/personnage.py", "--options"], {cwd: KIT, encoding: "utf8"}));
    expect(Object.keys(o)).toContain("coiffure");
  });
  it("le moteur : le format, le personnage de la chaîne donné par rendu.py, et la bulle à la place des sous-titres", () => {
    const f = lire("moteur/src/formats/presentateur.tsx"), r = lire("outils/rendu.py");
    expect(lire("moteur/src/formats/index.ts")).toMatch(/export \* from '\.\/presentateur';/);
    expect(f).toMatch(/import personnageCourant from '\.\.\/courante\/personnage\.json';/);
    expect(f).toMatch(/const bouche = parle \? Math\.min\(1, lisse\(boucheA, tv\) \* 0\.9\) : 0;/);
    expect(r).toMatch(/perso = D\.parent\.parent \/ 'personnage\.json'/);
    expect(JSON.parse(lire("moteur/src/courante/personnage.json")).tenue).toBe("blouse");
    expect(lire("outils/verifier.py")).toMatch(/'presentateur': 'PlanPresentateur'/);
  });
  it("la page : l'atelier, le même dessin que les vidéos, et la demande de 3 propositions", () => {
    const p = lire("app/page.html"), s = lire("app/serveur.mjs"), c = lire("CLAUDE.md");
    expect(p).toMatch(/<script src="personnage\.js"><\/script>/);
    expect(p).toMatch(/function coulPersonnage\(\)/);
    expect(p).toMatch(/demander\('creer_personnage'/);
    expect(p).not.toMatch(/Tournesol/);
    expect(s).toMatch(/if \(u\.pathname === '\/personnage\.js'\) return envoyer\(res, 200, dessinPersonnagePage\(\)/);
    expect(s).toMatch(/async 'POST \/api\/personnage'/);
    expect(c).toMatch(/\| `creer_personnage` \{idee\?\} \|/);
    expect(lire("recettes/styles/presentateur.md")).toMatch(/Jamais la copie|Copier un personnage connu/);
    expect(fs.existsSync(path.join(KIT, "app/images/styles/presentateur.jpg"))).toBe(true);
  });
  it("le présentateur ne sert qu'à son style (2.54) : atelier seulement pour une chaîne qui l'a, refusé ailleurs par le contrôle", () => {
    const p = lire("app/page.html"), c = lire("CLAUDE.md"), v = lire("outils/verifier.py");
    expect(p).toMatch(/const sert = \(E\.styles \|\| \[\]\)\.includes\('presentateur'\) \|\| videos\(\)\.some\(\(v\) => v\.style === 'presentateur'\);/);
    expect(c).toMatch(/\*\*Ce présentateur ne sert qu'au style `presentateur`\*\*/);
    expect(v).toMatch(/if style != 'presentateur' and plans and re\.search/);
  });
  it("une partie de l'atelier reste ouverte quand on clique un réglage (2.55)", () => {
    const p = lire("app/page.html");
    expect(p).toMatch(/const ouv = \(G\.persoOuvert \|\| \{\}\)\[titre\] \?\? \(titre === 'Qui' \|\| titre === 'Sa matière' \|\| titre === 'Les cheveux'\);/);
    expect(p).toMatch(/document\.addEventListener\('toggle', \(ev\) => \{ const d = ev\.target; if \(d\?\.dataset\?\.persoPartie\)/);
  });
  it("le serveur ne garde qu'un personnage fait de réglages connus", () => {
    const s = lire("app/serveur.mjs");
    const bloc = s.slice(s.indexOf("const OPTIONS_PERSO"), s.indexOf("function ecrirePersonnage"));
    const f = new Function("fs", "path", "DOSSIER_PERSO", bloc + "\nreturn configPerso;")(fs, path, P);
    expect(f({coiffure: "afro", tenue: "pirate", x: "y"})).toEqual({coiffure: "afro"});
    void os;
  });
});

describe("les présentations des réseaux (2.56)", () => {
  it("une seule place : Coulisses › Diffusion, aussi pour une chaîne qui existe déjà", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    const chaine = p.slice(p.indexOf("function coulChaine()"), p.indexOf("function coulPersonnage()"));
    expect(chaine).not.toMatch(/bio_\$\{k\}/);
    expect(chaine).toMatch(/sont dans Coulisses › Diffusion/);
    expect(p).toMatch(/if \(ch\.existe && \['youtube', 'tiktok', 'instagram'\]\.some\(\(k\) => ch\.bios\?\.\[k\]\)\) s \+= `<h3 style="margin-top:6px">Tes présentations<\/h3>/);
  });
});
