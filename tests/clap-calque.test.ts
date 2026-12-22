// Clap 3.17 : avant d'écrire, Clap décortique la vidéo qui a déjà marché sur ce sujet et calque sa construction
// (recettes/calque.md, outils/calque.py), pour toutes les vidéos de tous les styles.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const PY = (code: string) => JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);

const DEBUT = String.raw`
import sys, json, tempfile, pathlib
sys.path.insert(0, 'outils'); import calque
D = pathlib.Path(tempfile.mkdtemp())
def tf(*roles): return [{'t': i * 2, 'role': r, 'quoi': 'un moment ' + r} for i, r in enumerate(roles)]
BASE = {'preuve': {'url': 'https://www.youtube.com/watch?v=abcdefghijk', 'titre': 'x', 'vues': 2000000, 'duree': 60, 'format': 'court', 'lu': 'transcription'},
  'leur': {'accroche': {'t': 0, 'quoi': 'la pièce la plus forte'}, 'retournement': {'t': 6, 'quoi': 'ce qu’on croyait change'},
           'revelation': {'t': 30, 'quoi': 'le nom'}, 'toi': {'t': 50, 'quoi': 'ça peut t’arriver'}, 'changements_image': 'toutes les 1,5 s',
           'silences': 'un silence avant le nom', 'musique': 'monte puis coupe', 'derniere_phrase': 'une question ouverte',
           'temps_forts': tf('accroche', 'verrou', 'retournement', 'revelation', 'toi', 'chute')},
  'notre': {'duree': 30, 'accroche': {'t': 0, 'quoi': 'la pièce'}, 'retournement': {'t': 3, 'quoi': 'un retournement'},
            'revelation': {'t': 15, 'quoi': 'le nom'}, 'toi': {'t': 25, 'quoi': 'et toi'}, 'changements_image': 'toutes les 1,5 s',
            'silences': 'un silence avant le nom', 'musique': 'monte puis coupe', 'derniere_phrase': 'une question ouverte',
            'temps_forts': tf('accroche', 'verrou', 'retournement', 'revelation', 'toi', 'chute')},
  'reprises': [], 'remarque': 'la nôtre va déjà au même pas'}
def ecrire(c): (D / 'calque.json').write_text(json.dumps(c), encoding='utf-8')
def quoi(): return [p['quoi'] for p in calque.verifier(D)]
`;

