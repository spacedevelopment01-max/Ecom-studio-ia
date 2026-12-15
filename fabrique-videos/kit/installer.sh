#!/usr/bin/env bash
# Installe Clap tout seul (Mac et Linux) : rien à installer avant, aucune question, aucun mot de passe administrateur.
# Lancé par « Installer Clap » (ou par « Lancer Clap » quand il manque quelque chose). On peut le relancer sans risque : ce qui
# est déjà là est gardé, et il reprend où il s'était arrêté.
# Depuis 2.33, « Installer Clap » contient tout Clap : il sort son archive dans un dossier temporaire et lance ce fichier depuis
# là (CLAP_PAQUET = le chemin de « Installer Clap », dans le dossier téléchargé). Clap s'installe dans ton dossier personnel
# (~/Clap) : il ne bouge plus ; à la fin, l'installation propose de supprimer le dossier téléchargé. Ce qu'il télécharge (Node,
# Python, Claude Code, la transcription) va dans .clap/systeme.
# 3.29 : sur Mac, Clap a toujours son Node et son Claude Code à lui (ceux de l'ordinateur ne sont plus réutilisés : l'icône de
# Clap et le démarrage avec l'ordinateur ne les voient pas, et Clap ne s'ouvrait alors jamais). « installer.sh --outils » :
# seulement ces outils (Node, Claude Code, raccourcis FFmpeg), sans fenêtre ni question : le lanceur s'en sert pour compléter
# en coulisses une installation d'avant 3.29.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"; SRC_CLIENT="$(dirname "$SRC")"
OUTILS=0; for a; do case "$a" in --outils) OUTILS=1 ;; esac; done
# une installation d'avant 2.32 (tout à la racine du dossier) : le lanceur la range d'abord dans « .clap », puis relance l'installation
if [ "$(basename "$SRC")" != ".clap" ] && [ -f "$SRC/app/serveur.mjs" ] && [ -f "$SRC/lanceurs/lanceur.sh" ]; then exec bash "$SRC/lanceurs/lanceur.sh"; fi
# le dossier où l'utilisateur a décompressé Clap (« Installer Clap » autonome) : il ne sert plus après l'installation
PAQUET=""; [ -n "${CLAP_PAQUET:-}" ] && PAQUET="$(cd "$(dirname "$CLAP_PAQUET")" 2>/dev/null && pwd)" || true
unset CLAP_PAQUET   # Clap, lancé à la fin, n'en hérite pas
JOURNAL="${TMPDIR:-/tmp}/clap-installation.log"
# 3.29 : « --outils » tourne sans fenêtre : son journal va directement dans les données de Clap, pour le support
if [ "$OUTILS" = 1 ]; then JOURNAL="${TMPDIR:-/tmp}/clap-outils.log"; if [ -d "$SRC/donnees" ]; then JOURNAL="$SRC/donnees/installation-outils.log"; fi; fi
exec > >(tee "$JOURNAL") 2>&1
etape="1/6 (la préparation)"; conseil=""; VERROU=""; A_MOI=0
# 3.29 : après une réparation (lancée par Clap ou par « Lancer Clap »), il n'y a plus d'« Installer Clap » : on ne le cite que s'il est là
if [ -n "$PAQUET" ] && [ -f "$PAQUET/Installer Clap.command" ]; then relance="double-clique de nouveau sur « Installer Clap »"
else relance="rouvre Clap (ou double-clique sur « Lancer Clap », dans ton dossier Clap)"; fi
trap 'echo; echo "❌ Ça n’a pas marché à l’étape $etape."; case "$conseil" in
  disque) echo "   Il faut environ 2,5 Go libres sur ton disque. Fais de la place, puis $relance.";;
  copie) echo "   Vérifie qu’il reste de la place sur ton disque (environ 2,5 Go), puis $relance.";;
  macos) echo "   Clap a besoin de macOS 13 (Ventura) ou plus récent. Mets ton Mac à jour (menu Pomme, « Préférences Système », puis « Mise à jour de logiciels »), puis $relance."
    echo "   Si ton Mac ne propose pas macOS 13, il est trop ancien pour Clap : écris-nous à shortsclap@gmail.com";;
  ordinateur) echo "   Ce n’est pas ta connexion à Internet. Redémarre ton ordinateur, puis $relance.";;
  *) echo "   Vérifie ta connexion à Internet, puis $relance : je reprends où je me suis arrêté.";; esac
  if [ "$conseil" != macos ]; then echo "   Si ça recommence, écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL"; fi
  echo; if [ "$OUTILS" != 1 ]; then read -r -p "Appuie sur Entrée pour fermer. " _ || true; fi; exit 1' ERR
