#!/usr/bin/env bash
# Ancien nom, gardé pour compatibilité : le rendu est fait par outils/rendu.py (qui marche aussi sous Windows).
exec python3 "$(dirname "$0")/rendu.py" "$@"
