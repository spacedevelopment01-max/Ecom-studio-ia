// Clap 3.17 : la demande d'abord (seulement des sujets qui ont déjà cartonné, chacun avec sa preuve), les démonstrations
// refusées seulement dans leur style, les grandes affaires criminelles (présomption d'innocence), le défi des jeux en haut
// de la première question.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });
const PYJ = (code: string) => JSON.parse(PY(`import sys, json; sys.path.insert(0, 'outils')\n${code}`).trim().split("\n").pop()!);

/** un dossier de chaîne factice avec sa carte de la demande */
function chaine(sujets: object[]) {
  const d = mkdtempSync(join(tmpdir(), "clap317-"));
  writeFileSync(join(d, "demande.json"), JSON.stringify({ date: "2026-12-10", graine: "abc", sujets }));
  return d;
}
const CARTE = [
  { sujet: "Affaire Dutroux", score: 73, niveau: "très forte", wikipedia: { fr: { titre: "Affaire Dutroux", vues_mois: 9749 }, en: null }, liens: [] },
  { sujet: "Le Titanic", score: 60, niveau: "forte", wikipedia: {}, liens: [{ url: "https://www.youtube.com/shorts/x", vues: 2400000 }] },
  { sujet: "Un lien seul", score: 10, niveau: "faible", wikipedia: {}, liens: [{ url: "https://www.tiktok.com/@a/video/1", vues: null }] },
];
const sansPreuve = (d: string, chemin: string, v: unknown, e: object = {}) =>
  PYJ(`import etat\nprint(json.dumps(etat.sans_preuve(${JSON.stringify(chemin)}, json.loads(${JSON.stringify(JSON.stringify(v))}), json.loads(${JSON.stringify(JSON.stringify(e))}), ${JSON.stringify(d)})))`) as [string, string][];

describe("1. Chaque proposition de Clap porte sa preuve", () => {
  const d = chaine(CARTE);
  it("refuse une idée sans preuve, ou dont le sujet n'est pas prouvé dans la carte", () => {
    const r = sansPreuve(d, "idees", [
      { id: "a", titre: "Sans preuve" },
      { id: "b", titre: "Sujet absent", preuve: { sujet: "La vie des fourmis" } },
      { id: "c", titre: "Un seul lien sans vues", preuve: { sujet: "Un lien seul" } },
    ]);
    expect(r.map((x) => x[0])).toEqual(["Sans preuve", "Sujet absent", "Un seul lien sans vues"]);
    expect(r[0][1]).toContain("pas de preuve");
  });
  it("accepte une idée dont une vidéo a cartonné (100 000 vues lues) ; Wikipédia seul ne prouve plus rien (relecture de l'audit)", () => {
    expect(sansPreuve(d, "idees", [
      { id: "b", titre: "La dernière heure du Titanic", preuve: { sujet: "Le Titanic" } },
    ])).toEqual([]);
    expect(sansPreuve(d, "idees", [
      { id: "a", titre: "Le détail que l'enquête a raté", preuve: { sujet: "affaire  dutroux", angle: "le détail raté" } },
    ]).map((x: any) => x[0])).toEqual(["Le détail que l'enquête a raté"]);
  });
  it("ne regarde que les nouvelles propositions (les anciennes idées, les idées utilisées et les programmes déjà écrits passent)", () => {
    const e = { idees: [{ id: "x", titre: "Ancienne idée" }], plan: [{ jour: 1, heure: "18h", titre: "Vieux plan" }] };
    expect(sansPreuve(d, "idees", [{ id: "x", titre: "Ancienne idée" }, { id: "y", titre: "Tournée", utilisee: true }], e)).toEqual([]);
    expect(sansPreuve(d, "plan", [{ jour: 1, heure: "18h", titre: "Vieux plan" }, { jour: 2, heure: "18h", titre: "Nouveau" }], e).map((x) => x[0])).toEqual(["Nouveau"]);
  });
  it("à la mise en route, seules les 3 premières idées sont vérifiées", () => {
    expect(sansPreuve(d, "bande_annonce", { noms: [], premieres: [{ id: "p", titre: "Sans preuve" }] }).length).toBe(1);
    expect(sansPreuve(d, "bande_annonce.noms", [{ nom: "X" }])).toEqual([]);
  });
  it("l'état refuse d'écrire, et une vidéo choisie par Clap doit aussi avoir sa preuve", () => {
    const t = lire("outils/etat.py");
    expect(t).toContain("sans_preuve(a[1], v, e, F.parent)");
    expect(t).toContain("sans_preuve('idees', [nouveau], e, F.parent)");
  });
});

