// Clap 3.17 : ce que les trois chaînes d'essai (affaires criminelles, quiz du monde, cuisine et histoire) ont fait coincer
// dans les consignes et les outils, et ce qui a été corrigé.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { grouperMots, motsEcrits } from "../fabrique-videos/kit/moteur/src/groupes";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
/** les sous-titres d'une phrase dite à 4 mots par seconde */
const sousTitres = (t: string, mode: string, n: number) => grouperMots(motsEcrits(t.split(" ").map((w, i) => ({ w, s: i * 0.25, e: i * 0.25 + 0.2 }))), mode, n).map((g) => g.map((m) => m.w).join(" "));
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

const DEBUT = String.raw`
import sys, json, tempfile, pathlib, io, contextlib
sys.path.insert(0, 'outils'); import demande
T = pathlib.Path(tempfile.mkdtemp())
demande.CACHE = T / 'cache'; demande.PAUSE = 0
demande.dormir = lambda s: None
demande.cle_youtube = lambda: None
D = T / 'compte'; D.mkdir()
demande.dossier_compte = lambda c: D
def faux(url): raise demande.ErreurReseau('absent', 404)
demande.obtenir = faux
def sortie(*args):
    f = io.StringIO()
    with contextlib.redirect_stdout(f): demande.main(list(args))
    return f.getvalue()
`;

describe("La carte de la demande s'écrit depuis un fichier", () => {
  it("--fichier range les sujets (apostrophes comprises) et dit clairement un lien sans succès", () => {
    const r = PY(DEBUT + String.raw`
F = T / 'demande-crimes.json'
F.write_text(json.dumps({'sujets': ["L'évasion d'Alcatraz"], 'videos': {"L'évasion d'Alcatraz": {'liens': [{'url': 'https://youtu.be/x', 'vues': 5}]}}, 'thematique': 'crimes'}), encoding='utf-8')
s = sortie('--compte', 'x', '--fichier', str(F))
c = json.loads((D / 'demande.json').read_text(encoding='utf-8'))
print(json.dumps([c['sujets'][0]['sujet'], c['sujets'][0].get('thematique'), 'aucun à 100 000 vues lues' in s, 'PAS ENCORE PROUVÉ' in s]))
`);
    expect(JSON.parse(r.trim().split("\n").pop()!)).toEqual(["L'évasion d'Alcatraz", "crimes", true, true]);
  });
  it("la recette dit ce qu'est une recherche, où lire les vues, et le nombre réaliste de sujets", () => {
    const R = lire("recettes/demande.md");
    expect(R).toContain("Une recherche = une recherche sur le web **ou** une page ouverte pour lire des vues");
    expect(R).toContain("`https://www.youtube.com/results?search_query=<les mots>`");
    expect(R).toContain("Un nombre arrondi par la plateforme (« 1,4 million de vues ») est un nombre lu");
    expect(R).toContain("(souvent 4 à 10 par thématique, 15 au plus)");
    expect(R).not.toContain("8 à 15 sujets par thématique");
    expect(R).toContain("--fichier <ce fichier>");
  });
});

describe("Les outils de la mise en route", () => {
  it("noms.py --help montre l'aide au lieu de chercher un pseudo « --help »", () => {
    const s = execFileSync("python3", ["outils/noms.py", "--help"], { cwd: KIT, encoding: "utf8" });
    expect(s).toContain("Un nom de chaîne est-il libre ?");
    expect(s).not.toContain('"--help"');
    expect(s).not.toContain('"help"');
  });
  it("apercu.py donne au moteur les vraies images de l'idée ou de la vidéo (dossier medias/)", () => {
    const A = lire("outils/apercu.py");
    expect(A).toContain("else src.parent / 'medias'");
    expect(A).toContain("shutil.copytree(med, P / 'medias')");
    expect(lire("CLAUDE.md")).toContain("vont dans `idees/<id>/medias/` : l'outil les donne au moteur comme au montage");
  });
  it("etat.py refuse une première idée sans sa couverture sur le disque", () => {
    const r = PY(String.raw`
import sys, pathlib, tempfile, json
sys.path.insert(0, 'outils'); import etat
D = pathlib.Path(tempfile.mkdtemp()); (D / 'idees' / 'a').mkdir(parents=True); (D / 'idees' / 'a' / 'couverture.png').write_bytes(b'x')
v = [{'titre': 'Avec', 'couverture': 'idees/a/couverture.png'}, {'titre': 'Sans', 'couverture': 'idees/b/couverture.png'}, {'titre': 'Rien'}]
print(json.dumps([etat.premieres_sans_couverture('bande_annonce.premieres', v, D), etat.premieres_sans_couverture('idees', v, D)]))
`);
    expect(JSON.parse(r.trim())).toEqual([["Sans", "Rien"], []]);
  });
});

