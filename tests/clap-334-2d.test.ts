import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

// 28 décembre 2026 : « On doit aussi laisser le choix au client si il souhaite du 2D ». Un seul réglage (la matière « plat ») met à plat les dessins, les objets, les titres et
// les décors, dans les styles dessinés de bout en bout ; un style fait de vraies photos, de vraies cartes ou de vrais lieux garde ses images, sans mélange.
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), OBJETS = path.join(KIT, "moteur/public/objets"), lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "clap-2d-")); afterAll(() => fs.rmSync(T, { recursive: true, force: true }));
const py = (code: string) => JSON.parse(execFileSync("python3", ["-c", `import sys, json\nsys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\nimport identite\nfrom pathlib import Path\n${code}`], { encoding: "utf8" }));

describe("la 2D : le réglage", () => {
  it("la vidéo d'une chaîne en 2D est à plat dans un style dessiné, en relief ailleurs ; une chaîne en relief n'est jamais touchée", () => {
    const d = path.join(T, "comptes", "a"), src = path.join(T, "src"); fs.mkdirSync(path.join(d, "videos"), { recursive: true }); fs.mkdirSync(path.join(src, "courante"), { recursive: true });
    const rendre = (matiere: string, style: string) => { fs.writeFileSync(path.join(d, "etat.json"), JSON.stringify({ categories: ["humour"], matiere, videos: { v: { style } } })); return py(`identite.vers_moteur(Path(${JSON.stringify(d)}), Path(${JSON.stringify(src)}), identite.univers_video(Path(${JSON.stringify(path.join(d, "videos", "v"))}))['style'])\nprint(json.dumps(json.loads((Path(${JSON.stringify(src)}) / 'courante' / 'identite.json').read_text(encoding='utf-8'))['matiere']))`); };
    for (const s of ["dessin", "quiz", "lepourquoi", "objets", "chiffres", "presentateur"]) expect(rendre("plat", s), s).toBe("plat");
    for (const s of ["etsi", "peur", "astuce", "carte", "sms", "cheztoi", "decryptage", "course", "decoupe", "reel"]) expect(rendre("plat", s), s).toBe("pate");
    for (const s of ["dessin", "carte"]) expect(rendre("papier", s), s).toBe("papier");
    expect(JSON.parse(fs.readFileSync(path.join(d, "etat.json"), "utf8")).matiere, "son choix n'est pas réécrit").toBe("papier");
  });
  it("la page et le montage parlent des mêmes styles, et ces styles existent", () => {
    const page = lire("app/page.html"), liste = (n: string) => eval(page.match(new RegExp(`const ${n} = (\\[[^\\]]*\\])`))![1]) as string[], P = py("print(json.dumps(identite.STYLES_PLATS))") as string[];
    expect([...liste("STYLES_MODELES"), ...liste("STYLES_2D"), "presentateur"].sort()).toEqual([...P].sort()); for (const s of P) expect(fs.existsSync(path.join(KIT, "recettes/styles", s + ".md")), s).toBe(true);
  });
  it("chaque objet a son dessin à plat, sauf ceux que la liste écarte ; chaque pièce de la maison aussi, à la même place que celle en relief", async () => {
    const { EMOS, SANS_PLAT } = await import(path.join(KIT, "moteur/src/emo-liste.ts")), manque = [...EMOS].filter((e: string) => fs.existsSync(path.join(OBJETS, "plat", e + ".svg")) === SANS_PLAT.has(e)); expect(manque).toEqual([]);
    let n = 0; for (const f of fs.readdirSync(path.join(OBJETS, "plat")).filter((x) => x.endsWith(".svg"))) { const s = fs.readFileSync(path.join(OBJETS, "plat", f), "utf8"); n++; expect(s, f).toMatch(/^<svg [^>]*viewBox="/); expect(s, f).not.toMatch(/<script|<image|href="http|onload/); } expect(n).toBeGreaterThan(1400);
    const { PIECES } = await import(path.join(KIT, "moteur/src/pieces.ts")), noms = lire("moteur/src/formats/objets.tsx").match(/DECORS_OBJET: DecorObjet\[\] = \[([^\]]+)\]/)![1].match(/'(\w+)'/g)!.map((x) => x.slice(1, -1)).filter((x) => !["studio", "douche"].includes(x)); expect(noms.length).toBeGreaterThan(13);
    const L = JSON.parse(execFileSync("python3", ["-c", `import json, sys\nfrom PIL import Image\nprint(json.dumps([Image.open(f).size for f in sys.argv[1:]]))`, ...noms.flatMap((x) => [`piece-${x}`, `table-${x}`]).map((x) => path.join(OBJETS, "plat", x + ".webp"))], { encoding: "utf8" }));
    noms.forEach((x, i) => { expect(L[2 * i], x).toEqual([1160, 2062]); expect(L[2 * i + 1], x).toEqual([PIECES[`table-${x}`].l, PIECES[`table-${x}`].h]); });
    expect(fs.readFileSync(path.join(OBJETS, "LICENCES.txt"), "utf8")).toMatch(/Fluent Emoji.*plat/i);
  }, 60000);
});

