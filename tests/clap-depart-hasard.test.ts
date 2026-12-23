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
    expect(S).toContain("k0 = placerVideo(e, v).t; t = departAuHasard(e, v, k0);");   // 3.33 : la vidéo finie passe avant les idées du programme
    expect(S).toContain("...(d.moment === 'maintenant' ? {} : {creneau: localIso(k0)})");
    expect(S).toContain("v.diffusion.prevue = localIso(departAuHasard(e, v, k)); v.diffusion.creneau = localIso(k);");
    expect(S).toContain("`Elle partira toute seule ${plageTxt(k0)}, sur ${ou}.`");
    expect(P).toContain("Son heure dans ton programme ne change pas. Elle part dans les 20 minutes autour, à une minute tirée au hasard (pour 18 h : entre 17 h 40 et 18 h 20)");
    expect(P).toContain("Tes vidéos gardent ces heures. Chacune part dans les 20 minutes autour");
  });

  // « tu dois mettre que les vidéos restent aux horaires mais qu'elles partent sur une plage horaire, sinon les clients ne vont
  // pas comprendre » : le client lit l'heure de son programme et la plage, jamais la minute tirée au hasard
  it("la page montre l'heure du programme avec la plage de départ", () => {
    const code = P.slice(P.indexOf("const quand = (iso) =>"), P.indexOf("const dateCourte"))
      + P.slice(P.indexOf("function dateDuJour(jour)"), P.indexOf("const hmJoli"))
      + P.slice(P.indexOf("const hmJoli"), P.indexOf("function quandDepart(v)"))
      + P.slice(P.indexOf("function quandDepart(v)"), P.indexOf("\n}\n", P.indexOf("function quandDepart(v)")) + 3);
    const demain = new Date(); demain.setDate(demain.getDate() + 1); const j = demain.toISOString().slice(0, 10);
    const E = {plan_debut: j};
    const qd = new Function("E", code + "return quandDepart;")(E);
    const v = {publier: {jour: 1, heure: "18h00"}, diffusion: {quand: "creneau", prevue: `${j}T18:13:00`, creneau: `${j}T18:00:00`}};
    expect(qd(v)).toBe("demain, 18 h 00 (elle part entre 17 h 40 et 18 h 20)");
    const ancien = {publier: {jour: 1, heure: "18h00"}, diffusion: {quand: "creneau", prevue: `${j}T17:52:00`}};
    expect(qd(ancien)).toBe("demain, 18 h 00 (elle part entre 17 h 40 et 18 h 20)");   // décidée avant, sans creneau : retrouvé
    const maintenant = {diffusion: {quand: "maintenant", prevue: `${j}T09:07:00`}};
    expect(qd(maintenant)).toBe("demain, 9 h 07");
  });
});
