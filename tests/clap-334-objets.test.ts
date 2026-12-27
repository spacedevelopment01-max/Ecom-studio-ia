import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « Les objets qui parlent » en vrai volume, avec un visage, des bras et des mains, dans de vraies pièces (demande du 26 décembre : « une nette
// amélioration visuelle dans tout, pas juste un fond »). Tout est rejoué dans un vrai navigateur et mesuré sur la photo de l'écran.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-objets-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const RECETTE = fs.readFileSync(path.join(KIT, "recettes/styles/objets.md"), "utf8");
const MOTS = "Tout le monde dit que je brûle ton pain".split(" ").map((w, i) => ({ w, s: +(1.2 + i * 0.24).toFixed(2), e: +(1.42 + i * 0.24).toFixed(2) }));

describe.skipIf(!navigateur)("3.34 : les objets qui parlent, dans un vrai navigateur", () => {
  let o: any;
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  /** pose un objet seul (sur un fond vert uni) ou un plan entier, et rend la photo de l'écran, au tiers */
  const photo = async (p: any, f = 30, plan = false) => { await J(({ p, f, plan }) => (window as any).montrer(p, f, plan), { p, f, plan }); const b = await o.p.screenshot({ type: "png" }); return J((b64: string) => (window as any).photo(b64), b.toString("base64")); };
  /** ce qui n'est pas le fond vert : sa place, en points de l'écran */
  const place = async (p: any, f = 30): Promise<{ x: number; y: number; x2: number; y2: number }> => { await photo(p, f); return J(() => (window as any).place()); };
  /** la même image, l'objet caché : il ne reste que la pièce */
  const sans = async () => { await J(() => (window as any).vider()); const b = await o.p.screenshot({ type: "png" }); return J((b64: string) => (window as any).photo(b64), b.toString("base64")); };
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {chargerPolices} from './Film'; import {PlanObjet, ObjetVivant, DecorObjets, OBJETS, DECORS_OBJET, ficheObjet} from './formats/objets'; import {VISAGES} from './visages-objets'; import {EMOS} from './emo-liste';
      let r = null; const neuf = () => { if (r) { try { r.unmount(); } catch (e) {} } document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#00ff00"></div>'; r = createRoot(document.getElementById('r')); };
      const attendre = async () => { for (let i = 0; i < 100; i++) { await new Promise((z) => setTimeout(z, 30)); if (!window.__attend()) return; } };   // comme le vrai montage : l'image se prend quand tout est arrivé
      window.montrer = async (p, f, plan, suite) => { window.__f = f; if (!suite) neuf(); const E = p.piece ? DecorObjets : plan ? PlanObjet : ObjetVivant, q = p.piece ? {decor: p.piece, t: f / 30} : p; for (let i = 0; i < (suite ? 1 : 3); i++) { flushSync(() => r.render(<E {...q} />)); await attendre(); const F = performance.now(); while (window.__attente && window.__attente() && performance.now() - F < 4000) await attendre(); } };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; }; let vue = null;
      window.photo = async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0, 360, 640); vue = g.getImageData(0, 0, 360, 640).data; return true; };
      const vert = (d, i) => d[i + 1] > d[i] + 60 && d[i + 1] > d[i + 2] + 60 && d[i + 1] > 150;
      window.place = () => { let x = 999, y = 999, x2 = -1, y2 = -1; for (let j = 0; j < 640; j++) for (let i = 0; i < 360; i++) if (!vert(vue, (j * 360 + i) * 4)) { x = Math.min(x, i); x2 = Math.max(x2, i); y = Math.min(y, j); y2 = Math.max(y2, j); } return {x: x * 3, y: y * 3, x2: x2 * 3 + 3, y2: y2 * 3 + 3}; };
      window.garder = () => { window.__g = vue; }; window.zone = ([x, y, l, h]) => { const T = [0, 0, 0]; let n = 0; for (let j = y / 3 | 0; j < (y + h) / 3; j++) for (let i = x / 3 | 0; i < (x + l) / 3; i++, n++) for (let c = 0; c < 3; c++) T[c] += vue[(j * 360 + i) * 4 + c]; return T.map((v) => v / n); };
      /** les points qui ont changé depuis la photo gardée, dans un rectangle (ou partout) */
      window.changes = (R) => { const [x, y, l, h] = R || [0, 0, 1080, 1920]; let n = 0, haut = 9999, bas = -1, g = 9999, d = -1; for (let j = Math.max(0, y / 3 | 0); j < Math.min(640, (y + h) / 3); j++) for (let i = Math.max(0, x / 3 | 0); i < Math.min(360, (x + l) / 3); i++) { const k = (j * 360 + i) * 4; if (Math.abs(vue[k] - window.__g[k]) + Math.abs(vue[k + 1] - window.__g[k + 1]) + Math.abs(vue[k + 2] - window.__g[k + 2]) > 60) { n++; haut = Math.min(haut, j); bas = Math.max(bas, j); g = Math.min(g, i); d = Math.max(d, i); } } return {n, haut: haut * 3, bas: bas * 3 + 3, g: g * 3, d: d * 3 + 3}; };
      /** ce qui a changé loin de l'objet (sa silhouette, prise sur le fond vert, élargie de 'marge' points), au-dessus de la table */
      window.silhouette = () => { window.__s = new Uint8Array(360 * 640); for (let i = 0; i < 360 * 640; i++) window.__s[i] = vert(vue, i * 4) ? 0 : 1; };
      window.autour = (marge) => { const m = Math.round(marge / 3), S = window.__s; let n = 0, pire = 0; for (let j = 20; j < 400; j++) for (let i = 4; i < 356; i++) { let pres = false; for (let b = -m; b <= m && !pres; b += 2) for (let a = -m; a <= m && !pres; a += 2) if (a * a + b * b <= m * m && S[Math.max(0, Math.min(639, j + b)) * 360 + Math.max(0, Math.min(359, i + a))]) pres = true; if (pres) continue; n++; const k = (j * 360 + i) * 4; pire = Math.max(pire, Math.abs(vue[k] - window.__g[k]) + Math.abs(vue[k + 1] - window.__g[k + 1]) + Math.abs(vue[k + 2] - window.__g[k + 2])); } return {n, pire}; };
      window.fiches = () => Object.fromEntries(Object.keys(OBJETS).map((n) => { const f = ficheObjet(n); return [n, {h: f.hauteur, l: f.largeur, v: f.visage}]; }));
      window.emojis = () => Object.keys(VISAGES).map((c) => { const e = String.fromCodePoint(...c.split('-').map((x) => parseInt(x, 16))); try { const f = ficheObjet(e); return {c, e, h: f.hauteur, l: f.largeur, v: f.visage, la: EMOS.has(c)}; } catch (x) { return {c, e, faute: String(x.message)}; } });
      window.refus = (x) => { try { ficheObjet(x); return ''; } catch (e) { return e.message; } };
      window.refusPiece = async (d) => { let m = ''; const h = (e) => { m = m || (e.error || e.reason || {}).message || e.message; e.preventDefault(); }; window.addEventListener('error', h); neuf(); try { flushSync(() => r.render(<DecorObjets decor={d} />)); } catch (e) { m = e.message; } await attendre(); window.removeEventListener('error', h); neuf(); return m; };
      window.listes = () => ({objets: Object.keys(OBJETS), pieces: DECORS_OBJET});
      /** le même plan sans l'objet : il ne reste que la pièce */
      window.vider = () => { document.querySelector('#r canvas[data-decor]').parentElement.querySelectorAll('canvas:not([data-decor]), img, div').forEach((e) => { if (!e.querySelector('canvas[data-decor]')) e.style.visibility = 'hidden'; }); };
      window.filtres = () => [...document.querySelectorAll('#r *')].filter((e) => { const s = getComputedStyle(e); return s.filter !== 'none' || s.mixBlendMode !== 'normal' || (/radial-gradient|conic-gradient/.test(s.backgroundImage) && [...s.backgroundImage.matchAll(/rgba?\\((\\d+), (\\d+), (\\d+)/g)].some((m) => Math.max(+m[1], +m[2], +m[3]) > 60)); }).length;   // une ombre sombre sous ses pieds, oui ; un rond clair, jamais
      window.repeintes = async (p, plan, de, n) => { await window.montrer(p, de, plan); const P = CanvasRenderingContext2D.prototype, S = new Map(), V = {}; let k = 0; const C = document.querySelector('#r canvas[data-decor]'); for (const q of ['drawImage', 'fill', 'fillRect', 'putImageData']) { V[q] = P[q]; P[q] = function (...a) { if (this.canvas === C) S.set(k, 1); return V[q].apply(this, a); }; } for (k = 1; k <= n; k++) await window.montrer(p, plan ? de + k : de, plan, true); for (const q of Object.keys(V)) P[q] = V[q]; return S.size; };`, { courante: { minutage: { mots: MOTS } } });
    await o.p.setViewportSize({ width: 1080, height: 1920 }); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  it("les 20 objets de l'atelier : les pieds sur la table, entiers dans l'image avec leurs bras, au milieu comme mis de côté", async () => {
    const F = await J(() => (window as any).fiches()), noms = Object.keys(F); expect(noms.length).toBe(20);
    for (const [i, n] of noms.entries()) {
      const m = await place({ objet: n, ombre: false, parle: false, geste: "aucun" }); expect(m.y2, `${n} : les pieds sur la table (de 1252 à 1400)`).toBeGreaterThan(1312); expect(m.y2, `${n} : pas au-delà du bord`).toBeLessThan(1405); expect(m.y, `${n} : pas trop haut`).toBeGreaterThan(470); expect(m.y2 - m.y, `${n} : assez grand`).toBeGreaterThan(300);
      const c = i % 2 ? 300 : 780; await photo({ objet: n, decor: "salon", x: c, taille: 0.85, geste: i % 3 ? "ouvre" : "montre_haut", sousTitres: false }, 30, true); await J(() => (window as any).garder()); await sans();
      const p = await J(() => (window as any).changes()); expect(p.n, n).toBeGreaterThan(4000); expect(p.g, `${n} à x = ${c}`).toBeGreaterThan(3); expect(p.d, `${n} à x = ${c}`).toBeLessThan(1077);
    }
  }, 120000);
  it("ses mains ne passent jamais devant ses yeux ni sa bouche, même sur un objet étroit, et jamais à travers la table", async () => {
    const F = await J(() => (window as any).fiches());
    for (const [objet, geste] of [["parapluie", "montre_haut"], ["parapluie", "leve"], ["brosse_a_dents", "leve"], ["seche_cheveux", "montre_haut"], ["chaussette", "leve"], ["telecommande", "hanches"], ["robinet", "repos"], ["fer_a_repasser", "repos"], ["ampoule", "joues"]] as const) {
      const v = F[objet].v, base = { objet, parle: false, ombre: false, humeur: "neutre", regard: 0 }; await photo({ ...base, geste: "aucun" }); await J(() => (window as any).garder()); await photo({ ...base, geste });
      const w = 78 * v.taille, vu = await J((R: number[]) => (window as any).changes(R), [540 + v.x - w, 1330 + v.y - 46 * v.taille, 2 * w, 118 * v.taille]), tout = await J(() => (window as any).changes());
      expect(tout.n, `${objet} · ${geste} : il a des bras`).toBeGreaterThan(400); expect(vu.n, `${objet} · ${geste} : le visage reste dégagé`).toBeLessThan(40); expect(tout.bas, `${objet} · ${geste} : les mains sur la table, jamais plus bas que son bord`).toBeLessThan(1408);
    }
  }, 60000);
  it("il parle : sa bouche s'ouvre quand la voix parle, se ferme quand elle se tait, et tout son corps vit", async () => {
    const v = (await J(() => (window as any).fiches())).grille_pain.v, R = [540 + v.x - 70, 1330 + v.y + 40, 140, 100], base = { objet: "grille_pain", geste: "aucun", ombre: false, regard: 0 };
    const bouge = async (a: number, b: number) => { await photo(base, a); await J(() => (window as any).garder()); await photo(base, b); return (await J((r: number[]) => (window as any).changes(r), R)).n; };
    let parle = 0; for (const [a, b] of [[36, 42], [46, 53], [60, 66]]) parle = Math.max(parle, await bouge(a, b)); const silence = await bouge(6, 12); expect(parle, "pendant la voix").toBeGreaterThan(90); expect(silence, "avant la voix").toBeLessThan(parle / 3);
  }, 30000);
  it("il fait son geste : les tartines sautent plus haut que leur place puis se posent, le parapluie se ferme, l'ampoule s'allume, l'eau coule", async () => {
    const haut = async (action: any, f: number) => (await place({ objet: "grille_pain", action, geste: "aucun", parle: false, ombre: false }, f)).y, saut = [[0, 0], [0.5, 1]];
    const dedans = await haut(saut, 9), envol = Math.min(await haut(saut, 21), await haut(saut, 24)), pose = await haut(saut, 60); expect(dedans - pose, "les tartines sont sorties").toBeGreaterThan(40); expect(pose - envol, "elles sont montées plus haut, puis retombées").toBeGreaterThan(20);
    const large = async (p: any) => { const q = await place({ objet: "parapluie", geste: "aucun", parle: false, ombre: false, ...p }); return q.x2 - q.x; }; const ouvert = await large({}); expect(await large({ action: 1 }), "fermé").toBeLessThan(ouvert * 0.5); expect(await large({ variante: "ferme" })).toBeLessThan(ouvert * 0.5);
    const verre = async (action: number) => { await photo({ objet: "ampoule", action, geste: "aucun", parle: false, ombre: false }); return J((r: number[]) => (window as any).zone(r), [480, 560, 120, 60]); }, eteinte = await verre(0), allumee = await verre(1); expect(allumee[0] - allumee[2], "allumée : elle devient jaune").toBeGreaterThan(eteinte[0] - eteinte[2] + 40);
    await photo({ objet: "robinet", action: 0, geste: "aucun", parle: false, ombre: false }); await J(() => (window as any).garder()); await photo({ objet: "robinet", action: 1, geste: "aucun", parle: false, ombre: false }); const eau = await J(() => (window as any).changes()); expect(eau.n, "l'eau coule").toBeGreaterThan(250); expect(eau.bas, "jusqu'à la table").toBeGreaterThan(1250);
  }, 60000);
  it("sa couleur se choisit : « teinte » change le corps, pas le métal", async () => {
    const corps = async (teinte?: any) => { await photo({ objet: "grille_pain", teinte, geste: "aucun", parle: false, ombre: false }); return J((r: number[]) => (window as any).zone(r), [300, 1180, 60, 40]); };
    const rouge = await corps(), bleu = await corps("#2f62c0"); expect(rouge[0]).toBeGreaterThan(rouge[2] + 60); expect(bleu[2]).toBeGreaterThan(bleu[0] + 60);
  }, 30000);
  it("les 606 émojis qui savent parler : leur image existe, leur visage est dessus, à une taille lisible", async () => {
    const E = await J<any[]>(() => (window as any).emojis()); expect(E.length).toBeGreaterThan(600);
    const faux = E.filter((x) => x.faute || !x.la || Math.abs(x.v.x) > x.l / 2 || x.v.y > 0 || x.v.y < -x.h || x.v.taille < 0.35 || x.v.taille > 2.6 || x.h > 645 || x.l > 615); expect(faux.map((x) => `${x.e} ${x.faute || JSON.stringify(x.v)}`)).toEqual([]);
  });
  it("un objet ou une pièce qui n'existe pas arrête tout avec une phrase claire : jamais un trou, jamais un autre objet à sa place", async () => {
    const non = (x: string) => J<string>((x: string) => (window as any).refus(x), x);
    expect(await non("grillepain")).toMatch(/l'objet « grillepain » n'existe pas.*grille_pain.*un émoji en 3D, ou un dessin à toi/); expect(await non("🧸")).toMatch(/🧸 ne peut pas parler \(il a déjà des yeux/); expect(await non("🔑")).toBe(""); expect(await non("tasse")).toBe("");
    expect(await J(() => (window as any).refusPiece("garage"))).toMatch(/la pièce « garage » n'existe pas\. Les pièces : cuisine, salle_de_bain/);
  });
  it("aucune lueur derrière lui : autour de l'objet, la pièce est exactement la même avec ou sans lui", async () => {
    for (const [objet, decor] of [["grille_pain", "cuisine"], ["reveil", "chambre"], ["🥕", "frigo"], ["tasse", "bureau"]] as const) {
      await photo({ objet, geste: "aucun", parle: false, ombre: false }, 30); await J(() => (window as any).silhouette()); await photo({ decor, objet, geste: "aucun", parle: false, sousTitres: false }, 30, true); await J(() => (window as any).garder());
      await sans(); const a = await J(() => (window as any).autour(130)); expect(a.n, `${objet} : il reste de la pièce autour`).toBeGreaterThan(20000); expect(a.pire, `${objet} dans ${decor}`).toBeLessThan(90);
      expect(await J(() => (window as any).filtres()), `${objet} : ni filtre, ni mélange, ni rond de lumière refaits à chaque image`).toBe(0);
    }
  }, 60000);
  it("les dix-sept pièces remplissent l'écran, ont chacune leurs couleurs, et une pièce immobile n'est pas repeinte", async () => {
    const { pieces } = await J(() => (window as any).listes()), T: number[][] = []; expect(pieces.length).toBe(17);
    for (const piece of pieces) { await photo({ piece }, 10); const q = await J(() => [[0, 0, 1080, 30], [0, 1880, 1080, 40], [0, 0, 24, 1920], [1056, 0, 24, 1920]].map((r) => (window as any).zone(r))); for (const c of q) expect(c[1] - Math.max(c[0], c[2]), `${piece} : aucun bord vide`).toBeLessThan(90); T.push(await J(() => [[100, 300, 300, 300], [680, 300, 300, 300], [400, 1500, 300, 200]].flatMap((r) => (window as any).zone(r)))); }
    for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) if (pieces[i] !== "douche" || pieces[j] !== "baignoire") expect(Math.max(...T[i].map((v, k) => Math.abs(v - T[j][k]))), `${pieces[i]} et ${pieces[j]} se distinguent`).toBeGreaterThan(18);   // la douche, c'est la baignoire, l'eau ouverte (son eau : clap-334-lepourquoi)
    expect(await J(() => (window as any).repeintes({ piece: "salon" }, false, 30, 4)), "la pièce seule, immobile").toBe(0);
  }, 90000);
  it("la recette dit exactement ce qui existe : objets, pièces, humeurs, mouvements, gestes", async () => {
    const L = await J(() => (window as any).listes()), src = fs.readFileSync(path.join(KIT, "moteur/src/formats/objets.tsx"), "utf8"), type = (n: string) => [...new RegExp(`export type ${n} = ([^;]+);`).exec(src)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    for (const n of L.objets) expect(RECETTE, `objet ${n}`).toContain(`\`${n}\``); const ligne = (d: string, f: string) => RECETTE.slice(RECETTE.indexOf(d), RECETTE.indexOf(f, RECETTE.indexOf(d)));
    const cites = (t: string) => [...new Set([...t.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]))];
    expect(cites(ligne("  - `decor` :", "  - `humeur`")).filter((x) => !["decor", "couleur"].includes(x)).sort()).toEqual([...L.pieces].sort()); expect(cites(ligne("  - `humeur` :", "  - `mouvement`")).filter((x) => x !== "humeur").sort()).toEqual(type("HumeurObjet").sort());
    expect(cites(ligne("  - `mouvement` :", "  - `geste`")).filter((x) => x !== "mouvement").sort()).toEqual(type("MouvementObjet").sort()); expect(cites(ligne("  - `geste` :", "  - `regard`")).filter((x) => x !== "geste").sort()).toEqual(type("GesteObjet").sort());
    for (const e of [...RECETTE.slice(RECETTE.indexOf("2. **Un émoji en 3D**"), RECETTE.indexOf("3. **Un objet dessiné")).matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map((m) => m[0])) if (e !== "🧸") expect(await J((x: string) => (window as any).refus(x), e), `${e} cité dans la recette`).toBe("");
  });
});
