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

describe("3.35 : chaque photo de décor livrée est ouverte et ses points comptés", () => {
  // ce qui a le droit d'être brun, et pourquoi : rien d'autre n'y entre sans avoir été regardé
  const VRAIS: Record<string, string> = {
    "bureau-dos_liege": "liège du tableau d'enquête", "bureau-dos_liege_loin": "liège du tableau d'enquête", "piece-pap_carton": "carton", "ast-dos_enveloppe": "papier kraft",
    "bureau-il_terre": "mur de terre cuite", "piece-salon": "mur de terre cuite", "plat/piece-salon": "mur de terre cuite", "piece-plage": "sable", "lieu-route-neige-lampe": "route sous un lampadaire orange",
    "ast-eclat1": "éclats dorés", "ast-eclat3": "éclats dorés", "ast-dos_cles": "clés en laiton", "ast-dos_loupe": "laiton", "decoupe/enseigne-ardoise": "cadre en laiton", "ast-dv_crayon": "crayon jaune", "ast-sac-dos": "sac",
    "decoupe/kiwi-peau": "fruit", "decoupe/kiwi": "fruit", "decoupe/orange": "fruit", "decoupe/citron": "fruit", "decor-piste_bonbon": "chocolat et gaufre", "bureau-piste_jungle": "terre", "decor-piste_lave": "roche en fusion",
  };
  it("aucune ne ressemble à une planche, sauf celles qu'on a nommées (le liège, le carton, la terre, les fruits, le laiton)", async () => {
    sharp.concurrency(1);
    const L = fichiers(OBJ).filter((f) => /\.(webp|png|jpg)$/.test(f) && !path.relative(OBJ, f).startsWith("emo")), fautes: string[] = [], vus = new Set<string>(); expect(L.length).toBeGreaterThan(600);
    for (const f of L) {
      const nom = path.relative(OBJ, f).split(path.sep).join("/").replace(/\.\w+$/, ""), d = await sharp(f).resize(48, 48, { fit: "fill" }).ensureAlpha().raw().toBuffer(); let n = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; if (brun(d[i], d[i + 1], d[i + 2])) b++; }
      if (n && b / n > 0.2) { if (VRAIS[nom]) vus.add(nom); else fautes.push(`${nom} : ${Math.round((100 * b) / n)} % de brun`); }
    }
    expect(fautes).toEqual([]);
    // une exception qui ne sert plus doit sortir de la liste
    expect(Object.keys(VRAIS).filter((x) => !vus.has(x))).toEqual([]);
  }, 180000);
  it("la mesure voit vraiment une planche : un veinage de chêne dépasse la limite, un marbre non", async () => {
    const part = async (a: number[], c: number[]) => { const B = Buffer.alloc(48 * 48 * 3); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const k = 0.5 + 0.5 * Math.sin(y * 0.9 + Math.sin(x * 0.2)); for (let q = 0; q < 3; q++) B[(y * 48 + x) * 3 + q] = Math.round(a[q] + (c[q] - a[q]) * k); }
      const d = await sharp(B, { raw: { width: 48, height: 48, channels: 3 } }).raw().toBuffer(); let n = 0; for (let i = 0; i < d.length; i += 3) if (brun(d[i], d[i + 1], d[i + 2])) n++; return n / 2304; };
    expect(await part([176, 126, 78], [122, 80, 46])).toBeGreaterThan(0.8); expect(await part([236, 228, 214], [201, 190, 172])).toBeLessThan(0.05);
  });
});
