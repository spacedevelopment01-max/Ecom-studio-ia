import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { instant } from "../fabrique-videos/kit/moteur/src/formats/pixels/geste";
import { poseA } from "../fabrique-videos/kit/moteur/src/formats/pixels/lame";
import { bords, contact, HAUT, place, projeter, type Etape } from "../fabrique-videos/kit/moteur/src/formats/pixels/table";
import { guetter, KIT, lueurs, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Devine l'image en pixels » refait (« je veux une nette amélioration Visuel dans tout pas juste un fond ») : une vraie table, un vrai couteau,
// un pavé de matière. Le vrai outil tourne sur de faux dossiers, le vrai dessin dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pixels-334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), PH = path.join(KIT, "outils/physique"), OBJ = path.join(MOTEUR, "public/objets/pixels"), ENV = { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" };
const python = (a: string[], temps = 110000) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", ["-W", "ignore", ...a], { cwd: KIT, timeout: temps, maxBuffer: 1 << 26, env: ENV }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const outil = (n: string, ...a: string[]) => python([path.join(PH, "pixels.py"), path.join(D, n), ...a]);
const calcul = async (code: string) => { const r = await python(["-c", `import sys, json, pathlib; sys.path.insert(0, ${JSON.stringify(PH)})\nimport numpy as np, pixels as p, commun, musique\n${code}`]); expect(r.code, r.dit.slice(-600)).toBe(0); return JSON.parse(r.dit.trim().split("\n").pop()!); };
const PHOTO = path.join(D, "photo.png"), CLAIRE = path.join(D, "claire.png"), SOMBRE = path.join(D, "sombre.png");
type Cas = [nom: string, photo: string, options: string[]];
const CAS: Cas[] = [
  ["confiserie", PHOTO, ["--reponse", "Une montgolfière !", "--question", "Devine ce qui vole", "--couteau", "confiseur", "--graine", "11"]],
  ["savonnerie", SOMBRE, ["--reponse", "Un hibou", "--question", "Tu le reconnais ?", "--couteau", "sujihiki", "--graine", "12"]],
  ["gouter", CLAIRE, ["--reponse", "Des pancakes !", "--question", "Devine le petit-déjeuner", "--couteau", "confiseur", "--graine", "13"]],
  ["mosaique", PHOTO, ["--reponse", "Un moaï de l’île de Pâques !", "--question", "Quel monument ?", "--couteau", "sujihiki", "--graine", "14"]],
  ["chocolaterie", PHOTO, ["--reponse", "Une chouette !", "--question", "Devine l’animal avant 1 000 pixels", "--couteau", "sujihiki", "--graine", "15"]],
  ["bricolage", SOMBRE, ["--reponse", "Une chèvre", "--chute", "La chèvre du lundi matin", "--question", "Devine l’animal", "--couteau", "confiseur", "--graine", "16"]],
];
const S: Record<string, any> = {}, suite: any[] = [];

beforeAll(async () => {
  await calcul(`from PIL import Image, ImageDraw
def photo(f, fond, objet, coin):
    im = Image.new('RGB', (900, 1200), fond); g = ImageDraw.Draw(im); g.ellipse((150, 300, 750, 900), fill=objet); g.rectangle((0, 150, 260, 420), fill=coin); im.save(f)
photo(${JSON.stringify(PHOTO)}, (60, 110, 190), (214, 92, 40), (240, 206, 70)); photo(${JSON.stringify(CLAIRE)}, (246, 246, 242), (240, 190, 60), (255, 255, 255)); photo(${JSON.stringify(SOMBRE)}, (14, 18, 16), (92, 62, 44), (30, 44, 30)); print(1)`);
  fs.mkdirSync(path.join(D, "chaine")); const faire = async ([n, photo, o]: Cas) => { const r = await outil(n, "--image", photo, "--table", n, "--duree", "tres_courte", ...o); expect(r.code, `${n} ${r.dit.slice(-500)}`).toBe(0); S[n] = lire(path.join(D, n, "medias/pixels.json")); };
  await Promise.all([(async () => { for (const c of CAS) await faire(c); })(), (async () => { for (let i = 0; i < 7; i++) { const r = await outil(`suite${i}`, "--image", PHOTO, "--reponse", `Un essai ${i}`, "--compte", path.join(D, "chaine"), "--duree", "tres_courte"); expect(r.code, r.dit.slice(-500)).toBe(0); suite.push(lire(path.join(D, `suite${i}`, "medias/pixels.json"))); } })()]);
  // une vidéo calculée avant la 3.34 : ni version, ni couteau, et une planche au lieu d'une table
  const v = JSON.parse(JSON.stringify(S.confiserie)); delete v.version; delete v.couteau; v.ambiance = "noyer"; v.balancement = 1.2; fs.mkdirSync(path.join(D, "vieille/medias"), { recursive: true }); fs.writeFileSync(path.join(D, "vieille/medias/pixels.json"), JSON.stringify(v)); for (const f of ["pixels.bin", "pixels.jpg"]) fs.copyFileSync(path.join(D, "confiserie/medias", f), path.join(D, "vieille/medias", f)); S.vieille = v;
}, 300000);

describe("ce que calcule l'outil", () => {
  it("une chaîne ne revoit ni la même table, ni le même couteau d'une vidéo à l'autre", () => {
    suite.forEach((x, i) => { expect(suite.slice(Math.max(0, i - 3), i).map((y) => y.ambiance), `vidéo ${i + 1}`).not.toContain(x.ambiance); if (i) expect(x.couteau).not.toBe(suite[i - 1].couteau); }); expect(new Set(suite.map((x) => x.ambiance)).size).toBeGreaterThanOrEqual(4);
  });

  it("la table et le couteau se demandent en français ; ce qui n'existe pas, un texte trop long ou une photo absente s'arrête et dit quoi faire", async () => {
    expect((await calcul(`print(json.dumps([commun.lequel(x, p.TABLES, 'Table inconnue', p.AUTREMENT) for x in ('Goûter', 'la mosaïque', 'une chocolaterie', 'Bricolage', 'la confiserie', 'savonneries')]))`))).toEqual(["gouter", "mosaique", "chocolaterie", "bricolage", "confiserie", "savonnerie"]);
    const E = await Promise.all([outil("e1", "--image", PHOTO, "--reponse", "Un chat", "--table", "piscine"), outil("e2", "--image", PHOTO, "--reponse", "Un chat", "--question", "Devine cet animal que tout le monde connaît depuis toujours"), outil("e3", "--image", PHOTO, "--reponse", "Un très très joli petit chat roux qui dort au soleil"), outil("e4", "--image", path.join(D, "rien.jpg"), "--reponse", "Un chat"), outil("e5", "--image", PHOTO), outil("e6", "--image", PHOTO, "--reponse", "Un chat", "--couteau", "épée")]);
    for (const e of E) { expect(e.code).not.toBe(0); expect(e.dit).not.toContain("Traceback"); }
    expect(E[0].dit).toMatch(/Table inconnue « piscine »\. Possibles : confiserie, savonnerie, gouter/); expect(E[1].dit).toMatch(/La question tient en 44 caractères au plus/); expect(E[2].dit).toMatch(/La réponse tient en 40 caractères au plus/); expect(E[3].dit).toMatch(/La photo n’est pas là/); expect(E[4].dit).toMatch(/Il faut --reponse/); expect(E[5].dit).toMatch(/Couteau inconnu/);
    for (const n of ["e1", "e2", "e3", "e4", "e5", "e6"]) expect(fs.existsSync(path.join(D, n, "medias/pixels.json")), `${n} : rien d'à moitié fait`).toBe(false);
  }, 60000);

  it("la vidéo est exactement celle de l'image d'accroche choisie : sa photo, son cadrage, sa table, son couteau, sa question et sa chute", async () => {
    const V = path.join(D, "choix"), r = await calcul(`import subprocess, sys
from PIL import Image
vrai, vus = subprocess.run, []
def faux(cmd, *a, **k):
    if 'rendu.py' not in ' '.join(map(str, cmd)): return vrai(cmd, *a, **k)
    T = pathlib.Path(cmd[cmd.index('--images') - 1]); vus.append(float(cmd[-1])); (T / 'images').mkdir(); Image.new('RGB', (108, 192)).save(T / 'images' / 'image.jpg')
p.subprocess.run = faux
def lance(*a): sys.argv = ['pixels.py', ${JSON.stringify(V)}, *a]; p.main()
C = ['--compte', ${JSON.stringify(path.join(D, "chaine"))}, '--duree', 'tres_courte']
lance('--image', ${JSON.stringify(PHOTO)}, '--reponse', 'Un ballon', '--question', 'Tu trouves ?', '--table', 'mosaique', '--centre', '0.5,0.3', '--apercu', ${JSON.stringify(path.join(V, "accroche-1.png"))}, *C)
lance('--image', ${JSON.stringify(CLAIRE)}, '--reponse', 'Un œuf', '--chute', 'L’œuf du dimanche', '--apercu', ${JSON.stringify(path.join(V, "accroche-2.png"))}, *C)
R = [commun.json.loads((pathlib.Path(${JSON.stringify(V)}) / f'accroche-{i}.json').read_text()) for i in (1, 2)]
O = []
for i in (1, 2):
    lance('--comme', ${JSON.stringify(V)} + f'/accroche-{i}.png', '--graine', 'auto', *C); m = pathlib.Path(${JSON.stringify(V)}) / 'medias'
    O.append([commun.json.loads((m / 'pixels.json').read_text()), (m / 'pixels.bin').read_bytes().hex()[:400], p.fines(p.recadrer(R[i - 1]['image'], [float(x) for x in R[i - 1]['centre'].split(',')])).tobytes().hex()[:400], commun.json.loads((pathlib.Path(${JSON.stringify(V)}) / 'config.json').read_text())['couverture']])
lance('--comme', ${JSON.stringify(V)} + '/accroche-1.png', '--reponse', 'Une montgolfière', *C); autre = commun.json.loads((m / 'pixels.json').read_text())
print(json.dumps({'R': R, 'O': O, 'vus': vus, 'autre': autre, 'reste': (pathlib.Path(${JSON.stringify(V)}) / '.apercu-pixels').exists()}))`);
    const sans = ({ image: _i, centre: _c, meme: _m, ...x }: any) => x; r.R.forEach((fiche: any, i: number) => { expect(r.O[i][0], `accroche ${i + 1}`).toEqual(sans(fiche)); expect(r.O[i][1]).toBe(r.O[i][2]); expect(r.vus[i], "l'image est celle de la couverture").toBeCloseTo(r.O[i][3], 1); });
    expect(r.R[0].ambiance).toBe("mosaique"); expect(r.R[1].chute).toBe("L’œuf du dimanche"); expect(r.R[1].ambiance).not.toBe(suite[6].ambiance); expect(r.autre.reponse).toBe("Une montgolfière"); expect(r.autre.ambiance).toBe("mosaique"); expect(r.reste).toBe(false);
    const non = await outil("choix", "--comme", path.join(V, "absente.png")); expect(non.code).not.toBe(0); expect(non.dit).toMatch(/Pas de fiche à côté de cette image/);
    // sur l'image d'accroche et sur la couverture, on ne voit jamais la réponse
    for (const [i, t] of r.vus.entries()) { const s = r.R[i]; expect(t).toBeLessThan(s.revele - 5); expect(instant(s.etapes, t).pixels).toBeLessThanOrEqual(100); }
  }, 110000);

  it("chaque coup de lame s'entend au moment où il se voit : le fil affleure le pavé, le traverse, touche la table et remonte", async () => {
    const r = await calcul(`L = {}; P = musique.Piste.poser     # le couteau a sa piste à lui, à part de la musique
def poser(self, t, x, *a, **k): L.setdefault(id(self), []).append([float(t), round(float(k.get('pan', 0)), 4)]); return P(self, t, x, *a, **k)
musique.Piste.poser = poser; p.calculer(${JSON.stringify(path.join(D, "son"))}, {'image': ${JSON.stringify(PHOTO)}, 'reponse': 'Un essai', 'graine': 11, 'duree': 'tres_courte'}, noter=False); print(json.dumps(max(L.values(), key=len)))`) as [number, number][];
    const E = S.confiserie.etapes as Etape[]; expect(r).toHaveLength(254); expect(E).toHaveLength(255);
    E.slice(1).forEach((e, i) => {
      const tc = contact(e), avant = tc - r[i][0]; expect(avant, `coup ${i + 1}`).toBeGreaterThan(0.03); expect(avant).toBeLessThanOrEqual(0.2501); if (e.axe === "x") expect(r[i][1]).toBeCloseTo((e.cut! / 128 - 0.5) * 0.5, 3);
      const bas = poseA(E, tc - 1e-6)!, haut = poseA(E, tc + (i < 253 ? 0.34 * e.d! : 0.1))!;     // le dernier coup fini, la lame sort sans se presser
      expect(bas.axe).toBe(e.axe); expect(bas.v).toBeCloseTo(place(e.cut!), 6); expect(bas.s, "elle touche la table").toBeLessThan(0.001); expect(haut.s, "elle se relève").toBeGreaterThan(HAUT);
      expect(instant(E, tc - 0.004).coupes).toBe(i); const la = instant(E, tc + 0.001); expect(la.coupes, "le compteur tourne quand la lame touche la table").toBe(i + 1); expect(la.pixels).toBe(e.nx * e.nz);
    });
  }, 60000);
});

describe.skipIf(!navigateur)("le dessin, dans un vrai navigateur", () => {
  let o: any, nom = "confiserie"; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {COUTEAUX, Pixels, mecaniquePixels as M} from './formats/pixels'; import {ecrireQuestion, reperes, TABLES} from './formats/pixels/panneau';
      let r = null; const attendre = async () => { for (let k = 0; k < 900 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); }, rendre = (f) => { window.__f = f; flushSync(() => r.render(<Pixels />)); }, C = () => document.querySelector('[data-film] canvas');
      const signer = (x = 0, y = 0, l = 1080, h = 1920) => { const u = new Uint32Array(C().getContext('2d').getImageData(x, y, l, h).data.buffer); let k = 2166136261; for (let i = 0; i < u.length; i++) k = Math.imul(k ^ u[i], 16777619); return k >>> 0; };
      window.monter = async (t) => { await chargerPolices(); await document.fonts.ready; r?.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); const f = Math.round(t * 30); rendre(f); await attendre(); rendre(f); await attendre(); rendre(f); return [C().width, C().height, document.querySelectorAll('[data-film] canvas').length]; };
      window.signes = (T, ...z) => T.map((t) => { rendre(Math.round(t * 30)); return signer(...z); });
      window.fautes = (t) => { rendre(Math.round(t * 30)); return regarder(document.querySelector('[data-film]')); };
      const E = () => [...document.querySelectorAll('[data-film] [data-modele]')], dit = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
      window.ecrits = (t) => { rendre(Math.round(t * 30)); return E().map((e) => { const q = e.getBoundingClientRect(); return [dit(e), Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }); };
      window.toutes = (a, b, pas) => { const L = []; for (let f = a; f < b; f += pas) { rendre(f); const m = E().map(dit); L.push([f, Number(m[3]), Number(m[4]), m[0]]); } return {L, faute: window.__faute || ''}; };
      // la couleur moyenne de la vidéo autour de chaque point
      window.couleurs = (t, P, n) => { rendre(Math.round(t * 30)); const g = C().getContext('2d'); return P.map(([x, y]) => { const d = g.getImageData(Math.round(x) - n, Math.round(y) - n, 2 * n + 1, 2 * n + 1).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) s[c] += d[i + c]; return s.map((v) => v / (d.length / 4)); }); };
      window.listes = () => [Object.keys(TABLES), COUTEAUX];
      // l'encre d'une question sur son panneau, au-dessus des deux mots des compteurs : [gauche, haut, droite, bas, haut des mots]
      window.encre = (texte, nom) => { const c = document.createElement('canvas'); c.width = 1080; c.height = 620; const g = c.getContext('2d'), T = TABLES[nom], R = reperes(T).coupes, bas = Math.floor(R.y - 15); ecrireQuestion(g, texte, T); const d = g.getImageData(0, 0, 1080, bas).data, q = [1080, 620, 0, 0]; for (let y = 0; y < bas; y++) for (let x = 0; x < 1080; x++) if (d[(y * 1080 + x) * 4 + 3] > 40) { q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], y); } return [...q, bas]; };
      window.cadres = (S, T) => T.map((t) => { const c = M.cadre(S, t); return [c.z, c.dx, c.dy]; });`,
    { servir: (u: string) => { const m = u.match(/courante\/medias\/(pixels\.(?:json|bin|jpg))$/); return m ? fs.readFileSync(path.join(D, nom, "medias", m[1])) : null; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e).slice(0, 400))); await o.p.setViewportSize({ width: 1080, height: 1920 });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const dans = <T,>(f: string, ...a: unknown[]): Promise<T> => o.p.evaluate(([g, z]: [string, unknown[]]) => (window as any)[g](...z), [f, a]);
  const ouvrir = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); return dans<number[]>("monter", t); };
  const propre = async () => { expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]); };
  const TOUS = [...CAS.map((c) => c[0]), "vieille"], serre = (x: string) => x.replace(/\s/g, "");

  it("tout ce qu'il faut est livré : chaque table, sa plaque, et chaque couteau dans les deux sens ; l'outil et le dessin ont les mêmes noms", async () => {
    await ouvrir("confiserie"); const [T, C] = await dans<[string[], string[]]>("listes"), P = lire(path.join(OBJ, "places.json")); expect(await calcul("print(json.dumps([p.TABLES, p.COUTEAUX]))")).toEqual([T, C]); expect(T).toHaveLength(6);
    for (const t of T) { for (const f of [`table-${t}.webp`, `plaque-${t}.webp`]) expect(fs.statSync(path.join(OBJ, f)).size, f).toBeGreaterThan(3000); expect(P.plaques[t]).toHaveLength(4); } for (const c of C) for (const s of ["x", "z"]) { expect(fs.existsSync(path.join(OBJ, `lame-${c}-${s}.webp`))).toBe(true); expect(P.lames[c][s]).toHaveLength(3); }
  }, 60000);

  it.each(TOUS)("toute la vidéo, %s : les compteurs disent vrai à chaque image, la réponse n'apparaît qu'à la fin, aucune lueur", async (n) => {
    expect(await ouvrir(n)).toEqual([1080, 1920, 1]); const s = S[n], F = Math.floor(s.duree * 30), r: any = await dans("toutes", 0, F, process.env.TOUT ? 1 : n === "confiserie" ? 2 : 7); expect(r.faute).toBe("");
    for (const [f, coupes, pixels, titre] of r.L as [number, number, number, string][]) { const t = f / 30, i = s.etapes.filter((e: Etape) => e.coupes && contact(e) <= t).length, e = s.etapes[i]; expect([coupes, pixels], `${n}, image ${f}`).toEqual([i, e.nx * e.nz]); if (t < s.revele + 0.09) expect(serre(titre), "la réponse trop tôt").toBe(serre(s.question)); if (t > s.revele + 0.34) expect(serre(titre)).toBe(serre(s.chute || s.reponse)); }
    expect((r.L as number[][])[r.L.length - 1].slice(1, 3)).toEqual([254, 16384]);
    // et le panneau lui-même ne change pas d'un point avant la réponse (hors des secousses de la table)
    const calme = Array.from({ length: 40 }, (_, k) => 0.2 + k * (s.revele - 0.3) / 40).map((t) => Math.round(t * 30) / 30).filter((t) => instant(s.etapes, t).dy === 0).slice(-14), V = await dans<number[]>("signes", calme, 190, 215, 700, 100); expect(calme.length).toBeGreaterThan(5); expect(new Set(V).size, "la question reste seule jusqu'à la fin").toBe(1); expect((await dans<number[]>("signes", [s.revele + 0.6], 190, 215, 700, 100))[0]).not.toBe(V[0]); await propre();
  }, 420000);

  it.each(["confiserie", "gouter", "bricolage"])("chaque carré a la couleur de la photo à cet endroit, puis c'est la photo elle-même, à l'endroit, %s", async (n) => {
    const s = S[n], E = s.etapes as Etape[], bin = fs.readFileSync(path.join(D, n, "medias/pixels.bin")), moyenne = (x0: number, x1: number, z0: number, z1: number) => { const c = [0, 0, 0]; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) c[k] += bin[(z * 128 + x) * 3 + k]; return c.map((v) => v / ((x1 - x0) * (z1 - z0))); };
    await ouvrir(n); const i = E.findIndex((e) => e.pixels === 16), k = bords(E, i), t = E[i + 1].t! + 0.005, cases = [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => [c, r])), ou = (x: number, z: number) => projeter(place(x), HAUT, place(z)).slice(0, 2);
    // la lame cache une partie du pavé : on compare tous les carrés qu'elle ne touche pas (au moins la moitié)
    const vu = await dans<number[][]>("couleurs", t, cases.map(([c, r]) => ou((k.x[c] + k.x[c + 1]) / 2, (k.z[r] + k.z[r + 1]) / 2)), 9), ecarts = cases.map(([c, r], j) => { const m = moyenne(k.x[c], k.x[c + 1], k.z[r], k.z[r + 1]); return Math.max(...m.map((v, q) => Math.abs(v - vu[j][q]))); }); expect(ecarts.filter((e) => e < 16).length, `écarts ${ecarts.map(Math.round)}`).toBeGreaterThanOrEqual(8);
    const fin = await dans<number[][]>("couleurs", s.revele + 0.9, [[20, 20], [64, 64], [20, 110], [110, 20]].map(([x, z]) => ou(x, z)), 5), z = (x: number, y: number) => moyenne(x - 2, x + 2, y - 2, y + 2); [[20, 20], [64, 64], [20, 110], [110, 20]].forEach(([x, y], j) => { const e = Math.max(...z(x, y).map((v, q) => Math.abs(v - fin[j][q]))); expect(e, `${n} : la photo au point ${x}, ${y}`).toBeLessThan(26); }); await propre();
  }, 120000);

  it("la question, courte ou longue, est entièrement cachée par la plaque de la réponse, et ne touche jamais les deux mots des compteurs", async () => {
    await ouvrir("gouter"); const [T] = await dans<[string[]]>("listes"), P = lire(path.join(OBJ, "places.json")).plaques, Q = ["Quoi ?", "Devine l’animal", "Devine le petit-déjeuner", "Quel plaisir japonais gourmand ?", "Devine l’animal avant 1 000 pixels", "Tu reconnais ce paysage grandiose du Japon ?"];
    for (const t of T) { const [x, y, l, h] = P[t]; for (const q of Q) { const [g, H, d, b, mots] = await dans<number[]>("encre", q, t); expect(g, `${t} : ${q}`).toBeGreaterThan(x + 8); expect(d, `${t} : ${q}`).toBeLessThan(x + l - 26); expect(H, `${t} : ${q}`).toBeGreaterThan(y - 9 + 3); expect(b, `${t} : ${q}, bas`).toBeLessThan(y - 9 + h - 14); expect(b).toBeLessThan(mots - 4); } }
  }, 60000);

  it("la caméra ne bouge pas pendant les coupes ; à la fin elle s'approche doucement, et la chute drôle la fait bondir et trembler, puis elle se calme", async () => {
    await ouvrir("bricolage"); const T = Array.from({ length: 30 }, (_, i) => i / 30), voir = async (n: string) => { const s = S[n]; expect(await dans<number[][]>("cadres", s, Array.from({ length: 60 }, (_, i) => (i / 60) * s.revele)), n).toEqual(Array(60).fill([1, 0, 0])); return dans<number[][]>("cadres", s, [...T.map((t) => s.revele + t), s.duree - 0.05]); };
    const calme = await voir("confiserie"), drole = await voir("bricolage"); expect(S.bricolage.chute).toBeTruthy(); calme.forEach((c, i) => { expect(c.slice(1)).toEqual([0, 0]); if (i) expect(c[0]).toBeGreaterThanOrEqual(calme[i - 1][0]); expect(c[0]).toBeLessThan(1.05); });
    const secousse = drole.map((c) => Math.hypot(c[1], c[2])); expect(Math.max(...drole.slice(0, 12).map((c) => c[0])), "elle bondit").toBeGreaterThan(1.05); expect(Math.max(...secousse.slice(0, 15)), "elle tremble").toBeGreaterThan(3); expect(secousse[secousse.length - 1], "puis se calme").toBeLessThan(0.5);
  }, 60000);

  it.each(["mosaique", "bricolage", "vieille"])("une image ne dépend pas de celles peintes avant elle (deux onglets se partagent la vidéo), %s", async (n) => {
    const s = S[n], T = [0, 0.9, 1.4, 3.3, 7.1, 12.4, 18.3, s.revele + 0.1, s.revele + 0.25, s.revele + 0.6, s.duree - 0.1]; await ouvrir(n); const droit = await dans<number[]>("signes", T); expect(new Set(droit).size).toBe(T.length);
    await ouvrir(n, 9); const envers = await dans<number[]>("signes", [...T].reverse()); expect(envers.reverse()).toEqual(droit); await propre();
  }, 240000);

  it.each(TOUS)("les textes, %s : entiers, sur le panneau, loin des boutons de l'application", async (n) => {
    await ouvrir(n); const s = S[n]; for (const t of [0, 6.2, s.duree - 0.2]) { expect(await dans("fautes", t), `${n} à ${t} s`).toEqual([]); const E = await dans<[string, number, number, number, number][]>("ecrits", t); expect(E).toHaveLength(5); for (const [x, g, h, d, b] of E) { expect(g, x).toBeGreaterThan(90); expect(d, x).toBeLessThan(990); expect(h, x).toBeGreaterThan(176); expect(b, x).toBeLessThan(560); } }
    await propre();
  }, 60000);
});
