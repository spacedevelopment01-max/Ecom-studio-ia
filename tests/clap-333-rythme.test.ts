import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { avec, base, ouvrir } from "./clap-page";

// Clap 3.33 : le nombre de vidéos par jour. « Par jour » n'agissait que sur le mois d'après (rien ne changeait pendant 30 jours), et passer de
// deux heures à une mettait deux vidéos dans la même case du programme.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
const methode = (nom: string) => { const i = S.indexOf(`\t${nom}(c, d) {`); expect(i, nom).toBeGreaterThan(0); return S.slice(i, S.indexOf("\n\t},\n", i) + 4); };
const F = new Function(S.slice(S.indexOf("const pad2 = "), S.indexOf("const quandTxt")) + `\nconst modifier = (c, f) => f(c);\nreturn {heuresPour, rangerProgramme, casesUniques, ...({${methode("horaires")}${methode("rythme")}})};`)() as any;
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const chaine = (heures: string[], jours: number, o: any = {}) => ({ plan_debut: jour(1), horaires: { heures, par_jour: heures.length, source: "point de départ", pourquoi: "avant" }, videos: {}, demandes: [],
  plan: Array.from({ length: jours }, (_, j) => heures.map((h, k) => ({ jour: j + 1, heure: h, titre: `${j + 1}.${k + 1}` }))).flat(), ...o }) as any;
const cases = (e: any) => e.plan.map((x: any) => `${x.jour} ${x.heure}`);
const ordre = (e: any) => [...e.plan].sort((a: any, b: any) => a.jour - b.jour || parseInt(a.heure) - parseInt(b.heure)).map((x: any) => x.titre);
const mn = (h: string) => { const [a, b] = h.split("h"); return Number(a) * 60 + Number(b || 0); };

