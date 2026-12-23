import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Refonte (3.33) : les vidéos calculées (courses, balles, illusions). Avant, elles duraient de 30 à 58 secondes même quand le client
// avait choisi « 20 à 35 s » (le contrôleur les renvoyait à corriger), une course pouvait rester plus de dix secondes sans qu'il se
// passe rien, et leurs textes du bas tombaient sous la légende des applications. Ici, les vrais outils tournent sur de faux dossiers.
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-calcul-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const ecrire = (f: string, x: unknown) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === "string" ? x : JSON.stringify(x)); };
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const outil = (...a: string[]) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", a, { cwd: KIT, timeout: 110000, maxBuffer: 1e8, env: { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" } }, (e: any, so, se) => ok({ code: e ? e.code ?? 1 : 0, dit: so + se })));
const py = (code: string) => {
  const r = spawnSync("python3", ["-c", `import json, sys, pathlib\nsys.path[:0] = [${JSON.stringify(path.join(KIT, "outils/physique"))}, ${JSON.stringify(path.join(KIT, "outils"))}]\n${code}`], { cwd: KIT, encoding: "utf8", maxBuffer: 1e8, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout.trim().split("\n").pop()!);
};

describe("3.33 : une vidéo calculée dure ce que le client a choisi", () => {
  it("la durée vient de la commande, puis de la vidéo, puis de la chaîne, puis de l'objectif", () => {
    const C = path.join(D, "chaine"); fs.mkdirSync(path.join(C, "videos/v"), { recursive: true });
    const dit = (etat: any, a: any = {}) => { ecrire(path.join(C, "etat.json"), etat); return py(`import commun\nprint(json.dumps(commun.duree_voulue(${JSON.stringify(a)}, ${JSON.stringify(path.join(C, "videos/v"))})))`); };
    expect(dit({ duree_videos: "moyenne", videos: { v: { duree: "tres_courte" } } }, { duree: "courte" })).toEqual(["courte", false]);
    expect(dit({ duree_videos: "moyenne", videos: { v: { duree: "tres_courte" } } })).toEqual(["tres_courte", false]);
    expect(dit({ duree_videos: "moyenne", videos: { v: {} } })).toEqual(["moyenne", false]);
    expect(dit({ objectif_chaine: "remuneration", videos: {} })).toEqual(["moyenne", true]);
    expect(dit({ videos: {} })).toEqual(["courte", false]);
    expect(dit({ duree_videos: "min3", videos: {} })).toEqual(["moyenne", false]);   // au-delà d'une minute et quart, on se lasse
    expect(py(`import commun\nprint(json.dumps(commun.duree_voulue({}, ${JSON.stringify(path.join(D, "nulle/part/v"))})))`)).toEqual(["courte", false]);
  });
  it("être payé par TikTok : l'issue tombe assez tard pour dépasser la minute", () => {
    const C = path.join(D, "payee"); ecrire(path.join(C, "etat.json"), { objectif_chaine: "remuneration", videos: {} });
    const [min, max, palier] = py(`import commun\nprint(json.dumps(commun.bornes_issue({}, ${JSON.stringify(path.join(C, "videos/v"))})))`);
    expect(palier).toBe("moyenne"); expect(min + 3.4).toBeGreaterThanOrEqual(61); expect(max).toBeGreaterThan(min);
    // une durée demandée exprès : le palier est celui qu'elle donne vraiment
    expect(py(`import commun\nprint(json.dumps(commun.bornes_issue({'duree_min': '12', 'duree_max': '18'}, ${JSON.stringify(path.join(C, "videos/v"))})))`)).toEqual([12, 18, "tres_courte"]);
  });
});

describe("3.33 : les vrais calculs d'une course et d'une balle", () => {
  const V: Record<string, any> = {}, C = path.join(D, "comptes");
  const cas: [string, string, string[], any][] = [
    ["course", "eclair", ["--graine", "48213", "--duree", "tres_courte"], {}],
    ["course", "normale", ["--graine", "77", "--billes", "10"], { duree_videos: "moyenne", videos: { normale: { style: "course", duree: "courte" } } }],
    ["course", "autres", ["--graine", "77", "--billes", "10", "--equipes", "France,Italie,Japon,Belgique,Irlande,Autriche,Pologne,Espagne,Portugal,Roumanie"], {}],
    ["course", "payee", ["--graine", "5004"], { objectif_chaine: "remuneration", videos: {} }],
    ["echappe", "vite", ["--graine", "5202", "--regle", "accelere"], {}],
    ["echappe", "chaine", ["--graine", "91", "--regle", "naissance"], { duree_videos: "tres_courte", videos: {} }],
  ];
  beforeAll(async () => {
    await Promise.all(cas.map(async ([quoi, nom, a, etat]) => {
      const d = path.join(C, nom, "videos", nom); fs.mkdirSync(d, { recursive: true }); ecrire(path.join(C, nom, "etat.json"), etat);
      const r = await outil(path.join(KIT, `outils/physique/${quoi}.py`), d, ...a); expect(r.code, r.dit.slice(-600)).toBe(0);
      V[nom] = { p: lire(path.join(d, "physique.json")), s: lire(path.join(d, `medias/${quoi}.json`)), c: lire(path.join(d, "config.json")), m: lire(path.join(d, "minutage.json")) };
    }));
  }, 180000);
  it("chacun a la durée de son palier, écrite partout pareil", () => {
    const D0: any = { tres_courte: [12, 30], courte: [17, 40], moyenne: [40, 82] };   // les bornes du contrôleur (outils/verifier.py)
    for (const [nom, palier] of [["eclair", "tres_courte"], ["normale", "courte"], ["vite", "courte"], ["chaine", "tres_courte"]]) {
      const x = V[nom]; expect(x.p.palier, nom).toBe(palier);
      expect(x.p.duree, nom).toBeGreaterThanOrEqual(D0[palier][0] + 2); expect(x.p.duree, nom).toBeLessThanOrEqual(D0[palier][1] - 2);
      expect(x.c.duree).toBeCloseTo(x.p.duree, 1); expect(x.s.duree).toBeCloseTo(x.p.duree, 1); expect(x.m.duree).toBeCloseTo(x.p.duree, 1);
    }
  });
  it("une course : un trou est ouvert dès la première image, une bille sort tout de suite, et il se passe toujours quelque chose", () => {
    for (const nom of ["eclair", "normale"]) {
      const { s, p } = V[nom], sorties = s.elim.filter((t: any) => t !== null).sort((a: number, b: number) => a - b);
      expect(s.blocs.filter((b: any) => b.casse === 0), nom).toHaveLength(1); expect(sorties, nom).toHaveLength(s.equipes.length - 1);
      expect(p.premiere_sortie).toBeLessThanOrEqual(4.5); expect(sorties[0]).toBeCloseTo(p.premiere_sortie, 1);
      for (let i = 1; i < sorties.length; i++) expect(sorties[i] - sorties[i - 1], nom).toBeLessThanOrEqual(8.05);
    }
  });
  it("être payé par TikTok : la vidéo dépasse la minute, avec assez de billes pour ne pas traîner", () => {
    const { p, s } = V.payee; expect(p.palier).toBe("moyenne"); expect(p.duree).toBeGreaterThanOrEqual(61); expect(p.duree).toBeLessThanOrEqual(80);
    expect(s.equipes.length).toBeGreaterThanOrEqual(14); expect(p.premiere_sortie).toBeLessThanOrEqual(4.5);
    expect(p.calcul_s, "le calcul se compte en secondes, plus en minutes").toBeLessThan(60);
  });
  it("Clap ne choisit jamais qui gagne : la même graine donne la même course, quels que soient les pays", () => {
    const a = V.normale.s, b = V.autres.s;
    expect(b.vainqueur).toBe(a.vainqueur); expect(b.tv).toBe(a.tv); expect(b.elim).toEqual(a.elim);
    expect(V.autres.p.essai).toBe(V.normale.p.essai);
    // la règle qui choisit une partie ne reçoit ni les pays ni le gagnant : seulement des moments
    expect(py(`import course, json\nx = {'elim': [1.2, 5.0, 9.0, None], 'tv': 20.0}\nprint(json.dumps([course.defaut(x, 17, 31), course.defaut({**x, 'elim': [None, 1.2, 9.0, 5.0]}, 17, 31), course.defaut({**x, 'tv': 40.0}, 17, 31)[0]]))`)).toEqual([[0, 0, 0], [0, 0, 0], 9]);
  });
  it("« elle accélère » : la vitesse affichée ne baisse jamais", () => {
    const v: number[] = V.vite.s.vitesses; expect(v.length).toBeGreaterThan(20);
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThanOrEqual(v[i - 1]);
    expect(v[v.length - 1]).toBeGreaterThan(v[0] * 1.2);
  });
  // mesuré : « naissance » n'a aucune partie de 42 à 70 s pour 6 graines sur 24 ; la vidéo faisait alors 32 s au lieu de 40 à 80
  it("aucune partie de la durée voulue avec la règle tirée au sort : Clap en prend une autre ; une règle demandée ne change jamais", () => {
    const r = py(`import echappe as E
vus = []
def joue(fins):
    def chercher(g, regle, a, b, essais=40): vus.append(regle); f = fins.get(regle); return None if f is None else (0, {}, None, f, 'evadee')
    E.chercher = chercher; vus.clear()
dit = lambda x: [x[0], x[1] and x[1][3], list(vus)]
S = {}
joue({'naissance': 50, 'grossit': 50}); S['dedans'] = dit(E.partie(7, 'naissance', False, 42, 70))
joue({'naissance': 28.7, 'grossit': 60, 'accelere': 60, 'couches': 60}); S['autre'] = [dit(E.partie(g, 'naissance', False, 42, 70)) for g in range(6)][-1]
joue({'naissance': 28.7, 'grossit': 60}); S['imposee'] = dit(E.partie(7, 'naissance', True, 42, 70))
joue({'naissance': 28.7, 'grossit': 39, 'accelere': 20}); S['aucune'] = dit(E.partie(7, 'naissance', False, 42, 70))
joue({}); S['rien'] = dit(E.partie(7, 'couches', False, 42, 70))
print(json.dumps(S))`);
    expect(r.dedans).toEqual(["naissance", 50, ["naissance"]]); expect(r.imposee).toEqual(["naissance", 28.7, ["naissance"]]);
    expect(r.autre[1]).toBe(60); expect(r.autre[0]).not.toBe("naissance");
    expect(r.aucune.slice(0, 2)).toEqual(["grossit", 39]); expect(r.aucune[2].filter((x: string) => x === "naissance")).toHaveLength(1);   // la plus proche, et jamais deux fois la même règle
    expect(r.rien.slice(0, 2)).toEqual(["couches", null]); expect(new Set(r.rien[2]).size).toBe(r.rien[2].length);
  });
  it("une règle inconnue est refusée avec les règles possibles, jamais remplacée en silence", async () => {
    const d = path.join(D, "refus"); fs.mkdirSync(d, { recursive: true });
    const r = await outil(path.join(KIT, "outils/physique/echappe.py"), d, "--regle", "tourbillon", "--graine", "3");
    expect(r.code).not.toBe(0); expect(r.dit).toContain("tourbillon"); expect(r.dit).toMatch(/accelere/); expect(r.dit).not.toContain("Traceback");
  });
});

describe("3.33 : le contrôleur juge une vidéo calculée sur sa vraie durée", () => {
  /** outils/verifier.py joué sur une fausse vidéo : seul ce qui touche à la durée est gardé */
  const juge = (style: string, duree: number, etat: any, physique?: any) => {
    const d = fs.mkdtempSync(path.join(D, "v-")), v = path.join(d, "videos/v"); fs.mkdirSync(v, { recursive: true });
    ecrire(path.join(d, "etat.json"), { videos: { v: { style, cree: "2026-12-20", ...etat } } }); if (physique) ecrire(path.join(v, "physique.json"), physique);
    ecrire(path.join(v, "config.json"), { duree }); ecrire(path.join(v, "plans.tsx"), ""); fs.writeFileSync(path.join(v, "video.mp4"), "x");
    return py(`
import verifier
class Fin(Exception): pass
P = []
verifier.duree_video = lambda *a: ${duree}
for n in ('duree', 'infos', 'mesurer'):
    if hasattr(verifier, n) and callable(getattr(verifier, n)): setattr(verifier, n, lambda *a, **k: ${duree})
src = pathlib.Path(verifier.__file__).read_text(encoding='utf-8')
a = src.index("    voulu = v.get('duree') or e.get('duree_videos')\\n"); b = src.index("    if duree > 310:", a)
import textwrap
espace = dict(vars(verifier)); espace.update({'v': ${JSON.stringify({ style, cree: "2026-12-20", ...etat })}, 'e': {}, 'style': ${JSON.stringify(style)}, 'd': pathlib.Path(${JSON.stringify(v)}), 'duree': float(${duree}), 'P': P})
exec(textwrap.dedent(src[a:b]), espace)
print(json.dumps([p['quoi'] for p in P], ensure_ascii=False))`);
  };
  it("une illusion de 45 secondes passe, une de 9 secondes ou de plus d'une minute non", () => {
    expect(juge("illusion", 45, { duree: "tres_courte" })).toEqual([]);
    expect(juge("illusion", 9, {})[0]).toContain("5 à 7 phrases"); expect(juge("illusion", 70, {})[0]).toContain("entre 25 et 50 s");
  });
  it("une course est jugée sur le palier de son calcul, une ancienne sur la durée choisie", () => {
    expect(juge("course", 48, { duree: "courte" }, { palier: "moyenne" })).toEqual([]);
    expect(juge("course", 48, { duree: "courte" }, { palier: "courte" })).toHaveLength(1);
    expect(juge("echappe", 48, { duree: "courte" }, {})).toHaveLength(1);
    expect(juge("echappe", 24, { duree: "courte" }, {})).toEqual([]);
  });
});
