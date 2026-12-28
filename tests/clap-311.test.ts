// Clap 3.11 (fabrique-videos/kit) : le style « La découpe satisfaisante » (decoupe), d'après la vidéo de l'oignon coupé
// envoyée par le propriétaire (« oui fais en un style », décembre 2026) :
// - un objet coupé de plus en plus finement, manche après manche, qui s'effondre en morceaux comptés ;
// - sans voix, sans sujet, gratuit : l'image et le son sont calculés sur l'ordinateur (outils/physique/decoupe.py) ;
// - les compteurs sont justes (la vraie forme de l'objet, la même règle en Python et dans le moteur) ;
// - le nombre final de morceaux ne se dit jamais avant la fin.
// 3.34 : refaite dans une vraie cuisine (« je veux une nette amélioration Visuel dans tout pas juste un fond ») ; son dessin est dans clap-334-decoupe.test.ts.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { INTERIEURS } from "../fabrique-videos/kit/moteur/src/formats/decoupe/chairs";
import { casesDe } from "../fabrique-videos/kit/moteur/src/formats/decoupe/morceaux";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SANS_SUJET: string[]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SANS_SUJET, clapVaAvec};")() as Choix;
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

describe("1. le style est partout où vont les styles sans voix", () => {
  it("dans la liste, avec son image, sa recette, son exemple et son format", () => {
    expect(CH.CLAP_STYLES.map((x) => x[0])).toContain("decoupe");
    expect(fs.statSync(path.join(KIT, "app/images/styles/decoupe.jpg")).size).toBeGreaterThan(3000);
    expect(lire("recettes/styles/decoupe.md")).toContain("outils/physique/decoupe.py");
    expect(lire("exemples/styles/decoupe.tsx")).toContain("from '../formats/decoupe'");
    expect(lire("moteur/src/formats/decoupe.tsx")).toContain("export const Decoupe");
    // le format n'est pas dans formats/index.ts : les autres vidéos n'emportent pas son dessin
    expect(lire("moteur/src/formats/index.ts")).not.toContain("decoupe");
    // et il ne dépend d'aucune nouveauté achetée
    expect(lire("moteur/src/formats/decoupe.tsx")).not.toContain("modules/3d");
  });
  it("sans sujet et sans voix, dans la page, le serveur et les outils", () => {
    expect(CH.CLAP_SANS_SUJET).toContain("decoupe");
    expect(CH.CLAP_COMPAT.decoupe).toEqual([]);
    expect(CH.clapVaAvec("decoupe", "cuisine")).toBe(false);
    expect(lire("app/plateau.js")).toMatch(/CLAP_STYLES_SANS_VOIX = \[[^\]]*'decoupe'/);
    for (const f of ["outils/comptes.py", "outils/verifier.py", "outils/ecriture.py"]) expect(lire(f), f).toMatch(/SANS_VOIX = \([^)]*'decoupe'/);
    const s = lire("app/serveur.mjs");
    expect(s).toContain("if (style === 'decoupe') return `Cette vidéo est une DÉCOUPE SATISFAISANTE");
    expect(s).toMatch(/STYLES_SON_MELE = new Set\(\[[^\]]*'decoupe'/);
    expect(lire("recettes/styles.md")).toContain("| `decoupe` | **aucun** (pas besoin de thématique) |");
    expect(lire("CLAUDE.md")).toContain("**La découpe satisfaisante** (`decoupe`)");
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3.11);
  });
  it("3.34 : ce style se monte sans 3D, donc sur tous les ordinateurs", () => {
    const motif = lire("outils/rendu.py").match(/trois_d = bool\(re\.search\((r""".*?"""), pt\)\)/)![1];
    expect(PY(`import re, pathlib; print(bool(re.search(${motif}, pathlib.Path('exemples/styles/decoupe.tsx').read_text(encoding='utf-8'))))`).trim()).toBe("False");
    for (const f of ["formats/decoupe.tsx", ...fs.readdirSync(path.join(KIT, "moteur/src/formats/decoupe")).map((x) => `formats/decoupe/${x}`)]) expect(lire(`moteur/src/${f}`), f).not.toMatch(/from 'three'|@react-three|ThreeCanvas|modules\/3d/);
  });
});

