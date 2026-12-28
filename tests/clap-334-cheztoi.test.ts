import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Et si c'était chez toi ? » : un vrai morceau de terrain, à sa vraie taille, posé sur une ville (demandes du 26 décembre : « une nette
// amélioration visuelle dans tout » ; « est-ce que Clap sera capable de le faire tout seul ? »). Deux moitiés : l'outil qui trouve les endroits, mesure
// les distances et fait les cartes (outils/poser.py, ici avec un faux Internet), puis la vidéo dans un vrai navigateur, nourrie par cet outil.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-chez334-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");

// un faux Internet : Wikipédia, OpenStreetMap, l'IGN, les photos du ciel et les altitudes. MONDE = ce que chacun connaît, et ce qui est en panne
const code = `import email.message, io, json, pathlib, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, sys.argv[1]); M = json.loads(sys.argv[2]); LUS = []
import numpy as np
from PIL import Image
time.sleep = lambda s: None
class Rep(io.BytesIO):
    headers = {}
    def __enter__(self): return self
    def __exit__(self, *a): pass
def png(im, f='PNG', **k): b = io.BytesIO(); im.save(b, f, **k); return Rep(b.getvalue())
def js(x): return Rep(json.dumps(x).encode())
def ouvrir(req, timeout=None, **k):
    u = req.full_url if hasattr(req, 'full_url') else req; h = u.split('/')[2]; q = dict(urllib.parse.parse_qsl(u.partition('?')[2])); LUS.append(h)
    if h in M.get('panne', []): m = email.message.Message(); m['Retry-After'] = '17'; raise urllib.error.HTTPError(u, 429, 'trop', m, None)
    if 'wikipedia' in h:
        W = M.get('wiki', {}); page = lambda i, t: {'title': t, 'index': i + 1, 'description': W[t][2], 'coordinates': [{'lat': W[t][0], 'lon': W[t][1]}]}
        if q.get('prop') == 'langlinks': return js({'query': {'pages': [{'title': q['titles'], 'langlinks': [{'lang': 'en', 'title': M['anglais'][q['titles']]}] if q['titles'] in M.get('anglais', {}) else []}]}})
        if 'titles' in q: return js({'query': {'pages': [page(i, t) if t in W else {'title': t, 'missing': True} for i, t in enumerate(q['titles'].split('|'))]}})
        return js({'query': {'pages': [page(i, t) for i, t in enumerate(M.get('cherche', {}).get(q.get('gsrsearch'), []))]}})
    if 'nominatim' in h: return js([{**x, **({} if 'polygon_geojson' in q else {'geojson': None})} for x in M.get('osm', {}).get(q['q'], [])])
    if 'geocodage' in u: return js({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [x[1], x[0]]}, 'properties': {'name': [x[2]], 'toponym': x[2], 'city': [x[3]], 'category': ['commune'], 'score': .9, '_type': 'poi'}} for x in M.get('ign', {}).get(q.get('q'), [])]})
    if 'geopf' in h: return png(Image.new('RGB', (256, 256), 'white'))
    p = u.split('?')[0].rsplit('.', 1)[0].split('/')
    if 'eox' in u:
        z, y, x = map(int, p[-3:]); g = np.random.default_rng(x * 7 + y).normal(0, 7, (256, 256, 1)) + np.array([[[88, 116, 70]]]); return png(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)), 'JPEG', quality=90)
    z, x, y = map(int, p[-3:]); X, Y = np.arange(256) + x * 256, np.arange(256)[:, None] + y * 256; k = 2 ** z * 256
    h = (300 + 120 * np.sin(X / k * 6.2831853 * 900) + 90 * np.sin(Y / k * 6.2831853 * 700)) * np.ones((256, 256))
    if 'mer' in M: h = np.where(X / k * 360 - 180 < M['mer'], 0 if z > 10 else -120.0, h)   # de pres, la vraie source met la mer a zero
    h = h + 32768; return png(Image.fromarray(np.dstack([h // 256, h % 256, (h % 1) * 256]).astype(np.uint8)))
urllib.request.urlopen = ouvrir
import carte, poser
carte.CACHE = pathlib.Path(sys.argv[3])
if not M.get('cartes'):   # la plupart des contrôles ne regardent que les endroits et les distances : les cartes ne sont faites que là où on les regarde
    def construire(dossier, spec, tolerer=False):
        p = pathlib.Path(dossier) / 'medias/carte'; p.mkdir(parents=True, exist_ok=True); (p / 'CREDITS.txt').write_text('EOX\\n'); (p / 'couches.json').write_text(json.dumps({k: {} for k in spec}))
    carte.construire = construire
if sys.argv[4] == 'PRET': print(json.dumps(poser.pas_prete(sys.argv[5], sys.argv[6] or None), ensure_ascii=False)); sys.exit(0)
if sys.argv[4] == 'PY': exec(sys.argv[5]); sys.exit(0)
o = json.loads(sys.argv[5]); r = poser.preparer(sys.argv[4], o['zone'], o['ville'], o.get('rayon'), bool(o.get('contour')), o.get('lieux', []), o.get('agrandie'))
print('LUS ' + json.dumps(LUS))`;
let n = 0; const CACHE = path.join(D, "cache"); fs.mkdirSync(CACHE, { recursive: true });
const python = (monde: any, ...a: string[]) => { const r = spawnSync("python3", ["-W", "ignore", "-c", code, path.join(KIT, "outils"), JSON.stringify(monde), monde.mer === undefined ? CACHE : path.join(D, "cache-mer"), ...a], { encoding: "utf8", maxBuffer: 1 << 26 }); return { code: r.status, dit: r.stdout + r.stderr }; };
const poser = (monde: any, o: any, d = path.join(D, `v${++n}`)) => { fs.mkdirSync(d, { recursive: true }); const r = python(monde, d, JSON.stringify(o)), c = path.join(d, "medias/carte"), f = path.join(c, "chez-toi.json"); return { ...r, d, lus: JSON.parse(/LUS (.*)/.exec(r.dit)?.[1] || "[]") as string[], dit: r.dit.replace(/LUS .*/, ""), j: fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null, couches: fs.existsSync(path.join(c, "couches.json")) ? JSON.parse(fs.readFileSync(path.join(c, "couches.json"), "utf8")) : null }; };

