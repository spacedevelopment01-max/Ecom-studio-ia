// Clap 3.17 : leçons du juge au deuxième tour du coton-tige (5 sur 10), mises dans Clap pour toutes les vidéos.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { grouperMots } from "../fabrique-videos/kit/moteur/src/groupes";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const mots = (s: string) => s.split(" ").map((w, i) => ({ w, s: i * 0.25, e: i * 0.25 + 0.2 }));
const textes = (G: { w: string }[][]) => G.map((g) => g.map((m) => m.w).join(" "));

describe("Les sous-titres se coupent au sens", () => {
  it("le bout de phrase qui finit sur une virgule rejoint le groupe d'avant (« sont et » n'existe plus)", () => {
    const G = textes(grouperMots(mots("Des cousins à lui y sont, et leur arbre mène à un seul homme."), "bas", 3));
    expect(G).not.toContain("sont, et");
    expect(G.some((t) => t.endsWith("sont,"))).toBe(true);
    expect(G.every((t) => t.split(" ").length >= 2)).toBe(true);
  });
  it("« si : » reste avec ce qui le précède, jamais collé à « il est »", () => {
    const G = textes(grouperMots(mots("Le mouchoir de sa poubelle, si: il est arrêté."), "bas", 3));
    expect(G.some((t) => /^si: il/.test(t))).toBe(false);
  });
  it("au centre, la règle tient aussi", () => {
    const G = textes(grouperMots(mots("Il ouvre la porte du grenier, et là, tout bascule."), "centre", 7));
    expect(G.every((t) => !/^(et|là,)/.test(t) || t.split(" ").length >= 3)).toBe(true);
  });
});

describe("La dernière image reste 1,5 s après le dernier mot", () => {
  const essai = (fin: number, duree: number) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-fin-"));
    fs.writeFileSync(path.join(d, "minutage.json"), JSON.stringify({ duree, mots: [{ w: "ligne ?", s: fin - 0.3, e: fin }] }));
    const code = `import sys, json, pathlib; sys.path.insert(0, 'outils'); import verifier
P = []; verifier.verifier_fin({'style': 'dessin'}, pathlib.Path(${JSON.stringify(d)}), 'dessin', ${duree}, P); print(json.dumps(P))`;
    return JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  };
  it("0,7 s après la question finale : à corriger", () => {
    expect(essai(31.0, 31.7)[0].quoi).toMatch(/au moins 1,5 s après le dernier mot/);
  });
  it("1,8 s : passe", () => {
    expect(essai(31.0, 32.8)).toEqual([]);
  });
});

