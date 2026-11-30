#!/usr/bin/env bash
# Double-clic : ouvre Clap dans sa fenêtre (et répare ce qui manque, s'il le faut). Même chose que Clap dans tes Applications.
cd "$(dirname "$0")" || exit 1
[ -f .clap/lanceurs/lanceur.sh ] && exec bash .clap/lanceurs/lanceur.sh
[ -f lanceurs/lanceur.sh ] && exec bash lanceurs/lanceur.sh
echo "Clap n'est pas encore installé ici : double-clique d'abord sur « Installer Clap »."
read -r -p "Appuie sur Entrée pour fermer. " _
