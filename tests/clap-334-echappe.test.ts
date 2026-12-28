import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";
import { rouler } from "../fabrique-videos/kit/moteur/src/formats/peintre";

// 3.34 : « La balle va-t-elle s'échapper ? » refaite (« Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je veux une nette
// amélioration Visuel dans tout », 26 décembre 2026). Cinq mondes : porcelaine, sucre d'orge, verre, glace à l'eau, biscuits. La bille roule et laisse sa
// trace, les chocs marquent l'anneau, les morceaux s'entassent. Le vrai calcul tourne sur de faux dossiers ; le vrai dessin, dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-echappe334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), dossier = (n: string) => path.join(D, "videos", n);
const outil = (...a: string[]) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", [path.join(KIT, "outils/physique/echappe.py"), ...a], { cwd: KIT, timeout: 110000, env: { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" } }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const LONGUE = "De plus en plus vite : elle finira par trouver la sortie ?";
const CAS: [string, string[]][] = [["porcelaine", ["--graine", "3000", "--regle", "couches", "--duree", "tres_courte"]], ["sucre", ["--graine", "2611", "--regle", "couches", "--duree", "tres_courte"]], ["verre", ["--graine", "3002", "--regle", "accelere", "--duree", "tres_courte", "--accroche", LONGUE]],
  ["glace", ["--graine", "2003", "--regle", "grossit", "--duree", "courte"]], ["biscuit", ["--graine", "2009", "--regle", "couches", "--duree", "courte"]], ["blanche", ["--graine", "2001", "--regle", "naissance", "--duree", "tres_courte"]]];
