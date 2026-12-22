// Clap 3.12 (fabrique-videos/kit) : les 3 premières secondes de chaque vidéo (recettes/accroche.md). 10 accroches jugées par un
// autre Claude (outils/juge_accroches.py) ; outils/ecriture.py refuse un texte qui ne commence pas par une accroche notée 8 ou
// plus, une date d'abord, un chiffre inventé sur les gens ; outils/verifier.py mesure le départ de la voix et l'image 0.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const LEVIERS = ["curiosite", "orgueil", "toi", "renversement", "impossible", "enjeu", "fin_dabord", "frisson", "rire", "camp"];
const SENTIMENTS = ["la_fin", "moi", "menti", "frisson"];
const ACC = LEVIERS.map((l, i) => ({ texte: `Ce lac du Cameroun a tué 1 700 personnes en une nuit, version ${i}.`, ecran: "1 700 morts, aucun bruit", image: "le lac au petit matin", verrou: "Et personne n'a rien entendu.", levier: l, sentiment: SENTIMENTS[i % 4], mecanisme: "La fin d'abord" }));

function essai(o: { texte: string; accroches?: object[] | null; notes?: number[] | null; changer?: boolean; faits?: object[]; style?: string }) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-acc-"));
  const c = path.join(d, "donnees", "comptes", "essai"), v = path.join(c, "videos", "lac");
  fs.mkdirSync(v, { recursive: true });
  fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "essai", comptes: [{ id: "essai", nom: "Essai" }] }));
  fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [], ordre_videos: ["lac"], videos: { lac: { id: "lac", style: o.style || "dessin", duree: "courte", faits: o.faits || [] } } }));
  fs.writeFileSync(path.join(v, "texte.txt"), o.texte);
  fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true });
  const A = o.accroches === undefined ? ACC : o.accroches;
  if (A) fs.writeFileSync(path.join(v, "accroches.json"), JSON.stringify({ pepite: "Un lac a tué tout un village en silence.", accroches: A }));
  if (A && o.notes) {
    // le jugement comme l'écrit outils/juge_accroches.py (sa signature est celle de la liste jugée)
    const sig = spawnSync("python3", ["-c", "import sys,json;sys.path.insert(0,'outils');import juge_accroches as J;j=json.load(open(sys.argv[1]));print(J.signature(j['pepite'],j['accroches']))", path.join(v, "accroches.json")], { cwd: d, encoding: "utf8" }).stdout.trim();
    const notes = o.notes.map((n, i) => ({ n: i, note: n, criteres: [], defaut: "trop long", mieux: "" }));
    fs.writeFileSync(path.join(v, "accroches-jugement.json"), JSON.stringify({ signature: sig, notes, meilleures: notes.filter((x) => x.note >= 8).map((x) => x.n) }));
    if (o.changer) fs.writeFileSync(path.join(v, "accroches.json"), JSON.stringify({ pepite: "autre", accroches: A }));
  }
  return spawnSync("python3", ["outils/ecriture.py", "--compte", "essai", "--video", "lac"], { cwd: d, encoding: "utf8" }).stdout;
}
const BON = "Ce lac du Cameroun a tué 1 700 personnes en une nuit, version 0. Et personne n'a rien entendu. La suite de l'histoire.";

