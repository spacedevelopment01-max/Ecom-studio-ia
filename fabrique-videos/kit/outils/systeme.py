"""Trouve les outils dont Clap a besoin, où qu'ils soient (Mac, Windows, Linux).

FFmpeg : la variable BOBINE_FFMPEG, sinon celui de l'ordinateur, sinon celui fourni avec le moteur vidéo (Remotion),
qui suffit à Clap : on n'a donc rien à installer de plus.
"""
import glob, os, shutil, pathlib, sys
RACINE = pathlib.Path(__file__).resolve().parent.parent
WIN = sys.platform.startswith('win')

def _remotion(nom):
    for d in sorted(glob.glob(str(RACINE / 'moteur' / 'node_modules' / '@remotion' / 'compositor-*'))):
        f = pathlib.Path(d) / (nom + ('.exe' if WIN else ''))
        if f.exists(): return str(f)
    return None

def ffmpeg(): return os.environ.get('BOBINE_FFMPEG') or shutil.which('ffmpeg') or _remotion('ffmpeg') or 'ffmpeg'
def ffprobe(): return os.environ.get('BOBINE_FFPROBE') or shutil.which('ffprobe') or _remotion('ffprobe') or 'ffprobe'
def npx(): return shutil.which('npx') or shutil.which('npx.cmd') or 'npx'
def node(): return shutil.which('node') or shutil.which('node.exe') or 'node'
def tsc():
    """La vérification des dessins (TypeScript) du moteur vidéo, jamais « npx tsc » : sur un ordinateur sans TypeScript,
    npx télécharge un faux paquet « tsc » qui échoue (« This is not the tsc command you are looking for »).
    Rend la commande à lancer dans moteur/, ou None si TypeScript n'est pas installé (outils/moteur.py --reparer l'installe)."""
    t = RACINE / 'moteur' / 'node_modules' / 'typescript' / 'bin' / 'tsc'
    return [node(), str(t)] if t.exists() else None
def python(): return sys.executable or ('python' if WIN else 'python3')
def duree(fichier):
    import subprocess
    return float(subprocess.run([ffprobe(), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(fichier)],
                                capture_output=True, text=True, check=True).stdout.strip())

def lire_texte(p):
    """Lit un fichier texte en UTF-8 ; s'il vient d'une ancienne version sous Windows (autre format), le lit quand même."""
    b = pathlib.Path(p).read_bytes()
    try: return b.decode('utf-8')
    except UnicodeDecodeError: return b.decode('cp1252', errors='replace')


# ——— Plusieurs vidéos à la fois (depuis 2.40) : Clap travaille sur 3 demandes en même temps. Deux verrous les empêchent de
# se gêner. ———
import contextlib, json as _json, time as _time, atexit as _atexit


@contextlib.contextmanager
def verrou(fichier, attente=10.0):
    """L'état d'un compte (etat.json) se lit et s'écrit d'un seul geste, jamais par deux à la fois (le serveur prend le même
    verrou : <fichier>.verrou). Un verrou oublié (plus de 30 s) est retiré ; au bout de « attente » secondes, on écrit quand même."""
    v = pathlib.Path(str(fichier) + '.verrou'); fin = _time.time() + attente; a_moi = False
    while True:
        try:
            os.close(os.open(str(v), os.O_CREAT | os.O_EXCL | os.O_WRONLY)); a_moi = True; break
        except FileExistsError:
            try:
                if _time.time() - v.stat().st_mtime > 30: v.unlink()
            except OSError: pass
            if _time.time() > fin: break
            _time.sleep(0.02)
        except OSError: break
    try: yield
    finally:
        if a_moi:
            try: v.unlink()
            except OSError: pass


def _vivant(pid):
    """ce programme tourne-t-il encore ? (sous Windows, jamais os.kill : il arrêterait le programme)"""
    try: pid = int(pid)
    except (TypeError, ValueError): return False
    if pid <= 0: return False
    if WIN:
        import ctypes
        k = ctypes.windll.kernel32; h = k.OpenProcess(0x1000, False, pid)   # PROCESS_QUERY_LIMITED_INFORMATION
        if not h: return False
        code = ctypes.c_ulong(); ok = k.GetExitCodeProcess(h, ctypes.byref(code)); k.CloseHandle(h)
        return bool(ok) and code.value == 259   # STILL_ACTIVE
    try: os.kill(pid, 0); return True
    except ProcessLookupError: return False
    except PermissionError: return True
    except OSError: return False


