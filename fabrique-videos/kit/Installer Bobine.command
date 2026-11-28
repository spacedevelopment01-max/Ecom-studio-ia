#!/usr/bin/env bash
# Double-clic : installe Bobine (une seule fois).
cd "$(dirname "$0")"
bash installer.sh
echo; read -r -p "Appuie sur Entrée pour fermer cette fenêtre. " _
