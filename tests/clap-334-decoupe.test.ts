import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { INTERIEURS } from "../fabrique-videos/kit/moteur/src/formats/decoupe/chairs";
import { lesCoupes, placeLame } from "../fabrique-videos/kit/moteur/src/formats/decoupe/couteau";
import { casesDe } from "../fabrique-videos/kit/moteur/src/formats/decoupe/morceaux";
import { guetter, KIT, lueurs, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : la découpe satisfaisante refaite (« je veux une nette amélioration Visuel dans tout pas juste un fond ») : une vraie cuisine, un vrai
// couteau, et chaque morceau peint avec son bout de peau et sa chair. Le vrai outil tourne sur de faux dossiers, le vrai dessin dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-decoupe-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), PH = path.join(KIT, "outils/physique"), OBJ = path.join(MOTEUR, "public/objets/decoupe"), ENV = { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" };
const python = (a: string[], temps = 110000) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", ["-W", "ignore", ...a], { cwd: KIT, timeout: temps, maxBuffer: 1 << 26, env: ENV }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const outil = (n: string, ...a: string[]) => python([path.join(PH, "decoupe.py"), path.join(D, n), ...a]);
const calcul = async (code: string) => { const r = await python(["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(PH)})\nimport numpy as np, decoupe as d, musique\n${code}`]); expect(r.code, r.dit.slice(-600)).toBe(0); return JSON.parse(r.dit.trim().split("\n").pop()!); };
const forme = (o: string) => lire(path.join(OBJ, `${o}.json`)) as { R: [number, number, number]; rayons: number[] };
const CAS: [string, string, string, string][] = [["pomme", "31", "mer", "nakiri"], ["gateau", "11", "chef", "chef"], ["terre", "5", "campagne", "nakiri"], ["concombre", "8", "marche", "chef"], ["savon", "9", "jardin", "nakiri"]];
const S: Record<string, any> = {}, suite: any[] = [];

beforeAll(async () => {
  fs.mkdirSync(path.join(D, "chaine")); const faire = async ([o, g, c, k]: (typeof CAS)[number]) => { const r = await outil(o, "--objet", o, "--graine", g, "--cuisine", c, "--couteau", k, "--duree", "tres_courte"); expect(r.code, `${o} ${r.dit.slice(-500)}`).toBe(0); S[o] = lire(path.join(D, o, "medias/decoupe.json")); };
  await Promise.all([(async () => { for (const c of CAS) await faire(c); })(), (async () => { for (let i = 0; i < 7; i++) { const r = await outil(`suite${i}`, "--compte", path.join(D, "chaine"), "--duree", "tres_courte"); expect(r.code, r.dit.slice(-500)).toBe(0); suite.push(lire(path.join(D, `suite${i}`, "medias/decoupe.json"))); } })()]);
  // une vidéo calculée avant la 3.34 : ni version, ni partage des coupes, ni couteau, et une ambiance d'avant
  const v = JSON.parse(JSON.stringify(S.pomme)); for (const k of ["version", "couteau"]) delete v[k]; v.ambiance = "ardoise"; v.accroche = "À ton avis, combien de cubes dans une pomme ?"; for (const m of v.manches) { delete m.axes; m.cubes = 1; }
  fs.mkdirSync(path.join(D, "vieille/medias"), { recursive: true }); fs.writeFileSync(path.join(D, "vieille/medias/decoupe.json"), JSON.stringify(v)); S.vieille = v;
}, 300000);

describe("ce que calcule l'outil", () => {
  it("une chaîne ne revoit ni le même objet, ni la même cuisine, ni le même couteau d'une vidéo à l'autre", () => {
    expect(new Set(suite.map((x) => x.objet)).size).toBe(suite.length); suite.forEach((x, i) => { expect(suite.slice(Math.max(0, i - 3), i).map((y) => y.ambiance), `vidéo ${i + 1}`).not.toContain(x.ambiance); if (i) expect(x.couteau).not.toBe(suite[i - 1].couteau); });
  });

  it("le nombre annoncé est exactement celui des morceaux qu'on voit, pour chaque objet, de quelques gros à des milliers", async () => {
    const N = [1, 2, 3, 5, 9, 17, 31], r = await calcul(`print(json.dumps({o: [[d.axes_de(o, n), d.nombre_morceaux(o, d.axes_de(o, n))] for n in ${JSON.stringify(N)}] for o in d.OBJETS}))`) as Record<string, [[number, number, number], number][]>;
    expect(Object.keys(r).sort()).toEqual(Object.keys(INTERIEURS).sort());
    for (const [o, L] of Object.entries(r)) L.forEach(([axes, n], i) => { const F = forme(o), c = casesDe(F, axes); expect(c.n, `${o} ${axes}`).toBe(n); expect(axes.reduce((a, b) => a + b), "le nombre de coupes ne change pas").toBe(3 * N[i]); if (N[i] >= 9) expect(Math.max(...c.s) / Math.min(...c.s), `${o} : des dés, pas des bâtons`).toBeLessThan(1.3); });
    for (const x of [...CAS.map((c) => S[c[0]]), ...suite]) for (const m of x.manches) { expect(m.cubes).toBe(casesDe(forme(x.objet), m.axes).n); expect(m.coupes).toBe(m.axes.reduce((a: number, b: number) => a + b)); }
  }, 120000);

  it("l'objet, la cuisine et le couteau se demandent en français ; ce qui n'existe pas s'arrête et donne la liste", async () => {
    const r = await calcul(`def dit(*a):
  try: return d.lequel(*a)
  except SystemExit as e: return 'NON ' + str(e)
print(json.dumps([dit(x, d.OBJETS, 'Objet inconnu') for x in ('Citron vert', 'la Terre', 'une Pastèque', "un oignon rouge", 'Gâteau arc-en-ciel', 'kiwis', 'planète', 'ananas')] + [dit('Marché', d.CUISINES, 'Cuisine inconnue')]))`);
    expect(r.slice(0, 7)).toEqual(["citronvert", "terre", "pasteque", "oignon", "gateau", "kiwi", "terre"]); expect(r[7]).toMatch(/^NON Objet inconnu « ananas ».*pomme, orange/); expect(r[8]).toBe("marche");
  });

  it("la vidéo est exactement celle de l'image d'accroche choisie, même si la chaîne a monté autre chose entre-temps", async () => {
    // le montage de l'image est remplacé par une image vide : c'est le calcul qu'on regarde (la vraie image est faite par outils/rendu.py)
    const c = path.join(D, "client"), v = path.join(c, "videos/v1"); fs.mkdirSync(v, { recursive: true }); fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ videos: { v1: { duree: "tres_courte" } } }));
    const r = await calcul(`import pathlib
from PIL import Image
vrai = d.subprocess.run
def monter(cmd, **k):
  if not str(cmd[1]).endswith('rendu.py'): return vrai(cmd, **k)
  T = pathlib.Path(cmd[2]); (T / 'images').mkdir(); Image.new('RGB', (9, 16)).save(T / 'images' / 'image-1.jpg')
d.subprocess.run = monter; C, V = ${JSON.stringify(c)}, ${JSON.stringify(v)}; vu = []
def lancer(*a): sys.argv = ['decoupe.py', V, '--compte', C, *a]; d.main()
for i, (o, q) in enumerate((('savon', 'Jusqu’à 42 coups de couteau. Combien de morceaux ?'), ('terre', ''), ('kiwi', ''))): lancer('--objet', o, '--apercu', f'{V}/accroche-{i + 1}.png', *(['--accroche', q] if q else []))
rien = d.commun.registre(C).get('decoupe', [])
for i in range(3): d.commun.noter_graine(C, 'decoupe', 900 + i, f'autre{i}', 'orange, 4 manches', cuisine=d.CUISINES[i], couteau='chef')
for i in (1, 2, 3): lancer('--comme', f'{V}/accroche-{i}.png'); vu.append([json.loads(pathlib.Path(f'{V}/accroche-{i}.json').read_text()), json.loads(pathlib.Path(f'{V}/medias/decoupe.json').read_text())])
lancer('--comme', f'{V}/accroche-2.png', '--accroche', 'La Terre, coupée en morceaux ?'); vu.append(json.loads(pathlib.Path(f'{V}/medias/decoupe.json').read_text()))
print(json.dumps([rien, vu, len(d.commun.registre(C)['decoupe'])]))`);
    expect(r[0], "un aperçu ne se note pas").toEqual([]); for (const [image, video] of r[1].slice(0, 3)) expect(video).toEqual(image); expect(r[1][0][1].manches.map((m: any) => m.coupes).pop()).toBe(42); expect(r[1][0][1].manches, "la durée de la vraie vidéo").toHaveLength(4);
    expect({ ...r[1][3], accroche: "" }).toEqual({ ...r[1][1][0], accroche: "" }); expect(r[1][3].accroche).toBe("La Terre, coupée en morceaux ?"); expect(r[2], "la vidéo est notée une fois").toBe(4);
    const sans = await outil("sans", "--comme", path.join(D, "rien.png")); expect(sans.code).not.toBe(0); expect(sans.dit).toContain("Pas de fiche à côté de cette image");
  }, 120000);

  it("la Terre vient de vraies photos : leur crédit est prêt pour la description, le même que celui des cartes", () => {
    const credit = fs.readFileSync(path.join(KIT, "outils/carte.py"), "utf8").match(/'eox': '([^']+CC BY 4\.0)'/)![1]; expect(fs.readFileSync(path.join(D, "terre/medias/CREDITS.txt"), "utf8").trim()).toBe(credit); expect(fs.existsSync(path.join(D, "pomme/medias/CREDITS.txt"))).toBe(false);
    expect(fs.readFileSync(path.join(KIT, "recettes/styles/decoupe.md"), "utf8")).toContain("medias/CREDITS.txt");
  });

  it("un nombre de coupes écrit dans l'accroche est tenu, pour chaque objet et chaque durée, ou refusé avec ceux qui sont possibles", async () => {
    const r = await calcul(`R = []
for o in d.OBJETS:
  for p, (t, k) in d.PALIERS.items():
    try: d.suite_manches(o, k, np.random.default_rng(1), t, 10 ** 6)
    except SystemExit as e: m = [int(x) for x in d.re.search(r'de (\\d+) à (\\d+)', str(e)).groups()]
    for n in (m[0], m[1], (m[0] + m[1]) // 6 * 3):
      for g in (1, 2): S = d.suite_manches(o, k, np.random.default_rng(g), t, n); R.append([o, p, n, S, k, round(min(x / (3 * y) for x, y in zip(d.repartir(S, t), S)), 4), 3 * d.plafond(o)])
print(json.dumps([R, d.PAS_MIN, [d.nombres_dits(x) for x in ('Jusqu’à 1 05 coups de couteau', '6 manches, 120 coupes.', 'Combien de morceaux ?', 'Un seul coup de couteau ?', 'En 20 secondes ?')]]))`) as any;
    for (const [o, p, n, suite, k, pas, haut] of r[0]) { const q = `${o}, ${p}, ${n}`; expect(suite, q).toHaveLength(k); expect(3 * suite[k - 1], q).toBe(n); expect(n, q).toBeLessThanOrEqual(haut); suite.forEach((x: number, i: number) => i && expect(x, q).toBeGreaterThan(suite[i - 1])); expect(pas, q).toBeGreaterThanOrEqual(r[1] - 1e-4); }
    expect(r[2]).toEqual([{ coupes: 105 }, { manches: 6, coupes: 120 }, {}, {}, {}]);
    for (const [q, dit] of [["Jusqu’à 900 coups de couteau ?", /annonce 900 coupes.*de \d+ à \d+, toujours un multiple de 3/], ["7 manches. Combien de morceaux ?", /annonce 7 manches.*en a 4/]] as const) { const x = await outil("faux", "--objet", "pomme", "--duree", "tres_courte", "--accroche", q); expect(x.code, q).not.toBe(0); expect(x.dit).toMatch(dit); }
  }, 120000);

  it("tout ce qu'il faut est livré : la photo, la peau et la forme de chaque objet, les cuisines, les enseignes et les couteaux", async () => {
    const r = await calcul(`print(json.dumps([list(d.OBJETS), d.CUISINES, d.COUTEAUX]))`), code = fs.readFileSync(path.join(MOTEUR, "src/formats/decoupe.tsx"), "utf8"), paires = [...code.match(/CUISINES: Record<string, NomEnseigne> = \{([^}]+)\}/)![1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]);
    expect(paires.map((p) => p[0])).toEqual(r[1]); expect(code).toContain(`COUTEAUX = ['${r[2].join("', '")}']`);
    const F = [...r[0].flatMap((o: string) => [`${o}.webp`, `${o}-peau.webp`, `${o}.json`]), ...paires.flatMap(([c, e]) => [`cuisine-${c}.webp`, `enseigne-${e}.webp`]), ...r[2].flatMap((k: string) => ["x", "y", "z"].map((s) => `lame-${k}-${s}.webp`)), "lames.json", "lumiere.json"];
    for (const f of F) expect(fs.existsSync(path.join(OBJ, f)), f).toBe(true); expect(fs.readdirSync(OBJ).filter((f) => !F.includes(f)), "rien d'inutile").toEqual([]);
    const recette = fs.readFileSync(path.join(KIT, "recettes/styles/decoupe.md"), "utf8"); for (const x of r.flat()) expect(recette, x).toContain(`\`${x}\``);
  });

  it("chaque coup de lame s'entend au moment où il se voit : la lame touche la planche, puis remonte", async () => {
    const r = await calcul(`L = []; P = musique.Piste.poser
def poser(self, t, x, *a, **k): L.append([float(t), round(float(k.get('pan', 0)), 4)]) if 'pan' in k else None; return P(self, t, x, *a, **k)
musique.Piste.poser = poser; d.calculer(${JSON.stringify(path.join(D, "son"))}, {'graine': 11, 'objet': 'gateau', 'cuisine': 'chef', 'couteau': 'chef', 'duree': 'tres_courte'}, noter=False); print(json.dumps(L))`) as [number, number][];
    const x = S.gateau, F = forme("gateau"), C = x.manches.flatMap((m: any) => lesCoupes(m.axes, F.R, x.debutCoupes, m.dc).map((c) => ({ ...c, m }))); expect(r).toHaveLength(C.length);
    C.forEach((c: any, i: number) => {
      const s = c.m.debut + c.tc - r[i][0]; expect(s, `coup ${i + 1}`).toBeGreaterThanOrEqual(-0.001); expect(s).toBeLessThanOrEqual(0.0705); if (c.axe === 0) expect(r[i][1]).toBeCloseTo((c.v / F.R[0]) * 0.5, 2);
      const G = { L: lesCoupes(c.m.axes, F.R, x.debutCoupes, c.m.dc), R: F.R, premiere: c.m === x.manches[0] }, bas = placeLame(G, c.tc)!; expect(bas.axe).toBe(c.axe); expect(bas.p).toBeCloseTo(c.v, 1); if (c.axe !== 1) { expect(bas.h, "elle touche la planche").toBeLessThan(0.12); expect(Math.max(...[-0.5, 0.5].map((k) => placeLame(G, c.tc + k * c.d)?.h ?? 9)), "elle se relève").toBeGreaterThan(F.R[1]); }
    });
  }, 60000);
});