E() { echo; printf '\033[33m%s/6  %s\033[0m  \033[2m(%s)\033[0m\n' "$1" "$2" "$3"; etape="$1/6 ($2)"; }
ok() { printf '     ✅ %s\n' "$1"; }
info() { printf '     %s\n' "$1"; }
case "$(uname -s)" in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Sous Windows, double-clique sur « Installer Clap.bat »."; exit 1 ;; esac
case "$(uname -m)" in arm64|aarch64) ARCH=arm64 ;; x86_64|amd64) ARCH=x64 ;; *) echo "Processeur non reconnu : $(uname -m)"; exit 1 ;; esac
somme() { if command -v shasum >/dev/null; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }
# 3.29 : un téléchargement ne peut plus bloquer l'installation pour toujours (délai de connexion, débit minimal pendant une
# minute), une coupure courte est réessayée (3 essais), et un échec passe par le message d'erreur : sans « return 1 », « set -e »
# arrêtait tout ici, dans la fonction, avant le message « Vérifie ta connexion » (le client ne lisait qu'une erreur en anglais).
CURL_PLUS=""; case "$(curl --help all 2>/dev/null || true)" in *--retry-connrefused*) CURL_PLUS="--retry-connrefused" ;; esac
telecharger() {
  local k
  for k in 1 2 3; do
    # shellcheck disable=SC2086
    if curl -fL --connect-timeout 20 --speed-limit 1000 --speed-time 60 --retry 3 --retry-delay 3 $CURL_PLUS --progress-bar -o "$2" "$1"; then return 0; fi
    rm -f "$2" 2>/dev/null || true
    if [ "$k" != 3 ]; then info "Le téléchargement s'est interrompu : je réessaie ($((k + 1))/3)…"; sleep 5; fi
  done
  return 1
}
# 3.29 : une seule installation à la fois dans ce dossier (deux fenêtres « Installer Clap », ou une réparation en coulisses
# pendant une réinstallation, se marchaient dessus). La seconde attend la première ; un verrou abandonné (fenêtre fermée,
# ordinateur éteint) est repris. Si le verrou ne peut pas se poser, l'installation continue sans lui, comme avant.
prendre_verrou() {
  local autre qui debut vide=0 dit=0
  mkdir -p "$CLAP/systeme" 2>/dev/null || return 0
  debut=$(date +%s)
  while ! mkdir "$VERROU" 2>/dev/null; do
    [ -d "$VERROU" ] || return 0
    autre="$(cat "$VERROU/pid" 2>/dev/null || true)"; qui=""
    case "$autre" in ''|*[!0-9]*) autre="" ;; esac
    if [ -n "$autre" ] && kill -0 "$autre" 2>/dev/null; then qui="$(ps -p "$autre" -o command= 2>/dev/null || true)"; fi
    case "$qui" in
      *installer.sh*)
        vide=0
        if [ "$OUTILS" = 1 ]; then return 1; fi   # la réparation en coulisses laisse faire l'installation en cours
        if [ "$dit" = 0 ]; then info "Une autre installation de Clap est déjà en cours : j'attends qu'elle finisse…"; dit=1; fi
        if [ $(( $(date +%s) - debut )) -gt 2400 ]; then return 0; fi ;;
      *)
        # personne derrière ce verrou ; trois regards (une installation qui vient de le poser y écrit d'abord son numéro)
        vide=$((vide + 1))
        if [ "$vide" -ge 3 ]; then rm -rf "$VERROU" 2>/dev/null || return 0; fi ;;
    esac
    sleep 2
  done
  echo "$$" > "$VERROU/pid" 2>/dev/null || true
  A_MOI=1
}
liberer_verrou() { if [ "$A_MOI" = 1 ] && [ -n "$VERROU" ]; then rm -rf "$VERROU" 2>/dev/null || true; A_MOI=0; fi; }
trap 'liberer_verrou' EXIT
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
# 3.29 : la version de macOS. Le navigateur du moteur vidéo et Claude Code sont faits pour macOS 13 ou plus récent (Node : macOS
# 11). Une première installation sur un Mac plus ancien s'arrête ici, avec une phrase claire, au lieu d'échouer plus loin sans
# explication ; une installation déjà faite n'est jamais bloquée, seulement prévenue. Version illisible : on continue, comme avant.
if [ "$OS" = darwin ] && [ -z "${CLAP_SANS_CONTROLE_MACOS:-}" ]; then
  MACOS="$(sw_vers -productVersion 2>/dev/null || true)"; MAJ="${MACOS%%.*}"
  case "$MAJ" in ''|*[!0-9]*) MAJ="" ;; esac
  case "$MACOS" in 10.16|10.16.*) MAJ="" ;; esac   # un macOS 11 ou plus récent qui se présente à l'ancienne : on ne peut rien en conclure
  if [ -n "$MAJ" ] && [ "$MAJ" -lt 13 ]; then
    if [ ! -f "$CLAP/systeme/pret.json" ]; then conseil=macos; echo "Ton Mac est sous macOS $MACOS."; false; fi
    info "⚠️  Ton Mac est sous macOS $MACOS : Clap est prévu pour macOS 13 ou plus récent. Mets ton Mac à jour dès que tu peux."
  fi
