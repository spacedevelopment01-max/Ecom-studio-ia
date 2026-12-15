// Clap 3.17 : les relances sont obligatoires et contrôlées, pour toutes les vidéos de tous les styles avec voix
// (règle du propriétaire : « la vidéo Golden State perd le spectateur vers 25 s »). outils/relances.py, recettes/ecriture.md.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const PY = (code: string) => JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);

// une vidéo inventée : des phrases toutes différentes, posées à l'instant voulu (texte[i].t, comme après le montage)
const DEBUT = String.raw`
import sys, json, tempfile, pathlib
sys.path.insert(0, 'outils'); import relances
D = pathlib.Path(tempfile.mkdtemp())
MOTS = ['renard', 'falaise', 'boussole', 'lanterne', 'marteau', 'citadelle', 'tonnerre', 'horloge', 'cerisier', 'navire',
        'grenier', 'volcan', 'serrure', 'trompette', 'glacier', 'parchemin', 'tempête', 'chandelle', 'fontaine', 'corbeau',
        'tunnel', 'miroir', 'sablier', 'comète', 'bouclier', 'grimoire', 'phare', 'orchidée', 'tambour', 'labyrinthe']
ADJ = ['rouillé', 'brûlant', 'glacial', 'minuscule', 'gigantesque', 'fissuré', 'doré', 'humide', 'bancal', 'lumineux',
       'poussiéreux', 'rugueux', 'silencieux', 'tordu', 'transparent', 'velouté', 'abîmé', 'argenté', 'bourdonnant', 'cabossé',
       'délavé', 'écaillé', 'fébrile', 'gonflé', 'hirsute', 'immobile', 'jauni', 'lisse', 'moisi', 'nacré']
def video(instants, relances_aux, duree, style='dessin', cree='2026-12-10', neuf=None):
    T = []
    for k, t in enumerate(instants):
        x = {'phrase': f'Le {MOTS[k]} est {ADJ[k]}, numéro {k}.', 'image': 'une image', 't': t}
        if k in relances_aux: x['relance'] = {'type': 'sauf_que', 'neuf': (neuf or {}).get(k, f'on découvre la piste {k} du dossier')}
        T.append(x)
    return {'style': style, 'cree': cree, 'texte': T}
def quoi(v, duree, apres=True): return [(p['gravite'], p['quoi']) for p in relances.controler(v, D, duree, apres)]
`;

