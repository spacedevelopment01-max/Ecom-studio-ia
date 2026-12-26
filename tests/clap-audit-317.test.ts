// Clap 3.17, l'audit complet (fabrique-videos/AUDIT-CLAP.md) : ce qui a été corrigé après comparaison avec les meilleures
// chaînes du monde, élément par élément.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const { ficheSujet } = await import(/* @vite-ignore */ path.resolve(import.meta.dirname, "../fabrique-videos/kit/app/coffre.mjs")) as { ficheSujet: (c: string, id: string, r?: string) => string | null };
const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_SUJETS, clapFamille};")();

describe("B. Les repères mondiaux, thématique par thématique", () => {
  const R = lire("recettes/reperes-thematiques.md");
  it("chacune des 52 thématiques a sa ligne, et la recherche de la mise en route commence par là", () => {
    const ids: string[] = CH.CLAP_SUJETS.map((s: string[]) => s[0]);
    expect(ids.length).toBe(52);
    // 3.33 : la ligne de chaque sujet est dans sa fiche, donnée par l'outil « recette » (sans relire les 52)
    for (const id of ids) {
      const ligne = R.split("\n").find((l) => l.startsWith("| `" + id + "` |")); expect(ligne, id).toBeTruthy();
      const fiche = ficheSujet(lire("recettes/categories.md"), id, R)!, [, quoi, forme, demande] = ligne!.slice(2, -2).split(" | ");
      expect(fiche, id).toContain("## Ce qui a déjà cartonné"); for (const x of [quoi, forme, demande]) expect(fiche, id).toContain(x.trim());
    }
    expect(lire("recettes/demande.md")).toContain("**Lis d'abord la fiche de chaque thématique de la chaîne**");
  });
  it("aucun chiffre sans source : chaque ligne qui cite un chiffre a un lien, ou dit qu'il n'y en a pas", () => {
    for (const l of R.split("\n").filter((x) => /^\| `/.test(x))) {
      if (/\d+([,.]\d+)? ?(M|millions|milliards|%)/.test(l)) expect(l, l.slice(0, 40)).toMatch(/https?:\/\/|Wikipédia|Guinness|The Tab|Revid|vendeur|Zack D\. Films|Thomasnet|Pew|à revérifier/);
    }
    expect(R).toContain("Jamais un de ces chiffres dans une vidéo ni dans un texte pour le client");
  });
});

describe("N. Le parcours du client : la page conseille les choix qui font des vues", () => {
  const P = lire("app/page.html");
  it("1 à 3 sujets proches, 2 ou 3 styles, 1 vidéo par jour au départ", () => {
    expect(P).toContain("Conseil : 1 à 3 sujets proches, pour qu’on sache tout de suite de quoi parle ta chaîne");
    expect(P).toContain("Conseil : 2 ou 3 styles, pour qu’on reconnaisse ta chaîne au premier coup d’œil");
    expect(P).toContain("je te conseille 1 par jour au départ, puis 2 quand tes vidéos sont toujours prêtes à temps");
    expect(P).not.toContain("aucun : je mélange");
  });
  it("le conseil doux s'affiche au-delà de 3 sujets de plus de 2 familles, ou de 4 styles", () => {
    const i = P.indexOf("function alerteDispersion"), j = P.indexOf("function texteEnvoi");
    const f = new Function("clapFamille", P.slice(i, j) + "; return alerteDispersion;")(CH.clapFamille);
    const L = CH.CLAP_SUJETS.map((s: string[]) => s[0]);
    expect(f(["histoire", "mysteres", "crimes"], ["dessin"])).toEqual([]);
    const loin = ["histoire", "science", "cuisine", "sport"].filter((x) => L.includes(x));
    expect(f(loin, ["dessin"]).length).toBe(1);
    expect(f(["histoire"], ["dessin", "quiz", "reel", "top", "sms"]).length).toBe(1);
  });
  it("le programme se prépare dès « Tourner ma chaîne », à une vidéo par jour", () => {
    const S = lire("app/serveur.mjs");
    const t = S.slice(S.indexOf("tourner_chaine(c, d) {"), S.indexOf("const VOIX_CHANGEE"));
    expect(t).toContain("type: 'prolonger_programme', par_jour: 1");
  });
  it("les 3 premières idées montrent leur preuve, les styles à vraies images annoncent la clé Pixabay, et plus de « vidéos de 45 s »", () => {
    expect(P).toContain("preuve = preuveIdee(x);");   // 3.33 : rangée sous « Pourquoi cette idée ? » (joué dans clap-333-refonte)
    expect(P).toContain("<summary>Pourquoi cette idée ?</summary>${preuve}</details>");
    expect(P).toContain("${besoinPixabay(id) ? '<span class=\"sans\">Clé Pixabay gratuite à coller</span>' : ''}");
    expect(P).not.toContain("vidéos de 45 s");
    expect(P).toContain("sec * 18 / 1000");
    expect(P).toContain("<b>Il manque une voix à ta chaîne.</b> Installe la voix gratuite");
  });
});

describe("G. Les sous-titres restent hors de la zone des réseaux", () => {
  it("le bas du texte ne descend jamais sous 79 % de la hauteur, et 125 px de marge de chaque côté", () => {
    const F = lire("moteur/src/Film.tsx");
    expect(F).toContain("paddingBottom: 1920 - 1510");
    expect(F).toContain("maxWidth: LARGE + 8, lineHeight: 1.05");   // 3.33 : 830 px au plus (les boutons des applications)
    expect(Number(/LARGE = (\d+)/.exec(lire("moteur/src/groupes.ts"))![1])).toBeLessThanOrEqual(830);
    expect(F).not.toContain("paddingTop: 1395");
    expect(lire("outils/verifier.py")).toContain("BANDE_SOUS_TITRES = {'bas': (0.66, 0.80), 'petit': (0.76, 0.84)}");
  });
});

describe("C. La mini-série : la scène se voit dès la première image", () => {
  it("le générique est une petite pastille en haut à gauche, plus le nom en très grand", () => {
    const M = lire("moteur/src/formats/miniserie.tsx");
    const g = M.slice(M.indexOf("export const Generique"), M.indexOf("export const Heure"));
    expect(g).toContain("ÉP. {EP.numero}");
    expect(g).not.toContain("fontSize: 96");
  });
});

describe("I. La vidéo longue assemblée toute seule ne part qu'avec Pilote allumé", () => {
  it("sans Pilote, elle attend que le client la poste", () => {
    expect(lire("app/auto.mjs")).toContain("if (x.auto && pa.actif && e.pilote?.actif && pa.service === 'postforme'");
    expect(lire("app/page.html")).toContain("!(c.auto && E.offre === 'pilote' && E.publication_auto?.actif && E.pilote?.actif)");
  });
});

describe("D et H. La fin nette, les hashtags YouTube, les séries reliées, les textes coupés proprement", () => {
  it("la vidéo s'arrête dès que la promesse est tenue, et l'image change toutes les 1,5 à 2 s partout", () => {
    const E = lire("recettes/ecriture.md");
    expect(E).toContain("**La vidéo s'arrête dès que la promesse est tenue**");
    expect(E).not.toContain("quelque chose de nouveau toutes les 2 à 4 s");
  });
  it("les 3 hashtags les plus précis en tête de la description, et les parties d'une série se renvoient l'une à l'autre", () => {
    expect(lire("CLAUDE.md")).toContain("dans `description`, les 3 hashtags les plus précis d'abord : YouTube les montre au-dessus du titre");
    expect(lire("recettes/series.md")).toContain("**Relier les parties** : le `commentaire` de la partie k");
  });
  it("un texte trop long pour X, Threads ou Bluesky se coupe à la fin d'un mot", () => {
    const A = lire("app/auto.mjs");
    const i = A.indexOf("function coupeMot"), j = A.indexOf("async function publierCompilation");
    const coupe = new Function(A.slice(i, j) + "; return coupeMot;")();
    expect(coupe("court", 270)).toBe("court");
    const t = "Le phare de Tévennec est le plus hanté de France et personne ne veut y vivre depuis cent ans #phare #mystere";
    const r = coupe(t, 60);
    expect(r.length).toBeLessThanOrEqual(60);
    expect(r.endsWith("…")).toBe(true);
    expect(t.startsWith(r.slice(0, -1))).toBe(true);
    expect(t[r.length - 1]).toBe(" ");
    expect(A).not.toContain("legende.slice(0, 270)");
  });
});

describe("N. Une vidéo n'est jamais marquée « Publiée » avant d'être en ligne", () => {
  it("après « Je publie » sans publication automatique, la page dit « À publier par toi » ; avec, « Programmée »", () => {
    const P = lire("app/page.html");
    expect(P).toContain("v.publiee ? 'Publiée' : v.diffusion?.mode === 'auto' ? 'Programmée' : 'À publier par toi'");
    expect(P).toContain("i === 5 && c === 5 && !v.publiee ? (v.diffusion?.mode === 'auto' ? 'Programmée' : 'À publier par toi') : n");
  });
});
describe("N. Les mots anglais des autres sites sont expliqués", () => {
  it("les boutons d'ElevenLabs et de Modal gardent leur nom (c'est ce qu'il voit), avec leur sens en français", () => {
    const P = lire("app/page.html");
    expect(P).toContain("« API Keys » (tes clés) › « Create API Key » (créer une clé)");
    expect(P).toContain("« Settings » (les réglages), puis « Usage & billing » (utilisation et paiement)");
    expect(P).not.toContain("« API Keys » › « Create API Key »");
  });
});

describe("K. Chaque vidéo comparée à la moyenne de sa chaîne, et l'heure de publication", () => {
  it("le bilan range les écarts à la moyenne (à partir de 3 vidéos notées) et les heures de publication", async () => {
    const { execFileSync } = await import("node:child_process");
    const code = `
import sys, json; sys.path.insert(0, 'outils')
import bilan_accroches as b
V = lambda r, vues, h: {'titre': f'v{r}', 'categorie': 'crimes', 'resultats': {'reste': f'{r} %', 'vues': vues, 'heure': h}}
e = {'videos': {'a': V(80, 3000, '19h30'), 'b': V(50, 200, '12h'), 'c': V(65, 1000, '19h'), 'd': V(45, 150, '12h30')}}
B = b.bilan_de_etat(e)
deux = b.bilan_de_etat({'videos': {'a': V(80, 3000, '19h30'), 'b': V(50, 200, '12h')}})
print(json.dumps({'chaine': B['chaine'], 'ecarts': [(x['id'], x['ecart_reste'], x['fois_vues']) for x in B['ecarts']],
  'heures': [(g['cle'], g['videos']) for g in B['heures']], 'deux': deux['ecarts'], 'app': sorted(b.apprentissage(B)['groupes'])}))`;
    const r = JSON.parse(execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" }));
    expect(r.chaine).toEqual({ reste: 60, fin: null, vues: 600, videos: 4 });
    expect(r.ecarts).toEqual([["a", 20, 5], ["c", 5, 1.7], ["b", -10, 0.3], ["d", -15, 0.2]]);
    expect(r.heures).toEqual([["soir", 2], ["midi", 2]]);
    expect(r.deux).toEqual([]);
    expect(r.app).toContain("heures");
  });
});

describe("G. Rien d'important sous les onglets du haut de l'application", () => {
  it("le défi « Tu fais N/N ? » des jeux, la pastille de l'intrus et la mini-série commencent à 190 px ou plus", () => {
    const B = lire("moteur/src/formats/base.tsx");
    expect(B).toContain("export const BANDEAU_DEFI_HAUT = 190;");
    expect(B).toContain("({defi, top = BANDEAU_DEFI_HAUT, encre = '#1a1030'})");
    expect(lire("moteur/src/formats/emojis.tsx")).not.toMatch(/<BandeauDefi defi=\{defi\} top=/);
    // 26 décembre 2026 : dans un quiz, le bandeau est posé dans la page du jeu : sa place dans la page + la sienne = 190
    const Q = lire("moteur/src/formats/quiz.tsx"); expect(Number(Q.match(/left: 0, width: 1080, top: (\d+), height: 1385 - \1/)![1]) + Number(Q.match(/<BandeauDefi defi=\{defi\} top=\{(\d+)\}/)![1])).toBe(190);
    const I = lire("moteur/src/formats/intrus.tsx");
    expect(I).toContain("position: 'absolute', top: 190, width: 1080");
    // 3.33 : la grille commence sous la consigne, et son compte à rebours finit au-dessus des textes de l'application (y = 1515)
    const nombre = (r: RegExp) => Number(I.match(r)![1]);
    const sommet = nombre(/sommet = (\d+);/), sous = nombre(/haut=\{sommet \+ haut \+ (\d+)\}/), chrono = nombre(/<Chrono t=\{t\} debut=\{compteA\} duree=\{reflexion\} J=\{J\} taille=\{(\d+)\}/);
    expect(sommet).toBeGreaterThanOrEqual(340);
    expect(sommet + nombre(/const L = \d+, H = (\d+)/) + sous + chrono).toBeLessThanOrEqual(1515);
    const M = lire("moteur/src/formats/miniserie.tsx");
    expect(M).not.toMatch(/top: 1[0-2]0[,}]/);
    expect((M.match(/top: 250/g) || []).length).toBe(3);
    const P = lire("moteur/src/formats/preferes.tsx");
    expect(P).toContain("position: 'absolute', top: 196, width: 1080");
    expect(P).toContain("position: 'absolute', top: 214, right: 40");
    expect(lire("moteur/src/formats/objets.tsx")).toContain("position: 'absolute', left: 40, right: 40, top: 180, textAlign: 'center'");
    const R = lire("moteur/src/formats/presentateur.tsx");
    expect(R).toContain("position: 'absolute', left: 40, right: 40, top: 185, textAlign: 'center'");
    expect(R).toContain("tabY = 380");
    expect(lire("moteur/src/formats/fondhypnotique.tsx")).toContain("position: 'absolute', top: 185, left: 0, right: 0, display: 'flex', flexDirection: 'column'");
  });
});

describe("A. La photo de profil et la bannière reprennent l'identité de la chaîne", () => {
  it("la consigne images_reseaux lit identite.json du compte", () => {
    expect(lire("CLAUDE.md")).toContain("**son identité visuelle** (`identite.json` du compte");
  });
});
