// Clap 3.00 (fabrique-videos/kit) : cinq styles qui font des millions de vues aux États-Unis et pas encore en France
// (« Je veux la 1 2 4 6 7, fait tout ce qui faut pour clap et tu fais une vidéo de chaque mettre dans l'accueil et tu choisis
// les voix gratuites qui vont le mieux avec », propriétaire, 8 décembre 2026) :
// - « Trouve l'intrus » (intrus), « Les objets qui parlent » (objets), « Le dessin qui prend vie » (dessinvie) et
//   « La mini-série » (miniserie), inclus dans Créateur et Pilote ;
// - « Ton corps en 3D » (corps3d), dans la nouveauté « Explications en 3D » ;
// - une vidéo de démonstration de chacun, avec une voix gratuite, sur l'accueil du site.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const THEME = path.resolve(import.meta.dirname, "../fabrique-videos/theme-shopify");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, clapVaAvec};")() as Choix;
const NOUVEAUX = ["intrus", "objets", "dessinvie", "miniserie"];
const PY = (code: string, cwd = KIT) => execFileSync("python3", ["-c", code], { cwd, encoding: "utf8" });

describe("1. les quatre styles inclus", () => {
  it("sont dans la liste des styles, avec leur image, leur recette, leur exemple et leur format", () => {
    const ids = CH.CLAP_STYLES.map((x) => x[0]);
    for (const id of NOUVEAUX) {
      expect(ids, id).toContain(id);
      expect(fs.statSync(path.join(KIT, "app/images/styles", `${id}.jpg`)).size, id).toBeGreaterThan(3000);
      expect(fs.existsSync(path.join(KIT, "recettes/styles", `${id}.md`)), id).toBe(true);
      expect(fs.existsSync(path.join(KIT, "exemples/styles", `${id}.tsx`)), id).toBe(true);
      expect(fs.existsSync(path.join(KIT, "moteur/src/formats", `${id}.tsx`)), id).toBe(true);
      expect(lire("moteur/src/formats/index.ts"), id).toContain(`export * from './${id}'`);
    }
    expect(CH.CLAP_STYLES.length).toBeGreaterThanOrEqual(28);   // 31 depuis 3.08 (tests/clap-308.test.ts)
  });
  it("chacun ne se marie qu'aux sujets qui vont avec lui, et la mini-série reste une fiction", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const id of NOUVEAUX) {
      expect(CH.CLAP_COMPAT[id]?.length, id).toBeGreaterThan(5);
      for (const s of CH.CLAP_COMPAT[id]) expect(sujets.has(s), `${id} : ${s}`).toBe(true);
    }
    expect(CH.clapVaAvec("miniserie", "humour")).toBe(true);
    expect(CH.clapVaAvec("miniserie", "science")).toBe(false);
    expect(CH.clapVaAvec("objets", "crimes")).toBe(false);
    const st = lire("recettes/styles.md");
    for (const id of NOUVEAUX) expect(st, id).toContain(`\`${id}\``);
  });
  it("les consignes de Claude les décrivent, et la mini-série n'utilise jamais le présentateur du client", () => {
    const c = lire("CLAUDE.md");
    expect(c).toContain("intrus, objets, dessinvie, miniserie");
    expect(c).toContain("**La mini-série** (`miniserie`)");
    expect(c).toMatch(/jamais avec le présentateur du client/);
    const m = lire("recettes/styles/miniserie.md");
    expect(m).toMatch(/bible/);
  });
});

