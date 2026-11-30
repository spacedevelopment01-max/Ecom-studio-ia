#!/usr/bin/env python3
"""Installe une nouvelle version de Clap par-dessus l'ancienne, sans rien perdre (lancé par le bouton « Mettre à jour »).

  python3 outils/mise_a_jour.py <adresse du paquet> <empreinte sha256>
  python3 outils/mise_a_jour.py <adresse> <empreinte> --module <id>   -> installe une nouveauté achetée (onglet « Nouveautés »)
  python3 outils/mise_a_jour.py --completer   -> fabrique ou installe ce qu'une nouvelle version demande en plus de
                                                 l'installation d'origine (sons d'ambiance, Pillow), remet à jour la racine
                                                 du dossier Clap (--racine) et les icônes (raccourcis du Bureau et du menu
                                                 Démarrer, Clap.app) si l'icône a changé ; sans risque, rapide si tout est
                                                 déjà là. Lancé après chaque mise à jour et au démarrage de Clap.
  python3 outils/mise_a_jour.py --migrer <dossier Clap> [--sans-systeme]
                                              -> range une installation d'avant 2.32 (tout à la racine du dossier) dans son
                                                 sous-dossier caché « .clap », sans rien perdre (lancé par « Lancer Clap »).
                                                 --sans-systeme : sous Windows, systeme/ est déplacé ensuite par le lanceur
                                                 (Python, qui tourne depuis ce dossier, ne peut pas le déplacer lui-même).
  python3 outils/mise_a_jour.py --racine      -> remet à la racine du dossier Clap « Lancer Clap » et « Lis-moi.txt » de cet
                                                 ordinateur (depuis lanceurs/), retire ceux de l'autre système et l'ancien
                                                 petit « Installer Clap » (2.32).

Depuis 2.33, le dossier Clap installé ne montre que « Lancer Clap », « Lis-moi.txt » et « Mes vidéos Clap » : tout le reste est
dans le sous-dossier caché « .clap » (RACINE ici). « Installer Clap » n'est que dans le dossier téléchargé, et contient tout Clap.
Les paquets de mise à jour gardent l'ancienne forme (tout à plat), que les anciennes versions savent installer ; ce fichier
sait installer les deux formes.

Télécharge le paquet, vérifie qu'il est intact (empreinte), puis remplace les fichiers de Clap. Ne touche jamais à ce qui
appartient à l'utilisateur ni à ce que l'installation a mis en place : donnees/ (chaînes, vidéos, clés, licence), systeme/
(Node, Python, FFmpeg), moteur/node_modules. Les fichiers qui n'existent plus dans la nouvelle version sont retirés (liste
.fichiers du paquet). Si les modules du moteur ont changé, ils sont réinstallés.
"""
import hashlib, json, os, re, shutil, subprocess, sys, urllib.request, zipfile, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
CLIENT = RACINE.parent if RACINE.name == '.clap' else None   # le dossier que voit l'utilisateur (None : ancienne forme)
GARDER = ('donnees/', 'systeme/', 'moteur/node_modules/', 'moteur/public/courante/', 'moteur/src/courante/style/', 'modules/', 'moteur/src/modules/', 'moteur/public/modules/')
WIN = os.name == 'nt'
SYSTEME_LANCEURS = 'windows' if WIN else 'mac'   # Mac et Linux : les .command
A_LA_RACINE = ('Installer Clap.bat', 'Lancer Clap.bat', 'Installer Clap.command', 'Lancer Clap.command', 'Lis-moi.txt')
# ce qu'une installation d'avant 2.32 avait à la racine (seulement ces noms-là sont rangés : jamais un fichier de l'utilisateur)
ANCIENS = ('app', 'outils', 'moteur', 'donnees', 'recettes', 'modules', 'exemples', 'lanceurs', '.claude', 'CLAUDE.md', 'README.md', 'LICENCE.md',
           'VERSION', 'installer.ps1', 'installer.sh', '.fichiers', 'recettes.clap', 'systeme')
