// Clap 3.29 (fabrique-videos/kit) : l'installation et l'ouverture de Clap sur Mac. Des clients n'arrivaient pas à installer
// ou à ouvrir Clap : Node et Claude Code pris sur l'ordinateur (l'icône de Clap ne les voit pas), un paquet à compiler sur
// les Mac sous macOS 11 à 13, des téléchargements qui bloquaient sans fin ou s'arrêtaient sans un mot, une icône qui ne
// faisait rien quand quelque chose manquait, « relance Installer Clap » alors que ce fichier n'existe plus.
// Ces essais font tourner les vrais installer.sh et lanceur.sh dans un faux ordinateur : un dossier personnel jetable, et de
// fausses commandes (uname, sw_vers, curl, osascript, open, df, sleep, pkill) devant les vraies. Rien n'est téléchargé, rien
// n'est installé sur cet ordinateur. Aucun de ces essais ne remplace un essai sur un vrai Mac.
// Pour les rejouer avec le bash 3.2 des Mac : CLAP_BASH=/chemin/vers/bash-3.2 npx vitest run tests/clap-329-installation-mac.test.ts
// Avec CLAP_BASH, TOUS ces essais tournent avec ce bash-là (le script lancé, et le « bash » que les scripts appellent). Sans
// lui, ils tournent avec le bash de cet ordinateur (bash 5 le plus souvent) : le fichier le dit en clair à la fin (« sauté »),
// et les essais de « avec le bash 3.2 des Mac » ne comptent alors pas comme une preuve pour le Mac.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const BASH = process.env.CLAP_BASH || "bash";
const VERSION_BASH = execFileSync(BASH, ["-c", "echo $BASH_VERSION"], { encoding: "utf8" }).trim();
const BASH_DES_MAC = VERSION_BASH.startsWith("3.2.");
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
  -p) case "$2" in process.arch) cat "$(dirname "$0")/../processeur" 2>/dev/null || echo arm64 ;; *) echo 22 ;; esac ;;
  install.cjs) echo "node install.cjs" >> "$MONDE/npm.log"; if [ -f natif ]; then cp natif ../../../../bin/claude; chmod +x ../../../../bin/claude; fi ;;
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
  p="$prefixe/lib/node_modules/@anthropic-ai/claude-code"; mkdir -p "$prefixe/bin" "$p"
  printf '#!/bin/sh\\necho "9.9.9 (Claude Code)"\\n' > "$p/natif"
  # le fichier d'attente du vrai paquet : il ne fait rien, et répond 126
  printf '#!/bin/sh\\necho "Error: claude native binary not installed." >&2\\nexit 126\\n' > "$prefixe/bin/claude"; chmod +x "$prefixe/bin/claude"
  n="$(cat "$MONDE/npm-attente" 2>/dev/null || echo 0)"
  if [ "$n" -gt 0 ]; then echo $((n - 1)) > "$MONDE/npm-attente"; rm -f "$p/natif"   # sa partie principale n'est pas arrivée
  elif [ -f "$MONDE/npm-sans-scripts" ]; then :                                     # npm n'a pas lancé son script d'installation
  else cp "$p/natif" "$prefixe/bin/claude"; fi
  : > "$p/install.cjs"
else
  c=node_modules/@remotion/compositor-darwin-arm64; mkdir -p "$c"
  for n in ffmpeg ffprobe; do printf '#!/bin/sh\\necho "vrai %s $* DYLD=$DYLD_LIBRARY_PATH"\\n' "$n" > "$c/$n"; chmod +x "$c/$n"; done
fi
`;
const FAUX_UV = `#!/bin/sh
echo "uv[\${UV_PYTHON_PREFERENCE:-}] $*" >> "$MONDE/uv.log"
case "$1" in
  --version) echo "uv 0.0.0 ($(cat "$(dirname "$0")/cible" 2>/dev/null || echo aarch64-apple-darwin))" ;;
  venv)
    if [ -f "$MONDE/uv-sans-python-gere" ] && [ "\${UV_PYTHON_PREFERENCE:-}" = only-managed ]; then echo "error: No interpreter found" >&2; exit 2; fi
    for a; do d="$a"; done; mkdir -p "$d/bin"; ln -sf "$VRAI_PYTHON" "$d/bin/python3"
    # comme le vrai uv : le dossier du Python dit pour quel processeur il est fait
    demande=""; avant=""; for a; do if [ "$avant" = --python ]; then demande="$a"; fi; avant="$a"; done
    case "$demande" in cpython-*) ;; *) demande="cpython-3.12-macos-aarch64-none" ;; esac
    printf 'home = %s/pythons/%s/bin\\nimplementation = CPython\\n' "$(dirname "$d")" "$demande" > "$d/pyvenv.cfg" ;;
  pip) if [ -f "$MONDE/uv-sans-paquet-tout-fait" ]; then case "$*" in *--only-binary*) echo "error: no wheel" >&2; exit 1 ;; esac; fi ;;
esac
`;
const FAUX_CURL = `#!/bin/sh
case "$1" in --help) echo "     --retry-connrefused"; exit 0 ;; esac
echo "curl $*" >> "$MONDE/curl.log"
sortie=""; adresse=""; reprise=""
while [ $# -gt 0 ]; do
  case "$1" in -o) sortie="$2"; shift ;; -C) reprise=1; shift ;; http*) adresse="$1" ;; --connect-timeout|--speed-limit|--speed-time|--retry|--retry-delay|-m|-X|--noproxy) shift ;; esac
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
  */node-v*)
    if [ -f "$MONDE/coupure" ]; then
      # la connexion coupe à la moitié du fichier ; l'essai suivant ne reçoit la suite que s'il la demande (« -C - ») et s'il a gardé le début
      total=$(wc -c < "$MONDE/depot/node.tar.gz"); moitie=$((total / 2)); la=0; [ -f "$sortie" ] && la=$(wc -c < "$sortie")
      echo "node la=$((la)) reprise=$reprise" >> "$MONDE/reprise.log"
      if [ "$la" -ne "$moitie" ] || [ -z "$reprise" ]; then head -c "$moitie" "$MONDE/depot/node.tar.gz" > "$sortie"; exit 18; fi
      if [ -f "$MONDE/reprise-abimee" ]; then head -c $((total - moitie)) /dev/zero >> "$sortie"; else tail -c +$((moitie + 1)) "$MONDE/depot/node.tar.gz" >> "$sortie"; fi
    else cp "$MONDE/depot/node.tar.gz" "$sortie"; fi ;;
  *uv-*.tar.gz) cp "$MONDE/depot/uv.tar.gz" "$sortie" ;;
  *uv-*.sha256) cp "$MONDE/depot/uv.sha" "$sortie" ;;
  *) exit 22 ;;
