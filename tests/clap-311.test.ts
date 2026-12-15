// Clap 3.11 (fabrique-videos/kit) : le style « La découpe satisfaisante » (decoupe), d'après la vidéo de l'oignon coupé
// envoyée par le propriétaire (« oui fais en un style », décembre 2026) :
// - un objet en 3D coupé de plus en plus finement, manche après manche, qui s'effondre en cubes comptés ;
// - sans voix, sans sujet, gratuit : l'image et le son sont calculés sur l'ordinateur (outils/physique/decoupe.py) ;
// - les compteurs sont justes (même grille en Python et dans le moteur) ;
// - le nombre final de cubes ne se dit jamais avant la fin.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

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
    // le format n'est pas dans formats/index.ts : les autres vidéos n'emportent pas la 3D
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
    expect(lire("CLAUDE.md")).toContain("**La découpe satisfaisante** (`decoupe`, depuis 3.11)");
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3.11);
  });
  it("le rendu passe en 3D logicielle pour ce style", () => {
    // 3.29 : la même règle, écrite pour les guillemets simples comme doubles (clap-329-montage-controle.test.ts l'essaie pour de vrai)
    expect(lire("outils/rendu.py")).toMatch(/trois_d = bool\(re\.search\(r"""\(modules\/3d\|formats\/\((?:\w+\|)*decoupe(?:\|\w+)*\)\)\['"\]""", pt\)\)/);
  });
});

describe("2. le calcul", () => {
  it("le catalogue des objets est le même dans le moteur et dans le calcul (formes et rayons)", () => {
    const tsx = lire("moteur/src/formats/decoupe.tsx");
    const py = JSON.parse(PY("import sys, json; sys.path.insert(0, 'outils/physique'); import decoupe; print(json.dumps({k: [v['forme'], list(v['R'])] for k, v in decoupe.OBJETS.items()}))").trim()) as Record<string, [string, number[]]>;
    expect(Object.keys(py)).toHaveLength(8);
    for (const [id, [forme, R]] of Object.entries(py)) {
      const m = tsx.match(new RegExp(`\\n\\t${id}: \\{forme: '(\\w+)', R: \\[([^\\]]+)\\]`));
      expect(m, id).not.toBeNull();
      expect(m![1], id).toBe(forme);
      expect(m![2].split(",").map(Number), id).toEqual(R);
    }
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
      // un savon est une boîte : (n + 1)³ cubes, tous comptés
      for (const m of S.manches) { expect(m.cubes).toBe((m.n + 1) ** 3); expect(m.coupes).toBe(3 * m.n); expect(m.cubes).toBeLessThanOrEqual(120000); }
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
  it("des coupes bien plus fines à la dernière manche : jusqu'à 120 000 cubes environ", () => {
    const sortie = PY("import sys, numpy as np; sys.path.insert(0, 'outils/physique'); import decoupe; print(max(decoupe.suite_manches(decoupe.OBJETS['pasteque'], 6, np.random.default_rng(1))))");
    expect(Number(sortie.trim())).toBeGreaterThanOrEqual(45);
  });
  it("le nombre de cubes d'une forme ronde suit la grille du moteur (centres des cellules dans l'ellipsoïde)", () => {
    const n = Number(PY("import sys; sys.path.insert(0, 'outils/physique'); import decoupe; print(decoupe.nombre_cubes(decoupe.OBJETS['oignon'], 2))").trim());
    // 3 × 3 × 3 cellules d'un oignon de rayons 1 / 0,9 / 1 : les 8 coins sortent, il en reste 19
    expect(n).toBe(19);
  });
});

describe("3. le contrôleur", () => {
  it("refuse le nombre final de cubes dans le titre, et prend la durée du calcul", () => {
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
verifier.verifier_style('c', {'publication': {'titre': 'Une pastèque en 24 464 cubes !'}}, d, 'decoupe', P)
Q = []
verifier.verifier_style('c', {'publication': {'titre': 'Combien de cubes dans une pastèque ?'}}, d, 'decoupe', Q)
print(json.dumps([P, Q], ensure_ascii=False))`);
      const [P, Q] = JSON.parse(sortie.trim().split("\n").pop()!) as { quoi: string }[][];
      expect(P.map((p) => p.quoi).join(" | ")).toContain("le nombre final de cubes (24464)");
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
      S = decoupe.suite_manches(decoupe.OBJETS[o], k, np.random.default_rng(g), t)
      dc = decoupe.repartir(S, t)
      R.append(min(d / (3 * n) for d, n in zip(dc, S)))
print(json.dumps([decoupe.PAS_MIN, min(R)]))`);
    const [pas, mini] = JSON.parse(sortie.trim()) as number[];
    expect(pas).toBeGreaterThanOrEqual(0.08);
    expect(mini).toBeGreaterThanOrEqual(pas - 1e-6);
  });
  it("le son vient de la banque (la lame choisie par le propriétaire), jamais de l'ancien bruit calculé, et la chute des dés est le vrai son choisi par le propriétaire (« a » : des pommes de terre versées)", () => {
    const s = lire("outils/physique/decoupe.py");
    expect(s).toContain("LAME, CHOCS, DES = 'lame-tranche-1', ('bois-choc-1', 'bois-choc-2', 'bois-choc-3'), 'des-tombent-1'");
    expect(lire("moteur/public/bruitages/LICENCES.txt")).toContain("des-tombent-1.mp3 : https://freesound.org/people/dhallcomposer/sounds/656727/");
    // jamais plus des centaines de petits chocs par cube (« C'est quoi ce son dégueulasse des cubes qui tombent ») : un seul enregistrement par chute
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
