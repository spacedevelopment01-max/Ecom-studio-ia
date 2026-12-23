import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";

// Refonte (3.33) : les jeux à questions. Vu sur la première vidéo « vrai ou faux » faite par Clap seul : la voix disait deux phrases avant
// la première question (« Vraie invention ou gros bobard ? Tu fais 4 sur 4 ? », 3,1 s) alors que le défi est déjà écrit en grand, et les
// questions n'étaient que du texte sur une photo assombrie. Une phrase courte suffit, et chaque question a son image, en clair.
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-jeux-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const py = (code: string, env: any = {}) => {
  const r = spawnSync("python3", ["-c", "import sys, json, pathlib; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", ...env } });
  expect(r.stderr).toBe(""); return JSON.parse(r.stdout.trim().split("\n").pop()!);
};

describe("3.33 : une seule phrase courte, puis la question 1", () => {
  it("le juge refuse deux phrases ou une phrase trop longue, dans les quatre jeux, au moment d'écrire ; l'idée du client passe", () => {
    const R = py(`
import juge_accroches as J
A = lambda t, **k: [dict(texte=t, ecran='Vrai ou faux ? 4/4 ?', image='i', verrou='v', levier='orgueil', sentiment='defi', **k)]
f = lambda t, st='vraifaux', jeu=True, **k: [p for p in J.problemes_liste('p', A(t, **k), st, 'fin', jeu=jeu) if 'accroche 1' in p]
print(json.dumps([f('Vraie invention ou gros bobard ? Tu fais 4 sur 4 ?'), f('Dans ces inventions, il y a des arnaques : tu fais 4 sur 4 ?'),
  f('Y a un gros bobard dans le lot.'), f('Tu fais 4 sur 4 ?', 'quiz'), f('Une phrase. Puis une autre.', 'intrus'), f('Une phrase. Puis une autre.', 'emojis'),
  f('Une phrase. Puis une autre.', 'dessin'), f('Une phrase. Puis une autre.', client=True), f('Une phrase. Puis une autre.', jeu=False)]))`);
    expect(R[0][0]).toContain("deux phrases avant la question 1"); expect(R[1][0]).toContain("45 au plus");
    expect(R.slice(2, 4)).toEqual([[], []]);
    expect(R[4]).toHaveLength(1); expect(R[5]).toHaveLength(1);
    expect(R.slice(6)).toEqual([[], [], []]);   // un autre style, l'idée du client, un texte déjà écrit et jugé
  });
  it("à l'écriture : le défi redit après la première phrase est à retirer ; un texte d'avant, ou l'idée du client, garde son accroche", () => {
    const essai = (texte: string, accroches: string[], style = "vraifaux") => {
      const V = path.join(D, "comptes/c/videos/v"); fs.mkdirSync(V, { recursive: true });
      fs.writeFileSync(path.join(D, "comptes/c/etat.json"), JSON.stringify({ videos: { v: { style, duree: "courte", cree: "2026-12-23", texte: [] } } }));
      fs.writeFileSync(path.join(V, "texte.txt"), texte); fs.writeFileSync(path.join(V, "texte_joue.txt"), texte);
      fs.writeFileSync(path.join(V, "accroches.json"), JSON.stringify({ pepite: "p", fin: "f", accroches: accroches.map((t) => ({ texte: t })) }));
      return py(`
import comptes; comptes.D = pathlib.Path(${JSON.stringify(D)}); comptes.dossier = lambda c: comptes.D / 'comptes' / c
import ecriture as E
print(json.dumps([p for p in E.controler('c', 'v') if 'écrit en grand' in p['quoi'] or 'ne s’ouvre pas' in p['quoi']]))`);
    };
    const suite = " À Londres, on aérait les bébés dans une cage. Vrai ! Un club en distribuait.";
    const P = essai("Y a un gros bobard dans le lot. Tu fais 4 sur 4 ?" + suite, ["Y a un gros bobard dans le lot."]);
    expect(P).toHaveLength(1); expect(P[0].gravite).toBe("a_corriger"); expect(P[0].quoi).toContain("« Tu fais 4 sur 4 ? »");
    expect(essai("Y a un gros bobard dans le lot." + suite, ["Y a un gros bobard dans le lot."])).toEqual([]);   // la voix n'est plus obligée de redire le défi
    expect(essai("Tu fais 4 sur 4 ?" + suite, ["Tu fais 4 sur 4 ?"])).toEqual([]);
    expect(essai("Vraie ou pas ? Tu fais 4 sur 4 ?" + suite, ["Vraie ou pas ? Tu fais 4 sur 4 ?"])).toEqual([]);
    expect(essai("Voilà. Tu fais 4 sur 4 ?" + suite, ["Voilà."], "dessin")).toEqual([]);
  });
  it("les consignes, la recette et les quatre fiches disent la même chose", () => {
    expect(lire("recettes/jeux.md")).toContain("**La voix ne dit qu'une phrase, 45 caractères au plus**");
    expect(lire("CLAUDE.md")).toContain("la voix, elle, ne dit qu'une phrase courte (45 caractères au plus)");
    for (const f of ["quiz", "vraifaux", "emojis", "intrus"]) { expect(lire(`recettes/styles/${f}.md`), f).toContain("45 caractères au plus"); expect(lire(`recettes/styles/${f}.md`), f).toContain("recettes/jeux.md"); }
  });
});

describe("3.33 : chaque question d'un quiz a son image, en clair, au milieu du jeu", () => {
  const Q = lire("moteur/src/formats/quiz.tsx");
  it("l'exemple et les fiches la montrent, et l'ancienne image derrière le texte marche toujours", () => {
    const X = lire("exemples/styles/quiz.tsx");
    expect(X.match(/illustration=\{</g)).toHaveLength(2); expect(X.match(/illustrationApres=\{</g)).toHaveLength(2);
    for (const f of ["quiz", "vraifaux"]) { expect(lire(`recettes/styles/${f}.md`)).toContain("exemples/styles/quiz.tsx"); expect(lire(`recettes/styles/${f}.md`)).toContain("illustrationApres"); }
    expect(Q.match(/if \(illustration\) return \(/g)).toHaveLength(2);
    expect(Q.match(/<FondQuiz palette=\{palette\} image=\{image\}/g)).toHaveLength(3);
  });
  it("tout tient entre les onglets du haut (y = 190) et les sous-titres, et la réponse ne se voit qu'après le compte à rebours", () => {
    expect(Q).toContain("top: defi ? 292 : 190, height: 1385 - (defi ? 292 : 190)");
    expect(Q).toContain("k = illustrationApres ? entre(t, revele, revele + 0.25) : 0");
  });
  it("le contrôleur compte bien les questions et leurs réponses quand elles ont une image", () => {
    expect(py(`
import verifier as V
print(json.dumps(V.chances_des_questions(open('exemples/styles/quiz.tsx', encoding='utf-8').read())))`)).toEqual([3, 2]);
  });
});
