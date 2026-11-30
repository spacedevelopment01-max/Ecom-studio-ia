#!/usr/bin/env python3
"""Installe une nouvelle version de Clap par-dessus l'ancienne, sans rien perdre (lancé par le bouton « Mettre à jour »).

  python3 outils/mise_a_jour.py <adresse du paquet> <empreinte sha256>
  python3 outils/mise_a_jour.py <adresse> <empreinte> --module <id>   -> installe une nouveauté achetée (onglet « Nouveautés »)
  python3 outils/mise_a_jour.py --completer   -> fabrique ou installe ce qu'une nouvelle version demande en plus de
                                                 l'installation d'origine (sons d'ambiance, Pillow) ; sans risque, rapide si
                                                 tout est déjà là. Lancé après chaque mise à jour et au démarrage de Clap.

Télécharge le paquet, vérifie qu'il est intact (empreinte), puis remplace les fichiers de Clap. Ne touche jamais à ce qui
appartient à l'utilisateur ni à ce que l'installation a mis en place : donnees/ (chaînes, vidéos, clés, licence), systeme/
(Node, Python, FFmpeg), moteur/node_modules. Les fichiers qui n'existent plus dans la nouvelle version sont retirés (liste
.fichiers du paquet). Si les modules du moteur ont changé, ils sont réinstallés.
"""
import hashlib, json, os, re, shutil, subprocess, sys, urllib.request, zipfile, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
GARDER = ('donnees/', 'systeme/', 'moteur/node_modules/', 'moteur/public/courante/', 'moteur/src/courante/style/', 'modules/', 'moteur/src/modules/', 'moteur/public/modules/')

def garde(r): return any(r == g.rstrip('/') or r.startswith(g) for g in GARDER)

def completer():
    """Ce que « Installer Clap » fabrique chez le client et qu'une mise à jour n'apporte pas (les .wav ne sont pas dans les
    paquets ; les paquets Python ne sont installés qu'à l'installation)."""
    sons, amb = RACINE / 'moteur' / 'public' / 'sons', RACINE / 'outils' / 'ambiances.py'
    if amb.exists() and not ((sons / 'vent.wav').exists() and (sons / 'vagues.wav').exists()):
        subprocess.run([sys.executable, str(amb), str(sons)], check=False, stdout=subprocess.DEVNULL)   # style « peur »
    try: import PIL  # noqa: F401  (Pillow, pour les illusions d'optique)
    except ImportError:
        uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if os.name == 'nt' else 'uv')
        if uv.exists(): subprocess.run([str(uv), 'pip', 'install', '--quiet', '--python', sys.executable, 'pillow'], check=False)

def main():
    if '--completer' in sys.argv: completer(); return
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    url, attendu = sys.argv[1], sys.argv[2].lower()
    module = sys.argv[sys.argv.index('--module') + 1] if '--module' in sys.argv else None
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
    if module:
        # une nouveauté : seulement ses propres dossiers, rien d'autre n'est touché
        if not re.fullmatch(r'[a-z0-9-]{2,40}', module): sys.exit('Nom de nouveauté refusé.')
        ok = (f'modules/{module}/', f'moteur/src/modules/{module}/', f'moteur/public/modules/{module}/')
        racines = [p for p in N.iterdir() if p.is_dir()]
        S = racines[0] if len(racines) == 1 and not (N / 'modules').exists() else N
        if not (S / 'modules' / module / 'module.json').exists(): sys.exit('Ce paquet n’est pas cette nouveauté : rien n’a été changé.')
        mis = []
        for f in S.rglob('*'):
            if not f.is_file(): continue
            r = f.relative_to(S).as_posix()
            if not r.startswith(ok): continue
            d = RACINE / r; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, d); mis.append(r)
        shutil.rmtree(T, ignore_errors=True)
        print(f'✅ Nouveauté installée ({len(mis)} fichiers).'); return
    racines = [p for p in N.iterdir() if p.is_dir()]
    S = racines[0] if len(racines) == 1 and not (N / 'VERSION').exists() else N
    if not (S / 'VERSION').exists() or not (S / 'app' / 'serveur.mjs').exists(): sys.exit('Ce paquet n’est pas un paquet Clap : rien n’a été changé.')
    lire_pkg = lambda: b''.join((RACINE / 'moteur' / n).read_bytes() if (RACINE / 'moteur' / n).exists() else b'-' for n in ('package.json', 'package-lock.json'))
    ancien_pkg = lire_pkg()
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
    if lire_pkg() != ancien_pkg:
        print('Mise à jour des modules du moteur…', flush=True)
        # si ça échoue, rien n'est perdu : au démarrage, outils/moteur.py --reparer contrôle le moteur et le répare tout seul
        r = subprocess.run([shutil.which('npm') or shutil.which('npm.cmd') or 'npm', 'install', '--no-audit', '--no-fund'], cwd=RACINE / 'moteur', check=False)
        if r.returncode: print('Les modules du moteur se finiront au prochain démarrage de Clap (réparation automatique).', flush=True)
    shutil.rmtree(T, ignore_errors=True)
    # la NOUVELLE version de ce fichier dit ce qu'il faut fabriquer ou installer en plus (sons d'ambiance, Pillow…)
    subprocess.run([sys.executable, str(RACINE / 'outils' / 'mise_a_jour.py'), '--completer'], check=False)
    print('✅ Clap ' + (RACINE / 'VERSION').read_text().strip() + ' est installé.')

if __name__ == '__main__': main()
