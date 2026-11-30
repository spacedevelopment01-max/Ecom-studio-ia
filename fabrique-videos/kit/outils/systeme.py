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