describe("Les consignes qui se contredisaient", () => {
  it("« Et si » va avec le corps, les animaux, les plantes, les villes, la technologie et les pourquoi", () => {
    const C = lire("app/choix.js");
    expect(C).toContain("etsi: ['science', 'espace', 'volcans', 'oceans', 'dinos', 'corps', 'animaux', 'plantes', 'villes', 'techno', 'pourquoi', 'etsi'],");
    expect(lire("recettes/styles.md")).toContain("| `etsi` | `science`, `espace`, `volcans`, `oceans`, `dinos`, `corps` (jamais un conseil de santé), `animaux`");
  });
  it("De chaque pays : le pays qui surprend le plus ouvre la vidéo ; l'exemple dit qu'il date d'avant la règle des 2 ou 3 choses", () => {
    expect(lire("recettes/styles/chaquepays.md")).toContain("**Le premier pays est celui dont la réponse surprend le plus**");
    expect(lire("recettes/styles/chaquepays.md")).not.toContain("le pays du spectateur d'abord");
    expect(lire("exemples/styles/chaquepays.tsx")).toContain("cette démo date d'avant la règle « 2, 3 choses ou plus par pays »");
  });
  it("une photo de plat détourée en autocollant est permise, posée telle quelle elle ne l'est pas", () => {
    expect(lire("CLAUDE.md")).toContain("jamais une photo de produit, de gâteau ou de plat posée telle quelle (détourée seule en autocollant, elle va)");
  });
  it("« Tu fais N sur N ? » est la forme du jeu, pas une phrase d'exemple à ne pas recopier", () => {
    expect(lire("recettes/jeux.md")).toContain("est la forme du jeu, jamais une phrase d'exemple à recopier");
    expect(lire("recettes/styles/emojis.md")).toContain("recettes/jeux.md");
  });
  it("le dossier d'enquête dit quoi montrer pour une affaire criminelle et pour une affaire hors de France", () => {
    const R = lire("recettes/styles/dossier.md");
    expect(R).toContain("**Une affaire criminelle** (`crimes`) : la règle du sujet passe avant celle du style");
    // 3.34 : hors de France, le tableau a maintenant sa carte du monde (rejouée dans un vrai navigateur : clap-334-dossier)
    expect(R).toMatch(/En France, les départements \(`usePretDossier\(\)`, `code="48"`\) ; ailleurs,\s+tous les pays \(`usePretDossier\('monde'\)`, `code="Royaume-Uni"`\)/);
  });
  it("le champ format d'une idée est défini", () => {
    expect(lire("CLAUDE.md")).toContain("format (la forme d'écriture en 2 à 4 mots, d'après `recettes/formats.md`");
  });
});

describe("L'identité de la chaîne dans plus de styles", () => {
  it("la couleur vive de la chaîne remplace le jaune de Clap pour mettre en valeur", () => {
    expect(lire("moteur/src/identite.ts")).toContain("export const ACCENT = ID?.accent || '#ffd23f';");
    for (const f of ["etsi", "preferes", "duel", "classement"]) expect(lire(`moteur/src/formats/${f}.tsx`), f).toMatch(/import \{ACCENT(, SUR_ACCENT)?\} from '\.\.\/identite';/);
    expect(lire("moteur/src/formats/etsi.tsx")).toContain("<PlaqueDerriere v={{couleur: ACCENT, ");   // 3.34 : une plaque en relief ; clap-334-lieux mesure sa vraie couleur dans un navigateur
    expect(lire("moteur/src/formats/classement.tsx")).toContain("couleur={premier ? ACCENT : '#ffffff'}");
  });
});

