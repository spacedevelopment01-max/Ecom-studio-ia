import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";
import { avec, ouvrir } from "./clap-page";

// 3.34 : « La grande descente », demandée par le propriétaire (26 décembre 2026, vidéo à l'appui : des cubes de couleur dévalent un
// parcours, on mise avant le départ) « avec plusieurs variantes possible pour ce style ». Les vrais outils tournent sur de faux
// dossiers, le vrai dessin dans un vrai navigateur, la vraie page et la vraie route du serveur sur des états fabriqués.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-descente-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), ENV = { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" };
const outil = (...a: string[]) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", [path.join(KIT, "outils/physique/descente.py"), ...a], { cwd: KIT, timeout: 110000, env: ENV }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const py = (code: string) => {
  const r = spawnSync("python3", ["-c", `import json, sys, pathlib\nsys.path[:0] = [${JSON.stringify(path.join(KIT, "outils/physique"))}, ${JSON.stringify(path.join(KIT, "outils"))}]\nimport numpy as np, commun, descente as X\n${code}`], { cwd: KIT, encoding: "utf8", maxBuffer: 1e8, env: ENV });
  if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout.trim().split("\n").pop()!);
};
type Course = { s: any; p: any; c: any; b: Float32Array };
const V: Record<string, Course> = {}, dossier = (nom: string) => path.join(D, "comptes", nom, "videos", nom);
const CAS: [string, string[]][] = [
  ["fruits", ["--graine", "2007", "--coureurs", "fruits", "--decor", "neon", "--regle", "elimination", "--nombre", "6"]],
  ["billes", ["--graine", "2007", "--coureurs", "billes", "--decor", "jungle", "--regle", "elimination", "--nombre", "6"]],
  ["pays", ["--graine", "2007", "--coureurs", "drapeaux", "--decor", "chantier", "--regle", "elimination", "--nombre", "6"]],
  ["dernier", ["--graine", "7007", "--coureurs", "cubes", "--decor", "espace", "--regle", "dernier", "--nombre", "4"]],
  ["cubes", ["--graine", "4007", "--coureurs", "prenoms", "--noms", "Léa,Tom,Nina,Hugo", "--decor", "cahier", "--regle", "arrivee", "--duree", "tres_courte", "--accroche", "Tu mises sur qui ?"]],
];
beforeAll(async () => {
  await Promise.all(CAS.map(async ([nom, a]) => {
    const d = dossier(nom); fs.mkdirSync(d, { recursive: true }); const r = await outil(d, ...a); expect(r.code, r.dit.slice(-600)).toBe(0);
    const b = fs.readFileSync(path.join(d, "medias/descente.bin")); V[nom] = { s: lire(path.join(d, "medias/descente.json")), p: lire(path.join(d, "physique.json")), c: lire(path.join(d, "config.json")), b: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) };
  }));
}, 180000);

