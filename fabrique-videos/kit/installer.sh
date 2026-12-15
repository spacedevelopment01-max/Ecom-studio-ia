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
# 3.29 : le journal va dans un dossier à toi seul (avant : un nom fixe dans le dossier temporaire, que tous les comptes de
# l'ordinateur partagent sous Linux). S'il ne peut pas se créer : un dossier temporaire privé, au nom tiré au hasard.
case "$(uname -s)" in Darwin) JDIR="${HOME:-}/Library/Logs/Clap" ;; *) JDIR="${XDG_STATE_HOME:-${HOME:-}/.local/state}/clap" ;; esac
if ! (umask 077 && mkdir -p "$JDIR") 2>/dev/null || [ ! -w "$JDIR" ]; then JDIR="$(mktemp -d "${TMPDIR:-/tmp}/clap-journal-XXXXXX" 2>/dev/null)" || JDIR="${TMPDIR:-/tmp}"; fi
JOURNAL="$JDIR/installation.log"
# 3.29 : « --outils » tourne sans fenêtre : son journal va directement dans les données de Clap, pour le support
if [ "$OUTILS" = 1 ]; then JOURNAL="$JDIR/outils.log"; if [ -d "$SRC/donnees" ]; then JOURNAL="$SRC/donnees/installation-outils.log"; fi; fi
# (vidé, puis écrit « à la suite » : une ligne destinée au seul support peut ainsi y être ajoutée sans passer par la fenêtre)
: > "$JOURNAL" 2>/dev/null || true
exec > >(tee -a "$JOURNAL") 2>&1
etape="1/6 (la préparation)"; conseil=""; VERROU=""; A_MOI=0; BESOIN="2,5 Go"
liberer_verrou() { if [ "$A_MOI" = 1 ] && [ -n "$VERROU" ]; then rm -rf "$VERROU" 2>/dev/null || true; A_MOI=0; fi; }
case "$(uname -s)" in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Sous Windows, double-clique sur « Installer Clap.bat »."; exit 1 ;; esac
# 3.29 : après une réparation (lancée par Clap ou par « Lancer Clap »), il n'y a plus d'« Installer Clap » : on ne le cite que s'il est là
if [ -n "$PAQUET" ] && [ -f "$PAQUET/Installer Clap.command" ]; then relance="double-clique de nouveau sur « Installer Clap »"
else relance="rouvre Clap (ou double-clique sur « Lancer Clap », dans ton dossier Clap)"; fi
echec() {
  # 3.29 : le verrou est rendu AVANT d'attendre « Appuie sur Entrée ». Sinon le client qui fait ce que le message demande
  # (relancer, sans avoir d'abord fermé cette fenêtre) restait bloqué derrière une installation qui n'avançait plus.
  liberer_verrou
  echo; echo "❌ Ça n’a pas marché à l’étape $etape."
  case "$conseil" in
    disque) echo "   Il faut environ $BESOIN libres sur ton disque. Fais de la place, puis $relance.";;
    copie) echo "   Vérifie qu’il reste de la place sur ton disque (environ 2,5 Go), puis $relance.";;
    dossier) echo "   Ce n’est pas ta connexion à Internet : ton ordinateur m’interdit d’écrire dans ce dossier."
      if [ "$OS" = darwin ]; then echo "   Si ton Mac demande si le Terminal peut accéder à un dossier, clique « Autoriser », puis $relance."; fi;;
    macos) echo "   Clap a besoin de macOS 13 (Ventura) ou plus récent. Mets ton Mac à jour (menu Pomme, « Préférences Système », puis « Mise à jour de logiciels »), puis $relance."
      echo "   Si ton Mac ne propose pas macOS 13, il est trop ancien pour Clap : écris-nous à shortsclap@gmail.com";;
    ordinateur) echo "   Ce n’est pas ta connexion à Internet. Redémarre ton ordinateur, puis $relance.";;
    outil) echo "   Ce n’est pas ta connexion à Internet.";;
    paquet) echo "   Mets à la corbeille le dossier téléchargé, puis télécharge Clap de nouveau.";;
    curl) echo "   Installe-le (sous Ubuntu ou Debian : ouvre un Terminal, tape « sudo apt install curl », puis Entrée), puis $relance.";;
    *) echo "   Vérifie ta connexion à Internet, puis $relance : je reprends où je me suis arrêté.";; esac
  if [ "$conseil" = outil ]; then echo "   Écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL"
  elif [ "$conseil" != macos ]; then echo "   Si ça recommence, écris-nous à shortsclap@gmail.com avec une capture de cette fenêtre et le fichier $JOURNAL"; fi
  echo; if [ "$OUTILS" != 1 ]; then read -r -p "Appuie sur Entrée pour fermer. " _ || true; fi; exit 1
}
trap echec ERR
E() { echo; printf '\033[33m%s/6  %s\033[0m  \033[2m(%s)\033[0m\n' "$1" "$2" "$3"; etape="$1/6 ($2)"; }
ok() { printf '     ✅ %s\n' "$1"; }
info() { printf '     %s\n' "$1"; }
# 3.29 : les étapes qui téléchargent sans rien afficher le disent avant de commencer (avec une connexion lente, la fenêtre
# restait muette de longues minutes, et le client la fermait)
# une ligne pour le support seulement (ce qu'un outil a répondu, souvent en anglais) : dans le journal, jamais dans la fenêtre
pour_le_support() { printf '     (pour le support : %s)\n' "$1" >> "$JOURNAL" 2>/dev/null || true; }
SILENCE="rien ne s'affiche pendant ce temps, c'est normal : laisse cette fenêtre ouverte"
case "$(uname -m)" in arm64|aarch64) ARCH=arm64 ;; x86_64|amd64) ARCH=x64 ;; *) echo "Processeur non reconnu : $(uname -m)"; exit 1 ;; esac
# 3.29 : sur Mac, le processeur est demandé à l'ordinateur lui-même. « uname -m » répond « Intel » sur un Mac à puce Apple quand
# le Terminal est réglé sur « Ouvrir avec Rosetta » (ou après une migration depuis un Mac Intel) : Clap recevait alors des outils
# Intel, et celui qui le fait travailler avec ton compte Claude ne démarrait jamais (« C'est prêt », puis rien ne marchait).
puce_apple() { [ "$OS" = darwin ] && [ "$( { sysctl -n hw.optional.arm64 || /usr/sbin/sysctl -n hw.optional.arm64; } 2>/dev/null || true)" = 1 ]; }
if puce_apple; then ARCH=arm64; fi
CHANGE_PUCE=0
somme() { if command -v shasum >/dev/null; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }
# 3.29 : un téléchargement ne peut plus bloquer l'installation pour toujours (délai de connexion, débit minimal pendant une
# minute), une coupure courte est réessayée (3 essais), et un échec passe par le message d'erreur : sans « return 1 », « set -e »
# arrêtait tout ici, dans la fonction, avant le message « Vérifie ta connexion » (le client ne lisait qu'une erreur en anglais).
# Un essai coupé en route reprend où il s'était arrêté (« -C - ») au lieu de repartir de zéro ; l'empreinte du fichier est
# toujours contrôlée ensuite, et un fichier qui ne peut pas être repris proprement est retéléchargé en entier.
# Sans curl (certains Linux, Ubuntu compris, ne l'ont pas) : wget ; sans l'un ni l'autre, c'est dit dès la première étape.
TELECHARGEUR=""; CURL_PLUS=""
if command -v curl >/dev/null 2>&1; then
  TELECHARGEUR=curl; case "$(curl --help all 2>/dev/null || true)" in *--retry-connrefused*) CURL_PLUS="--retry-connrefused" ;; esac