fi
mkdir -p "$DEST"
VERROU="$CLAP/systeme/installation.verrou"
if ! prendre_verrou; then exit 0; fi   # (seulement avec --outils) une installation est en cours : c'est elle qui s'en occupe
libre=$(df -Pk "$DEST" | awk 'NR==2 {print $4}')
if [ -n "$libre" ] && [ "$libre" -lt 2600000 ] && [ ! -f "$CLAP/systeme/pret.json" ]; then conseil=disque; echo "Il reste $((libre / 1024)) Mo libres."; false; fi
if [ "$(reel "$DEST")" != "$(reel "$SRC_CLIENT")" ]; then
  info "Je range Clap dans $DEST"
  mkdir -p "$CLAP"
  # le code : remplacé ; tes données (si Clap était déjà là) : jamais écrasées
  conseil=copie
  (cd "$SRC" && tar cf - --exclude=./donnees --exclude=./systeme --exclude=./installe-ailleurs.txt .) | (cd "$CLAP" && tar xf -)
  # 3.29 : la copie est vérifiée sur le disque. Avec le bash des Mac (3.2), une copie ratée (disque plein, dossier protégé) ne
  # s'arrêtait pas ici : l'installation continuait avec un Clap incomplet, ou avec l'ancienne version.
  if ! cmp -s "$SRC/VERSION" "$CLAP/VERSION" || [ ! -f "$CLAP/lanceurs/lanceur.sh" ] || [ ! -f "$CLAP/outils/moteur.py" ]; then
    echo "Clap n'a pas pu se copier dans $DEST."; false
  fi
  conseil=""
  mkdir -p "$CLAP/donnees"; cp -Rn "$SRC/donnees/." "$CLAP/donnees/" 2>/dev/null || true
  # 3.29 : le modèle d'une nouvelle chaîne suit la version, comme après une mise à jour (ce n'est pas une donnée du client)
  if [ -f "$SRC/donnees/etat-depart.json" ]; then cp -f "$SRC/donnees/etat-depart.json" "$CLAP/donnees/etat-depart.json" 2>/dev/null || true; fi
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
# 3.29 : les certificats de l'ordinateur pour uv et pour Node (un antivirus ou un réseau d'entreprise qui inspecte les
# connexions faisait refuser tous leurs téléchargements) ; NODE_USE_SYSTEM_CA est lu par Node 22.19 et plus récent, ignoré
# sans erreur par un Node plus ancien (jamais NODE_OPTIONS : un Node qui ne connaît pas une option refuse de démarrer).
# Écrit à côté puis mis en place d'un coup : un lanceur qui le lit au même moment ne lit jamais un fichier à moitié écrit.
cat > "$SYS/env.sh.tmp" <<'ENV'
S="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
export PATH="$S/bin:$S/python/bin:$S/node/bin:$S/claude/bin:$PATH"
export HF_HOME="$S/modeles" UV_PYTHON_INSTALL_DIR="$S/pythons" UV_CACHE_DIR="$S/cache" PYTHONUTF8=1 PYTHONIOENCODING=utf-8
export UV_SYSTEM_CERTS="${UV_SYSTEM_CERTS:-1}" UV_NATIVE_TLS="${UV_NATIVE_TLS:-1}" NODE_USE_SYSTEM_CA="${NODE_USE_SYSTEM_CA:-1}"
ENV
mv -f "$SYS/env.sh.tmp" "$SYS/env.sh"
# shellcheck disable=SC1091
source "$SYS/env.sh"
ok "Clap est rangé dans $DEST"

