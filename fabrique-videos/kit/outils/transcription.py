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
La dernière ligne écrite commence par « PRET » ou « ERREUR : » (lue par l'installation).
"""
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
    req = urllib.request.Request(url, headers={'User-Agent': 'Clap'})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, 'wb') as f:
        shutil.copyfileobj(r, f, 1 << 20)


def depuis_miroir():
    d = dossier(); d.mkdir(parents=True, exist_ok=True)
    for f, n in FICHIERS.items():
        if (d / f).is_file() and (d / f).stat().st_size == n: continue
        part = d / (f + '.partiel')
        for essai in (1, 2, 3):
            try:
                if f in MORCEAUX:
                    with open(part, 'wb') as sortie:
                        for i in range(1, MORCEAUX[f] + 1):
                            m = d / f'{f}.{i}'
                            telecharger(f'{MIROIR}{f}.{i}', m)
                            with open(m, 'rb') as e: shutil.copyfileobj(e, sortie, 1 << 20)
                            m.unlink()
                else:
                    telecharger(MIROIR + f, part)
                if part.stat().st_size != n: raise OSError(f'{f} : taille {part.stat().st_size} au lieu de {n}')
                part.replace(d / f); break
            except Exception as e:
                err = f'{type(e).__name__}: {e}'.splitlines()[0][:200]
                if essai == 3: return err
                time.sleep(5 * essai)
    ranger_reference()
    return '' if complet() else 'fichiers incomplets'


def preparer():
    certificats()
    if complet(): ranger_reference()   # fichiers posés à part (téléchargement de Windows) : la bibliothèque les trouve
    if not complet():
        print('Je télécharge le modèle de transcription (environ 485 Mo)…', flush=True)
        e1 = depuis_hugging_face()
        if e1 and not complet():
            print('Hugging Face ne répond pas bien : je prends la copie de secours de Clap…', flush=True)
            e2 = depuis_miroir()
            if e2 and not complet():
                print(f'ERREUR : le modèle de transcription ne se télécharge pas (Hugging Face : {e1} ; copie de Clap : {e2})', flush=True)
                return 2
    try:
        charger()
    except Exception as e:
        print(f'ERREUR : le modèle de transcription est téléchargé mais ne démarre pas ({type(e).__name__}: {str(e)[:200]})', flush=True)
        return 3
    print('PRET', flush=True)
    return 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--dossier' in a: print(dossier()); sys.exit(0)
    if '--preparer' in a: sys.exit(preparer())
    print(__doc__); sys.exit(1)
