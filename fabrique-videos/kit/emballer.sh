#!/usr/bin/env bash
# Pour le vendeur : fabrique l'archive à vendre (dist/clap-<version>.zip), sans données personnelles ni modules.
set -e
cd "$(dirname "$0")"
python3 - <<'PY'
import zipfile, pathlib, fnmatch
v = pathlib.Path('VERSION').read_text().strip(); n = 'clap'
EXCLURE = ['dist/*', 'moteur/node_modules*', 'moteur/public/courante/*', 'moteur/public/sons/*.wav', 'donnees/etat.json',
           'donnees/depenses.json', 'donnees/gouts.md', 'donnees/voix/*', 'donnees/videos/*', 'donnees/statistiques/*', 'donnees/comptes/*', 'donnees/comptes.json', 'donnees/credits.json', 'exemples/video-test/*', 'donnees/musiques/*', 'donnees/telephone.json', 'donnees/cle-elevenlabs.txt', 'donnees/cle-pixabay.txt', 'donnees/cle-uploadpost.txt', 'donnees/serveur.log', 'donnees/chef.log', 'systeme/*', 'moteur/public/musiques/*', 'moteur/src/courante/style/*.tsx', 'emballer.sh', '*.tmp', '.gitignore']
pathlib.Path('dist').mkdir(exist_ok=True); z = pathlib.Path('dist') / f'clap-{v}.zip'
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
    for p in sorted(pathlib.Path('.').rglob('*')):
        r = p.as_posix()
        if p.is_dir() or any(fnmatch.fnmatch(r, e) for e in EXCLURE) or r.startswith('moteur/node_modules'): continue
        f.write(p, f'{n}/{r}')
print(f'Archive prête : {z} ({z.stat().st_size // 1024} Ko)')
PY