describe("Les recettes le disent", () => {
  it("le verrou promet sans raconter, l'image 0 fait peur, rien ne se chevauche", () => {
    expect(lire("recettes/accroche.md")).toMatch(/Le verrou promet, il ne raconte pas/);
    expect(lire("recettes/categories.md")).toMatch(/est promise dès l'accroche, sans être dite/);
    expect(lire("recettes/dessin.md")).toMatch(/\*\*Rien ne se chevauche\*\*/);
    expect(lire("app/serveur.mjs")).toMatch(/titre et sous-titre qui disent les mêmes mots/);
  });
});

describe("Raconter comme une vraie personne, jamais une dictée (règle du propriétaire)", () => {
  const essai = (texte: string, cree = "2026-12-10", style = "dessin", apres = "False") => {
    const code = `import sys, json; sys.path.insert(0, 'outils'); import ecriture as E
print(json.dumps(E.raconte(E.phrases(${JSON.stringify(texte)}), {'cree': '${cree}'}, '${style}', ${apres})))`;
    return JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  };
  const DICTEE = "Le navire quitte le port en mars. Le capitaine connaît bien la route. Le temps reste calme pendant dix jours. Une tempête arrive au large des côtes. Le mât principal se brise pendant la nuit. Le navire dérive pendant trois semaines.";
  const RACONTE = "Dix jours de calme plat. Et là, la tempête. Le mât casse en pleine nuit. Tu imagines la scène ? Trois semaines à dériver. Trois. Sauf que personne ne sait encore où ils vont finir.";
  it("un récit en dictée est à corriger avant la voix", () => {
    const r = essai(DICTEE);
    expect(r.map((p: any) => p.quoi).join(" ")).toMatch(/on dirait une dictée/);
    expect(r.map((p: any) => p.quoi).join(" ")).toMatch(/même longueur/);
    expect(r.every((p: any) => p.gravite === "a_corriger")).toBe(true);
  });
  it("le même récit raconté comme à un ami passe", () => {
    expect(essai(RACONTE)).toEqual([]);
  });
  it("après la voix, ou pour une vidéo d'avant la règle, ce n'est qu'à regarder ; un jeu ou une liste n'est pas concerné", () => {
    expect(essai(DICTEE, "2026-12-10", "dessin", "True").every((p: any) => p.gravite === "a_regarder")).toBe(true);
    expect(essai(DICTEE, "2026-12-01").every((p: any) => p.gravite === "a_regarder")).toBe(true);
    expect(essai(DICTEE, "2026-12-10", "quiz")).toEqual([]);
  });
  it("les consignes le disent", () => {
    expect(lire("recettes/ecriture.md")).toMatch(/Raconter comme une vraie personne/);
    expect(lire("CLAUDE.md")).toMatch(/Raconter comme une vraie personne, jamais une dictée/);
    expect(lire("app/serveur.mjs")).toMatch(/sonne comme une dictée/);
  });
});

describe("Un bruitage tombe sur les mots exacts", () => {
  it("« Et là » ne tombe plus sur le premier « et la » du texte ; un mot un peu différent se retrouve encore", () => {
    const code = `import sys, json; sys.path.insert(0, 'outils'); import bruitages as B
m = [{'w': 'Treize', 's': 0, 'e': .5}, {'w': 'et', 's': .9, 'e': 1}, {'w': 'la', 's': 1, 'e': 1.1}, {'w': 'piste', 's': 1.1, 'e': 1.3}, {'w': 'Et', 's': 10.5, 'e': 10.7}, {'w': 'là,', 's': 10.7, 'e': 10.9}]
print(json.dumps([B.moment({'sur': 'Et là'}, m), B.moment({'sur': 'la pistes'}, m)]))`;
    expect(JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!)).toEqual([10.5, 1]);
  });
});

