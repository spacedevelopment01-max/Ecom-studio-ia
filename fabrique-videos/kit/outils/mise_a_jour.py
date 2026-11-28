#!/usr/bin/env python3
"""Installe une nouvelle version de Clap par-dessus l'ancienne, sans rien perdre (lancé par le bouton « Mettre à jour »).

  python3 outils/mise_a_jour.py <adresse du paquet> <empreinte sha256>

Télécharge le paquet, vérifie qu'il est intact (empreinte), puis remplace les fichiers de Clap. Ne touche jamais à ce qui
appartient à l'utilisateur ni à ce que l'installation a mis en place : donnees/ (chaînes, vidéos, clés, licence), systeme/
(Node, Python, FFmpeg), moteur/node_modules. Les fichiers qui n'existent plus dans la nouvelle version sont retirés (liste
.fichiers du paquet). Si les modules du moteur ont changé, ils sont réinstallés.
"""
import hashlib, json, os, shutil, subprocess, sys, urllib.request, zipfile, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
GARDER = ('donnees/', 'systeme/', 'moteur/node_modules/', 'moteur/public/courante/', 'moteur/src/courante/style/')

def garde(r): return any(r == g.rstrip('/') or r.startswith(g) for g in GARDER)

def main():
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    url, attendu = sys.argv[1], sys.argv[2].lower()
    T = RACINE / 'donnees' / 'maj'; shutil.rmtree(T, ignore_errors=True); T.mkdir(parents=True)
    z = T / 'clap.zip'
    print('Téléchargement…', flush=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'Clap'})
    with urllib.request.urlopen(req, timeout=120) as r, open(z, 'wb') as f: shutil.copyfileobj(r, f)
    h = hashlib.sha256(z.read_bytes()).hexdigest()
    if h != attendu: sys.exit('Le paquet téléchargé est abîmé ou n’est pas le bon (empreinte différente) : rien n’a été changé.')
    N = T / 'nouveau'
    with zipfile.ZipFile(z) as zz:
        for n in zz.namelist():
            if n.startswith('/') or '..' in pathlib.PurePosixPath(n).parts: sys.exit('Paquet refusé (chemin anormal) : rien n’a été changé.')
        zz.extractall(N)
    racines = [p for p in N.iterdir() if p.is_dir()]
    S = racines[0] if len(racines) == 1 and not (N / 'VERSION').exists() else N
    if not (S / 'VERSION').exists() or not (S / 'app' / 'serveur.mjs').exists(): sys.exit('Ce paquet n’est pas un paquet Clap : rien n’a été changé.')
    ancien_pkg = (RACINE / 'moteur' / 'package.json').read_bytes() if (RACINE / 'moteur' / 'package.json').exists() else b''
    anciens = set((RACINE / '.fichiers').read_text(encoding='utf-8').split('\n')) if (RACINE / '.fichiers').exists() else set()
    nouveaux = set()
    for f in S.rglob('*'):
        if not f.is_file(): continue
        r = f.relative_to(S).as_posix()
        if garde(r): continue
        nouveaux.add(r); d = RACINE / r; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, d)
    for r in anciens - nouveaux:
        if r and not garde(r) and (RACINE / r).is_file(): (RACINE / r).unlink()
    for nom in ('etat-depart.json',):   # le modèle d'un nouveau compte suit la version
        if (S / 'donnees' / nom).exists(): shutil.copy2(S / 'donnees' / nom, RACINE / 'donnees' / nom)
    if (RACINE / 'moteur' / 'package.json').read_bytes() != ancien_pkg:
        print('Mise à jour des modules du moteur…', flush=True)
        subprocess.run([shutil.which('npm') or shutil.which('npm.cmd') or 'npm', 'install', '--no-audit', '--no-fund'], cwd=RACINE / 'moteur', check=True)
    shutil.rmtree(T, ignore_errors=True)
    print('✅ Clap ' + (RACINE / 'VERSION').read_text().strip() + ' est installé.')

if __name__ == '__main__': main()
