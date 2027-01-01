// Clap 2.49 (fabrique-videos/kit) : une musique composée pour chaque vidéo, sur l'ordinateur du client, gratuite. Elle
// part d'une graine jamais utilisée, dure la vidéo, monte au moment fort, se tait pendant les silences de réponse des quiz
// et finit sur un accord. Les instruments viennent de moteur/instruments (FluidR3_GM, licence MIT).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (args: string[]) => execFileSync("python3", args, { cwd: KIT, encoding: "utf8" });
const ffmpeg = (() => { try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); return true; } catch { return false; } })();
const numpy = (() => { try { execFileSync("python3", ["-c", "import numpy"], { stdio: "ignore" }); return true; } catch { return false; } })();

describe("la musique composée", () => {
  it("seize ambiances, chacune avec un exemple à écouter, et la banque d'instruments sous licence MIT", () => {
    const A = JSON.parse(py(["outils/musique.py", "--liste"]));
    expect(A.map((a: { id: string }) => a.id)).toEqual(["mystere", "peur", "suspense", "epique", "aventure", "histoire", "joyeuse", "comique",
      "energique", "jeu", "science", "reveuse", "douce", "nostalgie", "triste", "detente"]);
    for (const a of A) expect(fs.existsSync(path.join(KIT, "moteur/instruments/exemples", a.id + ".mp3"))).toBe(true);
    const I = JSON.parse(lire("moteur/instruments/index.json"));
    expect(Object.keys(I.instruments).length).toBeGreaterThanOrEqual(40);
    for (const k of Object.keys(I.instruments)) expect(fs.existsSync(path.join(KIT, "moteur/instruments", k + ".ogg"))).toBe(true);
    expect(lire("moteur/instruments/LICENCE.txt")).toMatch(/MIT/);
  });
  it.skipIf(!ffmpeg || !numpy)("une vidéo de quiz : la musique dure la vidéo, baisse sans se taire pendant les réponses, et n'est jamais la même", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-musique-"));
    fs.writeFileSync(path.join(d, "config.json"), JSON.stringify({ duree: 14, musique: { fichier: "composee", ambiance: "jeu", volume: 0.15 } }));
    fs.writeFileSync(path.join(d, "pauses_inserees.json"), JSON.stringify([{ t: 4, duree: 3 }]));
    py(["outils/musique.py", d, "--ambiance", "jeu"]);
    const m1 = JSON.parse(fs.readFileSync(path.join(d, "musique.json"), "utf8"));
    expect(m1.duree).toBe(14);
    expect(m1.calmes).toEqual([[4, 3]]);
    const mesure = (a: number, b: number) => {   // ffmpeg écrit ses mesures sur la sortie d'erreur
      const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", String(a), "-to", String(b), "-i", path.join(d, "musique.mp3"), "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
      return Number(/mean_volume: (-?[\d.]+)/.exec(r.stderr)?.[1]);
    };
    // le temps de répondre : elle baisse (environ -7 dB) mais ne se tait jamais (un silence fait croire que la vidéo a coupé)
    const pendant = mesure(4.3, 6.8), apres = mesure(9, 12);
    expect(pendant).toBeGreaterThan(-35);
    expect(apres).toBeGreaterThan(-35);    // ensuite, elle revient
    // « Une autre musique » : une autre graine, la même ambiance ; l'ancienne est notée
    py(["outils/musique.py", d, "--remplacer"]);
    const m2 = JSON.parse(fs.readFileSync(path.join(d, "musique.json"), "utf8"));
    expect(m2.graine).not.toBe(m1.graine);
    expect(m2.ambiance).toBe("jeu");
    expect(m2.anciennes[0].graine).toBe(m1.graine);
    fs.rmSync(d, { recursive: true, force: true });
  }, 120000);
  it("rendu.py compose tout seul la musique d'une vidéo, et prend une musique toute faite si ça échoue", () => {
    const r = lire("outils/rendu.py");
    expect(r).toMatch(/if mus and mus\.get\('fichier'\) == 'composee':/);
    expect(r).toMatch(/if not musique\.a_jour\(D, mus, duree or 0\)/);
    expect(r).toMatch(/je prends la musique toute faite/);
  });
  it("la page : écouter la musique de la vidéo, en demander une autre (sans Claude), et les ambiances dans Coulisses", () => {
    const p = lire("app/page.html"), s = lire("app/serveur.mjs"), c = lire("CLAUDE.md");
    expect(p).toMatch(/function blocMusique\(v\)/);
    expect(p).toMatch(/Une autre musique · gratuit/);
    expect(p).toMatch(/'\/musiques-exemples\/' \+ encodeURIComponent\(a\.id\) \+ '\.mp3'/);
    expect(p).toMatch(/'composee:' \+ a\.id/);
    expect(s).toMatch(/async 'POST \/api\/autre-musique'/);
    expect(s).toMatch(/\[MUSIQUE, dv, '--remplacer'/);
    expect(s).toMatch(/const STYLES_SON_MELE = new Set\(\['echappe', 'course'(, 'descente')?, 'illusion'(, 'decoupe')?(, 'pixels')?, 'combat'\]\)/);
    expect(c).toMatch(/\*\*Musique : une musique composée pour chaque vidéo\*\*/);
    expect(c).toMatch(/"fichier": "composee", "ambiance":/);
  });
});
