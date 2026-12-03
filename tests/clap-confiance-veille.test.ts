// Clap 2.72 (fabrique-videos/kit), journal du propriétaire du 3 décembre 2026 :
// 1. Claude en coulisses ignorait les 79 autorisations de Clap (« this workspace has not been trusted ») et refusait ses outils :
//    Clap déclare désormais son propre dossier « de confiance » dans le réglage de Claude, sans rien toucher d'autre.
// 2. Clap n'a rien fait de 18 h 54 à 0 h 12 (ordinateur en veille) : tant que Pilote est allumé, il garde l'ordinateur éveillé,
//    et toute coupure de plus de 5 minutes est écrite dans le journal.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
const extraire = (debut: string, fin: string) => s.slice(s.indexOf(debut), s.indexOf(fin, s.indexOf(debut)));

describe("le dossier de Clap est de confiance pour Claude", () => {
  const confianceAjoutee = new Function(extraire("function confianceAjoutee(", "function faireConfiance(") + "\nreturn confianceAjoutee;")();
  const cle = "C:/Users/Thomas/Clap/.clap";
  it("ajoute le réglage en gardant tout le reste", () => {
    const avant = { numStartups: 4, projects: { "C:/autre": { hasTrustDialogAccepted: false, x: 1 }, [cle]: { allowedTools: [] } } };
    const apres = JSON.parse(confianceAjoutee(JSON.stringify(avant), cle));
    expect(apres.numStartups).toBe(4);
    expect(apres.projects["C:/autre"]).toEqual({ hasTrustDialogAccepted: false, x: 1 });
    expect(apres.projects[cle]).toEqual({ allowedTools: [], hasTrustDialogAccepted: true });
  });
  it("n'écrit rien quand c'est déjà fait, ni dans un fichier illisible", () => {
    expect(confianceAjoutee(JSON.stringify({ projects: { [cle]: { hasTrustDialogAccepted: true } } }), cle)).toBeNull();
    expect(confianceAjoutee("{abîmé", cle)).toBeNull();
    expect(confianceAjoutee("[]", cle)).toBeNull();
  });
  it("c'est fait avant chaque travail de Claude, dans le fichier de réglages de Claude", () => {
    expect(extraire("function claudeTache(", "const limite")).toContain("faireConfiance();");
    expect(s).toContain("path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json')");
    expect(s).toContain("RACINE.replace(/\\\\/g, '/')");
  });
});

describe("l'ordinateur en veille", () => {
  const coupureVue = new Function(extraire("const SOMMEIL_COUPURE", "// le petit programme") + "\nreturn coupureVue;")();
  it("une coupure de plus de 5 minutes est vue, avec sa durée", () => {
    const de = Date.parse("2026-12-02T17:54:30Z"), a = Date.parse("2026-12-02T23:12:00Z");
    expect(coupureVue(de, a)).toEqual({ de: "2026-12-02T17:54:30.000Z", a: "2026-12-02T23:12:00.000Z", minutes: 318 });
    expect(coupureVue(de, de + 60e3)).toBeNull();
  });
  it("tant que Pilote est allumé, Windows ne met pas l'ordinateur en veille (système requis, en continu)", () => {
    expect(s).toContain("SetThreadExecutionState([uint32]2147483649)");
    expect(0x80000001).toBe(2147483649);
    expect(extraire("function garderEveille()", "setInterval(")).toContain("pilote?.actif");
  });
});
