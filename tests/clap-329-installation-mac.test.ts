// Clap 3.29 (fabrique-videos/kit) : l'installation et l'ouverture de Clap sur Mac. Des clients n'arrivaient pas à installer
// ou à ouvrir Clap : Node et Claude Code pris sur l'ordinateur (l'icône de Clap ne les voit pas), un paquet à compiler sur
// les Mac sous macOS 11 à 13, des téléchargements qui bloquaient sans fin ou s'arrêtaient sans un mot, une icône qui ne
// faisait rien quand quelque chose manquait, « relance Installer Clap » alors que ce fichier n'existe plus.
// Ces essais font tourner les vrais installer.sh et lanceur.sh dans un faux ordinateur : un dossier personnel jetable, et de
// fausses commandes (uname, sw_vers, curl, osascript, open, df, sleep, pkill) devant les vraies. Rien n'est téléchargé, rien
// n'est installé sur cet ordinateur. Aucun de ces essais ne remplace un essai sur un vrai Mac.
// Pour les rejouer avec le bash 3.2 des Mac : CLAP_BASH=/chemin/vers/bash-3.2 npx vitest run tests/clap-329-installation-mac.test.ts
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const BASH = process.env.CLAP_BASH || "bash";
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const VRAI_PYTHON = execFileSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" }).trim();
const somme = (f: string) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const lu = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const attendre = (quoi: () => boolean, ms = 5000) => { for (let t = 0; t < ms && !quoi(); t += 50) pause(50); return quoi(); };
const ecrire = (f: string, texte: string, executable = false) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, texte);
  if (executable) fs.chmodSync(f, 0o755);
};

// ——— les fausses commandes ———
const FAUX_NODE = `#!/bin/sh
echo "$0 $*" >> "$MONDE/node.log"
case "$1" in
  -v) echo v22.99.0 ;;
  -p) echo 22 ;;
  */npm-cli.js) [ -f "$1" ] || exit 1; echo 10.9.9 ;;
  app/serveur.mjs)
    echo serveur >> "$MONDE/ordre.log"
    printf '%s|%s|%s' "\${NODE_USE_SYSTEM_CA:-}" "\${UV_SYSTEM_CERTS:-}" "\${UV_NATIVE_TLS:-}" > "$MONDE/env-serveur"
    if [ -f "$MONDE/serveur-demarre" ]; then printf '{"clap":true,"lancee":"%s"}' "$(cat VERSION)" > "$MONDE/ping.json"; fi ;;
esac
`;
const FAUX_NPM = `#!/bin/sh
echo "npm $*" >> "$MONDE/npm.log"
if [ -f "$MONDE/npm-en-panne" ]; then echo "npm error code E404" >&2; exit 1; fi
prefixe=""; avant=""
for a; do if [ "$avant" = --prefix ]; then prefixe="$a"; fi; avant="$a"; done
if [ -n "$prefixe" ]; then
  mkdir -p "$prefixe/bin"; printf '#!/bin/sh\\necho "9.9.9 (Claude Code)"\\n' > "$prefixe/bin/claude"; chmod +x "$prefixe/bin/claude"
else
  c=node_modules/@remotion/compositor-darwin-arm64; mkdir -p "$c"
  for n in ffmpeg ffprobe; do printf '#!/bin/sh\\necho "vrai %s $* DYLD=$DYLD_LIBRARY_PATH"\\n' "$n" > "$c/$n"; chmod +x "$c/$n"; done
fi
`;
const FAUX_UV = `#!/bin/sh
echo "uv[\${UV_PYTHON_PREFERENCE:-}] $*" >> "$MONDE/uv.log"
case "$1" in
  --version) echo "uv 0.0.0" ;;
  venv)
    if [ -f "$MONDE/uv-sans-python-gere" ] && [ "\${UV_PYTHON_PREFERENCE:-}" = only-managed ]; then echo "error: No interpreter found" >&2; exit 2; fi
    for a; do d="$a"; done; mkdir -p "$d/bin"; ln -sf "$VRAI_PYTHON" "$d/bin/python3" ;;
  pip) if [ -f "$MONDE/uv-sans-paquet-tout-fait" ]; then case "$*" in *--only-binary*) echo "error: no wheel" >&2; exit 1 ;; esac; fi ;;
esac
`;
const FAUX_CURL = `#!/bin/sh
case "$1" in --help) echo "     --retry-connrefused"; exit 0 ;; esac
echo "curl $*" >> "$MONDE/curl.log"
sortie=""; adresse=""
while [ $# -gt 0 ]; do
  case "$1" in -o) sortie="$2"; shift ;; http*) adresse="$1" ;; --connect-timeout|--speed-limit|--speed-time|--retry|--retry-delay|-m|-X|--noproxy) shift ;; esac
  shift
done
case "$adresse" in
  *127.0.0.1*/api/ping) if [ -f "$MONDE/ping.json" ]; then cat "$MONDE/ping.json"; fi; exit 0 ;;
  *127.0.0.1*) echo "$adresse" >> "$MONDE/appels.log"; case "$adresse" in */api/quitter) rm -f "$MONDE/ping.json" ;; esac; exit 0 ;;
esac
n="$(cat "$MONDE/pannes" 2>/dev/null || echo 0)"
if [ "$n" -gt 0 ]; then echo $((n - 1)) > "$MONDE/pannes"; exit 28; fi
case "$adresse" in
  */SHASUMS256.txt) cp "$MONDE/depot/SHASUMS256.txt" "$sortie" ;;
  */node-v*) cp "$MONDE/depot/node.tar.gz" "$sortie" ;;
  *uv-*.tar.gz) cp "$MONDE/depot/uv.tar.gz" "$sortie" ;;
  *uv-*.sha256) cp "$MONDE/depot/uv.sha" "$sortie" ;;
  *) exit 22 ;;
esac
`;
const OUTIL_SANS_EFFET = "import sys\nsys.exit(0)\n";

type Monde = { d: string; faux: string; ordi: string; maison: string; tmp: string; src: string; paquet: string; client: string; clap: string; sys: string; mac: boolean };

