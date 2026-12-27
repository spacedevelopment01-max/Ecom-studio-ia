"""Le modèle de transcription de la voix (faster-whisper « small », environ 485 Mo) : le préparer une fois pour toutes.

  python3 outils/transcription.py --preparer   installation et réparation : code 0 quand il est prêt sur l'ordinateur
  python3 outils/transcription.py --dossier    le dossier où ranger ses fichiers (pour un téléchargement fait à part)

3.29 (installation chez un client : « le modèle de transcription ne se télécharge pas », sans autre explication). Dans
l'ordre, jusqu'à ce qu'un essai marche :
  1. déjà sur l'ordinateur : rien n'est demandé à Internet ;
  2. Hugging Face, sans le téléchargement « xet » (il échoue sur certains ordinateurs Windows), avec des délais longs, et
     les certificats de l'ordinateur (un antivirus qui inspecte les connexions fait refuser celles de Python) ;
  3. la copie de secours de Clap (même version, mêmes fichiers, tailles vérifiées), rangée là où la bibliothèque la cherche.
Puis le modèle est chargé une fois : un modèle présent qui ne démarre pas est dit comme tel, jamais comme un souci d'Internet.
S'il ne démarre pas alors que l'outil de transcription marche, il est téléchargé une deuxième fois (ses fichiers ne sont
vérifiés qu'à la taille : un fichier abîmé en route passait pour bon, et la même erreur revenait à chaque installation).
Pendant le téléchargement, une ligne dit où il en est toutes les 10 secondes (sans elle, 485 Mo passaient sans un mot).
La dernière ligne écrite commence par « PRET » ou « ERREUR : » (lue par l'installation).
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import os, sys, pathlib, time, shutil, urllib.request

for k, v in (('HF_HUB_DISABLE_SYMLINKS_WARNING', '1'), ('HF_HUB_DISABLE_TELEMETRY', '1'), ('HF_HUB_VERBOSITY', 'error'),
             ('HF_HUB_DISABLE_XET', '1'), ('HF_HUB_DOWNLOAD_TIMEOUT', '60'), ('HF_HUB_ETAG_TIMEOUT', '30'),
             ('HF_HUB_DISABLE_PROGRESS_BARS', '1')):
    os.environ.setdefault(k, v)

DEPOT = 'Systran/faster-whisper-small'
VERSION = '536b0662742c02347bc0e980a01041f333bce120'
FICHIERS = {'config.json': 2370, 'model.bin': 483546902, 'tokenizer.json': 2203239, 'vocabulary.txt': 459861}
MORCEAUX = {'model.bin': 4}   # la copie de secours range le gros fichier en 4 morceaux, recollés ici
MIROIR = f'https://pub-066b1bdc0c904999acde699755f654ab.r2.dev/modeles/faster-whisper-small/{VERSION}/'
if os.environ.get('CLAP_ESSAI_MIROIR'): MIROIR = os.environ['CLAP_ESSAI_MIROIR']   # pour les essais de Clap seulement (jamais chez un client)


def certificats():
    try:
        import truststore; truststore.inject_into_ssl()
    except Exception:
        pass


def magasin():
    try:
        from huggingface_hub import constants
        base = pathlib.Path(constants.HF_HUB_CACHE)
    except Exception:
        base = pathlib.Path(os.environ.get('HF_HOME', pathlib.Path.home() / '.cache' / 'huggingface')) / 'hub'
    return base / ('models--' + DEPOT.replace('/', '--'))


def dossier():
    return magasin() / 'snapshots' / VERSION


def complet(d=None):
    d = d or dossier()
    return all((d / f).is_file() and (d / f).stat().st_size == n for f, n in FICHIERS.items())


def ranger_reference():
    m = magasin(); (m / 'refs').mkdir(parents=True, exist_ok=True)
    (m / 'refs' / 'main').write_text(VERSION, encoding='utf-8')


def charger():
    """le modèle, sans rien demander à Internet s'il est déjà là"""
    import warnings; warnings.filterwarnings('ignore')
    from faster_whisper import WhisperModel
    try: return WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
    except Exception: return WhisperModel('small', device='cpu', compute_type='int8')


