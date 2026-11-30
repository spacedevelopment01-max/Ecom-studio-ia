#!/usr/bin/env bash
# Installe Clap tout seul (Mac et Linux) : rien à installer avant, aucune question, aucun mot de passe administrateur.
# Lancé par « Installer Clap » (ou par « Lancer Clap » quand il manque quelque chose). On peut le relancer sans risque : ce qui
# est déjà là est gardé, et il reprend où il s'était arrêté.
# Depuis 2.33, « Installer Clap » contient tout Clap : il sort son archive dans un dossier temporaire et lance ce fichier depuis
# là (CLAP_PAQUET = le chemin de « Installer Clap », dans le dossier téléchargé). Clap s'installe dans ton dossier personnel
# (~/Clap) : il ne bouge plus ; à la fin, l'installation propose de supprimer le dossier téléchargé. Ce qu'il télécharge (Node,
# Python, Claude Code, la transcription) va dans .clap/systeme ; ce qui existe déjà (Node, Claude Code) est réutilisé.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"; SRC_CLIENT="$(dirname "$SRC")"
# une installation d'avant 2.32 (tout à la racine du dossier) : le lanceur la range d'abord dans « .clap », puis relance l'installation
if [ "$(basename "$SRC")" != ".clap" ] && [ -f "$SRC/app/serveur.mjs" ] && [ -f "$SRC/lanceurs/lanceur.sh" ]; then exec bash "$SRC/lanceurs/lanceur.sh"; fi
# le dossier où l'utilisateur a décompressé Clap (« Installer Clap » autonome) : il ne sert plus après l'installation
PAQUET=""; [ -n "${CLAP_PAQUET:-}" ] && PAQUET="$(cd "$(dirname "$CLAP_PAQUET")" 2>/dev/null && pwd)" || true
unset CLAP_PAQUET   # Clap, lancé à la fin, n'en hérite pas
JOURNAL="${TMPDIR:-/tmp}/clap-installation.log"
exec > >(tee "$JOURNAL") 2>&1
etape="1/6 (la préparation)"; conseil=""
trap 'echo; echo "❌ Ça n’a pas marché à l’étape $etape."; case "$conseil" in
  disque) echo "   Il faut environ 2,5 Go libres sur ton disque. Fais de la place, puis double-clique de nouveau sur « Installer Clap ».";;
  *) echo "   Vérifie ta connexion à Internet, puis double-clique de nouveau sur « Installer Clap » : je reprends où je me suis arrêté.";; esac
  echo "   Si ça recommence, écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL"; echo; read -r -p "Appuie sur Entrée pour fermer. " _ || true; exit 1' ERR
E() { echo; printf '\033[33m%s/6  %s\033[0m  \033[2m(%s)\033[0m\n' "$1" "$2" "$3"; etape="$1/6 ($2)"; }
ok() { printf '     ✅ %s\n' "$1"; }
info() { printf '     %s\n' "$1"; }
case "$(uname -s)" in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Sous Windows, double-clique sur « Installer Clap.bat »."; exit 1 ;; esac
case "$(uname -m)" in arm64|aarch64) ARCH=arm64 ;; x86_64|amd64) ARCH=x64 ;; *) echo "Processeur non reconnu : $(uname -m)"; exit 1 ;; esac
somme() { if command -v shasum >/dev/null; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }
telecharger() { curl -fL --retry 3 --retry-delay 3 --progress-bar -o "$2" "$1"; }
echo
printf '\033[33m  CLAP · installation\033[0m\n'
echo "  5 à 15 minutes la première fois (environ 1 Go à télécharger). Laisse cette fenêtre ouverte : je m'occupe de tout."

# ——— 1/6 La préparation : Clap s'installe dans ton dossier personnel ———
E 1 "Préparation" "quelques secondes"
[ -f "$SRC/VERSION" ] || { echo "Le dossier .clap est incomplet : décompresse de nouveau le fichier téléchargé."; false; }
BASE="${CLAP_DESTINATION:-$HOME/Clap}"
reel() { (cd "$1" 2>/dev/null && pwd -P) || echo "$1"; }
# déjà installé ici (ou une ancienne installation rangée sur place) : on répare sur place
if [ "$(reel "$SRC_CLIENT")" = "$(reel "$BASE")" ] || [ -d "$SRC/systeme" ]; then DEST="$SRC_CLIENT"
else
  DEST="$BASE"; k=2
  # un dossier déjà là et pas à Clap : « Clap 2 »… (sauf le dossier où il vient d'être décompressé)
  while [ -d "$DEST" ] && { [ -z "$PAQUET" ] || [ "$(reel "$DEST")" != "$(reel "$PAQUET")" ]; } && [ -n "$(ls -A "$DEST" 2>/dev/null)" ] && [ ! -f "$DEST/.clap/VERSION" ] && [ ! -f "$DEST/app/serveur.mjs" ]; do DEST="$BASE $k"; k=$((k + 1)); done
