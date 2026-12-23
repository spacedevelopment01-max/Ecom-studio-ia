import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Clap 3.33, trouvé en suivant une vraie chaîne neuve : ses trois premières vidéos, prêtes le jour même, étaient programmées un mois plus
// tard, parce que le programme de 30 jours (de simples idées) occupait déjà toutes les heures. Une vidéo finie passe maintenant avant.
const S = fs.readFileSync(path.resolve(__dirname, "../fabrique-videos/kit/app/serveur.mjs"), "utf8");
const F = new Function(S.slice(S.indexOf("const pad2 = "), S.indexOf("const quandTxt")) + "\nreturn {creneauDe, placerVideo, ideeSouple};")() as {
  creneauDe: (e: any, v: any) => { jour: number; heure: string; t: Date }; placerVideo: (e: any, v: any) => { jour: number; heure: string; t: Date; bouge: number };
};
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const chaine = (plan: any[], o: any = {}) => ({ plan_debut: jour(1), horaires: { heures: ["19h30"] }, plan, videos: { v: { id: "v" } }, demandes: [], ...o });   // le jour 1 est demain
const idees = (...L: number[]) => L.map((j) => ({ jour: j, heure: "19h30", titre: "idée " + j }));
const jours = (e: any) => e.plan.map((x: any) => x.jour);

describe("3.33 : une vidéo finie sort à la prochaine heure de la chaîne, les idées du programme se décalent", () => {
  it("chaîne neuve, 30 jours d'idées : les trois premières vidéos sortent les trois premiers jours, et le programme suit dans le même ordre", () => {
    const e = chaine(idees(...Array.from({ length: 30 }, (_, i) => i + 1)), { videos: { a: { id: "a" }, b: { id: "b" }, c: { id: "c" } } });
    expect([F.placerVideo(e, e.videos.a), F.placerVideo(e, e.videos.b), F.placerVideo(e, e.videos.c)].map((k) => [k.jour, k.heure, k.bouge])).toEqual([[1, "19h30", 30], [2, "19h30", 30], [3, "19h30", 30]]);
    expect([e.videos.a.publier, e.videos.b.publier, e.videos.c.publier].map((p: any) => p.jour)).toEqual([1, 2, 3]);
    expect(jours(e)).toEqual(Array.from({ length: 30 }, (_, i) => i + 4));
    expect(e.plan.map((x: any) => x.titre)).toEqual(Array.from({ length: 30 }, (_, i) => "idée " + (i + 1)));   // rien n'est perdu ni mélangé
  });
  it("une case vide arrête le décalage : la suite du programme ne bouge pas", () => {
    const e = chaine(idees(1, 2, 4, 5)); expect(F.placerVideo(e, e.videos.v)).toMatchObject({ jour: 1, bouge: 2 }); expect(jours(e)).toEqual([2, 3, 4, 5]);
  });
  it("ne bougent pas : une vidéo déjà faite, une idée en tournage, une idée posée par le client, la suite d'une série commencée", () => {
    const e = chaine([...idees(1, 2, 3, 4, 5, 6)], { videos: { v: { id: "v" }, f: { id: "f", publier: { jour: 1, heure: "19h30" } } }, demandes: [{ type: "nouvelle_video", plan: 1, statut: "en_cours" }] });
    e.plan[0].faite = "f"; e.plan[2].par = "toi";
    expect(F.placerVideo(e, e.videos.v)).toMatchObject({ jour: 4, bouge: 3 }); expect(jours(e)).toEqual([1, 2, 3, 5, 6, 7]);
    const s = chaine(idees(1, 2, 3, 4), { videos: { v: { id: "v" }, p1: { id: "p1", publier: { jour: 1, heure: "19h30" } } } });
    s.plan.slice(0, 3).forEach((x: any, i: number) => { x.serie = { id: "s", partie: i + 1, total: 3 }; }); s.plan[0].faite = "p1";
    expect(F.placerVideo(s, s.videos.v)).toMatchObject({ jour: 4 }); expect(jours(s)).toEqual([1, 2, 3, 5]);   // rien entre deux parties d'une série
  });
  it("deux heures par jour : le décalage suit les heures de la chaîne", () => {
    const e = chaine([{ jour: 1, heure: "12h30" }, { jour: 1, heure: "18h30" }, { jour: 2, heure: "12h30" }], { horaires: { heures: ["12h30", "18h30"] } });
    F.placerVideo(e, e.videos.v); expect((e.videos.v as any).publier).toEqual({ jour: 1, heure: "12h30" });
    expect(e.plan.map((x: any) => [x.jour, x.heure])).toEqual([[1, "18h30"], [2, "12h30"], [2, "18h30"]]);
  });
  it("une heure encore à venir est gardée ; une heure manquée (le client a validé trop tard) devient la prochaine, pas dans un mois", () => {
    const e = chaine(idees(1, 2, 3)); (e.videos.v as any).publier = { jour: 2, heure: "19h30" }; e.plan[1].faite = "v" as never;
    expect(F.placerVideo(e, e.videos.v)).toMatchObject({ jour: 2, bouge: 0 }); expect(jours(e)).toEqual([1, 2, 3]);
    const r = { ...chaine(idees(1, 2, 3, 4)), plan_debut: jour(-1) } as any; r.videos.v.publier = { jour: 1, heure: "19h30" }; r.plan[0].faite = "v";   // le jour 1 est hier
    const k = F.placerVideo(r, r.videos.v); expect(k.t.getTime()).toBeGreaterThan(Date.now()); expect(k.t.getTime()).toBeLessThan(Date.now() + 2 * 864e5);
  });
  it("sans programme ni heures : rien ne casse", () => {
    const e: any = { videos: { v: { id: "v" } } }; const k = F.placerVideo(e, e.videos.v); expect(k.heure).toBe("18h30"); expect(k.bouge).toBe(0); expect(e.videos.v.publier).toBeTruthy();
  });
  it("« Je publie », Pilote et la fin du montage passent tous par elle", () => {
    expect(S).toContain("k0 = placerVideo(e, v).t;"); expect(S).toContain("if (v && !v.publier) placerVideo(x, v);");
    expect(S.match(/creneauDe\(/g)!.length).toBe(2);   // sa définition, et placerVideo
  });
});