const V: Record<string, any> = {}, DIT: Record<string, string> = {}, positions = (n: string) => { const b = fs.readFileSync(path.join(dossier(n), "medias/echappe.bin")); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
beforeAll(async () => {
  const faire = async ([n, a]: [string, string[]]) => { fs.mkdirSync(dossier(n), { recursive: true }); const r = await outil(dossier(n), ...a); expect(r.code, r.dit.slice(-500)).toBe(0); V[n] = lire(path.join(dossier(n), "medias/echappe.json")); DIT[n] = r.dit; };
  await Promise.all([0, 1, 2].map(async (q) => { for (const c of CAS.filter((_, i) => i % 3 === q)) await faire(c); }));
}, 200000);

// 28 décembre 2026 : l'outil disait « 749 rebonds, 38 balles » quand l'écran s'arrêtait à 573 et 33 (il comptait aussi après l'évasion) ; Clap pouvait le recopier dans un titre
it("les nombres que dit l'outil sont ceux que l'écran affiche à la fin, dans son message et dans le fichier que lit Clap", () => {
  let apres = 0;
  for (const [n] of CAS) {
    const S = V[n], ph = lire(path.join(dossier(n), "physique.json")), nr = S.rebonds.filter((r: number[]) => r[0] <= S.fin).length, nb = S.naissances.filter((x: number) => x <= S.fin).length; apres += S.rebonds.length - nr;
    expect([ph.rebonds, ph.balles], n).toEqual([nr, nb]); expect(DIT[n], n).toContain(`${nr} rebonds, ${nb} balles,`);
  }
  expect(apres, "des balles rebondissent encore après la fin").toBeGreaterThan(0);
});

describe.skipIf(!navigateur)("la balle et ses anneaux, dans un vrai navigateur", () => {
  let o: any, nom = ""; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Echappe, mecaniqueEchappe} from './formats/echappe';
      let r = null; const attendre = async () => { for (let k = 0; k < 400 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); };
      let P = {}; window.monter = async (t, p = {}) => { P = p; await chargerPolices(); await document.fonts.ready; r?.unmount(); window.__f = Math.round(t * 30); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); flushSync(() => r.render(<Echappe {...P} />)); await attendre(); await new Promise((x) => setTimeout(x, 40)); flushSync(() => r.render(<Echappe {...P} />)); };
      window.voir = (t) => { window.__f = Math.round(t * 30); flushSync(() => r.render(<Echappe {...P} />)); return {fautes: regarder(document.querySelector('[data-film]')), texte: [...document.querySelectorAll('[data-film] span, [data-film] div')].filter((e) => !e.children.length && e.textContent).map((e) => e.textContent).join(' | ')}; };
      // toutes les images une par une, puis les mêmes instants à l'envers dans une fenêtre neuve : ce qui diffère, et ce qui plante
      const points = () => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, L = []; for (let i = 0; i < d.length; i += 148) L.push(d[i], d[i + 1], d[i + 2]); return L; };
      window.passer = async (T) => { const A = {}, pannes = [], ecarts = {}, un = (f) => { window.__f = f; try { flushSync(() => r.render(<Echappe {...P} />)); } catch (x) { pannes.push(f + ' : ' + x); } }; for (let f = 0; f <= T[T.length - 1] && pannes.length < 3; f++) { un(f); if (T.includes(f)) A[f] = points(); }
        await window.monter(T[T.length - 1] / 30); for (const f of [...T].reverse()) { un(f); const B = points(); let n = 0; for (let k = 0; k < B.length; k++) if (Math.abs(A[f][k] - B[k]) > 3) n++; ecarts[f] = n; } return {pannes, ecarts, differentes: new Set(T.map((f) => A[f].reduce((x, v) => (x * 31 + v) | 0, 7))).size}; };
      window.image = (x, y, l, h) => Uint8ClampedArray.from(document.querySelector('canvas').getContext('2d').getImageData(x, y, l, h).data);
      window.monde = (regle, graine) => mecaniqueEchappe.mondeDe({regle, graine}).plateau; window.bas = mecaniqueEchappe.SOL;
      window.mecanique = async () => { const S = await (await fetch('/courante/medias/echappe.json')).json(), P = new Float32Array(await (await fetch('/courante/medias/echappe.bin')).arrayBuffer()), K = mecaniqueEchappe.preparer(S, P); return {s: K.s, Rd: K.Rd, coups: K.coups.map((c) => c.a), Z: Array.from(K.Z), zMax: K.zMax}; };`,
    { servir: (u) => { const m = /courante\/medias\/(echappe\.(?:json|bin))$/.exec(u); return m ? fs.readFileSync(path.join(dossier(nom), "medias", m[1])) : null; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) fautes.push(m.text().slice(0, 300)); });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const ouvrir = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); await o.p.evaluate((x: number) => (window as any).monter(x), t); };
  const voir = (t: number) => o.p.evaluate((x: number) => (window as any).voir(x), t) as Promise<{ fautes: any[]; texte: string }>;
  const plat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, " ");

  it.each(CAS.map((c) => c[0]))("%s : la question, les compteurs et la règle se lisent du début à la fin, sans lueur, et la fin dit ce que le calcul a décidé", async (n) => {
    const S = V[n], issue = S.issue === "evadee" ? "Évadée" : "Coincée"; await ouvrir(n);
    const z = await voir(0); for (const m of plat(S.accroche).split(" ")) expect(plat(z.texte)).toContain(m); expect(plat(z.texte)).toContain(plat(S.regleTexte)); expect(z.texte).toContain({ couches: "Anneaux", grossit: "Taille", accelere: "Vitesse", naissance: "Balles" }[S.regle as string]);
    let avant: any[] = []; for (let t = 0; t < S.duree - 0.05; t += 0.7) { const x = await voir(t); if (t < S.fin) expect(x.texte, `${t} s`).not.toMatch(/Évadée|Coincée/); for (const d of x.fautes) if (avant.some((e) => e.q === d.q && e.t === d.t)) throw new Error(`${n}, ${t.toFixed(1)} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = x.fautes; }
    const fin = await voir(S.duree - 0.1), nb = S.rebonds.filter((r: number[]) => r[0] <= S.fin + 0.01).length; expect(fin.texte).toContain(issue); expect(plat(fin.texte)).toContain(`${nb} rebonds · ${Math.floor(S.fin)} secondes`); expect(fin.fautes).toEqual([]);
    if (S.regle === "couches") expect(fin.texte).toMatch(/Anneaux \| 0 /);
    expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]);
  }, 170000);
  it("la bille touche vraiment le bord de l'anneau qu'on voit, et c'est le bon anneau qui prend le coup", async () => {
    for (const n of ["porcelaine", "sucre", "biscuit"]) {
      const S = V[n]; await ouvrir(n); const K = await o.p.evaluate(() => (window as any).mecanique()) as { s: number; Rd: number[]; coups: number[] }; expect(K.coups).toHaveLength(S.rebonds.length);
      S.rebonds.forEach(([t, , x, y]: number[], i: number) => { const a = K.coups[i], bord = K.Rd[a] - K.s, d = Math.hypot(x - S.centre[0], y - S.centre[1]); expect(S.anneaux[a].casse === null || S.anneaux[a].casse > t - 1e-6, `${n}, ${t} s`).toBe(true); expect(Math.abs(d + S.rayon0 - bord), `${n}, ${t} s : ${d} pour ${bord}`).toBeLessThan(5); });
    }
  }, 60000);
  it("la caméra finit toujours droite, et ne découvre jamais le bord du plateau", async () => {
    for (const n of ["porcelaine", "biscuit"]) { await ouvrir(n); const K = await o.p.evaluate(() => (window as any).mecanique()) as { Z: number[]; zMax: number }, S = V[n]; expect(Math.min(...K.Z)).toBeGreaterThan(0.985); expect(K.zMax).toBeLessThan(1.6); expect(K.Z[Math.floor((S.fin + 1.2) * 30)]).toBe(1); expect(K.Z[20]).toBe(1); }
  }, 60000);
  it("les morceaux s'entassent en bas, sans cacher la petite phrase", async () => {
    const S = V.sucre; await ouvrir("sucre"); const R = await o.p.evaluate(([fin]: number[]) => { const w = window as any, bas = w.bas as number, ecart = (A: Uint8ClampedArray, B: Uint8ClampedArray) => { let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 60) n++; return n / (A.length / 4); };
      w.voir(0); const t0 = w.image(60, bas - 90, 960, 80), p0 = w.image(280, bas + 26, 520, 26); w.voir(fin); return [ecart(t0, w.image(60, bas - 90, 960, 80)), ecart(p0, w.image(280, bas + 26, 520, 26))]; }, [S.duree - 0.1]) as number[];
    expect(R[0]).toBeGreaterThan(0.45); expect(R[1]).toBeLessThan(0.02);
  }, 60000);
  it("la bille laisse sa trace : le plateau n'est plus le même là où elle est passée, il est intact ailleurs", async () => {
    for (const n of ["blanche", "glace"]) {
      const S = V[n], P = positions(n), nb = S.nbBalles, k = Math.round(1.1 * 60), x = Math.round(P[k * nb * 3]), y = Math.round(P[k * nb * 3 + 1]); await ouvrir(n);
      const R = await o.p.evaluate(([x, y, t]: number[]) => { const w = window as any, m = (A: Uint8ClampedArray, B: Uint8ClampedArray) => { let s = 0; for (let q = 0; q < A.length; q += 4) s += Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2]); return s / (A.length / 4); }; w.voir(0); const a = w.image(x - 4, y - 4, 9, 9), c = w.image(500, 1580, 80, 60); w.voir(t); return [m(a, w.image(x - 4, y - 4, 9, 9)), m(c, w.image(500, 1580, 80, 60))]; }, [x, y, Math.min(S.fin - 0.1, 4)]) as number[];
      expect(R[0], n).toBeGreaterThan(25); expect(R[1], n).toBeLessThan(6);
    }
  }, 60000);
  it("la même image, qu'on y arrive d'un coup ou une image sur deux (le montage se partage entre deux fenêtres), même pendant un éclat et un mouvement de caméra", async () => {
    for (const n of ["sucre", "biscuit"]) {
      const f = Math.round((V[n].anneaux[0].casse + 0.35) * 30); await ouvrir(n);
      const e = await o.p.evaluate(async (f: number) => { const w = window as any; for (let k = f % 2; k <= f; k += 2) w.voir(k / 30); const A = w.image(0, 0, 1080, 1920); await w.monter(f / 30); w.voir(f / 30); const B = w.image(0, 0, 1080, 1920); let d = 0; for (let k = 0; k < A.length; k++) if (Math.abs(A[k] - B[k]) > 3) d++; return d; }, f); expect(e, n).toBe(0);
    }
  }, 90000);
  it.each(["sucre", "blanche"])("toutes les images se dessinent, une par une, et aucune ne dépend de celles peintes avant elle, %s", async (n) => {
    const S = V[n], C = (S.anneaux || []).map((a: any) => a.casse).filter((x: any) => typeof x === "number" && x > 0).sort((a: number, b: number) => a - b), fin = Math.floor(S.duree * 30) - 1, T = [...new Set([0, 40, ...[0, 0.5, 0.9].filter(() => C.length).map((k) => Math.round((C[Math.floor(k * (C.length - 1))] + 0.3) * 30)), Math.round(fin * 0.6), fin - 40, fin])].filter((f) => f <= fin).sort((a, b) => a - b);
    await ouvrir(n); const R = await o.p.evaluate((x: number[]) => (window as any).passer(x), T); expect(R.pannes).toEqual([]); expect(Object.values(R.ecarts), JSON.stringify(R.ecarts)).toEqual(T.map(() => 0)); expect(R.differentes).toBe(T.length); expect(fautes.splice(0)).toEqual([]);
  }, 170000);
  it("une bille coincée n'est jamais cachée par le mot de la fin : elle passe par-dessus", async () => {
    const S = V.glace; expect(S.issue).toBe("coincee"); const P = positions("glace"), L: [number, number, number, number][] = []; for (let f = Math.ceil((S.fin + 0.9) * 30); f / 30 < S.duree - 0.1; f += 4) { const k = 2 * f * S.nbBalles * 3; L.push([f / 30, P[k], P[k + 1], P[k + 2]]); }
    const D_ = L.filter(([, x, y, r]) => Math.abs(x - 540) < 280 + r && Math.abs(y - 1000) < 90 + r); expect(D_.length).toBeGreaterThan(2); await ouvrir("glace");
    const lire_ = async (mot: string) => { await o.p.evaluate((m: string) => (window as any).monter(0, { finTexte: m }), mot); return o.p.evaluate((L: number[][]) => L.map(([t, x, y, r]) => { const w = window as any; w.voir(t); const c = Math.round(r * 0.66); return w.image(Math.round(x) - c, Math.round(y) - c, 2 * c, 2 * c).reduce((s: number, v: number, i: number) => (s * 31 + v * ((i % 97) + 1)) % 1000000007, 7); }), D_); };
    expect(await lire_("Coincée !")).toEqual(await lire_("Bloquée !"));
  }, 90000);
  it("les cinq mondes sortent tous, et « la blanche » n'est jamais sur un plateau blanc", async () => {
    await ouvrir("sucre"); const M = await o.p.evaluate(() => ["couches", "naissance"].map((r) => [...new Set(Array.from({ length: 60 }, (_, g) => (window as any).monde(r, g)))].sort())) as string[][];
    expect(M[0]).toEqual(["ardoise", "farine", "givre", "pierre", "sucre"]); expect(M[1]).toEqual(["ardoise", "givre", "pierre"]);
  }, 60000);
});