# ——— les outils de Clap (3.29 : en fonctions, pour « --outils ») ; chaque commande qui peut échouer rend la main avec
# « return 1 », pour que l'échec passe par le message d'erreur (voir telecharger) ———
node_complet() { [ -x "$SYS/node/bin/node" ] && "$SYS/node/bin/node" "$SYS/node/lib/node_modules/npm/bin/npm-cli.js" -v >/dev/null 2>&1; }
installer_node() {
  local B NOM ATTENDU
  # 3.29 : Node n'est « là » que s'il répond avec son npm (un Node à moitié sorti, fenêtre fermée en route, était pris pour complet)
  if node_complet; then ok "Node"; return 0; fi
  # Linux seulement : le Node de l'ordinateur suffit, comme avant. Sur Mac, jamais (voir en haut du fichier).
  if [ "$OS" != darwin ] && [ ! -e "$SYS/node" ] && command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 18 ]; then
    ok "Node de ton ordinateur ($(node -v))"; return 0
  fi
  info "Node…"; B=https://nodejs.org/dist/latest-v22.x
  telecharger "$B/SHASUMS256.txt" "$SYS/node.sha" || return 1
  NOM=$(grep -E "node-v[0-9.]+-$OS-$ARCH\.tar\.gz$" "$SYS/node.sha" | awk '{print $2}' | head -1) || return 1
  [ -n "$NOM" ] || return 1
  ATTENDU=$(grep " $NOM\$" "$SYS/node.sha" | awk '{print $1}') || return 1
  telecharger "$B/$NOM" "$SYS/node.tar.gz" || return 1
  [ "$(somme "$SYS/node.tar.gz")" = "$ATTENDU" ] || { echo "Le fichier de Node est abîmé."; return 1; }
  # 3.29 : sorti à côté, essayé, puis mis en place d'un coup
  rm -rf "$SYS/node.tmp" || return 1
  mkdir "$SYS/node.tmp" || return 1
  tar -xzf "$SYS/node.tar.gz" -C "$SYS/node.tmp" --strip-components 1 || return 1
  "$SYS/node.tmp/bin/node" -v >/dev/null 2>&1 || { conseil=ordinateur; echo "Node ne démarre pas sur cet ordinateur."; return 1; }
  rm -rf "$SYS/node" || return 1
  mv "$SYS/node.tmp" "$SYS/node" || return 1
  rm -f "$SYS/node.tar.gz" "$SYS/node.sha" || true
  ok "Node"
}
installer_claude() {
  # 3.29 : Claude Code dans le dossier de Clap. Installé à côté puis mis en place d'un coup : Clap, s'il tourne pendant ce temps,
  # ne tombe jamais sur un Claude Code à moitié installé.
  if [ -x "$SYS/claude/bin/claude" ] && "$SYS/claude/bin/claude" --version >/dev/null 2>&1 </dev/null; then ok "Claude Code"; return 0; fi
  # Linux seulement : celui de l'ordinateur suffit, comme avant
  if [ "$OS" != darwin ] && [ ! -e "$SYS/claude" ] && command -v claude >/dev/null; then ok "Claude Code"; return 0; fi
  rm -rf "$SYS/claude.tmp" || return 1
  if ! npm install -g --loglevel=error --no-progress --no-update-notifier --no-fund --no-audit --prefix "$SYS/claude.tmp" @anthropic-ai/claude-code >/dev/null || [ ! -e "$SYS/claude.tmp/bin/claude" ]; then
    rm -rf "$SYS/claude.tmp" 2>/dev/null || true
    # celui qui est déjà là est gardé, comme avant (une réparation sans Internet ne bloque pas pour lui)
    if [ -x "$SYS/claude/bin/claude" ]; then ok "Claude Code"; return 0; fi
    echo "Claude Code ne s'est pas installé."; return 1
  fi
  rm -rf "$SYS/claude" || return 1
  mv "$SYS/claude.tmp" "$SYS/claude" || return 1
  ok "Claude Code"
}
raccourcis_ffmpeg() {
  # le moteur vidéo fournit FFmpeg : un raccourci suffit. 3.29 : avec le dossier de ses bibliothèques, comme le moteur vidéo le
  # fait lui-même sur Mac quand il lance son FFmpeg (sans effet ailleurs)
  local n
  for n in ffmpeg ffprobe; do
    printf '#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nfor c in "$D"/moteur/node_modules/@remotion/compositor-*/%s; do\n  d="$(dirname "$c")"; DYLD_LIBRARY_PATH="$d${DYLD_LIBRARY_PATH:+:$DYLD_LIBRARY_PATH}"; export DYLD_LIBRARY_PATH\n  exec "$c" "$@"\ndone\n' "$n" > "$SYS/bin/$n" || return 1
    chmod +x "$SYS/bin/$n" || return 1
  done
}
if [ "$OUTILS" = 1 ]; then
  # 3.29 : seulement les outils de Clap, sans rien demander (voir en haut du fichier)
  etape="2/6 (Node)"; installer_node
  etape="5/6 (Claude Code)"; installer_claude
  if [ "$OS" = darwin ] && ls moteur/node_modules/@remotion/compositor-*/ffmpeg >/dev/null 2>&1; then raccourcis_ffmpeg; fi
  trap - ERR
  exit 0
