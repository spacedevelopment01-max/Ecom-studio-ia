// Clap 2.78 (fabrique-videos/kit) : chaque son appartient au plan où l'on voit ce qui le produit (3 décembre 2026 : « le son
// de la pluie fait jusqu'à la fin de la vidéo donc c'est pas logique », puis « il faut corriger ce genre de problème […] pour
// tous les sons, pas que pour la pluie »). Un son commence dans son plan et s'arrête à la fin de ce plan, sauf si les plans
// suivants montrent encore la même chose (« plans » dans bruitages.json) ; le montage applique la même règle.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

function video(bruitages: any[], plans: [number, number][], mots: any[]) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-plan-")), v = path.join(d, "donnees/comptes/c1/videos/v1");
  fs.mkdirSync(v, { recursive: true });
  fs.writeFileSync(path.join(d, "donnees/comptes/c1/etat.json"), JSON.stringify({ videos: { v1: { style: "dessin" } } }));
  fs.writeFileSync(path.join(v, "minutage.json"), JSON.stringify({ mots }));
  fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ duree: 20, sons: [] }));
  fs.writeFileSync(path.join(v, "bruitages.json"), JSON.stringify(bruitages));
  fs.writeFileSync(path.join(v, "plans.tsx"), "import React from 'react';\nexport const PLANS: [number, number, React.FC][] = [\n"
    + plans.map(([a, b]) => `\t[${a}, ${b}, () => <Scene cadrage={[[0, 1], [0.5, 1.6]]} pose={[[0, 'parle']]} />],`).join("\n") + "\n];\n");
  const outils = path.join(d, "outils"); fs.mkdirSync(outils); fs.copyFileSync(path.join(KIT, "outils/bruitages.py"), path.join(outils, "bruitages.py"));
  fs.mkdirSync(path.join(d, "moteur/public"), { recursive: true }); fs.symlinkSync(path.join(KIT, "moteur/public/bruitages"), path.join(d, "moteur/public/bruitages"));
  const r = JSON.parse(execFileSync("python3", ["outils/bruitages.py", "--placer", v, "--compte", "c1"], { cwd: d, encoding: "utf8" }));
  return { r, cfg: JSON.parse(fs.readFileSync(path.join(v, "config.json"), "utf8")), d, v };
}
const MOTS = [{ w: "Soudain", s: 1, e: 1.4 }, { w: "la", s: 1.5, e: 1.6 }, { w: "porte", s: 1.6, e: 2 }, { w: "claque.", s: 2, e: 2.5 },
  { w: "Dehors,", s: 4, e: 4.4 }, { w: "il", s: 4.5, e: 4.6 }, { w: "pleut.", s: 4.6, e: 5 }, { w: "Fin.", s: 12, e: 12.5 }];

describe("chaque son reste dans son plan", () => {
  it("la pluie s'arrête à la fin du plan qui la montre, jamais à la fin de la vidéo", () => {
    const { r, cfg } = video([{ situation: "pluie", sur: "il pleut", duree: 30 }], [[0, 3], [3, 6], [6, 10], [10, 20]], MOTS);
    expect(r.poses[0].t).toBe(4.5);
    expect(r.poses[0].duree).toBeCloseTo(1.8, 2);         // jusqu'à 6 s (fin du plan) + 0,3 s de fondu
    expect(cfg.sons[0][3]).toBeCloseTo(1.8, 2);
  });
  it("« plans » : la pluie continue sur les plans suivants qui la montrent aussi", () => {
    const { r, cfg } = video([{ situation: "pluie", sur: "il pleut", plans: 2 }], [[0, 3], [3, 6], [6, 10], [10, 20]], MOTS);
    expect(r.poses[0].duree).toBeCloseTo(5.8, 2);         // jusqu'à 10 s
    expect(cfg.sons[0][4]).toBe(2);                       // le montage le sait aussi
  });
  it("un son ponctuel n'est jamais déplacé dans le plan suivant, et ne déborde pas sur lui", () => {
    // la porte claque à la fin d'un plan : le blanc après « claque » tombe dans le plan suivant, le son reste dans le sien
    const { r, cfg } = video([{ situation: "porte-claque", sur: "porte claque" }], [[0, 2.3], [2.3, 6], [6, 20]], MOTS);
    expect(r.poses[0].t).toBe(1.6);
    expect(r.poses[0].t).toBeLessThan(2.3);
    // coupé (en fondu) au changement d'image ; un son assez court pour finir dans son plan n'a pas besoin de durée
    // (le son est tiré au hasard parmi les meilleurs : la durée n'est écrite que quand il faut le couper)
    const banque = JSON.parse(execFileSync("python3", ["-c", "import json,sys; sys.path.insert(0,'outils'); import bruitages as b; print(json.dumps({x['fichier']: x.get('duree') for x in b.catalogue()}))"], { cwd: KIT, encoding: "utf8" }));
    const du = cfg.sons[0][3] ?? Number(banque[cfg.sons[0][1]] ?? 0.5) * 1.05;
    // (3.18 : un fichier qui commence par un petit silence part d'autant plus tôt, sa fin ne bouge pas)
    expect(cfg.sons[0][0]).toBeGreaterThanOrEqual(0);
    expect(cfg.sons[0][0] + du).toBeLessThanOrEqual(2.3 + 0.3 + 1e-9);
  });
  it("sans changement d'image, le son se pose comme avant, dans le blanc après les mots", () => {
    const { r } = video([{ situation: "porte-claque", sur: "porte claque" }], [[0, 20]], MOTS);
    expect(r.poses[0].t).toBe(2.55);
  });
  it("le montage applique la même règle à tous les sons de la banque, même écrits à la main", () => {
    const rendu = fs.readFileSync(path.join(KIT, "outils/rendu.py"), "utf8");
    expect(rendu).toContain("f = bruitages.fin_du_plan(float(x[0]), plans,");
    expect(rendu).toContain("d = max(0.3, min(d if d is not None else (30.0 if bruitages.est_ambiance(n) else 6.0), f + 0.3 - float(x[0])))");
    const { d, v } = video([], [[0, 3], [3, 6]], MOTS);
    const py = `import sys; sys.path.insert(0, 'outils'); import bruitages as b; P = b.bornes_plans('${v}'); print(P, b.fin_du_plan(4, P), b.fin_du_plan(4, P, 3), b.fin_du_plan(30, P))`;
    expect(execFileSync("python3", ["-c", py], { cwd: d, encoding: "utf8" }).trim()).toBe("[(0.0, 3.0), (3.0, 6.0)] 6.0 6.0 None");
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toContain("**chaque son appartient au plan où l'on voit ce qui le produit**");
  });
});