/** Un faux ordinateur : `macos` = la version que répond sw_vers ("" = sw_vers ne répond pas) ; `mac: false` = le vrai Linux. */
function monde(o: { macos?: string; mac?: boolean } = {}): Monde {
  const d = jetable("clap-329-mac-");
  const mac = o.mac !== false;
  const m: Monde = { d, mac, faux: path.join(d, "faux"), ordi: path.join(d, "ordi"), maison: path.join(d, "maison"), tmp: path.join(d, "tmp"),
    src: path.join(d, "tmp", "clap-paquet-essai", ".clap"), paquet: path.join(d, "Téléchargements", "Clap"),
    client: path.join(d, "maison", "Clap"), clap: path.join(d, "maison", "Clap", ".clap"), sys: path.join(d, "maison", "Clap", ".clap", "systeme") };
  for (const x of [m.faux, m.ordi, m.maison, m.tmp]) fs.mkdirSync(x, { recursive: true });
  if (mac) {
    ecrire(path.join(m.faux, "uname"), '#!/bin/sh\ncase "$1" in -m) echo arm64 ;; *) echo Darwin ;; esac\n', true);
    ecrire(path.join(d, "macos"), o.macos ?? "14.6.1");
    ecrire(path.join(m.faux, "sw_vers"), '#!/bin/sh\nv="$(cat "$MONDE/macos")"; [ -n "$v" ] || exit 1; echo "$v"\n', true);
    ecrire(path.join(m.faux, "osascript"), '#!/bin/sh\necho question >> "$MONDE/ordre.log"\nfor a; do printf \'%s\\n\' "$a"; done >> "$MONDE/osascript.log"\nif [ -f "$MONDE/osascript-reponse" ]; then cat "$MONDE/osascript-reponse"; fi\n', true);
    ecrire(path.join(m.faux, "open"), '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$MONDE/open.log"\nif [ -f "$MONDE/open-en-panne" ]; then exit 1; fi\n', true);
    ecrire(path.join(m.faux, "xattr"), "#!/bin/sh\nexit 0\n", true);
  }
  ecrire(path.join(m.faux, "curl"), FAUX_CURL, true);
  ecrire(path.join(m.faux, "df"), "#!/bin/sh\necho 'Filesystem 1024-blocks Used Available Capacity Mounted on'\necho '/dev/faux 500000000 1 400000000 1% /'\n", true);
  ecrire(path.join(m.faux, "sleep"), "#!/bin/sh\nexec /bin/sleep 0.05\n", true);
  // jamais le vrai pkill : un vrai Clap peut tourner sur cet ordinateur pendant les essais
  ecrire(path.join(m.faux, "pkill"), '#!/bin/sh\necho "pkill $*" >> "$MONDE/pkill.log"\n', true);
  if (process.env.CLAP_BASH) fs.symlinkSync(process.env.CLAP_BASH, path.join(m.faux, "bash"));
  // ce que l'ordinateur a déjà (mis sur le PATH seulement quand l'essai le demande)
  ecrire(path.join(m.ordi, "node"), FAUX_NODE, true);
  ecrire(path.join(m.ordi, "npm"), FAUX_NPM, true);
  ecrire(path.join(m.ordi, "npx"), "#!/bin/sh\nexit 0\n", true);
  ecrire(path.join(m.ordi, "claude"), '#!/bin/sh\necho "1.0.0 (Claude Code)"\n', true);
  ecrire(path.join(d, "faux-node"), FAUX_NODE, true);
  // ce que l'installation « télécharge »
  const depot = path.join(d, "depot"), n = path.join(depot, "node-src", "node-v22.99.0");
  ecrire(path.join(n, "bin", "node"), FAUX_NODE, true);
  ecrire(path.join(n, "bin", "npm"), FAUX_NPM, true);
  ecrire(path.join(n, "bin", "npx"), "#!/bin/sh\nexit 0\n", true);
  ecrire(path.join(n, "lib", "node_modules", "npm", "bin", "npm-cli.js"), "// npm\n");
  execFileSync("tar", ["-czf", path.join(depot, "node.tar.gz"), "-C", path.join(depot, "node-src"), "node-v22.99.0"]);
  const s = somme(path.join(depot, "node.tar.gz"));
  ecrire(path.join(depot, "SHASUMS256.txt"), ["darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64"].map((p) => `${s}  node-v22.99.0-${p}.tar.gz`).join("\n") + "\n");
  ecrire(path.join(depot, "uv-src", "uv-essai", "uv"), FAUX_UV, true);
  execFileSync("tar", ["-czf", path.join(depot, "uv.tar.gz"), "-C", path.join(depot, "uv-src"), "uv-essai"]);
  ecrire(path.join(depot, "uv.sha"), `${somme(path.join(depot, "uv.tar.gz"))}  uv.tar.gz\n`);
  // le dossier téléchargé, et Clap sorti de « Installer Clap » dans un dossier temporaire
  ecrire(path.join(m.paquet, "Installer Clap.command"), "#!/bin/bash\n", true);
  for (const f of ["Lancer Clap.command", "Lis-moi.txt"]) fs.copyFileSync(path.join(KIT, "lanceurs", "mac", f), path.join(m.paquet, f));
  ecrire(path.join(m.src, "installer.sh"), lire("installer.sh"));
  ecrire(path.join(m.src, "VERSION"), "3.29\n");
  fs.cpSync(path.join(KIT, "lanceurs", "mac"), path.join(m.src, "lanceurs", "mac"), { recursive: true });
  ecrire(path.join(m.src, "lanceurs", "lanceur.sh"), lire("lanceurs/lanceur.sh"));
  ecrire(path.join(m.src, "app", "images", "clap.icns"), "");
  ecrire(path.join(m.src, "outils", "transcription.py"), "import os, sys\np = os.path.join(os.environ['MONDE'], 'code-transcription')\nsys.exit(int(open(p).read()) if os.path.exists(p) else 0)\n");
  for (const f of ["comptes.py", "moteur.py", "mise_a_jour.py", "sons.py", "musique_marche.py", "musiques.py", "ambiances.py"]) ecrire(path.join(m.src, "outils", f), OUTIL_SANS_EFFET);
  ecrire(path.join(m.src, "moteur", "package.json"), "{}\n");
  for (const f of ["sons/pop.wav", "sons/vent.wav", "sons/vagues.wav", "musiques/liste.json"]) ecrire(path.join(m.src, "moteur", "public", f), "");
  ecrire(path.join(m.src, "donnees", "etat-depart.json"), '{"modele": "3.29"}\n');
  return m;
}
// (un environnement réduit à ce que l'essai donne : jamais le PATH ni le dossier personnel de cet ordinateur)
const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
const environnement = (m: Monde, o: { ordi?: boolean; env?: Record<string, string> } = {}): Record<string, string> => ({
  PATH: [m.faux, ...(o.ordi ? [m.ordi] : []), "/usr/bin", "/bin"].join(":"), HOME: m.maison, TMPDIR: m.tmp, MONDE: m.d, VRAI_PYTHON, LANG: "C.UTF-8", PIP_NO_INDEX: "1", ...(o.env || {}),
});
/** Lance le vrai installer.sh. Par défaut comme « Installer Clap » (CLAP_PAQUET), sans ouvrir Clap à la fin. */
function installer(m: Monde, o: { ordi?: boolean; env?: Record<string, string>; args?: string[]; script?: string; sansPaquet?: boolean } = {}) {
  const e = { ...environnement(m, o), ...(o.sansPaquet ? {} : { CLAP_PAQUET: path.join(m.paquet, "Installer Clap.command") }), CLAP_SANS_LANCER: "1", ...(o.env || {}) } as Record<string, string>;
  if (e.CLAP_SANS_LANCER === "") delete e.CLAP_SANS_LANCER;
  const r = spawnSync(BASH, [o.script || path.join(m.src, "installer.sh"), ...(o.args || [])], { env: env(e), input: "\n", encoding: "utf8", timeout: 120000 });
  return { code: r.status, sortie: (r.stdout || "") + (r.stderr || "") };
}
/** Une installation de Clap déjà faite dans le faux dossier personnel (par défaut sans Node ni Claude Code à elle : une 3.28 sur Mac). */
function dejaInstalle(m: Monde, o: { outils?: boolean; port?: number; vraiInstalleur?: boolean } = {}) {
  ecrire(path.join(m.clap, "VERSION"), "3.29\n");
  fs.cpSync(path.join(KIT, "lanceurs", "mac"), path.join(m.clap, "lanceurs", "mac"), { recursive: true });
  const l = lire("lanceurs/lanceur.sh");
  expect(l.split("PORT=4317").length).toBe(2);
  ecrire(path.join(m.clap, "lanceurs", "lanceur.sh"), l.replace("PORT=4317", `PORT=${o.port ?? 4317}`));
  fs.mkdirSync(path.join(m.sys, "python", "bin"), { recursive: true });
  fs.symlinkSync(VRAI_PYTHON, path.join(m.sys, "python", "bin", "python3"));
  ecrire(path.join(m.sys, "uv", "uv"), FAUX_UV, true);   // comme toute installation : sans lui, l'essai passerait par le vrai pip
  ecrire(path.join(m.sys, "pret.json"), '{"version": "3.28"}\n');
  // le fichier env.sh d'une 3.28 (sans les certificats de l'ordinateur)
  ecrire(path.join(m.sys, "env.sh"), 'S="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"\nexport PATH="$S/bin:$S/python/bin:$S/node/bin:$S/claude/bin:$PATH"\nexport HF_HOME="$S/modeles" UV_PYTHON_INSTALL_DIR="$S/pythons" UV_CACHE_DIR="$S/cache" PYTHONUTF8=1 PYTHONIOENCODING=utf-8\n');
  ecrire(path.join(m.clap, "donnees", "comptes", "ma-chaine", "etat.json"), '{"a": "moi"}\n');
  ecrire(path.join(m.clap, "donnees", "etat-depart.json"), '{"modele": "3.28"}\n');
  fs.copyFileSync(path.join(KIT, "lanceurs", "mac", "Lancer Clap.command"), path.join(m.client, "Lancer Clap.command"));
  if (o.vraiInstalleur) ecrire(path.join(m.clap, "installer.sh"), lire("installer.sh"));
  else ecrire(path.join(m.clap, "installer.sh"), `echo "installer $*" >> "$MONDE/installer.log"
if [ "\${1:-}" = --outils ] && [ -f "$MONDE/outils-reussit" ]; then
  S="$(cd "$(dirname "$0")" && pwd)/systeme"; mkdir -p "$S/node/bin" "$S/claude/bin"
  cp "$MONDE/faux-node" "$S/node/bin/node"; printf '#!/bin/sh\\necho claude\\n' > "$S/claude/bin/claude"; chmod +x "$S/claude/bin/claude"
fi
`);
  if (o.outils) {
    ecrire(path.join(m.sys, "node", "bin", "node"), FAUX_NODE, true);
    ecrire(path.join(m.sys, "claude", "bin", "claude"), "#!/bin/sh\necho claude\n", true);
  }
}
function lancer(m: Monde, args: string[], o: { ordi?: boolean; env?: Record<string, string> } = {}) {
  const r = spawnSync(BASH, [path.join(m.clap, "lanceurs", "lanceur.sh"), ...args], { env: env(environnement(m, o)), input: "\n", encoding: "utf8", timeout: 60000 });
  return { code: r.status, sortie: (r.stdout || "") + (r.stderr || "") };
}
const portLibre = () => new Promise<number>((oui) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => oui(p)); }); });
const DUREE = 120000;
// les dossiers jetables de ces essais sont retirés à la fin
const JETABLES: string[] = [];
const jetable = (prefixe: string) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe)); JETABLES.push(d); return d; };
afterAll(() => { pause(400); for (const d of JETABLES) fs.rmSync(d, { recursive: true, force: true }); });

