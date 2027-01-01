// Clap 3.18 (fabrique-videos/kit) : le style « Le pourquoi du quotidien » (`lepourquoi`), d'après une vidéo envoyée par le
// propriétaire (« Analyse cette vidéo et si le style n'existe pas créer le et je veux que ça parle de choses que les gens ont
// ou connaissent mais il ne savent pas pk », décembre 2026) : un visage rond qui vit la chose, un titre fixe en haut avec sa
// barre, des étiquettes de partie, des tuiles d'icônes, une chaîne de causes, une loupe ; jamais un conseil de santé.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; CLAP_SANS_SUJET: string[]; clapVaAvec: (st: string, su: string) => boolean };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, CLAP_SANS_SUJET, clapVaAvec};")() as Choix;

describe("le style « Le pourquoi du quotidien »", () => {
  it("est dans la liste, avec son image, sa recette, son exemple et ses briques", () => {
    const st = CH.CLAP_STYLES.find((x) => x[0] === "lepourquoi");
    expect(st?.[2]).toBe("Le pourquoi du quotidien");
    expect(CH.CLAP_SANS_SUJET).not.toContain("lepourquoi");
    const img = fs.statSync(path.join(KIT, "app/images/styles/lepourquoi.jpg")).size;
    expect(img).toBeGreaterThan(3000);
    expect(img).toBeLessThan(32000);
    expect(lire("moteur/src/formats/index.ts")).toContain("export * from './quotidien'");
    const f = lire("moteur/src/formats/quotidien.tsx");
    for (const c of ["PlanQuotidien", "TitreQuotidien", "Rubrique", "Tete", "Icone", "Tuiles", "Chaine", "LoupeQuotidien", "Coche", "GrosMot", "FinQuotidien"])
      expect(f, c).toContain(`export const ${c}`);
    const ex = lire("exemples/styles/lepourquoi.tsx");
    expect(ex).toContain("from '../formats'");
    expect(ex).toContain("export const PLANS");
    // le titre fixe est le même sur tous les plans
    expect((ex.match(/<P debut=/g) || []).length).toBe((ex.match(/^\t\[\d/gm) || []).length);
  });
  it("ne se marie qu'aux sujets du quotidien, jamais à une histoire ou à une affaire", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const s of CH.CLAP_COMPAT.lepourquoi) expect(sujets.has(s), s).toBe(true);
    expect(CH.clapVaAvec("lepourquoi", "pourquoi")).toBe(true);
    expect(CH.clapVaAvec("lepourquoi", "corps")).toBe(true);
    expect(CH.clapVaAvec("lepourquoi", "crimes")).toBe(false);
    expect(CH.clapVaAvec("lepourquoi", "batailles")).toBe(false);
    const md = lire("recettes/styles.md");
    expect((md.match(/^\| `lepourquoi` \|/gm) || []).length).toBe(2);   // la liste et la table des sujets
  });
  it("la recette dit les règles : chose vécue par tous, réponse vérifiée, titre fixe, jamais un conseil de santé", () => {
    const r = lire("recettes/styles/lepourquoi.md");
    expect(r).toContain("tout le monde a, vit ou connaît");
    expect(r).toContain("deux sources sérieuses");
    expect(r).toMatch(/Pas de conseil de santé, jamais/);
    expect(r).toMatch(/le même sur tous les plans/);
    expect(r).toContain('"sousTitres": "bas"');
    expect(lire("recettes/styles/lepourquoi.md")).toContain("## Le début");   // 3.33 : son début est dans sa fiche
  });
  it("le contrôleur, le relecteur, l'épreuve de clarté et les consignes le connaissent", () => {
    expect(lire("outils/verifier.py")).toContain("'lepourquoi': 'PlanQuotidien'");
    expect(lire("outils/ecriture.py")).toMatch(/RACONTES = \(.*'lepourquoi'/);
    expect(lire("outils/juge_clarte.py")).toMatch(/RACONTES = \(.*'lepourquoi'/);
    expect(lire("app/serveur.mjs")).toContain("if (style === 'lepourquoi') return `Pour ");
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/chaquepays, cheztoi, dossier, decoupe, lepourquoi(, pixels)?(, motion)?(, decryptage)?(, mannequins)?, combat\)/);
    expect(c).toContain("**Le pourquoi du quotidien** (`lepourquoi`)");
    expect(c).toContain("**jamais un conseil de santé ni un remède**");
  });
});