// un pays inventé, loin des sources françaises et américaines, et des îles de l'autre côté du monde
const VILLE = [47.5, 19.05], ILE = [-20, -150], vers = ([la, lo]: number[], e: number, no: number): [number, number] => [la + no / 111.19, lo + e / (111.19 * Math.cos((la * Math.PI) / 180))];
const forme = (sens = 1) => { const L: [number, number][] = []; for (let i = 0; i < 40; i++) { const a = (sens * i * 2 * Math.PI) / 40, r = 11 + 3 * Math.sin(3 * a), [la, lo] = vers(ILE, 1.35 * r * Math.sin(a), r * Math.cos(a)); L.push([lo, la]); } return [...L, L[0]]; };
const terre = (nom: string, sens = 1, plus: any = {}) => { const g = forme(sens); return { name: nom, display_name: `${nom}, au milieu de l'océan`, lat: String(ILE[0]), lon: String(ILE[1]), category: "place", type: "island", importance: 0.5, boundingbox: [Math.min(...g.map((p) => p[1])), Math.max(...g.map((p) => p[1])), Math.min(...g.map((p) => p[0])), Math.max(...g.map((p) => p[0]))].map(String), geojson: { type: "Polygon", coordinates: [g] }, ...plus }; };
const W: Record<string, [number, number, string]> = { "Grandville": [VILLE[0], VILLE[1], "capitale"], "Zone interdite": [51.4, 30.1, "zone évacuée"], "Île Perdue": [ILE[0], ILE[1], "île de l'océan"], "Gare du Nord": [...vers(VILLE, 6, 9), "gare"], "Aéroport de Grandville": [...vers(VILLE, 21, -11), "aéroport"], "Château": [...vers(VILLE, -12, -18), "château"], "Port": [...vers(VILLE, 0.4, 0.3), "port"], "Stade": [...vers(VILLE, 25, 19), "stade"], "Phare": [...vers(ILE, 5, 3), "phare"] };
const MONDE = { wiki: W, osm: { "Île Perdue": [terre("Île Perdue")] } }, RONDE = { zone: "Zone interdite", ville: "Grandville", rayon: 30, agrandie: 39, lieux: ["Gare du Nord", "Aéroport de Grandville", "Château", "Stade", "Port"] };