describe("les scripts de Mac restent lisibles par le bash 3.2 des Mac", () => {
  const scripts = ["installer.sh", "lanceurs/lanceur.sh", "lanceurs/mac/Lancer Clap.command"];
  it("ils passent le contrôle de syntaxe", () => {
    for (const f of scripts) execFileSync(BASH, ["-n", path.join(KIT, f)]);
  });
  it("aucune écriture réservée à bash 4 ou plus récent", () => {
    for (const f of scripts) {
      const t = lire(f);
      for (const interdit of [/declare -A/, /\$\{[A-Za-z_]+(,,|\^\^)\}/, /\bmapfile\b/, /\breadarray\b/, /&>>/, /\|&/, /\bcoproc\b/]) expect(t, `${f} ${interdit}`).not.toMatch(interdit);
    }
  });
});

describe("la première installation sur un Mac qui a déjà Node, Claude Code et FFmpeg", () => {
  let m: Monde, r: { code: number | null; sortie: string };
  beforeAll(() => {
    m = monde();
    fs.mkdirSync(path.join(m.maison, "Desktop", "Clap"), { recursive: true });   // le fichier téléchargé, décompressé sur le Bureau
    r = installer(m, { ordi: true });
  }, DUREE);

  it("va au bout", () => {
    expect(r.sortie).toContain("C’est prêt");
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "pret.json"))).toBe(true);
  });
  it("Clap a son Node et son Claude Code à lui : ceux de l'ordinateur ne sont plus réutilisés (l'icône de Clap ne les voit pas)", () => {
    expect(r.sortie).not.toContain("Node de ton ordinateur");
    expect(fs.existsSync(path.join(m.sys, "node", "bin", "node"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "claude", "bin", "claude"))).toBe(true);
    expect(lu(path.join(m.d, "npm.log"))).toMatch(/npm install -g .*--prefix \S+systeme\/claude\.tmp @anthropic-ai\/claude-code/);
    expect(fs.existsSync(path.join(m.sys, "claude.tmp"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "node.tmp"))).toBe(false);
  });
  it("chaque téléchargement a un délai de connexion et un débit minimal : il ne peut plus bloquer sans fin", () => {
    const lignes = lu(path.join(m.d, "curl.log")).split("\n").filter((l) => l.includes(" -o "));
    expect(lignes.length).toBeGreaterThanOrEqual(4);
    for (const l of lignes) expect(l).toContain("--connect-timeout 20 --speed-limit 1000 --speed-time 60 --retry 3");
  });
  it("le Python de Clap est téléchargé par uv, jamais pris sur l'ordinateur", () => {
    expect(lu(path.join(m.d, "uv.log"))).toMatch(/^uv\[only-managed\] venv --quiet --python 3\.12 /m);
  });
  it("la transcription s'installe avec des paquets tout faits seulement (« av » ne se compile plus sur macOS 11 à 13)", () => {
    expect(lu(path.join(m.d, "uv.log"))).toMatch(/pip install --quiet --only-binary :all: --python \S+ faster-whisper numpy pillow truststore/);
    expect(lu(path.join(m.d, "uv.log")).split("\n").filter((l) => l.includes(" pip install ")).length).toBe(1);
  });
  it("npm ne se tait plus : en cas d'échec, la fenêtre dit pourquoi", () => {
    const npm = lu(path.join(m.d, "npm.log"));
    expect(npm).not.toContain("--silent");
    expect(npm.split("\n").filter(Boolean).every((l) => l.includes("--loglevel=error"))).toBe(true);
  });
  it("uv et Node prennent les certificats de l'ordinateur, sans NODE_OPTIONS", () => {
    const env = lu(path.join(m.sys, "env.sh"));
    for (const v of ["UV_SYSTEM_CERTS", "UV_NATIVE_TLS", "NODE_USE_SYSTEM_CA"]) expect(env).toContain(`${v}="\${${v}:-1}"`);
    expect(env).not.toContain("NODE_OPTIONS");
    expect(fs.existsSync(path.join(m.sys, "env.sh.tmp"))).toBe(false);
  });
  it("FFmpeg : toujours celui du moteur vidéo, lancé avec le dossier de ses bibliothèques", () => {
    expect(r.sortie).not.toContain("FFmpeg de ton ordinateur");
    const comp = path.join(m.clap, "moteur", "node_modules", "@remotion", "compositor-darwin-arm64");
    const s = execFileSync("/bin/sh", [path.join(m.sys, "bin", "ffmpeg"), "-version"], { encoding: "utf8", cwd: "/", env: env({ PATH: "/usr/bin:/bin" }) }).trim();
    expect(s).toBe(`vrai ffmpeg -version DYLD=${comp}`);
    const p = execFileSync("/bin/sh", [path.join(m.sys, "bin", "ffprobe"), "a b"], { encoding: "utf8", cwd: "/", env: env({ PATH: "/usr/bin:/bin", DYLD_LIBRARY_PATH: "/deja" }) }).trim();
    expect(p).toBe(`vrai ffprobe a b DYLD=${comp}:/deja`);
  });
  it("un dossier « Clap » sur le Bureau : l'icône se pose à côté de lui, pas dedans", () => {
    const app = path.join(m.maison, "Applications", "Clap.app");
    expect(fs.readlinkSync(path.join(m.maison, "Desktop", "Clap.app"))).toBe(app);
    expect(fs.readdirSync(path.join(m.maison, "Desktop", "Clap"))).toEqual([]);
    expect(lu(path.join(app, "Contents", "Info.plist"))).toContain("<key>LSMinimumSystemVersion</key><string>11.0</string>");
  });
  it("le verrou de l'installation est rendu à la fin", () => {
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  });

  it("l'application Clap dit pourquoi elle ne s'ouvre pas quand le dossier de Clap a été déplacé, et le retrouve s'il a été rouvert", () => {
    const appli = path.join(m.maison, "Applications", "Clap.app", "Contents", "MacOS", "Clap");
    const ailleurs = path.join(m.maison, "Documents", "Mon Clap à moi");
    fs.mkdirSync(path.dirname(ailleurs), { recursive: true });
    fs.renameSync(m.client, ailleurs);
    ecrire(path.join(ailleurs, ".clap", "lanceurs", "lanceur.sh"), 'echo "ouvert $*" > "$MONDE/ouvert.txt"\n');
    const r1 = spawnSync(appli, [], { env: env(environnement(m)), encoding: "utf8" });
    expect(r1.status).toBe(1);
    const dit = lu(path.join(m.d, "osascript.log"));
    expect(dit).toContain(`Je ne trouve plus le dossier de Clap (${m.client})`);
    expect(dit).toContain("double-clique sur « Lancer Clap »");
    expect(fs.existsSync(path.join(m.d, "ouvert.txt"))).toBe(false);
    // « Lancer Clap », dans le dossier déplacé, note le nouvel emplacement (lanceur.sh) : l'application le suit
    ecrire(path.join(m.maison, "Library", "Application Support", "Clap", "emplacement.txt"), ailleurs);
    const r2 = spawnSync(appli, [], { env: env(environnement(m)), encoding: "utf8" });
    expect(r2.status).toBe(0);
    expect(lu(path.join(m.d, "ouvert.txt")).trim()).toBe("ouvert --cache");
  });
});

