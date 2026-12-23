// Clap 3.29 (15 décembre 2026) : « Effet sur la voix » (salle de montage, Le son sous la voix) : la voix comme sortie d'un petit
// haut-parleur de radio, en léger, moyen ou marqué, d'après les réglages du propriétaire (effet choisi à l'écoute : marqué).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", cwd: KIT, env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 300000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

describe("l'effet radio garde la voix et ses mots", () => {
  it("même longueur, même hauteur de voix, sans saturer ; plus le niveau monte, moins il reste de graves et d'aigus", () => {
    const r = json(py(`import numpy as np, soundfile, effet_voix as E, voix_libre as V; librosa = V.calculs()
w, sr = soundfile.read('voix-gratuites/q-enqueteur/reference.flac', dtype='float32')
if w.ndim > 1: w = w.mean(1)
def f0(x):
    f, v, _ = librosa.pyin(librosa.resample(np.asarray(x, 'float32'), orig_sr=sr, target_sr=16000), fmin=60, fmax=400, sr=16000, hop_length=256)
    return f, v
fa, va = f0(w)
def hauteur(y):   # la hauteur comparée trame par trame, là où les deux voix sont reconnues
    fb, vb = f0(y); m = va & vb; return float(np.median(fb[m] / fa[m]))
def bandes(x):
    X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); m = X[(f > 800) & (f < 2000)].mean()
    return [float(10 * np.log10(X[(f > a) & (f < b)].mean() / m)) for a, b in ((80, 160), (6000, 9000))]
out = {'avant': [1.0] + bandes(w)}
for n in ('leger', 'moyen', 'marque'):
    y = E.appliquer(w, sr, n); out[n] = [hauteur(y)] + bandes(y) + [len(y) == len(w), float(np.abs(y).max())]
print(json.dumps(out))`));
    for (const n of ["leger", "moyen", "marque"]) {
      expect(Math.abs(r[n][0] - 1)).toBeLessThan(0.02);   // la hauteur de sa voix ne bouge pas
      expect(r[n][3]).toBe(true);
      expect(r[n][4]).toBeLessThanOrEqual(0.9);
    }
    expect(r.leger[2]).toBeLessThan(r.avant[2]);   // moins d'aigus
    expect(r.moyen[2]).toBeLessThan(r.leger[2]);
    expect(r.marque[2]).toBeLessThan(r.moyen[2]);
    expect(r.marque[1]).toBeLessThan(r.leger[1]);   // moins de graves
  });
  it("l'effet de la vidéo passe avant celui de la chaîne ; « aucun » ou un réglage inconnu n'en met pas", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-effet-")), v = path.join(d, "videos", "v1");
    fs.mkdirSync(v, { recursive: true });
    const lu = () => json(py(`import effet_voix as E; print(json.dumps(E.niveau_de(${JSON.stringify(v)})))`));
    expect(lu()).toBe(null);
    fs.writeFileSync(path.join(d, "reglages.json"), JSON.stringify({ effet_voix: "moyen" }));
    fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ duree: 10 }));
    expect(lu()).toBe("moyen");
    fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ effet_voix: "marque" }));
    expect(lu()).toBe("marque");
    fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ effet_voix: "aucun" }));
    expect(lu()).toBe(null);
    fs.writeFileSync(path.join(v, "config.json"), JSON.stringify({ effet_voix: "robot" }));
    expect(lu()).toBe("moyen");
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("le montage pose l'effet sur une copie : voix_finale.wav ne change jamais", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-effet-")), v = path.join(d, "videos", "v1");
    fs.mkdirSync(v, { recursive: true });
    const r = json(py(`import numpy as np, wave, hashlib, pathlib, rendu
D = pathlib.Path(${JSON.stringify(v)}); sr = 44100; t = np.arange(sr * 3) / sr
x = (0.3 * np.sin(2 * np.pi * 1650 * t) * (1 + np.sin(2 * np.pi * 3 * t)) / 2 + 0.05 * np.sin(2 * np.pi * 7000 * t))
with wave.open(str(D / 'voix_finale.wav'), 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(sr); f.writeframes((x * 32767).astype('<i2').tobytes())
avant = hashlib.md5((D / 'voix_finale.wav').read_bytes()).hexdigest()
def aigus(p):
    with wave.open(str(p)) as f: y = np.frombuffer(f.readframes(f.getnframes()), '<i2').astype(float)
    X = np.abs(np.fft.rfft(y)) ** 2; fr = np.fft.rfftfreq(len(y), 1 / sr); return float(X[(fr > 6500) & (fr < 7500)].sum() / X[(fr > 1600) & (fr < 1700)].sum())
rendu.voix_au_niveau(D, D / 'sans.wav')
(D / 'config.json').write_text(json.dumps({'effet_voix': 'marque'}))
rendu.voix_au_niveau(D, D / 'avec.wav')
print(json.dumps([avant == hashlib.md5((D / 'voix_finale.wav').read_bytes()).hexdigest(), aigus(D / 'avec.wav') < aigus(D / 'sans.wav') / 2, sorted(p.name for p in D.iterdir())]))`));
    expect(r[0]).toBe(true);
    expect(r[1]).toBe(true);
    expect(r[2]).toEqual(["avec.wav", "config.json", "sans.wav", "voix_finale.wav"]);   // aucune copie laissée derrière
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("le client le règle dans la salle de montage, pour la vidéo ou pour toutes ses prochaines vidéos", () => {
    const S = lire("app/serveur.mjs"), P = lire("app/page.html");
    expect(S).toContain("const EFFETS_VOIX = ['aucun', 'leger', 'moyen', 'marque'];");
    expect(S).toContain("if (ev !== null) r.effet_voix = ev;");
    expect(S).toContain("if (ev !== null) cfg.effet_voix = ev;");
    expect(S).toContain("x.effet_voix = EFFETS_VOIX.includes(ev) ? ev : 'aucun';");
    expect(P).toContain("['marque', 'Radio, marqué']");
    expect(P).toContain("poster('/api/regler-son', {video: id, musique: m, bruitages: br, tous, effet})");
    expect(lire("CLAUDE.md")).toContain("`niveaux` et `effet_voix` **appartiennent au client**");
  });
});
