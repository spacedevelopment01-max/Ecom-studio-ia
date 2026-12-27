import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : l'illusion d'optique refaite (« Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je veux une nette
// amélioration Visuel dans tout pas juste un fond ») : un vrai petit mobile de fil, de perles, de carton ou de tiges, suspendu devant un
// vrai décor. Le vrai outil tourne sur de faux dossiers, le vrai dessin dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-illusion-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), ILL = path.join(KIT, "outils/illusions"), ENV = { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" };
const python = (a: string[], temps = 110000) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", ["-W", "ignore", ...a], { cwd: KIT, timeout: temps, maxBuffer: 1 << 26, env: ENV }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const outil = (n: string, ...a: string[]) => python([path.join(ILL, "fabriquer.py"), path.join(D, n), "--compte", path.join(D, "chaine"), ...a]);
const calcul = async (code: string) => { const r = await python(["-c", `import sys, json, math; sys.path[:0] = [${JSON.stringify(ILL)}, ${JSON.stringify(path.join(KIT, "outils"))}]\nimport numpy as np, sujets as SJ, familles as FA, fabriquer as FB, controle_illusion as CI\n${code}`]); expect(r.code, r.dit.slice(-600)).toBe(0); return JSON.parse(r.dit.trim().split("\n").pop()!); };
const CAS: [string, string, string, string, string?][] = [["fil", "tourne", "Cheval", "11", "fil"], ["perles", "tourne", "Zèbre", "12", "perles"], ["papier", "silhouette", "loup", "13"], ["anneau", "anneau", "chat", "42", "perles"], ["tiges", "necker", "cube_filaire", "19"], ["bascule", "bascule", "octaedre", "7"], ["forme", "sphere", "sphere", "20", "fil"]];
const S: Record<string, any> = {}, suite: any[] = [];

/** une vidéo préparée avant la 3.34 : un nuage de points (medias/nuage.bin) et l'ancienne fiche */
const ancienne = (n: string, mode: string) => {
  const N = 900, F = 300, P = new Float32Array(N * 3), G = new Float32Array(F * 8), part = new Uint8Array(N), col = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const h = -1 + (2 * i) / N, a = i * 2.4, r = Math.sqrt(1 - h * h) * 0.5; P.set([r * Math.cos(a), 0.5 + h * 0.5, r * Math.sin(a) * 0.6], i * 3); col[i] = i % 3; }
  for (let f = 0; f < F; f++) { const a = (f / 150) * 2 * Math.PI; G.set([620 * Math.cos(a), 0, 620 * Math.sin(a), 540, 0, -620, 0, 1370], f * 8); }
  const m = path.join(D, n, "medias"); fs.mkdirSync(m, { recursive: true }); fs.writeFileSync(path.join(m, "nuage.bin"), Buffer.concat([P, G, part, col].map((x) => Buffer.from(x.buffer))));
  fs.writeFileSync(path.join(m, "scene.json"), JSON.stringify({ version: 2, famille: "tourne", sujet: "sphere", graine: 1, mode, accroche: "Dans quel sens ça tourne ?", defi: [[2, 6, "Elle tourne vers la droite…"], [6, 10, "Et maintenant, vers la gauche."]], texte: "#FFE08A", couleurs: ["rgba(255,228,170,1)"], taille: 3, alpha: 0.9, echelle: 620, fond: { cx: 540, cy: 1060, r: 700, couleur: "rgba(70,50,20,1)" }, n: N, parties: 1, images: F }));
  S[n] = lire(path.join(m, "scene.json"));
};
beforeAll(async () => {
  const faire = async ([n, famille, sujet, graine, matiere]: (typeof CAS)[number]) => { const r = await outil(n, "--famille", famille, "--sujet", sujet, "--graine", graine, "--sans-registre", ...(matiere ? ["--matiere", matiere] : [])); expect(r.code, `${n} ${r.dit.slice(-500)}`).toBe(0); S[n] = lire(path.join(D, n, "medias/scene.json")); };
  await Promise.all([(async () => { for (const c of CAS.slice(0, 3)) await faire(c); })(), (async () => { for (const c of CAS.slice(3)) await faire(c); })(),
    (async () => { for (let i = 0; i < 4; i++) { const r = await outil(`suite${i}`); expect(r.code, r.dit.slice(-500)).toBe(0); suite.push(lire(path.join(D, `suite${i}`, "medias/scene.json"))); } })()]);
  ancienne("vieux", "lueur"); ancienne("vieille", "silhouette");
}, 300000);