fi

# ——— 2/6 Node et Python ———
E 2 "Node et Python" "1 à 3 minutes"
installer_node
if ! "$SYS/python/bin/python3" -c "import sys" >/dev/null 2>&1; then
  info "Python…"
  # 3.29 : comme pour Node, l'outil n'est « là » que s'il répond, et il est sorti à côté puis mis en place d'un coup
  if ! "$SYS/uv/uv" --version >/dev/null 2>&1; then
    case "$OS-$ARCH" in darwin-arm64) T=aarch64-apple-darwin ;; darwin-x64) T=x86_64-apple-darwin ;; linux-arm64) T=aarch64-unknown-linux-gnu ;; linux-x64) T=x86_64-unknown-linux-gnu ;; esac
    U="https://github.com/astral-sh/uv/releases/latest/download/uv-$T.tar.gz"
    telecharger "$U" "$SYS/uv.tar.gz"; telecharger "$U.sha256" "$SYS/uv.sha"
    [ "$(somme "$SYS/uv.tar.gz")" = "$(cut -d' ' -f1 "$SYS/uv.sha")" ] || { echo "Le fichier de Python est abîmé."; false; }
    rm -rf "$SYS/uv.tmp"; mkdir "$SYS/uv.tmp"; tar -xzf "$SYS/uv.tar.gz" -C "$SYS/uv.tmp" --strip-components 1
    "$SYS/uv.tmp/uv" --version >/dev/null 2>&1 || { conseil=ordinateur; echo "L'outil qui installe Python ne démarre pas sur cet ordinateur."; false; }
    rm -rf "$SYS/uv"; mv "$SYS/uv.tmp" "$SYS/uv"; rm -f "$SYS/uv.tar.gz" "$SYS/uv.sha"
  fi
  rm -rf "$SYS/python"   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
  # 3.29 : le Python de Clap est téléchargé par uv, jamais pris sur l'ordinateur (Homebrew, conda… : une mise à jour ou une
  # désinstallation de leur côté cassait Clap) ; si ce téléchargement-là ne passe pas, comme avant
  if ! UV_PYTHON_PREFERENCE=only-managed "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python" 2>/dev/null; then
    rm -rf "$SYS/python"; "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python"
  fi
fi
ok "Python"

# ——— 3/6 La transcription de la voix ———
E 3 "La transcription de la voix" "2 à 5 minutes, environ 500 Mo la première fois"
# 3.29 : seulement des paquets tout faits (« --only-binary ») : sur un Mac Apple Silicon sous macOS 11 à 13, le paquet « av »
# le plus récent n'existe tout fait que pour macOS 14 ; sans cette option, l'installation essayait de le compiler (il faut des
# outils de développeur) et échouait à chaque fois. Avec elle, la version précédente, toute faite, est prise.
# Si cette façon-là échoue (un ordinateur pour lequel un paquet n'existe pas tout fait) : comme avant, sans l'option.
if [ -x "$SYS/uv/uv" ]; then
  if ! "$SYS/uv/uv" pip install --quiet --only-binary :all: --python "$SYS/python/bin/python3" faster-whisper numpy pillow truststore 2>/dev/null; then
    "$SYS/uv/uv" pip install --quiet --python "$SYS/python/bin/python3" faster-whisper numpy pillow truststore
  fi
