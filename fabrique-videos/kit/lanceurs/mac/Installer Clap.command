#!/usr/bin/env bash
# Double-clic : installe Clap (une seule fois). Tout est dans le dossier caché « .clap ».
cd "$(dirname "$0")" || exit 1
[ -f .clap/installer.sh ] && exec bash .clap/installer.sh
[ -f lanceurs/lanceur.sh ] && exec bash lanceurs/lanceur.sh
echo "Il faut d'abord décompresser le fichier téléchargé (double-clic sur le .zip), puis ouvrir le dossier Clap et double-cliquer sur « Installer Clap »."
read -r -p "Appuie sur Entrée pour fermer. " _
