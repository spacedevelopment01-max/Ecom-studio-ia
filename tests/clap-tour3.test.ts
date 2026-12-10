// Clap 3.17 : leçons du juge au deuxième tour du coton-tige (5 sur 10), mises dans Clap pour toutes les vidéos.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { grouperMots } from "../fabrique-videos/kit/moteur/src/groupes";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const mots = (s: string) => s.split(" ").map((w, i) => ({ w, s: i * 0.25, e: i * 0.25 + 0.2 }));
const textes = (G: { w: string }[][]) => G.map((g) => g.map((m) => m.w).join(" "));

describe("Les sous-titres se coupent au sens", () => {
  it("le bout de phrase qui finit sur une virgule rejoint le groupe d'avant (« sont et » n'existe plus)", () => {
    const G = textes(grouperMots(mots("Des cousins à lui y sont, et leur arbre mène à un seul homme."), "bas", 3));
    expect(G).not.toContain("sont, et");
    expect(G.some((t) => t.endsWith("sont,"))).toBe(true);
    expect(G.every((t) => t.split(" ").length >= 2)).toBe(true);
  });
  it("« si : » reste avec ce qui le précède, jamais collé à « il est »", () => {
    const G = textes(grouperMots(mots("Le mouchoir de sa poubelle, si: il est arrêté."), "bas", 3));
    expect(G.some((t) => /^si: il/.test(t))).toBe(false);
  });
  it("au centre, la règle tient aussi", () => {
    const G = textes(grouperMots(mots("Il ouvre la porte du grenier, et là, tout bascule."), "centre", 7));
    expect(G.every((t) => !/^(et|là,)/.test(t) || t.split(" ").length >= 3)).toBe(true);
  });
});

describe("La dernière image reste 1,5 s après le dernier mot", () => {
  const essai = (fin: number, duree: number) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-fin-"));
    fs.writeFileSync(path.join(d, "minutage.json"), JSON.stringify({ duree, mots: [{ w: "ligne ?", s: fin - 0.3, e: fin }] }));
    const code = `import sys, json, pathlib; sys.path.insert(0, 'outils'); import verifier
P = []; verifier.verifier_fin({'style': 'dessin'}, pathlib.Path(${JSON.stringify(d)}), 'dessin', ${duree}, P); print(json.dumps(P))`;
    return JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  };
  it("0,7 s après la question finale : à corriger", () => {
    expect(essai(31.0, 31.7)[0].quoi).toMatch(/au moins 1,5 s après le dernier mot/);
  });
  it("1,8 s : passe", () => {
    expect(essai(31.0, 32.8)).toEqual([]);
  });
});

describe("Les recettes le disent", () => {
  it("le verrou promet sans raconter, l'image 0 fait peur, rien ne se chevauche", () => {
    expect(lire("recettes/accroche.md")).toMatch(/Le verrou promet, il ne raconte pas/);
    expect(lire("recettes/accroche.md")).toMatch(/promise dès l'accroche, sans être dite/);
    expect(lire("recettes/dessin.md")).toMatch(/Rien ne se chevauche, rien ne se répète/);
    expect(lire("app/serveur.mjs")).toMatch(/titre et sous-titre qui disent les mêmes mots/);
  });
});

describe("Raconter comme une vraie personne, jamais une dictée (règle du propriétaire)", () => {
  const essai = (texte: string, cree = "2026-12-10", style = "dessin", apres = "False") => {
    const code = `import sys, json; sys.path.insert(0, 'outils'); import ecriture as E
print(json.dumps(E.raconte(E.phrases(${JSON.stringify(texte)}), {'cree': '${cree}'}, '${style}', ${apres})))`;
    return JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  };
  const DICTEE = "Le navire quitte le port en mars. Le capitaine connaît bien la route. Le temps reste calme pendant dix jours. Une tempête arrive au large des côtes. Le mât principal se brise pendant la nuit. Le navire dérive pendant trois semaines.";
  const RACONTE = "Dix jours de calme plat. Et là, la tempête. Le mât casse en pleine nuit. Tu imagines la scène ? Trois semaines à dériver. Trois. Sauf que personne ne sait encore où ils vont finir.";
  it("un récit en dictée est à corriger avant la voix", () => {
    const r = essai(DICTEE);
    expect(r.map((p: any) => p.quoi).join(" ")).toMatch(/on dirait une dictée/);
    expect(r.map((p: any) => p.quoi).join(" ")).toMatch(/même longueur/);
    expect(r.every((p: any) => p.gravite === "a_corriger")).toBe(true);
  });
  it("le même récit raconté comme à un ami passe", () => {
    expect(essai(RACONTE)).toEqual([]);
  });
  it("après la voix, ou pour une vidéo d'avant la règle, ce n'est qu'à regarder ; un jeu ou une liste n'est pas concerné", () => {
    expect(essai(DICTEE, "2026-12-10", "dessin", "True").every((p: any) => p.gravite === "a_regarder")).toBe(true);
    expect(essai(DICTEE, "2026-12-01").every((p: any) => p.gravite === "a_regarder")).toBe(true);
    expect(essai(DICTEE, "2026-12-10", "quiz")).toEqual([]);
  });
  it("les consignes le disent", () => {
    expect(lire("recettes/ecriture.md")).toMatch(/Raconter comme une vraie personne/);
    expect(lire("CLAUDE.md")).toMatch(/Raconter comme une vraie personne, jamais une dictée/);
    expect(lire("app/serveur.mjs")).toMatch(/sonne comme une dictée/);
  });
});

describe("Un bruitage tombe sur les mots exacts", () => {
  it("« Et là » ne tombe plus sur le premier « et la » du texte ; un mot un peu différent se retrouve encore", () => {
    const code = `import sys, json; sys.path.insert(0, 'outils'); import bruitages as B
m = [{'w': 'Treize', 's': 0, 'e': .5}, {'w': 'et', 's': .9, 'e': 1}, {'w': 'la', 's': 1, 'e': 1.1}, {'w': 'piste', 's': 1.1, 'e': 1.3}, {'w': 'Et', 's': 10.5, 'e': 10.7}, {'w': 'là,', 's': 10.7, 'e': 10.9}]
print(json.dumps([B.moment({'sur': 'Et là'}, m), B.moment({'sur': 'la pistes'}, m)]))`;
    expect(JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!)).toEqual([10.5, 1]);
  });
});

describe("Leçons du troisième tour (6 sur 10)", () => {
  it("les recettes le disent", () => {
    expect(lire("recettes/dessin.md")).toMatch(/Le titre à l'écran ajoute, il ne répète pas/);
    expect(lire("recettes/dessin.md")).toMatch(/La\s+couverture ne donne jamais la fin/);
    expect(lire("recettes/faits.md")).toMatch(/Le fait le plus fort, tel qu'il est/);
    expect(lire("recettes/ecriture.md")).toMatch(/Ne saute jamais l'étape que le début promet/);
    expect(lire("recettes/accroche.md")).toMatch(/toujours quelque part/);
  });
});