describe("un Mac trop ancien", () => {
  it("macOS 12 : la première installation s'arrête tout de suite, avec une phrase claire, sans rien télécharger", () => {
    const m = monde({ macos: "12.7.6" });
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Ton Mac est sous macOS 12.7.6.");
    expect(r.sortie).toContain("Clap a besoin de macOS 13 (Ventura) ou plus récent");
    expect(r.sortie).toContain("shortsclap@gmail.com");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
    expect(fs.existsSync(m.client)).toBe(false);
    expect(lu(path.join(m.d, "curl.log"))).toBe("");
  }, DUREE);
  it("macOS 12, Clap déjà installé : jamais bloqué, seulement prévenu ; le modèle d'une nouvelle chaîne suit la version, les données du client ne bougent pas", () => {
    const m = monde({ macos: "12.7.6" });
    dejaInstalle(m);
    const r = installer(m);
    expect(r.sortie).toContain("Ton Mac est sous macOS 12.7.6 : Clap est prévu pour macOS 13 ou plus récent");
    expect(r.code).toBe(0);
    expect(lu(path.join(m.clap, "donnees", "etat-depart.json"))).toBe('{"modele": "3.29"}\n');
    expect(lu(path.join(m.clap, "donnees", "comptes", "ma-chaine", "etat.json"))).toBe('{"a": "moi"}\n');
  }, DUREE);
  it("une version illisible, ou « 10.16 » (un macOS récent qui se présente à l'ancienne) : l'installation continue, comme avant", () => {
    for (const v of ["", "10.16", "pas un numéro"]) {
      const m = monde({ macos: v });
      const r = installer(m);
      expect(r.code, `« ${v} » : ${r.sortie.slice(-400)}`).toBe(0);
    }
    const m = monde({ macos: "11.7.10" });
    expect(installer(m, { env: { CLAP_SANS_CONTROLE_MACOS: "1" } }).code).toBe(0);
  }, DUREE);
});

