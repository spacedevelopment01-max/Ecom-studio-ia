// Clap 3.36 : chaque plan connaît sa propre durée. Le fond plein écran du moteur vidéo (AbsoluteFill) se fait passer pour une séquence de toute la
// vidéo : un plan de 2,6 s dans une vidéo de 19 s croyait durer 19 s, sa caméra n'avançait presque pas (vu le 1er janvier 2027 : un mur qui
// devait monter en entier n'arrivait qu'aux genoux). On joue le vrai film de Clap, avec ce vrai défaut du moteur, dans un vrai navigateur.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-duree-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));

describe.skipIf(!navigateur)("3.36 : la durée d'un plan, dans le vrai film", () => {
  const ouvrir = async (style: string) => {
    const o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Film} from './Film';
      window.__vraiFond = 570; let r = null;
      window.film = async (t) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r"></div>'; r = createRoot(document.getElementById('r')); flushSync(() => r.render(<Film />)); await new Promise((x) => setTimeout(x, 60)); return [...document.querySelectorAll('[data-sonde]')].map((x) => x.textContent); };`,
    { courante: { config: { duree: 19, sousTitres: "aucun", musique: null, sons: [], style }, minutage: { mots: [] },
      plans: `import React from 'react'; import {AbsoluteFill} from 'remotion'; import {useDureePlan} from '../vie';
        const Sonde = () => <b data-sonde="1">{useDureePlan().toFixed(2)}</b>, P = () => <AbsoluteFill><AbsoluteFill><Sonde /></AbsoluteFill></AbsoluteFill>;
        export const PLANS = [[0, 1.4, P], [1.4, 4, P], [4, 19, P]];` } });
    return o;
  };
  let o: any; beforeAll(async () => { o = await ouvrir("mannequins"); }, 60000); afterAll(async () => { await o?.b.close(); });
  it("chaque plan reçoit la sienne, du premier au dernier", async () => {
    expect((await o.p.evaluate("film(0.5)"))[0]).toBe("1.40"); expect((await o.p.evaluate("film(2)"))[0]).toBe("2.60"); expect((await o.p.evaluate("film(10)"))[0]).toBe("15.00");
  }, 30000);
});
