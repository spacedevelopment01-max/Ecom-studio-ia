import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Le décryptage » dans de vraies matières (marbre, cuir, laiton), avec les vrais bâtiments d'un lieu qui sortent de terre
// (demandes du 26 décembre : « une nette amélioration visuelle dans tout, pas juste un fond » ; « est-ce que Clap sera capable de le faire tout seul ? »).
// Deux moitiés : l'outil qui va chercher les bâtiments (outils/lieu.py, ici avec un faux Internet), et les pièces, dans un vrai navigateur,
// avec des textes que personne n'a préparés : ce que la fiche promet à Clap doit tenir quand il s'en sert seul.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-dec334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/decryptage.md"), "utf8"), MOTEUR = fs.readFileSync(path.join(KIT, "moteur/src/formats/decryptage.tsx"), "utf8");
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");

describe("3.34 : la fiche du style ne cite que ce qui existe", () => {
  it("chaque pièce citée est exportée, et chaque réglage cité est vraiment un réglage de cette pièce", () => {
    const cites = [...FICHE.matchAll(/`<([A-Z][A-Za-z]+)([^`>]*)>`/g)], vus = new Set<string>(); expect(cites.length).toBeGreaterThan(12);
    for (const [, nom, reste] of cites) {
      const i = MOTEUR.indexOf(`export const ${nom}:`); if (nom === "Toile") continue; expect(i, `<${nom}> n'existe pas`).toBeGreaterThan(0);
      const type = MOTEUR.slice(i, MOTEUR.indexOf("}> = (", i)); vus.add(nom);
      for (const r of reste.replace(/=\{(?:[^{}]|\{[^{}]*\})*\}|="[^"]*"/g, " ").split(/\s+/).filter((x) => /^[a-z][A-Za-z0-9]*$/.test(x))) expect(type, `<${nom} ${r}>`).toMatch(new RegExp(`\\b${r}\\??:`));
    }
    for (const n of ["CarteDuCiel", "GrandNumero", "TexteOfficiel", "Hemicycle", "FichePersonne", "GrandChiffre", "Compteur", "ListeCoches", "Citation", "LivreSalle", "PorteSalle", "TitreDec"]) expect([...vus], n).toContain(n);
    expect(FICHE).toContain("python3 outils/lieu.py <dossier>"); expect(FICHE).toContain("**Pas de halo ni de lueur par habitude**"); expect(FICHE).not.toMatch(/en 3D|contour doré/);
  });
});

