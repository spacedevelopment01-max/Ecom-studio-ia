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
# 3.29 : une phrase pour le client quand quelque chose empêche Clap de s'ouvrir. Dans le Terminal : écrite. Lancé par l'icône
# (sans Terminal) : dans une petite fenêtre (avant : il ne se passait rien, sans un mot). Au démarrage de l'ordinateur
# (--fond) : jamais rien. Sans « osascript » (Linux) : rien, comme avant.
dire() {
  [ "$FOND" = 1 ] && return 0
  if [ "$CACHE" != 1 ]; then echo; echo "$1"; return 0; fi
  if [ "$MAC" = 1 ] && command -v osascript >/dev/null 2>&1; then
    osascript -e 'on run argv' -e 'try' -e 'activate' -e 'end try' -e 'display dialog (item 1 of argv) buttons {"OK"} default button "OK" with title "Clap" with icon caution giving up after 300' -e 'end run' "$1" >/dev/null 2>&1
  fi
  return 0
}
visible() {   # la suite dans un Terminal visible (réparer, ou poser une question)
  if [ "$MAC" = 1 ]; then
    # 3.29 : « Lancer Clap » est remis à la racine s'il a été supprimé, et rendu exécutable (une mise à jour peut lui retirer ce
    # droit) : sans lui, le Terminal ne s'ouvrait pas et rien ne se passait
    [ -f "$CLIENT/Lancer Clap.command" ] || cp "$CLAP/lanceurs/mac/Lancer Clap.command" "$CLIENT/Lancer Clap.command" 2>/dev/null
    chmod +x "$CLIENT/Lancer Clap.command" 2>/dev/null
    open -a Terminal "$CLIENT/Lancer Clap.command" || dire "Clap a quelque chose à réparer, mais je n'ai pas pu ouvrir le Terminal. Ouvre ton dossier Clap et double-clique sur « Lancer Clap »."
    exit 0
  fi
  for t in x-terminal-emulator gnome-terminal konsole xterm; do command -v "$t" >/dev/null && { "$t" -e bash "$ICI/lanceur.sh" >/dev/null 2>&1 & exit 0; }; done
  exit 0
}
port_occupe() { (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; }
# 3.29 : « --noproxy » : la question posée à Clap, sur cet ordinateur, ne passe jamais par un proxy réglé dans le Terminal
clap_repond() { curl -s -m 3 --noproxy '*' "http://127.0.0.1:$PORT/api/ping" 2>/dev/null | grep -q '"clap"'; }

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
deja_ouvert() {
  lancee="$(curl -s -m 3 --noproxy '*' "http://127.0.0.1:$PORT/api/ping" 2>/dev/null | sed -n 's/.*"lancee":"\([^"]*\)".*/\1/p')"
  attendue="$(tr -d '[:space:]' < "$CLAP/VERSION" 2>/dev/null)"
  if [ -z "$attendue" ] || [ "$lancee" = "$attendue" ]; then
    [ "$FOND" = 1 ] || curl -s -m 5 --noproxy '*' -X POST "http://127.0.0.1:$PORT/api/fenetre" >/dev/null 2>&1
    exit 0
  fi
  ARRETE=1
  curl -s -m 5 --noproxy '*' -X POST "http://127.0.0.1:$PORT/api/quitter" >/dev/null 2>&1
  for i in $(seq 1 40); do port_occupe || break; sleep 0.5; done
  if port_occupe; then pkill -f "app/serveur.mjs --chef" 2>/dev/null; for i in $(seq 1 20); do port_occupe || break; sleep 0.5; done; fi
}
ARRETE=0
if clap_repond; then deja_ouvert; fi

# 4. tout est-il installé ? Sinon (ou si le Python de Clap ne répond plus) : l'installation répare ce qui manque
S="$CLAP/systeme"
if [ ! -f "$S/pret.json" ] || ! "$S/python/bin/python3" -c "import sys" >/dev/null 2>&1; then
  [ "$FOND" = 1 ] && exit 0
  [ "$CACHE" = 1 ] && visible
  exec bash "$CLAP/installer.sh"
fi
# 3.29 : sur Mac, Clap a son Node et son Claude Code à lui (systeme/). L'icône de Clap et le démarrage avec l'ordinateur ne
# voient pas ceux de l'ordinateur (Homebrew, nvm…) : avec une installation d'avant 3.29 qui les réutilisait, Clap ne s'ouvrait
# alors jamais, sans un mot. Elle se complète ici, une seule fois.
manque_outils() { [ "$MAC" = 1 ] && { [ ! -x "$S/node/bin/node" ] || [ ! -x "$S/claude/bin/claude" ]; }; }
COMPLETER=0
if manque_outils; then
  # Si le Node et le Claude Code de l'ordinateur répondent ici (Clap ouvert depuis le Terminal, ou relancé par une mise à jour
  # depuis un Clap ouvert) : Clap démarre tout de suite, comme avant, et ses outils à lui s'installent en coulisses pour les
  # prochaines fois. Sinon, au démarrage de l'ordinateur : ils s'installent d'abord, sans fenêtre ni question (quelques
  # minutes, une seule fois) ; et depuis l'icône : l'installation les ajoute dans un Terminal.
  # shellcheck disable=SC1091
  if ( . "$S/env.sh" 2>/dev/null; command -v node >/dev/null 2>&1 && command -v claude >/dev/null 2>&1 ); then COMPLETER=1
  elif [ "$FOND" = 1 ]; then
    bash "$CLAP/installer.sh" --outils >/dev/null 2>&1 < /dev/null
    manque_outils && exit 0
  else
    [ "$CACHE" = 1 ] && visible
    exec bash "$CLAP/installer.sh"
  fi
fi
if port_occupe && [ "$ARRETE" = 0 ]; then
  # 3.29 : Clap peut être seulement très occupé (sa réponse a mis plus de 3 secondes) : on lui laisse encore un peu de temps
  # avant de conclure qu'un autre programme a pris sa place
  for i in 1 2 3 4; do port_occupe || break; if clap_repond; then deja_ouvert; break; fi; sleep 1; done
fi
if port_occupe; then
  [ "$FOND" = 1 ] && exit 0
  dire "Clap ne peut pas démarrer : un autre programme, ou un ancien Clap qui ne répond plus, occupe sa place sur cet ordinateur (le port $PORT). Redémarre l'ordinateur, puis rouvre Clap."
  fin 1
fi

# 5. démarrer Clap en arrière-plan ; il ouvre lui-même sa fenêtre d'application
# shellcheck disable=SC1091
source "$S/env.sh"
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
# 3.29 : les certificats de l'ordinateur pour uv et pour Node (un antivirus ou un réseau d'entreprise qui inspecte les
# connexions) ; redit ici parce que le fichier env.sh d'une installation d'avant 3.29 ne le dit pas. NODE_USE_SYSTEM_CA est lu
# par Node 22.19 et plus récent, ignoré sans erreur par un Node plus ancien (jamais NODE_OPTIONS : un Node qui ne connaît pas
# une option refuse de démarrer).
export UV_SYSTEM_CERTS="${UV_SYSTEM_CERTS:-1}" UV_NATIVE_TLS="${UV_NATIVE_TLS:-1}" NODE_USE_SYSTEM_CA="${NODE_USE_SYSTEM_CA:-1}"
# Claude travaille avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN CLAUDE_CODE_USE_BEDROCK CLAUDE_CODE_USE_VERTEX
cd "$CLAP" || exit 1
# 3.29 : l'emplacement de Clap est noté à chaque ouverture : si son dossier a été déplacé, l'application Clap le retrouve
if [ "$MAC" = 1 ]; then EMPL="$HOME/Library/Application Support/Clap"; else EMPL="${XDG_CONFIG_HOME:-$HOME/.config}/clap"; fi
if [ "$(cat "$EMPL/emplacement.txt" 2>/dev/null)" != "$CLIENT" ]; then { mkdir -p "$EMPL" && printf '%s' "$CLIENT" > "$EMPL/emplacement.txt"; } 2>/dev/null; fi
ARGS=(app/serveur.mjs --chef); [ "$FOND" = 1 ] && ARGS+=(--sans-fenetre)
mkdir -p donnees
# 3.29 : une mise à jour coupée en route (ordinateur éteint pendant la copie), ou dont la nouvelle version ne démarre pas, ne
# laisse plus Clap fermé pour toujours : avant de démarrer, la version d'avant est remise si besoin (gratuit, quelques secondes ;
# rien à faire quand aucune mise à jour n'est en suspens). Quoi qu'il réponde, Clap démarre ensuite.
if [ -f donnees/maj-secours/journal.json ]; then python3 outils/mise_a_jour.py --secours >> donnees/serveur.log 2>&1 || true; fi
demarrer_serveur() {
  # dans une session à lui (setsid) : rien ne l'arrête quand Clap.app, le Terminal ou le démarrage de la session se referment
  nohup python3 -c 'import os, sys; os.setsid(); os.execvp(sys.argv[1], sys.argv[1:])' node "${ARGS[@]}" >> donnees/serveur.log 2>&1 < /dev/null &
  SERVEUR=$!   # (nohup, puis Python, puis Node : le même programme, donc le même numéro)
  disown 2>/dev/null || true
}
demarrer_serveur
if [ "$COMPLETER" = 1 ]; then
  nohup bash "$CLAP/installer.sh" --outils >/dev/null 2>&1 < /dev/null &
  disown 2>/dev/null || true
fi
[ "$FOND" = 1 ] && exit 0
# 3.29 : Clap a-t-il vraiment démarré ? Avant, un démarrage raté ne se voyait pas : l'icône ne faisait rien, et le Terminal
# écrivait « Clap s'ouvre » quoi qu'il arrive. On attend sa réponse ; s'il s'est arrêté (il ne tourne plus), on le dit tout de
# suite ; s'il tourne encore sans répondre au bout d'une minute et demie (un ordinateur très lent n'est pas une panne), aussi.
[ "$CACHE" = 1 ] || echo "Clap s'ouvre dans sa fenêtre…"
demarre=0
for i in $(seq 1 90); do
  if clap_repond; then demarre=1; break; fi
  if ! kill -0 "$SERVEUR" 2>/dev/null; then
    clap_repond && { demarre=1; break; }
    # 3.29 : la nouvelle version s'est arrêtée dès son premier démarrage après une mise à jour : la version d'avant est
    # remise tout de suite (code 10) et Clap redémarre, une seule fois
    if [ -z "${REVENU:-}" ] && [ -f donnees/maj-secours/fini ]; then
      REVENU=1; code=0; python3 outils/mise_a_jour.py --revenir >> donnees/serveur.log 2>&1 || code=$?
      if [ "$code" = 10 ]; then demarrer_serveur; continue; fi
    fi
    break
  fi
  sleep 1
done
if [ "$demarre" = 0 ]; then
  dire "Clap n'a pas réussi à démarrer. Redémarre ton ordinateur, puis rouvre Clap. Si ça recommence, écris-nous à shortsclap@gmail.com en joignant le fichier $CLAP/donnees/serveur.log"
  fin 1
fi
[ "$CACHE" = 1 ] || { echo "Clap est ouvert dans sa fenêtre. Tu peux fermer celle-ci."; sleep 2; }
exit 0