describe("un téléchargement qui échoue", () => {
  it("après trois essais, le client lit « Vérifie ta connexion à Internet » (avant : l'installation s'arrêtait sans ce message)", () => {
    const m = monde();
    ecrire(path.join(m.d, "pannes"), "99");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("je réessaie (2/3)");
    expect(r.sortie).toContain("je réessaie (3/3)");
    expect(r.sortie).toContain("Ça n’a pas marché à l’étape 2/6 (Node et Python)");
    expect(r.sortie).toContain("Vérifie ta connexion à Internet, puis double-clique de nouveau sur « Installer Clap »");
    expect(lu(path.join(m.d, "curl.log")).split("\n").filter((l) => l.includes("SHASUMS256")).length).toBe(3);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("une coupure courte est réessayée, et l'installation va au bout", () => {
    const m = monde();
    ecrire(path.join(m.d, "pannes"), "1");
    const r = installer(m);
    expect(r.sortie).toContain("je réessaie (2/3)");
    expect(r.code).toBe(0);
  }, DUREE);
  it("une réparation (sans « Installer Clap » à côté) ne dit jamais de double-cliquer sur « Installer Clap »", () => {
    const m = monde();
    ecrire(path.join(m.d, "pannes"), "99");
    const r = installer(m, { sansPaquet: true });
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Vérifie ta connexion à Internet, puis rouvre Clap (ou double-clique sur « Lancer Clap », dans ton dossier Clap)");
    expect(r.sortie).not.toContain("Installer Clap");
    // dans le fichier, « Installer Clap » n'est plus cité que là où l'on a vérifié qu'il existe
    expect(lire("installer.sh").split("double-clique de nouveau sur « Installer Clap »").length).toBe(2);
  }, DUREE);
  it("npm qui échoue : il dit pourquoi dans la fenêtre, et « ✅ Remotion » ne s'écrit plus après un échec (le bash des Mac ne le voyait pas)", () => {
    const m = monde();
    ecrire(path.join(m.d, "npm-en-panne"), "");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("npm error code E404");
    expect(r.sortie).not.toContain("✅ Remotion");
    expect(r.sortie).toContain("Le moteur vidéo ne s'est pas installé entièrement : Clap le refera tout seul.");
    expect(r.sortie).toContain("Ça n’a pas marché à l’étape 5/6 (Claude Code)");
  }, DUREE);
  it("une copie de Clap ratée (disque plein, dossier protégé) arrête l'installation avec une phrase claire, même avec le bash des Mac", () => {
    // une copie qui n'écrit rien : d'abord en le disant (code 1), puis sans rien dire (code 0) ; l'ancienne version reste en place
    for (const code of ["1", "0"]) {
      const m = monde();
      ecrire(path.join(m.clap, "VERSION"), "3.28\n");
      const vraiTar = execFileSync("/bin/sh", ["-c", "command -v tar"], { encoding: "utf8" }).trim();
      ecrire(path.join(m.faux, "tar"), `#!/bin/sh\ncase "$1" in xf) cat >/dev/null; exit ${code} ;; esac\nexec ${vraiTar} "$@"\n`, true);
      const r = installer(m);
      expect(r.code, code).toBe(1);
      expect(r.sortie).toContain("Ça n’a pas marché à l’étape 1/6 (Préparation)");
      expect(r.sortie).toContain("Vérifie qu’il reste de la place sur ton disque");
      expect(r.sortie).not.toContain("Vérifie ta connexion");
      expect(lu(path.join(m.d, "curl.log"))).toBe("");
      // le bash des Mac ne voit pas l'échec de la copie : c'est la vérification sur le disque qui l'arrête
      if (code === "0" || process.env.CLAP_BASH) expect(r.sortie).toContain(`Clap n'a pas pu se copier dans ${m.client}.`);
    }
  }, DUREE);
});

describe("l'installation retombe sur l'ancienne façon quand la nouvelle ne passe pas", () => {
  it("uv ne peut pas télécharger son Python, ou un paquet n'existe pas tout fait : comme avant, et l'installation va au bout", () => {
    const m = monde();
    ecrire(path.join(m.d, "uv-sans-python-gere"), "");
    ecrire(path.join(m.d, "uv-sans-paquet-tout-fait"), "");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    const uv = lu(path.join(m.d, "uv.log")).split("\n").filter(Boolean);
    expect(uv.filter((l) => l.includes(" venv ")).map((l) => l.split(" ")[0])).toEqual(["uv[only-managed]", "uv[]"]);
    const pip = uv.filter((l) => l.includes(" pip install "));
    expect(pip.length).toBe(2);
    expect(pip[0]).toContain("--only-binary :all:");
    expect(pip[1]).not.toContain("--only-binary");
  }, DUREE);
});

describe("la transcription qui ne se prépare pas", () => {
  it("modèle téléchargé mais qui ne démarre pas (code 3) : on ne dit plus de vérifier la connexion", () => {
    const m = monde();
    ecrire(path.join(m.d, "code-transcription"), "3");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Ce n’est pas ta connexion à Internet. Redémarre ton ordinateur");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
  }, DUREE);
  it("téléchargement impossible (code 2) : la connexion, comme avant", () => {
    const m = monde();
    ecrire(path.join(m.d, "code-transcription"), "2");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Vérifie ta connexion à Internet");
  }, DUREE);
});

describe("une installation interrompue", () => {
  it("un Node à moitié sorti (fenêtre fermée en route) n'est plus pris pour un Node complet : il est refait", () => {
    const m = monde();
    dejaInstalle(m);
    ecrire(path.join(m.sys, "node", "bin", "node"), FAUX_NODE, true);   // « node » est là, pas son npm
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(lu(path.join(m.d, "curl.log"))).toContain("/node-v22.99.0-darwin-arm64.tar.gz");
    expect(fs.existsSync(path.join(m.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"))).toBe(true);
  }, DUREE);
  it("un verrou abandonné (fenêtre fermée, ordinateur éteint) est repris", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    ecrire(path.join(m.sys, "installation.verrou", "pid"), "999999999\n");
    const r = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "node", "bin", "node"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("deux installations en même temps : la seconde attend la première ; la réparation en coulisses, elle, la laisse faire", async () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    const verrou = path.join(m.sys, "installation.verrou");
    // une « installation » en cours : un vrai programme dont la commande contient installer.sh, qui rend le verrou en partant
    ecrire(path.join(m.d, "autre", "installer.sh"), '/bin/sleep "$1"\nrm -rf "$2"\n');
    const autre = (secondes: string) => { const p = spawn("bash", [path.join(m.d, "autre", "installer.sh"), secondes, verrou], { stdio: "ignore" }); ecrire(path.join(verrou, "pid"), `${p.pid}\n`); return p; };
    const a = autre("30");
    const r1 = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true });
    expect(r1.code).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "node"))).toBe(false);
    expect(fs.existsSync(verrou)).toBe(true);   // le verrou de l'autre n'est pas touché
    a.kill("SIGKILL");
    fs.rmSync(verrou, { recursive: true });
    autre("1.5");
    const r2 = installer(m);
    expect(r2.sortie).toContain("Une autre installation de Clap est déjà en cours : j'attends qu'elle finisse");
    expect(r2.code, r2.sortie.slice(-600)).toBe(0);
    expect(fs.existsSync(verrou)).toBe(false);
  }, DUREE);
});

describe("« installer.sh --outils » : compléter en coulisses une installation d'avant 3.29", () => {
  it("installe seulement Node et Claude Code, sans rien demander, et laisse son journal dans les données", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    const r = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true, ordi: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "node", "bin", "node"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "claude", "bin", "claude"))).toBe(true);
    expect(lu(path.join(m.d, "uv.log"))).toBe("");   // ni Python, ni transcription, ni moteur vidéo
    expect(lu(path.join(m.sys, "pret.json"))).toBe('{"version": "3.28"}\n');
    expect(lu(path.join(m.sys, "env.sh"))).toContain("NODE_USE_SYSTEM_CA");
    expect(attendre(() => lu(path.join(m.clap, "donnees", "installation-outils.log")).includes("Claude Code"))).toBe(true);
    expect(r.sortie).not.toContain("C’est prêt");
  }, DUREE);
  it("sans Internet : il s'arrête sans rien casser, et dit pourquoi dans son journal", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    ecrire(path.join(m.d, "pannes"), "99");
    const r = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true });
    expect(r.code).toBe(1);
    expect(r.sortie).not.toContain("Installer Clap");
    expect(attendre(() => lu(path.join(m.clap, "donnees", "installation-outils.log")).includes("Vérifie ta connexion"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("un Claude Code déjà là est gardé quand sa réinstallation échoue (comme avant)", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), "#!/bin/sh\nexit 1\n", true);   // là, mais il ne répond pas à « --version »
    ecrire(path.join(m.d, "npm-en-panne"), "");
    const r = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(lu(path.join(m.d, "npm.log"))).toContain("@anthropic-ai/claude-code");
    expect(fs.existsSync(path.join(m.sys, "claude", "bin", "claude"))).toBe(true);
  }, DUREE);
});

