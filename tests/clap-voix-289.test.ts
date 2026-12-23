// Clap 2.89 (6 décembre 2026, « construi et repare tout pour la 2.89 ») : la vitesse réelle de lecture est notée après chaque
// voix (la grande précision de VoxCPM2 est partie avec lui en 2.90) ; une fiche « j'attends » laissée par un
// programme arrêté ne fait plus afficher « attend son tour » ; un programme lancé par Clap s'arrête si Clap se ferme.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string, env: Record<string, string> = {}) => spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`], { encoding: "utf8", env: { ...process.env, ...env } });

describe("la vitesse réelle de lecture (2.89, gardée en 2.90)", () => {
  it("notée après chaque voix de 5 secondes ou plus, et oubliée à chaque installation", () => {
    const V = lire("outils/voix_libre.py");
    // 2.95 : celle de la voix qui joue le texte est notée à part (clé « cosy »)
    // 3.33 : par seconde de voix vraiment lue (les phrases gardées d'une lecture d'avant n'ont rien coûté ; joué dans clap-333-prises)
    expect(V).toContain("v = round(info['calcul_s'] / lue, 1)");
    expect(V).toContain("if lecteur == 'cosy': ecrire_cosy(vitesse_lecture=m, vitesses_lecture=L)");
    expect(V).toContain("else: ecrire_etat(vitesse_lecture=m, vitesses_lecture=L)");
    expect(V).toContain("vitesse=None, vitesse_lecture=None, vitesses_lecture=None");
  });
  it("le temps prévu suit la vitesse réelle de lecture quand elle est connue", () => {
    const S = lire("app/serveur.mjs");
    expect(S).toContain("const vitesseLecture = (f) => Number(f?.vitesse_lecture) > 0 ? Number(f.vitesse_lecture) : vitesseVoixLibre(f?.vitesse);");
    // 2.95 : la vitesse de la voix qui lit vraiment (la voix qui joue le texte quand elle est prête)
    expect(S).toContain("const vitesseActuelle = (f) => (f?.cosy?.etat === 'prete' && vitesseLecture(f.cosy)) || vitesseLecture(f);");
    expect(S).toContain("const v = vitesseActuelle(json(FICHIER_VOIX_LIBRE, {}));");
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
