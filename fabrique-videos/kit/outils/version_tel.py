#!/usr/bin/env python3
"""Une copie légère d'une vidéo, pour l'envoyer sur le téléphone (14 Mo au plus : la limite des pièces jointes de ntfy).
  python3 outils/version_tel.py <video.mp4> <sortie.mp4>
"""
import subprocess, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import systeme

def main():
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    src, out = sys.argv[1], sys.argv[2]
    d = max(1.0, systeme.duree(src))
    # débit vidéo pour tenir dans 13 Mo, son compris (128 kb/s), jamais plus de 4 Mb/s ni moins de 0,6 Mb/s
    kbps = int(max(600, min(4000, 13e6 * 8 / d / 1000 - 128)))
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', src, '-vf', "scale='min(720,iw)':-2", '-c:v', 'libx264', '-preset', 'medium',
                    '-b:v', f'{kbps}k', '-maxrate', f'{kbps}k', '-bufsize', f'{2 * kbps}k', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], check=True)
    print(out, round(pathlib.Path(out).stat().st_size / 1e6, 1), 'Mo')

if __name__ == '__main__': main()