esac
`;
const FAUX_WGET = `#!/bin/sh
echo "wget $*" >> "$MONDE/wget.log"
sortie=""; adresse=""
while [ $# -gt 0 ]; do case "$1" in -O) sortie="$2"; shift ;; http*) adresse="$1" ;; esac; shift; done
case "$adresse" in
  */SHASUMS256.txt) cp "$MONDE/depot/SHASUMS256.txt" "$sortie" ;;
  */node-v*) cp "$MONDE/depot/node.tar.gz" "$sortie" ;;
  *uv-*.tar.gz) cp "$MONDE/depot/uv.tar.gz" "$sortie" ;;
  *uv-*.sha256) cp "$MONDE/depot/uv.sha" "$sortie" ;;
  *) exit 8 ;;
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
    // « uname -m » : ce que répond le Terminal (« x86_64 » quand il est réglé sur Rosetta) ; « sysctl » : ce que dit l'ordinateur lui-même
    ecrire(path.join(m.faux, "uname"), '#!/bin/sh\ncase "$1" in -m) cat "$MONDE/uname-m" 2>/dev/null || echo arm64 ;; *) echo Darwin ;; esac\n', true);
    ecrire(path.join(m.faux, "sysctl"), '#!/bin/sh\nif [ "$2" = hw.optional.arm64 ] && [ -f "$MONDE/puce-apple" ]; then echo 1; exit 0; fi\necho "sysctl: unknown oid" >&2; exit 1\n', true);
    ecrire(path.join(d, "macos"), o.macos ?? "14.6.1");
    ecrire(path.join(m.faux, "sw_vers"), '#!/bin/sh\nv="$(cat "$MONDE/macos")"; [ -n "$v" ] || exit 1; echo "$v"\n', true);
    ecrire(path.join(m.faux, "osascript"), '#!/bin/sh\necho question >> "$MONDE/ordre.log"\nfor a; do printf \'%s\\n\' "$a"; done >> "$MONDE/osascript.log"\nif [ -f "$MONDE/osascript-reponse" ]; then cat "$MONDE/osascript-reponse"; fi\n', true);
    ecrire(path.join(m.faux, "open"), '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$MONDE/open.log"\nif [ -f "$MONDE/open-en-panne" ]; then exit 1; fi\n', true);
    ecrire(path.join(m.faux, "xattr"), "#!/bin/sh\nexit 0\n", true);
  }
  ecrire(path.join(m.faux, "curl"), FAUX_CURL, true);
  // la place libre : 400 Go, ou ce que dit le fichier « place-libre » (en Ko)
  ecrire(path.join(m.faux, "df"), "#!/bin/sh\necho 'Filesystem 1024-blocks Used Available Capacity Mounted on'\necho \"/dev/faux 500000000 1 $(cat \"$MONDE/place-libre\" 2>/dev/null || echo 400000000) 1% /\"\n", true);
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
/** Tout ce que l'ordinateur a dans /usr/bin et /bin, sauf curl et wget (certains Linux n'ont pas curl) : des liens, dans un dossier à part. */
let SANS_CURL = "";
function sansCurl() {
  if (SANS_CURL) return SANS_CURL;
  SANS_CURL = jetable("clap-329-mac-liens-");
  for (const d of ["/usr/bin", "/bin"]) for (const n of fs.readdirSync(d)) {
    if (n === "curl" || n === "wget") continue;
    try { fs.symlinkSync(path.join(d, n), path.join(SANS_CURL, n)); } catch { /* déjà là */ }
  }
  return SANS_CURL;
}
type Options = { ordi?: boolean; env?: Record<string, string>; sansCurl?: boolean };
const environnement = (m: Monde, o: Options = {}): Record<string, string> => ({
  PATH: [m.faux, ...(o.ordi ? [m.ordi] : []), ...(o.sansCurl ? [sansCurl()] : ["/usr/bin", "/bin"])].join(":"), HOME: m.maison, TMPDIR: m.tmp, MONDE: m.d, VRAI_PYTHON, LANG: "C.UTF-8", PIP_NO_INDEX: "1", ...(o.env || {}),
});
/** Lance le vrai installer.sh. Par défaut comme « Installer Clap » (CLAP_PAQUET), sans ouvrir Clap à la fin. */
function installer(m: Monde, o: Options & { args?: string[]; script?: string; sansPaquet?: boolean } = {}) {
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
  // (sans port donné : le port 1, où rien n'écoute ; jamais le 4317 d'un vrai Clap ouvert sur cet ordinateur)
  ecrire(path.join(m.clap, "lanceurs", "lanceur.sh"), l.replace("PORT=4317", `PORT=${o.port ?? 1}`));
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
# « outils-reussit » : dès le premier essai, ou à partir de l'essai dont il porte le numéro
n="$(cat "$MONDE/outils-reussit" 2>/dev/null || true)"
if [ "\${1:-}" = --outils ] && [ -f "$MONDE/outils-reussit" ] && [ "$(grep -c . "$MONDE/installer.log")" -ge "\${n:-1}" ]; then
  S="$(cd "$(dirname "$0")" && pwd)/systeme"; mkdir -p "$S/node/bin" "$S/claude/bin"
  cp "$MONDE/faux-node" "$S/node/bin/node"; printf '#!/bin/sh\\necho claude\\n' > "$S/claude/bin/claude"; chmod +x "$S/claude/bin/claude"
fi
`);
  if (o.outils) {
    ecrire(path.join(m.sys, "node", "bin", "node"), FAUX_NODE, true);
    ecrire(path.join(m.sys, "claude", "bin", "claude"), "#!/bin/sh\necho claude\n", true);
  }
}
function lancer(m: Monde, args: string[], o: Options = {}) {
  const r = spawnSync(BASH, [path.join(m.clap, "lanceurs", "lanceur.sh"), ...args], { env: env(environnement(m, o)), input: "\n", encoding: "utf8", timeout: 60000 });
  return { code: r.status, sortie: (r.stdout || "") + (r.stderr || "") };
}
const patienter = async (quoi: () => boolean, ms = 30000) => { for (let t = 0; t < ms && !quoi(); t += 50) await new Promise((oui) => setTimeout(oui, 50)); return quoi(); };
/** le moment où un programme a démarré, écrit comme le fait installer.sh dans son verrou (« ne ») */
const naissance = (pid: number) => fs.existsSync(`/proc/${pid}/stat`)
  ? "l" + fs.readFileSync(`/proc/${pid}/stat`, "utf8").split(")").pop()!.trim().split(/\s+/)[19]
  : "p" + execFileSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8", env: env({ PATH: "/usr/bin:/bin", LC_ALL: "C", LANG: "C", TZ: "UTC" }) }).trim().split(/\s+/).join(" ");
const portLibre = () => new Promise<number>((oui) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => oui(p)); }); });
const DUREE = 120000;
// les dossiers jetables de ces essais sont retirés à la fin
const JETABLES: string[] = [];
const jetable = (prefixe: string) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe)); JETABLES.push(d); return d; };
// le ménage des faux Mac (des copies entières de Clap) peut dépasser les 10 s par défaut sur une machine chargée : il ne vérifie rien
afterAll(() => { pause(400); for (const d of JETABLES) fs.rmSync(d, { recursive: true, force: true }); }, 120000);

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
    // 3.29 : numpy avant 2.4 (à partir de 2.4, numpy tout fait ne démarre plus sur un processeur ancien)
    expect(lu(path.join(m.d, "uv.log"))).toMatch(/pip install --quiet --only-binary :all: --python \S+ faster-whisper numpy<2\.4 pillow truststore/);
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
      // c'est la vérification sur le disque qui l'arrête, avec le même résultat quel que soit le bash
      expect(r.sortie).toContain(`Clap n'a pas pu se copier dans ${m.client}.`);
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
    for (const l of pip) expect(l).toContain("faster-whisper numpy<2.4 pillow truststore");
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
    // 3.29 : gardé, mais plus jamais annoncé « ✅ » alors qu'il ne répond pas ; et c'est noté pour le lanceur
    expect(r.sortie).not.toContain("✅ Claude Code");
    expect(r.sortie).toContain("n'a pas pu être réparé cette fois-ci : je réessaierai à la prochaine ouverture de Clap");
    expect(fs.existsSync(path.join(m.sys, "outil-a-reparer"))).toBe(true);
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
  it("au démarrage de l'ordinateur, si l'installation des outils échoue : six essais espacés (le Wi-Fi n'est pas toujours là tout de suite), puis Clap ne démarre pas, et ne dit rien", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.faux, "sleep"), '#!/bin/sh\necho "sleep $1" >> "$MONDE/sleep.log"\nexec /bin/sleep 0.05\n', true);
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    // (avant : un seul essai, quelques secondes après l'ouverture de la session, et rien d'autre de la journée)
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer --outils\n".repeat(6));
    expect(lu(path.join(m.d, "sleep.log")).trim().split("\n")).toEqual(["sleep 20", "sleep 40", "sleep 60", "sleep 120", "sleep 300"]);
    pause(300);
    expect(lu(path.join(m.d, "node.log"))).toBe("");
    expect(lu(path.join(m.d, "osascript.log"))).toBe("");
  }, DUREE);
  it("3e relecture : après un retour à la version d'avant, l'ancien installeur (sans « --outils ») et l'ancien lanceur (sans « --completer ») ne sont jamais lancés", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.faux, "sleep"), '#!/bin/sh\necho "sleep $1" >> "$MONDE/sleep.log"\nexec /bin/sleep 0.05\n', true);
    // l'installeur de la 3.28 : il ne connaît pas l'option, et faisait une installation complète
    ecrire(path.join(m.clap, "installer.sh"), 'echo "installer $*" >> "$MONDE/installer.log"\n');
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "installer.log"))).toBe("");
    expect(lu(path.join(m.d, "sleep.log"))).toBe("");   // il renonce tout de suite, sans attendre dix minutes
    const l = lire("lanceurs/lanceur.sh");
    expect(l).toContain(`grep -q -- '--outils' "$CLAP/installer.sh" 2>/dev/null || return 1`);
    expect(l).toContain(`if [ "$COMPLETER" = 1 ] && grep -q -- '--completer' "$ICI/lanceur.sh" 2>/dev/null; then`);
    // le vrai installeur et le vrai lanceur portent bien ces deux mots : la garde ne bloque jamais la version courante
    expect(lire("installer.sh")).toContain("--outils) OUTILS=1");
    expect(l).toContain("--completer) SEULEMENT_COMPLETER=1");
  }, DUREE);
  it("si le Node et le Claude Code de l'ordinateur répondent (Terminal, ou Clap relancé par une mise à jour) : Clap démarre tout de suite, comme avant, et ses outils s'installent en coulisses", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    const r = lancer(m, ["--fond"], { ordi: true });
    expect(r.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes(`${path.join(m.ordi, "node")} app/serveur.mjs --chef --sans-fenetre`))).toBe(true);
    // 3.29 : en coulisses aussi, six essais espacés tant que les outils ne sont pas là (ici, la fausse installation n'installe rien)
    const six = "installer --outils\n".repeat(6);
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === six)).toBe(true);
    ecrire(path.join(m.d, "serveur-demarre"), "");
    fs.rmSync(path.join(m.d, "installer.log"));
    const r2 = lancer(m, [], { ordi: true });
    expect(r2.sortie).toContain("Clap est ouvert dans sa fenêtre");
    expect(r2.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === six)).toBe(true);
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
  it("le « Lis-moi » dit quoi faire quand un logiciel de décompression a retiré à « Installer Clap » le droit de se lancer, et donne une durée honnête", () => {
    const t = lire("lanceurs/mac/Lis-moi.txt").replace(/\s+/g, " ");
    expect(t).toContain("Si ton Mac dit que tu n'as pas les autorisations pour ouvrir « Installer Clap »");
    expect(t).toContain("ouvre de nouveau le fichier téléchargé (celui qui finit par « .zip ») par un double-clic dans le Finder, sans autre logiciel");
    expect(t).toContain("tape « bash » suivi d'une espace, fais glisser « Installer Clap » dans la fenêtre du Terminal, puis appuie sur Entrée");
    expect(t).toContain("5 à 15 minutes avec une bonne connexion à Internet, une heure ou plus si elle est lente");
    expect(t).not.toMatch(/chmod|\bzip\b(?! »)/);   // aucune commande à recopier, aucun mot de métier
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

// ————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
// Seconde relecture (3.29) : ce qui bloquait ou abîmait encore l'installation et l'ouverture sur Mac et sous Linux.
// ————————————————————————————————————————————————————————————————————————————————————————————————————————————————————

/** « Installer Clap » lancé sans attendre sa fin (sa fenêtre reste ouverte) : sa sortie, et de quoi lui répondre « Entrée » */
function fenetre(m: Monde, o: Options = {}) {
  const e = { ...environnement(m, o), CLAP_PAQUET: path.join(m.paquet, "Installer Clap.command"), CLAP_SANS_LANCER: "1" };
  const p = spawn(BASH, [path.join(m.src, "installer.sh")], { env: env(e), stdio: ["pipe", "pipe", "pipe"] });
  const f = { p, sortie: "", fini: new Promise<number | null>((oui) => p.on("close", (c) => oui(c))) };
  p.stdout.on("data", (b) => { f.sortie += b; }); p.stderr.on("data", (b) => { f.sortie += b; });
  return f;
}
/** une fausse commande tar : elle copie pour de vrai, puis `apres` (du shell, lancé dans le dossier de Clap) abîme la copie ; elle répond `code` */
function fauxTar(m: Monde, apres: string, code: number) {
  const vraiTar = execFileSync("/bin/sh", ["-c", "command -v tar"], { encoding: "utf8" }).trim();
  ecrire(path.join(m.faux, "tar"), `#!/bin/sh\ncase "$1" in xf) ${vraiTar} xf -; ${apres}\n exit ${code} ;; esac\nexec ${vraiTar} "$@"\n`, true);
}
const pasPret = (m: Monde, r: { code: number | null; sortie: string }) => {
  expect(r.code).toBe(1);
  expect(r.sortie).not.toContain("C’est prêt");
  expect(fs.existsSync(path.join(m.sys, "pret.json"))).toBe(false);
};

describe("le bash de ces essais", () => {
  it("dit lequel c'est", () => {
    // eslint-disable-next-line no-console
    console.info(`[clap-329-installation-mac] bash des essais : ${VERSION_BASH}${BASH_DES_MAC ? " (celui des Mac)" : " — PAS le bash 3.2 des Mac : relancer avec CLAP_BASH=/chemin/vers/bash-3.2 pour la preuve côté Mac"}`);
    expect(VERSION_BASH).toMatch(/^\d+\.\d+/);
  });
  // SAUTÉ sans CLAP_BASH (ou si CLAP_BASH n'est pas un bash 3.2) : tout le fichier tourne alors avec le bash de cet ordinateur
  it.skipIf(!BASH_DES_MAC)("avec CLAP_BASH : c'est bien le bash 3.2 des Mac, celui qui ne s'arrête pas quand une copie échoue ; et les scripts appellent le même", () => {
    // le défaut de bash 3.2 qui laissait passer une copie ratée : après l'échec d'un tuyau entre parenthèses, il continue
    const r = spawnSync(BASH, ["-c", 'set -euo pipefail; trap "echo PIEGE; exit 1" ERR; (exit 3) | (cat); echo SUITE'], { encoding: "utf8" });
    expect(r.stdout.trim()).toBe("SUITE");
    const m = monde();
    expect(fs.realpathSync(path.join(m.faux, "bash"))).toBe(fs.realpathSync(process.env.CLAP_BASH!));
    const interne = spawnSync(BASH, ["-c", "bash -c 'echo $BASH_VERSION'"], { env: env(environnement(m)), encoding: "utf8" });
    expect(interne.stdout.trim()).toBe(VERSION_BASH);
  });
});

describe("A1 · une installation qui échoue rend le verrou avant d'attendre « Appuie sur Entrée »", () => {
  it("la fenêtre en échec est encore ouverte : la nouvelle tentative, celle que le message demande, démarre tout de suite", async () => {
    const m = monde();
    ecrire(path.join(m.d, "pannes"), "99");
    const f = fenetre(m);
    try {
      expect(await patienter(() => f.sortie.includes("écris-nous à shortsclap@gmail.com"))).toBe(true);
      await patienter(() => false, 300);
      expect(f.p.exitCode).toBe(null);   // elle attend « Entrée »
      expect(f.sortie).toContain("Vérifie ta connexion à Internet, puis double-clique de nouveau sur « Installer Clap »");
      expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
      fs.rmSync(path.join(m.d, "pannes"));
      const r = installer(m);
      expect(r.sortie).not.toContain("j'attends qu'elle finisse");
      expect(r.code, r.sortie.slice(-600)).toBe(0);
      expect(f.p.exitCode).toBe(null);   // la première fenêtre n'a toujours pas été fermée
    } finally { f.p.stdin.write("\n"); }
    expect(await f.fini).toBe(1);
  }, DUREE);
});

describe("A2 · le processeur du Mac est demandé à l'ordinateur, et l'outil installé par npm doit vraiment répondre", () => {
  it("Mac à puce Apple dont le Terminal tourne sous Rosetta (« uname -m » répond x86_64) : les outils pour puce Apple", () => {
    const m = monde();
    ecrire(path.join(m.d, "uname-m"), "x86_64\n"); ecrire(path.join(m.d, "puce-apple"), "");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    const curl = lu(path.join(m.d, "curl.log"));
    expect(curl).toContain("/node-v22.99.0-darwin-arm64.tar.gz");
    expect(curl).toContain("/uv-aarch64-apple-darwin.tar.gz");
    expect(curl).not.toMatch(/darwin-x64|x86_64-apple-darwin/);
  }, DUREE);
  it("Mac Intel : les outils Intel, comme avant", () => {
    const m = monde();
    ecrire(path.join(m.d, "uname-m"), "x86_64\n");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    const curl = lu(path.join(m.d, "curl.log"));
    expect(curl).toContain("/node-v22.99.0-darwin-x64.tar.gz");
    expect(curl).toContain("/uv-x86_64-apple-darwin.tar.gz");
  }, DUREE);
  it("npm « réussit » mais ne laisse que le fichier d'attente (il ne fait rien, code 126) : jamais « C'est prêt » ; un second essai, puis une phrase vraie", () => {
    const m = monde();
    ecrire(path.join(m.d, "npm-attente"), "99");
    const r = installer(m);
    pasPret(m, r);
    expect(r.sortie).not.toContain("✅ Claude Code");
    expect(r.sortie).toContain("je réessaie (2/2)");
    expect(r.sortie).toContain("Ça n’a pas marché à l’étape 5/6 (Claude Code)");
    expect(r.sortie).toContain("L'outil qui fait travailler Clap avec ton compte Claude s'est téléchargé, mais il ne démarre pas sur cet ordinateur.");
    // ce que l'outil a répondu (en anglais) est pour le support : dans le journal, jamais dans la fenêtre du client
    expect(r.sortie).not.toContain("native binary");
    expect(attendre(() => lu(path.join(m.maison, "Library", "Logs", "Clap", "installation.log")).includes("(pour le support : Error: claude native binary not installed.)"))).toBe(true);
    expect(r.sortie).toContain("Ce n’est pas ta connexion à Internet.");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
    expect(r.sortie).toMatch(/Écris-nous à shortsclap@gmail\.com avec une capture de cette fenêtre et le fichier \S+installation\.log/);
    const npm = lu(path.join(m.d, "npm.log")).split("\n").filter((l) => l.includes("@anthropic-ai/claude-code"));
    expect(npm.length).toBe(2);
    expect(fs.existsSync(path.join(m.sys, "claude"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "claude.tmp"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("la partie principale de l'outil n'arrive pas au premier essai : le second la reçoit, et l'installation va au bout", () => {
    const m = monde();
    ecrire(path.join(m.d, "npm-attente"), "1");
    const r = installer(m);
    expect(r.sortie).toContain("je réessaie (2/2)");
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(spawnSync(path.join(m.sys, "claude", "bin", "claude"), ["--version"], { encoding: "utf8" }).stdout).toContain("9.9.9");
  }, DUREE);
  it("npm n'a pas lancé le script d'installation de l'outil (npm 12, ou « ignore-scripts » réglé sur l'ordinateur) : l'installation le lance elle-même", () => {
    const m = monde();
    ecrire(path.join(m.d, "npm-sans-scripts"), "");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    const npm = lu(path.join(m.d, "npm.log")).split("\n");
    expect(npm.filter((l) => l.includes("@anthropic-ai/claude-code")).length).toBe(1);
    expect(npm).toContain("node install.cjs");
    expect(spawnSync(path.join(m.sys, "claude", "bin", "claude"), ["--version"], { encoding: "utf8" }).status).toBe(0);
    // et un réglage de npm sur l'ordinateur ne peut pas écarter sa partie principale
    expect(npm.find((l) => l.includes("@anthropic-ai/claude-code"))).toContain("--include=optional --ignore-scripts=false");
  }, DUREE);
  it("une installation faite un jour sous Rosetta (Node, Python et outil Intel sur un Mac à puce Apple) : tout est remplacé, les données ne bougent pas", () => {
    const m = monde();
    dejaInstalle(m, { outils: true });
    ecrire(path.join(m.d, "puce-apple"), "");
    ecrire(path.join(m.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"), "// npm\n");
    ecrire(path.join(m.sys, "node", "processeur"), "x64\n");
    ecrire(path.join(m.sys, "uv", "cible"), "x86_64-apple-darwin\n");
    ecrire(path.join(m.sys, "python", "pyvenv.cfg"), `home = ${m.sys}/pythons/cpython-3.12-macos-x86_64-none/bin\n`);
    ecrire(path.join(m.sys, "pythons", "cpython-3.12.13-macos-x86_64-none", "bin", "python3.12"), "");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("Ton Mac a une puce Apple, mais les outils de Clap étaient ceux des Mac Intel : je les remplace (une seule fois).");
    const curl = lu(path.join(m.d, "curl.log"));
    expect(curl).toContain("/node-v22.99.0-darwin-arm64.tar.gz");
    expect(curl).toContain("/uv-aarch64-apple-darwin.tar.gz");
    expect(fs.existsSync(path.join(m.sys, "node", "processeur"))).toBe(false);   // le Node téléchargé a remplacé l'ancien
    expect(lu(path.join(m.d, "npm.log"))).toContain("@anthropic-ai/claude-code");
    expect(lu(path.join(m.d, "uv.log"))).toMatch(/^uv\[only-managed\] venv --quiet --python cpython-3\.12-macos-aarch64-none /m);
    expect(lu(path.join(m.sys, "python", "pyvenv.cfg"))).toContain("macos-aarch64");
    expect(fs.existsSync(path.join(m.sys, "python.ancien"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "pythons", "cpython-3.12.13-macos-x86_64-none"))).toBe(false);
    expect(lu(path.join(m.clap, "donnees", "comptes", "ma-chaine", "etat.json"))).toBe('{"a": "moi"}\n');
    // la même installation sur un Mac Intel : rien n'est remplacé
    const i = monde();
    dejaInstalle(i, { outils: true });
    ecrire(path.join(i.d, "uname-m"), "x86_64\n");
    ecrire(path.join(i.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"), "// npm\n");
    ecrire(path.join(i.sys, "node", "processeur"), "x64\n");
    ecrire(path.join(i.sys, "python", "pyvenv.cfg"), `home = ${i.sys}/pythons/cpython-3.12-macos-x86_64-none/bin\n`);
    const ri = installer(i);
    expect(ri.code, ri.sortie.slice(-600)).toBe(0);
    expect(ri.sortie).not.toContain("puce Apple");
    expect(lu(path.join(i.d, "curl.log"))).toBe("");
    expect(lu(path.join(i.d, "uv.log"))).not.toContain(" venv ");
  }, DUREE);
  it("si le nouveau Python ne vient pas, l'ancien est remis : Clap garde un Python qui marche, et l'installation va au bout", () => {
    const m = monde();
    dejaInstalle(m, { outils: true });
    ecrire(path.join(m.d, "puce-apple"), "");
    ecrire(path.join(m.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"), "// npm\n");
    const cfg = `home = ${m.sys}/pythons/cpython-3.12-macos-x86_64-none/bin\n`;
    ecrire(path.join(m.sys, "python", "pyvenv.cfg"), cfg);
    ecrire(path.join(m.d, "uv-sans-python-gere"), "");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("Je n'ai pas pu remplacer Python cette fois-ci : Clap garde celui qu'il a");
    expect(lu(path.join(m.sys, "python", "pyvenv.cfg"))).toBe(cfg);
    expect(spawnSync(path.join(m.sys, "python", "bin", "python3"), ["-c", "import sys"]).status).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "python.ancien"))).toBe(false);
  }, DUREE);
});

describe("A2 · un outil déjà là qui ne répond pas, et que l'installation ne peut pas réparer", () => {
  const ATTENTE = '#!/bin/sh\necho "Error: claude native binary not installed." >&2\nexit 126\n';
  const vieux = (f: string) => { const d = new Date(Date.now() - 3 * 86400 * 1000); fs.utimesSync(f, d, d); };
  const age = (f: string) => (Date.now() - fs.statSync(f).mtimeMs) / 1000;
  it("dans la fenêtre d'installation : plus jamais « C'est prêt » ; ce qui bloque est dit, et c'est noté pour que Clap s'ouvre quand même ensuite", async () => {
    // npm ne peut rien télécharger : la connexion
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(m.sys, "outil-a-reparer"), ""); vieux(path.join(m.sys, "outil-a-reparer"));
    ecrire(path.join(m.d, "npm-en-panne"), "");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).not.toContain("C’est prêt");
    expect(r.sortie).not.toContain("✅ Claude Code");
    expect(r.sortie).toContain("Ça n’a pas marché à l’étape 5/6 (Claude Code)");
    expect(r.sortie).toContain("L'outil qui fait travailler Clap avec ton compte Claude n'a pas pu se télécharger.");
    expect(r.sortie).toContain("Vérifie ta connexion à Internet");
    expect(lu(path.join(m.sys, "pret.json"))).toContain("3.28");   // l'installation d'avant n'est pas dite refaite
    expect(fs.existsSync(path.join(m.sys, "claude", "bin", "claude"))).toBe(true);   // celui qui est là n'est pas retiré
    expect(age(path.join(m.sys, "outil-a-reparer"))).toBeLessThan(600);
    // ensuite, depuis l'icône : Clap s'ouvre, sans fenêtre d'installation
    ecrire(path.join(m.d, "serveur-demarre"), "");
    expect(lancer(m, ["--cache"]).code).toBe(0);
    expect(lu(path.join(m.d, "open.log"))).toBe("");
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
    // npm « réussit », mais l'outil ne démarre pas : même chose, avec l'autre phrase
    const n = monde();
    dejaInstalle(n, { outils: true });
    ecrire(path.join(n.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(n.d, "npm-attente"), "99");
    const rn = installer(n);
    expect(rn.code).toBe(1);
    expect(rn.sortie).toContain("s'est téléchargé, mais il ne démarre pas sur cet ordinateur.");
    expect(fs.existsSync(path.join(n.sys, "outil-a-reparer"))).toBe(true);
    // une première installation qui échoue là ne note rien : elle n'est pas finie, et reprendra
    const p = monde();
    ecrire(path.join(p.d, "npm-attente"), "99");
    expect(installer(p).code).toBe(1);
    expect(fs.existsSync(path.join(p.sys, "outil-a-reparer"))).toBe(false);
  }, DUREE);
  it("un essai en coulisses qui échoue ne rajeunit pas la note : si rien ne s'arrange, la fenêtre revient le dire une fois par jour", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(m.sys, "outil-a-reparer"), ""); vieux(path.join(m.sys, "outil-a-reparer"));
    ecrire(path.join(m.d, "npm-en-panne"), "");
    expect(installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true }).code).toBe(0);
    expect(age(path.join(m.sys, "outil-a-reparer"))).toBeGreaterThan(86400);
    // et dès que l'outil est réparé, la note est retirée
    fs.rmSync(path.join(m.d, "npm-en-panne"));
    const r = installer(m, { script: path.join(m.clap, "installer.sh"), args: ["--outils"], sansPaquet: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("✅ Claude Code");
    expect(fs.existsSync(path.join(m.sys, "outil-a-reparer"))).toBe(false);
  }, DUREE);
  it("un remplacement de Python coupé en route (fenêtre fermée) : l'ancien est remis ou retiré, jamais laissé de côté", () => {
    for (const coupe of ["avant le nouveau", "après le nouveau"]) {
      const m = monde();
      dejaInstalle(m, { outils: true });
      ecrire(path.join(m.d, "puce-apple"), "");
      ecrire(path.join(m.sys, "python", "pyvenv.cfg"), `home = ${m.sys}/pythons/cpython-3.12-macos-x86_64-none/bin\n`);
      if (coupe === "avant le nouveau") fs.renameSync(path.join(m.sys, "python"), path.join(m.sys, "python.ancien"));
      else { fs.cpSync(path.join(m.sys, "python"), path.join(m.sys, "python.ancien"), { recursive: true, verbatimSymlinks: true }); ecrire(path.join(m.sys, "python", "pyvenv.cfg"), `home = ${m.sys}/pythons/cpython-3.12-macos-aarch64-none/bin\n`); }
      const r = installer(m);
      expect(r.code, coupe + r.sortie.slice(-600)).toBe(0);
      expect(fs.existsSync(path.join(m.sys, "python.ancien")), coupe).toBe(false);
      expect(lu(path.join(m.sys, "python", "pyvenv.cfg")), coupe).toContain("macos-aarch64");
      expect(spawnSync(path.join(m.sys, "python", "bin", "python3"), ["-c", "import sys"]).status).toBe(0);
    }
  }, DUREE);
});

describe("A2 · ouvrir Clap : un outil n'est « là » que s'il répond", () => {
  const ATTENTE = '#!/bin/sh\necho "Error: claude native binary not installed." >&2\nexit 126\n';
  it("l'outil n'est que le fichier d'attente : depuis l'icône, la réparation prend le relais dans un Terminal (avant : Clap s'ouvrait, et rien n'y marchait)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "open.log")).trim()).toBe(`-a Terminal ${path.join(m.client, "Lancer Clap.command")}`);
    expect(lu(path.join(m.d, "node.log"))).not.toContain("app/serveur.mjs");
    // dans le Terminal : l'installation répare
    lancer(m, []);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer \n");
  }, DUREE);
  it("au démarrage de l'ordinateur, Clap a son Node : il démarre quand même, et l'outil se répare en coulisses", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(m.d, "outils-reussit"), "2");
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes("app/serveur.mjs --chef --sans-fenetre"))).toBe(true);
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === "installer --outils\n".repeat(2))).toBe(true);
    pause(600);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer --outils\n".repeat(2));   // réparé au deuxième essai : il s'arrête là
    expect(lu(path.join(m.d, "open.log"))).toBe("");
  }, DUREE);
  it("l'installation qui vient de finir n'est jamais relancée par le lanceur, même si un outil reste à réparer (sinon : en boucle)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(m.d, "serveur-demarre"), "");
    const r = lancer(m, ["--cache"], { env: { CLAP_APRES_INSTALLATION: "1" } });
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "open.log"))).toBe("");
    expect(lu(path.join(m.d, "installer.log"))).toBe("");
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
    expect(lire("installer.sh")).toContain('CLAP_APRES_INSTALLATION=1 bash "$CLAP/lanceurs/lanceur.sh" --cache || true');
  }, DUREE);
  it("la réparation a déjà échoué depuis moins d'un jour : Clap s'ouvre quand même, et un nouvel essai se fait en coulisses (jamais la fenêtre d'installation à chaque ouverture)", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(m.sys, "outil-a-reparer"), "");
    ecrire(path.join(m.d, "serveur-demarre"), "");
    ecrire(path.join(m.d, "outils-reussit"), "");
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "open.log"))).toBe("");
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
    expect(attendre(() => lu(path.join(m.d, "installer.log")) === "installer --outils\n")).toBe(true);
    // une note de plus d'un jour ne compte plus : la réparation visible reprend
    const n = monde();
    dejaInstalle(n, { port: await portLibre(), outils: true });
    ecrire(path.join(n.sys, "claude", "bin", "claude"), ATTENTE, true);
    ecrire(path.join(n.sys, "outil-a-reparer"), "");
    const hier = new Date(Date.now() - 3 * 86400 * 1000);
    fs.utimesSync(path.join(n.sys, "outil-a-reparer"), hier, hier);
    lancer(n, ["--cache"]);
    expect(lu(path.join(n.d, "open.log"))).toContain("-a Terminal");
  }, DUREE);
  it("un outil qui met du temps à répondre (ordinateur très occupé) n'est pas pris pour un outil en panne", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "claude", "bin", "claude"), "#!/bin/sh\nexec /bin/sleep 600\n", true);
    ecrire(path.join(m.d, "serveur-demarre"), "");
    const r = lancer(m, ["--cache"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "open.log"))).toBe("");
    expect(lu(path.join(m.d, "installer.log"))).toBe("");
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
  }, DUREE);
  it("Mac à puce Apple avec un Node Intel qui marche : Clap s'ouvre, et ses outils sont remplacés en coulisses ; sur un Mac Intel, rien", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre(), outils: true });
    ecrire(path.join(m.sys, "node", "processeur"), "x64\n");
    ecrire(path.join(m.d, "puce-apple"), "");
    ecrire(path.join(m.d, "serveur-demarre"), "");
    expect(lancer(m, ["--cache"]).code).toBe(0);
    expect(lu(path.join(m.d, "node.log"))).toContain("app/serveur.mjs --chef");
    expect(attendre(() => lu(path.join(m.d, "installer.log")).startsWith("installer --outils\n"))).toBe(true);
    expect(lu(path.join(m.d, "open.log"))).toBe("");
    const i = monde();
    dejaInstalle(i, { port: await portLibre(), outils: true });
    ecrire(path.join(i.sys, "node", "processeur"), "x64\n");
    ecrire(path.join(i.d, "serveur-demarre"), "");
    expect(lancer(i, ["--cache"]).code).toBe(0);
    pause(400);
    expect(lu(path.join(i.d, "installer.log"))).toBe("");
  }, DUREE);
  it("au démarrage de l'ordinateur, le Wi-Fi arrive après deux essais : les outils s'installent au troisième, et Clap démarre", async () => {
    const m = monde();
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.d, "outils-reussit"), "3");
    const r = lancer(m, ["--fond"]);
    expect(r.code).toBe(0);
    expect(lu(path.join(m.d, "installer.log"))).toBe("installer --outils\n".repeat(3));
    expect(attendre(() => lu(path.join(m.d, "node.log")).includes(`${path.join(m.sys, "node", "bin", "node")} app/serveur.mjs --chef --sans-fenetre`))).toBe(true);
  }, DUREE);
});

