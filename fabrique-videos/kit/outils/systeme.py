"""Trouve les outils dont Clap a besoin, où qu'ils soient (Mac, Windows, Linux).

FFmpeg : la variable BOBINE_FFMPEG, sinon celui de l'ordinateur, sinon celui fourni avec le moteur vidéo (Remotion),
qui suffit à Clap : on n'a donc rien à installer de plus.
"""
import glob, os, shutil, pathlib, sys
RACINE = pathlib.Path(__file__).resolve().parent.parent
WIN = sys.platform.startswith('win')

try: import aide   # 3.34 : « --help » répond tout de suite, sans attendre son tour (outils/aide.py)
except ImportError: pass   # une copie coupée en route (mise à jour, retour en arrière) : il ne manque que le mode d'emploi, jamais le reste (la réparation passe par ici)

def _remotion(nom):
    for d in sorted(glob.glob(str(RACINE / 'moteur' / 'node_modules' / '@remotion' / 'compositor-*'))):
        f = pathlib.Path(d) / (nom + ('.exe' if WIN else ''))
        if f.exists(): return str(f)
    return None

def _outil(nom, variable):
    """FFmpeg ou FFprobe, toujours un vrai programme. Sous Windows, jamais le raccourci systeme/bin/<nom>.cmd : un .cmd passe
    par cmd.exe, qui casse sur un dossier au nom accentué ou avec un signe spécial (chez un client, « C:\\Users\\<nom avec
    accents> » : tous les appels à FFmpeg échouaient, la création de voix et le contrôle aussi, 6 décembre 2026)."""
    v = os.environ.get(variable)
    if v: return v
    t = shutil.which(nom)
    if t and WIN and not t.lower().endswith('.exe'): t = _remotion(nom) or shutil.which(nom + '.exe') or t   # .cmd, ou le script de Git Bash
    return t or _remotion(nom) or nom
def remplacer(tmp, f, essais=25):
    """os.replace qui tient bon sous Windows : un fichier lu au même moment par un autre programme (Clap lui-même, un antivirus,
    la sauvegarde) refuse d'être remplacé (PermissionError) ; on réessaie pendant quelques secondes au lieu d'échouer."""
    import time
    for k in range(essais):
        try: return os.replace(tmp, f)
        except PermissionError:
            if k == essais - 1:
                # toujours refusé : le contenu est recopié par-dessus le fichier au lieu de le remplacer (l'antivirus le laisse faire)
                shutil.copyfile(tmp, f)
                try: os.remove(tmp)
                except OSError: pass
                return
            time.sleep(0.05 + 0.02 * k)

def ecrire_json(f, o, **kw):
    """écrit un fichier JSON d'un seul geste (fichier temporaire propre à ce programme, puis remplacement)"""
    import json, random
    f = pathlib.Path(f); tmp = f.with_name(f'{f.name}.{os.getpid()}-{random.randrange(1 << 30)}.tmp')
    tmp.write_text(json.dumps(o, **{'ensure_ascii': False, 'indent': 1, **kw}), encoding='utf-8')
    try: remplacer(tmp, f)
    except BaseException:
        try: tmp.unlink()
        except OSError: pass
        raise

# ——— le FFmpeg du moteur vidéo (Remotion) est réduit : chez la plupart des clients (Windows surtout), c'est le seul FFmpeg de
# l'ordinateur. Il n'a que 42 filtres (ni ebur128, ni fps, ni afade, ni drawtext, ni hstack), ne sait pas écrire de son ou
# d'image « brut » (-f s16le, f32le, rawvideo) et n'a pas l'entrée lavfi (anullsrc). Avant 2.94, le contrôle des vidéos, la
# musique composée et le contrôle des jeux échouaient chez eux. Tout passe donc par ce qu'il sait faire : WAV et AVI, lus ici.
def _riff(b, pos, fin):
    while pos + 8 <= fin:
        i, n = b[pos:pos + 4], int.from_bytes(b[pos + 4:pos + 8], 'little')
        yield pos, i, n
        if n == 0xFFFFFFFF: return   # taille inconnue (écrit dans un tuyau) : ce morceau va jusqu'au bout
        pos += 8 + n + (n & 1)