elif command -v wget >/dev/null 2>&1; then TELECHARGEUR=wget; fi
telecharger() {
  local k c
  rm -f "$2" 2>/dev/null || true
  for k in 1 2 3; do
    c=0
    if [ "$TELECHARGEUR" = wget ]; then wget -q -c --tries=3 --timeout=60 -O "$2" "$1" || c=$?
    else
      # shellcheck disable=SC2086
      curl -fL --connect-timeout 20 --speed-limit 1000 --speed-time 60 --retry 3 --retry-delay 3 $CURL_PLUS --progress-bar -C - -o "$2" "$1" || c=$?
    fi
    if [ "$c" = 0 ]; then return 0; fi
    # ce qui est déjà arrivé n'est gardé que pour une coupure de la connexion ; pour toute autre erreur (le serveur ne sait pas
    # reprendre, il refuse, le disque n'a pas pu écrire…), l'essai suivant repart d'un fichier vide
    case "$TELECHARGEUR-$c" in curl-6|curl-7|curl-18|curl-28|curl-35|curl-52|curl-55|curl-56|curl-92|wget-4) ;; *) rm -f "$2" 2>/dev/null || true ;; esac
    if [ "$k" != 3 ]; then info "Le téléchargement s'est interrompu : je réessaie ($((k + 1))/3)…"; sleep 5; fi
  done
  rm -f "$2" 2>/dev/null || true
  return 1
}
# 3.29 : une seule installation à la fois dans ce dossier (deux fenêtres « Installer Clap », ou une réparation en coulisses
# pendant une réinstallation, se marchaient dessus). La seconde attend la première ; un verrou abandonné (fenêtre fermée,
# ordinateur éteint) est repris. Si le verrou ne peut pas se poser, l'installation continue sans lui, comme avant.
# Le verrou note le numéro de celui qui le tient ET le moment où il a démarré (« ne », comme les verrous de outils/systeme.py) :
# après une panne, l'ordinateur redonne les numéros ; sans ce moment, un verrou abandonné dont le numéro était retombé sur une
# autre installation (ou sur celle-ci) faisait attendre 40 minutes, ou laissait la réparation en coulisses ne rien faire.
naissance() {
  local t=""
  if [ -r "/proc/$1/stat" ]; then   # Linux : le champ 22, compté après le nom du programme
    t="$(sed 's/.*) //' "/proc/$1/stat" 2>/dev/null | awk '{print $20}' || true)"
    if [ -n "$t" ]; then echo "l$t"; return 0; fi
  fi
  # Mac (pas de /proc) : la date de démarrage donnée par « ps », toujours en heure universelle et en anglais
  t="$(LC_ALL=C LANG=C TZ=UTC ps -o lstart= -p "$1" 2>/dev/null | tr -s ' ' || true)"; t="${t# }"; t="${t% }"
  if [ -n "$t" ]; then echo "p$t"; fi
  return 0
}
# la commande d'un programme ; sans « ps -p » (busybox, sur certains Linux) : lue dans /proc
commande_de() { ps -p "$1" -o command= 2>/dev/null || tr '\0' ' ' < "/proc/$1/cmdline" 2>/dev/null || true; }
prendre_verrou() {
  local autre ne lui qui vide=0 dit=0 tours=0
  mkdir -p "$CLAP/systeme" 2>/dev/null || return 0
  while ! mkdir "$VERROU" 2>/dev/null; do
    [ -d "$VERROU" ] || return 0
    autre="$(cat "$VERROU/pid" 2>/dev/null || true)"; ne="$(cat "$VERROU/ne" 2>/dev/null || true)"; qui=""
    case "$autre" in ''|*[!0-9]*) autre="" ;; esac
    # (un verrou qui porte mon propre numéro ne peut pas être le mien : je ne l'ai pas encore posé)
    if [ -n "$autre" ] && [ "$autre" != "$$" ] && kill -0 "$autre" 2>/dev/null; then
      lui="$(naissance "$autre")"
      if [ -n "$ne" ] && [ -n "$lui" ]; then
        if [ "$lui" = "$ne" ]; then qui="installer.sh"; fi   # c'est bien lui : même numéro, même moment de démarrage
      else qui="$(commande_de "$autre")"; fi
    fi
    case "$qui" in
      *installer.sh*)
        vide=0
        if [ "$OUTILS" = 1 ]; then return 1; fi   # la réparation en coulisses laisse faire l'installation en cours
        if [ "$dit" = 0 ]; then info "Une autre installation de Clap est déjà en cours : j'attends qu'elle finisse…"; dit=1; fi
        # 40 minutes au plus, comptées en tours de 2 secondes et non à l'horloge : un Mac qui s'endort pendant l'attente ne
        # fait plus croire, à son réveil, que les 40 minutes sont passées
        tours=$((tours + 1))
        if [ "$tours" -gt 1200 ]; then return 0; fi ;;
      *)
        # personne derrière ce verrou ; trois regards (une installation qui vient de le poser y écrit d'abord son numéro)
        vide=$((vide + 1))
        if [ "$vide" -ge 3 ]; then rm -rf "$VERROU" 2>/dev/null || return 0; fi ;;
    esac
    sleep 2
  done
  naissance "$$" > "$VERROU/ne" 2>/dev/null || true
  echo "$$" > "$VERROU/pid" 2>/dev/null || true
  A_MOI=1
}
trap 'liberer_verrou' EXIT
echo
printf '\033[33m  CLAP · installation\033[0m\n'
# 3.29 : une durée honnête (avant : « 5 à 15 minutes » pour tout le monde ; avec une connexion lente, c'est bien plus)
echo "  5 à 15 minutes la première fois avec une bonne connexion (environ 1 Go à télécharger) ; une heure ou plus si elle est lente."
echo "  Laisse cette fenêtre ouverte : je m'occupe de tout."