describe("B1 · jamais « Clap 2 » après un arrêt sur la place libre, ni avec une seconde fenêtre", () => {
  it("pas assez de place : l'installation s'arrête AVANT de créer quoi que ce soit ; une fois la place faite, Clap s'installe dans « Clap »", () => {
    const m = monde();
    ecrire(path.join(m.d, "place-libre"), "1000000");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Il reste 976 Mo libres.");
    expect(r.sortie).toContain("Il faut environ 2,5 Go libres sur ton disque. Fais de la place, puis double-clique de nouveau sur « Installer Clap ».");
    expect(fs.existsSync(m.client)).toBe(false);
    fs.rmSync(path.join(m.d, "place-libre"));
    const r2 = installer(m);
    expect(r2.code, r2.sortie.slice(-600)).toBe(0);
    expect(r2.sortie).toContain(`Je range Clap dans ${m.client}`);
    expect(fs.existsSync(`${m.client} 2`)).toBe(false);
  }, DUREE);
  it("un dossier « Clap » qui contient « .clap » sans sa version (installation arrêtée en route, ou en cours dans une autre fenêtre) est celui de Clap", () => {
    const m = monde();
    fs.mkdirSync(m.sys, { recursive: true });   // ce que laissait une installation arrêtée sur la place libre
    ecrire(path.join(m.clap, "app", "page.html"), "à moitié copié");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain(`Je range Clap dans ${m.client}`);
    expect(fs.existsSync(`${m.client} 2`)).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "pret.json"))).toBe(true);
  }, DUREE);
  it("un dossier « Clap » qui n'est pas à Clap n'est toujours pas touché : « Clap 2 », comme avant", () => {
    const m = monde();
    ecrire(path.join(m.client, "mes-notes.txt"), "à moi");
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain(`Je range Clap dans ${m.client} 2`);
    expect(fs.readdirSync(m.client)).toEqual(["mes-notes.txt"]);
  }, DUREE);
});

