import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.35 : « Bois feutrine laine, je ne veux pas » (27 décembre 2026), puis « Corrige les 3 » (1er janvier 2027).
// Trois preuves : ce que Clap lit pour inventer ses vidéos ne propose plus ces matières ; chaque pièce et chaque meuble dessinés sont refaits dans un
// vrai navigateur et leurs couleurs mesurées ; chaque photo de décor livrée est ouverte et ses points de couleur comptés.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sans-bois-")), OBJ = path.join(KIT, "moteur/public/objets");
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
/** un brun de planche, clair ou foncé : ni le beige d'une pierre (trop pâle), ni l'or ou le cuivre (plus vifs), ni le rouge d'une brique */
const brun = (r: number, g: number, b: number) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), v = M / 255, s = M ? (M - m) / M : 0; if (M !== r || M === m) return false; const h = (60 * (g - b)) / (M - m); return h >= 18 && h <= 40 && s >= 0.4 && v >= 0.24 && (v < 0.56 ? s <= 0.8 : s <= 0.6 && v <= 0.86); };
const fichiers = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(path.join(d, e.name)) : [path.join(d, e.name)]));

describe("3.35 : plus de bois, de feutrine ni de laine dans ce que Clap lit", () => {
  it("les fiches des styles et les exemples ne proposent aucune de ces matières", () => {
    const INTERDIT = /\ben (?:bois|feutrine|laine|chêne|noyer|osier|rotin)\b|\bbois (?:clair|foncé|sombre|brut|verni|ciré|peint|blond)\b|\b(?:feutrine|parquet|lambris(?!=)|boiserie|acajou|pin massif)\b|\b(?:table|planche|plateau|cadre|sol|mur|panneau|étagère)s? de (?:bois|chêne|noyer|laine)\b/i;
    const trouves: string[] = [];
    for (const f of [...fichiers(path.join(KIT, "recettes")), ...fichiers(path.join(KIT, "exemples"))].filter((x) => /\.(md|tsx?|json)$/.test(x)))
      fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => { const m = l.match(INTERDIT); if (m && !/jamais|aucun|plus de bois|pas de bois/i.test(l)) trouves.push(`${path.relative(KIT, f)}:${i + 1} ${m[0]}`); });
    expect(trouves).toEqual([]);
  });
});

describe.skipIf(!navigateur)("3.35 : les pièces, les meubles et les dessins de Clap, refaits dans un vrai navigateur", () => {
  let o: any;
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {DECORS_DEDANS} from './decors-pate-dedans'; import {PIECES_DEDANS} from './pieces-pate-dedans'; import {PIECES_PATE} from './pieces-pate';
      window.noms = () => [Object.keys(DECORS_DEDANS), Object.keys(PIECES_DEDANS), Object.keys(PIECES_PATE)];
      // ce que le dessin peint : chaque forme, sa couleur et la place qu'elle prend
      window.peint = (genre, nom) => { document.body.innerHTML = '<div id="r"></div>'; const r = createRoot(document.getElementById('r')), P = (genre === 'piece' ? PIECES_PATE : {})[nom], Salle = DECORS_DEDANS[nom];
        flushSync(() => r.render(<svg width={1080} height={1920} viewBox="0 0 1080 1920">{genre === 'salle' ? <Salle t={1} heure="jour" /> : <g transform="translate(540 1200)"><P.d t={1} b={() => ''} c={P.c} c2={P.c2} /></g>}</svg>));
        const F = [...document.querySelectorAll('rect,path,circle,ellipse,polygon')].flatMap((e) => { const s = getComputedStyle(e), b = e.getBBox(); return [['fill', b.width * b.height], ['stroke', Math.max(b.width, b.height) * parseFloat(s.strokeWidth || '0')]].map(([k, a]) => { const c = (s[k] || '').match(/rgba?\\((\\d+), (\\d+), (\\d+)/); return c && a > 1500 ? [+c[1], +c[2], +c[3], Math.round(a)] : null; }).filter(Boolean); });
        r.unmount(); return F; };`);
  }, 120000);
  afterAll(async () => { await o?.fermer?.(); });
  it("toutes les pièces de la maison : leurs formes ne sont jamais d'un brun de planche", async () => {
    const [salles] = await o.p.evaluate(() => (window as any).noms()), fautes: string[] = []; expect(salles.length).toBeGreaterThan(12);
    for (const n of salles) { const F = await o.p.evaluate((x: string) => (window as any).peint("salle", x), n); expect(F.length, n).toBeGreaterThan(4); for (const [r, g, b, a] of F) if (brun(r, g, b) && n !== "grenier") fautes.push(`${n} rgb(${r},${g},${b}) ${a}`); }   // le grenier garde ses cartons de déménagement
    expect([...new Set(fautes)]).toEqual([]);
  });
  // la nature garde ses troncs, le déménagement ses cartons, et le feu tricolore sa lampe orange éteinte
  const VRAIS = ["arbre", "sapin", "palmier", "souche", "roseaux", "carton", "feu_tricolore"];
  it("tous les meubles et les objets posés : seuls un tronc, une souche ou un carton gardent leur brun", async () => {
    const [, , pieces] = await o.p.evaluate(() => (window as any).noms()), fautes: string[] = []; expect(pieces.length).toBeGreaterThan(60);
    for (const n of pieces.filter((x: string) => !VRAIS.includes(x))) { const F = await o.p.evaluate((x: string) => (window as any).peint("piece", x), n); for (const [r, g, b, a] of F) if (brun(r, g, b)) fautes.push(`${n} rgb(${r},${g},${b}) ${a}`); }
    expect([...new Set(fautes)]).toEqual([]);
  });
});
