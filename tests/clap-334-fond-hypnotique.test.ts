import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « L'histoire sur fond hypnotique » refaite (« Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je
// veux une nette amélioration Visuel dans tout pas juste un fond ») : en bas, cinquante-trois petites merveilles mécaniques en vraies
// matières ; en haut, de vrais plans de dessin animé en pâte. Les vrais outils tournent sur de faux dossiers, le vrai dessin dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-hypno-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), HYPNO = path.join(MOTEUR, "src/formats/hypno");
const outil = (...a: string[]) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", ["-W", "ignore", path.join(KIT, "outils/physique/fond.py"), ...a], { cwd: KIT, timeout: 110000, env: { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" } }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const CAS: [string, string, string][] = [["billes", "galton", "12"], ["billes2", "galton", "13"], ["billes3", "galton", "22"], ["billes4", "galton", "11"], ["pendules", "pendules", "4"], ["boulier", "pendules", "3"], ["anneau", "anneaux", "5"], ["sablier", "sablier", "3"]];
const medias = (n: string) => path.join(D, n, "medias"), V: Record<string, any> = {};
beforeAll(async () => {
  for (let i = 0; i < CAS.length; i += 4) await Promise.all(CAS.slice(i, i + 4).map(async ([n, mode, graine]) => { const r = await outil(path.join(D, n), "--mode", mode, "--graine", graine, "--duree", mode === "galton" ? "45" : "16"); expect(r.code, r.dit.slice(-500)).toBe(0); V[n] = lire(path.join(medias(n), "fond.json")); }));
}, 240000);

describe("le bas : ce que calcule fond.py", () => {
  it("la planche à billes se vide au bon rythme : ni toutes les trois secondes, ni jamais ; trois billes de front par colonne", () => {
    for (const n of ["billes", "billes2", "billes3", "billes4"]) {
      const o: number[] = V[n].ouvertures; expect(o.length, n).toBeGreaterThanOrEqual(2); expect(o[0], `${n} : la première`).toBeLessThan(20);
      for (let i = 1; i < o.length; i++) { expect(o[i] - o[i - 1], `${n} ${o}`).toBeGreaterThan(6.5); expect(o[i] - o[i - 1]).toBeLessThan(20); }
      expect(Math.floor(V[n].larg / (2 * V[n].rb)), n).toBe(3); expect(V[n].rb).toBeGreaterThan(8);
    }
  });
  it("une animation dessinée ne pèse rien : fond.json dit laquelle, et avec quelle graine", () => { expect(V.sablier).toMatchObject({ mode: "motif", motif: "sablier", graine: 3 }); });
});

