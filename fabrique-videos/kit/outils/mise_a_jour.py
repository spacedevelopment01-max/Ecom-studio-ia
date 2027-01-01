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
  python3 outils/mise_a_jour.py --secours     -> (3.29) lancé par « Lancer Clap » juste avant de démarrer Clap, quand aucun Clap
                                                 ne tourne : si une mise à jour a été coupée pendant la copie, ou si la nouvelle
                                                 version n'a jamais réussi à démarrer depuis plus de 5 minutes, la version d'avant
                                                 est remise (code de sortie 10) ; sinon rien ne change (code 0). Rapide et sans
                                                 risque quand il n'y a rien à faire.
  python3 outils/mise_a_jour.py --revenir     -> (3.29) pareil, sans attendre les 5 minutes : pour le lanceur qui vient de voir
                                                 le nouveau Clap s'arrêter dès son démarrage. Ne fait rien si un Clap répond.

Depuis 2.33, le dossier Clap installé ne montre que « Lancer Clap », « Lis-moi.txt » et « Mes vidéos Clap » : tout le reste est
dans le sous-dossier caché « .clap » (RACINE ici). « Installer Clap » n'est que dans le dossier téléchargé, et contient tout Clap.
Les paquets de mise à jour gardent l'ancienne forme (tout à plat), que les anciennes versions savent installer ; ce fichier
sait installer les deux formes.