fi
CLAP="$DEST/.clap"
mkdir -p "$DEST"
libre=$(df -Pk "$DEST" | awk 'NR==2 {print $4}')
if [ -n "$libre" ] && [ "$libre" -lt 2600000 ] && [ ! -f "$CLAP/systeme/pret.json" ]; then conseil=disque; echo "Il reste $((libre / 1024)) Mo libres."; false; fi
if [ "$(reel "$DEST")" != "$(reel "$SRC_CLIENT")" ]; then
  info "Je range Clap dans $DEST"
  mkdir -p "$CLAP"
  # le code : remplacé ; tes données (si Clap était déjà là) : jamais écrasées
  (cd "$SRC" && tar cf - --exclude=./donnees --exclude=./systeme --exclude=./installe-ailleurs.txt .) | (cd "$CLAP" && tar xf -)
  mkdir -p "$CLAP/donnees"; cp -Rn "$SRC/donnees/." "$CLAP/donnees/" 2>/dev/null || true
  # à la racine : « Lancer Clap » et « Lis-moi » (jamais l'installeur : tout Clap est déjà ici)
  for n in "Lancer Clap.command" "Lis-moi.txt"; do if [ -f "$SRC/lanceurs/mac/$n" ]; then cp -f "$SRC/lanceurs/mac/$n" "$DEST/$n"; fi; done
fi
# le « Lancer Clap » du dossier téléchargé sait ainsi où est Clap (il ouvre celui-ci)
if [ "$OS" = darwin ]; then EMPL="$HOME/Library/Application Support/Clap"; else EMPL="${XDG_CONFIG_HOME:-$HOME/.config}/clap"; fi
{ mkdir -p "$EMPL" && printf '%s' "$DEST" > "$EMPL/emplacement.txt"; } 2>/dev/null || true
# une installation d'avant 2.32 dans ce dossier (tout à la racine) : on la range d'abord, sans rien perdre
if [ -f "$DEST/app/serveur.mjs" ]; then bash "$CLAP/lanceurs/lanceur.sh" --migrer; fi
[ "$OS" = darwin ] && xattr -dr com.apple.quarantine "$DEST" 2>/dev/null || true
chmod +x "$DEST"/*.command "$CLAP/lanceurs/lanceur.sh" "$CLAP/installer.sh" 2>/dev/null || true
cd "$CLAP"
SYS="$CLAP/systeme"; mkdir -p "$SYS/bin"
# Les outils de Clap passent avant ceux de l'ordinateur ; le lanceur relit ce fichier.
cat > "$SYS/env.sh" <<'ENV'
S="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
export PATH="$S/bin:$S/python/bin:$S/node/bin:$S/claude/bin:$PATH"
export HF_HOME="$S/modeles" UV_PYTHON_INSTALL_DIR="$S/pythons" UV_CACHE_DIR="$S/cache" PYTHONUTF8=1 PYTHONIOENCODING=utf-8
ENV
# shellcheck disable=SC1091
source "$SYS/env.sh"
ok "Clap est rangé dans $DEST"

# ——— 2/6 Node et Python ———
E 2 "Node et Python" "1 à 3 minutes"
if [ -x "$SYS/node/bin/node" ]; then ok "Node"
elif command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]; then ok "Node de ton ordinateur ($(node -v))"
else
  info "Node…"; B=https://nodejs.org/dist/latest-v22.x
  telecharger "$B/SHASUMS256.txt" "$SYS/node.sha"
  NOM=$(grep -E "node-v[0-9.]+-$OS-$ARCH\.tar\.gz$" "$SYS/node.sha" | awk '{print $2}' | head -1)
  ATTENDU=$(grep " $NOM\$" "$SYS/node.sha" | awk '{print $1}')
  telecharger "$B/$NOM" "$SYS/node.tar.gz"
  [ "$(somme "$SYS/node.tar.gz")" = "$ATTENDU" ] || { echo "Le fichier de Node est abîmé."; false; }
  rm -rf "$SYS/node"; mkdir "$SYS/node"; tar -xzf "$SYS/node.tar.gz" -C "$SYS/node" --strip-components 1; rm -f "$SYS/node.tar.gz" "$SYS/node.sha"
  ok "Node"
fi
if ! "$SYS/python/bin/python3" -c "import sys" >/dev/null 2>&1; then
  info "Python…"
  if [ ! -x "$SYS/uv/uv" ]; then
    case "$OS-$ARCH" in darwin-arm64) T=aarch64-apple-darwin ;; darwin-x64) T=x86_64-apple-darwin ;; linux-arm64) T=aarch64-unknown-linux-gnu ;; linux-x64) T=x86_64-unknown-linux-gnu ;; esac
    U="https://github.com/astral-sh/uv/releases/latest/download/uv-$T.tar.gz"
    telecharger "$U" "$SYS/uv.tar.gz"; telecharger "$U.sha256" "$SYS/uv.sha"
    [ "$(somme "$SYS/uv.tar.gz")" = "$(cut -d' ' -f1 "$SYS/uv.sha")" ] || { echo "Le fichier de Python est abîmé."; false; }
    rm -rf "$SYS/uv"; mkdir "$SYS/uv"; tar -xzf "$SYS/uv.tar.gz" -C "$SYS/uv" --strip-components 1; rm -f "$SYS/uv.tar.gz" "$SYS/uv.sha"
  fi
  rm -rf "$SYS/python"   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
  "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python"
fi
ok "Python"

# ——— 3/6 La transcription de la voix ———
E 3 "La transcription de la voix" "2 à 5 minutes, environ 500 Mo la première fois"
if [ -x "$SYS/uv/uv" ]; then "$SYS/uv/uv" pip install --quiet --python "$SYS/python/bin/python3" faster-whisper numpy pillow
else "$SYS/python/bin/python3" -m pip install --quiet faster-whisper numpy pillow; fi
HF_HUB_DISABLE_SYMLINKS_WARNING=1 HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_VERBOSITY=error python3 -W ignore -c "import warnings; warnings.filterwarnings('ignore'); from huggingface_hub.utils import logging as l; l.set_verbosity_error(); from faster_whisper import WhisperModel
try: WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
except Exception: WhisperModel('small', device='cpu', compute_type='int8')" 2>/dev/null
ok "Transcription"

# ——— 4/6 Le moteur vidéo ———
E 4 "Le moteur vidéo" "2 à 5 minutes"
(cd moteur && npm install --silent --no-fund --no-audit); ok "Remotion"
(cd moteur && npx remotion browser ensure >/dev/null 2>&1) && ok "Navigateur de rendu" || info "⚠️  Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul."
if command -v ffmpeg >/dev/null && [ ! -f "$SYS/bin/ffmpeg" ]; then ok "FFmpeg de ton ordinateur"
else
  # le moteur vidéo fournit FFmpeg : un raccourci suffit
  for n in ffmpeg ffprobe; do printf '#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nfor c in "$D"/moteur/node_modules/@remotion/compositor-*/%s; do exec "$c" "$@"; done\n' "$n" > "$SYS/bin/$n"; chmod +x "$SYS/bin/$n"; done
  ok "FFmpeg (fourni par le moteur vidéo)"
