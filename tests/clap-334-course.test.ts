import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : la course éliminatoire refaite (« Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je veux une nette
// amélioration Visuel dans tout », 26 décembre 2026). Un petit stade en bois vu de dessus : de vraies billes, un mur émaillé qui s'écaille, des supporters
// qui tombent avec leur équipe. Le vrai calcul tourne sur de faux dossiers ; le vrai dessin, dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-course334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => JSON.parse(fs.readFileSync(f, "utf8")), dossier = (n: string) => path.join(D, "videos", n);
const outil = (...a: string[]) => new Promise<{ code: number; dit: string }>((ok) => execFile("python3", [path.join(KIT, "outils/physique/course.py"), ...a], { cwd: KIT, timeout: 110000, env: { ...process.env, CLAP_SANS_MODAL: "1", PYTHONDONTWRITEBYTECODE: "1" } }, (e: any, so, se) => ok({ code: e ? (e.code ?? 1) : 0, dit: so + se })));
const LONGS = [["Les Dragons de la Montagne Rouge", ["#b3121d", "#111111"], "v"], ["Les Petits Pingouins du Grand Nord", ["#111111", "#ffffff", "#111111"], "v"], ["Étoile de Bourg-en-Bresse", ["#1f4fbf", "#f7c600"], "h"], ["La Horde", ["#1a8f3c"], "h"]].map(([nom, bandes, sens]) => ({ nom, bandes, sens }));
const V: Record<string, any> = {};
const CAS: [string, string[]][] = [["pays", ["--graine", "2026", "--billes", "19", "--duree", "tres_courte"]], ["longs", ["--graine", "1001", "--equipes-fichier", path.join(D, "longs.json"), "--duree", "tres_courte", "--accroche", "Mise tout sur une seule équipe : laquelle va survivre jusqu'à la toute fin ?"]], ["foule", ["--graine", "1004", "--billes", "24", "--duree", "courte"]]];
beforeAll(async () => {
  fs.writeFileSync(path.join(D, "longs.json"), JSON.stringify(LONGS));
  await Promise.all(CAS.map(async ([n, a]) => { fs.mkdirSync(dossier(n), { recursive: true }); const r = await outil(dossier(n), ...a); expect(r.code, r.dit.slice(-500)).toBe(0); V[n] = lire(path.join(dossier(n), "medias/course.json")); }));
}, 180000);

describe.skipIf(!navigateur)("la course éliminatoire : le stade en bois, dans un vrai navigateur", () => {
  let o: any, nom = ""; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Course, mecaniqueCourse} from './formats/course';
      let r = null; const attendre = async () => { for (let k = 0; k < 400 && window.__attend() > 0; k++) await new Promise((x) => setTimeout(x, 20)); };
      window.monter = async (t) => { await chargerPolices(); await document.fonts.ready; r?.unmount(); window.__f = Math.round(t * 30); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); flushSync(() => r.render(<Course />)); await attendre(); await new Promise((x) => setTimeout(x, 40)); flushSync(() => r.render(<Course />)); };
      window.voir = (t) => { window.__f = Math.round(t * 30); flushSync(() => r.render(<Course />)); return {fautes: regarder(document.querySelector('[data-film]')), texte: document.getElementById('r').innerText}; };
      window.toile = () => { const c = document.querySelector('canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
      // toutes les images une par une, puis les mêmes instants à l'envers dans une fenêtre neuve : ce qui diffère, et ce qui plante
      const points = () => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, L = []; for (let i = 0; i < d.length; i += 148) L.push(d[i], d[i + 1], d[i + 2]); return L; };
      window.passer = async (T) => { const A = {}, pannes = [], ecarts = {}, un = (f) => { window.__f = f; try { flushSync(() => r.render(<Course />)); } catch (x) { pannes.push(f + ' : ' + x); } }; for (let f = 0; f <= T[T.length - 1] && pannes.length < 3; f++) { un(f); if (T.includes(f)) A[f] = points(); }
        await window.monter(T[T.length - 1] / 30); for (const f of [...T].reverse()) { un(f); const B = points(); let n = 0; for (let k = 0; k < B.length; k++) if (Math.abs(A[f][k] - B[k]) > 3) n++; ecarts[f] = n; } return {pannes, ecarts, differentes: new Set(T.map((f) => A[f].reduce((x, v) => (x * 31 + v) | 0, 7))).size}; };
      // la vidéo entière sur une toile repeinte en rose avant chaque image : ce qui en reste au bord n'est couvert par rien
      window.bords = (n) => { const c = document.querySelector('canvas'), g = c.getContext('2d'), F = []; for (let f = 0; f < n; f++) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 1080, 1920); window.__f = f; flushSync(() => r.render(<Course />)); for (const [x, y, l, h] of [[0, 0, 1, 1920], [1079, 0, 1, 1920], [0, 0, 1080, 1], [0, 1919, 1080, 1]]) { const d = g.getImageData(x, y, l, h).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] < 20 && d[i + 2] > 235) k++; if (k) F.push(f + ' : ' + x + ',' + y + ' (' + k + ')'); } } return F; };
      window.places = async () => { const S = await (await fetch('/courante/medias/course.json')).json(), P = new Float32Array(await (await fetch('/courante/medias/course.bin')).arrayBuffer()), M = mecaniqueCourse, X = M.preparer(S, P); return X.sorties.map((s) => { const [d, a] = M.rigole(s, M.ROULE); return {i: s.i, x: X.cx + Math.cos(a) * d, y: X.cy + Math.sin(a) * d}; }); };`,
    { servir: (u) => { const m = /courante\/medias\/(course\.(?:json|bin))$/.exec(u); return m ? fs.readFileSync(path.join(dossier(nom), "medias", m[1])) : null; } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) fautes.push(m.text().slice(0, 300)); });
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const ouvrir = async (n: string, t = 0) => { nom = n; await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js }); await o.p.evaluate((x: number) => (window as any).monter(x), t); };
  const voir = (t: number) => o.p.evaluate((x: number) => (window as any).voir(x), t) as Promise<{ fautes: any[]; texte: string }>;
  const plat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, " ");

  it.each(CAS.map((c) => c[0]))("%s : aucun texte caché ou coupé, aucune lueur, et le vainqueur n'est nommé qu'à l'arrivée", async (n) => {
    const S = V[n], W = S.equipes[S.vainqueur].nom; await ouvrir(n);
    const z = await voir(0); expect(plat(z.texte)).toContain(plat(S.accroche).split(" ").slice(0, 2).join(" ")); expect(z.texte).toContain(String(S.equipes.length)); expect(plat(z.texte)).toContain(`tirage n° ${S.graine}`);
    const pas = S.duree > 20 ? 0.8 : 0.5; let avant: any[] = [];
    for (let t = 0; t < S.duree - 0.05; t += pas) { const x = await voir(t); if (t < S.tv) expect(x.texte, `${t} s`).not.toMatch(/VAINQUEUR/); for (const d of x.fautes) if (avant.some((e) => e.q === d.q && e.t === d.t)) throw new Error(`${n}, ${t.toFixed(1)} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = x.fautes; }
    const fin = await voir(S.duree - 0.1); expect(fin.texte).toMatch(/VAINQUEUR/); expect(plat(fin.texte)).toContain(plat(W)); expect(plat(fin.texte)).toContain(`Dernier sur ${S.equipes.length} · décidé par la physique, sans trucage`); expect(fin.fautes).toEqual([]);
    expect([...await o.p.evaluate(lueurs), ...await o.p.evaluate(() => [...(window as any).__lueurs])]).toEqual([]); expect(fautes.splice(0)).toEqual([]);
  }, 170000);
  it("les billes éliminées reposent dans la rigole sans jamais se toucher, ni finir derrière l'ardoise ou hors de l'image", async () => {
    for (const [n] of CAS) {
      await ouvrir(n); const L = await o.p.evaluate(() => (window as any).places()) as { i: number; x: number; y: number }[], r = V[n].rayon; expect(L, n).toHaveLength(V[n].equipes.length - 1);
      L.forEach((a, i) => { expect(a.x, n).toBeGreaterThan(300 - r); expect(a.x, n).toBeLessThan(1080); expect(a.y, n).toBeGreaterThan(420); expect(a.y, n).toBeLessThan(1500); L.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${n} : ${V[n].equipes[a.i].nom} et ${V[n].equipes[b.i].nom}`).toBeGreaterThan(2 * r - 0.5)); });
    }
  }, 60000);
  it("quand une équipe sort, ses supporters tombent, et eux seuls", async () => {
    const S = V.pays, [i, t] = S.elim.map((e: number | null, k: number) => [k, e]).filter((x: any) => x[1] !== null).sort((a: any, b: any) => a[1] - b[1])[0], apres = Math.ceil((t + 1) * 30) / 30; expect(i).toBeGreaterThanOrEqual(0);
    await ouvrir("pays"); const R = await o.p.evaluate(([a, b]: number[]) => {   // deux images d'une foule immobile, au même endroit : on compte ce qui a changé en bas du stade, loin de l'arène
      const w = window as any, lot = (t: number) => { w.voir(t); const d = w.toile() as Uint8ClampedArray, L: number[] = []; for (let y = 1560; y < 1780; y += 3) for (let x = 6; x < 1074; x += 3) { const o = (y * 1080 + x) * 4; L.push(d[o], d[o + 1], d[o + 2]); } return L; }, ecart = (A: number[], B: number[]) => { let n = 0; for (let k = 0; k < A.length; k += 3) if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 60) n++; return n / (A.length / 3); };
      const X = lot(a - 0.1), Y = lot(b); return ecart(X, Y);
    }, [t, apres]); expect(R).toBeGreaterThan(0.002); expect(R).toBeLessThan(0.30);
  }, 60000);
  it("le sol se peint au fil de la course : la même image, qu'on y arrive d'un coup ou une image sur deux (le montage se partage entre deux fenêtres)", async () => {
    await ouvrir("pays"); const n = await o.p.evaluate(async () => { const w = window as any; for (let k = 0; k <= 96; k += 2) w.voir(k / 30); const A = Uint8ClampedArray.from(w.toile()); await w.monter(96 / 30); w.voir(96 / 30); const B = w.toile(); let d = 0; for (let k = 0; k < A.length; k++) if (Math.abs(A[k] - B[k]) > 2) d++; return d; });
    expect(n).toBe(0);
  }, 90000);
  it.each(CAS.map((c) => c[0]))("%s : les gradins couvrent tout l'écran à chaque image, même quand la caméra suit la finale", async (n) => {
    await ouvrir(n); expect(await o.p.evaluate((k: number) => (window as any).bords(k), Math.floor(V[n].duree * 30))).toEqual([]);
  }, 170000);
  it("toutes les images de la course se dessinent, une par une, et aucune ne dépend de celles peintes avant elle", async () => {
    const S = V.pays, E = S.elim.filter((x: any) => x !== null).sort((a: number, b: number) => a - b), T = [...new Set([0, 45, ...[0, 0.5, 0.9].map((k) => E[Math.floor(k * (E.length - 1))] + 0.4).map((t) => Math.round(t * 30)), Math.round((S.tv + 0.5) * 30), Math.floor(S.duree * 30) - 1])].sort((a, b) => a - b);
    await ouvrir("pays"); const R = await o.p.evaluate((x: number[]) => (window as any).passer(x), T); expect(R.pannes).toEqual([]); expect(Object.values(R.ecarts), JSON.stringify(R.ecarts)).toEqual(T.map(() => 0)); expect(R.differentes).toBe(T.length); expect(fautes.splice(0)).toEqual([]);
  }, 170000);
  it("un nom d'équipe très long tient dans l'ardoise : sur deux lignes, jamais par-dessus le cadre", async () => {
    await ouvrir("longs"); await voir(0.2); const L = await o.p.evaluate(() => [...document.querySelectorAll("[data-decor] span, [data-decor] div")].filter((e) => !e.children.length && e.textContent).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { t: e.textContent, d: b.right, h: b.height, y: b.top }; })) as any[];
    const T = L.map((x) => x.t).join(" "); for (const m of ["Les Dragons de la", "Montagne Rouge", "La Horde"]) expect(T).toContain(m); for (const x of L) expect(x.d, x.t).toBeLessThan(262);
    const H = L.filter((x) => /Dragons|Montagne/.test(x.t)).map((x) => x.y); expect(Math.abs(H[0] - H[1])).toBeGreaterThan(18);
  }, 60000);
});

it("la recette dit ce qu'on voit, et interdit d'ajouter une lueur", () => {
  const r = fs.readFileSync(path.join(KIT, "recettes/styles/course.md"), "utf8").replace(/\s+/g, " "); expect(r).toContain("Jamais de lueur, de halo ni de rayon"); expect(r).toContain("supporters"); expect(r).toContain("Clap ne choisit jamais le vainqueur");
});