describe("3.33 : changer le nombre de vidéos par jour change le programme tout de suite", () => {
  it("de 1 à 2 par jour : trente idées tiennent en quinze jours, dans le même ordre, deux par jour à deux heures différentes", () => {
    const e = chaine(["19h30"], 30), avant = ordre(e), r = F.rythme(e, { par_jour: 2 });
    expect(e.horaires).toMatchObject({ heures: ["12h30", "19h30"], par_jour: 2, source: "point de départ" });
    expect(new Set(cases(e)).size).toBe(30); expect(Math.max(...e.plan.map((x: any) => x.jour))).toBe(15); expect(ordre(e)).toEqual(avant);
    expect(r).toMatch(/^C’est fait : 2 vidéos par jour, à 12 h 30 et 19 h 30\. Ton programme garde le même ordre et va maintenant jusqu’au \S+ \d+ \S+\.$/);
  });
  it("de 2 à 1 par jour : le programme s'étale, jamais deux vidéos dans la même case (avant : quinze cases en double)", () => {
    const e = chaine(["12h30", "19h30"], 15), avant = ordre(e); F.rythme(e, { par_jour: 1 });
    expect(new Set(cases(e)).size).toBe(30); expect(Math.max(...e.plan.map((x: any) => x.jour))).toBe(30); expect(ordre(e)).toEqual(avant); expect(e.horaires.heures).toEqual(["19h30"]);
    const h = chaine(["12h30", "19h30"], 15); expect(F.horaires(h, { heures: "20h" })).toContain("ton programme suit"); expect(new Set(cases(h)).size).toBe(30); expect(h.horaires).toMatchObject({ heures: ["20h00"], pourquoi: "Ce sont les heures que tu as choisies." });
  });
  it("autant d'heures qu'avant : la première reste la première, et une vidéo ajoutée par le client à une autre heure n'est pas écrasée", () => {
    const e = chaine(["12h30", "19h30"], 2); e.plan.splice(0, 1); e.plan.push({ jour: 2, heure: "15h", titre: "à moi", par: "toi" });   // le jour 1 n'a plus que sa vidéo du soir
    F.horaires(e, { heures: "13h, 21h" }); expect(cases(e)).toEqual(["1 21h00", "2 13h00", "2 21h00", "2 15h"]);
  });
  it("ne bougent pas : une vidéo faite, une idée en tournage, une case du client ; les parties d'une série restent un jour après l'autre, à la même heure", () => {
    const e = chaine(["19h30"], 8, { demandes: [{ type: "nouvelle_video", plan: 1, statut: "en_cours" }] });
    e.videos.f = { id: "f", publier: { jour: 1, heure: "19h30" } }; e.plan[0].faite = "f"; e.plan[2].par = "toi";
    [3, 4, 5].forEach((i, k) => { e.plan[i].serie = { id: "s", partie: k + 1, total: 3 }; });
    F.rythme(e, { par_jour: 2 });
    expect(cases(e).slice(0, 3)).toEqual(["1 19h30", "2 19h30", "3 19h30"]);
    const s = e.plan.slice(3, 6); expect(new Set(s.map((x: any) => x.heure)).size).toBe(1); expect(s[1].jour).toBeGreaterThan(s[0].jour); expect(s[2].jour).toBeGreaterThan(s[1].jour);
    expect(new Set(cases(e)).size).toBe(8);
  });
  it("les heures du client sont gardées, complétées à 3 heures d'écart au moins ; en moins, on garde les plus proches des bons moments", () => {
    expect(F.heuresPour([mn("18h")], 2)).toEqual([mn("12h30"), mn("18h")]); expect(F.heuresPour([mn("18h")], 3)).toEqual([mn("12h30"), mn("18h"), mn("21h")]);
    expect(F.heuresPour([mn("7h30"), mn("13h"), mn("20h")], 1)).toEqual([mn("20h")]); expect(F.heuresPour([mn("7h30"), mn("13h"), mn("20h")], 2)).toEqual([mn("13h"), mn("20h")]);
    for (let n = 1; n <= 6; n++) for (const siennes of [[], [mn("18h")], [mn("9h"), mn("22h")]]) { const H = F.heuresPour(siennes, n); expect(H.length).toBe(n); expect(new Set(H).size).toBe(n); expect([...H].sort((a, b) => a - b)).toEqual(H); }
    const e = chaine(["18h00"], 3); e.horaires.source = "tes heures"; F.rythme(e, { par_jour: 2 }); expect(e.horaires).toMatchObject({ heures: ["12h30", "18h00"], source: "tes heures" }); expect(e.horaires.pourquoi).toContain("gardé les heures");
    expect(() => F.rythme(e, { par_jour: 9 })).toThrow("Choisis de 1 à 6"); expect(() => F.rythme(e, {})).toThrow("Choisis de 1 à 6");
  });
  it("pendant que Clap écrit la suite du programme : on attend ; si elle n'a pas commencé, elle prend le nouveau rythme et part de la nouvelle fin", () => {
    const enCours = chaine(["19h30"], 4, { demandes: [{ type: "prolonger_programme", statut: "en_cours" }] }), avant = JSON.stringify(enCours);
    expect(() => F.rythme(enCours, { par_jour: 2 })).toThrow("J’écris ton programme en ce moment : change le nombre de vidéos par jour dès que c’est fini"); expect(() => F.horaires(enCours, { heures: "20h" })).toThrow("change tes heures dès que c’est fini"); expect(JSON.stringify(enCours)).toBe(avant);
    const attend = chaine(["19h30"], 4, { demandes: [{ type: "prolonger_programme", statut: "en_attente", par_jour: 1, de: 5, a: 34 }, { type: "prolonger_programme", statut: "faite", par_jour: 1, de: 1, a: 4 }] });
    F.rythme(attend, { par_jour: 2 }); expect(attend.demandes[0]).toMatchObject({ par_jour: 2, de: 3, a: 32 }); expect(attend.demandes[1]).toMatchObject({ par_jour: 1, de: 1, a: 4 });
  });
  it("jamais deux vidéos dans la même case : l'idée en trop passe à la case libre suivante, jamais une vidéo ni un choix du client", () => {
    const e = chaine(["12h30", "19h30"], 3); e.videos.f = { id: "f", publier: { jour: 2, heure: "12h30" } };
    e.plan.push({ jour: 1, heure: "19h30", titre: "en trop" }, { jour: 3, heure: "12h30", titre: "au client", par: "toi" });
    expect(F.casesUniques(e)).toBe(3); const c = cases(e), vivantes = [...c, "2 12h30"]; expect(new Set(vivantes).size).toBe(vivantes.length);
    expect(e.plan[7]).toMatchObject({ jour: 3, heure: "12h30" }); expect(c.slice(0, 2)).toEqual(["1 12h30", "1 19h30"]); expect(F.casesUniques(e)).toBe(0);
  });
  it("les mêmes heures de départ que la recette", () => {
    const R = fs.readFileSync(path.join(KIT, "recettes/horaires.md"), "utf8"), T = new Function(S.match(/const HEURES_DEPART = [^\n]+/)![0] + "\nreturn HEURES_DEPART;")();
    for (const n of [1, 2, 3, 4, 5, 6]) { const l = R.split("\n").find((x) => x.startsWith(`- ${n} par jour`))!; for (const h of T[n]) expect(l, `${n} par jour`).toContain(h); }
  });
});