describe("2. Ton corps en 3D, dans la nouveauté Explications en 3D", () => {
  it("n'est permis que si la nouveauté 3D est installée", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("const STYLES_MODULES = {'3d': ['3d', 'corps3d']");
    expect(CH.CLAP_STYLES.map((x) => x[0])).not.toContain("corps3d");
    expect(lire("modules/3d/page.js")).toContain("corps3d");
    expect(lire("modules/3d/consignes.md")).toContain("# Le style `corps3d`");
    expect(lire("moteur/src/modules/3d/index.tsx")).toContain("export * from './corps'");
    expect(fs.existsSync(path.join(KIT, "moteur/src/modules/3d/corps.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(KIT, "app/images/styles/corps3d.jpg"))).toBe(true);
    expect(lire("app/page.html")).toContain("'corps3d'");
  });
  it("le relecteur reçoit une consigne pour chacun des cinq styles", () => {
    const s = lire("app/serveur.mjs");
    for (const id of [...NOUVEAUX, "corps3d"]) expect(s, id).toContain(`if (style === '${id}') return \`Pour `);
  });
});

describe("3. le contrôleur et l'écriture", () => {
  it("le contrôleur exige le bon format, sans sous-titres ajoutés, et l'ouverture juste de « Trouve l'intrus »", () => {
    const v = lire("outils/verifier.py");
    expect(v).toContain("'intrus': '(?:GrilleIntrus|Differences)'");
    expect(v).toContain("'objets': 'PlanObjet'");
    expect(v).toContain("'dessinvie': 'PageDv'");
    expect(v).toContain("'miniserie': 'Generique'");
    expect(v).toMatch(/'intrus', 'objets', 'dessinvie', 'miniserie'\) \+ SANS_VOIX and st != 'aucun'/);
    expect(v).toContain("l'ouverture annonce {m.group(1)} manches, la vidéo en a {n}");
  });
  it("un épisode de mini-série ne doit pas dire « Abonne-toi » (sa carte « À suivre… » l'écrit), une autre série si", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-300-"));
    try {
      const essai = (style: string) => JSON.parse(PY(`
import sys, json, re
sys.path.insert(0, 'outils')
import ecriture
src = open('outils/ecriture.py', encoding='utf-8').read()
i = src.index("se = v.get('serie')"); j = src.index("for p in F[-2:]:\\n        if FIN_ANNONCEE")
import textwrap
bloc = textwrap.dedent(src[src.rindex('\\n', 0, i) + 1:j])
P = []; v = {'serie': {'partie': 1, 'total': 3}}; style = ${JSON.stringify(style)}
F = ["Et là, Mamie ferme la porte de la cave.", "Elle sourit."]
exec(bloc, {**vars(ecriture), 'v': v, 'style': style, 'F': F, 'P': P, 're': re, 'fr': True})
print(json.dumps(P))`));
      expect(essai("miniserie")).toEqual([]);
      expect(essai("dessin").map((p: { quoi: string }) => p.quoi).join()).toContain("Abonne-toi pour voir la partie 2");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
  it("après une pause, chaque mot qui suit est décalé, même si son début était placé avant le point de coupe", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-300-pause-"));
    try {
      const sortie = PY(`
import sys, json, wave, pathlib
sys.path.insert(0, 'outils')
import prepare
d = pathlib.Path(${JSON.stringify(D)})
with wave.open(str(d / 'voix_finale.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b'\\0' * 2 * 16000 * 3)
# « second » commence (1,00 s) avant la fin annoncée de « premier » (1,05 s) : la transcription s'est trompée
m = {'mots': [{'w': 'premier', 's': 0.5, 'e': 1.05}, {'w': 'second', 's': 1.0, 'e': 1.5}, {'w': 'fin', 's': 2.0, 'e': 2.4}], 'duree': 3.0}
(d / 'pauses.json').write_text(json.dumps([{'apres': 'premier', 'duree': 2}]))
prepare.pauses(d, m)
print(json.dumps(m))`);
      const m = JSON.parse(sortie.trim().split("\n").pop()!);
      expect(m.mots[0].s).toBe(0.5);
      expect(m.mots[1].s).toBe(3.0);
      expect(m.mots[2].s).toBe(4.0);
      expect(m.duree).toBe(5.0);
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
});

describe("4. les vidéos sur l'accueil du site", () => {
  const index = JSON.parse(fs.readFileSync(path.join(THEME, "templates/index.json"), "utf8").replace(/^\/\*[\s\S]*?\*\/\s*/, ""));
  const styles = index.sections.styles;
  it("quatre cartes à la suite parmi les styles (en tête jusqu'à 3.07 ; la cinquième, l'intérieur du corps, n'est plus un style depuis 3.34), chacune avec son affiche et son aperçu dans le thème", () => {
    const debut = styles.block_order.findIndex((b: string) => styles.blocks[b].settings.fichier === "v-intrus");
    const tete = styles.block_order.slice(debut, debut + 4).map((b: string) => styles.blocks[b].settings);
    expect(tete.map((s: { fichier: string }) => s.fichier)).toEqual(["v-intrus", "v-objets", "v-miniserie", "v-dessinvie"]);
    for (const s of tete) {
      expect(s.nom, s.fichier).toContain("nouveauté");
      expect(fs.existsSync(path.join(THEME, "assets", `${s.fichier}.jpg`)), s.fichier).toBe(true);
      expect(fs.existsSync(path.join(THEME, "assets", `${s.fichier}-apercu.mp4`)), s.fichier).toBe(true);
    }
    expect(styles.block_order.length).toBeGreaterThanOrEqual(31);
    expect(styles.settings.etiquette).toBe(`${CH.CLAP_STYLES.length} styles, ${styles.block_order.length} vraies vidéos`);
  });
  it("les nombres du site et des notices sont à jour", () => {
    // 28 décembre 2026 : chaque style a sa vraie vidéo ; seule celle du décryptage n'est pas sur le site (elle montre deux personnes publiques, et le site vend quelque chose)
    const v = styles.block_order.length, n = CH.CLAP_STYLES.length, montres = new Set(styles.block_order.map((b: string) => styles.blocks[b].settings.fichier.slice(2).replace('histoire-ecran', 'histoire_ecran')));
    expect(CH.CLAP_STYLES.map((x: string[]) => x[0]).filter((x: string) => !montres.has(x))).toEqual(['decryptage']); expect(v).toBe(n - 1);
    expect(fs.readFileSync(path.join(THEME, "sections/clap-styles.liquid"), "utf8")).toContain(`"default": "${n} styles, ${v} vraies vidéos"`);
    expect(fs.readFileSync(path.join(THEME, "sections/clap-offres.liquid"), "utf8")).toContain(`Les ${n} styles de vidéos`);
    expect(fs.readFileSync(path.join(THEME, "LISEZMOI.md"), "utf8")).toContain(`les ${v} vidéos complètes`);
    expect(lire("README.md")).not.toMatch(/\b2[34] styles/);
  });
  it("aucun sujet des démonstrations ne peut être repris pour un client", () => {
    const pris = JSON.stringify(JSON.parse(lire("recettes/sujets-pris.json"))).toLowerCase();
    for (const mot of ["intrus", "grille-pain", "apnée", "monarques", "mamie"]) expect(pris, mot).toContain(mot);
  });
});

describe("5. la version", () => {
  it("Clap passe en 3.00 (ou plus tard), avec sa note pour le bouton « Mettre à jour »", () => {
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3);
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.00 — .*Trouve l’intrus.*Les objets qui parlent.*Le dessin qui prend vie.*La mini-série.*Ton corps en 3D/m);
  });
});