describe("3.34 : outils/lieu.py, un lieu et ses vrais bâtiments à partir de son seul nom (faux Internet)", () => {
  // un petit monde autour de 48.86, 2.32 : un site (une grille), ses deux bâtiments dont un avec une cour, et la maison d'en face
  const code = `import io, json, pathlib, random, runpy, sys, urllib.parse, urllib.request
sys.path.insert(0, sys.argv[1]); R = json.loads(sys.argv[2]); DEM = []
from PIL import Image
def carre(x, y, l, h, trou=None):
    m = lambda a, b: [2.32 + a / 73250, 48.86 + b / 111320]
    c = lambda x, y, l, h: [m(x, y), m(x + l, y), m(x + l, y + h), m(x, y + h), m(x, y)]
    return {'type': 'Polygon', 'coordinates': [c(x, y, l, h)] + ([c(*trou)] if trou else [])}
F = lambda g, **p: {'type': 'Feature', 'geometry': g, 'properties': p}
COUCHES = {'zone_d_activite_ou_d_interet': [F(carre(-60, -50, 120, 100), toponyme='Palais Essai', nature='Administration'), F(carre(-300, -300, 600, 600), toponyme='Quartier du Palais Essai', nature='Quartier')] if R.get('site', 1) else [],
  'batiment': [F(carre(-50, -40, 60, 60, (-35, -25, 30, 30)), hauteur=22.4, nature='Indifférenciée'), F(carre(20, -30, 25, 40), nombre_d_etages=3, nature='Indifférenciée'), F(carre(80, -30, 30, 30), hauteur=15, nature='Indifférenciée')] if R.get('bati', 1) else [],
  'construction_ponctuelle': [F({'type': 'Point', 'coordinates': [2.32, 48.86]}, nature='Phare', hauteur=68)] if R.get('phare') else []}
def image():
    if R.get('mer'): im = Image.new('RGB', (256, 256), (255, 255, 255))
    elif R.get('flou'):
        im = Image.new('RGB', (256, 256)); [im.paste((random.randint(40, 220),) * 3, (x, y, x + 32, y + 32)) for x in range(0, 256, 32) for y in range(0, 256, 32)]
    else: im = Image.effect_noise((256, 256), 60).convert('RGB')
    b = io.BytesIO(); im.save(b, 'JPEG' if not R.get('flou') else 'PNG', quality=95); return b.getvalue()
random.seed(4)
class Rep(io.BytesIO):
    headers = {}; status = 200
    def __enter__(self): return self
    def __exit__(self, *a): pass
def ouvrir(req, timeout=None, **k):
    u = req if isinstance(req, str) else req.full_url; q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(u).query)); DEM.append(u)
    if 'geocodage' in u:
        L = R.get('noms', [['Palais Essai', 'Paris', 0.95]])
        return Rep(json.dumps({'features': [{'geometry': {'type': 'Point', 'coordinates': [2.32, 48.86]}, 'properties': {'toponym': n, 'city': [v], 'score': s, '_type': 'poi', 'category': [c[0] if c else "zone d'activité ou d'intérêt"]}} for n, v, s, *c in L]}).encode())
    if 'wfs' in u: return Rep(json.dumps({'features': COUCHES[q['TYPENAMES'].split(':')[1]]}).encode())
    return Rep(image())
urllib.request.urlopen = ouvrir
import carte; carte.CACHE = pathlib.Path(sys.argv[3]) if hasattr(carte, 'CACHE') else None
sys.argv = ['lieu.py'] + sys.argv[4:]
try: runpy.run_path(sys.path[0] + '/lieu.py', run_name='__main__')
finally: print('DEMANDES ' + json.dumps([u[:90] for u in DEM][:3] + [str(len(DEM))]))`;
  let n = 0;
  const lieu = (monde: any, ...args: string[]) => {
    const d = path.join(D, `v${n++}`), cache = path.join(D, `c${n}`); fs.mkdirSync(d); fs.mkdirSync(cache);
    const r = spawnSync("python3", ["-c", code, path.join(KIT, "outils"), JSON.stringify(monde), cache, d, ...args], { encoding: "utf8", env: { ...process.env, CLAP_CACHE_CARTE: cache } });
    const c = path.join(d, "medias/carte"); return { code: r.status, dit: r.stdout + r.stderr, d, fichiers: fs.existsSync(c) ? fs.readdirSync(c).sort() : [], fiche: (nom: string) => JSON.parse(fs.readFileSync(path.join(c, `${nom}.json`), "utf8")), photo: (nom: string) => path.join(c, `${nom}.jpg`) };
  };
  it("un nom suffit : les bâtiments du site, leur vraie forme, leur cour, leur hauteur ; jamais la maison d'en face", () => {
    const r = lieu({}, "Palais Essai, Paris", "--nom", "palais"); expect(r.code, r.dit).toBe(0);
    expect(r.fichiers).toEqual(["CREDITS.txt", "controle-palais.jpg", "palais-loin.jpg", "palais.jpg", "palais.json"]);
    const f = r.fiche("palais"); expect(f.batiments).toHaveLength(2); expect(f.batiments[0].h).toBe(22.4); expect(f.batiments[0].t, "la cour").toHaveLength(1); expect(f.batiments[1].t).toBeUndefined();
    // la vraie taille : 60 m de côté, au bon nombre de points de la photo
    const xs = f.batiments[0].p.map((p: number[]) => p[0]); expect((Math.max(...xs) - Math.min(...xs)) / f.metre).toBeGreaterThan(58); expect((Math.max(...xs) - Math.min(...xs)) / f.metre).toBeLessThan(62);
    expect(f.batiments[0].p, "quatre coins, pas un de plus").toHaveLength(4);
    expect(r.dit).toContain("2 bâtiments en relief, le plus haut 22 m"); expect(r.dit).toContain("hauteur inconnue pour 1"); expect(r.dit).toContain('<CarteDuCiel lieu="palais"'); expect(r.dit).toContain("controle-palais.jpg"); expect(r.dit).toContain('credit="Photo aérienne et bâtiments : IGN, Licence Ouverte"');
    expect(r.dit).not.toContain("ATTENTION");
  }, 60000);
  it("trier : « --sans » enlève un bâtiment, « --garder » n'en garde qu'un, et un numéro qui n'existe pas est dit", () => {
    expect(lieu({}, "Palais Essai", "--nom", "a", "--sans", "2").fiche("a").batiments.map((b: any) => b.h)).toEqual([22.4]);
    expect(lieu({}, "Palais Essai", "--nom", "a", "--garder", "2").fiche("a").batiments.map((b: any) => b.h)).toEqual([10.2]);
    const r = lieu({}, "Palais Essai", "--nom", "a", "--garder", "9"); expect(r.code).not.toBe(0); expect(r.dit).toContain("les numéros vont de 1 à 2"); expect(r.fichiers).toEqual([]);
  }, 60000);
  it("un phare : sa vraie hauteur, une tour ronde, sans fenêtres inventées", () => {
    const f = lieu({ phare: 1, site: 0 }, "Phare Essai", "--point", "48.86,2.32", "--nom", "phare").fiche("phare"), tour = f.batiments.find((b: any) => b.h === 68);
    expect(tour).toBeTruthy(); expect(tour.n).toBe(1); expect(tour.p.length).toBeGreaterThan(9);
  }, 60000);
  it("un nom introuvable n'écrit rien et dit quoi faire ; un nom porté par deux villes, ou un simple hameau, est signalé", () => {
    const rien = lieu({ noms: [["Rue du Four", "Lille", 0.3]] }, "Zone 51"); expect(rien.code).not.toBe(0); expect(rien.dit).toContain("introuvable en France"); expect(rien.dit).toContain("--point <latitude>,<longitude>"); expect(rien.fichiers).toEqual([]); expect(rien.dit).not.toContain("Traceback");
    const deux = lieu({ noms: [["Palais Essai", "Paris", 0.95], ["Palais Essai", "Lyon", 0.94]] }, "Palais Essai"); expect(deux.dit).toMatch(/plusieurs lieux portent ce nom : Paris \(gardé\), Lyon/);
    const hameau = lieu({ site: 0, noms: [["Mont Essai", "Bourg", 0.99, "commune"]] }, "Mont Essai"); expect(hameau.dit).toContain("un quartier, un hameau ou un sommet (à Bourg)");
  }, 60000);
  it("hors de France, il n'y a pas de bâtiments, et l'outil le dit ; un lieu flouté par l'État aussi ; la mer n'est jamais blanche", () => {
    const loin = lieu({}, "--point", "29.9792,31.1342", "--nom", "pyramides"); expect(loin.code, loin.dit).toBe(0); expect(loin.fiche("pyramides").batiments).toEqual([]); expect(loin.dit).toContain("un repère de laiton marquera le lieu"); expect(loin.dit).toMatch(/credit="Photo satellite/); expect(loin.dit).not.toMatch(/geopf\.fr\/wfs/);
    const flou = lieu({ flou: 1 }, "Palais Essai", "--nom", "f"); expect(flou.fiche("f").flou).toBe(1); expect(flou.dit).toContain("l’État floute ce lieu"); expect(lieu({}, "Palais Essai", "--nom", "f").fiche("f").flou).toBeUndefined();
    const mer = lieu({ mer: 1 }, "Palais Essai", "--nom", "m"); expect(mer.code).not.toBe(0); expect(mer.dit).toContain("rien n’est écrit"); expect(mer.fichiers).toEqual([]);
  }, 60000);
});

describe("3.34 : un lieu demandé dans plans.tsx et jamais préparé est dit tout de suite, avec la commande", () => {
  const dossier = (nom: string, plans: string, prets: string[] = []) => { const d = path.join(D, nom); fs.mkdirSync(path.join(d, "medias/carte"), { recursive: true }); fs.writeFileSync(path.join(d, "plans.tsx"), plans); for (const p of prets) fs.writeFileSync(path.join(d, "medias/carte", `${p}.json`), "{}"); return d; };
  const lance = (...a: string[]) => { const r = spawnSync("python3", a, { encoding: "utf8", cwd: D }); return { code: r.status, dit: r.stdout + r.stderr }; };
  const PLANS = `import {CarteDuCiel} from '../formats/decryptage';\n// <CarteDuCiel lieu="jamais" /> : une ligne en commentaire ne compte pas\nexport const X = () => <><CarteDuCiel lieu="palais" nom="PALAIS" /><CarteDuCiel nom="PRISON" lieu={'fresnes'} /><CarteDuCiel image="medias/carte/a.jpg" nom="A" /></>;\n`;
  it("le contrôle des noms le voit, et ne se plaint plus une fois les lieux préparés", () => {
    const r = lance(path.join(KIT, "outils/objets.py"), "--verifier", dossier("v-lieux", PLANS, ["palais"])); expect(r.code).toBe(1);
    expect(r.dit).toContain("« fresnes » n’est pas prêt"); expect(r.dit).toContain('python3 outils/lieu.py <dossier> "<nom du lieu, ville>" --nom fresnes'); expect(r.dit).not.toMatch(/« palais »|jamais/);
    expect(lance(path.join(KIT, "outils/objets.py"), "--verifier", dossier("v-prets", PLANS, ["palais", "fresnes"])).code).toBe(0);
  });
  it("une image d'essai s'arrête avant de lancer le moteur ; le montage a la même règle", () => {
    const d = dossier("v-image", PLANS), t0 = Date.now(), r = lance(path.join(KIT, "outils/apercu.py"), path.join(d, "plans.tsx"), path.join(d, "essai.png"));
    expect(r.code).not.toBe(0); expect(r.dit).toContain("« palais » n’est pas prêt"); expect(r.dit).not.toContain("Traceback"); expect(fs.existsSync(path.join(d, "essai.png"))).toBe(false); expect(Date.now() - t0).toBeLessThan(20000);
    const R = fs.readFileSync(path.join(KIT, "outils/rendu.py"), "utf8"), stop = R.indexOf("objets.lieux_absents("); expect(stop).toBeGreaterThan(0); expect(stop, "avant la vérification des dessins et le rendu").toBeLessThan(R.indexOf("systeme.verifier_dessins(M)"));
  }, 30000);
});

describe.skipIf(!navigateur)("3.34 : les pièces du décryptage, dans un vrai navigateur", () => {
  let o: any; const dits: string[] = [], fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  /** monte une pièce à l'instant t et rend l'image vue, en points (rouge, vert, bleu). `premier` : c'est le premier plan de la vidéo */
  const voir = async (piece: any[] | "exemple", t: number, premier = false) => { await J((a) => (window as any).voir(a.piece, a.t, a.premier), { piece, t, premier }); return sharp(await o.p.screenshot({ type: "jpeg", quality: 95 })).removeAlpha().raw().toBuffer() as Promise<Buffer>; };
  const compter = (B: Buffer, [x, y, l, h]: number[], q: (r: number, v: number, b: number) => boolean) => { let n = 0; for (let j = y; j < y + h; j += 2) for (let i = x; i < x + l; i += 2) { const k = (j * 1080 + i) * 3; if (q(B[k], B[k + 1], B[k + 2])) n++; } return n; };
  const laiton = (r: number, v: number, b: number) => r > 95 && r - b > 45 && r >= v, part = (B: Buffer, x: number, y: number, c = 24) => compter(B, [Math.round(x) - c, Math.round(y) - c, 2 * c, 2 * c], laiton) / (c * c);
  const textes = () => J<any[]>(() => (window as any).textes()), defauts = () => J<any[]>(() => (window as any).defauts());
  // un vrai lieu en petit : un palais carré avec sa cour, et une tour étroite et haute dans la cour
  const FICHE_LIEU = { cote: 2048, loin: 4, metre: 3, rayon: 430, batiments: [{ h: 20, p: [[724, 724], [1324, 724], [1324, 1324], [724, 1324]], t: [[[874, 874], [1174, 874], [1174, 1174], [874, 1174]]] }, { h: 70, n: 1, p: [[994, 994], [1054, 994], [1054, 1054], [994, 1054]] }] };
  beforeAll(async () => {
    const bruit = Buffer.alloc(2048 * 2048 * 3); let g = 7; for (let i = 0; i < 2048 * 2048; i++) { g = (g * 1103515245 + 12345) & 0x7fffffff; const v = 70 + ((g >> 16) % 90); bruit[i * 3] = v; bruit[i * 3 + 1] = v + 4; bruit[i * 3 + 2] = v + 8; }
    const ciel = await sharp(bruit, { raw: { width: 2048, height: 2048, channels: 3 } }).jpeg({ quality: 80 }).toBuffer(), visage = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#7f8fa0" } }).jpeg().toBuffer(), panneau = await sharp({ create: { width: 1500, height: 700, channels: 3, background: "#5a7f4a" } }).jpeg().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {AbsoluteFill, Sequence} from 'remotion';
      import {chargerPolices} from './Film'; import {regarder} from './regard'; import * as A from './formats/decryptage'; import {Maquette} from './maquette'; import {lier, couper} from './metal'; import {PLANS} from ${JSON.stringify(path.join(KIT, "exemples/styles/decryptage"))};
      let n = 0; const P = CanvasRenderingContext2D.prototype; for (const m of ['drawImage', 'fill', 'stroke', 'fillText', 'fillRect', 'putImageData']) { const f = P[m]; P[m] = function (...a) { if (this.canvas.isConnected) n++; return f.apply(this, a); }; }
      const CH = ['Le texte', 'Le vote', 'La limite']; let r = null, quoi = '', dernier = null;
      const Vue = ({p}) => <AbsoluteFill><Maquette {...p} monte={() => p.monte} /></AbsoluteFill>;
      const attendre = async () => { for (let i = 0; i < 500; i++) { await new Promise((z) => setTimeout(z, 6)); if (window.__attend() <= 0) return; } };
      const poser = async () => { const [nom, p] = dernier.piece; flushSync(() => r.render(dernier.plan ? dernier.plan() : nom === 'Maquette' ? <Vue p={p} /> : <Sequence from={dernier.premier ? 0 : 300}><A.PlanDecryptage sujet="L’essai" chapitres={CH} chapitre={1} image={2} credit="Photo : essai, Licence Ouverte">{React.createElement(A[nom], p)}</A.PlanDecryptage></Sequence>)); await attendre(); };
      window.voir = async (piece, t, premier) => { const cle = JSON.stringify(piece) + premier; if (quoi !== cle) { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#f0f"></div>'; r = createRoot(document.getElementById('r')); quoi = cle; }
        if (piece === 'exemple') { const Q = PLANS.findLast(([a]) => t >= a - 1e-6), X = Q[2]; dernier = {piece: [], plan: () => <Sequence key={Q[0]} from={Math.round(Q[0] * 30)}><X /></Sequence>}; window.__f = Math.round(t * 30); } else { dernier = {piece, premier}; window.__f = Math.round(t * 30) + (premier ? 0 : 300); }
        for (let i = 0; i < 3; i++) await poser(); };
      window.suivante = async () => { n = 0; window.__f++; await poser(); return n; };
      window.defauts = () => regarder(document.querySelector('[data-film]'));
      window.textes = () => { const L = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT), g = document.createRange(); for (let x = w.nextNode(); x; x = w.nextNode()) if (x.nodeValue.trim()) { g.selectNodeContents(x); const q = g.getBoundingClientRect(); L.push({t: x.nodeValue, x: q.left, y: q.top, x2: q.right, y2: q.bottom}); } return L; };
      window.lier = lier; window.couper = (x, l) => couper(x, {police: 'Oswald', taille: 40}, l).map((q) => q.mots.map((m) => m.texte).join(' ')); window.fin = PLANS[PLANS.length - 1][1]; window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { servir: (u) => (/carte\/(essai|assemblee)\.json$/.test(u) ? Buffer.from(JSON.stringify(FICHE_LIEU)) : /absent/.test(u) ? null : /carte\/.*\.jpg$/.test(u) ? ciel : /visage|borne|rocard/.test(u) ? visage : /large/.test(u) ? panneau : null) });
    o.p.on("console", (m: any) => { if (m.type() === "error") dits.push(m.text()); }); o.p.on("pageerror", (e: any) => fautes.push(String(e)));
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  const vue = (pente: number, monte: number, plus: any = {}) => ["Maquette", { image: "courante/medias/carte/essai.jpg", loin: null, largeur: 2048, hauteur: 2048, centre: [1024, 1024], lieu: FICHE_LIEU, cle: "essai", monte, vue: { zoom: 0.8, tour: 0, pente, x: 540, y: 850 }, ...plus }];
  it("les vrais bâtiments, à leur place : le toit est en laiton, la cour et la rue restent la photo, et la tour monte de sa vraie hauteur", async () => {
    // vu d'aplomb : un point de la photo (x, y) est à (540 + 0,8 (x - 1024), 850 + 0,8 (y - 1024)), un peu agrandi en haut du toit
    const B = await voir(vue(0, 1), 0), ou = (x: number, y: number, z = 0): [number, number] => { const f = 1500 / (1500 - z * 0.8); return [540 + 0.8 * (x - 1024) * f, 850 + 0.8 * (y - 1024) * f]; };
    for (const [x, y] of [[800, 800], [1250, 800], [800, 1250], [1250, 1250], [1024, 790]]) expect(part(B, ...ou(x, y, 60)), `le toit en ${x}, ${y}`).toBeGreaterThan(0.9);
    expect(part(B, ...ou(1100, 910, 0), 12), "la cour").toBeLessThan(0.1); expect(part(B, ...ou(1420, 1024)), "la rue").toBeLessThan(0.05); expect(part(B, ...ou(1024, 1024, 210), 14), "la tour").toBeGreaterThan(0.8);
    // vu de biais : plus on laisse le bâtiment sortir de terre, plus il monte sur l'écran ; à zéro, rien ne dépasse
    const haut = (I: Buffer) => { for (let y = 200; y < 1180; y += 2) if (compter(I, [500, y, 80, 2], laiton) > 12) return y; return 9999; }, H = [] as number[]; for (const m of [0, 0.5, 1]) H.push(haut(await voir(vue(52, m), 0)));
    expect(H[0] - H[1]).toBeGreaterThan(20); expect(H[1] - H[2]).toBeGreaterThan(20);
    // l'État floute le lieu : des toits en laiton uni, jamais les carrés de la photo
    const uni = await voir(vue(0, 1, { lieu: { ...FICHE_LIEU, flou: 1 } }), 0); expect(part(uni, ...ou(800, 800, 60))).toBeGreaterThan(0.95); expect(fautes).toEqual([]);
  }, 60000);

  it("la carte du ciel : le nom suffit ; hors de France, un repère de laiton ou un contour écrit à la main ; une fiche absente est dite avec la commande", async () => {
    const zone = [140, 380, 800, 700], v = await voir(["CarteDuCiel", { lieu: "essai", nom: "PALAIS ESSAI", sous: "PARIS", d: 3 }], 2); expect(compter(v, zone, laiton)).toBeGreaterThan(14000);
    const T = (await textes()).filter((x) => /PALAIS|PARIS/.test(x.t)); expect(T.length).toBeGreaterThanOrEqual(2); for (const x of T) { expect(x.x).toBeGreaterThan(60); expect(x.y2).toBeLessThan(1390); }
    // la toute première image de la vidéo : le lieu est déjà là, avec son nom
    const zero = await voir(["CarteDuCiel", { lieu: "essai", nom: "PALAIS ESSAI", d: 3 }], 0, true); expect(compter(zero, zone, laiton)).toBeGreaterThan(9000); expect((await textes()).some((x) => /PALAIS/.test(x.t))).toBe(true);
    const repere = await voir(["CarteDuCiel", { image: "medias/carte/loin.jpg", nom: "GIZEH" }], 2); expect(part(repere, 540, 850, 16), "le repère").toBeGreaterThan(0.6); expect(compter(repere, zone, laiton)).toBeLessThan(4000);
    const main = await voir(["CarteDuCiel", { image: "medias/carte/loin.jpg", contour: [[900, 900], [1150, 900], [1150, 1150], [900, 1150]], centre: [1024, 1024], nom: "GIZEH" }], 2); expect(compter(main, zone, laiton)).toBeGreaterThan(14000);
    dits.length = 0; await voir(["CarteDuCiel", { lieu: "absent", nom: "NULLE PART" }], 1); expect(dits.join(" ")).toContain("python3 outils/lieu.py"); expect(fautes).toEqual([]);
  }, 60000);

  it("la fiche d'une personne : ses lignes s'arrêtent au-dessus d'un sous-titre de deux lignes (« pour la réforme des retraites ») ; le mur est en cuir, jamais en bois", async () => {
    for (const lignes of [[["49.3 UTILISÉS", "28 FOIS", 0.2]], [["16 MARS 2023", "49.3", 0.2], ["LE TEXTE", "RÉFORME DES RETRAITES", 0.4]], [["A", "UN", 0.2], ["B", "DEUX", 0.3], ["C", "TROIS", 0.4]]]) {
      await voir(["FichePersonne", { photo: "visage.jpg", nom: "ESSAI", fonction: "FONCTION", lignes }], 3); const T = (await textes()).filter((x) => x.y > 1100 && x.y < 1500);
      expect(T.length, String(lignes.length)).toBeGreaterThan(0); expect(Math.max(...T.map((x) => x.y2)), `${lignes.length} ligne(s)`).toBeLessThanOrEqual(1352);
    }
    // « Bois feutrine laine, je ne veux pas » (27 décembre 2026)
    expect(await J(() => [...document.querySelectorAll("img")].map((e) => e.getAttribute("src")).join(" "))).toMatch(/bureau-dec_grenat/); expect(MOTEUR + FICHE).not.toMatch(/boiserie|dec_bois|noyer|acajou/i);
    expect(fs.existsSync(path.join(KIT, "moteur/public/objets/bureau-dec_bois.webp"))).toBe(false);
  });

  it("les nombres ne se coupent jamais en fin de ligne", async () => {
    const lier = (x: string) => J<string>((a) => (window as any).lier(a), x), S = "\u00a0";
    expect(await lier("15 000 euros pour 23 % des voix : le n° 3, art. 49")).toBe(`15${S}000${S}euros pour 23${S}% des voix${S}: le n°${S}3, art.${S}49`);
    expect(await lier("En 1958, 4 octobre")).toBe("En 1958, 4 octobre");
    const L = await J<string[]>(() => (window as any).couper("Une amende de 15 000 euros au plus", 260)); expect(L.length).toBeGreaterThan(1); expect(L.some((x) => /15.000.euros/.test(x)), L.join(" | ")).toBe(true);
  });

  // ce que Clap peut écrire tout seul : des noms longs, des grands nombres, des listes pleines
  const LONG = "Le Premier ministre peut, après délibération du conseil des ministres, engager la responsabilité du Gouvernement devant l’Assemblée nationale sur le vote d’un projet de loi de finances ou de financement de la sécurité sociale. Dans ce cas, ce projet est considéré comme adopté, sauf si une motion de censure, déposée dans les vingt-quatre heures qui suivent, est votée dans les conditions prévues à l’alinéa précédent.";
  const PIECES: [string, any[]][] = [
    ["un long titre", ["TitreDec", { texte: "UNE LOI PEUT PASSER SANS QUE LES DÉPUTÉS VOTENT", sous: "C’EST ÉCRIT DANS LA CONSTITUTION DE 1958" }]],
    ["un lieu au nom long", ["CarteDuCiel", { lieu: "essai", nom: "COUR EUROPÉENNE DES DROITS DE L’HOMME", sous: "ALLÉE DES DROITS DE L’HOMME · STRASBOURG · 47 JUGES", d: 3 }]],
    ["un grand numéro long", ["GrandNumero", { texte: "ARTICLE 16", sous: "LES POUVOIRS EXCEPTIONNELS DU PRÉSIDENT", sous2: "UTILISÉ UNE SEULE FOIS, EN 1961" }]],
    ["une année", ["GrandNumero", { texte: "1961", sous: "D’AVRIL À SEPTEMBRE" }]],
    ["un texte officiel très long, avec un titre long et un tampon", ["TexteOfficiel", { numero: "ART. 49 AL. 3", titre: "TITRE V : DES RAPPORTS ENTRE LE PARLEMENT ET LE GOUVERNEMENT", morceaux: [[LONG.slice(0, 200)], [LONG.slice(200, 285), 0.5], [LONG.slice(285)]], tampon: { texte: "ADOPTÉ SANS VOTE", a: 1 } }]],
    ["un texte officiel très court", ["TexteOfficiel", { numero: "ART. 16", titre: "CONSTITUTION", morceaux: [["Lorsque "], ["les institutions", 0.4], [" sont menacées."]] }]],
    ["un vote", ["Hemicycle", { allumes: 278, remplir: [0.1, 1], haut: "MOTION DE CENSURE DU 20 MARS 2023", titre: "IL FALLAIT LA MAJORITÉ ABSOLUE", sous: "Assemblée nationale, première séance", compte: { sur: 287, legende: "VOIX POUR LA CENSURE", a: 0.6 }, verdict: { texte: "LE GOUVERNEMENT RESTE", a: 1.2 } }]],
    ["un nom et une fonction longs", ["FichePersonne", { photo: "visage.jpg", nom: "Marie-Christine Delacourt-Beaumanoir", fonction: "Présidente de la commission des affaires constitutionnelles", lignes: [["NOMMÉE", "le 16 mai 2022", 0.2], ["RÔLE", "Première ministre jusqu’en janvier 2024", 0.5], ["49.3", "23 fois en 20 mois", 0.8], ["RECORD", "derrière Michel Rocard, 28 fois", 1.1]] }]],
    ["une photo en largeur", ["FichePersonne", { photo: "large.jpg", nom: "Jean Monnet", fonction: "Commissaire au Plan", archive: "ARCHIVE" }]],
    ["de très grands nombres", ["GrandChiffre", { de: 12400, vers: 1485000, unite: "euros", haut: "LE MONTANT DE L’AMENDE MAXIMALE", legende: "DEPUIS LA LOI DU 9 DÉCEMBRE 2016" }]],
    ["un compteur seul, plein", ["Compteur", { titre: "49.3 ACTIVÉS PAR MICHEL ROCARD", lignes: [{ nom: "DE 1988 À 1991", n: 28, a: 0.1, duree: 0.8, note: "LE RECORD DE LA Vᵉ RÉPUBLIQUE" }] }]],
    ["un compteur à quatre lignes", ["Compteur", { titre: "LE 49.3 PAR PREMIER MINISTRE", max: 28, lignes: [{ nom: "MICHEL ROCARD", n: 28, a: 0.1 }, { nom: "ÉLISABETH BORNE", n: 23, a: 0.4 }, { nom: "RAYMOND BARRE", n: 8, a: 0.7 }, { nom: "ÉDITH CRESSON", n: 8, a: 1 }] }]],
    ["quatre lignes longues cochées", ["ListeCoches", { grand: "2008", sous: "LA RÉVISION DE LA CONSTITUTION", lignes: [["Les budgets de l’État et de la Sécurité sociale, sans aucune limite", 0.2], ["Un seul autre texte par session parlementaire, pas un de plus", 0.5], ["La motion de censure reste possible pendant vingt-quatre heures", 0.8], ["Le président ne peut plus faire que deux mandats de suite", 1.1]] }]],
    ["une citation longue", ["Citation", { texte: "Le recours à cette procédure restera comme un moment de vérité pour la majorité comme pour l’opposition, chacune comptant ses voix", qui: "ÉDITORIAL", source: "LE MONDE DIPLOMATIQUE", date: "Le 17 mars 2023" }]],
    ["un livre au titre long", ["LivreSalle", { titre: "DÉCLARATION DES DROITS DE L’HOMME ET DU CITOYEN", sous: "26 août 1789" }]],
    ["une porte à la plaque longue", ["PorteSalle", { plaque: "Conseil constitutionnel, salle des séances", ouvre: 0.4 }]],
  ];
  it.each(PIECES)("%s : tout se lit, rien ne déborde, rien ne se chevauche, aucun halo", async (_, piece) => {
    for (const t of [1.4, 2.6]) {
      await voir(piece, t); expect(await defauts(), `à ${t} s`).toEqual([]);
      for (const x of (await textes()).filter((q) => q.y > 262 && q.y < 1520)) { expect(x.x, `« ${x.t} » à gauche`).toBeGreaterThan(38); expect(x.x2, `« ${x.t} » à droite`).toBeLessThan(1042); expect(x.y2, `« ${x.t} » en bas`).toBeLessThan(1396); }
    }
    expect(await J(lueurs)).toEqual([]); expect(fautes).toEqual([]);
  }, 60000);

  it("l'exemple du 49.3 : une image où rien ne bouge n'est pas repeinte, le montage reste rapide", async () => {
    let calmes = 0, n = 0; for (const t of [6.8, 8.2, 15.7, 22, 25.6, 29.4, 34.4, 39.8, 43.8]) { await voir("exemple", t); n++; if ((await J(() => (window as any).suivante())) === 0) calmes++; }
    expect(calmes, `sur ${n} instants`).toBeGreaterThanOrEqual(4);
  }, 60000);
});
