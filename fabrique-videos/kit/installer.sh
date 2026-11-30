#!/usr/bin/env bash
# Installe Clap tout seul (Mac et Linux) : rien à installer avant, aucun mot de passe administrateur.
# Ce qu'il télécharge (Node, Python, Claude Code, la transcription) va dans le dossier « systeme » de Clap ;
# ce qui existe déjà sur l'ordinateur (Node, Claude Code) est réutilisé. On peut le relancer sans risque.
set -euo pipefail
cd "$(dirname "$0")"
ICI="$(pwd)"; SYS="$ICI/systeme"; mkdir -p "$SYS/bin"
etape="la préparation"
trap 'echo; echo "❌ Ça n’a pas marché pendant : $etape."; echo "Vérifie ta connexion à Internet et relance « Installer Clap ». Si ça recommence, fais une capture de cette fenêtre."; exit 1' ERR
ok() { printf '  ✅ %s\n' "$1"; }
case "$(uname -s)" in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Sous Windows, double-clique sur « Installer Clap.bat »."; exit 1 ;; esac
case "$(uname -m)" in arm64|aarch64) ARCH=arm64 ;; x86_64|amd64) ARCH=x64 ;; *) echo "Processeur non reconnu : $(uname -m)"; exit 1 ;; esac
somme() { if command -v shasum >/dev/null; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }
telecharger() { curl -fL --retry 3 --progress-bar -o "$2" "$1"; }
[ "$OS" = darwin ] && xattr -dr com.apple.quarantine "$ICI" 2>/dev/null || true
echo "Installation de Clap : 5 à 15 minutes, environ 1 Go à télécharger la première fois. Ne ferme pas cette fenêtre."
echo

# Les outils de Clap passent avant ceux de l'ordinateur ; le lanceur relit ce fichier.
cat > "$SYS/env.sh" <<'ENV'
S="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
export PATH="$S/bin:$S/python/bin:$S/node/bin:$S/claude/bin:$PATH"
export HF_HOME="$S/modeles" UV_PYTHON_INSTALL_DIR="$S/pythons" UV_CACHE_DIR="$S/cache" PYTHONUTF8=1 PYTHONIOENCODING=utf-8
ENV
source "$SYS/env.sh"

etape="Node (le moteur de la page et des vidéos)"
if [ -x "$SYS/node/bin/node" ]; then ok "Node"
elif command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]; then ok "Node de ton ordinateur ($(node -v))"
else
  echo "Node…"; BASE=https://nodejs.org/dist/latest-v22.x
  telecharger "$BASE/SHASUMS256.txt" "$SYS/node.sha"
  NOM=$(grep -E "node-v[0-9.]+-$OS-$ARCH\.tar\.gz$" "$SYS/node.sha" | awk '{print $2}' | head -1)
  ATTENDU=$(grep " $NOM\$" "$SYS/node.sha" | awk '{print $1}')
  telecharger "$BASE/$NOM" "$SYS/node.tar.gz"
  [ "$(somme "$SYS/node.tar.gz")" = "$ATTENDU" ] || { echo "Le fichier de Node est abîmé : relance l'installation."; exit 1; }
  rm -rf "$SYS/node"; mkdir "$SYS/node"; tar -xzf "$SYS/node.tar.gz" -C "$SYS/node" --strip-components 1; rm -f "$SYS/node.tar.gz" "$SYS/node.sha"
  ok "Node"
fi

etape="Python"
if [ ! -x "$SYS/python/bin/python3" ]; then
  echo "Python…"
  case "$OS-$ARCH" in darwin-arm64) T=aarch64-apple-darwin ;; darwin-x64) T=x86_64-apple-darwin ;; linux-arm64) T=aarch64-unknown-linux-gnu ;; linux-x64) T=x86_64-unknown-linux-gnu ;; esac
  U="https://github.com/astral-sh/uv/releases/latest/download/uv-$T.tar.gz"
  telecharger "$U" "$SYS/uv.tar.gz"; telecharger "$U.sha256" "$SYS/uv.sha"
  [ "$(somme "$SYS/uv.tar.gz")" = "$(cut -d' ' -f1 "$SYS/uv.sha")" ] || { echo "Le fichier de Python est abîmé : relance l'installation."; exit 1; }
  rm -rf "$SYS/uv"; mkdir "$SYS/uv"; tar -xzf "$SYS/uv.tar.gz" -C "$SYS/uv" --strip-components 1; rm -f "$SYS/uv.tar.gz" "$SYS/uv.sha"
  "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python"
fi
ok "Python"

etape="la transcription (faster-whisper) et les images (Pillow)"
echo "Transcription (environ 500 Mo la première fois)…"
"$SYS/uv/uv" pip install --quiet --python "$SYS/python/bin/python3" faster-whisper numpy pillow
python3 -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')" 2>/dev/null
ok "Transcription"

etape="le moteur vidéo (Remotion)"
echo "Moteur vidéo…"; (cd moteur && npm install --silent --no-fund --no-audit); ok "Remotion"
(cd moteur && npx remotion browser ensure >/dev/null 2>&1) && ok "Navigateur de rendu" || echo "  ⚠️  Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul."
if command -v ffmpeg >/dev/null && [ ! -f "$SYS/bin/ffmpeg" ]; then ok "FFmpeg de ton ordinateur"
else
  # le moteur vidéo fournit FFmpeg : un raccourci suffit
  for n in ffmpeg ffprobe; do printf '#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nfor c in "$D"/moteur/node_modules/@remotion/compositor-*/%s; do exec "$c" "$@"; done\n' "$n" > "$SYS/bin/$n"; chmod +x "$SYS/bin/$n"; done
  ok "FFmpeg (fourni par le moteur vidéo)"
fi

etape="Claude Code"
if command -v claude >/dev/null; then ok "Claude Code"
else echo "Claude Code…"; npm install -g --silent --no-fund --no-audit --prefix "$SYS/claude" @anthropic-ai/claude-code; ok "Claude Code"; fi

etape="les bruitages et les musiques"
if [ ! -f moteur/public/sons/pop.wav ]; then (cd outils && python3 sons.py ../moteur/public/sons >/dev/null && python3 musique_marche.py ../moteur/public/sons/marche.wav 120 >/dev/null); fi
[ -f moteur/public/musiques/liste.json ] || python3 outils/musiques.py moteur/public/musiques 120 >/dev/null
[ -f moteur/public/sons/vent.wav ] && [ -f moteur/public/sons/vagues.wav ] || python3 outils/ambiances.py moteur/public/sons >/dev/null
mkdir -p donnees/musiques; ok "Bruitages et 6 musiques"
etape="ton premier compte"
python3 outils/comptes.py preparer >/dev/null; ok "Ton premier compte"
etape="la vérification du moteur vidéo"
echo "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
if python3 outils/moteur.py --reparer >/dev/null 2>&1; then ok "Moteur vidéo vérifié (vidéo d'essai réussie)"
else echo "  ⚠️  Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant."; fi
chmod +x "Lancer Clap.command" "Installer Clap.command" 2>/dev/null || true
trap - ERR
echo; echo "🎉 C'est prêt. Double-clique sur « Lancer Clap » (tu peux fermer cette fenêtre)."