describe("Ce que le relecteur indépendant des 3 chaînes a trouvé", () => {
  it("les titres du haut passent sous les onglets des applications (dossier, cartes, dessin qui prend vie)", () => {
    expect(lire("moteur/src/formats/dossier.tsx")).toContain("({numero, titre, y = 190})");
    expect(lire("moteur/src/formats/satellite.tsx")).toContain("fin = 999, y = 190, angle = -1.5}");
    expect(lire("moteur/src/formats/dessinvie.tsx")).toContain("({texte, debut = -1, y = 262, taille = 76})");
  });
  it("le dessin qui prend vie est aux trois quarts tracé et reconnaissable à l'image 0", () => {
    expect(lire("recettes/styles/dessinvie.md")).toMatch(/\*\*Image 0\*\* : le dessin le plus fort de la vidéo, \*\*déjà aux trois quarts tracé et reconnaissable\*\*/);
  });
  it("la première phrase dit le détail neuf, un jeu ne donne aucun indice et reste difficile", () => {
    const A = lire("recettes/accroche.md");
    expect(A).toContain("**La première phrase dit le détail neuf, jamais l'angle que `angles_pris` donne comme déjà pris.**");
    const J = lire("recettes/jeux.md");
    expect(J).toContain("Jamais un indice sur une réponse.");
    expect(J).toContain("**Au moins une sur trois piège ceux qui croient savoir**");
  });
  it("la carte commence par les grands classiques et cherche au croisement des thématiques", () => {
    const R = lire("recettes/demande.md");
    expect(R).toContain("**Les grands classiques du genre d'abord**");
    expect(R).toContain("**Une chaîne qui marie plusieurs thématiques cherche à leur croisement**");
  });
  it("un nom de chaîne se comprend seul et n'a pas de double sens", () => {
    expect(lire("CLAUDE.md")).toContain("un inconnu comprend de quoi parle la chaîne rien qu'en lisant le nom, sans explication, et aucun nom n'a de double sens");
  });
});