it("une bille qui avance de sa longueur de tour a fait un tour : elle roule, elle ne glisse pas", () => {
  const r = 20, n = 101, M = rouler(1, n, (k) => [100 + (k / 100) * 2 * Math.PI * r, 300, r]), ecart = (a: number, b: number) => Math.max(...Array.from({ length: 9 }, (_, q) => Math.abs(M[a * 9 + q] - M[b * 9 + q])));
  expect(ecart(0, 100)).toBeLessThan(0.01); expect(ecart(0, 50)).toBeGreaterThan(1); const N = rouler(1, 4, (k) => (k < 2 ? [NaN, NaN, NaN] : [10 * k, 0, r])); expect(Array.from(N).every((v) => Number.isFinite(v))).toBe(true);
});

it("la recette dit ce qu'on voit, et interdit d'ajouter une lueur", () => {
  const r = fs.readFileSync(path.join(KIT, "recettes/styles/echappe.md"), "utf8").replace(/\s+/g, " "); expect(r).toContain("Jamais de lueur, de halo ni de rayon"); expect(r).not.toMatch(/balles lumineuses/); for (const m of ["porcelaine", "sucre d'orge", "verre de couleur", "glace à l'eau", "biscuits"]) expect(r).toContain(m); expect(r).toContain("c'est la physique qui la décide");
});
