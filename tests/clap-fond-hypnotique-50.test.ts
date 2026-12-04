// Clap 2.80 (fabrique-videos/kit) : le bas du style « fondhypnotique » puise dans au moins 50 animations hypnotiques
// (4 décembre 2026 : « il doit y en avoir au minimum 50 différentes », « plein de chose completement hypnotisante »).
// Trois sont calculées par outils/physique/fond.py (la physique) ; les autres se dessinent directement à l'image
// (moteur/src/formats/hypno/), et fond.py en tire une que la chaîne n'a pas eue récemment.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const HYPNO = path.join(KIT, "moteur/src/formats/hypno");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const fichiersMotifs = fs.readdirSync(HYPNO).filter((f) => /^motifs-[a-z]\.ts$/.test(f));
const idsDuCode = fichiersMotifs.flatMap((f) => [...fs.readFileSync(path.join(HYPNO, f), "utf8").matchAll(/^\s*id:\s*'([a-z0-9-]+)'/gm)].map((m) => m[1]));
const liste: { id: string; nom: string }[] = JSON.parse(fs.readFileSync(path.join(HYPNO, "liste.json"), "utf8")).motifs;
const py = (code: string) => {
  const r = spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils/physique'); import fond, commun\n${code}`], { cwd: KIT, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};

describe("le fond hypnotique : au moins 50 animations", () => {
  it("au moins 50 animations dessinées, chacune avec un identifiant unique et un nom en français", () => {
    expect(idsDuCode.length).toBeGreaterThanOrEqual(50);
    expect(new Set(idsDuCode).size).toBe(idsDuCode.length);
    for (const m of liste) expect(m.nom, m.id).toMatch(/^[A-ZÀ-Ÿ«]/);
  });

  it("liste.json (lue par fond.py) dit exactement les mêmes animations que le code", () => {
    expect(liste.map((m) => m.id).sort()).toEqual([...idsDuCode].sort());
  });

  it("aucune animation ne tire au hasard à l'image ni ne lit l'heure (même graine = même vidéo, images dans le désordre)", () => {
    for (const f of fs.readdirSync(HYPNO).filter((x) => x.endsWith(".ts"))) {
      const s = fs.readFileSync(path.join(HYPNO, f), "utf8").replace(/\/\/.*$/gm, "");
      expect(s, f).not.toMatch(/Math\.random|Date\.now|new Date|performance\.now/);
    }
  });

  it("fond.py connaît les 3 animations calculées et toutes les autres", () => {
    const toutes: string[] = py("print(json.dumps(fond.toutes_animations()))");
    expect(toutes.length).toBeGreaterThanOrEqual(53);
    expect(toutes).toEqual(expect.arrayContaining(["galton", "pendules", "anneaux", ...idsDuCode]));
  });

  it("une chaîne ne revoit pas une animation qu'elle a eue récemment", () => {
    const r = py(`
import numpy as np
toutes = fond.toutes_animations()
deja = toutes[:len(toutes) - 6]
commun.registre = lambda compte: {'fondhypnotique': [{'graine': i, 'resume': m} for i, m in enumerate(deja)]}
choix = {fond.choisir_animation(np.random.default_rng(g), 'essai') for g in range(200)}
print(json.dumps({'choix': sorted(choix), 'deja': deja}))`);
    for (const c of r.choix) expect(r.deja).not.toContain(c);
    expect(r.choix.length).toBeGreaterThan(1);
  });

  it("le format dessine une animation de la liste quand fond.json dit mode = motif", () => {
    const f = lire("moteur/src/formats/fondhypnotique.tsx");
    expect(f).toContain("import {dessinerMotif} from './hypno'");
    expect(f).toMatch(/S\.mode === 'motif'\) dessinerMotif\(c, S\.motif, S\.graine, t, MI\)/);
    expect(lire("recettes/styles/fondhypnotique.md")).toContain("une cinquantaine");
  });
});
