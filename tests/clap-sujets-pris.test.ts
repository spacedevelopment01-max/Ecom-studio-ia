// Clap 2.67, revu en 3.17 (fabrique-videos/kit). En 2.67 : jamais une idée déjà prise par Clap (ses démonstrations, ses
// exemples, ses essais). Depuis 3.17, la règle du propriétaire est l'inverse pour le sujet (« aller chercher ce qui fonctionne
// déjà et le refaire d'une autre façon ») : un sujet de recettes/sujets-pris.json n'est plus interdit ; seul est refusé le même
// sujet dans le même style qu'une démonstration du site ou qu'un exemple de Clap (ce serait une copie de la démonstration).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) => execFileSync("python3", ["-c", `import sys; sys.argv=['etat.py']; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import etat\n${code}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n");

// [texte, style de la démonstration]
const PRIS: [string, string][] = [["Les réveilleurs humains qui tapaient aux fenêtres", "avantapres"], ["Le volcan né dans un champ de maïs au Mexique", "reel"],
  ["Les gardiens du phare disparus en 1900", "peur"], ["Quel est le poids d'un nuage ?", "chiffres"], ["La Bête du Gévaudan", "dossier"]];
const LIBRES = ["Le petit cours de yoga du matin", "Pourquoi le ciel est bleu", "Les rois de France les plus gourmands", "Le chat qui a voyagé dans un cargo",
  "Quiz : les capitales d'Afrique", "Les inventions les plus folles du Moyen Âge", "Le procès du siècle à Paris", "Les métiers disparus du XIXe siècle"];

describe("3.17 : un sujet de démonstration n'est refusé que dans le même style", () => {
  it("la liste garde les démonstrations du site et les exemples, chacun avec ses styles", () => {
    const L = JSON.parse(lire("recettes/sujets-pris.json")).sujets;
    expect(L.filter((s: any) => s.ou === "démonstration du site").length).toBe(18);
    expect(L.every((s: any) => Array.isArray(s.styles) && s.styles.length > 0)).toBe(true);
  });
  it("même sujet + même style : refusé ; même sujet dans un autre style, ou sujet ordinaire : permis", () => {
    const r = py(`for x, st in ${JSON.stringify([...PRIS.map(([t, s]) => [t, s]), ...PRIS.map(([t]) => [t, "quiz"]), ...LIBRES.map((t) => [t, "dessin"])])}: print(etat.sujet_pris(x, st) is not None)`);
    expect(r).toEqual([...PRIS.map(() => "True"), ...PRIS.map(() => "False"), ...LIBRES.map(() => "False")]);
  });
  it("refuse les idées, le programme et la mise en route qui refont une démonstration dans son style ; pas les autres", () => {
    const r = py(`print(len(etat.propositions_prises('idees', [{'titre': 'Pourquoi le ciel est bleu', 'style': 'dessin'}, {'titre': 'Les réveilleurs humains qui tapaient aux fenêtres', 'style': 'avantapres'}])))
print(len(etat.propositions_prises('idees', [{'titre': 'Les réveilleurs humains qui tapaient aux fenêtres', 'style': 'quiz'}])))
print(len(etat.propositions_prises('plan', [{'jour': 1, 'titre': 'Le pigeon qui a sauvé 194 soldats en 1918', 'style': 'dessin'}])))
print(len(etat.propositions_prises('bande_annonce', {'premieres': [{'titre': 'Combien pèse un nuage ?', 'style': 'chiffres'}]})))
print(len(etat.propositions_prises('chaine.noms', [{'titre': 'knocker'}])))`);
    expect(r).toEqual(["1", "0", "1", "1", "0"]);
    const e = lire("outils/etat.py");
    expect(e).toContain("une démonstration de Clap dans le même style (recettes/sujets-pris.json)");
    expect(e).toContain("not du_client and (d0.get('choisi_par_clap') or i0 is not None)");
  });
  it("la page retire une idée de ce genre en tenant compte de son style, et la consigne parle de la carte de la demande", () => {
    const s = lire("app/serveur.mjs"), c = lire("CLAUDE.md");
    expect(s).toContain("sujetPris([x.titre, x.accroche, x.sujet].join(' '), x.style)");
    expect(c).not.toContain("- **Jamais un sujet déjà pris** (règle stricte");
    expect(c).toContain("**Seulement des sujets qui ont déjà cartonné**");
    expect(c).toContain("une démonstration ou un exemple de Clap refait dans le même style");
  });
});
