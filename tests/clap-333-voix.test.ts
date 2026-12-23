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

// 3.33 : la voix, phrase par phrase. Vu dans la vraie vidéo « papier-bulle » : « re-flop. » sortait 8 dB sous la phrase d'avant et se
// perdait. Les phrases sont remises à une force voisine avant le mixage (outils/egaliser.py), sans jamais changer la durée.
describe("3.33 : aucune phrase ne se perd sous les autres", () => {
  const essai = (code: string) => { const r = spawnSync("python3", ["-c", `import sys, json, pathlib, wave; sys.path.insert(0, 'outils')
import numpy as np, egaliser as E
D = pathlib.Path(sys.argv[1]); sr = 44100
def voix(niveaux, blanc=0.25, duree=1.2):   # des « phrases » : un son plein, comme une voyelle tenue, au niveau voulu
    t = np.arange(int(duree * sr)) / sr; v = sum(np.sin(2 * np.pi * 140 * k * t) / k for k in range(1, 20)) * (0.6 + 0.4 * np.sin(2 * np.pi * 4 * t)); v /= np.abs(v).max()
    X, M, s = [], [], 0.0
    for i, n in enumerate(niveaux):
        X += [v * 10 ** (n / 20), np.zeros(int(blanc * sr))]; M += [{'w': f'mot{i}', 's': s, 'e': s + duree / 2}, {'w': 'fin.', 's': s + duree / 2, 'e': s + duree}]; s += duree + blanc
    return np.concatenate(X), M
def ecrire(f, x):
    with wave.open(str(f), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def forces(x, M): return [E.force(x[int(a * sr):int(b * sr)], sr) for a, b in E.phrases(M)]
def lire(f):
    with wave.open(str(f)) as w: return np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
${code}`, D], { cwd: KIT, encoding: "utf8" }); expect(r.stderr).toBe(""); return JSON.parse(r.stdout.trim().split("\n").pop()!); };
  it("une phrase 8 dB trop faible remonte, une trop forte redescend, les autres ne bougent pas ; la durée est la même, sans à-coup", () => {
    const r = essai(`x, M = voix([-12, -20, -11, -12, -6, -13]); y, av, ap = E.egaliser(x, sr, M); A, B = forces(x, M), forces(y, M)
g = [b - a for a, b in zip(A, B)]; saut = lambda z: float(np.abs(np.diff(z)).max())
print(json.dumps({'av': av, 'ap': ap, 'g': g, 'n': len(x) == len(y), 'pic': float(np.abs(y).max()), 'sauts': [saut(x), saut(y)]}))`);
    expect(r.av).toBeCloseTo(14, 0); expect(r.ap).toBeLessThan(6); expect(r.n).toBe(true); expect(r.pic).toBeLessThanOrEqual(0.951);
    expect(r.g[1]).toBeGreaterThan(4.5); expect(r.g[4]).toBeLessThan(-3); for (const k of [0, 2, 3, 5]) expect(Math.abs(r.g[k])).toBeLessThan(0.3);
    expect(r.sauts[1]).toBeLessThanOrEqual(r.sauts[0] * 1.02);
  }, 60000);
  it("le jeu reste : 1,5 dB d'écart ne se touche pas ; une seule phrase, un silence ou une voix sans minutage non plus", () => {
    const r = essai(`x, M = voix([-12, -13.4, -10.8]); f = D / 'a.wav'; ecrire(f, x); S = [E.fichier(f, D / 'b.wav', M)]
x, M = voix([-12]); ecrire(f, x); S.append(E.fichier(f, D / 'b.wav', M)); ecrire(f, np.zeros(sr * 3)); S.append(E.fichier(f, D / 'b.wav', M)); S.append(E.fichier(f, D / 'b.wav', []))
print(json.dumps({'S': S, 'ecrit': (D / 'b.wav').exists()}))`);
    expect(r).toEqual({ S: [null, null, null, null], ecrit: false });
  }, 60000);
  it("au montage : la voix part à une force voisine et au niveau habituel ; sans minutage, elle part telle quelle", () => {
    const r = essai(`import io, contextlib, subprocess, re, systeme, rendu
V = D / 'v'; V.mkdir(exist_ok=True); x, M = voix([-12, -20, -11, -12]); ecrire(V / 'voix_finale.wav', x); (V / 'config.json').write_text('{}'); s = io.StringIO()
with contextlib.redirect_stdout(s): rendu.voix_au_niveau(V, V / 'sans.wav')
sans = s.getvalue(); (V / 'minutage.json').write_text(json.dumps({'mots': M})); s = io.StringIO()
with contextlib.redirect_stdout(s): rendu.voix_au_niveau(V, V / 'avec.wav')
F = [forces(lire(V / f), M) for f in ('sans.wav', 'avec.wav')]; e = [max(f) - min(f) for f in F]; L = [len(lire(V / f)) for f in ('voix_finale.wav', 'avec.wav')]
print(json.dumps({'sans': sans, 'avec': s.getvalue(), 'e': e, 'L': L}))`);
    expect(r.sans).toContain("la voix reste telle quelle"); expect(r.avec).toBe("Voix : les phrases remises à une force voisine (9 dB d’écart, 4 maintenant).\n");
    expect(r.e[0]).toBeGreaterThan(8); expect(r.e[1]).toBeLessThan(4.5); expect(Math.abs(r.L[0] - r.L[1])).toBeLessThan(50);
  }, 60000);
});