describe("ce que prépare l'outil", () => {
  it("une chaîne ne voit jamais deux fois de suite le même décor ni la même famille d'illusion", () => {
    for (let i = 1; i < suite.length; i++) { expect(suite[i].monde, `vidéo ${i + 1}`).not.toBe(suite[i - 1].monde); expect(suite[i].famille).not.toBe(suite[i - 1].famille); }
    expect(new Set(suite.map((x) => x.sujet)).size).toBe(suite.length);
  });

  it("le sujet se demande en français, avec ou sans accent ; un sujet absent propose les plus proches", async () => {
    const r = await calcul(`N = {}\nfor t in ['Éléphant', 'T-Rex', 'Poisson-clown', 'tour eiffel', 'CHEVAL', 'écureuil', 'Dinosaure']: N[t] = SJ.trouver(t)\ndef dit(t):\n  try: SJ.info(SJ.trouver(t)); return ''\n  except SystemExit as e: return str(e)\nprint(json.dumps({'noms': N, 'absent': dit('elefan'), 'rien': dit('zzzz')}))`);
    expect(r.noms).toMatchObject({ "Éléphant": "elephant", "Poisson-clown": "clown", "tour eiffel": "toureiffel", CHEVAL: "cheval", "écureuil": "ecureuil" }); expect(r.noms["T-Rex"]).toBe(r.noms.Dinosaure);
    expect(r.absent).toContain("elephant"); expect(r.rien).not.toBe("");
  });

  it("à la première image, l'animal est de profil : on le reconnaît d'un coup d'œil, jamais de dos", async () => {
    const r = await calcul(`L = {}\nfor s in [x for x in FA.sujets_de('tourne') if SJ.info(x)['genre'] == 'animal' and x not in SJ.FAIBLES]:\n  for g in (1, 2):\n    R = FB.varier('tourne', s, g, None); sc = FA.Scene('tourne', s, R); X = sc.poses[0]\n    if np.ptp(X[:, 2]) < 1.25 * np.ptp(X[:, 0]): continue\n    l = [float(np.ptp(X @ sc.camera(t)[0, :3])) for t in np.linspace(0, R['tour'], 48, endpoint=False)]; L[s] = min(L.get(s, 1), l[0] / max(l))\nprint(json.dumps(L))`);
    expect(Object.keys(r).length).toBeGreaterThan(40); for (const [s, l] of Object.entries(r)) expect(l, s).toBeGreaterThan(0.75);
  });

  it("un vrai mobile tient d'un seul morceau : ni patte, ni griffe, ni anneau qui flotte", async () => {
    const r = await calcul(`L = {}\nfor s, m in [(s, m) for s in ('crabe', 'flamant', 'frelon', 'meduse', 'poule', 'elephant', 'cloche', 'sablier', 'cobra') for m in FA.matieres_de('tourne', s) if m == 'fil'] + [('crabe', 'perles'), ('montgolfiere', 'perles')]:
  R = FB.varier('tourne', s, 5, m); sc = FA.Scene('tourne', s, R); sc.cadrer(40, 560); P, rangs, C, _ = sc.points(); X = P[0] * sc.echelle; n = [a for a, _ in rangs]; assert sum(n) == len(X) == len(C)
  rang = np.repeat(np.arange(len(n)), n); pere = list(range(len(n))); pres = (12.5 if m == 'fil' else 3.2 * R['perle']) * sc.finesse
  def chef(i):
    while pere[i] != i: i = pere[i]
    return i
  for i in range(len(X)):
    for j in set(rang[np.flatnonzero(((X[i] - X) ** 2).sum(1) <= pres ** 2)].tolist()):
      a, b = chef(rang[i]), chef(j)
      if a != b: pere[a] = b
  L[s + ' ' + m] = len({chef(i) for i in range(len(n))})
print(json.dumps(L))`);
    expect(Object.keys(r).length).toBeGreaterThan(8); expect(r).toEqual(Object.fromEntries(Object.keys(r).map((k) => [k, 1])));
  }, 120000);

  it("chaque sujet, dans chacune de ses matières, trouve toujours un décor et une couleur, quel que soit le tirage", async () => {
    const r = await calcul(`N, E = 0, []\nfor f in FA.FAMILLES:\n  for s in FA.sujets_de(f):\n    for m in FA.matieres_de(f, s):\n      for g in range(25):\n        N += 1\n        try: R = FB.varier(f, s, g, m); assert R['monde'] and all(len(t) == 7 for t in R['teintes'])\n        except Exception as e: E.append([f, s, m, g, repr(e)[:80]])\nprint(json.dumps({'n': N, 'e': E[:5]}))`);
    expect(r.e).toEqual([]); expect(r.n).toBeGreaterThan(9000);
  });

  it("le sujet se détache toujours de son décor, et chaque décor existe des deux côtés (l'outil et le dessin)", async () => {
    const r = await calcul(`print(json.dumps({'murs': {m: {f: FB.ecart_de_couleur(c, FB.FILS[f]) for f in F} for m, (c, F, _) in FB.MURS.items()}, 'papiers': list(FB.PAPIERS)}))`);
    for (const [mur, F] of Object.entries<Record<string, number>>(r.murs)) for (const [f, e] of Object.entries(F)) expect(e, `du fil ${f} sur ${mur}`).toBeGreaterThan(24);
    const decor = fs.readFileSync(path.join(MOTEUR, "src/formats/illusion/decor.ts"), "utf8"); for (const m of [...Object.keys(r.murs), ...r.papiers]) { expect(decor, m).toMatch(new RegExp(`\\b${m}: `)); expect(fs.existsSync(path.join(MOTEUR, `public/objets/bureau-il_${m}.webp`)), m).toBe(true); }
  });
});

