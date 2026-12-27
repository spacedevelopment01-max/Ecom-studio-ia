#!/usr/bin/env python3
"""Le moteur vidéo de Clap : un contrôle gratuit, et la réparation toute seule (Mac, Windows, Linux).

  python3 outils/moteur.py --verifier           -> contrôle complet, gratuit : Node, modules du moteur (mêmes versions que
                                                   package-lock.json, compositeur de cet ordinateur, TypeScript), navigateur de
                                                   rendu, FFmpeg et ffprobe, transcription, bruitages, musiques, polices, puis un
                                                   VRAI rendu d'essai d'une seconde (petite taille, mêmes briques que les vraies
                                                   vidéos, --gl=swangle si la nouveauté 3D est active). Le rendu d'essai ne se
                                                   refait que si Clap, package-lock.json ou les modules ont changé depuis le
                                                   dernier succès (ou avec --essai).
  python3 outils/moteur.py --verifier --rapide  -> sans rendu : prêt seulement si le dernier rendu d'essai réussi correspond à
                                                   cette installation (outils/voix.py le demande avant de payer une voix)
  python3 outils/moteur.py --reparer [--essai]  -> contrôle ; s'il manque quelque chose : modules (npm install, puis npm ci),
                                                   navigateur de rendu, raccourcis FFmpeg, transcription, bruitages, musiques et
                                                   ambiances ; puis contrôle de nouveau (avec rendu d'essai). Ne touche jamais
                                                   aux données (donnees/).
Résultat : donnees/moteur.json {ok, date, version, manque, messages, erreur, ...} ; tout le détail : donnees/moteur.log.
La dernière ligne affichée est ce résultat en JSON. Code de sortie : 0 si le moteur est prêt, 1 sinon.
"""
import glob, hashlib, json, os, pathlib, platform, re, shutil, subprocess, sys, tempfile, time, wave, struct, math, importlib.util

RACINE = pathlib.Path(__file__).resolve().parent.parent
M = RACINE / 'moteur'
D = RACINE / 'donnees'
SYS = RACINE / 'systeme'
SORTIE = D / 'moteur.json'
JOURNAL = D / 'moteur.log'
VERROU = D / 'moteur.verrou'
WIN = sys.platform.startswith('win')
ESSAI_VERSION = '2'   # change quand le rendu d'essai change : il se refait alors une fois (2 = 3.29, avec l'image d'essai en 3D)
SONS = ['pop', 'tampon', 'boing', 'ping', 'ampoule', 'caisse', 'clic', 'rafale', 'tic', 'tac', 'marche', 'vent', 'vagues']
POLICES = ['Lilita.woff2'] + [f'polices/{n}' for n in (
    'Baloo2-800.ttf', 'Bricolage-600.ttf', 'Bricolage-800.ttf', 'Caladea-700-italique.ttf', 'Caladea-700.ttf', 'Instrument-400.ttf',
    'Instrument-700.ttf', 'Inter-400.woff2', 'Inter-600.woff2', 'Inter-800.woff2', 'Inter-900.woff2', 'Inter-ext-400.woff2',
    'Inter-ext-600.woff2', 'Inter-ext-800.woff2', 'Inter-ext-900.woff2', 'NotoColorEmoji.ttf')]
PROCESSEUR_ANCIEN = ("Le processeur de cet ordinateur semble trop ancien pour les outils de Clap : je ne peux pas y monter de vidéo "
                     "pour l’instant. Clique « Vérifier et réparer le moteur vidéo » ; si ce message reste, ce n’est pas une panne "
                     "de ton côté : écris-nous à shortsclap@gmail.com, on regarde ça avec toi.")
MESSAGES = {
    'node': "Node (le moteur de la page et des vidéos) ne répond pas sur cet ordinateur.",
    'npx': "L’outil qui lance le moteur vidéo (npx) est introuvable.",
    'modules': "Des pièces du moteur vidéo manquent ou ne sont pas à la bonne version.",
    'compositeur': "Le compositeur du moteur vidéo (la pièce propre à cet ordinateur) manque.",
    'typescript': "Le vérificateur des dessins (TypeScript) manque.",
    'navigateur': "Le navigateur de rendu du moteur vidéo n’est pas encore téléchargé.",
    'ffmpeg': "FFmpeg (le montage du son et de l’image) ne répond pas.",
    'transcription': "La transcription de la voix (faster-whisper) n’est pas installée.",
    'calcul': "Les outils de calcul et d’image de Clap (numpy, Pillow) ne se chargent pas sur cet ordinateur.",
    'sons': "Des bruitages du moteur vidéo manquent.",
    'musiques': "Des musiques du moteur vidéo manquent.",
    'polices': "Des polices du moteur vidéo manquent.",
    'essai': "Le rendu d’essai d’une seconde n’a pas marché.",
    'essai_a_faire': "Le rendu d’essai n’a pas encore été fait avec cette installation.",
}

# ——— l'environnement : les outils de Clap (systeme/) passent avant ceux de l'ordinateur, comme dans les lanceurs ———
def environnement():
    e = dict(os.environ)
    if WIN: chemins = [SYS / 'bin', SYS / 'python' / 'Scripts', SYS / 'node', SYS / 'claude']
    else: chemins = [SYS / 'bin', SYS / 'python' / 'bin', SYS / 'node' / 'bin', SYS / 'claude' / 'bin']
    e['PATH'] = os.pathsep.join([str(c) for c in chemins if c.is_dir()] + [e.get('PATH', '')])
    e.setdefault('PYTHONUTF8', '1'); e.setdefault('PYTHONIOENCODING', 'utf-8')
    if (SYS / 'modeles').is_dir(): e.setdefault('HF_HOME', str(SYS / 'modeles'))
    return e
ENV = environnement()
os.environ['PATH'] = ENV['PATH']   # FFmpeg et Node de Clap d'abord, pour ce contrôle comme pour la suite (outils/systeme.py)
def trouver(nom):
    return shutil.which(nom, path=ENV['PATH']) or (shutil.which(nom + '.cmd', path=ENV['PATH']) if WIN else None)

# 3.29 : le processeur du moteur vidéo, c'est celui du Node de Clap : npm installe le compositeur de CE Node, et le moteur
# télécharge le navigateur de CE Node. Avant, on demandait à Python (platform.machine()), qui peut répondre autre chose :
# sur un PC Windows à processeur ARM (Snapdragon), Python 3.12 répond « ARM64 » même quand lui-même et Node sont des
# programmes x64 (il interroge le vrai processeur) ; sur un Mac Apple Silicon, un Python Intel (Rosetta) répond « x86_64 » à
# côté d'un Node arm64. Le contrôle cherchait alors un compositeur que npm refuse d'installer, et le moteur n'était jamais prêt.
_CPU_NODE = []
def cpu_node():
    """Le processeur pour lequel le Node de Clap est fait (process.arch : « x64 », « arm64 »…), ou None s'il ne répond pas.
    Demandé une seule fois."""
    if not _CPU_NODE:
        cpu = None
        try:
            n = trouver('node')
            if n:
                r = subprocess.run([str(n), '-p', 'process.arch'], capture_output=True, text=True, timeout=30, env=ENV, stdin=subprocess.DEVNULL, errors='replace')
                t = (r.stdout or '').strip().lower()
                if r.returncode == 0 and re.fullmatch(r'[a-z0-9_]{2,12}', t): cpu = t
        except Exception: cpu = None
        _CPU_NODE.append(cpu)
    return _CPU_NODE[0]

