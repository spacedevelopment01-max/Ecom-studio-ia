// Clap 3.18 : les 4 défauts trouvés en fabriquant la vidéo du croissant, corrigés et contrôlés.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string, ...args: string[]) =>
  JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils')\n${code}`, ...args], { cwd: KIT, encoding: "utf8", timeout: 120000 }).trim().split("\n").pop()!);

describe("1. Un trait tout droit se voit (le « ! » n'avait que son point)", () => {
  it("les traits ne passent plus par un filtre (il effaçait un trait plat) : c'est un vrai crayon qui les trace", () => {
    // 3.34 : rejoué dans un vrai navigateur, sur les cinq papiers, debout comme couché, et avec les grands « ! » et « ? » (clap-334-dessinvie : « un trait tout droit se voit »)
    const s = lire("moteur/src/formats/dessinvie.tsx"); expect(s).not.toMatch(/<filter|feTurbulence|feDisplacementMap/);
    expect(fs.readFileSync(path.join(process.cwd(), "tests/clap-334-dessinvie.test.ts"), "utf8")).toContain("un trait tout droit se voit, debout comme couché, sur tous les papiers");
  });
});

describe("2. Jamais une page vide entre deux plans", () => {
  it("aucun voile entre deux pages, ni en arrivant ni en partant : on plonge dans le dessin, et la suivante est déjà dessinée", () => {
    // 3.34 : mesuré sur l'écran, à la première et à la dernière image de chaque page (clap-334-dessinvie : « chaque page de l'exemple est déjà dessinée »)
    const s = lire("moteur/src/formats/dessinvie.tsx");
    expect(s).not.toMatch(/voile > 0|ke \* 1\.4 - 0\.4/);
  });
  it("le contrôleur voit un écran uni de 0,2 s ou plus au milieu de la vidéo, de toute couleur", () => {
    const r = py(`import verifier as V
R = 15
normal = [14.0] * 150
vide = list(normal); vide[40:45] = [0.5, 1, 0, 2, 4]          # 0,33 s de page toute unie à 2,7 s
eclair = list(normal); eclair[60] = 0                         # une seule image : un passage, pas une page vide
debut = [0.0] * 3 + normal                                    # la première image a son propre contrôle
fin = normal + [0.0] * 6                                      # un fondu de fin
calme = [3.0] * 150                                           # un style tout en douceur : rien d'anormal pour lui
print(json.dumps([[round(t, 2) for t, d in V.ecrans_vides(x, R)] for x in (vide, eclair, debut, fin, calme)]))`);
    expect(r).toEqual([[2.67], [], [], [], []]);
  });
  it("le contrôle est branché dans le contrôle de l'image, et dit quoi corriger", () => {
    const s = lire("outils/verifier.py");
    expect(s).toMatch(/if not sombre: verifier_ecran_vide\(V, P\)/);
    expect(s).toMatch(/un passage de plan ne doit jamais montrer une page vide/);
  });
});

describe("3. Les 5 Shorts décortiqués parlent du sujet de la vidéo", () => {
  it("les titres qui ont tous les mots d'une recherche passent d'abord ; les autres seulement s'il en manque", () => {
    const L = [[
      { id: "a", titre: "Recette croissant maison facile", vues: 9000000 },
      { id: "b", titre: "La vraie histoire du croissant", vues: 120000 },
      { id: "c", titre: "Tuto croissant feuilleté", vues: 5000000 },
      { id: "d", titre: "Origine des croissants", vues: 80000 },
    ]];
    const r = py(`import decortiquer as D
L = json.loads(sys.argv[1]); H = ['histoire du croissant', 'origine du croissant']
print(json.dumps([[x['id'] for x in D.meilleurs(L, recherches=H)], [x['id'] for x in D.meilleurs(L, recherches=H, exclure=['tuto', 'recette'])],
  [x['id'] for x in D.meilleurs(L)], D.sur_le_sujet(None, H), D.sur_le_sujet('Les croissants : leur HISTOIRE', H)]))`, JSON.stringify(L));
    expect(r).toEqual([["b", "d", "a", "c"], ["b", "d"], ["a", "c", "b", "d"], true, true]);
  });
  it("l'outil marque chaque Short « sur_le_sujet », prévient pour les autres, et la recette l'apprend", () => {
    const s = lire("outils/decortiquer.py");
    expect(s).toMatch(/'sur_le_sujet': sur_le_sujet\(x\['titre'\], \[histoire, \*recherches\]\)/);
    expect(s).toMatch(/ne calque jamais un Short hors sujet/);
    expect(lire("recettes/calque.md")).toMatch(/Les 5 doivent parler de la même chose que notre vidéo/);
    expect(lire("recettes/calque.md")).toMatch(/--exclure recette/);
  });
});

describe("4. Le calque n'oblige plus à inventer une durée", () => {
  it("une durée illisible s'écrit null ; une durée absente ou fausse est refusée ; un lien /shorts/ dit le format", () => {
    const r = py(String.raw`import calque, tempfile, pathlib, copy
D = pathlib.Path(tempfile.mkdtemp())
def tf(*roles): return [{'part': i / 6, 'role': r, 'quoi': 'un moment ' + r} for i, r in enumerate(roles)]
B = {'preuve': {'url': 'https://www.youtube.com/shorts/abcdefghijk', 'titre': 'x', 'vues': 100, 'duree': None, 'format': None, 'lu': 'transcription'},
  'leur': {'accroche': {'part': 0, 'quoi': 'la pièce'}, 'retournement': {'part': 0.2, 'quoi': 'ça change'}, 'revelation': {'part': 0.5, 'quoi': 'le nom'},
           'derniere_phrase': 'une question', 'temps_forts': tf('accroche', 'verrou', 'retournement', 'revelation', 'chute')},
  'notre': {'duree': 30, 'accroche': {'t': 0, 'quoi': 'la pièce'}, 'retournement': {'t': 4, 'quoi': 'ça change'}, 'revelation': {'t': 14, 'quoi': 'le nom'},
            'changements_image': 'toutes les 1,5 s', 'silences': 'un silence', 'musique': 'monte', 'derniere_phrase': 'une question',
            'temps_forts': tf('accroche', 'verrou', 'retournement', 'revelation', 'chute')},
  'reprises': [], 'remarque': 'la nôtre va au même pas'}
def q(c): (D / 'calque.json').write_text(json.dumps(c), encoding='utf-8'); return ' '.join(p['quoi'] for p in calque.verifier(D))
sans = copy.deepcopy(B); del sans['preuve']['duree']
texte = copy.deepcopy(B); texte['preuve']['duree'] = 'une minute'
longue = copy.deepcopy(B); longue['preuve']['url'] = 'https://www.youtube.com/watch?v=abcdefghijk'
print(json.dumps([q(B), q(sans), q(texte), q(longue)]))`);
    expect(r[0]).toBe("");
    expect(r[1]).toMatch(/preuve\.duree.*jamais une durée inventée/);
    expect(r[2]).toMatch(/preuve\.duree/);
    expect(r[3]).toMatch(/preuve\.format/);
    expect(lire("recettes/calque.md")).toMatch(/`null` \(jamais une durée devinée\)/);
  });
});
