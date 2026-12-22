// Clap 3.25 (fiche « Hooks qui captent ») : les accroches presque bonnes sont polies avant d'en écrire de neuves, le texte à
// l'écran complète la phrase dite au lieu de la recopier, et le client peut apporter sa propre idée d'accroche.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const S = lire("app/serveur.mjs");
const serveur = new Function(S.slice(S.indexOf("const REECRITURES"), S.indexOf("/** la même demande déjà envoyée")).replace(/export /g, "") + "; return {reecritureEnCours, ideeAccroche};")();

describe("Clap 3.25 : le texte à l'écran complète la voix", () => {
  it("un écran qui ne reprend que des mots de la phrase dite est une copie ; un écran qui ajoute quelque chose ne l'est pas", () => {
    const out = PY(`import juge_accroches as J
print(J.recopie('Ce pont a été construit à l’envers.', 'Construit à l’envers'), J.recopie('Ce pont a été construit à l’envers.', '1932, à New York'),
      J.recopie('Ton frigo cache un secret.', 'Le secret du frigo'), J.recopie('Ton frigo cache un secret.', 'Frigo'), J.recopie('[softly] Il a menti.', 'Il a menti'))`);
    // un seul mot plein (« Frigo ») ne compte pas comme une copie ; « Il a menti » n'a qu'un mot plein
    expect(out).toBe("True False True False False");
  });
  it("le juge refuse une copie avant de juger, sauf le défi d'un jeu et les vidéos sans voix", () => {
    const out = PY(`import juge_accroches as J
A = [{'texte': 'Ce pont a été construit à l’envers.', 'ecran': 'Construit à l’envers', 'image': 'i', 'verrou': 'v', 'levier': 'curiosite', 'sentiment': 'menti'}]
f = lambda st: any('recopie la phrase dite' in p for p in J.problemes_liste('p', A, st))
print(f('dessin'), f('quiz'), f('decoupe'))`);
    expect(out).toBe("True False False");
  });
  it("la recette et le juge disent que l'écran ajoute ce que la voix ne dit pas", () => {
    expect(lire("recettes/accroche.md")).toMatch(/Il ne recopie pas la phrase dite : il la complète/);
    expect(lire("recettes/juge-accroches.md")).toMatch(/6\. \*\*Les trois ensemble\*\*.*se complètent/);
  });
});