// Clap 3.17 : les trois vidéos d'essai (quiz, objets qui parlent, dessin) et leurs juges indépendants (5,5, 6,5 et 7 sur 10)
describe("Après les vidéos d'essai jugées", () => {
  it("quiz : toutes les réponses sont là avant le compte à rebours, seule la lettre bat, l'écran de fin est plein dès sa 1re image", () => {
    const q = lire("moteur/src/formats/quiz.tsx");
    expect(q).toContain("Math.min(dc0, compteA - choix.length * 0.25 - 0.2)");
    expect(q).not.toContain("allume ? '#fff'");
    // 26 décembre 2026 : la touche lue s'enfonce un peu et sa lettre bat, sans jamais changer de couleur (ce serait un indice)
    expect(q).toContain("appui = !apres ? (allume ? 0.4"); expect(q).toContain("couleur = !apres ? J.clair"); expect(q).toContain("bat = allume ? 1 + 0.13");
    expect(q).toContain("k = ressort(t, -0.4), k2 = ressort(t, 0.25)");
  });
  it("quiz : une vraie image derrière chaque question, jamais la réponse", () => {
    const q = lire("moteur/src/formats/quiz.tsx");
    expect(q).toContain("image ? <Media src={image} duree={imageDuree} assombrir={0.5} />");   // 26 décembre 2026 : les textes sont sur des plaques pleines, l'image peut rester claire
    expect((q.match(/<FondQuiz palette=\{palette\} image=\{image\}/g) || []).length).toBe(2); expect(q).toContain("image ? <Media src={image} duree={imageDuree} assombrir={0.35} /> : <PlateauJeu nom=\"arches\"");
    expect(lire("recettes/styles/quiz.md")).toContain("**le sujet de la question, jamais sa réponse**");
    expect(q).toContain("<Enseigne texte={insecable(question)"); expect(q).toContain("<Enseigne texte={insecable(affirmation)");
  });
  it("les jeux demandent 3 leviers, pas 5 ; le piège annoncé n'est jamais marqué sur sa question", () => {
    expect(PY("import sys; sys.path.insert(0,'outils'); import juge_accroches as j; print(j.minimum('quiz'), j.minimum('dessin'), j.minimum('echappe'))").trim()).toBe("(10, 3) (10, 5) (6, 3)");
    expect(lire("recettes/jeux.md")).toContain("aucune étiquette « Le piège »");
  });
  it("une seule règle de temps pour la 1re question (1,5 s), et un seul rythme d'image (1,5 à 2 s)", () => {
    expect(lire("recettes/ecriture.md")).not.toContain("2,5 s");
    expect(lire("recettes/dessin.md")).toContain("**Quelque chose change à l'image toutes les 1,5 à 2 s**");
  });
  it("les faits des accroches sont rangés avant le juge ; une affaire criminelle dit de qui elle parle dès le début", () => {
    const a = lire("recettes/accroche.md");
    expect(a).toContain("**Range dans `faits`** (deux sources chacun) chaque fait, chiffre et nom de tes accroches");
    expect(lire("recettes/categories.md")).toContain("**Dans les 3 premières secondes, on sait de qui on parle**");
  });
  it("objets : la promesse se tient tôt, ce que la voix nomme se voit ; les nombres de texte.txt en chiffres suffisent", () => {
    const o = lire("recettes/styles/objets.md");
    expect(o).toContain("**Pas de contexte qui traîne**");
    expect(o).toContain("**Ce que la voix nomme se voit au même moment**");
    expect(o).toContain("pas besoin de `remplacements.json`");
    expect(lire("recettes/prononciation.md")).toContain("ne sert que si `texte.txt` les a en lettres");
  });
  it("le contrôle de la voix dit en clair ce qui manque ou est en trop", () => {
    const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "ctl-"));
    fs.writeFileSync(path.join(dir, "a.txt"), "un deux trois quatre cinq six sept huit neuf dix");
    fs.writeFileSync(path.join(dir, "m.json"), JSON.stringify("un deux trois sept huit neuf dix".split(" ").map((w) => ({ w }))));
    const s = execFileSync("python3", ["outils/controle.py", path.join(dir, "a.txt"), path.join(dir, "m.json")], { cwd: KIT, encoding: "utf8" });
    expect(s).toContain("MANQUE dans la voix | quatre cinq six");
    fs.writeFileSync(path.join(dir, "m.json"), JSON.stringify("un deux trois quatre cinq six sept huit neuf dix".split(" ").map((w) => ({ w }))));
    expect(execFileSync("python3", ["outils/controle.py", path.join(dir, "a.txt"), path.join(dir, "m.json")], { cwd: KIT, encoding: "utf8" })).toContain("aucun passage de plus de 2 mots ne manque");
  });
  it("CLAUDE.md : etat.py --fichier efface le fichier, les premières idées n'ont rien à marquer, pas d'heure sans horaires ; la zone cachée par les applications", () => {
    const c = lire("CLAUDE.md");
    expect(c).toContain("qui **efface ce fichier** une fois");
    expect(c).toContain("une idée de `bande_annonce.premieres`, venue de « Tourner ma chaîne », n'a rien à marquer");
    // 3.33 : l'heure d'une vidéo montée se pose sur le serveur (poserCreneaux : seulement si la chaîne a ses heures)
    expect(c).toContain("ne cherche pas son heure de publication : Clap la pose lui-même");
    expect(lire("recettes/dessin.md")).toContain("un texte qui compte commence à y ≥ 190");
    expect(lire("outils/voix.py")).not.toContain("rien n'a été envoyé à ElevenLabs");
  });
});