describe.skipIf(!navigateur)("le dessin, dans un vrai navigateur", () => {
  let o: any, nom = "billes"; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {chargerImage} from './relief';
      import {FondHypnotique, Haut, SousTitresHaut} from './formats'; import {dessinerMotif, dessinerCalcule, imagesDe, imagesCalcule, MOTIFS} from './formats/hypno'; import {Plan} from './scene'; import {DecorPate, PiecePate, VOIE_PATE} from './decors-pate';
      import {PLANS} from ${JSON.stringify(path.join(KIT, "exemples/styles/fondhypnotique"))};
      const H = 960, feuille = () => Object.assign(document.createElement('canvas'), {width: 1080, height: H}), X = feuille().getContext('2d', {alpha: false, willReadFrequently: true});
      const lis = () => X.getImageData(0, 0, 1080, H).data, cle = (d) => { const u = new Uint32Array(d.buffer); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return h >>> 0; };
      const peins = (f) => { X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.fillStyle = '#ff00fe'; X.fillRect(0, 0, 1080, H); f(X); return lis(); };
      window.MOTIFS = MOTIFS.map((m) => m.id);
      // une image de l'animation : ce qui n'est pas peint, le relief (l'écart des clartés), et sa signature
      const note = (d) => { let vide = 0, s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 254) vide++; for (let i = 0; i < d.length; i += 28) { const l = 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]; s += l; s2 += l * l; n++; } return {vide, ecart: Math.sqrt(s2 / n - (s / n) ** 2), clarte: s / n}; };
      window.etudier = async (id, g) => { const images = imagesDe(id, g); await Promise.all(images.map(chargerImage)); const P = (t) => peins((c) => dessinerMotif(c, id, g, t)), un = cle(P(12.3)); P(11.9); P(12.1); const deux = cle(P(12.3)), R = {id, g, images, meme: un === deux, vues: [], bouge: 0};
        for (const t of [0, 3.4, 9.1, 16.7, 27.9]) { const a = P(t).slice(), b = P(t + 0.2); let ch = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) ch++; if (ch > 700) R.bouge++; R.vues.push(note(a)); } return R; };
      let r = null; const attendre = async () => { for (let k = 0; k < 500 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); };
      const neuf = () => { r?.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); };
      let E = () => null; const rendre = (t) => { window.__f = Math.round(t * 30); flushSync(() => r.render(<E />)); };
      window.monter = async (quoi, t) => { E = quoi; await chargerPolices(); await document.fonts.ready; neuf(); rendre(t); await attendre(); rendre(t); await attendre(); };
      window.fond = async (t) => { await window.monter(() => <FondHypnotique />, t); const c = document.querySelector('canvas'), q = c.getBoundingClientRect(), vrai = c.getContext('2d').getImageData(0, 0, 1080, H).data, S = await (await fetch('/courante/medias/fond.json')).json(), B = new Float32Array(await (await fetch('/courante/medias/fond.bin')).arrayBuffer()), a = cle(vrai);
        const voulu = cle(peins((x) => S.mode === 'motif' ? dessinerMotif(x, S.motif, S.graine, window.__f / 30) : dessinerCalcule(x, S, B, window.__f / 30))); let n = 0; const p = CanvasRenderingContext2D.prototype, d = p.drawImage; p.drawImage = function (...z) { if (this.canvas === c) n++; return d.apply(this, z); }; rendre(t); const encore = n; rendre(t + 0.5); p.drawImage = d; return {place: [q.left, q.top, q.width, q.height], pareil: a === voulu, encore, apres: n, note: note(vrai)}; };
      window.haut = async (t, debut, camera) => { await window.monter(() => <Haut><Plan debut={debut} fin={debut + 5} cam={camera ? new Function('return ' + camera)() : undefined}>{() => <><rect x={-900} y={-900} width={3000} height={3600} fill="#7fb3d0" /><rect id="adulte" x={440} y={730} width={200} height={600} fill="#c8322f" /></>}</Plan></Haut>, t); const q = document.getElementById('adulte').getBoundingClientRect(), c = document.querySelector('canvas'), z = c.getBoundingClientRect(); return {haut: q.top, bas: q.bottom, toile: [z.left, z.top, z.width, z.height], flou: c.style.filter}; };
      window.gare = async (heure) => { await window.monter(() => <Plan debut={0} fin={4} cam={() => ({z: 1, x: 0, y: -120})}>{(t) => <DecorPate nom="gare" heure={heure} t={t}><g id="train"><PiecePate nom="train" x={300} y={VOIE_PATE} s={0.92} etat="ouvert" /></g></DecorPate>}</Plan>, 1); const T = document.getElementById('train'), apres = [...document.querySelectorAll('svg[data-modele] g, svg[data-modele] path, svg[data-modele] rect')].filter((e) => T.compareDocumentPosition(e) & 4); return {devant: apres.length, avant: !!(document.querySelector('svg[data-modele] rect').compareDocumentPosition(T) & 4)}; };
      const Film = () => <>{PLANS.map(([a, b, C], i) => { const f = window.__f; if (f < Math.round(a * 30) || f >= Math.round(b * 30)) return null; return <Morceau key={i} a={a} b={b} C={C} />; })}</>;
      const Morceau = ({a, C}) => { const v = window.__f; window.__f = v - Math.round(a * 30); try { return <Fige f={window.__f} vrai={v}><C /></Fige>; } finally { window.__f = v; } }; const Fige = ({children}) => children;
      window.exemple = PLANS.map(([a, b]) => [a, b]); window.plan = async (i, t) => { const [a, , C] = PLANS[i]; await window.monter(() => <C />, t - a); return regarder(document.querySelector('[data-film]')); };`,
    { courante: { minutage: { mots: [{ w: "Hachiko", s: 0.2, e: 0.6 }, { w: "attend", s: 0.7, e: 1.1 }] } }, servir: (u: string) => { const m = /fond\.(json|bin)$/.exec(u); return m ? fs.readFileSync(path.join(medias(nom), `fond.${m[1]}`)) : null; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e).slice(0, 400))); await o.p.setViewportSize({ width: 1080, height: 1920 }); await repartir();
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const repartir = async () => { await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); };
  const dans = <T,>(f: string, ...a: unknown[]): Promise<T> => o.p.evaluate(([g, z]: [string, unknown[]]) => (window as any)[g](...z), [f, a]);
  const propre = async () => { expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]); };

  it.each([0, 1, 2, 3, 4, 5, 6, 7])("les cinquante animations dessinées, part %i : peintes jusqu'au bord, jamais vides ni plates, elles bougent, la même image quoi qu'on ait peint avant, aucune lueur", async (part) => {
    const ids: string[] = await o.p.evaluate(() => (window as any).MOTIFS); expect(ids.length).toBeGreaterThanOrEqual(50);
    for (const id of ids.filter((_, i) => i % 8 === part)) for (const g of [1, 7]) {
      const r: any = await dans("etudier", id, g), ou = `${id}, graine ${g}`; expect(r.images.length, ou).toBeGreaterThan(0);
      for (const im of r.images) expect(fs.existsSync(path.join(MOTEUR, "public", im)), im).toBe(true);
      expect(r.meme, `${ou} : la même image`).toBe(true); expect(r.bouge, `${ou} : elle bouge`).toBeGreaterThanOrEqual(3);
      for (const v of r.vues) { expect(v.vide, `${ou} : des points jamais peints`).toBe(0); expect(v.ecart, `${ou} : plate`).toBeGreaterThan(7); expect(v.clarte, `${ou} : noire`).toBeGreaterThan(22); expect(v.clarte, `${ou} : brûlée`).toBeLessThan(236); }
    }
    await propre();
  }, 200000);

  it("dans la vidéo : la moitié basse montre exactement l'animation que fond.json demande, peinte une seule fois par image", async () => {
    for (const n of ["billes", "pendules", "boulier", "anneau", "sablier"]) { nom = n; await repartir(); for (const t of [0, 7.4, 14.6]) {
      const r: any = await dans("fond", t); expect(r.place, n).toEqual([0, 960, 1080, 960]); expect(r.pareil, `${n} à ${t} s`).toBe(true); expect(r.encore, `${n} : repeinte pour rien`).toBe(0); expect(r.apres, n).toBeGreaterThan(0); expect(r.note.ecart).toBeGreaterThan(10); }
      await propre(); }
  }, 180000);

  it("un plan de dessin animé posé dans <Haut> : la tête d'un adulte reste sous le titre, du plan large au plan serré, et la toile fait juste la moitié haute", async () => {
    await repartir(); const H: number[] = []; for (const t of [0.6, 1.4, 2.4, 3.4, 4.5]) { const r: any = await dans("haut", t, 3); H.push(r.bas - r.haut); expect(r.haut, `à ${t} s`).toBeGreaterThan(236); expect(r.haut).toBeLessThan(330); expect(r.toile).toEqual([0, 0, 1080, 960]); }
    expect(Math.max(...H) / Math.min(...H), "le plan se resserre").toBeGreaterThan(1.15);
    const fiche = fs.readFileSync(path.join(KIT, "recettes/styles/fondhypnotique.md"), "utf8"), vue = /`const vue = (.+?);`/.exec(fiche)![1].replace(/: number/g, "");
    for (const z of [1, 1.2, 1.4]) { const r: any = await dans("haut", 1.5, 3, `((t) => (${vue})(${z}, 560))`); expect(Math.abs(r.bas - 735), `la caméra de la fiche, z ${z} : le sol juste au-dessus des sous-titres`).toBeLessThan(22); }
    await propre();
  }, 60000);

  it("la première image d'un film est nette et posée ; un plan suivant arrive avec son élan", async () => {
    await repartir(); const un: any = await dans("haut", 0, 0), deux: any = await dans("haut", 0, 3); expect(un.flou).toBe(""); expect(deux.flou).toContain("mvt");
  }, 60000);

  it("la gare : ce qui passe sur la voie est derrière le quai et ses lampadaires, devant l'autre quai", async () => { await repartir(); for (const h of ["jour", "nuit", "neige"]) { const r: any = await dans("gare", h); expect(r.avant, h).toBe(true); expect(r.devant, h).toBeGreaterThan(20); } await propre(); }, 60000);

  it("l'exemple : pendant tout le film, aucun texte sous un autre, au bord ou coupé, et aucune lueur", async () => {
    nom = "billes"; await repartir(); const P: [number, number][] = await o.p.evaluate(() => (window as any).exemple), F: string[] = [];
    for (let i = 1; i < P.length - 1; i++) { let avant = new Set<string>(); for (let t = P[i][0] + 0.55; t < P[i][1] - 0.2; t += 0.5) { const f: any[] = await dans("plan", i, t), ici = new Set(f.map((x) => `${x.q} « ${x.t} » ${x.par || x.cote || ""}`)); for (const x of ici) if (avant.has(x)) F.push(`plan ${i}, ${t.toFixed(1)} s : ${x}`); avant = ici; } }
    expect(F).toEqual([]); await propre();
  }, 200000);
});

it("la fiche dit ce qu'on voit, et interdit d'ajouter une lueur ; aucun reste de l'ancien fond qui brille", () => {
  const f = fs.readFileSync(path.join(KIT, "recettes/styles/fondhypnotique.md"), "utf8"); expect(f).toMatch(/Jamais de lueur, de halo ni de rayon/); expect(f).not.toMatch(/balles lumineuses|ligne lumineuse/);
  for (const m of lire(path.join(HYPNO, "liste.json")).motifs) expect(m.nom, m.id).not.toMatch(/lumi|néon|synthwave|lueur/i);
});