describe("la grande descente : la physique décide, Clap ne choisit jamais", () => {
  it("la même graine donne la même course, quels que soient les coureurs et le décor", () => {
    const a = V.fruits.s; for (const nom of ["billes", "pays"]) { const b = V[nom].s; expect(b.vainqueur, nom).toBe(a.vainqueur); expect(b.tv).toBe(a.tv); expect(b.classement).toEqual(a.classement); expect(b.elimine).toEqual(a.elimine); }
    expect(new Set(["fruits", "billes", "pays"].map((n) => V[n].p.vainqueur)).size, "ce sont pourtant trois noms différents").toBe(3);
  });
  it("ce qui fait garder ou écarter une course ne regarde jamais qui gagne", () => {
    const r = py(`
def essai(regle):
    m = X.chercher(2007 if regle != 'dernier' else 7007, 5, 'bille', regle, 17, 31, None, essais=3); x, F = m[2], m[3]; notes = []
    for w in range(5): notes.append(X.defaut({**x, 'issue': (x['issue'][0], w)}, F, 17, 31, regle, 5))
    return len(set(notes))
print(json.dumps([essai(r) for r in X.REGLES]))`);
    expect(r).toEqual([1, 1, 1]);
  });
  it("à l'élimination : un coureur disparaît à chaque barrière, les deux derniers se départagent à l'arrivée", () => {
    const { s } = V.fruits, morts = s.elimine.filter((t: any) => t !== null).sort((a: number, b: number) => a - b);
    expect(s.barrieres).toHaveLength(4); expect(morts).toHaveLength(4); expect(new Set(morts).size).toBe(4); expect(morts[3]).toBeLessThan(s.tv);
    expect(s.elimine[s.vainqueur]).toBeNull(); expect(s.arrive[s.vainqueur]).toBeCloseTo(s.tv, 1);
  });
  it("« le dernier a perdu » : celui qui est nommé est bien le dernier à passer la ligne", () => {
    const { s } = V.dernier, t = s.arrive[s.vainqueur]; s.arrive.forEach((x: number | null, k: number) => { if (k !== s.vainqueur) { expect(x).not.toBeNull(); expect(x!).toBeLessThan(s.tv + 0.01); } });
    expect(t === null || t >= s.tv - 0.05).toBe(true); expect(s.classement[s.classement.length - 1]).toBe(s.vainqueur);
  });
  it("chaque vidéo a la durée demandée, écrite partout pareil, et la couverture est prise avant le départ", () => {
    const B: any = { tres_courte: [12, 30], courte: [17, 40] };
    for (const [nom, x] of Object.entries(V)) {
      const [a, b] = B[x.p.palier]; expect(x.p.duree, nom).toBeGreaterThan(a); expect(x.p.duree, nom).toBeLessThan(b); expect(x.c.duree).toBe(x.s.duree); expect(x.c.sousTitres).toBe("aucun"); expect(x.c.couverture).toBeLessThan(x.s.depart);
      expect(x.b.length).toBe(x.s.nbEch * (4 + 4 * x.s.n)); expect(x.s.nbEch / 60).toBeGreaterThanOrEqual(x.s.duree - 0.1);
    }
    expect(V.cubes.p.palier).toBe("tres_courte"); expect(V.cubes.s.accroche).toBe("Tu mises sur qui ?"); expect(V.cubes.s.coureurs.map((k: any) => k.nom).sort()).toEqual(["Hugo", "Léa", "Nina", "Tom"]);
  });
  it("il se passe toujours quelque chose : le meneur change, un choc ou un obstacle au moins toutes les trois secondes", () => {
    for (const [nom, { s, p }] of Object.entries(V)) {
      const ev = [s.depart, ...s.chocs.map((x: any) => x[0]), ...s.meneurs.map((x: any) => x[0]), ...(Object.values(s.coups) as number[][]).flat(), s.tv].filter((t: number) => t >= s.depart && t <= s.tv).sort((a: number, b: number) => a - b);
      expect(Math.max(...ev.slice(1).map((t: number, i: number) => t - ev[i])), nom).toBeLessThan(3); expect(p.changements, nom).toBeGreaterThanOrEqual(2);
    }
  });
  it("à l'écran, deux noms n'échangent leur place que si le dépassement tient : jamais une demi-seconde l'un sur l'autre", () => {
    for (const [nom, { s, b }] of Object.entries(V)) {
      const pas = 4 + 4 * s.n, rang = (j: number, a: number) => b[j * pas + 7 + a * 4];
      for (let a = 0; a < s.n; a++) { let entre = 0; for (let j = 0; j < s.nbEch; j++) { const f = Math.abs(rang(j, a) - Math.round(rang(j, a))); entre = f > 0.12 ? entre + 1 : 0; expect(entre / 60, `${nom}, ${s.coureurs[a].nom}, ${(j / 60).toFixed(1)} s`).toBeLessThan(0.6); } }
    }
  });
});

