/**
 * « Le pourquoi du quotidien », refait en 3.34 (« je veux une nette amélioration Visuel dans tout pas juste un fond ») : une leçon de choses dans la vraie
 * pièce, un grand visage vivant, des modèles du corps ouverts en deux, des casiers, une bille qui déclenche chaque cause, une vraie loupe.
 * Tout est rejoué dans le vrai navigateur : ce qu'on dit aux recettes doit marcher pour Clap tout seul, sans aide.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

let o: any, dossier = "";
beforeAll(async () => {
  if (!navigateur) return;
  dossier = mkdtempSync(join(tmpdir(), "clap-pourquoi-"));
  o = await ouvrirMoteur(dossier, `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {flushSync} from 'react-dom';
    import {chargerPolices} from './Film';
    import * as F from './formats';
    const T = 'Pourquoi ta main tremble ?', P = (p) => <F.PlanQuotidien titre={T} debut={0} {...p} />, D = F.DessinQuotidien, S = {};
    const REGLES = {PeauCoupe: ['poil', 'sueur', 'rouge', 'serre'], DoigtCoupe: ['serre', 'plisse'], MainOuverte: ['plis', 'sueur', 'rouge', 'froid', 'fourmis'], OeilCoupe: ['pupille', 'lumiere', 'larme', 'ferme'], TeteCoupe: ['air', 'mange', 'bouche', 'froid', 'reflechit'],
      BusteCoupe: ['souffle', 'hoquet', 'gargouille'], OreilleCoupe: ['son', 'pression', 'trompe'], MuscleNerf: ['contracte', 'ecrase'], Articulation: ['tire', 'bulle', 'plie']};
    for (const [n, L] of Object.entries(REGLES)) for (const c of ['', ...L]) { const M = F[n]; S['m-' + n + '-' + c] = () => <P><D><g data-b="modele"><M x={540} y={800} {...(c ? {[c]: 0.8} : {})} /></g></D></P>; }
    const HUM = ['neutre', 'sourire', 'surpris', 'inquiet', 'fatigue', 'ravi', 'grimace', 'degoute', 'dort'], EFF = ['aucun', 'tic', 'baille', 'hoquet', 'eternue', 'pleure', 'rougit', 'frisson', 'sueur', 'eclairs', 'zzz', 'question', 'idee'], GES = ['aucun', 'table', 'joues', 'menton', 'bouche', 'montre', 'gratte'], COI = ['boucles', 'meche', 'courts', 'longs', 'chignon', 'afro', 'chauve'];
    for (const h of HUM) S['h-' + h] = () => <P decor="salon"><F.Tete humeur={h} regard={0.4} /></P>;
    for (const e of EFF) S['e-' + e] = () => <P decor="salon"><F.Tete effet={e} regard={0.4} /></P>;
    for (const g of GES) S['g-' + g] = () => <P decor="salon"><F.Tete geste={g} regard={0.4} /></P>;
    for (const c of COI) S['c-' + c] = () => <P decor="salon"><F.Tete coiffure={c} regard={0.4} /></P>;
    S.change = () => <P decor="salon"><F.Tete humeur={[[0, 'neutre'], [2, 'ravi']]} regard={0.4} /></P>;
    S.nu = () => <P decor="salon"><F.Tete habit="nu" regard={0.4} /></P>;
    S.pieces = null;
    S.plein = () => <P><D><rect x={-400} y={1450} width={1900} height={300} fill="#ff2020" data-argile="plat" /></D></P>;
    for (const d of ['cuisine', 'salle_de_bain', 'chambre', 'salon', 'bureau', 'placard', 'frigo', 'classe', 'magasin', 'jardin', 'atelier', 'pluie', 'piscine', 'baignoire', 'douche', 'plage', 'studio']) S['p-' + d] = () => <P decor={d}><F.Tete /></P>;
    S.etapes = () => <P cadrage={[[0, 1], [1, 1.2]]}><F.Etapes etapes={[[0, 'Une première étape assez longue'], [1, 'Une deuxième étape encore plus longue que la première']]} /></P>;
    S.chaine = () => <P><F.Chaine etapes={[[0, '🧠', 'Ton cerveau décide'], [2, '🩸', 'Les vaisseaux se serrent très fort'], [3.4, '💪', 'Le muscle se contracte'], [4.6, '🖐️', 'La peau se plisse']]} /></P>;
    S.six = () => <P><F.Tuiles colonnes={3} items={[[0, '🧠', 'Le stress'], [0.2, '☕', 'Le café du matin'], [0.4, '🥶', 'Le froid'], [0.6, '😴', 'La fatigue'], [0.8, '💪', 'Le sport'], [1, '🍬', 'La faim']]} /></P>;
    S.loupe = () => <P><F.LoupeQuotidien e="👁️" x={700} y={640} r={180} vers={[260, 1200]} legende="Vu de tout près" /></P>;
    S.posee = () => <P decor="cuisine"><F.Icone e="🧽" pose taille={400} /></P>;
    S.seul = () => <P decor="cuisine"><F.Tete x={300} /><D><F.Tete x={780} /></D></P>;
    document.body.innerHTML = '<div id="racine" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; const racine = createRoot(document.getElementById('racine'));
    chargerPolices().then(() => { window.pret = true; });
    window.noms = Object.keys(S).filter((n) => S[n]);
    window.montrer = async (nom, t) => { window.__f = Math.round(t * 30); const C = S[nom]; flushSync(() => racine.render(<div data-film="1" style={{position: 'absolute', inset: 0}} key={nom}><C /></div>)); for (let i = 0; i < 100; i++) { await new Promise((z) => setTimeout(z, 20)); if (!window.__attend || !window.__attend()) break; } await new Promise((z) => setTimeout(z, 20)); };
    const boite = (e) => { const r = e.getBoundingClientRect(); return {x: r.left, y: r.top, x2: r.right, y2: r.bottom, l: r.width, h: r.height}; };
    window.dessin = (sel) => [...document.querySelectorAll('[data-modele]' + (sel ? ' ' + sel : ''))].map((e) => e.innerHTML).join('|').replace(/ id="[^"]*"/g, '').replace(/url\\(#[^)]*\\)/g, '');   // sans les noms que React tire au hasard
    window.sculptes = () => [...document.querySelectorAll('svg[data-modele]')].map((s) => getComputedStyle(s).opacity);
    window.interdits = () => document.querySelectorAll('[data-modele] mask, [data-modele] use, [data-modele] foreignObject').length;
    window.boites = (sel) => [...document.querySelectorAll(sel)].map(boite);
    window.textes = () => [...document.querySelectorAll('[data-film] text')].map((e) => ({...boite(e), t: e.textContent.trim()})).filter((b) => b.l > 0 && b.t);
  `, {});
  await o.p.setViewportSize({ width: 1080, height: 1920 }); await o.p.waitForFunction("window.pret === true", null, { timeout: 60_000 });
}, 170_000);
afterAll(async () => { await o?.b?.close(); if (dossier) rmSync(dossier, { recursive: true, force: true }); });
const montrer = (nom: string, t: number) => o.p.evaluate(([n, s]: [string, number]) => (window as any).montrer(n, s), [nom, t]);
const appel = (f: string, ...a: unknown[]) => o.p.evaluate(([n, b]: [string, unknown[]]) => (window as any)[n](...b), [f, a]);
type B = { x: number; y: number; x2: number; y2: number; l: number; h: number; t?: string };

describe.skipIf(!navigateur)("les modèles du corps : chaque chiffre annoncé par la recette change vraiment ce qu'on voit", () => {
  it("chacun s'affiche entier sous le titre et au-dessus des sous-titres, et bouge avec son chiffre", async () => {
    const noms = ((await o.p.evaluate("window.noms")) as string[]).filter((n) => n.startsWith("m-") && n.endsWith("-")); expect(noms.length).toBe(9);
    for (const n of noms) {
      await montrer(n, 1); const repos = await appel("dessin", '[data-b="modele"]'), b = ((await appel("boites", '[data-b="modele"]')) as B[])[0]; expect(b.x, n).toBeGreaterThan(-40); expect(b.x2, n).toBeLessThan(1120); expect(b.y, n).toBeGreaterThan(330); expect(b.y2, `${n} : posé sur la table`).toBeLessThan(1400);
      expect(await appel("interdits"), n).toBe(0); expect(new Set((await appel("sculptes")) as string[]), `${n} : sculpté`).toEqual(new Set(["0"]));
      for (const m of ((await o.p.evaluate("window.noms")) as string[]).filter((x) => x.startsWith(n) && x !== n)) { await montrer(m, 1); expect((await appel("dessin", '[data-b="modele"]')) === repos, `${m} ne change rien`).toBe(false); }
    }
  }, 160_000);
  it("la recette ne cite que des modèles et des chiffres qui existent, et les cite tous", () => {
    const r = readFileSync(join(KIT, "recettes/styles/lepourquoi.md"), "utf8"), a = readFileSync(join(KIT, "moteur/src/formats/anatomie.tsx"), "utf8"), lignes = r.split("\n").filter((l) => /^\| `<\w+>` \|/.test(l));
    const exportes = [...a.matchAll(/export const (\w+): React\.FC<Place & \{([^=]*?)\}> = /g)].map((m) => [m[1], m[2]] as const); expect(lignes.map((l) => l.match(/<(\w+)>/)![1]).sort()).toEqual(exportes.map(([n]) => n).sort());
    for (const l of lignes) { const n = l.match(/<(\w+)>/)![1], p = exportes.find(([x]) => x === n)![1], dits = [...l.split("|")[2].matchAll(/`(\w+)`/g)].map((m) => m[1]).filter((x) => !p.includes(`'${x}'`)); for (const d of dits) expect(p, `${n} : ${d}`).toMatch(new RegExp(`\\b${d}\\?:`)); }
  });
});

describe.skipIf(!navigateur)("le grand visage : il vit la chose", () => {
  it("chaque humeur, chaque effet, chaque geste et chaque coiffure de la recette donne un autre visage", async () => {
    const r = readFileSync(join(KIT, "recettes/styles/lepourquoi.md"), "utf8"), noms = (await o.p.evaluate("window.noms")) as string[];
    for (const f of ["h-", "e-", "g-", "c-"]) {
      const vus = new Map<string, string>();
      for (const n of noms.filter((x) => x.startsWith(f))) { let d = ""; for (const t of [0.3, 0.37, 0.44, 0.8, 1.2]) { await montrer(n, t); d += await appel("dessin"); } expect(vus.get(d), `${n} et ${vus.get(d)} : le même visage`).toBeUndefined(); vus.set(d, n); expect(new Set((await appel("sculptes")) as string[]), n).toEqual(new Set(["0"])); const mot = n.slice(2); if (mot !== "aucun") expect(r, `la recette dit « ${mot} »`).toContain(`\`${mot}\``); }
      expect(vus.size, f).toBeGreaterThan(6);
    }
  }, 160_000);
  it("l'humeur change au milieu du plan, au moment dit ; dans une pièce, il est derrière la table ; il se pose seul ou dans un dessin", async () => {
    await montrer("h-neutre", 1); const neutre = await appel("dessin"); await montrer("change", 1); expect((await appel("dessin")) === neutre, "pas encore").toBe(true); await montrer("change", 2.6); const apres = await appel("dessin"); await montrer("h-ravi", 2.6); expect((await appel("dessin")) === apres, "ravi").toBe(true);
    const h = ((await o.p.evaluate("[...document.querySelectorAll('clipPath rect')].map((e) => Number(e.getAttribute('y')) + Number(e.getAttribute('height')))")) as number[]); expect(h.some((v) => v >= 1250 && v < 1275), "coupé au bord de la table").toBe(true);
    await montrer("seul", 1); expect(new Set((await appel("sculptes")) as string[])).toEqual(new Set(["0"])); expect(((await appel("boites", "svg[data-modele]")) as B[]).length, "un visage posé dans un dessin n'ouvre pas une toile de plus").toBeLessThan(6);
    await montrer("nu", 1); const nu = await appel("dessin"); await montrer("g-aucun", 1); expect(nu === (await appel("dessin"))).toBe(false);
  });
  it("ce qui déborde du dessin touche vraiment les deux bords de l'écran : jamais un filet de décor, même quand le plan se balance ou arrive en glissant", async () => {
    const sharp = createRequire(join(process.cwd(), "package.json"))("sharp"), V: string[] = [];
    for (const t of [0, 0.4, 1.3, 2.5, 5, 7.6, 10.1]) { await montrer("plein", t); const { data, info } = await sharp(await o.p.screenshot({ clip: { x: 0, y: 1580, width: 1080, height: 20 } })).raw().toBuffer({ resolveWithObject: true }); for (const x of [0, 1, 3, 1076, 1078, 1079]) { const i = (10 * info.width + x) * info.channels; if (!(data[i] > 180 && data[i + 2] < 110)) V.push(`${t} s, x = ${x} : ${data[i]},${data[i + 1]},${data[i + 2]}`); } }
    expect(V).toEqual([]);
  }, 60_000);
  it("sous la douche, l'eau coule : elle change à chaque image, et la baignoire non", async () => {
    const sharp = createRequire(join(process.cwd(), "package.json"))("sharp"), voir = async (n: string, t: number, clip: object) => (await sharp(await o.p.screenshot({ clip })).raw().toBuffer()) as Buffer;
    const ecart = (a: Buffer, b: Buffer) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }, jet = { x: 110, y: 700, width: 190, height: 240 };
    const prise = async (n: string, t: number) => { await montrer(n, t); return voir(n, t, jet); };
    const d1 = await prise("p-douche", 1), d2 = await prise("p-douche", 1 + 1 / 30), b1 = await prise("p-baignoire", 1), b2 = await prise("p-baignoire", 1 + 1 / 30);
    expect(ecart(d1, d2)).toBeGreaterThan(1.5); expect(ecart(b1, b2)).toBeLessThan(ecart(d1, d2) / 3); expect(ecart(d1, b1), "sans l'eau, c'est la même salle de bain").toBeGreaterThan(1.5);
  }, 60_000);
  it("les dix-sept décors de la recette existent, avec leur image", async () => {
    const r = readFileSync(join(KIT, "recettes/styles/lepourquoi.md"), "utf8"), perdues: string[] = [], note = (q: { url(): string; status?(): number }) => { if (/objets\//.test(q.url())) perdues.push(q.url()); }; o.p.on("requestfailed", note as never);
    for (const n of ((await o.p.evaluate("window.noms")) as string[]).filter((x) => x.startsWith("p-"))) { await montrer(n, 0.6); expect(await o.p.evaluate("window.__attend ? window.__attend() : 0"), `${n} : tout est arrivé`).toBe(0); if (n !== "p-studio") expect(r, n).toContain(`\`${n.slice(2)}\``); }
    o.p.off("requestfailed", note as never); expect(perdues).toEqual([]);
  }, 60_000);
});

describe.skipIf(!navigateur)("ce qui explique : la fiche, la chaîne, les casiers, la loupe", () => {
  it("la fiche des étapes garde ses mots entiers à l'écran, même quand la caméra s'approche, et ne descend jamais sur les sous-titres", async () => {
    for (const t of [0.6, 1.6, 3]) { await montrer("etapes", t); const L = ((await appel("textes")) as B[]).filter((b) => /étape|première|longue/i.test(b.t!)); expect(L.length).toBeGreaterThan(0); for (const b of L) { expect(b.x, b.t).toBeGreaterThan(60); expect(b.x2, b.t).toBeLessThan(1000); expect(b.y2, b.t).toBeLessThan(1396); } }
  });
  it("la chaîne : la bille part avant la plaque et la déclenche ; chaque mot tient dans sa plaque, loin des boutons de TikTok", async () => {
    const billes = async () => (await o.p.evaluate("document.querySelectorAll('[data-modele] circle[data-argile=verre]').length")) as number, vides = async () => ((await appel("boites", '[data-casier="vide"]')) as B[]).length;
    await montrer("chaine", 1.2); const avant = await billes(); expect(await vides()).toBe(3); await montrer("chaine", 1.7); expect(await billes(), "la bille roule déjà").toBe(avant + 1); expect(await vides(), "la plaque attend encore").toBe(3); await montrer("chaine", 2.3); expect(await vides()).toBe(2);
    await montrer("chaine", 6); expect(await vides()).toBe(0); for (const b of ((await appel("textes")) as B[]).filter((x) => x.y > 480 && !/\p{Extended_Pictographic}/u.test(x.t!))) { expect(b.x2, b.t).toBeLessThan(960); expect(b.y2).toBeLessThan(1330); }
  });
  it("six casiers sur trois colonnes : chaque mot tient dans son casier", async () => {
    await montrer("six", 0.1); expect(((await appel("boites", '[data-casier="vide"]')) as B[]).length).toBe(5); await montrer("six", 3); const C = (await appel("boites", '[data-casier="plein"]')) as B[]; expect(C.length).toBe(6);
    for (const b of ((await appel("textes")) as B[]).filter((x) => x.y > 400 && !/\p{Extended_Pictographic}/u.test(x.t!))) expect(C.some((c) => b.x >= c.x && b.x2 <= c.x2 && b.y2 <= c.y2 + 4), b.t).toBe(true);
  });
  it("la loupe part de la chose regardée et grandit ; sa légende se lit ; un objet posé a le pied sur la table", async () => {
    const verre = async () => ((await appel("boites", "[data-loupe]")) as B[])[0]; await montrer("loupe", 0); const a = await verre(); await montrer("loupe", 1.5); const b = await verre(); expect(b.l).toBeGreaterThan(a.l * 1.3); expect(b.y2, "elle monte de la chose vers sa place").toBeLessThan(a.y2);
    const l = ((await appel("textes")) as B[]).find((x) => /tout près/.test(x.t!))!; expect(l.x).toBeGreaterThan(40); expect(l.x2).toBeLessThan(1040); expect(l.y).toBeGreaterThan(820);
    await montrer("posee", 1.5); const t = ((await appel("textes")) as B[]).find((x) => x.t === "🧽")!; expect(t.y2).toBeGreaterThan(1200); expect(t.y).toBeGreaterThan(700);
  });
});
