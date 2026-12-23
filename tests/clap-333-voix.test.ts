import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Refonte (3.33) : la voix gratuite. Trouvé pendant les contrôles : quatre essais de voix se sont mis à tomber d'un coup, sans une
// ligne d'erreur (le programme s'arrête net). Refait à volonté, 4 fois sur 4 : deux programmes de voix qui préparent les calculs de
// librosa au même instant laissent une réserve abîmée, et la voix ne marche plus jamais ensuite.
const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit"), D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-voix-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const code = (c: string) => `import sys, json, os, pathlib, time; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\nimport numpy as np, voix_libre as V\ny = np.random.default_rng(1).normal(0, 0.1, 16000).astype('float32')\n${c}`;
const env = (reserve: string) => ({ ...process.env, NUMBA_CACHE_DIR: reserve, PYTHONDONTWRITEBYTECODE: "1", PYTHONWARNINGS: "ignore", CLAP_SERVEUR_PID: "" });
const seul = (c: string, reserve: string) => spawnSync("python3", ["-c", code(c)], { encoding: "utf8", env: env(reserve), timeout: 120000 });
const lance = (c: string, reserve: string) => new Promise<{ status: number | null; signal: string | null; err: string }>((fin) => {
  const p = spawn("python3", ["-c", code(c)], { env: env(reserve) }); let err = ""; p.stderr.on("data", (x) => (err += x)); p.on("close", (status, signal) => fin({ status, signal, err })); });
const librosa = spawnSync("python3", ["-c", "import librosa, numba"]).status === 0;

describe.skipIf(!librosa)("3.33 : deux programmes de voix au même instant", () => {
  it("les calculs sont préparés par un seul, l'autre attend ; ensuite la voix marche à chaque fois", async () => {
    const R = path.join(D, "reserve");
    const [a, b] = await Promise.all([lance("assert V.hauteurs(y, 16000)[0] is not None", R), lance("V.calculs().effects.pitch_shift(y, sr=16000, n_steps=3); assert V.hauteurs(y, 16000)[0] is not None", R)]);
    expect([a, b]).toEqual([{ status: 0, signal: null, err: "" }, { status: 0, signal: null, err: "" }]);
    expect(fs.readdirSync(R).filter((f) => /^pret-/.test(f))).toHaveLength(1); expect(fs.existsSync(path.join(R, "preparation.verrou"))).toBe(false);
    const c = seul("assert V.hauteurs(y, 16000)[0] is not None; print('ok')", R); expect(c.stdout.trim()).toBe("ok");
    // une seule préparation : chaque calcul n'est gardé qu'une fois
    const F = fs.readdirSync(R, { recursive: true }).map(String).filter((f) => /_localmin.*\.nbc$/.test(f)); expect(F.length).toBe(2); expect(F.every((f) => f.endsWith(".1.nbc"))).toBe(true);
  }, 120000);
  it("un programme arrêté pendant la préparation, ou un dossier refusé : la voix n'attend pas pour rien", () => {
    const R = path.join(D, "arrete"); fs.mkdirSync(R); fs.writeFileSync(path.join(R, "preparation.verrou"), "99999999");
    const a = seul("d = time.time(); V.calculs(); print(json.dumps([sorted(x.name[:5] for x in V.RESERVE.iterdir() if x.is_file())]))", R); expect(a.stderr).toBe(""); expect(JSON.parse(a.stdout)).toEqual([["pret-"]]);
    fs.writeFileSync(path.join(D, "un-fichier"), ""); const d = Date.now(), b = seul("print(V.calculs().__name__)", path.join(D, "un-fichier", "reserve"));
    expect(b.stdout.trim()).toBe("librosa"); expect(Date.now() - d).toBeLessThan(20000);
  }, 120000);
});
