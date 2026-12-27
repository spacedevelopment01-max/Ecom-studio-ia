import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Le dossier d'enquête » sur un vrai tableau (liège, feutrine, planches) : papiers punaisés, fil rouge, feutre, loupe, tampon, carte en papier découpé
// (demandes du 26 décembre : « une nette amélioration visuelle dans tout, pas juste un fond » ; « est-ce que Clap sera capable de le faire tout seul ? »).
// Tout est rejoué dans un vrai navigateur et regardé sur la photo de l'écran : ce que la fiche promet à Clap doit marcher quand il s'en sert seul.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-dossier-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/dossier.md"), "utf8");
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");

describe.skipIf(!navigateur)("3.34 : le tableau d'enquête, dans un vrai navigateur", () => {
  let o: any; const dits: string[] = [], fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  /** monte un film à l'instant t ; `regle` = ce que l'essai lui demande. Rend l'image vue, en points (rouge, vert, bleu) */
  const voir = async (film: string, t: number, regle: any = {}) => { await J((a) => (window as any).voir(a.film, a.t, a.regle), { film, t, regle }); return sharp(await o.p.screenshot({ type: "jpeg", quality: 95 })).removeAlpha().raw().toBuffer() as Promise<Buffer>; };
  /** combien de points de cette zone répondent à la question */
  const compter = (B: Buffer, [x, y, l, h]: number[], q: (r: number, v: number, b: number) => boolean) => { let n = 0; for (let j = y; j < y + h; j += 2) for (let i = x; i < x + l; i += 2) { const k = (j * 1080 + i) * 3; if (q(B[k], B[k + 1], B[k + 2])) n++; } return n; };
  const change = (A: Buffer, B: Buffer, [x, y, l, h] = [0, 0, 1080, 1920]) => { let n = 0; for (let j = y; j < y + h; j += 2) for (let i = x; i < x + l; i += 2) { const k = (j * 1080 + i) * 3; if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 60) n++; } return n; };
  const rouge = (r: number, v: number, b: number) => r > 150 && v < 75 && b < 70;
  beforeAll(async () => {
    const photo = await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#5b7f9a" } }).jpeg().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {AbsoluteFill, useCurrentFrame} from 'remotion';
      import {chargerPolices} from './Film'; import * as A from './formats/dossier'; import {PLANS} from ${JSON.stringify(path.join(KIT, "exemples/styles/dossier"))};
      let n = 0; const P = CanvasRenderingContext2D.prototype; for (const m of ['drawImage', 'fill', 'stroke', 'fillText', 'fillRect']) { const f = P[m]; P[m] = function (...a) { if (this.canvas.isConnected) n++; return f.apply(this, a); }; }
      const R = {}, el = (q, i) => (typeof q === 'string' ? q : React.createElement(A[q[0]], {...q[1], key: i}, ...q.slice(2).map(el)));
      // un film écrit comme Clap l'écrirait : des places, des pièces, un geste
      const Essai = () => { const t = useCurrentFrame() / 30, geo = A.usePretDossier(R.carte); if (!geo) return null; const piece = ([nom, p], i) => el([nom, {t, ...(nom === 'CarteDossier' ? {geo} : {}), ...p}], i);
        return <AbsoluteFill>{R.vues ? <A.TableauDossier t={t} tableau={R.tableau} vues={R.vues.map((v) => (v.contenu ? {...v, contenu: <>{v.contenu.map(piece)}</>} : v))} /> : <><A.BureauDossier t={0} tableau={R.tableau} />{(R.pieces || []).map(piece)}</>}</AbsoluteFill>; };
      const FILMS = {exemple: PLANS[0][2], essai: Essai}; let r = null, quoi = '';
      const attendre = async () => { for (let i = 0; i < 500; i++) { await new Promise((z) => setTimeout(z, 6)); if (window.__attend() <= 0) return; } };
      const poser = async () => { const X = FILMS[quoi]; flushSync(() => r.render(<X key={quoi + JSON.stringify(R)} />)); await attendre(); };
      window.voir = async (film, t, regle) => { if (quoi !== film) { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#f0f"></div>'; r = createRoot(document.getElementById('r')); quoi = film; }
        for (const k of Object.keys(R)) delete R[k]; Object.assign(R, regle); window.__f = Math.round(t * 30); for (let i = 0; i < 3; i++) await poser(); };
      window.suivante = async () => { n = 0; window.__f++; await poser(); return n; };
      window.textes = () => [...document.querySelectorAll('#r [data-modele]')].map((e) => { const q = e.getBoundingClientRect(); return {t: e.textContent, x: q.left, y: q.top, x2: q.right, y2: q.bottom}; });
      window.noms = () => ({sortis: Object.keys(A), objets: A.OBJETS_DOS, tableaux: A.TABLEAUX_DOS, fin: PLANS[PLANS.length - 1][1]}); window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { servir: (u) => (/^courante\/.*\.(jpe?g|png|webp)$/.test(u) ? photo : null) });
    o.p.on("console", (m: any) => { if (/\[clap-absents\]/.test(m.text())) dits.push(m.text()); }); o.p.on("pageerror", (e: any) => fautes.push(String(e)));
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  it("rien ne s'efface : quand la caméra recule, tout ce qu'on a vu est encore là, dans le cadre du tableau", async () => {
    const fin = (await J(() => (window as any).noms())).fin, attendus = ["ÉTÉ 1764", "Gravure de 1764", "CE QUE DISENT LES TÉMOINS :", "Plus grand qu'un loup", "ENVOYÉS PAR", "SEPTEMBRE 1765", "LOZÈRE", "VERSAILLES"], vus = new Set<string>();
    for (const t of [2.5, 9, 14, 17.5, 22, 26, 31]) { await voir("exemple", t); for (const x of await J(() => (window as any).textes())) for (const a of attendus) if (x.t.replace(/\s+/g, " ").includes(a)) vus.add(a); }
    expect([...vus].sort()).toEqual([...attendus].sort());
    await voir("exemple", fin - 5.4); const T: any[] = await J(() => (window as any).textes());
    for (const a of attendus) { const x = T.find((q) => q.t.replace(/\s+/g, " ").includes(a)); expect(x, `« ${a} » a disparu`).toBeTruthy(); expect(x.x, a).toBeGreaterThan(55); expect(x.x2, a).toBeLessThan(1025); expect(x.y, a).toBeGreaterThan(255); expect(x.y2, a).toBeLessThan(1560); }
  }, 60000);

  it("aucune bande vide ni unie : du liège, du bois ou le bureau partout, près du bord comme au milieu", async () => {
    for (const [t, de] of [[8.2, 0], [17.2, 0], [26.5, 0], [31.2, 0], [45, 270]] as const) {
      const B = await voir("exemple", t), unies: number[] = [];
      for (let y = de + 4; y < 1916; y += 8) { const L: number[] = []; for (let x = 4; x < 1076; x += 6) { const k = (y * 1080 + x) * 3; L.push(B[k] + B[k + 1] + B[k + 2]); } const m = L.reduce((a, b) => a + b) / L.length; if (Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / L.length) < 1.5) unies.push(y); }
      expect(unies, `à ${t} s`).toEqual([]);
    }
  }, 60000);

  it("une image où rien ne bouge n'est jamais repeinte : le montage reste rapide", async () => {
    let calmes = 0, n = 0; for (const t of [2.9, 8.8, 9, 12.4, 14.2, 25.6, 31.6, 36.4, 47.6, 51]) { await voir("exemple", t); n++; if ((await J(() => (window as any).suivante())) === 0) calmes++; }
    expect(calmes, `sur ${n} instants`).toBeGreaterThanOrEqual(6);
  }, 60000);

  it("la carte du monde : un pays se demande par son nom français, avec ou sans accents, ou par ses deux lettres ; un nom inventé ne casse rien et Clap l'apprend", async () => {
    const vue = { lon: -2.4, lat: 53.4, s: 3300 }, carte = (code: any) => ({ carte: "monde", vues: [{ a: 0, contenu: [["CarteDossier", { vue, code, feuille: true, cy: 760 }]] }] }), Z = [250, 300, 600, 800];
    dits.length = 0; const nom = compter(await voir("essai", 1, carte("Royaume-Uni")), Z, rouge); expect(nom, "le Royaume-Uni en rouge").toBeGreaterThan(9000);
    for (const c of ["royaume uni", "GB", ["Royaume-Uni"]]) expect(compter(await voir("essai", 1, carte(c)), Z, rouge), String(c)).toBe(nom);
    expect(compter(await voir("essai", 1, carte("Irlande")), Z, rouge)).toBeLessThan(nom * 0.7); expect(dits).toEqual([]);
    expect(compter(await voir("essai", 1, carte("Rohan")), Z, rouge), "aucun pays au hasard").toBeLessThan(40); expect(dits.join(" ")).toContain("Rohan"); expect(fautes).toEqual([]);
  }, 60000);

  it("en France, le département porte son numéro ; la feuille de carte remplit l'écran jusqu'au bureau", async () => {
    const B = await voir("essai", 1, { vues: [{ a: 0, contenu: [["CarteDossier", { vue: { lon: 3.5, lat: 44.5, s: 17000 }, code: "48", feuille: true }]] }] });
    expect(compter(B, [300, 600, 480, 480], rouge)).toBeGreaterThan(9000); expect(compter(B, [0, 0, 1080, 1920], (r, v, b) => r > 240 && v < 20 && b > 240), "aucun trou").toBe(0);
  }, 60000);

  it("les objets d'enquête et les trois tableaux se voient, et un nom inventé ne casse rien", async () => {
    const { objets, tableaux } = await J(() => (window as any).noms()); expect(objets).toEqual(["cles", "enveloppe", "ruban", "loupe"]); expect(tableaux).toEqual(["liege", "feutre", "planches"]);
    const nus: Buffer[] = []; for (const t of tableaux) nus.push(await voir("essai", 2, { tableau: t })); expect(change(nus[0], nus[1])).toBeGreaterThan(200000); expect(change(nus[1], nus[2])).toBeGreaterThan(200000);
    for (const nom of objets) expect(change(nus[0], await voir("essai", 2, { tableau: "liege", pieces: [["ObjetDossier", { a: 0, nom, x: 540, y: 800, e: 1.4 }]] })), nom).toBeGreaterThan(1500);
    dits.length = 0; expect(change(nus[0], await voir("essai", 2, { tableau: "liege", pieces: [["ObjetDossier", { a: 0, nom: "revolver", x: 540, y: 800 }]] }))).toBeGreaterThan(1000); expect(dits.join(" ")).toContain("revolver");
  }, 60000);

  it("une pièce arrive au moment demandé, reste, et tombe à sa fin", async () => {
    const p = (a: number, fin: number) => ({ tableau: "liege", pieces: [["TapeDossier", { a, fin, texte: "Empaillé, exposé à la cour", y: 700 }], ["EtiquetteDossier", { a, fin, texte: "ÉTÉ 1764", x: 262, y: 356 }], ["CoupureDossier", { a, fin, journal: "LE MATIN", date: "3 mai 1907", titre: "Ils ont disparu", y: 900 }]] }), nu = await voir("essai", 1, { tableau: "liege" });
    expect(change(nu, await voir("essai", 1, p(1.6, 4))), "pas encore là").toBeLessThan(30); const la = await voir("essai", 3.4, p(1.6, 4)); expect(change(nu, la)).toBeGreaterThan(40000);
    expect((await J(() => (window as any).textes())).map((x: any) => x.t.replace(/\s+/g, " ").trim()).join(" | ")).toMatch(/Empaillé.*ÉTÉ 1764.*Ils ont disparu/); expect(change(nu, await voir("essai", 5.4, p(1.6, 4))), "tombée").toBeLessThan(30);
  }, 60000);

  it("la fiche ne cite que ce qui existe", async () => {
    const { sortis } = await J(() => (window as any).noms()), cites = [...new Set([...FICHE.matchAll(/<?\b([A-Z][A-Za-z]*Dossier)\b/g)].map((m) => m[1]))].filter((x) => x !== "Dossier");
    expect(cites.length).toBeGreaterThan(14); expect(cites.filter((x) => !sortis.includes(x))).toEqual([]);
    for (const x of ["liege", "feutre", "planches", "cles", "enveloppe", "ruban", "loupe", "usePretDossier('monde')", "tout: true", "retour: 0", "vise: ["]) expect(FICHE).toContain(x);
    expect(FICHE).not.toMatch(/bureau sombre|halo|lueur/i);
  });
});
