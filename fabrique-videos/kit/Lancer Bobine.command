#!/usr/bin/env bash
# Double-clic : ouvre Bobine. La page s'ouvre dans le navigateur ; Claude travaille dans cette fenêtre.
cd "$(dirname "$0")"
if [ ! -f systeme/env.sh ]; then echo "Bobine n'est pas encore installé : double-clique d'abord sur « Installer Bobine »."; read -r -p "Entrée pour fermer. " _; exit 1; fi
source systeme/env.sh
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
if ! curl -s -o /dev/null http://localhost:4317/api/etat; then
  node app/serveur.mjs > donnees/serveur.log 2>&1 &
  SERVEUR=$!; trap 'kill $SERVEUR 2>/dev/null' EXIT
  for _ in $(seq 1 40); do curl -s -o /dev/null http://localhost:4317/api/etat && break; sleep 0.25; done
fi
if command -v open >/dev/null; then open http://localhost:4317; elif command -v xdg-open >/dev/null; then xdg-open http://localhost:4317 >/dev/null 2>&1; fi
clear 2>/dev/null || true
echo "🎞  Bobine est ouvert dans ton navigateur (http://localhost:4317)."
echo "    Laisse cette fenêtre ouverte : c'est ici que Claude travaille. Pour arrêter Bobine, ferme-la."
echo
claude "/bobine"