describe("B2 · une copie de Clap arrêtée au milieu n'arrive jamais à « C'est prêt »", () => {
  // (ces essais tournent avec le bash 3.2 des Mac quand CLAP_BASH est donné : c'est avec lui que la copie ratée passait)
  for (const [quoi, apres] of [["un fichier écrit vide (disque plein)", ": > outils/comptes.py"], ["un fichier jamais arrivé", "rm -f outils/comptes.py"], ["un fichier coupé", "printf x > app/images/clap.icns"]] as const) {
    for (const code of [2, 0]) {
      it(`${quoi}, tar répond ${code} : l'installation s'arrête à la préparation avec une phrase claire, sans rien télécharger`, () => {
        const m = monde();
        fauxTar(m, `${apres}; echo "tar: write error: No space left on device" >&2`, code);
        const r = installer(m);
        pasPret(m, r);
        // la version, le lanceur et le moteur sont bien arrivés : l'ancien contrôle (ces trois fichiers) laissait passer
        for (const f of ["VERSION", "lanceurs/lanceur.sh", "outils/moteur.py"]) expect(fs.existsSync(path.join(m.clap, f)), f).toBe(true);
        expect(r.sortie).toContain("Ça n’a pas marché à l’étape 1/6 (Préparation)");
        expect(r.sortie).toContain(`Clap n'a pas pu se copier dans ${m.client}.`);
        expect(r.sortie).toContain("Vérifie qu’il reste de la place sur ton disque");
        expect(lu(path.join(m.d, "curl.log"))).toBe("");
      }, DUREE);
    }
  }
  it("une copie entière et identique est bonne même si tar répond par un avertissement : c'est le disque qui décide, pas tar", () => {
    const m = monde();
    fauxTar(m, 'echo "tar: Failed to set file flags" >&2', 1);
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("C’est prêt");
  }, DUREE);
  it("avec la liste du paquet (« .fichiers ») : un fichier de la liste qui manque dans le paquet arrête tout ; les données du paquet ne sont pas comptées", () => {
    const liste = (m: Monde, plus: string[] = []) => {
      const fichiers = execFileSync("/bin/sh", ["-c", "cd \"$1\" && find . -type f | sed 's|^\\./||'", "sh", m.src], { encoding: "utf8" }).trim().split("\n");
      ecrire(path.join(m.src, ".fichiers"), [...fichiers, ...plus, ".fichiers"].join("\n"));
    };
    const m = monde();
    liste(m, ["outils/voix.py"]);   // dans la liste, pas dans le paquet
    const r = installer(m);
    pasPret(m, r);
    expect(r.sortie).toContain("Le Clap que tu as téléchargé est incomplet.");
    expect(r.sortie).toContain("Mets à la corbeille le dossier téléchargé, puis télécharge Clap de nouveau.");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
    expect(fs.existsSync(path.join(m.clap, "VERSION"))).toBe(false);
    // la liste entière, données comprises : l'installation va au bout ; une copie où il manque un fichier de la liste : non
    const n = monde();
    liste(n);
    expect(lu(path.join(n.src, ".fichiers"))).toContain("donnees/etat-depart.json");
    const rn = installer(n);
    expect(rn.code, rn.sortie.slice(-600)).toBe(0);
    const k = monde();
    liste(k);
    fauxTar(k, "rm -f moteur/package.json", 0);
    pasPret(k, installer(k));
  }, DUREE);
  it("réinstaller par-dessus un Clap déjà là demande aussi un minimum de place (avant : aucun contrôle)", () => {
    const m = monde();
    dejaInstalle(m);
    ecrire(path.join(m.d, "place-libre"), "100000");
    const r = installer(m);
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Il reste 97 Mo libres.");
    expect(r.sortie).toContain("Il faut environ 300 Mo libres sur ton disque. Fais de la place, puis double-clique de nouveau sur « Installer Clap ».");
    expect(lu(path.join(m.clap, "donnees", "etat-depart.json"))).toBe('{"modele": "3.28"}\n');   // rien n'a été copié
    ecrire(path.join(m.d, "place-libre"), "400000");   // 390 Mo : assez pour réinstaller, pas pour une première installation
    expect(installer(m).code).toBe(0);
  }, DUREE);
});

