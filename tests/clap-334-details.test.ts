import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : les défauts vus en montant les nouvelles vidéos de présentation avec les pièces de Clap, corrigés dans Clap et rejoués ici dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-details-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const MOTS = (phrases: string[]) => { let t = 0; return phrases.flatMap((p) => { const L = p.split(" ").map((w) => { const m = { w, s: +t.toFixed(2), e: +(t + 0.28).toFixed(2) }; t += 0.3; return m; }); t += 0.7; return L; }); };
const PHRASES = ["les rambardes de fer tordues.", "À plus de trente mètres au-dessus.", "On ne les a jamais retrouvés.", "James Ducat, Thomas Marshall et Donald McArthur."];

describe.skipIf(!navigateur)("3.34 : les détails vus sur les vidéos de présentation", () => {
  let o: any; const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  const montrer = (quoi: any, t: number) => J((a) => (window as any).montrer(a.quoi, a.t), { quoi, t });
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {chargerPolices, Film} from './Film'; import * as F from './formats'; import * as A from './formats/astuce'; import {Personne} from './vectoriel';
      let r = null; const neuf = () => { if (r) { try { r.unmount(); } catch (e) {} } document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>'; r = createRoot(document.getElementById('r')); };
      const attendre = async () => { for (let i = 0; i < 400; i++) { await new Promise((z) => setTimeout(z, 8)); if (!window.__attend()) return; } };
      const T = {Personne: (p) => <svg width={1080} height={1920} viewBox="0 0 1080 1920"><Personne x={540} y={1330} h={700} {...p} /></svg>, Film};
      window.montrer = async ([n, p], t) => { window.__f = Math.round(t * 30); neuf(); const C = T[n] || A[n] || F[n]; flushSync(() => r.render(<C {...(p || {})} />)); await attendre(); await attendre(); };
      window.boites = (q) => [...document.querySelectorAll('#r ' + q)].map((e) => { const b = e.getBoundingClientRect(); return {x: b.x, y: b.y, x2: b.right, y2: b.bottom, l: b.width, h: b.height, t: e.textContent}; });
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`, { courante: { minutage: { mots: MOTS(PHRASES) }, config: { duree: 14, style: "histoire_ecran", sousTitres: "centre", sons: [] } } });
    await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b?.close(); });

  it("le compteur : l'objet se voit en entier, même quand l'unité est longue ; le tableau s'arrête au-dessus de lui", async () => {
    for (const p of [{ a: 29000, unite: "jouets de bain", objet: "🦆", avant: "Perdus en mer" }, { a: 500, unite: "tonnes", objet: "🐘" }, { a: 12, objet: "🦷 🦷 🦷", avant: "Il en perd" }, { a: 80, unite: "%", objet: "🧊" }, { a: 1250000, unite: "visiteurs par an", objet: "🗼" }]) {
      await montrer(["Compteur", { duree: 1, debut: 0.1, ...p }], 4);
      const m = await J(async () => {
        const tableau = [...document.querySelectorAll<HTMLElement>("#r div")].find((e) => getComputedStyle(e).backgroundImage.includes("rgb(20, 22, 28)"))!.getBoundingClientRect(); let haut = 9999;
        for (const i of document.querySelectorAll<HTMLImageElement>("#r img")) { await i.decode(); const b = i.getBoundingClientRect(), c = document.createElement("canvas"); c.width = c.height = 200; const g = c.getContext("2d")!; g.drawImage(i, 0, 0, 200, 200); const d = g.getImageData(0, 0, 200, 200).data; for (let k = 3; k < d.length; k += 4) if (d[k] > 128) { haut = Math.min(haut, b.y + (Math.floor(k / 800) / 200) * b.height); break; } }
        return { bas: tableau.bottom, tableau: tableau.height, haut };
      });
      expect(m.haut, `${p.objet} : il est là`).toBeLessThan(1200); expect(m.bas, `${p.a} ${p.unite || ""} : le tableau finit à ${Math.round(m.bas)}, l'objet commence à ${Math.round(m.haut)}`).toBeLessThanOrEqual(m.haut + 14); expect(m.tableau, "le nombre reste grand").toBeGreaterThan(230);
    }
  }, 60000);

  it("la carte : un trajet qui passe tout près d'un pôle reste dessiné sur la carte, jamais sur la table", async () => {
    for (const trajet of [[[-150, 60], [30, 60]], [[-122, 47], [37, 55]], [[-68, -54], [172, -43]]]) {
      await montrer(["Carte", { centre: [-90, trajet[0][1]], zoom: 1, trajet, trajetDuree: 1, trajetDebut: 0.1 }], 4);
      const m = await J(() => { const T = [...document.querySelectorAll("#r canvas")].map((e) => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0], L = [...document.querySelectorAll('#r path[stroke="#e5313f"]')].map((e) => e.getBoundingClientRect()); return { n: L.length, h: Math.min(...L.map((b) => b.y)), b: Math.max(...L.map((b) => b.bottom)), H: T.y, B: T.bottom }; });
      expect(m.n, "le trajet est tracé").toBeGreaterThan(0); expect(m.h, `${JSON.stringify(trajet)} : le haut du trajet`).toBeGreaterThan(m.H + 8); expect(m.b, "le bas du trajet").toBeLessThan(m.B - 8);
    }
  }, 60000);

  it("les histoires à l'écran : une phrase tient sur le moins de lignes possible, et ses lignes ont des longueurs proches", async () => {
    const lignes = (t: number): Promise<{ t: string; l: number }[]> => montrer(["Film", {}], t).then(() => J(() => [...document.querySelectorAll("[data-sous-titres] div div")].map((e) => { const r = [...e.children].map((x) => x.getBoundingClientRect()); return { t: [...e.children].map((x) => x.textContent).join(" ").replace(/\u2060/g, ""), l: r.length ? r[r.length - 1].right - r[0].x : 0 }; })));
    const L = [await lignes(1), await lignes(3), await lignes(5.5), await lignes(8)];
    expect(L.map((x) => x.map((y) => y.t))).toEqual([["les rambardes", "de fer tordues."], ["À plus de trente", "mètres au-dessus."], ["On ne les a", "jamais retrouvés."], ["James Ducat,", "Thomas Marshall et", "Donald McArthur."]]);
    for (const x of L.flat()) expect(x.l, `« ${x.t} » tient dans la feuille`).toBeLessThanOrEqual(860);
  }, 60000);

  it("un soldat porte un casque de la couleur de son uniforme ; sur un chantier, le casque reste jaune", async () => {
    const teintes = async (gens: any): Promise<string[]> => { await montrer(["Personne", { gens }], 1); return J(() => [...document.querySelectorAll("#r path, #r rect")].map((e) => e.getAttribute("fill") || "")); };
    const soldat = await teintes({ chapeau: "casque", haut: "uniforme", couleur: "#8a7d48" }), nu = await teintes({ haut: "uniforme", couleur: "#8a7d48" }), chantier = await teintes({ chapeau: "casque", haut: "chemise" });
    expect(soldat).not.toContain("#e8b830"); expect(soldat.length, "il a bien quelque chose sur la tête").toBeGreaterThan(nu.length); expect(chantier).toContain("#e8b830");
  }, 60000);

  it("l'astuce : pendant qu'elle arrive, la carte ne passe jamais sur les sous-titres", async () => {
    let arrive = 0; for (let t = 0.12; t < 1.1; t += 0.07) {
      await montrer(["PlanAstuce", { titre: "Un essai", palette: "menthe", sousTitres: false, carte: { texte: "Fais cuire l'œuf, puis passe-le sous l'eau froide." } }], t);
      const m = await J(() => { const c = [...document.querySelectorAll("#r text")].filter((e) => /cuire|froide/.test(e.textContent || "")).map((e) => e.getBoundingClientRect()); return c.length ? { bas: Math.max(...c.map((b) => b.bottom)), x: Math.min(...c.map((b) => b.x)) } : null; });
      if (m) { if (m.x < -20 || m.x > 260) arrive++; expect(m.bas, `à ${t.toFixed(2)} s, le bas du texte de la carte`).toBeLessThan(1395); }
    }
    expect(arrive, "on l'a bien vue arriver").toBeGreaterThan(0);
  }, 60000);
});