def cpu_python():
    """Le processeur pour lequel CE Python est fait (quand Node ne répond pas). Sous Windows, sysconfig lit le programme Python
    lui-même (« win-amd64 », « win-arm64 », « win32 »), jamais le vrai processeur."""
    if WIN:
        import sysconfig
        p = sysconfig.get_platform().lower()
        if 'amd64' in p: return 'x64'
        if 'arm64' in p: return 'arm64'
        if p == 'win32': return 'ia32'
    m = platform.machine().lower()
    return 'arm64' if m in ('arm64', 'aarch64') else 'x64' if m in ('x86_64', 'amd64', 'x64') else m

def plateforme():
    os_ = 'win32' if WIN else 'darwin' if sys.platform == 'darwin' else 'linux'
    cpu = cpu_node() or cpu_python()
    libc = None
    if os_ == 'linux':
        try: libc = 'glibc' if platform.libc_ver()[0] == 'glibc' else 'musl'
        except Exception: libc = 'glibc'
    return os_, cpu, libc

# ——— le journal ———
_journal = []
def noter(*t):
    ligne = ' '.join(str(x) for x in t)
    _journal.append(ligne); print(ligne, flush=True)
def ecrire_journal():
    try:
        D.mkdir(parents=True, exist_ok=True)
        JOURNAL.write_text(f'Clap {version()} · {time.strftime("%Y-%m-%d %H:%M:%S")} · {"-".join(x or "" for x in plateforme())}\n' + '\n'.join(_journal) + '\n', encoding='utf-8')
    except Exception: pass

def version():
    try: return (RACINE / 'VERSION').read_text(encoding='utf-8').strip()
    except Exception: return '?'

def lire_json(p, defaut=None):
    try: return json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
    except Exception: return defaut

def toucher_verrou():
    try: VERROU.write_text(f'{os.getpid()} {time.time():.0f}', encoding='utf-8')
    except Exception: pass

def descendants(pid):
    """les programmes lancés par celui-ci, et par eux (Mac et Linux), lus dans la liste des programmes de l'ordinateur"""
    try:
        r = subprocess.run(['ps', '-A', '-o', 'pid=,ppid='], capture_output=True, text=True, timeout=20, stdin=subprocess.DEVNULL)
        enfants = {}
        for l in r.stdout.splitlines():
            a = l.split()
            if len(a) == 2 and a[0].isdigit() and a[1].isdigit(): enfants.setdefault(int(a[1]), []).append(int(a[0]))
    except Exception: return []
    vus, file = [], [int(pid)]
    while file:
        for e in enfants.get(file.pop(), []):
            if e not in vus: vus.append(e); file.append(e)
    return vus

def tuer_arbre(p):
    """3.29 : arrête un programme ET ceux qu'il a lancés. p.kill() n'arrêtait que lui : le navigateur de rendu ou FFmpeg qu'il
    avait lancés continuaient seuls (sous Windows surtout), gardaient le processeur et les fichiers du moteur."""
    try:
        if WIN: sys.path.insert(0, str(RACINE / 'outils')); import arreter; arreter.arreter_arbre(p.pid)   # 3.33 : jamais « taskkill /T » (voir arreter.py)
        else:
            suite = descendants(p.pid)   # relevés avant d'arrêter leur parent
            p.kill()
            for e in suite:
                try: os.kill(e, 9)
                except OSError: pass
    except Exception: pass
    try: p.kill()   # dans tous les cas (taskkill absent ou refusé)
    except Exception: pass

def executer(cmd, cwd=None, minutes=10, quoi=''):
    """Lance une commande, garde toute sa sortie dans le journal ; rend (code, sortie). Le verrou reste « vivant » pendant."""
    noter(f'$ {" ".join(str(c) for c in cmd)}' + (f'   ({quoi})' if quoi else ''))
    f = tempfile.TemporaryFile()
    try:
        p = subprocess.Popen([str(c) for c in cmd], cwd=str(cwd) if cwd else None, stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=ENV)
    except Exception as x:
        noter(f'   impossible de lancer : {x}'); return -1, str(x)
    debut = time.time()
    while p.poll() is None:
        time.sleep(0.5)
        if time.time() - debut > minutes * 60:
            tuer_arbre(p); p.wait(); noter(f'   arrêté après {minutes} min'); break
        if int(time.time() - debut) % 20 == 0: toucher_verrou()
    f.seek(0); sortie = f.read().decode('utf-8', errors='replace'); f.close()
    for l in sortie.strip().splitlines()[-60:]: noter('   ' + l)
    noter(f'   -> code {p.returncode}')
    return p.returncode, sortie

# ——— les contrôles gratuits ———
def ok_plateforme(entree, os_, cpu, libc):
    def accepte(liste, val):
        if not liste or val is None: return True
        pos = [x for x in liste if not x.startswith('!')]; neg = [x[1:] for x in liste if x.startswith('!')]
        if val in neg: return False
        return not pos or val in pos
    return accepte(entree.get('os'), os_) and accepte(entree.get('cpu'), cpu) and accepte(entree.get('libc'), libc)

def controle_modules():
    """Rend (manque, détails) : chaque paquet de package-lock.json pour cet ordinateur, présent et à la bonne version."""
    manque, details = [], []
    lock = lire_json(M / 'package-lock.json')
    if not lock: return ['modules'], ['package-lock.json est illisible ou absent.']
    if not (M / 'node_modules').is_dir(): return ['modules'], ['Le dossier moteur/node_modules est absent.']
    os_, cpu, libc = plateforme()
    absents, mauvais, compo = [], [], None
    for cle, ent in (lock.get('packages') or {}).items():
        if not cle.startswith('node_modules/') or ent.get('link'): continue
        nom = cle.rsplit('node_modules/', 1)[1]
        compositeur = nom.startswith('@remotion/compositor-')
        if not ok_plateforme(ent, os_, cpu, libc):
            continue
        if compositeur: compo = (cle, ent)
        pj = lire_json(M / cle / 'package.json')
        if pj is None:
            if ent.get('optional') and not compositeur: continue   # facultatif, sans effet sur le rendu
            absents.append(nom); continue
        if ent.get('version') and pj.get('version') != ent.get('version'): mauvais.append(f'{nom} {pj.get("version")} au lieu de {ent.get("version")}')
    if absents: manque.append('modules'); details.append(f'{len(absents)} pièce(s) absente(s) : ' + ', '.join(absents[:8]) + (' …' if len(absents) > 8 else ''))
    if mauvais: manque.append('modules'); details.append(f'{len(mauvais)} pièce(s) à la mauvaise version : ' + ', '.join(mauvais[:8]) + (' …' if len(mauvais) > 8 else ''))
    if compo is None: manque.append('compositeur'); details.append(f'package-lock.json ne prévoit aucun compositeur pour {os_}-{cpu}.')
    else:
        dossier = M / compo[0]
        binaires = [dossier / (n + ('.exe' if WIN else '')) for n in ('ffmpeg', 'ffprobe', 'remotion')]
        if not dossier.is_dir() or not all(b.exists() for b in binaires[:2]):
            manque.append('compositeur'); details.append(f'compositeur absent ou incomplet : {compo[0]}')
    for n in ('remotion', '@remotion/cli', '@remotion/renderer', 'typescript'):
        if n in absents or any(x.startswith(n + ' ') for x in mauvais):
            manque.append('typescript' if n == 'typescript' else 'modules')
    return sorted(set(manque)), details