# ce qui appartient à l'utilisateur ou à l'installation : en cas de doublon pendant le rangement, c'est l'ancien qui gagne
A_LUI = ('systeme', 'moteur/node_modules', 'moteur/public/courante', 'moteur/src/courante/style', 'moteur/public/sons', 'moteur/public/musiques')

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
    try: synchroniser_racine()
    except OSError: pass
    try: rafraichir_icones()
    except (OSError, subprocess.SubprocessError): pass

def rafraichir_icones():
    """Une nouvelle icône (app/images) remplace l'ancienne là où le système l'a copiée ou gardée en mémoire : sous Windows, les
    raccourcis de Clap (Bureau, menu Démarrer, épingle de la barre des tâches) sont refaits par lanceurs/raccourcis.ps1, qui
    copie l'icône sous un nom qui change avec elle ; sur Mac, l'icône de Clap.app est remplacée."""
    if WIN:
        ico, ps = RACINE / 'app' / 'images' / 'clap.ico', RACINE / 'lanceurs' / 'raccourcis.ps1'
        if not ico.exists() or not ps.exists() or not (RACINE / 'systeme').is_dir(): return
        h = hashlib.sha256(ico.read_bytes()).hexdigest()[:12]
        if (RACINE / 'systeme' / 'icones' / f'clap-{h}.ico').exists(): return   # déjà fait pour cette icône
        subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', str(ps)], check=False,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, creationflags=0x08000000)
    elif sys.platform == 'darwin':
        app = pathlib.Path(os.environ.get('CLAP_APPLICATIONS') or pathlib.Path.home() / 'Applications') / 'Clap.app'
        icns, dst, exe = RACINE / 'app' / 'images' / 'clap.icns', app / 'Contents' / 'Resources' / 'clap.icns', app / 'Contents' / 'MacOS' / 'Clap'
        if not (icns.exists() and dst.exists() and exe.exists()) or str(RACINE) not in exe.read_text(errors='replace'): return   # pas le Clap.app de ce Clap
        if dst.read_bytes() == icns.read_bytes(): return
        shutil.copyfile(icns, dst); os.utime(app)
        lsr = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'
        if os.path.exists(lsr): subprocess.run([lsr, '-f', str(app)], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)

def synchroniser_racine():
    """« Installer Clap », « Lancer Clap » et « Lis-moi.txt » de cet ordinateur à la racine du dossier Clap (depuis lanceurs/),
    ceux de l'autre système retirés. Un lanceur en train de tourner n'est jamais touché s'il est déjà le bon."""
    if not CLIENT: return []
    S = RACINE / 'lanceurs' / SYSTEME_LANCEURS; faits = []
    if not S.is_dir(): return []
    for f in S.iterdir():
        if not f.is_file(): continue
        d = CLIENT / f.name
        if not d.exists() or d.read_bytes() != f.read_bytes():
            shutil.copyfile(f, d); faits.append(f.name)
        if f.suffix == '.command':
            try: d.chmod(0o755)
            except OSError: pass
    autres = ('.command',) if WIN else ('.bat',)
    for n in A_LA_RACINE:
        f = CLIENT / n
        if not f.is_file(): continue
        # l'ancien petit « Installer Clap » (2.32) n'a plus sa place dans le dossier installé ; l'installeur autonome (tout Clap
        # dedans, plusieurs Mo), lui, reste là où l'utilisateur l'a décompressé
        if n.endswith(autres) or (n.startswith('Installer Clap.') and f.stat().st_size < 65536):
            try: f.unlink(); faits.append('-' + n)
            except OSError: pass
    return faits

def _supprimer(p):
    if p.is_dir() and not p.is_symlink(): shutil.rmtree(p, ignore_errors=True)
    else:
        try: p.unlink()
        except OSError: pass

def _fusionner(src, dst, rel, journal):
    """range src (ancienne racine) dans dst (.clap) : ce qui manque est déplacé ; en double, ce qui appartient à l'utilisateur
    (donnees/, systeme/, modules du moteur…) garde l'ancien, le code garde le nouveau"""
    a_lui = rel in A_LUI or (rel.startswith('donnees/') and rel.count('/') == 1 and rel != 'donnees/etat-depart.json')
    if not dst.exists() and not dst.is_symlink():
        shutil.move(str(src), str(dst)); journal.append(rel); return
    if a_lui:
        _supprimer(dst); shutil.move(str(src), str(dst)); journal.append(rel + ' (le tien)'); return
    if src.is_dir() and not src.is_symlink() and dst.is_dir():
        for c in list(src.iterdir()): _fusionner(c, dst / c.name, f'{rel}/{c.name}', journal)
        _supprimer(src); return
    _supprimer(src)   # du code ancien : la nouvelle version est déjà rangée