describe("l'accroche avant la voix (outils/ecriture.py)", () => {
  it("sans accroches.json, ou sans jugement : bloquant", () => {
    expect(essai({ texte: BON, accroches: null })).toContain("accroches.json manque");
    expect(essai({ texte: BON })).toContain("n’ont pas été jugées");
  });
  it("le texte commence par une accroche notée 8 ou plus : aucun problème d'accroche", () => {
    const out = essai({ texte: BON, notes: [9, 7, 6, 8, 5, 5, 5, 5, 5, 5] });
    expect(out).not.toContain("jugées");
    expect(out).not.toContain("notée");
    expect(out).not.toContain("accroches.json");
  });
  it("une accroche notée moins de 8, des accroches changées depuis le jugement : bloquant", () => {
    expect(essai({ texte: BON, notes: [6, 9, 9, 9, 5, 5, 5, 5, 5, 5] })).toContain("notée 6/10 par le juge");
    expect(essai({ texte: BON, notes: [9, 9, 9, 9, 9, 9, 9, 9, 9, 9], changer: true })).toContain("ont changé depuis leur jugement");
  });
  it("un texte qui ne reprend aucune accroche jugée : bloquant", () => {
    expect(essai({ texte: "Une tout autre phrase sans rapport avec le lac. Puis la suite.", notes: Array(10).fill(9) })).toContain("n’est aucune des accroches jugées");
  });
  it("une accroche avec « … » au milieu, reprise mot pour mot : reconnue (essai de la renoncule, 11 décembre 2026)", () => {
    const A = ACC.map((a, i) => (i === 0 ? { ...a, texte: "Ce lac du Cameroun a tué 1 700 personnes… et personne n'a rien entendu !" } : a));
    const out = essai({ texte: "Ce lac du Cameroun a tué 1 700 personnes… et personne n'a rien entendu ! La suite de l'histoire.", accroches: A, notes: Array(10).fill(9) });
    expect(out).not.toContain("n’est aucune des accroches jugées");
  });
  it("3.18 : une accroche sans sentiment, ou moins de 4 sentiments : à corriger", () => {
    const sans = essai({ texte: BON, accroches: ACC.map((a, i) => (i === 2 ? { ...a, sentiment: undefined } : a)), notes: Array(10).fill(9) });
    expect(sans).toContain("accroche 3 : « sentiment » manque");
    const pareil = essai({ texte: BON, accroches: ACC.map((a) => ({ ...a, sentiment: "moi" })), notes: Array(10).fill(9) });
    expect(pareil).toContain("1 sentiments différents : il en faut 4 au moins");
    expect(essai({ texte: BON, notes: Array(10).fill(9) })).not.toContain("sentiment");
  });
  it("moins de 10 accroches ou de 5 leviers : à corriger", () => {
    const out = essai({ texte: BON, accroches: ACC.slice(0, 4), notes: [9, 9, 9, 9] });
    expect(out).toContain("il en faut 10 au moins");
    expect(out).toContain("il en faut 5 au moins");
  });
  it("une date d'abord, une formule usée, un chiffre inventé sur les gens", () => {
    expect(essai({ texte: "En 1986, un lac a tué tout un village. Puis la suite." })).toContain("commence par une date");
    expect(essai({ texte: "Tu ne vas pas croire ce lac du Cameroun. Puis la suite." })).toContain("formule usée");
    const q = essai({ style: "quiz", texte: "Tu fais 5 sur 5 ? Seulement 2 % des gens trouvent tout. La suite." });
    expect(q).toContain("vraie enquête publiée");
    const vrai = essai({ style: "quiz", texte: "Tu fais 5 sur 5 ? Seulement 2 % des gens trouvent tout. La suite.", faits: [{ fait: "Un sondage publié : 2 % trouvent tout", sources: [{ nom: "Sondage", url: "https://exemple.org" }] }] });
    expect(vrai).not.toContain("vraie enquête publiée");
  });
});

describe("le juge (outils/juge_accroches.py)", () => {
  const py = (code: string) => spawnSync("python3", ["-c", `import sys;sys.path.insert(0,'outils');import juge_accroches as J;${code}`], { cwd: KIT, encoding: "utf8" }).stdout.trim();
  it("recalcule la note : 0 si la clarté ou la vérité ne valent pas 1", () => {
    expect(py("print(J.compter([1]*10))")).toBe("10.0");
    expect(py("print(J.compter([0.5]+[1]*9))")).toBe("0.0");
    expect(py("print(J.compter([1]*6+[0.5]+[1]*3))")).toBe("0.0");
    expect(py("print(J.compter([1,1,0.5,1,1,1,1,1,0.5,1]))")).toBe("9.0");
    // 3.18 : une accroche qui ne fait rien ressentir au juge a 0, même parfaite ; son rapport sans « sentiment » vaut 0
    expect(py("print(J.compter([1]*10, 0))")).toBe("0.0");
    expect(py("print(J.compter([1]*10, 1))")).toBe("10.0");
    expect(py("print(J.compter([1]*10, None if False else 0.5))")).toBe("0.0");
    expect(lire("outils/juge_accroches.py")).toContain("'note': compter(r.get('criteres') or [], r.get('sentiment', 0))");
  });
  it("passe par le serveur de Clap, réservé à ses outils", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("async 'POST /api/juge-accroches'(req, res)");
    expect(s).toContain("claudeTache(consigne + recettes, 'juge-' + v, null, 'juge')");
    // 3.33 : tout ce qu'il lui faut est dans sa consigne (tests/clap-333-consignes) : il ne reçoit plus celles de Clap
    expect(s).toContain("const C = neuf || type === 'juge' ? null : consignesPour(");
  });
});

describe("après le montage (outils/verifier.py) et le contrôleur", () => {
  it("mesure le départ de la voix dans voix_finale.wav", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-voix-"));
    const code = `import sys,wave,numpy as np,pathlib;sys.path.insert(0,'outils');import verifier as V
d=pathlib.Path(sys.argv[1]);sr=16000;t=np.arange(sr)/sr;a=np.concatenate([np.zeros(int(sr*0.6)),0.5*np.sin(2*np.pi*220*t)])
w=wave.open(str(d/'voix_finale.wav'),'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((a*32767).astype(np.int16).tobytes());w.close()
print(round(V.depart_voix(d),1))`;
    expect(spawnSync("python3", ["-c", code, d], { cwd: KIT, encoding: "utf8" }).stdout.trim()).toBe("0.6");
  });
  it("les 3 premières secondes à l'image deviennent bloquantes pour le contrôleur", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("5. Les 3 premières secondes (règles : recettes/accroche.md");
    expect(s).not.toContain("Ce point-là est toujours un conseil (« a_regarder ») : il ne bloque jamais la vidéo.");
  });
});

