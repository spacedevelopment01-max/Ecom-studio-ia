#!/bin/bash
# rendu.sh <sortie.mp4> : quatre tranches en même temps, puis le son
cd /tmp/claude-0/s/262362439077/scratchpad/planche; P=../atelier3d/env/bin/python; rm -f tr?.mp4; d=(0 150 330 515 720)
for k in 0 1 2 3; do $P film.py film tr$k.mp4 ${d[$k]} ${d[$((k+1))]} 2>tr$k.err & done; wait
for k in 0 1 2 3; do echo "file tr$k.mp4"; done > l.txt
ffmpeg -v error -y -f concat -i l.txt -i son.wav -map 0:v -map 1:a -c:v libx264 -preset medium -crf 18 -maxrate 24M -bufsize 30M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest $1 && ffprobe -v error -show_entries format=duration,size -of csv=p=0 $1; cat tr?.err
