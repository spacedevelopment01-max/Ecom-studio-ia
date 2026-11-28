#!/usr/bin/env bash
# Installe Bobine : moteur vidéo, transcription, bruitages. À lancer une fois depuis ce dossier.
set -e
ok() { printf '  ✅ %s\n' "$1"; }; manque() { printf '  ❌ %s — %s\n' "$1" "$2"; ERREUR=1; }
ERREUR=0; echo "Vérification…"
command -v node >/dev/null && ok "Node $(node -v)" || manque Node "installe-le : https://nodejs.org"
command -v python3 >/dev/null && ok "Python $(python3 --version | cut -d' ' -f2)" || manque Python "installe-le : https://www.python.org"
command -v ffmpeg >/dev/null && ok "FFmpeg" || manque FFmpeg "Mac : brew install ffmpeg — Linux : sudo apt install ffmpeg"
[ "$ERREUR" = 1 ] && { echo "Installe ce qui manque, puis relance ce script."; exit 1; }
echo "Moteur vidéo…"; (cd moteur && npm install --silent) && ok "Remotion"
echo "Transcription…"; python3 -m pip install --quiet faster-whisper numpy && ok "faster-whisper"
echo "Bruitages et musique…"; [ -f moteur/public/sons/pop.wav ] && ok "déjà là" || (cd outils && python3 sons.py ../moteur/public/sons && python3 musique_marche.py ../moteur/public/sons/marche.wav 120 && ok "fabriqués")
[ -f donnees/etat.json ] || cp donnees/etat-depart.json donnees/etat.json
[ -n "${ELEVENLABS_API_KEY:-}" ] && ok "Clé ElevenLabs trouvée" || echo "  ⚠️  Pense à ta clé ElevenLabs : export ELEVENLABS_API_KEY=\"ta-clé\" (voir README)"
echo "C'est prêt. Lance « claude » dans ce dossier et écris : Lance Bobine"