def depuis_hugging_face():
    from huggingface_hub import snapshot_download
    for essai in (1, 2):
        try:
            snapshot_download(DEPOT, revision=VERSION, allow_patterns=list(FICHIERS))
            ranger_reference()
            if complet(): return ''
            return 'fichiers incomplets'
        except Exception as e:
            err = f'{type(e).__name__}: {e}'.splitlines()[0][:200]
            if essai == 1: time.sleep(5)
    return err


def telecharger(url, dest):
    """télécharge `url` dans `dest` ; lève OSError si le fichier reçu n'a pas la taille annoncée par le serveur (connexion coupée)"""
    req = urllib.request.Request(url, headers={'User-Agent': 'Clap'})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, 'wb') as f:
        shutil.copyfileobj(r, f, 1 << 20)
        attendu = r.headers.get('Content-Length')
    if attendu and str(attendu).isdigit() and os.path.getsize(dest) != int(attendu):
        raise OSError(f'{os.path.basename(str(dest))} : {os.path.getsize(dest)} octets reçus sur {attendu}')


def depuis_miroir(essais=3):
    d = dossier(); d.mkdir(parents=True, exist_ok=True)
    for f, n in FICHIERS.items():
        if (d / f).is_file() and (d / f).stat().st_size == n: continue
        part = d / (f + '.partiel')
        for essai in range(1, essais + 1):
            try:
                if f in MORCEAUX:
                    # 3.29 : un morceau arrivé en entier reste sur le disque jusqu'à ce que le fichier soit recollé : une connexion
                    # coupée au 4e morceau ne fait plus retélécharger les 3 premiers (avant, tout repartait de zéro à chaque essai)
                    morceaux = [d / f'{f}.{i}' for i in range(1, MORCEAUX[f] + 1)]
                    for i, m in enumerate(morceaux, 1):
                        if m.is_file(): continue
                        en_cours = d / f'{f}.{i}.partiel'
                        telecharger(f'{MIROIR}{f}.{i}', en_cours)
                        en_cours.replace(m)
                    with open(part, 'wb') as sortie:
                        for m in morceaux:
                            with open(m, 'rb') as e: shutil.copyfileobj(e, sortie, 1 << 20)
                    if part.stat().st_size != n:   # un morceau gardé n'était pas le bon : ils repartent tous
                        for m in morceaux: m.unlink(missing_ok=True)
                        raise OSError(f'{f} : taille {part.stat().st_size} au lieu de {n}')
                    for m in morceaux: m.unlink(missing_ok=True)
                else:
                    telecharger(MIROIR + f, part)
                if part.stat().st_size != n: raise OSError(f'{f} : taille {part.stat().st_size} au lieu de {n}')
                part.replace(d / f); break
            except Exception as e:
                err = f'{type(e).__name__}: {e}'.splitlines()[0][:200]
                if essai == essais: return err
                time.sleep(5 * essai)
    ranger_reference()
    return '' if complet() else 'fichiers incomplets'


def recu():
    """ce qui est déjà arrivé du modèle, en octets (les fichiers en cours de téléchargement aussi ; un lien n'est pas compté)"""
    t = 0
    for racine, _, fichiers in os.walk(magasin()):
        for f in fichiers:
            c = os.path.join(racine, f)
            try:
                if not f.endswith('.refuse') and not os.path.islink(c): t += os.path.getsize(c)
            except OSError: pass
    return t


class Avancement:
    """3.29 : une ligne toutes les 10 secondes pendant le téléchargement (« … 37 % (180 sur 485 Mo) ») : l'installation la
    montre, et personne ne ferme plus la fenêtre en la croyant bloquée. S'arrête avant la dernière ligne (PRET ou ERREUR)."""
    def __init__(self, pas=10.0): self.pas = pas
    def __enter__(self):
        import threading
        self.fini = threading.Event(); total = sum(FICHIERS.values())
        def suivre():
            dernier = -1
            while not self.fini.wait(self.pas):
                try:
                    n = min(recu(), total); pc = min(99, int(100 * n / total))
                    if pc != dernier: dernier = pc; print(f'  … {pc} % ({n // 2**20} sur {total // 2**20} Mo)', flush=True)
                    else: print('  … toujours en cours', flush=True)
                except Exception: pass
        self.fil = threading.Thread(target=suivre, daemon=True); self.fil.start()
        return self
    def __exit__(self, *a):
        self.fini.set(); self.fil.join(timeout=15)