describe("la fin de l'installation", () => {
  it("Clap s'ouvre d'abord ; la question sur le dossier téléchargé vient ensuite, passe devant et n'attend pas sans fin", async () => {
    const m = monde();
    const port = await portLibre();
    const l = path.join(m.src, "lanceurs", "lanceur.sh");
    fs.writeFileSync(l, fs.readFileSync(l, "utf8").replace("PORT=4317", `PORT=${port}`));
    ecrire(path.join(m.d, "serveur-demarre"), "");
    ecrire(path.join(m.d, "osascript-reponse"), "button returned:Supprimer, gave up:false\n");
    const r = installer(m, { env: { CLAP_SANS_LANCER: "" } });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(lu(path.join(m.d, "ordre.log")).trim().split("\n")).toEqual(["serveur", "question"]);
    const dit = lu(path.join(m.d, "osascript.log"));
    expect(dit).toContain("giving up after 120");
    expect(dit).toContain("activate");
    expect(dit).toContain("Le dossier téléchargé ne sert plus");
    expect(fs.existsSync(m.paquet)).toBe(false);
    expect(fs.existsSync(path.join(m.clap, "VERSION"))).toBe(true);
    const texte = lire("installer.sh");
    expect(texte.indexOf('lanceur.sh" --cache || true')).toBeGreaterThan(0);
    expect(texte.indexOf('lanceur.sh" --cache || true')).toBeLessThan(texte.indexOf("proposer_suppression || true"));
  }, DUREE);
});

describe("sous Linux, rien ne change", () => {
  it("le Node, le Claude Code et le FFmpeg de l'ordinateur sont réutilisés, sans contrôle de macOS", () => {
    const m = monde({ mac: false });
    ecrire(path.join(m.ordi, "ffmpeg"), "#!/bin/sh\nexit 0\n", true);
    const r = installer(m, { ordi: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("Node de ton ordinateur (v22.99.0)");
    expect(r.sortie).toContain("FFmpeg de ton ordinateur");
    expect(fs.existsSync(path.join(m.sys, "node"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "claude"))).toBe(false);
    expect(lu(path.join(m.d, "curl.log"))).not.toContain("nodejs.org");
  }, DUREE);
});

describe("ouvrir Clap (lanceur.sh) quand son Node ou son Claude Code manque (une installation d'avant 3.29 sur Mac)", () => {
  it("depuis l'icône : un Terminal prend le relais, et « Lancer Clap » est remis s'il avait été supprimé", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    fs.rmSync(path.join(m.client, "Lancer Clap.command"));
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "open.log")).trim()).toBe(`-a Terminal ${path.join(m.client, "Lancer Clap.command")}`);
    expect(fs.statSync(path.join(m.client, "Lancer Clap.command")).mode & 0o111).not.toBe(0);
    expect(lu(path.join(m.d, "node.log"))).toBe("");   // Clap ne démarre pas sans ses outils
  }, DUREE);
  it("depuis l'icône, si le Terminal ne s'ouvre pas : une petite fenêtre le dit (avant : rien ne se passait)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.d, "open-en-panne"), "");
    lancer(m, ["--cache"]);
    expect(lu(path.join(m.d, "osascript.log"))).toContain("je n'ai pas pu ouvrir le Terminal. Ouvre ton dossier Clap et double-clique sur « Lancer Clap »");
  }, DUREE);
  it("dans le Terminal, sans Node ni Claude Code sur l'ordinateur : l'installation les ajoute", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    lancer(m, []);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer \n");
  }, DUREE);
  it("au démarrage de l'ordinateur (--fond) : ils s'installent sans fenêtre ni question, puis Clap démarre", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.d, "outils-reussit"), "");
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer --outils\n");
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes("app/serveur.mjs --chef --sans-fenetre"))).toBe(true);
    expect(lu(path.join(m.d, "node.log"))).toContain(path.join(m.sys, "node", "bin", "node"));
    expect(lu(path.join(m.d, "osascript.log"))).toBe("");
    expect(lu(path.join(m.d, "open.log"))).toBe("");
  }, DUREE);
  it("de bout en bout, avec le vrai installer.sh : une 3.28 qui comptait sur le Node de l'ordinateur démarre enfin avec l'ordinateur", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), vraiInstalleur: true });
    const r = lancer(m, ["--fond"]);   // le PATH du démarrage de l'ordinateur : ni Node ni Claude Code
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "claude", "bin", "claude"))).toBe(true);
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes(`${path.join(m.sys, "node", "bin", "node")} app/serveur.mjs --chef --sans-fenetre`))).toBe(true);
    expect(lu(path.join(m.clap, "donnees", "installation-outils.log"))).toContain("Claude Code");
    expect(lu(path.join(m.sys, "pret.json"))).toBe('{"version": "3.28"}\n');
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("au démarrage de l'ordinateur, si l'installation des outils échoue : Clap ne démarre pas, et ne dit rien", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer --outils\n");
    pause(300);
    expect(lu(path.join(m.d, "node.log"))).toBe("");
    expect(lu(path.join(m.d, "osascript.log"))).toBe("");
  }, DUREE);
  it("si le Node et le Claude Code de l'ordinateur répondent (Terminal, ou Clap relancé par une mise à jour) : Clap démarre tout de suite, comme avant, et ses outils s'installent en coulisses", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    const r = lancer(m, ["--fond"], { ordi: true });
    expect(r.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes(`${path.join(m.ordi, "node")} app/serveur.mjs --chef --sans-fenetre`))).toBe(true);
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === "installer --outils\n")).toBe(true);
    ecrire(path.join(m.d, "serveur-demarre"), "");
    fs.rmSync(path.join(m.d, "installer.log"));
    const r2 = lancer(m, [], { ordi: true });
    expect(r2.sortie).toContain("Clap est ouvert dans sa fenêtre");
    expect(r2.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === "installer --outils\n")).toBe(true);
  }, DUREE);
  it("sous Linux : rien n'est demandé, Clap démarre avec les outils de l'ordinateur, comme avant", async () => {
    const m = monde({ mac: false });
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.d, "serveur-demarre"), "");
    const r = lancer(m, ["--cache"], { ordi: true });
    expect(r.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes(`${path.join(m.ordi, "node")} app/serveur.mjs --chef`))).toBe(true);
    pause(300);
    expect(lu(path.join(m.d, "installer.log"))).toBe("");
  }, DUREE);
});

