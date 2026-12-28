import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « De chaque pays » sur la vraie Terre en relief : chaque pays se soulève avec son drapeau, ses choses plantées dessus, et Clap n'a besoin
// que du nom français du pays (demandes du 26 décembre : « une nette amélioration visuelle dans tout » ; « est-ce que Clap sera capable de le faire
// tout seul ? »). Deux moitiés : l'outil des cartes (outils/carte.py, ici avec un faux Internet), et le voyage dans un vrai navigateur, sur des
// pays difficiles : minuscules, à cheval sur la ligne de date, autour du pôle, aux noms très longs.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-pays334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const FICHES = JSON.parse(lire("moteur/src/formats/pays-fiches.json")) as Record<string, any>;
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");

describe("3.34 : outils/carte.py --pays, la Terre en relief à partir du seul nom des pays (faux Internet)", () => {
  // une fausse Terre : des photos vertes au grain régulier, des altitudes qui se suivent d'une case à l'autre
  const code = `import io, json, pathlib, runpy, sys, urllib.request
sys.path.insert(0, sys.argv[1]); R = json.loads(sys.argv[2]); DEM = []
import numpy as np
from PIL import Image
class Rep(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): pass
def png(im, f='PNG', **k): b = io.BytesIO(); im.save(b, f, **k); return b.getvalue()
def ouvrir(req, timeout=None, **k):
    u = req.full_url; q = u.split('?')[0].rsplit('.', 1)[0].split('/')
    if 'eox' in u: z, y, x = map(int, q[-3:]); DEM.append(['eox', z, x, y])
    else: z, x, y = map(int, q[-3:]); DEM.append(['ter', z, x, y])
    if R.get('panne'): raise OSError('pas de reseau')
    if 'eox' in u:
        if R.get('trous') == z and (x + y) % 9 == 0: raise OSError('case absente')
        if R.get('large') and (x + y) % 4 == 0: return Rep(png(Image.new('P', (1, 1))))
        g = np.random.default_rng(x * 7 + y).normal(0, 6, (256, 256, 1)) + np.array([[[70, 105, 60]]]); return Rep(png(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)), 'JPEG', quality=92))
    X = np.arange(256) + x * 256; Y = np.arange(256)[:, None] + y * 256
    if R.get('recouvre') and z >= R['recouvre']: X = np.arange(256) + x * 128   # le defaut de la vraie source pres de la ligne de date
    h = (900 + 700 * np.sin(X / 2 ** z / 256 * 6.2831853 * 900) + 300 * np.sin(Y / 2 ** z / 256 * 6.2831853 * 700)) * np.ones((256, 256)) + 32768
    return Rep(png(Image.fromarray(np.dstack([h // 256, h % 256, (h % 1) * 256]).astype(np.uint8))))
urllib.request.urlopen = ouvrir
import carte
if len(sys.argv) > 5 and sys.argv[4] == 'ABSENTS': print(json.dumps(carte.cartes_absentes(sys.argv[5], sys.argv[6] or None), ensure_ascii=False)); sys.exit(0)
carte.CACHE = pathlib.Path(sys.argv[3]); spec = carte.couches_des_pays(sys.argv[5:]); print('COUCHES ' + json.dumps(list(spec)))
carte.construire(sys.argv[4], spec, tolerer=True); print('DEMANDES ' + json.dumps(DEM))`;
  let n = 0;
  const pays = (monde: any, noms: string[], d = path.join(D, `v${++n}`), cache = path.join(D, `c${n}`)) => {
    fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(cache, { recursive: true }); const r = spawnSync("python3", ["-W", "ignore", "-c", code, path.join(KIT, "outils"), JSON.stringify(monde), cache, d, ...noms], { encoding: "utf8", maxBuffer: 1 << 26 }), dit = r.stdout + r.stderr, m = /DEMANDES (.*)/.exec(dit), c = path.join(d, "medias/carte");
    return { code: r.status, dit: dit.replace(/DEMANDES .*/, ""), d, cache, dem: (m ? JSON.parse(m[1]) : []) as [string, number, number, number][], couches: fs.existsSync(path.join(c, "couches.json")) ? JSON.parse(fs.readFileSync(path.join(c, "couches.json"), "utf8")) : null, f: (x: string) => path.join(c, x), credits: () => fs.readFileSync(path.join(c, "CREDITS.txt"), "utf8") };
  };
  const absents = (code2: string, medias: string) => JSON.parse(spawnSync("python3", ["-W", "ignore", "-c", code, path.join(KIT, "outils"), "{}", D, "ABSENTS", code2, medias], { encoding: "utf8" }).stdout) as string[];
  const gris = async (f: string) => { const { data, info } = await sharp(f).greyscale().raw().toBuffer({ resolveWithObject: true }); return { d: data as Buffer, l: info.width as number, h: info.height as number }; };

  it("un petit pays a sa carte fine et une plus large pour l'arrivée de l'avion ; un très grand n'a besoin de rien ; un nom en anglais marche aussi", () => {
    const r = pays({}, ["Kosovo", "Brazil", "États-Unis", "Luxembourg"]); expect(r.code, r.dit).toBe(0);
    expect(Object.keys(r.couches)).toEqual(["kosovo", "kosovo-loin", "luxembourg", "luxembourg-loin"]);
    for (const k of Object.keys(r.couches)) { const c = r.couches[k]; expect(c.ombre).toBe(1); expect(c.ton).toBe(1); expect(fs.existsSync(r.f(`${k}.jpg`))).toBe(true); expect(fs.existsSync(r.f(`${k}-ombre.jpg`))).toBe(true); expect(Math.max(c.l, c.h)).toBeLessThanOrEqual(4096); }
    const large = (c: any) => c.x1 - c.x0; expect(large(r.couches["kosovo-loin"])).toBeGreaterThan(2.2 * large(r.couches.kosovo));
    expect(r.credits()).toMatch(/EOX/); expect(r.credits()).toMatch(/Terrain Tiles/);
    // refait une seconde fois : tout est déjà là, rien ne se retélécharge
    expect(pays({}, ["Kosovo"], r.d, r.cache).dem).toEqual([]);
  }, 60000);

  it("un pays à cheval sur la ligne de date : une seule carte d'un seul tenant, et les cases demandées existent vraiment", () => {
    const r = pays({}, ["Fidji"]); expect(r.code, r.dit).toBe(0); const c = r.couches.fidji; expect(c.x0).toBeLessThan(1); expect(c.x1).toBeGreaterThan(1); expect(c.x1 - c.x0).toBeLessThan(0.1);
    for (const [, z, x, y] of r.dem) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(2 ** z); expect(y).toBeLessThan(2 ** z); }
  }, 60000);

  it.skipIf(!navigateur)("les altitudes qui se recouvrent près de la ligne de date : le niveau du dessus, sans couture dans la mer", async () => {
    const r = pays({ recouvre: 8 }, ["Tuvalu"]); expect(r.code, r.dit).toBe(0); expect(Math.min(...r.dem.filter(([s]) => s === "ter").map(([, z]) => z))).toBe(7);
    const o = await gris(r.f("tuvalu-ombre.jpg")), saut = [] as number[]; for (let x = 1; x < o.l; x++) { let s = 0; for (let y = 0; y < o.h; y += 3) s += Math.abs(o.d[y * o.l + x] - o.d[y * o.l + x - 1]); saut.push(s / (o.h / 3)); }
    const tri = saut.slice().sort((a, b) => a - b); expect(Math.max(...saut)).toBeLessThan(6 * tri[Math.floor(tri.length * 0.9)] + 3);
  }, 60000);

  it.skipIf(!navigateur)("quelques cases qui manquent : la même case d'une carte moins fine prend leur place, jamais un trou sombre", async () => {
    const plein = pays({}, ["Kosovo"]), z = Math.max(...plein.dem.filter(([s]) => s === "eox").map(([, q]) => q)), r = pays({ trous: z }, ["Kosovo"]); expect(r.code, r.dit).toBe(0); expect(r.dit).toMatch(/kosovo : .*tuiles prises dans une carte moins fine/);
    const a = await gris(plein.f("kosovo.jpg")), b = await gris(r.f("kosovo.jpg")); let pire = 0; for (let y = 0; y + 64 <= a.h; y += 64) for (let x = 0; x + 64 <= a.l; x += 64) { let s = 0; for (let j = 0; j < 64; j += 4) for (let i = 0; i < 64; i += 4) s += a.d[(y + j) * a.l + x + i] - b.d[(y + j) * a.l + x + i]; pire = Math.max(pire, Math.abs(s / 256)); }
    expect(pire).toBeLessThan(9);
  }, 60000);

  it("le serveur des cartes en panne : la vidéo se fait quand même, vite, avec la carte du monde ; relancé plus tard, l'outil termine", () => {
    const debut = Date.now(), r = pays({ panne: 1 }, ["Kosovo", "Népal", "Cuba"]); expect(r.code, r.dit).toBe(0); expect(Date.now() - debut).toBeLessThan(20000); expect(r.dem.length).toBeLessThan(60);
    expect(r.dit).toContain("la carte du monde de Clap prend leur place"); expect(r.couches._sans).toContain("kosovo"); expect(r.dit).not.toContain("Traceback");
    const plan = `<VoyageSat etapes={[{geo: 'Kosovo', t: 1, choses: []}, {geo: "Népal", t: 2, choses: []}]} />`; expect(absents(plan, path.join(r.d, "medias"))).toEqual([]);
    const s = pays({}, ["Kosovo", "Népal", "Cuba"], r.d, r.cache); expect(s.couches._sans).toBeUndefined(); expect(Object.keys(s.couches)).toContain("nepal");
  }, 60000);

  it("en pleine mer, la réponse vide du serveur est de l'eau, pas une panne", () => {
    const r = pays({ large: 1 }, ["Tuvalu"]); expect(r.code, r.dit).toBe(0); expect(r.dit).not.toMatch(/panne|moins fine|Pas de réponse/); expect(r.couches.tuvalu.ombre).toBe(1);
  }, 60000);

  it("un nom inconnu est refusé avec les plus proches ; avant le rendu, chaque pays inconnu et chaque carte oubliée est dit avec la commande", () => {
    const r = pays({}, ["Frnce"]); expect(r.code).not.toBe(0); expect(r.dit).toContain("pays inconnu : « Frnce »"); expect(r.dit).toContain("France"); expect(r.dit).not.toContain("Traceback");
    const d = path.join(D, "vide"); fs.mkdirSync(path.join(d, "medias"), { recursive: true }); const plan = (...g: string[]) => `<VoyageSat etapes={[${g.map((x) => `{geo: "${x}", t: 1, choses: []}`).join(", ")}]} />`;
    expect(absents(plan("Kosovo", "Côte d'Ivoire"), path.join(d, "medias"))).toEqual([`les cartes du voyage ne sont pas prêtes : python3 outils/carte.py <dossier> --pays "Kosovo" "Côte d'Ivoire"`]);
    const faux = absents(plan("Frnce", "Brésil"), path.join(d, "medias")); expect(faux[0]).toContain("le pays « Frnce » n’existe pas : prends France"); expect(absents(`const x = {geo: 'Atlantide'}`, path.join(d, "medias"))).toEqual([]);
    // rendu.py et apercu.py s'arrêtent dessus avant de fabriquer la moindre image
    const v = path.join(D, "essai-apercu"); fs.mkdirSync(path.join(v, "medias"), { recursive: true }); fs.writeFileSync(path.join(v, "essai.tsx"), `import {VoyageSat} from '../formats/voyage';\nexport default () => ${plan("Kosovo")};`);
    const a = spawnSync("python3", ["-W", "ignore", path.join(KIT, "outils/objets.py"), "--verifier", v.replace(/essai-apercu$/, "essai-apercu")], { encoding: "utf8" }); expect(a.stdout + a.stderr).not.toContain("Traceback");
    const R = lire("outils/rendu.py"); expect(R.indexOf("objets.lieux_absents(")).toBeLessThan(R.indexOf("systeme.verifier_dessins(M)"));
  }, 60000);
});