describe.skipIf(!navigateur)("le dessin, dans un vrai navigateur", () => {
  let o: any, nom = "fil", retourne = false; const fautes: string[] = [];
  /** la même scène vue dans un miroir : la profondeur de chaque point change de signe, et la caméra avec elle */
  const miroir = (b: Buffer, s: any) => { const c = Buffer.from(b), P = s.poses * s.n * 12; for (let d = 8; d < P; d += 12) c.writeFloatLE(-c.readFloatLE(d), d); for (let f = 0, d = P + s.images * 4; f < s.images; f++, d += 32) { c.writeFloatLE(-c.readFloatLE(d + 8), d + 8); c.writeFloatLE(-c.readFloatLE(d + 24), d + 24); } return c; };
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Illusion} from './formats/illusion';
      let r = null; const attendre = async () => { for (let k = 0; k < 500 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); }, rendre = (f) => { window.__f = f; flushSync(() => r.render(<Illusion />)); }, C = () => [...document.querySelectorAll('canvas')];
      const signer = (c, x = 0, y = 0, l = c.width, h = c.height) => { const u = new Uint32Array(c.getContext('2d').getImageData(x, y, l, h).data.buffer); let k = 2166136261; for (let i = 0; i < u.length; i++) k = Math.imul(k ^ u[i], 16777619); return k >>> 0; };
      window.monter = async (t) => { await chargerPolices(); await document.fonts.ready; r?.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); const f = Math.round(t * 30); rendre(f); await attendre(); rendre(f); await attendre(); rendre(f); return C().map((c) => [c.width, c.height]); };
      window.signes = (T) => T.map((t) => { rendre(Math.round(t * 30)); return C().map((c) => signer(c)).join(' '); });
      window.zone = (t, x, y, l, h) => { rendre(Math.round(t * 30)); return signer(C()[0], x, y, l, h); };
      window.fautes = (t) => { rendre(Math.round(t * 30)); return regarder(document.querySelector('[data-film]')); };
      window.ecrits = (t) => { rendre(Math.round(t * 30)); return [...document.querySelectorAll('[data-film] [data-modele]')].map((e) => { const q = e.getBoundingClientRect(); return [e.textContent.replace(/\\s+/g, ' '), Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }); };
      // toutes les images de a à b : le sujet est là, il n'est jamais coupé par le bord de sa feuille, et le décor n'est repeint que quand la pancarte bouge
      window.toutes = (a, b, pas) => { const [fond, vif] = C(), q = vif.getBoundingClientRect(), x = Math.round(q.left), y = Math.round(q.top), l = vif.width, h = vif.height; let peints = 0; const p = CanvasRenderingContext2D.prototype, d = p.drawImage; p.drawImage = function (...z) { if (this.canvas === fond) peints++; return d.apply(this, z); };
        rendre(a); peints = 0; const R = {vues: 0, peu: 1e9, coupe: 0, peints: 0, faute: window.__faute || ''}; try { for (let f = a; f < b; f += pas) { rendre(f); R.vues++; if (f % 5 && f !== a) continue; const A = new Uint32Array(fond.getContext('2d').getImageData(x, y, l, h).data.buffer), B = new Uint32Array(vif.getContext('2d').getImageData(0, 0, l, h).data.buffer); let n = 0; for (let i = 0; i < A.length; i += 3) if (A[i] !== B[i]) n++; R.peu = Math.min(R.peu, n * 3); const bord = (i) => { if (A[i] !== B[i]) R.coupe++; }; for (let i = 0; i < l; i++) { bord(i); bord((h - 1) * l + i); } for (let j = 0; j < h; j++) { bord(j * l); bord(j * l + l - 1); } } } finally { p.drawImage = d; } R.peints = peints; R.faute = R.faute || window.__faute || ''; return R; };`,
    { servir: (u: string) => { const m = /medias\/(scene\.json|illusion\.bin|nuage\.bin)$/.exec(u); if (!m) return null; const b = fs.readFileSync(path.join(D, nom, "medias", m[1])); return retourne && m[1] === "illusion.bin" ? miroir(b, S[nom]) : b; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e).slice(0, 400))); await o.p.setViewportSize({ width: 1080, height: 1920 });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const dans = <T,>(f: string, ...a: unknown[]): Promise<T> => o.p.evaluate(([g, z]: [string, unknown[]]) => (window as any)[g](...z), [f, a]);
  const ouvrir = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); return dans<number[][]>("monter", t); };
  const propre = async () => { expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]); };
  const T = [0, 1.3, 4.4, 9.7, 17.9, 26.2];

  it.each(CAS.map((c) => c[0]))("la règle d'or, %s : la scène et son reflet, qui tourne dans l'autre sens, donnent la même image, au point près ; et une image ne dépend pas de ce qu'on a peint avant", async (n) => {
    retourne = false; expect(await ouvrir(n)).toHaveLength(2); const droit = await dans<string[]>("signes", T), encore = await dans<string[]>("signes", [T[3]]); await propre();
    retourne = true; await ouvrir(n); const envers = await dans<string[]>("signes", T); retourne = false; expect(envers).toEqual(droit); expect(encore[0]).toBe(droit[3]); expect(new Set(droit).size, "ça tourne").toBe(T.length);
  }, 90000);

  it.each(CAS.map((c) => c[0]))("toute la vidéo, %s : le sujet est toujours là, entier, et le décor n'est peint qu'une fois", async (n) => {
    await ouvrir(n); const s = S[n], F = s.images, d: [number, number, string][] = s.defi;
    const r: any = await dans("toutes", 0, F, process.env.TOUT ? 1 : n === "fil" ? 2 : 4); expect(r.faute).toBe(""); expect(r.vues).toBeGreaterThan(250); expect(r.coupe, "coupé au bord de sa feuille").toBe(0); expect(r.peu, "trop petit ou effacé").toBeGreaterThan(9000);
    const calme: any = await dans("toutes", Math.round((d[1][0] + 1) * 30), Math.round((d[1][0] + 3) * 30), 1); expect(calme.peints, "rien ne bouge autour du sujet").toBe(0); await propre();
  }, 120000);

  it("la pancarte : absente au début, elle descend, reste immobile, puis chaque feuille se soulève et la suivante est dessous", async () => {
    await ouvrir("fil"); const s = S.fil, d: [number, number, string][] = s.defi, [y, h] = s.textes.defi, vue = (t: number) => dans<number>("zone", t, 60, y, 960, h), dit = async (t: number) => (await dans<[string][]>("ecrits", t)).map((x) => x[0]).join(" ").replace(/\s+/g, " "), clair = (x: string) => x.replace(/\s+/g, " ").replace(/ ?([?!:;])/g, " $1");
    const nu = await vue(0), pose = await vue(d[0][0] + 1), tenue = await vue(d[1][0] - 0.1), leve = await vue(d[1][0] + 0.15), suite = await vue(d[1][0] + 0.6), fin = await vue(s.images / 30 - 0.05);
    expect(await vue(d[0][0] - 0.1)).toBe(nu); expect(pose).not.toBe(nu); expect(tenue).toBe(pose); expect(leve).not.toBe(pose); expect(leve).not.toBe(suite); expect(suite).not.toBe(pose); expect(await vue(d[2][0] - 0.1)).toBe(suite); expect(fin, "la dernière feuille reste").not.toBe(nu);
    expect(clair(await dit(0))).toBe(clair(s.accroche)); expect(clair(await dit(d[0][0] + 1))).toBe(clair(`${s.accroche} ${d[0][2]}`)); expect(clair(await dit(s.images / 30 - 0.05))).toBe(clair(`${s.accroche} ${d[d.length - 1][2]}`));
  }, 60000);

  it.each([...CAS.map((c) => c[0]), "vieux", "vieille"])("les textes, %s : entiers, loin des bords et des boutons de l'application, à chaque phrase", async (n) => {
    await ouvrir(n); const s = S[n]; for (const t of [0, ...s.defi.map((p: any) => p[0] + 1.2)]) {
      expect(await dans("fautes", t), `${n} à ${t} s`).toEqual([]); const E = await dans<[string, number, number, number, number][]>("ecrits", t); expect(E.length).toBeGreaterThan(t ? 1 : 0); for (const [x, g, h, dr, b] of E) { expect(g, x).toBeGreaterThanOrEqual(24); expect(dr, x).toBeLessThanOrEqual(1056); expect(h, x).toBeGreaterThan(170); expect(b, `${x} : au-dessus du sujet`).toBeLessThan((s.cadre?.[1] ?? 640) + 12); } }
    await propre();
  }, 60000);

  it.each(["vieux", "vieille"])("une vidéo préparée avant la mise à jour se monte toujours (%s)", async (n) => {
    expect(await ouvrir(n)).toHaveLength(2); const v = await dans<string[]>("signes", [0, 1.1, 3.3, 7]); expect(new Set(v).size).toBe(4); const r: any = await dans("toutes", 0, S[n].images, 3); expect(r).toMatchObject({ faute: "", coupe: 0 }); expect(r.peu).toBeGreaterThan(9000); await propre();
  }, 60000);
});