def compositeurs():
    """Les compositeurs installés, celui que package-lock.json prévoit pour cet ordinateur en premier."""
    os_, cpu, libc = plateforme()
    lock = lire_json(M / 'package-lock.json', {}) or {}
    voulus = [cle for cle, ent in (lock.get('packages') or {}).items() if cle.startswith('node_modules/@remotion/compositor-') and ok_plateforme(ent, os_, cpu, libc)]
    tous = [pathlib.Path(c) for c in sorted(glob.glob(str(M / 'node_modules' / '@remotion' / 'compositor-*')))]
    return sorted(tous, key=lambda c: 0 if any(c.as_posix().endswith(v) for v in voulus) else 1)

def navigateur():
    if os.environ.get('NAVIGATEUR') and pathlib.Path(os.environ['NAVIGATEUR']).exists(): return os.environ['NAVIGATEUR']
    os_, cpu, _ = plateforme()
    p = {'win32': 'win64', 'darwin': 'mac-arm64' if cpu == 'arm64' else 'mac-x64'}.get(os_, 'linux-arm64' if cpu == 'arm64' else 'linux64')
    exe = 'chrome-headless-shell.exe' if WIN else 'chrome-headless-shell'
    for f in sorted(glob.glob(str(M / 'node_modules' / '.remotion' / 'chrome-headless-shell' / '*' / p / f'chrome-headless-shell-{p}' / exe))):
        if os.path.getsize(f) > 1_000_000: return f
    return None

def outil_ok(cmd, *args):
    try:
        r = subprocess.run([str(cmd), *args], capture_output=True, text=True, timeout=60, env=ENV, errors='replace')
        return r.returncode == 0, (r.stdout + r.stderr).strip().splitlines()[0][:120] if (r.stdout + r.stderr).strip() else ''
    except Exception as x: return False, str(x)[:200]

def ffmpeg():
    sys.path.insert(0, str(RACINE / 'outils'))
    import systeme
    return systeme.ffmpeg(), systeme.ffprobe()

def modules_actifs():
    a = lire_json(D / 'modules-actifs.json', [])
    return a if isinstance(a, list) else []

def trois_d():
    return '3d' in modules_actifs() and (M / 'src' / 'modules' / '3d' / 'index.tsx').exists()

def signature():
    """L'empreinte de l'installation : si elle change, le rendu d'essai se refait."""
    h = hashlib.sha256()
    h.update(f'{version()}|{ESSAI_VERSION}|{"-".join(x or "" for x in plateforme())}|3d={trois_d()}|nav={bool(navigateur())}'.encode())
    for f in (M / 'package-lock.json', M / 'node_modules' / '.package-lock.json'):
        try: h.update(f.read_bytes())
        except Exception: h.update(b'-')
    try:
        noms = []
        for x in sorted(os.listdir(M / 'node_modules')):
            if x.startswith('.'): continue
            noms += [f'{x}/{y}' for y in sorted(os.listdir(M / 'node_modules' / x))] if x.startswith('@') else [x]
        h.update('\n'.join(noms).encode())
    except Exception: h.update(b'pas de modules')
    return h.hexdigest()[:20]

MODULES_PYTHON = (('numpy', 'calcul', 'numpy (les calculs de Clap)'), ('PIL.Image', 'calcul', 'Pillow (les images de Clap)'),
                  ('faster_whisper', 'transcription', 'faster-whisper (la transcription de la voix)'))
ESSAI_PYTHON = ("import importlib, sys\n"
                "for m in sys.argv[1:]:\n"
                "    print('ESSAI ' + m, flush=True)\n"
                "    try:\n"
                "        importlib.import_module(m)\n"
                # le premier geste de toute transcription (donner le son au modèle) : sur un processeur sans SSE4.1, faster-whisper
                # se charge mais Python s'arrête net ici (essayé sur un Core 2 et un Phenom émulés) ; ailleurs, c'est instantané
                "        if m == 'faster_whisper':\n"
                "            import ctranslate2, numpy\n"
                "            ctranslate2.StorageView.from_array(numpy.ones((2, 3), numpy.float32))\n"
                "        print('OK ' + m, flush=True)\n"
                "    except BaseException as x: print('ERREUR ' + m + ' ' + type(x).__name__ + ' : ' + ' '.join(str(x).split())[:400], flush=True)\n")

def essai_python(modules=MODULES_PYTHON, python=None):
    """3.29 : charge pour de vrai chaque module Python dont le montage et le contrôle ont besoin, dans un autre Python. Sur un
    vieux processeur (sans SSE4.2), numpy est bien sur le disque mais refuse de se charger : le moteur était dit « prêt », puis
    chaque contrôle s'arrêtait sans explication. Rend [(ce qui manque, la raison en clair)], vide si tout se charge."""
    fautes, reste = [], list(modules)
    while reste:
        try:
            r = subprocess.run([python or sys.executable, '-c', ESSAI_PYTHON, *[m for m, _, _ in reste]], capture_output=True, text=True, timeout=300,
                               env=ENV, stdin=subprocess.DEVNULL, errors='replace')
            sortie, code = (r.stdout or '').splitlines(), r.returncode
        except subprocess.TimeoutExpired: return fautes + [(cle, f'{nom} : Python n’a pas répondu en 5 minutes') for _, cle, nom in reste]
        except Exception as x: return fautes + [(cle, f'{nom} : Python ne se lance pas ({x})') for _, cle, nom in reste]
        suite = []
        for i, (m, cle, nom) in enumerate(reste):
            if f'OK {m}' in sortie: continue
            err = next((l[len(f'ERREUR {m} '):] for l in sortie if l.startswith(f'ERREUR {m} ')), None)
            if err is None:
                # ni chargé, ni refusé : le Python lui-même s'est arrêté pendant ce chargement (une instruction que le processeur ne
                # connaît pas) ; les modules suivants n'ont pas été essayés : ils le sont au tour d'après
                fautes.append((cle, f'{nom} ne se charge pas sur cet ordinateur : Python s’arrête net en le chargeant (code {code}). '
                                    'Le processeur est sans doute trop ancien pour cette version.'))
                suite = list(reste[i + 1:]); break
            # un module absent se réinstalle (numpy manquant, c'est aussi la transcription qui manque : même mot qu'avant 3.29)
            if err.startswith('ModuleNotFoundError') and m.split('.')[0] in err: fautes.append(('transcription' if m == 'numpy' else cle, f'module Python absent : {m.split(".")[0]}'))
            elif 'baseline' in err or 'CPU' in err.upper() and 'support' in err:
                fautes.append((cle, f'{nom} ne se charge pas sur cet ordinateur : son processeur est trop ancien pour cette version ({err[:300]})'))
            else: fautes.append((cle, f'{nom} ne se charge pas sur cet ordinateur ({err[:300]})'))
        reste = suite
    return fautes