describe("la grande descente : les variantes", () => {
  it("six sortes de coureurs, huit décors, trois règles : la page, l'outil et le dessin connaissent les mêmes", () => {
    const CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") + "\nreturn {CLAP_REGLAGES};")().CLAP_REGLAGES.descente, o = py("print(json.dumps([X.SORTES, X.DECORS, X.REGLES, X.OBSTACLES]))");
    expect(Object.keys(CH.coureurs.choix).sort()).toEqual([...o[0]].sort()); expect(Object.keys(CH.decor.choix).sort()).toEqual([...o[1]].sort()); expect(Object.keys(CH.regle.choix).sort()).toEqual([...o[2]].sort());
    const monde = fs.readFileSync(path.join(KIT, "moteur/src/formats/descente-monde.ts"), "utf8"); for (const d of o[1]) expect(monde, d).toMatch(new RegExp(`\\n\\t${d}: \\{`));
    const fiche = fs.readFileSync(path.join(KIT, "recettes/styles/descente.md"), "utf8"); for (const v of o.flat()) expect(fiche, v).toContain("`" + v + "`");
  });
  it("dans une même course, deux coureurs n'ont jamais des couleurs qu'on confond (trois pays rouges : plus personne ne sait lequel est le sien)", () => {
    const r = py(`
R = {}
for sorte in X.SORTES:
    for n in (4, 6, 8):
        pire = 999
        for g in range(30):
            C = X.coureurs_de(sorte, [], n, np.random.default_rng([g, 11])); assert len(C) == n and len({c['nom'] for c in C}) == n
            pire = min([pire] + [X.loin(a['couleur'], b['couleur']) for i, a in enumerate(C) for b in C[:i]])
        R[f'{sorte} {n}'] = round(pire)
print(json.dumps(R))`);
    for (const [k, v] of Object.entries(r)) expect(v as number, k).toBeGreaterThanOrEqual(/ 4$/.test(k) ? 150 : / 6$/.test(k) ? 100 : 75);
  });
  it("sans rien de demandé, une chaîne ne revoit pas tout de suite le même décor, les mêmes coureurs ni la même règle", () => {
    // le vrai programme de l'outil, sur une fausse chaîne, sans refaire le calcul de la course (remplacé par un arrêt)
    const r = py(`
import tempfile; T = pathlib.Path(tempfile.mkdtemp()); (T / 'etat.json').write_text('{}'); commun.dossier_compte = lambda c: T
vus = []
class Stop(Exception): pass
def stop(graine, n, forme, regle, *a, **k): raise Stop(regle)
X.chercher = stop; C0 = X.coureurs_de; prises = {}
def coureurs(sorte, noms, n, r0): prises['coureurs'] = sorte; return C0(sorte, noms, n, r0)
X.coureurs_de = coureurs; choisi = []
for k in range(12):
    sys.argv = ['x', str(T / 'videos' / f'v{k}'), '--graine', str(100 + k), '--compte', 'c']
    try: X.main()
    except Stop as e: choisi.append((prises['coureurs'], str(e)))
    commun.noter_graine('c', 'descente', 100 + k, f'v{k}', 'x', coureurs=choisi[-1][0], regle=choisi[-1][1])
print(json.dumps(choisi))`);
    for (let k = 1; k < r.length; k++) { expect(r[k][0]).not.toBe(r[k - 1][0]); expect(r[k][1]).not.toBe(r[k - 1][1]); }
  });
  it("ce que Clap ne connaît pas est refusé avec les choix possibles, jamais remplacé en silence", async () => {
    const d = path.join(D, "refus"); fs.mkdirSync(d, { recursive: true });
    for (const [a, mot] of [[["--decor", "plage"], "cahier"], [["--obstacles", "pics,volcan"], "plancher"], [["--nombre", "3"], "entre 4 et 8"], [["--coureurs", "drapeaux", "--noms", "France,Narnia,Italie,Japon"], "Narnia"]] as [string[], string][]) {
      const r = await outil(d, "--graine", "3", ...a); expect(r.code, a.join(" ")).not.toBe(0); expect(r.dit).toContain(mot); expect(r.dit).not.toContain("Traceback");
    }
  });
});

