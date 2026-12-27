import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Le dessin qui prend vie » dans un vrai carnet de croquis : un crayon trace, un pinceau peint, puis le dessin sort de la page en relief et vit
// (demandes du 26 décembre : « une nette amélioration visuelle dans tout, pas juste un fond » ; « est-ce que Clap sera capable de le faire tout seul ? »).
// Tout est rejoué dans un vrai navigateur et mesuré sur la photo de l'écran : ce que la fiche promet à Clap doit marcher quand il s'en sert seul.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-dessinvie-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/dessinvie.md"), "utf8");
const PAPIERS = ["creme", "aquarelle", "kraft", "bleu", "nuit"];

describe.skipIf(!navigateur)("3.34 : le dessin qui prend vie, dans un vrai navigateur", () => {
  let o: any;
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  /** monte une page et rend la photo de l'écran, au tiers ; `quoi` = [composant, réglages, ce qu'il contient] */
  const photo = async (quoi: any[], t = 1.5, page: any = {}) => { await J((a) => (window as any).montrer(a.quoi, a.t, a.page), { quoi, t, page }); const b = await o.p.screenshot({ type: "jpeg", quality: 96 }); return J((x: string) => (window as any).photo(x), b.toString("base64")); };
  const garder = () => J(() => (window as any).garder());
  /** ce qui a changé depuis la photo gardée : combien de points, et où */
  const change = (R?: number[], seuil?: number): Promise<{ n: number; haut: number; bas: number; g: number; d: number }> => J((a) => (window as any).changes(a.R, a.seuil), { R, seuil });
  const zone = (R: number[]): Promise<number[]> => J((r: number[]) => (window as any).zone(r), R);
  const outils = (): Promise<string[]> => J(() => (window as any).outils());
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {chargerPolices} from './Film'; import * as A from './formats/dessinvie'; import {PIECES} from './pieces'; import {DECORS_PATE} from './decors-pate'; import {PiecePate} from './pieces-pate'; import {clarte} from './vie';
      import {PLANS} from ${JSON.stringify(path.join(KIT, "exemples/styles/dessinvie"))};
      // les outils peints à la dernière peinture (le bureau est toujours posé en premier) : reconnus à la taille de leur objet (le pinceau est teint : ce n'est plus son image d'origine)
      const vus = [], gestes = {n: 0}, P = CanvasRenderingContext2D.prototype, pose = P.drawImage, OUTILS = Object.keys(PIECES).filter((n) => /^ast-dv_[a-z]+$/.test(n)); P.drawImage = function (I, ...a) { if (!this.canvas.isConnected) return pose.call(this, I, ...a); const l = I.naturalWidth || I.width, h = I.naturalHeight || I.height; if (I.tagName === 'IMG' && l === 1160 && h === 2062) { vus.length = 0; gestes.n = 0; } for (const n of OUTILS) if (PIECES[n].l === l && PIECES[n].h === h) vus.push(n.slice(7)); return pose.call(this, I, ...a); };
      for (const m of ['stroke', 'fill']) { const f = P[m]; P[m] = function (...a) { gestes.n++; return f.apply(this, a); }; }
      let r = null, vu = null; const neuf = () => { if (r) { try { r.unmount(); } catch (e) {} } document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>'; r = createRoot(document.getElementById('r')); };
      const attendre = async () => { for (let i = 0; i < 400; i++) { await new Promise((z) => setTimeout(z, 8)); if (window.__attend() <= 0) return; } };
      const el = (q, i) => { if (typeof q === 'string') return q; const [n, p, ...e] = q, C = n === 'PiecePate' ? PiecePate : A[n] || n, {vie, ...q2} = p || {}; return React.createElement(C, {...q2, ...(vie ? {vie: A[vie]()} : {}), key: i}, ...e.map(el)); };
      window.montrer = async (quoi, t, page) => { window.__f = Math.round(t * 30); neuf(); const {plan, ...p} = page || {}, X = plan !== undefined ? PLANS[plan][2] : () => <A.PageDv sousTitres={false} entree="aucune" {...p}>{quoi.map(el)}</A.PageDv>; vu = X; for (let i = 0; i < 2; i++) { flushSync(() => r.render(<X />)); await attendre(); } };
      // l'image d'après, sur la même page : combien de traits et d'aplats il a fallu refaire
      window.suivante = async (t) => { window.__f = Math.round(t * 30); gestes.n = -1; const X = vu; flushSync(() => r.render(<X />)); await attendre(); return gestes.n; };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; }; let vue = null;
      window.photo = async (b64) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0, 360, 640); vue = g.getImageData(0, 0, 360, 640).data; return true; };
      window.garder = () => { window.__g = vue; };
      window.zone = ([x, y, l, h]) => { const T = [0, 0, 0]; let n = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++, n++) for (let c = 0; c < 3; c++) T[c] += vue[(j * 360 + i) * 4 + c]; return T.map((v) => v / n); };
      window.changes = (R, seuil) => { const [x, y, l, h] = R || [0, 0, 1080, 1920]; let n = 0, haut = 9999, bas = -1, g = 9999, d = -1; for (let j = Math.max(0, y / 3 | 0); j < Math.min(640, (y + h) / 3); j++) for (let i = Math.max(0, x / 3 | 0); i < Math.min(360, (x + l) / 3); i++) { const k = (j * 360 + i) * 4; if (Math.abs(vue[k] - window.__g[k]) + Math.abs(vue[k + 1] - window.__g[k + 1]) + Math.abs(vue[k + 2] - window.__g[k + 2]) > (seuil || 60)) { n++; haut = Math.min(haut, j); bas = Math.max(bas, j); g = Math.min(g, i); d = Math.max(d, i); } } return {n, haut: haut * 3, bas: bas * 3 + 3, g: g * 3, d: d * 3 + 3}; };
      // combien de points de la page ne sont pas du papier nu
      window.couvert = (nom, [x, y, l, h], seuil) => { const c = A.PAPIERS_DV[nom].papier, p = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); let n = 0, N = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++, N++) { const k = (j * 360 + i) * 4; if (Math.abs(vue[k] - p[0]) + Math.abs(vue[k + 1] - p[1]) + Math.abs(vue[k + 2] - p[2]) > (seuil || 110)) n++; } return n / N; };
      window.rouges = ([x, y, l, h]) => { let n = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++) { const k = (j * 360 + i) * 4; if (vue[k] > vue[k + 1] + 70 && vue[k] > vue[k + 2] + 60) n++; } return n; };
      window.outils = () => [...vus]; window.relief = () => [...document.querySelectorAll('#r [data-bloc]')].filter((e) => !e.closest('[data-croquis]')).length;
      window.noms = () => ({sortis: Object.keys(A), decors: Object.keys(DECORS_PATE), plans: PLANS.map((p) => [p[0], p[1]])});
      const lum = (c) => { const v = (c.match(/[\\d.]+/g) || []).slice(0, 3).map((q) => { q = q / 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      window.sousTitres = () => { const b = document.querySelector('[data-sous-titres]'); if (!b) return null; const f = getComputedStyle(b).backgroundColor, F = (f.match(/[\\d.]+/g) || []).map(Number); return {plein: F.length < 4 || F[3] === 1, mots: [...b.querySelectorAll('span')].map((e) => { const S = getComputedStyle(e), a = parseFloat(S.opacity), C = (S.color.match(/[\\d.]+/g) || []).map(Number), vu = 'rgb(' + [0, 1, 2].map((i) => C[i] * a + F[i] * (1 - a)).join(',') + ')', x = lum(vu), y = lum(f); return {t: e.textContent, a, contraste: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)}; })}; };`, { courante: { minutage: { mots: [{ w: "Il", s: 0.1, e: 0.3 }, { w: "vole", s: 0.35, e: 0.7 }, { w: "loin", s: 0.75, e: 1.1 }] } } });
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  const CARRE = "M -200 -200 L 200 -200 L 200 200 L -200 200 Z", BLEU = "#1f6fd0";
  it("les trois temps d'un dessin, sur les cinq carnets : esquissé, tracé au crayon, peint, puis sorti de la page avec son ombre", async () => {
    for (const fond of PAPIERS) {
      const Q = [["DessinDv", { x: 540, y: 800, debut: 1.2, duree: 1, lavisDuree: 1, traits: [CARRE], lavis: [{ d: CARRE, c: BLEU }] }]], bord = [320, 580, 440, 440], coeur = [460, 720, 160, 160], page = { fond }, vide = async (t: number) => { await photo([], t, page); await garder(); return zone(coeur); }, ecart = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0);
      let nu = await vide(0.7); await photo(Q, 0.7, page); const esquisse = (await change(bord, 14)).n; expect(esquisse, `${fond} : on devine déjà la forme`).toBeGreaterThan(120); expect((await change(bord, 200)).n, `${fond} : à peine posée`).toBeLessThan(40); expect(ecart(await zone(coeur), nu), `${fond} : pas encore de couleur`).toBeLessThan(12);
      nu = await vide(1.7); await photo(Q, 1.7, page); const moitie = (await change(bord, 90)).n; nu = await vide(2.18); await photo(Q, 2.18, page); const tout = (await change([320, 580, 440, 440], 90)).n; expect(moitie, `${fond} : le trait avance`).toBeGreaterThan(60); expect(tout, `${fond} : il fait le tour`).toBeGreaterThan(moitie * 1.35); expect(ecart(await zone(coeur), nu), `${fond} : tracé, pas encore peint`).toBeLessThan(24);
      nu = await vide(2.9); await photo(Q, 2.9, page); const peint = await zone(coeur); expect(peint[2] - peint[0], `${fond} : peint en bleu`).toBeGreaterThan(nu[2] - nu[0] + 45); expect(await J(() => (window as any).relief()), `${fond} : encore à plat`).toBe(0);
      nu = await vide(4.2); await photo(Q, 4.2, page); const sorti = await zone(coeur), ombre = await change([750, 640, 40, 360], 24); expect(await J(() => (window as any).relief()), `${fond} : en relief`).toBeGreaterThan(0); expect(sorti[2] - sorti[0], `${fond} : sa vraie couleur`).toBeGreaterThan(100);
      // la lumière vient d'en haut : son bord du haut est clair, celui du bas sombre ; et il fait de l'ombre sur la page (sur le papier de nuit, déjà noir, elle ne se voit presque pas)
      const haut = (await zone([460, 582, 160, 9])).reduce((a, b) => a + b), bas = (await zone([460, 975, 160, 9])).reduce((a, b) => a + b); expect(haut, `${fond} : éclairé d'en haut`).toBeGreaterThan(bas + 60); if (fond !== "nuit") expect(ombre.n, `${fond} : son ombre sur la page`).toBeGreaterThan(300);
    }
  }, 60000);
  it("un trait tout droit se voit, debout comme couché, sur tous les papiers (le « ! » n'avait que son point), et les grands signes sont pleins", async () => {
    for (const fond of PAPIERS) for (const [d, R] of [["M 0 -240 L 0 240", [522, 570, 36, 460]], ["M -240 0 L 240 0", [310, 782, 460, 36]]] as [string, number[]][]) { await photo([], 2, { fond }); await garder(); await photo([["DessinDv", { x: 540, y: 800, debut: 0, duree: 0.8, traits: [d] }]], 2, { fond }); expect((await change(R, 70)).n, `${fond} : ${d}`).toBeGreaterThan(140); }
    for (const signe of ["!", "?"]) { await photo([], 3, { fond: "creme" }); await garder(); await photo([["SigneDv", { x: 540, y: 800, signe, couleur: "#d01f1f" }]], 3, { fond: "creme" }); expect(await J((r) => (window as any).rouges(r), [440, 590, 200, 250]), `${signe} : sa tige`).toBeGreaterThan(900); expect(await J((r) => (window as any).rouges(r), [500, 860, 80, 80]), `${signe} : son point`).toBeGreaterThan(150); }
  }, 40000);
  it("l'artiste n'a que deux mains : jamais deux crayons ni deux pinceaux à la fois, et chaque carnet a son outil", async () => {
    const Q = [300, 540, 780].map((x) => ["DessinDv", { x, y: 900, debut: 0.3, duree: 1.4, lavisDuree: 0.8, traits: ["M -90 0 C -60 -120 60 -120 90 0 Z"], lavis: [{ d: "M -90 0 C -60 -120 60 -120 90 0 Z", c: "#d0401f" }] }]);
    for (const [fond, outil] of [["creme", "crayon"], ["aquarelle", "crayon"], ["kraft", "crayon"], ["bleu", "plume"], ["nuit", "blanc"]]) {
      const tout = new Set<string>(); for (const t of [0.6, 1.1, 1.5, 1.9, 2.3]) { await photo(Q, t, { fond }); const v = await outils(); for (const n of new Set(v)) { tout.add(n); expect(v.filter((x) => x === n).length, `${fond}, ${t} s : ${n}`).toBe(1); } }
      expect([...tout].sort(), fond).toEqual([outil, "pinceau"].sort());
    }
    await photo(Q, 5); expect(await outils(), "le dessin fini, la main s'en va").toEqual([]);
  }, 40000);
  it("rien n'est dessiné ni peint sur le bureau : la feuille arrête tout ce qui déborde", async () => {
    const ROND = "M -420 0 A 420 420 0 1 0 420 0 A 420 420 0 1 0 -420 0 Z";
    for (const [fond, droite, bas] of [["creme", 1050, 1580], ["aquarelle", 1050, 1570], ["kraft", 1050, 1580], ["bleu", 1050, 1580], ["nuit", 1050, 1580]] as [string, number, number][]) {
      await photo([], 0, { fond }); await garder(); await photo([["DessinDv", { x: 900, y: 1450, debut: -4, duree: 1, traits: [ROND], lavis: [{ d: ROND, c: "#d0401f" }], relief: false }]], 0, { fond }); const c = await change([400, 900, 680, 1000], 60); expect(c.n, `${fond} : il est peint`).toBeGreaterThan(9000); expect(c.d, `${fond} : à droite`).toBeLessThan(droite); expect(c.bas, `${fond} : en bas`).toBeLessThan(bas);
    }
    // la mer en relief non plus
    await photo([], 3, { fond: "creme" }); await garder(); await photo([["MerDv", { y: 1200 }]], 3, { fond: "creme" }); const m = await change([0, 900, 1080, 1020], 60); expect(m.n).toBeGreaterThan(15000); expect(m.g).toBeGreaterThan(40); expect(m.d).toBeLessThan(1040); expect(m.bas).toBeLessThan(1580);
  }, 40000);
  it("chaque page de l'exemple est déjà dessinée à sa première image, et ne se vide jamais pendant le passage", async () => {
    const { plans } = await J(() => (window as any).noms()); expect(plans.length).toBeGreaterThanOrEqual(6); expect(plans[0][0]).toBe(0); for (let i = 1; i < plans.length; i++) expect(plans[i][0], "les plans se suivent sans trou").toBe(plans[i - 1][1]);
    const fonds: Record<number, string> = {}; for (let i = 0; i < plans.length; i++) for (const t of [0, 0.2, plans[i][1] - plans[i][0] - 0.07]) { await photo([], t, { plan: i }); let c = 1, f = ""; for (const p of PAPIERS) { const v = await J((a) => (window as any).couvert(a.p, a.R, 60), { p, R: [60, 200, 960, 1160] }); if (v < c) { c = v; f = p; } } if (t === 0.2) fonds[i] = f; expect(c, `page ${i + 1}, ${t.toFixed(2)} s (${f})`).toBeGreaterThan(0.02); }
    expect(new Set(Object.values(fonds)).size, "plusieurs carnets").toBeGreaterThanOrEqual(2);
  }, 60000);
  it("la page qui tourne : elle couvre d'abord la nouvelle, puis disparaît tout à fait en moins d'une demi-seconde", async () => {
    for (const fond of ["creme", "aquarelle", "nuit"]) { const Q = [["CroquisDv", { e: "🐢", debut: -3 }]]; await photo(Q, 0.1, { fond, entree: "aucune" }); await garder(); await photo(Q, 0.1, { fond, entree: "page" }); expect((await change(undefined, 40)).n, `${fond} : on voit la feuille`).toBeGreaterThan(5000); await photo(Q, 0.5, { fond, entree: "aucune" }); await garder(); await photo(Q, 0.5, { fond, entree: "page" }); expect((await change(undefined, 40)).n, `${fond} : elle est partie`).toBeLessThan(30); }
  }, 30000);
  it("n'importe quel émoji et n'importe quelle pièce se dessinent tout seuls, puis sortent de la page", async () => {
    for (const q of [["CroquisDv", { e: "🦁", taille: 500 }], ["CroquisDv", { e: "⚓", taille: 400 }], ["CroquisDv", { e: "🚂", taille: 500, vie: "respirerDv" }], ["CroquisDv", { x: 540, y: 1100 }, ["PiecePate", { nom: "voilier", x: 0, y: 0 }]], ["CroquisDv", {}, ["circle", { r: 160, fill: "#c22" }]]]) {
      const nom = JSON.stringify(q), R = [200, 400, 680, 900]; await photo([], 1.3); await garder(); await photo([q], 1.3); const trace = (await change(R, 90)).n; expect(trace, `${nom} : tracé`).toBeGreaterThan(250); expect(await outils(), nom).toContain("crayon"); expect(await J(() => (window as any).relief())).toBe(0);
      await photo([], 4); await garder(); await photo([q], 4); expect((await change(R, 90)).n, `${nom} : peint et sorti`).toBeGreaterThan(trace * 1.6); expect(await J(() => (window as any).relief()), nom).toBeGreaterThan(0);
    }
  }, 40000);
  it("les 38 décors deviennent des paysages peints ; ce qui est fini n'est jamais redessiné (le montage reste rapide)", async () => {
    const { decors } = await J(() => (window as any).noms()); expect(decors.length).toBe(38);
    for (const nom of decors) { await photo([["PaysageDv", { nom, cadre: [80, 240, 920, 1100], debut: -5, duree: 1, couleur: 1 }]], 0); const c = await J((a) => (window as any).couvert("creme", a, 45), [120, 280, 840, 1020]); expect(c, `${nom} : peint d'un bord à l'autre`).toBeGreaterThan(0.6); const n = await J(() => (window as any).suivante(0.2)); expect(n, `${nom} : la page est bien repeinte`).toBeGreaterThanOrEqual(0); expect(n, `${nom} : fini, il est posé d'un geste`).toBeLessThan(60); }
    const cites = [...FICHE.split("38 décors de Clap (")[1].split(")")[0].matchAll(/[a-z_]+/g)].map((m) => m[0]); expect(cites.length).toBeGreaterThan(20); for (const n of cites) expect(decors, n).toContain(n);
  }, 90000);
  it("les jours du calendrier se barrent un à un, jusqu'au dernier", async () => {
    const N: number[] = []; for (const t of [1, 1.8, 2.6, 3.4, 4.2]) { await photo([["CalendrierDv", { y: 800, debut: -2, jours: 30, coche: [1.2, 4] }]], t); N.push(await J((r) => (window as any).rouges(r), [250, 620, 580, 500])); }
    for (let i = 1; i < N.length; i++) expect(N[i], `${N}`).toBeGreaterThan(N[i - 1] + 100);
  }, 20000);
  it("chaque dessin prêt et chaque outil cité dans la fiche existe ; posé sans réglage, il se voit et sort de la page", async () => {
    const { sortis } = await J(() => (window as any).noms()), cites = [...new Set([...FICHE.matchAll(/\b([A-Za-z]+Dv)\b/g)].map((m) => m[1]))].filter((n) => n !== "grouperDv"); expect(cites.length).toBeGreaterThan(35); for (const n of cites) expect(sortis, `la fiche cite ${n}`).toContain(n);
    for (const nom of ["PapillonDv", "PapillonVolDv", "ChenilleDv", "ChrysalideDv", "SapinDv", "MontagnesDv", "SoleilDv", "NuageDv", "OiseauDv", "MerDv", "ArbreDv", "FleurDv", "MaisonDv", "BateauDv", "LuneDv", "EtoileDv", "CadreDv", "SigneDv", "CalendrierDv", "CarteAmeriqueDv"]) {
      expect(cites, `${nom} est dans la fiche`).toContain(nom); await photo([], 4.2); await garder(); await photo([[nom, nom === "PapillonVolDv" ? { x: 540, y: 800 } : {}]], 4.2); expect((await change([60, 200, 960, 1300])).n, `${nom} : on le voit`).toBeGreaterThan(nom === "PapillonVolDv" || nom === "OiseauDv" ? 60 : 500); expect(await J(() => (window as any).relief()), `${nom} : en relief`).toBeGreaterThan(0); expect(await outils(), `${nom} : la main est partie`).toEqual([]);
    }
  }, 60000);
  it("les sous-titres se lisent sur tous les papiers : une bande pleine, le mot dit et les mots à venir bien contrastés", async () => {
    for (const fond of PAPIERS) { await photo([], 0.5, { fond, sousTitres: true }); const s = await J(() => (window as any).sousTitres()); expect(s, fond).not.toBeNull(); expect(s.plein, `${fond} : la bande est pleine`).toBe(true); expect(s.mots.map((m: any) => m.t)).toEqual(["Il", "vole", "loin"]); for (const m of s.mots) expect(m.contraste, `${fond} : ${m.t} (${m.a})`).toBeGreaterThan(m.a < 1 ? 3 : 4.5); }
  }, 20000);
  it("les vidéos d'avant se montent encore : la plume posée à la main, l'encre d'avant, un papier composé", async () => {
    await photo([], 1); await garder(); await photo([["PlumeDv", { x: 500, y: 900 }]], 1); const c = await change(undefined, 60); expect(c.n).toBeGreaterThan(400); expect(Math.abs(c.bas - 900)).toBeLessThan(40);
    await photo([["DessinDv", { x: 540, y: 800, debut: -3, traits: [CARRE], lavis: [{ d: CARRE, c: BLEU, op: 0.5, depuis: [0, 0] }] }]], 1, { fond: { papier: "#f0e0c0", bord: "#a08040", encre: "#302010", accent: "#904020", grain: 0.2 } }); const z = await zone([460, 720, 160, 160]); expect(z[2]).toBeGreaterThan(z[0] + 30);
  }, 20000);
  it("ni halo, ni lueur, ni rayon : sur les cinq carnets, pendant qu'on dessine comme une fois fini", async () => {
    for (const fond of PAPIERS) for (const t of [0.8, 2, 4]) { await photo([["PaysageDv", { nom: "foret", duree: 1, couleur: 1 }], ["SoleilDv", {}], ["LuneDv", { x: 300 }], ["EtoileDv", { y: 1000 }]], t, { fond, titre: "Un essai", entree: "page" }); expect(await o.p.evaluate(lueurs), `${fond}, ${t} s`).toEqual([]); }
    expect(FICHE).toMatch(/Jamais de rond lumineux/);
  }, 40000);
});