// Clap 3.17 : la vidéo d'essai « Histoire à l'écran » (col Dyatlov, 5,5 sur 10)
describe("Après l'essai « Histoire à l'écran »", () => {
  it("au centre, la phrase se coupe au sens, jamais sur un petit mot", () => {
    // 3.33 : rejoué pour de vrai (avant, le test cherchait la ligne de code)
    const G = sousTitres("Les neuf randonneurs sortent de leur tente en pleine nuit, sans chaussures, par moins vingt.", "centre", 7);
    expect(G.slice(0, -1).every((t) => !/ (de|la|leur|en|sans|par)$/.test(t)), G.join(" | ")).toBe(true);
    expect(G.every((t) => t.split(" ").length >= 2), G.join(" | ")).toBe(true);
  });
  it("une histoire vraie montre ses vraies images et dit où et quand ; la phrase au centre tient le rythme", () => {
    const s = lire("recettes/images-reelles.md");   // 3.33 : les règles des vraies images ont leur recette
    expect(s).toContain("**Une histoire vraie montre ses vraies images**");
    expect(s).toContain("**jamais une image qui contredit la voix**");
    expect(s).toContain("**Une histoire vraie dit où et quand dès les premières secondes**");
    expect(lire("recettes/styles/histoire_ecran.md")).toMatch(/phrase au centre.{0,40}image/i);
    expect(lire("recettes/categories.md")).toContain("ni un surnom glorieux, et son ampleur dite sobrement");
  });
  it("l'outil d'images ne retélécharge jamais la même image, et oublie les fichiers effacés", () => {
    const m = lire("outils/medias.py");
    expect(m).toContain("liste = [x for x in liste if (d / x.get('fichier', '')).exists()]");
    expect(m).toContain("déjà téléchargé (même image)");
    expect(m).toContain("LOURD = 15 * 1024 * 1024");
    expect(m).toContain("alleger(f)");
  });
  it("« une tempête de vent » n'est plus reliée à un bruit d'eau", () => {
    const s = JSON.parse(lire("moteur/public/bruitages/situations.json"));
    expect(s.find((x: { id: string }) => x.id === "vent-fort").sons).not.toContain("eau-t016");
  });
});