describe("la grande descente : le classement de la chaîne ne dit que la vérité", () => {
  it("rien n'est affiché sans une vraie course déjà publiée ; ensuite, seulement celles-là, avec les mêmes coureurs", () => {
    const r = py(`
import tempfile; T = pathlib.Path(tempfile.mkdtemp()); commun.dossier_compte = lambda c: T; D = T / 'videos' / 'n'
R = [('a', 'cubes', 'arrivee', 'Rouge'), ('b', 'cubes', 'elimination', 'Bleu'), ('c', 'cubes', 'arrivee', 'Rouge'), ('d', 'fruits', 'arrivee', 'La pomme'), ('e', 'cubes', 'dernier', 'Vert'), ('n', 'cubes', 'arrivee', 'Rouge')]
for k, (v, s, g, w) in enumerate(R): (T / 'videos').mkdir(exist_ok=True); commun.noter_graine('c', 'descente', k, v, 'x', sorte=s, regle=g, vainqueur=w)
def dit(etat, a={'compte': 'c'}): (T / 'etat.json').write_text(json.dumps({'videos': etat})); return X.palmares(a, D, 'cubes', 'arrivee', ['Rouge', 'Bleu', 'Vert'])
P = {'publiee': '2026-12-20'}
print(json.dumps([dit({}), dit({'a': {}, 'b': {'controle': {}}}), dit({'a': P, 'b': {'publication_auto': {'statut': 'envoyee'}}, 'c': {}, 'd': P, 'e': P, 'n': P}), dit({'a': P}, {})]))`);
    expect(r[0]).toEqual([null, null]); expect(r[1]).toEqual([null, null]); expect(r[3]).toEqual([null, null]);
    expect(r[2]).toEqual([3, [1, 1, 0]]);   // la troisième course : une victoire à Rouge, une à Bleu ; ni la course pas publiée, ni les fruits, ni celle-ci
  });
  it("le nom du vainqueur dans le titre ou le texte TikTok est refusé ; tous les coureurs cités, rien n'est gâché", () => {
    const src = fs.readFileSync(path.join(KIT, "outils/verifier.py"), "utf8"), i = src.indexOf("    if style in ('course', 'descente'):\n        ph = lire_json"), bloc = src.slice(i, src.indexOf("    # la découpe : le nombre final", i));
    const r = py(`
import re, textwrap, tempfile; d = pathlib.Path(tempfile.mkdtemp()); (d / 'physique.json').write_text(json.dumps({'vainqueur': 'Rouge', 'fin': 20, 'coureurs': ['Rouge', 'Bleu', 'Vert']}))
def juge(titre, tiktok, couv=0.5):
    P = []; exec(textwrap.dedent(${JSON.stringify(bloc)}), {'re': re, 'style': 'descente', 'd': d, 'v': {}, 'P': P, 'cfg': {'couverture': couv}, 'textes_de': lambda v: {'titre': titre, 'tiktok': tiktok}, 'lire_json': lambda f, x: json.loads(f.read_text())}); return len(P)
print(json.dumps([juge('Mise sur une couleur', 'Tu avais misé sur qui ?'), juge('Rouge gagne la course !', ''), juge('', 'Incroyable, le rouge'), juge('Rouge, bleu ou vert ?', 'Rouge, Bleu, Vert : choisis'), juge('Mise', '', 21)]))`);
    expect(r).toEqual([0, 1, 1, 0, 1]);
  });
});

describe("la grande descente : le client choisit sa variante", () => {
  it("la page : les trois choix n'apparaissent qu'avec ce style, et partent avec la demande", async () => {
    const o = await ouvrir(avec([], [], (e) => { e.styles = ["descente", "quiz"]; })); o.G.prise_ouverte = true;
    expect(o.html("plateau")).not.toContain("Qui court ?"); o.G.prise_style = "quiz"; expect(o.html("plateau")).not.toContain("Qui court ?");
    o.G.prise_style = "descente"; const h = o.html("plateau"); for (const m of ["Qui court ?", "Dans quel décor ?", "Avec quelle règle ?", "Des cubes avec un visage", "Un volcan", "Le dernier arrivé a perdu", "Pas besoin de thématique pour ce style", "Cette vidéo se fait sans voix", "une course de fruits dans un volcan"]) expect(h).toContain(m); expect(h).not.toContain("t’attend pour la voix");
    o.G.reglage_descente_coureurs = "fruits"; o.G.reglage_descente_decor = "lave"; expect(o.html("plateau")).toMatch(/<option value="fruits" selected>/);
    await o.A.tournerPrise(); expect(o.appels.at(-1)).toMatchObject(["/api/demande", { type: "nouvelle_video", style: "descente", categorie: null, reglages: { coureurs: "fruits", decor: "lave" } }]);
    o.G.prise_style = "quiz"; await o.A.tournerPrise(); expect(o.appels.at(-1)![1]).not.toHaveProperty("reglages");
  });
  it("le serveur ne garde que les réglages qu'il connaît, et seulement pour ce style", () => {
    const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), ligne = S.split("\n").find((l) => l.includes("CH.clapReglages(d.style, d.reglages)"))!, CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") + "\nreturn {clapReglages};")();
    const passe = (d: any) => { new Function("CH", "d", ligne)(CH, d); return d; };
    expect(passe({ type: "nouvelle_video", style: "descente", reglages: { decor: "lave", coureurs: "voitures", regle: ["x"], autre: "rm -rf" } }).reglages).toEqual({ decor: "lave" });
    expect(passe({ type: "nouvelle_video", style: "descente", reglages: { decor: "constructor" } })).not.toHaveProperty("reglages"); expect(passe({ type: "nouvelle_video", style: "descente", reglages: "lave" })).not.toHaveProperty("reglages");
    expect(passe({ type: "nouvelle_video", style: "quiz", reglages: { decor: "lave" } })).not.toHaveProperty("reglages"); expect(passe({ type: "monter", reglages: 1 })).toEqual({ type: "monter", reglages: 1 });
  });
});

