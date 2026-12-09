// Clap (fabrique-videos/kit) : les autocollants des styles à carte. « Je veux les vrai logo », « Et que les logo », puis « Tu vas
// faire comment ce réglage dans clap pour que ce soit pas des images dégueulasse mais bien des logo récupérés ou des animaux
// détourés ou des bâtiments détourés ? » (propriétaire, 9 décembre 2026).
// outils/autocollant.py : le fond blanc d'un logo part sans toucher au blanc du dessin ; un détourage en miettes, coupé par le
// bord ou trop petit est refusé (code 3, rien n'est écrit) au lieu d'être mis quand même.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const py = (code: string) => spawnSync("python3", ["-c", `import sys; sys.path.insert(0, 'outils'); import autocollant as A, numpy as np\nfrom PIL import Image, ImageDraw\n${code}`], { cwd: KIT, encoding: "utf8" });

describe("autocollants : vrais logos et détourages propres", () => {
  it("le fond blanc relié au bord part, le blanc à l'intérieur du logo reste", () => {
    const r = py(`im = Image.new('RGBA', (400, 300), (255, 255, 255, 255))
d = ImageDraw.Draw(im); d.ellipse((80, 40, 320, 260), outline=(200, 20, 30, 255), width=30)
a = np.array(A.fond_blanc(im))[..., 3]
print(a[5, 5], a[150, 200], a[150, 95])`);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim()).toBe("0 255 255");
  });
  it("un détourage en miettes ou coupé par le bord est refusé", () => {
    const r = py(`def essai(a):
    try: A.nettoyer(Image.fromarray(a), photo=True); return 'garde'
    except A.Refus as e: return 'refus'
a = np.zeros((600, 600, 4), np.uint8); a[200:400, 200:400] = 255
print(essai(a))
b = a.copy()
for i in range(8): b[20 + 70 * i:60 + 70 * i, 20:60] = 255
print(essai(b))
c = np.zeros((600, 600, 4), np.uint8); c[300:600, 100:500] = 255
print(essai(c))`);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim().split("\n")).toEqual(["garde", "refus", "refus"]);
  });
  it("une photo trop petite est refusée sans rien écrire", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-autocollant-"));
    const f = path.join(d, "petite.png");
    const r0 = py(`Image.new('RGB', (300, 200), (10, 120, 30)).save(${JSON.stringify(f)})`);
    expect(r0.status, r0.stderr).toBe(0);
    const r = spawnSync("python3", ["outils/autocollant.py", "photo", f, d, "--id", "essai"], { cwd: KIT, encoding: "utf8" });
    expect(r.status).toBe(3);
    expect(r.stdout).toContain("trop petite");
    expect(fs.existsSync(path.join(d, "medias", "logos", "essai.png"))).toBe(false);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("un logo n'est jamais remplacé par une photo, et l'outil le dit", () => {
    const A = fs.readFileSync(path.join(KIT, "outils", "autocollant.py"), "utf8");
    expect(A).toContain("Jamais une photo à la place.");
    expect(A).toContain("seulement un fichier qui porte le nom de la marque et le mot « logo »");
  });
});
