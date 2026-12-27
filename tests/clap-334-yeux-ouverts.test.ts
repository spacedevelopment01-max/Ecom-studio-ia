import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : la première vidéo faite par Clap tout seul (le facteur Cheval) commençait sur un personnage aux yeux fermés : ses personnages
// clignaient des yeux à la toute première image d'un plan, celle qui sert aussi de couverture. Désormais, jamais avant une demi-seconde.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-yeux-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const PERSONNAGES = ["personne", "emeu", "humain", "lapin", "presentateur", "miniserie"];

describe.skipIf(!navigateur)("3.34 : les yeux sont ouverts sur la première image, dans un vrai navigateur", () => {
  let o: any;
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence, useCurrentFrame} from 'remotion'; import {chargerPolices} from './Film';
      import {Personne} from './vectoriel'; import {JUGE} from './commun'; import {Emu, Humain, Lapin} from './dessins';
      import {Bonhomme} from './formats/bonhommes';
      ${["presentateur", "miniserie"].map((s) => `import {PLANS as ${s}} from ${JSON.stringify(path.join(KIT, "exemples/styles", s))};`).join("\n")}
      const seul = (C, p) => () => { const f = useCurrentFrame(); return <svg viewBox="0 0 1080 1920" width={1080} height={1920}><C x={540} y={1300} {...p} f={f} t={f / 30} /></svg>; };
      const Q = {personne: seul(Personne, {h: 700, pose: 'debout', humeur: 'neutre', gens: JUGE}), emeu: seul(Emu), humain: seul(Humain), lapin: seul(Lapin), bonhomme: seul(Bonhomme), presentateur: presentateur[0][2], miniserie: miniserie[0][2]};
      let r = null, quoi = ''; window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
      // un œil ouvert est fait de ronds (le blanc, la pupille) ; fermé, il n'en reste qu'un trait
      window.ronds = (q, F, hauteur) => F.map((f) => { if (quoi !== q) { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); quoi = q; }
        window.__f = f; const X = Q[q]; flushSync(() => r.render(<Sequence from={0}><X /></Sequence>)); const L = [...document.querySelectorAll('#r circle, #r ellipse')]; return hauteur ? L.reduce((s, e) => s + e.getBoundingClientRect().height, 0) : L.length; });`);
    await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  it.each(PERSONNAGES)("%s", async (q) => {
    const N: number[] = []; let cligne = -1;
    for (let de = 0; de < 420 && cligne < 0; de += 60) {
      N.push(...(await o.p.evaluate(([x, F]: any) => (window as any).ronds(x, F), [q, Array.from({ length: 60 }, (_, i) => de + i)])));
      cligne = N.findIndex((n, f) => f > 3 && f < N.length - 9 && n < N[f - 1] && [4, 5, 6, 7, 8, 9].some((k) => N[f + k] >= N[f - 1]));
    }
    expect(cligne, "il cligne bien des yeux, plus tard").toBeGreaterThan(17);
    const ouverts = N[cligne - 1] === N[20] ? N[20] : Math.min(N[20], N[cligne - 1]);
    for (let f = 0; f < 15; f++) expect(N[f], `image ${f}`).toBeGreaterThanOrEqual(Math.min(ouverts, N[15]));
    expect(N[0], "la première image a les yeux d'un moment ordinaire").toBe(N[3]); expect(N[0]).toBe(N[15]);
  }, 60000);
  it("un bonhomme (ses yeux ronds s'aplatissent quand il cligne)", async () => {
    const H: number[] = await o.p.evaluate((F: number[]) => (window as any).ronds("bonhomme", F, true), Array.from({ length: 260 }, (_, i) => i)), milieu = [...H].sort((a, b) => a - b)[130];
    expect(Math.min(...H.slice(20)), "il cligne bien des yeux, plus tard").toBeLessThan(0.75 * milieu); for (let f = 0; f < 16; f++) expect(H[f], `image ${f}`).toBeGreaterThan(0.8 * milieu);
  }, 60000);
});
