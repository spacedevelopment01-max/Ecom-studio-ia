// Clap 3.26 (fabrique-videos/kit) : le style « Le graphique animé » (`motion`), le motion design, demandé par le propriétaire
// (« Rajoute le style motion design dans clap », puis « Tout ce que Claude sait faire en motion design clap doit savoir le
// faire », décembre 2026) : typographie qui bouge, formes qui se transforment, tracés et icônes qui se dessinent, nombres qui
// défilent, graphiques, caméra et profondeur, passages, 3D, particules, téléphone ; tout dessiné par Clap.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; CLAP_SANS_SUJET: string[]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, CLAP_SANS_SUJET, clapVaAvec};")() as Choix;

describe("le style « Le graphique animé »", () => {
  it("est dans la liste, avec son image, sa recette, son exemple et toute la boîte à outils du motion design", () => {
    const st = CH.CLAP_STYLES.find((x) => x[0] === "motion");
    expect(st?.[2]).toBe("Le graphique animé");
    expect(CH.CLAP_SANS_SUJET).not.toContain("motion");
    const img = fs.statSync(path.join(KIT, "app/images/styles/motion.jpg")).size;
    expect(img).toBeGreaterThan(3000);
    expect(img).toBeLessThan(32000);
    expect(lire("moteur/src/formats/index.ts")).toContain("export * from './motion'");
    const f = lire("moteur/src/formats/motion.tsx");
    const briques = [
      "PlanMotion", "FondMotion", "Mots", "Titre3D", "Defile",                  // la typographie qui bouge
      "Forme", "Morph", "Trace", "Fleche", "IconeTrait", "Pastille", "Pointe",   // formes, transformation, tracés, icônes
      "Histogramme", "Courbe", "Camembert", "Anneau", "Pictos", "Frise", "Echelle", "ListeIcones",   // les données
      "Camera", "Couche", "Anime", "Masque",                                    // caméra, profondeur, mouvement libre, masques
      "Volet", "Partage", "Carte3D", "Cube", "Particules", "Telephone", "Notif", "FinMotion"];
    for (const c of briques) expect(f, c).toContain(`export const ${c}`);
    // les dix façons de faire arriver les mots, les courbes de mouvement, les douze formes et les six passages
    for (const m of ["monte", "ressort", "flou", "zoom", "tampon", "vague", "coupe", "lettres", "machine", "glisse"]) expect(f).toContain(`'${m}'`);
    for (const c of ["lin", "sortie", "douce", "rebond", "elastique", "entree"]) expect(f).toMatch(new RegExp(`\\b${c}: `));
    for (const v of ["balaye", "rond", "volets", "formes", "eclair", "rideau"]) expect(f).toContain(`'${v}'`);
    // aucune nouvelle dépendance : tout est dessiné en React et en SVG
    expect(f).not.toMatch(/from '@remotion\/(paths|shapes|transitions)'/);
    const ex = lire("exemples/styles/motion.tsx");
    expect(ex).toContain("from '../formats'");
    expect(ex).toContain("export const PLANS");
    expect((ex.match(/<PlanMotion/g) || []).length).toBe((ex.match(/^\t\[\d/gm) || []).length);   // chaque plan a son fond
  });
  it("chaque forme se transforme en n'importe quelle autre (même nombre de points, rangés par angle)", async () => {
    const src = lire("moteur/src/formats/motion.tsx");
    const types = [...src.matchAll(/^\t(\w+): \(\) =>/gm)].map((m) => m[1]);
    expect(types).toEqual(["rond", "carre", "triangle", "etoile", "hexagone", "losange", "coeur", "goutte", "bulle", "eclair", "fleche", "croix"]);
  });
  it("se marie aux sujets qui se montrent en chiffres, en étapes ou en comparaisons, jamais à une histoire ni à une affaire", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const s of CH.CLAP_COMPAT.motion) expect(sujets.has(s), s).toBe(true);
    for (const s of ["science", "espace", "argent", "techno", "explique", "records"]) expect(CH.clapVaAvec("motion", s), s).toBe(true);
    for (const s of ["crimes", "peur", "contes", "marques", "cinema"]) expect(CH.clapVaAvec("motion", s), s).toBe(false);
    const md = lire("recettes/styles.md");
    expect((md.match(/^\| `motion` \|/gm) || []).length).toBe(2);   // la liste et la table des sujets
  });
  it("la recette dit les règles : chiffres des sources, mots calés sur la voix, rien de figé, aucun logo", () => {
    const r = lire("recettes/styles/motion.md");
    expect(r).toContain("deux sources sérieuses");
    expect(r).toContain("**calés sur la voix**");
    expect(r).toContain("**quelque chose bouge toujours**");
    expect(r).toContain("aucune marque ni aucun logo redessiné");
    expect(r).toContain('"sousTitres": "bas"');
    expect(lire("recettes/styles/motion.md")).toContain("## Le début");   // 3.33 : son début est dans sa fiche
    const pris = JSON.parse(lire("recettes/sujets-pris.json")).sujets;
    expect(pris.some((x: { styles: string[] }) => x.styles.includes("motion"))).toBe(true);   // le sujet de l'exemple n'est jamais refait dans ce style
  });
  it("le contrôleur, le relecteur, l'épreuve de clarté, le profil du début et les consignes le connaissent", () => {
    expect(lire("outils/verifier.py")).toContain("'motion': 'PlanMotion'");
    expect(lire("outils/ecriture.py")).toMatch(/RACONTES = \(.*'motion'[,)]/);
    expect(lire("outils/juge_clarte.py")).toMatch(/RACONTES = \(.*'motion'[,)]/);
    expect(lire("outils/juge_clarte.py")).toMatch(/EXPLIQUES = \(.*'motion'[,)]/);
    expect(lire("outils/profils_debut.py")).toContain("'motion': P(");
    expect(lire("app/serveur.mjs")).toContain("if (style === 'motion') return `Pour ");
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/decoupe, lepourquoi, pixels, motion[,)]/);
    expect(c).toContain("**Le graphique animé** (`motion`)");
  });
  it("la note pour le client (la version elle-même est contrôlée par le test de la 3.27)", () => {
    const n = lire("vendeur/notes.txt");
    expect(n).toMatch(/^3\.26 — Un nouveau style : « Le graphique animé »/m);
    expect(n).toMatch(/^3\.26 — .*Si tu étais avant la 3\.25 : /m);
  });
});
