#!/bin/bash
# bash fabrique-videos/verifier_videos.sh <vidéo ou adresse>… : lit chaque vidéo en entier, comme le ferait un téléphone, avant qu'elle parte
# en ligne. Une vidéo abîmée (envoyée avant d'être finie) s'ouvre en image figée chez le client : 1er janvier 2027, « impossible de lire
# cette vidéo ». Code 1 dès qu'une seule a un défaut.
mal=0
for v in "$@"; do
  n=$(ffmpeg -nostdin -v error -i "$v" -map 0 -f null - 2>&1 | wc -l); s=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v" 2>/dev/null)
  entetes=1; [ -f "$v" ] && entetes=$(python3 -I - "$v" <<'P'
import sys, struct
f = open(sys.argv[1], 'rb'); f.seek(0, 2); fin = f.tell(); p = n = 0; mp4 = False
while p + 8 <= fin:   # les boîtes d'un .mp4 : une seule table des matières (« moov »), ni zéro, ni deux
    f.seek(p); t, k = struct.unpack('>I4s', f.read(8)); mp4 = mp4 or k == b'ftyp'
    if t == 1: t = struct.unpack('>Q', f.read(8))[0]
    if k == b'moov': n += 1
    if t < 8 or not mp4: break
    p += t
print(n if mp4 else 1)
P
)
  if [ "$n" = 0 ] && [ -n "$s" ] && [ "$entetes" = 1 ]; then echo "bonne  $(basename "$v") (${s%.*} s)"; else echo "ABÎMÉE $(basename "$v") ($n défauts)"; mal=1; fi
done; exit $mal