describe("la recette, les consignes, les jeux et la page", () => {
  const r = lire("recettes/accroche.md");
  it("la recette a une fiche pour chaque style et chaque sujet", () => {
    const styles = [...lire("recettes/styles.md").matchAll(/^\| `([a-z_0-9]+)` \| [^|]*\| /gm)].map((m) => m[1]);
    expect(styles.length).toBeGreaterThan(30);
    for (const s of [...new Set(styles)]) expect(lire(`recettes/styles/${s}.md`), s).toContain("## Le début");   // 3.33 : chaque style a sa fiche, avec son début
    const sujets = [...lire("recettes/categories.md").matchAll(/^\| `([a-z]+)` \| /gm)].map((m) => m[1]);
    expect(sujets.length).toBe(52);
    const pepites = lire("recettes/categories.md").split("## Où chercher la pépite")[1];
    for (const s of sujets) expect(pepites, s).toContain("- `" + s + "` :");
    const j = lire("recettes/juge-accroches.md");
    expect(j).toContain("## 1. Le sentiment d'abord"); expect(j).toContain("## 2. Les 10 points");
    expect(j).toContain("**Une accroche qui n'a pas 1 aux points 1 (claire) et 7 (vraie) a 0**");
    expect(r).toContain("`recettes/juge-accroches.md`");
  });
  it("les consignes envoient vers la recette et le juge", () => {
    const c = lire("CLAUDE.md");
    expect(c).toContain("outils/juge_accroches.py");
    expect(c).toContain("**Les 3 premières secondes : le plus important de toute la vidéo**");
    expect(c).not.toContain("accroches.txt");
    expect(lire("recettes/ecriture.md")).toContain("**Tout est dans `recettes/accroche.md`");
  });
  it("les jeux : le défi en entier dès l'image 0, et sous lui ce qui pique (plus de pastilles)", () => {
    const q = lire("moteur/src/formats/quiz.tsx");
    expect(q).not.toContain("PointsDefi");
    expect(q).toContain("k = ressort(t, -0.4, 200, 12)");
    expect(q).toContain("<PiqueDefi total={total} chances={chances} pique={pique}");
    expect(lire("moteur/src/formats/emojis.tsx")).toContain("k = ressort(t, -0.4, 200, 12)");
    expect(lire("moteur/src/formats/emojis.tsx")).toContain("<PiqueDefi total={total} pique={pique}");
    expect(lire("moteur/src/formats/intrus.tsx")).toContain("<PiqueDefi total={total} chances={chances} pique={pique}");
    expect(lire("recettes/jeux.md")).toContain("**Sous le défi, ce qui pique, et qui est vrai**");
    expect(lire("recettes/jeux.md")).toContain("**la vraie chance au hasard** quand elle se calcule");
  });
  it("la chance au hasard : la même dans le moteur et dans le contrôle, recalculée à partir des questions", () => {
    expect(lire("moteur/src/formats/base.tsx")).toContain("export const chanceAuHasard");
    const py = (code: string) => spawnSync("python3", ["-c", `import sys;sys.path.insert(0,'outils');import verifier as V;${code}`], { cwd: KIT, encoding: "utf8" }).stdout.trim();
    expect(py("print(V.chance_au_hasard([3]*5))")).toBe("0,4 %");
    expect(py("print(V.chance_au_hasard([4]*3))")).toBe("2 %");
    expect(py("print(V.chance_au_hasard([12]*4))")).toBe("1 chance sur 20 736");
    const plans = `[0,3,()=> <IntroQuiz total={3} chances={3} />],[3,5,()=> <Quiz numero={1} choix={['a', 'b', "c'd"]} bonne={1} />],[5,7,()=> <Quiz choix={['a','b','c']} />],[7,9,()=> <VraiFaux affirmation="x" reponse={true} />]`;
    const essai = (p: string, texte: string) => py(`import json;P=[];V.verifier_pique('quiz',${JSON.stringify(p)},${JSON.stringify(texte)},P);print(json.dumps(P,ensure_ascii=False))`);
    expect(essai(plans, "x")).toContain("la chance au hasard est fausse");
    const juste = plans.replace("chances={3}", "chances={[3,3,2]}");
    expect(essai(juste, "Tu fais 3 sur 3 ? Au hasard, tu as 6 % de chances.")).toBe("[]");
    expect(essai(juste, "Tu fais 3 sur 3 ? Au hasard, tu as 2 % de chances.")).toContain("la vraie chance au hasard est 6 %");
    expect(essai(plans.replace(" chances={3}", ""), "x")).toContain("ne pique pas");
  });
  it("la page : la note du juge sur chaque accroche, et le « % qui restent » des résultats", () => {
    const p = lire("app/page.html");
    expect(p).toContain("notée ${String(x.note).replace('.', ',')}/10");
    expect(p).toContain("reste: val('r_reste_' + id, '')");
  });
});

