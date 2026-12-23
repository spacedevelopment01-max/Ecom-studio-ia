// Clap 3.16 : les idées « De chaque pays » au pluriel et sans histoire, et « Tout effacer et recommencer » dans la réserve d'idées.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });
const mal = (idees: object[]) =>
  JSON.parse(PY(`import sys, json; sys.path.insert(0, 'outils')
import etat
print(json.dumps(etat.pays_mal_proposes('idees', json.loads(${JSON.stringify(JSON.stringify(idees))}))))`)) as [string, string][];

describe("1. De chaque pays : des idées au pluriel, qui citent", () => {
  it("refuse un titre au singulier (une seule chose par pays)", () => {
    const r = mal([{ titre: "L'animal de Noël de chaque pays", style: "chaquepays", accroche: "En Suède, la chèvre de paille." },
      { titre: "Le dessert que deux pays se disputent", style: "chaquepays" }]);
    expect(r.length).toBe(2);
    expect(r[0][1]).toContain("pluriel");
  });
  it("refuse une accroche qui raconte (date, « depuis », origine)", () => {
    for (const accroche of ["En France, notre repas de fête est classé à l'UNESCO depuis 2010.", "En France, le croissant ? Il serait d'abord né à Vienne."]) {
      const r = mal([{ titre: "Les plats classés de chaque pays", style: "chaquepays", accroche }]);
      expect(r.length, accroche).toBe(1);
      expect(r[0][1]).toContain("raconte");
    }
  });
  it("laisse passer une bonne idée, et ne regarde pas les autres styles", () => {
    expect(mal([{ titre: "Les desserts de Noël de chaque pays", style: "chaquepays", accroche: "En Allemagne, le stollen, les lebkuchen et le vin chaud." },
      { titre: "Le jour où tout a basculé", style: "dessin", accroche: "En 1912, un paquebot…" }])).toEqual([]);
  });
  it("l'écriture dans l'état refuse, et les consignes le disent", () => {
    expect(lire("outils/etat.py")).toContain("mal = pays_mal_proposes(a[1], v, e)");
    const r = lire("recettes/styles/chaquepays.md");
    expect(r).toContain("Le titre d'une idée est toujours au pluriel");
    expect(r).toContain("2, 3 ou plus");
    expect(r).not.toContain("2 ou 3");
    expect(r).not.toContain("1 à 3 choses");
    expect(lire("CLAUDE.md")).toContain("titre d'une idée est toujours au pluriel");
  });
});

describe("2. Tout effacer et recommencer", () => {
  const S = lire("app/serveur.mjs"), H = lire("app/page.html");
  it("le serveur vide la réserve, sauf les idées tournées ou en train de l'être, et garde les titres effacés", () => {
    const corps = S.slice(S.indexOf("effacer_idees(c) {"), S.indexOf("/** « Je publie »"));
    const modifier = (_c: string, f: (e: any) => any) => f(etat);
    const etat: any = {
      idees: [{ id: "a", titre: "A" }, { id: "b", titre: "B", utilisee: true }, { id: "c", titre: "C" }],
      demandes: [{ type: "nouvelle_video", idee: "c", statut: "en_cours" }], idees_effacees: ["Vieux"],
    };
    const f = new Function("modifier", `return ({${corps}}).effacer_idees;`)(modifier);
    expect(f("x")).toContain("J’ai effacé 1 idée");
    expect(etat.idees.map((x: any) => x.id)).toEqual(["b", "c"]);
    expect(etat.idees_effacees).toEqual(["Vieux", "A"]);
    expect(() => f("x")).toThrow("aucune idée");
  });
  it("la page a le bouton, demande confirmation, puis de nouvelles idées", () => {
    expect(H).toContain('data-a="effacerIdees"');
    expect(H).toContain("Tout effacer et recommencer");
    expect(H).toMatch(/effacerIdees: async[\s\S]{0,400}confirmer\([\s\S]{0,300}demander\('effacer_idees'[\s\S]{0,200}demander\('autres_idees'/);
  });
  it("Clap ne repropose jamais une idée effacée", () => {
    const c = lire("CLAUDE.md");
    expect(c).toContain("jamais une idée dont le sujet est dans `idees_effacees`");
    expect(c).toContain("Jamais une idée dont le sujet est dans `idees_effacees`.");
  });
});
