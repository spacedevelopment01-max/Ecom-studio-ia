// Clap 2.33 (fabrique-videos/kit) : « Installer Clap » est autonome. Tout Clap est enfermé dans ce fichier (une archive
// ajoutée en binaire après les lignes de commande) : le dossier décompressé ne montre que 3 éléments.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const dossierNeuf = () => fs.mkdtempSync(path.join(os.tmpdir(), "clap-autonome-"));

describe("l'installeur autonome de Windows (« Installer Clap.bat »)", () => {
  const tete = fs.readFileSync(path.join(KIT, "lanceurs", "autonome", "Installer Clap.bat"));
  const texte = tete.toString("utf8");

  it("n'a que des fins de ligne CRLF et finit par le repère, juste après « exit /b »", () => {
    expect(texte.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    const lignes = texte.split("\r\n");
    expect(lignes.at(-1)).toBe("");
    expect(lignes.at(-2)).toBe("::CLAP-ARCHIVE::");
    expect(lignes.at(-3)).toBe("exit /b");
    expect(texte.split("::CLAP-ARCHIVE::").length).toBe(2);
    // cmd.exe ne cherche jamais d'étiquette dans le fichier, et la ligne qui lance l'installation sort elle-même
    expect(lignes.some((l) => /^\s*goto/i.test(l))).toBe(false);
    // 3.29 : une seule commande PowerShell sort l'archive dans un dossier à elle, lance l'installation et rend son code ; cmd
    // garde ce code, sort sans un mot pour 0 (fini), 3 et 7 (l'installation a déjà dit elle-même ce qui n'allait pas), et pour
    // tout autre code affiche quoi faire et attend. Avant, la fenêtre se fermait sans un mot quand PowerShell était bloqué.
    const k = lignes.findIndex((l) => l.startsWith("powershell"));
    const commande = lignes[k].match(/-Command "([^"]*)"$/)![1];
    expect(commande).not.toMatch(/[%"]/);
    expect(lignes[k + 1]).toBe('set "CLAP_CODE=%ERRORLEVEL%"');
    expect(lignes.slice(k + 2, k + 5)).toEqual(['if "%CLAP_CODE%"=="0" exit /b 0', 'if "%CLAP_CODE%"=="3" exit /b 3', 'if "%CLAP_CODE%"=="7" exit /b 7']);
    // tout autre chemin finit par le « exit /b » de la fin, sans autre commande que des messages
    const suite = lignes.slice(k + 5, lignes.findIndex((l, i) => i > k && l === "exit /b"));
    expect(suite.length).toBeGreaterThan(3);
    for (const l of suite) expect(l, l).toMatch(/^(echo\b.*|echo\..*|pause)$/);
    expect(suite.join("\n")).toContain("shortsclap@gmail.com");
    expect(suite[suite.length - 1]).toBe("pause");
  });

  it("PowerShell retrouve l'archive exacte derrière le repère, même si elle contient des fins de ligne", () => {
    // ce que fait la commande PowerShell : lire le début en latin-1, chercher CRLF + repère + CRLF, prendre la suite
    const archive = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4, 13, 10, 0, 255]), Buffer.from("\r\n:CLAP-ARCHIVE::\r\n"), Buffer.alloc(5000, 7)]);
    const paquet = Buffer.concat([tete, archive]);
    const t = paquet.subarray(0, Math.min(paquet.length, 262144)).toString("latin1");
    const m = "\r\n" + "::CLAP" + "-ARCHIVE::" + "\r\n";
    const k = t.indexOf(m);
    expect(k).toBeGreaterThan(0);
    expect(paquet.subarray(k + m.length).equals(archive)).toBe(true);
  });
});

describe("l'installeur autonome de Mac et Linux (« Installer Clap.command »)", () => {
  it("sort l'archive qui le suit et lance l'installation avec le chemin du dossier téléchargé", () => {
    const d = dossierNeuf();
    const src = path.join(d, "src", ".clap");
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, "installer.sh"), 'printf "%s|%s" "$CLAP_PAQUET" "$(cat "$(dirname "$0")/VERSION")" > "$SORTIE"\n');
    fs.writeFileSync(path.join(src, "VERSION"), "9.99");
    execFileSync("tar", ["-czf", path.join(d, "archive.tgz"), "-C", path.join(d, "src"), ".clap"]);
    let tete = fs.readFileSync(path.join(KIT, "lanceurs", "autonome", "Installer Clap.command"), "utf8");
    expect(tete.split("OCTET=0000000000").length).toBe(2);
    const n = Buffer.byteLength(tete);
    tete = tete.replace("OCTET=0000000000", "OCTET=" + String(n + 1).padStart(10, "0"));
    const telecharge = path.join(d, "Téléchargements", "Clap");
    fs.mkdirSync(telecharge, { recursive: true });
    const inst = path.join(telecharge, "Installer Clap.command");
    fs.writeFileSync(inst, Buffer.concat([Buffer.from(tete), fs.readFileSync(path.join(d, "archive.tgz"))]));
    const sortie = path.join(d, "sortie.txt");
    execFileSync("bash", [inst], { env: { ...process.env, SORTIE: sortie, TMPDIR: d } });
    expect(fs.readFileSync(sortie, "utf8")).toBe(`${inst}|9.99`);
    // le dossier temporaire est retiré
    expect(fs.readdirSync(d).filter((x) => x.startsWith("clap-paquet-"))).toEqual([]);
  });
});

describe("la racine du dossier Clap installé (mise_a_jour.py --racine)", () => {
  it("retire l'ancien petit « Installer Clap » de la 2.32, garde l'installeur autonome et pose « Lancer Clap »", () => {
    const c = dossierNeuf();
    const clap = path.join(c, ".clap");
    for (const s of ["mac", "windows"]) fs.cpSync(path.join(KIT, "lanceurs", s), path.join(clap, "lanceurs", s), { recursive: true });
    fs.mkdirSync(path.join(clap, "outils"), { recursive: true });
    fs.copyFileSync(path.join(KIT, "outils", "mise_a_jour.py"), path.join(clap, "outils", "mise_a_jour.py"));
    const py = path.join(clap, "outils", "mise_a_jour.py");
    fs.writeFileSync(path.join(c, "Installer Clap.command"), "#!/usr/bin/env bash\nexec bash .clap/installer.sh\n");
    fs.writeFileSync(path.join(c, "Installer Clap.bat"), "@echo off\r\n");
    execFileSync("python3", [py, "--racine"]);
    const systeme = process.platform === "win32" ? "windows" : "mac";
    const lancer = systeme === "windows" ? "Lancer Clap.bat" : "Lancer Clap.command";
    expect(fs.readdirSync(c).filter((n) => n !== ".clap").sort()).toEqual([lancer, "Lis-moi.txt"].sort());
    // l'installeur autonome (tout Clap dedans) reste là où l'utilisateur l'a décompressé
    const gros = systeme === "windows" ? "Installer Clap.bat" : "Installer Clap.command";
    fs.writeFileSync(path.join(c, gros), Buffer.alloc(200000, 1));
    execFileSync("python3", [py, "--racine"]);
    expect(fs.existsSync(path.join(c, gros))).toBe(true);
  });
});
