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

def telecharger(url, z):
    """Le paquet, par plusieurs chemins : certains ordinateurs refusent un certificat que leur liste ne connaît pas (« certificate
    has expired », « unable to get local issuer certificate »). Après Python et sa liste, la liste de certificats tenue à jour
    (certifi), puis curl (celui du système, qui sait chercher le certificat qui manque). Quel que soit le chemin, l'empreinte
    du paquet est contrôlée ensuite : rien d'autre que le bon paquet n'est installé."""
    import ssl
    entete = {'User-Agent': 'Clap'}
    def par_urllib(ctx=None):
        req = urllib.request.Request(url, headers=entete)
        with urllib.request.urlopen(req, timeout=120, context=ctx) as r, open(z, 'wb') as f: shutil.copyfileobj(r, f)
    erreurs = []
    try: return par_urllib()
    except Exception as e: erreurs.append(e)
    if not url.startswith('https:'): raise erreurs[0]
    try:
        import certifi
        return par_urllib(ssl.create_default_context(cafile=certifi.where()))
    except Exception as e: erreurs.append(e)
    curl = shutil.which('curl.exe' if WIN else 'curl') or shutil.which('curl')
    if curl:
        r = subprocess.run([curl, '-sSfL', '--retry', '2', '-A', 'Clap', '-o', str(z), url], capture_output=True, text=True, timeout=900)
        if r.returncode == 0 and z.exists() and z.stat().st_size: return
    raise erreurs[0]

def relancer_si_ancienne(ping='http://127.0.0.1:4317/api/ping', attente=4):
    """Après une mise à jour : le Clap ouvert tourne encore avec l'ancienne version. Le lanceur l'arrête et démarre la nouvelle,
    sans ouvrir de fenêtre de plus (la page déjà ouverte se recharge toute seule) : le client n'a rien à faire. Au démarrage
    normal de Clap, la version qui tourne est celle du disque : rien ne se passe. Lancé à part, après un court délai, pour que
    l'installation finisse d'abord ; il survit à l'arrêt de l'ancien Clap."""
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(ping, timeout=3) as r: j = json.loads(r.read().decode('utf-8'))
    except Exception: return False
    lancee, attendue = str(j.get('lancee') or ''), (RACINE / 'VERSION').read_text(encoding='utf-8').strip() if (RACINE / 'VERSION').exists() else ''
    if not j.get('clap') or not attendue or lancee == attendue: return False
    if WIN:
        ps1 = RACINE / 'lanceurs' / 'lanceur.ps1'
        if not ps1.exists(): return False
        psh = os.path.join(os.environ.get('SystemRoot', r'C:\Windows'), 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
        env = {**os.environ, 'CLAP_LANCEUR': str(ps1)}
        cmd = [psh, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', f'Start-Sleep -Seconds {int(attente)}; & $env:CLAP_LANCEUR -Fond']
        # CREATE_NEW_PROCESS_GROUP | CREATE_NO_WINDOW, et si possible CREATE_BREAKAWAY_FROM_JOB (hors du groupe que Node arrête avec lui)
        for drapeaux in (0x00000200 | 0x08000000 | 0x01000000, 0x00000200 | 0x08000000):
            try:
                subprocess.Popen(cmd, env=env, cwd=str(RACINE), creationflags=drapeaux,
                                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True)
                break
            except OSError:
                if drapeaux == 0x00000200 | 0x08000000: raise
    else:
        sh = RACINE / 'lanceurs' / 'lanceur.sh'
        if not sh.exists(): return False
        subprocess.Popen(['/bin/bash', '-c', f'sleep {int(attente)}; exec /bin/bash "$0" --fond', str(sh)], cwd=str(RACINE), start_new_session=True,
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True)
    return True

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
    try: relancer_si_ancienne()
    except (OSError, ValueError, subprocess.SubprocessError): pass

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

SECOURS = RACINE / 'donnees' / 'maj-secours'   # hors de donnees/maj, que chaque mise à jour vide en commençant

def remettre_ancienne():
    """Une mise à jour coupée en route (Clap fermé, ordinateur éteint, disque plein) : les fichiers déjà remplacés reviennent à
    l'ancienne version, ceux déjà ajoutés sont retirés. Lancé par une mise à jour qui échoue, et au démarrage suivant si elle a
    été coupée net. Renvoie le nombre de fichiers remis."""
    j = SECOURS / 'journal.json'
    if not j.exists(): return 0
    try: J = json.loads(j.read_text(encoding='utf-8'))
    except (OSError, ValueError): J = {}
    n = 0
    for rel in J.get('ajoutes', []):
        try: (RACINE / rel).unlink(); n += 1
        except OSError: pass
    # tout ce qui a été sauvé est remis, même ce que le journal n'a pas eu le temps de noter
    sauves = {f.relative_to(SECOURS / 'fichiers').as_posix() for f in (SECOURS / 'fichiers').rglob('*') if f.is_file()} if (SECOURS / 'fichiers').is_dir() else set()
    for rel in sorted(set(J.get('remplaces', [])) | sauves):
        src = SECOURS / 'fichiers' / rel
        if src.is_file():
            d = RACINE / rel; d.parent.mkdir(parents=True, exist_ok=True)
            try: shutil.copy2(src, d); n += 1
            except OSError: pass
    shutil.rmtree(SECOURS, ignore_errors=True)
    return n

def _noter(J):
    t = SECOURS / 'journal.tmp'; t.write_text(json.dumps(J), encoding='utf-8')
    try: os.replace(t, SECOURS / 'journal.json')
    except PermissionError: (SECOURS / 'journal.json').write_text(json.dumps(J), encoding='utf-8')   # antivirus : écrit directement

def remplacer(S, anciens):
    """copie la nouvelle version (S) sur RACINE en gardant une copie de secours de chaque fichier remplacé ou retiré : si
    quoi que ce soit échoue en route, tout revient à l'ancienne version"""
    shutil.rmtree(SECOURS, ignore_errors=True); (SECOURS / 'fichiers').mkdir(parents=True)
    J = {'remplaces': [], 'ajoutes': []}; _noter(J)
    nouveaux, n = set(), 0
    def sauver(rel):
        d, b = RACINE / rel, SECOURS / 'fichiers' / rel
        if d.is_file():
            b.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(d, b); J['remplaces'].append(rel)
        else: J['ajoutes'].append(rel)
    try:
        for f in S.rglob('*'):
            if not f.is_file(): continue
            rel = f.relative_to(S).as_posix()
            if garde(rel) or rel in A_LA_RACINE: continue   # les lanceurs de la racine viennent de lanceurs/ (synchroniser_racine)
            nouveaux.add(rel); d = RACINE / rel
            if d.is_file() and d.stat().st_size == f.stat().st_size and d.read_bytes() == f.read_bytes(): continue   # inchangé
            sauver(rel); n += 1
            _noter(J)   # avant chaque copie : un ordinateur éteint en route laisse toujours un journal complet
            d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, d)
        for rel in anciens - nouveaux:
            if rel and not garde(rel) and (RACINE / rel).is_file():
                sauver(rel); (RACINE / rel).unlink()
        _noter(J)
    except BaseException as e:
        _noter(J); remettre_ancienne()
        print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)   # pour le journal ; le client lit la phrase ci-dessous
        raise SystemExit('La mise à jour s’est arrêtée en route : Clap est revenu à sa version d’avant, rien n’est perdu. Ferme les autres programmes, puis réessaie dans un moment.')
    return nouveaux

