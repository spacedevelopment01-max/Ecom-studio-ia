#!/usr/bin/env bash
# Installe Bobine : moteur vidéo, navigateur de rendu, transcription, bruitages. À lancer une fois depuis ce dossier.
set -e
ok() { printf '  ✅ %s\n' "$1"; }; manque() { printf '  ❌ %s — %s\n' "$1" "$2"; ERREUR=1; }
ERREUR=0; echo "Vérification…"
if command -v node >/dev/null; then V=$(node -p "process.versions.node.split('.')[0]"); [ "$V" -ge 18 ] && ok "Node $(node -v)" || manque Node "version 18 ou plus nécessaire : https://nodejs.org"; else manque Node "installe-le : https://nodejs.org"; fi
if command -v python3 >/dev/null; then python3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)" && ok "Python $(python3 --version | cut -d' ' -f2)" || manque Python "version 3.9 ou plus nécessaire"; else manque Python "installe-le : https://www.python.org"; fi
command -v ffmpeg >/dev/null && ok "FFmpeg" || manque FFmpeg "Mac : brew install ffmpeg — Linux : sudo apt install ffmpeg — Windows : lance plutôt installer.ps1"
command -v claude >/dev/null && ok "Claude Code" || echo "  ⚠️  Claude Code introuvable : https://claude.com/claude-code"
[ "$ERREUR" = 1 ] && { echo "Installe ce qui manque, puis relance ce script."; exit 1; }
echo "Moteur vidéo…"; (cd moteur && npm install --silent --no-fund --no-audit) && ok "Remotion"
echo "Navigateur de rendu…"; (cd moteur && npx remotion browser ensure >/dev/null 2>&1) && ok "prêt" || echo "  ⚠️  sera téléchargé au premier rendu"
echo "Transcription (environ 500 Mo la première fois)…"
python3 -m pip install --quiet faster-whisper numpy 2>/dev/null || python3 -m pip install --quiet --user faster-whisper numpy
python3 -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')" && ok "faster-whisper et son modèle"
echo "Bruitages et musique…"; if [ -f moteur/public/sons/pop.wav ]; then ok "déjà là"; else (cd outils && python3 sons.py ../moteur/public/sons >/dev/null && python3 musique_marche.py ../moteur/public/sons/marche.wav 120 >/dev/null) && ok "fabriqués"; fi
echo "Musiques de fond…"; if [ -f moteur/public/musiques/liste.json ]; then ok "déjà là"; else python3 outils/musiques.py moteur/public/musiques 120 >/dev/null && ok "6 musiques libres de droits"; fi
mkdir -p donnees/musiques
python3 outils/comptes.py preparer >/dev/null && ok "Ton premier compte est prêt"
[ -n "${ELEVENLABS_API_KEY:-}" ] && ok "Clé ElevenLabs trouvée" || echo "  ⚠️  Pense à ta clé ElevenLabs : export ELEVENLABS_API_KEY=\"ta-clé\" (voir README)"
echo; echo "C'est prêt. Lance « claude » dans ce dossier, puis tape : /bobine"
