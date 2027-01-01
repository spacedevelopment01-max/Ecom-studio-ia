#!/usr/bin/env python3
"""La version TikTok d'une vidéo physique (echappe, course, descente, combat) : la même image, sans la musique ni les notes calculées,
pour y poser dans l'appli le son conseillé (recettes/musique-tiktok.md). Rapide : l'image n'est pas refaite.

    python3 outils/physique/tiktok.py <dossier_video>

Il faut video.mp4 et son_tiktok.wav (écrit par echappe.py ou course.py : seulement de légers souffles quand un anneau
se brise ou qu'une bille sort, jamais de note, pour ne pas jurer avec le son ajouté). Écrit video-tiktok.mp4.
(`outils/rendu.py <dossier> --sans-musique` ne convient pas ici : la musique de ces vidéos est dans voix_finale.wav.)
"""
import pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import commun  # noqa: E402


def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    D = pathlib.Path(sys.argv[1]); V, S = D / 'video.mp4', D / 'son_tiktok.wav'
    if not V.exists() or not S.exists(): sys.exit('Il faut video.mp4 (rendu final) et son_tiktok.wav (calcul physique).')
    out = D / 'video-tiktok.mp4'
    subprocess.run([commun.systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(V), '-i', str(S), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', str(out)], check=True)
    print(f'Version TikTok, sans musique : {out}')


if __name__ == '__main__': main()
