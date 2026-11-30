#!/usr/bin/env bash
# Double-clic : ouvre Clap dans sa fenêtre (et répare ce qui manque, s'il le faut). Même chose que Clap dans tes Applications.
# Dans le dossier téléchargé : ouvre Clap s'il est déjà installé, sinon lance « Installer Clap ».
ICI="$(cd "$(dirname "$0")" && pwd)" || exit 1
[ -f "$ICI/.clap/lanceurs/lanceur.sh" ] && exec bash "$ICI/.clap/lanceurs/lanceur.sh"
[ -f "$ICI/lanceurs/lanceur.sh" ] && exec bash "$ICI/lanceurs/lanceur.sh"
for f in "$HOME/Library/Application Support/Clap/emplacement.txt" "${XDG_CONFIG_HOME:-$HOME/.config}/clap/emplacement.txt"; do
  if [ -f "$f" ]; then D="$(cat "$f")"; [ -n "$D" ] && [ -f "$D/.clap/lanceurs/lanceur.sh" ] && exec bash "$D/.clap/lanceurs/lanceur.sh"; fi
done
[ -f "$HOME/Clap/.clap/lanceurs/lanceur.sh" ] && exec bash "$HOME/Clap/.clap/lanceurs/lanceur.sh"
[ -f "$ICI/Installer Clap.command" ] && exec bash "$ICI/Installer Clap.command"
echo "Clap n'est pas encore installé : double-clique d'abord sur « Installer Clap »."
read -r -p "Appuie sur Entrée pour fermer. " _
