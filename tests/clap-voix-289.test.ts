// Clap 2.89 (6 décembre 2026, « construi et repare tout pour la 2.89 ») : sur un ordinateur sans carte graphique assez forte,
// la voix gratuite se calcule en grande précision (float32, 1,5 fois plus vite mesuré sur un processeur de portable) quand la
// mémoire le permet ; la vitesse réelle de lecture est notée après chaque voix ; une fiche « j'attends » laissée par un
// programme arrêté ne fait plus afficher « attend son tour » ; un programme lancé par Clap s'arrête si Clap se ferme.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string, env: Record<string, string> = {}) => spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`], { encoding: "utf8", env: { ...process.env, ...env } });

describe("la grande précision sur le processeur", () => {
  it("choisie seulement avec assez de mémoire (15 Go en tout, 12 Go libres), et forçable", () => {
    const essai = (total: number, libre: number, f = "") => py(`import voix_libre as V\nV.memoire_go = lambda: (${total}, ${libre})\nprint(V.grande_precision_voulue())`, { CLAP_VOIX_PRECISION: f }).stdout.trim();
    expect(essai(19.9, 12)).toBe("True");
    expect(essai(19.9, 8)).toBe("False");
    expect(essai(19.9, 11)).toBe("False");
    expect(essai(8, 6)).toBe("False");
    expect(essai(8, 6, "f32")).toBe("True");
    expect(essai(32, 30, "bf16")).toBe("False");
  });
  it("le chargement règle la précision, retombe sur celle d'origine si la mémoire manque, et la note dans voix_libre.json", () => {
    const V = lire("outils/voix_libre.py");
    expect(V).toContain("grande = appareil == 'cpu' and not petite and grande_precision_voulue()");
    expect(V).toContain("grande = False; precision(False)");
    expect(V).toContain("'precision': getattr(_modele, '_clap_precision', None)");
    expect(V).toContain("ecrire_etat(vitesse_lecture=round(info['calcul_s'] / info['duree'], 1))");
    expect(V).toContain("vitesse=v, vitesse_lecture=None");
  });
  it("le temps prévu suit la vitesse réelle de lecture quand elle est connue", () => {
    const S = lire("app/serveur.mjs");
    expect(S).toContain("const vitesseLecture = (f) => Number(f?.vitesse_lecture) > 0 ? Number(f.vitesse_lecture) : vitesseVoixLibre(f?.vitesse);");
    expect(S).toContain("const v = vitesseLecture(json(FICHIER_VOIX_LIBRE, {}));");
  });
});

describe("les fiches d'attente et les programmes orphelins", () => {
  it("la page ne lit que les fiches d'un programme encore en vie, et retire les autres", () => {
    const S = lire("app/serveur.mjs");
    expect(S).toContain(".filter((f) => { const pid = Number.parseInt(f, 10); if (vivant(pid)) return true; try { fs.unlinkSync(path.join(D, n, f)); } catch {} return false; })");
  });
  it("en attendant son tour, un outil retire les fiches des programmes arrêtés", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-file-"));
    fs.mkdirSync(path.join(d, "donnees", "voix-file"), { recursive: true });
    fs.writeFileSync(path.join(d, "donnees", "voix-file", "999999.json"), "{}");
    const r = py(`import systeme, pathlib\nsysteme.RACINE = pathlib.Path(${JSON.stringify(d)})\nsysteme.tour('voix', 'essai')\nprint('tour pris')`);
    expect(r.stdout).toContain("tour pris");
    expect(fs.existsSync(path.join(d, "donnees", "voix-file", "999999.json"))).toBe(false);
  });
  it("un outil lancé par Clap s'arrête de lui-même quand Clap n'est plus là", async () => {
    const p = spawn("python3", ["-c", `import sys, time; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\nimport systeme\nsysteme._time.sleep = (lambda f: (lambda s: f(min(s, 0.2))))(systeme._time.sleep)\nsysteme.veiller_serveur()\nfor _ in range(100): time.sleep(30)\nprint('toujours là')`], { env: { ...process.env, CLAP_SERVEUR_PID: "999999" } });
    let out = ""; p.stdout.on("data", (b) => (out += b));
    const code = await new Promise((ok) => p.on("close", ok));
    expect(code).toBe(3);
    expect(out).not.toContain("toujours là");
  }, 20000);
  it("le serveur donne son numéro à tout ce qu'il lance, et éteint PowerShell", () => {
    expect(lire("app/serveur.mjs")).toContain("CLAUDE_CODE_USE_POWERSHELL_TOOL: '0', CLAP_SERVEUR_PID: String(process.pid)}");
  });
});

describe("Clap démarre (2.89 : un nom déclaré deux fois empêchait le serveur de se lancer)", () => {
  it("chaque fichier du serveur et de la page se lit sans erreur de syntaxe", () => {
    for (const f of fs.readdirSync(path.join(KIT, "app")).filter((x) => x.endsWith(".mjs") || x.endsWith(".js"))) {
      const r = spawnSync(process.execPath, ["--check", path.join(KIT, "app", f)], { encoding: "utf8" });
      expect(r.status, `${f} : ${r.stderr}`).toBe(0);
    }
  });
});
