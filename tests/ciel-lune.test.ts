/**
 * LA LUNE DE L'OBJECTIF DU MOIS (23 décembre 2026) : sa part éclairée est exactement l'avancement, elle se pose là où la constellation
 * lui laisse la place (jamais sur une étoile, une branche ou le soleil, jamais hors du cadre), un appui l'ouvre, et elle n'existe pas
 * tant qu'il n'y a pas d'objectif.
 */
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { formeDe, formeUnique, silhouette } from "@/lib/ciel/forme";
import { eclairement, placeDeLaLune } from "@/components/studio/ciel/lune";
import { CielDuProjet } from "@/components/studio/ciel/ciel-du-projet";
import { SANS_AMBIANCE } from "@/components/studio/ciel/decors";

describe("la lune dessinée", () => {
  it("la part éclairée du disque est l'avancement, à un centième près ; elle se remplit par la droite", () => {
    const part = (f: number) => { let n = 0, lit = 0; for (let j = 0; j < 300; j++) for (let i = 0; i < 300; i++) { const x = (i + 0.5) / 150 - 1, y = (j + 0.5) / 150 - 1, rr = x * x + y * y; if (rr > 1) continue; n++; if (eclairement(x, Math.sqrt(1 - rr), f) > 0) lit++; } return lit / n; };
    for (const f of [0, 0.1, 0.25, 0.5, 0.6, 0.9, 1]) expect(Math.abs(part(f) - f)).toBeLessThan(0.01);
    expect(eclairement(0.9, 0.43, 0.2)).toBeGreaterThan(0); expect(eclairement(-0.9, 0.43, 0.2)).toBeLessThan(0);
  });
  it("trouve sa place dans toutes les constellations, sur ordinateur comme sur téléphone", () => {
    const serre: string[] = [];
    for (const [W, H, R, rx, ry, noms] of [[684, 620, 190, 1.1, 0.95, 118], [1100, 620, 210, 1.55, 0.95, 118], [358, 600, 100, 1, 1.35, 92]] as const) for (let k = 0; k < 60; k++) {
      const pts = silhouette(formeDe(`lune${k}`)).map((p) => ({ x: p.x * R * rx, y: p.y * R * ry })), xs = [0, ...pts.map((p) => p.x)], ys = [0, ...pts.map((p) => p.y)];
      const ox = W / 2 - (Math.min(...xs) + Math.max(...xs)) / 2, oy = H * 0.46 - (Math.min(...ys) + Math.max(...ys)) / 2, coeur = { x: ox, y: oy }, etoiles = pts.map((p) => ({ x: p.x + ox, y: p.y + oy })), r = W < 720 && W < 400 ? 14 : 19;
      const o = { coeur, soleil: R * 0.24, etoiles, rayon: { x: R * rx, y: R * ry }, r, nom: { w: 118, h: 38 }, noms: { w: noms, h: 36 }, cadre: { x0: 8, x1: W - 8, y0: 58, y1: H - 100 } };
      const p = placeDeLaLune(o);
      expect(placeDeLaLune(o)).toEqual(p);
      expect(p.x - 59 >= 8 && p.x + 59 <= W - 8 && p.y - r >= 58 && p.y + r + 44 <= H - 100).toBe(true);
      // Ni sur le soleil, ni sur une étoile.
      expect(Math.hypot(p.x - coeur.x, p.y - coeur.y)).toBeGreaterThan(R * 0.24 + r);
      const etoile = Math.min(...etoiles.map((e) => Math.hypot(e.x - p.x, e.y - p.y) - r));
      if (etoile < 12) serre.push(`${W}:${k}:${Math.round(etoile)}`);
    }
    expect(serre).toEqual([]);
  });
});

describe("la lune dans la constellation du projet", () => {
  const nodes = [{ step: { n: 1, fr: "Ton projet", en: "Your project", status: "done" }, state: "done", size: 1 }] as never;
  const rendu = (lune: { part: number; atteinte: boolean; dit: string } | null) => renderToStaticMarkup(h(CielDuProjet, { id: "p", nom: "Projet", forme: formeUnique("p", []).forme, couleurs: null, nodes, selected: 1, work: [], select() {}, reset() {}, ambiance: SANS_AMBIANCE, satellites: [], vie: {}, allumees: null, interieur: {}, lune, ouvrirLune() {} }));
  it("absente sans objectif ; avec un objectif, un bouton qui dit où il en est", () => {
    expect(rendu(null)).not.toContain("data-lune");
    const vu = rendu({ part: 0.6, atteinte: false, dit: "6 demandes sur 10" });
    expect(vu).toContain('aria-label="Ton objectif du mois : 6 demandes sur 10. L&#x27;ouvrir"');
    expect(vu).toContain("<b>Objectif du mois</b><small>6 demandes sur 10</small>");
    expect(rendu({ part: 1, atteinte: true, dit: "12 demandes sur 10" })).toContain("<b>Objectif atteint</b>");
  });
});
