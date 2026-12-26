import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Amélioration ne veux pas dire juste mettre des halo lumineux en arrière plan […] je veux une nette amélioration Visuel dans tout
// pas juste un fond ». Les lieux en vraie 3D, la mer calculée, les vrais astres, et les deux styles qui s'en servent (« Peur », « Et si… ? ») :
// joués ici dans un vrai navigateur, jamais cherchés dans le code.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-lieux-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const R = createRequire(path.join(process.cwd(), "package.json")), sharp = navigateur && R("sharp");
const IDENTITE = { palette: "essai", police: "inter", titre: { fichier: "", graisse: "900", nom: "Inter" }, fonds: [["#102a4c", "#1d4f8a", "#0a1830"]], accent: "#ff7a59", sur_accent: "#1b0d08", etiquette: "pilule", motif: "points", coins: 30, sous_titres: { dit: "#ff7a59", police: "lilita" } };

describe.skipIf(!navigateur)("3.34 : les lieux, la mer et les astres, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {chargerPolicesA} from './formats/trait'; import {LIEUX} from './lieux-liste'; import {Lieu, MerSVG, Astre, PlanPeur, MerPeur, VaguePeur, PlanEtsi, Terre} from './formats'; import {peindreAstre} from './astres';
      const svg = (e) => <svg viewBox="0 0 1080 1920" width={1080} height={1920}>{e}</svg>;
      const X = {
        mer: () => svg(<MerSVG t={window.__f / 30} y={900} h={1000} couleurs={{eau: '#12305c', ciel: '#3e63a4', haut: '#8fb2ec', air: '#38568c', brillant: '#ffffff'}} lune={[780, 500]} agitee={0.6} brille={1} />),
        lieu: () => svg(<Lieu nom="phare" x={540} y={1500} />), inconnu: () => svg(<Lieu nom="nulle-part" x={540} y={1500} />), herbe: () => svg(<Lieu nom="sol-herbe" x={540} y={1000} s={0.9} />), sable: () => svg(<Lieu nom="recif" x={540} y={1000} />), neige: () => svg(<Lieu nom="sol-neige" x={540} y={1050} />),
        peur: () => <PlanPeur ciel="orage" date="La nuit du 15 au 16 décembre 1900" titre="Trois gardiens" italique="disparus du phare" mention="D’après les récits de l’époque"><MerPeur y={1240} /></PlanPeur>,
        court: () => <PlanPeur ciel="brume" date="1900" titre="Le phare" mention="Légende" />,
        vague: () => <PlanPeur ciel="orage"><VaguePeur y={1260} debut={0} duree={2.4} x={540} /></PlanPeur>,
        etsi: () => <PlanEtsi fond="jour" question="Et si la Lune disparaissait ?" accent="disparaissait" temps="Cette nuit" tempsDebut={0} constat={{texte: 'Des marées environ', fort: '2 fois plus faibles', debut: 0}} />,
        astres: () => svg(<><Terre x={540} y={900} r={[[0, 200], [2, 300]]} vitesse={0} /><foreignObject x={200} y={300} width={300} height={300}><Astre nom="lune" r={90} x={100} y={100} /></foreignObject></>),
      };
      let r = null;
      window.montrer = async (nom, t) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>'; r = createRoot(document.getElementById('r')); const E = X[nom];
        const voir = () => flushSync(() => r.render(<Sequence from={0}><E /></Sequence>)); voir(); for (let i = 0; i < 40; i++) { await new Promise((q) => setTimeout(q, 25)); if (i === 12 || i === 30) voir(); } };
      window.dire = (mots) => { const m = [...document.querySelectorAll('[data-film] *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.textContent.trim() === mots)[0]; if (!m) return null; const L = [...m.childNodes].filter((n) => n.nodeType === 3).flatMap((n) => { const q = document.createRange(); q.selectNodeContents(n); return [...q.getClientRects()]; }), b = m.getBoundingClientRect(); return {haut: Math.min(...L.map((l) => l.top)), bas: Math.max(...L.map((l) => l.bottom)), gauche: b.left, droite: b.right, lignes: new Set(L.map((l) => Math.round(l.top / 12))).size, taille: parseFloat(getComputedStyle(m).fontSize)}; };
      window.lieux = () => LIEUX; window.fautesTexte = () => regarder(document.querySelector('[data-film]')); window.pret = async () => { await chargerPolices(); await chargerPolicesA(); await document.fonts.ready; };
      window.peindre = async (n) => { const c = document.createElement('canvas'); c.width = c.height = 2 * n.r + 2; for (let i = 0; i < 80 && !peindreAstre(c, n); i++) await new Promise((q) => setTimeout(q, 25)); const g = c.getContext('2d'), a = (x, y) => [...g.getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data]; return {clair: a(0.3, 0.3), sombre: a(0.86, 0.86), coin: a(0.02, 0.02)}; };`,
    { courante: { config: { style: "etsi" }, identite: IDENTITE } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); expect(fautes).toEqual([]); });
  const montrer = (nom: string, t: number) => o.p.evaluate(([n, s]: any) => (window as any).montrer(n, s), [nom, t]);
  const photo = async (nom: string, t: number, zone = { x: 0, y: 0, width: 1080, height: 1920 }) => { await montrer(nom, t); const { data, info } = await sharp(await o.p.screenshot({ clip: zone })).resize({ width: 270 }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, l: info.width, h: info.height }; };
  const ecart = (a: any, b: any) => { let s = 0; for (let i = 0; i < a.data.length; i++) s += Math.abs(a.data[i] - b.data[i]); return s / a.data.length; };

  it("chaque lieu a son image, et chaque image de lieu a sa place", async () => {
    const L = await o.p.evaluate(() => (window as any).lieux()), noms = Object.keys(L), S = path.join(MOTEUR, "public/objets"), la = fs.readdirSync(S).filter((f) => /^lieu-.*\.webp$/.test(f)).map((f) => f.slice(5, -5));
    expect(noms.length).toBeGreaterThan(50); expect(la.sort()).toEqual(noms.sort());
    for (const n of noms) { const i = await sharp(path.join(S, `lieu-${n}.webp`)).metadata(), f = L[n]; expect(f.l > 0 && f.h > 0, n).toBe(true); expect(Math.abs(i.width / i.height - f.l / f.h) / (f.l / f.h), n).toBeLessThan(0.06); }
  });
  it("un lieu se voit, sa place est tenue, et un nom inconnu ne casse pas le montage", async () => {
    const a = await photo("lieu", 0), v = await photo("inconnu", 0); expect(ecart(a, v)).toBeGreaterThan(4);
    let bas = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.l; x++) if (Math.abs(a.data[(y * a.l + x) * 3] - v.data[(y * a.l + x) * 3]) > 12) bas = y;
    expect(bas * 4).toBeGreaterThan(1430); expect(bas * 4).toBeLessThan(1640);
  });
  it("un sol descend toujours jusqu'au bas de l'écran, même posé haut ou réduit", async () => {
    for (const nom of ["herbe", "sable", "neige"]) { const a = await photo(nom, 0, { x: 0, y: 1500, width: 1080, height: 420 }); let vide = 0; for (let i = 0; i < a.data.length; i += 3) if (a.data[i] === 0x11 && a.data[i + 1] === 0x22 && a.data[i + 2] === 0x33) vide++; expect(vide, nom).toBeLessThan(20); }
  });
  it("la mer bouge sans saut, brille sous la lune et ne laisse aucun trou", async () => {
    const zone = { x: 0, y: 910, width: 1080, height: 1000 }, a = await photo("mer", 1, zone), b = await photo("mer", 1 + 1 / 30, zone), c = await photo("mer", 2.4, zone);
    expect(ecart(a, b)).toBeGreaterThan(0.2); expect(ecart(a, b)).toBeLessThan(9); expect(ecart(a, c)).toBeGreaterThan(ecart(a, b));
    const lum = (x0: number, x1: number, y0: number, y1: number) => { let s = 0, n = 0; for (let y = Math.round(y0 * a.h); y < y1 * a.h; y++) for (let x = Math.round(x0 * a.l); x < x1 * a.l; x++) { s += a.data[(y * a.l + x) * 3] + a.data[(y * a.l + x) * 3 + 1]; n++; } return s / n; };
    expect(lum(0.62, 0.82, 0.02, 0.4)).toBeGreaterThan(1.15 * lum(0.02, 0.22, 0.02, 0.4));   // le reflet est sous la lune (x = 780), pas à gauche
    let fond = 0; for (let i = 0; i < a.data.length; i += 3) if (a.data[i] === 0x11 && a.data[i + 1] === 0x22 && a.data[i + 2] === 0x33) fond++; expect(fond).toBeLessThan(40);
  });
  it("les astres : le côté du soleil est clair, l'autre dans l'ombre, et rien ne dépasse de la boule", async () => {
    await montrer("astres", 0);   // les cartes des astres se chargent avec le plan qui les montre
    for (const nom of ["terre", "lune"]) { const p = await o.p.evaluate((n: any) => (window as any).peindre(n), { nom, r: 200, lumiere: [-0.55, -0.55, 0.6], penche: 0, tour: 0 }); expect(p.clair[3], nom).toBeGreaterThan(250); expect(p.clair[0] + p.clair[1] + p.clair[2], nom).toBeGreaterThan(2 * (p.sombre[0] + p.sombre[1] + p.sombre[2])); expect(p.coin[3], nom).toBe(0); }
  }, 30000);
  it("la grande vague monte puis retombe sans jamais sauter d'une image à l'autre", async () => {
    const haut = async (t: number) => { const a = await photo("vague", t, { x: 270, y: 300, width: 540, height: 1000 }), v: number[] = []; for (let x = 20; x < a.l - 20; x += 12) { let y = 2; const L = (k: number) => a.data[(k * a.l + x) * 3 + 1]; while (y < a.h - 6 && L(y + 4) - L(y) < 26) y++; v.push(y); } v.sort((p, q) => p - q); return 300 + v[v.length >> 1] * 2; };
    const H = [await haut(0.5), await haut(1.0), await haut(1.4)]; expect(H[1]).toBeLessThan(H[0]); for (const t of [0.7, 1.1, 1.5]) { const [a, b] = [await haut(t), await haut(t + 1 / 30)]; expect(Math.abs(a - b), `à ${t} s`).toBeLessThan(90); }
  }, 60000);
  it("peur : la date et la mention tiennent sur une ligne, se lisent sur un téléphone, et rien ne se touche", async () => {
    for (const [nom, date, mention, titre] of [["peur", "La nuit du 15 au 16 décembre 1900", "D’après les récits de l’époque", "disparus"], ["court", "1900", "Légende", ""]]) {
      await montrer(nom, 3); const d = await o.p.evaluate((m: string) => (window as any).dire(m), date), m = await o.p.evaluate((m: string) => (window as any).dire(m), mention);
      for (const [q, x] of [["date", d], ["mention", m]] as any) { expect(x, `${nom} : ${q}`).toBeTruthy(); expect(x.lignes, `${nom} : ${q}`).toBe(1); expect(x.taille, `${nom} : ${q}`).toBeGreaterThanOrEqual(30); expect(x.gauche, `${nom} : ${q}`).toBeGreaterThanOrEqual(24); expect(x.droite, `${nom} : ${q}`).toBeLessThanOrEqual(1056); }
      expect(d.haut).toBeGreaterThanOrEqual(180); expect(m.haut).toBeGreaterThan(d.bas + 40); void titre;
      expect(await o.p.evaluate(() => (window as any).fautesTexte()), nom).toEqual([]);
    }
  }, 30000);
  it("et si : la question est sous les onglets, l'étiquette du temps prend la couleur de la chaîne, et tout se lit sur un ciel clair", async () => {
    await montrer("etsi", 1.5); const e = await o.p.evaluate(() => (window as any).dire("Cette nuit")); expect(e.lignes).toBe(1); expect(e.taille).toBeGreaterThanOrEqual(30);
    const { data } = await sharp(await o.p.screenshot({ clip: { x: e.droite - 27, y: (e.haut + e.bas) / 2 - 4, width: 12, height: 8 } })).resize({ width: 1, height: 1 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(data[0], "rouge").toBeGreaterThan(200); expect(data[1], "vert").toBeGreaterThan(85); expect(data[1], "vert").toBeLessThan(165); expect(data[2], "bleu").toBeLessThan(130);   // le corail de la chaîne (#ff7a59), pas le jaune de Clap
    expect(await o.p.evaluate(() => (window as any).fautesTexte())).toEqual([]);
  }, 30000);
  it("aucun halo : ni lueur, ni rayon derrière les choses dans les deux styles et leurs exemples", () => {
    for (const f of ["moteur/src/formats/peur.tsx", "moteur/src/formats/etsi.tsx", "exemples/styles/peur.tsx", "exemples/styles/etsi.tsx"]) { const s = fs.readFileSync(path.join(KIT, f), "utf8"); expect(s, f).not.toMatch(/<(Rayons|Reflet|Eclat|FondVivant|Lueur|Particules)\b/); expect(s, f).not.toMatch(/(box|text)Shadow: [`'"]0 0 [0-9$]/); }
  });
});
