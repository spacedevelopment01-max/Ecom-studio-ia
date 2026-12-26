import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : le présentateur en pâte à modeler, dans un vrai lieu, devant un vrai tableau (demande du 26 décembre : « une nette amélioration visuelle dans tout, pas
// juste un fond »). Tout est refait ici dans un vrai navigateur : on regarde les points de couleur, les places des textes et ce qui est repeint d'une image à l'autre.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-presentateur-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const MOTS = "Voici pourquoi les flamants naissent gris puis deviennent roses extraordinairement vite".split(" ").map((w, i) => ({ w, s: i * 0.4 + 0.2, e: i * 0.4 + 0.55 }));

describe.skipIf(!navigateur)("3.34 : le présentateur, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {DECORS_PATE} from './decors-pate'; import {dessinerPersonnage} from './personnage/dessin';
      import {PlanPresentateur, Ecrit, Emojis, Liste, GrosChiffre, Compare} from './formats/presentateur';
      const Vue = ({children, ...p}) => <PlanPresentateur {...p}>{children}</PlanPresentateur>;
      const DEDANS = {
        ecrit: <Ecrit lignes={['Ils naissent...', 'GRIS !']} debut={-9} y={390} taille={74} accent={1} />, trois: <Emojis liste={['🦐', '➜', '🪶']} debut={-9} />, deux: <Emojis liste={['🎲', '🎁']} debut={-9} />,
        liste: <Liste items={['🧪 du sel', '🔥 de la chaleur', 'et un peu de patience']} debut={-9} />, compare: <Compare gauche={{titre: 'Avant', texte: '2 francs', emoji: '🍞'}} droite={{titre: 'Maintenant', texte: '1 euro', emoji: '🥖'}} debut={-9} />,
        bas: <Ecrit lignes={['il est ce', 'qu’il mange tous les jours']} debut={-9} y={430} taille={76} accent={1} />, long: <Ecrit lignes={['les scientifiques ont enfin compris pourquoi', 'et ça change tout']} debut={-9} y={330} taille={78} accent={1} />, cinq: <Liste items={['un', 'deux', 'trois', 'quatre', 'cinq petites crevettes grises']} debut={-9} ecart={0} />,
        annee: <GrosChiffre valeur={1889} legende="la tour Eiffel ouvre" debut={-9} />, grand: <GrosChiffre valeur={12000} debut={-9} />, mesure: <GrosChiffre valeur={1500} apres=" km" debut={-9} />,
      };
      let r = null; const neuf = () => { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); };
      window.montrer = async (p, f = 30, suite = false) => { window.__f = f; if (!suite) neuf(); const {dedans, ...q} = p; flushSync(() => r.render(<Vue {...q}>{DEDANS[dedans]}</Vue>)); await new Promise((z) => setTimeout(z, 25)); };
      window.finesse = (k) => Object.defineProperty(window, 'devicePixelRatio', {value: k, configurable: true});
      const toiles = () => [...document.querySelectorAll('canvas')].filter((c) => c.style.display !== 'none');
      /** la scène (le lieu et le cadre du tableau) en petit : la part laissée à nu, et ses couleurs */
      window.scene = () => { const c = toiles()[0], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let nu = 0; const T = []; for (let i = 0; i < d.length; i += 4) { if (Math.abs(d[i] - 42) < 3 && Math.abs(d[i + 1] - 32) < 3 && Math.abs(d[i + 2] - 54) < 3) nu++; if (i % 4004 === 0) T.push(d[i], d[i + 1], d[i + 2]); } return {nu: nu / (d.length / 4), l: c.width, h: c.height, T}; };
      const boite = (e) => { const b = e.getBoundingClientRect(); return {x: b.left, y: b.top, x2: b.right, y2: b.bottom}; };
      /** chaque texte affiché, avec sa vraie place (celle de ses lettres, pas celle de sa boîte) */
      window.textes = () => { const T = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim() || n.parentElement.closest('style,defs')) continue; const g = document.createRange(); g.selectNodeContents(n); T.push({mot: n.textContent.trim(), px: parseFloat(getComputedStyle(n.parentElement).fontSize), ...boite(n.parentElement.closest('svg') ? n.parentElement : g)}); } return T; };
      window.regard = () => regarder(document.querySelector('[data-film]')).map((x) => JSON.stringify(x));
      window.personnage = () => { const c = toiles().slice(1).find((e) => boite(e).y2 - boite(e).y > 800), g = c.getContext('2d'), q = boite(c), bord = (x, y, l, h) => { const d = g.getImageData(x, y, l, h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++; return n; }; return {...q, gauche: bord(0, 0, 1, c.height), haut: bord(0, 0, c.width, 1), droite: bord(c.width - 1, 0, 1, c.height), bas: bord(0, c.height - 1, c.width, 1)}; };
      /** la part de chaque mot du tableau recouverte par le personnage */
      window.caches = () => { const c = toiles().slice(1).find((e) => boite(e).y2 - boite(e).y > 800), g = c.getContext('2d'), q = boite(c), k = c.width / (q.x2 - q.x), T = [...document.querySelectorAll('#r div')].find((e) => e.style.width === '600px' && e.style.height === '640px'), dans = new Set(); const w = document.createTreeWalker(T, NodeFilter.SHOW_TEXT); while (w.nextNode()) dans.add(w.currentNode.textContent.trim());
        return window.textes().filter((x) => dans.has(x.mot)).map((x) => { const X = Math.max(0, Math.round((x.x - q.x) * k)), Y = Math.max(0, Math.round((x.y - q.y) * k)), X2 = Math.min(c.width, Math.round((x.x2 - q.x) * k)), Y2 = Math.min(c.height, Math.round((x.y2 - q.y) * k)); if (X2 <= X || Y2 <= Y) return {mot: x.mot, cache: 0}; const d = g.getImageData(X, Y, X2 - X, Y2 - Y).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++; return {mot: x.mot, cache: n / ((x.x2 - x.x) * (x.y2 - x.y) * k * k)}; }); };
      /** combien de fois chaque toile est repeinte, image après image */
      window.repeintes = async (p, de, n) => { const N = new Map(), P = CanvasRenderingContext2D.prototype, f = P.clearRect, g = P.fillRect; let k = 0; const note = (c) => { if (c.isConnected) { const s = N.get(c) || new Set(); s.add(k); N.set(c, s); } }; P.clearRect = function (...a) { note(this.canvas); return f.apply(this, a); }; P.fillRect = function (...a) { note(this.canvas); return g.apply(this, a); };
        await window.montrer(p, de); const T = toiles(); N.clear(); for (k = 1; k <= n; k++) await window.montrer(p, de + k, true); P.clearRect = f; P.fillRect = g; return T.map((c) => (N.get(c) || new Set()).size); };
      window.bouches = async (p, n) => { const S = new Set(), Y = []; for (let f = 6; f < n; f++) { await window.montrer(p, f, f > 6); const s = document.querySelector('[data-gros-plan] ~ * svg, svg'); Y.push(1); const b = [...document.querySelectorAll('#r svg clipPath path')].map((e) => e.getAttribute('d')).join('|'); if (b) S.add(b); } return S.size; };
      window.deux = () => ['a', 'b'].map((id) => [...dessinerPersonnage({}, {bouche: 0.6, t: 1, id}).matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
      window.lieux = () => Object.keys(DECORS_PATE); window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`, { courante: { minutage: { mots: MOTS } } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); expect(fautes).toEqual([]); });
  const montrer = (p: Record<string, unknown>, f = 30, suite = false) => J(([a, b, c]) => (window as any).montrer(a, b, c), [p, f, suite]);

  it("il va partout : ses 8 pièces et les 38 lieux de la réserve remplissent l'écran, à gauche comme à droite ; un lieu inventé devient la salle de classe", async () => {
    await J(() => (window as any).finesse(0.125));
    const lieux = [...new Set([...(await J<string[]>(() => (window as any).lieux())), "classe", "labo", "cuisine", "studio", "salon", "magasin", "bureau", "exterieur"])]; expect(lieux.length).toBeGreaterThanOrEqual(39);
    const vues = new Map<string, number[]>();
    for (const [i, decor] of lieux.entries()) { await montrer({ decor, cote: i % 2 ? "gauche" : "droite" }); const s = await J(() => (window as any).scene()); expect(s.nu, `${decor} laisse voir le vide`).toBeLessThan(0.004); vues.set(decor, s.T); }
    const loin = (a: number[], b: number[]) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;
    await montrer({ decor: "classe", cote: "droite" }); const classe = (await J(() => (window as any).scene())).T; await montrer({ decor: "chez-tante-lucie", cote: "droite" }); expect(loin((await J(() => (window as any).scene())).T, classe)).toBeLessThan(1);
    await montrer({ decor: "plage", cote: "droite" }); expect(loin((await J(() => (window as any).scene())).T, classe)).toBeGreaterThan(20);
    await J(() => (window as any).finesse(1));
  }, 120000);

  it("titre, tableau, bulle : rien sous les onglets, le tableau sous le titre, la bulle jamais sous les boutons, des deux côtés", async () => {
    for (const cote of ["droite", "gauche"]) for (const titre of ["Pourquoi les flamants sont roses ?", "La vérité"]) {
      await montrer({ cote, titre, accent: "roses", titreTableau: "À LA NAISSANCE", dedans: "ecrit" }, 40);
      const T = await J<any[]>(() => (window as any).textes()), dit = titre.split(" ")[0].slice(0, 4), haut = T.filter((x) => x.y < 420 && /flamants|Pour|sont|roses|vérité|La/.test(x.mot)), tableau = T.find((x) => /NAISSANCE/.test(x.mot))!;
      expect(haut.length, `${cote} ${dit}`).toBeGreaterThan(0); expect(Math.min(...haut.map((x) => x.y))).toBeGreaterThanOrEqual(176); expect(tableau.y).toBeGreaterThan(Math.max(...haut.map((x) => x.y2)));
      const L = T.filter((x) => /^(Ils|GRIS)/.test(x.mot)); expect(L.length).toBe(2); for (const l of L) { expect(l.x).toBeGreaterThan(40); expect(l.x2).toBeLessThan(1040); expect(l.y2).toBeLessThan(1180); }
      expect(await J(() => (window as any).regard()), `${cote} · ${titre}`).toEqual([]);
    }
    for (const cote of ["droite", "gauche"]) for (const f of [12, 24, 60, 84, 108, 126, 140]) { await montrer({ cote }, f); expect(await J(() => (window as any).regard()), `${cote} à l'image ${f}`).toEqual([]); }
  }, 60000);

  it("ce qui va sur le tableau y tient : objets, liste, comparaison (deux titres de même taille), grand nombre ; une année s'écrit « 1889 »", async () => {
    const cadre = async (dedans: string) => { await montrer({ cote: "droite", dedans }); return J(() => { const c = [...document.querySelectorAll("#r div")].find((e: any) => e.style.width === "600px" && e.style.height === "640px")!.getBoundingClientRect(); return { x: c.left, y: c.top, x2: c.right, y2: c.bottom, D: [...(window as any).textes().filter((e: any) => e.x >= c.left - 60 && e.y < 1180), ...[...document.querySelectorAll("#r img")].map((e) => { const b = e.getBoundingClientRect(); return { mot: "", px: 0, x: b.left, y: b.top, x2: b.right, y2: b.bottom }; })] }; }); };
    for (const d of ["ecrit", "bas", "long", "trois", "deux", "liste", "cinq", "compare", "annee", "grand"]) { const c = await cadre(d); expect(c.D.length, d).toBeGreaterThan(0); for (const e of c.D) { expect(e.x, `${d} ${e.mot}`).toBeGreaterThan(c.x - 6); expect(e.x2, `${d} ${e.mot}`).toBeLessThan(c.x2 + 6); expect(e.y2, `${d} ${e.mot}`).toBeLessThan(c.y2); } }
    const C = (await cadre("compare")).D.filter((e: any) => /Avant|Maintenant/.test(e.mot)); expect(C.length).toBe(2); expect(C[0].px).toBe(C[1].px); expect(C[0].px).toBeGreaterThan(40);
    const mots = async (d: string) => (await cadre(d)).D.map((e: any) => (e.mot || "").replace(/\s/g, " ")).join(" / ");
    expect(await mots("annee")).toContain("1889"); expect(await mots("grand")).toContain("12 000"); expect(await mots("mesure")).toContain("1 500 km");
  }, 60000);

  it("sa tête ne cache jamais un mot du tableau : des deux côtés, avec ou sans titre, quoi que Clap y écrive", async () => {
    const V: string[] = []; let vus = 0;
    for (const cote of ["droite", "gauche"]) for (const titre of [undefined, "Pourquoi les flamants sont roses ?"]) for (const dedans of ["ecrit", "bas", "long", "liste", "cinq", "compare", "annee", "mesure"]) {
      await montrer({ cote, titre, titreTableau: "EN RÉSUMÉ", dedans }, 40); const L = await J<{ mot: string; cache: number }[]>(() => (window as any).caches()); vus += L.length; for (const x of L) if (x.cache > 0.03) V.push(`${cote} ${titre ? "avec titre " : ""}${dedans} : « ${x.mot} » caché à ${Math.round(x.cache * 100)} %`);
    }
    expect(vus).toBeGreaterThan(90); expect(V).toEqual([]);
  }, 90000);

  it("le montage reste léger : le lieu n'est pas repeint tant que la caméra glisse, la toile du personnage ne couvre que lui, et rien de lui n'est coupé", async () => {
    const [scene, lui] = await J<number[]>(() => (window as any).repeintes({ decor: "classe" }, 40, 12)); expect(scene).toBeGreaterThan(0); expect(scene).toBeLessThanOrEqual(4); expect(lui).toBeGreaterThan(8);
    for (const p of [{ cote: "droite", pose: "montre" }, { cote: "gauche", pose: "surprise" }, { cote: "droite", pose: "explique", cadrage: 1.4 }] as { cote: string; pose: string; cadrage?: number }[]) {
      await montrer(p, 50); const c = await J(() => (window as any).personnage()); if (!p.cadrage) expect(c.x2 - c.x).toBeLessThan(960);
      // un bord de la toile qui n'est pas un bord de l'écran ne coupe rien
      if (c.x > 0) expect(c.gauche).toBe(0); if (c.y > 0) expect(c.haut).toBe(0); if (c.x2 < 1080) expect(c.droite).toBe(0); if (c.y2 < 1920) expect(c.bas).toBe(0);
    }
    expect(await J(() => (window as any).bouches({ cote: "droite" }, 90))).toBeLessThanOrEqual(13);
  }, 60000);

  it("deux personnages sur une même page gardent chacun leur bouche : aucun nom en commun", async () => {
    const [a, b] = await J<string[][]>(() => (window as any).deux()); expect(a.length).toBeGreaterThan(0); expect(a.filter((x) => b.includes(x))).toEqual([]);
  });

  it("aucun halo : ni rond de lumière, ni lueur, ni fond flou derrière lui (une ombre au sol est sombre, une joue rose est petite)", async () => {
    for (const decor of ["studio", "jardin"]) { await montrer({ decor, titre: "La Terre", dedans: "deux" });
      expect(await J(() => { const clair = (c: string) => { const v = (c.match(/[\d.]+/g) || []).map(Number); return (v[3] ?? 1) > 0.05 && (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255 > 0.3; };
        return [...document.querySelectorAll("#r *")].flatMap((e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(), T: string[] = [];
          if (/radial-gradient/.test(s.backgroundImage) && (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).some(clair)) T.push("rond de lumière"); if (/blur\((?:[2-9]\d|\d{3})/.test(s.filter)) T.push("flou");
          const u = /url\("?#([^")]+)/.exec(s.fill || ""), g = u && document.getElementById(u[1]); if (g && g.localName === "radialGradient" && Math.max(b.width, b.height) > 260) T.push(`dégradé rond de ${Math.round(b.width)}`); return T; }); }), decor).toEqual([]); }
  });

  it("la fiche du style donne à Clap les lieux de la réserve, et rien qui n'existe pas", async () => {
    const R = fs.readFileSync(path.join(KIT, "recettes/styles/presentateur.md"), "utf8"), lieux = await J<string[]>(() => (window as any).lieux());
    const cites = [...R.matchAll(/decor="([a-z_]+)"/g)].map((m) => m[1]); expect(cites.length).toBeGreaterThan(0); for (const c of cites) expect([...lieux, "exterieur"]).toContain(c);
    for (const l of lieux) expect(R, l).toContain(l);
  });
});
