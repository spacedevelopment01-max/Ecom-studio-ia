import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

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
  it("l'exemple et les fiches la montrent", () => {
    const X = lire("exemples/styles/quiz.tsx").split("\n").filter((l) => !l.startsWith("//")).join("\n");
    expect(X.match(/illustration="/g)).toHaveLength(2); expect(X.match(/illustrationApres="/g)).toHaveLength(2);
    for (const f of ["quiz", "vraifaux"]) { expect(lire(`recettes/styles/${f}.md`)).toContain("exemples/styles/quiz.tsx"); expect(lire(`recettes/styles/${f}.md`)).toContain("illustrationApres"); }
  });
  // 26 décembre 2026 : les jeux en vraie 3D, regardés dans un vrai navigateur (avant, on cherchait seulement des bouts de code)
  it.skipIf(!navigateur)("tout tient entre les onglets du haut (y = 190) et les sous-titres, et la réponse ne se voit qu'après le compte à rebours", async () => {
    const photo = await createRequire(path.join(process.cwd(), "package.json"))("sharp")({ create: { width: 540, height: 960, channels: 3, background: "#4a6fa5" } }).jpeg().toBuffer();
    const o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion';
      import {chargerPolices} from './Film'; import {Quiz, VraiFaux} from './formats'; import {fichierEmo} from './relief';
      const c = {question: 'Combien de cœurs a une pieuvre ?', choix: ['Un', 'Deux', 'Trois', 'Neuf'], bonne: 2, compteA: 1.5, reflexion: 3, defi: {total: 4}, explication: 'Et l’un des trois s’arrête.'}, i = {illustration: '🐙', illustrationApres: '❤️ ❤️ ❤️'};
      const X = {quiz: () => <Quiz {...c} {...i} />, long: () => <Quiz {...c} choix={['Un seul, comme nous', 'Deux', 'Trois']} question="Combien de cœurs battent dans le corps d’une pieuvre géante du Pacifique ?" {...i} />, vf: () => <VraiFaux affirmation="La tour Eiffel grandit en été" reponse compteA={1.5} reflexion={3} defi={{total: 4}} explication="Le fer gonfle." {...i} />, fond: () => <Quiz {...c} image="p.jpg" />};
      let r = null; window.fichier = fichierEmo; window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
      window.voir = async (nom, t) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); const E = X[nom];
        flushSync(() => r.render(<Sequence from={0}><E /></Sequence>)); await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
        const T = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT), g = document.createRange(); for (let x = w.nextNode(); x; x = w.nextNode()) if (/[\\p{L}\\d]/u.test(x.nodeValue) && x.parentElement.checkVisibility({visibilityProperty: true, opacityProperty: true})) { g.selectNodeContents(x); const q = g.getBoundingClientRect(); T.push([x.nodeValue, Math.round(q.top), Math.round(q.bottom), Math.round(q.left), Math.round(q.right)]); }
        return {textes: T, images: [...document.images].map((i) => { const q = i.getBoundingClientRect(); return [new URL(i.src).pathname.slice(1), Math.round(q.top), Math.round(q.bottom)]; })}; };`,
    { servir: (u) => (/p\.jpg$/.test(u) ? photo : null) }); const V = (n: string, t: number) => o.p.evaluate(([a, b]: any) => (window as any).voir(a, b), [n, t]) as Promise<any>;
    try {
      await o.p.evaluate(() => (window as any).pret()); const [pieuvre, coeur]: string[] = await o.p.evaluate(() => [(window as any).fichier("🐙"), (window as any).fichier("❤️")]); expect(pieuvre).toBeTruthy(); expect(coeur).toBeTruthy();
      for (const n of ["quiz", "long", "vf"]) {
        const avant = await V(n, 4.3), apres = await V(n, 5.4), quoi = (v: any, f: string) => v.images.filter((i: any) => i[0] === f);
        expect(quoi(avant, pieuvre), n + " : l'image de la question").toHaveLength(1); expect(quoi(avant, coeur), n + " : rien de la réponse avant la fin").toHaveLength(0); expect(quoi(apres, coeur).length, n + " : l'image de la réponse").toBe(3);
        for (const [f, h, b] of quoi(avant, pieuvre)) { expect(h, f).toBeGreaterThan(300); expect(b, f).toBeLessThan(1385); }
        for (const v of [avant, apres]) for (const [x, h, b, g, d] of v.textes) { expect(h, `${n} : « ${x} »`).toBeGreaterThanOrEqual(186); expect(b, `${n} : « ${x} »`).toBeLessThanOrEqual(1390); expect(g).toBeGreaterThan(20); expect(d).toBeLessThan(1060); }
      }
      const f = await V("fond", 2); expect(f.images.filter((i: any) => i[0].endsWith("p.jpg")).length, "l'ancienne image derrière le texte").toBeGreaterThan(0); expect(f.textes.length).toBeGreaterThan(5);
    } finally { await o.b.close(); }
  }, 90000);
  it("le contrôleur compte bien les questions et leurs réponses quand elles ont une image", () => {
    expect(py(`
import verifier as V
print(json.dumps(V.chances_des_questions(open('exemples/styles/quiz.tsx', encoding='utf-8').read())))`)).toEqual([3, 2]);
  });
});
