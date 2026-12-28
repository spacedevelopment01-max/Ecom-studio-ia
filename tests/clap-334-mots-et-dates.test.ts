import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

// 28 décembre 2026, vu en montant les trois dernières vidéos de présentation : « Sansvote. » (deux mots des petits sous-titres se touchaient
// quand la voix passait de l'un à l'autre) et « 0 min » collé au bord gauche de l'écran sur la frise du graphique animé.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-mots-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const mots = (t: string) => { let s = 0; return t.split(" ").map((w) => { const m = { w, s: +s.toFixed(2), e: +(s + 0.13).toFixed(2) }; s += /[.!?]$/.test(w) ? 0.9 : 0.15; return m; }); };
const PHRASES = "Sans vote. Il a lu un an. Ça ne va pas. Un seul mot.", FIN = mots(PHRASES).at(-1)!.e;
const CODE = `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {chargerPolices, Film} from './Film'; import * as F from './formats';
  let r = null; const attendre = async () => { for (let i = 0; i < 400; i++) { await new Promise((z) => setTimeout(z, 4)); if (window.__attend() <= 0) return; } };
  window.montrer = async (n, p, t) => { window.__f = Math.round(t * 30); if (!r) { document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); }
    const vue = () => n === 'Film' ? <Film key={t} /> : <F.PlanMotion clair key={t}>{React.createElement(F[n], p)}</F.PlanMotion>; flushSync(() => r.render(vue())); await attendre(); await attendre(); };
  window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`;

describe.skipIf(!navigateur)("3.34 : deux mots des sous-titres ne se touchent jamais, une date de la frise reste dans l'écran", () => {
  for (const [nom, taille] of [["petits", "petit"], ["grands", undefined]] as const)
    it(`les ${nom} sous-titres : un espace se voit entre deux mots à chaque image, même quand la voix va vite`, async () => {
      const o = await ouvrirMoteur(D, CODE, { courante: { minutage: { mots: mots(PHRASES) }, config: { duree: 6, style: "decryptage", sousTitres: "bas", sonsTitres: [], sons: [], ...(taille ? { sousTitresTaille: taille } : {}) } } });
      try {
        await o.p.evaluate(() => (window as any).pret()); let vus = 0, grandis = 0;
        for (let f = 0; f <= FIN * 30; f++) {
          await o.p.evaluate((t: number) => (window as any).montrer("Film", {}, t), f / 30);
          const L: { m: string; x: number; x2: number; y: number; k: number }[] = await o.p.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-sous-titres] span")].map((e) => { const b = e.getBoundingClientRect(); return { m: e.textContent || "", x: b.left, x2: b.right, y: e.offsetTop, k: b.width / e.offsetWidth }; }));
          grandis = Math.max(grandis, ...L.map((x) => x.k));
          for (let i = 1; i < L.length; i++) if (L[i].y === L[i - 1].y) { vus++; expect(L[i].x - L[i - 1].x2, `image ${f} : « ${L[i - 1].m} » et « ${L[i].m} »`).toBeGreaterThan(6); }
        }
        expect(vus).toBeGreaterThan(40); expect(grandis, "le mot dit saute toujours à l'œil").toBeGreaterThan(1.05);
      } finally { await o.b.close(); }
    }, 90000);

  it("la frise : « 0 min », « 1789 » ou « 10 juillet » s'écrivent en entier, loin du bord gauche et du trait", async () => {
    const o = await ouvrirMoteur(D, CODE, { courante: { config: { duree: 6, style: "motion", sousTitres: "aucun", sons: [] } } });
    try {
      await o.p.evaluate(() => (window as any).pret());
      for (const dates of [["0 min", "4 min", "8 min"], ["1789", "1804", "1815"], ["10 juillet", "14 juillet", "26 août"]]) {
        await o.p.evaluate((d: string[]) => (window as any).montrer("Frise", { y: 500, hauteur: 600, etapes: d.map((x, i) => [0.1 * i, x, "Une étape"]) }, 3), dates);
        const L: { t: string; x: number; x2: number }[] = await o.p.evaluate((d: string[]) => { const w = document.createTreeWalker(document.getElementById("r")!, NodeFilter.SHOW_TEXT), g = document.createRange(), R: any[] = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (d.includes((n.nodeValue || "").replace(/\u00a0/g, " ").trim())) { g.selectNodeContents(n); const b = g.getBoundingClientRect(); R.push({ t: n.nodeValue, x: b.left, x2: b.right }); } return R; }, dates);
        expect(L.length, dates.join()).toBeGreaterThanOrEqual(3);
        for (const x of L) { expect(x.x, `« ${x.t} » : le bord gauche`).toBeGreaterThan(36); expect(x.x2, `« ${x.t} » : le trait`).toBeLessThan(228); }
      }
    } finally { await o.b.close(); }
  }, 60000);
});