def tour_moteur(qui=''):
    """L'atelier du moteur vidéo (moteur/src/courante, moteur/public/courante) ne sert qu'à un montage à la fois : chaque outil
    qui s'en sert (rendu, aperçu, vérification, compilation, images d'illusion) attend ici son tour, puis le garde jusqu'à
    la fin du programme. Un outil lancé par celui qui a le tour (même variable CLAP_TOUR_MOTEUR) passe sans attendre.
    Pendant l'attente, donnees/moteur-file/<pid>.json dit qui attend (la page affiche « attend son tour pour le montage »)."""
    tour('moteur', qui)


TOURS = {'moteur': ('moteur-occupe.verrou', 'moteur-file', 'CLAP_TOUR_MOTEUR', 'Une autre vidéo est au montage : j’attends mon tour…'),
         'voix': ('voix-occupee.verrou', 'voix-file', 'CLAP_TOUR_VOIX', 'Une autre voix gratuite se fabrique : j’attends mon tour…')}


_veille = None


def veiller_serveur():
    """2.89 : un programme lancé par Clap (directement ou par Claude) s'arrête de lui-même si Clap s'est fermé. Sous Windows,
    fermer Clap ne ferme pas ce qu'il a lancé : une voix gratuite continuait seule, gardait le tour et ralentissait tout (le
    journal du propriétaire, 5 décembre 2026 : plusieurs voix en même temps). Sans Clap (commande à la main), rien ne change."""
    global _veille
    pid = os.environ.get('CLAP_SERVEUR_PID')
    if _veille or not pid or not pid.isdigit(): return
    import threading
    def boucle():
        while True:
            _time.sleep(20)
            if not _vivant(int(pid)): os._exit(3)
    _veille = threading.Thread(target=boucle, daemon=True); _veille.start()


def tour(quoi, qui=''):
    """Un seul à la fois : « moteur » (le montage) ou « voix » (la voix gratuite, qui prend toute la puissance de l'ordinateur)."""
    nom_verrou, nom_file, VAR, message = TOURS[quoi]
    veiller_serveur()
    D = RACINE / 'donnees'; D.mkdir(exist_ok=True)
    V = D / nom_verrou
    jeton = os.environ.get(VAR)
    if jeton:
        try:
            if _json.loads(V.read_text(encoding='utf-8')).get('jeton') == jeton: return
        except Exception: pass
    jeton = f'{os.getpid()}-{_time.time():.3f}'
    F = D / nom_file; F.mkdir(exist_ok=True); moi = F / f'{os.getpid()}.json'
    for x in F.glob('*.json'):   # les fiches laissées par un programme arrêté pendant qu'il attendait
        if x.stem.isdigit() and not _vivant(int(x.stem)):
            try: x.unlink()
            except OSError: pass
    annonce = False
    while True:
        try:
            fd = os.open(str(V), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, _json.dumps({'pid': os.getpid(), 'jeton': jeton, 'qui': str(qui), 'depuis': _time.time()}).encode('utf-8')); os.close(fd)
            break
        except FileExistsError:
            try:
                h = _json.loads(V.read_text(encoding='utf-8'))
                # un tour n'est pris de force que si celui qui l'a s'est arrêté : une voix gratuite peut durer plus de 90 minutes sur un
                # ordinateur lent, et deux voix en même temps se ralentissaient au point de sembler bloquées (2.88) ; au-delà de 5 h,
                # le tour est perdu quoi qu'il arrive (Clap n'attend jamais une demande plus de 4 h)
                perime = not _vivant(h.get('pid')) or _time.time() - float(h.get('depuis', 0)) > (5 * 3600 if quoi == 'voix' else 90 * 60)
            except Exception:
                perime = _time.time() - V.stat().st_mtime > 60 if V.exists() else False
            if perime:
                try: V.unlink()
                except OSError: pass
                continue
            if not annonce:
                try: moi.write_text(_json.dumps({'qui': str(qui), 'depuis': _time.time()}), encoding='utf-8')
                except OSError: pass
                print(message, flush=True); annonce = True
            _time.sleep(2)
    try: moi.unlink()
    except OSError: pass
    os.environ[VAR] = jeton

    def rendre():
        try:
            if _json.loads(V.read_text(encoding='utf-8')).get('jeton') == jeton: V.unlink()
        except Exception: pass
    _atexit.register(rendre)


def rendre_tour(quoi):
    """rend le tour avant la fin du programme (un long travail fait de petites étapes laisse passer les autres entre deux)"""
    nom_verrou, _f, VAR, _m = TOURS[quoi]
    jeton = os.environ.pop(VAR, None); V = RACINE / 'donnees' / nom_verrou
    try:
        if jeton and _json.loads(V.read_text(encoding='utf-8')).get('jeton') == jeton: V.unlink()
    except Exception: pass
