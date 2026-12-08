// Clap 3.01 (fabrique-videos/kit) : les gestes du quotidien du personnage 2D (présentateur et mini-série) : cuisiner, faire le
// ménage, lire, téléphoner, conduire, marcher… Chaque geste place les mains sur ses objets (le coude se plie tout seul).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = path.join(KIT, "moteur/src/personnage");

// le dessin, chargé comme la page le reçoit (/personnage.js)
function dessin() {
  const src = fs.readFileSync(path.join(P, "dessin.js"), "utf8")
    .replace("import OPTIONS from './options.json';", "const OPTIONS = " + fs.readFileSync(path.join(P, "options.json"), "utf8") + ";")
    .replace(/^export \{[^}]*\};?$/m, "").replace(/^export (const|function|let) /gm, "$1 ");
  return new Function(src + "\nreturn {dessinerPersonnage, GESTES_LISTE, estGeste, etatGeste, anglesPose};")();
}
// où arrive le poignet pour des angles donnés (la géométrie de bras())
function poignet(cote: number, haut: number, avant: number, enfant = false, ep = 138) {
  const sx = 300 + cote * (ep - 14), sy = 504, L1 = enfant ? 108 : 128, L2 = enfant ? 100 : 118, r = Math.PI / 180;
  const ex = sx + cote * Math.sin(haut * r) * L1, ey = sy + Math.cos(haut * r) * L1;
  return {x: ex + cote * Math.sin(avant * r) * L2, y: ey + Math.cos(avant * r) * L2, dx: cote * Math.sin(avant * r), dy: Math.cos(avant * r)};
}

describe("les gestes du quotidien (3.01)", () => {
  it("au moins 30 gestes, chacun avec un nom en français, et aucun ne s'appelle comme une pose de parole", () => {
    const D = dessin();
    expect(D.GESTES_LISTE.length).toBeGreaterThanOrEqual(30);
    for (const [id, nom] of D.GESTES_LISTE) { expect(nom.length).toBeGreaterThan(3); expect(D.estGeste(id)).toBe(true); }
    for (const p of ["repos", "parle", "montre", "explique", "bras_ouverts", "index", "pouce", "reflechit", "haussement"]) expect(D.estGeste(p)).toBe(false);
  });
  it("chaque geste donne un dessin propre, pour chaque silhouette et espèce, à tout moment et pendant qu'il arrive", () => {
    const D = dessin();
    const configs = [{}, {silhouette: "femme", tenue: "robe"}, {silhouette: "enfant", tenue: "salopette"}, {espece: "renard"}, {espece: "robot"}];
    for (const [id] of D.GESTES_LISTE) for (const c of configs) for (const t of [0, 0.37, 1.9, 7.3]) for (const gesteK of [0.3, 1]) {
      const svg = D.dessinerPersonnage(c, {geste: id, gesteK, t, bouche: 0.5});
      expect(svg, `${id} ${JSON.stringify(c)} t=${t}`).not.toMatch(/NaN|undefined|Infinity/);
      expect((svg.match(/<g\b/g) || []).length).toBe((svg.match(/<\/g>/g) || []).length);
    }
  });
  it("la main tient l'objet : le poignet arrive juste avant le point de prise, coude vers l'extérieur (jamais les bras croisés)", () => {
    const D = dessin();
    for (const [id] of D.GESTES_LISTE) for (const t of [0.2, 1.1]) {
      const e = D.etatGeste({}, id, t);
      for (const [cote, m, b] of [[-1, e.G, e.bras.gauche], [1, e.D, e.bras.droit]] as [number, any, any[]][]) {
        if (Array.isArray(m)) continue;
        const p = poignet(cote, b[0], b[1]), cx = m.x - e.decalage.x, cy = m.y - e.decalage.y;
        const d0 = Math.hypot(cx - (300 + cote * 124), cy - 522);
        if (d0 > 200 || d0 < 90) continue;   // hors de portée (le bras se tend vers lui) ou contre l'épaule
        expect(Math.hypot(p.x + p.dx * 42 - cx, p.y + p.dy * 42 - cy), `${id} ${cote}`).toBeLessThan(14);
      }
    }
    // porter un carton : les deux coudes vers l'extérieur
    const e = D.etatGeste({}, "porter", 0);
    expect(e.bras.gauche[0]).toBeGreaterThan(0);
    expect(e.bras.droit[0]).toBeGreaterThan(0);
  });
  it("les formats présentateur et mini-série passent d'une pose à un geste en douceur, et les recettes les listent", () => {
    for (const f of ["moteur/src/formats/presentateur.tsx", "moteur/src/formats/miniserie.tsx"]) {
      const s = lire(f);
      expect(s).toMatch(/GesteQuotidien/);
      expect(s).toMatch(/estGeste\(p\) \? etatGeste\(/);
      expect(s).toMatch(/geste, gesteK\}/);
    }
    expect(lire("moteur/src/personnage/dessin.d.ts")).toMatch(/export type GesteQuotidien = 'cuisiner'/);
    const D = dessin();
    for (const r of ["recettes/styles/presentateur.md", "recettes/styles/miniserie.md"]) {
      const s = lire(r);
      expect(s).toMatch(/Les gestes du quotidien/);
      for (const [id] of D.GESTES_LISTE) expect(s, `${r} : ${id}`).toContain("`" + id + "`");
    }
  });
});