# ——— 1/6 La préparation : Clap s'installe dans ton dossier personnel ———
E 1 "Préparation" "quelques secondes"
[ -f "$SRC/VERSION" ] || { echo "Le dossier .clap est incomplet : décompresse de nouveau le fichier téléchargé."; false; }
# 3.29 : sans curl ni wget (certains Linux), rien ne peut se télécharger : c'est dit tout de suite, en clair (avant : trois
# « je réessaie », puis « Vérifie ta connexion », alors que la connexion n'y était pour rien)
if [ -z "$TELECHARGEUR" ]; then conseil=curl; echo "Il manque l'outil « curl » sur cet ordinateur : sans lui, je ne peux rien télécharger."; false; fi
BASE="${CLAP_DESTINATION:-$HOME/Clap}"
reel() { (cd "$1" 2>/dev/null && pwd -P) || echo "$1"; }
# déjà installé ici (ou une ancienne installation rangée sur place) : on répare sur place
if [ "$(reel "$SRC_CLIENT")" = "$(reel "$BASE")" ] || [ -d "$SRC/systeme" ]; then DEST="$SRC_CLIENT"
else
  DEST="$BASE"; k=2
  # un dossier déjà là et pas à Clap : « Clap 2 »… (sauf le dossier où il vient d'être décompressé)
  # 3.29 : un dossier qui contient « .clap » est à Clap, même sans sa version (une installation arrêtée en route, ou en cours
  # dans une autre fenêtre) : avant, Clap partait alors s'installer dans « Clap 2 »
  while [ -d "$DEST" ] && { [ -z "$PAQUET" ] || [ "$(reel "$DEST")" != "$(reel "$PAQUET")" ]; } && [ -n "$(ls -A "$DEST" 2>/dev/null)" ] && [ ! -d "$DEST/.clap" ] && [ ! -f "$DEST/app/serveur.mjs" ]; do DEST="$BASE $k"; k=$((k + 1)); done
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
# 3.29 : la place libre est regardée AVANT de créer quoi que ce soit (avant : le verrou créait déjà le dossier de Clap ; après
# « fais de la place », la nouvelle tentative le trouvait là, incomplet, et partait dans « Clap 2 »). Une réinstallation par-dessus
# un Clap déjà là demande aussi un minimum (avant : aucun, et la copie pouvait s'arrêter au milieu, disque plein).
existant="$DEST"; while [ ! -d "$existant" ] && [ "$existant" != "/" ] && [ "$existant" != "." ]; do existant="$(dirname "$existant")"; done
libre="$(df -Pk "$existant" 2>/dev/null | awk 'NR==2 {print $4}' || true)"
case "$libre" in ''|*[!0-9]*) libre="" ;; esac
if [ -f "$CLAP/systeme/pret.json" ]; then MINI=300000; BESOIN="300 Mo"; else MINI=2600000; BESOIN="2,5 Go"; fi
if [ -n "$libre" ] && [ "$libre" -lt "$MINI" ]; then conseil=disque; echo "Il reste $((libre / 1024)) Mo libres."; false; fi
# 3.29 : un dossier où l'ordinateur interdit d'écrire est dit pour ce qu'il est (avant : « Vérifie ta connexion à Internet »)
conseil=dossier
if ! mkdir -p "$DEST" 2>/dev/null || [ ! -w "$DEST" ] || { [ -e "$CLAP" ] && [ ! -w "$CLAP" ]; }; then echo "Je ne peux pas écrire dans le dossier $DEST."; false; fi
conseil=""
VERROU="$CLAP/systeme/installation.verrou"
if ! prendre_verrou; then exit 0; fi   # (seulement avec --outils) une installation est en cours : c'est elle qui s'en occupe
# ce qui doit se retrouver dans le dossier de Clap : la liste du paquet (« .fichiers », écrite par emballer.sh) quand elle est
# là, sinon tout ce que contient le dossier d'où l'on copie ; jamais les données, ni les outils téléchargés
liste_copie() {
  if [ -f "$SRC/.fichiers" ]; then grep -v -e '^donnees/' -e '^systeme/' -e '^installe-ailleurs\.txt$' -e '^$' "$SRC/.fichiers" || true
  else (cd "$SRC" && find . -type f ! -path './donnees/*' ! -path './systeme/*' ! -path './installe-ailleurs.txt' | sed 's|^\./||') || true; fi
}
# la taille et l'empreinte de chaque fichier de la liste, dans un dossier (échec si l'un d'eux manque ou ne se lit pas)
empreintes() { (cd "$1" && printf '%s' "$LISTE" | tr '\n' '\0' | xargs -0 cksum 2>/dev/null); }
if [ "$(reel "$DEST")" != "$(reel "$SRC_CLIENT")" ]; then
  info "Je range Clap dans $DEST"
  conseil=dossier
  mkdir -p "$CLAP" 2>/dev/null || { echo "Je ne peux pas écrire dans le dossier $DEST."; false; }
  # le code : remplacé ; tes données (si Clap était déjà là) : jamais écrasées
  # 3.29 : le paquet d'où l'on copie est-il entier ? (un fichier de sa liste absent ou illisible : inutile de copier)
  conseil=paquet
  LISTE="$(liste_copie)"
  [ -n "$LISTE" ] && ATTENDU_COPIE="$(empreintes "$SRC")" && [ -n "$ATTENDU_COPIE" ] || { echo "Le Clap que tu as téléchargé est incomplet."; false; }
  conseil=copie
  # 3.29 : la copie est vérifiée sur le disque, fichier par fichier. Avec le bash des Mac (3.2), une copie ratée (disque plein,
  # dossier protégé) ne s'arrêtait pas ici ; et tant que trois fichiers étaient arrivés, une copie arrêtée au milieu passait
  # pour bonne : l'installation allait jusqu'à « C'est prêt » avec un Clap incomplet. C'est maintenant ce contrôle qui décide,
  # avec le même résultat quel que soit le bash : ce que tar répond ne suffit ni à valider la copie, ni à la refuser.
  (cd "$SRC" && tar cf - --exclude=./donnees --exclude=./systeme --exclude=./installe-ailleurs.txt .) | (cd "$CLAP" && tar xf -) || true
  if ! cmp -s "$SRC/VERSION" "$CLAP/VERSION" || [ "$(empreintes "$CLAP" || true)" != "$ATTENDU_COPIE" ]; then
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
# 3.29 : un Mac à puce Apple dont le Node de Clap est fait pour les Mac Intel (installé depuis un Terminal réglé sur « Rosetta »,
# ou venu d'un ancien Mac avec le dossier de Clap) : il est remplacé par le bon, et l'outil installé avec lui aussi
node_intel_sur_puce_apple() { [ "$OS" = darwin ] && [ "$ARCH" = arm64 ] && [ -x "$SYS/node/bin/node" ] && [ "$("$SYS/node/bin/node" -p process.arch 2>/dev/null </dev/null || true)" = x64 ]; }
installer_node() {
  local B NOM ATTENDU
  if node_intel_sur_puce_apple; then
    CHANGE_PUCE=1; info "Ton Mac a une puce Apple, mais les outils de Clap étaient ceux des Mac Intel : je les remplace (une seule fois)."
  # 3.29 : Node n'est « là » que s'il répond avec son npm (un Node à moitié sorti, fenêtre fermée en route, était pris pour complet)
  elif node_complet; then ok "Node"; return 0; fi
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
  [ "$(somme "$SYS/node.tar.gz")" = "$ATTENDU" ] || { rm -f "$SYS/node.tar.gz" "$SYS/node.sha" 2>/dev/null || true; echo "Le fichier de Node est abîmé."; return 1; }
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
# 3.29 : l'outil n'est « là » que s'il répond. Avant, il suffisait que son fichier existe : or l'installation par npm peut
# « réussir » en ne laissant qu'un fichier d'attente qui ne fait rien (Node Intel sur un Mac à puce Apple, npm réglé pour ne
# lancer aucun script d'installation, téléchargement de sa partie principale raté) ; l'installation disait alors « C'est prêt »,
# et rien ne marchait dans Clap.
claude_repond() { [ -x "$1" ] && "$1" --version >/dev/null 2>&1 </dev/null; }
# Un outil déjà là qui ne répond pas, et que cette installation n'a pas pu réparer : c'est noté pour le lanceur. Pendant un
# jour, il ouvre Clap quand même et réessaie en coulisses, au lieu de rouvrir cette fenêtre à chaque ouverture de Clap. Un essai
# en coulisses ne rajeunit pas la note : si rien ne s'arrange, la fenêtre revient le dire une fois par jour.
noter_outil_a_reparer() {
  [ -x "$SYS/claude/bin/claude" ] || return 0
  if [ "$OUTILS" = 1 ] && [ -e "$SYS/outil-a-reparer" ]; then return 0; fi
  : > "$SYS/outil-a-reparer" 2>/dev/null || true
}
installer_claude() {
  # 3.29 : Claude Code dans le dossier de Clap. Installé à côté puis mis en place d'un coup : Clap, s'il tourne pendant ce temps,
  # ne tombe jamais sur un Claude Code à moitié installé.
  local essai npm_ok=0 deja=0 paquet="$SYS/claude.tmp/lib/node_modules/@anthropic-ai/claude-code" raison=""
  if claude_repond "$SYS/claude/bin/claude"; then deja=1; fi
  if [ "$deja" = 1 ] && [ "$CHANGE_PUCE" != 1 ]; then ok "Claude Code"; return 0; fi
  # Linux seulement : celui de l'ordinateur suffit, comme avant (s'il répond)
  if [ "$OS" != darwin ] && [ ! -e "$SYS/claude" ] && command -v claude >/dev/null && claude --version >/dev/null 2>&1 </dev/null; then ok "Claude Code"; return 0; fi
  info "Je télécharge l'outil ($SILENCE)…"
  for essai in 1 2; do
    rm -rf "$SYS/claude.tmp" || return 1
    npm_ok=0
    # « --include=optional » et « --ignore-scripts=false » : un réglage de npm sur l'ordinateur ne peut plus empêcher la partie
    # principale de l'outil d'arriver
    if npm install -g --loglevel=error --no-progress --no-update-notifier --no-fund --no-audit --include=optional --ignore-scripts=false --prefix "$SYS/claude.tmp" @anthropic-ai/claude-code >/dev/null; then
      npm_ok=1
      # la réparation prévue par l'outil lui-même quand npm n'a pas lancé son script d'installation (npm 12 et plus récents)
      if ! claude_repond "$SYS/claude.tmp/bin/claude" && [ -f "$paquet/install.cjs" ]; then (cd "$paquet" && node install.cjs) >/dev/null 2>&1 || true; fi
      if claude_repond "$SYS/claude.tmp/bin/claude"; then
        rm -rf "$SYS/claude" || return 1
        mv "$SYS/claude.tmp" "$SYS/claude" || return 1
        rm -f "$SYS/outil-a-reparer" 2>/dev/null || true
        ok "Claude Code"; return 0
      fi
      raison="$("$SYS/claude.tmp/bin/claude" --version 2>&1 </dev/null | head -1 | cut -c1-200 || true)"
    fi
    if [ "$essai" = 1 ]; then info "L'outil ne s'est pas installé correctement : je réessaie (2/2)…"; sleep 5; fi
  done
  rm -rf "$SYS/claude.tmp" 2>/dev/null || true
  # (remplacement des outils Intel) celui qui est là répond : il est gardé, et le remplacement sera retenté la prochaine fois
  if [ "$deja" = 1 ]; then ok "Claude Code"; return 0; fi
  if [ "$npm_ok" = 1 ]; then
    # il est arrivé, mais il ne démarre pas : ce n'est pas la connexion, et ce n'est pas « prêt »
    conseil=outil
    echo "L'outil qui fait travailler Clap avec ton compte Claude s'est téléchargé, mais il ne démarre pas sur cet ordinateur."
    if [ -n "$raison" ]; then pour_le_support "$raison"; fi
    noter_outil_a_reparer
    return 1
  fi
  # npm n'a pas pu le télécharger. Celui qui est déjà là est gardé, comme avant ; mais s'il ne répond pas, ce n'est plus écrit
  # « ✅ », et l'installation ne va plus jusqu'à « C'est prêt » : elle dit ce qui bloque. En coulisses (« --outils »), elle
  # continue (les raccourcis de FFmpeg restent à poser) et réessaiera.
  if [ -x "$SYS/claude/bin/claude" ]; then
    noter_outil_a_reparer
    if [ "$OUTILS" = 1 ]; then
      info "⚠️  L'outil qui fait travailler Clap avec ton compte Claude n'a pas pu être réparé cette fois-ci : je réessaierai à la prochaine ouverture de Clap."
      return 0
    fi
    echo "L'outil qui fait travailler Clap avec ton compte Claude n'a pas pu se télécharger."; return 1
  fi
  echo "Claude Code ne s'est pas installé."; return 1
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
E 2 "Node et Python" "1 à 3 minutes avec une bonne connexion, bien plus si elle est lente"
installer_node
# 3.29 : sur un Mac à puce Apple, un Python fait pour les Mac Intel est remplacé lui aussi (la voix gratuite le refuse, et tout
# y tourne au ralenti). Le nouveau est créé pendant que l'ancien est mis de côté : s'il ne vient pas, l'ancien est remis.
python_intel_sur_puce_apple() { [ "$OS" = darwin ] && [ "$ARCH" = arm64 ] && grep -q '^home.*cpython-[0-9.]*-macos-x86_64' "$SYS/python/pyvenv.cfg" 2>/dev/null; }
uv_intel_sur_puce_apple() { [ "$OS" = darwin ] && [ "$ARCH" = arm64 ] && case "$("$SYS/uv/uv" --version 2>/dev/null || true)" in *x86_64-apple-darwin*) true ;; *) false ;; esac; }
# (un remplacement coupé en route, fenêtre fermée : l'ancien Python est remis s'il n'y en a pas d'autre, sinon retiré)
if [ -d "$SYS/python.ancien" ]; then
  if [ -x "$SYS/python/bin/python3" ]; then rm -rf "$SYS/python.ancien"; else rm -rf "$SYS/python"; mv "$SYS/python.ancien" "$SYS/python"; fi