describe.skipIf(!navigateur)("le dessin, dans un vrai navigateur", () => {
  let o: any, nom = "pomme"; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Decoupe, mecaniqueDecoupe as M} from './formats/decoupe'; import {balayer, peindreScene, ZONE} from './formats/decoupe/scene';
      let r = null; const attendre = async () => { for (let k = 0; k < 900 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); }, rendre = (f) => { window.__f = f; flushSync(() => r.render(<Decoupe />)); }, C = () => document.querySelector('[data-film] canvas');
      const signer = (x = 0, y = 0, l = 1080, h = 1920) => { const u = new Uint32Array(C().getContext('2d').getImageData(x, y, l, h).data.buffer); let k = 2166136261; for (let i = 0; i < u.length; i++) k = Math.imul(k ^ u[i], 16777619); return k >>> 0; };
      window.monter = async (t) => { await chargerPolices(); await document.fonts.ready; r?.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); const f = Math.round(t * 30); rendre(f); await attendre(); rendre(f); await attendre(); rendre(f); return [C().width, C().height, document.querySelectorAll('[data-film] canvas').length]; };
      window.signes = (T, ...z) => T.map((t) => { rendre(Math.round(t * 30)); return signer(...z); });
      window.fautes = (t) => { rendre(Math.round(t * 30)); return regarder(document.querySelector('[data-film]')); };
      const mots = () => [...document.querySelectorAll('[data-film] [data-modele]')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim());
      window.ecrits = (t) => { rendre(Math.round(t * 30)); return [...document.querySelectorAll('[data-film] [data-modele]')].map((e) => { const q = e.getBoundingClientRect(); return [e.textContent.replace(/\\s+/g, ' ').trim(), Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }); };
      // les images de a à b : ce que disent les compteurs
      window.toutes = (a, b, pas) => { const L = []; for (let f = a; f < b; f += pas) { rendre(f); const m = mots(); L.push([f, Number(m[3]), Number(m[4]), m[0]]); } return {L, faute: window.__faute || ''}; };
      // le tas de chaque manche, posé puis poussé par la lame : combien de points sont peints tout en bas ou tout en haut de la zone (là où un morceau serait coupé net)
      window.bords = (S) => { const D = [0, 1, 2].map(() => new Uint8ClampedArray(ZONE.l * ZONE.h * 4)), n = (d) => { let k = 0; for (const j of [0, ZONE.h - 1]) for (let i = 0; i < ZONE.l; i++) if (d[(j * ZONE.l + i) * 4 + 3] > 24) k++; return k; }, B = M.dresser(S); return S.manches.map((m, i) => { const P = M.manche(S, B, i), V = M.camera(S, i, m.duree - .05, P.C); let k = 0;
        peindreScene(V, B.L, B.O, P.M, P.X, P.T, {t: 3, faites: [99, 99, 99], haut: 0, ecrase: 0}, D[0]); k += n(D[0]); for (let x = 2.2; x > -4.5; x -= .55) { balayer(V, B.L, B.O, P.M, P.X, x, D[0], D[1], D[2]); for (const d of D) k += n(d); } return k; }); };`,
    { servir: (u: string) => /medias\/decoupe\.json$/.test(u) ? fs.readFileSync(path.join(D, nom, "medias/decoupe.json")) : null });
    o.p.on("pageerror", (e: any) => fautes.push(String(e).slice(0, 400))); await o.p.setViewportSize({ width: 1080, height: 1920 });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const dans = <T,>(f: string, ...a: unknown[]): Promise<T> => o.p.evaluate(([g, z]: [string, unknown[]]) => (window as any)[g](...z), [f, a]);
  const ouvrir = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); return dans<number[]>("monter", t); };
  const propre = async () => { expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]); };
  const TOUS = [...CAS.map((c) => c[0]), "vieille"];

  it.each(TOUS)("toute la vidéo, %s : les compteurs disent vrai à chaque image, le total n'apparaît qu'à la fin, rien n'est coupé net, aucune lueur", async (n) => {
    expect(await ouvrir(n)).toEqual([1080, 1920, 1]); const s = S[n], F = Math.floor(s.duree * 30), r: any = await dans("toutes", 0, F, process.env.TOUT ? 1 : n === "pomme" ? 2 : 7); expect(r.faute).toBe(""); expect(await dans("bords", s), "des morceaux coupés net au bord de la zone peinte").toEqual(s.manches.map(() => 0));
    const der = s.manches[s.manches.length - 1], total = n === "vieille" ? casesDe(forme("pomme"), [der.n, der.n, der.n]).n : der.cubes; let avant = -1, manche = -1;
    for (const [f, coupes, morceaux, titre] of r.L as [number, number, number, string][]) {
      const t = f / 30, i = Math.max(0, s.manches.findIndex((m: any) => t < m.debut + m.duree)), m = s.manches[i], u = t - m.debut; if (i !== manche) { manche = i; avant = -1; }
      if (!i || u >= 0.27) { const C = lesCoupes(m.axes || [m.n, m.n, m.n], forme(s.objet).R, s.debutCoupes, m.dc); expect(coupes, `${n}, image ${f}`).toBe(C.filter((c) => c.tc <= u + 1e-9).length); expect(morceaux).toBeGreaterThanOrEqual(avant); avant = morceaux; if (u < m.accord) expect(morceaux).toBe(0); if (u > m.accord + m.vague + 0.09 && n !== "vieille") expect(morceaux).toBe(m.cubes); }
      if (t < der.debut + der.accord) expect(morceaux, "le total trop tôt").toBeLessThan(total); expect(titre.replace(/\s/g, "")).toBe((t < s.duree - 2.2 + 0.22 ? s.accroche : s.fin).replace(/\s/g, ""));
    }
    expect((r.L as number[][])[r.L.length - 1][2]).toBe(total); await propre();
  }, 420000);

  it.each(["gateau", "vieille"])("une image ne dépend pas de celles peintes avant elle (deux onglets se partagent la vidéo), %s", async (n) => {
    const m = S[n].manches, T = [0, 1.1, m[0].accord + 0.25, m[1].debut - 0.05, m[1].debut + 0.1, m[1].debut + 0.3, m[2].debut + 1.2, m[3].debut + m[3].accord + 0.3, S[n].duree - 1.95, S[n].duree - 0.1]; await ouvrir(n); const droit = await dans<number[]>("signes", T); expect(new Set(droit).size).toBe(T.length);
    await ouvrir(n, 9); const envers = await dans<number[]>("signes", [...T].reverse()); expect(envers.reverse()).toEqual(droit); await propre();
  }, 240000);

  it("le couteau et la planche bougent, l'enseigne reste en place ; elle se retourne une seule fois, pour le mot de la fin", async () => {
    await ouvrir("terre"); const s = S.terre, titre = [150, 180, 780, 120], vues = await dans<number[]>("signes", s.manches.flatMap((m: any) => [m.debut + 0.35, m.debut + m.accord + 0.2]).filter((t: number) => t > 0.5 && t < s.duree - 2.3), ...titre); expect(vues.length).toBeGreaterThan(4); expect(new Set(vues).size, "la question ne bouge pas").toBe(1);
    const tour = await dans<number[]>("signes", [s.duree - 2.05, s.duree - 1.9, s.duree - 1.6, s.duree - 0.1], ...titre); expect(tour[0]).not.toBe(vues[0]); expect(tour[1]).not.toBe(tour[2]); expect(tour[3]).toBe(tour[2]); expect(tour[2]).not.toBe(vues[0]);
  }, 60000);

  it.each(TOUS)("les textes, %s : entiers, sur l'enseigne, loin des boutons de l'application", async (n) => {
    await ouvrir(n); const s = S[n]; for (const t of [0, s.manches[1].debut + 1, s.duree - 0.2]) { expect(await dans("fautes", t), `${n} à ${t} s`).toEqual([]); const E = await dans<[string, number, number, number, number][]>("ecrits", t); expect(E).toHaveLength(5); for (const [x, g, h, d, b] of E) { expect(g, x).toBeGreaterThan(90); expect(d, x).toBeLessThan(990); expect(h, x).toBeGreaterThan(140); expect(b, x).toBeLessThan(470); } }
    await propre();
  }, 60000);
});