elif ! "$SYS/python/bin/python3" -m pip install --quiet --only-binary :all: faster-whisper numpy pillow truststore 2>/dev/null; then
  "$SYS/python/bin/python3" -m pip install --quiet faster-whisper numpy pillow truststore
fi
# 3.29 : Hugging Face, puis la copie de secours de Clap ; l'outil dit en clair ce qui bloque
conseil="internet"; code=0
python3 -W ignore outils/transcription.py --preparer || code=$?
if [ "$code" != 0 ]; then
  # 3.29 : code 3 = le modèle est téléchargé mais ne démarre pas : ce n'est pas la connexion
  if [ "$code" = 3 ]; then conseil=ordinateur; fi
  false
fi
conseil=""
ok "Transcription"

# ——— 4/6 Le moteur vidéo ———
E 4 "Le moteur vidéo" "2 à 5 minutes"
# 3.29 : en cas d'échec, npm dit pourquoi (avec « --silent », la capture d'écran du client ne montrait aucune cause), et
# « ✅ Remotion » ne s'écrit plus après un échec : avec le bash des Mac (3.2), l'installation continuait ici sans le voir.
# Elle continue toujours (Clap refait cette étape tout seul, à la vérification ci-dessous puis à son ouverture), mais elle le dit.
if (cd moteur && npm install --loglevel=error --no-progress --no-update-notifier --no-fund --no-audit >/dev/null); then ok "Remotion"
else info "⚠️  Le moteur vidéo ne s'est pas installé entièrement : Clap le refera tout seul."; fi
(cd moteur && npx remotion browser ensure >/dev/null 2>&1) && ok "Navigateur de rendu" || info "⚠️  Le navigateur de rendu n'a pas pu se télécharger : Clap le refera tout seul."
# 3.29 : sur Mac, toujours le FFmpeg du moteur vidéo (celui de l'ordinateur n'est pas vu par l'icône de Clap)
if [ "$OS" != darwin ] && command -v ffmpeg >/dev/null && [ ! -f "$SYS/bin/ffmpeg" ]; then ok "FFmpeg de ton ordinateur"
else
  raccourcis_ffmpeg
  ok "FFmpeg (fourni par le moteur vidéo)"
fi
if [ ! -f moteur/public/sons/pop.wav ]; then (cd outils && python3 sons.py ../moteur/public/sons >/dev/null && python3 musique_marche.py ../moteur/public/sons/marche.wav 120 >/dev/null); fi
[ -f moteur/public/musiques/liste.json ] || python3 outils/musiques.py moteur/public/musiques 120 >/dev/null
[ -f moteur/public/sons/vent.wav ] && [ -f moteur/public/sons/vagues.wav ] || python3 outils/ambiances.py moteur/public/sons >/dev/null
mkdir -p donnees/musiques; ok "Bruitages et 6 musiques"

# ——— 5/6 Claude Code ———
E 5 "Claude Code" "1 à 2 minutes"
installer_claude
info "(la connexion à ton compte Claude se fera dans la page de Clap)"

# ——— 6/6 La vérification et l'application ———
E 6 "Vérification et icônes" "1 à 2 minutes"
python3 outils/comptes.py preparer >/dev/null; ok "Ton premier compte"
info "Vérification du moteur vidéo (une vraie vidéo d'essai d'une seconde)…"
if python3 outils/moteur.py --reparer >/dev/null 2>&1; then ok "Moteur vidéo vérifié (vidéo d'essai réussie)"
else
  info "⚠️  Le moteur vidéo n'est pas encore prêt : Clap finira de le réparer tout seul à son ouverture, et ne paiera aucune voix avant."
  # 3.29 : la raison, pour le support (elle n'était écrite nulle part dans cette fenêtre)
  raison="$(python3 -c 'import json; print(" ".join(str(json.load(open("donnees/moteur.json", encoding="utf-8")).get("erreur") or "").split())[:300])' 2>/dev/null || true)"
  if [ -n "$raison" ]; then info "   (pour le support : $raison)"; fi