fi
PY_CHANGE=0; if python_intel_sur_puce_apple; then PY_CHANGE=1; fi
if [ "$PY_CHANGE" = 1 ] || ! "$SYS/python/bin/python3" -c "import sys" >/dev/null 2>&1; then
  info "Python…"
  # 3.29 : comme pour Node, l'outil n'est « là » que s'il répond, et il est sorti à côté puis mis en place d'un coup
  if [ "$PY_CHANGE" = 1 ] || uv_intel_sur_puce_apple || ! "$SYS/uv/uv" --version >/dev/null 2>&1; then
    case "$OS-$ARCH" in darwin-arm64) T=aarch64-apple-darwin ;; darwin-x64) T=x86_64-apple-darwin ;; linux-arm64) T=aarch64-unknown-linux-gnu ;; linux-x64) T=x86_64-unknown-linux-gnu ;; esac
    U="https://github.com/astral-sh/uv/releases/latest/download/uv-$T.tar.gz"
    telecharger "$U" "$SYS/uv.tar.gz"; telecharger "$U.sha256" "$SYS/uv.sha"
    [ "$(somme "$SYS/uv.tar.gz")" = "$(cut -d' ' -f1 "$SYS/uv.sha")" ] || { rm -f "$SYS/uv.tar.gz" "$SYS/uv.sha"; echo "Le fichier de Python est abîmé."; false; }
    rm -rf "$SYS/uv.tmp"; mkdir "$SYS/uv.tmp"; tar -xzf "$SYS/uv.tar.gz" -C "$SYS/uv.tmp" --strip-components 1
    "$SYS/uv.tmp/uv" --version >/dev/null 2>&1 || { conseil=ordinateur; echo "L'outil qui installe Python ne démarre pas sur cet ordinateur."; false; }
    rm -rf "$SYS/uv"; mv "$SYS/uv.tmp" "$SYS/uv"; rm -f "$SYS/uv.tar.gz" "$SYS/uv.sha"
  fi
  info "Je télécharge Python ($SILENCE)…"
  if [ "$PY_CHANGE" = 1 ]; then
    rm -rf "$SYS/python.ancien"; mv "$SYS/python" "$SYS/python.ancien"
    if UV_PYTHON_PREFERENCE=only-managed "$SYS/uv/uv" venv --quiet --python cpython-3.12-macos-aarch64-none "$SYS/python" 2>/dev/null \
       && "$SYS/python/bin/python3" -c "import sys" >/dev/null 2>&1 && ! python_intel_sur_puce_apple; then
      rm -rf "$SYS/python.ancien"; rm -rf "$SYS"/pythons/cpython-*-macos-x86_64-* 2>/dev/null || true
    else
      rm -rf "$SYS/python"; mv "$SYS/python.ancien" "$SYS/python"
      info "⚠️  Je n'ai pas pu remplacer Python cette fois-ci : Clap garde celui qu'il a, et je réessaierai à la prochaine installation."
    fi
  else
    rm -rf "$SYS/python"   # un Python déplacé ou abîmé : refait (rapide, rien n'est perdu)
    # 3.29 : le Python de Clap est téléchargé par uv, jamais pris sur l'ordinateur (Homebrew, conda… : une mise à jour ou une
    # désinstallation de leur côté cassait Clap) ; si ce téléchargement-là ne passe pas, comme avant
    if ! UV_PYTHON_PREFERENCE=only-managed "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python" 2>/dev/null; then
      rm -rf "$SYS/python"; "$SYS/uv/uv" venv --quiet --python 3.12 "$SYS/python"
    fi
  fi
