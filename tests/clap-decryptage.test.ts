// Clap 3.29 (fabrique-videos/kit) : le style « Le décryptage » (`decryptage`), noir et or, demandé par le propriétaire
// (« Je veux faire exactement ce style de vidéo dans clap », puis « Oui ajoute le style décryptage dans Clap », décembre 2026),
// et le sujet « Politique et institutions » (`politique`), que le client coche lui-même. Ses règles : les vrais visages
// seulement de personnes publiques dans leur rôle public, en photos libres créditées, jamais retouchées ni moquées ; chaque
// fait dans deux sources ; chaque citation avec sa source et sa date ; la politique jamais cochée à la place du client.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
type Choix = { CLAP_STYLES: string[][]; CLAP_COMPAT: Record<string, string[]>; CLAP_SUJETS: string[][]; CLAP_SANS_SUJET: string[]; CLAP_REGLES_SUJET: Record<string, string>; clapVaAvec: (st: string, su: string) => boolean; clapChercherSujets: (q: string) => string[] };
const CH = new Function(lire("app/choix.js") + "\nreturn {CLAP_STYLES, CLAP_COMPAT, CLAP_SUJETS, CLAP_SANS_SUJET, CLAP_REGLES_SUJET, clapVaAvec, clapChercherSujets};")() as Choix;