def _preparer_python(ancien, nouveau):
    """le Python de Clap (un « venv ») note le chemin de son dossier : on le corrige pour sa nouvelle place"""
    cfg = ancien / 'python' / 'pyvenv.cfg'
    if cfg.is_file():
        t = cfg.read_text(encoding='utf-8', errors='replace')
        n = t.replace(str(ancien), str(nouveau))
        if n != t: cfg.write_text(n, encoding='utf-8')

def _relier_python(ancien, nouveau):
    """après le déplacement (Mac, Linux) : les liens du venv qui visaient l'ancienne place visent la nouvelle"""
    b = nouveau / 'python' / 'bin'
    if not b.is_dir(): return
    for f in b.iterdir():
        if f.is_symlink():
            c = os.readlink(f)
            if c.startswith(str(ancien)):
                f.unlink(); f.symlink_to(str(nouveau) + c[len(str(ancien)):])

def migrer(client, sans_systeme=False):
    """Range une installation d'avant 2.32 (tout à la racine) dans « .clap », sans rien perdre. Sans risque si on la relance."""
    C = pathlib.Path(client).resolve(); N = C / '.clap'; N.mkdir(exist_ok=True); journal = []
    if (C / 'systeme').is_dir(): _preparer_python(C / 'systeme', N / 'systeme')
    for nom in ANCIENS:
        if nom == 'systeme' and sans_systeme: continue
        s = C / nom
        if s.exists() or s.is_symlink():
            _fusionner(s, N / nom, nom, journal)
            if nom == 'systeme' and not WIN: _relier_python(C / 'systeme', N / 'systeme')
    return journal

def main():
    if '--completer' in sys.argv: completer(); return
    if '--racine' in sys.argv: print(json.dumps({'racine': synchroniser_racine()}, ensure_ascii=False)); return
    if '--migrer' in sys.argv:
        k = sys.argv.index('--migrer'); client = sys.argv[k + 1] if len(sys.argv) > k + 1 and not sys.argv[k + 1].startswith('--') else str(RACINE)
        j = migrer(client, '--sans-systeme' in sys.argv)
        print(json.dumps({'ok': True, 'ranges': j}, ensure_ascii=False)); return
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
    if (S / '.clap' / 'VERSION').exists(): S = S / '.clap'   # un paquet à la nouvelle forme (dossier caché)
    if not (S / 'VERSION').exists() or not (S / 'app' / 'serveur.mjs').exists(): sys.exit('Ce paquet n’est pas un paquet Clap : rien n’a été changé.')
    lire_pkg = lambda: b''.join((RACINE / 'moteur' / n).read_bytes() if (RACINE / 'moteur' / n).exists() else b'-' for n in ('package.json', 'package-lock.json'))
    ancien_pkg = lire_pkg()
    anciens = set((RACINE / '.fichiers').read_text(encoding='utf-8').split('\n')) if (RACINE / '.fichiers').exists() else set()
    nouveaux = set()
    for f in S.rglob('*'):
        if not f.is_file(): continue
        r = f.relative_to(S).as_posix()
        if garde(r) or r in A_LA_RACINE: continue   # les lanceurs de la racine viennent de lanceurs/ (synchroniser_racine)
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
    synchroniser_racine()
    # la NOUVELLE version de ce fichier dit ce qu'il faut fabriquer ou installer en plus (sons d'ambiance, Pillow…)
    subprocess.run([sys.executable, str(RACINE / 'outils' / 'mise_a_jour.py'), '--completer'], check=False)
    print('✅ Clap ' + (RACINE / 'VERSION').read_text().strip() + ' est installé.')

if __name__ == '__main__': main()