describe("les vidéos d'aide de chaque écran (3.12)", () => {
  it("onze vidéos, de 11 à 21, chacune rangée dans Clap et légère", () => {
    const p = lire("app/page.html");
    expect(p).toContain("const AIDES = [");
    expect(p).toContain("const AIDE_ECRAN = {Plateau: 11, Programme: 13, Bobines: 14, Coulisses: 15};");
    expect(p).toContain("const AIDE_COULISSES = {chaine: 16, videos: 17, diffusion: 18, argent: 19, nouveautes: 20, aide: 21};");
    expect(p).toContain("const serieGuide = (n) => (n >= 11 ? AIDES : guideListe());");
    for (let n = 11; n <= 21; n++) {
      expect(p, String(n)).toContain(`{n: ${n}, titre:`);
      const f = path.join(KIT, "app/guide", `guide-${n}.mp4`);
      expect(fs.existsSync(f), f).toBe(true);
      expect(fs.statSync(f).size).toBeLessThan(12 * 1024 * 1024);
    }
  });
});

describe("3.18 : une accroche part d'une chose que tout le monde connaît (« ça veut rien dire et c'est pas commun »)", () => {
  it("3.18 : le sentiment d'abord, dit comme un pote, dans la recette, le juge et les consignes", () => {
    const r = lire("recettes/accroche.md");
    expect(r).toContain("## 0. Le sentiment d'abord : ce qui arrête le pouce");
    const R = lire("recettes/juge-accroches.md");   // 3.33 : la table des sentiments est dans la recette du juge, que l'auteur lit aussi
    for (const x of ["`menti`", "`moi`", "`la_fin`", "`envie`", "`boulette`", "`sourire`"]) expect(R).toContain("| " + x + " |");
    expect(r).toContain("**Dite comme un pote**");
    expect(r).toContain("**Il reste sur le sujet de la vidéo**");
    const j = lire("outils/juge_accroches.py");
    expect(j).toContain("Écris ce que tu as RESSENTI à la première seconde");
    expect(R).toContain("**dite comme un pote** qui raconte");
    expect(j).toMatch(/"ressenti": "ce que j'ai ressenti à la première seconde/);
    expect(lire("CLAUDE.md")).toContain("**Le sentiment d'abord** (règle du propriétaire");
  });
  it("le juge et la recette mettent 0 en clarté à une question sur un problème que seuls les connaisseurs ont vu", () => {
    const R = lire("recettes/juge-accroches.md"), claire = R.slice(R.indexOf("1. **Claire**"), R.indexOf("2. **Concrète**"));
    expect(claire).toContain("Vaut 0 :");
    expect(claire).toMatch(/une question sur un problème que seuls les connaisseurs ont déjà vu/);
    expect(claire).toMatch(/Elle part d'une chose que tout le monde a vue ou vécue, ou d'un fait étonnant dit en clair/);
  });

  it("3.21 : un chiffre ou une durée sans dire à quoi il se rapporte (« dix minutes de quoi ? ») vaut 0 en clarté", () => {
    const R = lire("recettes/juge-accroches.md"), claire = R.slice(R.indexOf("1. **Claire**"), R.indexOf("2. **Concrète**"));
    expect(claire).toMatch(/un chiffre ou une durée dont la phrase ne dit pas à quoi il se rapporte .* même si la suite l'explique/);
    expect(claire).toMatch(/Un juge qui écrit qu'il faudra « vite préciser » un mot de la phrase lui met 0 ici/);
  });
});

describe("3.18 : l'image d'une accroche ne bloque plus quand l'atelier garde la vidéo d'une autre chaîne", () => {
  it("apercu.py vide les plans laissés dans l'atelier avant de remplacer les dessins de la chaîne", () => {
    const a = lire("outils/apercu.py");
    const i = a.indexOf("(C / 'plans.tsx').write_text(");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(a.indexOf("shutil.rmtree(C / 'style')"));
    expect(a).toMatch(/export const PLANS: \[number, number, React\.FC\]\[\] = \[\];/);
    expect(lire("outils/rendu.py")).toMatch(/shutil\.copy\(D \/ 'plans\.tsx', C \/ 'plans\.tsx'\)/);
  });
});
