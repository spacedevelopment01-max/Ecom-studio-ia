// Clap 3.15 : des textes écrits comme on parle (« On change de pays. On change de pays. On change de pays. » est refusé).
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });
const humain = (texte: string, style: string) =>
  JSON.parse(PY(`import sys, json; sys.path.insert(0, 'outils')
from ecriture import humain, phrases
print(json.dumps(humain(phrases(${JSON.stringify(texte)}), ${JSON.stringify(style)})))`)) as { gravite: string; quoi: string }[];

const MAUVAIS =
  "En France, Strasbourg tient son marché de Noël depuis 456 hivers. On change de pays. En Suisse, Bâle : 1978. " +
  "On change de pays. En Italie, Bolzano : 1991. On change de pays. En Allemagne, Nuremberg et son pain d'épices.";

describe("Clap 3.15 : écrire comme on parle", () => {
  it("refuse une phrase qui revient trois fois", () => {
    const P = humain(MAUVAIS, "chaquepays");
    expect(P.some((p) => p.gravite === "bloquant" && p.quoi.includes("on change de pays"))).toBe(true);
  });
  it("signale la phrase de liaison et le style télégraphique dans De chaque pays", () => {
    const P = humain(MAUVAIS, "chaquepays");
    expect(P.some((p) => p.quoi.includes("phrase de liaison"))).toBe(true);
    expect(P.some((p) => p.quoi.includes("télégraphique") && p.quoi.includes("Bâle : 1978"))).toBe(true);
  });
  it("De chaque pays : on cite, on ne raconte pas (ni date ni « depuis »)", () => {
    for (const t of ["En France, Strasbourg tient son marché depuis 1570.", "En Allemagne, le pain d'épices, inventé par des moines.",
      "En Autriche, un marché vieux de trois siècles."]) {
      expect(humain(t, "chaquepays").some((p) => p.quoi.includes("on cite juste"))).toBe(true);
    }
    expect(humain("En France, le marché de Strasbourg et ses bredele. En Allemagne, le vin chaud.", "chaquepays")).toEqual([]);
    const pays = readFileSync(join(KIT, "recettes", "styles", "chaquepays.md"), "utf8");
    expect(pays).toContain("On cite, on ne raconte pas");
    expect(pays).not.toContain("depuis 1570 »), jamais");
  });
  it("laisse passer le texte de démonstration validé", () => {
    const bon = "En France, c'est le Carambar et le Malabar. En Belgique, le chocolat Côte d'Or. Aux Pays-Bas, la réglisse noire Venco. " +
      "En Allemagne, les oursons Haribo et le carré Ritter Sport. En Suisse, le Toblerone et ses petits triangles. Et toi, tu préfères lequel ?";
    expect(humain(bon, "chaquepays")).toEqual([]);
  });
  it("un jeu peut avoir un refrain : signalé, jamais bloqué", () => {
    const P = humain("Tu fais 5 sur 5 ? Les chats voient en noir et blanc. Vrai ou faux ? Faux. Le miel ne périme pas. Vrai ou faux ? Vrai. " +
      "Les poissons rouges oublient tout. Vrai ou faux ? Faux.", "vraifaux");
    expect(P.length).toBe(1);
    expect(P[0].gravite).toBe("a_regarder");
  });
  it("le contrôle est branché dans controler()", () => {
    const s = readFileSync(join(KIT, "outils", "ecriture.py"), "utf8");
    expect(s).toContain("P.extend(humain(F, style, fr))");
  });
  it("les recettes le disent", () => {
    const pays = readFileSync(join(KIT, "recettes", "styles", "chaquepays.md"), "utf8");
    expect(pays).toContain("jamais une phrase de liaison");
    expect(pays).toContain("on est pas là pour faire des");
    const ecr = readFileSync(join(KIT, "recettes", "ecriture.md"), "utf8");
    expect(ecr).toContain("Écrire comme on parle");
    expect(ecr).toContain("la relance, c'est l'élément suivant");
    const cl = readFileSync(join(KIT, "CLAUDE.md"), "utf8");
    expect(cl).toContain("jamais de phrase de liaison");
  });
});

// Règle du propriétaire (11 décembre 2026) : « pk juste les medecins : je preferais les medecins disent que ».
// Dans une histoire racontée ou une mini-série, jamais un mot posé devant deux points ; les listes et les jeux ne sont pas concernés.
describe("Clap : jamais un mot posé devant deux points dans une histoire", () => {
  const DANSE = "Des gens dansent jusqu'à s'effondrer… et la ville leur paie un orchestre. Strasbourg, été 1518 : une femme danse dans la rue. " +
    "Les médecins : c'est le sang trop chaud, faut danser encore pour guérir. Du coup, demi-tour : musique interdite, ou presque. " +
    "Moralité : contre une danse folle… n'engage jamais d'orchestre.";
  it("signale « Les médecins : » dans une histoire racontée et une mini-série", () => {
    for (const style of ["dessin", "miniserie", "peur"]) {
      expect(humain(DANSE, style).some((p) => p.gravite === "a_corriger" && p.quoi.includes("devant deux points"))).toBe(true);
    }
  });
  it("laisse passer les formules qu'on dit vraiment et la phrase entière", () => {
    const bon = "Les médecins disent que c'est le sang trop chaud. Moralité : n'engage jamais d'orchestre. Et voici le plus fou : aucun d'eux. " +
      "Mais j'ai un secret : la farine. Le piège : quel pays ?";
    expect(humain(bon, "dessin").some((p) => p.quoi.includes("devant deux points"))).toBe(false);
  });
  it("ne touche pas aux listes ni aux jeux (De chaque pays, quiz)", () => {
    for (const style of ["chaquepays", "cheztoi", "top", "quiz", "intrus"]) {
      expect(humain("Orly et Roissy : fermés. Les médecins : c'est le sang.", style).some((p) => p.quoi.includes("devant deux points"))).toBe(false);
    }
  });
  it("la recette le dit", () => {
    expect(readFileSync(join(KIT, "recettes", "ecriture.md"), "utf8")).toContain("jamais un mot posé devant deux points");
  });
});