describe("B3 · un ordinateur sans curl (certains Linux)", () => {
  it("avec wget : l'installation télécharge avec lui et va au bout, sans un « je réessaie »", () => {
    const m = monde({ mac: false });
    fs.rmSync(path.join(m.faux, "curl"));
    ecrire(path.join(m.faux, "wget"), FAUX_WGET, true);
    const r = installer(m, { ordi: true, sansCurl: true });
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).not.toContain("je réessaie");
    expect(lu(path.join(m.d, "wget.log"))).toMatch(/wget -q -c --tries=3 --timeout=60 -O \S+uv\.tar\.gz https:\/\/github\.com\/astral-sh\/uv\//);
  }, DUREE);
  it("sans curl ni wget : c'est dit tout de suite, en une phrase, avant de créer quoi que ce soit (avant : trois « je réessaie », puis « Vérifie ta connexion »)", () => {
    const m = monde({ mac: false });
    fs.rmSync(path.join(m.faux, "curl"));
    const r = installer(m, { ordi: true, sansCurl: true });
    expect(r.code).toBe(1);
    expect(r.sortie).toContain("Il manque l'outil « curl » sur cet ordinateur : sans lui, je ne peux rien télécharger.");
    expect(r.sortie).toContain("tape « sudo apt install curl », puis Entrée");
    expect(r.sortie).not.toContain("je réessaie");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
    expect(fs.existsSync(m.client)).toBe(false);
  }, DUREE);
  it("ouvrir Clap sans curl : Clap déjà ouvert est reconnu (par le Python de Clap) et sa fenêtre se rouvre, sans second serveur", async () => {
    const http = await import("node:http");
    const recus: string[] = [];
    const clap = http.createServer((q, r) => { recus.push(`${q.method} ${q.url}`); r.end(q.url === "/api/ping" ? '{"clap":true,"version":"3.29","lancee":"3.29"}' : "{}"); });
    const port = await new Promise<number>((oui) => clap.listen(0, "127.0.0.1", () => oui((clap.address() as net.AddressInfo).port)));
    try {
      const m = monde({ mac: false });
      fs.rmSync(path.join(m.faux, "curl"));
      dejaInstalle(m, { port });
      const code = await new Promise<number | null>((oui) => {
        const p = spawn(BASH, [path.join(m.clap, "lanceurs", "lanceur.sh"), "--cache"], { env: env(environnement(m, { ordi: true, sansCurl: true })), stdio: "ignore" });
        p.on("close", (c) => oui(c));
      });
      expect(code).toBe(0);
      expect(recus).toContain("GET /api/ping");
      expect(recus[recus.length - 1]).toBe("POST /api/fenetre");
      expect(lu(path.join(m.d, "node.log"))).toBe("");
    } finally { clap.close(); }
  }, DUREE);
});