fi
if [ ! -f moteur/public/sons/pop.wav ]; then (cd outils && python3 sons.py ../moteur/public/sons >/dev/null && python3 musique_marche.py ../moteur/public/sons/marche.wav 120 >/dev/null); fi
[ -f moteur/public/musiques/liste.json ] || python3 outils/musiques.py moteur/public/musiques 120 >/dev/null
[ -f moteur/public/sons/vent.wav ] && [ -f moteur/public/sons/vagues.wav ] || python3 outils/ambiances.py moteur/public/sons >/dev/null
mkdir -p donnees/musiques; ok "Bruitages et 6 musiques"

# ——— 5/6 Claude Code ———
E 5 "Claude Code" "1 à 2 minutes"
if command -v claude >/dev/null; then ok "Claude Code"
else npm install -g --silent --no-fund --no-audit --prefix "$SYS/claude" @anthropic-ai/claude-code; ok "Claude Code"; fi
info "(la connexion à ton compte Claude se fera dans la page de Clap)"

# ——— 6/6 La vérification et l'application ———
E 6 "Vérification et icônes" "1 à 2 minutes"
python3 outils/comptes.py preparer >/dev/null; ok "Ton premier compte"
info "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
if python3 outils/moteur.py --reparer >/dev/null 2>&1; then ok "Moteur vidéo vérifié (vidéo d'essai réussie)"
else info "⚠️  Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant."; fi
mkdir -p donnees/comptes
ln -sfn ".clap/donnees/comptes" "$DEST/Mes vidéos Clap" 2>/dev/null || true
if [ "$OS" = darwin ]; then
  # une vraie application « Clap » (avec son icône) dans ~/Applications, à garder dans le Dock, et son alias sur le Bureau
  APP="${CLAP_APPLICATIONS:-$HOME/Applications}/Clap.app"
  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
  cp -f app/images/clap.icns "$APP/Contents/Resources/clap.icns"
  cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Clap</string><key>CFBundleDisplayName</key><string>Clap</string>