def controles():
    """Tous les contrôles sans rendu. Rend (manque, détails)."""
    manque, details = [], []
    node = trouver('node')
    ok, txt = outil_ok(node, '-v') if node else (False, 'introuvable')
    if not ok: manque.append('node'); details.append(f'node : {txt}')
    else:
        try:
            if int(txt.lstrip('v').split('.')[0]) < 18: manque.append('node'); details.append(f'node {txt} : il faut la version 18 ou plus')
        except Exception: pass
    if not trouver('npx'): manque.append('npx'); details.append('npx introuvable')
    m, d = controle_modules(); manque += m; details += d
    if not navigateur(): manque.append('navigateur'); details.append('navigateur de rendu absent de moteur/node_modules/.remotion')
    ff, fp = ffmpeg()
    for nom, cmd in (('ffmpeg', ff), ('ffprobe', fp)):
        ok, txt = outil_ok(cmd, '-version')
        if not ok: manque.append('ffmpeg'); details.append(f'{nom} ({cmd}) : {txt or "ne répond pas"}')
    # 3.29 : un vrai chargement de chaque module, dans un autre Python (voir essai_python) ; avant, on regardait seulement s'il
    # était sur le disque
    for cle, txt in essai_python(): manque.append(cle); details.append(txt)
    # 3.29 : le modèle lui-même (485 Mo), pas seulement le module : sans lui, la première voix le téléchargerait en plein travail
    if 'transcription' not in manque:
        try:
            sys.path.insert(0, str(RACINE / 'outils')); import transcription as _tr
            if not _tr.complet(): manque.append('transcription'); details.append('modèle de transcription absent ou incomplet')
        except Exception: pass
    sons = M / 'public' / 'sons'
    absents = [n for n in SONS if not ((sons / f'{n}.wav').exists() and (sons / f'{n}.wav').stat().st_size > 1000)]
    if absents: manque.append('sons'); details.append('bruitages absents : ' + ', '.join(absents))
    liste = lire_json(M / 'public' / 'musiques' / 'liste.json')
    if not isinstance(liste, list) or not liste: manque.append('musiques'); details.append('moteur/public/musiques/liste.json absent ou vide')
    else:
        absents = [x.get('fichier') for x in liste if not (M / 'public' / str(x.get('fichier', ''))).exists()]
        if absents: manque.append('musiques'); details.append('musiques absentes : ' + ', '.join(map(str, absents)))
    absents = [p for p in POLICES if not (M / 'public' / p).exists()]
    if absents: manque.append('polices'); details.append('polices absentes : ' + ', '.join(absents))
    return list(dict.fromkeys(manque)), details

# ——— le rendu d'essai : une seconde, en petit, dans un dossier temporaire ———
ESSAI_INDEX = """// Rendu d'essai du moteur vidéo (fabriqué puis effacé par outils/moteur.py). Ne pas modifier.
import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {Essai} from './Essai';
const Racine: React.FC = () => <Composition id="Essai" component={Essai} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{musique: 'sons/marche.wav'}} />;
registerRoot(Racine);
"""
ESSAI_FILM = """// Rendu d'essai du moteur vidéo (fabriqué puis effacé par outils/moteur.py) : les mêmes briques que les vraies vidéos
// (polices, un format, un dessin, sous-titres mot par mot, voix, musique, bruitage%(trois)s). Ne pas modifier.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, delayRender, continueRender, interpolate} from 'remotion';
import {Fond, GrosTitre} from '../src/formats';
import {Soleil, Nuage} from '../src/dessins';
%(import3d)s
const polices = () => Promise.all([['Lilita', 'Lilita.woff2', '400'], ...['400', '800', '900'].map((w) => ['Inter', `polices/Inter-${w}.woff2`, w])]
	.map(([nom, f, w]) => new FontFace(nom, `url(${staticFile(f)})`, {weight: w}).load().then((ff) => { (document.fonts as any).add(ff); }))).then(() => {});
export const Essai: React.FC<{musique: string}> = ({musique}) => {
	const [h] = useState(() => delayRender('polices'));
	useEffect(() => { polices().then(() => continueRender(h)); }, [h]);
	const f = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<Fond palette="nuit" />
			<svg width={1080} height={1920} style={{position: 'absolute'}}><Soleil x={800} y={500} f={f} /><Nuage x={300} y={700} /></svg>
			%(scene3d)s
			<GrosTitre texte="Essai du moteur" />
			<AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: 1395}}>
				<span style={{fontFamily: 'Lilita', fontSize: 104, color: f > 12 ? '#FFD23F' : '#ffffff', WebkitTextStroke: '20px #1a0f08', paintOrder: 'stroke fill', opacity: interpolate(f, [0, 6], [0, 1], {extrapolateRight: 'clamp'})}}>Clap ça tourne</span>
			</AbsoluteFill>
			<Audio src={staticFile('essai/voix.wav')} />
			<Audio src={staticFile(musique)} volume={0.15} />
			<Sequence from={5} durationInFrames={20}><Audio src={staticFile('sons/pop.wav')} volume={0.45} /></Sequence>
		</AbsoluteFill>
	);
};
"""