describe("Clap 3.25 : polir avant de jeter", () => {
  it("les 3 mieux notées sous 8 (5 au moins), de leviers différents, sont à polir ; rien quand 3 accroches variées sont déjà à 8", () => {
    const out = PY(`import juge_accroches as J
N = [{'n': i, 'levier': l, 'sentiment': s, 'note': n} for i, (l, s, n) in enumerate([('curiosite', 'menti', 9), ('toi', 'moi', 7.5), ('toi', 'moi', 7), ('enjeu', 'la_fin', 6), ('rire', 'sourire', 4), ('frisson', 'frisson', 6.5)])]
print(J.a_polir(N, [0]))
M = [{'n': i, 'levier': l, 'sentiment': s, 'note': n} for i, (l, s, n) in enumerate([('curiosite', 'menti', 9), ('toi', 'moi', 8), ('enjeu', 'la_fin', 8.5), ('rire', 'sourire', 7)])]
print(J.a_polir(M, [0, 1, 2]))`);
    expect(out.split("\n")).toEqual(["[1, 5, 3]", "[]"]);
  });
  it("une idée déjà polie deux fois de suite n'est plus proposée", () => {
    const out = PY(`import juge_accroches as J
A = [{}, {'polie_de': 0}, {'polie_de': 1}, {}]
N = [{'n': 0, 'levier': 'curiosite', 'sentiment': 'menti', 'note': 4}, {'n': 1, 'levier': 'toi', 'sentiment': 'moi', 'note': 6}, {'n': 2, 'levier': 'enjeu', 'sentiment': 'la_fin', 'note': 7}, {'n': 3, 'levier': 'rire', 'sourire': 1, 'sentiment': 'sourire', 'note': 6}]
print(J.generations(A, 2), J.a_polir(N, [], A))`);
    expect(out).toBe("2 [1, 3]");
  });
  it("la recette dit de polir en 5 versions avant d'écrire du neuf", () => {
    expect(lire("recettes/accroche.md")).toMatch(/polis d'abord, n'écris du neuf qu'ensuite/);
    expect(lire("recettes/accroche.md")).toMatch(/chacune en 5 versions plus claires et plus directes/);
  });
});

describe("Clap 3.25 : l'idée d'accroche du client", () => {
  const e = (x: object = {}) => ({ videos: { v1: { id: "v1", titre: "t", texte: [{ phrase: "a" }], ...x } }, demandes: [] as object[] });
  it("le serveur nettoie son idée et refuse ce qui ne peut pas partir", () => {
    const { ideeAccroche } = serveur;
    expect(ideeAccroche(e(), { video: "v1", idee: "  Ton   frigo te ment depuis toujours  " }, false)).toEqual({ idee: "Ton frigo te ment depuis toujours" });
    expect(ideeAccroche(e(), { video: "v1", idee: "court" }, false).erreur).toMatch(/une phrase/);
    expect(ideeAccroche(e(), { video: "v1", idee: "x".repeat(241) }, false).erreur).toMatch(/240/);
    expect(ideeAccroche(e(), { video: "v1", idee: "Ton frigo te ment depuis toujours" }, true).erreur).toMatch(/voix de cette vidéo est déjà faite/);
    expect(ideeAccroche(e({ video: { fichier: "x" } }), { video: "v1", idee: "Ton frigo te ment depuis toujours" }, false).erreur).toMatch(/déjà faite/);
    expect(ideeAccroche(e(), { video: "v2", idee: "Ton frigo te ment depuis toujours" }, false).erreur).toMatch(/n’existe plus/);
    const occupe = e(); occupe.demandes.push({ type: "choisir_accroche", video: "v1", statut: "en_cours" });
    expect(ideeAccroche(occupe, { video: "v1", idee: "Ton frigo te ment depuis toujours" }, false).erreur).toMatch(/déjà le début/);
  });
  it("pas de voix pendant que le début se réécrit ; la demande est branchée partout", () => {
    const { reecritureEnCours } = serveur;
    const x = e(); x.demandes.push({ type: "polir_accroche", video: "v1", statut: "en_attente" });
    expect(reecritureEnCours(x, "v1")).toBeTruthy();
    expect(reecritureEnCours(x, "v2")).toBeNull();
    x.demandes = [{ type: "polir_accroche", video: "v1", statut: "faite" }];
    expect(reecritureEnCours(x, "v1")).toBeNull();
    expect(S).toMatch(/d\.type === 'payer_voix' && reecritureEnCours\(lire\(c\), d\.video\)/);
    expect(S).toMatch(/e\.videos\[d\.video\]\.idee_accroche = d\.idee/);
    expect(S).toMatch(/polir_accroche: \[\.\.\.IDEES, 'gratuite', 'moteur'\]/);
    expect(S).toMatch(/polir_accroche: \['nouvelle_video', 'choisir_accroche'\]/);
    expect(lire("CLAUDE.md")).toMatch(/\| `polir_accroche` \{video, idee\} \|/);
    expect(lire("recettes/accroche.md")).toMatch(/## L'idée du client \(« Ton idée d'accroche », demande `polir_accroche`\)/);
  });
  it("la page : la case sous les accroches, avant la voix seulement, et l'étiquette « Ton idée »", () => {
    const P = lire("app/page.html");
    expect(P).toMatch(/Ou écris ton idée d’accroche/);
    expect(P).toMatch(/demander\('polir_accroche', \{video: id, idee: t\}\)/);
    expect(P).toMatch(/x\.client \? '<span class="conseil">Ton idée<\/span>'/);
    expect(P).toMatch(/idee = actif && !v\.sans_voix \?/);
  });
  it("l'écriture accepte son idée sous 8 si elle est claire, vraie et ressentie, jamais à 0 ni sans sa demande", () => {
    const out = PY(`import ecriture as E
A = [{'texte': 'a'}, {'texte': 'b', 'client': True}]
v = {'idee_accroche': 'mon idée'}
print(E.idee_du_client(v, A, 1, 6.5), E.idee_du_client(v, A, 1, 0), E.idee_du_client(v, A, 0, 6.5), E.idee_du_client({}, A, 1, 6.5))`);
    expect(out).toBe("True False False False");
  });
  it("la marque « client » entre dans l'empreinte du jugement (la poser demande un nouveau jugement)", () => {
    const out = PY(`import juge_accroches as J
a = {'texte': 't', 'ecran': 'e', 'image': 'i', 'verrou': 'v', 'levier': 'toi'}
print(J.signature('p', [a]) == J.signature('p', [dict(a)]), J.signature('p', [a]) == J.signature('p', [{**a, 'client': True}]))`);
    expect(out).toBe("True False");
  });
});

describe("Clap 3.25 : la mise en garde (« ne fais jamais ceci pendant que cela »)", () => {
  it("un levier reconnu par le juge et nommé dans le bilan", () => {
    const out = PY(`import juge_accroches as J, bilan_accroches as B
print('alerte' in J.LEVIERS, B.NOM_LEVIER.get('alerte'))`);
    expect(out).toBe("True la mise en garde");
  });
  it("le juge : risque vrai et de la taille dite, jamais sur la santé, seul ordre permis", () => {
    const J = lire("recettes/juge-accroches.md");
    expect(J).toMatch(/\*\*La mise en garde\*\* \(levier `alerte`/);
    expect(J).toMatch(/grossi, deviné ou inventé = 0/);
    expect(J).toMatch(/sur la santé ou le corps = 0/);
    expect(J).toMatch(/un ordre pour la chaîne \(abonne-toi, commente\) = 0/);
  });
  it("la recette : le levier, ses règles, et les fiches du quotidien", () => {
    const R = lire("recettes/accroche.md");
    expect(R).toMatch(/\| \*\*La mise en garde\*\* \(`alerte`\) \|/);
    expect(R).toMatch(/\*\*Jamais sur la santé ni le corps\*\*/);
    expect(R).toMatch(/\*\*C'est le seul ordre permis au spectateur\*\*/);
    expect(lire("recettes/categories.md")).toMatch(/- `astuces` : .*qu'il ne faut jamais faire en même temps qu'un autre \(.*`alerte`\)\./);
    expect(lire("vendeur/notes.txt")).toMatch(/la mise en garde/);
  });
});

describe("Clap 3.25 : la version", () => {
  it("la note pour le client (la version elle-même est contrôlée par le test de la 3.26)", () => {
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.25 — /m);
  });
});
