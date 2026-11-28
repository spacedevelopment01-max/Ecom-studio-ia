#!/usr/bin/env bash
# Double-clic : ouvre Clap. La page s'ouvre dans le navigateur ; Claude travaille en coulisses dans cette fenêtre.
cd "$(dirname "$0")"
if [ ! -f systeme/env.sh ]; then echo "Clap n'est pas encore installé : double-clique d'abord sur « Installer Clap »."; read -r -p "Entrée pour fermer. " _; exit 1; fi
source systeme/env.sh
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
connecte() { claude auth status --json 2>/dev/null | grep -q '"loggedIn": *true'; }
clear 2>/dev/null || true
if ! connecte; then
  echo "Une seule fois : on relie Clap à ton compte Claude."
  echo
  echo "  1. Ton navigateur va s'ouvrir : connecte-toi à ton compte Claude, puis clique sur « Autoriser »."
  echo "  2. Si la page t'affiche un code : copie-le, reviens dans cette fenêtre, colle-le et appuie sur Entrée."
  echo
  read -r -p "Appuie sur Entrée pour ouvrir le navigateur. " _
  claude auth login --claudeai
  if ! connecte; then echo; echo "La connexion n'a pas abouti. Relance « Lancer Clap » pour réessayer."; read -r -p "Entrée pour fermer. " _; exit 1; fi
  clear 2>/dev/null || true
fi
exec node app/serveur.mjs --chef