// Clap 3.17 : la vidéo d'essai « Top 5 » (napoleon-assiette, 5,5 sur 10)
describe("Après l'essai « Top 5 »", () => {
  it("l'ouverture du Top est pleine dès la première image, avec une image de son sujet, et le rang sous la zone cachée", () => {
    const c = lire("moteur/src/formats/classement.tsx");
    expect(c).toContain("borne((t + 0.26 - i * 0.05) / 0.5)");   // les lettres finissent de tomber : elles sont déjà là à l'image 0
    expect(c).toContain("image ? <Media src={image} duree={imageDuree} assombrir={0.36} /> : <PlateauJeu nom=\"escalier\" palette={palette} />");   // 3.18 : moins sombre
    expect(Number(c.match(/position: 'absolute', top: (\d+), transformOrigin: '50% 90%', transform: chute\(0\)/)![1])).toBeGreaterThanOrEqual(190);
    expect(c).not.toContain("paddingTop: 120");
    expect(lire("recettes/styles/top.md")).toMatch(/sujet du classement est écrit à l'écran dès 0 s\*\*/);
  });
  it("en bas aussi, jamais un mot seul en sous-titre", () => {
    // 3.33 : rejoué pour de vrai (« … en 1810. » laissait « 1810. » seul à l'écran)
    for (const t of ["Napoléon commande une assiette en or massif en 1810.", "Personne ne sait vraiment pourquoi il a fait ça ce soir-là.", "Le trésor, la carte et la clé ont disparu pendant la nuit."]) {
      const G = sousTitres(t, "bas", 3);
      expect(G.every((x) => x.split(" ").length >= 2), G.join(" | ")).toBe(true);
      expect(G.slice(0, -1).every((x) => !/ (en|la|le|ne|a|il|et|ce)$/.test(x)), G.join(" | ")).toBe(true);
    }
  });
  it("l'outil d'images prend les images d'archives libres de Wikimédia Commons, avec leur licence", () => {
    const m = lire("outils/medias.py");
    expect(m).toContain("if '--commons' in a: return commons(d, q, nombre, prefixe, liste, deja)");
    expect(m).toContain("'iiurlwidth': 1280");
    expect(m).toContain("if e.code != 429 or attente is None: raise");
    expect(m).toContain("'nc' in l.replace('-', ' ').split()");
    expect(lire("CLAUDE.md")).toContain("d'archives libres de Wikimédia Commons avec `--commons`");
  });
  it("un verrou en deux phrases n'est plus signalé à tort", () => {
    expect(lire("outils/ecriture.py")).toContain("ressemble(' '.join(F[1:3]), A[i]['verrou'])");
  });
  it("deux textes au plus à l'écran, une image qu'on reconnaît, et les portraits anciens permis", () => {
    const s = lire("recettes/images-reelles.md");
    expect(s).toContain("**Deux textes à l'écran au plus en même temps**");
    expect(s).toContain("ni une image qu'on ne reconnaît pas");
    expect(lire("CLAUDE.md")).toContain("un tableau ou une gravure ancienne d'un personnage historique mort");
  });
});

// Clap 3.17 : les vidéos d'essai « Et si… » (5 sur 10), « De chaque pays » (6 sur 10) et « Dossier » (6,5 sur 10)
describe("Après les essais « Et si… », « De chaque pays » et « Dossier »", () => {
  it("la carte du monde montre la Crimée ukrainienne, partout", () => {
    const p = lire("moteur/src/formats/pays.ts");
    expect(p).toContain("const crimee = ru.geometry.coordinates.filter(dansCrimee);");
    expect(lire("moteur/src/formats/carte.tsx")).toContain("const PAYS: any[] = PAYS_GEO;");
    expect(lire("moteur/src/formats/carte.tsx")).not.toContain("world-atlas/countries-50m.json");
    expect(lire("exemples/styles/chaquepays.tsx")).not.toContain("world-atlas/countries-50m.json");
    expect(lire("moteur/src/formats/index.ts")).toContain("export * from './pays';");
    expect(lire("recettes/styles/chaquepays.md")).toContain("jamais `world-atlas` directement");
  });
  it("Wikimédia reçoit une signature avec le contact de Clap", () => {
    expect(lire("outils/medias.py")).toContain("'User-Agent': 'Clap/3.17 (https://clapshorts.fr; contact@clapshorts.fr) images'");
    expect(lire("outils/autocollant.py")).toContain("'User-Agent': 'Clap/3.17 (https://clapshorts.fr; contact@clapshorts.fr) autocollants'");
  });
  it("les textes du haut sont sous les onglets, les sous-titres au-dessus de la légende, et lisibles", () => {
    expect(lire("moteur/src/formats/etsi.tsx")).toContain("paddingTop: 190, pointerEvents: 'none'");
    expect(lire("moteur/src/formats/astuce.tsx")).toContain("paddingTop: 190, pointerEvents: 'none'");
    expect(lire("moteur/src/formats/astuce.tsx")).toContain("<SousTitresA y={1420}");
    expect(lire("moteur/src/formats/peur.tsx")).toContain("paddingTop: 190,");
    expect(lire("moteur/src/formats/carte.tsx")).toContain("top: 196, display");   // 26 décembre 2026 : le titre est une plaque ; clap-333-premiere-image mesure sa vraie place
    const f = lire("moteur/src/Film.tsx");
    expect(f).not.toContain("paddingBottom: 1920 - 1580");
    expect(f).toContain("background: 'rgba(8,12,24,.62)'");
  });
  it("la couverture se fait sans sous-titres, avec un repli", () => {
    const r = lire("outils/rendu.py");
    expect(r).toContain(`'--props={"couverture":true}'`);
    expect(r).toContain("except Exception: run(ffmpeg, '-v', 'error', '-y', '-ss', str(tc)");
    expect(lire("moteur/src/Film.tsx")).toContain("{MODE !== 'aucun' && !COUVERTURE && <SousTitres />}");
    expect(lire("moteur/src/formats/trait.tsx")).toContain("if (COUVERTURE_A) return null;");
  });
  it("les recettes gardent les leçons de ces essais", () => {
    const e = lire("recettes/styles/etsi.md");
    expect(e).toContain("**« Et si tu… » : mets-le dedans**");
    expect(e).toContain("un élément nouveau toutes les 1,5 à 2 s");
    expect(e).toContain("ni la première phrase redite");
    expect(lire("recettes/styles/chaquepays.md")).toContain("**Des choses qui étonnent, pas les plus connues**");
    expect(lire("recettes/categories.md")).toContain("**Jamais l'explication dans l'accroche**");
    expect(lire("CLAUDE.md")).toContain("**Un style de la chaîne qui ne va avec aucun de ses sujets**");
  });
});

describe("Après l'essai « Peur »", () => {
  it("les bruitages lisent les plans faits depuis une liste de temps, et s'arrêtent avec leur image", () => {
    const r = PY(String.raw`
import sys, tempfile, pathlib
sys.path.insert(0, 'outils'); import bruitages as b
d = pathlib.Path(tempfile.mkdtemp())
(d / 'plans.tsx').write_text("export const TL: [number, number][] = [\n\t[0, 3.84], [3.84, 5.5], [15.13, 19.13],\n];\nconst S = [];\nexport const PLANS = TL.map(([a, b], i) => [a, b, S[i]]);\n")
P = b.bornes_plans(d); print(len(P), b.fin_du_plan(15.2, P))
`);
    expect(r.trim()).toBe("3 19.13");
    expect(lire("outils/bruitages.py")).toContain("les sons ne seront pas coupés à la fin de leur image");
  });
  it("le juge des accroches respecte la recette du style", () => {
    expect(lire("outils/juge_accroches.py")).toContain("jamais un défaut reproché ni une piste « mieux » qui demande ce qu'elles interdisent");
  });
  it("une accroche notée 9 ou plus n'a plus la remarque « ni chiffre ni nom »", () => {
    const r = PY(String.raw`
import sys; sys.path.insert(0, 'outils'); import ecriture as e
print(e.juge_haut({'accroches': [{'note': 9.5}], 'accroche_choisie': 0}), e.juge_haut({'accroches': [{'note': 8}], 'accroche_choisie': 0}), e.juge_haut({}))
`);
    expect(r.trim()).toBe("True False False");
  });
  it("les recettes gardent les leçons de l'essai", () => {
    expect(lire("recettes/faits.md")).toContain("Une découverte annoncée mais pas confirmée par l'autorité qui en décide");
    expect(lire("recettes/dessin.md")).toContain("**Un mot écrit à l'image s'écrit pareil dans `texte.txt`**");
  });
});

describe("Après le juge de l'essai « Peur »", () => {
  it("la date et la mention de la peur se lisent sur un téléphone, sur une ligne", () => {
    const f = lire("moteur/src/formats/peur.tsx");
    // 3.34 : la date est une bande d'étiqueteuse, la mention une étiquette de carton ; clap-334-lieux les mesure dans un vrai navigateur (une ligne, 30 points au moins, rien qui se touche)
    expect(f).toContain("const tailleDate = date ? Math.min(44, Math.floor(880 / (date.length * 0.78))) : 44;");
    expect(f.match(/whiteSpace: 'nowrap'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(f).toContain("paddingTop: date ? 276 : 190");
    expect(f).toContain("fontSize: 34, letterSpacing: 5, color: '#8f1f17'");
  });
  it("la recette peur garde les leçons du juge", () => {
    const r = lire("recettes/styles/peur.md");
    expect(r).toContain("**Les pièces les plus fortes de l'affaire**");
    expect(r).toContain("**Le moment et la lumière vrais**");
    expect(r).toMatch(/\*\*Image 0\*\* .*\*\*Elle se comprend sans la voix\*\*/);
    expect(r).toContain("**Une vraie pièce d'archive**");
  });
});

describe("Après les essais « Émojis » et « Le dessin qui prend vie »", () => {
  it("les temps des plans se lisent par le moteur, même écrits avec des constantes", () => {
    const r = PY(String.raw`
import sys, tempfile, pathlib
sys.path.insert(0, 'outils'); import bruitages as b
d = pathlib.Path(tempfile.mkdtemp())
(d / 'plans.tsx').write_text("const S = [0, 2.5, 6];\nconst FIN = 9.25;\nexport const PLANS = [\n\t[S[0], S[1], () => null],\n\t[S[1], S[2], () => null],\n\t[S[2], FIN, () => null],\n];\n")
print(b.bornes_plans(d))
`);
    expect(r.trim()).toBe("[(0.0, 2.5), (2.5, 6.0), (6.0, 9.25)]");
  });
  it("un sous-titre ne reste pas sur l'image suivante", () => {
    const f = lire("moteur/src/Film.tsx");
    expect(f).toContain("const coupeApres = (e: number) => COUPES.find((c) => c >= e - 0.02) ?? 1e9;");
    expect(f).toContain("coupeApres(gr[gr.length - 1].e)");
  });
  it("les émojis : étiquette sous les onglets, explication au-dessus des sous-titres, défi jamais coupé", () => {
    const e = lire("moteur/src/formats/emojis.tsx");
    expect(e).toContain("const dy = defi ? 70 : 40;");
    expect(e).toContain("{!defi && <div style={{position: 'absolute', top: 190,");
    expect(e).toContain("{explication && apres && <div style={{position: 'absolute', top: 1080 + dy");
    expect(lire("moteur/src/formats/base.tsx")).not.toContain("textOverflow: 'ellipsis'}}>{sous}");
  });
  it("la couverture du dessin qui prend vie et de la mini-série se fait sans sous-titres", () => {
    expect(lire("moteur/src/formats/dessinvie.tsx")).toContain("if (COUVERTURE_A) return null;");
    expect(lire("moteur/src/formats/miniserie.tsx")).toContain("if (COUVERTURE_A) return null;");
  });
  it("le contrôle n'accuse plus « pays » dans « Pays-Bas », et voit une image presque noire", () => {
    const r = PY(String.raw`
import sys; sys.path.insert(0, 'outils'); import verifier as v
print('pays' in v.GENRES_DEVINETTE, 'saint' in v.GENRES_DEVINETTE)
`);
    expect(r.trim()).toBe("True False");
    expect(lire("outils/verifier.py")).toContain("image presque noire pendant");
  });
  it("le juge lit les recettes, respecte l'ouverture des jeux et voit les anachronismes", () => {
    expect(lire("outils/juge_accroches.py")).toContain("s'il en manque une : `python3 outils/recette.py <nom>`");
    const j = lire("recettes/juge-accroches.md");
    expect(j).toContain("L'ouverture imposée d'un jeu (« Tu fais N sur N ? ») ne compte jamais contre elle");
    expect(j).toContain("Un anachronisme");
  });
  it("les recettes gardent les leçons", () => {
    const e = lire("recettes/styles/emojis.md");
    expect(e).toContain("**une seule phrase avant la première devinette**");
    expect(e).toContain("recettes/jeux.md");   // les pièges : la règle commune aux jeux
    expect(e).toContain("**un détail vrai qui étonne**");
    expect(lire("recettes/demande.md")).toContain("« prévu » compte aussi les idées qui attendent");
  });
});

describe("Après le juge de l'essai « Le dessin qui prend vie »", () => {
  it("les sous-titres du dessin qui prend vie se lisent sur le papier clair", () => {
    const f = lire("moteur/src/formats/dessinvie.tsx");
    expect(f).toContain("background: pap.nuit ? '#2f3a4f' : '#fffaf0'");   // 3.34 : une vraie bande de papier, pleine (son contraste est mesuré à l'écran : clap-334-dessinvie)
    expect(f).toContain("opacity: vu ? 1 : 0.6}");
  });
  it("la recette garde les leçons du juge", () => {
    const r = lire("recettes/styles/dessinvie.md");
    expect(r).toMatch(/désaccord est la pépite : les deux camps nommés et leurs preuves/);
    expect(r.split("## Pièges")[1]).toContain("**Une page presque vide ou presque noire**");
  });
});
