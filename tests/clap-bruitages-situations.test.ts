// Clap 2.63 (fabrique-videos/kit) : la banque de bruitages rangée par situations (« une porte qui claque »…), chaque son relié
// seulement si deux modèles d'écoute sont d'accord ; l'outil pose tout seul les sons aux moments décrits ; les sons des jeux
// sont intégrés aux formats.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = JSON.parse(lire("moteur/public/bruitages/situations.json"));
const C = JSON.parse(lire("moteur/public/bruitages/catalogue.json"));

describe("la banque rangée par situations", () => {
  it("plus de 200 situations ont des sons gardés à l'écoute, plus de 500 sons reliés, chaque son lié existe dans la banque", () => {
    const pleines = S.filter((s: any) => s.sons.length);
    expect(pleines.length).toBeGreaterThan(200);
    const ids = new Set(C.map((x: any) => x.id));
    for (const s of S) for (const i of s.sons) expect(ids.has(i)).toBe(true);
    expect(C.filter((x: any) => (x.situations || []).length).length).toBeGreaterThan(500);
    for (const s of S) { expect(["action", "discret", "fort", "ambiance", "jeu"]).toContain(s.type); expect(s.volume).toBeLessThanOrEqual(0.45); }
  });
  it("des situations courantes ont leurs sons (porte, verre, pièces, pluie, tonnerre, clavier, pétard, bonne réponse)", () => {
    const n = (id: string) => S.find((s: any) => s.id === id)?.sons.length || 0;
    for (const id of ["porte-frappe", "porte-claque", "verre-brise", "pieces", "pluie", "tonnerre", "clavier", "petard", "bonne-reponse", "bulle-message"]) expect(n(id)).toBeGreaterThan(0);
  });
  it("l'outil pose les sons aux bons moments, au bon volume, sans doublon, et dit ce qu'il refuse", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-bruit-")), v = path.join(d, "donnees/comptes/c1/videos/v1");
    fs.mkdirSync(v, { recursive: true });
    fs.writeFileSync(path.join(d, "donnees/comptes/c1/etat.json"), JSON.stringify({ videos: { v1: { style: "dessin" } } }));
    fs.writeFileSync(path.join(v, "minutage.json"), JSON.stringify({ mots: [{ w: "Soudain", s: 1, e: 1.4 }, { w: "la", s: 1.5, e: 1.6 }, { w: "porte", s: 1.6, e: 2 }, { w: "claque.", s: 2, e: 2.5 }, { w: "Dehors,", s: 4, e: 4.4 }, { w: "il", s: 4.5, e: 4.6 }, { w: "pleut.", s: 4.6, e: 5 }] }));
    fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ duree: 20, sons: [[0.5, "pop", 0.3], [9, "bruitages/verre/verre-071.mp3", 0.4]] }));
    fs.writeFileSync(path.join(v, "bruitages.json"), JSON.stringify([{ situation: "porte-claque", sur: "porte claque" }, { situation: "pluie", sur: "il pleut", duree: 8 }, { situation: "verre-brise", t: 2.9 }, { situation: "licorne", t: 12 }]));
    const outils = path.join(d, "outils"); fs.mkdirSync(outils); fs.copyFileSync(path.join(KIT, "outils/bruitages.py"), path.join(outils, "bruitages.py"));
    fs.mkdirSync(path.join(d, "moteur/public"), { recursive: true }); fs.symlinkSync(path.join(KIT, "moteur/public/bruitages"), path.join(d, "moteur/public/bruitages"));
    const r = JSON.parse(execFileSync("python3", ["outils/bruitages.py", "--placer", v, "--compte", "c1"], { cwd: d, encoding: "utf8" }));
    expect(r.poses.map((p: any) => p.situation)).toEqual(["porte-claque", "verre-brise", "pluie"]);
    expect(r.poses[0].t).toBe(2.55);   // la porte : dans le blanc juste après « porte claque »
    expect(r.poses[1].t).toBeGreaterThan(2.9); expect(r.poses[1].t).toBeLessThan(4.9);   // le verre, voulu à 2,9 s : décalé après la porte
    expect(r.poses[0].son).toMatch(/^bruitages\//);
    expect(r.poses[2].duree).toBe(8);
    expect(r.refus.join(" ")).not.toContain("retiré");   // une action qu'on voit n'est jamais retirée : elle se décale
    expect(r.refus.join(" ")).toContain("situation inconnue « licorne »");
    const cfg = JSON.parse(fs.readFileSync(path.join(v, "config.json"), "utf8"));
    expect(cfg.sons[0]).toEqual([0.5, "pop", 0.3]);                     // les sons de base écrits à la main restent
    // les anciens sons de la banque sont remplacés (l'ancien, à 9 s, a disparu ; le tirage peut reprendre le même fichier ailleurs,
    // ce qui faisait échouer ce test de temps en temps)
    expect(cfg.sons.some((s: any) => s[0] === 9 && s[1] === "bruitages/verre/verre-071.mp3")).toBe(false);
    expect(Object.keys(JSON.parse(fs.readFileSync(path.join(d, "donnees/comptes/c1/bruitages.json"), "utf8"))).length).toBe(3);
  });
  it("tous les sons gardés d'une situation servent, au hasard d'une chaîne à l'autre (pas toujours les premiers)", () => {
    // le propriétaire garde parfois plusieurs sons pour la même image, pour que deux chaînes n'aient pas le même son
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-bruit-"));
    const b = path.join(d, "moteur/public/bruitages"); fs.mkdirSync(b, { recursive: true });
    const ids = ["x-1", "x-2", "x-3", "x-4", "x-5", "x-6", "x-7"];
    fs.writeFileSync(path.join(b, "situations.json"), JSON.stringify([{ id: "x", fr: "un choc", type: "action", volume: 0.3, sons: ids }]));
    fs.writeFileSync(path.join(b, "catalogue.json"), JSON.stringify(ids.map((i) => ({ id: i, fichier: `bruitages/x/${i}.mp3`, duree: 0.5, situations: [["x", 0.5]] }))));
    const outils = path.join(d, "outils"); fs.mkdirSync(outils); fs.copyFileSync(path.join(KIT, "outils/bruitages.py"), path.join(outils, "bruitages.py"));
    const vus = new Set<string>();
    for (let k = 0; k < 30; k++) {
      const v = path.join(d, `donnees/comptes/c${k}/videos/v1`); fs.mkdirSync(v, { recursive: true });
      fs.writeFileSync(path.join(d, `donnees/comptes/c${k}/etat.json`), JSON.stringify({ videos: { v1: { style: "dessin" } } }));
      fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ duree: 5, sons: [] }));
      fs.writeFileSync(path.join(v, "bruitages.json"), JSON.stringify([{ situation: "x", t: 1 }]));
      const r = JSON.parse(execFileSync("python3", ["outils/bruitages.py", "--placer", v, "--compte", `c${k}`], { cwd: d, encoding: "utf8" }));
      vus.add(r.poses[0].son);
    }
    expect(vus.has("bruitages/x/x-6.mp3") || vus.has("bruitages/x/x-7.mp3")).toBe(true);
    expect(vus.size).toBeGreaterThanOrEqual(5);
  });
  it("les sons des jeux sont dans les formats, et les consignes ne demandent plus de les ajouter", () => {
    const b = lire("moteur/src/formats/base.tsx");
    expect(b).toContain("export const SONS_JEU");
    for (const f of b.match(/f: '([^']+)'/g)!.map((x) => x.slice(4, -1))) expect(fs.existsSync(path.join(KIT, "moteur/public", f)) || f.startsWith("sons/")).toBe(true);
    expect(lire("moteur/src/formats/quiz.tsx")).toContain('<SonJeu t={revele} son="juste" />');
    expect(lire("moteur/src/formats/quiz.tsx")).toContain('<SonJeu t={revele} son="tampon" />');
    expect(lire("moteur/src/formats/emojis.tsx")).toContain('<SonJeu t={revele} son="trouve" />');
    expect(lire("moteur/src/formats/preferes.tsx")).toContain('<SonJeu t={fin} son="fin" />');
    expect(lire("moteur/src/formats/sms.tsx")).toContain("son={m.de === 'moi' ? 'bulleMoi' : 'bulleLui'}");
    const c = lire("CLAUDE.md");
    expect(c).toContain("**Les sons des jeux sont dans les formats eux-mêmes**");
    expect(c).not.toContain("un bruitage `pop` ou `ping` à chaque bulle");
    expect(c).not.toContain("--choisir <catégorie>");
  });
});