fi
ok "Python"

# ——— 3/6 La transcription de la voix ———
E 3 "La transcription de la voix" "2 à 5 minutes avec une bonne connexion, bien plus si elle est lente ; environ 500 Mo la première fois"
# 3.29 : seulement des paquets tout faits (« --only-binary ») : sur un Mac Apple Silicon sous macOS 11 à 13, le paquet « av »
# le plus récent n'existe tout fait que pour macOS 14 ; sans cette option, l'installation essayait de le compiler (il faut des
# outils de développeur) et échouait à chaque fois. Avec elle, la version précédente, toute faite, est prise.
# Si cette façon-là échoue (un ordinateur pour lequel un paquet n'existe pas tout fait) : comme avant, sans l'option.
# 3.29 : numpy avant 2.4, comme dans outils/moteur.py : à partir de 2.4, numpy tout fait ne démarre plus sur un processeur
# ancien (« Illegal instruction »).
info "Je télécharge les outils de transcription ($SILENCE)…"
if [ -x "$SYS/uv/uv" ]; then
  if ! "$SYS/uv/uv" pip install --quiet --only-binary :all: --python "$SYS/python/bin/python3" faster-whisper "numpy<2.4" pillow truststore 2>/dev/null; then
    "$SYS/uv/uv" pip install --quiet --python "$SYS/python/bin/python3" faster-whisper "numpy<2.4" pillow truststore
  fi
