#!/bin/bash
# Double-clic : installe Clap (une seule fois). Tout Clap est rangé DANS ce fichier, à la suite de ces lignes : rien d'autre à
# décompresser ni à ouvrir. Clap s'installe dans ton dossier personnel (Clap).
# L'archive de Clap (tar.gz) commence à l'octet OCTET de ce fichier (écrit par emballer.sh) : elle est sortie dans un dossier
# temporaire, puis installer.sh fait l'installation. La ligne « exit » vient avant l'archive : bash ne lit jamais la suite.
OCTET=0000000000
MOI="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
T="$(mktemp -d "${TMPDIR:-/tmp}/clap-paquet-XXXXXX")" || exit 1
echo; echo "  CLAP · je sors Clap de ce fichier (quelques secondes)…"
if ! tail -c +"$((10#$OCTET))" "$MOI" | tar -xzf - -C "$T" || [ ! -f "$T/.clap/installer.sh" ]; then
  rm -rf "$T"; echo
  echo "❌ Je n'ai pas pu sortir Clap de ce fichier. Vérifie qu'il reste de la place sur ton disque, puis double-clique de nouveau"
  echo "   sur « Installer Clap ». Si ça recommence, télécharge Clap de nouveau."
  read -r -p "Appuie sur Entrée pour fermer. " _; exit 1
fi
CLAP_PAQUET="$MOI" bash "$T/.clap/installer.sh" "$@"; c=$?
rm -rf "$T"
exit $c
