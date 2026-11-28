#!/usr/bin/env bash
# Rend la vidéo d'un dossier : bash outils/rendu.sh donnees/comptes/<compte>/videos/<id> [--brouillon]
# Le dossier contient plans.tsx, config.json, minutage.json, voix_finale.wav.
# Résultat : video.mp4 (son à -14 LUFS), controle.jpg (planche pour vérifier) et couverture.jpg (image de couverture,
# prise au temps "couverture" de config.json, 1 s par défaut).
set -euo pipefail
D="$(cd "$1" && pwd)"; RACINE="$(cd "$(dirname "$0")/.." && pwd)"; M="$RACINE/moteur"
cp "$D/plans.tsx" "$M/src/courante/plans.tsx"; cp "$D/config.json" "$M/src/courante/config.json"; cp "$D/minutage.json" "$M/src/courante/minutage.json"
mkdir -p "$M/public/courante"; cp "$D/voix_finale.wav" "$M/public/courante/voix.wav"
cd "$M"; npx tsc --noEmit -p .
NAV=(); [ -n "${NAVIGATEUR:-}" ] && NAV=(--browser-executable="$NAVIGATEUR")
if [ "${2:-}" = "--brouillon" ]; then
  npx remotion render src/index.ts Video "$D/brouillon.mp4" "${NAV[@]}" --concurrency=4 --scale=0.5 --log=error
  V="$D/brouillon.mp4"
else
  npx remotion render src/index.ts Video "$D/brut.mp4" "${NAV[@]}" --concurrency=4 --crf=18 --log=error
  ffmpeg -v error -y -i "$D/brut.mp4" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 "$D/video.mp4"; rm -f "$D/brut.mp4"
  V="$D/video.mp4"
fi
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
mkdir -p "$D/images"; i=0
for t in $(python3 -c "d=$DUR; print(' '.join(f'{d*k/12:.2f}' for k in range(12)))"); do ffmpeg -v error -y -ss "$t" -i "$V" -frames:v 1 -vf scale=240:-1 "$D/images/$(printf %02d $i).png"; i=$((i+1)); done
ffmpeg -v error -y -pattern_type glob -i "$D/images/*.png" -vf tile=6x2 "$D/controle.jpg"
COUV=$(python3 -c "import json;print(json.load(open('$D/config.json')).get('couverture',1.0))")
ffmpeg -v error -y -ss "$COUV" -i "$V" -frames:v 1 -q:v 2 "$D/couverture.jpg"
echo "Vidéo : $V ($DUR s) — planche : $D/controle.jpg — couverture : $D/couverture.jpg"