Télécharge le paquet, vérifie qu'il est intact (empreinte), puis remplace les fichiers de Clap. Ne touche jamais à ce qui
appartient à l'utilisateur ni à ce que l'installation a mis en place : donnees/ (chaînes, vidéos, clés, licence), systeme/
(Node, Python, FFmpeg), moteur/node_modules. Les fichiers qui n'existent plus dans la nouvelle version sont retirés (liste
.fichiers du paquet). Si les modules du moteur ont changé, ils sont réinstallés.
"""
import atexit, hashlib, json, os, re, shutil, subprocess, sys, time, urllib.error, urllib.request, zipfile, pathlib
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

def garde(r):
    """Ce chemin appartient à l'utilisateur ou à l'installation : la mise à jour n'y touche jamais.
    (3.29, troisième relecture) le chemin est d'abord remis au propre : avant, une ligne abîmée de la liste des anciens fichiers
    (« .\\donnees\\etat.json », « Donnees/etat.json » sur un disque qui ne distingue pas les majuscules, « ../autre ») ne
    ressemblait à aucun dossier gardé, et le fichier pouvait être retiré. Tout ce qui sortirait du dossier de Clap est gardé."""
    r = '/'.join(x for x in str(r).replace('\\', '/').split('/') if x not in ('', '.'))
    if not r or '..' in r.split('/') or ':' in r.split('/')[0]: return True
    r = r.lower()
    return any(r == g.rstrip('/') or r.startswith(g) for g in GARDER)

# 3.29 : le paquet fait près de 190 Mo, et une seule coupure faisait échouer toute la mise à jour (un seul essai, et rien du
# tout après lui pour une adresse sans chiffrement, celle de tous les paquets). Plusieurs essais, chacun reprend là où le
# précédent s'est arrêté quand le serveur le permet.
ESSAIS = 4               # essais du téléchargement
ATTENTES = (3, 8, 15)    # secondes d'attente entre deux essais
REPRISES = []            # les essais qui ont continué un paquet déjà commencé (le nombre d'octets déjà là)

class _Local(Exception):
    """le paquet ne s'écrit pas sur le disque (disque plein, fichier tenu par un autre programme) : réessayer n'y change rien"""

def telecharger(url, z, reprendre=True):
    """Le paquet, par plusieurs chemins : certains ordinateurs refusent un certificat que leur liste ne connaît pas (« certificate
    has expired », « unable to get local issuer certificate »). Après Python et sa liste, la liste de certificats tenue à jour
    (certifi), puis curl (celui du système, qui sait chercher le certificat qui manque). Quel que soit le chemin, l'empreinte
    du paquet est contrôlée ensuite : rien d'autre que le bon paquet n'est installé.
    3.29 : une coupure ne fait plus tout recommencer. Jusqu'à ESSAIS essais ; chacun demande la suite de ce qui est déjà sur
    le disque (en-tête Range), y compris ce qu'un clic précédent a laissé. Un serveur qui ne sait pas donner la suite répond
    200 avec tout le paquet : il est alors réécrit depuis le début. curl est essayé en dernier, pour toutes les adresses.
    Chaque ligne écrite pendant ce temps commence par « Téléchargement » (le serveur de Clap s'en sert pour savoir où on en est)."""
    import ssl
    entete = {'User-Agent': 'Clap'}
    suivi = {'reprendre': reprendre, 'pas': -1, 'dit': time.time()}
    def avancement(recu, total):
        # une ligne à chaque dixième, et au moins toutes les 20 secondes sur une connexion lente
        pas = recu * 10 // total if total else -1
        if (pas > suivi['pas'] and 0 < pas < 10) or time.time() - suivi['dit'] > 20:
            suivi['pas'] = max(pas, suivi['pas']); suivi['dit'] = time.time()
            print(f'Téléchargement… {recu * 100 // total} %' if total else f'Téléchargement… {recu // 1000000} Mo', flush=True)
    def certificat(e): return isinstance(e, ssl.SSLCertVerificationError) or isinstance(getattr(e, 'reason', None), ssl.SSLCertVerificationError)
    def par_urllib(ctx=None):
        deja = z.stat().st_size if suivi['reprendre'] and z.exists() else 0
        req = urllib.request.Request(url, headers={**entete, **({'Range': f'bytes={deja}-'} if deja else {})})
        with urllib.request.urlopen(req, timeout=60, context=ctx) as r:
            code, H = getattr(r, 'status', None) or 200, getattr(r, 'headers', None)
            lu = lambda nom: str((H.get(nom) if H is not None else None) or '')
            suite, total = False, None
            if deja and code == 206:
                m = re.match(r'bytes (\d+)-\d+/(\d+|\*)', lu('Content-Range'))
                if not m or int(m.group(1)) != deja:   # une suite qui ne commence pas où on s'est arrêté : on repart du début, sans reprise
                    suivi['reprendre'] = False; raise ConnectionError('suite du paquet inutilisable')
                suite, total = True, (int(m.group(2)) if m.group(2) != '*' else None)
                REPRISES.append(deja)
            elif lu('Content-Length').isdigit(): total = int(lu('Content-Length'))
            try: f = open(z, 'ab' if suite else 'wb')
            except OSError as e: raise _Local(e)
            recu = deja if suite else 0
            with f:
                while True:
                    bloc = r.read(1 << 18)
                    if not bloc: break
                    try: f.write(bloc)
                    except OSError as e: raise _Local(e)
                    recu += len(bloc); avancement(recu, total)
            # une connexion fermée avant la fin ne lève aucune erreur dans Python : on compare avec la taille annoncée
            if total is not None and recu < total: raise ConnectionError(f'paquet coupé à {recu} octets sur {total}')
    erreurs, ctx, k = [], None, 0
    while k < ESSAIS:
        try: return par_urllib(ctx)
        except _Local: raise   # 3.29 : telle quelle, avec son enveloppe : main() sait ainsi que c'est le disque, pas la connexion (voir _deplier)
        except Exception as e:
            erreurs.append(e)
            if isinstance(e, urllib.error.HTTPError):
                if e.code == 416 and suivi['reprendre'] and z.exists() and z.stat().st_size:   # ce qui est sur le disque n'est pas le début de ce paquet
                    suivi['reprendre'] = False; continue   # une seule fois : l'essai suivant réécrit tout depuis le début
                if 400 <= e.code < 500 and e.code not in (408, 425, 429): raise   # le paquet n'est pas là : réessayer n'y change rien
            elif certificat(e):
                if ctx is None and url.startswith('https:'):
                    try:
                        import certifi
                        ctx = ssl.create_default_context(cafile=certifi.where()); continue
                    except Exception: pass
                break   # certificat toujours refusé : seul curl peut encore passer
            k += 1
            if k < ESSAIS:
                print(f'Téléchargement interrompu : je le reprends (essai {k + 1} sur {ESSAIS})…', flush=True)
                time.sleep(ATTENTES[min(k, len(ATTENTES)) - 1])
    curl = shutil.which('curl.exe' if WIN else 'curl') or shutil.which('curl')
    if curl:
        print('Téléchargement… (par un autre chemin)', flush=True)
        try:
            p = subprocess.Popen([curl, '-sSfL', '--retry', '2', '--connect-timeout', '20', '-A', 'Clap', '-o', str(z), url],
                                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            fin = time.time() + 1800
            while True:
                try: p.wait(timeout=20); break
                except subprocess.TimeoutExpired:
                    if time.time() > fin: p.kill(); p.wait(); break
                    print(f'Téléchargement… {(z.stat().st_size if z.exists() else 0) // 1000000} Mo', flush=True)
            if p.returncode == 0 and z.exists() and z.stat().st_size: return
        except OSError: pass
    raise erreurs[-1]

def _deplier(e):
    """3.29 : (l'erreur à dire, vrai si le paquet n'a pas pu s'écrire sur le disque). Avant, l'enveloppe _Local était retirée
    dans telecharger : main() ne reconnaissait donc jamais une erreur d'écriture, gardait le paquet à moitié écrit et pouvait
    dire « connexion coupée » pour un fichier tenu par l'antivirus."""
    if isinstance(e, _Local): return (e.args[0] if e.args and isinstance(e.args[0], BaseException) else e), True
    return e, False

def raison_echec(e, local=False):
    """3.29 : pourquoi le paquet ne s'est pas téléchargé, dit au client. Avant, tout échec donnait « vérifie ta connexion », même
    quand c'était le serveur de Clap (404, 502), le disque ou un certificat refusé. « local » : le paquet n'a pas pu s'écrire
    sur le disque (voir _deplier)."""
    import ssl
    if isinstance(e, _Local): e, local = _deplier(e)
    r = getattr(e, 'reason', None)
    if 28 in (getattr(e, 'errno', None), getattr(r, 'errno', None)):
        return 'Ton disque est plein : la nouvelle version ne peut pas se télécharger. Fais un peu de place, puis réessaie.'
    if local:
        return ('Un autre programme tient le fichier de la mise à jour (souvent l’antivirus) : rien n’a été changé. '
                'Attends une minute, puis réessaie.')
    if isinstance(e, urllib.error.HTTPError):
        return (f'Le serveur de Clap ne donne pas la nouvelle version pour l’instant (réponse {e.code}) : ce n’est pas ta connexion, '
                'et rien n’a été changé. Réessaie dans une heure.')
    if isinstance(e, ssl.SSLCertVerificationError) or isinstance(r, ssl.SSLCertVerificationError):
        return ('Cet ordinateur refuse la connexion sécurisée vers Clap (certificat refusé) : rien n’a été changé. '
                'Vérifie que la date et l’heure de l’ordinateur sont justes, puis réessaie.')
    if isinstance(e, OSError) and not isinstance(e, (urllib.error.URLError, ConnectionError, TimeoutError)) and getattr(e, 'filename', None):
        return ('Un autre programme tient le fichier de la mise à jour (souvent l’antivirus) : rien n’a été changé. '
                'Attends une minute, puis réessaie.')
    return ('Je n’arrive pas à télécharger la nouvelle version (connexion coupée ou trop lente) : rien n’a été changé. '
            'Vérifie ta connexion à internet, puis réessaie.')

def empreinte_fichier(z):
    """l'empreinte (sha256) d'un fichier, lu par morceaux (un paquet de 190 Mo ne passe plus d'un bloc par la mémoire)"""
    h = hashlib.sha256()
    with open(z, 'rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''): h.update(bloc)
    return h.hexdigest()

def _vider(T, sauf=None):
    """3.29 : le dossier de travail d'une mise à jour, vidé de ce qu'une précédente y a laissé (sauf le paquet à moitié
    téléchargé, pour le reprendre). Ce qu'un autre programme tient encore reste là sans rien bloquer : avant, la création du
    dossier échouait alors (« La mise à jour n'a pas marché »)."""
    T.mkdir(parents=True, exist_ok=True)
    for p in list(T.iterdir()):
        if sauf is not None and p.name == sauf.name and p.is_file(): continue
        _supprimer(p)

_PORT = os.environ.get('CLAP_PORT', '')   # donné par le serveur de Clap à ses outils ; sinon le port de toujours
PING = f"http://127.0.0.1:{_PORT if _PORT.isdigit() else 4317}/api/ping"
RELANCES = []

def _clap_ouvert(ping=PING):
    """ce que répond le Clap ouvert sur cet ordinateur ({clap, version, lancee}), ou None s'il n'y en a pas"""
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(ping, timeout=3) as r: j = json.loads(r.read().decode('utf-8'))
    except Exception: return None
    return j if isinstance(j, dict) and j.get('clap') else None

def _version_disque():
    try: return (RACINE / 'VERSION').read_text(encoding='utf-8').strip()
    except OSError: return ''

PATIENCE = 120   # secondes laissées à un Clap très occupé pour répondre, à la fin d'une mise à jour

def _port_pris(ping):
    """quelque chose écoute-t-il encore là (Clap trop occupé pour répondre), ou plus rien du tout (Clap est fermé) ?"""
    import socket
    try: socket.create_connection(('127.0.0.1', int(ping.split(':')[2].split('/')[0])), timeout=2).close(); return True
    except TimeoutError: return True
    except (OSError, ValueError, IndexError): return False

def relancer_si_ancienne(ping=PING, attente=4, meme_version=False, patience=0):
    """Après une mise à jour : le Clap ouvert tourne encore avec l'ancienne version. Le lanceur l'arrête et démarre la nouvelle,
    sans ouvrir de fenêtre de plus (la page déjà ouverte se recharge toute seule) : le client n'a rien à faire. Au démarrage
    normal de Clap, la version qui tourne est celle du disque : rien ne se passe. Lancé à part, après un court délai, pour que
    l'installation finisse d'abord ; il survit à l'arrêt de l'ancien Clap.
    3.29, meme_version : après un retour à la version d'avant, le Clap ouvert a démarré sur des fichiers à moitié copiés mais
    annonce la bonne version (VERSION est maintenant copié en dernier) : le lanceur ne l'arrêterait pas. On lui demande donc de
    se fermer, et le lanceur le rouvre sur les fichiers remis.
    3.35, patience : une seule question, trois secondes : un ordinateur lent, encore occupé par la mise à jour, ne répondait pas
    à temps, et l'ancien Clap restait ouvert derrière la nouvelle page (une cliente, 1er janvier 2027 : « Ça n'a pas marché » en
    choisissant « Vinyle », que l'ancien ne connaît pas). On redemande tant que quelque chose écoute encore."""
    if RELANCES: return False   # jamais deux lanceurs pour un même passage (--completer peut l'appeler deux fois)
    j, fin = _clap_ouvert(ping), time.time() + patience
    while not j and time.time() < fin and _port_pris(ping): time.sleep(1); j = _clap_ouvert(ping)
    if not j: return False
    lancee, attendue = str(j.get('lancee') or ''), _version_disque()
    if not attendue or (lancee == attendue and not meme_version): return False
    # on ne ferme qu'un Clap dont on est sûr : celui qui a lancé cet outil (il lui donne CLAP_PORT), jamais un autre Clap de l'ordinateur
    if lancee == attendue and not _PORT.isdigit(): return False
    if not _lancer_lanceur(attente + (4 if lancee == attendue else 0)): return False
    RELANCES.append(lancee)
    if lancee == attendue:
        try:
            req = urllib.request.Request(ping.rsplit('/', 1)[0] + '/quitter', data=b'{}', method='POST', headers={'Content-Type': 'application/json'})
            urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=5).close()
        except Exception: pass
    return True

def _lancer_lanceur(attente):
    """le lanceur de Clap, lancé à part après « attente » secondes, en arrière-plan"""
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
    try: relancer_si_ancienne(patience=PATIENCE if '--suite' in sys.argv else 0)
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

A_COTE = '.maj.tmp'      # 3.29 : le nom, à côté du vrai, d'un fichier en train d'être posé (voir _poser)
DERNIERS = ('.fichiers', 'VERSION')   # 3.29 : posés tout à la fin, VERSION en dernier (voir remplacer)
SUIT_LA_VERSION = ('donnees/etat-depart.json',)   # le seul fichier de donnees/ qui suit la version (le modèle d'un nouveau compte)
DELAI_ESSAI = 300        # secondes laissées à une nouvelle version pour démarrer avant de la dire en panne (voir secours)

def _sur_disque(p):
    """le contenu du fichier est vraiment écrit sur le disque : une coupure de courant juste après ne le laisse pas vide"""
    try:
        with open(p, 'rb+') as f: os.fsync(f.fileno())
    except OSError: pass

def _poser(src, d):
    """3.29 : pose src à la place de d d'un seul geste : copié à côté (d + A_COTE), écrit pour de bon sur le disque, puis mis à
    sa place. Un arrêt en plein milieu (Clap fermé, ordinateur éteint) laisse l'ancien fichier entier ou le nouveau entier,
    jamais un fichier coupé : avant, la copie écrivait directement dans le fichier, et un serveur.mjs coupé empêchait Clap de
    démarrer, donc de revenir en arrière. Sur Mac et Linux, les scripts gardent leur droit d'exécution (une mise à jour le
    retirait : le zip ne le garde pas)."""
    d.parent.mkdir(parents=True, exist_ok=True)
    t = d.with_name(d.name + A_COTE)
    script = not WIN and d.suffix in ('.sh', '.command')
    try:
        try: shutil.copy2(src, t)
        except OSError as e:
            if getattr(e, 'errno', None) == 28: raise   # disque plein : surtout pas une copie directe, elle couperait le fichier
            # le nom d'à côté est refusé (chemin trop long sous Windows, dossier surveillé) : copie directe, comme avant 3.29
            shutil.copy2(src, d)
            if script: os.chmod(d, 0o755)
            return
        if script: os.chmod(t, 0o755)
        _sur_disque(t)
        for k in range(8):
            try: os.replace(t, d); return
            except PermissionError:   # Windows : le fichier est lu au même moment (antivirus, sauvegarde) ; on réessaie 3 secondes
                if k < 7: time.sleep(0.1 * (k + 1))
        shutil.copyfile(t, d)   # toujours refusé : le contenu est recopié par-dessus (comme avant 3.29), l'antivirus le laisse faire
    finally:
        try: t.unlink()
        except OSError: pass

def _au_journal(mot):
    """une ligne dans le journal de Clap (donnees/chef.log, celui du rapport envoyé au support)"""
    try:
        with open(RACINE / 'donnees' / 'chef.log', 'a', encoding='utf-8') as f: f.write(f'[{time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())}] {mot}\n')
    except OSError: pass

def _remettre():
    """remet la version d'avant depuis la copie de secours ; renvoie (fichiers remis, fichiers qui n'ont pas pu l'être)"""
    j = SECOURS / 'journal.json'
    if not j.exists(): return 0, 0
    try: J = json.loads(j.read_text(encoding='utf-8'))
    except (OSError, ValueError): J = {}
    # 3.29 : un journal abîmé qui n'est pas un objet (« [] », un nombre) arrêtait tout le retour sur une erreur, et rien n'était
    # remis. Il vaut un journal vide : tout ce qui a été sauvé est remis quand même (voir plus bas).
    if not isinstance(J, dict): J = {}
    for cle in ('ajoutes', 'remplaces'):
        J[cle] = [x for x in J[cle] if isinstance(x, str) and x] if isinstance(J.get(cle), list) else []
    n = rates = 0
    for rel in J.get('ajoutes', []):
        try: (RACINE / rel).unlink(); n += 1
        except OSError: pass
    # tout ce qui a été sauvé est remis, même ce que le journal n'a pas eu le temps de noter
    sauves = {f.relative_to(SECOURS / 'fichiers').as_posix() for f in (SECOURS / 'fichiers').rglob('*') if f.is_file() and not f.name.endswith(A_COTE)} if (SECOURS / 'fichiers').is_dir() else set()
    for rel in sorted(set(J.get('remplaces', [])) | sauves):
        src = SECOURS / 'fichiers' / rel
        if src.is_file():
            try: _poser(src, RACINE / rel); n += 1
            except OSError: rates += 1
    for rel in set(J.get('ajoutes', [])) | set(J.get('remplaces', [])):   # ce qu'une copie coupée net a laissé à côté
        try: (RACINE / (rel + A_COTE)).unlink()
        except OSError: pass
    if rates:
        # 3.29 : un fichier n'a pas pu revenir (tenu par un autre programme) : la copie de secours reste, et le démarrage
        # suivant recommence. Avant, elle était effacée quand même, et ce fichier restait à la nouvelle version pour toujours.
        for nom in ('fini', 'essai'):
            try: (SECOURS / nom).unlink()
            except OSError: pass
        return n, rates
    shutil.rmtree(SECOURS, ignore_errors=True)
    return n, 0

def remettre_ancienne():
    """Une mise à jour coupée en route (Clap fermé, ordinateur éteint, disque plein) : les fichiers déjà remplacés reviennent à
    l'ancienne version, ceux déjà ajoutés sont retirés. Lancé par une mise à jour qui échoue, et au démarrage suivant si elle a
    été coupée net. Renvoie le nombre de fichiers remis."""
    return _remettre()[0]

def _vivant(pid):
    """ce programme tourne-t-il encore ? (sous Windows, jamais os.kill : il arrêterait le programme ; comme outils/systeme.py)"""
    try: pid = int(pid)
    except (TypeError, ValueError): return False
    if pid <= 0: return False
    if WIN:
        try:
            import ctypes
            k = ctypes.windll.kernel32; h = k.OpenProcess(0x1000, False, pid)   # PROCESS_QUERY_LIMITED_INFORMATION
            if not h: return False
            code = ctypes.c_ulong(); ok = k.GetExitCodeProcess(h, ctypes.byref(code)); k.CloseHandle(h)
            return bool(ok) and code.value == 259   # STILL_ACTIVE
        except Exception: return False
    try: os.kill(pid, 0); return True
    except ProcessLookupError: return False
    except PermissionError: return True
    except OSError: return False

def _naissance(pid):
    """3.29 : le moment où ce programme a démarré (outils/systeme.py), ou None si on ne peut pas le savoir. Jamais une erreur :
    pendant un retour en arrière, systeme.py peut être celui d'une autre version (copie coupée entre les deux fichiers), qui ne
    connaît pas cette mesure ; on s'en tient alors au numéro du programme, comme avant."""
    try:
        ici = str(pathlib.Path(__file__).resolve().parent)
        if ici not in sys.path: sys.path.insert(0, ici)
        import systeme
        n = systeme._naissance(pid)
        return str(n) if n else None
    except Exception: return None

def _copie_en_cours():
    """3.29 : la copie d'une mise à jour tourne-t-elle encore ? Elle écrit son journal avant chaque fichier : un journal écrit
    il y a moins de 30 secondes, ou dont le programme (pid) vit encore et qui a moins de 10 minutes. Remettre l'ancienne
    version pendant qu'un autre programme copie la nouvelle mélangerait les deux.
    Le journal porte aussi le moment de démarrage du programme qui copie (« ne ») : après une coupure de courant, l'ordinateur
    redonne son numéro à un autre logiciel, et Clap attendait jusqu'à 10 minutes une copie qui ne tournait plus. Un journal
    sans « ne » (écrit par une version d'avant) : seul le numéro compte, comme avant."""
    j = SECOURS / 'journal.json'
    try: age = time.time() - j.stat().st_mtime
    except OSError: return False
    if (SECOURS / 'fini').exists(): return False
    if 0 <= age < 30: return True
    try: J = json.loads(j.read_text(encoding='utf-8')); pid, ne = J.get('pid'), J.get('ne')
    except (OSError, ValueError, AttributeError): pid = ne = None
    if not (bool(pid) and pid != os.getpid() and 0 <= age < 600 and _vivant(pid)): return False
    if ne:
        n = _naissance(pid)
        if n is not None and n != str(ne): return False   # ce numéro est aujourd'hui celui d'un autre logiciel : la copie ne tourne plus
    return True

TOUR = RACINE / 'donnees' / 'maj.verrou'

def _tour_tenu():
    """le programme qui a pris le tour tourne-t-il encore ? (coupé net, son verrou reste mais ne compte plus)"""
    try: J = json.loads(TOUR.read_text(encoding='utf-8')); pid, ne = J.get('pid'), J.get('ne')
    except FileNotFoundError: return False
    except (OSError, ValueError, AttributeError):   # pas encore écrit, ou abîmé : on lui laisse quelques secondes
        try: return time.time() - TOUR.stat().st_mtime < 10
        except OSError: return False
    if not pid or not _vivant(pid): return False
    n = _naissance(pid) if ne else None
    return n is None or n == str(ne)   # le même numéro, mais né à un autre moment : c'est un autre logiciel

def _rendre_tour(moi):
    try:
        if TOUR.read_text(encoding='utf-8') == moi: TOUR.unlink()
    except OSError: pass

def prendre_tour(maxi=1200):
    """3.34 : une seule installation à la fois, mise à jour ou nouveauté. Elles se servent du même dossier de travail : deux lancées
    ensemble (un deuxième clic) le vidaient l'une à l'autre, et la mise à jour s'arrêtait sur « Ce paquet n'est pas un paquet
    Clap ». La deuxième attend son tour. Le verrou d'un programme coupé net ne compte pas, et au bout de « maxi » secondes on
    passe quand même : une mise à jour n'est jamais bloquée pour toujours."""
    moi = json.dumps({'pid': os.getpid(), 'ne': _naissance(os.getpid())}); fin = time.time() + maxi; dit = refus = 0; repris = False
    while True:
        try:
            TOUR.parent.mkdir(parents=True, exist_ok=True)
            d = os.open(str(TOUR), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError: pass
        except OSError:   # Windows : un verrou en train d'être effacé refuse aussi, un court instant
            refus += 1
            if refus > 10: return False
        else:
            try:
                with os.fdopen(d, 'w', encoding='utf-8') as f: f.write(moi)
                if repris: time.sleep(0.5)   # deux programmes ont pu reprendre le même vieux verrou : le dernier écrit gagne
                if not repris or TOUR.read_text(encoding='utf-8') == moi:
                    atexit.register(_rendre_tour, moi); return True
            except FileNotFoundError: pass   # repris par l'autre au même moment : on attend derrière lui
            except OSError:   # disque plein : pas de verrou à moitié écrit, et la suite dira au client quoi faire
                try: TOUR.unlink()
                except OSError: pass
                return False
            repris = False
        if not _tour_tenu() or time.time() > fin:
            try: TOUR.unlink(); repris = True
            except FileNotFoundError: pass
            except OSError:
                if time.time() > fin: return False
        elif time.time() - dit >= 30:
            dit = time.time(); print('Une autre installation se termine, j’attends mon tour…', flush=True)
        time.sleep(0.5)

def _attendre_copie(maxi=600):
    """attend qu'une copie en cours ait fini ou se soit arrêtée ; faux si elle tourne toujours au bout de « maxi » secondes.
    3.29 : l'attente se dit (une ligne tout de suite, puis toutes les 30 secondes) : avant, elle durait jusqu'à 10 minutes
    sans un mot."""
    fin = time.time() + maxi; dit = 0
    while _copie_en_cours():
        if time.time() > fin: return False
        if time.time() - dit >= 30:
            dit = time.time(); print('Une mise à jour se termine, j’attends qu’elle ait fini…', flush=True)
        time.sleep(2)
    return True

def _effacer_secours():
    """la copie de secours ne sert plus (la nouvelle version a démarré). Le journal part en premier : sans lui, plus aucun retour
    en arrière n'est tenté. S'il est tenu par un autre programme, une marque le dit à sa place : une version qui marche n'est
    jamais remplacée par celle d'avant."""
    for nom in ('journal.json', 'journal.tmp'):
        try: (SECOURS / nom).unlink()
        except OSError: pass
    shutil.rmtree(SECOURS, ignore_errors=True)
    if (SECOURS / 'journal.json').exists():
        try: (SECOURS / 'demarree').write_text('1', encoding='utf-8')
        except OSError: pass

def _dire_retour(n, rates, raison):
    """le retour à la version d'avant, dit au journal du support et à la page (donnees/maj-retour.json)"""
    _au_journal(f'mise à jour : retour à la version d’avant ({raison}), {n} fichiers remis' + (f', {rates} encore tenus par un autre programme' if rates else ''))
    try: (RACINE / 'donnees' / 'maj-retour.json').write_text(json.dumps({'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'raison': raison, 'version': _version_disque(), 'fichiers': n, 'restants': rates}), encoding='utf-8')
    except OSError: pass

def secours(forcer=False):
    """3.29 : lancé par « Lancer Clap » juste avant de démarrer Clap, quand aucun Clap ne tourne. Avant, le retour en arrière
    n'était lancé que par le serveur de Clap une fois démarré : si la mise à jour coupée (ou la nouvelle version) l'empêchait
    de démarrer, Clap ne s'ouvrait plus jamais.
    - une copie coupée en route (journal sans « fini ») : la version d'avant est remise ;
    - une copie complète dont la nouvelle version n'a encore jamais démarré (la copie de secours est encore là : le nouveau
      Clap l'efface dès qu'il a démarré) : le premier passage note l'heure de l'essai ; si la copie de secours est toujours là
      plus de DELAI_ESSAI secondes après (ou tout de suite avec « forcer »), la nouvelle version ne démarre pas sur cet
      ordinateur, et la version d'avant est remise.
    Renvoie 10 si la version d'avant a été remise, 0 sinon."""
    if not (SECOURS / 'journal.json').exists(): return 0
    if (SECOURS / 'demarree').exists(): _effacer_secours(); return 0   # la nouvelle version a déjà démarré : rien à remettre
    if not _attendre_copie():
        print('Une mise à jour s’installe en ce moment : je n’y touche pas.', flush=True); return 0
    raison = 'copie coupée en route'
    if (SECOURS / 'fini').exists():
        if _clap_ouvert(): return 0   # un Clap répond : ce n'est pas un démarrage raté
        raison = 'la nouvelle version ne démarrait pas'
        if not forcer:
            e = SECOURS / 'essai'
            try: age = time.time() - float(e.read_text(encoding='utf-8'))
            except (OSError, ValueError): age = None
            if age is None:
                try: e.write_text(str(time.time()), encoding='utf-8')
                except OSError: pass
                return 0
            if not age >= DELAI_ESSAI: return 0
    n, rates = _remettre()
    if not n:
        # 3.29 : rien n'a été remis (copie de secours vide, ou tous ses fichiers tenus par un autre programme) : Clap n'est PAS
        # revenu à sa version d'avant. Avant, il l'annonçait quand même (« 0 fichiers remis », code 10, mot sur la page).
        _au_journal(f'mise à jour : retour à la version d’avant demandé ({raison}), mais rien n’a été remis'
                    + (f' : {rates} fichiers tenus par un autre programme' if rates else ' : la copie de secours était vide'))
        print((f'Clap n’a pas pu revenir à sa version d’avant pour l’instant ({rates} fichiers tenus par un autre programme) : il réessaiera à sa prochaine ouverture.'
               if rates else 'Rien à remettre : la copie de secours était vide.'), flush=True)
        return 0
    _dire_retour(n, rates, raison)
    print(f'Clap est revenu à sa version d’avant ({n} fichiers remis).', flush=True)
    return 10

def suite_secours(suite=False):
    """Au début de --completer : que faire de la copie de secours d'une mise à jour ?
    - une mise à jour coupée net la dernière fois (ordinateur éteint pendant la copie) : retour à la version d'avant ;
    - 3.29, une copie complète : la copie de secours reste jusqu'à ce que la NOUVELLE version ait vraiment démarré (avant, elle
      était effacée ici, avant le premier démarrage : une version qui ne démarrait pas n'avait aucun retour). Elle reste donc
      pendant la mise à jour elle-même (« suite »), et tant que le Clap ouvert est encore l'ancien ; le serveur de la nouvelle
      version lance --completer dès qu'il écoute : c'est là qu'elle est effacée."""
    if (SECOURS / 'demarree').exists(): _effacer_secours(); return
    if (SECOURS / 'journal.json').exists() and not (SECOURS / 'fini').exists():
        if not _attendre_copie(): return   # la copie tourne encore : on n'y touche pas
    if (SECOURS / 'journal.json').exists() and not (SECOURS / 'fini').exists():
        n, rates = _remettre()
        # 3.29 : la page ne dit « je suis revenu à la version d'avant » (maj-retour.json) que si quelque chose a vraiment été remis
        if n: _dire_retour(n, rates, 'copie coupée en route')
        else: _au_journal('mise à jour : copie coupée en route, rien à remettre' + (f' pour l’instant ({rates} fichiers tenus par un autre programme)' if rates else ''))
        print(f'Mise à jour inachevée : {n} fichiers remis à la version d’avant.', flush=True)
        # le Clap qui vient de démarrer a lu des fichiers à moitié copiés : il est relancé sur la version remise
        if n:
            try: relancer_si_ancienne(meme_version=True)
            except (OSError, ValueError, subprocess.SubprocessError): pass
        return
    if (SECOURS / 'journal.json').exists():
        if suite: return
        j = _clap_ouvert()
        if j and str(j.get('lancee') or '') != _version_disque(): return   # l'ancien Clap tourne encore
    _effacer_secours()

def _noter(J):
    t = SECOURS / 'journal.tmp'; t.write_text(json.dumps(J), encoding='utf-8')
    try: os.replace(t, SECOURS / 'journal.json')
    except PermissionError: (SECOURS / 'journal.json').write_text(json.dumps(J), encoding='utf-8')   # antivirus : écrit directement

ATTEND_DEMARRAGE = ('Une mise à jour vient d’être installée et Clap n’a pas encore redémarré dessus : quitte Clap, rouvre-le, puis '
                    'recommence si une mise à jour est encore proposée. Rien n’a été changé.')

def _secours_en_attente():
    """3.29 : une copie de secours complète (« fini ») que le démarrage de la nouvelle version n'a pas encore confirmée (c'est lui
    qui l'efface, voir suite_secours). C'est le seul moyen de revenir à la dernière version qui a vraiment tourné : une
    deuxième mise à jour lancée avant ce démarrage l'effaçait, et un retour en arrière ne remettait alors plus rien."""
    return (SECOURS / 'journal.json').exists() and (SECOURS / 'fini').exists() and not (SECOURS / 'demarree').exists()

def _plein(e):
    """cette erreur dit-elle que le disque est plein ? (28 ; Python y range aussi les deux codes de Windows)"""
    return getattr(e, 'errno', None) == 28

def remplacer(S, anciens, travail=None):
    """copie la nouvelle version (S) sur RACINE en gardant une copie de secours de chaque fichier remplacé ou retiré : si
    quoi que ce soit échoue en route, tout revient à l'ancienne version. « travail » : le dossier de travail de la mise à jour
    (le paquet et la nouvelle version dépliée), vidé avant un retour en arrière pour lui faire de la place."""
    if _secours_en_attente(): raise SystemExit(ATTEND_DEMARRAGE)
    shutil.rmtree(SECOURS, ignore_errors=True)
    if SECOURS.exists(): time.sleep(1); shutil.rmtree(SECOURS, ignore_errors=True)
    # 3.29 : un reste de l'ancienne copie de secours (fichier tenu par un autre programme) serait pris pour celle de cette mise
    # à jour, et de très vieux fichiers reviendraient à la place des bons : on ne commence pas
    if SECOURS.exists(): raise SystemExit('Clap n’arrive pas à préparer la mise à jour (un autre programme tient ses fichiers) : rien n’a été changé. Ferme les autres programmes, puis réessaie dans un moment.')
    (SECOURS / 'fichiers').mkdir(parents=True)
    J = {'remplaces': [], 'ajoutes': [], 'pid': os.getpid(), 'ne': _naissance(os.getpid())}; _noter(J)   # « ne » : voir _copie_en_cours
    def sauver(rel):
        d, b = RACINE / rel, SECOURS / 'fichiers' / rel
        if d.is_file():
            _poser(d, b); J['remplaces'].append(rel)   # posée d'un seul geste : une copie de secours coupée n'est jamais remise
        else: J['ajoutes'].append(rel)
    paquet = {}
    for f in S.rglob('*'):
        if not f.is_file(): continue
        rel = f.relative_to(S).as_posix()
        if (garde(rel) and rel not in SUIT_LA_VERSION) or rel in A_LA_RACINE: continue   # les lanceurs de la racine viennent de lanceurs/ (synchroniser_racine)
        paquet[rel] = f
    nouveaux = set(paquet)
    def poser(rel):
        f, d = paquet[rel], RACINE / rel
        if d.is_file() and d.stat().st_size == f.stat().st_size and d.read_bytes() == f.read_bytes(): return   # inchangé
        sauver(rel)
        _noter(J)   # avant chaque copie : un ordinateur éteint en route laisse toujours un journal complet
        _poser(f, d)
    try:
        # 3.29 : dans l'ordre des noms, et VERSION tout à la fin. Avant, VERSION passait parmi les premiers : « Lancer Clap »,
        # ouvert pendant la copie, voyait une autre version que celle qui tourne, arrêtait Clap et le relançait sur des
        # fichiers à moitié copiés.
        for rel in sorted(nouveaux - set(DERNIERS)): poser(rel)
        for rel in sorted(anciens - nouveaux):
            if rel and not garde(rel) and (RACINE / rel).is_file():
                sauver(rel); _noter(J); (RACINE / rel).unlink()
        for rel in DERNIERS:
            if rel in paquet: poser(rel)
        _noter(J)
    except BaseException as e:
        try: _noter(J)
        except OSError: pass   # disque plein : le retour en arrière se fait quand même (tout ce qui a été sauvé est remis)
        # 3.29 : le dossier de travail (le paquet et la nouvelle version dépliée, plus de 400 Mo) est vidé AVANT le retour en
        # arrière. Sur un disque plein, le retour échouait lui aussi faute de place, et Clap restait mélangé jusqu'à sa prochaine
        # ouverture ; la copie est arrêtée, ce dossier ne sert plus à rien (il était vidé juste après, de toute façon).
        if travail is not None: shutil.rmtree(travail, ignore_errors=True)
        rates = _remettre()[1]
        print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)   # pour le journal ; le client lit la phrase ci-dessous
        if _plein(e):
            # 3.29 : un disque plein se dit (avant : « un autre programme les tient », ce qui était faux)
            if rates: raise SystemExit(f'Ton disque est plein : la mise à jour s’est arrêtée en route, et {rates} fichiers n’ont pas pu revenir tout de suite. Fais un peu de place, puis quitte Clap et rouvre-le : il finira de revenir à sa version d’avant.')
            raise SystemExit('Ton disque est plein : la mise à jour s’est arrêtée en route. Clap est revenu à sa version d’avant, rien n’est perdu. Fais un peu de place, puis réessaie.')
        if rates: raise SystemExit(f'La mise à jour s’est arrêtée en route, et {rates} fichiers n’ont pas pu revenir tout de suite (un autre programme les tient) : quitte Clap puis rouvre-le, il finira de revenir à sa version d’avant.')
        raise SystemExit('La mise à jour s’est arrêtée en route : Clap est revenu à sa version d’avant, rien n’est perdu. Ferme les autres programmes, puis réessaie dans un moment.')
    return nouveaux

LIMITE_SUITE = 3600   # secondes laissées à npm, puis à la fin de la mise à jour (large : un ordinateur lent n'est pas une panne)

def lancer_borne(cmd, limite=None, check=False, **k):
    """3.29 : comme subprocess.run (rend le code de sortie), mais jamais sans fin. Avant, si npm ou la fin de la mise à jour ne
    rendait jamais la main, « Mise à jour… » restait affiché pour toujours. Au bout de « limite » secondes, le programme est
    arrêté (sous Windows, avec ceux qu'il a lancés) et la fonction rend None : la mise à jour se termine quand même."""
    p = subprocess.Popen(cmd, **k)
    try: code = p.wait(timeout=LIMITE_SUITE if limite is None else limite)
    except subprocess.TimeoutExpired:
        if WIN:
            try: sys.path.insert(0, str(RACINE / 'outils')); import arreter; arreter.arreter_arbre(p.pid)   # 3.33 : jamais « taskkill /T » (voir arreter.py)
            except Exception: pass
        try: p.kill()
        except OSError: pass
        try: p.wait(timeout=30)
        except subprocess.TimeoutExpired: pass
        print('Une étape de la mise à jour ne répondait plus : je l’ai arrêtée, elle se refera au prochain démarrage de Clap.', flush=True)
        return None
    if check and code: raise subprocess.CalledProcessError(code, cmd)
    return code

def main():
    # 3.35 : le serveur s'aperçoit lui-même qu'il est resté ouvert sur l'ancienne version (voir surveillerVersion, app/serveur.mjs)
    if '--relancer' in sys.argv: print(json.dumps({'relance': relancer_si_ancienne(patience=PATIENCE)})); return
    if '--completer' in sys.argv:
        # une mise à jour coupée net la dernière fois (ordinateur éteint pendant la copie) : retour à la version d'avant.
        # 3.29 : la copie de secours d'une mise à jour finie reste tant que la nouvelle version n'a pas vraiment démarré
        # (voir suite_secours) ; « --suite » = lancé par la mise à jour elle-même, l'ancien Clap tourne encore
        suite_secours('--suite' in sys.argv)
        completer(); return
    if '--secours' in sys.argv or '--revenir' in sys.argv:
        # pour « Lancer Clap », juste avant de démarrer Clap : 10 = Clap vient de revenir à sa version d'avant
        sys.exit(secours('--revenir' in sys.argv))
    if '--racine' in sys.argv: print(json.dumps({'racine': synchroniser_racine()}, ensure_ascii=False)); return
    if '--migrer' in sys.argv:
        k = sys.argv.index('--migrer'); client = sys.argv[k + 1] if len(sys.argv) > k + 1 and not sys.argv[k + 1].startswith('--') else str(RACINE)
        j = migrer(client, '--sans-systeme' in sys.argv)
        print(json.dumps({'ok': True, 'ranges': j}, ensure_ascii=False)); return
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    url, attendu = sys.argv[1], sys.argv[2].strip().lower()
    module = sys.argv[sys.argv.index('--module') + 1] if '--module' in sys.argv else None
    if not re.fullmatch(r'[0-9a-f]{64}', attendu): sys.exit('Cette mise à jour est mal décrite (empreinte illisible) : rien n’a été changé.')
    T = RACINE / 'donnees' / 'maj'
    prendre_tour()
    # 3.29 : jamais une deuxième mise à jour par-dessus une première que Clap n'a pas encore démarrée (voir _secours_en_attente) ;
    # dit avant de télécharger 190 Mo pour rien. Une nouveauté (--module) ne touche pas à la copie de secours : elle passe.
    if not module and _secours_en_attente(): sys.exit(ATTEND_DEMARRAGE)
    # 3.29 : le paquet porte le début de son empreinte dans son nom. Un téléchargement coupé reste là et se continue à
    # l'essai suivant (190 Mo à ne pas reprendre de zéro), sans jamais être pris pour le paquet d'une autre version.
    z = T / f'paquet-{attendu[:16]}.zip'
    def abandon(mot, garder_paquet=False):
        if garder_paquet:
            try: _vider(T, z); T.rmdir()   # il ne reste que le paquet commencé, que l'essai suivant continuera (rmdir : seulement si vide)
            except OSError: pass
        else: shutil.rmtree(T, ignore_errors=True)   # rien ne reste sur le disque après un échec (avant : jusqu'à 400 Mo)
        sys.exit(mot)
    # 3.29 : le dossier de travail ne se vidait pas toujours (fichier tenu par un antivirus), et sa création s'arrêtait
    # alors sur une erreur que personne ne lisait
    try: _vider(T, z)
    except OSError as e:
        print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)
        sys.exit('Clap n’arrive pas à préparer la mise à jour (son dossier de travail est tenu par un autre programme, ou le disque est plein) : rien n’a été changé. Ferme les autres programmes, puis réessaie dans un moment.')
    print('Téléchargement…', flush=True)
    deja_la = z.is_file() and empreinte_fichier(z) == attendu   # déjà entier sur le disque (arrêté juste après la fin) : rien à reprendre
    try: telecharger(url, z) if not deja_la else None
    except Exception as e:
        e, local = _deplier(e)   # 3.29 : une erreur d'écriture sur le disque est reconnue (le paquet à moitié écrit ne se garde pas)
        print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)   # pour le journal ; le client lit la phrase
        plein = getattr(e, 'errno', None) == 28
        abandon(raison_echec(e, local), garder_paquet=not plein and not local)
    h = empreinte_fichier(z)   # lue par morceaux : 190 Mo ne passent plus d'un coup en mémoire
    if h != attendu and REPRISES:
        # un paquet continué après une coupure et qui n'est pas le bon : on le reprend une fois de zéro avant de le dire abîmé
        print('Téléchargement à reprendre du début (le paquet reçu n’est pas complet)…', flush=True)
        try: telecharger(url, z, reprendre=False)
        except Exception as e:
            e, local = _deplier(e)
            print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)
            abandon(raison_echec(e, local))
        h = empreinte_fichier(z)
    if h != attendu: abandon('Le paquet téléchargé est abîmé ou n’est pas le bon (empreinte différente) : rien n’a été changé. Réessaie dans un moment.')
    N, k = T / 'nouveau', 0
    while N.exists(): k += 1; N = T / f'nouveau-{k}'   # jamais par-dessus le reste d'une ancienne mise à jour (fichier tenu par un autre programme)
    try:
        with zipfile.ZipFile(z) as zz:
            for n in zz.namelist():
                if n.startswith('/') or '..' in pathlib.PurePosixPath(n).parts: abandon('Paquet refusé (chemin anormal) : rien n’a été changé.')
            zz.extractall(N)
    except (OSError, zipfile.BadZipFile, EOFError) as e:
        print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)
        abandon('Ton disque est plein : la nouvelle version ne peut pas s’installer. Fais un peu de place, puis réessaie. Rien n’a été changé.' if getattr(e, 'errno', None) == 28
                else 'Je n’arrive pas à ouvrir la nouvelle version sur ton disque : rien n’a été changé. Ferme les autres programmes, puis réessaie dans un moment.')
    if module:
        # une nouveauté : seulement ses propres dossiers, rien d'autre n'est touché
        if not re.fullmatch(r'[a-z0-9-]{2,40}', module): abandon('Nom de nouveauté refusé.')
        ok = (f'modules/{module}/', f'moteur/src/modules/{module}/', f'moteur/public/modules/{module}/')
        racines = [p for p in N.iterdir() if p.is_dir()]
        S = racines[0] if len(racines) == 1 and not (N / 'modules').exists() else N
        if not (S / 'modules' / module / 'module.json').exists(): abandon('Ce paquet n’est pas cette nouveauté : rien n’a été changé.')
        mis = []
        try:
            for f in sorted(S.rglob('*')):
                if not f.is_file(): continue
                r = f.relative_to(S).as_posix()
                if not r.startswith(ok): continue
                _poser(f, RACINE / r); mis.append(r)   # chaque fichier d'un seul geste : jamais un fichier à moitié écrit
        except OSError as e:
            print('détail :', (str(e) or type(e).__name__)[:300], file=sys.stderr, flush=True)
            abandon('Cette nouveauté n’a pas pu s’installer jusqu’au bout (disque plein, ou un autre programme tient ses fichiers). Fais un peu de place, ferme les autres programmes, puis réessaie.')
        shutil.rmtree(T, ignore_errors=True)
        print(f'✅ Nouveauté installée ({len(mis)} fichiers).'); return
    racines = [p for p in N.iterdir() if p.is_dir()]
    S = racines[0] if len(racines) == 1 and not (N / 'VERSION').exists() else N
    if (S / '.clap' / 'VERSION').exists(): S = S / '.clap'   # un paquet à la nouvelle forme (dossier caché)
    if not (S / 'VERSION').exists() or not (S / 'app' / 'serveur.mjs').exists(): abandon('Ce paquet n’est pas un paquet Clap : rien n’a été changé.')
    lire_pkg = lambda: b''.join((RACINE / 'moteur' / n).read_bytes() if (RACINE / 'moteur' / n).exists() else b'-' for n in ('package.json', 'package-lock.json'))
    ancien_pkg = lire_pkg()
    anciens = set((RACINE / '.fichiers').read_text(encoding='utf-8').split('\n')) if (RACINE / '.fichiers').exists() else set()
    print('Installation de la nouvelle version…', flush=True)
    try: remplacer(S, anciens, travail=T)   # le modèle d'un nouveau compte (donnees/etat-depart.json) suit la version : il y passe aussi
    except SystemExit:
        shutil.rmtree(T, ignore_errors=True); raise
    (SECOURS / 'fini').write_text('1', encoding='utf-8')   # la copie est complète : plus de retour en arrière pour une copie coupée
    if lire_pkg() != ancien_pkg:
        print('Mise à jour des modules du moteur…', flush=True)
        # si ça échoue, rien n'est perdu : au démarrage, outils/moteur.py --reparer contrôle le moteur et le répare tout seul
        sys.path.insert(0, str(RACINE / 'outils')); import systeme   # npm lancé par node, jamais npm.cmd (voir systeme.npm)
        code = lancer_borne([*systeme.npm(), 'install', '--no-audit', '--no-fund'], cwd=RACINE / 'moteur', check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if code != 0: print('Les modules du moteur se finiront au prochain démarrage de Clap (réparation automatique).', flush=True)
    shutil.rmtree(T, ignore_errors=True)
    synchroniser_racine()
    # la NOUVELLE version de ce fichier dit ce qu'il faut fabriquer ou installer en plus (sons d'ambiance, Pillow…)
    # 3.29 : jamais sans fin (voir lancer_borne) ; ce qui n'a pas pu se finir se refait au démarrage de Clap (--completer)
    lancer_borne([sys.executable, str(RACINE / 'outils' / 'mise_a_jour.py'), '--suite', '--completer'], check=False)
    print('✅ Clap ' + (RACINE / 'VERSION').read_text().strip() + ' est installé.')

if __name__ == '__main__': main()
