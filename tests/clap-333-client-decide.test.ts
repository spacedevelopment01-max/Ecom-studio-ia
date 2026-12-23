import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Clap 3.33 : ce que les outils refusent, comparé à ce que le client a le droit de demander. Le vrai outil, sur un faux dossier.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const py = (code: string) => { const r = spawnSync("python3", ["-c", code], { encoding: "utf8" }); expect(r.status, r.stderr).toBe(0); return r.stdout.trim(); };

/** relit le texte d'une vidéo : accroches jugées (note de la première), goûts, puis la gravité de chaque remarque */
const relire = (phrases: string[], o: { client?: boolean; note?: number; gouts?: string; video?: object } = {}) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-relire-"));
  try {
    fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
    const C = path.join(d, "donnees/comptes/c"), V = path.join(C, "videos/v"); fs.mkdirSync(V, { recursive: true });
    fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
    fs.writeFileSync(path.join(C, "gouts.md"), "# Goûts\n" + (o.gouts || "") + "\n"); fs.writeFileSync(path.join(V, "texte.txt"), phrases.join("\n"));
    const A = Array.from({ length: 10 }, (_, i) => ({ texte: i ? `Une autre ouverture numéro ${i}, sans rapport.` : phrases[0], image: "i", ecran: "e", levier: "surprise", verrou: "v", question: "q", sentiment: "curiosite", ...(i || !o.client ? {} : { client: true }) }));
    fs.writeFileSync(path.join(V, "accroches.json"), JSON.stringify({ pepite: "p", fin: "f", accroches: A }));
    fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ videos: { v: { id: "v", style: "dessin", cree: "2026-12-01", ...(o.client ? { idee_accroche: phrases[0] } : {}), ...o.video } } }));
    const r = spawnSync("python3", ["-c", `
import sys, json, pathlib; sys.path.insert(0, 'outils')
import juge_accroches as JA, ecriture as E
d = pathlib.Path('donnees/comptes/c/videos/v'); pep, A, _ = JA.lire_accroches(d)
(d / 'accroches-jugement.json').write_text(json.dumps({'signature': JA.signature(pep, A, JA.lire_fin(d)), 'notes': [{'n': i, 'note': ${o.note ?? 6}, 'defaut': 'moyen'} for i in range(len(A))]}), encoding='utf-8')
print(json.dumps(E.controler('c', 'v')))`], { cwd: d, encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0); return JSON.parse(r.stdout) as { gravite: string; quoi: string }[];
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
};
const gravite = (P: { gravite: string; quoi: string }[], re: RegExp) => P.filter((p) => re.test(p.quoi)).map((p) => p.gravite);

describe("3.33 : l'idée d'accroche du client lui appartient", () => {
  const texte = ["Savais-tu que ton stylo a un trou pour une raison incroyable ?", "Et là, il s'arrête net.", "Bref, on n'en revient pas."];
  it("« Savais-tu que… » écrit par lui n'est plus « interdit » : c'est une remarque ; la même phrase écrite par Clap reste refusée", () => {
    expect(gravite(relire(texte, { client: true }), /formule interdite/)).toEqual(["a_regarder"]);
    expect(gravite(relire(texte), /formule interdite/)).toEqual(["bloquant"]);
  });
  it("jamais une accroche notée 0 (pas claire, pas vraie) : elle ne peut pas ouvrir la vidéo, même si c'est la sienne", () => {
    const P = relire(texte, { client: true, note: 0 }); expect(gravite(P, /formule interdite/)).toEqual(["bloquant"]); expect(gravite(P, /notée 0\/10/)).toEqual(["bloquant"]);
  });
  it("un chiffre inventé sur les gens reste refusé, même dans son idée", () => {
    expect(gravite(relire(["Voilà pourquoi 90 % des gens se trompent de stylo.", ...texte.slice(1)], { client: true }), /un chiffre ou un « presque personne »/)).toEqual(["bloquant"]);
  });
});

describe("3.33 : finir sur « Abonne-toi » quand ses goûts le demandent", () => {
  const texte = ["Ce stylo a un trou, et tu ne l'as jamais vu.", "Et là, il s'arrête net.", "Abonne-toi pour la suite."];
  it("ses goûts décident ; sans eux, ou s'il n'en veut pas, la fin reste sur la chute", () => {
    expect(gravite(relire(texte, { gouts: "- finis toujours par abonne-toi" }), /la fin demande de s’abonner/)).toEqual(["a_regarder"]);
    expect(gravite(relire(texte), /la fin demande de s’abonner/)).toEqual(["a_corriger"]);
    expect(gravite(relire(texte, { gouts: "- jamais d'abonne-toi à la fin" }), /la fin demande de s’abonner/)).toEqual(["a_corriger"]);
  });
});

