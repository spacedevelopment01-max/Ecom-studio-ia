// Clap 2.80 (fabrique-videos/kit) : chaque outil que les recettes demandent de lancer est autorisé dans .claude/settings.json.
// 4 décembre 2026 : « gros beug » : le fond hypnotique (les billes) n'a pas pu se calculer, car outils/physique/fond.py
// n'était pas dans la liste des outils permis ; Claude, en coulisses, l'a vu refusé et n'a pas pu monter la vidéo.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const reglages = JSON.parse(lire(".claude/settings.json"));
const regles: string[] = reglages.permissions.allow;
// 2.89 : les règles lues comme Claude Code les lit (documentation « Permissions ») : « X:* » vaut « X * », et l'espace compte
// (« outils/physique/:* » ne permettait PAS « outils/physique/fond.py ») ; « * » ailleurs = n'importe quel texte ; « X * »
// permet aussi « X » seul. L'ancien test ne regardait que le début de la commande et n'avait donc pas vu la faute.
const versRegex = (r: string) => {
  const x = r.replace(/:\*$/, " *"), esc = (t: string) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + (x.endsWith(" *") ? esc(x.slice(0, -2)) + "( .*)?" : esc(x)) + "$", "s");
};
const motifs = regles.map((r) => r.match(/^Bash\((.*)\)$/)?.[1]).filter((x): x is string => !!x).map(versRegex);
const permis = (cmd: string) => motifs.some((m) => m.test(cmd));
// les outils que seul le serveur de Clap lance (jamais Claude)
const SERVEUR = new Set(["outils/pilote.py"]);

function textes(): string[] {
  const fichiers = ["CLAUDE.md"];
  const parcourir = (d: string) => {
    for (const f of fs.readdirSync(path.join(KIT, d))) {
      const p = path.join(d, f);
      if (fs.statSync(path.join(KIT, p)).isDirectory()) parcourir(p);
      else if (f.endsWith(".md")) fichiers.push(p);
    }
  };
  parcourir("recettes");
  return fichiers.map(lire);
}

describe("les outils permis à Claude dans Clap", () => {
  const cites = new Set<string>();
  for (const t of textes()) for (const m of t.matchAll(/outils\/(?:physique\/)?[a-z_]+\.py/g)) cites.add(m[0]);

  it("chaque outil cité par les recettes se lance avec python3 et avec python (Windows)", () => {
    const manquants = [...cites].filter((o) => !SERVEUR.has(o) && fs.existsSync(path.join(KIT, o)))
      .filter((o) => !permis(`python3 ${o} x`) || !permis(`python ${o} x`));
    expect(manquants).toEqual([]);
  });

  it("le fond hypnotique (les billes) et la course de billes sont permis", () => {
    for (const o of ["outils/physique/fond.py", "outils/physique/course.py", "outils/physique/controle.py"])
      for (const py of ["python3", "python"]) expect(permis(`${py} ${o} donnees/comptes/a/videos/b`), `${py} ${o}`).toBe(true);
  });

  it("2.89 : l'ancienne forme « dossier/:* » (qui exigeait une espace) n'existe plus", () => {
    expect(regles.filter((r) => /\/:\*\)$/.test(r))).toEqual([]);
    expect(permis("python outils/physique/:* x")).toBe(true);
    expect(versRegex("python outils/physique/:*").test("python outils/physique/fond.py x")).toBe(false);
  });

  it("2.89 : les commandes que Claude a vu refuser chez le propriétaire passent (illusions, nouveautés, lecture de l'état, petits scripts)", () => {
    for (const c of ["python outils/illusions/fabriquer.py donnees/comptes/a/videos/b", "python modules/boutique/carnet.py voir x",
      "python -c \"import json; print(1)\"", "python - <<'EOF'", "python donnees/comptes/a/_ranger.py", "python --version", "node --version",
      "cd /c/Clap/.clap", "python -m pip show pillow faster-whisper", "rm donnees/comptes/a/_tmp.json", "sed -n 1,5p outils/etat.py"])
      expect(permis(c), c).toBe(true);
    expect(permis("rm -rf /")).toBe(false);
  });

  it("2.89 : PowerShell est retiré (Claude passe par Bash, où les règles s'appliquent)", () => {
    expect(reglages.permissions.deny).toContain("PowerShell");
    expect(reglages.env.CLAUDE_CODE_USE_POWERSHELL_TOOL).toBe("0");
    expect(lire("app/serveur.mjs")).toContain("CLAUDE_CODE_USE_POWERSHELL_TOOL: '0'");
  });
});

describe("2.89 : l'état se lit par morceaux et s'écrit depuis un fichier (plus de « $(cat …) » refusé)", () => {
  const etat = (args: string[], prep?: (d: string) => void) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-fichier-"));
    fs.mkdirSync(path.join(d, "donnees", "comptes", "essai"), { recursive: true });
    fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "essai", comptes: [{ id: "essai", nom: "Essai" }] }));
    fs.writeFileSync(path.join(d, "donnees", "comptes", "essai", "etat.json"), JSON.stringify({ demandes: [], videos: { lion: { id: "lion", titre: "Le lion" } }, ordre_videos: ["lion"] }));
    fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true });
    prep?.(d);
    const r = spawnSync("python3", ["outils/etat.py", ...args, "--compte", "essai"], { cwd: d, encoding: "utf8" });
    return { r, d, e: JSON.parse(fs.readFileSync(path.join(d, "donnees", "comptes", "essai", "etat.json"), "utf8")) };
  };
  it("voir <chemin> montre seulement cette partie", () => {
    expect(JSON.parse(etat(["voir", "videos.lion.titre"]).r.stdout)).toBe("Le lion");
  });
  it("ecrire <chemin> --fichier : la valeur vient du fichier (guillemets et accents compris), puis le fichier est retiré", () => {
    // (3.17 : une entrée du programme sans preuve est refusée ; on écrit ici un champ libre)
    const f = "donnees/comptes/essai/_objectif.json";
    const { r, d, e } = etat(["ecrire", "objectif", "--fichier", f], (d) => fs.writeFileSync(path.join(d, f), '﻿[{"jour": 1, "titre": "L’été « 1816 »"}]\n'));
    expect(r.stdout).toContain("ok");
    expect(e.objectif).toEqual([{ jour: 1, titre: "L’été « 1816 »" }]);
    expect(fs.existsSync(path.join(d, f))).toBe(false);
  });
});