describe("B4 · une connexion lente ou qui coupe", () => {
  it("un téléchargement coupé à la moitié reprend où il s'était arrêté, au lieu de repartir de zéro à chaque essai", () => {
    const m = monde();
    ecrire(path.join(m.d, "coupure"), "");
    const r = installer(m);
    expect(r.sortie).toContain("je réessaie (2/3)");
    expect(r.sortie).not.toContain("je réessaie (3/3)");
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    const moitie = Math.floor(fs.statSync(path.join(m.d, "depot", "node.tar.gz")).size / 2);
    expect(lu(path.join(m.d, "reprise.log")).trim().split("\n")).toEqual(["node la=0 reprise=1", `node la=${moitie} reprise=1`]);
    expect(fs.existsSync(path.join(m.sys, "node", "lib", "node_modules", "npm", "bin", "npm-cli.js"))).toBe(true);
  }, DUREE);
  it("une reprise qui donne un fichier abîmé n'est jamais acceptée : l'empreinte l'arrête, et le fichier n'est pas gardé", () => {
    const m = monde();
    ecrire(path.join(m.d, "coupure"), ""); ecrire(path.join(m.d, "reprise-abimee"), "");
    const r = installer(m);
    pasPret(m, r);
    expect(r.sortie).toContain("Le fichier de Node est abîmé.");
    expect(fs.existsSync(path.join(m.sys, "node"))).toBe(false);
    expect(fs.existsSync(path.join(m.sys, "node.tar.gz"))).toBe(false);
  }, DUREE);
  it("la durée annoncée est honnête, et chaque étape qui télécharge sans rien afficher le dit avant de commencer", () => {
    const m = monde();
    const r = installer(m);
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(r.sortie).toContain("5 à 15 minutes la première fois avec une bonne connexion (environ 1 Go à télécharger) ; une heure ou plus si elle est lente.");
    const silence = "rien ne s'affiche pendant ce temps, c'est normal : laisse cette fenêtre ouverte";
    const avant = (annonce: string, fin: string) => {
      const a = r.sortie.indexOf(`${annonce} (${silence})…`), f = r.sortie.indexOf(fin);
      expect(a, annonce).toBeGreaterThan(0);
      expect(f, fin).toBeGreaterThan(a);
    };
    avant("Je télécharge Python", "✅ Python");
    avant("Je télécharge les outils de transcription", "✅ Transcription");
    avant("Je télécharge le moteur vidéo", "✅ Remotion");
    avant("Je télécharge le navigateur de rendu", "✅ Navigateur de rendu");
    avant("Je télécharge l'outil", "✅ Claude Code");
    expect(r.sortie.split("avec une bonne connexion, bien plus si elle est lente").length).toBe(5);   // les quatre étapes qui téléchargent
  }, DUREE);
});

