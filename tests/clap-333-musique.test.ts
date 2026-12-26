import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Refonte (3.33) : la musique composée. Mesuré sur les 16 ambiances avant : la mélodie se promenait au hasard (rien ne revenait), le
// violoncelle et le cor jouaient jusqu'à une octave et demie trop haut, « Détente » mélangeait majeur et mineur, et la montée promise jusqu'au
// moment fort n'existait pas (le sommet était souvent moins fort que l'histoire : le réglage de volume l'écrasait).
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const numpy = (() => { try { execFileSync("python3", ["-c", "import numpy"], { stdio: "ignore" }); return true; } catch { return false; } })();
const ffmpeg = (() => { try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); return true; } catch { return false; } })();
const py = (code: string, args: string[] = []) => {
  const r = spawnSync("python3", ["-c", "import sys, json, collections; sys.path.insert(0, 'outils'); import musique as M\n" + code, ...args], { cwd: KIT, encoding: "utf8", timeout: 110000 });
  expect(r.stderr).toBe(""); return JSON.parse(r.stdout);
};

describe.skipIf(!numpy)("3.33 : la musique composée", () => {
  it("un petit air revient toutes les deux mesures, chaque instrument joue dans sa tessiture, et une note qui dure va avec l'accord", () => {
    const R = py(`
J = json.loads((M.INSTR / 'index.json').read_text(encoding='utf-8'))['instruments']; R = {}
for a in M.AMBIANCES:
    revient = possible = hors = faux = 0
    for g in range(1, 9):
        P, I = M.composer(a, 32, g * 977); tb = 60 / I['tempo']; tm = tb * I['mesure']; inst = I['instruments']; B = collections.defaultdict(set)
        L = sorted(n for n in P.notes if n[2] == 'melodie')[:-1]
        for n in L: B[int(n[0] / tm + 0.03)].add(round((n[0] % tm) / tb * 4) % (I['mesure'] * 4))
        for m in list(B):
            if m - 2 in B: possible += 1; revient += B[m] >= B[m - 2] or B[m] <= B[m - 2]
        for piste, i in (('melodie', inst[3]), ('contre', inst[4])):
            n = J[i]['notes']; hors += sum(x[3] > max(n) + 2 or x[3] < min(n) - 2 for x in P.notes if x[2] == piste)
        for n in L:
            acc = {x[3] % 12 for x in P.notes if x[2] == 'nappe' and x[0] - 0.05 <= n[0] < x[0] + x[1] - 0.1}
            if acc and n[1] > tb * 1.05 and n[3] % 12 not in acc: faux += (n[3] + 1) % 12 in acc or (n[3] - 1) % 12 in acc
    R[a] = [round(revient / max(1, possible), 2), hors, faux]
print(json.dumps(R))`);
    expect(Object.keys(R)).toHaveLength(16);
    for (const [a, [air, hors, faux]] of Object.entries(R) as [string, number[]][]) { expect(air, a).toBeGreaterThan(0.9); expect(hors, a).toBe(0); expect(faux, a).toBe(0); }
  }, 120000);
  // une vidéo sans voix (un SMS à lire) : la musique est la première chose qu'on entend. Mesuré avant : 6 dB sous le reste en moyenne, 10 pour « Jeu »
  it("l'entrée est plus douce que la suite, jamais presque muette, et la montée jusqu'au moment fort reste", () => {
    const R = py(`
import numpy as np
from concurrent.futures import ThreadPoolExecutor
B = M.Banque(); R = {}
db = lambda x: 10 * np.log10(np.mean(np.asarray(x, dtype=float) ** 2) + 1e-12)
def grave_ote(s): f = np.fft.rfft(s); f[np.fft.rfftfreq(len(s), 1 / M.R) < 150] = 0; return np.fft.irfft(f, len(s))
for a, g in (('jeu', 101), ('energique', 138), ('douce', 101), ('mystere', 4), ('science', 2)):
    P, I = M.composer(a, 26, g); s = M.jouer(P, B, 26)[:, :26 * M.R]
    for nom, y in (('sans', M.au_volume(s.copy())), ('avec', M.au_volume(s.copy(), intro=I['intro']))):
        o = grave_ote(y.mean(axis=0)); i, f = int(max(1, I['intro'] - 0.6) * M.R), int(I['fort'] * M.R); k = int((I['intro'] + 1) * M.R)
        R.setdefault(a, {})[nom] = [db(o[:i]) - db(o), db(o[k:f]) - db(o), db(o[f:f + 4 * M.R]) - db(o), float(np.abs(y).max()), db(y)]
print(json.dumps(R))`);
    expect(R.jeu.sans[0]).toBeLessThan(-7);
    for (const [a, x] of Object.entries(R) as [string, any][]) {
      expect(x.avec[0], a).toBeGreaterThan(-5.5); expect(x.avec[0], a).toBeLessThan(0.5);
      expect(x.avec[2], a).toBeGreaterThan(x.avec[1] + 0.5);   // le moment fort dépasse toujours ce qui le précède
      expect(x.avec[3], a).toBeLessThanOrEqual(0.85); expect(Math.abs(x.avec[4] - x.sans[4]), a).toBeLessThan(0.6);   // rien ne sature, la force d'ensemble ne bouge pas
    }
  }, 120000);
  it("« Détente » joue en majeur avec des accords majeurs, en dorien avec les autres, et finit dans la même gamme", () => {
    const R = py(`
R = []
for g in range(1, 30):
    P, I = M.composer('detente', 24, g); T = I['tonique']; fin = max(n[0] for n in P.notes if n[2] == 'nappe'); dernier = {(n[3] - T) % 12 for n in P.notes if n[2] == 'nappe' and n[0] > fin - 0.1}
    R.append(['I' in I['grille'], 4 in dernier, 3 in dernier])
print(json.dumps(R))`) as boolean[][];
    expect(new Set(R.map((x) => x[0])).size).toBe(2);
    for (const [majeur, tierceMajeure, tierceMineure] of R) { expect(tierceMajeure).toBe(majeur); expect(tierceMineure).toBe(!majeur); }
  });
  it.skipIf(!ffmpeg)("la musique est là dès la première seconde, monte vraiment jusqu'au moment fort, sans saturer, toujours au même volume", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-musique-"));
    try {
      for (const [a, graine] of [["joyeuse", 7], ["triste", 3], ["energique", 5]] as const) {
        const f = path.join(d, a + ".mp3"), r = spawnSync("python3", ["outils/musique.py", "--exemple", a, f, "--duree", "24", "--graine", String(graine)], { cwd: KIT, encoding: "utf8" }); expect(r.stderr).toBe("");
        const fort = JSON.parse(r.stdout).fort, m = (de: number, au: number, filtre = "volumedetect") => spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-ss", String(de), "-to", String(au), "-i", f, "-af", filtre, "-f", "null", "-"], { encoding: "utf8" }).stderr;
        const moyenne = (x: string) => Number(/mean_volume: (-?[\d.]+)/.exec(x)![1]), crete = (x: string) => Number(/max_volume: (-?[\d.]+)/.exec(x)![1]);
        expect(moyenne(m(fort + 0.5, 21, "highpass=f=150,volumedetect")) - moyenne(m(4, fort - 4, "highpass=f=150,volumedetect")), a).toBeGreaterThan(1);
        expect(moyenne(m(0, 0.6)), a).toBeGreaterThan(-36); expect(crete(m(0, 24)), a).toBeLessThan(-0.3);
        const sonie = Number(/I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/.exec(m(0, 24, "ebur128"))![1]); expect(sonie, a).toBeGreaterThan(-17.2); expect(sonie, a).toBeLessThan(-15.4);
      }
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }, 120000);
});