<key>CFBundleIdentifier</key><string>local.clap.atelier</string><key>CFBundleVersion</key><string>1</string>
<key>CFBundlePackageType</key><string>APPL</string><key>CFBundleExecutable</key><string>Clap</string>
<key>CFBundleIconFile</key><string>clap</string><key>LSMinimumSystemVersion</key><string>10.13</string>
</dict></plist>
PLIST
  printf '#!/bin/bash\n# Ouvre Clap (installé dans %s)\nexec /bin/bash %q --cache\n' "$DEST" "$CLAP/lanceurs/lanceur.sh" > "$APP/Contents/MacOS/Clap"
  chmod +x "$APP/Contents/MacOS/Clap"; touch "$APP"
  LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
  [ -x "$LSR" ] && "$LSR" -f "$APP" >/dev/null 2>&1 || true
  [ -d "$HOME/Desktop" ] && ln -sfn "$APP" "$HOME/Desktop/Clap" 2>/dev/null || true
  ok "L'application Clap (Applications et Bureau)"
else
  # Linux : Clap dans le menu des applications et sur le Bureau
  A="${XDG_DATA_HOME:-$HOME/.local/share}/applications"; mkdir -p "$A"
  printf '[Desktop Entry]\nType=Application\nName=Clap\nComment=L’atelier de vidéos\nExec=/bin/bash "%s" --cache\nIcon=%s\nTerminal=false\nCategories=AudioVideo;\n' "$CLAP/lanceurs/lanceur.sh" "$CLAP/app/images/clap-192.png" > "$A/clap.desktop"
  B="$(command -v xdg-user-dir >/dev/null && xdg-user-dir DESKTOP || echo "$HOME/Desktop")"
  [ -d "$B" ] && cp -f "$A/clap.desktop" "$B/clap.desktop" && chmod +x "$B/clap.desktop" || true
  ok "Clap dans tes applications"
fi
python3 outils/mise_a_jour.py --racine >/dev/null || true
printf '{"version": "%s", "date": "%s"}\n' "$(tr -d '[:space:]' < VERSION)" "$(date '+%Y-%m-%dT%H:%M:%S')" > "$SYS/pret.json"
cp -f "$JOURNAL" donnees/installation.log 2>/dev/null || true
trap - ERR
echo
printf '\033[32m  🎉 C’est prêt : Clap s’ouvre dans sa fenêtre.\033[0m\n'
[ "$OS" = darwin ] && echo "  La prochaine fois : l'application Clap (Bureau, Launchpad ou Dock)." || echo "  La prochaine fois : Clap, dans tes applications."
proposer_suppression() {
  # le dossier téléchargé ne sert plus : on propose de le supprimer, jamais d'office ; seulement s'il ne contient que ce que Clap
  # y a mis (et le dossier « clap-… » qui l'entoure, s'il ne contient rien d'autre)
  [ -n "$PAQUET" ] && [ -d "$PAQUET" ] || return 0
  local cible p parent q r oui=0
  cible="$(reel "$PAQUET")"
  [ "$cible" = "$(reel "$DEST")" ] && return 0
  for p in "$cible"/* "$cible"/.[!.]*; do
    [ -e "$p" ] || continue
    case "$(basename "$p")" in "Installer Clap.command"|"Lancer Clap.command"|"Lis-moi.txt"|.DS_Store) ;; *) return 0 ;; esac
  done
  parent="$(dirname "$cible")"
  case "$(basename "$parent")" in clap-*) [ "$(ls -A "$parent" | grep -vc '^\.DS_Store$')" = 1 ] && cible="$parent" ;; esac
  case "$(reel "$DEST")/" in "$cible"/*) return 0 ;; esac
  [ "$cible" = "$(reel "$HOME")" ] && return 0
  q="Clap est installé dans $DEST. Le dossier téléchargé ne sert plus : $cible. Je le supprime ?"
  if [ "$OS" = darwin ] && command -v osascript >/dev/null; then
    r="$(osascript -e 'on run argv' -e 'display dialog (item 1 of argv) buttons {"Garder", "Supprimer"} default button "Garder" with title "Clap"' -e 'end run' "$q" 2>/dev/null || true)"
    case "$r" in *Supprimer*) oui=1 ;; esac
  elif [ -t 0 ]; then
    echo; read -r -t 300 -p "  $q (o puis Entrée pour le supprimer, Entrée pour le garder) " r || r=""
    case "$r" in o|O|oui|Oui|OUI) oui=1 ;; esac
  fi
  if [ "$oui" = 1 ]; then
    if rm -rf "$cible" 2>/dev/null; then ok "Dossier téléchargé supprimé"; else info "Je n'ai pas pu supprimer $cible : tu peux le mettre à la corbeille toi-même."; fi
  else info "Le dossier téléchargé est gardé : tu peux le supprimer quand tu veux, il ne sert plus."; fi
}
[ -n "${CLAP_SANS_LANCER:-}" ] || proposer_suppression || true
[ -n "${CLAP_SANS_LANCER:-}" ] || bash "$CLAP/lanceurs/lanceur.sh" --cache
