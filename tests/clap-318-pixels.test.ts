// Clap 3.18 (fabrique-videos/kit) : le style « Devine l'image en pixels » (`pixels`), d'après une vidéo envoyée par le
// propriétaire (« Je veux se style aussi », décembre 2026) : une vraie photo sur un pavé posé sur une table, coupé en carrés de plus en
// plus fins jusqu'à 16 384 pixels, la réponse à la fin ; sans voix, calculé par l'ordinateur, gratuit.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bords, CONTACT, GLISSE, moyenne, sommes, TRAVERSE } from "../fabrique-videos/kit/moteur/src/formats/pixels/table";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; CLAP_SANS_SUJET: string[]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, CLAP_SANS_SUJET, clapVaAvec};")() as Choix;
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

describe("le style « Devine l'image en pixels »", () => {
  it("est dans la liste, avec son image, sa recette, son exemple et son calcul ; il se monte sans 3D, donc sur tous les ordinateurs", () => {
    expect(CH.CLAP_STYLES.find((x) => x[0] === "pixels")?.[2]).toBe("Devine l’image en pixels");
    const img = fs.statSync(path.join(KIT, "app/images/styles/pixels.jpg")).size;
    expect(img).toBeGreaterThan(3000);
    expect(img).toBeLessThan(32000);
    expect(lire("exemples/styles/pixels.tsx")).toContain("from '../formats/pixels'");
    expect(lire("moteur/src/formats/pixels.tsx")).toContain("export const Pixels");
    // 3.34 : ni le montage ni l'aperçu ne passent en 3D logicielle, et rien dans son dessin n'en demande
    const motif = lire("outils/rendu.py").match(/trois_d = bool\(re\.search\((r""".*?"""), pt\)\)/)![1];
    expect(PY(`import re, pathlib; print(bool(re.search(${motif}, pathlib.Path('exemples/styles/pixels.tsx').read_text(encoding='utf-8'))))`).trim()).toBe("False");
    for (const f of ["formats/pixels.tsx", "formats/peintre.ts", ...fs.readdirSync(path.join(KIT, "moteur/src/formats/pixels")).map((x) => `formats/pixels/${x}`)]) expect(lire(`moteur/src/${f}`), f).not.toMatch(/from 'three'|@react-three|ThreeCanvas|modules\/3d/);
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
    expect(lire("app/plateau.js")).toMatch(/CLAP_STYLES_SANS_VOIX = \[.*'pixels', 'combat'\]/);
    expect(lire("app/serveur.mjs")).toMatch(/STYLES_SON_MELE = new Set\(\[.*'pixels', 'combat'\]\)/);
    for (const f of ["outils/comptes.py", "outils/verifier.py", "outils/ecriture.py", "outils/juge_accroches.py", "outils/relances.py"])
      expect(lire(f), f).toContain("'decoupe', 'pixels', 'combat')");
    expect(lire("app/serveur.mjs")).toContain("if (style === 'pixels') return `Cette vidéo est un « Devine l'image en pixels »");
    const c = lire("CLAUDE.md");
    expect(c).toContain("**Devine l'image en pixels** (`pixels`)");
    expect(c).toContain("**jamais une personne, un visage humain, une marque, un logo ni une œuvre protégée**");
    expect(c).toContain("**Les styles sans voix** (`echappe`, `course`, `descente`, `illusion`, `decoupe`, `pixels`, `combat`)");
    expect(lire("recettes/styles/pixels.md")).toContain("## Le début");   // 3.33 : son début est dans sa fiche
  });
  it("le calcul : chaque coup coupe UNE bande en deux, en avançant sur le bloc, de 1 à 16 384 carrés en 254 coups", () => {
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
une = all(E[i]['coupes'] == i and E[i]['coupes'] == E[i]['nx'] - 1 + E[i]['nz'] - 1 and E[i]['pixels'] == E[i]['nx'] * E[i]['nz'] for i in range(len(E)))
# une seule bande de plus à chaque coup, et dans une même passe le couteau avance (gauche -> droite, haut -> bas)
pas = all((E[i]['nx'] - E[i-1]['nx']) + (E[i]['nz'] - E[i-1]['nz']) == 1 for i in range(1, len(E)))
avance = all(E[i]['cut'] > E[i-1]['cut'] for i in range(2, len(E)) if E[i]['axe'] == E[i-1]['axe'])
temps = all(E[i]['t'] > E[i-1]['t'] and E[i]['d'] <= E[i-1]['d'] + 1e-9 for i in range(2, len(E)))
cfg = json.loads((d / 'v' / 'config.json').read_text())
pix = np.frombuffer(B, np.uint8).reshape(128, 128, 3)
print(json.dumps({'n': len(E), 'dernier': E[-1]['pixels'], 'coupes': E[-1]['coupes'], 'une': une, 'pas': pas, 'avance': avance, 'temps': temps,
  'debut': [E[i]['pixels'] for i in range(1, 9)], 'taille': len(B), 'gauche': pix[64, 10].tolist(), 'droite': pix[64, 120].tolist(),
  'revele': S['revele'], 'duree': S['duree'], 'son': (d / 'v' / 'voix_finale.wav').exists(),
  'plans': '<Pixels />' in (d / 'v' / 'plans.tsx').read_text(), 'st': cfg['sousTitres'], 'couv': cfg['couverture'],
  'couv_pixels': max(e['pixels'] for e in E if e['t'] + e.get('d', 0) * 0.65 <= cfg['couverture'])}))`);
      const o = JSON.parse(r.trim().split("\n").pop()!);
      expect(o.n).toBe(255);                     // le bloc entier + 254 coups
      expect(o.dernier).toBe(16384);
      expect(o.coupes).toBe(254);
      expect(o.une).toBe(true);
      expect(o.pas).toBe(true);                  // une seule bande coupée par coup (« ligne par ligne »)
      expect(o.avance).toBe(true);
      expect(o.temps).toBe(true);                // des coups de plus en plus serrés
      expect(o.debut).toEqual([2, 4, 6, 8, 12, 16, 20, 24]);
      expect(o.taille).toBe(128 * 128 * 3);      // la photo en 128 × 128 carrés
      expect(o.gauche).toEqual([200, 40, 40]);   // moitié gauche de la photo (recadrée au milieu) : rouge
      expect(o.droite).toEqual([40, 40, 200]);   // moitié droite : bleue
      expect(o.duree).toBe(22);
      expect(o.revele).toBeLessThan(o.duree - 2);
      expect(o.couv).toBeLessThan(o.revele - 1.5); // la couverture ne donne pas la réponse
      expect(o.couv_pixels).toBe(64);            // une soixantaine de carrés : on devine à peine
      expect(o.son).toBe(true);
      expect(o.plans).toBe(true);
      expect(o.st).toBe("aucun");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
  it("la version décalée : une chute drôle à la place de la réponse, un « boing », un saut de caméra, et rien de tout ça avant la fin", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-chute-"));
    try {
      const r = PY(`
import sys, json, pathlib, numpy as np
sys.path.insert(0, 'outils/physique')
from PIL import Image
import pixels
d = pathlib.Path(${JSON.stringify(D)})
Image.fromarray(np.full((300, 300, 3), 120, np.uint8)).save(d / 'photo.png')
pixels.calculer(d / 'v', {'image': str(d / 'photo.png'), 'reponse': 'Un chat !', 'chute': 'Un chat… qui te hurle dessus', 'graine': '3', 'duree': 'tres_courte'}, noter=False)
S = json.loads((d / 'v' / 'medias' / 'pixels.json').read_text())
P = json.loads((d / 'v' / 'physique.json').read_text())
ph = (d / 'v' / 'phrases.txt').read_text()
try:
    pixels.calculer(d / 'w', {'image': str(d / 'photo.png'), 'reponse': 'Un chat !', 'chute': 'x' * 31, 'graine': '3'}, noter=False); trop = False
except SystemExit: trop = True
print(json.dumps({'chute': S['chute'], 'phys': P['chute'], 'phrases': ph, 'trop': trop}))`);
      const o = JSON.parse(r.trim().split("\n").pop()!);
      expect(o.chute).toBe("Un chat… qui te hurle dessus");
      expect(o.phys).toBe("Un chat… qui te hurle dessus");
      expect(o.phrases).toContain("\tUn chat… qui te hurle dessus\n");
      expect(o.phrases).not.toContain("Un chat !");
      expect(o.trop).toBe(true);                 // une chute trop longue est refusée
      const py = lire("outils/physique/pixels.py");
      expect(py).toMatch(/def boing\(rng\):/);
      // (le saut de caméra se rejoue dans un vrai navigateur : clap-334-pixels.test.ts)
      expect(lire("outils/verifier.py")).toContain("{ph.get('chute') or ''}");   // la chute non plus ne s'écrit pas dans le titre
      expect(lire("recettes/styles/pixels.md")).toContain("## La version décalée");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
  it("les mèmes connus (« des mèmes gratuits il y en a de partout ») : pris sur Know Your Meme, jamais deux fois sur une chaîne, jamais en « tout public »", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-meme-"));
    try {
      const r = PY(`
import sys, json, pathlib, numpy as np
sys.path.insert(0, 'outils'); sys.path.insert(0, 'outils/physique')
from PIL import Image
import pixels, memes, comptes
d = pathlib.Path(${JSON.stringify(D)})
Image.fromarray(np.full((300, 300, 3), 120, np.uint8)).save(d / 'photo.png')
pixels.calculer(d / 'videos' / 'v1', {'image': str(d / 'photo.png'), 'reponse': 'Un chat', 'chute': 'Le chat du lundi matin', 'meme': 'grumpy-cat', 'graine': '3', 'duree': 'tres_courte'}, noter=False)
try:
    pixels.calculer(d / 'videos' / 'v2', {'image': str(d / 'photo.png'), 'reponse': 'Un chat', 'meme': 'doge', 'graine': '3'}, noter=False); sans_chute = False
except SystemExit: sans_chute = True
comptes.dossier = lambda c: d
ids = [x['id'] for x in memes.CATALOGUE]
print(json.dumps({'phys': json.loads((d / 'videos' / 'v1' / 'physique.json').read_text())['meme'], 'sans_chute': sans_chute,
  'deja': sorted(memes.chaine_deja('essai')), 'ids': ids, 'uniques': len(set(ids)) == len(ids),
  'centres': all(0 <= float(v) <= 1 for x in memes.CATALOGUE for v in x['centre'].split(','))}))`);
      const o = JSON.parse(r.trim().split("\n").pop()!);
      expect(o.phys).toBe("grumpy-cat");          // le mème est noté dans la vidéo
      expect(o.sans_chute).toBe(true);            // un mème va toujours avec la version décalée
      expect(o.deja).toEqual(["grumpy-cat"]);     // --liste le marque « déjà sorti » sur cette chaîne
      expect(o.uniques).toBe(true);
      expect(o.centres).toBe(true);
      expect(o.ids.length).toBeGreaterThanOrEqual(12);
      const m = lire("outils/memes.py");
      expect(m).toContain("PAGE = 'https://knowyourmeme.com/memes/'");
      expect(m).toContain("og:image");
      const v = lire("outils/verifier.py");
      expect(v).toContain("un mème (« {ph['meme']} ») sur une chaîne « tout public »");
      expect(v).toContain("est déjà sorti sur cette chaîne");
      expect(lire("recettes/styles/pixels.md")).toContain("**un\n  geste vulgaire seulement sur une chaîne « très décalé »**");
      expect(lire("CLAUDE.md")).toContain("un mème que tout le monde connaît (`outils/memes.py`");
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
  it("le dessin refait les mêmes coupes que le calcul, et tire la couleur de chaque bande de la photo 128 × 128", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-memes-"));
    try {
      // une photo au hasard, coupée par le vrai calcul : ses bandes, et la moyenne de chacune, d'un côté en Python, de l'autre par le dessin
      const r = JSON.parse(PY(`
import sys, json, pathlib, numpy as np
sys.path.insert(0, 'outils/physique')
from PIL import Image
import pixels
d = pathlib.Path(${JSON.stringify(D)}); rng = np.random.default_rng(3)
Image.fromarray(rng.integers(0, 256, (140, 140, 3), dtype=np.uint8)).save(d / 'photo.png')
pixels.calculer(d / 'v', {'image': str(d / 'photo.png'), 'reponse': 'Un essai', 'graine': '7', 'duree': 'tres_courte'}, noter=False)
S = json.loads((d / 'v' / 'medias' / 'pixels.json').read_text()); P = np.frombuffer((d / 'v' / 'medias' / 'pixels.bin').read_bytes(), np.uint8).reshape(128, 128, 3).astype(float)
bx, bz, M = [0, 128], [0, 128], []
for i, e in enumerate(S['etapes']):
    if i: (bx if e['axe'] == 'x' else bz).append(e['cut']); bx.sort(); bz.sort()
    if i in (0, 1, 7, 20, 60, 130, 254): M.append([i, bx[:], bz[:], [P[bz[b]:bz[b + 1], bx[a]:bx[a + 1]].mean((0, 1)).tolist() for a in (0, (len(bx) - 1) // 2, len(bx) - 2) for b in (0, len(bz) - 2)]])
print(json.dumps({'E': S['etapes'], 'M': M, 'T': [pixels.CONTACT, pixels.TRAVERSE]}))`).trim().split("\n").pop()!);
      const som = sommes(new Uint8Array(fs.readFileSync(path.join(D, "v/medias/pixels.bin")))); expect([CONTACT, TRAVERSE]).toEqual(r.T); expect(GLISSE).toBeLessThan(CONTACT - TRAVERSE);
      for (const [i, x, z, moyennes] of r.M as [number, number[], number[], number[][]][]) {
        const B = bords(r.E, i); expect([...B.x], `bandes après ${i} coups`).toEqual(x); expect([...B.z]).toEqual(z); let k = 0;
        for (const a of [0, Math.floor((x.length - 1) / 2), x.length - 2]) for (const b of [0, z.length - 2]) { for (let q = 0; q < 3; q++) expect(moyenne(som, x[a], x[a + 1], z[b], z[b + 1], q), `${i} ${a} ${b}`).toBeCloseTo(moyennes[k][q], 6); k++; }
      }
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
    expect(lire("outils/physique/pixels.py")).toMatch(/def tranche\(rng, d\):/);   // une lame qui tranche, pas un choc
    expect(lire("outils/physique/pixels.py")).not.toMatch(/def coup\(rng\)/);
  });
  it("le couteau, c'est une vraie lame qui tranche (la n° 3 choisie à l'écoute par le propriétaire), sèche, sans les aigus qui font mal", () => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-couteau-"));
    try {
      const r = PY(`
import sys, json, pathlib, wave, numpy as np
sys.path.insert(0, 'outils/physique')
from PIL import Image
import pixels
d = pathlib.Path(${JSON.stringify(D)})
Image.fromarray(np.full((300, 300, 3), 120, np.uint8)).save(d / 'photo.png')
F = pixels.lame_banque(); L = pixels.lire_lame(F)
pixels.calculer(d / 'v', {'image': str(d / 'photo.png'), 'reponse': 'Un test', 'graine': '5', 'duree': 'tres_courte'}, noter=False)
w = wave.open(str(d / 'v' / 'voix_finale.wav')); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float).reshape(-1, w.getnchannels()).mean(1)
X = np.abs(np.fft.rfft(x)) ** 2; fr = np.fft.rfftfreq(len(x), 1 / w.getframerate())
print(json.dumps({'fichier': F.name, 'lame': len(L) / 48000, 'aigus': float(X[fr > 5000].sum() / X.sum())}))`);
      const o = JSON.parse(r.trim().split("\n").pop()!);
      expect(o.fichier).toBe("lame-tranche-1.mp3");  // « la 3 c'est la meilleure » (11 décembre 2026), rangée en premier
      expect(o.lame).toBeGreaterThan(0.2);
      expect(o.aigus).toBeLessThan(0.25);             // l'ancien couteau calculé : 70 % de son énergie au-dessus de 5 kHz
      const py = lire("outils/physique/pixels.py");
      expect(py).toContain("piste.reverb(1.4, 0.14, 7000)\n    piste.g += sec.g");   // le couteau, ajouté après l'écho : sec
    } finally { fs.rmSync(D, { recursive: true, force: true }); }
  });
});
