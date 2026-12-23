// Clap 3.25 (« toutes les vidéos ne passent plus, on doit tout le temps les refaire ») : le contrôleur n'envoie plus en
// correction ce qui demande une nouvelle voix payante (la carte attend le client), la clarté et les relances restent bloquantes
// (on corrige la cause, on ne contourne pas), et la fin de la vidéo (1,5 à 2,5 s après le dernier mot) est réglée par le rendu.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const C = new Function("fs", "path", S.slice(S.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), S.indexOf("async function controler(")).replace(/export /g, "")
  + "; return {voixGratuiteFaite, demandeVoix, resumeNouvelleVoix};")(fs, path);

describe("Clap 3.25 : le contrôleur ne demande plus une correction impossible", () => {
  it("reconnaît ce qui ne se corrige qu'avec une nouvelle voix", () => {
    expect(C.demandeVoix({ source: "relecteur", nouvelle_voix: true, quoi: "x" })).toBe(true);
    expect(C.demandeVoix({ source: "relecteur", quoi: "texte coupé à 12 s" })).toBe(false);
    expect(C.demandeVoix({ source: "auto", quoi: "la voix ne dit pas : « le pont »" })).toBe(true);
    expect(C.demandeVoix({ source: "auto", quoi: "la voix dit en trop (répétition ?) : « le »" })).toBe(true);
    expect(C.demandeVoix({ source: "auto", quoi: "le nombre « 1932 » n'est pas entendu tel quel (on entend « mille »)" })).toBe(true);
    expect(C.demandeVoix({ source: "auto", quoi: "écran vide pendant 0.2 s" })).toBe(false);
  });
  it("une voix gratuite se reconnaît à son voix_libre.json", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-ctl-"));
    expect(C.voixGratuiteFaite(d)).toBe(false);
    fs.writeFileSync(path.join(d, "voix_libre.json"), "{}");
    expect(C.voixGratuiteFaite(d)).toBe(true);
    // 3.33 : une voix ElevenLabs choisie depuis se paie : la correction ne doit jamais la refaire comme une voix gratuite
    fs.writeFileSync(path.join(d, "reglages.json"), JSON.stringify({ voix: { id: "q-pince", nom: "Pince", moteur: "qwen" } }));
    expect(C.voixGratuiteFaite(d)).toBe(true);
    fs.writeFileSync(path.join(d, "reglages.json"), JSON.stringify({ voix: { id: "MBIQRZjHPU6xEjGuB3b8", nom: "Paul" } }));
    expect(C.voixGratuiteFaite(d)).toBe(false);
  });
  it("une voix payée qui arrive efface la trace de la voix gratuite d'avant", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-ctl-"));
    fs.mkdirSync(path.join(d, "prises")); fs.writeFileSync(path.join(d, "voix_libre.json"), "{}"); fs.writeFileSync(path.join(d, "prises", "a.npz"), "x");
    PY(`import voix; voix.enregistrer(${JSON.stringify(path.join(d, "voix.mp3"))}, b'son')`);
    expect(fs.readdirSync(d)).toEqual(["voix.mp3"]);
  });
  it("le message au client dit pourquoi la vidéo attend, et ce qu'il peut faire", () => {
    const r = C.resumeNouvelleVoix([{ quoi: "la date du naufrage est fausse" }]);
    expect(r).toMatch(/^Ce problème ne se corrige qu’en changeant des mots dits/);
    expect(r).toMatch(/la date du naufrage est fausse/);
    expect(r).toMatch(/« Elle me va comme ça »/);
    expect(r).toMatch(/« Refaire avec une nouvelle voix »/);
    expect(C.resumeNouvelleVoix([{ quoi: "a" }, { quoi: "b" }])).toMatch(/^Ces problèmes ne se corrigent/);
  });
  it("pour de vrai : une faute qui demande d'autres mots attend le client avec une voix payante, part en correction avec une voix gratuite", async () => {
    const i = S.indexOf("async function controler(");
    const code = S.slice(S.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S.slice(i, S.indexOf("\n}\n", i) + 3);
    const lancer = async (gratuite: boolean) => {
      const etat: any = { videos: { v1: { id: "v1" } }, demandes: [] };
      const relecture = { ok: false, resume: "r", problemes: [{ gravite: "bloquant", quoi: "la date dite est fausse", nouvelle_voix: true }] };
      const f = new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
        code + "; return controler;")(
        (_c: string, fn: any) => fn(etat), () => {}, async () => ({ code: 0, err: "" }),
        (f: string) => (f.endsWith("verification.json") ? { problemes: [], planches: [] } : relecture),
        { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: (p: string) => gratuite && p.endsWith("voix_libre.json") }, "/r", async () => ({}), () => "", () => {}, { postes: new Map() }, () => {}, "python", () => "id", () => "/d", 2, 5);
      await f({ c: "c", v: { ...etat.videos.v1 }, s: { video: "1", textes: "t" }, partiel: false }, {});
      return { k: etat.videos.v1.controle, demandes: etat.demandes };
    };
    const payante = await lancer(false);
    expect(payante.k.statut).toBe("bloquee");
    expect(payante.k.resume).toMatch(/la date dite est fausse/);
    expect(payante.demandes.length).toBe(0);
    const libre = await lancer(true);
    expect(libre.k.statut).toBe("correction");
    expect(libre.demandes[0].message).toMatch(/la date dite est fausse/);
    expect(libre.demandes[0].message).toMatch(/La voix de cette vidéo est gratuite/);
  });
  it("le contrôle : voix payante → la carte attend tout de suite le client ; voix gratuite → corrigée avec la voix refaite", () => {
    expect(S).toMatch(/const aCorriger = gratuite \? graves : sansVoix;/);
    expect(S).toMatch(/if \(!aCorriger\.length\) return maj\(\{\.\.\.base, statut: 'bloquee', tours, resume: resumeNouvelleVoix\(aVoix\)\}\);/);
    expect(S).toMatch(/La voix de cette vidéo est gratuite : pour un problème qui demande d'autres mots/);
    expect(S).toMatch(/Ne touche pas aux mots dits : \$\{aVoix\.length\} autre\(s\) problème\(s\) demandent une nouvelle voix payante/);
  });
  it("le relecteur : clarté et relances restent bloquantes (on corrige, on ne contourne pas) ; il dit ce qui demande une nouvelle voix", () => {
    expect(S).toMatch(/un mot qu'un inconnu ne comprend pas : bloquant/);
    expect(S).toMatch(/ou une relance qui redit ce qu'on savait déjà = bloquant/);
    expect(S).not.toMatch(/« a_regarder » \(3\.25/);
    expect(S).toMatch(/"nouvelle_voix": true seulement si le corriger oblige à changer les mots dits/);
    expect(S).toMatch(/\.\.\.\(p\.nouvelle_voix === true \? \{nouvelle_voix: true\} : \{\}\)/);
  });
});

describe("Clap 3.25 : la fin réglée par le rendu", () => {
  const essai = (duree: number, plans: string) => PY(`import rendu, pathlib, tempfile
d = pathlib.Path(tempfile.mkdtemp())
(d / 'minutage.json').write_text(json.dumps({'mots': [{'w': 'Bonjour', 's': 0.1, 'e': 0.6}, {'w': 'fin', 's': 9.0, 'e': 10.0}]}))
(d / 'voix_finale.wav').write_bytes(b'')
(d / 'plans.tsx').write_text("""export const PLANS = [\\n  [0, ${plans}, () => null],\\n];""")
(d / 'config.json').write_text(json.dumps({'duree': ${duree}, 'couverture': 3, 'niveaux': {'musique': 0.5}}))
c = rendu.fin_juste(d, json.loads((d / 'config.json').read_text()))
b = json.loads((d / 'config.json').read_text())
print(c['duree'], b['duree'], b['niveaux']['musique'])`).split("\n").pop();
  it("trop courte (0,7 s après le dernier mot) : allongée à 1,8 s, gardée dans config.json, sans toucher au reste", () => {
    expect(essai(10.7, "10.7")).toBe("11.8 11.8 0.5");
  });
  it("trop longue (4 s) sans plan après la voix : ramenée à 2 s ; avec un carton de fin après la voix : gardée", () => {
    expect(essai(14, "14")).toBe("12.0 12.0 0.5");
    const avecCarton = PY(`import rendu, pathlib, tempfile
d = pathlib.Path(tempfile.mkdtemp())
(d / 'minutage.json').write_text(json.dumps({'mots': [{'w': 'fin', 's': 9.0, 'e': 10.0}]}))
(d / 'voix_finale.wav').write_bytes(b'')
(d / 'plans.tsx').write_text("export const PLANS = [\\n  [0, 11, () => null],\\n  [11, 14, () => null],\\n];")
(d / 'config.json').write_text(json.dumps({'duree': 14}))
print(rendu.fin_juste(d, {'duree': 14})['duree'])`).split("\n").pop();
    expect(avecCarton).toBe("14");
  });
  it("juste (1,8 s) : rien ne change ; sans voix : rien ne change", () => {
    expect(essai(11.8, "11.8")).toBe("11.8 11.8 0.5");
    const sansVoix = PY(`import rendu, pathlib, tempfile
d = pathlib.Path(tempfile.mkdtemp())
(d / 'config.json').write_text(json.dumps({'duree': 14}))
print(rendu.fin_juste(d, {'duree': 14})['duree'])`).split("\n").pop();
    expect(sansVoix).toBe("14");
  });
  it("le contrôle ne compte plus la fin voulue (après le dernier mot) comme une image figée ou un trou de rythme", () => {
    const r = PY(`import verifier, pathlib, tempfile
d = pathlib.Path(tempfile.mkdtemp())
(d / 'minutage.json').write_text(json.dumps({'mots': [{'w': 'fin', 's': 26.0, 'e': 27.04}]}))
z = verifier.fin_tenue({}, d, 'dessin', 28.9)
print(json.dumps([[round(p['t'], 2), round(p['duree'], 2)] for p in z]), verifier.fin_tenue({'sans_voix': True}, d, 'dessin', 28.9), verifier.trous_rythme([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24.9], 28.9, z), verifier.trous_rythme([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24.9], 28.9))`).split("\n").pop();
    expect(r).toBe("[[27.04, 1.86]] [] [] [(24.9, 4.0)]");
    const V = lire("outils/verifier.py");
    // 3.29 : chaque contrôle passe par essayer() (un contrôle qui plante ne fait plus perdre les autres) : mêmes appels, mêmes valeurs
    expect(V).toMatch(/calmes = pauses \+ \(essayer\(P, 'la fin', fin_tenue, v, d, style, duree, defaut=\[\]\) or \[\]\)/);
    expect(V).toMatch(/essayer\(P, 'le rythme de l’image', verifier_rythme, V, style, lire_json\(d \/ 'config\.json', \{\}\) or \{\}, calmes, P\)/);
    expect(V).toMatch(/essayer\(P, 'l’image', verifier_image, V, P, [^\n]*pauses=calmes\)/);
  });
  it("le film : le dernier plan tient jusqu'à la fin, jamais d'écran vide au bout", () => {
    const F = lire("moteur/src/Film.tsx");
    expect(F).toMatch(/const FIN_PLANS = Math\.max\(0, \.\.\.\(PLANS as \[number, number, unknown\]\[\]\)\.map\(\(p\) => p\[1\]\)\);/);
    expect(F).toMatch(/b >= FIN_PLANS - 0\.05 \? Math\.max\(fr\(b\), DUREE\) : fr\(b\)/);
    expect(lire("outils/rendu.py")).toMatch(/cfg = fin_juste\(D, cfg\)/);
  });
  it("les consignes : la voix gratuite se refait dans une correction, la fin n'est plus réglée à la main", () => {
    const K = lire("CLAUDE.md");
    expect(K).toMatch(/\*\*Une voix gratuite\*\* \(la vidéo a son `voix_libre\.json`\) ne coûte rien/);
    expect(K).toMatch(/`outils\/rendu\.py` lui-même/);
  });
  it("la note de la version le dit au client, sans un mot technique", () => {
    const N = lire("vendeur/notes.txt").split("\n").find((l) => l.startsWith("3.25 —")) || "";
    expect(N).toMatch(/Tes vidéos passent beaucoup plus souvent le contrôle du premier coup/);
    expect(N).toMatch(/Avec une voix gratuite, Clap refait lui-même la voix pour corriger\./);
  });
});