describe("ouvrir Clap (lanceur.sh) : ce qui empêche Clap de s'ouvrir est dit", () => {
  it("Clap démarre : le Terminal ne l'annonce ouvert qu'une fois qu'il répond ; uv et Node ont les certificats de l'ordinateur, même avec le fichier env.sh d'une 3.28", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.d, "serveur-demarre"), "");
    const r = lancer(m, []);
    expect(r.code).toBe(0);
    expect(r.sortie).toContain("Clap s'ouvre dans sa fenêtre…");
    expect(r.sortie).toContain("Clap est ouvert dans sa fenêtre. Tu peux fermer celle-ci.");
    expect(lu(path.join(m.d, "env-serveur"))).toBe("1|1|1");
    expect(lu(path.join(m.d, "installer.log"))).toBe("");
    // l'emplacement de Clap est noté : l'application Clap le retrouve si son dossier a été déplacé
    expect(lu(path.join(m.maison, "Library", "Application Support", "Clap", "emplacement.txt"))).toBe(m.client);
  }, DUREE);
  it("Clap ne démarre pas, depuis l'icône : une petite fenêtre le dit, avec l'adresse du support (avant : l'icône ne faisait rien)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(1);
    const dit = lu(path.join(m.d, "osascript.log"));
    expect(dit).toContain("Clap n'a pas réussi à démarrer. Redémarre ton ordinateur, puis rouvre Clap.");
    expect(dit).toContain("shortsclap@gmail.com");
    expect(dit).toContain(path.join(m.clap, "donnees", "serveur.log"));
    expect(dit).toContain("giving up after 300");
  }, DUREE);
  it("Clap ne démarre pas, dans le Terminal : la même phrase, écrite (avant : « Clap s'ouvre » quoi qu'il arrive)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    const r = lancer(m, []);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Clap n'a pas réussi à démarrer.");
    expect(r.sortie).not.toContain("Clap est ouvert");
    expect(lu(path.join(m.d, "osascript.log"))).toBe("");
  }, DUREE);
  it("la place de Clap est prise par un autre programme : dit depuis l'icône, jamais au démarrage de l'ordinateur", async () => {
    const m = monde();
    const autre = net.createServer();
    const port = await new Promise<number>((oui) => autre.listen(0, "127.0.0.1", () => oui((autre.address() as net.AddressInfo).port)));
    try {
      dejaInstalle(m, { port, outils: true });
      const lance = (args: string[]) => new Promise<number | null>((oui) => {
        const p = spawn(BASH, [path.join(m.clap, "lanceurs", "lanceur.sh"), ...args], { env: env(environnement(m)), stdio: "ignore" });
        p.on("close", (c) => oui(c));
      });
      expect(await lance(["--fond"])).toBe(0);
      expect(lu(path.join(m.d, "osascript.log"))).toBe("");
      expect(await lance(["--cache"])).toBe(1);
      expect(lu(path.join(m.d, "osascript.log"))).toContain(`occupe sa place sur cet ordinateur (le port ${port}). Redémarre l'ordinateur, puis rouvre Clap.`);
      expect(lu(path.join(m.d, "node.log"))).toBe("");
      expect(lu(path.join(m.d, "pkill.log"))).toBe("");
    } finally { autre.close(); }
  }, DUREE);
  it("Clap tourne déjà : sa fenêtre se rouvre seulement ; une autre version est arrêtée et la bonne démarre", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.d, "ping.json"), '{"clap":true,"lancee":"3.29"}');
    expect(lancer(m, ["--cache"]).code).toBe(0);
    expect(lu(path.join(m.d, "appels.log"))).toMatch(/\/api\/fenetre\n$/);
    expect(lu(path.join(m.d, "node.log"))).toBe("");
    ecrire(path.join(m.d, "ping.json"), '{"clap":true,"lancee":"3.28"}');
    ecrire(path.join(m.d, "serveur-demarre"), "");
    expect(lancer(m, ["--cache"]).code).toBe(0);
    expect(lu(path.join(m.d, "appels.log"))).toMatch(/\/api\/quitter\n$/);
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
    // la question posée à Clap ne passe jamais par un proxy réglé dans le Terminal
    for (const l of lu(path.join(m.d, "curl.log")).split("\n").filter(Boolean)) expect(l).toContain("--noproxy *");
  }, DUREE);
});