describe("Leçons du troisième tour (6 sur 10)", () => {
  it("les recettes le disent", () => {
    expect(lire("recettes/dessin.md")).toMatch(/\*\*Ils ajoutent, ils ne répètent pas\*\*/);
    expect(lire("recettes/dessin.md")).toMatch(/La\s+couverture ne donne jamais la fin/);
    expect(lire("recettes/faits.md")).toMatch(/Le fait le plus fort, tel qu'il est/);
    expect(lire("recettes/ecriture.md")).toMatch(/Ne saute jamais l'étape que le début promet/);
    expect(lire("recettes/categories.md")).toMatch(/toujours quelque part/);
  });
});

describe("Clair d'abord : l'épreuve du spectateur qui ne connaît pas l'histoire", () => {
  const TEXTE = "Un tueur en série terrorise la Californie dans les années 1970. Pendant quarante ans, la police ne sait pas qui c'est. Son ADN ne correspond à personne. Alors les enquêteurs l'envoient sur un site de généalogie. Ils y trouvent des cousins éloignés et remontent jusqu'à un seul homme : Joseph DeAngelo. Un ancien policier. Il est arrêté en 2018.";
  const evaluer = (rapport: unknown) => {
    const code = `import sys, json; sys.path.insert(0, 'outils'); import juge_clarte as J
pts, P = J.evaluer(json.loads(sys.argv[1]), sys.argv[2]); print(json.dumps(P, ensure_ascii=False))`;
    return JSON.parse(execFileSync("python3", ["-c", code, JSON.stringify(rapport), TEXTE], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  };
  const point = (phrase: string, clair = true) => ({ compris: "…", phrase, clair, manque: "" });
  const BON = {
    points: {
      qui: point("Un tueur en série terrorise la Californie"), quoi: point("Un tueur en série terrorise la Californie dans les années 1970"),
      ou_quand: point("la Californie dans les années 1970"), probleme: point("Pendant quarante ans, la police ne sait pas qui c'est"),
      comment: point("Alors les enquêteurs l'envoient sur un site de généalogie"), fin: point("Il est arrêté en 2018"),
    },
    recit: "…", sauts: [], flous: [],
  };
  it("un texte où tout est dit, phrase à l'appui, passe", () => {
    expect(evaluer(BON)).toEqual([]);
  });
  it("une phrase citée qui n'est pas dans le texte (le juge l'a sue d'ailleurs) : le point manque", () => {
    const r = evaluer({ ...BON, points: { ...BON.points, comment: point("Les enquêteurs ont utilisé un mouchoir trouvé dans sa poubelle") } });
    expect(r.join(" ")).toMatch(/aucune phrase du texte ne le dit/);
  });
  it("une citation en deux morceaux (« … […] … ») compte si chaque morceau est dans le texte", () => {
    expect(evaluer({ ...BON, points: { ...BON.points, comment: point("Son ADN ne correspond à personne. […] les enquêteurs l'envoient sur un site de généalogie") } })).toEqual([]);
    expect(evaluer({ ...BON, points: { ...BON.points, comment: point("Son ADN ne correspond à personne. […] un mouchoir dans sa poubelle") } }).length).toBe(1);
  });
  it("un point flou, une étape sautée, un « il » sans personne : à corriger", () => {
    const r = evaluer({ ...BON, points: { ...BON.points, fin: point("Il est arrêté en 2018", false) }, sauts: ["on passe des cousins à l'arrestation sans savoir comment"], flous: ["« son ADN » : de qui ?"] });
    expect(r.length).toBe(3);
    expect(r.join(" ")).toMatch(/flou.*étape sautée.*pas compris/s);
  });
  it("« où et quand » peut être sans objet, pas les autres points", () => {
    expect(evaluer({ ...BON, points: { ...BON.points, ou_quand: { sans_objet: true } } })).toEqual([]);
    expect(evaluer({ ...BON, points: { ...BON.points, fin: { sans_objet: true } } }).length).toBe(1);
  });
  it("ecriture.py refuse une histoire racontée sans épreuve, et accepte celle qui l'a passée sur ce texte-là", () => {
    const code = `import sys, json, pathlib, tempfile; sys.path.insert(0, 'outils'); import juge_clarte as J
d = pathlib.Path(tempfile.mkdtemp()); t = sys.argv[1]; v = {'style': 'dessin', 'cree': '2026-12-10T10:00:00'}
r = [J.jugement_valable(d, t)[1] is not None]
(d / 'clarte.json').write_text(json.dumps({'signature': J.signature(t), 'ok': True, 'problemes': []}))
r += [J.jugement_valable(d, t)[1] is None, J.jugement_valable(d, t + ' Un mot de plus.')[1] is not None,
      J.exigee(v, 'dessin'), J.exigee(v, 'quiz'), J.exigee({'cree': '2026-12-01'}, 'dessin')]
print(json.dumps(r))`;
    expect(JSON.parse(execFileSync("python3", ["-c", code, TEXTE], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!)).toEqual([true, true, true, true, false, false]);
    expect(lire("outils/ecriture.py")).toMatch(/JC\.jugement_valable\(d, t\)/);
  });
  const py = (code: string, ...args: string[]) =>
    JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils'); import juge_clarte as J\n${code}`, ...args], { cwd: KIT, encoding: "utf8" }).trim().split("\n").pop()!);
  it("3.18 : seuls les sauts et les mots flous graves bloquent, les détails deviennent des conseils", () => {
    const r = py(`j = json.loads(sys.argv[1]); pts, P = J.evaluer(j, sys.argv[2]); print(json.dumps([P, J.details(j)], ensure_ascii=False))`,
      JSON.stringify({ ...BON, sauts: [{ texte: "on passe des cousins à l'arrestation", grave: true }, { texte: "on aimerait savoir quel site", grave: false }], flous: [{ texte: "« généalogie » : un peu savant", grave: false }] }), TEXTE);
    expect(r[0].length).toBe(1);
    expect(r[0][0]).toMatch(/étape sautée : on passe des cousins/);
    expect(r[1].length).toBe(2);
    expect(r[1].join(" ")).toMatch(/quel site.*savant/s);
  });
  it("3.18 : une vidéo qui explique (le pourquoi, les objets) est jugée sur sa question, sa réponse et ses étapes", () => {
    const r = py(`print(json.dumps([[k for k, _ in J.points_du(s)] for s in ('lepourquoi', 'objets', 'dessin')]))`);
    expect(r[0]).toEqual(["sujet", "question", "reponse", "etapes", "fin"]);
    expect(r[1]).toEqual(r[0]);
    expect(r[2]).toEqual(["qui", "quoi", "ou_quand", "probleme", "comment", "fin"]);
    expect(py(`print(json.dumps('« reponse »' in J.consigne('a. b.', 'lepourquoi', 'x') and '« ou_quand »' not in J.consigne('a. b.', 'lepourquoi', 'x')))`)).toBe(true);
  });
  it("3.25 : seul un texte compris part à la voix ; à la 3e épreuve on simplifie, à la 5e la vidéo s'arrête avant la voix", () => {
    const MAUVAIS = JSON.stringify({ ...BON, sauts: ["on passe des cousins à l'arrestation"] });
    const r = py(`j = json.loads(sys.argv[1]); print(json.dumps([J.bilan(j, sys.argv[2], 'dessin', n) for n in (1, 3, 4, 5, 6)], ensure_ascii=False))`, MAUVAIS, TEXTE);
    expect(r.map((b: { ok: boolean }) => b.ok)).toEqual([false, false, false, false, false]);
    expect(r.map((b: { arret?: boolean }) => !!b.arret)).toEqual([false, false, false, true, true]);
    expect(r[2].problemes[0]).toMatch(/étape sautée/);
    expect(r[2].reste).toEqual([]);
    expect(py(`print(json.dumps([J.LIMITE, J.ARRET, 'SIMPLIFIE' in J.SIMPLIFIER]))`)).toEqual([3, 5, true]);
    const bon = py(`j = json.loads(sys.argv[1]); b = J.bilan(j, sys.argv[2], 'dessin', 5); print(json.dumps([b['ok'], 'arret' in b]))`, JSON.stringify(BON), TEXTE);
    expect(bon).toEqual([true, false]);
    expect(lire("outils/ecriture.py")).toMatch(/if jc\.get\('arret'\): P\.append\(\{'gravite': 'bloquant'/);
    expect(lire("outils/ecriture.py")).not.toMatch(/clarté \(après 3 épreuves\)/);
    expect(lire("recettes/ecriture.md")).toMatch(/À la 3e épreuve ratée, ne réécris plus « en mieux » : \*\*simplifie\*\*/);
    expect(lire("recettes/ecriture.md")).not.toMatch(/Au bout de 3 épreuves, la vidéo continue/);
  });
  it("le juge ne cherche rien sur le web et ne reçoit pas les consignes de Clap", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/'POST \/api\/juge-clarte'/);
    expect(s).toMatch(/neuf \? \['--disallowedTools', 'WebSearch,WebFetch'\]/);
    expect(s).toMatch(/const C = neuf \|\| type === 'juge' \? null : consignesPour\(/);
    expect(lire("outils/juge_clarte.py")).toMatch(/--disallowedTools', 'WebSearch,WebFetch'/);
  });
  it("les consignes le disent", () => {
    expect(lire("recettes/ecriture.md")).toMatch(/\*\*Clair d'abord\*\*/);
    expect(lire("recettes/ecriture.md")).toMatch(/la clarté passe avant tout le reste/);
    expect(lire("recettes/accroche.md")).toMatch(/Promettre n'est jamais rester flou/);
    expect(lire("CLAUDE.md")).toMatch(/\*\*Clair d'abord\*\*/);
    expect(lire("CLAUDE.md")).toMatch(/juge_clarte\.py --compte <compte> --video <id>/);
    expect(lire("app/serveur.mjs")).toMatch(/D'ABORD, avant toute recherche \(« Clair d'abord »/);
  });
});
