import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { guetter, KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan, je vois que tu en mets de partout et ça va pas me
// plaire ». Chaque exemple que Clap recopie est rejoué ici dans un vrai navigateur, plan par plan : ni rond clair qui s'éteint, ni rayons,
// ni forme claire et floue, ni lumière ajoutée par-dessus.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-halo-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");
/** les styles en 3D et ceux qui lisent un calcul se regardent ailleurs (vrais rendus) */
const STYLES = fs.readdirSync(path.join(KIT, "exemples/styles")).map((f) => f.replace(/\.tsx$/, "")).filter((s) => !["decoupe", "pixels", "course", "echappe", "descente", "illusion"].includes(s));
/** ceux qui ne sont pas encore refaits : cette liste ne peut que raccourcir */
const A_REFAIRE = [] as string[];
/** le style dont un mot s'allume comme une enseigne (c'est la vidéo montrée par le propriétaire le 1er janvier 2027) : ce mot seul a le droit de luire */
const NEON = ["mannequins"];
/** les joues roses des visages : un rose peu opaque, posé sur la peau (rgba(255,111,127,.45) et ses ombres) ; ce n'est pas de la lumière */
const JOUE = /\(2\d\d,(9\d|1[01]\d)(\.\d+)?,1[0-3]\d(\.\d+)?,0\.45\)\)/;

describe.skipIf(!navigateur)("3.34 : aucun halo dans les exemples de styles, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  beforeAll(async () => {
    const photo = await sharp({ create: { width: 960, height: 640, channels: 3, background: "#4a6fa5" } }).jpeg().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion'; import {chargerPolices} from './Film';
      ${STYLES.map((s, i) => `import {PLANS as P${i}} from ${JSON.stringify(path.join(KIT, "exemples/styles", s))};`).join("\n")}
      const TOUS = {${STYLES.map((s, i) => `${s}: P${i}`).join(", ")}}; let r = null;
      const page = (fond) => { if (r) r.unmount(); r = null; document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:' + fond + '"></div>'; };
      window.plans = (s) => TOUS[s].map(([a, b]) => [a, b]); window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
      window.voir = (s, n, t) => { const [a, , X] = TOUS[s][n]; page('#000'); r = createRoot(document.getElementById('r')); window.__f = Math.round(t * 30); flushSync(() => r.render(<Sequence from={Math.round(a * 30)}><X /></Sequence>)); };
      window.nu = (html) => { page('#123'); document.getElementById('r').innerHTML = html; };`, { servir: (u) => (/^courante\/.*\.(jpe?g|png|webp)$/.test(u) ? photo : null) });
    // le guetteur se pose avant le moteur : il voit aussi ce qui est peint dans les toiles (canvas), qu'aucune balise ne montre
    await o.p.reload(); await o.p.evaluate(guetter); await o.p.addScriptTag({ content: o.js });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });

  it("le contrôle reconnaît une lueur sous toutes ses formes, et ne prend pas pour elle une ombre, un reflet net ou une petite joue rose", async () => {
    const G = 'style="position:absolute;left:200px;top:300px;width:600px;height:600px;', vu = async (html: string) => { await o.p.evaluate((h: string) => (window as any).nu(h), html); return (await o.p.evaluate(lueurs)).map((x: string) => x.replace(/ \(.*/, "")); };
    for (const [html, nom] of [[`<div ${G}background:radial-gradient(circle,rgba(255,220,90,.5),transparent 70%)"></div>`, "rond clair qui s'éteint"], [`<div ${G}background:conic-gradient(#fd3 0 10deg,#fff 10deg 20deg,#fd3 20deg 30deg,#fff 30deg 40deg)"></div>`, "rayons"],
      [`<div ${G}background:#ffd23f;filter:blur(40px)"></div>`, "forme claire et floue"], [`<div ${G}background:#456;mix-blend-mode:screen"></div>`, "lumière ajoutée"], [`<div ${G}box-shadow:0 0 60px #ffd23f"></div>`, "lueur autour"], [`<div ${G}filter:drop-shadow(0 0 24px #7cf)">mot</div>`, "lueur autour"],
      [`<svg ${G}overflow:visible" viewBox="0 0 600 600"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient></defs><circle cx="300" cy="300" r="280" fill="url(#g)"/></svg>`, "rond clair qui s'éteint"],
      [`<svg ${G}overflow:visible" viewBox="0 0 600 600"><defs><filter id="f"><feGaussianBlur stdDeviation="22"/></filter></defs><g filter="url(#f)"><circle cx="300" cy="300" r="200" fill="#8fe"/></g></svg>`, "forme claire et floue"]]) expect(await vu(html), html.slice(0, 160)).toContain(nom);
    for (const html of [`<div ${G}background:radial-gradient(ellipse,rgba(10,8,30,.6),transparent)"></div>`, `<div ${G}background:radial-gradient(circle,transparent 40%,rgba(0,0,0,.5))"></div>`, `<div ${G}background:#fff;box-shadow:0 20px 40px rgba(0,0,0,.5)"></div>`, `<div ${G}background:linear-gradient(120deg,rgba(255,255,255,.5),transparent)"></div>`,
      `<svg ${G}overflow:visible" viewBox="0 0 600 600"><defs><radialGradient id="g"><stop offset="0" stop-color="#f58"/><stop offset="1" stop-color="#f58" stop-opacity="0"/></radialGradient></defs><circle cx="300" cy="300" r="40" fill="url(#g)"/></svg>`]) expect(await vu(html), html.slice(0, 160)).toEqual([]);
  });
  it.each(STYLES.filter((s) => !A_REFAIRE.includes(s)))("%s", async (s) => {
    const P: [number, number][] = await o.p.evaluate((x: string) => (window as any).plans(x), s), L = new Set<string>();
    for (const [n, [a, b]] of P.entries()) for (const k of [0.12, 0.6]) { await o.p.evaluate(([x, i, t]: any) => (window as any).voir(x, i, t), [s, n, a + (b - a) * k]); if (NEON.includes(s)) expect(await o.p.evaluate(() => { const E = [...document.querySelectorAll<HTMLElement>("[data-neon]")]; for (const e of E) e.style.textShadow = "none"; return E.length; }), "un seul mot allumé à la fois").toBeLessThanOrEqual(1); for (const x of await o.p.evaluate(lueurs)) L.add(x); }
    for (const x of await o.p.evaluate(() => { const g = (window as any).__lueurs as Set<string>, v = [...g]; g.clear(); return v; })) if (!JOUE.test(x)) L.add(`dans une toile : ${x}`);
    expect([...L]).toEqual([]);
    expect(fautes.splice(0).filter((f) => !/Fichier introuvable dans medias/.test(f)), "(un motif calculé n'est pas là sans son calcul)").toEqual([]);
  }, 120000);
});
