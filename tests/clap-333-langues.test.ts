import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Refonte (3.33) : une vidéo dans une autre langue (Clap Pilote) n'est plus jugée comme du français. Avant : la voix était réécoutée en
// français (« il manque des mots »), « todo » passait pour un oubli, l'écriture réclamait du français parlé et 10 accroches de plus à
// chaque traduction, et la troupe d'une chaîne en français remplaçait la voix d'une vidéo traduite.
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
const monter = (f: (d: string, C: string) => void) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-langue-"));
  try {
    fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (x) => !x.includes("__pycache__") });
    const C = path.join(d, "donnees/comptes/c"); fs.mkdirSync(C, { recursive: true });
    fs.writeFileSync(path.join(d, "donnees/comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "C" }] }));
    fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ videos: {}, ordre_videos: [], demandes: [] }));
    f(d, C);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
};
const py = (d: string, a: string[], env = {}) => spawnSync("python3", a, { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_SANS_MODAL: "1", ...env } });

describe("3.33 : les vidéos dans une autre langue", () => {
  const EN = ["A woman ruined her own cookies and got rich.", "Ruth Wakefield ran a small inn near Boston.", "That night the rule was simple: no melted chocolate left, so she broke a bar.", "The pieces sat in the oven and never melted.", "She served them, and people begged for the recipe.", "A big company called her, and her deal looked like a joke: chocolate for life."];
  const FR = ["Une femme rate ses biscuits et devient riche.", "Ruth Wakefield tenait une petite auberge.", "Ce soir-là, il manquait du chocolat fondu dans la cuisine.", "Les morceaux de tablette restaient entiers dans la pâte.", "Les clients demandaient la recette de ces biscuits.", "Une grande marque proposait ensuite un contrat à la cuisinière."];
  const ecrire = (P: string[], video: object, langue?: string) => {
    let r: any;
    monter((d, C) => {
      const V = path.join(C, "videos/v"); fs.mkdirSync(V, { recursive: true }); fs.writeFileSync(path.join(V, "texte.txt"), P.join(" ")); fs.writeFileSync(path.join(V, "texte_joue.txt"), P.join(" "));
      if (langue) fs.writeFileSync(path.join(V, "reglages.json"), JSON.stringify({ langue }));
      const relance = (i: number) => (i === 2 || i === 4 ? { relance: { type: "question", neuf: i === 2 ? "elle casse la tablette en morceaux faute de chocolat fondu" : "les clients réclament la recette de ses biscuits" } } : {});
      fs.writeFileSync(path.join(C, "etat.json"), JSON.stringify({ videos: { v: { id: "v", titre: "x", style: "dessin", duree: "courte", cree: "2026-12-22", texte: P.map((phrase, i) => ({ phrase, image: "i", ...relance(i) })), ...video } }, ordre_videos: ["v"], demandes: [] }));
      r = py(d, ["outils/ecriture.py", "--compte", "c", "--video", "v"]); expect(r.stderr).toBe("");
    });
    return r.stdout as string;
  };
  it("une traduction ne réclame ni accroches, ni calque, ni clarté, ni français parlé ; un texte français garde toutes ses règles", () => {
    const en = ecrire(EN, { traduction_de: "cookies" }, "en"), fr = ecrire(FR, {});
    for (const x of ["accroches.json", "calque", "clarté", "dictée", "deux points", "s’abonner"]) expect(en, x).not.toContain(x);
    expect(en, en).toContain("Le texte est prêt"); for (const x of ["accroches.json", "clarté", "dictée"]) expect(fr, x).toContain(x);
  });
  it("« subscribe » à la fin reste signalé, « it looked like » non ; une chaîne en anglais (pas une traduction) garde l'accroche jugée", () => {
    expect(ecrire([...EN.slice(0, 5), "Subscribe for more stories like this."], { traduction_de: "cookies" }, "en")).toContain("s’abonner");
    expect(ecrire(EN, {}, "en")).toContain("accroches.json manque");
  });
  it("« todo el mundo » n'est pas un passage oublié, « TODO : la description » si", () => {
    monter((d) => {
      const dit = (titre: string) => py(d, ["-c", `import sys, json; sys.path.insert(0, 'outils'); import verifier\nP = []; verifier.verifier_textes({'publication': {'titre': ${JSON.stringify(titre)}, 'description': 'x'}}, P); print(json.dumps(P))`]).stdout;
      expect(dit("Lo que todo el mundo ignora")).not.toContain("compl"); expect(dit("TODO : la description")).toContain("bloquant"); expect(dit("[À compléter : le titre]")).toContain("bloquant");
    });
  });
  it("la voix est transcrite et réécoutée dans la langue de la vidéo, sinon de la chaîne, sinon en français", () => {
    monter((d, C) => {
      const V = path.join(C, "videos/v"); fs.mkdirSync(V, { recursive: true }); fs.mkdirSync(path.join(d, "faux"));
      fs.writeFileSync(path.join(d, "faux/faster_whisper.py"), "class WhisperModel:\n    def __init__(self, *a, **k): pass\n    def transcribe(self, a, language=None, **k): print('langue', language); return [], None\n");
      const essai = (chaine: object | null, video: object | null) => {
        for (const [f, x] of [[path.join(C, "reglages.json"), chaine], [path.join(V, "reglages.json"), video]] as const) { if (x) fs.writeFileSync(f, JSON.stringify(x)); else fs.rmSync(f, { force: true }); }
        const r = py(d, ["-c", "import sys, pathlib, wave; sys.path[:0] = ['faux', 'outils']\nimport systeme, verifier\nd = pathlib.Path('donnees/comptes/c/videos/v')\nw = wave.open(str(d / 'voix.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b'\\0' * 64000); w.close()\nsysteme.pcm16 = lambda *a, **k: b'\\0' * 32000\nverifier.reecoute(d, '12', ['a'], 0, 1); verifier.reecoute_mots(d, 0, 1); print('fin', systeme.langue(d))"]);
        return r.stdout.trim().split("\n");
      };
      expect(essai(null, null)).toEqual(["langue fr", "langue fr", "fin fr"]); expect(essai({ langue: "es" }, null)).toEqual(["langue es", "langue es", "fin es"]);
      expect(essai({ voix: { id: "x" } }, { langue: "en" })).toEqual(["langue en", "langue en", "fin en"]);
    });
    expect(fs.readFileSync(path.join(KIT, "outils/prepare.py"), "utf8")).toContain("str(d / 'mots.json'), systeme.langue(d))");
  });
  it("une vidéo traduite garde la voix de sa langue quand la troupe de la chaîne change ; les autres suivent la troupe", () => {
    const bloc = S.slice(S.indexOf("function voixTroupePour"), S.indexOf("// ——— la musique composée")), etat: any = { troupe: [{ id: "q-lea", nom: "Léa", styles: ["dessin"] }], voix_chaine: null, demandes: [], videos: {
      "a-en": { id: "a-en", style: "dessin", texte: [{}], voix_video: "q-john", traduction_de: "a" }, b: { id: "b", style: "dessin", texte: [{}], voix_video: "q-vieille" } } };
    const R: any = { "a-en": { langue: "en", voix: { id: "q-john", nom: "John", moteur: "qwen" } }, b: { voix: { id: "q-vieille", moteur: "qwen" } } }, id = (f: string) => path.basename(path.dirname(f));
    const f = new Function("lire", "modifier", "voixGratuite", "reglagesDe", "dossier", "json", "ecrireJson", "fs", "path", "idSur", "P", "voixSurDisque", "journal", "lancerVoix", "voixPossibles", bloc + "\nreturn {realignerVoix};");
    const o = f(() => etat, (_c: string, g: any) => g(etat), () => true, () => ({ voix: { id: "q-lea", moteur: "qwen" } }), () => "/tmp/x", (g: string, x: any) => R[id(g)] ?? x, (g: string, x: any) => { R[id(g)] = x; }, { mkdirSync() {}, rmSync() {} }, path, () => true, { clapSansVoix: () => false }, () => null, () => {}, async () => ({}), () => []);
    expect(o.realignerVoix("c")).toEqual(["b"]); expect(R["a-en"].voix.id).toBe("q-john"); expect(etat.videos["a-en"].voix_video).toBe("q-john"); expect(R.b.voix.id).toBe("q-lea");
  });
  it("la langue d'une chaîne se range avec un outil (Clap Pilote) : le reste de ses réglages ne bouge pas ; Clap Créateur garde le français", () => {
    monter((d, C) => {
      const lire = () => JSON.parse(fs.readFileSync(path.join(C, "reglages.json"), "utf8"));
      expect(py(d, ["outils/etat.py", "langue", "en", "--compte", "c"])).toMatchObject({ status: 1 }); expect(fs.existsSync(path.join(C, "reglages.json"))).toBe(false);
      fs.mkdirSync(path.join(d, "app")); fs.writeFileSync(path.join(d, "app/auto.mjs"), ""); fs.writeFileSync(path.join(d, "donnees/reglages.json"), JSON.stringify({ prix_pour_1000_caracteres: 0.3 }));
      expect(py(d, ["outils/etat.py", "langue", "anglais", "--compte", "c"]).status).toBe(1); expect(py(d, ["outils/etat.py", "langue", "EN", "--compte", "c"]).stdout.trim()).toBe("ok"); expect(lire()).toEqual({ prix_pour_1000_caracteres: 0.3, langue: "en" });
      fs.writeFileSync(path.join(C, "reglages.json"), JSON.stringify({ voix: { id: "q-x" } })); py(d, ["outils/etat.py", "langue", "es", "--compte", "c"]); expect(lire()).toEqual({ prix_pour_1000_caracteres: 0.3, voix: { id: "q-x" }, langue: "es" });
    });
  });
  it("la traduction reçoit la partie « voix gratuite », et sa recette la propose avant une voix payante", () => {
    expect(S).toMatch(/\ttraduire: \[\.\.\.ECRITURE, \.\.\.MONTAGE, 'gratuite'/); const L = fs.readFileSync(path.join(KIT, "recettes/langues.md"), "utf8");
    expect(L.indexOf("une voix gratuite de")).toBeLessThan(L.indexOf("ses voix ElevenLabs")); expect(L).toContain("--langue <langue>"); expect(fs.readFileSync(path.join(KIT, "outils/voix_libre.py"), "utf8")).toContain("code = langue or langue_de(compte=compte)");
  });
});