fi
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
<key>CFBundleIconFile</key><string>clap</string><key>LSMinimumSystemVersion</key><string>11.0</string>
</dict></plist>
PLIST
  # 3.29 : si le dossier de Clap a été déplacé, renommé ou supprimé, l'application le dit (avant : rien ne se passait)
  {
    printf '#!/bin/bash\n# Ouvre Clap (installé dans %s)\nL=%q\n' "$DEST" "$CLAP/lanceurs/lanceur.sh"
    cat <<'APPLI'
if [ ! -f "$L" ]; then
  D="$(cat "$HOME/Library/Application Support/Clap/emplacement.txt" 2>/dev/null)"
  if [ -n "$D" ] && [ -f "$D/.clap/lanceurs/lanceur.sh" ]; then L="$D/.clap/lanceurs/lanceur.sh"
  else
    M="Je ne trouve plus le dossier de Clap ($(dirname "$(dirname "$(dirname "$L")")")). S’il a été déplacé ou renommé, ouvre-le et double-clique sur « Lancer Clap » : je remets tout en ordre."
    osascript -e 'on run argv' -e 'try' -e 'activate' -e 'end try' -e 'display dialog (item 1 of argv) buttons {"OK"} default button "OK" with title "Clap" with icon caution' -e 'end run' "$M" >/dev/null 2>&1
    exit 1
  fi
fi
exec /bin/bash "$L" --cache
APPLI
  } > "$APP/Contents/MacOS/Clap"
  chmod +x "$APP/Contents/MacOS/Clap"; touch "$APP"
  LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
  [ -x "$LSR" ] && "$LSR" -f "$APP" >/dev/null 2>&1 || true
  if [ -d "$HOME/Desktop" ]; then
    BUREAU="$HOME/Desktop/Clap"
    # 3.29 : un vrai dossier « Clap » sur le Bureau (le fichier téléchargé, décompressé là) : l'alias se pose à côté, sous le nom
    # « Clap.app » ; avant, il tombait DANS ce dossier (pas d'icône sur le Bureau, et le dossier n'était plus proposé à la suppression)
    if [ -d "$BUREAU" ] && [ ! -L "$BUREAU" ]; then
      if [ -L "$BUREAU/Clap.app" ]; then rm -f "$BUREAU/Clap.app" 2>/dev/null || true; fi
      BUREAU="$HOME/Desktop/Clap.app"
    fi
    if [ -L "$BUREAU" ] || [ ! -e "$BUREAU" ]; then ln -sfn "$APP" "$BUREAU" 2>/dev/null || true; fi
  fi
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
liberer_verrou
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
    # 3.29 : la question passe devant les autres fenêtres, et n'attend pas plus de 2 minutes (sans réponse : le dossier est gardé)
    r="$(osascript -e 'on run argv' -e 'try' -e 'activate' -e 'end try' -e 'display dialog (item 1 of argv) buttons {"Garder", "Supprimer"} default button "Garder" with title "Clap" giving up after 120' -e 'end run' "$q" 2>/dev/null || true)"
    case "$r" in *Supprimer*) oui=1 ;; esac
  elif [ -t 0 ]; then
    echo; read -r -t 300 -p "  $q (o puis Entrée pour le supprimer, Entrée pour le garder) " r || r=""
    case "$r" in o|O|oui|Oui|OUI) oui=1 ;; esac
  fi
  if [ "$oui" = 1 ]; then
    if rm -rf "$cible" 2>/dev/null; then ok "Dossier téléchargé supprimé"; else info "Je n'ai pas pu supprimer $cible : tu peux le mettre à la corbeille toi-même."; fi
  else info "Le dossier téléchargé est gardé : tu peux le supprimer quand tu veux, il ne sert plus."; fi
}
# 3.29 : Clap s'ouvre d'abord, la question sur le dossier téléchargé vient ensuite (avant, « Clap s'ouvre » était écrit, puis
# rien ne s'ouvrait tant que la question, parfois cachée derrière une fenêtre, n'avait pas de réponse)
[ -n "${CLAP_SANS_LANCER:-}" ] || bash "$CLAP/lanceurs/lanceur.sh" --cache || true
[ -n "${CLAP_SANS_LANCER:-}" ] || proposer_suppression || true