describe("Le calque de la vidéo qui a marché", () => {
  it("sans calque.json, il faut le faire avant d'écrire", () => {
    const r = PY(DEBUT + `print(json.dumps(quoi()))`);
    expect(r.join(" ")).toMatch(/pas de calque/);
  });
  it("un calque complet, au même pas que la vidéo à succès, passe", () => {
    expect(PY(DEBUT + `ecrire(BASE); print(json.dumps(quoi()))`)).toEqual([]);
  });
  it("une révélation plus tardive (en proportion) sans reprise est refusée ; avec la reprise, elle passe", () => {
    const r = PY(DEBUT + String.raw`
import copy
c = copy.deepcopy(BASE); c['notre']['revelation']['t'] = 24   # 80 % contre 50 %
ecrire(c); a = quoi()
c['reprises'] = [{'temps_fort': 'revelation', 'leur': 'le nom à la moitié', 'avant': 'le nom à la fin', 'apres': 'le nom avancé à 14 s'}]
ecrire(c); b = quoi()
print(json.dumps([any('révélation' in x for x in a), b]))`);
    expect(r).toEqual([true, []]);
  });
  it("leur vidéo parle au spectateur ou a un retournement, la nôtre non : à reprendre", () => {
    const r = PY(DEBUT + String.raw`
import copy
c = copy.deepcopy(BASE); del c['notre']['toi']; c['notre']['temps_forts'] = tf('accroche', 'verrou', 'obstacle', 'revelation', 'chute')
ecrire(c); print(json.dumps(quoi()))`);
    expect(r.join(" ")).toMatch(/parle au spectateur/);
    expect(r.join(" ")).toMatch(/plus prévisible/);
  });
  it("un temps jamais inventé : null est permis chez eux, pas un texte ; l'accroche est à l'image 0 chez nous", () => {
    const r = PY(DEBUT + String.raw`
import copy
c = copy.deepcopy(BASE); c['leur']['retournement']['t'] = None; c['notre']['accroche']['t'] = 2
ecrire(c); a = quoi()
c['leur']['retournement']['t'] = 'vers le début'; ecrire(c); b = quoi()
print(json.dumps([a, any('nombre de secondes' in x for x in b)]))`);
    expect(r[0].join(" ")).toMatch(/image 0/);
    expect(r[0].length).toBe(1);
    expect(r[1]).toBe(true);
  });
  it("le tableau côte à côte se lit en clair, en proportion", () => {
    const r = PY(DEBUT + `ecrire(BASE); print(json.dumps(calque.tableau(D)))`);
    expect(r).toMatch(/La révélation\n  eux  : 30,0 s \(50%\)/);
    expect(r).toMatch(/nous : 15,0 s \(50%\)/);
  });
  it("la lecture d'une vidéo dit clairement un refus, sans rien inventer", () => {
    const r = PY(String.raw`
import sys, json; sys.path.insert(0, 'outils'); import calque
def refus(url, n=0): raise OSError('hors ligne')
calque._get = refus
print(json.dumps(calque.lire('https://www.youtube.com/shorts/abcdefghijk')))`);
    expect(r.duree).toBeNull();
    expect(r.vues).toBeNull();
    expect(r.refus).toMatch(/ne s’ouvre pas/);
    const c = PY(String.raw`
import sys, json; sys.path.insert(0, 'outils'); import calque
print(json.dumps(calque.chapitres("Intro\n0:00 Le début\n1:33 La méthode\n1:02:05 La fin")))`);
    expect(c).toEqual([{ t: 0, quoi: "Le début" }, { t: 93, quoi: "La méthode" }, { t: 3725, quoi: "La fin" }]);
  });
  it("ecriture.py l'exige pour un sujet choisi par Clap (avec sa preuve), et le conseille pour un sujet imposé", () => {
    const s = lire("outils/ecriture.py");
    expect(s).toMatch(/import calque as CQ/);
    expect(s).toMatch(/CQ\.verifier\(d\)/);
    expect(s).toMatch(/not v\.get\('preuve'\).*a_regarder/);
  });
  it("les consignes le disent partout où l'on écrit", () => {
    expect(lire("recettes/calque.md")).toMatch(/jamais le contenu/);
    expect(lire("recettes/calque.md")).toMatch(/en proportion/);
    expect(lire("recettes/accroche.md")).toMatch(/recettes\/calque\.md/);
    expect(lire("recettes/ecriture.md")).toMatch(/calque la vidéo qui a déjà marché/);
    expect(lire("CLAUDE.md")).toMatch(/calque\.json/);
    expect(lire("recettes/demande.md")).toMatch(/Au même format d'abord/);
    expect(lire("recettes/dessin.md")).toMatch(/\*\*Chaque plan a un sujet net qui occupe au moins le tiers de l'écran\*\*/);
  });
});

describe("Le vrai visage du condamné (décision du propriétaire)", () => {
  it("permis pour une personne condamnée définitivement, avec une image libre, et jamais pour les autres", () => {
    const c = lire("recettes/categories.md");
    expect(c).toMatch(/Le vrai visage du condamné/);
    expect(c).toMatch(/condamnée définitivement/);
    expect(c).toMatch(/--commons/);
    expect(c).toMatch(/le visage d'une\s+victime, d'un proche, d'un témoin ou d'un mineur/);
    expect(c).toMatch(/extrait de télévision, de presse ou d'agence/);
    expect(lire("CLAUDE.md")).toMatch(/seulement le vrai visage d'une personne\s+condamnée définitivement/);
    expect(lire("app/serveur.mjs")).toMatch(/seule exception, dans une affaire criminelle/);
  });
});

describe("Le calque avec une transcription sans temps", () => {
  it("la place dans le texte (part) sert à comparer quand le temps est inconnu", () => {
    const r = PY(DEBUT + String.raw`
import copy
c = copy.deepcopy(BASE)
for k in ('retournement', 'revelation', 'toi'): c['leur'][k]['t'] = None
c['leur']['revelation']['part'] = 0.5; c['notre']['revelation']['t'] = 24
ecrire(c); a = quoi()
c['leur']['revelation']['part'] = 0.75; ecrire(c); b = quoi()
print(json.dumps([any('révélation' in x for x in a), b, calque.tableau(D)]))`);
    expect(r[0]).toBe(true);
    expect(r[1]).toEqual([]);
    expect(r[2]).toMatch(/vers 75% du texte/);
  });
});

describe("Leçons du juge au premier tour du coton-tige (5 sur 10)", () => {
  it("le rôle de chaque pièce, la menace avant la méthode, le texte relu, qui fait quoi, le silence du moment fort", () => {
    expect(lire("recettes/faits.md")).toMatch(/Le rôle exact de chaque pièce/);
    expect(lire("recettes/categories.md")).toMatch(/Montre la menace avant la méthode/);
    expect(lire("recettes/categories.md")).toMatch(/Un nom d'affaire étranger ne dit rien/);
    expect(lire("recettes/dessin.md")).toMatch(/\*\*Ils se relisent comme un inconnu\*\*/);
    expect(lire("recettes/ecriture.md")).toMatch(/Qui fait quoi, sans doute possible/);
    expect(lire("recettes/ecriture.md")).toMatch(/Le moment fort a son silence/);
    expect(lire("recettes/calque.md")).toMatch(/Ce qu'ils montrent en premier/);
  });
});
