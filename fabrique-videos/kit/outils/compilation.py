#!/usr/bin/env python3
"""Assemble plusieurs vidéos finies en une vidéo longue pour YouTube (gratuit : aucune nouvelle voix).

  python3 outils/compilation.py <dossier_sortie> <video1> <video2> … [--format horizontal|vertical] [--titres "T1" "T2" …]

<videoN> = dossier d'une vidéo finie (contenant video.mp4). Par défaut « horizontal » : 1920x1080, chaque vidéo verticale au
centre sur un fond flou de la même vidéo (le format des vidéos longues de YouTube). « vertical » garde le 1080x1920.
Sorties dans <dossier_sortie> : compilation.mp4 (son à -14 LUFS), chapitres.txt (« 0:00 Titre », à coller dans la
description : YouTube en fait des chapitres), couverture.jpg.
"""
import json, shutil, subprocess, sys, pathlib
def outil(n): return shutil.which(n) or n
FF, FP = outil('ffmpeg'), outil('ffprobe')
def duree(v): return float(subprocess.run([FP, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(v)], capture_output=True, text=True, check=True).stdout.strip())
def hms(s): s = int(s); return f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'

def main():
    a = sys.argv[1:]
    if len(a) < 3: print(__doc__); sys.exit(1)
    fmt = 'horizontal'
    if '--format' in a: i = a.index('--format'); fmt = a[i + 1]; del a[i:i + 2]
    titres = []
    if '--titres' in a: i = a.index('--titres'); titres = a[i + 1:]; a = a[:i]
    sortie = pathlib.Path(a[0]); sortie.mkdir(parents=True, exist_ok=True); dossiers = [pathlib.Path(x) for x in a[1:]]
    tmp = sortie / 'morceaux'; tmp.mkdir(exist_ok=True)
    W, H = (1920, 1080) if fmt == 'horizontal' else (1080, 1920)
    vf = (f'[0:v]split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:3,eq=brightness=-0.12[f];'
          f'[b]scale=-2:{H}[v];[f][v]overlay=(W-w)/2:0,fps=30,format=yuv420p[o]') if fmt == 'horizontal' else f'[0:v]scale={W}:{H},fps=30,format=yuv420p[o]'
    t, chap, liste = 0.0, [], []
    for k, d in enumerate(dossiers):
        v = d / 'video.mp4'
        if not v.exists(): sys.exit(f'Pas de video.mp4 dans {d} : la vidéo doit être finie (étape 4).')
        m = tmp / f'{k:03d}.mp4'
        subprocess.run([FF, '-v', 'error', '-y', '-i', str(v), '-filter_complex', vf, '-map', '[o]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
                        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', str(m)], check=True)
        titre = titres[k] if k < len(titres) else d.name
        chap.append(f'{hms(t)} {titre}'); t += duree(m); liste.append(f"file '{m.resolve().as_posix()}'")
    (tmp / 'liste.txt').write_text('\n'.join(liste) + '\n')
    brut = sortie / 'brut.mp4'
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(tmp / 'liste.txt'), '-c', 'copy', str(brut)], check=True)
    subprocess.run([FF, '-v', 'error', '-y', '-i', str(brut), '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', str(sortie / 'compilation.mp4')], check=True)
    brut.unlink(); shutil.rmtree(tmp)
    (sortie / 'chapitres.txt').write_text('\n'.join(chap) + '\n')
    subprocess.run([FF, '-v', 'error', '-y', '-ss', '2', '-i', str(sortie / 'compilation.mp4'), '-frames:v', '1', '-q:v', '2', str(sortie / 'couverture.jpg')], check=True)
    print(f'Compilation : {sortie / "compilation.mp4"} ({hms(t)}) — chapitres :\n' + '\n'.join(chap))

if __name__ == '__main__': main()
