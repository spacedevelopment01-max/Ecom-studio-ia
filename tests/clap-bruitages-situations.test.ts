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
  }, 180000);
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

describe("3.18 : tous les sons à la même force ressentie (« ils doivent pas tous être au même niveau de son à l'écoute »)", () => {
  const py = (code: string) => JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils'); import bruitages as B\n${code}`], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  it("un son faible est remonté, un son fort baissé, mesurés à l'oreille sur la partie qu'on entend", () => {
    const [plouf, corne, avionCourt, avionLong, impact] = py(`print(json.dumps([B.egal_joue('bruitages/plouf/plouf-1.mp3'), B.egal_joue('bruitages/bateau-corne/bateau-corne-4.mp3'), B.egal_joue('bruitages/avion/avion-1.mp3', 1.2), B.egal_joue('bruitages/avion/avion-1.mp3'), B.egal_joue('bruitages/impact-sourd/impact-sourd-2.mp3')]))`);
    expect(plouf).toBeGreaterThan(1.5);
    expect(corne).toBeLessThan(1);
    expect(avionCourt).toBeGreaterThan(avionLong);
    // les oies dans l'avion : un choc sourd, presque tout dans les graves, que l'oreille (et un téléphone) entend à peine ;
    // mesuré sans pondération, il était jugé fort et baissé jusqu'à disparaître (« les oies n'ont plus le son »)
    expect(impact).toBeGreaterThan(1.5);
    for (const k of [plouf, corne, avionCourt, avionLong, impact]) { expect(k).toBeGreaterThanOrEqual(0.25); expect(k).toBeLessThanOrEqual(8); }
    const s = lire("outils/bruitages.py");
    expect(s).toMatch(/def oreille\(y, sr=22050\)/);
    expect(s).toMatch(/k = 10 \*\* \(\(CIBLE - force\(y\)\) \/ 20\)/);
  });
  it("un son enregistré trop bas passe au-dessus de 1, sans jamais saturer ; le contrôleur juge le réglage du type avant ce facteur", () => {
    const [vol, crete] = py(`v = B.vol_permis('bruitages/avion/avion-1.mp3', 1.2); print(json.dumps([v, B._CRETE[('bruitages/avion/avion-1.mp3', 1.2)]]))`);
    expect(vol).toBeGreaterThan(1.5);
    expect(vol * 0.75 * crete).toBeLessThanOrEqual(0.7 + 1e-3);
    expect(lire("outils/bruitages.py")).toMatch(/round\(min\(vol_permis\(p\['son'\], du\), p\['vol'\] \* egal_joue\(p\['son'\], du\)\), 3\)/);
    expect(lire("outils/verifier.py")).toMatch(/v \/ BR\.egal_joue\(n, /);
    expect(lire("vendeur/banque_reelle.py")).toMatch(/'egal': egal\(y\)/);
    expect(lire("vendeur/banque_reelle.py")).toMatch(/BR\.force\(y, SR\)/);
    expect(C.filter((x: { egal?: number }) => typeof x.egal === "number").length).toBeGreaterThan(500);
  });
  it("un fichier qui commence par un petit silence part d'autant plus tôt : le bruit tombe pile sur l'image", () => {
    const [a, b] = py(`print(json.dumps([B.attaque('bruitages/porte-claque/porte-claque-1.mp3'), B.attaque('bruitages/verre-brise/verre-brise-2.mp3')]))`);
    expect(a).toBeGreaterThan(0.1);
    expect(a).toBeLessThanOrEqual(0.3);
    expect(b).toBeLessThan(0.05);
    const s = lire("outils/bruitages.py");
    expect(s).toMatch(/av = round\(min\(attaque\(p\['son'\]\), max\(0\.0, t0 - deb\)\), 2\)/);
    expect(s).toMatch(/if p\['type'\] != 'ambiance':/);
    expect(lire("outils/verifier.py")).toMatch(/> volume_max\(cat\) \* 1\.01:/);
  });
  it("l'hélicoptère qu'on voit est un son d'action, pas une ambiance de fond", () => {
    const h = S.find((s: { id: string }) => s.id === "helicoptere-loin");
    expect(h.type).toBe("action");
    expect(lire("vendeur/situations-source.py")).toMatch(/\['helicoptere-loin', "un hélicoptère au loin", 'a helicopter in the distance', 'action'\]/);
  });
  it("les temps des plans se lisent aussi quand la vidéo utilise les dessins de sa chaîne", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-plans-"));
    const v = path.join(d, "comptes", "c", "videos", "v"), st = path.join(d, "comptes", "c", "style");
    fs.mkdirSync(v, { recursive: true }); fs.mkdirSync(st, { recursive: true });
    fs.writeFileSync(path.join(st, "deco.tsx"), "import React from 'react';\nimport {FONT} from '../../dessins';\nexport const Ciel: React.FC = () => <div style={{fontFamily: String(FONT)}} />;\n");
    fs.writeFileSync(path.join(v, "plans.tsx"), "import React from 'react';\nimport {Ciel} from './style/deco';\nconst T = [0, 2.5, 6];\nexport const PLANS: [number, number, React.FC][] = [[T[0], T[1], Ciel], [T[1], T[2], Ciel]];\n");
    const r = execFileSync("node", [path.join(KIT, "outils/plans_temps.mjs"), v], { encoding: "utf8" });
    expect(JSON.parse(r)).toEqual([[0, 2.5], [2.5, 6]]);
  });
});