describe("3.34 : chaque pays du monde est prêt, avec son nom français et son drapeau", () => {
  it("tous les pays : un nom chacun, un drapeau pour chaque code, un mât pour les minuscules, et la fiche du style ne demande que le nom", () => {
    const L = Object.entries(FICHES), noms = L.map(([, f]) => f.nom); expect(L.length).toBeGreaterThan(235); expect(new Set(noms).size).toBe(noms.length);
    for (const [k, f] of L) { if (f.iso) expect(fs.existsSync(path.join(KIT, `moteur/public/cartes/drapeaux/${f.iso}.webp`)), `${k} : ${f.iso}`).toBe(true); expect(f.e, k).toBeGreaterThan(300); expect(Math.abs(f.c[1]), k).toBeLessThanOrEqual(90); }
    expect(L.filter(([, f]) => !f.iso).length).toBeLessThan(7); for (const n of ["Monaco", "Vatican", "Tuvalu", "Saint-Marin", "Nauru"]) { const f = L.find(([, x]) => x.nom === n)![1]; expect(f.p, n).toBe(1); expect(f.iso, n).toBeTruthy(); }
    expect(L.find(([, f]) => f.nom === "Kosovo")![1].iso).toBe("xk"); expect(L.find(([, f]) => f.nom === "France")![1].p).toBeUndefined();
    const r = lire("recettes/styles/chaquepays.md"); expect(r).toContain('--pays France Belgique "Pays-Bas" "Corée du Sud"'); for (const n of ["France", "Belgique", "Pays-Bas", "Corée du Sud", "Allemagne", "États-Unis"]) expect(noms).toContain(n);
    expect(r).not.toMatch(/`lon`|`z` =|`couleur` = vive|nom anglais/); expect(r).toMatch(/pas de halo, de rayon ni de lueur par habitude/); expect(lire("exemples/styles/chaquepays.tsx")).not.toMatch(/COUCHES|lon:|couleur:/);
    expect(lire("moteur/public/cartes/SOURCE.txt")).toMatch(/CC BY 4\.0[\s\S]*flag-icons/); expect(lire("moteur/public/cartes/drapeaux/LICENCE.txt")).toContain("The MIT License");
  });
});

