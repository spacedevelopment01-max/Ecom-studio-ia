// Clap 2.63 (fabrique-videos/kit) : la musique ne prend jamais le dessus sur la voix. La voix est mise à un niveau fixe avant le
// mixage, la musique est jouée bien en dessous et baisse encore quand la voix parle, le niveau final est un seul gain (deux
// passes) ; un bruitage posé sur un mot tombe dans le blanc juste après, et « on frappe » était joué trois fois (plus depuis les vrais enregistrements, décembre 2026).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("le mixage", () => {
  it("la musique baisse pendant la parole et remonte dans les blancs", () => {
    const f = lire("moteur/src/Film.tsx");
    const bloc = f.slice(f.indexOf("const PAROLE"), f.indexOf("const MODE = C.sousTitres"));
    const js = bloc.replace(/: \[number, number\]\[\]/g, "").replace(/export const/g, "const").replace(/\(t: number\)/g, "(t)");
    const baisse = new Function("MOTS0", js + "\nreturn baisseMusique;")([{ w: "Bonjour", s: 1, e: 1.5 }, { w: "toi", s: 1.6, e: 2 }, { w: "Après", s: 5, e: 5.5 }]);
    expect(baisse(0)).toBe(1);
    expect(baisse(1.7)).toBeCloseTo(0.25);   // 3.21 : sous l'accroche (parole commencée avant 2 s), la musique descend plus bas
    expect(baisse(5.2)).toBeCloseTo(0.4);    // ensuite, 40 % sous la voix
    expect(baisse(3.5)).toBe(1);
    expect(baisse(2.25)).toBeGreaterThan(0.25); expect(baisse(2.25)).toBeLessThan(1);
    expect(f).toContain("volume: Math.min(mus0.volume, 0.16) * 0.34");   // 3 décembre 2026 : « encore trop fortes »
    expect(f).toContain("* (PAROLE.length ? baisseMusique(f / FPS) : 1)");
  });
  it("la voix est mise à niveau avant le mixage, et le niveau final est un seul gain mesuré en deux passes", () => {
    const r = lire("outils/rendu.py");
    expect(r).toContain("voix_au_niveau(D, P / 'voix.wav')");
    expect(r).toContain("loudnorm=I=-26:TP=-8:LRA=20:print_format=json");
    expect(r).toContain(":linear=true");
    expect(r.match(/niveau_final\(ffmpeg, /g)?.length).toBe(3);   // sa définition, la vidéo, la version sans musique
    expect(r).not.toContain("'loudnorm=I=-14:TP=-1.5:LRA=11'");
  });
  it("une vidéo sans aucun son se monte aussi : rien à régler, et FFmpeg ne refuse plus (3.34)", () => {
    const r = spawnSync("python3", ["-c", `import sys, wave, tempfile, pathlib, subprocess; sys.path.insert(0, 'outils'); import rendu, systeme
D = pathlib.Path(tempfile.mkdtemp()); ff = systeme.ffmpeg()
for nom, x in (('muet', b'\\0\\0'), ('son', bytes([0, 40, 0, 216]))):
    w = wave.open(str(D / f'{nom}.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(x * (96000 // (len(x) // 2))); w.close()
    f = rendu.niveau_final(ff, D / f'{nom}.wav'); print(nom, f.split(':')[0], subprocess.run([ff, '-v', 'error', '-y', '-i', str(D / f'{nom}.wav'), '-af', f, '-c:a', 'aac', str(D / f'{nom}.m4a')], capture_output=True).returncode)`], { cwd: KIT, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    expect(r.stderr).toBe(""); expect(r.stdout.trim().split("\n")).toEqual(["muet volume=1 0", "son loudnorm=I=-14.0 0"]);
  });
  it("un bruitage posé sur un mot tombe dans le premier blanc après ; « on frappe » n'est plus répété (le vrai enregistrement a déjà ses coups)", () => {
    const r = spawnSync("python3", ["-c", `import sys; sys.path.insert(0, 'outils'); import bruitages as B
mots = [{'w': 'Puis', 's': 7.69, 'e': 7.9}, {'w': 'frappe', 's': 8.38, 'e': 8.7}, {'w': 'porte.', 's': 8.86, 'e': 9.02}]
print(B.blanc_apres(8.38, mots), B.blanc_apres(9.6, mots), B.REPETE.get('porte-frappe'))`], { cwd: KIT, encoding: "utf8" });
    expect(r.stdout.trim()).toBe("9.07 None None");
  });
});
