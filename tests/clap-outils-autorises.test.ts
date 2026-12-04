// Clap 2.80 (fabrique-videos/kit) : chaque outil que les recettes demandent de lancer est autorisé dans .claude/settings.json.
// 4 décembre 2026 : « gros beug » : le fond hypnotique (les billes) n'a pas pu se calculer, car outils/physique/fond.py
// n'était pas dans la liste des outils permis ; Claude, en coulisses, l'a vu refusé et n'a pas pu monter la vidéo.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const regles: string[] = JSON.parse(lire(".claude/settings.json")).permissions.allow;
const prefixes = regles.map((r) => r.match(/^Bash\((.*):\*\)$/)?.[1]).filter((x): x is string => !!x);
const permis = (cmd: string) => prefixes.some((p) => cmd.startsWith(p));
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
});