describe("2. le calcul", () => {
  it("le catalogue des objets est le même dans le moteur et dans le calcul (mêmes noms, mêmes mesures)", () => {
    const py = JSON.parse(PY("import sys, json; sys.path.insert(0, 'outils/physique'); import decoupe; print(json.dumps({k: [float(x) for x in decoupe.forme(k)[0]] for k in decoupe.OBJETS}))").trim()) as Record<string, number[]>;
    expect(Object.keys(py).sort()).toEqual(Object.keys(INTERIEURS).sort());
    expect(Object.keys(py)).toHaveLength(14);
    for (const [id, R] of Object.entries(py)) { expect(JSON.parse(lire(`moteur/public/objets/decoupe/${id}.json`)).R, id).toEqual(R); expect(Math.min(...R), id).toBeGreaterThan(0.4); }
  });
  it("écrit une vidéo complète, des manches qui grandissent, des compteurs justes, sans dire le total d'avance", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-311-"));
    try {
      execFileSync("python3", ["outils/physique/decoupe.py", D, "--graine", "4242", "--objet", "savon", "--duree", "tres_courte"], { cwd: KIT, encoding: "utf8" });
      const S = JSON.parse(fs.readFileSync(path.join(D, "medias/decoupe.json"), "utf8"));
      const ph = JSON.parse(fs.readFileSync(path.join(D, "physique.json"), "utf8"));
      const cfg = JSON.parse(fs.readFileSync(path.join(D, "config.json"), "utf8"));
      expect(S.objet).toBe("savon");
      expect(S.manches).toHaveLength(4);
      const n = S.manches.map((m: { n: number }) => m.n);
      for (let i = 1; i < n.length; i++) expect(n[i]).toBeGreaterThan(n[i - 1]);
      // le nombre annoncé est celui des morceaux que le moteur découpe dans la vraie forme du savon, dont les coins sont ronds
      const savon = JSON.parse(lire("moteur/public/objets/decoupe/savon.json"));
      for (const m of S.manches) { expect(m.cubes).toBe(casesDe(savon, m.axes).n); expect(m.cubes).toBeGreaterThan((m.axes[0] + 1) * (m.axes[1] + 1) * (m.axes[2] + 1) * 0.8); expect(m.coupes).toBe(3 * m.n); expect(m.cubes).toBeLessThanOrEqual(120000); }
      // chaque manche laisse voir le tas, mais sans attente (« le temps entre les découpes quand les dés tombent, c'est beaucoup
      // trop ») : moins d'une demi-seconde entre la chute des derniers cubes et l'objet suivant ; plus de coupes, plus de temps
      S.manches.slice(0, -1).forEach((m: { accord: number; vague: number; duree: number }) => {
        const tas = m.duree - (m.accord + m.vague + 0.08 + S.chute);
        expect(tas).toBeGreaterThan(0.3); expect(tas).toBeLessThan(0.5);
      });
      for (let i = 1; i < S.manches.length; i++) expect(S.manches[i].dc).toBeGreaterThan(S.manches[i - 1].dc);
      // un son bien plus bas que les vidéos parlées : la vidéo finie est réglée à -22 LUFS
      expect(cfg.sonie).toBe(-22);
      expect(cfg.sousTitres).toBe("aucun");
      expect(cfg.musique).toBeNull();
      expect(cfg.duree).toBe(ph.duree);
      expect(ph.palier).toBe("tres_courte");
      expect(cfg.duree).toBeGreaterThanOrEqual(15); expect(cfg.duree).toBeLessThanOrEqual(25);
      expect(fs.readFileSync(path.join(D, "plans.tsx"), "utf8")).toContain("import {Decoupe} from '../formats/decoupe';");
      expect(fs.statSync(path.join(D, "voix_finale.wav")).size).toBeGreaterThan(100000);
      const total = String(S.manches[3].cubes);
      expect(S.accroche).not.toContain(total);
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  }, 120000);
  it("des coupes bien plus fines à la dernière manche : jusqu'à 120 000 morceaux environ", () => {
    const sortie = PY("import sys, numpy as np; sys.path.insert(0, 'outils/physique'); import decoupe; print(max(decoupe.suite_manches('pasteque', 6, np.random.default_rng(1))))");
    expect(Number(sortie.trim())).toBeGreaterThanOrEqual(45);
  });
  it("le nombre de morceaux suit la vraie forme de l'objet : un coin coupé dans le vide n'est pas compté", () => {
    const [oignon, pomme] = JSON.parse(PY("import sys, json; sys.path.insert(0, 'outils/physique'); import decoupe as d; print(json.dumps([d.nombre_morceaux(o, d.axes_de(o, 2)) for o in ('oignon', 'pomme')]))").trim());
    // 3 × 3 × 3 cases : les 8 coins d'un oignon, pointu, sont dans le vide, il en reste 19 ; une pomme, bien ronde, remplit les 27
    expect(oignon).toBe(19); expect(pomme).toBe(27);
  });
});

