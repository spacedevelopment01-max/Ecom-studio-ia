#!/usr/bin/env bash
# Ouvre Clap sur Mac et Linux (Clap.app, « Lancer Clap », démarrage avec l'ordinateur).
#   --cache : lancé sans Terminal (Clap.app) ; s'il faut réparer ou demander quelque chose, un Terminal prend le relais.
#   --fond  : au démarrage de l'ordinateur : Clap tourne en arrière-plan, sans ouvrir sa fenêtre, et ne demande jamais rien.
#   --migrer : seulement ranger une installation d'avant 2.32 (utilisé par installer.sh).
# Clap tourne déjà : sa fenêtre se rouvre seulement (jamais un deuxième serveur). Une installation d'avant 2.32 (tout à la
# racine du dossier) est d'abord rangée dans le dossier caché « .clap », sans rien perdre (outils/mise_a_jour.py --migrer).
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; RAC="$(dirname "$ICI")"
if [ "$(basename "$RAC")" = ".clap" ]; then CLIENT="$(dirname "$RAC")"; else CLIENT="$RAC"; fi
CLAP="$CLIENT/.clap"; PORT=4317; MAC=0; [ "$(uname -s)" = Darwin ] && MAC=1
CACHE=0; FOND=0; MIGRER=0
for a in "$@"; do case "$a" in --cache) CACHE=1 ;; --fond) FOND=1; CACHE=1 ;; --migrer) MIGRER=1 ;; esac; done

fin() { [ "$CACHE" = 1 ] || { echo; read -r -p "Appuie sur Entrée pour fermer. " _; }; exit "$1"; }
visible() {   # la suite dans un Terminal visible (réparer, ou poser une question)
  if [ "$MAC" = 1 ]; then open -a Terminal "$CLIENT/Lancer Clap.command"; exit 0; fi
  for t in x-terminal-emulator gnome-terminal konsole xterm; do command -v "$t" >/dev/null && { "$t" -e bash "$ICI/lanceur.sh" >/dev/null 2>&1 & exit 0; }; done
  exit 0
}
port_occupe() { (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; }
clap_repond() { curl -s -m 3 "http://127.0.0.1:$PORT/api/ping" 2>/dev/null | grep -q '"clap"'; }

migrer() {
  # le Python de l'ancienne installation range tout ; le script est copié à part (rien n'est bloqué pendant le rangement)
  local py="$CLIENT/systeme/python/bin/python3" src="$CLAP/outils/mise_a_jour.py" tmp
  [ -x "$py" ] || py="$(command -v python3)"
  [ -f "$src" ] || src="$CLIENT/outils/mise_a_jour.py"
  tmp="$(mktemp "${TMPDIR:-/tmp}/clap-migrer-XXXXXX")" && cp "$src" "$tmp" || return 1
  mkdir -p "$CLAP"
  "$py" "$tmp" --migrer "$CLIENT"; local c=$?; rm -f "$tmp"
  [ $c = 0 ] || return 1
  rm -f "$CLIENT/Installer Clap.bat" "$CLIENT/Lancer Clap.bat"
  echo "  ✅ Clap est rangé : tes chaînes, tes vidéos et tes clés sont gardées."
}
if [ "$MIGRER" = 1 ]; then migrer; exit $?; fi

# 1. ce dossier est la copie téléchargée, et Clap est installé ailleurs (dans ton dossier personnel) : on ouvre celui-là
if [ ! -d "$CLAP/systeme" ] && [ -f "$CLAP/installe-ailleurs.txt" ]; then
  DEST="$(cat "$CLAP/installe-ailleurs.txt")"
  if [ -n "$DEST" ] && [ -f "$DEST/.clap/lanceurs/lanceur.sh" ] && [ "$DEST/.clap/lanceurs" != "$ICI" ]; then exec bash "$DEST/.clap/lanceurs/lanceur.sh" "$@"; fi
fi

# 2. une installation d'avant 2.32 (tout à la racine du dossier) : on la range dans « .clap »
if [ -f "$CLIENT/app/serveur.mjs" ]; then
  [ "$FOND" = 1 ] && exit 0
  [ "$CACHE" = 1 ] && visible
  echo "Je range Clap dans son nouveau dossier (une seule fois, quelques secondes)…"
  while port_occupe; do
    echo; echo "L'ancienne fenêtre Clap est encore ouverte : ferme-la (la fenêtre du Terminal où Clap tourne), puis appuie sur Entrée."
    read -r _
  done
  migrer || { echo; echo "❌ Je n'ai pas pu ranger l'ancienne installation. Rien n'est perdu : ferme toutes les fenêtres Clap, puis relance « Lancer Clap »."; fin 1; }
  exec bash "$CLAP/installer.sh"
fi

# 3. Clap tourne déjà : seulement rouvrir sa fenêtre. Mais si c'est une autre version (l'ancienne, restée ouverte pendant une
#    installation ou une mise à jour : elle servirait la nouvelle page avec son ancien code), on l'arrête et la bonne démarre.
if clap_repond; then
  lancee="$(curl -s -m 3 "http://127.0.0.1:$PORT/api/ping" 2>/dev/null | sed -n 's/.*"lancee":"\([^"]*\)".*/\1/p')"
  attendue="$(tr -d '[:space:]' < "$CLAP/VERSION" 2>/dev/null)"
  if [ -z "$attendue" ] || [ "$lancee" = "$attendue" ]; then
    [ "$FOND" = 1 ] || curl -s -m 5 -X POST "http://127.0.0.1:$PORT/api/fenetre" >/dev/null 2>&1
    exit 0
  fi
  curl -s -m 5 -X POST "http://127.0.0.1:$PORT/api/quitter" >/dev/null 2>&1
  for i in $(seq 1 40); do port_occupe || break; sleep 0.5; done
  if port_occupe; then pkill -f "app/serveur.mjs --chef" 2>/dev/null; for i in $(seq 1 20); do port_occupe || break; sleep 0.5; done; fi
fi

# 4. tout est-il installé ? Sinon (ou si le Python de Clap ne répond plus) : l'installation répare ce qui manque
S="$CLAP/systeme"
if [ ! -f "$S/pret.json" ] || ! "$S/python/bin/python3" -c "import sys" >/dev/null 2>&1; then
  [ "$FOND" = 1 ] && exit 0
  [ "$CACHE" = 1 ] && visible
  exec bash "$CLAP/installer.sh"
fi
if port_occupe; then
  [ "$CACHE" = 1 ] && exit 0
  echo "Un autre programme utilise déjà le port $PORT : Clap ne peut pas démarrer. Redémarre l'ordinateur, puis rouvre Clap."; fin 1
fi

# 5. démarrer Clap en arrière-plan ; il ouvre lui-même sa fenêtre d'application
# shellcheck disable=SC1091
source "$S/env.sh"
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
# Claude travaille avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN CLAUDE_CODE_USE_BEDROCK CLAUDE_CODE_USE_VERTEX
cd "$CLAP" || exit 1
ARGS=(app/serveur.mjs --chef); [ "$FOND" = 1 ] && ARGS+=(--sans-fenetre)
mkdir -p donnees
# dans une session à lui (setsid) : rien ne l'arrête quand Clap.app, le Terminal ou le démarrage de la session se referment
nohup python3 -c 'import os, sys; os.setsid(); os.execvp(sys.argv[1], sys.argv[1:])' node "${ARGS[@]}" >> donnees/serveur.log 2>&1 < /dev/null &
disown 2>/dev/null || true
[ "$CACHE" = 1 ] || { echo "Clap s'ouvre dans sa fenêtre. Tu peux fermer celle-ci."; sleep 2; }
exit 0