def main():
    if '--completer' in sys.argv:
        # une mise à jour coupée net la dernière fois (ordinateur éteint pendant la copie) : retour à la version d'avant
        if (SECOURS / 'journal.json').exists() and not (SECOURS / 'fini').exists():
            print(f'Mise à jour inachevée : {remettre_ancienne()} fichiers remis à la version d’avant.', flush=True)
        else: shutil.rmtree(SECOURS, ignore_errors=True)
        completer(); return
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
    try: telecharger(url, z)
    except Exception as e:
        sys.exit('Je n’arrive pas à télécharger la nouvelle version (connexion coupée ou trop lente) : rien n’a été changé. '
                 'Vérifie ta connexion à internet, puis réessaie.' if not isinstance(e, OSError) or getattr(e, 'errno', None) != 28
                 else 'Ton disque est plein : la nouvelle version ne peut pas se télécharger. Fais un peu de place, puis réessaie.')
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
    print('Installation de la nouvelle version…', flush=True)
    remplacer(S, anciens)
    (SECOURS / 'fini').write_text('1', encoding='utf-8')   # la copie est complète : plus de retour en arrière au démarrage
    for nom in ('etat-depart.json',):   # le modèle d'un nouveau compte suit la version
        if (S / 'donnees' / nom).exists(): shutil.copy2(S / 'donnees' / nom, RACINE / 'donnees' / nom)
    if lire_pkg() != ancien_pkg:
        print('Mise à jour des modules du moteur…', flush=True)
        # si ça échoue, rien n'est perdu : au démarrage, outils/moteur.py --reparer contrôle le moteur et le répare tout seul
        sys.path.insert(0, str(RACINE / 'outils')); import systeme   # npm lancé par node, jamais npm.cmd (voir systeme.npm)
        r = subprocess.run([*systeme.npm(), 'install', '--no-audit', '--no-fund'], cwd=RACINE / 'moteur', check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if r.returncode: print('Les modules du moteur se finiront au prochain démarrage de Clap (réparation automatique).', flush=True)
    shutil.rmtree(T, ignore_errors=True)
    synchroniser_racine()
    # la NOUVELLE version de ce fichier dit ce qu'il faut fabriquer ou installer en plus (sons d'ambiance, Pillow…)
    subprocess.run([sys.executable, str(RACINE / 'outils' / 'mise_a_jour.py'), '--completer'], check=False)
    print('✅ Clap ' + (RACINE / 'VERSION').read_text().strip() + ' est installé.')

if __name__ == '__main__': main()
