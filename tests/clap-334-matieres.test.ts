import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : chaque chaîne a sa matière (pâte à modeler, papier, vinyle). Elle est tirée avec l'identité de la chaîne ; celle que le client choisit sur la page
// passe avant ; une chaîne d'avant garde la pâte. Le bois, la feutrine et la laine ont été retirés (« Bois feutrine laine, je ne veux pas », 27 décembre 2026).
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "clap-matieres-")); afterAll(() => fs.rmSync(T, { recursive: true, force: true }));
const NOMS = ["pate", "papier", "vinyle", "plat"], RELIEFS = NOMS.slice(0, 3), RETIREES = ["feutrine", "laine", "bois"];
const py = (code: string) => JSON.parse(execFileSync("python3", ["-c", `import sys, json\nsys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\nimport identite\nfrom pathlib import Path\nidentite.COMPTES = Path(${JSON.stringify(T)})\n${code}`], { encoding: "utf8" }));
const chaine = (nom: string, etat: any, identite?: any) => { const d = path.join(T, nom); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "etat.json"), JSON.stringify(etat)); if (identite) fs.writeFileSync(path.join(d, "identite.json"), JSON.stringify(identite)); return d; };

describe("3.34 : la matière de la chaîne", () => {
  it("chaque chaîne neuve en reçoit une que les autres chaînes de l'ordinateur n'ont pas, qui va avec son humeur ; le reste de son identité ne change pas", () => {
    const vues: string[] = []; for (const [n, c] of [["une", ["animaux"]], ["deux", ["cuisine"]], ["trois", ["nature"]], ["quatre", ["histoire"]], ["cinq", ["voyage"]]] as const) { chaine(n, { categories: c }); vues.push(py(`print(json.dumps(identite.pour_dossier(Path(${JSON.stringify(path.join(T, n))})).get('matiere')))`)); }
    expect(new Set(vues.slice(0, 3)).size, vues.join()).toBe(3); for (const v of vues) expect(RELIEFS).toContain(v);
    for (const [h, permises] of Object.entries(py("print(json.dumps(identite.MATIERES_HUMEUR))") as Record<string, string[]>)) { expect(["sombre", "vive", "chaude"]).toContain(h); for (const m of permises) expect(RELIEFS, "la 2D n'est jamais tirée au sort").toContain(m); }
    // le même compte, relu : la même matière ; et le tirage des couleurs et des polices est celui d'avant (la matière est tirée en dernier)
    expect(py(`print(json.dumps(identite.pour_dossier(Path(${JSON.stringify(path.join(T, "deux"))})).get('matiere')))`)).toBe(vues[1]);
  });

  it("une chaîne d'avant garde la pâte, et une chaîne neuve à côté d'elle prend autre chose ; le choix du client passe avant tout, un choix inconnu ne compte pas", () => {
    const vieille = { version: 1, humeur: "vive", palette: "x", police: "inter", titre: { fichier: "a", graisse: "9", nom: "Inter" }, fonds: [["#111", "#222", "#333"]], accent: "#fc0", sur_accent: "#000", etiquette: "carre", motif: "aucun", coins: 14, sous_titres: { dit: "#fc0", police: "titre" } };
    const d = chaine("ancienne", { categories: ["humour"] }, vieille), lue = (x: string) => py(`print(json.dumps(identite.pour_dossier(Path(${JSON.stringify(x)}))))`);
    expect(lue(d)).toEqual(vieille);
    chaine("ancienne", { categories: ["humour"], matiere: "papier" }); expect(lue(d)).toEqual({ ...vieille, matiere: "papier" }); expect(JSON.parse(fs.readFileSync(path.join(d, "identite.json"), "utf8")), "son identité n'est pas réécrite").toEqual(vieille);
    chaine("ancienne", { categories: ["humour"], matiere: "or massif" }); expect(lue(d)).toEqual(vieille);
    const seule = fs.mkdtempSync(path.join(T, "seule-")); fs.mkdirSync(path.join(seule, "a")); fs.writeFileSync(path.join(seule, "a", "identite.json"), JSON.stringify(vieille));
    const L = py(`identite.COMPTES = Path(${JSON.stringify(seule)})\nprint(json.dumps([identite.tirer('chaine-' + str(i), categories=['humour'])['matiere'] for i in range(30)]))`); expect(L).not.toContain("pate"); expect(new Set(L).size).toBeGreaterThan(1);
  });

  it("une chaîne qui avait une matière retirée passe à la pâte à modeler, sans erreur, et son fichier n'est pas touché", () => {
    const base = { version: 1, humeur: "vive", palette: "x" }, lue = (x: string) => py(`print(json.dumps(identite.pour_dossier(Path(${JSON.stringify(x)}))))`), s = lire("app/serveur.mjs"), i = s.indexOf("const connue = (m) =>"), bout = s.slice(i, s.indexOf("|| 'pate';", i) + 10);
    const page = (etat: any, identite: any) => { const e = { ...etat }; new Function("OPTIONS_PERSO", "json", "path", "dossier", "c", "e", bout)(JSON.parse(lire("moteur/src/personnage/options.json")), () => identite, path, () => "", "c", e); return e.matiere; };
    for (const m of RETIREES) {
      const d = chaine("retiree-" + m, { categories: ["humour"] }, { ...base, matiere: m }); expect(lue(d)).toEqual({ ...base, matiere: "pate" }); expect(JSON.parse(fs.readFileSync(path.join(d, "identite.json"), "utf8")).matiere).toBe(m);
      chaine("retiree-" + m, { categories: ["humour"], matiere: m }); expect(lue(d).matiere).toBe("pate"); chaine("retiree-" + m, { categories: ["humour"], matiere: "vinyle" }); expect(lue(d).matiere).toBe("vinyle");
      expect([page({ matiere: m }, null), page({}, { matiere: m }), page({ matiere: m }, { matiere: "papier" }), page({}, { matiere: "vinyle" }), page({ matiere: "papier" }, { matiere: m }), page({}, null)]).toEqual(["pate", "pate", "papier", "vinyle", "papier", "pate"]);
    }
    for (const f of ["app/page.html", "moteur/src/argile.js", "moteur/src/argile.d.ts", "moteur/src/identite.ts", "moteur/src/personnage/options.json", "outils/identite.py", "recettes/styles/dessin.md", "recettes/styles/miniserie.md", "recettes/styles/presentateur.md", "CLAUDE.md"]) expect(lire(f), f).not.toMatch(/feutrine|\blaine\b/i);
    for (const m of RETIREES) expect(fs.existsSync(path.join(KIT, "app/images/matieres", m + ".jpg"))).toBe(false);
  });

  it("le serveur garde le choix fait sur la page, et refuse une matière qui n'existe pas", async () => {
    const s = lire("app/serveur.mjs"), i = s.indexOf("async 'POST /api/preference'(req, res) {"), bloc = s.slice(i, s.indexOf("\n\t},", i) + 3), etat: any = {};
    const route = new Function("corpsJson", "envoyer", "modifier", "compteDe", "OPTIONS_PERSO", `return {${bloc}}['POST /api/preference'];`)(async (r: any) => r, (r: any, code: number) => { r.code = code; }, (_: string, f: (e: any) => void) => f(etat), () => "c", JSON.parse(lire("moteur/src/personnage/options.json")));
    const jouer = async (valeur: unknown, cle = "matiere") => { const r: any = {}; await route({ compte: "c", cle, valeur }, r); return r.code; };
    expect(await jouer("papier")).toBe(200); expect(etat.matiere).toBe("papier"); for (const x of [...RETIREES, "or", null, true, "", { a: 1 }]) expect(await jouer(x)).toBe(400); expect(etat.matiere).toBe("papier"); expect(await jouer(true, "sms_voix")).toBe(200); expect(etat.sms_voix).toBe(true);
  });

  it("une seule liste de matières partout : le moteur, le tirage, la page, le présentateur, la fiche du style", async () => {
    const A = await import(path.join(KIT, "moteur/src/argile.js")); expect(Object.keys(A.MATIERES)).toEqual(NOMS); expect(py("print(json.dumps(identite.MATIERES))")).toEqual(NOMS); expect(JSON.parse(lire("moteur/src/personnage/options.json")).matiere.map((x: any) => x[0])).toEqual(NOMS);
    expect(lire("moteur/src/identite.ts")).toContain("export type Matiere = " + NOMS.map((x) => `'${x}'`).join(" | ") + ";"); expect(lire("recettes/styles/dessin.md")).toContain("(" + NOMS.join(", ") + ")"); for (const m of NOMS) expect(fs.existsSync(path.join(KIT, "app/images/matieres", m + ".jpg"))).toBe(true);
  });
});

