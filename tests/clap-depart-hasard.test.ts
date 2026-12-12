// Clap 3.21 (fabrique-videos/kit) : une vidéo ne part jamais pile à l'heure de la chaîne (demande du propriétaire, 12 décembre
// 2026 : « garder une plage horaire sur l'horaire de base et publier aléatoirement dans cette plage »). Le départ est tiré au
// hasard jusqu'à 20 minutes avant ou après, jamais à la même minute qu'un départ voisin, jamais dans moins de 5 minutes ; le
// programme garde l'heure de la chaîne.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const S = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const P = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");
const bout = S.slice(S.indexOf("const PLAGE_MN"), S.indexOf("const quandTxt"));
const departAuHasard = new Function(bout + "; return departAuHasard;")() as (e: any, v: any, t: Date, h?: () => number) => Date;

const demain1830 = () => { const d = new Date(Date.now() + 24 * 3600e3); d.setHours(18, 30, 0, 0); return d; };
const minute = (d: Date) => d.getHours() * 60 + d.getMinutes();

describe("le départ tiré au hasard autour de l'heure de la chaîne", () => {
  it("reste dans la plage de 20 minutes, à la minute près, et change d'un tirage à l'autre", () => {
    const base = demain1830(), vus = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const t = departAuHasard({videos: {}}, {id: "v1"}, base);
      expect(Math.abs(t.getTime() - base.getTime())).toBeLessThanOrEqual(20 * 60000);
      expect(t.getSeconds()).toBe(0);
      vus.add(t.getTime());
    }
    expect(vus.size).toBeGreaterThan(20);
    // les deux bouts de la plage
    expect(minute(departAuHasard({videos: {}}, {id: "v1"}, base, () => 0))).toBe(18 * 60 + 10);
    expect(minute(departAuHasard({videos: {}}, {id: "v1"}, base, () => 0.9999))).toBe(18 * 60 + 50);
  });

  it("jamais à la même minute que la vidéo de la veille ou du lendemain", () => {
    const base = demain1830(), veille = new Date(base.getTime() - 24 * 3600e3 - 10 * 60000);   // la veille à 18 h 20
    const e = {videos: {a: {id: "a", diffusion: {prevue: veille.toISOString()}}}};
    for (let i = 0; i < 200; i++) expect(minute(departAuHasard(e, {id: "v1"}, base))).not.toBe(18 * 60 + 20);
    // la vidéo elle-même ne compte pas
    const e2 = {videos: {v1: {id: "v1", diffusion: {prevue: veille.toISOString()}}}};
    expect(minute(departAuHasard(e2, {id: "v1"}, base, () => 10 / 41))).toBe(18 * 60 + 20);
  });

  it("jamais dans moins de 5 minutes, même quand l'heure de la chaîne arrive", () => {
    const base = new Date(Date.now() + 2 * 60000);
    for (let i = 0; i < 100; i++) expect(departAuHasard({videos: {}}, {id: "v1"}, base).getTime()).toBeGreaterThanOrEqual(Date.now() + 5 * 60000 - 1000);
  });

  it("« Je publie » et le déplacement dans la grille s'en servent, le programme garde l'heure, la page le dit", () => {
    expect(S).toContain("v.publier = {jour: k.jour, heure: k.heure}; t = departAuHasard(e, v, k.t);");
    expect(S).toContain("v.diffusion.prevue = localIso(departAuHasard(e, v, moment(e, s.jour, s.heure)))");
    expect(P).toContain("Elle part à une minute tirée au hasard, jusqu’à 20 minutes avant ou après : jamais pile à la même heure chaque jour.");
  });
});