def donnees_wav(b):
    """les échantillons d'un WAV (même écrit dans un tuyau, où la taille des données reste inconnue)"""
    for pos, i, n in _riff(b, 12, len(b)):
        if i == b'data': return b[pos + 8:] if n == 0xFFFFFFFF or pos + 8 + n > len(b) else b[pos + 8:pos + 8 + n]
    return b''

def pcm16(entree, sr, canaux=1):
    """le son de « entree » (liste d'options FFmpeg qui se termine par -i <fichier>) en échantillons 16 bits, comme -f s16le"""
    import subprocess
    r = subprocess.run([ffmpeg(), '-v', 'error', *map(str, entree), '-vn', '-ac', str(canaux), '-ar', str(sr), '-c:a', 'pcm_s16le', '-f', 'wav', '-'],
                       capture_output=True)
    if r.returncode: return b''   # pas de piste son (ou fichier illisible) : rien, l'appelant le dit (« la vidéo n'a pas de son »)
    x = donnees_wav(r.stdout); return x[:len(x) - len(x) % (2 * canaux)]

def images_grises(entree, largeur, hauteur, par_seconde):
    """les images de la vidéo, réduites et en gris, mises bout à bout (largeur × hauteur octets chacune), comme -f rawvideo"""
    import subprocess
    r = subprocess.run([ffmpeg(), '-v', 'error', *map(str, entree), '-an', '-vf', f'scale={largeur}:{hauteur},format=gray', '-r', str(par_seconde),
                        '-c:v', 'rawvideo', '-pix_fmt', 'gray', '-f', 'avi', '-'], capture_output=True)
    if r.returncode: return b''   # pas d'image (ou fichier illisible)
    b, t, I = r.stdout, largeur * hauteur, []
    for pos, i, n in _riff(b, 12, len(b)):
        if i == b'LIST' and b[pos + 8:pos + 12] == b'movi':
            for p2, i2, n2 in _riff(b, pos + 12, len(b)):
                if i2 == b'idx1': break
                if i2[2:] in (b'db', b'dc') and n2 == t: I.append(b[p2 + 8:p2 + 8 + t])
            break
    return b''.join(I)

