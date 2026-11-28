#!/usr/bin/env python3
"""Rend la vidéo d'un dossier (Mac, Windows, Linux) :
  python3 outils/rendu.py donnees/comptes/<compte>/videos/<id> [--brouillon]
Le dossier contient plans.tsx, config.json, minutage.json, voix_finale.wav.
Résultat : video.mp4 (son à -14 LUFS), controle.jpg (planche pour vérifier) et couverture.jpg (image de couverture,
prise au temps "couverture" de config.json, 1 s par défaut).
La mascotte et les dessins propres au compte (donnees/comptes/<compte>/style/*.tsx) sont copiés dans
moteur/src/courante/style/ : plans.tsx les importe avec  import {Mascotte} from './style/mascotte'.
Musique : config.json "musique": {"fichier": "musiques/mystere.wav"} (musiques du kit, moteur/public/musiques/)
ou {"fichier": "perso/<nom>"} (musiques déposées par l'utilisateur dans donnees/musiques/).
"""
import json, os, shutil, subprocess, sys, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
M = RACINE / 'moteur'
sys.path.insert(0, str(RACINE / 'outils'))
import systeme
def run(*a, **k): subprocess.run([str(x) for x in a], check=True, **k)
duree = systeme.duree

def preparer_moteur(D):
    C = M / 'src' / 'courante'; P = M / 'public' / 'courante'; P.mkdir(parents=True, exist_ok=True)
    shutil.copy(D / 'plans.tsx', C / 'plans.tsx'); shutil.copy(D / 'minutage.json', C / 'minutage.json')
    shutil.copy(D / 'voix_finale.wav', P / 'voix.wav')
    if (P / 'medias').exists(): shutil.rmtree(P / 'medias')
    if (D / 'medias').is_dir(): shutil.copytree(D / 'medias', P / 'medias')
    style = D.parent.parent / 'style'
    if (C / 'style').exists(): shutil.rmtree(C / 'style')
    (C / 'style').mkdir()
    if style.is_dir():
        for f in style.glob('*.tsx'):
            if not f.name.startswith('apercu'): shutil.copy(f, C / 'style' / f.name)
    cfg = json.loads((D / 'config.json').read_text(encoding='utf-8'))
    mus = cfg.get('musique')
    if mus and str(mus.get('fichier', '')).startswith('perso/'):
        src = RACINE / 'donnees' / 'musiques' / mus['fichier'][6:]
        if not src.exists(): sys.exit(f"Musique introuvable : {src}")
        dst = P / ('musique' + src.suffix.lower()); shutil.copy(src, dst); mus['fichier'] = 'courante/' + dst.name
    (C / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False), encoding='utf-8')
    return cfg

def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    D = pathlib.Path(sys.argv[1]).resolve(); brouillon = '--brouillon' in sys.argv
    cfg = preparer_moteur(D)
    npx = systeme.npx(); ffmpeg = systeme.ffmpeg()
    run(npx, 'tsc', '--noEmit', '-p', '.', cwd=M)
    nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
    if brouillon:
        V = D / 'brouillon.mp4'
        run(npx, 'remotion', 'render', 'src/index.ts', 'Video', V, *nav, '--concurrency=4', '--scale=0.5', '--log=error', cwd=M)
    else:
        brut = D / 'brut.mp4'; V = D / 'video.mp4'
        run(npx, 'remotion', 'render', 'src/index.ts', 'Video', brut, *nav, '--concurrency=4', '--crf=18', '--log=error', cwd=M)
        run(ffmpeg, '-v', 'error', '-y', '-i', brut, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', V)
        brut.unlink()
    d = duree(V); I = M / 'public' / 'courante' / 'planche'
    if I.exists(): shutil.rmtree(I)
    I.mkdir(parents=True)
    for k in range(12):
        run(ffmpeg, '-v', 'error', '-y', '-ss', f'{d * k / 12:.2f}', '-i', V, '-frames:v', '1', '-vf', 'scale=240:-2', I / f'{k:02d}.png')
    # la planche 6 x 2 est assemblée par le moteur vidéo (le FFmpeg fourni avec lui n'a pas l'effet « mosaïque »)
    run(npx, 'remotion', 'still', 'src/index.ts', 'Planche', D / 'controle.jpg', *nav, '--image-format=jpeg', '--log=error', cwd=M)
    run(ffmpeg, '-v', 'error', '-y', '-ss', str(cfg.get('couverture', 1.0)), '-i', V, '-frames:v', '1', '-q:v', '2', D / 'couverture.jpg')
    print(f'Vidéo : {V} ({d:.1f} s) — planche : {D / "controle.jpg"} — couverture : {D / "couverture.jpg"}')

if __name__ == '__main__': main()