def telecharger_modele():
    """Hugging Face, puis la copie de secours de Clap : None quand le modèle est complet, sinon ce qui a bloqué chez l'un et l'autre"""
    with Avancement():
        e1 = depuis_hugging_face()
        if not e1 or complet(): return None
        print('Hugging Face ne répond pas bien : je prends la copie de secours de Clap…', flush=True)
        e2 = depuis_miroir()
        if not e2 or complet(): return None
    return e1, e2


def outil_absent():
    """l'outil de transcription lui-même ne se charge pas (rien à voir avec le modèle) : la raison, sinon ''"""
    try:
        import ctranslate2, faster_whisper   # noqa
        return ''
    except BaseException as e:
        d = f'{type(e).__name__}: {str(e)[:200]}'
        if sys.platform.startswith('win') and ('DLL' in d or 'WinError 126' in d):
            d += ' ; il manque sans doute « Microsoft Visual C++ Redistributable » (MSVCP140.dll) sur cet ordinateur'
        return d


def mettre_de_cote():
    """avant de retélécharger : le gros fichier du modèle (et celui que son lien désigne) sont mis de côté ; rend de quoi les remettre"""
    f = dossier() / 'model.bin'; L = []
    try:
        cible = f.resolve() if f.is_symlink() else None
        if cible and cible.is_file() and cible != f:
            os.replace(cible, str(cible) + '.refuse'); L.append((str(cible) + '.refuse', str(cible)))
        if f.is_symlink() or f.exists():
            os.replace(f, str(f) + '.refuse'); L.append((str(f) + '.refuse', str(f)))
    except OSError: pass
    return L


def preparer():
    certificats()
    if complet(): ranger_reference()   # fichiers posés à part (téléchargement de Windows) : la bibliothèque les trouve
    if not complet():
        print('Je télécharge le modèle de transcription (environ 485 Mo)…', flush=True)
        e = telecharger_modele()
        if e:
            print(f'ERREUR : le modèle de transcription ne se télécharge pas (Hugging Face : {e[0]} ; copie de Clap : {e[1]})', flush=True)
            return 2
    try:
        charger()
    except Exception as e:
        raison = f'{type(e).__name__}: {str(e)[:200]}'
        absent = outil_absent()
        if absent:
            print(f'ERREUR : le modèle de transcription est téléchargé mais ne démarre pas : l’outil de transcription ne se charge pas ({absent})', flush=True)
            return 3
        if isinstance(e, MemoryError):
            print(f'ERREUR : le modèle de transcription est téléchargé mais ne démarre pas : la mémoire manque ({raison})', flush=True)
            return 3
        # 3.29 : un modèle complet qui ne démarre pas alors que l'outil marche : son fichier est sans doute abîmé ; une deuxième fois
        print('Le modèle ne démarre pas : je le télécharge une deuxième fois (environ 485 Mo)…', flush=True)
        cote = mettre_de_cote()
        e2 = telecharger_modele() if cote else ('le fichier du modèle ne se laisse pas remplacer', 'pas essayée')
        if e2:
            for a, b in cote:   # rien de neuf n'est arrivé : l'ancien reprend sa place
                try:
                    if not os.path.lexists(b): os.replace(a, b)
                except OSError: pass
            print(f'ERREUR : le modèle de transcription est téléchargé mais ne démarre pas ({raison}) ; téléchargé une deuxième fois sans succès (Hugging Face : {e2[0]} ; copie de Clap : {e2[1]})', flush=True)
            return 3
        for a, _ in cote:
            try: os.remove(a)
            except OSError: pass
        try:
            charger()
        except Exception as e3:
            print(f'ERREUR : le modèle de transcription est téléchargé mais ne démarre pas, même téléchargé une deuxième fois ({type(e3).__name__}: {str(e3)[:200]})', flush=True)
            return 3
    print('PRET', flush=True)
    return 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--dossier' in a: print(dossier()); sys.exit(0)
    if '--preparer' in a: sys.exit(preparer())
    print(__doc__); sys.exit(1)
