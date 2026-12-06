#!/usr/bin/env python3
"""Clap, style « illusion » : la version pour TikTok, sans la musique (on y ajoute dans l'appli le son conseillé).

  python3 outils/illusions/sans_musique.py <dossier de la vidéo>      -> <dossier>/video-tiktok.mp4

Dans une illusion, la musique calculée par l'ordinateur EST la piste « voix » (voix_finale.wav) : `outils/rendu.py
--sans-musique` la garderait donc. Ici, l'image de video.mp4 est reprise telle quelle (aucun nouveau rendu, quelques
secondes) et le son est remplacé par un silence de la même durée.
"""
import pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))   # outils/ (systeme.py)
import systeme


def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    D = pathlib.Path(sys.argv[1]); V = D / 'video.mp4'; out = D / 'video-tiktok.mp4'
    if not V.exists(): sys.exit('Fais d’abord le rendu final (video.mp4).')
    # un son muet fait ici (l'entrée lavfi manque au FFmpeg du moteur vidéo), aussi long que la vidéo
    r = subprocess.run([systeme.ffprobe(), '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(V)], capture_output=True, text=True)
    try: duree = float(r.stdout.strip()) + 0.5
    except ValueError: duree = 600.0
    muet = D / 'muet.wav'; systeme.silence_wav(muet, duree, sr=48000, canaux=2)
    try:
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(V), '-i', str(muet),
                        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart',
                        str(out)], check=True)
    finally: muet.unlink(missing_ok=True)
    print(f'Version sans musique (son muet, image identique) : {out}')


if __name__ == '__main__':
    main()