def sonie(chemin):
    """(sonie intégrée en LUFS, crête vraie en dB) d'un son ou d'une vidéo, par le filtre loudnorm (ebur128 manque) ; None si muet"""
    import subprocess, json, re
    r = subprocess.run([ffmpeg(), '-hide_banner', '-nostats', '-i', str(chemin), '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    m = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', r.stderr)
    if not m: return None, None
    j = json.loads(m[-1]); f = lambda k: None if str(j.get(k)) in ('-inf', 'inf', 'nan', 'None') else float(j[k])
    return f('input_i'), f('input_tp')

def silence_wav(chemin, duree, sr=44100, canaux=1):
    """un fichier WAV muet de « duree » secondes (l'entrée lavfi anullsrc manque au FFmpeg du moteur vidéo)"""
    import wave
    with wave.open(str(chemin), 'wb') as w:
        w.setnchannels(canaux); w.setsampwidth(2); w.setframerate(sr); w.writeframes(b'\0\0' * canaux * int(round(float(duree) * sr)))

def ffmpeg(): return _outil('ffmpeg', 'BOBINE_FFMPEG')
def ffprobe(): return _outil('ffprobe', 'BOBINE_FFPROBE')
def npx(): return shutil.which('npx') or shutil.which('npx.cmd') or 'npx'
def _cli_npm(nom):
    """le vrai programme JavaScript de npm ou npx, à côté de node : sous Windows, npm.cmd et npx.cmd passent par cmd.exe, qui
    retire des guillemets dès que plus d'un chemin contient une espace (« C:\\Users\\Prénom Nom\\… ») et casse la commande"""
    n = shutil.which('node') or shutil.which('node.exe')
    if not n: return None
    for d in (pathlib.Path(n).resolve().parent, pathlib.Path(n).resolve().parent.parent / 'lib'):
        f = d / 'node_modules' / 'npm' / 'bin' / f'{nom}-cli.js'
        if f.exists(): return [n, str(f)]
    return None
def memoire_go():
    """la mémoire vive de l'ordinateur, en Go (None si inconnue)"""
    try:
        if WIN:
            import ctypes
            class M(ctypes.Structure):
                _fields_ = [('l', ctypes.c_ulong), ('c', ctypes.c_ulong), ('total', ctypes.c_ulonglong), ('libre', ctypes.c_ulonglong),
                            ('a', ctypes.c_ulonglong), ('b', ctypes.c_ulonglong), ('v', ctypes.c_ulonglong), ('w', ctypes.c_ulonglong), ('x', ctypes.c_ulonglong)]
            m = M(); m.l = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return m.total / 2**30
        if sys.platform == 'darwin':
            import subprocess
            return int(subprocess.run(['sysctl', '-n', 'hw.memsize'], capture_output=True, text=True, timeout=10).stdout) / 2**30
        for l in open('/proc/meminfo', encoding='utf-8'):
            if l.startswith('MemTotal'): return int(l.split()[1]) / 2**20
    except Exception: pass
    return None
def concurrence(plafond=4):
    """combien d'images le moteur vidéo calcule en même temps sur cet ordinateur. Toujours 4 avant 2.94 : Remotion refuse plus
    que le nombre de cœurs (« Maximum for --concurrency is N ») et un petit ordinateur (8 Go) manquait de mémoire, avec la voix
    gratuite à côté. La moitié des cœurs, 1 par 2 Go de mémoire, entre 1 et le plafond."""
    coeurs = os.cpu_count() or 2
    ram = memoire_go()
    n = min(plafond, max(1, coeurs // 2), max(1, int(ram // 2)) if ram else plafond)
    return max(1, n)
def remotion():
    """la commande du moteur vidéo, en liste : node et le programme de Remotion directement (jamais npx.cmd sous Windows)"""
    f = RACINE / 'moteur' / 'node_modules' / '@remotion' / 'cli' / 'remotion-cli.js'
    return [node(), str(f)] if f.exists() else [npx(), 'remotion']
def npm():
    """la commande de npm, en liste (sous Windows, sans npm.cmd)"""
    t = shutil.which('npm') or shutil.which('npm.cmd') or 'npm'
    if WIN and t.lower().endswith(('.cmd', '.bat')): return _cli_npm('npm') or [t]
    return [t]
def node(): return shutil.which('node') or shutil.which('node.exe') or 'node'
def tsc():
    """La vérification des dessins (TypeScript) du moteur vidéo, jamais « npx tsc » : sur un ordinateur sans TypeScript,
    npx télécharge un faux paquet « tsc » qui échoue (« This is not the tsc command you are looking for »).
    Rend la commande à lancer dans moteur/, ou None si TypeScript n'est pas installé (outils/moteur.py --reparer l'installe)."""
    t = RACINE / 'moteur' / 'node_modules' / 'typescript' / 'bin' / 'tsc'
    return [node(), str(t)] if t.exists() else None
def au_journal(*mots):
    """une ligne dans le journal de Clap (donnees/chef.log, celui du rapport envoyé au support)"""
    import time
    try:
        with open(RACINE / 'donnees' / 'chef.log', 'a', encoding='utf-8') as f: f.write(f'[{time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())}] ' + ' '.join(str(m) for m in mots) + '\n')
    except OSError: pass
def verifier_dessins(M, journal=au_journal):
    """3.31 (un client, 16 décembre 2026 : ses photos de profil ne se faisaient pas, « une erreur dans les styles en 3D de Clap,
    pas dans tes images ») : la vérification TypeScript lit tout le moteur, y compris les formats de Clap que ce dessin n'utilise
    pas. Une erreur dans un fichier de Clap (un format en 3D qui ne se vérifie pas avec les modules de cet ordinateur) bloquait
    toutes les images et tous les montages. Maintenant, seules les erreurs des fichiers de la vidéo ou de l'image (src/courante/)
    arrêtent : celles des fichiers de Clap sont dites, puis le rendu continue (le moteur, lui, ne lit que ce que le dessin importe ;
    un format vraiment cassé et utilisé échouerait au rendu, avec son message). Rend True si on peut continuer."""
    import subprocess, re
    t = tsc()
    if not t:
        print('⚠️ TypeScript absent du moteur : dessins non vérifiés avant le rendu (python3 outils/moteur.py --reparer l’installe).')
        return True
    r = subprocess.run([*t, '--noEmit', '-p', '.'], cwd=M, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode == 0: return True
    sortie = (r.stdout or '') + (r.stderr or '')
    fichiers = [m.group(1).replace('\\', '/') for m in re.finditer(r'^(\S[^\n(]*?\.tsx?)\(\d+,\d+\): error', sortie, re.M)]
    a_soi = [f for f in fichiers if '/courante/' in '/' + f.lstrip('./')]
    if a_soi or not fichiers:
        print(sortie.strip()[-4000:])
        return False if a_soi else _erreur_tsc_inconnue(sortie, journal)
    clap = sorted(set(fichiers))
    print('⚠️ Vérification des dessins : des fichiers de Clap ne se vérifient pas sur cet ordinateur (' + ', '.join(clap[:4]) + ') ; '
          'ce dessin-ci n’a aucune erreur, je continue.')
    if journal: journal('vérification des dessins : erreurs dans des fichiers de Clap, rendu continué', ' '.join(clap[:4]), '|', sortie.strip().splitlines()[0][:300] if sortie.strip() else '')
    return True
APERCU_VIDE = ("// Remplacé par outils/apercu.py le temps d'une image d'aperçu (mascotte, style d'une chaîne). Ne pas modifier.\n"
               "import React from 'react';\nimport {AbsoluteFill} from 'remotion';\nexport const APERCU: React.FC = () => <AbsoluteFill style={{background: '#1a2342'}} />;\n")
def vider_apercus(M=None):
    """3.33 : les dessins d'aperçu laissés dans l'atelier du moteur par une image coupée en route (« Arrêter », ordinateur éteint). Ils
    importaient les dessins d'une autre chaîne : chaque montage suivant s'arrêtait sur « Les dessins de la vidéo ont des erreurs ».
    Chaque outil les retire en prenant son tour dans l'atelier."""
    C = pathlib.Path(M or RACINE / 'moteur') / 'src' / 'courante'
    if not C.is_dir(): return
    for f in C.glob('apercu-*.tsx'): f.unlink(missing_ok=True)
    f = C / 'apercu.tsx'
    if not f.exists() or f.read_text(encoding='utf-8', errors='replace') != APERCU_VIDE: f.write_text(APERCU_VIDE, encoding='utf-8')
def _erreur_tsc_inconnue(sortie, journal):
    """TypeScript a échoué sans dire sur quel fichier (il ne s'est pas lancé) : ce n'est pas la faute du dessin, on continue"""
    print('⚠️ La vérification des dessins n’a pas pu se faire sur cet ordinateur ; je continue sans elle.')
    if journal: journal('vérification des dessins impossible', (sortie.strip().splitlines() or [''])[-1][:300])
    return True
def python(): return sys.executable or ('python' if WIN else 'python3')
def duree(fichier):
    """la durée en secondes ; 0 pour un fichier vide ou illisible (ffprobe répond « N/A »)"""
    import subprocess
    r = subprocess.run([ffprobe(), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(fichier)], capture_output=True, text=True)
    try: return float(r.stdout.strip())
    except ValueError: return 0.0

def fenetre_images(secondes, fps, images_total=None):
    """3.21 (audit « 2 secondes », point 6) : le dernier numéro d'image à rendre pour les `secondes` premières secondes, inclus :
    min(dernière image, ceil(secondes × fps) − 1). À 30 i/s, 2 s = images 0 à 59 (l'image horodatée 2,000 s est exclue), 5 s =
    0 à 149 ; à 29,97 i/s, 2 s = 0 à 59 ; à 24, 0 à 47. Jamais au-delà de la dernière image d'un film plus court."""
    import math
    n = max(0, math.ceil(round(secondes * fps, 6)) - 1)
    return n if not images_total else min(n, int(images_total) - 1)


def cadence(fichier):
    """le nombre d'images par seconde réel d'un fichier (24, 25, 29,97, 30, 60…) ; None s'il est illisible"""
    import subprocess
    r = subprocess.run([ffprobe(), '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate,r_frame_rate',
                        '-of', 'csv=p=0', str(fichier)], capture_output=True, text=True)
    for x in r.stdout.replace('\n', ',').split(','):
        try:
            a, b = (x.strip().split('/') + ['1'])[:2]
            if float(b) and float(a) / float(b) > 0: return float(a) / float(b)
        except ValueError: pass
    return None


def temps_lisibles(temps, fin, fps=None):
    """les temps demandés qui tombent avant la dernière image du fichier (fin = sa durée) : on ne lit jamais au-delà, quelle que
    soit sa cadence (la dernière image commence une image avant la fin)"""
    marge = 1.0 / fps if fps else 0.02
    return [t for t in temps if fin is None or t <= fin - marge + 1e-6]


def une_image_par_seconde(video, dossier, largeur):
    """une image à 0 s, 1 s, 2 s… (001.png, 002.png…) : l'image numéro k est vraiment celle de k secondes. Avec « -r 1 », FFmpeg
    doublait la première image et décalait toutes les autres d'environ une seconde."""
    import subprocess, math
    d = duree(video); dossier = pathlib.Path(dossier)
    for k in range(max(1, math.ceil(d - 0.05))):
        subprocess.run([ffmpeg(), '-v', 'error', '-y', '-ss', f'{min(k, max(0.0, d - 0.1)):.2f}', '-i', str(video), '-frames:v', '1',
                        '-vf', f'scale={largeur}:-2', str(dossier / f'{k + 1:03d}.png')], capture_output=True)
    return sorted(dossier.glob('*.png'))

def lire_texte(p):
    """Lit un fichier texte en UTF-8 ; s'il vient d'une ancienne version sous Windows (autre format), le lit quand même."""
    b = pathlib.Path(p).read_bytes()
    try: return b.decode('utf-8')
    except UnicodeDecodeError: return b.decode('cp1252', errors='replace')


# ——— Plusieurs vidéos à la fois (depuis 2.40) : Clap travaille sur 3 demandes en même temps. Deux verrous les empêchent de
# se gêner. ———
import contextlib, json as _json, time as _time, atexit as _atexit

def langue(d):
    """la langue d'une vidéo (2 lettres) : celle de son dossier (une traduction), sinon celle de sa chaîne, sinon le français"""
    d = pathlib.Path(d)
    for p in (d / 'reglages.json', d.parent.parent / 'reglages.json', RACINE / 'donnees' / 'reglages.json'):
        try: l = _json.loads(lire_texte(p)).get('langue')
        except Exception: continue
        if isinstance(l, str) and len(l) == 2 and l.isalpha(): return l.lower()
    return 'fr'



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


def _naissance(pid):
    """3.29 : le moment où ce programme a démarré, en texte (il ne sert qu'à être comparé à lui-même), ou None si on ne peut pas
    le savoir. Un numéro de programme est redonné par l'ordinateur à un autre logiciel ; son moment de démarrage, jamais :
    les deux ensemble disent si c'est bien LE programme qui a pris un tour, et pas un autre qui a hérité de son numéro."""
    try:
        pid = int(pid)
        if pid <= 0: return None
        if WIN:
            import ctypes
            k = ctypes.WinDLL('kernel32'); k.OpenProcess.restype = ctypes.c_void_p
            h = k.OpenProcess(0x1000, False, pid)   # PROCESS_QUERY_LIMITED_INFORMATION
            if not h: return None
            t = [ctypes.c_ulonglong() for _ in range(4)]   # création, fin, noyau, utilisateur (des FILETIME : 8 octets chacun)
            try: ok = k.GetProcessTimes(ctypes.c_void_p(h), *[ctypes.byref(x) for x in t])
            finally: k.CloseHandle(ctypes.c_void_p(h))
            return f'w{t[0].value}' if ok and t[0].value else None
        stat = pathlib.Path(f'/proc/{pid}/stat')
        if stat.exists():   # Linux : le champ 22, compté après le nom du programme (qui peut contenir des espaces et des parenthèses)
            return 'l' + stat.read_text(encoding='utf-8', errors='replace').rsplit(')', 1)[1].split()[19]
        return _naissance_ps(pid)
    except Exception: return None

def _naissance_ps(pid):
    """Mac (pas de /proc) : la date de démarrage donnée par « ps », toujours en heure universelle et en anglais, pour qu'un
    changement d'heure ou de langue pendant un montage ne la fasse pas changer"""
    import subprocess
    try:
        r = subprocess.run(['ps', '-o', 'lstart=', '-p', str(int(pid))], capture_output=True, text=True, timeout=15, stdin=subprocess.DEVNULL,
                           env={**os.environ, 'LC_ALL': 'C', 'LANG': 'C', 'TZ': 'UTC'})
        t = ' '.join(r.stdout.split())
        return 'p' + t if r.returncode == 0 and t else None
    except Exception: return None

def _vivant(pid, ne=None):
    """ce programme tourne-t-il encore ? Avec « ne » (3.29, son moment de démarrage noté quand il a pris un tour) : est-ce bien
    lui, et pas un autre logiciel à qui l'ordinateur a redonné son numéro ? Si le moment de démarrage ne peut pas se lire, on
    s'en tient au numéro, comme avant."""
    if not _tourne(pid): return False
    if ne:
        n = _naissance(pid)
        if n is not None and n != str(ne): return False
    return True

def _tourne(pid):
    """un programme porte-t-il ce numéro en ce moment ? (sous Windows, jamais os.kill : il arrêterait le programme)"""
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


def tour_moteur(qui='', lourd=False):
    """L'atelier du moteur vidéo (moteur/src/courante, moteur/public/courante) ne sert qu'à un montage à la fois : chaque outil
    qui s'en sert (rendu, aperçu, vérification, compilation, images d'illusion) attend ici son tour, puis le garde jusqu'à
    la fin du programme. Un outil lancé par celui qui a le tour (même variable CLAP_TOUR_MOTEUR) passe sans attendre.
    Pendant l'attente, donnees/moteur-file/<pid>.json dit qui attend (la page affiche « attend son tour pour le montage »)."""
    if lourd: tour('lourd', qui)   # 3.04 : un montage complet est un gros travail : jamais en même temps qu'une voix gratuite
    tour('moteur', qui)


# 3.04 « créer plusieurs vidéos en même temps fait tout beuguer et rend tout long » (propriétaire, 8 décembre 2026) : la voix
# gratuite et le montage complet prennent chacun toute la puissance de l'ordinateur ; ensemble, ils se ralentissaient au point
# de sembler bloqués (une voix de 18 heures chez une cliente). Ils partagent donc un tour : un gros travail à la fois. Il se prend
# toujours AVANT le tour propre (voix ou moteur) : celui qui attend le gros tour ne garde rien, et les petits travaux du moteur
# (aperçus des accroches) passent pendant une voix. Et ces gros travaux passent en priorité basse : la page et l'ordinateur
# restent utilisables pendant qu'ils tournent.
TOURS = {'lourd': ('travail-lourd.verrou', 'lourd-file', 'CLAP_TOUR_LOURD', 'Un autre gros travail est en cours (une voix ou un montage) : j’attends mon tour…'),
         'moteur': ('moteur-occupe.verrou', 'moteur-file', 'CLAP_TOUR_MOTEUR', 'Une autre vidéo est au montage : j’attends mon tour…'),
         'voix': ('voix-occupee.verrou', 'voix-file', 'CLAP_TOUR_VOIX', 'Une autre voix gratuite se fabrique : j’attends mon tour…')}


_veille = None
ATTENTE = 0.0   # 3.21 : secondes passées à attendre un tour dans ce programme (outils/temps.py les retire du temps de l'étape)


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


def priorite_basse():
    """ce programme et ce qu'il lance passent après la page et le reste de l'ordinateur (sous Windows « inférieure à la normale »,
    héritée par les programmes qu'il lance ; ailleurs, nice) : quand l'ordinateur est libre, il va aussi vite"""
    try:
        if WIN:
            import ctypes
            k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)   # BELOW_NORMAL_PRIORITY_CLASS
        elif os.nice(0) < 5: os.nice(5)
    except Exception: pass


def tour(quoi, qui=''):
    """Un seul à la fois : « moteur » (le montage) ou « voix » (la voix gratuite, qui prend toute la puissance de l'ordinateur)."""
    nom_verrou, nom_file, VAR, message = TOURS[quoi]
    veiller_serveur()
    if quoi == 'voix': tour('lourd', qui)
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
    annonce = False; refus = 0; serveur = os.environ.get('CLAP_SERVEUR_PID', ''); attente_debut = _time.time()
    while True:
        try:
            fd = os.open(str(V), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, _json.dumps({'pid': os.getpid(), 'jeton': jeton, 'qui': str(qui), 'quoi': quoi, 'depuis': _time.time(), 'serveur': serveur,
                                      'ne': _naissance(os.getpid())}).encode('utf-8')); os.close(fd)
            break
        except (FileExistsError, PermissionError) as x:   # Windows : un verrou en train d'être effacé refuse aussi (PermissionError)
            if isinstance(x, PermissionError) and not V.exists():
                refus += 1
                if refus > 15: raise   # le dossier lui-même est refusé (protection de Windows) : une vraie erreur, pas une attente
                _time.sleep(0.2); continue
            try:
                h = _json.loads(V.read_text(encoding='utf-8'))
                # un tour n'est pris de force que si celui qui l'a s'est arrêté : une voix gratuite peut durer plus de 90 minutes sur un
                # ordinateur lent, et deux voix en même temps se ralentissaient au point de sembler bloquées (2.88) ; au-delà de 5 h,
                # le tour est perdu quoi qu'il arrive (Clap n'attend jamais une demande plus de 4 h)
                # 3.29 : le tour note le moment où son programme a démarré (« ne »). Un tour dont le programme s'est arrêté est repris
                # même si l'ordinateur a redonné son numéro à un autre logiciel (avant : jusqu'à 90 minutes ou 5 heures d'attente pour
                # rien). Et tant que c'est bien LE programme qui a pris le tour qui tourne, il le garde, quelle que soit la durée : un
                # montage de plus de 90 minutes sur un ordinateur lent se le faisait prendre en route par un autre montage (image de
                # couverture vide). La limite d'âge ne reste que pour un tour sans « ne » (pris par un Clap d'avant, ou illisible).
                vivant = _vivant(h.get('pid'), h.get('ne'))
                lui_meme = vivant and bool(h.get('ne')) and _naissance(h.get('pid')) == str(h.get('ne'))
                perime = not vivant or (not lui_meme and _time.time() - float(h.get('depuis', 0)) > (5 * 3600 if quoi in ('voix', 'lourd') else 90 * 60))
                # 3.06 : un tour pris sous un autre Clap (fermé, réinstallé) est abandonné, même si Windows a redonné son numéro
                # de programme à un autre logiciel
                perime = perime or bool(serveur and h.get('serveur') and str(h.get('serveur')) != serveur)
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
    global ATTENTE
    ATTENTE += _time.time() - attente_debut
    os.environ[VAR] = jeton
    if quoi == 'lourd': priorite_basse()
    if quoi == 'moteur':
        try: vider_apercus()
        except OSError: pass

    def rendre():
        try:
            if _json.loads(V.read_text(encoding='utf-8')).get('jeton') == jeton: V.unlink()
        except Exception: pass
    _atexit.register(rendre)


# ——— 3.29 : les téléchargements de la voix gratuite ont les mêmes protections que celui de la transcription
# (outils/transcription.py, qui garde les siennes : il tourne dès l'installation) : pas de téléchargement « xet » (il échoue sur
# certains ordinateurs Windows), des délais longs, et les certificats de l'ordinateur (un antivirus qui inspecte les connexions
# fait refuser celles de Python). ———
ENV_RESEAU = {'HF_HUB_DISABLE_SYMLINKS_WARNING': '1', 'HF_HUB_DISABLE_TELEMETRY': '1', 'HF_HUB_DISABLE_XET': '1',
              'HF_HUB_DOWNLOAD_TIMEOUT': '60', 'HF_HUB_ETAG_TIMEOUT': '30'}
# à mettre en tête d'un petit programme lancé dans un autre Python de Clap (python-cosy, python-secours) : sans effet si
# l'outil n'y est pas
CERTIFICATS_CODE = 'try:\n import truststore; truststore.inject_into_ssl()\nexcept Exception: pass\n'


def certificats():
    """les certificats de l'ordinateur pour les connexions de ce Python ; sans effet si l'outil manque"""
    try:
        import truststore; truststore.inject_into_ssl()
    except Exception:
        pass


def reseau():
    """à appeler avant un téléchargement fait par ce programme (et avant d'en lancer un dans un autre Python : il hérite des réglages)"""
    for k, v in ENV_RESEAU.items(): os.environ.setdefault(k, v)
    certificats()


def env_reseau(**plus):
    """l'environnement d'un programme lancé pour télécharger : celui d'ici, avec les protections ci-dessus"""
    e = dict(os.environ)
    for k, v in ENV_RESEAU.items(): e.setdefault(k, v)
    e.update(plus)
    return e
