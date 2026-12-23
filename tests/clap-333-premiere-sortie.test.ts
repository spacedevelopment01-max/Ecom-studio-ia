import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Clap 3.33, trouvé en suivant une vraie chaîne neuve : ses trois premières vidéos, prêtes le jour même, étaient programmées un mois plus
// tard, parce que le programme de 30 jours (de simples idées) occupait déjà toutes les heures. Une vidéo finie passe maintenant avant.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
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
  it("une série : chaque partie le lendemain de la précédente, à la même heure, même si la partie 2 est montée avant la partie 1", () => {
    const partie = (n: number, o: any = {}) => ({ id: "p" + n, serie: { id: "s", partie: n, total: 3 }, ...o });
    const e = chaine(idees(1, 2, 3, 4), { horaires: { heures: ["12h30", "19h30"] }, videos: { p1: partie(1), p2: partie(2), p3: partie(3) } }) as any;
    F.placerVideo(e, e.videos.p2); expect(e.videos.p2.publier).toEqual({ jour: 1, heure: "12h30" });
    F.placerVideo(e, e.videos.p1); F.placerVideo(e, e.videos.p3);
    expect([1, 2, 3].map((n) => e.videos["p" + n].publier)).toEqual([{ jour: 1, heure: "12h30" }, { jour: 2, heure: "12h30" }, { jour: 3, heure: "12h30" }]);
    // une suite déjà décidée ne bouge pas (elle attendra la précédente, la page le dit)
    const d = chaine([], { videos: { p1: partie(1), p2: partie(2, { publier: { jour: 1, heure: "19h30" }, diffusion: { quand: "creneau" } }) } }) as any;
    F.placerVideo(d, d.videos.p1); expect(d.videos.p2.publier).toEqual({ jour: 1, heure: "19h30" }); expect(d.videos.p1.publier).toEqual({ jour: 2, heure: "19h30" });
  });
  it("« Je publie », Pilote et la fin du montage passent tous par elle", () => {
    expect(S).toContain("k0 = placerVideo(e, v).t;"); expect(S).toContain("if (v && !v.publier) placerVideo(x, v);");
    expect(S.match(/creneauDe\(/g)!.length).toBe(2);   // sa définition, et prendreCreneau
  });
  it("une case déplacée pendant l'écriture : la vidéo prend l'heure de sa case, pas celle de la demande (le vrai outil, sur un faux dossier)", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-case-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true });
      fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      const etat = { plan_debut: jour(1), plan: [{ jour: 5, heure: "19h30", titre: "a" }, { jour: 9, heure: "12h30", titre: "b", faite: "autre" }], videos: {}, ordre_videos: [],
        demandes: [{ id: "d1", type: "nouvelle_video", idee: "i1", plan: 0, jour: 2, heure: "18h30", statut: "en_cours" }] };
      fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify(etat));
      const video = (id: string, x: unknown, demande = "d1") => spawnSync("python3", ["outils/etat.py", "--compte", "c", "video", id, JSON.stringify(x)], { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_DEMANDE: demande } });
      const lire = () => JSON.parse(fs.readFileSync(path.join(C, "etat.json"), "utf8"));
      let r = video("lion", { titre: "Le lion", publier: { jour: 2, heure: "18h30" } }); expect(r.status, r.stdout + r.stderr).toBe(0);   // l'heure de la demande, périmée
      expect(lire().videos.lion.publier).toEqual({ jour: 5, heure: "19h30" }); expect(lire().plan[0].faite).toBe("lion");
      r = video("lion", { publier: { jour: 2, heure: "18h30" } }); expect(r.status).toBe(0); expect(lire().videos.lion.publier).toEqual({ jour: 5, heure: "19h30" });
      // une vidéo hors programme garde ce qu'on lui écrit ; la case d'une autre vidéo n'est jamais prise
      const e = lire(); e.demandes = [{ id: "d2", type: "message", video: "lion", statut: "en_cours" }, { id: "d3", type: "nouvelle_video", idee: "i2", plan: 1, statut: "en_cours" }]; fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify(e));
      video("lion", { publier: { jour: 7, heure: "20h" } }, "d2"); expect(lire().videos.lion.publier).toEqual({ jour: 7, heure: "20h" });
      video("chat", { titre: "Le chat", publier: { jour: 3, heure: "12h30" } }, "d3"); expect(lire().videos.chat.publier).toEqual({ jour: 3, heure: "12h30" });
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
  it("un sujet que le client a écrit lui-même dans son programme se tourne sans preuve ; un sujet choisi par Clap en demande toujours une", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sujet-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true });
      fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      const essai = (x: any, demande: any = {}) => {
        fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ plan_debut: jour(1), plan: [{ jour: 1, heure: "19h30", ...x }], videos: {}, ordre_videos: [], demandes: [{ id: "d1", type: "nouvelle_video", sujet: x.titre || null, plan: 0, statut: "en_cours", ...demande }] }));
        const r = spawnSync("python3", ["outils/etat.py", "--compte", "c", "video", "recette", '{"titre":"La recette de mon grand-père","style":"dessin"}'], { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_DEMANDE: "d1" } });
        return [r.status, /pas de preuve/.test(r.stdout), !!JSON.parse(fs.readFileSync(path.join(C, "etat.json"), "utf8")).videos.recette];
      };
      expect(essai({ titre: "La recette de mon grand-père", par: "toi" })).toEqual([0, false, true]);
      expect(essai({ titre: "La recette de mon grand-père" })).toEqual([2, true, false]);
      expect(essai({ titre: "", par: "toi" }, { choisi_par_clap: true })).toEqual([2, true, false]);   // case ajoutée sans sujet : c'est Clap qui choisit
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
  it("une idée que le client demande par message (« ajoute une idée sur… ») s'écrit sans preuve ; la même, choisie par Clap, non", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-idee-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true }); fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      const essai = (type: string, x: any) => { fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ idees: [], videos: {}, ordre_videos: [], demandes: [{ id: "d1", type, statut: "en_cours" }, { id: "d2", type: "message", statut: "en_cours" }] }));
        return spawnSync("python3", ["outils/etat.py", "--compte", "c", "ecrire", "idees", JSON.stringify([{ id: "i1", titre: "Les chats de ma grand-mère", ...x }])], { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_DEMANDE: "d1" } }).status; };
      expect(essai("message", { par: "toi" })).toBe(0); expect(essai("message", {})).toBe(2); expect(essai("autres_idees", { par: "toi" })).toBe(2);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
  it("le programme réécrit en entier (prolongé, autres heures) : la case remplie par le client ne fait plus refuser l'ensemble, une vraie nouveauté sans preuve si", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-prog-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      fs.mkdirSync(path.join(d, "recettes")); fs.copyFileSync(path.join(KIT, "recettes/sujets-pris.json"), path.join(d, "recettes/sujets-pris.json"));
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true });
      fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      const plan = [{ jour: 1, heure: "12h30", titre: "Le dessert de ma grand-mère", style: "chaquepays", par: "toi" }, { jour: 2, heure: "12h30", titre: "", par: "toi" }, { jour: 3, heure: "12h30", titre: "Combien pèse un nuage ?", style: "chiffres", par: "toi" }];
      const essai = (P: unknown) => { fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ plan_debut: jour(1), plan, videos: {}, ordre_videos: [], demandes: [] }));
        const r = spawnSync("python3", ["outils/etat.py", "--compte", "c", "ecrire", "plan", JSON.stringify(P)], { cwd: d, encoding: "utf8" });
        return [r.status, JSON.parse(fs.readFileSync(path.join(C, "etat.json"), "utf8")).plan.map((x: any) => x.heure).join(" "), r.stdout]; };
      const autres = plan.map((x) => ({ ...x, heure: "18h30" }));
      expect(essai(autres).slice(0, 2)).toEqual([0, "18h30 18h30 18h30"]);
      for (const neuf of [{ titre: "Un sujet inventé" }, { titre: "Le plat de chaque pays", style: "chaquepays" }]) {
        const [code, heures, dit] = essai([...autres, { jour: 4, heure: "18h30", ...neuf }]) as [number, string, string];
        expect([code, heures]).toEqual([2, "12h30 12h30 12h30"]); expect(dit).toContain(neuf.titre); expect(dit).not.toContain("grand-mère");
      }
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
});