describe("Les relances obligatoires", () => {
  it("une vidéo de 33 s avec une relance toutes les 8 à 11 s, dont une au milieu, passe", () => {
    expect(PY(DEBUT + `print(json.dumps(quoi(video([0, 4, 8, 12, 16, 20, 24, 28], [2, 4, 6], 33), 33)))`)).toEqual([]);
  });
  it("plus de 12 s sans relance (le trou vers 25 s) bloque la vidéo montée, et est à corriger avant la voix", () => {
    const apres = PY(DEBUT + `print(json.dumps(quoi(video([0, 4, 8, 12, 16, 20, 24, 28], [2, 3], 33), 33)))`);
    expect(apres.some(([g, q]: [string, string]) => g === "bloquant" && /sans relance, de 12 à 33 s/.test(q))).toBe(true);
    const avant = PY(DEBUT + `print(json.dumps(quoi(video([0, 4, 8, 12, 16, 20, 24, 28], [2, 3], 33), 33, apres=False)))`);
    expect(avant.length).toBeGreaterThan(0);
    expect(avant.every(([g]: [string]) => g === "a_corriger")).toBe(true);
  });
  it("au-delà de 30 s, il faut une vraie relance au milieu", () => {
    const r = PY(DEBUT + `print(json.dumps(quoi(video([0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30], [3, 9], 34), 34)))`);
    expect(r.map((x: string[]) => x[1]).join(" ")).toMatch(/au milieu/);
  });
  it("aucune relance notée dans le story-board : refusé", () => {
    const r = PY(DEBUT + `print(json.dumps(quoi(video([0, 5, 10, 15, 20], [], 25), 25)))`);
    expect(r.map((x: string[]) => x[1]).join(" ")).toMatch(/aucune relance notée/);
  });
  it("une relance qui redit ce qu'on savait déjà, ou sans « neuf », ou au même « neuf » qu'une autre : refusée", () => {
    const redit = PY(DEBUT + String.raw`
v = video([0, 4, 8, 12, 16, 20], [3], 24)
v['texte'][3]['phrase'] = v['texte'][0]['phrase']; v['texte'][4]['phrase'] = v['texte'][1]['phrase']
print(json.dumps(quoi(v, 24)))`);
    expect(redit.map((x: string[]) => x[1]).join(" ")).toMatch(/rien de neuf/);
    const vide = PY(DEBUT + `print(json.dumps(quoi(video([0, 5, 10, 15, 20], [2], 24, neuf={2: 'oui'}), 24)))`);
    expect(vide.map((x: string[]) => x[1]).join(" ")).toMatch(/dis dans « neuf »/);
    const double = PY(DEBUT + `print(json.dumps(quoi(video([0, 4, 8, 12, 16, 20, 24, 28], [2, 4, 6], 33, neuf={2: 'le tueur était policier', 4: 'le tueur était policier', 6: 'les cousins le livrent'}), 33)))`);
    expect(double.map((x: string[]) => x[1]).join(" ")).toMatch(/même « neuf »/);
  });
  it("au-delà de 90 s : une relance toutes les 15 s suffit, mais un gros rebondissement chaque minute", () => {
    const inst = Array.from({ length: 25 }, (_, k) => k * 5);
    const ok = PY(DEBUT + `print(json.dumps(quoi(video(${JSON.stringify(inst)}, [3, 6, 9, 12, 15, 18, 21, 24], 125), 125)))`);
    expect(ok.map((x: string[]) => x[1]).join(" ")).toMatch(/plus d’une minute sans gros rebondissement/);
    expect(ok.map((x: string[]) => x[1]).join(" ")).not.toMatch(/sans relance, de/);
    const gros = PY(DEBUT + String.raw`
v = video(${JSON.stringify(inst)}, [3, 6, 9, 12, 15, 18, 21, 24], 125)
for k in (6, 15, 21): v['texte'][k]['relance']['type'] = 'retournement'
print(json.dumps(quoi(v, 125)))`);
    expect(gros).toEqual([]);
  });
  it("un type inconnu est refusé ; « element » sert aux listes et aux jeux", () => {
    const r = PY(DEBUT + String.raw`
v = video([0, 4, 8, 12, 16, 20], [2, 4], 24); v['texte'][2]['relance']['type'] = 'blabla'; v['texte'][4]['relance']['type'] = 'element'
print(json.dumps(quoi(v, 24)))`);
    expect(r.map((x: string[]) => x[1]).join(" ")).toMatch(/type de relance inconnu \(blabla\)/);
    expect(r.map((x: string[]) => x[1]).join(" ")).not.toMatch(/inconnu \(element\)/);
  });
  it("les styles sans voix sont exemptés ; une vidéo d'avant la règle sans relance n'est qu'à regarder", () => {
    expect(PY(DEBUT + `print(json.dumps(quoi(video([0, 10, 20, 30], [], 40, style='course'), 40)))`)).toEqual([]);
    const vieille = PY(DEBUT + `print(json.dumps(quoi(video([0, 10, 20, 30], [], 40, cree='2026-12-01'), 40)))`);
    expect(vieille.length).toBeGreaterThan(0);
    expect(vieille.every(([g]: [string]) => g === "a_regarder")).toBe(true);
  });
  it("avant la voix, l'instant de chaque phrase est estimé à 18 caractères par seconde", () => {
    const r = PY(DEBUT + String.raw`
T = [{'phrase': 'a' * 180}, {'phrase': 'b' * 90}]
print(json.dumps(relances.instants(T, D, False)))`);
    expect(r).toEqual([[0, 10], 15]);
  });
  it("le contrôle est branché avant la voix, après le montage, et dans la relecture du juge", () => {
    expect(lire("outils/ecriture.py")).toMatch(/RL\.controler\(v, d, None, apres=False\)/);
    // 3.29 : par essayer() (un contrôle qui plante ne fait plus perdre les autres) : le même appel, et ses problèmes ajoutés aux autres
    expect(lire("outils/verifier.py")).toMatch(/P\.extend\(essayer\(P, 'les relances', relances\.controler, v, d, duree, apres=True, defaut=\[\]\) or \[\]\)/);
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/À quel moment aurais-tu décroché, et qu'est-ce qui t'aurait retenu \?/);
    expect(s).toMatch(/"decroche": \{"seconde"/);
    expect(s).toMatch(/decroche: \{seconde:/);
    expect(lire("recettes/ecriture.md")).toMatch(/Les relances : obligatoires, notées et contrôlées/);
    expect(lire("CLAUDE.md")).toMatch(/\[\{phrase, image, apercu\?, relance\?\}\]/);
  });
});