// 3.34, refaite le 27 décembre 2026 (« Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je veux une nette amélioration Visuel
// dans tout ») : huit vrais jouets vus d'en haut, une seule toile. Les textes de la toile ont leur double invisible : c'est lui que Clap relit.
const DECORS = ["cahier", "neon", "glace", "lave", "jungle", "bonbon", "espace", "chantier"];
describe.skipIf(!navigateur)("la grande descente : le dessin, dans un vrai navigateur", () => {
  let o: any, nom = ""; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Descente, mecaniqueDescente} from './formats/descente';
      let r = null; const attendre = async () => { for (let k = 0; k < 400 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); };
      let P = {}; window.monter = async (t, p = {}) => { P = p; await chargerPolices(); await document.fonts.ready; r?.unmount(); window.__f = Math.round(t * 30); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); flushSync(() => r.render(<Descente {...P} />)); await attendre(); await new Promise((x) => setTimeout(x, 40)); flushSync(() => r.render(<Descente {...P} />)); };
      const mots = () => [...document.querySelectorAll('[data-film] [data-modele]')];
      window.voir = (t) => { window.__f = Math.round(t * 30); flushSync(() => r.render(<Descente {...P} />)); return {fautes: regarder(document.querySelector('[data-film]')), texte: mots().map((e) => e.textContent).join(' | ')}; };
      window.toutes = (de, a) => { const F = []; for (let f = Math.round(de * 30); f <= Math.round(a * 30); f++) { window.__f = f; try { flushSync(() => r.render(<Descente {...P} />)); } catch (e) { F.push(f + ' : ' + e); if (F.length > 2) break; } } return F; };
      window.places = () => mots().map((e) => { const q = e.getBoundingClientRect(); return {t: e.textContent, x: q.left, x2: q.right, y: q.top, h: q.height}; });
      window.image = (x, y, l, h) => Uint8ClampedArray.from(document.querySelector('canvas').getContext('2d').getImageData(x, y, l, h).data);
      window.M = mecaniqueDescente;`,
    { servir: (u) => { const m = /courante\/medias\/(descente\.(?:json|bin))$/.exec(u); return m ? fs.readFileSync(path.join(dossier(nom), "medias", m[1])) : null; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) fautes.push(m.text().slice(0, 300)); });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  /** une course déjà calculée, avec d'autres coureurs, un autre décor : seul le dessin change, le calcul est le même */
  const variante = (n: string, de: string, plus: any) => { const d = dossier(n); fs.mkdirSync(path.join(d, "medias"), { recursive: true }); const S = { ...V[de].s, ...plus }; fs.writeFileSync(path.join(d, "medias/descente.json"), JSON.stringify(S)); fs.copyFileSync(path.join(dossier(de), "medias/descente.bin"), path.join(d, "medias/descente.bin")); return S; };
  const ouvrir_ = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); await o.p.evaluate((x: number) => (window as any).monter(x), t); };
  const voir = (t: number) => o.p.evaluate((x: number) => (window as any).voir(x), t) as Promise<{ fautes: any[]; texte: string }>;
  const plat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, " "), propre = async () => { expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]); };

  it.each(CAS.map((c) => c[0]))("%s : l'accroche dès la première image, aucun texte caché ou coupé, aucune lueur, le nom du vainqueur jamais avant l'arrivée", async (n) => {
    const { s } = V[n], W = s.coureurs[s.vainqueur].nom, verdict = /gagne !|a survécu !|a perdu !/; await ouvrir_(n);
    const z = await voir(0); for (const m of plat(s.accroche).split(" ")) expect(plat(z.texte)).toContain(m); expect(z.texte).toMatch(/(^| )3( |$)/); expect(z.fautes).toEqual([]);
    let avant: any[] = []; for (let t = 0; t < s.duree - 0.05; t += 0.5) { const x = await voir(t); if (t < s.tv) expect(plat(x.texte), `${t} s`).not.toMatch(verdict); for (const d of x.fautes) if (avant.some((e) => e.q === d.q && e.t === d.t)) throw new Error(`${n}, ${t} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = x.fautes; }
    const fin = await voir(s.duree - 0.1); expect(plat(fin.texte)).toMatch(verdict); expect(plat(fin.texte)).toContain(plat(W)); expect(plat(fin.texte)).toMatch(/Tu avais (misé|trouvé)/); await propre();
  }, 120000);
  // le 27 décembre 2026, une couronne de taille zéro, sur une seule image, arrêtait tout le montage : une vérification toutes les demi-secondes ne la voyait pas
  it.each(CAS.map((c) => c[0]))("%s : toutes les images de la course se dessinent, une par une, sans une seule erreur", async (n) => {
    await ouvrir_(n); expect(await o.p.evaluate((d: number) => (window as any).toutes(0, d), V[n].s.duree - 0.04)).toEqual([]); expect(fautes.splice(0)).toEqual([]);
  }, 170000);
  it("les huit décors : les images de chacun sont là, l'image est peinte jusqu'aux bords du départ à l'arrivée, et deux décors ne se ressemblent jamais", async () => {
    const T: number[][] = []; for (const m of DECORS) {
      for (const f of [`decor-piste_${m}`, `decor-piste_${m}_murs`, `bureau-piste_${m}`, `bureau-piste_${m}_dehors`]) expect(fs.statSync(path.join(KIT, "moteur/public/objets", f + ".webp")).size, f).toBeGreaterThan(9000);
      const s = variante("m-" + m, m === "neon" || m === "lave" ? "fruits" : "cubes", { decor: m }); await ouvrir_("m-" + m);
      for (const t of [0, s.depart + 2, s.tv - 0.4, s.tv + 0.6, s.duree - 0.1]) { const x = await voir(t); expect(x.fautes, `${m}, ${t} s`).toEqual([]);
        const vide = await o.p.evaluate(() => { const w = window as any; let n = 0; for (const [x, y, l, h] of [[0, 0, 3, 1920], [1077, 0, 3, 1920], [0, 0, 1080, 3], [0, 1917, 1080, 3]]) { const A = w.image(x, y, l, h); for (let k = 0; k < A.length; k += 4) if (!A[k] && !A[k + 1] && !A[k + 2]) n++; } return n; }); expect(vide, `${m}, ${t} s : des bords laissés vides`).toBeLessThan(60); }
      T.push(await o.p.evaluate((t: number) => { const w = window as any; w.voir(t); const A = w.image(0, 400, 1080, 1100), S = [0, 0, 0]; for (let k = 0; k < A.length; k += 4) for (let c = 0; c < 3; c++) S[c] += A[k + c]; return S.map((v) => v / (A.length / 4)); }, s.depart + 2)); await propre();
    }
    for (let a = 0; a < T.length; a++) for (let b = 0; b < a; b++) expect(Math.hypot(...T[a].map((v, c) => v - T[b][c])), `${DECORS[a]} et ${DECORS[b]}`).toBeGreaterThan(17);
  }, 170000);
  it("chaque coureur est dessiné là où le calcul le met, avec sa couleur, et ses traces restent derrière lui", async () => {
    const { s, b } = V.cubes, pas = 4 + 4 * s.n; await ouvrir_("cubes"); let vus = 0;
    for (const t of [0.5, s.depart + 1.6, s.depart + 3.3, s.depart + 5.1]) { const q = Math.round(t * 60) * pas, L: { a: number; x: number; y: number }[] = []; for (let a = 0; a < s.n; a++) { const [x, y] = await o.p.evaluate(([cx, cy, z, X, Y, h]: number[]) => (window as any).M.oeilDe({ cx: Math.round(cx), cy: Math.round(cy), z, sx: 0, sy: 0 })(X, Y, h), [b[q], b[q + 1], b[q + 2], b[q + 4 + a * 4], b[q + 5 + a * 4], s.demi * 1.7]) as number[]; if (y > 380 && y < 1360) L.push({ a, x, y }); }
      for (const { a, x, y } of L) { const c = await o.p.evaluate(([t, x, y, d]: number[]) => { const w = window as any; w.voir(t); const A = w.image(Math.round(x - d), Math.round(y - d), 2 * d, 2 * d), R: number[][] = []; for (let k = 0; k < A.length; k += 4) R.push([A[k], A[k + 1], A[k + 2]]); return [0, 1, 2].map((i) => R.map((v) => v[i]).sort((p, q) => p - q)[R.length >> 1]); }, [t, x, y, Math.round(s.demi * 0.7)]) as number[];
        const ecart = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), n = Math.hypot(...v), m = Math.hypot(...c); return Math.hypot(...v.map((w, i) => w / n - c[i] / m)); }, E = s.coureurs.map((k: any) => ecart(k.couleur)); expect(E.indexOf(Math.min(...E)), `${s.coureurs[a].nom} à ${t} s, ${c}`).toBe(a); vus++; } }
    expect(vus).toBeGreaterThan(9);
    const e = await o.p.evaluate(([t0, y]: number[]) => { const w = window as any; w.voir(t0); const A = w.image(150, y, 780, 60); let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.max(A[k], A[k + 1], A[k + 2]) - Math.min(A[k], A[k + 1], A[k + 2]) > 90) n++; return n; }, [s.depart + 1.9, 420]) as number; expect(e, "des traits de crayon de couleur sur le papier").toBeGreaterThan(400);
  }, 90000);
  it("la même image, qu'on y arrive d'un coup ou une image sur deux (le montage se partage entre deux fenêtres), même pendant un plancher qui casse ou un éliminé", async () => {
    for (const [n, t] of [["cubes", (Object.values(V.cubes.s.casse)[0] as number ?? V.cubes.s.tv) + 0.3], ["billes", (V.billes.s.elimine.filter((x: any) => x !== null).sort((a: number, b: number) => a - b)[0] as number) + 0.3]] as [string, number][]) {
      const f = Math.round(t * 30); await ouvrir_(n);
      const e = await o.p.evaluate(async (f: number) => { const w = window as any; for (let k = Math.max(f % 2, f - 60); k <= f; k += 2) w.voir(k / 30); const A = w.image(0, 0, 1080, 1920); await w.monter(f / 30); w.voir(f / 30); const B = w.image(0, 0, 1080, 1920); let d = 0; for (let k = 0; k < A.length; k++) if (Math.abs(A[k] - B[k]) > 3) d++; return d; }, f); expect(e, n).toBe(0);
    }
  }, 90000);
  it("un cube qui se pose sur le côté redresse son visage ; tant qu'il roule, son visage tourne avec lui", async () => {
    await ouvrir_("cubes"); const R = await o.p.evaluate(() => { const w = window as any, Q = Math.PI / 2, fin = (a: number) => { const A = (q: number) => (q < 60 ? (a * q) / 60 : a), X = w.M.redresser(200, A); return { roule: Math.max(...Array.from({ length: 58 }, (_, q) => Math.abs(X[q]))), pose: Math.abs(Math.atan2(Math.sin(a + X[199]), Math.cos(a + X[199]))), saut: Math.max(...Array.from({ length: 199 }, (_, q) => Math.abs(X[q + 1] - X[q]))) }; }; return [Q, 2 * Q, 3 * Q, -Q, 5 * Q + 0.2, 0.3].map(fin); }) as { roule: number; pose: number; saut: number }[];
    for (const x of R) { expect(x.pose).toBeLessThan(0.98); expect(x.saut, "au plus un demi-tour, jamais une toupie").toBeLessThan(0.33); } for (const x of R.slice(1, 5).filter((_, i) => i !== 2)) expect(x.roule, "pendant qu'il roule").toBe(0);
  }, 60000);
  it("l'accroche se coupe à la fin d'une phrase, jamais après son premier mot", async () => {
    await ouvrir_("cubes"); const L = await o.p.evaluate(() => ["Choisis avant le départ. Trop tard après !", "Mise sur une couleur. Interdit de changer !", "Un seul survivra. Lequel ?"].map((x) => (window as any).M.enLignes(x, "Lilita", 400, 880, 322, 112, 3).L)) as string[][];
    for (const l of L) { expect(l.some((x, i) => i < l.length - 1 && /[.]$/.test(x)), l.join(" / ")).toBe(true); for (const x of l) expect(x, l.join(" / ")).not.toMatch(/[.!?] \S+$/); }
  }, 60000);
  it("des noms longs, huit coureurs, une question du client : tout tient entre les bords", async () => {
    const C = ["Maximilien", "Anne-Charlotte", "Zoé", "Jean-Baptiste", "Clémentine", "Bartholomé"], s = variante("longs", "fruits", { sorte: "prenoms", accroche: "Un seul de ces six prénoms arrivera entier tout en bas, lequel choisis-tu ?", coureurs: V.fruits.s.coureurs.map((k: any, i: number) => ({ nom: C[i], couleur: k.couleur })), dits: [{ t: V.fruits.s.depart + 2, texte: "Anne-Charlotte double tout le monde d'un coup !", k: 1 }] });
    await ouvrir_("longs"); await o.p.evaluate(() => (window as any).monter(0, { question: "Et toi, tu avais tout misé sur quel prénom avant le départ ?" })); let avant: any[] = [];
    for (let t = 0; t < s.duree - 0.05; t += 0.4) { const x = await voir(t); for (const d of x.fautes) if (avant.some((e) => e.q === d.q && e.t === d.t)) throw new Error(`${t.toFixed(1)} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = x.fautes; const P = await o.p.evaluate(() => (window as any).places()) as any[]; for (const q of P) { expect(q.x, `${q.t}, ${t.toFixed(1)} s`).toBeGreaterThan(20); expect(q.x2, `${q.t}, ${t.toFixed(1)} s`).toBeLessThan(1060); } }
    expect(plat((await voir(s.duree - 0.1)).texte)).toContain("tu avais tout misé"); expect(fautes.splice(0)).toEqual([]);
  }, 120000);
  it("le classement de la chaîne : chaque nom et son nombre de victoires sur une seule ligne, entre les bords et les boutons, et la victoire du jour s'ajoute sous les yeux", async () => {
    const S = variante("saison", "cubes", { numero: 9, palmares: V.cubes.s.coureurs.map((_: any, k: number) => (k === V.cubes.s.vainqueur ? 4 : 12 - k)) });
    const W = S.coureurs[S.vainqueur].nom, noms = S.coureurs.map((k: any) => k.nom), pilules = async () => (await o.p.evaluate(() => (window as any).places()) as any[]).filter((x) => noms.some((n: string) => new RegExp("^" + n + " [0-9]+$").test(plat(x.t))));
    await ouvrir_("saison"); expect(plat((await voir(S.depart + 2)).texte)).toContain("Course n° 9"); await voir(S.tv + 1.38); expect((await pilules()).map((x) => plat(x.t))).toContain(W + " 4");
    const fin = await voir(S.duree - 0.1); expect(fin.fautes).toEqual([]); expect(plat(fin.texte)).toContain("Victoires depuis le début"); const L = await pilules(); expect(L.map((x) => plat(x.t))).toContain(W + " 5"); expect(L.length).toBeGreaterThanOrEqual(3);
    for (const x of L) { expect(x.h, x.t).toBeLessThan(66); expect(x.x, x.t).toBeGreaterThan(60); expect(x.x2, x.t).toBeLessThan(955); } const y = L.map((x) => Math.round(x.y)); expect(new Set(y).size, "une seule ligne").toBe(1);
  }, 60000);
});

it("la recette et la page disent ce qu'on voit, et interdisent d'ajouter une lueur", () => {
  const r = fs.readFileSync(path.join(KIT, "recettes/styles/descente.md"), "utf8").replace(/\s+/g, " "); expect(r).toContain("Jamais de lueur, de halo ni de rayon"); for (const m of ["crayons de couleur", "un flipper", "glaçons", "cornes d'ivoire", "bambous", "sucres d'orge", "nez de fusée", "tubes d'échafaudage"]) expect(r).toContain(m);
  const CH = new Function(fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8") + "\nreturn {CLAP_REGLAGES};")().CLAP_REGLAGES.descente; expect(CH.decor.choix.neon).toBe("Un flipper"); expect(Object.keys(CH.decor.choix)).toEqual(expect.arrayContaining(DECORS));
});
