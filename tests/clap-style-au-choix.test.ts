// Clap 2.70 (fabrique-videos/kit) : quand c'est l'utilisateur qui lance une vidéo, il choisit son style. « Une nouvelle prise »
// montre d'abord les styles de sa chaîne ; une idée se tourne dans le style de l'idée ou dans un autre style de la chaîne qui
// va avec son sujet ; Clap écrit alors la vidéo dans ce style-là.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8"), c = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
const choix = fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8");
const pick = (nom: string) => { const i = p.indexOf("function " + nom + "("); let d = 0; for (let k = p.indexOf("{", i); k < p.length; k++) { if (p[k] === "{") d++; if (p[k] === "}" && !--d) return p.slice(i, k + 1); } return ""; };

describe("le style, au choix de l'utilisateur", () => {
  it("une idée se tourne dans le style de l'idée ou dans un style de la chaîne qui va avec son sujet", () => {
    // 3.34 : plus aucun style n'est en 3D ; la règle reste pour un style qui le serait (« en3d » : ceux que l'essai remet dans la liste)
    const f = new Function("E", "G", "h", "en3d", choix + "\n" + p.match(/const STYLES = [^\n]+/)![0] + "\n" + p.match(/const STYLES_3D = [^\n]+/)![0] + "\nSTYLES_3D.push(...(en3d || []));\n" + p.match(/const style3dImpossible = [^\n]+/)![0] + "\n" + pick("choixStyleIdee") + "\nreturn choixStyleIdee;");
    const E = {styles: ["quiz", "vraifaux", "illusion", "top"]}, h = (s: any) => String(s);
    const html = f(E, {}, h)({id: "i1", titre: "x", style: "quiz", categorie: "animaux"});
    const opts = [...html.matchAll(/<option value="([^"]+)"/g)].map((m: any) => m[1]);
    expect(opts).toContain("quiz"); expect(opts).toContain("vraifaux");
    expect(opts).not.toContain("illusion");                     // un style sans sujet ne va pas avec une idée qui a un sujet
    expect(opts).not.toContain("histoire_ecran");               // un style que la chaîne n'a pas choisi n'est pas proposé
    expect(html).toContain('<option value="quiz" selected>');
    expect(f(E, {style_idee: {i1: "top"}}, h)({id: "i1", style: "quiz", categorie: "animaux"})).toContain('<option value="top" selected>');
    // un style en 3D que cet ordinateur ne sait pas monter est dit, et ne se choisit pas ; les autres restent libres
    const sans3d = f({styles: ["pixels", "decoupe", "illusion"], moteur: {styles_3d: false}}, {}, h, ["pixels", "decoupe"])({id: "i2", style: "illusion"});
    expect(f({styles: ["pixels", "decoupe", "illusion"], moteur: {styles_3d: false}}, {}, h)({id: "i2", style: "illusion"})).not.toMatch(/disabled|ne se monte pas/);
    expect(sans3d).toMatch(/<option value="decoupe"\s+disabled>[^<]*\(ne se monte pas sur cet ordinateur\)/); expect(sans3d).toMatch(/<option value="illusion" selected>/);
  });
  it("le style choisi part avec la demande, et Clap écrit la vidéo dans ce style", () => {
    expect(p).toContain("style: (G.style_idee || {})[i.id] || i.style || null");
    expect(c).toContain("**Avec `idee` et un `style` qui n'est pas celui de l'idée** : l'utilisateur a choisi ce style en la tournant");
  });
  it("« Une nouvelle prise » montre d'abord les styles de la chaîne", () => {
    expect(p).toContain('<optgroup label="Les styles de ta chaîne">');
    expect(p).toContain('<optgroup label="Les autres styles">');
  });
});