# 3.29 : les styles en 3D livrés à tous (à l'époque : la découpe, l'image en pixels et le décryptage) se
# montent avec le rendu logiciel (--gl=swangle) et les pièces 3D du moteur (three, @react-three/fiber, @remotion/three). Le
# rendu d'essai ne s'en servait que pour la nouveauté « Explications en 3D » : un ordinateur où la 3D ne démarre pas était dit
# « prêt », et une vidéo de ces styles échouait au montage. Une image d'essai à part, après le rendu d'essai : elle ne change
# jamais « prêt » (un ordinateur qui monte bien tout le reste le reste), elle dit seulement si ces trois styles se montent.
ESSAI_3D_INDEX = """// Image d'essai de la 3D (fabriquée puis effacée par outils/moteur.py). Ne pas modifier.
import React from 'react';
import {registerRoot, Still} from 'remotion';
import {Essai3D} from './Essai3D';
const Racine: React.FC = () => <Still id="Essai3D" component={Essai3D} width={1080} height={1920} />;
registerRoot(Racine);
"""
ESSAI_3D_FILM = """// Image d'essai de la 3D (fabriquée puis effacée par outils/moteur.py) : un cube orange éclairé. Ne pas modifier.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
export const Essai3D: React.FC = () => (
	<AbsoluteFill style={{background: '#0b1626'}}>
		<ThreeCanvas width={1080} height={1920} dpr={1} gl={{antialias: true}} camera={{position: [3, 2.5, 4], fov: 40}}>
			<ambientLight intensity={1.5} />
			<directionalLight position={[4, 6, 5]} intensity={2.5} />
			<mesh><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial color="#e07a3a" /></mesh>
		</ThreeCanvas>
	</AbsoluteFill>
);
"""
ESSAI_3D = {}   # le résultat de la dernière image d'essai en 3D : {ok, duree_s, erreur?}
# 3.34 : plus aucun style livré à tous n'est en 3D (leurs décors sont photographiés d'avance) : cette image d'essai ne se fait plus,
# l'installation est plus courte, et un petit ordinateur a tous les styles. Un futur style en 3D s'écrit ici, et dans STYLES_3D
# (app/page.html et app/serveur.mjs) : l'essai revient tout seul.
STYLES_3D = ()

def essai_3d(E, T, nav):
    """l'image d'essai en 3D, rendue comme une vidéo de ces styles ; rend {ok, duree_s, erreur?}. Le cube doit se voir sur l'image :
    un rendu logiciel qui ne démarre pas laisse parfois une image vide sans dire d'erreur."""
    t0 = time.time(); image = T / 'essai-3d.png'
    def rendu(ok, erreur=''): return {'ok': ok, 'duree_s': round(time.time() - t0, 1), **({} if ok else {'erreur': erreur[:600]})}
    # 3.29 (relecture) : « non » seulement quand c'est la 3D qui ne marche pas (le rendu de l'image échoue, ou l'image est vide).
    # Une panne sans rapport (les fichiers d'essai impossibles à écrire, le rendu impossible à lancer, la lecture de l'image
    # qui échoue : Pillow absent ou abîmé) n'en dit rien : « on ne sait pas » (None), comme pour l'essai pas fini en 15 minutes.
    # Avant, tout cela écrivait « styles_3d : false », et le serveur refusait ces trois styles sur un ordinateur qui les monte.
    def inconnu(erreur):
        noter('   essai 3D : pas de réponse (' + erreur[:300] + ')')
        return {**rendu(False, erreur), 'ok': None}
    try:
        (E / 'index3d.tsx').write_text(ESSAI_3D_INDEX, encoding='utf-8'); (E / 'Essai3D.tsx').write_text(ESSAI_3D_FILM, encoding='utf-8')
    except Exception as x: return inconnu(f'{type(x).__name__} : {x}')
    try:
        code, sortie = executer([*remotion_cmd(), 'still', 'essai/index3d.tsx', 'Essai3D', image, '--scale=0.25', '--gl=swangle', *nav, '--log=error'],
                                cwd=M, minutes=15, quoi='image d’essai en 3D')
    except Exception as x: return inconnu(f'{type(x).__name__} : {x}')
    if code == -1 and not image.exists(): return inconnu('Le rendu de l’image d’essai en 3D n’a pas pu se lancer : ' + str(sortie)[:300])
    # pas finie en 15 minutes : on ne sait pas (un ordinateur très lent n'est pas un ordinateur sans 3D) ; ni oui, ni non
    if code != 0 and time.time() - t0 >= 15 * 60: return {**rendu(False, 'L’image d’essai en 3D n’était pas finie après 15 minutes.'), 'ok': None}
    if code != 0 or not image.exists(): return rendu(False, dernieres(sortie, 500) or f'L’image d’essai en 3D ne s’est pas faite (code {code}).')
    try:
        from PIL import Image
        with Image.open(image) as im:
            o = im.convert('RGB').tobytes(); n = len(o) // 3   # rouge, vert, bleu de chaque point
        orange = sum(1 for i in range(0, 3 * n, 3) if o[i] > 120 and o[i] > o[i + 2] + 50 and o[i] > o[i + 1] + 20)
    except Exception as x: return inconnu(f'L’image d’essai en 3D n’a pas pu être lue ({type(x).__name__} : {x}).')
    noter(f'   essai 3D : {100 * orange / max(1, n):.1f} % de l’image est le cube')
    if orange < n * 0.01: return rendu(False, 'La 3D a rendu une image vide : le rendu logiciel ne démarre pas sur cet ordinateur.')
    return rendu(True)

def voix_essai(f):
    f.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(f), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100)
        w.writeframes(b''.join(struct.pack('<h', int(3000 * math.sin(2 * math.pi * 220 * i / 44100))) for i in range(44100)))

