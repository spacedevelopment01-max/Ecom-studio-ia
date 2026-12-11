// Clap 3.18 (fabrique-videos/kit) : le style « Devine l'image en pixels » (`pixels`), d'après une vidéo envoyée par le
// propriétaire (« Je veux se style aussi », décembre 2026) : une vraie photo sur un bloc en 3D, coupé en carrés de plus en
// plus fins jusqu'à 16 384 pixels, la réponse à la fin ; sans voix, calculé par l'ordinateur, gratuit.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; CLAP_SANS_SUJET: string[]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, CLAP_SANS_SUJET, clapVaAvec};")() as Choix;
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

describe("le style « Devine l'image en pixels »", () => {
  it("est dans la liste, avec son image, sa recette, son exemple, son calcul et son format 3D", () => {
    expect(CH.CLAP_STYLES.find((x) => x[0] === "pixels")?.[2]).toBe("Devine l’image en pixels");
    const img = fs.statSync(path.join(KIT, "app/images/styles/pixels.jpg")).size;
    expect(img).toBeGreaterThan(3000);
    expect(img).toBeLessThan(32000);
    expect(lire("exemples/styles/pixels.tsx")).toContain("from '../formats/pixels'");
    expect(lire("moteur/src/formats/pixels.tsx")).toContain("export const Pixels");
    expect(lire("outils/rendu.py")).toContain("\"formats/pixels'\" in pt");   // rendu 3D
    expect(fs.existsSync(path.join(KIT, "outils/physique/pixels.py"))).toBe(true);
  });
  it("va avec des sujets qu'une photo montre, jamais avec une affaire ou une histoire racontée", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const s of CH.CLAP_COMPAT.pixels) expect(sujets.has(s), s).toBe(true);
    expect(CH.clapVaAvec("pixels", "animaux")).toBe(true);
    expect(CH.clapVaAvec("pixels", "crimes")).toBe(false);
    expect(CH.clapVaAvec("pixels", "vies")).toBe(false);   // jamais une personne
    expect((lire("recettes/styles.md").match(/^\| `pixels` \|/gm) || []).length).toBe(2);
  });
  it("est sans voix partout (page, serveur, outils, consignes)", () => {
    expect(lire("app/plateau.js")).toMatch(/CLAP_STYLES_SANS_VOIX = \[.*'pixels'\]/);
    expect(lire("app/serveur.mjs")).toMatch(/STYLES_SON_MELE = new Set\(\[.*'pixels'\]\)/);
    for (const f of ["outils/comptes.py", "outils/verifier.py", "outils/ecriture.py", "outils/juge_accroches.py", "outils/relances.py"])
      expect(lire(f), f).toContain("'decoupe', 'pixels')");
    expect(lire("app/serveur.mjs")).toContain("if (style === 'pixels') return `Cette vidéo est un « Devine l'image en pixels »");
    const c = lire("CLAUDE.md");
    expect(c).toContain("**Devine l'image en pixels** (`pixels`, depuis 3.18)");
    expect(c).toContain("**jamais une personne, un visage humain, une marque,\nun logo ni une œuvre protégée**");
    expect(c).toContain("**Les styles sans voix** (`echappe`, `course`, `illusion`, `decoupe`, `pixels`)");
    expect(lire("recettes/accroche.md")).toContain("**🧩 Devine l'image en pixels (`pixels`).**");
  });
  it("le calcul : de 1 à 16 384 carrés, compteurs justes, couleurs moyennes exactes, son, plans.tsx", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-"));
    try {
      const r = PY(`
import sys, json, pathlib, numpy as np
sys.path.insert(0, 'outils/physique')
from PIL import Image
import pixels
d = pathlib.Path(${JSON.stringify(D)})
a = np.zeros((600, 800, 3), np.uint8); a[:, :400] = (200, 40, 40); a[:, 400:] = (40, 40, 200)
Image.fromarray(a).save(d / 'photo.png')
pixels.calculer(d / 'v', {'image': str(d / 'photo.png'), 'reponse': 'Un test !', 'graine': '7', 'duree': 'tres_courte'}, noter=False)
S = json.loads((d / 'v' / 'medias' / 'pixels.json').read_text())
B = (d / 'v' / 'medias' / 'pixels.bin').read_bytes()
E = S['etapes']
ok_compte = all(e['pixels'] == e['nx'] * e['nz'] and e['coupes'] == e['nx'] - 1 + e['nz'] - 1 for e in E)
croit = all(E[i]['pixels'] > E[i - 1]['pixels'] and E[i]['t'] > E[i - 1]['t'] for i in range(1, len(E)))
taille = sum(e['nx'] * e['nz'] * 3 for e in E) == len(B)
e1 = E[1]; c = B[e1['o']:e1['o'] + e1['nx'] * e1['nz'] * 3]
cfg = json.loads((d / 'v' / 'config.json').read_text())
print(json.dumps({'n': len(E), 'premier': E[0]['pixels'], 'dernier': E[-1]['pixels'], 'coupes': E[-1]['coupes'], 'compte': ok_compte, 'croit': croit,
  'taille': taille, 'e1': [e1['nx'], e1['nz']], 'gauche': list(c[:3]), 'droite': list(c[3:6]), 'revele': S['revele'], 'duree': S['duree'],
  'son': (d / 'v' / 'voix_finale.wav').exists(), 'plans': '<Pixels />' in (d / 'v' / 'plans.tsx').read_text(), 'st': cfg['sousTitres'], 'couv': cfg['couverture']}))`);
      const o = JSON.parse(r.trim().split("\n").pop()!);
      expect(o.n).toBe(25);                       // 24 coups de couteau + le bloc entier
      expect(o.premier).toBe(1);
      expect(o.dernier).toBe(16384);
      expect(o.coupes).toBe(254);
      expect(o.compte).toBe(true);
      expect(o.croit).toBe(true);
      expect(o.taille).toBe(true);
      expect(o.e1).toEqual([2, 1]);              // le premier coup coupe le bloc en deux
      expect(o.gauche).toEqual([200, 40, 40]);   // moitié gauche de la photo (recadrée au milieu) : rouge
      expect(o.droite).toEqual([40, 40, 200]);   // moitié droite : bleue
      expect(o.revele).toBeLessThan(o.duree - 2);
      expect(o.couv).toBeLessThan(o.revele - 1.5); // la couverture ne donne pas la réponse
      expect(o.son).toBe(true);
      expect(o.plans).toBe(true);
      expect(o.st).toBe("aucun");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
});
