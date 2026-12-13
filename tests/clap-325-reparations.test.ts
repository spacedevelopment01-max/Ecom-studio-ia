// Clap 3.25 (« Courriger ne veux pas dire contourner le problème ça veux dire corriger le problème ») : les causes des
// vidéos bloquées au contrôle sont réparées à la source. Avant la voix : la longueur du texte tient dans les durées du
// contrôle, l'estimation des relances suit le vrai débit de la voix et ses silences, et seul un texte compris part à la
// voix. Au rendu : un bruitage retiré de la banque est remplacé, une vidéo calculée reprend la durée de son calcul.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json, pathlib, tempfile; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!;
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("Clap 3.25 : au rendu, un bruitage retiré de la banque est remplacé par un vrai son de la même chose", () => {
  it("sans bruitages.json : remplacé par un son gardé de la même catégorie, pas déjà pris ; sans remplaçant : enlevé", () => {
    const r = JSON.parse(PY(`import rendu, bruitages
C = bruitages.catalogue(); cat = 'clochette'; gardes = [c['fichier'] for c in C if c['categorie'] == cat]
d = pathlib.Path(tempfile.mkdtemp()) / 'comptes' / 'x' / 'videos' / 'v'; d.mkdir(parents=True)
sons = [[2.0, gardes[0], 0.2], [5.0, 'bruitages/clochette/clochette-retiree.mp3', 0.3], [8.0, 'bruitages/rien-de-tel/son-001.mp3', 0.3], [9.0, 'pop']]
(d / 'config.json').write_text(json.dumps({'duree': 12, 'sons': sons, 'niveaux': {'musique': 0.4}}))
c = rendu.bruitages_justes(d, json.loads((d / 'config.json').read_text()))
b = json.loads((d / 'config.json').read_text())
ok = {x['fichier'] for x in C}
print(json.dumps({'sons': c['sons'], 'ecrit': b['sons'] == c['sons'], 'niveaux': b['niveaux'], 'tous_gardes': all(s[1] in ok for s in c['sons'] if s[1].startswith('bruitages/')), 'premier': gardes[0], 'cats': [next((x['categorie'] for x in C if x['fichier'] == s[1]), None) for s in c['sons']]}))`));
    expect(r.sons.length).toBe(3);
    expect(r.sons[0][1]).toBe(r.premier);
    expect(r.sons[1][0]).toBe(5.0);
    expect(r.sons[1][1]).not.toBe(r.premier);
    expect(r.cats.slice(0, 2)).toEqual(["clochette", "clochette"]);
    expect(r.sons[2]).toEqual([9.0, "pop"]);
    expect(r.tous_gardes).toBe(true);
    expect(r.ecrit).toBe(true);
    expect(r.niveaux).toEqual({ musique: 0.4 });
    expect(r.sons[1][2]).toBeGreaterThan(0);
  });
  it("trois coups d'un même son retiré gardent un même remplaçant", () => {
    const r = JSON.parse(PY(`import rendu
d = pathlib.Path(tempfile.mkdtemp()) / 'comptes' / 'x' / 'videos' / 'v'; d.mkdir(parents=True)
n = 'bruitages/porte-frappe/retire-1.mp3'; sons = [[1.2, n, 0.3], [1.6, n, 0.3], [1.9, n, 0.3]]
(d / 'config.json').write_text(json.dumps({'duree': 5, 'sons': sons}))
print(json.dumps([s[1] for s in rendu.bruitages_justes(d, {'duree': 5, 'sons': sons})['sons']]))`));
    expect(r.length).toBe(3);
    expect(new Set(r).size).toBe(1);
    expect(r[0]).toMatch(/^bruitages\/porte-frappe\//);
  });
  it("une vidéo dont tous les bruitages sont gardés ne change pas", () => {
    expect(PY(`import rendu, bruitages
f = bruitages.catalogue()[0]['fichier']; d = pathlib.Path(tempfile.mkdtemp())
cfg = {'duree': 10, 'sons': [[1.0, f, 0.2]]}; (d / 'config.json').write_text(json.dumps(cfg))
print(rendu.bruitages_justes(d, cfg) is cfg)`)).toBe("True");
  });
  it("le rendu les répare avant la musique et la fin ; le contrôle les refuse toujours (rien n'est baissé)", () => {
    const R = lire("outils/rendu.py");
    expect(R).toMatch(/cfg = bruitages_justes\(D, cfg\)\n\s*cfg = calcul_juste\(D, cfg\)\n\s*cfg = fin_juste\(D, cfg\)/);
    expect(lire("outils/verifier.py")).toMatch(/bruitage retiré de la banque/);
  });
});

describe("Clap 3.25 : au rendu, une vidéo calculée dure exactement ce que dure son calcul", () => {
  const essai = (style: string, duree: number) => JSON.parse(PY(`import rendu
c = pathlib.Path(tempfile.mkdtemp()) / 'comptes' / 'x'; d = c / 'videos' / 'v'; d.mkdir(parents=True)
(c / 'etat.json').write_text(json.dumps({'videos': {'v': {'style': '${style}'}}}))
(d / 'physique.json').write_text(json.dumps({'duree': 32.0}))
(d / 'config.json').write_text(json.dumps({'duree': ${duree}, 'couverture': 34.5, 'musique': None}))
r = rendu.calcul_juste(d, json.loads((d / 'config.json').read_text())); b = json.loads((d / 'config.json').read_text())
print(json.dumps([r['duree'], r['couverture'], b['duree'], b['couverture'], 'musique' in b]))`));
  it("pixels à 34,9 s pour un calcul de 32 s : 32 s, couverture ramenée dans la vidéo, config.json réécrit", () => {
    expect(essai("pixels", 34.9)).toEqual([32.0, 31.5, 32.0, 31.5, true]);
  });
  it("écart de 0,2 s ou moins, ou style non calculé : rien ne change", () => {
    expect(essai("decoupe", 32.1)).toEqual([32.1, 34.5, 32.1, 34.5, true]);
    expect(essai("dessin", 34.9)).toEqual([34.9, 34.5, 34.9, 34.5, true]);
    expect(PY(`import rendu; print(rendu.CALCULES)`)).toBe("('echappe', 'course', 'decoupe', 'pixels')");
  });
});

describe("Clap 3.25 : avant la voix, les relances sont estimées comme la voix les lira", () => {
  const video = (rythme: string | null, pause: boolean) => `import relances as R
d = pathlib.Path(tempfile.mkdtemp()) / 'comptes' / 'x' / 'videos' / 'v'; d.mkdir(parents=True)
${rythme ? `(d / 'reglages.json').write_text(json.dumps({'rythme_voix': '${rythme}'}))` : ""}
${pause ? `(d / 'pauses.json').write_text(json.dumps([{'apres': 'tu devines', 'duree': 4}]))` : ""}
T = [{'phrase': 'a' * 180 + ' tu devines ?'}, {'phrase': 'b' * 180}]
`;
  it("le débit suit la voix de la vidéo (18, 16 ou 14 caractères par seconde)", () => {
    expect(PY(video(null, false) + "print(R.debit_avant(d))")).toBe("18.0");
    expect(PY(video("pose", false) + "print(R.debit_avant(d))")).toBe("16.0");
    expect(PY(video("lent", false) + "print(R.debit_avant(d))")).toBe("14.0");
  });
  it("une voix posée et un silence de réponse décalent la phrase suivante, comme une fois la voix faite", () => {
    expect(PY(video(null, false) + "print(round(R.instants(T, d, False)[0][1], 2))")).toBe("10.72");
    expect(PY(video("lent", false) + "print(round(R.instants(T, d, False)[0][1], 2))")).toBe("13.79");
    expect(PY(video(null, true) + "print(round(R.instants(T, d, False)[0][1], 2))")).toBe("14.72");
  });
  it("avant la voix, une seconde de marge ; après le montage, la règle telle quelle (bloquant)", () => {
    expect(PY("import relances as R; print(R.MARGE)")).toBe("1.0");
    const S = lire("outils/relances.py");
    expect(S).toMatch(/M = maximum\(duree\) - \(0 if apres else MARGE\)/);
    expect(S).toMatch(/g = \('bloquant' if apres else 'a_corriger'\) if neuve else 'a_regarder'/);
  });
});

describe("Clap 3.25 : avant la voix, la longueur du texte tient dans les durées du contrôle, fin comprise", () => {
  it("la même table que le contrôle de la vidéo montée", () => {
    expect(PY("import ecriture, verifier; print(ecriture.DUREES_CONTROLE == verifier.DUREES, ecriture.FIN_ET_MARGE)")).toBe("True (1.5, 3.5)");
  });
  const essai = (n: number) => JSON.parse(PY(`import ecriture
b = pathlib.Path(tempfile.mkdtemp()) / 'x'; d = b / 'videos' / 'v'; d.mkdir(parents=True)
(b / 'etat.json').write_text(json.dumps({'videos': {'v': {'style': 'dessin', 'duree': 'courte'}}}))
t = ('Il était une fois une histoire vraie. ' * 100)[:${n}]
(d / 'texte.txt').write_text(t); (d / 'texte_joue.txt').write_text(t)
ecriture.comptes.dossier = lambda c: b
print(json.dumps([p['quoi'] for p in ecriture.controler('x', 'v') if 'caractères à lire' in p['quoi']], ensure_ascii=False))`));
  it("un texte « courte » de 700 caractères (accepté avant) est refusé : la vidéo montée dépasserait 40 s ; 640 passe", () => {
    const r = essai(700);
    expect(r.length).toBe(1);
    expect(r[0]).toMatch(/700 caractères à lire : pour 20 à 35 s, vise 360 à 630 \(au plus 657, sinon la vidéo montée dépasserait 40 s\)/);
    expect(essai(640)).toEqual([]);
  });
});

describe("Clap 3.25 : la voix part dès la première image (le silence avant le premier mot est coupé à la préparation)", () => {
  const essai = (tete: number) => JSON.parse(PY(`import subprocess, wave, numpy as np
d = pathlib.Path(tempfile.mkdtemp()); sr = 24000
son = lambda s: (8000 * np.sin(2 * np.pi * 220 * np.arange(int(s * sr)) / sr)).astype(np.int16)
calme = lambda s: np.zeros(int(s * sr), np.int16)
x = np.concatenate([calme(${tete}), son(0.8), calme(0.3), son(0.8), calme(0.2)])
w = wave.open(str(d / 'voix.wav'), 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.tobytes()); w.close()
(d / 'texte.txt').write_text('Bonjour toi')
(d / 'mots.json').write_text(json.dumps([{'w': 'Bonjour', 's': ${tete}, 'e': ${tete} + 0.8}, {'w': 'toi', 's': ${tete} + 1.1, 'e': ${tete} + 1.9}]))
subprocess.run([sys.executable, 'outils/silences.py', str(d / 'texte.txt'), str(d / 'mots.json'), str(d / 'voix.wav'), str(d), '1'], check=True, capture_output=True)
w = wave.open(str(d / 'voix_court.wav')); y = np.frombuffer(w.readframes(w.getnframes()), np.int16)
m = json.loads((d / 'minutage.json').read_text())['mots']
print(json.dumps([round(int(np.argmax(np.abs(y) > 800)) / sr, 2), m[0]['s'], round(m[1]['s'], 2), round(len(y) / sr, 2)]))`));
  it("0,5 s de silence avant le premier mot : ramené à 0,06 s, et les mots suivent", () => {
    const [depart, s0, s1, duree] = essai(0.5);
    expect(depart).toBeLessThanOrEqual(0.08);
    expect(s0).toBeLessThanOrEqual(0.08);
    expect(s1).toBeCloseTo(1.16, 1);
    expect(duree).toBeCloseTo(2.16, 1);
  });
  it("une voix qui part déjà bien ne change pas", () => {
    expect(essai(0.04)[0]).toBeLessThanOrEqual(0.06);
    expect(essai(0.04)[3]).toBeCloseTo(2.14, 1);
  });
  it("le silence de tête est traité dans silences.py, la règle du contrôle reste à 0,35 s", () => {
    expect(lire("outils/silences.py")).toMatch(/if i==0 and d>TETE\+0\.04 and j<n: cuts\.append\(\(0,d-TETE\)\)/);
    expect(lire("outils/verifier.py")).toMatch(/if t is not None and t > 0\.35:/);
  });
});

describe("Clap 3.25 : les consignes et la note le disent", () => {
  it("CLAUDE.md et la note de version", () => {
    expect(lire("CLAUDE.md")).toMatch(/un bruitage retiré de la\s+banque est remplacé par un son gardé de la même chose/);
    expect(lire("CLAUDE.md")).toMatch(/`outils\/prepare\.py` coupe le silence avant le premier mot/);
    const N = lire("vendeur/notes.txt").split("\n").find((l) => l.startsWith("3.25 —")) || "";
    expect(N).toMatch(/les causes des refus sont réglées à la source/);
    expect(N).toMatch(/seul un texte bien compris part à la voix/);
  });
});
