// Clap 3.29 : le modèle de transcription de la voix se prépare toujours (chez un client, l'installation s'arrêtait à
// l'étape 3/6 avec « le modèle de transcription ne se télécharge pas », sans autre détail).
import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("le modèle de transcription", () => {
  it("l'outil essaie Hugging Face sans « xet », puis la copie de secours de Clap, et dit ce qui bloque", () => {
    const t = lire("outils/transcription.py");
    expect(t).toContain("'HF_HUB_DISABLE_XET', '1'");
    expect(t).toContain("truststore.inject_into_ssl()");
    expect(t).toContain("https://pub-066b1bdc0c904999acde699755f654ab.r2.dev/modeles/faster-whisper-small/");
    expect(t).toMatch(/ERREUR : le modèle de transcription ne se télécharge pas \(Hugging Face : .* ; copie de Clap : /);
    expect(t).toContain("ERREUR : le modèle de transcription est téléchargé mais ne démarre pas");
  });

  it("reconnaît un modèle complet, range sa référence, et dit qu'un modèle présent qui ne démarre pas ne démarre pas", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-tr-"));
    // 3.29 : un modèle qui ne démarre pas est retéléchargé une fois ; ici ni Hugging Face ni la copie de Clap ne répondent
    const env = { ...process.env, HF_HOME: d, HF_ENDPOINT: "http://127.0.0.1:9", CLAP_ESSAI_MIROIR: "http://127.0.0.1:9/" };
    const py = (code: string) => execFileSync("python3", ["-c", `import sys; sys.path.insert(0, sys.argv[1]); import transcription as t\n${code}`, path.join(KIT, "outils")], { encoding: "utf8", env }).trim();
    expect(py("print(t.complet())")).toBe("False");
    const snap = py("print(t.dossier())");
    fs.mkdirSync(snap, { recursive: true });
    const tailles = JSON.parse(py("import json; print(json.dumps(t.FICHIERS))")) as Record<string, number>;
    for (const [f, n] of Object.entries(tailles)) { const h = fs.openSync(path.join(snap, f), "w"); fs.ftruncateSync(h, n); fs.closeSync(h); }
    expect(py("print(t.complet())")).toBe("True");
    const r = spawnSync("python3", ["-W", "ignore", path.join(KIT, "outils", "transcription.py"), "--preparer"], { encoding: "utf8", env, timeout: 120000 });
    expect(r.status).toBe(3);
    expect(r.stdout).toContain("ERREUR : le modèle de transcription est téléchargé mais ne démarre pas");
    // 3.29 : il a essayé de le retélécharger, et, faute d'y arriver, a remis en place celui qu'il avait
    expect(r.stdout).toContain("Le modèle ne démarre pas : je le télécharge une deuxième fois");
    expect(r.stdout.trim().split("\n").pop()).toMatch(/^ERREUR : .* téléchargé une deuxième fois sans succès \(Hugging Face : .* ; copie de Clap : /);
    expect(py("print(t.complet())")).toBe("True");
    expect(fs.readFileSync(path.join(path.dirname(path.dirname(snap)), "refs", "main"), "utf8")).toBe(py("print(t.VERSION)"));
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("l'installation et la réparation passent par lui ; Windows a un dernier recours avec son propre téléchargement", () => {
    const ps = lire("installer.ps1");
    expect(ps).toContain('outils\\transcription.py');
    expect(ps).toContain("J'essaie avec le téléchargement de Windows…");
    expect(ps).toMatch(/model\.bin\.\$i/);
    expect(ps).toContain('$env:PYTHONIOENCODING = "utf-8"');
    expect(ps).not.toContain('modele.py"; if ($LASTEXITCODE) { throw "le modèle de transcription ne se télécharge pas" }');
    expect(lire("installer.sh")).toContain("outils/transcription.py --preparer");
    const m = lire("outils/moteur.py");
    expect(m).toContain("modèle de transcription absent ou incomplet");
    expect(m).toContain("'transcription.py'), '--preparer'");
    expect(lire("outils/mots.py")).toContain("local_files_only=True");
    expect(lire("outils/verifier.py")).toMatch(/WhisperModel\('small', device='cpu', compute_type='int8', local_files_only=True\)/);
  });
});