describe("3.34 : outils/poser.py, un endroit posé sur une ville à partir de leurs seuls noms (faux Internet)", () => {
  it("une zone ronde : les vraies distances, dedans ou dehors, le tableau que lit Clap, et les cartes des deux endroits", () => {
    const r = poser({ ...MONDE, cartes: 1 }, RONDE); expect(r.code, r.dit).toBe(0); expect(r.j.zone).toMatchObject({ nom: "Zone interdite", rayon: 30, agrandie: 39 });
    const L = r.j.lieux, vrai: Record<string, [number, boolean]> = { "Gare du Nord": [Math.hypot(6, 9), true], "Aéroport de Grandville": [Math.hypot(21, 11), true], "Château": [Math.hypot(12, 18), true], "Stade": [Math.hypot(25, 19), false], "Port": [0.5, true] };
    for (const [k, [km, dans]] of Object.entries(vrai)) { expect(Math.abs(L[k].km - km), k).toBeLessThan(km * 0.004 + 0.01); expect(L[k].dedans, k).toBe(dans); expect(L[k].ou, k).toBe("ville"); }
    expect(r.dit).toMatch(/Stade : 31 km du centre de Grandville, dehors/); expect(r.dit).toMatch(/Gare du Nord : 11 km du centre de Grandville, DEDANS/); expect(r.dit).toMatch(/Port : 500 m du centre/);
    expect(Object.keys(r.couches).filter((k) => !k.startsWith("_"))).toEqual(expect.arrayContaining(["ville", "ville-loin", "ville-large", "zone", "zone-loin", "zone-large"])); for (const k of ["ville", "zone"]) expect(fs.existsSync(path.join(r.d, `medias/carte/${k}.jpg`))).toBe(true);
    expect(r.lus.filter((h) => /wikipedia/.test(h)).length, "tous les noms en une seule demande").toBe(1);
  }, 240000);   // 25 s seul ; jusqu’à trois minutes quand huit lots de contrôles tournent ensemble

  it("de vrais bords : la forme et sa taille viennent d'OpenStreetMap ; un nom français qu'il ignore se retrouve par son nom anglais ; le crédit est écrit", () => {
    const o = { zone: "Île Perdue", ville: "Grandville", contour: true, lieux: ["Port", "Phare"] }, r = poser(MONDE, o); expect(r.code, r.dit).toBe(0); const z = r.j.zone;
    expect(z.bords[0].length).toBeGreaterThan(15); expect(z.rayon).toBeGreaterThan(14); expect(z.rayon).toBeLessThan(22); expect(r.j.lieux.Phare).toMatchObject({ ou: "zone", dedans: true }); expect(r.dit).toMatch(/Phare : \d,\d km du centre de Île Perdue, DEDANS/);
    expect(fs.readFileSync(path.join(r.d, "medias/carte/CREDITS.txt"), "utf8")).toContain("OpenStreetMap");
    const a = poser({ wiki: W, anglais: { "Île Perdue": "Lost Island" }, osm: { "Lost Island": [terre("Lost Island")] } }, o); expect(a.code, a.dit).toBe(0); expect(a.j.zone.bords).toEqual(z.bords);
    const b = poser({ wiki: W }, o); expect(b.code).not.toBe(0); expect(b.dit).toMatch(/ne connaît pas ses bords.*ou prends --rayon/); expect(b.dit).not.toContain("Traceback");
  }, 240000);

  it("Wikipédia ne répond plus : OpenStreetMap prend la suite ; un homonyme que personne ne connaît est refusé, avec quoi faire", () => {
    const x = (nom: string, p: number[], plus: any = {}) => ({ name: nom, display_name: `${nom}, quelque part`, lat: String(p[0]), lon: String(p[1]), category: "place", type: "city", importance: 0.6, boundingbox: ["0", "1", "0", "1"], ...plus }), panne = ["fr.wikipedia.org"];
    const r = poser({ panne, osm: { "Zone interdite": [x("Zone interdite", [51.4, 30.1])], Grandville: [x("Grandville", VILLE)] } }, { ...RONDE, agrandie: undefined, lieux: [] }); expect(r.code, r.dit).toBe(0); expect(r.j.ville.lat).toBeCloseTo(VILLE[0], 3); expect(r.lus.filter((h) => /wikipedia/.test(h)).length, "un service muet n'est pas redemandé sans fin").toBeLessThan(4);
    const f = poser({ panne, osm: { "Le cratère": [x("Le cratère", [-27, 117], { importance: 0 })] } }, { ...RONDE, zone: "Le cratère" }); expect(f.code).not.toBe(0); expect(f.dit).toMatch(/Wikipédia refuse de répondre.*"Le cratère=latitude,longitude"/); expect(f.j).toBeNull();
    const m = poser({ panne, osm: { Grandville: [x("Grandville", VILLE)] } }, { ...RONDE, zone: "Le cratère=35.03,-111.02", rayon: 0.6, agrandie: undefined, lieux: [] }); expect(m.code, m.dit).toBe(0); expect(m.j.zone).toMatchObject({ nom: "Le cratère", lat: 35.03, lon: -111.02 }); expect(m.dit).toContain("600 m de rayon");
  }, 240000);

  it("une grande ville étrangère n'est jamais prise pour un hameau de France ; un lieu trop loin pour être vu est dit", () => {
    const ici: [number, number] = [48.8566, 2.3522], monde = { wiki: { Paris: [...ici, "capitale"], "Grand Pays": [60, 25, "pays"] }, ign: { Bruxel: [[44.1, 1.2, "Bruxel", "Gauré"]] }, osm: { Bruxel: [{ name: "Bruxel", display_name: "Bruxel, Belgique", lat: "50.85", lon: "4.35", category: "place", type: "city", importance: 0.8, boundingbox: ["0", "1", "0", "1"] }] } };
    const r = python(monde, "PY", `
z, v = (60.0, 25.0), (48.8566, 2.3522)
print('LOIN', poser.trouver('Bruxel', [z, v], 1200)[1:3])`); expect(r.code, r.dit).toBe(0); expect(r.dit).toMatch(/LOIN \(50\.85, 4\.35\)/);
    const l = poser(MONDE, { ...RONDE, rayon: 0.6, agrandie: undefined, lieux: ["Port", "Stade"] }); expect(l.code, l.dit).toBe(0); expect(l.dit).toMatch(/! Stade est à 31 km, trop loin pour être vu avec la zone \(600 m\) : enlève-le/); expect(l.dit).not.toMatch(/! Port/);
  }, 240000);

  it("la mer vue de tout près garde sa profondeur ; une aiguille d'altitude fausse disparaît ; une terre sous le niveau de la mer n'est pas de l'eau", () => {
    const r = python({ mer: 20 }, "PY", `
z = 13; x, y = int(carte.tx(20.0, z)), int(carte.ty(43.0, z)); A = carte.altitudes(z, x - 2, x + 2, y - 1, y + 1); print('MER', float(A.min()), float(A[:, -40:].min()))
B = np.full((200, 200), 12.0); B[100, 100] = 1600; print('PIC', float(carte.sans_pics(B.astype(np.float32), 20).max()))
from PIL import Image as I
import relief
def part(rvb, alt): return float(relief.eau(np.full((64, 64, 3), np.array(rvb) / 255, np.float32), np.full((64, 64), sum(np.array(rvb) / 255 * [.3, .59, .11]), np.float32), np.full((64, 64), alt, np.float32)).mean())
print('EAU', part((40, 78, 44), 2), part((22, 60, 96), 0), part((70, 92, 88), -30))
z = 9; x, y = int(carte.tx(35.48, z)), int(carte.ty(31.5, z)); S = np.full((256, 256), -430.0, np.float32); print('MORTE', float(carte.relever(S, z, x, x, y, y).max()))`); expect(r.code, r.dit).toBe(0);
    const v = (k: string) => new RegExp(`${k} (.*)`).exec(r.dit)![1].split(" ").map(Number); expect(v("MER")[0], "la profondeur des cartes plus larges").toBeLessThan(-80); expect(v("MER")[1], "la terre reste la terre").toBeGreaterThan(50); expect(v("PIC")[0]).toBeLessThan(200);
    const [pre, mer, trouble] = v("EAU"); expect(pre, "une prairie sombre").toBeLessThan(0.2); expect(mer).toBeGreaterThan(0.8); expect(trouble, "une mer trouble, mais profonde").toBeGreaterThan(0.8); expect(v("MORTE")[0], "les bords de la mer Morte").toBeGreaterThan(-60);
  }, 60000);

  it("avant le montage : la carte, un lieu mal écrit, une image oubliée, une zone qui grandit sans taille sont dits, avec la commande", () => {
    const pret = (c: string, medias: string) => JSON.parse(python({}, "PRET", c, medias).dit) as string[], plan = (x = "", noms = ["Port", "Stade"]) => `const L = [${noms.map((m) => `{nom: "${m}", t: 1}`).join(", ")}];\n<ChezToi titre={['a', 'b']} lieux={L} ${x} />`;
    const vide = path.join(D, "vide/medias"); fs.mkdirSync(vide, { recursive: true }); const a = pret(plan(`repere="tour"`), vide); expect(a[0]).toMatch(/python3 outils\/poser\.py .*--lieux "Port" "Stade"/); expect(a[1]).toMatch(/« tour » n’est pas dans medias\/logos/); expect(a).toHaveLength(2);
    const r = poser(MONDE, { ...RONDE, agrandie: undefined }), m = path.join(r.d, "medias"); expect(pret(plan(), m)).toEqual([]); expect(pret(plan("", ["Port", "Grandville", "Zone interdite"]), m)).toEqual([]);
    const f = pret(plan("agrandie={4}", ["Port", "Stad"]), m); expect(f[0]).toMatch(/« Stad » n’est pas sur la carte : écris « Stade »/); expect(f[1]).toMatch(/--agrandie <km>/); expect(pret("<Autre nom='x' />", m)).toEqual([]); expect(pret(plan(), "")).toEqual([]);
  }, 240000);
});

