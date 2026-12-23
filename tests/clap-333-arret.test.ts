import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Clap 3.33 : sous Windows, « Arrêter » et chaque travail trop long passaient par « taskkill /T », qui suit les numéros de programme. Le
// serveur est lancé par le petit programme d'ouverture, fini aussitôt ; Windows peut redonner son numéro : quand un outil de Clap le
// recevait, l'arrêter pouvait arrêter le serveur (les Windows 11 récents semblent l'éviter ; rien ne le garantit sur les autres).
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const lire = (p: string) => fs.readFileSync(path.join(KIT, p), "utf8");
const py = (code: string) => JSON.parse(execFileSync("python3", ["-c", `import json, sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import arreter\n${code}`], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }));

describe("Clap 3.33 : arrêter un travail n'arrête jamais le serveur", () => {
  it("le numéro du programme d'ouverture redonné à un outil : ses vrais enfants sont arrêtés, jamais le serveur né avant lui", () => {
    // 500 : le programme d'ouverture, fini ; son numéro est redonné à l'outil lancé par le serveur (900). 600 et 601 : ce que l'outil a lancé.
    const r = py(`liens = [(900, 500), (500, 900), (600, 500), (601, 600), (700, 500), (4, 0)]; nes = {900: 10, 500: 50, 600: 51, 601: 52, 700: 9}
print(json.dumps([arreter.arbre(liens, 500, nes.get), arreter.arbre(liens, 900, nes.get)]))`);
    expect(r[0]).toEqual([600, 601]);             // ni le serveur (900), ni un vieux logiciel du client (700) lancé par l'ancien 500
    expect(r[1].sort()).toEqual([500, 600, 601]);  // du serveur, tout descend bien
  });
  it("un moment de démarrage illisible, un programme fini, une boucle de numéros : rien d'autre n'est touché", () => {
    const r = py(`nes = {1: 5, 2: 6, 3: 7}
print(json.dumps([arreter.arbre([(2, 1), (8, 1)], 1, nes.get), arreter.arbre([(2, 1)], 99, nes.get), arreter.arbre([(1, 1), (2, 1), (1, 2), (3, 2)], 1, nes.get)]))`);
    expect(r).toEqual([[2], [], [2, 3]]);
  });
  it("l'arrêt complet, rejoué avec de faux programmes : ce que l'outil lance au dernier moment est arrêté aussi, une seule fois chacun", () => {
    const r = py(`vivants = {900: (500, 10), 500: (900, 50), 600: (500, 51)}; faits = []
def liens(): return [(p, a) for p, (a, _) in vivants.items()]
def ne(pid, finir=None):
    v = vivants.get(pid)
    if v is None: return None
    if finir is not None and v[1] == finir:
        faits.append(pid); del vivants[pid]
        if pid == 500: vivants[610] = (500, 60)
    return v[1]
arreter._liens, arreter._ne = liens, ne
print(json.dumps([arreter.arreter_arbre(500), faits, sorted(vivants), arreter.arreter_arbre(12345)]))`);
    expect(r).toEqual([[500, 600, 610], [500, 600, 610], [900], []]);
  });
  it("la fiche d'un programme a la taille de celle de Windows (568 octets), sinon Windows la refuse", () => {
    const bloc = lire("outils/arreter.py").match(/class Entree\(ctypes\.Structure\):[^\n]*\n([\s\S]*?\]\n)/)![1];
    expect(py(`import ctypes\nclass E(ctypes.Structure):\n${bloc}\nprint(ctypes.sizeof(E))`)).toBe(568);
  });
  it("le serveur : sous Windows, tout arrêt passe par cet outil ; s'il ne se lance pas, seul le programme voulu est arrêté", () => {
    const S = lire("app/serveur.mjs"), i = S.indexOf("const tuer = (p) =>"), corps = S.slice(i, S.indexOf("} catch {} };", i) + 13);
    const appels: string[][] = [], ecoutes: Record<string, (x?: number) => void>[] = [];
    const spawn = (cmd: string, args: string[]) => { appels.push([cmd, ...args]); const e: Record<string, (x?: number) => void> = {}; ecoutes.push(e); const o = { on: (n: string, f: () => void) => { e[n] = f; return o; } }; return o; };
    const tuer = new Function("WIN", "spawn", "PY", "path", "RACINE", "descendants", "execFileSync", corps + "\nreturn tuer;")(true, spawn, "python.exe", path, "/clap", () => [], () => "") as (p: object) => void;
    tuer({ pid: 77, kill: () => { throw new Error("jamais ici"); } });
    expect(appels).toEqual([["python.exe", path.join("/clap", "outils", "arreter.py"), "77"]]);
    ecoutes[0].exit(0); expect(appels.length).toBe(1);   // arrêté, ou déjà fini : rien de plus
    tuer({ pid: 78, exitCode: 0, kill: () => { throw new Error("jamais ici"); } }); tuer({ pid: 79, exitCode: null, signalCode: "SIGTERM" }); expect(appels.length).toBe(1);   // fini depuis longtemps : son numéro est peut-être à un autre
    ecoutes[0].exit(1); expect(appels[1]).toEqual(["taskkill", "/pid", "77", "/F"]);
    ecoutes[0].error(); expect(appels[2]).toEqual(["taskkill", "/pid", "77", "/F"]);
  });
  it("nulle part « taskkill /T » n'est plus lancé (serveur, outils, installation, ouverture)", () => {
    for (const f of ["app/serveur.mjs", "app/auto.mjs", "outils/moteur.py", "outils/voix_libre.py", "outils/mise_a_jour.py", "outils/systeme.py", "installer.ps1", "lanceurs/lanceur.ps1", "lanceurs/fenetre.ps1"])
      for (const l of lire(f).split("\n").map((x) => x.replace(/(^|\s)(#|\/\/) .*$/, ""))) if (/taskkill/i.test(l)) expect(l, f).not.toMatch(/['" ]\/T\b/i);   // hors commentaires
  });
  it("Windows : l'installation et l'ouverture arrêtent un programme sans toucher à un Clap ouvert (rejoué avec de faux programmes)", () => {
    const pwsh = ["pwsh", "/opt/pwsh/pwsh", "/usr/local/bin/pwsh", process.env.CLAP_PWSH || ""].find((x) => x && spawnSync(x, ["-NoProfile", "-Command", "exit 0"]).status === 0);
    const f = (n: string) => { const s = lire(n), i = s.indexOf("function ArreterArbre("); expect(i, n).toBeGreaterThan(0); return s.slice(i, s.indexOf("\n}\n", i) + 2); };
    expect(f("installer.ps1")).toBe(f("lanceurs/lanceur.ps1"));
    if (!pwsh) return;   // sans PowerShell ici, seule l'égalité est vérifiée
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-arret-")), s = path.join(d, "e.ps1");
    fs.writeFileSync(s, "\ufeff" + `$script:tues = @()
function P($a, $b, $t) { [pscustomobject]@{ ProcessId = [uint32]$a; ParentProcessId = [uint32]$b; CreationDate = (Get-Date "2026-12-22").AddSeconds($t) } }
function Get-CimInstance { @((P 900 500 10), (P 500 900 50), (P 600 500 51), (P 601 600 52), (P 700 500 9)) }
function Stop-Process { param($Id, [switch]$Force, $ErrorAction) $script:tues += [int]$Id }
${f("installer.ps1")}
ArreterArbre 500
($script:tues | Select-Object -Unique) -join ","
function Get-CimInstance { throw "refusé" }
$script:tues = @(); ArreterArbre 500; $script:tues -join ","`);
    expect(execFileSync(pwsh, ["-NoProfile", "-File", s], { encoding: "utf8" }).trim().split(/\r?\n/)).toEqual(["500,600,601", "500"]);
    fs.rmSync(d, { recursive: true, force: true });
  }, 60000);
});