describe.skipIf(!navigateur)("3.34 : la Terre et le voyage, dans un vrai navigateur", () => {
  let o: any; const dits: string[] = [], fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  const photo = async () => sharp(await o.p.screenshot({ type: "jpeg", quality: 95 })).removeAlpha().raw().toBuffer() as Promise<Buffer>;
  const terre = async (p: any, qui = "a") => { await J((a) => (window as any).terre(a.p, a.qui), { p, qui }); return photo(); };
  const voyage = async (p: any, t: number) => { await J((a) => (window as any).voyage(a.p, a.t), { p, t }); return photo(); };
  const couleur = (B: Buffer, x: number, y: number, c = 5) => { const s = [0, 0, 0]; let n = 0; for (let j = Math.round(y) - c; j <= y + c; j++) for (let i = Math.round(x) - c; i <= x + c; i++) { const k = (j * 1080 + i) * 3; s[0] += B[k]; s[1] += B[k + 1]; s[2] += B[k + 2]; n++; } return s.map((v) => v / n) as [number, number, number]; };
  const ou = (vue: any, lon: number, lat: number, h = 0) => J<[number, number, number] | null>((a) => (window as any).ou(a.vue, a.lon, a.lat, a.h), { vue, lon, lat, h });
  const textes = () => J<any[]>(() => (window as any).textes()), defauts = () => J<any[]>(() => (window as any).defauts());
  beforeAll(async () => {
    const logo = (l: number, h: number) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}"><rect x="8" y="8" width="${l - 16}" height="${h - 16}" rx="40" fill="#d22"/><rect x="60" y="${h / 2 - 20}" width="${l - 120}" height="40" fill="#fff"/></svg>`)).png().toBuffer(), L = await Promise.all([logo(700, 300), logo(400, 520), logo(900, 200)]);
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {AbsoluteFill} from 'remotion';
      import {chargerPolices} from './Film'; import {regarder} from './regard'; import {Terre, projeter, nomDuPays, ficheDuPays} from './terre'; import {VoyageSat} from './formats/voyage';
      let r = null, quoi = ''; const neuf = (cle) => { if (quoi === cle) return; quoi = cle; if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#f0f"></div>'; r = createRoot(document.getElementById('r')); };
      const attendre = async () => { for (let i = 0; i < 1500; i++) { await new Promise((z) => setTimeout(z, 6)); if (window.__attend() <= 0) return; } throw new Error('toujours en attente : ' + JSON.stringify(window.__attendus())); };
      window.terre = async (p, cle) => { neuf('terre' + cle); for (let i = 0; i < 2; i++) { flushSync(() => r.render(<AbsoluteFill><Terre {...p} /></AbsoluteFill>)); await attendre(); } };
      window.voyage = async (p, t) => { neuf('voyage' + JSON.stringify(p)); window.__f = Math.round(t * 30); for (let i = 0; i < 3; i++) { flushSync(() => r.render(<AbsoluteFill><VoyageSat {...p} /></AbsoluteFill>)); await attendre(); } };
      window.ou = (vue, lon, lat, h) => projeter(vue)(lon, lat, h); window.nom = nomDuPays; window.fiche = ficheDuPays; window.defauts = () => regarder(document.querySelector('[data-film]'));
      window.textes = () => { const L = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT), g = document.createRange(); for (let x = w.nextNode(); x; x = w.nextNode()) if (x.nodeValue.trim()) { g.selectNodeContents(x); const q = g.getBoundingClientRect(); L.push({t: x.nodeValue, x: q.left, y: q.top, x2: q.right, y2: q.bottom}); } return L; };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { servir: (u) => (/medias\/logos\/a/.test(u) ? L[0] : /medias\/logos\/b/.test(u) ? L[1] : /medias\/logos\/c/.test(u) ? L[2] : null) });
    o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) dits.push(m.text()); }); o.p.on("pageerror", (e: any) => fautes.push(String(e)));
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  it("chaque pays répond à son nom français, à son nom anglais, avec ou sans accents ni majuscules", async () => {
    const r = await J<string[]>((F) => Object.entries(F).filter(([k, f]: any) => (window as any).nom(f.nom) !== k || (window as any).nom(k) !== k || (window as any).nom(f.nom.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")) !== k).map(([k]) => k), FICHES); expect(r).toEqual([]);
    expect(await J(() => (window as any).nom("Atlantide"))).toBeNull();
  });

  it("le drapeau reste sur son pays : la Russie ne déborde pas sur le pôle, l'Antarctique est blanc jusqu'au pôle, l'océan reste bleu", async () => {
    const vue = { lon: 100, lat: 72, e: 560, cx: 540, cy: 960 }, nu = await terre({ vue }), B = await terre({ vue, visites: [{ pays: "Russie" }] }, "b"), at = async (I: Buffer, lon: number, lat: number) => { const q = (await ou(vue, lon, lat))!; return couleur(I, q[0], q[1]); };
    const pole = [await at(nu, 100, 88), await at(B, 100, 88)]; for (const i of [0, 1, 2]) expect(Math.abs(pole[0][i] - pole[1][i]), "la banquise du pôle n'a pas changé").toBeLessThan(4);
    const [r, v, b] = await at(B, 100, 55); expect(r - Math.max(v, b), "le bas du drapeau est rouge").toBeGreaterThan(50);
    for (const lon of [-150, -60, 0, 60, 150]) { const a = await at(nu, lon, 84), c = await at(B, lon, 84); expect(Math.abs(a[2] - c[2]) + Math.abs(a[0] - c[0]), `l'Arctique, ${lon}`).toBeLessThan(10); }
    const sud = { lon: 60, lat: -86, e: 620, cx: 540, cy: 960 }, A = await terre({ vue: sud, visites: [{ pays: "Antarctique" }] }, "c"), S = await terre({ vue: sud, leves: [{ pays: "Antarctique", haut: 50, k: 1 }], visites: [{ pays: "Antarctique" }] }, "d");
    for (const I of [A, S]) for (const [lon, lat] of [[0, -90], [0, -87], [90, -87], [180, -87], [-90, -87], [-130, -80], [90, -76]]) { const q = (await ou(sud, lon, lat))!, c = couleur(I, q[0], q[1] - (I === S ? 30 : 0), 9); expect(Math.min(...c), `blanc en ${lon}, ${lat}`).toBeGreaterThan(150); expect(Math.max(...c) - Math.min(...c)).toBeLessThan(40); }
    expect(fautes).toEqual([]);
  }, 60000);

  it("un pays coupé par la ligne de date se soulève d'un seul bloc : aucun trait blanc à travers les îles Fidji", async () => {
    const f = Object.values(FICHES).find((x) => x.nom === "Fidji"), vue = { lon: f.c[0], lat: f.c[1], e: f.e, cx: 540, cy: 960 }, B = await terre({ vue, visites: [{ pays: "Fidji" }] }, "e"), q = (await ou(vue, 180, f.c[1]))!; let pire = 0, blancs = 0;
    for (let y = 560; y < 1360; y++) { const c = couleur(B, q[0], y, 0), l = Math.min(...c); if (l > 200) blancs++; else { pire = Math.max(pire, blancs); blancs = 0; } } expect(Math.max(pire, blancs), "pas de long trait blanc le long de la ligne de date").toBeLessThan(30);
  }, 60000);

  // des pays difficiles, des choses nombreuses, des titres longs : ce que Clap montera un jour sans moi
  const T = ["Le gâteau préféré des enfants", "Un bonbon à la réglisse", "", "Introuvable ailleurs", "Le petit-déjeuner du dimanche"], chose = (n: number, t: number) => Array.from({ length: n }, (_, j) => ({ image: "abc"[j % 3], t: t + 0.6 + j * 0.3, ...(T[j % 5] ? { titre: T[j % 5] } : {}) }));
  const E = [["Saint-Vincent-et-les Grenadines", 5, 0.3], ["Monaco", 3, 5], ["Papouasie-Nouvelle-Guinée", 8, 9.5], ["Kiribati", 1, 15], ["Géorgie du Sud-et-les Îles Sandwich du Sud", 6, 19]] as [string, number, number][];
  const P = { etapes: E.map(([geo, n, t]) => ({ geo, t, choses: chose(n, t) })), question: 25, fin: 29, texte: "Lequel de ces pays voudrais-tu visiter en premier ?", titre: [["LES DESSERTS LES PLUS ÉTONNANTS", "#fff"], ["DE CHAQUE PAYS", "#ffe14d"]] };
  it("des noms très longs et huit choses à la fois : tout se lit, rien ne sort de l'écran ni ne se cache, le nom du pays est sur sa plaque", async () => {
    const vus = [] as string[]; for (const [geo, n, t] of E) { await voyage(P, t + 0.6 + n * 0.3 + 0.6); const L = await textes(), mots = L.map((x) => x.t).join(" ").toUpperCase().replace(/\s+/g, " ");
      for (const m of geo.toUpperCase().split(/[\s-]+/)) expect(mots, `${geo} : ${m}`).toContain(m); expect(mots).toContain("DE CHAQUE PAYS"); if (n > 1) expect(mots).toContain("RÉGLISSE");
      for (const x of L) { expect(x.x, x.t).toBeGreaterThan(15); expect(x.x2, x.t).toBeLessThan(1065); } for (const d of await defauts()) if (d.q !== "application") vus.push(`${geo} : ${JSON.stringify(d)}`); }
    expect(vus).toEqual([]); expect(fautes).toEqual([]); expect(dits.filter((x) => !/clap-textes/.test(x))).toEqual([]);
  }, 110000);

  it("un pays minuscule a son drapeau sur un mât ; la première image montre déjà le premier pays ; la fin pose la question en grand", async () => {
    const m = await voyage(P, 6.9), rouge = (B: Buffer, [x0, y0, x1, y1]: number[]) => { let n = 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const k = (y * 1080 + x) * 3; if (B[k] > 170 && B[k + 1] < 70 && B[k + 2] < 90) n++; } return n; };
    const avant = await voyage({ ...P, etapes: P.etapes.map((e) => ({ ...e, choses: [] })) }, 6.9); expect(rouge(avant, [300, 500, 900, 1150]), "le drapeau rouge et blanc de Monaco flotte").toBeGreaterThan(700); expect(rouge(m, [0, 400, 1080, 1150])).toBeGreaterThan(700);
    const zero = await voyage(P, 0); expect((await textes()).map((x) => x.t).join(" ")).toContain("GRENADINES"); const [, , b] = couleur(zero, 100, 1700, 30); expect(b, "la mer").toBeGreaterThan(90);
    await voyage(P, 27.5); const Q = (await textes()).map((x) => x.t).join(" ").replace(/\s+/g, " "); expect(Q).toContain("visiter"); expect(Q).not.toContain("DE CHAQUE PAYS"); expect((await defauts()).filter((d) => d.q !== "application")).toEqual([]); expect(fautes).toEqual([]);
  }, 60000);

  it("la fin : le globe montre la face où sont les pays du voyage, et les choses qui tournent autour ne sortent jamais de l'écran", async () => {
    // l'espace seul autour du globe : rien de rouge (les choses sont rouges et blanches) dans les huit derniers points de chaque bord
    const Q = { ...P, etapes: [{ geo: "Allemagne", t: 0.5, choses: chose(2, 0.5) }, { geo: "Monaco", t: 4, choses: chose(1, 4) }], question: 6.5, fin: 10.5 }, bords = (B: Buffer) => { let n = 0; for (let y = 420; y < 1500; y++) for (const x of [0, 2, 4, 6, 1073, 1075, 1077, 1079]) { const k = (y * 1080 + x) * 3; if (B[k] > 90) n++; } return n; };
    for (let t = 8.6; t < 10.5; t += 0.2) expect(bords(await voyage(Q, t)), `rien ne touche les bords à ${t.toFixed(1)} s`).toBe(0);
    const terres = async (q: any) => { const B = await voyage(q, 10.3); let n = 0; for (let y = 700; y < 1240; y += 3) for (let x = 260; x < 820; x += 3) { const k = (y * 1080 + x) * 3; if (B[k] > B[k + 2] + 25) n++; } return n; }, europe = await terres(Q), pacifique = await terres({ ...Q, etapes: [{ geo: "Kiribati", t: 0.5, choses: chose(1, 0.5) }] });
    expect(europe, "face à l'Europe et à l'Afrique").toBeGreaterThan(5000); expect(europe, "face aux îles du Pacifique, presque que de l'eau").toBeGreaterThan(3 * pacifique); expect(fautes).toEqual([]);
  }, 60000);

  it("un pays que Clap ne connaît pas est signalé, et le voyage continue sans lui", async () => {
    dits.length = 0; await voyage({ ...P, etapes: [P.etapes[0], { geo: "Atlantide", t: 4, choses: [] }, P.etapes[1]] }, 6.5); expect(dits.join(" ")).toMatch(/clap-absents.*Atlantide/); expect((await textes()).map((x) => x.t).join(" ")).toContain("MONACO"); expect(fautes).toEqual([]);
  }, 60000);
});