describe("1 bis. Les démonstrations de Clap : refusées seulement dans leur style", () => {
  const pris = (texte: string, style?: string) => PYJ(`import etat\nprint(json.dumps(etat.sujet_pris(${JSON.stringify(texte)}${style ? `, ${JSON.stringify(style)}` : ""})))`);
  it("le même sujet dans le même style est refusé, dans un autre style il est permis", () => {
    expect(pris("Les bonbons de chaque pays", "chaquepays")).not.toBeNull();
    expect(pris("Les bonbons de chaque pays", "quiz")).toBeNull();
    expect(pris("La bête du Gévaudan", "dossier")).not.toBeNull();
    expect(pris("La bête du Gévaudan", "dessin")).toBeNull();
  });
  it("le fichier dit pourquoi, chaque démonstration a ses styles, et le serveur suit la même règle", () => {
    const j = JSON.parse(lire("recettes/sujets-pris.json"));
    expect(j.sujets.every((s: any) => Array.isArray(s.styles) && s.styles.length)).toBe(true);
    expect(j.pourquoi).toContain("style");
    expect(lire("app/serveur.mjs")).toContain("sujetPris([x.titre, x.accroche, x.sujet].join(' '), x.style)");
  });
});

describe("1 ter. Une seule règle partout : la demande d'abord", () => {
  it("les anciennes règles (« jamais les histoires les plus vues », recherche qui écarte les succès) ont disparu", () => {
    for (const f of ["CLAUDE.md", "recettes/ecriture.md", "recettes/accroche.md", "recettes/series.md", "recettes/styles/peur.md", "recettes/categories.md"]) {
      const t = lire(f);
      expect(t, f).not.toMatch(/histoires les plus vues/);
      expect(t, f).not.toMatch(/vidéos à succès (le|la) racontent déjà/);
      expect(t, f).not.toMatch(/trop connue/);
    }
  });
  it("la recette de la demande donne la règle du propriétaire, le budget de recherches et sa raison", () => {
    const t = lire("recettes/demande.md");
    expect(t).toContain("Il ne doit jamais aller chercher un sujet qui n'a jamais");
    expect(t).toContain("20 recherches au plus");
    expect(t).toContain("6 recherches au plus");
    expect(t).toContain("limites de l'abonnement Claude");
    expect(t).toContain("Jamais une copie");
    const c = lire("CLAUDE.md");
    expect(c).toContain("Seulement des sujets qui ont déjà cartonné");
    for (const ligne of ["`autres_idees`", "`tendances`", "`prolonger_programme`"])
      expect(c.split("\n").find((l) => l.startsWith("| " + ligne)), ligne).toMatch(/preuve/);
    for (const t of ["nouvelle_video", "bande_annonce"]) expect(c.split(/\n(?=## )/).find((b) => b.startsWith("## Demande `" + t + "`")), t).toMatch(/`preuve`/);   // 3.33 : une partie à elle
  });
  it("la page montre la preuve de chaque idée et la carte de la chaîne", () => {
    const p = lire("app/page.html");
    expect(p).toContain("function preuveIdee(x)");
    expect(p).toContain("Ce que le public regarde déjà");
    expect(p).not.toContain("Prises dans le territoire de ta chaîne");
  });
});

describe("1 quater. Le résumé de la carte pour la page", () => {
  it("range les sujets dans l'ordre de la chaîne, sans chiffre inventé", () => {
    // la fonction est extraite du serveur (le charger entier le démarrerait)
    const src = lire("app/serveur.mjs");
    const a = src.indexOf("const milliers = (n)"), b = src.indexOf("/** une erreur montrée au client");
    const resumeDemande = new Function(src.slice(a, b).replace("export function", "function") + "\nreturn resumeDemande;")();
    const r = resumeDemande({ date: "2026-12-10", sujets: [{ sujet: "B", rang: 2, niveau: "forte" }, { sujet: "A", rang: 1, niveau: "très forte", wikipedia: { fr: { vues_mois: 12000 } }, videos: { videos: 40, createurs: 25 } }] });
    expect(r.sujets.map((x: any) => x.sujet)).toEqual(["A", "B"]);
    expect(r.sujets[0].resume).toBe("12 k lectures Wikipédia par mois · 40 vidéos de 25 créateurs");
    expect(r.sujets[1].resume).toBe("");
    expect(resumeDemande(null)).toBeNull();
  });
});

describe("3. Les grandes affaires criminelles", () => {
  const regles = (t: string, affaire?: object) =>
    PYJ(`import ecriture\nprint(json.dumps(ecriture.regles_sujet('crimes', ${JSON.stringify(t)}, ${affaire ? `json.loads(${JSON.stringify(JSON.stringify(affaire))})` : "None"})))`) as { gravite: string; quoi: string }[];
  it("une affaire pas jugée : personne n'est présenté comme coupable", () => {
    const r = regles("Ce soir-là, il a tué sa femme et ses quatre enfants.", { jugee: false });
    expect(r.some((x) => x.gravite === "bloquant" && x.quoi.includes("présomption"))).toBe(true);
  });
  it("une affaire pas jugée bien écrite passe (soupçonné, selon l'enquête, mort avant son procès)", () => {
    const t = "Le financier, soupçonné de trafic de mineures, est mort en prison avant son procès. Selon l’enquête, des dizaines de jeunes filles ont été abusées. Les enquêteurs cherchent encore qui savait.";
    expect(regles(t, { jugee: false, decision: "mort avant son procès" })).toEqual([]);
  });
  it("une affaire jugée dit « condamné pour », et passe", () => {
    expect(regles("Il a été condamné pour l'enlèvement de six enfants. Il a enlevé des enfants entre 1995 et 1996.", { jugee: true })).toEqual([]);
  });
  it("aucun détail sexuel, et l'état de l'affaire est demandé", () => {
    expect(regles("Il y a eu des actes sexuels sur les victimes.", { jugee: true }).some((x) => x.quoi.includes("détail sexuel"))).toBe(true);
    expect(regles("Une disparition jamais résolue.").some((x) => x.quoi.includes("\"jugee\""))).toBe(true);
  });
  it("la règle est la même dans les recettes, le CLAUDE.md et le contrôleur", () => {
    const c = lire("recettes/categories.md");
    expect(c).toContain("article 9-1 du Code civil");
    expect(c).toContain("jugée ou non");
    expect(c).not.toContain("Rien sur une affaire pas encore jugée");
    expect(lire("app/choix.js")).toContain("présomption d’innocence");
    expect(lire("CLAUDE.md")).toContain("présomption d'innocence");
    expect(lire("CLAUDE.md")).not.toContain("rien sur une affaire pas encore jugée");
  });
});

describe("4. Le défi des jeux reste en haut de la première question", () => {
  it("les quatre jeux acceptent `defi` et le montrent déjà net à la première image", () => {
    expect(lire("moteur/src/formats/base.tsx")).toContain("export const BandeauDefi");
    // 3.33 : quatre dans quiz.tsx, le quiz et le vrai ou faux ont chacun deux pages (avec une image au milieu du jeu, ou sans)
    // 26 décembre 2026 : une seule page de jeu (PageJeu) pour le quiz et le vrai ou faux, avec ou sans image : le défi y est écrit une fois
    for (const f of ["quiz.tsx", "emojis.tsx"]) expect(lire("moteur/src/formats/" + f).split("<BandeauDefi").length - 1, f).toBe(1);
    expect(lire("moteur/src/formats/quiz.tsx").split("<PageJeu J={J} defi={defi}").length - 1).toBe(2);
    expect(lire("moteur/src/formats/intrus.tsx")).toContain("defi={defi}");
  });
});

describe("5. Quelque chose change à l'image toutes les 1,5 à 2 s", () => {
  it("le contrôleur trouve un passage de plus de 3,5 s sans rien de nouveau, mais pas le temps de répondre d'un jeu", () => {
    // 10 images par seconde, 12 s : l'image change à 1 s, 2 s, 3 s, puis plus rien jusqu'à 12 s
    const r = PYJ(`import numpy as np, verifier as V
F = np.zeros((120, 128, 72), np.float32)
for k, a in enumerate((10, 20, 30)): F[a:] = 60 * (k + 1)
t = V.changements(F, 10)
print(json.dumps([[round(x, 1) for x in t], [[round(a, 1), round(n, 1)] for a, n in V.trous_rythme(t, 12)], [[round(a, 1), round(n, 1)] for a, n in V.trous_rythme(t, 12, [{'t': 4, 'duree': 4}])], [[round(a, 1), round(n, 1)] for a, n in V.trous_rythme(t, 12, [{'t': 4, 'duree': 6}])]]))`);
    expect(r[0]).toEqual([1, 2, 3]);
    expect(r[1]).toEqual([[3, 9]]);
    expect(r[2]).toEqual([[3, 9]]);   // 9 s moins 4,5 s de temps de répondre : encore 4,5 s immobiles
    expect(r[3]).toEqual([]);         // 9 s moins 6,5 s de temps de répondre : 2,5 s, c'est bon
  });
  it("image figée dès 3 s, rythme mesuré hors sous-titres, et la règle est dans les recettes", () => {
    const v = lire("outils/verifier.py");
    expect(v).toContain("FIGEE_MAX = 3.0");
    expect(v).toContain("RYTHME_MAX = 3.5");
    expect(v).toContain("verifier_rythme(V, style");
    expect(lire("recettes/dessin.md")).toContain("**Quelque chose change à l'image toutes les 1,5 à 2 s**");
    expect(lire("recettes/images-reelles.md")).toContain("**Une nouvelle image toutes les 1,5 à 2 s**");
    expect(lire("CLAUDE.md")).toContain("**Quelque chose change à l'image toutes les 1,5 à 2 s**");
    expect(lire("moteur/src/formats/quiz.tsx")).toContain("chaque réponse s'allume à son tour");
  });
});

describe("6. Des vidéos de 20 à 35 s par défaut, 6 à 8 s par question", () => {
  it("« courte » vaut 20 à 35 s partout (texte, contrôle, page), et une vidéo d'avant 3.17 garde l'ancienne mesure", () => {
    const r = PYJ(`import ecriture, verifier as V
print(json.dumps([ecriture.LONGUEUR['courte'], V.DUREES['courte'], V.NOM_DUREE['courte'], V.DUREES_AVANT_317['courte'], V.DATE_317]))`);
    expect(r).toEqual([[360, 630], [17, 40], "20 à 35 s", [25, 52], "2026-12-10"]);
    expect(lire("app/page.html")).toContain("['courte', 'Courte', '20 à 35 s', 28]");
    expect(lire("CLAUDE.md")).toContain("`courte` : 20 à 35 s (360 à 630 caractères). Le format par défaut");
    for (const f of ["recettes/styles/peur.md", "recettes/styles/dessinvie.md", "recettes/styles/etsi.md", "recettes/styles/cheztoi.md", "CLAUDE.md"]) expect(lire(f), f).not.toContain("30 à 45 s (");
  });
  it("le contrôleur mesure chaque question d'un jeu dans plans.tsx", () => {
    const plans = `export const PLANS = [
  [0, 1.3, () => <IntroQuiz total={3} />],
  [1.3, 8.6, () => <Quiz numero={1} defi={{total: 3, chances: 3}} question="A ?" choix={['a', 'b']} bonne={0} compteA={2} />],
  [8.6, 20.1, () => <Quiz numero={2} question="B ?" choix={['a', 'b']} bonne={1} compteA={5} />],
  [20.1, 24, () => <VraiFaux affirmation="C" reponse={true} />],
  [24, 26, () => <FinQuiz />],
];`;
    const r = PYJ(`import verifier as V
plans = ${JSON.stringify(plans)}
P = []; V.verifier_tempo_jeu('quiz', plans, {'cree': '2026-12-11'}, P)
Q = []; V.verifier_tempo_jeu('quiz', plans, {'cree': '2026-11-01'}, Q)
print(json.dumps([[[round(a, 1), round(n, 1), f] for a, n, f in V.durees_questions(plans)], [p['gravite'] for p in P], len(Q)]))`);
    expect(r[0]).toEqual([[1.3, 7.3, "Quiz"], [8.6, 11.5, "Quiz"], [20.1, 3.9, "VraiFaux"]]);
    expect(r[1]).toEqual(["a_corriger", "a_regarder"]);
    expect(r[2]).toBe(0);
    expect(lire("recettes/jeux.md")).toContain("**Le tempo des jeux : 6 à 8 s par question**");
  });
});

describe("7. Chaque chaîne a son identité visuelle", () => {
  const tirer = (dossier: string, compte: string, cats: string[]) => PYJ(`import identite
from pathlib import Path
identite.COMPTES = Path(${JSON.stringify(dossier)})
d = identite.tirer(${JSON.stringify(compte)}, categories=${JSON.stringify(cats)})
(identite.COMPTES / ${JSON.stringify(compte)}).mkdir(parents=True, exist_ok=True)
(identite.COMPTES / ${JSON.stringify(compte)} / 'identite.json').write_text(json.dumps(d))
print(json.dumps(d))`);
  it("le tirage est toujours le même pour une chaîne, et l'humeur suit ses thématiques", () => {
    const a = mkdtempSync(join(tmpdir(), "clap-id-")), b = mkdtempSync(join(tmpdir(), "clap-id-"));
    const x = tirer(a, "affaires-noires", ["crimes"]), y = tirer(b, "affaires-noires", ["crimes"]);
    expect(x).toEqual(y);
    expect(x.humeur).toBe("sombre");
    expect(PYJ(`import identite\nprint(json.dumps([identite.humeur_de(['humour']), identite.humeur_de(['cuisine', 'histoire']), identite.humeur_de(['crimes', 'peur'])]))`)).toEqual(["vive", "chaude", "sombre"]);
  });
  it("deux chaînes du même ordinateur n'ont ni la même palette, ni la même police, ni la même famille de lettres", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-id-"));
    const L = [tirer(d, "un", ["crimes"]), tirer(d, "deux", ["crimes"]), tirer(d, "trois", ["crimes"])];
    expect(new Set(L.map((i) => i.palette)).size).toBe(3);
    expect(new Set(L.map((i) => i.police)).size).toBe(3);
    const fam = PYJ(`import identite\nprint(json.dumps(identite.FAMILLES))`);
    expect(new Set(L.map((i) => fam[i.police])).size).toBe(3);
  });
  it("le rendu et les aperçus passent l'identité au moteur, et le moteur s'en sert", () => {
    expect(lire("outils/rendu.py")).toContain("identite.vers_moteur(");
    expect(lire("outils/apercu.py")).toContain("identite.vers_moteur(");
    expect(lire("moteur/src/courante/identite.json").trim()).toBe("{}");
    expect(lire("moteur/src/Film.tsx")).toContain("['ClapTitre', ID.titre.fichier, ID.titre.graisse]");
    for (const f of ["formats/base.tsx", "formats/quiz.tsx", "formats/emojis.tsx"]) expect(lire("moteur/src/" + f), f).toContain("POLICE_TITRE");
    expect(lire("CLAUDE.md")).toContain("`python3 outils/identite.py --tirer <compte>`");
  });
  it("pour_dossier : une vidéo de chaîne prend son identité, un dossier hors chaîne n'en prend aucune", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-id-"));
    writeFileSync(join(d, "etat.json"), JSON.stringify({ categories: ["humour"] }));
    const r = PYJ(`import identite
from pathlib import Path
print(json.dumps([identite.pour_dossier(Path(${JSON.stringify(d)})).get('humeur'), identite.pour_dossier(Path(${JSON.stringify(tmpdir())}) / 'rien-du-tout')]))`);
    expect(r).toEqual(["vive", {}]);
  });
});
