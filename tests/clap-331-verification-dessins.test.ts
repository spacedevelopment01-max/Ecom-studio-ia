// Clap 3.31 (un client, 16 décembre 2026) : ses photos de profil ne se faisaient pas, « une erreur dans les styles en 3D de
// Clap, pas dans tes images ». La vérification TypeScript lit tout le moteur ; une erreur dans un fichier de Clap que le dessin
// n'utilise pas bloquait toutes les images et tous les montages. Rejoué avec la vraie fonction et un faux TypeScript.
import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const OUTILS = path.join(__dirname, "..", "fabrique-videos", "kit", "outils");
const J = (x: unknown) => JSON.stringify(x);
/** la vraie verifier_dessins, avec un faux TypeScript qui écrit `sortie` et rend `code` */
function verifier(sortie: string, code: number) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-tsc-"));
  const faux = path.join(d, "faux_tsc.py");
  fs.writeFileSync(faux, `import sys\nsys.stdout.write(${J(sortie)})\nsys.exit(${code})\n`);
  const r = spawnSync("python3", ["-c", `import sys, json; sys.dont_write_bytecode = True; sys.path.insert(0, ${J(OUTILS)})
import systeme
systeme.tsc = lambda: [sys.executable, ${J(faux)}]
L = []
ok = systeme.verifier_dessins(${J(d)}, journal=lambda *m: L.append(' '.join(map(str, m))))
print(json.dumps({'ok': ok, 'journal': L}))`], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  const lignes = r.stdout.trim().split("\n");
  return { ...JSON.parse(lignes.pop()!), sortie: lignes.join("\n") };
}

describe("Clap 3.31 : seules les erreurs du dessin lui-même arrêtent une image ou un montage", () => {
  it("une erreur dans un format de Clap (un style en 3D) : on le dit, on le note au journal, et on continue", () => {
    const r = verifier("src/formats/decryptage.tsx(14,10): error TS2305: Module '\"@react-three/fiber\"' has no exported member 'useThree'.\n", 2);
    expect(r.ok).toBe(true);
    expect(r.sortie).toContain("des fichiers de Clap ne se vérifient pas sur cet ordinateur (src/formats/decryptage.tsx)");
    expect(r.sortie).toContain("ce dessin-ci n’a aucune erreur, je continue");
    expect(r.journal[0]).toContain("src/formats/decryptage.tsx");
    expect(r.journal[0]).toContain("TS2305");
  });
  it("une erreur dans le dessin (src/courante/) arrête, avec le message de TypeScript", () => {
    for (const f of ["src/courante/apercu.tsx", "src\\courante\\plans.tsx", "src/courante/style/propositions/1.tsx"]) {
      const r = verifier(`${f}(3,1): error TS2304: Cannot find name 'Rond'.\nsrc/formats/decryptage.tsx(14,10): error TS2305: x\n`, 2);
      expect(r.ok, f).toBe(false);
      expect(r.sortie, f).toContain("Cannot find name 'Rond'");
    }
  });
  it("TypeScript qui échoue sans dire où (il ne s'est pas lancé) ne bloque pas le dessin", () => {
    const r = verifier("Error: Cannot find module 'typescript/lib/tsc.js'\n", 1);
    expect(r.ok).toBe(true);
    expect(r.sortie).toContain("n’a pas pu se faire sur cet ordinateur ; je continue sans elle");
  });
  it("tout est juste : rien à dire", () => {
    const r = verifier("", 0);
    expect(r).toMatchObject({ ok: true, journal: [] });
  });
  it("le montage et l'image passent tous les deux par elle (plus de vérification qui bloque tout)", () => {
    const lire = (f: string) => fs.readFileSync(path.join(OUTILS, f), "utf8");
    expect(lire("rendu.py")).toContain("if not systeme.verifier_dessins(M): sys.exit(");
    expect(lire("apercu.py")).toContain("if not systeme.verifier_dessins(M): sys.exit(");
    expect(lire("rendu.py")).not.toMatch(/run\(\*tsc, '--noEmit'/);
    expect(lire("apercu.py")).not.toMatch(/subprocess\.run\(\[\*tsc/);
  });
});
