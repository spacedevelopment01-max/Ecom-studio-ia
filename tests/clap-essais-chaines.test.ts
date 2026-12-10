// Clap 3.17 : ce que les trois chaînes d'essai (affaires criminelles, quiz du monde, cuisine et histoire) ont fait coincer
// dans les consignes et les outils, et ce qui a été corrigé.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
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
    expect(R).toContain("Une recherche = une recherche sur le web\n   **ou** une page ouverte pour lire des vues");
    expect(R).toContain("`https://www.youtube.com/results?search_query=<les mots>`");
    expect(R).toContain("Un nombre arrondi par la plateforme (« 1,4 million de vues ») est un\n   nombre lu");
    expect(R).toContain("(souvent 4 à 10 par thématique, 15 au plus)");
    expect(R).not.toContain("8 à 15 sujets par thématique");
    expect(R).toContain("--fichier <ce\n   fichier>");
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
    expect(lire("recettes/styles/chaquepays.md")).toContain("**Le premier pays est celui dont la réponse\n  surprend le plus**");
    expect(lire("recettes/styles/chaquepays.md")).not.toContain("le pays du spectateur d'abord");
    expect(lire("exemples/styles/chaquepays.tsx")).toContain("cette démo date d'avant la règle « 2, 3 choses ou plus par pays »");
  });
  it("une photo de plat détourée en autocollant est permise, posée telle quelle elle ne l'est pas", () => {
    expect(lire("CLAUDE.md")).toContain("jamais une photo de produit, de gâteau ou de plat posée telle quelle (détourée seule en autocollant, elle va)");
  });
  it("« Tu fais N sur N ? » est la forme du jeu, pas une phrase d'exemple à ne pas recopier", () => {
    expect(lire("recettes/styles.md")).toContain("c'est la forme du jeu, pas une phrase d'exemple");
    expect(lire("recettes/styles/emojis.md")).toContain("(la forme du jeu, pas une phrase");
  });
  it("le dossier d'enquête dit quoi montrer pour une affaire criminelle et pour une affaire hors de France", () => {
    const R = lire("recettes/styles/dossier.md");
    expect(R).toContain("**Une affaire criminelle** (`crimes`) : la règle du sujet passe avant celle du style");
    expect(R).toContain("**Une affaire hors de France** : la carte des départements ne sert pas");
  });
  it("le champ format d'une idée est défini", () => {
    expect(lire("CLAUDE.md")).toContain("format (la forme d'écriture en 2 à 4 mots, d'après `recettes/formats.md`");
  });
});

describe("L'identité de la chaîne dans plus de styles", () => {
  it("la couleur vive de la chaîne remplace le jaune de Clap pour mettre en valeur", () => {
    expect(lire("moteur/src/identite.ts")).toContain("export const ACCENT = ID?.accent || '#ffd23f';");
    for (const f of ["etsi", "preferes", "duel", "classement"]) expect(lire(`moteur/src/formats/${f}.tsx`), f).toMatch(/import \{ACCENT(, SUR_ACCENT)?\} from '\.\.\/identite';/);
    expect(lire("moteur/src/formats/etsi.tsx")).toContain("background: ACCENT, color: SUR_ACCENT, fontFamily: INSTRUMENT");
    expect(lire("moteur/src/formats/classement.tsx")).toContain("lineHeight: 0.9, color: ACCENT");
  });
});

describe("Ce que le relecteur indépendant des 3 chaînes a trouvé", () => {
  it("les titres du haut passent sous les onglets des applications (dossier, cartes, dessin qui prend vie)", () => {
    expect(lire("moteur/src/formats/dossier.tsx")).toContain("({numero, titre, y = 190})");
    expect(lire("moteur/src/formats/satellite.tsx")).toContain("fin = 999, y = 190, angle = -1.5}");
    expect(lire("moteur/src/formats/dessinvie.tsx")).toContain("({texte, debut = -1, y = 262, taille = 76})");
  });
  it("le dessin qui prend vie est aux trois quarts tracé et reconnaissable à l'image 0", () => {
    expect(lire("recettes/styles/dessinvie.md")).toContain("**déjà aux trois quarts tracé à l'image 0**");
    expect(lire("recettes/accroche.md")).toContain("**déjà aux trois quarts tracé et reconnaissable**");
  });
  it("la première phrase dit le détail neuf, un jeu ne donne aucun indice et reste difficile", () => {
    const A = lire("recettes/accroche.md");
    expect(A).toContain("**La première phrase dit le détail neuf, jamais l'angle que\n  `angles_pris` donne comme déjà pris**");
    expect(A).toContain("**La phrase qui pique ne donne jamais d'indice sur une réponse**");
    expect(A).toContain("- le piège annoncé : **une** question où la réponse évidente est fausse");
  });
  it("la carte commence par les grands classiques et cherche au croisement des thématiques", () => {
    const R = lire("recettes/demande.md");
    expect(R).toContain("**Les grands classiques du genre d'abord**");
    expect(R).toContain("**Une chaîne qui marie plusieurs thématiques cherche à\n   leur croisement**");
  });
  it("un nom de chaîne se comprend seul et n'a pas de double sens", () => {
    expect(lire("CLAUDE.md")).toContain("un inconnu comprend de quoi parle la chaîne rien qu'en lisant le nom, sans explication, et aucun nom n'a de double sens");
  });
});