elif ! "$SYS/python/bin/python3" -m pip install --quiet --only-binary :all: faster-whisper "numpy<2.4" pillow truststore 2>/dev/null; then
  "$SYS/python/bin/python3" -m pip install --quiet faster-whisper "numpy<2.4" pillow truststore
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
E 4 "Le moteur vidéo" "2 à 5 minutes avec une bonne connexion, bien plus si elle est lente"
# 3.29 : en cas d'échec, npm dit pourquoi (avec « --silent », la capture d'écran du client ne montrait aucune cause), et
# « ✅ Remotion » ne s'écrit plus après un échec : avec le bash des Mac (3.2), l'installation continuait ici sans le voir.
# Elle continue toujours (Clap refait cette étape tout seul, à la vérification ci-dessous puis à son ouverture), mais elle le dit.
info "Je télécharge le moteur vidéo ($SILENCE)…"
if (cd moteur && npm install --loglevel=error --no-progress --no-update-notifier --no-fund --no-audit >/dev/null); then ok "Remotion"
else info "⚠️  Le moteur vidéo ne s'est pas installé entièrement : Clap le refera tout seul."; fi
info "Je télécharge le navigateur de rendu ($SILENCE)…"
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
E 5 "Claude Code" "1 à 2 minutes avec une bonne connexion, bien plus si elle est lente"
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
# (CLAP_APRES_INSTALLATION : le lanceur ne relance jamais l'installation qui vient de finir, même si un outil reste à réparer)
[ -n "${CLAP_SANS_LANCER:-}" ] || CLAP_APRES_INSTALLATION=1 bash "$CLAP/lanceurs/lanceur.sh" --cache || true
[ -n "${CLAP_SANS_LANCER:-}" ] || proposer_suppression || true