describe("le verrou de l'installation", () => {
  /** une « installation » en cours : un vrai programme dont la commande contient installer.sh */
  const autre = (m: Monde, secondes: string, fin = "") => {
    ecrire(path.join(m.d, "autre", "installer.sh"), `/bin/sleep "$1"\n${fin}\n`);
    return spawn("bash", [path.join(m.d, "autre", "installer.sh"), secondes], { stdio: "ignore", env: env({ PATH: "/usr/bin:/bin", MONDE: m.d }) });
  };
  const outils = (m: Monde, script = path.join(m.clap, "installer.sh")) => installer(m, { script, args: ["--outils"], sansPaquet: true });
  it("le verrou note qui le tient ET quand il a démarré ; il est rendu à la fin", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    const t = lire("installer.sh");
    expect(t).toContain('naissance "$$" > "$VERROU/ne"');
    expect(t.indexOf('naissance "$$" > "$VERROU/ne"')).toBeLessThan(t.indexOf('echo "$$" > "$VERROU/pid"'));
    expect(outils(m).code).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("un verrou abandonné dont le numéro est retombé sur une autre installation en cours (pas le même moment de démarrage) est repris", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    const a = autre(m, "60");
    try {
      ecrire(path.join(m.sys, "installation.verrou", "pid"), `${a.pid}\n`);
      ecrire(path.join(m.sys, "installation.verrou", "ne"), "l1\n");   // un autre moment que le sien
      const r = outils(m);
      expect(r.code, r.sortie.slice(-600)).toBe(0);
      expect(fs.existsSync(path.join(m.sys, "node", "bin", "node"))).toBe(true);   // (avant : il laissait faire « l'autre » et ne faisait rien)
      expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
    } finally { a.kill("SIGKILL"); }
  }, DUREE);
  it("le vrai tenant du verrou (même numéro, même moment de démarrage) n'est jamais dérangé", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    const a = autre(m, "60");
    try {
      ecrire(path.join(m.sys, "installation.verrou", "pid"), `${a.pid}\n`);
      ecrire(path.join(m.sys, "installation.verrou", "ne"), `${naissance(a.pid!)}\n`);
      expect(outils(m).code).toBe(0);
      expect(fs.existsSync(path.join(m.sys, "node"))).toBe(false);
      expect(lu(path.join(m.sys, "installation.verrou", "pid")).trim()).toBe(String(a.pid));
    } finally { a.kill("SIGKILL"); }
  }, DUREE);
  it("un verrou abandonné qui porte le numéro de l'installation elle-même est repris (avant : la réparation en coulisses ne faisait rien, sans un mot)", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    fs.mkdirSync(path.join(m.sys, "installation.verrou"), { recursive: true });
    const r = spawnSync(BASH, ["-c", 'echo $$ > "$1/pid"; exec "$BASH" "$2" --outils', "sh", path.join(m.sys, "installation.verrou"), path.join(m.clap, "installer.sh")],
      { env: env(environnement(m)), input: "\n", encoding: "utf8", timeout: 120000 });
    expect(r.status, (r.stdout + r.stderr).slice(-600)).toBe(0);
    expect(fs.existsSync(path.join(m.sys, "node", "bin", "node"))).toBe(true);
    expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(false);
  }, DUREE);
  it("sans /proc (comme sur Mac) : le moment de démarrage vient de « ps », et les deux cas donnent le même résultat", () => {
    // (le « ps » de cet ordinateur, pas celui d'un Mac : même option « -o lstart= -p », autre programme)
    for (const bon of [true, false]) {
      const m = monde();
      dejaInstalle(m, { vraiInstalleur: true });
      const sansProc = path.join(m.clap, "installer-sans-proc.sh");
      const t = lire("installer.sh");
      expect(t.split('"/proc/$1/stat"').length).toBe(3);
      ecrire(sansProc, t.split('"/proc/$1/stat"').join('"/proc-absent/$1/stat"'));
      const a = autre(m, "60");
      try {
        const ne = "p" + execFileSync("ps", ["-o", "lstart=", "-p", String(a.pid)], { encoding: "utf8", env: env({ PATH: "/usr/bin:/bin", LC_ALL: "C", LANG: "C", TZ: "UTC" }) }).trim().split(/\s+/).join(" ");
        expect(ne).toMatch(/^p[A-Z][a-z]{2} [A-Z][a-z]{2} +\d+ \d\d:\d\d:\d\d \d{4}$/);
        ecrire(path.join(m.sys, "installation.verrou", "pid"), `${a.pid}\n`);
        ecrire(path.join(m.sys, "installation.verrou", "ne"), bon ? `${ne}\n` : "pThu Jan 1 00:00:00 1970\n");
        expect(outils(m, sansProc).code).toBe(0);
        expect(fs.existsSync(path.join(m.sys, "node")), String(bon)).toBe(!bon);
      } finally { a.kill("SIGKILL"); }
    }
  }, DUREE);
  it("un « ps » qui ne connaît pas « -p » (busybox, sur certains Linux) : une installation en cours est quand même reconnue", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    ecrire(path.join(m.faux, "ps"), '#!/bin/sh\necho "ps: invalid option -- p" >&2\nexit 1\n', true);
    const a = autre(m, "60");
    try {
      ecrire(path.join(m.sys, "installation.verrou", "pid"), `${a.pid}\n`);   // un verrou sans moment de démarrage (posé par une installation plus ancienne)
      expect(outils(m).code).toBe(0);
      expect(fs.existsSync(path.join(m.sys, "node"))).toBe(false);   // (avant : pris pour abandonné au bout de 6 secondes, et les deux installations se marchaient dessus)
      expect(fs.existsSync(path.join(m.sys, "installation.verrou"))).toBe(true);
    } finally { a.kill("SIGKILL"); }
  }, DUREE);
  it("l'attente derrière une installation en cours ne se compte plus à l'horloge : un Mac qui s'endort pendant l'attente ne la fait plus sauter à son réveil", () => {
    const m = monde();
    dejaInstalle(m, { vraiInstalleur: true });
    // une horloge qui avance d'une heure à chaque fois qu'on la regarde, comme au réveil du Mac
    ecrire(path.join(m.faux, "date"), '#!/bin/sh\ncase "$1" in +%s) n=$(cat "$MONDE/horloge" 2>/dev/null || echo 1800000000); echo $((n + 3600)) > "$MONDE/horloge"; echo "$n" ;; *) exec /bin/date "$@" ;; esac\n', true);
    const verrou = path.join(m.sys, "installation.verrou");
    // l'autre installation finit au bout de 2 secondes ; elle note si Clap avait déjà été touché pendant qu'elle tenait le verrou
    const a = autre(m, "2", `[ -e "${path.join(m.sys, "node")}" ] && echo "pas attendu" > "$MONDE/pas-attendu"\nrm -rf "${verrou}"`);
    ecrire(path.join(verrou, "pid"), `${a.pid}\n`);
    const r = installer(m);
    expect(r.sortie).toContain("Une autre installation de Clap est déjà en cours : j'attends qu'elle finisse");
    expect(r.code, r.sortie.slice(-600)).toBe(0);
    expect(fs.existsSync(path.join(m.d, "pas-attendu"))).toBe(false);
    expect(lire("installer.sh")).not.toMatch(/date \+%s/);
  }, DUREE);
});

