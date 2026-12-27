import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Refonte (3.33) : ce que Clap dit quand il manque une image, la voix muette d'un essai, et les cartes vues du ciel trop sombres
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-images-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const py = (code: string, args: string[] = []) => spawnSync("python3", ["-c", "import sys, json, pathlib; sys.path.insert(0, 'outils')\n" + code, ...args], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
const outils = spawnSync("python3", ["-c", "import PIL"]).status === 0 && spawnSync("ffmpeg", ["-version"]).status === 0;

describe("3.33 : une image citée dans la vidéo et absente du dossier", () => {
  it("se dit une seule fois, en français, avec son nom ; le reste du journal s'affiche ; sans échec, le montage continue", () => {
    fs.writeFileSync(path.join(D, "moteur.py"), `import sys
for _ in range(10): print('[http://localhost:3000/public/courante/medias/b%C3%AAte.jpg] Failed to load resource: the server responded with a status of 404 (Not Found)', file=sys.stderr)
if sys.argv[2:]: print('[http://localhost:3000/public/courante/medias/loup.png?x=1] Failed to load resource: the server responded with a status of 404 (Not Found)', file=sys.stderr)
print('Une autre ligne', file=sys.stderr); sys.exit(int(sys.argv[1]))`);
    const rendre = (...a: string[]) => py("import rendu as R; R.rendre(sys.executable, *sys.argv[1:]); print('monté')", [path.join(D, "moteur.py"), ...a]);
    const seul = rendre("1"); expect(seul.status).toBe(1); expect(seul.stdout).toBe("");
    expect(seul.stderr).toContain("Fichier absent du dossier de la vidéo, mais demandé par plans.tsx : medias/bête.jpg. Ajoute-le, ou corrige son nom, puis relance.");
    expect(seul.stderr).not.toMatch(/Failed to load|Traceback/); expect(seul.stderr).toContain("Une autre ligne"); expect(seul.stderr.split("bête.jpg")).toHaveLength(2);
    expect(rendre("1", "deux").stderr).toContain("2 fichiers absents du dossier de la vidéo, mais demandés par plans.tsx : medias/bête.jpg, medias/loup.png. Ajoute-les, ou corrige leurs noms, puis relance.");
    const suite = rendre("0"); expect(suite.status).toBe(0); expect(suite.stdout).toMatch(/⚠️ Fichier absent[^\n]*bête\.jpg[\s\S]*monté/);
  });
});
describe.skipIf(!outils)("3.33 : les outils des images et du son d'essai", () => {
  it("la voix muette d'un essai est copiée telle quelle ; une vraie voix est mise au niveau", () => {
    const V = path.join(D, "video"); fs.mkdirSync(V);
    const son = (filtre: string) => expect(spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", filtre, "-t", "3", "-ar", "44100", "-ac", "1", path.join(V, "voix_finale.wav")]).status).toBe(0);
    const regle = () => { const r = py("import rendu as R; d = pathlib.Path(sys.argv[1]); R.voix_au_niveau(d, d / 'voix.wav')", [V]); expect(r.stderr).toBe(""); expect(r.status).toBe(0); return fs.readFileSync(path.join(V, "voix.wav")); };
    son("anullsrc=r=44100:cl=mono"); expect(regle().equals(fs.readFileSync(path.join(V, "voix_finale.wav")))).toBe(true);
    son("sine=frequency=220:sample_rate=44100"); expect(regle().equals(fs.readFileSync(path.join(V, "voix_finale.wav")))).toBe(false);
  });
  it("la carte vue du ciel s'éclaircit sans brûler ce qui est déjà clair, et dit qu'elle l'est (une ancienne couche, non)", () => {
    // 3.34 : les altitudes viennent aussi (ici un plateau à 200 m), et la carte prend son relief ; sans elles, elle s'éclaircit comme avant
    for (const altitudes of ["im = Image.new('RGB', (256, 256), (128, 200, 0))", "return None"]) {
    const r = py(`import carte as C
from PIL import Image
def tuile(src, z, x, y):
    if src == 'ter':
        ${altitudes}; f = pathlib.Path(sys.argv[1]) / f'ter-{x}-{y}.png'; im.save(f); return f
    f = pathlib.Path(sys.argv[1]) / f'{x}-{y}.png'; im = Image.new('RGB', (256, 256), (40, 60, 34)); im.paste((226, 206, 164), (128, 0, 256, 256)); im.save(f); return f
C.tuile = tuile; d = pathlib.Path(sys.argv[1]) / 'carte'
info = C.construire(str(d), {'pays': ['eox', 6, 1.0, 7.0, 48.0, 45.0]})
im = Image.open(d / 'medias/carte/pays.jpg'); print(json.dumps({'info': info['pays'], 'sombre': im.getpixel((40, 40)), 'clair': im.getpixel((200, 40)), 'ciel': (d / 'medias/carte/CREDITS.txt').read_text()}))`, [D]);
    expect(r.stderr).toBe(""); const x = JSON.parse(r.stdout.trim().split("\n").pop()!);
    expect(x.info.ton).toBe(1); expect(x.sombre[1]).toBeGreaterThan(72); for (const v of x.clair) expect(v).toBeLessThan(254);   // avant : le désert virait au jaune brûlé
    expect(x.clair[0] - x.clair[2]).toBeGreaterThan(20); expect(x.ciel).toMatch(/Sentinel/); expect(!!x.info.ombre).toBe(altitudes !== "return None"); }
  });
});