const CODE = `
import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {chargerPolices} from './Film';
import {EnMatiere, Argile} from './pate';
import {Plan} from './scene';
import {TitreHaut} from './gestes';
import {PlanPresentateur, Ecrit} from './formats/presentateur';
const Boule = ({m}) => <Argile viewBox="0 0 400 400" largeur={400} hauteur={400} matiere={m}><circle cx={200} cy={200} r={150} fill="#3f8fd0" /></Argile>;
const scenes = {
  chaine: () => <Boule />, dans: () => <EnMatiere m="papier"><Boule /></EnMatiere>, dit: () => <EnMatiere m="papier"><Boule m="vinyle" /></EnMatiere>, vide: () => <EnMatiere m="papier"><EnMatiere><Boule /></EnMatiere></EnMatiere>, pate: () => <Boule m="pate" />, papier: () => <Boule m="papier" />, vinyle: () => <Boule m="vinyle" />, retiree: () => <Boule m="laine" />,
};
for (const m of ${JSON.stringify(NOMS)}) { scenes['pres-' + m] = () => <PlanPresentateur decor="classe" personnage={{matiere: m}} titreTableau="LE GOÛTER"><Ecrit lignes={['Tout est doux']} debut={-3} /></PlanPresentateur>; scenes['plan-' + m] = () => <><Plan debut={0} fin={3} fond="#7ec8f0" matiere={m}>{() => <rect x={-900} y={1200} width={3000} height={1200} fill="#5aa04a" />}</Plan><TitreHaut texte="Un titre *clair*" /></>; }
let r = null; window.montrer = async (n, f = 60) => { window.__f = f; if (r) r.unmount(); document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); const S = scenes[n]; flushSync(() => r.render(<S />)); await new Promise((z) => setTimeout(z, 40)); };
window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
`;
describe.skipIf(!navigateur)("3.34 : la matière dans l'image, dans un vrai navigateur", () => {
  const fautes: string[] = []; let m: any = null; beforeAll(async () => { m = await ouvrirMoteur(T, CODE, { courante: { minutage: { mots: [] } } }); m.p.on("pageerror", (e: any) => fautes.push(String(e))); await m.p.evaluate(() => (window as any).pret()); }, 120000); afterAll(async () => { await m?.b.close(); expect(fautes).toEqual([]); });
  /** l'empreinte de chaque toile d'une scène (peinte deux fois : à la première, quelques points du bord d'une forme neuve diffèrent d'un cheveu) */
  const image = async (n: string) => { for (const _ of [1, 2]) await m.p.evaluate((x: string) => (window as any).montrer(x), n); return m.p.evaluate(() => [...document.querySelectorAll("canvas")].filter((c) => c.width > 100).map((c) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let h = 0, grain = 0, q = 0; for (let i = 4; i < d.length; i += 4) { if (d[i + 3] > 250 && d[i - 1] > 250) { grain += Math.abs(d[i] - d[i - 4]); q++; } h = (h * 31 + d[i]) >>> 0; } return { h, grain: grain / Math.max(1, q) }; })); };
  it("la matière donnée au dessin, sinon celle d'autour, sinon celle de la chaîne", async () => {
    const [chaine, dans, dit, vide, pate, papier, vinyle] = [await image("chaine"), await image("dans"), await image("dit"), await image("vide"), await image("pate"), await image("papier"), await image("vinyle")];
    expect(chaine).toEqual(pate); expect(dans).toEqual(papier); expect(dit).toEqual(vinyle); expect(vide).toEqual(papier); expect(new Set([pate, papier, vinyle].map((x) => x[0].h)).size).toBe(3); expect(await image("retiree"), "une matière retirée se dessine en pâte").toEqual(pate);
  }, 60000);
  it("le lieu, le tableau et le présentateur sont faits de la même matière, et chaque matière donne une image différente", async () => {
    const vus = new Map<string, number>(); for (const x of NOMS) { const L = await image("pres-" + x); expect(L.length).toBeGreaterThan(1); for (const c of L.slice(0, 2)) { expect(vus.has(String(c.h)), x).toBe(false); vus.set(String(c.h), 1); } }
    const P = new Set<number>(); for (const x of NOMS) P.add((await image("plan-" + x))[0].h); expect(P.size).toBe(NOMS.length);
  }, 90000);
});
