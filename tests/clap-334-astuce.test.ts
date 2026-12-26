import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « L'astuce du quotidien » avec de vrais objets sur un plan de travail au soleil (demande du 26 décembre : « une nette amélioration visuelle dans tout,
// pas juste un fond »). Tout est rejoué dans un vrai navigateur et mesuré sur la photo de l'écran : ce que la fiche promet à Clap doit marcher quand il s'en sert seul.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-astuce-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/astuce.md"), "utf8");

describe.skipIf(!navigateur)("3.34 : l'astuce, dans un vrai navigateur", () => {
  let o: any;
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  /** monte un plan et rend la photo de l'écran, au tiers ; `quoi` = [composant, réglages, ce qu'il contient] */
  const photo = async (quoi: any[], t = 1.5, plan: any = {}) => { await J((a) => (window as any).montrer(a.quoi, a.t, a.plan), { quoi, t, plan }); const b = await o.p.screenshot({ type: "jpeg", quality: 96 }); return J((x: string) => (window as any).photo(x), b.toString("base64")); };
  const garder = () => J(() => (window as any).garder());
  /** ce qui a changé depuis la photo gardée : combien de points, et où */
  const change = (R?: number[], seuil?: number): Promise<{ n: number; haut: number; bas: number; g: number; d: number }> => J((a) => (window as any).changes(a.R, a.seuil), { R, seuil });
  const zone = (R: number[]): Promise<number[]> => J((r: number[]) => (window as any).zone(r), R);
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {chargerPolices} from './Film'; import * as A from './formats/astuce'; import * as F from './formats'; import {EMOS} from './emo-liste';
      let r = null; const neuf = () => { if (r) { try { r.unmount(); } catch (e) {} } document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>'; r = createRoot(document.getElementById('r')); };
      let repos = 0; const attendre = async () => { for (let i = 0; i < 400; i++) { await new Promise((z) => setTimeout(z, 8)); if (window.__attend() <= repos) return; } };
      const el = (q, i) => { if (typeof q === 'string') return q; const [n, p, ...e] = q, C = A[n] || F[n] || n; return React.createElement(C, {...(p || {}), key: i}, ...e.map(el)); };
      window.montrer = async (quoi, t, plan) => { window.__f = Math.round(t * 30); neuf(); const {brut, ...p} = plan || {}, X = () => brut ? el(brut, 0) : <A.PlanAstuce titre="Un essai" palette="menthe" sousTitres={false} {...p}>{quoi.map(el)}</A.PlanAstuce>; for (let i = 0; i < 2; i++) { flushSync(() => r.render(<X />)); await attendre(); } };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; }; let vue = null;
      window.photo = async (b64) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0, 360, 640); vue = g.getImageData(0, 0, 360, 640).data; return true; };
      window.garder = () => { window.__g = vue; };
      window.zone = ([x, y, l, h]) => { const T = [0, 0, 0]; let n = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++, n++) for (let c = 0; c < 3; c++) T[c] += vue[(j * 360 + i) * 4 + c]; return T.map((v) => v / n); };
      window.changes = (R, seuil) => { const [x, y, l, h] = R || [0, 0, 1080, 1920]; let n = 0, haut = 9999, bas = -1, g = 9999, d = -1; for (let j = Math.max(0, y / 3 | 0); j < Math.min(640, (y + h) / 3); j++) for (let i = Math.max(0, x / 3 | 0); i < Math.min(360, (x + l) / 3); i++) { const k = (j * 360 + i) * 4; if (Math.abs(vue[k] - window.__g[k]) + Math.abs(vue[k + 1] - window.__g[k + 1]) + Math.abs(vue[k + 2] - window.__g[k + 2]) > (seuil || 60)) { n++; haut = Math.min(haut, j); bas = Math.max(bas, j); g = Math.min(g, i); d = Math.max(d, i); } } return {n, haut: haut * 3, bas: bas * 3 + 3, g: g * 3, d: d * 3 + 3}; };
      window.verts = ([x, y, l, h]) => { const T = [0, 0, 0]; let n = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++) { const k = (j * 360 + i) * 4; if (vue[k + 1] > vue[k] + 60 && vue[k + 1] > vue[k + 2] + 60) { n++; for (let c = 0; c < 3; c++) T[c] += vue[k + c]; } } return {n, c: T.map((v) => v / Math.max(1, n))}; };
      window.refus = async (quoi, plan) => { let m = ''; const h = (e) => { m = m || (e.error || e.reason || {}).message || e.message; e.preventDefault(); }; window.addEventListener('error', h); try { await window.montrer(quoi, 1, plan); } catch (e) { m = m || e.message; } window.removeEventListener('error', h); neuf(); repos = window.__attend(); return m; };   // un plan qui s'arrête en route laisse des images en attente : on ne les attend plus
      window.noms = () => ({sortis: Object.keys(A), tous: Object.keys(F), decors: A.DECORS_ASTUCE, palettes: Object.keys(A.PALETTES_ASTUCE)});
      window.toiles = () => [...document.querySelectorAll('#r canvas')].map((c) => { const b = c.getBoundingClientRect(); return {y: b.y, y2: b.bottom, decor: c.hasAttribute('data-decor'), filtre: getComputedStyle(c).filter}; });
      window.textes = () => [...document.querySelectorAll('#r text')].map((e) => { const b = e.getBoundingClientRect(); return {t: e.textContent, y: b.y, y2: b.bottom, x: b.x, x2: b.right}; });`, { courante: { minutage: { mots: [] } } });
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  /** chaque objet de la fiche, dans deux états : il se voit, et l'état change vraiment le dessin */
  const OBJETS: [string, any, any][] = [
    ["Bocal", { eau: 0.2 }, { eau: 0.8 }], ["Bocal", {}, { couleur: "#e0503a" }], ["Bocal", { eau: 0.3 }, { eau: 0.3, ouvert: 1, x: 400 }], ["Oeuf", { etat: "entier" }, { etat: "epluche" }], ["Oeuf", { etat: "fele" }, { etat: "colle" }], ["Oeuf", { etat: "entier" }, { etat: "coupe" }],
    ["Avocat", { mur: 0 }, { mur: 1 }], ["Avocat", { mur: 1 }, { coupe: true }], ["Banane", { mur: 0 }, { mur: 1 }], ["PommeAstuce", {}, { couleur: "#4f9a2c" }], ["Citron", {}, { rot: 60 }], ["VerreAstuce", { niveau: 0.1 }, { niveau: 0.9 }], ["VerreAstuce", { niveau: 0.6 }, { niveau: 0.6, glacons: 3 }],
    ["Casserole", {}, { couleur: "#2c6fbf" }], ["Casserole", {}, { bout: true }], ["SacPapier", { ferme: 0 }, { ferme: 1 }], ["SacPapier", {}, { plastique: true }], ["Cuillere", {}, { rot: 40 }], ["Saliere", {}, { verse: true }], ["Bouteille", { niveau: 0.9 }, { niveau: 0.3 }], ["Bouteille", {}, { verse: [0.2, 3], vers: [300, 1120] }],
    ["Bol", { contenu: "#f3dfae", niveau: 0.6 }, { contenu: "#7a3b1c", niveau: 0.6 }], ["Bol", {}, { couleur: "#d8483a" }], ["Poele", {}, { feu: true }], ["Planche", {}, { x: 420 }],
  ];
  it("chaque objet de la fiche se voit sur la table, et chacun de ses états change le dessin", async () => {
    await photo([], 1.5); await garder(); const vide = new Map<string, { n: number }>();
    for (const [n, a] of OBJETS) if (!vide.has(n)) { await photo([[n, { x: 540, pied: 1130, s: 1, entree: "aucune", ...a }]], 1.5); const c = await change([60, 330, 960, 900]); expect(c.n, `${n} : on le voit`).toBeGreaterThan(1200); vide.set(n, c); }
    for (const [n, a, b] of OBJETS) { await photo([[n, { x: 540, pied: 1130, s: 1, entree: "aucune", ...a }]], 1.5); await garder(); await photo([[n, { x: 540, pied: 1130, s: 1, entree: "aucune", ...b }]], 1.5); expect((await change([60, 330, 960, 900])).n, `${n} : ${JSON.stringify(b)} change le dessin`).toBeGreaterThan(180); }
  }, 170000);
  it("« pied » pose vraiment l'objet : il touche la table là où on l'a dit, à toutes les tailles, avec son ombre au soleil à sa droite", async () => {
    await photo([], 1.5); await garder();
    // le bas d'un objet rond ou large, vu un peu d'en haut, descend un peu sous le point où il touche la table : cet écart est le même où qu'on le pose
    for (const [n, x, s] of [["Oeuf", 540, 1.5], ["Oeuf", 300, 0.8], ["Bocal", 540, 1.05], ["PommeAstuce", 700, 1.2], ["Bouteille", 400, 0.9], ["Chose", 540, 1]] as const) {
      const ecarts: number[] = []; for (const pied of [1020, 1160]) {
        await photo([[n, { x, pied, s, entree: "aucune", ...(n === "Chose" ? { e: "👟", taille: 300 } : {}) }]], 1.5); const c = await change([x - 60 * s, 340, 56 * s, 1000], 110); ecarts.push(c.bas - pied); expect(c.bas, `${n} à ${pied} (taille ${s}) : posé, jamais en l'air`).toBeGreaterThan(pied - 14); expect(c.bas - pied, `${n} à ${pied} (taille ${s})`).toBeLessThan(84 * s);
        const ombre = await change([x + 150 * s, pied - 90 * s, 170 * s, 100 * s], 24); expect(ombre.n, `${n} : son ombre s'étend à droite, sur la table`).toBeGreaterThan(40);
      }
      expect(Math.abs(ecarts[0] - ecarts[1]), `${n} : ${ecarts}`).toBeLessThan(16);
    }
  }, 60000);
  it("ce qu'on met dans un bocal, un verre ou un bol est vraiment dedans : on le voit à travers le verre, sans ombre sur la table", async () => {
    for (const [n, e, R] of [["Bocal", ["Oeuf", { x: 0, y: 70, s: 0.8, entree: "aucune" }], [470, 960, 140, 150]], ["VerreAstuce", ["Citron", { x: 0, y: 30, s: 0.5, entree: "aucune" }], [490, 960, 100, 120]], ["Bol", ["Chose", { x: 0, y: -90, e: "🍓", taille: 200, entree: "aucune" }], [470, 880, 140, 120]]] as [string, any, number[]][]) {
      const P = { x: 540, pied: 1130, s: 1, entree: "aucune" }; await photo([[n, P]], 1.5); await garder(); await photo([[n, P, e]], 1.5); expect((await change(R)).n, `${n} : ce qu'il contient se voit`).toBeGreaterThan(350); expect((await change([780, 1000, 260, 200], 24)).n, `${n} : aucune ombre de plus sur la table`).toBeLessThan(30);
    }
  }, 40000);
  it("n'importe quel émoji devient un objet qui fait son geste, puis se repose ; un émoji sans objet 3D reste visible", async () => {
    for (const geste of ["secoue", "tremble", "frotte", "trempe", "verse", "bondit", "roule", "ecrase", "coupe", "fume", "gele"]) {
      const C = (t: number) => photo([["Chose", { e: "🍋", x: 540, pied: 1120, taille: 300, entree: "aucune", geste, quand: [1, 2], vers: [300, 1150], coule: "#7a4a1c" }]], t); await C(0.9); await garder(); let n = 0; for (const t of [1.25, 1.5, 1.75]) { await C(t); n = Math.max(n, (await change([0, 330, 1080, 900])).n); } expect(n, `${geste} : il se passe quelque chose`).toBeGreaterThan(160);
      if (["secoue", "tremble", "frotte", "bondit", "trempe"].includes(geste)) { await C(2.6); await garder(); await photo([["Chose", { e: "🍋", x: 540, pied: 1120, taille: 300, entree: "aucune" }]], 2.6); expect((await change([0, 330, 1080, 900])).n, `${geste} : il revient à sa place`).toBeLessThan(150); }
    }
    await photo([], 1.5); await garder(); await photo([["Chose", { e: "🇫🇷", x: 540, pied: 1120, taille: 300, entree: "aucune" }]], 1.5); expect((await change([300, 700, 480, 480])).n, "un drapeau (pas d'objet 3D) reste visible").toBeGreaterThan(400);
    await photo([["Chose", { x: 540, pied: 1120, taille: 300, entree: "aucune" }, ["rect", { x: -120, y: -120, width: 240, height: 240, rx: 30, fill: "#2f6fe0" }]]], 1.5); const c = await zone([500, 920, 80, 80]); expect(c[2], "un dessin à soi, posé sur la table").toBeGreaterThan(c[0] + 60);
  }, 120000);
  it("cinq décors, chacun vraiment différent ; un nom inconnu s'arrête avec la liste ; sans table, un mur seul", async () => {
    const { decors } = await J(() => (window as any).noms()); expect(decors).toEqual(["cuisine", "eau", "atelier", "jardin", "uni"]);
    const vues: string[] = []; for (const decor of ["cuisine", "eau", "atelier", "jardin"]) { await photo([], 1.5, { decor }); if (vues.length) expect((await change()).n, `${decor} et ${vues.at(-1)}`).toBeGreaterThan(40000); await garder(); vues.push(decor); }
    await photo([], 1.5); await garder(); await photo([], 1.5, { decor: "cuisine" }); expect((await change()).n, "sans décor dit : la cuisine").toBe(0); await photo([], 1.5, { table: false }); expect((await change([0, 960, 1080, 500])).n, "la table se retire").toBeGreaterThan(30000);
    const m = await J(() => (window as any).refus([], { decor: "salon" })); expect(m).toContain("salon"); for (const d of ["cuisine", "eau", "atelier", "jardin"]) expect(m).toContain(d);
  }, 40000);
  it("la couleur du mur change avec la palette, jamais celle des objets ni de la table", async () => {
    const mur: number[][] = []; for (const palette of ["menthe", "peche", "ciel", "citron", "lavande", "ardoise"]) { await photo([["PommeAstuce", { x: 540, pied: 1130, s: 1.2, entree: "aucune" }]], 1.5, { palette }); mur.push([...(await zone([80, 60, 300, 90])), ...(await zone([490, 980, 100, 60])), ...(await zone([60, 1600, 300, 200]))]); }
    for (let i = 0; i < mur.length; i++) for (let j = i + 1; j < mur.length; j++) expect(Math.hypot(...[0, 1, 2].map((c) => mur[i][c] - mur[j][c])), `murs ${i} et ${j}`).toBeGreaterThan(14);
    for (const m of mur.slice(1)) for (let c = 3; c < 9; c++) expect(Math.abs(m[c] - mur[0][c])).toBeLessThan(3);
  }, 30000);
  it("une couleur demandée ne teint que ce qui la porte : la pomme change, sa feuille reste verte ; le couvercle suit la palette, le verre jamais", async () => {
    const pomme = async (couleur: string) => { await photo([["PommeAstuce", { x: 540, pied: 1130, s: 1.5, entree: "aucune", couleur }]], 1.5); return { corps: await zone([440, 940, 60, 60]), feuille: await J((q: number[]) => (window as any).verts(q), [560, 660, 240, 130]) }; };
    const a = await pomme("#d8342c"), b = await pomme("#2c62d8"); expect(a.corps[0]).toBeGreaterThan(a.corps[2] + 80); expect(b.corps[2]).toBeGreaterThan(b.corps[0] + 60); expect(a.feuille.n, "la feuille").toBeGreaterThan(150); expect(Math.abs(a.feuille.n - b.feuille.n)).toBeLessThan(12); for (let c = 0; c < 3; c++) expect(Math.abs(a.feuille.c[c] - b.feuille.c[c])).toBeLessThan(5);
    const bocal = async (palette: string) => { await photo([["Bocal", { x: 540, pied: 1130, s: 1.1, entree: "aucune", eau: 0 }]], 1.5, { palette, table: false }); return zone([500, 690, 80, 30]); };
    const m = await bocal("menthe"), l = await bocal("ardoise"); expect(Math.hypot(...m.map((v, i) => v - l[i])), "deux palettes, deux couvercles").toBeGreaterThan(40);
  }, 20000);
  it("le titre ne touche jamais les étapes, la carte et le minuteur restent lisibles, et rien ne sort de l'écran", async () => {
    await photo([["Casserole", { x: 540, pied: 1160, s: 1.2, bout: true }]], 2.6, { titre: "Éplucher un œuf dur\nen quelques secondes", accent: "en quelques secondes", etapes: ["Cuire", "Dans le bocal", "Secouer"], etape: 1, carte: { texte: "Fais cuire l'œuf, puis passe-le sous l'eau froide." }, chrono: undefined });
    const T: any[] = await J(() => (window as any).textes()), etapes = T.filter((x) => /Cuire|Dans le bocal|Secouer/.test(x.t)); expect(etapes.length).toBe(3); expect(T.some((x) => /tape 1 sur 3/i.test(x.t))).toBe(true); for (const x of T) { expect(x.x, x.t).toBeGreaterThan(30); expect(x.x2, x.t).toBeLessThan(1050); }
    const titre: any[] = (await J(() => [...document.querySelectorAll("#r [data-titre] span, #r span")].filter((e) => /secondes/.test(e.textContent || "") && !e.children.length).map((e) => { const b = e.getBoundingClientRect(); return { y: b.y, y2: b.bottom }; }))) as any[]; if (titre.length) expect(Math.max(...titre.map((x) => x.y2))).toBeLessThan(Math.min(...etapes.map((x) => x.y)) + 6);
    expect(Math.max(...T.filter((x) => /froide/.test(x.t)).map((x) => x.y2))).toBeLessThan(1390);
  }, 20000);
  it("les plans d'avant, écrits avec « y », gardent leur place", async () => {
    await photo([], 1.5, { table: false }); await garder(); for (const [n, y, s] of [["Oeuf", 850, 1], ["PommeAstuce", 780, 1.1], ["VerreAstuce", 820, 1]] as const) { await photo([[n, { x: 540, y, s, entree: "aucune" }]], 1.5, { table: false }); const c = await change([380, 480, 260, 800], 110); expect(Math.abs((c.haut + c.bas) / 2 - y), `${n} centré à ${y}`).toBeLessThan(60); }
  }, 20000);
  it("ni halo, ni lueur, ni rayon : dans aucun décor, autour d'aucun objet, avec aucun effet", async () => {
    const PLANS: [any[], any][] = [[[["Bocal", { x: 400, pied: 1150, ouvert: 1, plouf: 1, eau: 0.4 }], ["Etincelles", { x: 540, y: 700, r: 300, debut: 0.8 }]], { decor: "eau" }], [[["Casserole", { x: 540, pied: 1160, bout: true }], ["Vapeur", { x: 540, y: 760 }], ["Verdict", { x: 800, y: 640, bon: true, debut: 0.4 }]], { decor: "atelier" }], [[["Gaz", { de: [540, 900], a: [540, 600], nom: "éthylène", debut: 0.2 }], ["Repere", { x: 300, y: 560, texte: "ici", vers: [500, 800], debut: 0.2 }]], { decor: "jardin" }], [[["LoupeAstuce", { x: 540, y: 845, r: 345, debut: 0.2, fond: "#d6ecfb" }, ["Plouf", { x: 0, y: 0, debut: 1.2 }]]], { table: false, palette: "ardoise" }]];
    for (const [q, plan] of PLANS) { await photo(q, 1.5, plan); expect(await o.p.evaluate(lueurs), JSON.stringify(plan)).toEqual([]); expect((await J(() => (window as any).toiles())).every((c: any) => c.filtre === "none"), "aucun filtre refait à chaque image").toBe(true); }
  }, 30000);
  it("la fiche ne cite que des composants qui existent, et n'en oublie aucun", async () => {
    const { sortis, tous, palettes } = await J(() => (window as any).noms()), cites = new Set([...FICHE.matchAll(/`<?([A-Z][A-Za-z]+)/g)].map((m) => m[1])); for (const n of cites) expect(tous.includes(n) || ["SousLaCoquille"].includes(n), `la fiche cite ${n}`).toBe(true);
    const techniques = ["PalCtx", "TableCtx", "PhotoAstuce", "PALETTES_ASTUCE", "DECORS_ASTUCE", "PlanAstuce"]; for (const n of sortis.filter((x: string) => /^[A-Z]/.test(x) && !techniques.includes(x))) expect(FICHE, `${n} n'est pas dans la fiche`).toContain(n);
    for (const p of palettes) expect(FICHE).toContain("`" + p + "`"); for (const g of ["secoue", "tremble", "frotte", "trempe", "verse", "bondit", "roule", "ecrase", "coupe", "fume", "gele"]) expect(FICHE).toContain("`" + g + "`");
  }, 10000);
});
