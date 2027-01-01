import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// « C'est bien de remplacer par des objets en 3D mais est-ce que clap sera capable de le faire tout seul ? » (26 décembre 2026)
// Clap cherche ses objets avec un mot français (outils/objets.py), reçoit la ligne à écrire pour le style de sa vidéo, et un nom qui
// n'existe pas ne laisse plus jamais un trou en silence : le montage s'arrête avant, ou le dit.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-objets-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const outil = (...a: string[]) => { const r = spawnSync("python3", ["outils/objets.py", ...a], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); return { code: r.status, dit: (r.stdout + r.stderr).replace(/\u00a0/g, " ") }; };
const py = (code: string) => {
  const r = spawnSync("python3", ["-c", "import sys, json, pathlib; sys.path.insert(0, 'outils')\nimport objets as O\n" + code], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  expect(r.stderr).toBe(""); return JSON.parse(r.stdout.trim().split("\n").pop()!);
};
const REP = JSON.parse(fs.readFileSync(path.join(KIT, "outils/objets.json"), "utf8")), noms = (g: string) => Object.keys(REP.genres[g]).sort();

describe.skipIf(!navigateur)("3.34 : le répertoire dit exactement ce que le moteur sait montrer", () => {
  let o: any, moteur: any; const dits: any[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {PIECES_PATE, PiecePate} from './pieces-pate'; import {DECORS_PATE, DecorPate} from './decors-pate'; import {LIEUX} from './lieux-liste'; import {Lieu} from './lieux'; import {EMOS} from './emo-liste'; import {Emo, fichierEmo} from './relief'; import {VISAGES} from './visages-objets';
      import {OBJETS, DECORS_OBJET} from './formats/objets'; import {PAPIERS_BH, PICTOS_BH, PictoBh, PlanBh, Bonhomme} from './formats/bonhommes'; import {DECORS_ASTUCE} from './formats/astuce'; import {PAPIERS_DV, PageDv} from './formats/dessinvie'; import {ICONES, IconeTrait, PlanMotion} from './formats/motion'; import {DECORS as SCENES} from './formats/intrus';
      import * as Astuce from './formats/astuce'; import * as Corps from './formats/anatomie'; import * as Croquis from './formats/dessinvie'; import * as Peur from './formats/peur'; import * as Etsi from './formats/etsi'; import {Instant} from './absents'; import {ObjetDessin} from './pate'; import {Quiz, PALETTES, IntroEmojis, Devinette, PALETTES_EMOJIS, IntroIntrus, GrilleIntrus, Dilemme, PAIRES_PREFERES} from './formats';
      window.listes = () => ({piece: Object.keys(PIECES_PATE), decor: Object.keys(DECORS_PATE), lieu: Object.keys(LIEUX), emos: [...EMOS], visages: Object.keys(VISAGES), objet: Object.keys(OBJETS), salle: DECORS_OBJET, papier: Object.keys(PAPIERS_BH), picto: Object.keys(PICTOS_BH), mur: DECORS_ASTUCE, carnet: Object.keys(PAPIERS_DV), icone: Object.keys(ICONES), scene: SCENES,
        astuce: Object.keys(Astuce), corps: Object.keys(Corps), croquis: Object.keys(Croquis), peur: Object.keys(Peur), etsi: Object.keys(Etsi)});
      window.fichiers = (L) => L.map((e) => fichierEmo(e));
      const montrer = (X) => { document.body.innerHTML = '<div id="racine" style="position:absolute;width:1080px;height:1920px"></div>'; const r = createRoot(document.getElementById('racine')); flushSync(() => r.render(<><Instant /><X /></>)); return r; };
      const svg = (x) => <svg viewBox="0 0 1080 1920">{x}</svg>;
      const FAUX = {connues: () => <>{Object.keys(PALETTES).map((p) => <Quiz key={p} question="Un essai ?" choix={['un', 'deux']} bonne={0} palette={p} />)}{Object.keys(PALETTES_EMOJIS).map((p, i) => <React.Fragment key={p}><IntroEmojis total={4} palette={p} /><Devinette emojis={['🦁']} reponse="un lion" categorie="essai" palette={p} numero={i + 1} /><IntroIntrus total={4} palette={p} /><GrilleIntrus motif="🦁" intrus="🐯" colonnes={3} lignes={3} ligne={1} colonne={1} categorie="essai" palette={p} /></React.Fragment>)}
          {Object.keys(PAIRES_PREFERES).map((p) => <Dilemme key={p} haut={{texte: 'un'}} bas={{texte: 'deux'}} couleurs={p} />)}</>, piece: () => svg(<><PiecePate nom="grille_pain" x={0} y={0} /><PiecePate nom="arbre" x={0} y={0} /></>), decor: () => svg(<DecorPate nom="cuisin" t={0} />), lieu: () => <Lieu nom="sol-terre" />, picto: () => svg(<PictoBh nom="marteau-piqueur" x={0} y={0} />),
        papier: () => <PlanBh fond="papyrus" titre="Un essai" />, page: () => <PageDv fond="parchemin" titre="Un essai" />, icone: () => <PlanMotion><IconeTrait nom="cloche_fendue" x={540} y={800} taille={300} /></PlanMotion>, mot: () => <Emo e="fusee" taille={100} />, plat: () => svg(<ObjetDessin e="🆔" x={0} y={0} />), palette: () => <Quiz question="Un essai ?" choix={['un', 'deux']} bonne={0} palette="fuchsia" />,
        humeur: () => <PlanBh fond="papier" titre="Un essai"><Bonhomme x={540} y={900} humeur="epuise" pose="allonge" /></PlanBh>};
      window.faux = (n, f) => { window.__f = f; const r = montrer(FAUX[n]); r.unmount(); };`);
    o.p.on("console", (m: any) => { const x = /\[clap-absents\] (\{.*\})/.exec(m.text()); if (x) dits.push(JSON.parse(x[1])); });
    moteur = await o.p.evaluate(() => (window as any).listes());
  }, 90000);
  afterAll(async () => { await o?.b.close(); });

  it("chaque pièce, décor, salle, papier, signe et dessin du moteur est au répertoire, et rien d'autre", () => {
    for (const g of ["piece", "decor", "objet", "salle", "papier", "picto", "mur", "carnet", "icone", "scene"]) expect(noms(g), g).toEqual([...moteur[g]].sort());
    // les lieux : ceux qu'on cherche, et leurs morceaux (la lanterne du phare), qui existent sans se chercher
    expect([...noms("lieu"), ...REP.autres.lieu].sort()).toEqual([...moteur.lieu].sort());
    for (const g of ["astuce", "corps", "croquis", "peur", "etsi"]) for (const n of noms(g)) expect(moteur[g], `${g} ${n}`).toContain(n);
    for (const g of Object.keys(REP.genres)) for (const n of Object.keys(REP.genres[g])) expect(REP.genres[g][n][0].length, `${g} ${n}`).toBeGreaterThan(1);
  });
  it("chaque objet en relief du répertoire a son image, chaque image a son nom français, et celles qui parlent sont les bonnes", async () => {
    const L = REP.emojis.map((x: any) => x[0]), F: (string | null)[] = await o.p.evaluate((l: string[]) => (window as any).fichiers(l), L);
    expect(L.filter((_: string, i: number) => !F[i] || !fs.existsSync(path.join(MOTEUR, "public", F[i]!)))).toEqual([]);
    const sur = fs.readdirSync(path.join(MOTEUR, "public/objets/emo")).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)).sort();
    expect([...moteur.emos].sort()).toEqual(sur); expect(F.map((f) => path.basename(f!, ".webp")).sort()).toEqual(sur);
    expect(REP.emojis.filter((x: any) => x[4]).map((x: any) => path.basename(F[L.indexOf(x[0])]!, ".webp")).sort()).toEqual([...moteur.visages].sort());
  });
  it("pendant un rendu, un nom inconnu se dit une fois, avec sa seconde et ce qui est montré à la place", async () => {
    const vu = async (n: string, f = 96) => { dits.length = 0; await o.p.evaluate(([a, b]: any) => (window as any).faux(a, b), [n, f]); return dits.map(({ l: _, ...x }) => x); };
    expect(await vu("connues")).toEqual([]);   // chaque jeu a sa propre liste de couleurs : aucune n'est une erreur
    expect(await vu("piece")).toEqual([{ q: "PiecePate", n: "grille_pain", t: 3.2 }]);   // « arbre » existe : rien à en dire
    expect(await vu("piece")).toEqual([]);   // déjà dit
    expect(await vu("decor")).toEqual([{ q: "DecorPate", n: "cuisin", t: 3.2 }]);
    expect(await vu("lieu", 150)).toEqual([{ q: "Lieu", n: "sol-terre", t: 5 }]);
    expect(await vu("picto")).toEqual([{ q: "PictoBh", n: "marteau-piqueur", t: 3.2 }]);
    expect(await vu("papier")).toEqual([{ q: "PlanBh", n: "papyrus", t: 3.2, m: "papier" }]);
    expect(await vu("page")).toEqual([{ q: "PageDv", n: "parchemin", t: 3.2, m: "creme" }]);
    expect(await vu("icone")).toEqual([{ q: "IconeTrait", n: "cloche_fendue", t: 3.2, m: "question" }]);
    expect(await vu("mot")).toEqual([{ q: "émoji", n: "fusee", t: 3.2, m: "à plat" }]);
    expect(await vu("plat")).toEqual([{ q: "émoji", n: "🆔", t: 3.2, m: "à plat" }]);
    expect(await vu("palette")).toEqual([{ q: "palette", n: "fuchsia", t: 3.2, m: "violet" }]);
    const h = await vu("humeur"); expect(h).toContainEqual({ q: "humeur du bonhomme", n: "epuise", t: 3.2, m: "content" }); expect(h).toContainEqual({ q: "pose du bonhomme", n: "allonge", t: 3.2, m: "explique" });
  });
});

describe("3.34 : Clap cherche ses objets avec un mot français", () => {
  it("un mot de tous les jours donne la chose, et la ligne à écrire dans son style", () => {
    const r = outil("--chercher", "fusée", "feu rouge", "Machine à laver", "drapeau italien", "--style", "dessin").dit;
    expect(r).toMatch(/« fusée »\n {2}<PiecePate nom="fusee" x=\{540\} y=\{1330\} s=\{1\} \/> {3}← fusée \(pièce du décor\)\n {2}<ObjetDessin e="🚀"/);
    expect(r).toContain('nom="feu_tricolore"'); expect(r).toContain('e="🇮🇹"'); expect(r).toMatch(/Imports : .*import \{PiecePate(, DecorPate)?\} from '\.\.\/decors-pate';/);
    expect(outil("--chercher", "grille-pain", "chaussettes", "--style", "objets").dit).toMatch(/<PlanObjet objet="grille_pain" \/>[\s\S]*<PlanObjet objet="chaussette" \/>/);
    expect(outil("--chercher", "cimetière", "--style", "peur").dit).toContain("<Cimetiere />");
    expect(outil("--chercher", "télescope", "--style", "quiz").dit).toContain('illustration="🔭"');
  });
  it("la première réponse est la bonne : la chope pour « bière », le fruit pour « orange », jamais une grille pour « grille-pain »", () => {
    const L: Record<string, string> = { bière: "🍺", orange: "🍊", lait: "🥛", épée: "🗡️", sang: "🩸", pluie: "🌧️", échecs: "♟️", planète: "🪐", corde: "🪢", bactérie: "🦠", vin: "🍷", lanterne: "🏮", bouteille: "🍾", "sac à dos": "🎒", œufs: "🥚", chapeau: "🎩", "canard en plastique": "🐤", "carte du monde": "🗺️" };
    const R = py(`print(json.dumps({m: [x[2] for x in O.chercher(m, ['emoji']) if x[0] >= 60][:1] for m in ${JSON.stringify(Object.keys(L))}}))`);
    expect(Object.fromEntries(Object.entries(R).map(([m, x]: any) => [m, x[0]]))).toEqual(L);
    const g = outil("--chercher", "grille-pain", "--style", "dessin").dit; expect(g).toContain("« grille-pain » : rien de ce nom."); expect(g).not.toContain('nom="grille"');
  });
  it("ce qui n'existe pas est dit, avec le plus proche quand il y en a un, et quoi faire sinon", () => {
    const r = outil("--chercher", "vieux coffre en bois", "trotinette", "pigeon", "zygomatique", "--style", "dessin").dit;
    expect(r).toMatch(/« vieux coffre en bois » : rien de ce nom\. Au plus près :\n {2}<PiecePate nom="coffre"/);
    expect(r).toMatch(/« trotinette » : rien de ce nom\. Au plus près :\n {2}<ObjetDessin e="🛴"/);
    expect(r).toMatch(/« pigeon » : rien de ce nom\. Au plus près :\n {2}<ObjetDessin e="🐦"/);
    expect(r).toMatch(/« zygomatique » : rien de ce nom\.\n {2}Sinon, dessine-le toi-même/);
    expect(outil("--chercher", "zygomatique", "--style", "quiz").dit).toContain("montre-le autrement");
    expect(outil("--chercher", "tour", "--style", "chaquepays").dit).toContain("outils/autocollant.py");
    const s = outil("--chercher", "tour", "--style", "nimporte"); expect(s.code).toBe(1); expect(s.dit).toContain("Style inconnu");
  });
  it("les 38 styles sont prévus : une façon de montrer un objet, ou la raison de ne pas en chercher", () => {
    const styles = fs.readdirSync(path.join(KIT, "recettes/styles")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).filter((s) => s !== "corps3d").sort();
    expect(py("print(json.dumps(sorted({*O.FACONS, *O.VRAIES_IMAGES})))")).toEqual(styles); expect(styles.length).toBe(38);
  });
  it("chaque ligne que l'outil donne est comprise par le moteur (vérifiée par son TypeScript)", () => {
    const L: [string, string][] = py(`
L = []
for s, F in O.FACONS.items():
    for g, f in F:
        E = [x[0] for x in O.repertoire()['emojis'] if g == 'emoji' or x[4]] if g in ('emoji', 'parle') else list(O.repertoire()['genres'][g])
        for k, n in enumerate(dict.fromkeys([E[0], E[len(E) // 2], E[-1]])):
            j = O.ecrire(f, n); L.append((f'{s}-{g}-{k}', '\\n'.join(["import React from 'react';", *O.lignes_import(O.importer(j, g, n)), f'export const A: React.FC = () => <>{j}</>;'])))
print(json.dumps(L))`);
    expect(L.length).toBeGreaterThan(100);
    const T = fs.mkdtempSync(path.join(MOTEUR, "essai-objets-"));
    try {
      for (const [n, code] of L) fs.writeFileSync(path.join(T, `${n}.tsx`), code.replace(/from '\.\.\//g, "from '../src/"));
      fs.writeFileSync(path.join(T, "tsconfig.json"), JSON.stringify({ extends: "../tsconfig.json", include: ["."], exclude: [] }));
      const r = spawnSync(process.execPath, [path.join(MOTEUR, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", T], { cwd: MOTEUR, encoding: "utf8", timeout: 150_000 });
      expect(r.stdout.split("\n").filter((l) => l.includes("essai-objets")).slice(0, 12)).toEqual([]);
    } finally { fs.rmSync(T, { recursive: true, force: true }); }
  }, 170_000);
});

describe("3.34 : un nom qui n'existe pas ne laisse plus un trou en silence", () => {
  const plans = (s: string) => { const f = path.join(D, "v" + Math.random().toString(36).slice(2)); fs.mkdirSync(f); fs.writeFileSync(path.join(f, "plans.tsx"), s); return f; };
  it("avant le montage : les noms de plans.tsx sont vérifiés, le bon est proposé", () => {
    const f = plans(`import {DecorPate, PiecePate as P} from '../decors-pate';\nimport {Lieu} from '../lieux';\n// <P nom="commentaire" />\nconst A = () => <><DecorPate nom="cuisin" t={0} /><P nom={'coffre_au_tresor'} x={3} y={4} /><P x={1} y={2} nom="coffre" /><Lieu x={3} nom='sol-terre' /><Lieu nom="vague-01" /><P nom={n} x={0} y={0} /></>;`);
    const r = outil("--verifier", f); expect(r.code).toBe(1);
    expect(r.dit.trim().split("\n")).toEqual([
      "- PiecePate : « coffre_au_tresor » n'existe pas, l'image garde un trou. Prends « coffre » (coffre au trésor), « coffre_fort ».",
      "- DecorPate : « cuisin » n'existe pas, l'image garde un trou. Prends « cuisine ».",
      expect.stringMatching(/^- Lieu : « sol-terre » n'existe pas, l'image garde un trou\. Prends « sol-/)]);
  });
  it("une vidéo d'avant, qui a son propre composant du même nom, n'est jamais arrêtée ; ni aucun exemple de Clap", () => {
    expect(outil("--verifier", plans(`import {T} from '../commun';\nconst Lieu = ({nom}) => <T>{nom}</T>;\nconst A = () => <Lieu nom="chez moi" />;`))).toEqual({ code: 0, dit: "Tous les noms de plans.tsx existent.\n" });
    const tsx = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? tsx(path.join(d, e.name)) : e.name.endsWith(".tsx") ? [path.join(d, e.name)] : []);
    for (const f of tsx(path.join(KIT, "exemples"))) { const r = outil("--verifier", f); expect(r, f).toEqual({ code: 0, dit: "Tous les noms de plans.tsx existent.\n" }); }
  });
  it("le vrai montage et la vraie fabrique d'images s'arrêtent avant d'appeler le moteur, avec le nom à prendre", () => {
    const f = plans(`import {PiecePate} from '../decors-pate';\nexport const PLANS = [[0, 2, () => <PiecePate nom="coffre_au_tresor" x={0} y={0} />]];`);
    // les vraies fonctions main() des deux outils ; le moteur est remplacé par un cri : il ne doit pas être appelé
    const r = spawnSync("python3", ["-c", `import sys, pathlib, shutil; sys.path.insert(0, 'outils')
import rendu, apercu, systeme, objets
M = pathlib.Path(${JSON.stringify(path.join(D, "moteur"))}); (M / 'src' / 'courante').mkdir(parents=True, exist_ok=True)
def crier(*a, **k): raise SystemExit('le moteur a été appelé')
systeme.tour_moteur = lambda *a, **k: None; systeme.verifier_dessins = crier; systeme.remotion = lambda: ['moteur']; systeme.ffmpeg = lambda: 'ffmpeg'
rendu.M = M; rendu.preparer_moteur = lambda d: shutil.copy(d / 'plans.tsx', M / 'src' / 'courante' / 'plans.tsx') and {}
for f, a in ((rendu.main, ['rendu.py', ${JSON.stringify(f)}, '--brouillon']), (apercu.main, ['apercu.py', ${JSON.stringify(path.join(f, "plans.tsx"))}, ${JSON.stringify(path.join(f, "x.png"))}])):
    sys.argv = a
    try: f()
    except SystemExit as e: print('<<' + str(e.code) + '>>')`], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    expect(r.stderr).toBe(""); const dits = [...r.stdout.matchAll(/<<([\s\S]*?)>>/g)].map((m) => m[1]); expect(dits.length).toBe(2);
    for (const x of dits) { expect(x).toContain("PiecePate : « coffre_au_tresor » n'existe pas, l'image garde un trou. Prends « coffre » (coffre au trésor)"); expect(x).toContain("--chercher"); expect(x).not.toContain("appelé"); }
  });
  it("3.34 : ce qui empêche le montage se dit avant d'attendre son tour, jamais après dix minutes derrière une voix gratuite", () => {
    const V = path.join(D, "avant-le-tour"); fs.mkdirSync(path.join(V, "medias"), { recursive: true });
    const essai = (suite: string[]) => { const r = spawnSync("python3", ["-c", `import sys; sys.path.insert(0, 'outils')
import rendu, systeme
def tour(*a, **k): raise SystemExit('ATTEND SON TOUR')
systeme.tour_moteur = tour; sys.argv = ['rendu.py'] + ${JSON.stringify(suite)}
rendu.main()`], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); expect(r.stdout).toBe(""); return r.stderr.trim(); };
    expect(essai([path.join(D, "nulle-part"), "--brouillon"])).toContain("Dossier introuvable"); expect(essai([V, "--brouillon"])).toContain("Il manque plans.tsx dans avant-le-tour"); expect(essai([V, "--sans-musique"])).toBe("ATTEND SON TOUR");
    const bon = "import React from 'react';\nimport {PiecePate} from '../pieces-pate';\nexport const PLANS: any = [[0, 1, () => <PiecePate nom=\"coffre\" />]];"; fs.writeFileSync(path.join(V, "plans.tsx"), bon.replace("coffre", "coffre_au_tresor"));
    expect(essai([V])).toMatch(/plans\.tsx demande ce que Clap n’a pas :\n- .*coffre_au_tresor/); fs.writeFileSync(path.join(V, "plans.tsx"), bon); expect(essai([V])).toBe("ATTEND SON TOUR"); expect(essai([V, "--plans", path.join(D, "ailleurs.tsx")])).toContain("Plans refusés");
  });
  it("3.34 : « --help » sur n'importe quel outil donne son mode d'emploi tout de suite, sans attendre son tour et sans rien créer", () => {
    const R = fs.mkdtempSync(path.join(D, "aide-")); fs.cpSync(path.join(KIT, "outils"), path.join(R, "outils"), { recursive: true, filter: (f) => !/__pycache__|modeles$|cosyvoice$/.test(f) });
    // un autre programme garde le gros tour : une voix gratuite en cours
    const r = spawnSync("python3", ["-c", `import subprocess, sys, glob, os, time
sys.path.insert(0, 'outils'); import systeme
systeme.tour('lourd', 'une voix'); env = {k: v for k, v in os.environ.items() if not k.startswith('CLAP_TOUR')}
for f in sorted(glob.glob('outils/*.py') + glob.glob('outils/physique/*.py') + ['outils/illusions/fabriquer.py', 'outils/illusions/controle_illusion.py']):
    if "__main__" not in open(f, encoding='utf-8').read() or os.path.basename(f) in ('arreter.py', 'mise_a_jour.py', 'moteur.py', 'aide.py'): continue
    t = time.time()
    try: r = subprocess.run([sys.executable, f, '--help'], capture_output=True, text=True, timeout=20, env=env, stdin=subprocess.DEVNULL); d = [r.returncode, len(r.stdout) > 60, r.stderr[-200:]]
    except subprocess.TimeoutExpired: d = ['attend', False, '']
    if d != [0, True, '']: print('PAS BON', f, d)
    else: print('bon', f)`], { cwd: R, encoding: "utf8", timeout: 150000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    expect(r.stderr).toBe(""); const L = r.stdout.trim().split("\n"); expect(L.filter((x) => !x.startsWith("bon "))).toEqual([]); expect(L.length).toBeGreaterThan(55); expect(L).toContain("bon outils/rendu.py");
    expect(fs.readdirSync(R).filter((x) => !["outils", "donnees"].includes(x)), "rien de créé, surtout pas un dossier « --help »").toEqual([]);
  }, 160000);
  it("3.34 : une copie coupée en route, sans le fichier du mode d'emploi, laisse travailler ce qui répare Clap", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sans-aide-")), o = path.join(d, "outils"); fs.mkdirSync(o);
    for (const f of ["systeme.py", "mise_a_jour.py"]) fs.copyFileSync(path.join(KIT, "outils", f), path.join(o, f));
    const essai = () => spawnSync("python3", ["-c", "import os, sys; sys.path.insert(0, sys.argv[1]); import mise_a_jour as m, systeme; print(bool(systeme._naissance(os.getpid())), m._naissance(os.getpid()) == str(systeme._naissance(os.getpid())))", o], { cwd: d, encoding: "utf8", timeout: 30000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }).stdout.trim();
    expect(fs.existsSync(path.join(o, "aide.py"))).toBe(false); expect(essai()).toBe("True True");
    fs.copyFileSync(path.join(KIT, "outils", "aide.py"), path.join(o, "aide.py")); expect(essai()).toBe("True True"); fs.rmSync(d, { recursive: true, force: true });
  });
  it("pendant le montage : ce que dit le moteur est gardé, redit en français avec sa seconde, et le reste de ses messages passe", () => {
    // un faux moteur qui parle comme le vrai : l'onglet annoncé d'abord, le même nom vu par deux onglets
    const faux = path.join(D, "faux.py"); fs.writeFileSync(faux, `import sys
E = sys.stderr
print("[Tab 1, plans.js:12:3]", file=E); print('[clap-absents] {"q":"PiecePate","n":"coffre_au_tresor","t":7.5}', file=E)
print("[Tab 2, plans.js:12:3]", file=E); print('http://localhost:3000/bundle.js:99 [clap-absents] {"q":"PiecePate","n":"coffre_au_tresor","t":3.2}', file=E)
print('[clap-absents] {"q":"PlanBh","n":"papyrus","t":1,"m":"papier","l":["papier","cahier","ardoise"]}', file=E)
print('[clap-absents] {"q":"palette","n":"violette","t":0,"m":"nuit","l":["nuit","violet","braise"]}', file=E)
print('[clap-absents] {"q":"émoji","n":"fusée","t":9,"m":"à plat"}', file=E); print('[clap-absents] {"q":"émoji","n":"🆔","t":12,"m":"à plat"}', file=E)
print('[clap-absents] {"q":"univers.objets","n":"requin","t":20,"m":"oublié"}', file=E)
print("une vraie panne", file=E)`);
    for (const lancer of ["R.rendre(sys.executable, F)", "O.lancer([sys.executable, F])"]) {
      const r = spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils')\nimport rendu as R, objets as O\nF = ${JSON.stringify(faux)}\n${lancer}\nL = O.vus(); O.dire(L); print(json.dumps(L))`], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
      expect(r.stderr).toBe("une vraie panne\n"); const L = r.stdout.trim().split("\n");
      expect(L[0]).toBe("⚠️ 6 noms que Clap ne connaît pas :");
      expect(L[1]).toBe("- à 0,0 s : palette : « violette » n'existe pas, « nuit » est montré à la place. Prends « violet ».");
      expect(L[2]).toMatch(/^- à 1,0 s : PlanBh : « papyrus » n'existe pas, « papier » est montré à la place\. Prends « /);
      expect(L[3]).toBe("- à 3,2 s : PiecePate : « coffre_au_tresor » n'existe pas, l'image garde un trou. Prends « coffre » (coffre au trésor), « coffre_fort ».");
      expect(L[4]).toMatch(/^- à 9,0 s : « fusée » n'est pas un émoji : il s'affiche tel quel\. Prends « 🚀 »/); expect(L[5]).toContain("l'émoji 🆔 n'a pas d'objet en relief : il reste à plat");
      expect(L[6]).toMatch(/^- à 20,0 s : config\.json, « univers\.objets » : requin n'a pas d'objet en relief, il n'apparaît nulle part/);
      expect(JSON.parse(L[7]).map((x: any) => x.trou)).toEqual([false, false, true, false, false, false]);
    }
  });
  it("après le montage, le contrôleur demande de corriger un trou, et fait seulement regarder ce qui est remplacé", () => {
    const V = path.join(D, "controle"); fs.mkdirSync(V); fs.writeFileSync(path.join(V, "video.mp4"), "x".repeat(50));
    fs.writeFileSync(path.join(V, "textes.json"), JSON.stringify({ octets: 50, textes: [], absents: [{ t: 3.2, trou: true, quoi: "PiecePate : « x » n'existe pas, l'image garde un trou" }, { t: 65, trou: false, quoi: "PlanBh : « y » n'existe pas, « papier » est montré à la place" }] }));
    const P = py(`import verifier\nP = []; verifier.verifier_lisible(pathlib.Path(${JSON.stringify(path.join(V, "video.mp4"))}), pathlib.Path(${JSON.stringify(V)}), P); print(json.dumps(P))`);
    expect(P.map((p: any) => [p.gravite, p.moment])).toEqual([["a_corriger", "3,2 s"], ["a_regarder", "1:05"]]); expect(P[0].quoi).toContain("puis refais le rendu");
  });
  it("les noms cités dans les recettes existent tous", () => {
    const R: string[] = [path.join(KIT, "recettes"), path.join(KIT, "recettes/styles")].flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith(".md")).map((f) => path.join(d, f))), fautes: string[] = [];
    const LIEU = new Set([...noms("lieu"), ...REP.autres.lieu]), debuts = new Set([...LIEU].filter((n) => n.includes("-")).map((n) => n.split("-")[0]));
    for (const f of R) {
      const s = fs.readFileSync(f, "utf8"), ici = path.basename(f);
      for (const [c, g] of [["PiecePate", "piece"], ["DecorPate", "decor"], ["PlanObjet", "salle"], ["PlanBh", "papier"], ["PageDv", "carnet"], ["PaysageDv", "decor"]] as const)
        for (const m of s.matchAll(new RegExp(`<${c}\\b[^>]*?\\b(${g === "salle" ? "decor" : g === "papier" || g === "carnet" ? "fond" : "nom"})="([a-z_]+)"`, "g"))) if (!noms(g).includes(m[2])) fautes.push(`${ici} ${c} ${m[2]}`);
      if (/<Lieu\b/.test(s)) for (const m of s.matchAll(/`([a-z]+-[a-z0-9-]+)`/g)) if (debuts.has(m[1].split("-")[0]) && !LIEU.has(m[1])) fautes.push(`${ici} lieu ${m[1]}`);
    }
    expect(fautes).toEqual([]);
  });
});