describe.skipIf(!navigateur)("3.34 : l'endroit posé sur la ville, dans un vrai navigateur, avec ce que l'outil a mesuré", () => {
  let o: any, ronde: any, ile: any, ileInverse: any; const dits: string[] = [], fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  const photo = async () => sharp(await o.p.screenshot({ type: "jpeg", quality: 95 })).removeAlpha().raw().toBuffer() as Promise<Buffer>;
  const film = async (p: any, t: number) => { await J((a) => (window as any).film(a.p, a.t), { p, t }); };
  const textes = () => J<{ t: string; x: number; y: number; x2: number; y2: number }[]>(() => (window as any).textes()), tout = async () => (await textes()).map((x) => x.t).join(" ").replace(/\s+/g, " ").toUpperCase(), defauts = async () => (await J<any[]>(() => (window as any).defauts())).filter((d) => d.q !== "application");
  // des noms longs, cinq lieux serrés, une explosion, une zone qui grandit : ce que Clap montera un jour sans moi
  const RP = { titre: ["La zone interdite", "posée sur Grandville"], vols: [8, 17], repere: "tour", explosion: 12, vide: 13, rayon: 14, agrandie: 25, question: 29, texte: ["Et toi, tu habiterais", "dans la zone interdite ?"], fin: 33, couches: {},
    lieux: [{ nom: "Gare du Nord", t: 1.5, etat: ["Évacuée", 2.4] }, { nom: "Aéroport de Grandville", texte: "L'aéroport international", t: 3, etat: ["Fermé", 4] }, { nom: "Château", t: 4.5, etat: ["Évacué", 5.2] }, { nom: "Port", t: 5.5 }, { nom: "Zone interdite", texte: "La centrale", t: 10, fin: 12 }, { nom: "Stade", t: 20, mesure: 21, etat: [["Sauvé", 22.5, "vert"], ["Dedans ?", 25.5, "jaune"]] }],
    phrases: [{ texte: ["Toute la ville", "est dedans"], t: 6, fin: 7.6 }, { texte: "Un matin d'avril", t: 10.5, fin: 12.8 }, { texte: ["La zone a encore", "été agrandie"], t: 24.4, fin: 28.6 }], photos: [{ image: "roue", titre: "La grande roue", t: 14.9, fin: 16.6 }] };
  const IP = { titre: ["L'île Perdue", "posée sur Grandville"], vols: [3, 7], question: 11, texte: "Et chez toi ?", fin: 14, couches: {}, lieux: [{ nom: "Port", t: 0.8, etat: ["Dedans", 1.4, "jaune"] }, { nom: "Phare", t: 5.4 }] };
  beforeAll(async () => {
    const lit = (x: any) => { const r = poser({ ...MONDE, ...x.monde }, x.o); if (r.code) throw new Error(r.dit); return r.j; }, C = { zone: "Île Perdue", ville: "Grandville", contour: true, lieux: ["Port", "Phare"] };
    ronde = lit({ o: RONDE }); ile = lit({ o: C }); ileInverse = lit({ monde: { osm: { "Île Perdue": [terre("Île Perdue", -1)] } }, o: C });
    const L = await Promise.all([[420, 900], [900, 800]].map(([l, h]) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}"><rect x="10" y="10" width="${l - 20}" height="${h - 20}" rx="30" fill="#8a7f73"/></svg>`)).png().toBuffer()));
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {AbsoluteFill} from 'remotion';
      import {chargerPolices} from './Film'; import {regarder} from './regard'; import {ChezToi, mecaniqueChez as M} from './formats/cheztoi'; import {secousse} from './vie'; import {enKm, projeter} from './terre';
      let r = null, quoi = ''; const neuf = (cle) => { if (quoi === cle) return; quoi = cle; if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#f0f"></div>'; r = createRoot(document.getElementById('r')); };
      const attendre = async () => { for (let i = 0; i < 1500; i++) { await new Promise((z) => setTimeout(z, 6)); if (window.__attend() <= 0) return; } throw new Error('toujours en attente : ' + JSON.stringify(window.__attendus())); };
      window.film = async (p, t) => { neuf(JSON.stringify(p)); window.__f = Math.round(t * 30); for (let i = 0; i < 3; i++) { flushSync(() => r.render(<AbsoluteFill><ChezToi {...p} /></AbsoluteFill>)); await attendre(); } };
      window.defauts = () => regarder(document.querySelector('[data-film]'));
      window.textes = () => { const L = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT), g = document.createRange(); for (let x = w.nextNode(); x; x = w.nextNode()) if (x.nodeValue.trim()) { g.selectNodeContents(x); const q = g.getBoundingClientRect(); L.push({t: x.nodeValue, x: q.left, y: q.top, x2: q.right, y2: q.bottom}); } return L; };
      // la caméra et le terrain, image par image : leur taille à l'écran, et le chemin que fait le sol d'une image à l'autre
      window.route = (D, p, de, a) => { const P = M.planChez(D, p), L = []; let avant = null; for (let f = Math.round(de * 30); f <= a * 30; f++) { const t = f / 30, c = M.cameraA(P, t), b = M.blocA(P, c, t, p.sol, p.vide), v = c.vue, u = [v.lon, v.lat].map((x) => x * Math.PI / 180), q = [Math.cos(u[1]) * Math.cos(u[0]), Math.cos(u[1]) * Math.sin(u[0]), Math.sin(u[1])], pas = avant ? Math.acos(Math.min(1, q[0] * avant[0] + q[1] * avant[1] + q[2] * avant[2])) * v.e : 0; avant = q; L.push({t, vol: c.vol, e: v.e, pas, taille: b ? (() => { const ou = projeter(v), k = enKm(b.lon, b.lat), h = (b.bas || 0) + b.haut / (b.ech || v.e), r = D.zone.rayon, [g, d] = [ou(...k(-r, 0), h), ou(...k(r, 0), h)]; return g && d ? Math.hypot(g[0] - d[0], g[1] - d[1]) / 2 : 0; })() : null}); } return L; };
      // la secousse : les quatre coins de l'écran restent-ils couverts ?
      window.decouvre = () => { let n = 0, vues = 0; for (const a of [0.35, 0.5, 0.7, 0.8, 0.9, 1, 1.3, 1.7]) for (let f = 0; f < 14; f++) { const s = secousse(f / 30, a); if (!s) continue; vues++; const m = new DOMMatrix(s).inverse(); for (const [x, y] of [[-540, -960], [540, -960], [-540, 960], [540, 960]]) { const q = m.transformPoint(new DOMPoint(x, y)); if (Math.abs(q.x) > 540.1 || Math.abs(q.y) > 960.1) n++; } } return [n, vues]; };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { servir: (u) => (/medias\/logos\/tour/.test(u) ? L[0] : /medias\/logos\/roue/.test(u) ? L[1] : null) });
    o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) dits.push(m.text()); }); o.p.on("pageerror", (e: any) => fautes.push(String(e)));
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 170000);
  afterAll(async () => { await o?.b?.close(); });

  it("la première image dit tout ; chaque lieu et son mot arrivent à leur moment ; le nombre affiché est celui de l'outil ; à la fin, la question", async () => {
    const p = { ...RP, donnees: ronde }; await film(p, 0); let L = await tout(); expect(L).toContain("LA ZONE INTERDITE"); expect(L).toContain("POSÉE SUR GRANDVILLE"); expect(L).not.toContain("GARE DU NORD");
    await film(p, 2.2); L = await tout(); expect(L).toContain("GARE DU NORD"); expect(L).not.toContain("ÉVACUÉE"); await film(p, 2.9); expect(await tout()).toContain("ÉVACUÉE");
    await film(p, 20.8); expect(await tout()).not.toMatch(/\d KM/); await film(p, 22.1); L = await tout(); expect(L).toContain("STADE"); expect(L).toContain("31 KM"); expect(Math.round(ronde.lieux.Stade.km)).toBe(31);
    await film(p, 23.2); expect(await tout()).toContain("SAUVÉ"); await film(p, 26.4); L = await tout(); expect(L).toContain("DEDANS ?"); expect(L).not.toContain("SAUVÉ");
    await film(p, 31.5); L = await tout(); expect(L).toContain("DANS LA ZONE INTERDITE ?"); expect(L).not.toContain("POSÉE SUR GRANDVILLE"); expect(fautes).toEqual([]);
  }, 240000);

  it("cinq lieux serrés, des noms longs, des panneaux, une photo : tout se lit, rien ne se cache ni ne sort de l'écran, et aucun halo", async () => {
    const vus = [] as string[]; for (const [p, T] of [[{ ...RP, donnees: ronde }, [0, 2.9, 4.6, 6.6, 7.4, 11.4, 12.5, 14.7, 15.9, 21.9, 24, 26.4, 28.2, 31.5]], [{ ...IP, donnees: ile }, [1.8, 6.2, 10.4, 13]]] as [any, number[]][]) for (const t of T) {
      await film(p, t); for (const x of await textes()) if (x.x2 - x.x > 4 && (x.x < 15 || x.x2 > 1065)) vus.push(`${t} s, bord : ${JSON.stringify(x)}`); for (const d of await defauts()) vus.push(`${t} s : ${JSON.stringify(d)}`); for (const h of await o.p.evaluate(lueurs)) vus.push(`${t} s, halo : ${h}`);
      const X = await textes(), dit = (p.phrases || []).find((q: any) => t > q.t && t < q.fin), M = dit ? [dit.texte].flat().map((x: string) => x.toUpperCase()) : [], bas = Math.max(0, ...X.filter((x) => M.some((m: string) => x.t.toUpperCase().includes(m))).map((x) => x.y2));   // le panneau lumineux ne mord sur aucun lieu
      if (dit && !bas) vus.push(`${t} s : la phrase manque`); for (const l of p.lieux) for (const x of X) if ((l.texte || l.nom).toUpperCase().includes(x.t.trim().toUpperCase()) && x.y < bas + 24) vus.push(`${t} s, sous le panneau lumineux : ${JSON.stringify(x)}`); }
    expect(vus.join("\n")).toBe(""); expect(fautes).toEqual([]); expect(dits.filter((x) => !/clap-textes/.test(x))).toEqual([]);
  }, 170000);

  it("sept lieux au même endroit : le plus ancien cède sa place, jamais deux panneaux l'un sur l'autre ; un lieu et sa distance arrivent toujours", async () => {
    const N = ["Le grand marché", "La vieille ville", "Le port de plaisance", "La cathédrale", "Le stade", "L'université", "Le tribunal"], v = ronde.ville, places = Object.fromEntries(N.map((n, i) => [n, { lat: v.lat + 0.03 + 0.008 * i, lon: v.lon + 0.07 - 0.006 * i, km: 6 + i, ou: "ville", dedans: true }]));
    const p = { ...RP, donnees: { ...ronde, lieux: { ...ronde.lieux, ...places } }, vols: [], explosion: undefined, vide: undefined, rayon: undefined, agrandie: undefined, photos: [], phrases: [{ texte: "Tout est dedans", t: 0, fin: 1.4 }], question: 20, fin: 23, lieux: N.map((n, i) => ({ nom: n, t: 1.6 + i * 2.4, etat: ["Évacué", 2.6 + i * 2.4], ...(i % 2 ? { mesure: 2.2 + i * 2.4 } : {}) })) };
    const serres = [] as string[]; let partis = 0;
    for (let i = 0; i < 7; i++) { const t = 3.4 + i * 2.4; await film(p, t); const X = (await textes()).filter((x) => x.x2 - x.x > 4 && x.y > 380 && x.y < 1390), dit = X.map((x) => x.t.toUpperCase()).join(" "); for (const m of N[i].toUpperCase().split(" ")) expect(dit, `${t} s : ${N[i]}`).toContain(m); if (i % 2) expect(dit).toContain(`${6 + i} KM`); if (i > 3 && !dit.includes("MARCHÉ")) partis++;
      for (let a = 0; a < X.length; a++) for (let b = a + 1; b < X.length; b++) { const l = Math.min(X[a].x2, X[b].x2) - Math.max(X[a].x, X[b].x), h = Math.min(X[a].y2, X[b].y2) - Math.max(X[a].y, X[b].y); if (l > 6 && h > 6 && !N.some((n) => [X[a], X[b]].every((x) => n.toUpperCase().includes(x.t.trim().toUpperCase())))) serres.push(`${t.toFixed(1)} s : ${X[a].t} / ${X[b].t}`); } }
    expect(serres.join("\n")).toBe(""); expect(partis).toBeGreaterThan(0); expect(fautes).toEqual([]);
    // une phrase dite dès le début est déjà là, allumée, sur la toute première image
    const zone = async (t: number) => { await film(p, t); const B = await photo(); let k = 0; for (let y = 440; y < 640; y += 2) for (let x = 140; x < 940; x += 2) { const i = (y * 1080 + x) * 3; if (B[i] > 200 && B[i + 1] > 120 && B[i + 2] < 120) k++; } return k; }, debut = await zone(0), apres = await zone(0.8);
    expect(debut).toBeGreaterThan(1500); expect(Math.abs(debut - apres) / apres).toBeLessThan(0.25);
  }, 120000);

  it("les falaises se voient du bon côté, que le contour tourne dans un sens ou dans l'autre ; une île garde son terrain, une évacuation montre la ville", async () => {
    const terreux = (B: Buffer) => { let k = 0; for (let y = 800; y < 1376; y += 2) for (let x = 100; x < 980; x += 2) { const i = (y * 1080 + x) * 3; if (B[i] > 120 && B[i] - B[i + 2] > 60 && B[i] - B[i + 1] > 25) k++; } return k; }, ecart = (A: Buffer, B: Buffer) => { let s = 0; for (let i = 0; i < A.length; i += 61) s += Math.abs(A[i] - B[i]); return s / (A.length / 61); };
    const vues = [] as Buffer[]; for (const j of [ile, ileInverse]) { await film({ ...IP, donnees: j }, 0.5); vues.push(await photo()); } expect(terreux(vues[0]), "les falaises de terre").toBeGreaterThan(4000); expect(ecart(vues[0], vues[1])).toBeLessThan(1.5);
    await film({ ...IP, donnees: ile, sol: "origine" }, 0.5); expect(ecart(vues[0], await photo()), "une île : son terrain, d'office").toBeLessThan(0.2);
    const z = { ...RP, donnees: ronde }; await film(z, 0.5); const a = await photo(); await film({ ...z, sol: "ville" }, 0.5); expect(ecart(a, await photo()), "une zone ronde : la ville, d'office").toBeLessThan(0.2); await film({ ...z, sol: "origine" }, 0.5); expect(ecart(a, await photo())).toBeGreaterThan(1.5);
  }, 240000);

  it("le vol : jamais si bas ni si vite que le sol se brouille, le terrain garde sa taille, même à l'autre bout du monde ou tout près", async () => {
    const trop = (L: any[], nom: string) => { const V = L.filter((x) => x.vol); expect(V.length, nom).toBeGreaterThan(60); for (const x of L) { expect(x.e, `${nom}, ${x.t} s : la Terre entière au plus loin`).toBeGreaterThanOrEqual(610); expect(x.pas, `${nom}, ${x.t.toFixed(2)} s : le sol défile`).toBeLessThan(330); if (x.taille !== null && x.vol) { expect(x.taille, `${nom}, ${x.t.toFixed(2)} s`).toBeLessThan(560); expect(x.taille, `${nom}, ${x.t.toFixed(2)} s`).toBeGreaterThan(150); } } };
    const petit = JSON.parse(JSON.stringify(ile)); petit.zone.rayon = 0.6; petit.zone.bords = petit.zone.bords.map((r: any) => r.map(([x, y]: any) => [x / 30, y / 30])); petit.lieux = {}; const pres = JSON.parse(JSON.stringify(ronde)); pres.zone.lat = 48.6; pres.zone.lon = 20.5;
    for (const [nom, d, p] of [["l'île", ile, { ...IP, sol: "origine" }], ["un cratère de 600 m", petit, { ...IP, lieux: [], sol: "origine" }], ["la zone", ronde, { ...RP, sol: "ville" }], ["une zone voisine", pres, { ...RP, sol: "ville" }]] as [string, any, any][]) trop(await J((a) => (window as any).route(a.d, a.p, 0, a.p.question), { d, p }), nom);
  }, 60000);

  it("la secousse de l'atterrissage ne découvre jamais le bord de l'image, à aucune force", async () => {
    const [n2, vues] = await J<number[]>(() => (window as any).decouvre()); expect(vues).toBeGreaterThan(80); expect(n2).toBe(0);
  });

  it("un lieu que la carte ne connaît pas est signalé, et la vidéo continue sans lui", async () => {
    dits.length = 0; await film({ ...IP, donnees: ile, lieux: [...IP.lieux, { nom: "Atlantide", t: 0.5 }] }, 2); expect(dits.join(" ")).toMatch(/clap-absents.*Atlantide/); expect(await tout()).toContain("PORT"); expect(await tout()).not.toContain("ATLANTIDE"); expect(fautes).toEqual([]);
  }, 60000);
});