def essai():
    """Un vrai rendu, comme outils/rendu.py : rend (ok, erreur)."""
    E = M / 'essai'; P = M / 'public' / 'essai'; T = pathlib.Path(tempfile.mkdtemp(prefix='clap-essai-'))
    td = trois_d()
    try:
        shutil.rmtree(E, ignore_errors=True); E.mkdir(parents=True)
        (E / 'index.tsx').write_text(ESSAI_INDEX, encoding='utf-8')
        (E / 'Essai.tsx').write_text(ESSAI_FILM % {
            'trois': ', et la 3D' if td else '',
            'import3d': "import {Scene3D, Boite} from '../src/modules/3d';" if td else '',
            'scene3d': "<AbsoluteFill style={{opacity: 0.85}}><Scene3D cam={{pos: [3, 2.5, 4], cible: [0, 0.5, 0]}}><Boite p={[0, 0.5, 0]} d={[1, 1, 1]} c=\"#e07a3a\" /></Scene3D></AbsoluteFill>" if td else ''},
            encoding='utf-8')
        voix_essai(P / 'voix.wav')
        liste = lire_json(M / 'public' / 'musiques' / 'liste.json', []) or []
        mus = next((x['fichier'] for x in liste if (M / 'public' / str(x.get('fichier', ''))).exists()), 'sons/marche.wav')
        props = T / 'props.json'; props.write_text(json.dumps({'musique': mus}), encoding='utf-8')
        brut, fin = T / 'essai-brut.mp4', T / 'essai.mp4'
        nav = [f'--browser-executable={os.environ["NAVIGATEUR"]}'] if os.environ.get('NAVIGATEUR') else []
        gl = ['--gl=swangle'] if td else []
        code, sortie = executer([*remotion_cmd(), 'render', 'essai/index.tsx', 'Essai', brut, f'--props={props}', '--scale=0.25',
                                 '--concurrency=1', *gl, *nav, '--log=error'], cwd=M, minutes=20, quoi='rendu d’essai')
        if code != 0 or not brut.exists(): return False, dernieres(sortie) or f'Le rendu d’essai s’est arrêté (code {code}).'
        ff, fp = ffmpeg()
        code, sortie = executer([ff, '-v', 'error', '-y', '-i', brut, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', fin],
                                minutes=3, quoi='son de l’essai')
        if code != 0 or not fin.exists(): return False, dernieres(sortie) or 'FFmpeg n’a pas pu finir le son de l’essai.'
        r = subprocess.run([str(fp), '-v', 'error', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', str(fin)], capture_output=True, text=True, env=ENV, timeout=60)
        info = json.loads(r.stdout or '{}')
        types = {s.get('codec_type') for s in info.get('streams', [])}
        duree = float((info.get('format') or {}).get('duration') or 0)
        noter(f'   essai : {duree:.2f} s, pistes {sorted(types)}')
        if 'video' not in types or 'audio' not in types or duree < 0.8: return False, f'Le rendu d’essai est incomplet (pistes {sorted(types)}, {duree:.2f} s).'
        code, sortie = executer([ff, '-v', 'error', '-y', '-ss', '0.5', '-i', fin, '-frames:v', '1', T / 'image.png'], minutes=2, quoi='image de l’essai')
        if code != 0: return False, dernieres(sortie) or 'FFmpeg ne lit pas le rendu d’essai.'
        if os.environ.get('CLAP_GARDER_ESSAI'):   # pour regarder l'essai (mise au point)
            g = pathlib.Path(os.environ['CLAP_GARDER_ESSAI']); g.mkdir(parents=True, exist_ok=True)
            shutil.copy(fin, g / 'essai.mp4'); shutil.copy(T / 'image.png', g / 'essai.png')
        # 3.29 : puis la 3D des styles livrés à tous, s'il y en a ; son résultat ne change pas celui du rendu d'essai (voir ESSAI_3D_INDEX)
        # (avec la nouveauté « Explications en 3D », le rendu d'essai vient déjà de monter une scène en 3D avec les mêmes pièces)
        ESSAI_3D.clear(); ESSAI_3D.update({'ok': True, 'duree_s': 0, 'par': 'rendu'} if td else essai_3d(E, T, nav) if STYLES_3D else {})
        if os.environ.get('CLAP_GARDER_ESSAI') and (T / 'essai-3d.png').exists(): shutil.copy(T / 'essai-3d.png', pathlib.Path(os.environ['CLAP_GARDER_ESSAI']) / 'essai-3d.png')
        return True, ''
    except Exception as x:
        return False, f'{type(x).__name__} : {x}'
    finally:
        shutil.rmtree(E, ignore_errors=True); shutil.rmtree(P, ignore_errors=True); shutil.rmtree(T, ignore_errors=True)

def dernieres(sortie, n=1500):
    t = '\n'.join(l for l in (sortie or '').strip().splitlines() if l.strip())
    return t[-n:]

# ——— le contrôle complet ———
def verifier(rapide=False, forcer_essai=False):
    manque, details = controles()
    avant = lire_json(SORTIE, {}) or {}
    sig = signature()
    r = {'ok': False, 'date': time.strftime('%Y-%m-%dT%H:%M:%S'), 'version': version(), 'plateforme': '-'.join(x for x in plateforme() if x),
         'manque': manque, 'details': details, 'erreur': '', 'signature': sig, 'essai': avant.get('essai') or {}, 'trois_d': trois_d()}
    dernier = avant.get('essai') or {}
    deja = dernier.get('ok') and dernier.get('signature') == sig
    if manque:
        r['erreur'] = '\n'.join(details)
    elif rapide:
        if not deja: r['manque'] = ['essai_a_faire']; r['erreur'] = 'Le rendu d’essai n’a pas encore été fait avec cette installation.'
        else: r['ok'] = True
    elif deja and not forcer_essai:
        noter(f'Rendu d’essai déjà réussi le {dernier.get("date")} avec cette installation : pas besoin de le refaire.')
        r['ok'] = True
    else:
        noter('Rendu d’essai (une seconde, petite taille)…')
        t0 = time.time(); ok, err = essai()
        sig = signature()   # le navigateur a pu être téléchargé pendant l'essai
        r['signature'] = sig
        r['essai'] = {'ok': ok, 'date': r['date'], 'signature': sig, 'duree_s': round(time.time() - t0, 1), **({} if ok else {'erreur': err}),
                      **({'trois_d': dict(ESSAI_3D)} if ok and ESSAI_3D else {})}
        if ok: r['ok'] = True
        else: r['manque'] = ['essai']; r['erreur'] = err
    r['messages'] = [MESSAGES.get(x, x) for x in r['manque']]
    # 3.29 : un processeur trop ancien se dit tel quel (avant, la page disait « la transcription n'est pas installée »). La
    # réparation est quand même tentée : elle installe un numpy qui marche sur les anciens processeurs ; si le message reste
    # après elle, c'est la transcription elle-même qui ne peut pas tourner sur cet ordinateur.
    if any('trop ancien' in str(x) for x in r.get('details') or []):
        r['processeur_ancien'] = True
        r['messages'] = [PROCESSEUR_ANCIEN] + [m for m, x in zip(r['messages'], r['manque']) if x not in ('transcription', 'calcul')]
    # 3.29 : les styles en 3D livrés à tous se montent-ils ici ? true, false, ou null tant que l'image d'essai en 3D n'est pas
    # faite avec cette installation. Ne change jamais « ok » : le reste de Clap marche sans eux
    e3 = (r['essai'] or {}).get('trois_d') if (r['essai'] or {}).get('signature') == r['signature'] else None
    r['styles_3d'] = e3.get('ok') if isinstance(e3, dict) and e3.get('ok') in (True, False) else None
    if r['styles_3d'] is False: noter('  ⚠️ Les styles en 3D ne peuvent pas se monter sur cet ordinateur : ' + str(e3.get('erreur') or '')[:300])
    for x in details: noter('  ✗ ' + x)
    noter(('✅ Le moteur vidéo est prêt.' if r['ok'] else '❌ Le moteur vidéo n’est pas prêt : ' + ', '.join(r['manque'])))
    return r

# ——— la réparation ———
def npm_cmd():
    """npm en liste ; sous Windows, son programme JavaScript lancé par node (npm.cmd passe par cmd.exe : voir systeme._cli_npm)"""
    t = trouver('npm') or 'npm'
    if WIN and t.lower().endswith(('.cmd', '.bat')):
        n = trouver('node')
        for d in ((pathlib.Path(n).resolve().parent, pathlib.Path(n).resolve().parent.parent / 'lib') if n else ()):
            f = d / 'node_modules' / 'npm' / 'bin' / 'npm-cli.js'
            if f.exists(): return [n, str(f)]
    return [t]

def remotion_cmd():
    """le moteur vidéo en liste : node et le programme de Remotion (jamais npx.cmd sous Windows)"""
    f = M / 'node_modules' / '@remotion' / 'cli' / 'remotion-cli.js'
    n = trouver('node')
    return [n, str(f)] if n and f.exists() else [trouver('npx') or 'npx', 'remotion']

def reparer_modules(faites, essais):
    code, sortie = executer([*npm_cmd(), 'install', '--no-fund', '--no-audit'], cwd=M, minutes=25, quoi='npm install')
    faites.append('modules (npm install)' + ('' if code == 0 else ' : échec'))
    m, _ = controle_modules()
    if 'compositeur' in m:
        # un défaut connu de npm : le compositeur de l'ordinateur (dépendance facultative) n'est pas toujours installé
        os_, cpu, libc = plateforme()
        lock = lire_json(M / 'package-lock.json', {}) or {}
        for cle, ent in (lock.get('packages') or {}).items():
            nom = cle.rsplit('node_modules/', 1)[-1]
            if nom.startswith('@remotion/compositor-') and ok_plateforme(ent, os_, cpu, libc):
                code, sortie = executer([*npm_cmd(), 'install', '--no-save', '--no-fund', '--no-audit', f'{nom}@{ent.get("version")}'], cwd=M, minutes=15, quoi='compositeur')
                faites.append(f'compositeur {nom}' + ('' if code == 0 else ' : échec'))
                break
        m, _ = controle_modules()
    if m and essais:
        # dernier recours : tout réinstaller à l'identique de package-lock.json (moteur/node_modules seulement)
        code, sortie = executer([*npm_cmd(), 'ci', '--no-fund', '--no-audit'], cwd=M, minutes=30, quoi='npm ci')
        faites.append('modules (npm ci)' + ('' if code == 0 else ' : échec'))

def reparer_ffmpeg(faites):
    """Les raccourcis ffmpeg / ffprobe de systeme/bin, comme les installeurs : ils pointent vers le FFmpeg du moteur vidéo."""
    if not SYS.is_dir(): return
    b = SYS / 'bin'
    # 3.29 (relecture) : un raccourci tenu par un antivirus ou en lecture seule n'arrête plus toute la réparation (la
    # transcription, les sons et les musiques n'étaient alors jamais réparés, et moteur.json restait « en cours »). Chaque
    # écriture est essayée à part ; un échec se note « raccourcis FFmpeg : échec » et la suite continue.
    rates = []
    def rate(nom, x): rates.append(nom); noter(f'   raccourci {nom} impossible à écrire : {type(x).__name__} : {x}')
    try: b.mkdir(parents=True, exist_ok=True)
    except OSError as x: rate('bin', x); faites.append('raccourcis FFmpeg : échec'); return
    comps = [c for c in compositeurs() if (c / ('ffmpeg.exe' if WIN else 'ffmpeg')).exists()]
    if not comps: faites.append('FFmpeg : compositeur introuvable'); return
    comp = comps[0].name   # celui de cet ordinateur (nommé, jamais « compositor-* » : sous Linux il peut y en avoir deux)
    for n in ('ffmpeg', 'ffprobe'):
        try:
            if WIN:
                ancien = b / f'{n}.cmd'
                # 3.29 : toujours, comme sur Mac. Avant, un « ffmpeg » déjà présent sur l'ordinateur (ancien, 32 bits, cassé, posé par un
                # autre logiciel) était pris de confiance, et la réparation ne le remplaçait jamais : les montages échouaient sans fin.
                ancien.write_text(f'@"%~dp0..\\..\\moteur\\node_modules\\@remotion\\{comp}\\{n}.exe" %*\r\n', encoding='ascii')
        except OSError as x: rate(f'{n}.cmd', x)
        try:
            if WIN:
                # 2.94 : le même raccourci pour le terminal de Claude (Git Bash), qui ne lance pas un .cmd tapé sans son extension
                # (« ffmpeg: command not found », puis des commandes improvisées refusées chez un client)
                (b / n).write_bytes(('#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nexec "$D/moteur/node_modules/@remotion/%s/%s.exe" "$@"\n' % (comp, n)).encode('utf-8'))
            else:
                f = b / n
                # 3.29 : sur Mac, toujours (le FFmpeg de l'ordinateur n'est pas vu par l'icône de Clap ni par le démarrage avec
                # l'ordinateur), et avec le dossier de ses bibliothèques, comme le moteur vidéo le fait lui-même quand il le lance
                if sys.platform == 'darwin' or f.exists() or not shutil.which(n):
                    f.write_text('#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nc="$D/moteur/node_modules/@remotion/%s"\n'
                                 'DYLD_LIBRARY_PATH="$c${DYLD_LIBRARY_PATH:+:$DYLD_LIBRARY_PATH}"; export DYLD_LIBRARY_PATH\nexec "$c/%s" "$@"\n' % (comp, n), encoding='utf-8')
                    f.chmod(0o755)
        except OSError as x: rate(n, x)
    faites.append('raccourcis FFmpeg' + (' : échec' if rates else ''))

def reparer_transcription(faites):
    uv = SYS / 'uv' / ('uv.exe' if WIN else 'uv')
    # 3.29 : numpy avant 2.4. À partir de 2.4, numpy tout fait ne démarre plus sur un processeur ancien (« Illegal instruction »
    # sur un Core 2 ou un Athlon II, mesuré) : plus aucun outil de Clap ne marchait sur ces ordinateurs. Clap n'a besoin de rien de 2.4.
    paquets = ['faster-whisper', 'numpy<2.4', 'pillow', 'truststore']
    # 3.29 : seulement des paquets tout faits (« --only-binary ») : sur un Mac Apple Silicon sous macOS 11 à 13, le paquet « av »
    # le plus récent n'existe tout fait que pour macOS 14 ; sans cette option, l'installation essayait de le compiler (il faut
    # des outils de développeur) et échouait à chaque fois. Vérifié sans effet sur les autres ordinateurs (Mac Intel, Windows, Linux).
    # Si cette façon-là échoue (un ordinateur pour lequel un paquet n'existe pas tout fait, un pip ancien) : comme avant, sans l'option.
    base = [uv, 'pip', 'install', '--quiet', '--python', sys.executable] if uv.exists() else [sys.executable, '-m', 'pip', 'install', '--quiet']
    code, _ = executer([*base, '--only-binary', ':all:', *paquets], minutes=20, quoi='transcription')
    if code != 0: code, _ = executer([*base, *paquets], minutes=20, quoi='transcription')
    importlib.invalidate_caches()
    if code == 0:   # 3.29 : puis le modèle (Hugging Face, sinon la copie de secours de Clap)
        code, _ = executer([sys.executable, '-W', 'ignore', str(RACINE / 'outils' / 'transcription.py'), '--preparer'], minutes=30, quoi='transcription')
    faites.append('transcription' + ('' if code == 0 else ' : échec'))

def reparer_sons(faites):
    sons = M / 'public' / 'sons'; O = RACINE / 'outils'
    if not all((sons / f'{n}.wav').exists() for n in ('pop', 'tampon', 'boing', 'ping', 'ampoule', 'caisse', 'clic', 'rafale', 'tic', 'tac')):
        executer([sys.executable, O / 'sons.py', sons], cwd=O, minutes=15, quoi='bruitages')
    if not (sons / 'marche.wav').exists():
        executer([sys.executable, O / 'musique_marche.py', sons / 'marche.wav', '120'], cwd=O, minutes=15, quoi='marche comique')
    if not ((sons / 'vent.wav').exists() and (sons / 'vagues.wav').exists()):
        executer([sys.executable, O / 'ambiances.py', sons], minutes=10, quoi='ambiances')
    faites.append('bruitages')

def reparer_musiques(faites):
    executer([sys.executable, RACINE / 'outils' / 'musiques.py', M / 'public' / 'musiques', '120'], minutes=30, quoi='musiques')
    faites.append('musiques')

def raccourcis_bash():
    """2.94, sous Windows : un Clap déjà installé reçoit les raccourcis ffmpeg / ffprobe pour Git Bash (voir reparer_ffmpeg),
    à côté des .cmd qu'il a déjà"""
    if not WIN or not (SYS / 'bin').is_dir(): return
    for n in ('ffmpeg', 'ffprobe'):
        c, sh = SYS / 'bin' / f'{n}.cmd', SYS / 'bin' / n
        if not c.exists() or sh.exists(): continue
        m = re.search(r'@remotion\\([^\\]+)\\', c.read_text(encoding='ascii', errors='replace'))
        if m: sh.write_bytes(('#!/bin/sh\nD="$(cd "$(dirname "$0")/../.." && pwd)"\nexec "$D/moteur/node_modules/@remotion/%s/%s.exe" "$@"\n' % (m.group(1), n)).encode('utf-8'))

def reparer(forcer_essai=False):
    try: raccourcis_bash()
    except Exception as x: noter(f'raccourcis pour Git Bash : {x}')
    r = verifier(forcer_essai=forcer_essai)
    if r['ok']: r['reparation'] = {'date': r['date'], 'faite': [], 'ok': True}; return r
    faites = []
    noter('Réparation du moteur vidéo…')
    manque = set(r['manque'])
    # 3.29 : ce qui manque et chaque réparation faite sont écrits au fur et à mesure dans moteur.json. Avant, il n'était écrit
    # qu'à la fin : une réparation arrêtée en route (limite de temps, ordinateur éteint) ne laissait rien, et repartait de zéro.
    # « ok » reste vide tant qu'elle n'est pas finie : la page ne dit jamais « réparation ratée » pendant qu'elle travaille
    def point(): enregistrer({**r, 'reparation': {'date': r['date'], 'faite': list(faites), 'ok': None, 'en_cours': True}})
    point()
    if manque & {'modules', 'compositeur', 'typescript'}:
        # 2.94 : jamais pendant un montage (npm ci vide node_modules sous les pieds d'un rendu en cours) : on attend son tour
        try: sys.path.insert(0, str(RACINE / 'outils')); import systeme; systeme.tour_moteur('réparation du moteur')
        except Exception as x: noter(f'tour du moteur : {x}')
        reparer_modules(faites, essais=True); point()
    if 'essai' in manque and not manque & {'modules', 'compositeur', 'typescript'}:
        # le rendu échoue sans pièce visiblement absente : on remet les modules d'aplomb (rapide si tout est déjà là)
        reparer_modules(faites, essais=False); point()
    if manque & {'navigateur', 'essai', 'modules', 'compositeur'}:
        code, _ = executer([*remotion_cmd(), 'browser', 'ensure'], cwd=M, minutes=20, quoi='navigateur de rendu')
        faites.append('navigateur de rendu' + ('' if code == 0 else ' : échec')); point()
    if manque & {'ffmpeg', 'modules', 'compositeur'}: reparer_ffmpeg(faites); point()
    if manque & {'transcription', 'calcul'}: reparer_transcription(faites); point()   # 3.29 : « calcul » = numpy ou Pillow, installés par la même commande
    if 'sons' in manque: reparer_sons(faites); point()
    if 'musiques' in manque: reparer_musiques(faites); point()
    noter('Réparations : ' + (', '.join(faites) or 'aucune possible (' + ', '.join(sorted(manque)) + ')'))
    r = verifier(forcer_essai=True)
    r['reparation'] = {'date': r['date'], 'faite': faites, 'ok': r['ok']}
    return r

def enregistrer(r):
    """écrit donnees/moteur.json d'un seul geste (lu au même moment par le serveur) ; une écriture refusée n'arrête rien"""
    try:
        D.mkdir(parents=True, exist_ok=True)
        sys.path.insert(0, str(RACINE / 'outils')); import systeme
        systeme.ecrire_json(SORTIE, r, indent=1)
    except Exception as x: noter(f'moteur.json : {x}')

# ——— un seul contrôle à la fois ———
def prendre_verrou():
    """Attend qu'un autre contrôle ou une réparation en cours se termine (au plus 45 min), puis prend la main."""
    debut = time.time()
    while VERROU.exists():
        try: age = time.time() - VERROU.stat().st_mtime
        except Exception: break
        if age > 600: break   # abandonné (plus aucun signe de vie depuis 10 min)
        if time.time() - debut > 45 * 60: break
        if time.time() - debut < 1: print('Un autre contrôle du moteur est en cours : j’attends qu’il finisse…', flush=True)
        time.sleep(2)
    D.mkdir(parents=True, exist_ok=True); toucher_verrou()

def main():
    a = sys.argv[1:]
    if not a or not ({'--verifier', '--reparer'} & set(a)): print(__doc__); sys.exit(2)
    rapide = '--rapide' in a
    if rapide:
        r = verifier(rapide=True)
        print(json.dumps(r, ensure_ascii=False)); sys.exit(0 if r['ok'] else 1)
    prendre_verrou()
    try:
        r = reparer('--essai' in a) if '--reparer' in a else verifier(forcer_essai='--essai' in a)
        precedent = lire_json(SORTIE, {}) or {}
        # (3.29 : jamais la trace d'une réparation arrêtée en route, « en_cours » : elle n'a pas de résultat)
        if 'reparation' not in r and isinstance(precedent.get('reparation'), dict) and not precedent['reparation'].get('en_cours'): r['reparation'] = precedent['reparation']
        D.mkdir(parents=True, exist_ok=True)
        sys.path.insert(0, str(RACINE / 'outils')); import systeme   # écriture sûre sous Windows (fichier lu au même moment par le serveur)
        systeme.ecrire_json(SORTIE, r, indent=1)
    finally:
        ecrire_journal()
        try: VERROU.unlink()
        except Exception: pass
    print(json.dumps(r, ensure_ascii=False))
    sys.exit(0 if r['ok'] else 1)

if __name__ == '__main__': main()
