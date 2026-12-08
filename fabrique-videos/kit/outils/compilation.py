#!/usr/bin/env python3
"""Assemble plusieurs vidéos finies en une vidéo longue pour YouTube (gratuit : aucune nouvelle voix).

  python3 outils/compilation.py <dossier_sortie> <video1> <video2> … [--format horizontal|vertical] [--titres "T1" "T2" …]

<videoN> = dossier d'une vidéo finie (contenant video.mp4). Par défaut « horizontal » : 1920x1080, chaque vidéo verticale au
centre sur un fond flou de la même vidéo (le format des vidéos longues de YouTube). « vertical » garde le 1080x1920.
Le montage est fait par le moteur vidéo (composition « Compilation »).
Sorties dans <dossier_sortie> : compilation.mp4 (son à -14 LUFS), chapitres.txt (« 0:00 Titre », à coller dans la
description : YouTube en fait des chapitres), couverture.jpg.
"""
import json, os, shutil, subprocess, sys, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent; M = RACINE / 'moteur'
sys.path.insert(0, str(RACINE / 'outils'))
import systeme
def hms(s): s = int(s); return f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'

def main():
    a = sys.argv[1:]
    if len(a) < 3: print(__doc__); sys.exit(1)
    systeme.tour_moteur(a[0], lourd=True)   # un montage à la fois, et jamais pendant une voix gratuite (3.04)
    fmt = 'horizontal'
    if '--format' in a: i = a.index('--format'); fmt = a[i + 1]; del a[i:i + 2]
    titres = []
    if '--titres' in a: i = a.index('--titres'); titres = a[i + 1:]; a = a[:i]
    sortie = pathlib.Path(a[0]).resolve(); sortie.mkdir(parents=True, exist_ok=True); dossiers = [pathlib.Path(x) for x in a[1:]]
    P = M / 'public' / 'courante' / 'compil'
    if P.exists(): shutil.rmtree(P)
    P.mkdir(parents=True)
    t, chap, videos = 0.0, [], []
    for k, d in enumerate(dossiers):
        v = d / 'video.mp4'
        if not v.exists(): sys.exit(f'Pas de video.mp4 dans {d} : la vidéo doit être montée.')
        shutil.copy(v, P / f'{k:03d}.mp4'); du = systeme.duree(v)
        videos.append({'src': f'courante/compil/{k:03d}.mp4', 'duree': round(du - 0.02, 3)})
        chap.append(f'{hms(t)} {titres[k] if k < len(titres) else d.name}'); t += du
    props = sortie / 'props.json'; props.write_text(json.dumps({'videos': videos, 'format': fmt}), encoding='utf-8')
    brut = sortie / 'brut.mp4'
    nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
    subprocess.run([*systeme.remotion(), 'render', 'src/index.ts', 'Compilation', str(brut), f'--props={props}', *nav,
                    f'--concurrency={systeme.concurrence(4)}', '--crf=20', '--log=error'], cwd=M, check=True)
    ff = systeme.ffmpeg()
    subprocess.run([ff, '-v', 'error', '-y', '-i', str(brut), '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', str(sortie / 'compilation.mp4')], check=True)
    brut.unlink(); props.unlink(); shutil.rmtree(P)
    (sortie / 'chapitres.txt').write_text('\n'.join(chap) + '\n', encoding='utf-8')
    subprocess.run([ff, '-v', 'error', '-y', '-ss', '2', '-i', str(sortie / 'compilation.mp4'), '-frames:v', '1', '-q:v', '2', str(sortie / 'couverture.jpg')], check=True)
    print(f'Compilation : {sortie / "compilation.mp4"} ({hms(t)}) — chapitres :\n' + '\n'.join(chap))

if __name__ == '__main__': main()