describe("les textes que le client lit", () => {
  it("« Lancer Clap », quand Clap est introuvable, ne demande plus de double-cliquer sur un fichier qui n'est pas là", () => {
    const d = jetable("clap-329-mac-lancer-");
    fs.copyFileSync(path.join(KIT, "lanceurs", "mac", "Lancer Clap.command"), path.join(d, "Lancer Clap.command"));
    const r = spawnSync(BASH, [path.join(d, "Lancer Clap.command")], { env: env({ PATH: "/usr/bin:/bin", HOME: path.join(d, "maison") }), input: "\n", encoding: "utf8" });
    expect(r.stdout).toContain("Je ne trouve pas Clap sur cet ordinateur.");
    expect(r.stdout).toContain("Si tu as encore le fichier « Installer Clap », double-clique dessus ; sinon, télécharge Clap de nouveau.");
    expect(r.stdout).not.toContain("d'abord");
  });
  it("le « Lis-moi » dit quel Mac il faut", () => {
    expect(lire("lanceurs/mac/Lis-moi.txt")).toContain("Il te faut un Mac sous macOS 13 (Ventura) ou plus récent.");
  });
  it("ce que le lanceur dit au client ne nomme jamais Claude ; l'installation et le lanceur donnent l'adresse du support", () => {
    for (const f of ["installer.sh", "lanceurs/lanceur.sh"]) expect(lire(f)).toContain("shortsclap@gmail.com");
    const dits = lire("lanceurs/lanceur.sh").split("\n").filter((l) => /^\s*(dire|echo) /.test(l) || / dire "/.test(l)).join("\n");
    expect(dits).not.toMatch(/Claude|Anthropic/);
  });
});

describe("le moteur vidéo (outils/moteur.py)", () => {
  const essai = `
import importlib.util, json, os, pathlib, platform, shutil, subprocess, sys, sysconfig, tempfile
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('moteur_essai', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
r = {}
d = pathlib.Path(tempfile.mkdtemp(prefix='node-', dir=sys.argv[2]))
def node(corps):
    m._CPU_NODE.clear()
    if corps is None: (d / 'node').unlink(missing_ok=True)
    else: (d / 'node').write_text(corps); (d / 'node').chmod(0o755)
m.ENV = {**m.ENV, 'PATH': str(d)}
ici = m.cpu_python()
node('#!/bin/sh\\necho arm64\\n'); r['node_arm64'] = m.plateforme()[1]
node('#!/bin/sh\\necho x64\\n'); r['node_x64'] = m.plateforme()[1]
r['secours'] = []
for corps in ('#!/bin/sh\\nexit 3\\n', '#!/bin/sh\\necho "du texte bizarre"\\n', None):
    node(corps); r['secours'].append(m.plateforme()[1] == ici)
m.WIN = True; vrai_machine, vrai_plateforme = platform.machine, sysconfig.get_platform
platform.machine = lambda: 'ARM64'   # ce que répond Windows sur ARM, même à un Python x64
r['windows'] = {}
for s in ('win-amd64', 'win-arm64', 'win32'):
    sysconfig.get_platform = lambda s=s: s; r['windows'][s] = m.cpu_python()
platform.machine, sysconfig.get_platform, m.WIN = vrai_machine, vrai_plateforme, False
k = pathlib.Path(tempfile.mkdtemp(prefix='kit-', dir=sys.argv[2]))
comp = k / 'moteur' / 'node_modules' / '@remotion' / 'compositor-darwin-arm64'; comp.mkdir(parents=True)
for n in ('ffmpeg', 'ffprobe'):
    (comp / n).write_text('#!/bin/sh\\necho "vrai %s $* DYLD=$DYLD_LIBRARY_PATH"\\n' % n); (comp / n).chmod(0o755)
(k / 'systeme').mkdir(); m.SYS, m.M = k / 'systeme', k / 'moteur'
vrai_which, vrai_systeme = shutil.which, sys.platform
shutil.which = lambda n, **kw: '/usr/local/bin/' + n   # l'ordinateur a son FFmpeg
m.reparer_ffmpeg([]); r['linux_raccourci'] = (k / 'systeme' / 'bin' / 'ffmpeg').exists()
sys.platform = 'darwin'; m.reparer_ffmpeg([]); sys.platform = vrai_systeme; shutil.which = vrai_which
r['mac_raccourci'] = subprocess.run(['/bin/sh', str(k / 'systeme' / 'bin' / 'ffmpeg'), '-version'], capture_output=True, text=True, cwd='/', env={'PATH': '/usr/bin:/bin'}).stdout.strip()
r['attendu'] = 'vrai ffmpeg -version DYLD=' + str(comp)
appels = []
def faux(cmd, **kw):
    cmd = [str(c) for c in cmd]; appels.append(cmd); return (1 if refuse and '--only-binary' in cmd else 0), ''
m.executer = faux
(k / 'systeme' / 'uv').mkdir(); (k / 'systeme' / 'uv' / 'uv').write_text('')
refuse = False; m.reparer_transcription([]); r['uv'] = appels[0][1:5] + ['--only-binary' in appels[0]]; r['uv_appels'] = len([a for a in appels if 'install' in a])
appels.clear(); refuse = True; m.reparer_transcription([]); r['uv_secours'] = ['--only-binary' in a for a in appels if 'install' in a]
appels.clear(); (k / 'systeme' / 'uv' / 'uv').unlink(); m.reparer_transcription([]); r['pip_secours'] = [a[1:4] + ['--only-binary' in a] for a in appels if 'install' in a]
print(json.dumps(r))
`;
  let r: any;
  beforeAll(() => {
    const d = jetable("clap-329-mac-moteur-");
    fs.writeFileSync(path.join(d, "essai.py"), essai);
    r = JSON.parse(execFileSync("python3", [path.join(d, "essai.py"), path.join(KIT, "outils", "moteur.py"), d], { encoding: "utf8" }));
  }, DUREE);

  it("le processeur demandé aux modules du moteur est celui de Node, pas celui de Python (Windows sur ARM, Mac avec un Python Intel)", () => {
    expect(r.node_arm64).toBe("arm64");
    expect(r.node_x64).toBe("x64");
    expect(r.secours).toEqual([true, true, true]);   // Node muet, illisible ou absent : celui de Python, comme avant
  });
  it("sous Windows, sans Node : le processeur pour lequel Python est fait, jamais celui que Windows annonce", () => {
    expect(r.windows).toEqual({ "win-amd64": "x64", "win-arm64": "arm64", win32: "ia32" });
  });
  it("les raccourcis FFmpeg : toujours sur Mac, avec le dossier des bibliothèques ; ailleurs, comme avant", () => {
    expect(r.linux_raccourci).toBe(false);
    expect(r.mac_raccourci).toBe(r.attendu);
  });
  it("la réparation de la transcription demande des paquets tout faits, et retombe sur l'ancienne façon si cela échoue", () => {
    expect(r.uv).toEqual(["pip", "install", "--quiet", "--python", true]);
    expect(r.uv_appels).toBe(1);
    expect(r.uv_secours).toEqual([true, false]);
    expect(r.pip_secours).toEqual([["-m", "pip", "install", true], ["-m", "pip", "install", false]]);
    expect(lire("outils/moteur.py")).toContain("'--only-binary', ':all:'");
  });
});

describe("ouvrir Clap (lanceur.sh) après une mise à jour coupée ou qui ne démarre pas", () => {
  /** un faux outils/mise_a_jour.py : note ce qu'on lui demande, répond le code voulu, et peut « remettre » un Clap qui démarre */
  const fauxMaj = (m: Monde, codes: Record<string, number>, remet = false) => ecrire(path.join(m.clap, "outils", "mise_a_jour.py"), `import os, sys
monde = os.environ['MONDE']
open(os.path.join(monde, 'ordre.log'), 'a').write('maj ' + ' '.join(sys.argv[1:]) + '\\n')
if '--revenir' in sys.argv and ${remet ? "True" : "False"}: open(os.path.join(monde, 'serveur-demarre'), 'w').close()
sys.exit(${JSON.stringify(codes)}.get(sys.argv[1], 0))
`);
  it("sans mise à jour en suspens, rien n'est lancé avant Clap", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    fauxMaj(m, {});
    ecrire(path.join(m.d, "serveur-demarre"), "");
    expect(lancer(m, ["--cache"]).code).toBe(0);
    expect(lu(path.join(m.d, "ordre.log"))).toBe("serveur\n");
  }, DUREE);
  it("une copie coupée en route : la version d'avant est remise AVANT de démarrer, et Clap démarre quoi qu'il réponde", async () => {
    for (const code of [10, 0, 1]) {
      const m = monde();
      dejaInstalle(m, { port: await portLibre(), outils: true });
      fauxMaj(m, { "--secours": code });
      ecrire(path.join(m.clap, "donnees", "maj-secours", "journal.json"), "{}");
      ecrire(path.join(m.d, "serveur-demarre"), "");
      expect(lancer(m, ["--cache"]).code, String(code)).toBe(0);
      expect(lu(path.join(m.d, "ordre.log")), String(code)).toBe("maj --secours\nserveur\n");
      expect(lu(path.join(m.clap, "donnees", "comptes", "ma-chaine", "etat.json"))).toBe('{"a": "moi"}\n');
    }
  }, DUREE);
  it("la nouvelle version s'arrête dès son premier démarrage : retour immédiat à la version d'avant, et Clap redémarre une seule fois", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    fauxMaj(m, { "--revenir": 10 }, true);
    for (const f of ["journal.json", "fini"]) ecrire(path.join(m.clap, "donnees", "maj-secours", f), "{}");
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "ordre.log"))).toBe("maj --secours\nserveur\nmaj --revenir\nserveur\n");
    expect(lu(path.join(m.d, "osascript.log"))).not.toContain("n'a pas réussi à démarrer");
  }, DUREE);
  it("si le retour n'a rien remis (ou sans mise à jour finie), Clap ne redémarre pas en boucle : l'échec est dit, une fois", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    fauxMaj(m, { "--revenir": 0 });
    for (const f of ["journal.json", "fini"]) ecrire(path.join(m.clap, "donnees", "maj-secours", f), "{}");
    expect(lancer(m, ["--cache"]).code).toBe(1);
    expect(lu(path.join(m.d, "ordre.log"))).toBe("maj --secours\nserveur\nmaj --revenir\nquestion\n");   // « question » = la petite fenêtre qui le dit
    expect(lu(path.join(m.d, "osascript.log"))).toContain("Clap n'a pas réussi à démarrer.");
    // une panne sans mise à jour en suspens ne touche à rien
    const n = monde();
    dejaInstalle(n, { port: await portLibre(), outils: true });
    fauxMaj(n, { "--revenir": 10 }, true);
    expect(lancer(n, ["--cache"]).code).toBe(1);
    expect(lu(path.join(n.d, "ordre.log"))).toBe("serveur\nquestion\n");
  }, DUREE);
});