describe("le style « Le décryptage »", () => {
  it("est dans la liste, avec son image, sa recette, son exemple et toutes ses pièces", () => {
    const st = CH.CLAP_STYLES.find((x) => x[0] === "decryptage");
    expect(st?.[2]).toBe("Le décryptage");
    expect(CH.CLAP_SANS_SUJET).not.toContain("decryptage");
    const img = fs.statSync(path.join(KIT, "app/images/styles/decryptage.jpg")).size;
    expect(img).toBeGreaterThan(3000);
    expect(img).toBeLessThan(32000);
    const f = lire("moteur/src/formats/decryptage.tsx");
    for (const c of ["PlanDecryptage", "TitreDec", "CarteDuCiel", "GrandNumero", "TexteOfficiel", "Hemicycle", "FichePersonne", "GrandChiffre", "Compteur", "ListeCoches", "Citation", "LivreSalle", "PorteSalle"])
      expect(f, c).toContain(`export const ${c}`);
    // la source de chaque image est obligatoire, et le format ne dépend d'aucune nouveauté vendue à part
    expect(f).toMatch(/credit: string; children/);
    expect(f).not.toContain("modules/3d");
    // il ne passe pas par '../formats' (index) : ses grandes images ne sont lues que par les vidéos de ce style
    expect(lire("moteur/src/formats/index.ts")).not.toContain("decryptage");
    // 3.34 : ses décors sont calculés d'avance dans l'atelier : plus de 3D pendant le montage, il se monte sur tous les ordinateurs
    expect(f).not.toMatch(/@react-three|from 'three'|ThreeCanvas/);
    for (const o of ["outils/rendu.py", "outils/apercu.py"]) expect(lire(o), o).toContain(`re.search(r"""(modules/3d|formats/(decoupe|pixels))['"]"""`);
    for (const o of ["app/serveur.mjs", "app/page.html"]) expect(lire(o).match(/const STYLES_3D = [^\n]*/)![0], o).not.toContain("decryptage");
    const ex = lire("exemples/styles/decryptage.tsx");
    expect(ex).toContain("from '../formats/decryptage'");
    expect(ex).toContain("export const PLANS");
    expect((ex.match(/<PlanDecryptage /g) || []).length).toBe((ex.match(/^\t\[/gm) || []).length);   // chaque plan a son cadre
    for (const m of ex.matchAll(/<PlanDecryptage [^>]*credit=\{?["A-Z]/g)) expect(m[0]).toBeTruthy();
    expect((ex.match(/credit=/g) || []).length).toBe((ex.match(/<PlanDecryptage /g) || []).length);
  });
  it("se marie aux sujets qui ont des pièces à montrer, jamais à une affaire, une peur ou une blague", () => {
    const sujets = new Set(CH.CLAP_SUJETS.map((x) => x[0]));
    for (const s of CH.CLAP_COMPAT.decryptage) expect(sujets.has(s), s).toBe(true);
    for (const s of ["politique", "lois", "histoire", "explique", "vies", "records"]) expect(CH.clapVaAvec("decryptage", s), s).toBe(true);
    for (const s of ["crimes", "peur", "humour", "sketchs", "contes", "cinema"]) expect(CH.clapVaAvec("decryptage", s), s).toBe(false);
    const md = lire("recettes/styles.md");
    expect((md.match(/^\| `decryptage` \|/gm) || []).length).toBe(2);
  });
  it("la recette dit les règles du propriétaire", () => {
    const r = lire("recettes/styles/decryptage.md");
    expect(r).toContain("**Chaque fait dans deux sources sérieuses**");
    expect(r).toContain("**Chaque image dit sa source**");
    expect(r).toContain("**Les vrais visages : seulement des personnes publiques, dans leur rôle public**");
    expect(r).toContain("**Jamais une photo retouchée, inventée ou fabriquée, jamais un visage déformé, moqué");
    expect(r).toContain("toujours avec **sa source et sa\n  date**");
    expect(r).toContain("**Le texte officiel est recopié mot pour mot**");
    expect(r).toContain("**Regarde chaque photo avant de la prendre**");
    expect(r).toContain("**La politique est un sujet à part**, que le client coche lui-même");
    expect(r).toContain('"sousTitres": "bas"');
    expect(lire("recettes/styles/decryptage.md")).toContain("## Le début");   // 3.33 : son début est dans sa fiche
    const pris = JSON.parse(lire("recettes/sujets-pris.json")).sujets;
    expect(pris.some((x: { styles: string[] }) => x.styles.includes("decryptage"))).toBe(true);
  });
  it("le contrôleur, le relecteur, l'épreuve de clarté, le profil du début et les consignes le connaissent", () => {
    expect(lire("outils/verifier.py")).toContain("'decryptage': 'PlanDecryptage'");
    expect(lire("outils/ecriture.py")).toMatch(/RACONTES = \(.*'decryptage'\)/);
    expect(lire("outils/juge_clarte.py")).toMatch(/RACONTES = \(.*'decryptage'\)/);
    expect(lire("outils/juge_clarte.py")).toMatch(/EXPLIQUES = \(.*'decryptage'\)/);
    expect(lire("outils/profils_debut.py")).toContain("'decryptage': P(");
    const s = lire("app/serveur.mjs");
    expect(s).toContain("if (style === 'decryptage') return `Pour ");
    expect(s).toMatch(/un vrai visage n'est permis que pour une personne publique dans son rôle public/);
    const c = lire("CLAUDE.md");
    expect(c).toMatch(/pixels, motion, decryptage\)/);
    expect(c).toContain("**Le décryptage** (`decryptage`)");
    expect(c).toMatch(/dans « Le\s+décryptage », seulement une personne publique dans son rôle public/);
  });
  it("le contrôle bloque un visage sans licence libre, et demande l'auteur et la licence dans la source de l'image", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-dec-"));
    const code = `import sys, json, pathlib; sys.path.insert(0, sys.argv[1]); import verifier
P = []
verifier.verifier_style({}, {}, pathlib.Path(sys.argv[2]), 'decryptage', P)
print(json.dumps(P, ensure_ascii=False))`;
    const essai = (plans: string, medias: unknown) => {
      fs.writeFileSync(path.join(d, "plans.tsx"), plans);
      fs.writeFileSync(path.join(d, "config.json"), JSON.stringify({ sousTitres: "bas" }));
      fs.writeFileSync(path.join(d, "medias.json"), JSON.stringify(medias));
      const out = execFileSync("python3", ["-c", code, path.join(KIT, "outils"), d], { encoding: "utf8" });
      return JSON.parse(out.trim().split("\n").pop()!) as { gravite: string; quoi: string }[];
    };
    const fiche = `<PlanDecryptage credit="Photo : European Parliament, CC BY 2.0, Wikimedia Commons"><FichePersonne photo="borne.jpg" nom="X" fonction="Y" /></PlanDecryptage>`;
    const bon = [{ fichier: "medias/borne.jpg", auteur: "European Parliament", licence: "CC BY 2.0", source: "Wikimedia Commons" }];
    expect(essai(fiche, bon).filter((p) => /licence/.test(p.quoi))).toEqual([]);
    expect(essai(fiche, []).some((p) => p.gravite === "bloquant" && /licence libre/.test(p.quoi))).toBe(true);
    expect(essai(fiche.replace("European Parliament, CC BY 2.0, ", ""), bon).some((p) => p.gravite === "a_corriger" && /l’auteur et la licence/.test(p.quoi))).toBe(true);
    // la photo d'une personne porte son nom dans le titre de son fichier (essai : une plaque de rue à la place de Michel Rocard)
    const rocard = `<PlanDecryptage credit="Photo : Mu, CC BY-SA 3.0, Wikimedia Commons"><FichePersonne photo="rocard.jpg" nom="Michel Rocard" fonction="Y" /></PlanDecryptage>`;
    const plaque = [{ fichier: "medias/rocard.jpg", auteur: "Mu", licence: "CC BY-SA 3.0", titre: "Plaque Jean Monnet, 94 boulevard Flandrin, Paris 16.jpg" }];
    expect(essai(rocard, plaque).some((p) => p.gravite === "bloquant" && /ne nomme pas Michel Rocard/.test(p.quoi))).toBe(true);
    const vraie = [{ ...plaque[0], titre: "Michel Rocard 1988.jpg" }];
    expect(essai(rocard, vraie).filter((p) => /ne nomme pas/.test(p.quoi))).toEqual([]);
    expect(essai(fiche.replace('nom="X"', 'nom="Élisabeth Borne"'), [{ ...bon[0], titre: "Elisabeth Borne 2022.jpg" }]).filter((p) => /ne nomme pas/.test(p.quoi))).toEqual([]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("la recherche de photos libres réessaie sans accents et avec moins de mots, et nomme les fichiers sans accent", () => {
    const code = `import sys, json; sys.path.insert(0, sys.argv[1]); import medias
print(json.dumps([medias.recherches_commons('Michel Rocard Premier ministre'), medias.recherches_commons('Élisabeth Borne'), medias.recherches_commons('Matignon')], ensure_ascii=False))`;
    const out = execFileSync("python3", ["-c", code, path.join(KIT, "outils")], { encoding: "utf8" });
    expect(JSON.parse(out.trim().split("\n").pop()!)).toEqual([
      ["Michel Rocard Premier ministre", "Michel Rocard Premier", "Michel Rocard"],
      ["Élisabeth Borne", "Elisabeth Borne"],
      ["Matignon"],
    ]);
    expect(lire("outils/medias.py")).toMatch(/sans_accents\(q\)\.lower\(\)/);
  });
});

describe("le sujet « Politique et institutions »", () => {
  it("est un sujet du monde, avec sa règle : coché seulement par le client, expliquer sans prendre parti", () => {
    const s = CH.CLAP_SUJETS.find((x) => x[0] === "politique");
    expect(s?.[2]).toBe("Politique et institutions");
    expect(s?.[4]).toBe("monde");
    expect(CH.clapChercherSujets("49.3")).toContain("politique");
    const r = CH.CLAP_REGLES_SUJET.politique;
    expect(r).toMatch(/que le client coche lui-même : Clap ne le coche jamais à sa place et ne le déduit jamais de sa phrase/);
    expect(r).toMatch(/jamais prendre parti/);
    expect(r).toMatch(/rien sur une élection en cours/);
    expect(r).toMatch(/chaque citation avec sa source et sa date/);
  });
  it("ne va jamais avec un style à images réelles ni avec un style qui fait rire ou peur", () => {
    for (const st of ["decryptage", "motion", "quiz", "vraifaux", "presentateur", "dessin", "chiffres"]) expect(CH.clapVaAvec(st, "politique"), st).toBe(true);
    for (const st of ["reel", "histoire_ecran", "pov", "peur", "sms", "emojis", "preferes", "duel", "miniserie", "expression", "avantapres"]) expect(CH.clapVaAvec(st, "politique"), st).toBe(false);
  });
  it("les consignes et les recettes le disent", () => {
    const c = lire("CLAUDE.md");
    expect(c).toContain("**« Politique et institutions »** (`politique`) **est un sujet à part, que le client coche lui-même**");
    expect(c).toMatch(/ne le déduis jamais de sa phrase/);
    const cat = lire("recettes/categories.md");
    expect(cat).toContain("**un sujet à part, que le client coche lui-même.**");
    expect(cat).toContain("| `politique` | 🗳️ Politique et institutions |");
    expect(cat.split("## Où chercher la pépite")[1]).toContain("- `politique` : le paradoxe d'une règle que tout le monde a entendue");
    expect(lire("recettes/reperes-thematiques.md")).toContain("| `politique` |");
  });
});