describe("ce que l'installation dit et où elle l'écrit", () => {
  it("un dossier où l'ordinateur interdit d'écrire est dit pour ce qu'il est (avant : « Vérifie ta connexion à Internet »)", () => {
    const m = monde();
    ecrire(path.join(m.d, "protege"), "un fichier, là où Clap devrait créer son dossier");
    const destination = path.join(m.d, "protege", "Clap");
    const r = installer(m, { env: { CLAP_DESTINATION: destination } });
    expect(r.code).toBe(1);
    expect(r.sortie).toContain(`Je ne peux pas écrire dans le dossier ${destination}.`);
    expect(r.sortie).toContain("Ce n’est pas ta connexion à Internet : ton ordinateur m’interdit d’écrire dans ce dossier.");
    expect(r.sortie).toContain("Si ton Mac demande si le Terminal peut accéder à un dossier, clique « Autoriser »");
    expect(r.sortie).not.toContain("Vérifie ta connexion");
    expect(lu(path.join(m.d, "curl.log"))).toBe("");
  }, DUREE);
  it("le journal est dans un dossier du client seul, plus sous un nom fixe dans le dossier temporaire", () => {
    const m = monde();
    ecrire(path.join(m.d, "pannes"), "99");
    const r = installer(m);
    const journal = path.join(m.maison, "Library", "Logs", "Clap", "installation.log");
    expect(r.sortie).toContain(`avec une capture de cette fenêtre et le fichier ${journal}`);
    expect(attendre(() => lu(journal).includes("Vérifie ta connexion"))).toBe(true);
    expect(fs.statSync(path.dirname(journal)).mode & 0o077).toBe(0);
    expect(fs.readdirSync(m.tmp).filter((n) => n.endsWith(".log"))).toEqual([]);
    expect(lire("installer.sh")).not.toContain("/clap-installation.log");
    // sous Linux : dans le dossier d'état du compte
    const l = monde({ mac: false });
    ecrire(path.join(l.d, "pannes"), "99");
    expect(installer(l).sortie).toContain(`le fichier ${path.join(l.maison, ".local", "state", "clap", "installation.log")}`);
  }, DUREE);
  it("sous Linux, depuis l'icône : ce qui empêche Clap de s'ouvrir est dit dans une petite fenêtre quand l'ordinateur en a l'outil (avant : rien)", async () => {
    const m = monde({ mac: false });
    dejaInstalle(m, { port: await portLibre() });
    ecrire(path.join(m.faux, "zenity"), '#!/bin/sh\nfor a; do printf \'%s\\n\' "$a"; done >> "$MONDE/zenity.log"\n', true);
    const r = lancer(m, ["--cache"], { ordi: true });
    expect(r.code).toBe(1);
    const dit = lu(path.join(m.d, "zenity.log"));
    expect(dit).toContain("--no-markup");
    expect(dit).toContain("Clap n'a pas réussi à démarrer. Redémarre ton ordinateur, puis rouvre Clap.");
  }, DUREE);
  it("les phrases nouvelles ne nomment Claude que pour le compte du client, et aucune ne dit de relancer « Installer Clap » pour réparer", () => {
    const t = lire("installer.sh");
    const phrases = t.split("\n").filter((l) => !/^\s*#/.test(l) && /ne démarre pas sur cet ordinateur\.|n'a pas pu être réparé|n'a pas pu se télécharger\./.test(l) && l.includes("outil qui fait travailler"));
    expect(phrases.length).toBe(3);
    for (const phrase of phrases) { expect(phrase).toContain("avec ton compte Claude"); expect(phrase).not.toContain("Claude Code"); }
    // « Installer Clap » n'est cité au client que par la phrase « double-clique de nouveau » (quand il est là) et pour Windows
    expect(t.split("\n").filter((l) => !/^\s*#/.test(l) && l.includes("« Installer Clap")).length).toBe(2);
    expect(lire("lanceurs/lanceur.sh").split("\n").filter((l) => !/^\s*#/.test(l) && l.includes("Installer Clap")).map((l) => l.trim())).toEqual(['rm -f "$CLIENT/Installer Clap.bat" "$CLIENT/Lancer Clap.bat"']);
  });
});