describe("3.34 : la fiche de « Et si c'était chez toi ? » dit la commande et chaque réglage du moteur, sans l'ancien style", () => {
  it("Clap lit le titre que ces vidéos montrent dès la première image, et lui seul : un mot qui vient plus tard ne compte pas comme écrit au début", () => {
    const dit = (code: string) => { const d = fs.mkdtempSync(path.join(D, "fixe-")); fs.writeFileSync(path.join(d, "plans.tsx"), code); const r = spawnSync("python3", ["-c", "import pathlib, sys; sys.path.insert(0, sys.argv[1]); import debut_mesures as m; print(m.titre_fixe(pathlib.Path(sys.argv[2])))", path.join(KIT, "outils"), d], { encoding: "utf8" }); expect(r.stderr).toBe(""); return r.stdout.trim(); };
    for (const [s, titre] of [["cheztoi", "Tchernobyl posé sur Paris"], ["chaquepays", "LES BONBONS ET GÂTEAUX DE CHAQUE PAYS"], ["dossier", "LA BÊTE DU GÉVAUDAN"], ["lepourquoi", "Pourquoi tes doigts se fripent dans l’eau ?"], ["dessinvie", "Le voyage impossible"], ["quiz", ""]]) expect(dit(fs.readFileSync(path.join(KIT, `exemples/styles/${s}.tsx`), "utf8")), s).toBe(titre);
    expect(dit(`const A = 'x', LIGNES = [['LES GÂTEAUX', '#ffffff'], ['DE NOËL', '#ffe14d']];\n<VoyageSat etapes={E} titre={LIGNES} question={3} />; const B = 'Portugal';`)).toBe("LES GÂTEAUX DE NOËL");
    expect(dit(`<TitreSujetSat lignes={construire()} />`)).toContain("construire");   // un titre fabriqué par un calcul : on garde tout, on n'accuse jamais à tort
  });

  it("les réglages cités existent dans <ChezToi>, l'exemple suit la fiche, et plus aucun halo ni radar", () => {
    const f = lire("recettes/styles/cheztoi.md"), c = lire("moteur/src/formats/cheztoi.tsx"), sig = c.slice(c.indexOf("export const ChezToi"), c.indexOf("(props) =>", c.indexOf("export const ChezToi")));
    for (const m of ["titre", "vols", "lieux", "phrases", "photos", "repere", "rayon", "explosion", "vide", "agrandie", "barrieres", "sol", "depart", "question", "texte", "fin"]) { expect(f, m).toMatch(new RegExp("`" + m + "\\b")); expect(sig, m).toMatch(new RegExp(`\\b${m}\\??:`)); }
    expect(f.indexOf("outils/poser.py")).toBeLessThan(f.indexOf("## Écrire")); expect(f).toMatch(/pas de halo, de radar ni de lueur par habitude/); expect(f).not.toMatch(/CercleSat|PenteSat|HorizonSat|kmSat|radar tourne/); expect(f).toMatch(/moins de 10 ans/); expect(f).toMatch(/au moins deux sources/);
    const e = lire("exemples/styles/cheztoi.tsx"); expect(e).toContain("<ChezToi"); expect(e).toContain("outils/poser.py"); expect(e).not.toMatch(/Satellite|km:|lon:|lat:/);
  });
});