const IDENTITE = { version: 1, humeur: "vive", palette: "x", police: "lilita", titre: { fichier: "Lilita.woff2", graisse: "400", nom: "Lilita" }, fonds: [["#2a1a5e", "#3b2a7a", "#4c3a96"]], accent: "#ffd23f", sur_accent: "#0b1020", etiquette: "carre", motif: "aucun", coins: 14, sous_titres: { dit: "#ffd23f", police: "titre" } };
const CODE = `
import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {chargerPolices} from './Film';
import {EnMatiere, Argile} from './pate'; import {Plan} from './scene'; import {Emo, OmbreSol, Piece, Relief} from './relief'; import {DecorObjets, DECORS_OBJET} from './formats/objets'; import {PlanPresentateur, Ecrit} from './formats/presentateur';
const Boule = ({m}) => <Argile viewBox="0 0 400 400" largeur={400} hauteur={400} matiere={m}><circle cx={200} cy={200} r={150} fill="#3f8fd0" /></Argile>;
const scenes = {
  boule: () => <Boule />, bulle: () => <Boule m="papier" />, demande: () => <EnMatiere m="papier"><Boule /></EnMatiere>, plan: () => <Plan debut={0} fin={3} fond="#7ec8f0" matiere="papier">{() => <circle cx={540} cy={960} r={200} fill="#3f8fd0" />}</Plan>, planNu: () => <Plan debut={0} fin={3} fond="#7ec8f0">{() => <circle cx={540} cy={960} r={200} fill="#3f8fd0" />}</Plan>,
  mot: () => <div style={{position: 'absolute', left: 60, top: 200}}><Relief texte="HIBOU" taille={200} couleur="#ffd23f" ep={24} ombre={30} /></div>, panneau: () => <div style={{position: 'absolute', left: 100, top: 100}}><Piece nom="panneau" l={600} h={300} teintes={['#e8423f', '#ffffff', '#223344']} /></div>,
  emo: () => <Emo e="🦊" taille={300} pose />, ombre: () => <div style={{position: 'absolute', left: 300, top: 300}}><OmbreSol l={300} /></div>, presentateur: () => <PlanPresentateur decor="classe" personnage={{matiere: 'vinyle'}} titreTableau="LE GOÛTER"><Ecrit lignes={['Tout est doux']} debut={-3} /></PlanPresentateur>,
};
for (const d of DECORS_OBJET) scenes['lieu-' + d] = () => <DecorObjets decor={d} t={1} />;
window.lieux = DECORS_OBJET;
let r = null; window.montrer = async (n, f = 60) => { window.__f = f; if (r) r.unmount(); document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); const S = scenes[n]; flushSync(() => r.render(<S />)); await new Promise((o) => setTimeout(o, 350)); };
window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
/** la part de l'image tenue par ses quatre teintes les plus présentes : proche de 1 = des aplats ; et la part à moitié transparente (un bord flou) */
window.aplats = (i = 0) => { const c = [...document.querySelectorAll('canvas')].filter((x) => x.width > 100)[i], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, M = new Map(); let n = 0, doux = 0; for (let k = 0; k < d.length; k += 4) { if (!d[k + 3]) continue; n++; if (d[k + 3] < 250 && d[k + 3] !== 66) doux++; const q = (d[k] >> 3 << 10) | (d[k + 1] >> 3 << 5) | (d[k + 2] >> 3); M.set(q, (M.get(q) || 0) + 1); } return {part: [...M.values()].sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0) / n, doux: doux / n, n}; };
`;
describe.skipIf(!navigateur)("la 2D, dans un vrai navigateur", () => {
  const O: Record<string, any> = {}, demandes: Record<string, string[]> = { plat: [], pate: [] }, fautes: string[] = [];
  beforeAll(async () => { for (const m of ["plat", "pate"]) { const d = path.join(T, "moteur-" + m); fs.mkdirSync(d); O[m] = await ouvrirMoteur(d, CODE, { courante: { minutage: { mots: [] }, identite: { ...IDENTITE, matiere: m } }, servir: (u) => { demandes[m].push(u); return null; } }); O[m].p.on("pageerror", (e: any) => fautes.push(m + " " + e)); await O[m].p.evaluate(() => (window as any).pret()); } }, 180000);
  afterAll(async () => { for (const x of Object.values(O)) await x.b.close(); expect(fautes).toEqual([]); });
  const montrer = (m: string, n: string) => O[m].p.evaluate((x: string) => (window as any).montrer(x), n), aplats = async (m: string, n: string, i = 0) => { await montrer(m, n); return O[m].p.evaluate((k: number) => (window as any).aplats(k), i); };
  it("une forme, un mot, une pièce de jeu : quelques teintes franches à plat, du volume en pâte", async () => {
    for (const n of ["boule", "mot", "panneau"]) { const a = await aplats("plat", n), b = await aplats("pate", n); expect(a.part, n + " à plat").toBeGreaterThan(0.9); expect(b.part, n + " en relief").toBeLessThan(a.part - 0.08); expect(a.doux, n + " : aucune ombre floue").toBeLessThan(0.04); }
  }, 60000);
  it("dans une vidéo en 2D, une bulle « en papier » est à plat aussi ; la vidéo que le client demande en papier est en papier", async () => {
    expect((await aplats("plat", "bulle")).part).toBeGreaterThan(0.9); expect((await aplats("plat", "demande")).part).toBeLessThan(0.9); const nu = await aplats("plat", "planNu"), plan = await aplats("plat", "plan"); expect(nu.part).toBeGreaterThan(0.99); expect(plan.part, "le grain du papier").toBeLessThan(0.97);
  }, 60000);
  it("les objets et les pièces de la maison viennent de leurs dessins à plat, l'ombre au sol a un bord net ; le présentateur suit, même gardé en vinyle", async () => {
    for (const m of ["plat", "pate"]) { demandes[m].length = 0; await montrer(m, "emo"); expect(demandes[m].filter((u) => /1f98a/.test(u)), m).toEqual([m === "plat" ? "objets/plat/1f98a.svg" : "objets/emo/1f98a.webp"]); await montrer(m, "ombre"); expect(await O[m].p.evaluate(() => /radial-gradient/.test(document.getElementById("r")!.innerHTML)), m).toBe(m === "pate"); }
    for (const d of (await O.plat.p.evaluate(() => (window as any).lieux)) as string[]) { demandes.plat.length = 0; const a = await aplats("plat", "lieu-" + d); expect(a.n, d + " couvre l'image").toBe(1080 * 1920); if (d !== "studio") expect(demandes.plat.filter((u) => /(piece|table)-/.test(u)).every((u) => u.startsWith("objets/plat/")), d).toBe(true); }
    expect((await aplats("plat", "presentateur")).part).toBeGreaterThan((await aplats("pate", "presentateur")).part + 0.1);
  }, 120000);
});
