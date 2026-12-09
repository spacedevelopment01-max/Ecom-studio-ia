// Clap 2.67 (fabrique-videos/kit) : jamais une idée déjà prise. Clap a proposé au propriétaire « Les réveilleurs humains qui
// tapaient aux fenêtres », une vidéo de démonstration de son propre site. Les sujets de Clap (site, exemples, essais) sont dans
// recettes/sujets-pris.json ; outils/etat.py refuse de les écrire en idée, au programme ou en vidéo choisie par Clap ; la page
// ne montre plus une idée de ce genre déjà enregistrée ; la consigne demande aussi une recherche sur le web avant chaque idée.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) => execFileSync("python3", ["-c", `import sys; sys.argv=['etat.py']; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import etat\n${code}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n");

const PRIS = ["Les réveilleurs humains qui tapaient aux fenêtres", "Avant les réveils, quelqu’un était payé pour viser ta fenêtre.", "Le volcan né dans un champ de maïs au Mexique",
  "Les gardiens du phare disparus en 1900", "29 000 canards en plastique perdus dans l'océan", "Quel est le poids d'un nuage ?", "Le jour où l'Australie a perdu la guerre contre les émeus"];
const LIBRES = ["Le petit cours de yoga du matin", "Pourquoi le ciel est bleu", "Les rois de France les plus gourmands", "Le chat qui a voyagé dans un cargo",
  "Quiz : les capitales d'Afrique", "Les inventions les plus folles du Moyen Âge", "Le procès du siècle à Paris", "Les métiers disparus du XIXe siècle"];

describe("jamais une idée déjà prise", () => {
  it("la liste contient les 19 démonstrations du site qui ont un sujet (5 de plus en 3.00, 3 de plus en 3.08), les exemples et les essais", () => {
    const L = JSON.parse(lire("recettes/sujets-pris.json")).sujets;
    expect(L.filter((s: any) => s.ou === "démonstration du site").length).toBe(19);
    expect(L.length).toBeGreaterThanOrEqual(29);
  });
  it("reconnaît un sujet déjà pris, même dit autrement, sans bloquer les sujets ordinaires", () => {
    const r = py(`for x in ${JSON.stringify([...PRIS, ...LIBRES])}: print(etat.sujet_pris(x) is not None)`);
    expect(r).toEqual([...PRIS.map(() => "True"), ...LIBRES.map(() => "False")]);
  });
  it("refuse les idées, le programme et la mise en route qui en reprennent un ; pas les autres champs", () => {
    const r = py(`print(len(etat.propositions_prises('idees', [{'titre': 'Pourquoi le ciel est bleu'}, {'titre': 'Les réveilleurs humains qui tapaient aux fenêtres'}])))
print(len(etat.propositions_prises('plan', [{'jour': 1, 'titre': 'Le pigeon qui a sauvé 194 soldats en 1918'}])))
print(len(etat.propositions_prises('bande_annonce', {'premieres': [{'titre': 'Combien pèse un nuage ?'}]})))
print(len(etat.propositions_prises('chaine.noms', [{'titre': 'knocker'}])))`);
    expect(r).toEqual(["1", "1", "1", "0"]);
    const e = lire("outils/etat.py");
    expect(e).toContain("une vidéo déjà faite pour Clap (recettes/sujets-pris.json)");
    expect(e).toContain("(d0.get('choisi_par_clap') or d0.get('plan') is not None)");
  });
  it("la page ne montre plus une idée de ce genre, et la consigne demande une recherche sur le web avant chaque idée", () => {
    const s = lire("app/serveur.mjs"), c = lire("CLAUDE.md");
    expect(s).toContain("e.idees = (e.idees || []).filter((x) => !(x && !x.utilisee && sujetPris([x.titre, x.accroche, x.sujet].join(' '))));");
    expect(c).toContain("- **Jamais un sujet déjà pris** (règle stricte");
    expect(c).toContain("**avant de proposer une idée, cherche son sujet sur le web**");
  });
});