describe("3.33 : la musique et les bruitages coupés par le client (« Le son » de la salle de montage)", () => {
  // une bande son inventée : 3 s de voix, puis le silence de la fin
  const son = (parle: number, muet: number, muette: boolean, calmes: object[]) => JSON.parse(py(`
import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})
import numpy as np, verifier as V
t = np.arange(int(16000 * ${parle})) / 16000
x = np.concatenate([np.sin(2 * np.pi * 220 * t) * 0.3, np.zeros(int(16000 * ${muet}))])
V.systeme.pcm16 = lambda *a, **k: (x * 32767).astype('<i2').tobytes()
P = []; V.verifier_son('v.mp4', json.loads('${JSON.stringify(calmes)}'), P, muette=${muette ? "True" : "False"}); print(json.dumps(P))`)) as { gravite: string; quoi: string }[];
  it("les 2,6 s après le dernier mot ne sont pas un trou ; un vrai trou au milieu de la vidéo l'est toujours", () => {
    expect(son(8, 2.6, false, [{ t: 8, duree: 2.5 }])).toEqual([]);
    expect(son(8, 2.6, false, []).map((p) => p.gravite)).toEqual(["a_corriger"]);   // avant : la vidéo repartait en correction pour rien
  });
  it("une vidéo sans voix dont il a tout coupé est muette, et c'est son choix ; muette sans qu'il l'ait demandé, elle reste bloquée", () => {
    expect(son(0, 6, true, []).map((p) => p.gravite)).toEqual(["a_regarder"]); expect(son(0, 6, false, []).map((p) => p.gravite)).toContain("bloquant");
  });
  it("son choix se lit dans la vidéo, sinon dans la chaîne", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-son-"));
    try {
      const V = path.join(d, "videos/v"); fs.mkdirSync(V, { recursive: true });
      const lu = (chaine: object, video: object) => { fs.writeFileSync(path.join(d, "reglages.json"), JSON.stringify(chaine)); fs.writeFileSync(path.join(V, "config.json"), JSON.stringify(video));
        return py(`
import sys, pathlib; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})
import verifier as V
print(V.son_coupe(pathlib.Path(${JSON.stringify(V)})))`); };
      expect(lu({}, { niveaux: { musique: 0, bruitages: 0 } })).toBe("True"); expect(lu({ niveaux: { musique: 0, bruitages: 0 } }, {})).toBe("True");
      expect(lu({ niveaux: { musique: 0, bruitages: 0 } }, { niveaux: { musique: 1, bruitages: 0 } })).toBe("False"); expect(lu({}, {})).toBe("False"); expect(lu({ niveaux: "x" }, { niveaux: null })).toBe("False");
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
});

describe("3.33 : ce que le client change pendant que Clap écrit n'est jamais effacé", () => {
  const preuve = { sujet: "x", liens: ["https://www.youtube.com/shorts/abc"], pourquoi: "p", angle: "a" };
  const essai = (chemin: string, type: string, avant: object, ecrit: object) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-joindre-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true }); fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
      fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ videos: {}, ordre_videos: [], demandes: [{ id: "d1", type, statut: "en_cours" }, { id: "d2", type: "message", statut: "en_cours" }], ...avant }));
      fs.writeFileSync(path.join(C, "demande.json"), JSON.stringify({ date: "2026-12-10", graine: "abc", sujets: [{ sujet: "x", date: "2026-12-10", liens: [{ url: "https://www.youtube.com/shorts/abc", vues: 900000 }] }] }));
      const r = spawnSync("python3", ["outils/etat.py", "--compte", "c", "ecrire", chemin, JSON.stringify(ecrit)], { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_DEMANDE: "d1" } });
      expect(r.status, r.stdout + r.stderr).toBe(0); return { dit: r.stdout.trim(), liste: JSON.parse(fs.readFileSync(path.join(C, "etat.json"), "utf8"))[chemin] };
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  };
  const x = (titre: string, jour: number, o = {}) => ({ jour, heure: "19h30", titre, style: "dessin", preuve, ...o });
  it("le programme prolongé : la vidéo déplacée, celle retirée, celle ajoutée et celle commencée entre-temps restent, la suite s'ajoute", () => {
    // ce que Clap avait lu : A jour 1, B jour 2, C jour 3 ; depuis, A est tournée, B est retirée, C est passée au jour 9, et le client a ajouté D
    const avant = { plan: [x("A", 1, { faite: "a" }), x("B", 2, { supprimee: true }), x("C", 9), x("", 5, { par: "toi" })] };
    const { liste } = essai("plan", "prolonger_programme", avant, [x("A", 1), x("B", 2), x("C", 3), x("E", 4), x("F", 5)]);
    expect(liste.slice(0, 4)).toEqual(avant.plan); expect(liste.slice(4).map((y: any) => y.titre)).toEqual(["E", "F"]);
  });
  it("un changement demandé par message s'applique, à son rang, sans perdre une vidéo faite ; une entrée oubliée est gardée, et Clap le sait", () => {
    const avant = { plan: [x("A", 1, { faite: "a" }), x("B", 2), x("C", 3), x("D", 4)] };
    const { liste, dit } = essai("plan", "message", avant, [x("A", 8), x("B", 6), x("Autre sujet", 3, { par: "toi" })]);
    expect(liste.map((y: any) => [y.titre, y.jour, y.faite])).toEqual([["A", 1, "a"], ["B", 6, undefined], ["Autre sujet", 3, undefined], ["D", 4, undefined]]); expect(dit).toContain("1 vidéos du programme manquaient");
  });
  it("6 idées de plus : une idée utilisée le reste, une idée effacée entre-temps ne revient pas", () => {
    const i = (id: string, titre: string, o = {}) => ({ id, titre, style: "dessin", preuve, ...o });
    const { liste } = essai("idees", "autres_idees", { idees: [i("1", "Un", { utilisee: true })], idees_effacees: ["Deux"] }, [i("1", "Un"), i("2", "Deux"), i("3", "Trois")]);
    expect(liste.map((y: any) => [y.id, y.utilisee])).toEqual([["1", true], ["3", undefined]]);
    expect(essai("idees", "message", { idees: [i("1", "Un"), i("2", "Deux")] }, [i("2", "Deux")]).liste.map((y: any) => y.id)).toEqual(["2"]);   // « enlève l'idée 1 » : obéi
  });
  it("le premier programme d'une chaîne s'écrit tel quel", () => {
    const L = [x("A", 1), x("B", 2)]; expect(essai("plan", "prolonger_programme", {}, L)).toMatchObject({ dit: "ok", liste: L });
  });
});