describe("3.33 : l'écran du programme", () => {
  const e = () => base((x: any) => { x.plan_debut = jour(1); x.horaires = { par_jour: 1, heures: ["19h30"] }; x.plan = [{ jour: 1, heure: "19h30", titre: "Une idée", style: "dessin" }]; });
  it("choisir 2 par jour propose de le faire tout de suite, dit ce qui se passe, et n'offre plus un mois de plus au mauvais rythme", async () => {
    const o = await ouvrir(e()); expect(o.html("programme")).toContain("Prolonger d’un mois"); expect(o.html("programme")).not.toContain("Passer à");
    o.G.par_jour = "2"; const h = o.html("programme");
    expect(h).toContain("Passer à 2 vidéos par jour ?"); expect(h).toContain("aucune idée n’est perdue"); expect(h).toContain("Garder 1 vidéo par jour"); expect(h).not.toContain("Prolonger d’un mois");
    await o.A.rythme({ dataset: { n: "2" } }); expect(o.appels.map((x: any) => JSON.stringify(x)).join()).toContain("rythme"); expect(o.G.par_jour).toBeUndefined();
    o.G.par_jour = "3"; o.A.garderRythme(); expect(o.G.par_jour).toBeUndefined();
  });
  it("un programme vide se prépare toujours au nombre choisi", async () => {
    const o = await ouvrir(base((x: any) => { x.plan_debut = jour(1); })); o.G.par_jour = "3"; const h = o.html("programme"); expect(h).toContain("Préparer mon programme"); expect(h).toContain("3 par jour"); expect(h).not.toContain("Passer à");
  });
});

describe("3.33 : les heures choisies par le client priment sur l'ajustement automatique", () => {
  const essai = (heures: string[]) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-heures-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true }); fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      const il = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 19);
      const videos = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["v" + i, { id: "v" + i, analyse_auto: true, publiee: il(i < 6 ? 25 - i : 15 - i), resultats: { vues: i < 6 ? 1000 : 100 }, publier: { heure: "19h30" } }]));
      fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ videos, demandes: [], horaires: { heures }, horaires_auto: { actif: true, dernier: { date: il(16), avant: ["18h30"], apres: ["19h30"], raison: "x", evalue: false } } }));
      const r = spawnSync("python3", ["outils/horaires.py", "--compte", "c", "verifier"], { cwd: d, encoding: "utf8" }); expect(r.status, r.stderr).toBe(0);
      return [JSON.parse(fs.readFileSync(path.join(C, "etat.json"), "utf8")), r.stdout.trim()] as const;
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  };
  it("deux semaines après un ajustement, Clap ne remet pas les anciennes heures par-dessus celles que le client a choisies entre-temps", () => {
    const [e, dit] = essai(["21h00"]); expect(e.horaires.heures).toEqual(["21h00"]); expect(dit).toContain("choix du client"); expect(e.horaires_auto.dernier.remplace).toBe(true);
    const [b, retour] = essai(["19h30"]); expect(b.horaires.heures).toEqual(["18h30"]); expect(retour).toContain("retour aux anciennes heures");   // sans changement du client : comme avant
  });
  it("la page ne propose plus de revenir en arrière sur un changement déjà remplacé", async () => {
    const etat = (heures: string[]) => base((x: any) => { x.offre = "pilote"; x.plan_debut = jour(1); x.plan = [{ jour: 1, heure: "19h30", titre: "a" }]; x.horaires = { heures, par_jour: 1 }; x.horaires_auto = { actif: true, dernier: { date: new Date().toISOString(), avant: ["18h30"], apres: ["19h30"], raison: "Plus de vues." } }; });
    expect((await ouvrir(etat(["19h30"]))).html("programme")).toContain("Revenir aux anciennes heures");
    expect((await ouvrir(etat(["21h00"]))).html("programme")).not.toContain("Revenir aux anciennes heures");
  });
});