describe("3. le contrôleur", () => {
  it("refuse le nombre final de morceaux dans le titre, et prend la durée du calcul", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-311-"));
    try {
      const sortie = PY(`
import sys, json, pathlib
sys.path.insert(0, 'outils')
import verifier
d = pathlib.Path(${JSON.stringify(D)})
verifier.comptes.dossier = lambda c: d
(d / 'medias').mkdir(parents=True)
(d / 'physique.json').write_text(json.dumps({'format': 'decoupe', 'graine': 5, 'duree': 20.0, 'cubes': 24464, 'palier': 'tres_courte'}))
(d / 'medias' / 'decoupe.json').write_text('{}')
(d / 'config.json').write_text(json.dumps({'sousTitres': 'aucun', 'duree': 20.0}))
(d / 'plans.tsx').write_text("<Decoupe />")
P = []
verifier.verifier_style('c', {'publication': {'titre': 'Une pastèque en 24 464 morceaux !'}}, d, 'decoupe', P)
Q = []
verifier.verifier_style('c', {'publication': {'titre': 'Combien de morceaux dans une pastèque ?'}}, d, 'decoupe', Q)
print(json.dumps([P, Q], ensure_ascii=False))`);
      const [P, Q] = JSON.parse(sortie.trim().split("\n").pop()!) as { quoi: string }[][];
      expect(P.map((p) => p.quoi).join(" | ")).toContain("le nombre final de morceaux (24464)");
      expect(Q.map((p) => p.quoi).join(" | ")).not.toContain("nombre final");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
});

describe("12 décembre 2026 : le couteau fait vraiment chaque coupe comptée, avec de vrais sons", () => {
  it("chaque coupe dure au moins 0,08 s (deux à trois images) à toutes les durées et pour tous les objets", () => {
    const sortie = PY(`import sys, json, numpy as np; sys.path.insert(0, 'outils/physique'); import decoupe
R = []
for o in decoupe.OBJETS:
  for p, (t, k) in decoupe.PALIERS.items():
    for g in range(3):
      S = decoupe.suite_manches(o, k, np.random.default_rng(g), t)
      dc = decoupe.repartir(S, t)
      R.append(min(d / (3 * n) for d, n in zip(dc, S)))
print(json.dumps([decoupe.PAS_MIN, min(R)]))`);
    const [pas, mini] = JSON.parse(sortie.trim()) as number[];
    expect(pas).toBeGreaterThanOrEqual(0.08);
    expect(mini).toBeGreaterThanOrEqual(pas - 1e-6);
  }, 240000);
  it("le son vient de la banque (la lame choisie par le propriétaire), jamais de l'ancien bruit calculé, et la chute des dés est le vrai son choisi par le propriétaire (« a » : des pommes de terre versées)", () => {
    const s = lire("outils/physique/decoupe.py");
    expect(s).toContain("LAME, CHOCS, DES = 'lame-tranche-1', ('bois-choc-1', 'bois-choc-2', 'bois-choc-3'), 'des-tombent-1'");
    expect(lire("moteur/public/bruitages/LICENCES.txt")).toContain("des-tombent-1.mp3 : https://freesound.org/people/dhallcomposer/sounds/656727/");
    // jamais plus des centaines de petits chocs par morceau (« C'est quoi ce son dégueulasse des cubes qui tombent ») : un seul enregistrement par chute
    for (const cube of ["crayon-tombe", "GRAIN", "grains"]) expect(s, cube).not.toContain(cube);
    expect(s).toContain("from pixels import lire_lame, coup_de_lame");
    for (const ancien of ["def coup(", "def bois(", "def choc(", "def grain(", "rng.standard_normal"]) expect(s, ancien).not.toContain(ancien);
    const C = JSON.parse(lire("moteur/public/bruitages/catalogue.json")) as { id: string; fichier: string }[];
    for (const id of ["lame-tranche-1", "bois-choc-1", "bois-choc-2", "bois-choc-3", "des-tombent-1"]) {
      const e = C.find((x) => x.id === id);
      expect(e, id).toBeTruthy();
      expect(fs.existsSync(path.join(KIT, "moteur/public", e!.fichier)), id).toBe(true);
    }
  });
});
