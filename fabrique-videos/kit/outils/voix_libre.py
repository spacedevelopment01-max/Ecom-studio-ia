#!/usr/bin/env python3
"""La voix gratuite de Clap : Qwen3-TTS (licence Apache 2.0), fabriquée sur cet ordinateur, sans abonnement ni clé.
Depuis 2.90, de nouveau Qwen partout (de 2.81 à 2.89, c'était VoxCPM2 : plus lent sur les ordinateurs sans grosse carte
graphique, voir plus bas). Les langues que Qwen ne parle pas ont la voix de secours (Chatterbox), installée à part.

  python3 outils/voix_libre.py --etat       -> ce que cet ordinateur peut faire (carte, mémoire) et si c'est installé (JSON, gratuit)
  python3 outils/voix_libre.py --installer  -> installe la voix gratuite (une seule fois, environ 3 Go) ; l'avancement est écrit
                                               dans donnees/voix-libre.json ; finit par un essai qui mesure la vitesse, puis retire
                                               VoxCPM2 (2.81 à 2.89) s'il était là
  python3 outils/voix_libre.py --creer <compte> --id <id> --nom "<nom>" --genre femme|homme --description "<la voix, en mots>" --phrase "<phrase>"
        -> crée une voix d'après sa description (timbre, âge, ton, rythme…) : donnees/comptes/<compte>/voix/<id>/reference.wav
           (la voix de référence), extrait.mp3 (son extrait, gratuit) et voix.json. Affiche la voix en JSON. Le créateur de voix
           (environ 4,3 Go) se télécharge la première fois qu'on s'en sert.
  python3 outils/voix_libre.py --ma-voix <compte> --id <id> --nom "<nom>" --fichier <enregistrement> [--phrase "<phrase>"]
        -> la voix du client lui-même, d'après un enregistrement de 5 à 60 secondes (seulement sa voix, ou celle d'une
           personne qui l'a accepté par écrit)
  python3 outils/voix_libre.py --liste      -> les voix gratuites prêtes de Clap (voix-gratuites/catalogue.json), en JSON (gratuit)
  python3 outils/voix_libre.py --catalogue <compte> --id <id>
        -> range une voix prête de Clap dans la chaîne (voix/<id>/), avec son extrait ; affiche la voix en JSON. Gratuit, instantané,
           et possible même avant d'installer la voix gratuite (il faudra l'installer pour qu'elle lise les vidéos)
  python3 outils/voix_libre.py --installer-secours
        -> installe la voix gratuite des langues que Qwen ne parle pas (Chatterbox : arabe, danois, grec, finnois, hébreu, hindi,
           malais, néerlandais, norvégien, polonais, suédois, swahili, turc), à part, une seule fois, environ 4,5 Go
  python3 outils/voix_libre.py --secours-base <compte> --phrase "<phrase dans la langue de la chaîne>"
        -> la voix de base de ces langues (voix/s-base/), avec son extrait
  python3 outils/voix_libre.py --installer-cosy
        -> installe la voix qui joue le texte (CosyVoice 3 : elle lit avec la même voix et sait changer de ton), à part, une seule
           fois, environ 5,6 Go, sur un ordinateur d'au moins 8 Go de mémoire vive ; l'avancement est dans la clé « cosy »
  python3 outils/voix_libre.py --regler <compte> --id <id> [--hauteur 0.8-1.2] [--souffle oui|non] [--vite]
        (--vite, 2.98 : la hauteur seule, l'extrait monté ou descendu en quelques secondes, sans relire)
        -> change les réglages d'une voix gratuite de la chaîne (plus grave ou plus aiguë ; respirations effacées) et refait son
           extrait ; gratuit
  python3 outils/voix_libre.py <dossier de la vidéo> [--voix <id>]
        -> fabrique voix.mp3 (c'est outils/voix.py qui l'appelle quand la voix de la chaîne est une voix gratuite)

Une voix gratuite garde exactement le même timbre d'une vidéo à l'autre : chaque vidéo est lue « à la manière de » sa voix de
référence (son enregistrement et son texte). Les enregistrements faits par VoxCPM2 (2.81 à 2.89 : les 20 voix prêtes, les voix
créées pour les chaînes) restent tels quels : Qwen les imite, et la voix garde le ton qu'elle avait (écoute du propriétaire, 6
décembre 2026 : « le résultat est très bien et ça garde le ton de voix »). Chaque morceau fabriqué est réécouté par la
transcription (gratuite) et refait s'il manque des mots. Une seule voix gratuite se fabrique à la fois sur l'ordinateur.
Dans les fichiers, une voix gratuite porte « moteur: qwen ».
"""
import json, os, re, sys, time, pathlib, subprocess, shutil, unicodedata, difflib

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme

D = RACINE / 'donnees'
FICHIER = D / 'voix-libre.json'
WIN = sys.platform.startswith('win')
MAC = sys.platform == 'darwin'
MOTEUR = 'qwen3'   # écrit dans donnees/voix-libre.json : une installation VoxCPM2 (2.81 à 2.89) se refait toute seule en Qwen
MODELES = {
    'design': 'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',   # crée une voix d'après sa description (téléchargé au premier usage)
    'copie_grand': 'Qwen/Qwen3-TTS-12Hz-1.7B-Base',     # lit les vidéos, avec une carte graphique
    'copie_petit': 'Qwen/Qwen3-TTS-12Hz-0.6B-Base',     # lit les vidéos, sur le processeur
}
TAILLES_GO = {'design': 4.3, 'copie_grand': 4.3, 'copie_petit': 2.4}
LANGUES = {'fr': 'French', 'en': 'English', 'es': 'Spanish', 'de': 'German', 'it': 'Italian', 'pt': 'Portuguese',
           'ru': 'Russian', 'ja': 'Japanese', 'ko': 'Korean', 'zh': 'Chinese'}
# Les langues que Qwen ne parle pas : la voix gratuite de secours, Chatterbox Multilingual (Resemble AI, licence MIT), installée
# à part (systeme/python-secours : il demande d'autres versions d'outils que Qwen) et lancée par outils/voix_secours.py
SECOURS = {'ar': 'arabe', 'da': 'danois', 'el': 'grec', 'fi': 'finnois', 'he': 'hébreu', 'hi': 'hindi', 'ms': 'malais',
           'nl': 'néerlandais', 'no': 'norvégien', 'pl': 'polonais', 'sv': 'suédois', 'sw': 'swahili', 'tr': 'turc'}
PY_SECOURS = RACINE / 'systeme' / 'python-secours' / ('Scripts/python.exe' if WIN else 'bin/python3')
FICHIERS_SECOURS = ['ve.pt', 't3_mtl23ls_v2.safetensors', 's3gen.pt', 'grapheme_mtl_merged_expanded_v1.json', 'conds.pt', 'Cangjie5_TC.json']
# La voix qui joue le texte (2.95) : CosyVoice 3 (FunAudioLLM, licence Apache 2.0 ; son code est réduit dans outils/cosy/, avec
# Matcha-TTS, licence MIT), dans son propre Python (systeme/python-cosy : il demande d'autres versions d'outils que Qwen), lancé
# par outils/voix_cosy.py. Il lit avec la même référence que Qwen (même voix) et sait changer de ton en gardant le timbre : plus
# fort, plus doux, triste, joyeux, en colère, plus lent, plus vite (les indications de jeu entre crochets de texte_joue.txt). Il
# lit les vidéos quand il est installé et parle la langue ; sinon Qwen lit, comme avant. Il demande 8 Go de mémoire vive (4,5 Go
# au plus fort, mesuré le 7 décembre 2026). Les 20 voix prêtes de Clap (2.95) ont été choisies à l'écoute lues par lui.
PY_COSY = RACINE / 'systeme' / 'python-cosy' / ('Scripts/python.exe' if WIN else 'bin/python3')
COSY_MODELE, COSY_REVISION = 'FunAudioLLM/Fun-CosyVoice3-0.5B-2512', '29e01c4e8d000f4bcd70751be16fa94bf3d85a18'
# seulement ce qui sert à lire (environ 4,1 Go) : ni les poids d'origine du petit Qwen qui sert de cerveau (dans llm.pt), ni les
# variantes d'entraînement
# 3.09 : le cerveau affiné par renforcement (llm.rl.pt, même taille) à la place de llm.pt : il garde mieux l'accent français, prononce
# plus juste et bégaie moins (essais du 9 décembre 2026). Une installation d'avant le reçoit toute seule (mise à jour, environ 2 Go) ;
# l'ancien lit en attendant, puis part du disque
COSY_FICHIERS = ['cosyvoice3.yaml', 'llm.rl.pt', 'flow.pt', 'hift.pt', 'campplus.onnx', 'speech_tokenizer_v3.onnx',
                 'CosyVoice-BlankEN/*.json', 'CosyVoice-BlankEN/merges.txt']
COSY_TAILLE_GO = 4.1
COSY_LANGUES = {'fr', 'en', 'es', 'de', 'it', 'ru', 'ja', 'ko', 'zh'}   # pas le portugais : Qwen le lit
COSY_RAM_MIN = 7.5    # un ordinateur de 8 Go en annonce 7,6 à 7,9
# elle lit sur le processeur, même avec une carte graphique (4 à 6 s de calcul par seconde de voix mesurées sur 4 cœurs)
# les versions essayées ensemble le 7 décembre 2026 (Python 3.12)
COSY_TORCH = ['torch==2.15.0', 'torchaudio==2.11.1']
COSY_OUTILS = ['numpy==2.5.5', 'transformers==4.51.3', 'hyperpyyaml==1.2.3', 'conformer==0.3.2', 'diffusers==0.39.0', 'einops==0.8.2',
               'inflect==7.6.0', 'omegaconf==2.4.0', 'onnxruntime==1.32.0', 'librosa==1.0.1', 'soundfile==0.14.0', 'regex',
               'tiktoken==0.14.0', 'x-transformers==2.34.4', 'scipy==1.18.1', 'huggingface_hub==0.36.2']
CARTE_MIN_GO = 6       # en dessous, la carte est trop petite : le processeur fait le travail
# Sur le processeur, toujours la petite version, même avec beaucoup de mémoire : c'est elle que le propriétaire a écoutée et
# gardée le 6 décembre 2026, et elle est rapide sur un processeur de portable (essai sur un processeur bridé comme le sien :
# 5 à 7 s de calcul par seconde de voix, contre 46 à 49 pour VoxCPM2 avec les mêmes voix ; 6,6 Go de mémoire au plus fort, contre
# 10,8). VoxCPM2 calcule en précision réduite (bf16), que les processeurs de portable imitent lentement ; Qwen lit en grande
# précision (float32), qu'ils calculent vite. Chez le propriétaire, 40 s de voix VoxCPM2 avaient demandé 1 h 39 de calcul.
# la lecture : un peu moins de hasard que les réglages d'origine (0,9 partout), pour un ton plus égal d'une phrase à l'autre ;
# choisie à l'écoute par le propriétaire (essai du 2 décembre 2026, version « D »)
LECTURE = dict(temperature=0.75, subtalker_temperature=0.75, top_p=0.95)
# la voix gratuite d'avant (2.81 à 2.89), retirée du disque une fois Qwen prêt (environ 4,6 Go rendus)
ANCIENS_MODELES = ['openbmb/VoxCPM2']


# ——— l'état, partagé avec le serveur (donnees/voix-libre.json) ———
def lire_etat():
    try: return json.loads(FICHIER.read_text(encoding='utf-8'))
    except Exception: return {}


def ecrire_etat(**k):
    e = lire_etat(); e.update(k); e['maj'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    D.mkdir(exist_ok=True); systeme.ecrire_json(FICHIER, e)
    return e


def prete():
    e = lire_etat(); return e.get('etat') == 'prete' and e.get('moteur') == MOTEUR


def ancienne():
    """une voix gratuite installée par une autre version (VoxCPM2 de 2.81 à 2.89, ou Qwen d'avant 2.81) : elle se refait toute
    seule en Qwen (le serveur lance l'installation au démarrage ; ce qui est déjà téléchargé ne se retélécharge pas)"""
    e = lire_etat(); return e.get('etat') == 'prete' and e.get('moteur') != MOTEUR


def ecrire_secours(**k):
    return ecrire_etat(secours={**(lire_etat().get('secours') or {}), **k})


def secours_prete():
    return (lire_etat().get('secours') or {}).get('etat') == 'prete' and PY_SECOURS.exists()


def ecrire_cosy(**k):
    return ecrire_etat(cosy={**(lire_etat().get('cosy') or {}), **k})


def cosy_prete():
    """la voix qui joue le texte est installée (CLAP_SANS_COSY=1 la met de côté : Qwen lit, comme avant 2.95)"""
    if os.environ.get('CLAP_SANS_COSY') == '1': return False
    c = lire_etat().get('cosy') or {}
    return c.get('etat') == 'prete' and PY_COSY.exists() and bool(c.get('chemin')) and pathlib.Path(c['chemin']).is_dir()


def lit_avec_cosy(code):
    return code in COSY_LANGUES and cosy_prete()


# ——— ce que l'ordinateur peut faire ———
def memoire_vive_go():
    try:
        if WIN:
            import ctypes
            class M(ctypes.Structure):
                _fields_ = [('l', ctypes.c_ulong), ('c', ctypes.c_ulong), ('total', ctypes.c_ulonglong), ('libre', ctypes.c_ulonglong),
                            ('a', ctypes.c_ulonglong), ('b', ctypes.c_ulonglong), ('v', ctypes.c_ulonglong), ('w', ctypes.c_ulonglong), ('x', ctypes.c_ulonglong)]
            m = M(); m.l = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return round(m.total / 2**30, 1)
        if MAC:
            return round(int(subprocess.run(['sysctl', '-n', 'hw.memsize'], capture_output=True, text=True).stdout) / 2**30, 1)
        for l in open('/proc/meminfo'):
            if l.startswith('MemTotal'): return round(int(l.split()[1]) / 2**20, 1)
    except Exception: pass
    return None


def carte_nvidia():
    """la carte NVIDIA la plus forte : {nom, memoire_go, calcul (sa génération : 8.6, 12.0…, ou None)}, ou None"""
    exe = shutil.which('nvidia-smi')
    if not exe and WIN:
        for p in (r'C:\Windows\System32\nvidia-smi.exe', r'C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe'):
            if os.path.exists(p): exe = p; break
    if not exe: return None
    # 3.29 : la génération de la carte (« compute_cap ») choisit le moteur de calcul qui la connaît ; un ancien pilote ne sait pas
    # la donner : on redemande sans elle
    for champs in ('name,memory.total,compute_cap', 'name,memory.total'):
        try:
            o = subprocess.run([exe, '--query-gpu=' + champs, '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=15).stdout
            L = []
            for x in o.strip().splitlines():
                v = [y.strip() for y in x.split(',')]
                if len(v) < 2: continue
                try: L.append((v[0], float(v[1]), float(v[2]) if len(v) > 2 else None))
                except ValueError: continue
            if not L: continue
            n, m, k = max(L, key=lambda y: y[1]); return {'nom': n, 'memoire_go': round(m / 1024, 1), 'calcul': k}
        except Exception: continue
    return None


# 3.29 « ça bloque à 92 % » (un client, 15 décembre 2026, Windows, carte NVIDIA récente : « CUDA error: no kernel image is
# available for execution on the device ») : le moteur de calcul pour carte graphique (CUDA 12.6) ne connaît pas les cartes
# de dernière génération (RTX 50, génération 12) ; il leur faut celui fait avec CUDA 12.8. Et une carte que même celui-là ne sait
# pas faire calculer (trop ancienne, pilote trop vieux) ne bloque plus rien : la voix passe sur le processeur.
TORCH_CU128 = ['torch==2.11.0', 'torchaudio==2.11.0']   # la dernière version faite avec CUDA 12.8 (pilote NVIDIA 570 ou plus récent)
PYTORCH_WHL = 'https://download.pytorch.org/whl/'
ERREUR_CARTE = re.compile(r'CUDA|cuDNN|CUBLAS|no kernel image|NVIDIA|nvrtc|device-side|out of memory', re.I)


def index_carte(c):
    """le moteur de calcul qui connaît cette carte : CUDA 12.8 pour les cartes de génération 10 ou plus (RTX 50…), 12.6 sinon"""
    return 'cu128' if c and (c.get('calcul') or 0) >= 10 else 'cu126'


def tester_carte():
    """un vrai calcul sur la carte graphique, dans un Python neuf (le moteur de calcul vient d'être installé), dans la précision
    que la voix y prendra : None si elle marche, sinon l'erreur"""
    code = ('import torch\n'
            'assert torch.cuda.is_available(), "CUDA indisponible"\n'
            't = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16\n'
            'x = torch.ones(64, 64, device="cuda", dtype=t)\n'
            'assert float((x @ x).float().sum().item()) == 64.0 ** 3\n'
            'print("CARTE OK", torch.version.cuda)')
    try: r = subprocess.run([sys.executable, '-c', code], capture_output=True, text=True, timeout=600)
    except Exception as x: return f'la carte graphique ne répond pas ({x})'
    if r.returncode == 0 and 'CARTE OK' in r.stdout: return None
    return ((r.stderr or r.stdout or '').strip().splitlines() or ['la carte graphique ne répond pas'])[-1][-400:]


def carte_refusee(c=None):
    """la carte de cet ordinateur a été essayée et ne calcule pas la voix : elle ne sera plus proposée (même carte seulement)"""
    r = lire_etat().get('carte_refusee')
    c = c if c is not None else carte_nvidia()
    return bool(r and c and r.get('nom') == c.get('nom'))


def passer_au_processeur(raison):
    """la carte graphique ne calcule pas : noté pour toujours, et la voix gratuite se fait sur le processeur (petite version)"""
    c = carte_nvidia()
    ecrire_etat(carte_refusee={'nom': (c or {}).get('nom'), 'calcul': (c or {}).get('calcul'), 'raison': str(raison)[-400:], 'le': time.strftime('%Y-%m-%dT%H:%M:%S')})
    _charges.clear()
    M = materiel()
    ecrire_etat(**{k: M[k] for k in ('appareil', 'carte', 'modeles', 'version', 'modele', 'taille_go', 'estimation')})
    print('Ta carte graphique ne sait pas calculer la voix gratuite : je la fais sur le processeur.', flush=True)
    return M


def mac_recent():
    """les outils de la voix qui joue le texte n'existent sur Mac que pour les puces Apple et macOS 14 ou plus récent"""
    if not MAC: return True
    import platform
    try: return platform.machine() == 'arm64' and int((platform.mac_ver()[0] or '0').split('.')[0]) >= 14
    except ValueError: return False


def materiel():
    """le choix pour cet ordinateur : la carte si elle est assez forte (grande version), sinon le processeur (petite version)"""
    c, ram, coeurs = carte_nvidia(), memoire_vive_go(), os.cpu_count() or 2
    refusee = carte_refusee(c)
    sur_carte = bool(c and c['memoire_go'] >= CARTE_MIN_GO) and not refusee
    grand = sur_carte
    if os.environ.get('CLAP_VOIX_VERSION') in ('grande', 'petite'): grand = os.environ['CLAP_VOIX_VERSION'] == 'grande'   # pour les essais
    copie = 'copie_grand' if grand else 'copie_petit'
    taille = round(TAILLES_GO[copie] + (2.5 if sur_carte else 0.8), 1)
    if sur_carte: estimation = 'Avec ta carte graphique : quelques secondes à une minute par vidéo.'
    else:
        estimation = ('Sur le processeur (ta carte graphique ne sait pas calculer la voix) : ' if refusee else
                      'Sur le processeur (ta carte graphique est trop petite pour aller plus vite) : ' if c else 'Sur le processeur : ') + \
                     'quelques minutes pour une vidéo de 40 secondes, selon l’ordinateur. Je le mesure à la fin de l’installation.'
    pb = None
    if ram is not None and ram < 5.5:
        pb = f'Cet ordinateur a {ram:g} Go de mémoire vive : il en faut au moins 6 pour la voix gratuite.'
    return {'appareil': 'carte' if sur_carte else 'processeur', 'carte': c, 'ram_go': ram, 'coeurs': coeurs,
            'cosy_possible': bool(ram and ram >= COSY_RAM_MIN and mac_recent()),
            'modeles': {'design': MODELES['design'], 'copie': MODELES[copie]}, 'version': 'grande' if grand else 'petite',
            'modele': MODELES[copie], 'taille_go': taille, 'estimation': estimation, 'impossible': pb}


# ——— l'installation (gratuite, une seule fois) ———
def _pip(args, etape, pourcent):
    ecrire_etat(etat='installation', etape=etape, pourcent=pourcent)
    uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if WIN else 'uv')
    base = [str(uv), 'pip', 'install', '--quiet', '--python', sys.executable] if uv.exists() else [sys.executable, '-m', 'pip', 'install', '--quiet']
    r = subprocess.run(base + args, capture_output=True, text=True)
    if r.returncode: raise RuntimeError('installation des outils de la voix impossible : ' + (r.stderr or r.stdout)[-600:])


def _taille_dossier(p):
    t = 0
    for racine, _, fichiers in os.walk(p):
        for f in fichiers:
            try: t += os.path.getsize(os.path.join(racine, f))
            except OSError: pass
    return t


def _dossier_modele(nom):
    from huggingface_hub import constants
    return pathlib.Path(constants.HF_HUB_CACHE) / ('models--' + nom.replace('/', '--'))


def _telecharger(nom, de, a, noter=None, taille_go=None):
    """télécharge un modèle (reprend où il s'était arrêté) en montrant l'avancement, de « de » à « a » pour cent"""
    import threading
    from huggingface_hub import snapshot_download
    attendu = (taille_go or next((TAILLES_GO[k] for k, v in MODELES.items() if v == nom), 3)) * 2**30
    dossier = _dossier_modele(nom)
    # 2.91 : le début du téléchargement (et ce qui était déjà sur le disque) : la page en tire le temps restant d'après la vitesse
    # réelle de la connexion, au lieu de diviser le temps écoulé par le pourcentage de toute l'installation
    if not noter: ecrire_etat(telechargement={'debut': time.time(), 'pc0': int(de + (a - de) * min(0.99, _taille_dossier(dossier) / attendu)), 'a': a})
    fini = threading.Event()
    def suivre():
        while not fini.wait(3):
            x = min(0.99, _taille_dossier(dossier) / attendu)
            (noter or (lambda p: ecrire_etat(pourcent=p)))(int(de + (a - de) * x))
    threading.Thread(target=suivre, daemon=True).start()
    try:
        for essai in range(3):
            try: return snapshot_download(nom)
            except Exception:
                if essai == 2: raise
                time.sleep(5)
    finally: fini.set()


def retirer_anciens():
    """retire du disque la voix gratuite de 2.81 à 2.89 (VoxCPM2) : Qwen fait tout. Rend le nombre de gigaoctets rendus."""
    rendu = 0
    try:
        for nom in ANCIENS_MODELES:
            d = _dossier_modele(nom)
            if d.is_dir(): rendu += _taille_dossier(d); shutil.rmtree(d, ignore_errors=True)
    except Exception: pass
    return round(rendu / 2**30, 1)


def installer():
    M = materiel()
    if M['impossible']:
        ecrire_etat(etat='impossible', erreur=M['impossible'], **{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'taille_go', 'estimation')})
        print(M['impossible']); sys.exit(2)
    # la vitesse et les modèles d'une installation d'avant sont oubliés : ils ne valent pas pour Qwen
    ecrire_etat(etat='installation', moteur=MOTEUR, pid=os.getpid(), erreur=None, etape='Je prépare', pourcent=1, debut=time.strftime('%Y-%m-%dT%H:%M:%S'),
                remplace=bool(ancienne()), vitesse=None, vitesse_lecture=None, vitesses_lecture=None, rendu_go=None, telechargement=None, essai_debut=None,
                **{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'coeurs', 'modeles', 'version', 'modele', 'taille_go', 'estimation')})
    global _INSTALLATION
    _INSTALLATION = True
    try:
        if MAC: _pip(['torch', 'torchaudio'], 'J’installe le moteur de calcul', 3)
        elif M['appareil'] != 'carte': _pip(['torch', 'torchaudio', '--index-url', PYTORCH_WHL + 'cpu'], 'J’installe le moteur de calcul', 3)
        else:
            # 3.29 : le moteur de calcul qui connaît cette carte, puis un vrai calcul sur elle AVANT de télécharger la voix ; si elle
            # ne calcule pas, l'autre moteur pour carte ; sinon le processeur (rien ne bloque plus à 92 %)
            ix = index_carte(M['carte'])
            _pip((TORCH_CU128 if ix == 'cu128' else ['torch', 'torchaudio']) + ['--index-url', PYTORCH_WHL + ix], 'J’installe le moteur de calcul', 3)
            err = tester_carte()
            if err and ix != 'cu128':
                _pip(TORCH_CU128 + ['--index-url', PYTORCH_WHL + 'cu128'], 'J’installe le moteur de calcul de ta carte graphique', 6)
                err = tester_carte()
            if err: M = passer_au_processeur(err)
        _pip(['transformers==4.57.3', 'accelerate==1.12.0', 'librosa', 'soundfile', 'sox', 'onnxruntime', 'einops', 'huggingface_hub'],
             'J’installe les outils de la voix', 12)
        _pip(['--no-deps', 'qwen-tts==0.1.1'], 'J’installe la voix', 18)
        ecrire_etat(etape='Je télécharge la voix')
        _telecharger(M['modeles']['copie'], 20, 90)
        ecrire_etat(etape='Je fais un essai et je mesure la vitesse', pourcent=92, etat='essai', essai_debut=time.time())
        try: v = essai()
        except Exception as x:
            # une carte qui passe le petit calcul mais pas la voix (mémoire de la carte pleine, calcul refusé) : le processeur
            if M['appareil'] != 'carte' or not ERREUR_CARTE.search(f'{type(x).__name__} {x}'): raise
            M = passer_au_processeur(f'{type(x).__name__}: {x}')
            ecrire_etat(etat='installation', etape='Je télécharge la voix pour le processeur', essai_debut=None)
            _telecharger(M['modeles']['copie'], 20, 90)
            ecrire_etat(etape='Je fais un essai et je mesure la vitesse', pourcent=92, etat='essai', essai_debut=time.time())
            v = essai()
        go = retirer_anciens()   # seulement après un essai réussi : la voix d'avant reste tant que Qwen n'a pas parlé
        ecrire_etat(etat='prete', etape='Prête', pourcent=100, vitesse=v, pid=None, rendu_go=go, fin=time.strftime('%Y-%m-%dT%H:%M:%S'))
        print(f'Voix gratuite installée. Vitesse mesurée : {v} secondes de calcul par seconde de voix.' + (f' Ancienne voix retirée : {go} Go rendus.' if go else ''))
    except Exception as x:
        d = str(x)[-800:]
        msg = (MSG_MEMOIRE if MANQUE_MEMOIRE.search(d) or isinstance(x, MemoryError) else
               'Le téléchargement s’est interrompu : vérifie ta connexion à Internet, puis relance l’installation (elle reprend où elle en était).'
               if re.search(r'connect|timed? ?out|resolve|network|SSL|HTTP', d, re.I) else
               'Il n’y a plus assez de place sur le disque : libère quelques gigaoctets, puis relance l’installation.' if re.search(r'No space|espace|disk', d, re.I) else
               'L’installation n’a pas abouti. Relance-la (elle reprend où elle en était) ; si ça recommence, envoie le rapport au support (Coulisses › Aide).')
        ecrire_etat(etat='erreur', erreur=msg, detail=d, pid=None)
        print('La voix gratuite ne s’installe pas :', d); sys.exit(3)


def installer_secours():
    """la voix gratuite des autres langues (Chatterbox), dans son propre Python : gratuit, une seule fois, environ 4,5 Go"""
    M = materiel()
    ecrire_secours(etat='installation', pid=os.getpid(), erreur=None, etape='Je prépare', pourcent=1, debut=time.strftime('%Y-%m-%dT%H:%M:%S'),
                   telechargement=None, essai_debut=None)
    try:
        dv = PY_SECOURS.parent.parent; uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if WIN else 'uv')
        if not PY_SECOURS.exists():
            r = subprocess.run([str(uv), 'venv', '--quiet', '--python', '3.12', str(dv)] if uv.exists() else [sys.executable, '-m', 'venv', str(dv)], capture_output=True, text=True)
            if r.returncode: raise RuntimeError('le Python des autres langues ne se crée pas : ' + (r.stderr or r.stdout)[-400:])
        base = [str(uv), 'pip', 'install', '--quiet', '--python', str(PY_SECOURS)] if uv.exists() else [str(PY_SECOURS), '-m', 'pip', 'install', '--quiet']
        def pip(args, etape, pc):
            ecrire_secours(etape=etape, pourcent=pc)
            r = subprocess.run(base + args, capture_output=True, text=True)
            if r.returncode: raise RuntimeError('installation impossible : ' + (r.stderr or r.stdout)[-600:])
        # 3.29 : ce moteur de calcul (CUDA 12.4) ne connaît pas les cartes de dernière génération : elles calculent sur le processeur
        index = [] if MAC else ['--index-url', PYTORCH_WHL + ('cu124' if M['appareil'] == 'carte' and index_carte(M['carte']) == 'cu126' else 'cpu')]
        pip(['torch==2.6.0', 'torchaudio==2.6.0'] + index, 'J’installe le moteur de calcul', 5)
        pip(['numpy<2', 'librosa==0.11.0', 's3tokenizer', 'transformers==5.2.0', 'diffusers==0.29.0', 'resemble-perth', 'conformer==0.3.2',
             'safetensors==0.5.3', 'pyloudnorm', 'omegaconf', 'huggingface_hub', 'soundfile'], 'J’installe les outils de la voix', 20)
        pip(['--no-deps', 'chatterbox-tts==0.1.7'], 'J’installe la voix', 28)
        ecrire_secours(etape='Je télécharge la voix des autres langues', pourcent=30)
        code = ('from huggingface_hub import snapshot_download as s; s("ResembleAI/chatterbox", allow_patterns=%r)' % FICHIERS_SECOURS)
        import threading
        dossier = _dossier_modele('ResembleAI/chatterbox'); fini = threading.Event()
        ecrire_secours(telechargement={'debut': time.time(), 'pc0': int(30 + 60 * min(0.99, _taille_dossier(dossier) / (3.2 * 2**30))), 'a': 90})
        def suivre():
            while not fini.wait(3): ecrire_secours(pourcent=int(30 + 60 * min(0.99, _taille_dossier(dossier) / (3.2 * 2**30))))
        threading.Thread(target=suivre, daemon=True).start()
        try:
            for k in range(3):
                r = subprocess.run([str(PY_SECOURS), '-c', code], capture_output=True, text=True)
                if not r.returncode: break
                if k == 2: raise RuntimeError('téléchargement interrompu : ' + (r.stderr or '')[-400:])
                time.sleep(5)
        finally: fini.set()
        ecrire_secours(etape='Je fais un essai et je mesure la vitesse', pourcent=93, essai_debut=time.time())
        S = Secours(); t = time.time()
        try: w, sr = S.dire('Dit is de gratis stem van Clap. Ik vertel jouw verhalen, rechtstreeks op je computer.', 'nl', None)
        finally: S.fermer()
        v = round((time.time() - t) / max(0.5, len(w) / sr), 1)
        ecrire_secours(etat='prete', etape='Prête', pourcent=100, vitesse=v, pid=None, fin=time.strftime('%Y-%m-%dT%H:%M:%S'))
        print(f'Voix gratuite des autres langues installée. Vitesse mesurée : {v} secondes de calcul par seconde de voix.')
    except Exception as x:
        d = str(x)[-800:]
        ecrire_secours(etat='erreur', erreur='L’installation n’a pas abouti. Relance-la (elle reprend où elle en était) ; si ça recommence, envoie le rapport au support (Coulisses › Aide).',
                       detail=d, pid=None)
        print('La voix des autres langues ne s’installe pas :', d); sys.exit(3)


class Secours:
    """Chatterbox, lancé une fois dans son propre Python ; il reçoit les morceaux un par un (outils/voix_secours.py --serveur)"""
    def __init__(self):
        if not PY_SECOURS.exists(): raise RuntimeError('la voix des autres langues n’est pas installée')
        self.p = subprocess.Popen([str(PY_SECOURS), str(RACINE / 'outils' / 'voix_secours.py'), '--serveur'], stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf-8', bufsize=1)
        self._lire()
        self.n = 0

    def _lire(self):
        while True:
            l = self.p.stdout.readline()
            if not l: raise RuntimeError('la voix des autres langues s’est arrêtée')
            try: return json.loads(l)
            except Exception: continue

    def dire(self, texte, langue, reference):
        import tempfile
        self.n += 1; f = pathlib.Path(tempfile.gettempdir()) / f'clap-secours-{os.getpid()}-{self.n}.wav'
        self.p.stdin.write(json.dumps({'langue': langue, 'texte': texte, 'sortie': str(f), 'reference': str(reference) if reference else None}) + '\n'); self.p.stdin.flush()
        r = self._lire()
        if not r.get('ok'): raise RuntimeError(r.get('erreur') or 'morceau impossible')
        w, sr = lire_wav(f)
        try: f.unlink()
        except OSError: pass
        return w, sr

    def fermer(self):
        try: self.p.stdin.close(); self.p.wait(timeout=20)
        except Exception: self.p.kill()


def _cache_hf():
    """le dossier où les modèles se téléchargent (le même pour les trois Python de Clap)"""
    if os.environ.get('HF_HUB_CACHE'): return pathlib.Path(os.environ['HF_HUB_CACHE'])
    return pathlib.Path(os.environ.get('HF_HOME') or pathlib.Path.home() / '.cache' / 'huggingface') / 'hub'


def installer_cosy():
    """la voix qui joue le texte (CosyVoice 3), dans son propre Python : gratuit, une seule fois, environ 5,6 Go (4,1 pour le
    modèle, 1,5 pour ses outils). Finit par un essai qui mesure la vitesse. Sur une installation d'avant 3.09 (`poids` absent),
    c'est une mise à jour : seul le nouveau cerveau (llm.rl.pt) se télécharge, et l'ancien continue de lire jusqu'au bout."""
    avant = lire_etat().get('cosy') or {}
    if avant.get('etat') == 'prete' and avant.get('poids') != 'rl' and cosy_prete(): return mettre_a_jour_cosy(avant)
    M = materiel()
    if not M['cosy_possible']:
        msg = ('La voix qui joue le texte demande un Mac à puce Apple avec macOS 14 ou plus récent. Ta voix gratuite continue comme avant.'
               if not mac_recent() else
               f'Cet ordinateur a {M["ram_go"] or "?"} Go de mémoire vive : il en faut 8 pour la voix qui joue le texte. Ta voix gratuite continue comme avant.')
        ecrire_cosy(etat='impossible', erreur=msg, pid=None); print(msg); sys.exit(2)
    ecrire_cosy(etat='installation', pid=os.getpid(), erreur=None, detail=None, etape='Je prépare', pourcent=1, debut=time.strftime('%Y-%m-%dT%H:%M:%S'),
                telechargement=None, essai_debut=None, trop_lente=None, taille_go=round(COSY_TAILLE_GO + 1.5, 1))
    try:
        dossier = _cache_hf() / ('models--' + COSY_MODELE.replace('/', '--'))
        deja = _taille_dossier(dossier) / 2**30
        besoin = max(0, COSY_TAILLE_GO - deja) + (0 if PY_COSY.exists() else 1.6) + 1
        libre = shutil.disk_usage(str(RACINE)).free / 2**30
        if libre < besoin: raise RuntimeError(f'No space : {libre:.1f} Go libres, il en faut {besoin:.1f}')
        dv = PY_COSY.parent.parent; uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if WIN else 'uv')
        if not PY_COSY.exists():
            r = subprocess.run([str(uv), 'venv', '--quiet', '--python', '3.12', str(dv)] if uv.exists() else [sys.executable, '-m', 'venv', str(dv)], capture_output=True, text=True)
            if r.returncode: raise RuntimeError('le Python de la voix qui joue le texte ne se crée pas : ' + (r.stderr or r.stdout)[-400:])
        base = [str(uv), 'pip', 'install', '--quiet', '--python', str(PY_COSY)] if uv.exists() else [str(PY_COSY), '-m', 'pip', 'install', '--quiet']
        def pip(args, etape, pc):
            ecrire_cosy(etape=etape, pourcent=pc)
            r = subprocess.run(base + args, capture_output=True, text=True)
            if r.returncode: raise RuntimeError('installation impossible : ' + (r.stderr or r.stdout)[-600:])
        # toujours la version pour le processeur, celle qui a été essayée : celle pour carte graphique de ces versions demande un
        # pilote NVIDIA très récent (CUDA 13.2)
        index = [] if MAC else ['--index-url', 'https://download.pytorch.org/whl/cpu']
        pip(COSY_TORCH + index, 'J’installe le moteur de calcul', 5)
        pip(COSY_OUTILS, 'J’installe les outils de la voix', 20)
        ecrire_cosy(etape='Je télécharge la voix qui joue le texte', pourcent=28)
        import threading
        fini = threading.Event(); attendu = COSY_TAILLE_GO * 2**30
        ecrire_cosy(telechargement={'debut': time.time(), 'pc0': int(28 + 62 * min(0.99, deja * 2**30 / attendu)), 'a': 90})
        def suivre():
            while not fini.wait(3): ecrire_cosy(pourcent=int(28 + 62 * min(0.99, _taille_dossier(dossier) / attendu)))
        threading.Thread(target=suivre, daemon=True).start()
        try: chemin = _telecharger_cosy()
        finally: fini.set()
        ecrire_cosy(chemin=chemin, etape='Je fais un essai et je mesure la vitesse', pourcent=93, essai_debut=time.time())
        v = essai_cosy(chemin)
        ecrire_cosy(etat='prete', etape='Prête', pourcent=100, vitesse=v, pid=None, fin=time.strftime('%Y-%m-%dT%H:%M:%S'), poids='rl')
        print(f'Voix qui joue le texte installée. Vitesse mesurée : {v} secondes de calcul par seconde de voix.')
    except CosyTropLente as x:   # jamais relancée toute seule (le serveur le voit à `trop_lente`) ; le bouton « Réessayer » reste
        ecrire_cosy(etat='erreur', erreur=MSG_COSY_LENTE, detail=str(x), trop_lente=True, pid=None)
        print(MSG_COSY_LENTE); sys.exit(3)
    except Exception as x:
        d = str(x)[-800:]
        msg = (MSG_MEMOIRE if MANQUE_MEMOIRE.search(d) or isinstance(x, MemoryError) else
               'Il n’y a plus assez de place sur le disque : libère environ 6 gigaoctets, puis relance l’installation.' if re.search(r'No space|espace|disk', d, re.I) else
               'Le téléchargement s’est interrompu : vérifie ta connexion à Internet, puis relance l’installation (elle reprend où elle en était).'
               if re.search(r'connect|timed? ?out|resolve|network|SSL|HTTP|interrompu', d, re.I) else
               'L’installation n’a pas abouti. Relance-la (elle reprend où elle en était) ; si ça recommence, envoie le rapport au support (Coulisses › Aide). Ta voix gratuite continue comme avant.')
        ecrire_cosy(etat='erreur', erreur=msg, detail=d, pid=None)
        print('La voix qui joue le texte ne s’installe pas :', d); sys.exit(3)


def _telecharger_cosy():
    code = ('import sys; from huggingface_hub import snapshot_download as s; '
            'sys.stdout.write("CHEMIN=" + s(%r, revision=%r, allow_patterns=%r))' % (COSY_MODELE, COSY_REVISION, COSY_FICHIERS))
    for k in range(3):
        r = subprocess.run([str(PY_COSY), '-c', code], capture_output=True, text=True, env={**os.environ, 'HF_HUB_DISABLE_TELEMETRY': '1'})
        m = re.search(r'CHEMIN=(.+)$', r.stdout or '')
        if not r.returncode and m: return m.group(1).strip()
        if k == 2: raise RuntimeError('téléchargement interrompu : ' + (r.stderr or '')[-400:])
        time.sleep(5)


def retirer_ancien_cerveau(chemin):
    """l'ancien llm.pt (environ 2 Go) part du disque une fois le nouveau essayé : le lien du modèle et le fichier qu'il désigne"""
    f = pathlib.Path(chemin) / 'llm.pt'
    if not (pathlib.Path(chemin) / 'llm.rl.pt').exists(): return False
    try:
        cible = f.resolve() if f.is_symlink() else None
        if f.exists() or f.is_symlink(): f.unlink()
        if cible and cible.exists() and cible != f: cible.unlink()
        return True
    except OSError:   # Windows : encore ouvert par une lecture ; il partira à la prochaine mise à jour
        return False


def mettre_a_jour_cosy(avant):
    """3.09 : une installation d'avant reçoit le nouveau cerveau sans s'arrêter de lire (son état reste « prête »)"""
    ecrire_cosy(mise_a_jour={'etat': 'en_cours', 'pid': os.getpid(), 'debut': time.strftime('%Y-%m-%dT%H:%M:%S')})
    try:
        libre = shutil.disk_usage(str(RACINE)).free / 2**30
        if libre < 3: raise RuntimeError(f'No space : {libre:.1f} Go libres, il en faut 3')
        chemin = _telecharger_cosy()
        v = essai_cosy(chemin)
        retirer_ancien_cerveau(chemin)
        ecrire_cosy(chemin=chemin, vitesse=v, poids='rl', mise_a_jour=None)
        print(f'Voix qui joue le texte mise à jour. Vitesse mesurée : {v} secondes de calcul par seconde de voix.')
    except Exception as x:
        ecrire_cosy(mise_a_jour={'etat': 'erreur', 'detail': str(x)[-600:], 'fin': time.strftime('%Y-%m-%dT%H:%M:%S')})
        print('La mise à jour de la voix qui joue le texte n’a pas abouti (l’ancienne continue de lire) :', str(x)[-400:]); sys.exit(3)


class CosyErreur(RuntimeError):
    pass


class CosyTropLente(CosyErreur):
    """3.10 : l'essai de l'installation a dépassé sa limite de temps : cet ordinateur est trop lent pour CosyVoice"""


class Cosy:
    """CosyVoice, lancé une fois dans son propre Python ; il reçoit les morceaux un par un (outils/voix_cosy.py --serveur)"""
    def __init__(self, chemin=None, limite=None):
        chemin = chemin or (lire_etat().get('cosy') or {}).get('chemin')
        if not PY_COSY.exists() or not chemin: raise CosyErreur('la voix qui joue le texte n’est pas installée')
        D.mkdir(exist_ok=True); j = D / 'voix-cosy.log'
        try:
            if j.exists() and j.stat().st_size > 2**20: j.unlink()
        except OSError: pass
        self.journal = open(j, 'a', encoding='utf-8')
        self.journal.write(f'\n——— {time.strftime("%Y-%m-%d %H:%M:%S")}\n'); self.journal.flush()
        self.p = subprocess.Popen([str(PY_COSY), str(RACINE / 'outils' / 'voix_cosy.py'), '--serveur', str(chemin)], stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE, stderr=self.journal, text=True, encoding='utf-8', bufsize=1,
                                  env={**os.environ, 'HF_HUB_OFFLINE': '1', 'PYTHONIOENCODING': 'utf-8', 'PYTHONWARNINGS': 'ignore'},
                                  start_new_session=bool(limite) and os.name != 'nt')
        # 3.10 : une limite de temps (l'essai de l'installation) : au-delà, le programme est coupé au lieu de tourner sans fin
        self.trop_long, self._minuterie = False, None
        if limite:
            import threading
            def couper():   # le programme et ses enfants (sous Windows, le python d'un environnement en lance un second)
                self.trop_long = True
                try:
                    if os.name == 'nt': subprocess.run(['taskkill', '/pid', str(self.p.pid), '/T', '/F'], capture_output=True, timeout=60)
                    else: os.killpg(self.p.pid, 9)
                except Exception: pass
                try: self.p.kill()
                except Exception: pass
            self._minuterie = threading.Timer(limite, couper); self._minuterie.daemon = True; self._minuterie.start()
        self._lire(); self.n = 0; self.calcul = 0.0

    def _lire(self):
        while True:
            l = self.p.stdout.readline()
            if not l and self.trop_long: raise CosyTropLente('la voix qui joue le texte a dépassé le temps permis')
            if not l: raise CosyErreur('la voix qui joue le texte s’est arrêtée (voir donnees/voix-cosy.log)')
            try: return json.loads(l)
            except Exception: continue

    def _demander(self, d):
        try: self.p.stdin.write(json.dumps(d, ensure_ascii=False) + '\n'); self.p.stdin.flush()
        except OSError: raise CosyErreur('la voix qui joue le texte s’est arrêtée (voir donnees/voix-cosy.log)')
        r = self._lire()
        if not r.get('ok'): raise CosyErreur(('mémoire : ' if r.get('memoire') else '') + (r.get('erreur') or 'morceau impossible'))
        return r

    def preparer(self, voix):
        """l'empreinte de chaque voix [(reference, texte)] : calculée une fois, gardée à côté de sa référence"""
        return self._demander({'preparer': [[str(r), t] for r, t in voix]}).get('prepares', 0)

    graine = None   # 3.21 : une graine de départ (« Rejouer la première phrase ») : chaque morceau lu en prend une autre
    vitesse = None   # 3.29 : la voix lue directement au débit visé (vitesse_de_lecture), sans accélération après coup

    def dire(self, texte, reference, texte_reference, ton=None):
        import tempfile
        self.n += 1; f = pathlib.Path(tempfile.gettempdir()) / f'clap-cosy-{os.getpid()}-{self.n}.wav'
        r = self._demander({'lire': texte, 'reference': str(reference), 'texte_reference': texte_reference, 'sortie': str(f), 'ton': ton,
                            **({'graine': self.graine + self.n} if self.graine is not None else {}),
                            **({'vitesse': self.vitesse} if self.vitesse and abs(self.vitesse - 1) > 0.01 else {})})
        self.calcul += r.get('calcul_s') or 0
        w, sr = lire_wav(f)
        try: f.unlink()
        except OSError: pass
        return w, sr

    def fermer(self):
        if self._minuterie: self._minuterie.cancel()
        try: self.p.stdin.close(); self.p.wait(timeout=30)
        except Exception:
            try: self.p.kill()
            except Exception: pass
        try: self.journal.close()
        except Exception: pass


# ——— 3.09 : la voix qui joue le texte sur une carte graphique de Modal (outils/voix_modal.py), pour ceux qui veulent aller plus vite ———
MODAL_VERSION_OUTIL = '1.7.0'   # l'outil de Modal, installé dans le Python de Clap quand le client relie son compte
FICHIER_MODAL = D / 'modal.json'   # ses deux codes (jamais montrés, jamais envoyés ailleurs qu'à Modal)


def version_modal():
    m = re.search(r"^VERSION = '([^']+)'", (RACINE / 'outils' / 'voix_modal.py').read_text(encoding='utf-8'), re.M)
    return m.group(1) if m else None


def ecrire_modal(**k):
    return ecrire_etat(modal={**(lire_etat().get('modal') or {}), **k})


MODAL_OFFERT = 30   # dollars de calcul offerts chaque mois par l'offre gratuite de Modal (Starter, page des prix lue le 9 décembre 2026)


def credit_modal():
    """ce que Modal a compté ce mois-ci sur le compte du client (« j'ai pas non plus le reste des quotas de modal sur clap ») :
    la même lecture que `modal billing summary`, gratuite ; rangé dans modal.credit pour la page. Ne lève jamais d'erreur."""
    if codes_modal() is None: return None
    try:
        _outil_modal()
        r = subprocess.run([sys.executable, '-m', 'modal', 'billing', 'summary', '--json'], capture_output=True, text=True, env=env_modal(), timeout=90)
        m = re.search(r'\{.*\}', r.stdout or '', re.S)
        if r.returncode or not m: raise RuntimeError((r.stderr or r.stdout or '')[-300:])
        x = json.loads(m.group(0)); utilise = round(float(x.get('metered_cost') or 0), 2); facture = round(float(x.get('billed_cost') or 0), 2)
        c = {'utilise': utilise, 'facture': facture, 'offert': MODAL_OFFERT, 'reste': round(max(0.0, MODAL_OFFERT - utilise), 2),
             'le': time.strftime('%Y-%m-%dT%H:%M:%S')}
        ecrire_modal(credit=c, credit_erreur=None); return c
    except Exception as e:
        try: ecrire_modal(credit_erreur=str(e)[-300:], credit_essai_le=time.strftime('%Y-%m-%dT%H:%M:%S'))
        except Exception: pass
        return None


def codes_modal():
    try: x = json.loads(FICHIER_MODAL.read_text(encoding='utf-8'))
    except Exception: return None
    return x if re.fullmatch(r'ak-[A-Za-z0-9]{8,80}', str(x.get('id', ''))) and re.fullmatch(r'as-[A-Za-z0-9]{8,80}', str(x.get('secret', ''))) else None


def env_modal():
    c = codes_modal() or {}
    return {**os.environ, 'MODAL_TOKEN_ID': c.get('id', ''), 'MODAL_TOKEN_SECRET': c.get('secret', ''), 'PYTHONIOENCODING': 'utf-8'}


def modal_relie():
    """le compte Modal du client est relié et le programme y est déposé (CLAP_SANS_MODAL=1 le met de côté)"""
    if os.environ.get('CLAP_SANS_MODAL') == '1': return False
    return (lire_etat().get('modal') or {}).get('etat') == 'reliee' and codes_modal() is not None


def _outil_modal():
    """l'outil de Modal, installé dans le Python de Clap la première fois"""
    try: import modal  # noqa: F401
    except ImportError:
        # comme pour les autres outils : l'installeur de Clap (le Python de Clap n'a pas « pip » chez les clients)
        uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if WIN else 'uv')
        base = [str(uv), 'pip', 'install', '--quiet', '--python', sys.executable] if uv.exists() else [sys.executable, '-m', 'pip', 'install', '--quiet']
        r = subprocess.run(base + [f'modal=={MODAL_VERSION_OUTIL}'], capture_output=True, text=True)
        if r.returncode: raise RuntimeError('installation de l’outil de Modal impossible : ' + (r.stderr or r.stdout)[-400:])
        import importlib; importlib.invalidate_caches()


def ranger_codes_modal(token_id, token_secret):
    FICHIER_MODAL.write_text(json.dumps({'id': token_id, 'secret': token_secret}), encoding='utf-8')
    try: os.chmod(FICHIER_MODAL, 0o600)
    except OSError: pass


def connexion_modal(attente_s=900):
    """« Relier Modal » sans rien copier (3.09, « tu peux pas le faire directement sur clap ? ») : Modal s'ouvre dans le
    navigateur, le client s'y connecte (ou crée son compte gratuit) et accepte ; les deux codes arrivent ici tout seuls, par la
    même porte que `modal token new`, et sont rangés dans donnees/modal.json"""
    _outil_modal()
    import webbrowser
    from modal.client import Client
    from modal.config import config
    from modal.token_flow import TokenFlow
    r = None
    with Client.anonymous(config.get('server_url')) as c:
        tf = TokenFlow(c)
        with tf.start('clap', None) as (_, lien, code):
            ecrire_modal(etape='connexion', lien=lien, code=code or None)
            try: webbrowser.open(lien)
            except Exception: pass
            fin = time.time() + attente_s
            while r is None and time.time() < fin: r = tf.finish(timeout=40)
    ecrire_modal(lien=None, code=None)
    if r is None or not getattr(r, 'token_id', None): raise RuntimeError('pas de réponse dans le navigateur')
    ranger_codes_modal(r.token_id, r.token_secret)


def _deposer_modal():
    """installe l'outil de Modal si besoin, puis dépose le programme de lecture sur le compte Modal du client"""
    _outil_modal()
    r = subprocess.run([sys.executable, '-m', 'modal', 'deploy', str(RACINE / 'outils' / 'voix_modal.py')], capture_output=True, text=True,
                       env=env_modal(), timeout=3600)
    if r.returncode: raise RuntimeError('dépôt chez Modal impossible : ' + (r.stderr or r.stdout)[-800:])
    ecrire_modal(version=version_modal())


def message_modal(d):
    if 'outil de Modal impossible' in d:
        return 'Je n’ai pas pu installer l’outil de Modal sur ton ordinateur : vérifie ta connexion à Internet, puis clique sur « Réessayer ».'
    if 'pas de réponse dans le navigateur' in d:
        return 'Je n’ai pas reçu ton accord dans Modal : clique de nouveau sur « Relier Modal », puis accepte dans la page de Modal qui s’ouvre.'
    if re.search(r'token|unauthori[sz]ed|401|403|credentials|authenticat', d, re.I):
        return 'Modal n’accepte pas ces deux codes : recopie-les depuis ton compte Modal (Settings › API Tokens), puis relie de nouveau.'
    if re.search(r'payment|billing|card|credit|limit|quota', d, re.I):
        return ('Modal refuse de lancer la machine : ton crédit du mois est peut-être épuisé, ou Modal demande d’ajouter un moyen de paiement '
                'pour les cartes graphiques (Settings › Usage & billing). Ta voix gratuite continue sur ton ordinateur en attendant.')
    if re.search(r'connect|timed? ?out|resolve|network|SSL', d, re.I):
        return 'Je n’arrive pas à joindre Modal : vérifie ta connexion à Internet, puis relie de nouveau.'
    if 'dépôt chez Modal impossible' in d:
        return 'Modal n’a pas accepté le programme qui lit tes voix. Clique sur « Réessayer » ; si ça recommence, montre-moi ce que Modal a répondu (juste en dessous).'
    return 'La liaison avec Modal n’a pas abouti. Clique sur « Réessayer » ; si ça recommence, montre-moi ce que Modal a répondu (juste en dessous).'


def relier_modal():
    """le bouton « Relier Modal » : l'accès au compte du client (par son navigateur, sauf s'il a collé ses codes), le dépôt du
    programme, puis une phrase d'essai lue chez Modal et réécoutée ici"""
    ecrire_modal(etat='en_cours', pid=os.getpid(), etape='outil', erreur=None, detail=None, lien=None, code=None, debut=time.strftime('%Y-%m-%dT%H:%M:%S'))
    try:
        if codes_modal() is None: connexion_modal()
        ecrire_modal(etape='depot')
        _deposer_modal()
        ecrire_modal(etape='essai')
        C = CATALOGUE / 'q-conteur'; phrase = (C / 'reference.txt').read_text(encoding='utf-8').strip()
        S = CosyModal(deja=True); S.preparer([(C / 'reference.flac', phrase)])
        t = time.time(); w, sr = S.dire('Et voici la même voix, sur une autre phrase, lue chez Modal.', C / 'reference.flac', phrase)
        ecrire_modal(etat='reliee', pid=None, etape=None, essai_s=round(time.time() - t, 1), vitesse=round(S.calcul / max(0.5, len(w) / sr), 2),
                     fin=time.strftime('%Y-%m-%dT%H:%M:%S'))
        credit_modal()
        print('Modal est relié.')
    except Exception as x:
        d = str(x)[-800:]
        ecrire_modal(etat='erreur', erreur=message_modal(d), detail=d, pid=None, etape=None, lien=None, code=None); print('Modal n’est pas relié :', d); sys.exit(3)


def delier_modal():
    try: FICHIER_MODAL.unlink()
    except OSError: pass
    ecrire_etat(modal=None)


class CosyModal:
    """la même chose que Cosy, mais chaque morceau est lu sur une carte graphique de Modal (outils/voix_modal.py)"""
    def __init__(self, deja=False):
        if not deja and not modal_relie(): raise CosyErreur('Modal n’est pas relié')
        try:
            if not deja and (lire_etat().get('modal') or {}).get('version') != version_modal(): _deposer_modal()   # une mise à jour de Clap
            os.environ.update({k: v for k, v in env_modal().items() if k.startswith('MODAL_TOKEN')})
            import modal
            self.L = modal.Cls.from_name('clap-voix', 'Lecteur')()
        except CosyErreur: raise
        except Exception as e: raise CosyErreur('Modal : ' + str(e)[-300:])
        self.refs, self.calcul, self.n = {}, 0.0, 0

    def preparer(self, voix):
        for r, t in voix: self.refs[str(r)] = pathlib.Path(r).read_bytes()
        return len(voix)

    def dire(self, texte, reference, texte_reference, ton=None):
        import tempfile
        ref = self.refs.get(str(reference)) or pathlib.Path(reference).read_bytes()
        try: x = self.L.lire.remote(ref, texte_reference, texte, ton)
        except Exception as e: raise CosyErreur('Modal : ' + message_modal(str(e)) + ' (' + str(e)[-200:] + ')')
        self.n += 1; self.calcul += x.get('calcul_s') or 0
        f = pathlib.Path(tempfile.gettempdir()) / f'clap-modal-{os.getpid()}-{self.n}.wav'; f.write_bytes(x['wav'])
        w, sr = lire_wav(f)
        try: f.unlink()
        except OSError: pass
        return w, sr

    def fermer(self):
        pass


def lecteur_pour(code, modal=False):
    """qui lit dans cette langue : Modal seulement quand le client l'a choisi pour cette vidéo (3.09, « le client doit aussi
    choisir si sa vidéo est faite avec modul ou non »), sinon CosyVoice sur l'ordinateur, ou Qwen"""
    if modal and code in COSY_LANGUES and modal_relie(): return 'modal'
    return 'cosy' if lit_avec_cosy(code) else 'qwen'


def modal_choisi(dossier):
    """le client a choisi Modal pour cette vidéo (`voix_modal` de la vidéo, écrit par Clap à son clic ou par Pilote)"""
    try: e = json.loads((pathlib.Path(dossier).parent.parent / 'etat.json').read_text(encoding='utf-8'))
    except Exception: return False
    return (e.get('videos') or {}).get(pathlib.Path(dossier).name, {}).get('voix_modal') is True


# 3.10 « ça bouge pas de 93 % » (le propriétaire, chez une cliente, 9 décembre 2026) : l'essai qui finit l'installation n'avait
# pas de limite de temps ; sur un ordinateur trop lent il tournait sans fin, et bloquait la mise à jour. Une phrase de quelques
# secondes ne prend que quelques minutes, même sur un petit processeur : au-delà de 20 minutes (le temps d'attendre son tour
# n'est pas compté), CosyVoice ne pourrait de toute façon pas lire une vidéo, et Qwen continue de lire comme avant.
ESSAI_COSY_MAX = 20 * 60
MSG_COSY_LENTE = ('La voix qui joue le texte est trop lente sur cet ordinateur : son essai a dépassé 20 minutes pour une seule phrase. '
                  'Ta voix gratuite continue comme avant, sans les tons. En reliant Modal (Coulisses › La voix), tes voix peuvent jouer le ton.')


def essai_cosy(chemin):
    """lit une phrase avec une voix prête de Clap (le conteur) et mesure le temps de calcul par seconde de voix (20 minutes au
    plus, chargement compris)"""
    E = D / 'voix-libre-essai'; E.mkdir(parents=True, exist_ok=True)
    systeme.tour('voix', 'essai de la voix qui joue le texte')   # jamais en même temps qu'une voix de vidéo : la mémoire ne suffirait pas
    C = CATALOGUE / 'q-conteur'; ref = E / 'reference-cosy.flac'
    shutil.copyfile(C / 'reference.flac', ref)
    phrase = (C / 'reference.txt').read_text(encoding='utf-8').strip()
    S = Cosy(chemin, limite=ESSAI_COSY_MAX)
    try:
        S.preparer([(ref, phrase)])
        w, sr = S.dire('Et voici la même voix, sur une autre phrase, pour vérifier que tout marche.', ref, phrase)
    finally: S.fermer()
    return round(S.calcul / max(0.5, len(w) / sr), 1)


def essai():
    """lit une phrase avec une voix prête de Clap et mesure le temps de calcul par seconde de voix (une seule voix à calculer :
    depuis 2.88, l'installation ne crée plus de voix d'essai d'abord, elle semblait bloquée sur un ordinateur lent)"""
    E = D / 'voix-libre-essai'; E.mkdir(parents=True, exist_ok=True)
    C = CATALOGUE / 'q-conteur'
    w, sr = lire_wav(C / 'reference.flac'); ecrire_wav(E / 'reference.wav', w, sr)
    phrase = (C / 'reference.txt').read_text(encoding='utf-8').strip()
    t = time.time()
    w2, sr2 = generer_copie(['Et voici la même voix, sur une autre phrase, pour vérifier que tout marche.'], E / 'reference.wav', phrase, 'fr')[0]
    return round((time.time() - t) / max(0.5, len(w2) / sr2), 1)


# ——— les modèles ———
_charges = {}
_INSTALLATION = False   # 3.29 : vrai pendant installer() (une erreur de la carte y fait passer au processeur)
MANQUE_MEMOIRE = re.compile(r'not enough memory|DefaultCPUAllocator|out of memory|MemoryError|Unable to allocate|bad_alloc', re.I)
MSG_MEMOIRE = ('Ton ordinateur n’a plus assez de mémoire libre pour la voix gratuite. Ferme les autres programmes ouverts '
               '(navigateur, jeux, montage…), puis réessaie.')


def _chemin(nom):
    from huggingface_hub import snapshot_download
    try: return snapshot_download(nom, local_files_only=True)
    except Exception: pass
    if nom == MODELES['design']:
        print('Je télécharge le créateur de voix (une seule fois, environ 4,3 Go, gratuit)…', flush=True); avancer('telechargement')
    return snapshot_download(nom)


def modele_de(quoi):
    """le modèle de cet ordinateur pour « design » (créer une voix) ou « copie » (lire avec une voix déjà faite)"""
    return (lire_etat().get('modeles') or materiel()['modeles'])[quoi]


def charger(quoi):
    """'design' (créer une voix d'après sa description) ou 'copie' (lire un texte avec une voix déjà créée) ; jamais les deux en
    mémoire en même temps"""
    if quoi in _charges: return _charges[quoi]
    for autre in [k for k in _charges if k != quoi]: liberer(autre)
    import warnings; warnings.filterwarnings('ignore')
    os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1'); os.environ.setdefault('TRANSFORMERS_VERBOSITY', 'error')
    import io, contextlib
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        import torch
        from qwen_tts import Qwen3TTSModel
    E = lire_etat(); nom = modele_de(quoi)
    if E.get('appareil') == 'carte' and torch.cuda.is_available():
        dm, dt = 'cuda:0', torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
    else:
        torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
        # sur le processeur : précision complète pour lire les vidéos. La création de voix (rare) en demi-précision seulement si
        # le processeur la calcule lui-même (récent) ou si la mémoire manque : sur un processeur plus ancien, la demi-précision
        # est imitée et devient très lente (essai du 1er décembre 2026 : bloquée sur un processeur de 2015)
        rapide = False
        try: rapide = bool(torch.cpu._is_avx512_bf16_supported() or torch.cpu._is_amx_tile_supported())
        except Exception: pass
        demi = quoi != 'copie' and (rapide or (E.get('ram_go') or materiel().get('ram_go') or 0) < 11)
        dm, dt = 'cpu', torch.bfloat16 if demi else torch.float32
    chemin = _chemin(nom)
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            m = Qwen3TTSModel.from_pretrained(chemin, device_map=dm, dtype=dt)
    except Exception as e:
        # pendant l'installation, la mémoire de la carte graphique pleine fait passer la voix sur le processeur (installer())
        if MANQUE_MEMOIRE.search(f'{type(e).__name__} {e}') and not (_INSTALLATION and dm != 'cpu'): print(MSG_MEMOIRE, flush=True); sys.exit(11)
        raise
    _charges[quoi] = m
    return m


def liberer(quoi):
    m = _charges.pop(quoi, None)
    if m is not None:
        del m; import gc; gc.collect()


def jetons_max(texte):
    """la longueur de voix permise pour ce texte (le modèle produit 12 « images » de son par seconde). Sans limite, il en permet
    2048, soit environ 170 s de voix : un morceau qui ne s'arrête pas tout seul tournait près de 3 heures sur un processeur lent
    (« morceau 2 sur 13 » figé chez un client, 6 décembre 2026). Ici : le texte lu à 6 signes par seconde, la vitesse la plus lente
    que la réécoute accepte (bon_morceau), plus 3 s de marge ; jamais moins de 10 s."""
    lent = len(re.findall(r'[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]', texte))   # chinois, japonais, coréen : ~4 signes par seconde
    chiffres = len(re.findall(r'\d', texte))   # un chiffre se dit bien plus long qu'il ne s'écrit (« 1 234 567 € ») : 5 signes de plus
    return max(120, int(12 * ((len(texte) + 1.5 * lent + 5 * chiffres) / 6 + 3)))


def generer_design(texte, description, code='fr'):
    """une voix nouvelle, d'après sa description"""
    m = charger('design')
    w, sr = m.generate_voice_design(text=texte, language=LANGUES.get(code, 'French'), instruct=description, max_new_tokens=jetons_max(texte))
    return w[0], sr


_prompts = {}


def generer_copie(textes, reference, texte_reference, code='fr'):
    """lit chaque texte avec la voix de référence (son enregistrement et son texte) ; rend [(audio, frequence), …]"""
    m = charger('copie')
    cle = (str(reference), texte_reference)
    if cle not in _prompts:   # la voix est préparée une fois par vidéo, pas à chaque morceau
        _prompts[cle] = m.create_voice_clone_prompt(ref_audio=str(reference_prete(reference)), ref_text=texte_reference)
    out = []
    for t in textes:
        w, sr = m.generate_voice_clone(text=t, language=LANGUES.get(code, 'French'), voice_clone_prompt=_prompts[cle],
                                       **{**LECTURE, 'max_new_tokens': jetons_max(t)})
        out.append((w[0], sr))
    return out


def ecrire_wav(f, wav, sr):
    import soundfile as sf
    pathlib.Path(f).parent.mkdir(parents=True, exist_ok=True); sf.write(str(f), wav, sr)


def lire_wav(f):
    import soundfile as sf, numpy as np
    w, sr = sf.read(str(f), dtype='float32', always_2d=False)
    if getattr(w, 'ndim', 1) > 1: w = w.mean(axis=1)
    return np.asarray(w, dtype='float32'), sr


def rogner(w, sr, seuil=0.012, marge=0.06, blanc_maxi=0.8, blanc_garde=0.5):
    """retire le silence au début et à la fin, et raccourcit à 0,5 s un blanc de plus de 0,8 s au milieu. Un bruit de moins de
    60 ms (le petit claquement que CosyVoice laisse au début d'une phrase jouée) ne compte pas comme de la voix : il laissait
    jusqu'à 4 s de vide avant la phrase."""
    import numpy as np
    if not len(w): return w
    pas = max(1, int(sr * 0.02)); n = len(w) // pas
    if n < 2: return w
    e = np.sqrt(np.mean(np.square(w[:n * pas].reshape(n, pas)), axis=1))
    fort = e > seuil
    voix = fort.copy(); k = 0
    while k < n:   # garde seulement les passages d'au moins 3 tranches (60 ms) au-dessus du seuil
        if not fort[k]: k += 1; continue
        j = k
        while j < n and fort[j]: j += 1
        if j - k < 3: voix[k:j] = False
        k = j
    i = np.where(voix)[0]
    if not len(i): return w
    a = max(0, i[0] * pas - int(sr * marge)); b = min(len(w), (i[-1] + 1) * pas + int(sr * marge))
    morceaux, debut, k = [], a, i[0]
    while k <= i[-1]:
        if voix[k]: k += 1; continue
        j = k
        while j <= i[-1] and not voix[j]: j += 1
        if (j - k) * 0.02 > blanc_maxi:   # un blanc trop long : on en garde 0,5 s, la moitié de chaque côté
            g = int(blanc_garde * sr / 2)
            morceaux.append(w[debut:k * pas + g]); debut = j * pas - g
        k = j
    morceaux.append(w[debut:b])
    return np.concatenate(morceaux) if len(morceaux) > 1 else w[a:b]


def vers_mp3(wav, mp3, debit='192k'):
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(wav), '-b:a', debit, str(mp3)], check=True, timeout=300)


# ——— la réécoute : la transcription (déjà installée avec Clap) dit si tous les mots sont là ———
_whisper = None


def mots(t):
    t = re.sub(r'\[[^\]]*\]', ' ', str(t or ''))   # les indications ([laughter]…) ne sont pas des mots dits
    t = unicodedata.normalize('NFKD', t.lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    return re.findall(r'[a-z0-9]+', t)


_langue_entendue = None   # 3.09 : la probabilité que la dernière voix réécoutée parle bien sa langue (l'accent), ou None


def entendu(w, sr, code_langue):
    global _whisper, _langue_entendue
    import numpy as np
    _langue_entendue = None
    if _whisper is False: return None
    try:
        if _whisper is None:
            from faster_whisper import WhisperModel
            try: _whisper = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
            except Exception: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
        x = w if sr == 16000 else __import__('librosa').resample(np.asarray(w, dtype='float32'), orig_sr=sr, target_sr=16000)
        s, _ = _whisper.transcribe(np.asarray(x, dtype='float32'), language=code_langue, beam_size=1)
        texte = ' '.join(y.text for y in s)
        try:   # l'accent : une voix qui glisse vers l'anglais (un ton trop forcé) sonne moins française à l'oreille de la transcription
            p = dict(_whisper.detect_language(np.asarray(x, dtype='float32'))[-1])
            _langue_entendue = float(p[code_langue]) if code_langue in p else None
        except Exception: pass
        return texte
    except Exception:
        _whisper = False; return None


# les nombres : la transcription écrit « 300 » quand le texte dit « trois cents » (et l'inverse) ; on ne les compare pas
NOMBRES = set('zero un une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt vingts trente '
              'quarante cinquante soixante cent cents mille million millions milliard milliards et premier premiere er e eme'.split())


def sans_nombres(L):
    return [m for m in L if not m.isdigit() and m not in NOMBRES]


def ressemblance(texte, transcrit):
    if transcrit is None: return 1.0
    return difflib.SequenceMatcher(None, sans_nombres(mots(texte)), sans_nombres(mots(transcrit))).ratio()


# ——— le genre de la voix : une voix décrite « d'homme » doit sonner grave, une voix « de femme » plus aiguë ———
def genre_de(description):
    d = ' ' + mots_simples(description) + ' '
    h = any(m in d for m in (' homme ', ' masculin', ' garcon ', ' grand pere ', ' papy ', ' monsieur ', ' male '))
    f = any(m in d for m in (' femme ', ' feminin', ' fille ', ' grand mere ', ' mamie ', ' madame ', ' female '))
    return 'homme' if h and not f else 'femme' if f and not h else None


def mots_simples(t):
    return ' '.join(mots(t))


def hauteur(w, sr):
    """la hauteur médiane de la voix, en hertz (environ 85 à 160 pour un homme, 165 à 280 pour une femme), ou None"""
    try:
        import librosa, numpy as np
        y = w if sr == 16000 else librosa.resample(np.asarray(w, dtype='float32'), orig_sr=sr, target_sr=16000)
        f0, _, _ = librosa.pyin(np.asarray(y, dtype='float32'), fmin=60, fmax=400, sr=16000, frame_length=1024)
        m = float(np.nanmedian(f0)); return None if m != m else m
    except Exception: return None


GENRE = RACINE / 'voix-gratuites' / 'genre'   # reconnaître une voix d'homme ou de femme (empreinte de voix + 50 voix connues)
_empreinte = None


def _fbank(y):
    """les 80 bandes de fréquences que le modèle d'empreinte attend (16 kHz, trames de 25 ms tous les 10 ms)"""
    import numpy as np
    y = np.asarray(y, dtype='float64') * 32768
    fl, fs, nfft = 400, 160, 512
    n = 1 + (len(y) - fl) // fs
    if n < 20: return None
    fr = y[np.arange(fl)[None, :] + fs * np.arange(n)[:, None]]
    fr = fr - fr.mean(axis=1, keepdims=True)
    fr = np.concatenate([fr[:, :1], fr[:, 1:] - 0.97 * fr[:, :-1]], axis=1) * np.hamming(fl)
    p = np.abs(np.fft.rfft(fr, nfft)) ** 2
    mel = lambda f: 1127 * np.log(1 + f / 700)
    c = np.linspace(mel(20), mel(8000), 82); fm = mel(np.arange(nfft // 2 + 1) * 16000 / nfft)
    W = np.stack([np.maximum(0, np.minimum((fm - c[m]) / (c[m + 1] - c[m]), (c[m + 2] - fm) / (c[m + 2] - c[m + 1]))) for m in range(80)])
    e = np.log(np.maximum(p @ W.T, 1e-10))
    return (e - e.mean(axis=0)).astype('float32')


def empreinte(w, sr):
    """l'empreinte de la voix entendue (un vecteur de longueur 1 : deux passages de la même voix ont un produit proche de 1),
    ou None si l'outil manque ou si le passage est trop court"""
    global _empreinte
    try:
        import numpy as np, onnxruntime as ort
        if _empreinte is None:
            _empreinte = ort.InferenceSession(str(GENRE / 'resnet34.onnx'), providers=['CPUExecutionProvider'])
        y = np.asarray(w, dtype='float32')
        if sr != 16000:
            import librosa; y = librosa.resample(y, orig_sr=sr, target_sr=16000)
        f = _fbank(y)
        if f is None: return None
        e = _empreinte.run(None, {_empreinte.get_inputs()[0].name: f[None]})[0][0]
        return e / np.linalg.norm(e)
    except Exception:
        return None


def ecart_genre(w, sr):
    """> 0 : la voix sonne comme une femme, < 0 : comme un homme (écart d'empreinte avec les voix connues de Clap) ; None si
    l'outil manque. Sur les 50 voix du catalogue de 3.09 : 50 bonnes réponses, écart d'au moins 0,34 (essai du 9 décembre 2026)."""
    e = empreinte(w, sr)
    if e is None: return None
    try:
        import numpy as np
        C = json.loads((GENRE / 'centres.json').read_text(encoding='utf-8'))
        return float(e @ np.array(C['femme']) - e @ np.array(C['homme']))
    except Exception:
        return None


# ——— 3.29 : chaque morceau comparé à SA voix, pas seulement à « un homme » ou « une femme » ———
# Essai du 49.3 (14 décembre 2026, « la voix passe d'homme à femme, et on l'entend comme à travers une radio ») : deux morceaux
# lus par l'enquêteur étaient montés à 1,9 et 2 fois sa hauteur, avec une voix plus fine ; le contrôle du genre les laissait
# passer (encore du côté « homme », de peu). Comparés à la référence de la voix elle-même, ils sautent aux yeux : ressemblance
# 0,36 et 0,50, contre 0,62 à 0,87 pour ses autres phrases. Mesuré sur 251 phrases de 28 vidéos : les phrases justes lues par
# CosyVoice ressemblent à leur référence à 0,65 ou plus, et ne s'écartent jamais de plus de 1,4 fois de sa hauteur.
MEME_VOIX_MINI = 0.55     # en dessous, sur tout le morceau : ce n'est plus la même voix, il est refait
MEME_VOIX_PASSAGE = 0.40  # en dessous, sur un passage de 2,5 s : la voix a changé en route
MEME_VOIX_DOUTE = 0.68    # en dessous : une autre prise est faite, et la plus ressemblante est gardée
HAUTEUR_MAXI, HAUTEUR_MINI = 1.6, 0.65   # la hauteur d'un passage de 2,5 s par rapport à celle de la référence


def hauteurs(w, sr):
    """la hauteur de chaque instant (hertz, nan quand la voix ne chante pas), avec la durée d'un pas, ou (None, None)"""
    try:
        import librosa, numpy as np
        y = np.asarray(w, dtype='float32') if sr == 16000 else librosa.resample(np.asarray(w, dtype='float32'), orig_sr=sr, target_sr=16000)
        f0, _, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000, frame_length=1024, hop_length=256)
        return f0, 256 / 16000
    except Exception:
        return None, None


def profil_voix(reference):
    """ce qui reconnaît une voix : l'empreinte et la hauteur médiane de sa référence (une fois par voix et par vidéo) ; None si
    on ne peut pas la lire"""
    try:
        import numpy as np, soundfile
        w, sr = soundfile.read(str(reference), dtype='float32')
        if getattr(w, 'ndim', 1) > 1: w = w.mean(axis=1)
        e = empreinte(w, sr)
        f0, _ = hauteurs(w, sr); h = float(np.nanmedian(f0)) if f0 is not None and np.any(f0 == f0) else None
        return {'empreinte': e, 'hauteur': h} if e is not None or h else None
    except Exception:
        return None


def ecart_voix(profil, w, sr):
    """à quel point un morceau est encore la voix de `profil` : (ressemblance sur tout le morceau, plus faible ressemblance d'un
    passage de 2,5 s, hauteur du passage le plus éloigné rapportée à celle de la référence). Une mesure impossible vaut None."""
    import numpy as np
    w = np.asarray(w, dtype='float32'); n = len(w); fen, pas = int(2.5 * sr), int(1.25 * sr)
    tout = passage = rapport = None
    e = (profil or {}).get('empreinte')
    if e is not None:
        x = empreinte(w, sr); tout = float(x @ e) if x is not None else None
        if n >= 2 * fen:
            S = [empreinte(w[i:i + fen], sr) for i in range(0, n - fen + 1, pas)]
            S = [float(s @ e) for s in S if s is not None]
            passage = min(S) if S else None
    h = (profil or {}).get('hauteur')
    if h:
        f0, dt = hauteurs(w, sr)
        if f0 is not None:
            k, p = max(1, int(2.5 / dt)), max(1, int(1.25 / dt)); R = []
            for i in range(0, max(1, len(f0) - k + 1), p):
                z = f0[i:i + k]; z = z[z == z]
                if len(z) >= 0.25 * k: R.append(float(np.median(z)) / h)
            if R: rapport = max(R, key=lambda r: max(r, 1 / r))
    return tout, passage, rapport


def note_voix(profil, w, sr):
    """le plafond de la note d'un morceau selon sa voix : 0,3 quand ce n'est plus la même voix (ressemblance, ou une hauteur
    qui a sauté en route), 0,8 quand elle en doute (une autre prise est faite), 1 sinon. Rend (plafond, ressemblance)."""
    tout, passage, rapport = ecart_voix(profil, w, sr)
    if (tout is not None and tout < MEME_VOIX_MINI) or (passage is not None and passage < MEME_VOIX_PASSAGE) \
            or (rapport is not None and not HAUTEUR_MINI <= rapport <= HAUTEUR_MAXI):
        return 0.3, tout
    if tout is not None and tout < MEME_VOIX_DOUTE: return 0.8, tout
    return 1.0, tout


def bon_genre(genre, w, sr):
    """une voix demandée « de femme » doit être reconnue comme une voix de femme, et l'inverse, avec une marge (une voix
    ambiguë est refaite). Sans l'outil d'empreinte, seulement les erreurs flagrantes de hauteur (la hauteur seule ne suffit
    pas : un commentateur qui crie monte plus haut qu'une femme à la voix grave)."""
    if not genre: return True
    x = ecart_genre(w, sr)
    if x is not None: return x >= 0.08 if genre == 'femme' else x <= -0.08
    h = hauteur(w, sr)
    if h is None: return True
    return h < 300 if genre == 'homme' else h > 150


def consigne(description, genre):
    """la description donnée au modèle qui crée la voix, avec le genre dit en premier, sans ambiguïté (« grave » seul fait
    parfois une voix d'homme)"""
    if genre == 'femme': return 'Voix de femme (female voice, a woman speaking). ' + description
    if genre == 'homme': return 'Voix d’homme (male voice, a man speaking). ' + description
    return description


# un rire entendu (« ha ha », « hihi », « oh ») : seulement des voyelles et au moins un h
RIRE = re.compile(r'^(?=[aeiouh]*h)[aeiouh]{2,}$')


def _doubles(L):
    return sum(1 for i in range(1, len(L)) if L[i] == L[i - 1])


def note_morceau(texte, transcrit, duree=None, langue=None):
    """3.09 : la réécoute stricte d'un morceau, sur 1 : tous les mots là ; un mot dit deux fois de suite (bégaiement) coûte ; un
    morceau bien trop long pour son texte (bruits, blancs ajoutés) coûte ; une phrase assez longue doit sonner dans sa langue
    (l'accent : `langue` = sa probabilité à l'oreille de la transcription) ; le rire demandé ([laughter]) n'est pas une faute,
    mais il doit s'entendre. Essais du 9 décembre 2026 : sans ces règles, un rire comptait comme des mots en trop et la meilleure
    prise gardée était celle sans rire, et un ton crié qui finissait avec un accent anglais passait."""
    if transcrit is None: return 1.0
    rit = '[laughter]' in str(texte)
    a0, b0 = sans_nombres(mots(texte)), sans_nombres(mots(transcrit))
    a, b = ([m for m in L if not (rit and RIRE.match(m))] for L in (a0, b0))
    n = difflib.SequenceMatcher(None, a, b).ratio()
    beg = _doubles(b) - _doubles(a)
    if beg > 0: n -= 0.15 * beg
    # 3.18 (démo des monarques, « vers le nord » lu sans « nord ») : un mot qui compte, sans rien en face à l'écoute, fait
    # refaire le morceau (avant, un mot sur onze manquant laissait encore 95 % de ressemblance, et le morceau passait)
    try:
        import mots_dits
        n -= 0.15 * len(mots_dits.absents(a, b))
    except Exception: pass
    if duree:
        attendu = len(nettoyer(texte)) / 15 + 1.2 * str(texte).count('[laughter]')
        if duree > 1.4 * attendu + 1: n -= 0.2
    if langue is not None and len(a) >= 5 and langue < 0.95: n -= 2 * (0.95 - langue)
    if rit and len(b0) - len(b) <= len(a0) - len(a): n -= 0.15   # aucun rire de plus que ceux écrits (« Ha ! ») : il ne s'entend pas
    return max(0.0, n)


def genre_de_voix(fiche, reference=None):
    """le genre d'une voix gratuite pour la réécoute de ses morceaux : celui de sa fiche, sinon celui qu'on entend dans sa
    référence (sa propre voix, une voix d'avant) ; None si on ne sait pas (rien n'est alors refusé pour le genre)"""
    g = (fiche or {}).get('genre')
    if g in ('homme', 'femme'): return g
    try:
        import soundfile
        w, sr = soundfile.read(str(reference), dtype='float32')
        if getattr(w, 'ndim', 1) > 1: w = w.mean(axis=1)
        x = ecart_genre(w, sr)
        return None if x is None or abs(x) < 0.15 else 'femme' if x > 0 else 'homme'
    except Exception:
        return None


def bon_morceau(fabriquer, texte, code_langue, essais=3, seuil=0.88, genre=None, profil=None):
    """fabrique un morceau, le réécoute, le refait (jusqu'à 3 fois en tout) s'il manque des mots, s'il bégaie, si l'accent glisse,
    si sa durée est anormale ou (3.29, avec `profil`) s'il ne sonne plus comme la voix elle-même ; garde le meilleur (à note
    égale, le plus ressemblant). Rend (audio, frequence, note sur 1, numéro de l'essai gardé)."""
    meilleur, k = None, -1
    while k + 1 < essais:
        k += 1
        w, sr = fabriquer()
        w = rogner(w, sr); d = len(w) / sr
        vitesse = len(nettoyer(texte)) / max(d, 0.1)
        t = entendu(w, sr, code_langue)
        note = note_morceau(texte, t, d, _langue_entendue)
        if not 6 <= vitesse <= 32: note = min(note, 0.5)   # trop lent (blancs, bégaiements) ou trop rapide (mots avalés)
        # une voix d'homme qui sonne comme une femme, ou l'inverse (pas sur un morceau trop court pour en juger)
        if genre and d >= 1.5 and not bon_genre(genre, w, sr): note = min(note, 0.3)
        proche = None
        if profil and d >= 1.5:
            plafond, proche = note_voix(profil, w, sr); note = min(note, plafond)
        if meilleur is None or (note, proche or 0) > (meilleur[2], meilleur[4] or 0): meilleur = (w, sr, note, k + 1, proche)
        if note >= seuil: break
        # encore une autre voix après les essais prévus : deux essais de plus (sans ton), plutôt qu'une voix qui change en route
        if k == essais - 1 and (genre or profil) and meilleur[2] <= 0.3 and essais < 5: essais = 5
    return meilleur[:4]


# ——— les textes ———
RIRES = r'\blaugh|\bchuckl|\bgiggl|\bris?\b|\brire'   # [laughs], [chuckles], [rit]… : CosyVoice sait rire ([laughter])


def nettoyer(t, rire=False):
    """le texte joué sans ses indications de jeu entre crochets (elles servent à ElevenLabs), et sans parenthèses : la voix
    prendrait des parenthèses au début d'un morceau pour une consigne de voix et ne les dirait pas (elles deviennent une pause).
    3.09 : avec `rire`, une indication de rire devient [laughter], que la voix qui joue le texte sait faire"""
    t = re.sub(r'\[([^\]]*)\]', lambda m: ' [laughter] ' if rire and re.search(RIRES, m.group(1).lower()) else ' ', str(t or ''))
    t = re.sub(r'\s*[()]\s*', ', ', t)
    t = re.sub(r'^[ ,]+|[ ,]+$', '', t, flags=re.M)
    t = re.sub(r',\s*([,.!?…;:])', r'\1', t)
    t = re.sub(r'[ \t]+', ' ', t)
    return re.sub(r' *\n *', '\n', t).strip()


def morceaux(t, maxi=220):
    """découpe en morceaux de quelques phrases (les longs passages se lisent moins bien d'une traite) ;
    rend [(texte, pause_apres_en_secondes)]"""
    sortie = []
    paragraphes = [p.strip() for p in re.split(r'\n\s*\n|\n', t) if p.strip()]
    for ip, p in enumerate(paragraphes):
        phrases = [x.strip() for x in re.split(r'(?<=[.!?…»])\s+', p) if x.strip()]
        cour = ''
        for ph in phrases:
            if cour and len(cour) + 1 + len(ph) > maxi:
                sortie.append([cour, 0.25]); cour = ph
            else: cour = (cour + ' ' + ph).strip()
        if cour: sortie.append([cour, 0.25])
        if sortie: sortie[-1][1] = 0.45 if ip < len(paragraphes) - 1 else 0.0
    return [tuple(x) for x in sortie]


# ——— les tons (2.95) : les indications de jeu entre crochets que la voix qui joue le texte sait rendre ———
# les mots anglais d'ElevenLabs (et quelques mots français) ; les autres indications ([deadpan], [pause], [laughs]…) sont ignorées
TONS = [('colere', r'\bangr|\bfurious|\brage|\bcol[eè]re'),
        ('fort', r'\bshout|\byell|\bscream|\bloud|\bcri[eé]|\bfort\b'),
        ('doux', r'\bwhisper|\bmurmur|\bsoft|\bquiet|\bhush|\bchuchot|\bdoucement'),
        ('triste', r'\bsad|\bsorrow|\bmelanchol|\bgrief|\btriste'),
        ('joyeux', r'\bhappy|\bexcit|\bcheer|\bjoy|\benthusias|\bjoyeu'),
        ('lent', r'\bslow|\blent(ement)?\b'),
        ('rapide', r'\bfast\b|\bquick|\brapid|\bhurr|\bvite\b')]


NEUTRE = r'\bdeadpan|\bneutral|\bnormal|\bcalm|\bflat|\bserious|\bmatter.of.fact|\bposé|\bneutre'


def ton_de(indication):
    i = str(indication or '').lower()
    return next((ton for ton, motif in TONS if re.search(motif, i)), None)


def ton_du_texte(t):
    """le ton de la première indication reconnue dans ce texte, ou None"""
    return next((x for x in (ton_de(y) for y in re.findall(r'\[([^\]]*)\]', str(t or ''))) if x), None)


def repetitions(phrases):
    """3.09 : une phrase répétée (« Sous la cloche ! Sous la cloche ! ») se lit à part, chaque fois : lue d'une traite, la voix
    avalait ou bégayait la répétition (essais du 9 décembre 2026). Une phrase qui reprend la fin de la précédente (« J'ai
    trouvé, sous la cloche ! Sous la cloche ! ») coupe la précédente avant la partie reprise. Rend [(phrase, à part)]."""
    ph = list(phrases); i = 1
    while i < len(ph):
        rr, av = mots(ph[i]), mots(ph[i - 1])
        if rr and len(av) > len(rr) and av[-len(rr):] == rr:
            premier = re.sub(r'^[\s«»"]+', '', ph[i]).split()[0].strip(',;:!?.…')
            k = ph[i - 1].lower().rfind(premier.lower())
            if k > 0: ph[i - 1:i] = [ph[i - 1][:k].rstrip(), ph[i - 1][k:]]; i += 1
        i += 1
    return [(p, bool(mots(p)) and ((i > 0 and mots(p) == mots(ph[i - 1])) or (i + 1 < len(ph) and mots(p) == mots(ph[i + 1]))))
            for i, p in enumerate(ph)]


def morceaux_joues(brut, maxi=220):
    """comme morceaux(), mais depuis texte_joue.txt avec ses indications : [(texte, pause, ton)]. Une indication reconnue (TONS)
    vaut jusqu'à la suivante ou jusqu'à la fin du paragraphe (seule sur sa ligne : pour le paragraphe qui suit) ; une indication
    neutre ([deadpan], [calm]…) revient à la manière de la voix, un rire ([laughs]) devient [laughter] (la voix qui joue le texte
    rit ; les autres voix le sautent), les autres ([pause]…) ne changent rien. Un morceau ne mélange jamais deux tons, et une
    phrase répétée est un morceau à elle seule (repetitions)."""
    sortie = []
    paragraphes = [p.strip() for p in re.split(r'\n\s*\n|\n', str(brut or '')) if p.strip()]
    attente = None
    for p in paragraphes:
        ton, attente, n0, cour, ton_cour = attente, None, len(sortie), '', None
        for bout in re.split(r'(\[[^\]]*\])', p):
            if bout.startswith('['):
                x = bout[1:-1]
                if re.search(RIRES, x.lower()):
                    if not cour: ton_cour = ton
                    cour = (cour + ' [laughter]').strip(); continue
                if ton_de(x): ton = ton_de(x)
                elif re.search(NEUTRE, x.lower()): ton = None
                continue
            for ph, seule in repetitions([y.strip() for y in re.split(r'(?<=[.!?…»])\s+', bout) if y.strip()]):
                t = nettoyer(ph)
                if not t: continue
                if cour and (seule or ton != ton_cour or len(cour) + 1 + len(t) > maxi):
                    sortie.append([cour, 0.25 if not seule else 0.15, ton_cour]); cour = ''
                cour, ton_cour = (cour + ' ' + t).strip(), ton
                if seule: sortie.append([cour, 0.15, ton_cour]); cour = ''
        if cour: sortie.append([cour, 0.25, ton_cour])
        if len(sortie) > n0: sortie[-1][1] = 0.45
        elif re.fullmatch(r'(\s*\[[^\]]*\]\s*)+', p): attente = ton   # une ligne d'indications seule : pour le paragraphe suivant
    if sortie: sortie[-1][1] = 0.0
    return [tuple(x) for x in sortie]


# ——— les réglages d'une voix (2.95) : voix.json « reglages » = {hauteur, souffle} ———
# hauteur : la voix plus grave (< 1) ou plus aiguë (> 1), de 0,8 à 1,2 ; appliquée à sa référence, que le modèle imite
# souffle : les respirations entre les mots presque effacées, sur chaque morceau lu
def reglages_de(x):
    r = dict((x or {}).get('reglages') or {})
    try: h = float(r.get('hauteur') or 1)
    except (TypeError, ValueError): h = 1.0
    return {'hauteur': min(1.2, max(0.8, h)), 'souffle': bool(r.get('souffle'))}


def reference_reglee(V, x):
    """la référence de la voix, à la hauteur de ses réglages (faite une fois, à côté de l'originale)"""
    r = reference_de(V); h = reglages_de(x)['hauteur']
    if not r or abs(h - 1) < 0.005: return r
    dst = V / f'reference-h{h:.2f}.wav'
    try:
        if dst.exists() and dst.stat().st_mtime >= r.stat().st_mtime: return dst
        import librosa, math
        w, sr = lire_wav(r)
        ecrire_wav(dst, librosa.effects.pitch_shift(w, sr=sr, n_steps=12 * math.log2(h)), sr)
        return dst
    except Exception:
        return r


def _modele_transcription():
    global _whisper
    if _whisper is None:
        from faster_whisper import WhisperModel
        try: _whisper = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
        except Exception: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
    return _whisper


def baisser_souffles(w, sr, code_langue, gain=0.08, marge=0.04, fondu_s=0.02):
    """les respirations entre les mots presque effacées : un blanc d'au moins 0,1 s entre deux mots (repérés par la transcription)
    qui n'est pas déjà un silence est baissé à 8 %, avec un fondu de 20 ms. Essayé à l'écoute le 6 décembre 2026 sur trois voix
    (l'épique, la voix d'actu, le documentaire). Rend l'audio, ou tel quel si la transcription manque."""
    import numpy as np
    try:
        y = w if sr == 16000 else __import__('librosa').resample(np.asarray(w, dtype='float32'), orig_sr=sr, target_sr=16000)
        s, _ = _modele_transcription().transcribe(np.asarray(y, dtype='float32'), language=code_langue, word_timestamps=True, beam_size=1)
        L = [m for seg in s for m in (seg.words or [])]
    except Exception:
        return w
    g = np.ones(len(w), dtype='float32'); f = int(fondu_s * sr)
    for a, b in zip(L, L[1:]):
        d, e = a.end + marge, b.start - marge
        if e - d < 0.1: continue
        i, j = int(d * sr), min(len(w), int(e * sr))
        if j - i <= 2 * f: continue
        if 20 * np.log10(np.sqrt(np.mean(np.square(w[i:j]))) + 1e-9) < -45: continue   # déjà un vrai silence
        g[i:j] = gain; g[i:i + f] = np.linspace(1, gain, f); g[j - f:j] = np.linspace(gain, 1, f)
    return (np.asarray(w, dtype='float32') * g).astype('float32')


# ——— une voix ———
CATALOGUE = RACINE / 'voix-gratuites'


def dossier_voix(compte, vid):
    return D / 'comptes' / compte / 'voix' / vid


def reference_prete(f):
    """la référence d'une voix telle que le modèle la copie le mieux : rognée, au même niveau (-20 LUFS), 24 kHz, avec 0,5 s de
    silence à la fin (la fin de la référence ne déborde plus sur le premier mot) ; faite une fois, à côté de l'originale.
    En cas de souci, l'originale."""
    f = pathlib.Path(f); dst = f.with_name(f.stem + '-prete.wav')
    try:
        if dst.exists() and dst.stat().st_mtime >= f.stat().st_mtime: return dst
        w, sr = lire_wav(f); w = rogner(w, sr, marge=0.03)
        tmp = f.with_name(f.stem + '-tmp.wav'); ecrire_wav(tmp, w, sr)
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(tmp), '-af', 'loudnorm=I=-20:TP=-2:LRA=11,apad=pad_dur=0.5',
                        '-ar', '24000', '-ac', '1', str(dst)], check=True, timeout=120)
        tmp.unlink(missing_ok=True); return dst
    except Exception:
        return f


def fondu(w, sr, ms=15):
    """un fondu très court au début et à la fin d'un morceau : pas de petit claquement aux raccords"""
    import numpy as np
    n = int(sr * ms / 1000)
    if len(w) <= 2 * n: return w
    w = w.copy(); w[:n] *= np.linspace(0, 1, n, dtype=w.dtype); w[-n:] *= np.linspace(1, 0, n, dtype=w.dtype); return w


def reference_de(V):
    for n in ('reference.wav', 'reference.flac'):
        if (V / n).exists(): return V / n
    return None


def catalogue():
    try: return json.loads((CATALOGUE / 'catalogue.json').read_text(encoding='utf-8'))
    except Exception: return []


def ranger_catalogue(compte, vid):
    """copie une voix prête de Clap dans la chaîne (voix/<id>/) ; rend sa fiche pour la page"""
    x = next((y for y in catalogue() if y['id'] == vid), None)
    if not x: print('Cette voix n’est pas dans les voix prêtes de Clap :', vid); sys.exit(1)
    if not (D / 'comptes' / compte).is_dir(): print('Compte inconnu :', compte); sys.exit(1)
    S, V = CATALOGUE / vid, dossier_voix(compte, vid); V.mkdir(parents=True, exist_ok=True)
    # l'ancienne référence, ses copies préparées et son empreinte partent : sinon le modèle copierait encore l'ancienne voix. Les
    # réglages que le client a fait changer à cette voix (--regler) restent
    avant = fiche(compte, vid) or {}
    for f in list(V.glob('reference*')): f.unlink(missing_ok=True)
    for f in ('reference.flac', 'reference.txt', 'extrait.mp3'): shutil.copyfile(S / f, V / f)
    y = {'moteur': 'qwen', 'id': vid, 'nom': x['nom'], 'description': x['description'], 'pour': x.get('pour'), 'langue': x.get('langue', 'fr'),
         'genre': x.get('genre'), 'catalogue': True, 'modele': MOTEUR, 'version': x.get('version'),
         'reglages': avant['reglages'] if avant.get('regle_le') else x.get('reglages')}
    if avant.get('regle_le'): y['regle_le'] = avant['regle_le']
    (V / 'voix.json').write_text(json.dumps({k: v for k, v in y.items() if v is not None}, ensure_ascii=False, indent=1), encoding='utf-8')
    return {'id': vid, 'nom': x['nom'], 'description': x['description'], 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True}


def fiche(compte, vid):
    f = dossier_voix(compte, vid) / 'voix.json'
    try: return json.loads(f.read_text(encoding='utf-8'))
    except Exception: return None


def est_gratuite(compte, vid, catalogue_aussi=False):
    """une voix gratuite de cette chaîne (ou, avec catalogue_aussi, une voix prête de Clap, rangée dans la chaîne au besoin)"""
    x = fiche(compte, vid) if compte and vid else None
    return bool(x and x.get('moteur') == 'qwen') or (catalogue_aussi and any(y['id'] == vid for y in catalogue()))


def langue_de(dossier=None, compte=None):
    for p in ([pathlib.Path(dossier) / 'reglages.json', pathlib.Path(dossier).resolve().parent.parent / 'reglages.json'] if dossier else []) + \
             ([D / 'comptes' / compte / 'reglages.json'] if compte else []) + [D / 'reglages.json']:
        try:
            l = json.loads(systeme.lire_texte(p)).get('langue')
            if l: return l
        except Exception: pass
    return 'fr'



def verifier_pret():
    if not prete():
        print("La voix gratuite n'est pas installée sur cet ordinateur : Coulisses › La voix › « Installer la voix gratuite » "
              "(gratuit, une seule fois)." if not ancienne() else
              "La voix gratuite passe en version rapide pour ton ordinateur (gratuit, une seule fois) : elle sera prête dans "
              "quelques minutes (Coulisses › La voix)."); sys.exit(7)


def langue_qwen(code):
    """le nom de la langue pour Qwen ; une langue que ni Qwen ni la voix de secours ne parlent arrête tout"""
    if code not in LANGUES and code not in SECOURS:
        print(f'La voix gratuite ne parle pas cette langue ({code}) : choisis une voix ElevenLabs pour cette chaîne.'); sys.exit(8)
    return LANGUES.get(code)


def avancer(etape, **k):
    """2.98 : où en est la création d'une voix (l'atelier de la voix), pour la barre de la page : le fichier nommé par
    CLAP_AVANCEMENT_VOIX reçoit l'étape en cours et l'historique des étapes (le serveur en tire le temps réel de chaque étape sur
    cet ordinateur). Avant, la barre suivait une durée devinée et restait à 97 % pendant 20 minutes (7 décembre 2026)."""
    f = os.environ.get('CLAP_AVANCEMENT_VOIX')
    if not f: return
    try:
        F = pathlib.Path(f); t = round(time.time(), 1)
        try: x = json.loads(F.read_text(encoding='utf-8')) if etape != 'attente' else {}
        except Exception: x = {}
        if x.get('pid') != os.getpid(): x = {}
        H = (x.get('etapes') or []) + [[etape, t, k.get('essai')]]
        F.write_text(json.dumps({'pid': os.getpid(), 'etape': etape, 'quand': t, **k, 'etapes': H[-20:]}), encoding='utf-8')
    except Exception: pass


def creer(compte, vid, nom, description, phrase, genre=None):
    verifier_pret()
    if not re.fullmatch(r'q-[a-z0-9-]{2,40}', vid): print('Identifiant de voix gratuite : « q- » suivi de lettres, chiffres ou tirets.'); sys.exit(1)
    if not (D / 'comptes' / compte).is_dir(): print('Compte inconnu :', compte); sys.exit(1)
    code = langue_de(compte=compte)
    if not langue_qwen(code):
        print(f'Le créateur de voix ne parle pas cette langue ({code}) : prends la voix de base, ou ta propre voix.'); sys.exit(8)
    phrase = nettoyer(phrase)
    if len(phrase) < 60: print('La phrase de l’extrait doit faire au moins 60 caractères (une dizaine de secondes de voix).'); sys.exit(1)
    avancer('attente')
    systeme.tour('voix', f'creer {compte} {vid}')
    g = genre if genre in ('homme', 'femme') else genre_de(description)
    essais = 5 if g else 3
    if 'design' not in _charges:
        avancer('chargement'); charger('design')
    k = [0]
    def essai():
        k[0] += 1; avancer('essai', essai=k[0], essais=essais)
        return generer_design(phrase, consigne(description, g), code)
    w, sr, note, n = bon_morceau(essai, phrase, code, essais=essais, genre=g)
    if g and not bon_genre(g, w, sr):
        print(f'Je n’ai pas réussi à faire sonner cette voix comme une voix {"d’homme" if g == "homme" else "de femme"} en 5 essais : '
              'rien n’est gardé ; réécris la description (le genre d’abord, puis le timbre et le ton) et relance.'); sys.exit(10)
    # la création est rare et la voix servira à toutes les vidéos : le client l'écoute avant de la prendre
    V = dossier_voix(compte, vid)
    ecrire_wav(V / 'reference.wav', w, sr); vers_mp3(V / 'reference.wav', V / 'extrait.mp3', '160k')
    (V / 'reference.txt').write_text(phrase, encoding='utf-8')
    for f in list(V.glob('reference-*')) + list(V.glob('reference.*-cosy.pt')): f.unlink(missing_ok=True)   # celles d'une voix d'avant
    x = {'moteur': 'qwen', 'modele': MOTEUR, 'id': vid, 'nom': nom, 'description': description, 'phrase': phrase, 'langue': code, 'genre': g,
         'note': round(note, 2), 'cree': time.strftime('%Y-%m-%d')}
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    if lit_avec_cosy(code):
        # 2.95 : l'extrait est lu comme les vidéos le seront, par la voix qui joue le texte (le créateur de voix ne donne que le timbre)
        avancer('relecture')
        try:
            w2, sr2, note = lire_extrait(compte, vid, phrase, code)
            ecrire_wav(V / 'extrait.wav', w2, sr2); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
        except Exception as e: print('Extrait gardé tel que le créateur de voix l’a fait :', str(e)[-200:], flush=True)
    avancer('fini')   # 2.99 : la fin de la dernière étape (le serveur en tire le temps de la relecture)
    print(json.dumps({'id': vid, 'nom': nom, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True,
                      'note_lecture': round(note, 2)}, ensure_ascii=False))


def secours_base(compte, phrase):
    """la voix de base des autres langues (celle de Chatterbox), avec son extrait dans la langue de la chaîne"""
    code = langue_de(compte=compte)
    if code not in SECOURS: print(f'Cette chaîne parle {code} : la voix de base des autres langues ne sert qu’aux langues que Qwen ne parle pas.'); sys.exit(8)
    if not secours_prete(): print('La voix gratuite des autres langues n’est pas installée : Coulisses › Tes vidéos › La voix.'); sys.exit(7)
    phrase = nettoyer(phrase)
    if len(phrase) < 40: print('La phrase de l’extrait doit faire au moins 40 caractères, dans la langue de la chaîne.'); sys.exit(1)
    systeme.tour('voix', f'base {compte}')
    S = Secours()
    try: w, sr, note, n = bon_morceau(lambda: S.dire(phrase, code, None), phrase, code)
    finally: S.fermer()
    V = dossier_voix(compte, 's-base'); V.mkdir(parents=True, exist_ok=True)
    for f in ('reference.wav', 'reference.txt', 'reference-prete.wav'): (V / f).unlink(missing_ok=True)
    ecrire_wav(V / 'extrait.wav', w, sr); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
    x = {'moteur': 'qwen', 'modele': 'chatterbox', 'id': 's-base', 'nom': 'La voix de base', 'description': f'Voix gratuite en {SECOURS[code]}.',
         'langue': code, 'note': round(note, 2), 'cree': time.strftime('%Y-%m-%d')}
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'id': 's-base', 'nom': x['nom'], 'description': x['description'], 'extrait': 'voix/s-base/extrait.mp3', 'moteur': 'qwen', 'gratuite': True}, ensure_ascii=False))


def ma_voix(compte, vid, nom, fichier, phrase=None):
    code = langue_de(compte=compte); langue_qwen(code)
    autre = code in SECOURS   # une langue que Qwen ne parle pas : la voix de secours copie l'enregistrement
    if autre and not secours_prete(): print('La voix gratuite des autres langues n’est pas installée : Coulisses › Tes vidéos › La voix.'); sys.exit(7)
    if not autre: verifier_pret()
    if not re.fullmatch(r'q-[a-z0-9-]{2,40}', vid): print('Identifiant de voix gratuite : « q- » suivi de lettres, chiffres ou tirets.'); sys.exit(1)
    V = dossier_voix(compte, vid); V.mkdir(parents=True, exist_ok=True)
    brut = V / 'enregistrement.wav'
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(fichier), '-ac', '1', '-ar', '24000', str(brut)], check=True, timeout=120)
    w, sr = lire_wav(brut); w = rogner(w, sr)
    if len(w) / sr < 5: print('L’enregistrement est trop court : il faut au moins 5 secondes de voix (10 à 20 secondes, c’est idéal).'); sys.exit(9)
    w = w[:int(sr * 20)]   # 20 secondes suffisent : au-delà, la voix n'est pas mieux copiée
    texte = entendu(w, sr, code)
    if not texte or len(mots(texte)) < 6: print('Je n’entends pas assez de paroles dans l’enregistrement : parle normalement, près du micro, sans musique.'); sys.exit(9)
    for f in list(V.glob('reference*')): f.unlink(missing_ok=True)   # l'enregistrement d'avant, ses copies préparées et son empreinte
    ecrire_wav(V / 'reference.wav', w, sr); (V / 'reference.txt').write_text(texte.strip(), encoding='utf-8')
    systeme.tour('voix', f'ma voix {compte} {vid}')
    phrase = nettoyer(phrase or ('Salut, c’est moi. À partir de maintenant, c’est avec ma voix que Clap raconte les histoires de ma chaîne.' if code == 'fr' else texte.strip()))
    if autre:
        S = Secours()
        try: w2, sr2, note, n = bon_morceau(lambda: S.dire(phrase, code, V / 'reference.wav'), phrase, code)
        finally: S.fermer()
    else: w2, sr2, note = lire_extrait(compte, vid, phrase, code)
    ecrire_wav(V / 'extrait.wav', w2, sr2); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
    try: brut.unlink()
    except OSError: pass
    x = {'moteur': 'qwen', 'modele': 'chatterbox' if autre else MOTEUR, 'id': vid, 'nom': nom, 'description': 'Ta propre voix', 'propre': True, 'langue': code,
         'note': round(note, 2), 'cree': time.strftime('%Y-%m-%d')}
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'id': vid, 'nom': nom, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True, 'propre': True,
                      'note_lecture': round(note, 2)}, ensure_ascii=False))


def lire_extrait(compte, vid, phrase, code):
    """l'extrait d'une voix, lu comme ses vidéos le seront : par la voix qui joue le texte quand elle est installée et parle la
    langue, sinon par Qwen, avec les réglages de la voix. Rend (audio, fréquence, note sur 1)."""
    V = dossier_voix(compte, vid); x = fiche(compte, vid) or {}
    r = reference_reglee(V, x); rt = systeme.lire_texte(V / 'reference.txt').strip()
    ligne, refs, fiches = [(vid, nettoyer(phrase), 0.0, None)], {vid: (r, rt)}, {vid: x}
    lecteur = lecteur_pour(code)
    if lecteur == 'qwen': verifier_pret()
    else: liberer('design')   # jamais deux modèles en mémoire en même temps
    try: parts, notes, _, sr, *_ = lire_morceaux(lecteur, ligne, refs, fiches, code)
    except CosyErreur:
        verifier_pret(); parts, notes, _, sr, *_ = lire_morceaux('qwen', ligne, refs, fiches, code)
    return parts[0], sr, notes[0]


def regler(compte, vid, hauteur=None, souffle=None, vite=False):
    """change les réglages d'une voix gratuite de la chaîne (une remarque du client : « trop aiguë », « on l'entend respirer »)
    et refait son extrait avec eux : gratuit. hauteur de 0,8 (plus grave) à 1,2 (plus aiguë), 1 = telle quelle ; souffle oui|non."""
    x = fiche(compte, vid)
    if not x or x.get('moteur') != 'qwen' or x.get('modele') == 'chatterbox' or not reference_de(dossier_voix(compte, vid)):
        print(f'« {vid} » n’est pas une voix gratuite de cette chaîne qui se règle (il lui faut sa référence : voix/{vid}/).'); sys.exit(1)
    if hauteur is None and souffle is None: print('Dis ce qu’il faut changer : --hauteur <0,8 à 1,2> et/ou --souffle oui|non.'); sys.exit(1)
    r = dict(x.get('reglages') or {})
    if hauteur is not None:
        try: h = float(str(hauteur).replace(',', '.'))
        except ValueError: h = 0
        if not 0.8 <= h <= 1.2: print('La hauteur va de 0,8 (plus grave) à 1,2 (plus aiguë) ; 1 = la voix telle quelle.'); sys.exit(1)
        if abs(h - 1) < 0.005: r.pop('hauteur', None)
        else: r['hauteur'] = round(h, 2)
    if souffle is not None:
        if str(souffle).lower() in ('oui', 'o', 'yes', '1', 'true', 'vrai'): r['souffle'] = True
        else: r.pop('souffle', None)
    x['reglages'] = r; x['regle_le'] = time.strftime('%Y-%m-%d')
    V = dossier_voix(compte, vid)
    if vite and souffle is None:
        # 2.98 (atelier : « la voix prête la plus proche », un peu plus grave ou plus aiguë) : l'extrait est seulement monté ou
        # descendu, en quelques secondes, sans attendre son tour ni relire (les vidéos, elles, sont lues avec la référence réglée)
        base = V / 'extrait-base.mp3'
        if not x.get('extrait_regle') or not base.exists():   # l'extrait d'origine (celui du catalogue pour une voix prête de Clap)
            S = CATALOGUE / vid / 'extrait.mp3'
            shutil.copyfile(S if x.get('catalogue') and S.exists() else V / 'extrait.mp3', base)
        h = reglages_de(x)['hauteur']
        if abs(h - 1) < 0.005: shutil.copyfile(base, V / 'extrait.mp3')
        else:
            import librosa, math
            brut = V / 'extrait-base.wav'
            subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(base), '-ac', '1', '-ar', '24000', str(brut)], check=True, timeout=120)
            w, sr = lire_wav(brut); brut.unlink(missing_ok=True)
            ecrire_wav(V / 'extrait.wav', librosa.effects.pitch_shift(w, sr=sr, n_steps=12 * math.log2(h)), sr)
            vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
        x['extrait_regle'] = True
        (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
        print(json.dumps({'id': vid, 'nom': x.get('nom'), 'reglages': r, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True}, ensure_ascii=False))
        return
    x.pop('extrait_regle', None)
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    code = x.get('langue') or langue_de(compte=compte)
    systeme.tour('voix', f'regler {compte} {vid}')
    phrase = x.get('phrase') or systeme.lire_texte(V / 'reference.txt').strip()
    w, sr, note = lire_extrait(compte, vid, phrase, code)
    ecrire_wav(V / 'extrait.wav', w, sr); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
    print(json.dumps({'id': vid, 'nom': x.get('nom'), 'reglages': r, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True,
                      'note_lecture': round(note, 2)}, ensure_ascii=False))


def preparer_voix(compte, v, autre=False):
    """une voix gratuite prête à lire : une voix prête de Clap rangée avant 2.81 (faite par l'ancien Qwen), ou d'une version plus
    ancienne que celle du catalogue (2.95), reprend celle du catalogue (même nom, même rôle) ; une voix qui n'a qu'un
    extrait en tire sa référence et son texte (transcription). Les autres voix gardent leur référence : Qwen l'imite. Dans une
    langue que Qwen ne parle pas, la voix de base (Chatterbox) lit sans référence. Rend True si la voix peut lire."""
    x = fiche(compte, v)
    if not est_gratuite(compte, v) and est_gratuite(compte, v, catalogue_aussi=True): ranger_catalogue(compte, v); x = fiche(compte, v)
    elif x and x.get('catalogue') and any(y['id'] == v for y in catalogue()):
        # une voix prête de Clap rangée avant 2.81, ou plus ancienne que celle du catalogue (2.95 : les 20 voix refaites ; 3.09 : les 50 voix d'ElevenLabs) : la chaîne
        # reprend celle du catalogue, même nom et même rôle
        c = next(y for y in catalogue() if y['id'] == v)
        if x.get('modele') not in ('voxcpm2', MOTEUR) or (x.get('version') or 0) < (c.get('version') or 0):
            ranger_catalogue(compte, v); x = fiche(compte, v)
    if not x or x.get('moteur') != 'qwen': return False
    V = dossier_voix(compte, v)
    if reference_de(V) and (V / 'reference.txt').exists(): return True
    if autre and x.get('modele') == 'chatterbox': return True
    if (V / 'extrait.mp3').exists():
        try:
            subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(V / 'extrait.mp3'), '-ac', '1', '-ar', '24000', str(V / 'reference.wav')], check=True, timeout=120)
            w, sr = lire_wav(V / 'reference.wav'); t = entendu(w, sr, x.get('langue') or langue_de(compte=compte))
            if t and len(mots(t)) >= 4: (V / 'reference.txt').write_text(t.strip(), encoding='utf-8'); return True
        except Exception: pass
    return False


def lire_morceaux(lecteur, lignes, refs, fiches, code, avance=None, graine=None, vitesses=None):
    """lit chaque ligne (voix, texte, pause, ton) avec « cosy » (la voix qui joue le texte), « qwen » ou « secours » ; chaque
    morceau est réécouté et refait s'il manque des mots (avec Cosy, le dernier essai se lit sans ton : la phrase passe avant le
    jeu). Rend (morceaux et pauses, notes, reprises, fréquence, tons joués, temps de calcul)."""
    import numpy as np
    parts, notes, reprises, sr0, tons = [], [], 0, None, 0
    S = Secours() if lecteur == 'secours' else Cosy() if lecteur == 'cosy' else CosyModal() if lecteur == 'modal' else None
    if graine is not None and lecteur == 'cosy': S.graine = int(graine)
    t0 = time.time()
    # 3.09 : chaque morceau est aussi réécouté pour le genre de sa voix (« la voix de l'homme se transforme en femme en plein milieu
    # et revient à la voix d'homme », première voix lue chez Modal) : un morceau qui sonne de l'autre genre est refait, le dernier
    # essai sans ton (le ton joué est ce qui fait le plus glisser la voix)
    genres = {v: genre_de_voix(fiches.get(v), refs[v][0]) for v in refs}
    # 3.29 : et à sa voix elle-même (empreinte et hauteur de sa référence) : une voix d'homme qui monte et s'amincit en route
    # restait « un homme » pour le contrôle du genre
    profils = {v: profil_voix(refs[v][0]) if refs[v][0] else None for v in refs}
    try:
        if lecteur in ('cosy', 'modal'): S.preparer(sorted({refs[v] for v in refs if refs[v][0]}))
        t0 = time.time()
        for v, t, pause, ton in lignes:
            r, rt = refs[v]
            if lecteur not in ('cosy', 'modal'): t = re.sub(r'\s*\[laughter\]\s*', ' ', t).strip() or t   # seule la voix qui joue le texte sait rire
            if lecteur == 'secours':
                def un(t=t, r=r): return S.dire(t, code, r)
            elif lecteur in ('cosy', 'modal'):
                k = [0]
                def un(t=t, r=r, rt=rt, ton=ton, k=k):
                    k[0] += 1; return S.dire(t, r, rt, ton if k[0] < 3 else None)
            else:
                def un(t=t, r=r, rt=rt): return generer_copie([t], r, rt, code)[0]
            if vitesses and hasattr(S, 'vitesse'): S.vitesse = vitesses.get(v)
            w, sr, note, n = bon_morceau(un, t, code, genre=genres.get(v), profil=profils.get(v))
            if reglages_de(fiches.get(v))['souffle']: w = baisser_souffles(w, sr, code)
            sr0 = sr0 or sr; reprises += n - 1; notes.append(round(note, 2))
            if lecteur in ('cosy', 'modal') and ton and n < 3: tons += 1
            parts += [fondu(np.asarray(w, dtype='float32'), sr), np.zeros(int(sr0 * pause), dtype='float32')]
            print(f'Morceau {len(notes)}/{len(lignes)} : fait' + (f' (refait {n - 1} fois)' if n > 1 else ''), flush=True)
            if avance: avance(len(notes))
    finally:
        if S: S.fermer()
    return parts, notes, reprises, sr0, tons, time.time() - t0


# ——— 3.09 : le ton de la vidéo, joué par la voix qui joue le texte partout où le texte n'en indique pas d'autre ———
# une vidéo qui fait peur se lit plus doucement, un jeu ou une vidéo drôle plus joyeusement ; les autres gardent la manière de
# leur voix (sa référence a déjà son caractère). Clap peut le fixer lui-même pour une vidéo : `ton_voix` (un ton de TONS, ou
# "aucun"). Un passage dont l'accent glisse avec ce ton est relu sans lui (bon_morceau : la dernière prise est sans ton).
def debit_reference(reference, texte):
    """le débit de la référence d'une voix, en caractères par seconde de parole (du premier au dernier son), ou None : CosyVoice
    lit les vidéos à peu près au débit de sa référence (l'enquêteur : 14,2 dans sa référence, 14,8 dans le 49.3)"""
    try:
        import numpy as np, soundfile
        w, sr = soundfile.read(str(reference), dtype='float32')
        if getattr(w, 'ndim', 1) > 1: w = w.mean(axis=1)
        i = np.flatnonzero(np.abs(w) > 0.01 * float(np.max(np.abs(w))))
        d = (i[-1] - i[0]) / sr if len(i) else 0
        n = len(' '.join(str(texte or '').split()))
        return n / d if d > 1 and n >= 20 else None
    except Exception:
        return None


VITESSE_LECTURE_MAXI = 1.25   # au-delà, les mots se serrent trop : prepare.py fait le reste (jusqu'à rythme.KMAX en tout)


def vitesse_de_lecture(dossier, ref):
    """3.29 (« la voix passe à travers une radio », essai du 49.3) : la voix est lue directement au débit visé par la vidéo, par
    CosyVoice lui-même (ses trames resserrées avant d'être changées en son : ni la hauteur ni le timbre ne bougent), au lieu
    d'être accélérée de 28 % après coup par prepare.py. prepare.py mesure toujours la voix lue et ne corrige plus que l'écart
    restant. Jamais plus lente que la référence (une voix vive reste vive) ; 1 quand on ne sait pas."""
    import rythme
    r, t = ref if isinstance(ref, tuple) else (ref, '')
    brut = debit_reference(r, t) if r else None
    if not brut: return 1.0
    return round(min(VITESSE_LECTURE_MAXI, max(1.0, rythme.debit(rythme.de_video(dossier)) / brut)), 3)


TON_DU_STYLE = {'peur': 'doux', 'fondhypnotique': 'doux', 'quiz': 'joyeux', 'vraifaux': 'joyeux', 'emojis': 'joyeux',
                'intrus': 'joyeux', 'preferes': 'joyeux', 'duel': 'joyeux'}
TON_DU_SUJET = {'peur': 'doux', 'humour': 'joyeux', 'sport': 'joyeux'}


def ton_de_la_video(dossier):
    try:
        v = json.loads((pathlib.Path(dossier).parent.parent / 'etat.json').read_text(encoding='utf-8'))['videos'][pathlib.Path(dossier).name]
    except Exception: return None
    x = v.get('ton_voix')
    if x == 'aucun': return None
    if x in dict(TONS): return x
    return TON_DU_STYLE.get(v.get('style')) or TON_DU_SUJET.get(v.get('categorie'))


# ——— la voix d'une vidéo ———
def fabriquer(dossier, voix_id):
    """voix.mp3 d'une vidéo (narration : texte_joue.txt ; sketch : dialogue.json), avec la voix gratuite voix_id. La voix qui
    joue le texte (CosyVoice) lit quand elle est installée et parle la langue, avec les tons des indications de jeu ; si elle
    s'arrête en route, Qwen relit toute la voix (sans les tons)."""
    import numpy as np
    dossier = pathlib.Path(dossier).resolve(); compte = dossier.parent.parent.name
    code = langue_de(dossier); langue_qwen(code); autre = code in SECOURS
    if autre and not secours_prete():
        print(f'La voix gratuite en {SECOURS[code]} n’est pas installée : Coulisses › Tes vidéos › La voix › « Installer la voix des autres langues ».'); sys.exit(7)
    lecteur = 'secours' if autre else lecteur_pour(code, modal_choisi(dossier))
    if lecteur == 'qwen': verifier_pret()
    dia = dossier / 'dialogue.json'
    if dia.exists(): lignes = [(x['voix'], nettoyer(x['texte'], rire=True), 0.3, ton_du_texte(x['texte'])) for x in json.loads(dia.read_text(encoding='utf-8'))]
    else: lignes = [(voix_id, t, p, ton) for t, p, ton in morceaux_joues(systeme.lire_texte(dossier / 'texte_joue.txt'))]
    lignes = [x for x in lignes if x[1]]   # un morceau vide ne se fabrique pas : il ne compte pas dans « morceau n sur total »
    ton_video = ton_de_la_video(dossier) if lecteur in ('cosy', 'modal') and not dia.exists() else None
    if ton_video: lignes = [(v, t, p, ton or ton_video) for v, t, p, ton in lignes]
    if not lignes: print('Le texte est vide.'); sys.exit(1)
    for v in {x[0] for x in lignes}:
        if not preparer_voix(compte, v, autre):
            print(f'La voix « {v} » n’est pas une voix gratuite de cette chaîne (voix/{v}/reference manque).'); sys.exit(1)
    AV = dossier / 'voix_libre_avancement.json'   # où en est la voix, lu par la page (morceau n sur total)
    AV.unlink(missing_ok=True)   # celui d'une voix arrêtée en route ferait croire qu'elle avance pendant qu'elle attend son tour
    systeme.tour('voix', str(dossier))
    debut = time.time()
    car_total = sum(len(x[1]) for x in lignes)
    premier, courant = {}, [lecteur]
    def avance(fait):   # écrit à côté puis remplacé d'un coup : le serveur ne lit jamais un fichier à moitié écrit
        # 3.09 : qui lit en ce moment (modal, cosy, qwen) : le temps restant se calcule à sa vitesse, et la page dit « avec Modal »
        x = {'fait': fait, 'total': len(lignes), 'car_fait': sum(len(x[1]) for x in lignes[:fait]), 'car_total': car_total,
             'debut': debut, 'dernier': time.time(), 'lecteur': courant[0]}
        # 3.06 : la fin du premier morceau (il compte le chargement du modèle, souvent plusieurs minutes) : le serveur calcule le
        # temps restant sur les morceaux suivants seulement (« 468 minutes pour enregistrer une voix » chez une cliente)
        if fait == 0: premier.clear()
        elif not premier: premier.update(t=x['dernier'], car=x['car_fait'])
        if premier: x['premier'] = premier['t']; x['car_premier'] = premier['car']
        systeme.ecrire_json(AV, x, indent=None)
    fiches, refs = {}, {}
    for v in {x[0] for x in lignes}:
        V = dossier_voix(compte, v); fiches[v] = fiche(compte, v) or {}; r = reference_reglee(V, fiches[v])
        refs[v] = (r, systeme.lire_texte(V / 'reference.txt').strip() if r and (V / 'reference.txt').exists() else '')
    avance(0)
    # 3.29 : CosyVoice sur l'ordinateur lit directement au débit visé (voir vitesse_de_lecture) ; Modal et Qwen lisent à leur
    # débit, et prepare.py accélère après coup comme avant
    vitesses = {v: vitesse_de_lecture(dossier, refs[v]) for v in refs} if lecteur in ('cosy', 'modal') else {}
    # 3.09 : Modal d'abord s'il est relié ; s'il ne répond pas (crédit épuisé, connexion), CosyVoice relit tout sur l'ordinateur ;
    # si la voix qui joue le texte s'arrête (mémoire, installation abîmée), Qwen relit tout, sans les tons : la vidéo ne reste
    # jamais bloquée
    ordre = [lecteur] + (['cosy'] if lecteur == 'modal' and lit_avec_cosy(code) else []) + (['qwen'] if lecteur in ('modal', 'cosy') else [])
    for k, lec in enumerate(ordre):
        courant[0] = lec
        if k: avance(0)
        try:
            parts, notes, reprises, sr0, tons, calcul = lire_morceaux(lec, lignes, refs, fiches, code, avance,
                                                                     vitesses=vitesses if lec == 'cosy' else None); lecteur = lec; break
        except CosyErreur as e:
            if k == len(ordre) - 1: raise
            suivant = ordre[k + 1]
            print(f'Modal ne répond pas ({e}) : je relis la voix sur ton ordinateur.' if lec == 'modal' else
                  f'La voix qui joue le texte s’est arrêtée ({e}) : je relis toute la voix avec la voix gratuite habituelle, sans les tons.', flush=True)
            try: (ecrire_modal if lec == 'modal' else ecrire_cosy)(derniere_erreur=str(e)[-300:], derniere_erreur_le=time.strftime('%Y-%m-%dT%H:%M:%S'))
            except Exception: pass
            if suivant == 'qwen': verifier_pret()
    tout = np.concatenate(parts); pic = float(np.max(np.abs(tout))) or 1.0
    tout = tout * min(1.0, 0.95 / pic)
    ecrire_wav(dossier / 'voix_libre.wav', tout, sr0)
    vers_mp3(dossier / 'voix_libre.wav', dossier / 'voix.mp3'); (dossier / 'voix_libre.wav').unlink()
    E = lire_etat()
    # le vrai nom du modèle qui a lu (en 2.89, « moteur: qwen » trompait : c'était VoxCPM2)
    info = {'moteur': 'qwen', 'voix': voix_id, 'lecteur': lecteur,
            'modele': 'ResembleAI/chatterbox' if autre else COSY_MODELE if lecteur in ('cosy', 'modal') else modele_de('copie'),
            'appareil': E.get('appareil'), 'version': None if lecteur != 'qwen' else E.get('version'),
            'duree': round(len(tout) / sr0, 1), 'calcul_s': round(time.time() - debut), 'morceaux': len(notes), 'reprises': reprises,
            'tons_joues': tons, 'ton_video': ton_video, 'reglages': {v: reglages_de(f) for v, f in fiches.items() if (f or {}).get('reglages')} or None,
            'notes': notes, 'faible': [i + 1 for i, x in enumerate(notes) if x < 0.88],
            'vitesses': {v: x for v, x in vitesses.items() if x and abs(x - 1) > 0.01} if lecteur == 'cosy' else None}
    (dossier / 'voix_libre.json').write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
    # la vitesse réelle de lecture sur cet ordinateur (2.89) : le temps prévu des prochaines voix la suit (le serveur) ; celle de
    # la voix qui joue le texte à part (2.95)
    if info['duree'] >= 5 and not autre:
        try:
            # 3.06 : la médiane des 5 dernières voix, pas la dernière seule (une voix ralentie une fois, ordinateur en veille ou
            # plein, faisait annoncer des heures pour toutes les suivantes)
            v = round(info['calcul_s'] / info['duree'], 1)
            X = (lire_etat().get(lecteur) or {}) if lecteur in ('cosy', 'modal') else lire_etat()
            L = [x for x in (X.get('vitesses_lecture') or []) if isinstance(x, (int, float)) and x > 0][-4:] + [v]
            m = sorted(L)[len(L) // 2]
            if lecteur == 'cosy': ecrire_cosy(vitesse_lecture=m, vitesses_lecture=L)
            elif lecteur == 'modal': ecrire_modal(vitesse_lecture=m, vitesses_lecture=L)
            else: ecrire_etat(vitesse_lecture=m, vitesses_lecture=L)
        except Exception: pass
    if lecteur == 'modal': credit_modal()   # le crédit du mois, à jour après chaque voix lue chez Modal
    try: AV.unlink()
    except OSError: pass
    print(f"Voix gratuite enregistrée : {dossier / 'voix.mp3'} ({info['duree']} s, fabriquée en {info['calcul_s']} s)."
          + (f" Morceaux à réécouter : {info['faible']}." if info['faible'] else ''))
    return info


def arg(a, nom, defaut=None):
    return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else defaut


def main():
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    if a[0] != '--etat': systeme.veiller_serveur()   # s'arrête si Clap se ferme (2.89)
    if a[0] == '--etat':
        e = lire_etat(); M = materiel()
        if e.get('etat') in ('installation', 'essai') and e.get('pid') and not systeme._vivant(e['pid']):
            e = ecrire_etat(etat='erreur', erreur='L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.', pid=None)
        s = e.get('secours') or {}
        if s.get('etat') == 'installation' and s.get('pid') and not systeme._vivant(s['pid']):
            e = ecrire_secours(etat='erreur', erreur='L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.', pid=None)
        c = e.get('cosy') or {}
        if c.get('etat') in ('installation',) and c.get('pid') and not systeme._vivant(c['pid']):
            e = ecrire_cosy(etat='erreur', erreur='L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.', pid=None)
        x = {**{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'taille_go', 'estimation', 'impossible', 'modele', 'version', 'cosy_possible')}, **e}
        x['lecteur'] = lecteur_pour('fr')   # qui lit les vidéos en français (et dans les langues de COSY_LANGUES)
        # la taille à télécharger et le temps annoncé se mesurent toujours sur cet ordinateur, pour cette version : une installation
        # d'avant (VoxCPM2, arrêtée en route ou finie) avait noté les siens (5,7 Go, « 3 à 8 minutes ») et ne doit pas les imposer (2.91)
        x.update({k: M[k] for k in ('taille_go', 'estimation', 'impossible')})
        if e.get('etat') == 'prete' and e.get('moteur') != MOTEUR: x['etat'] = 'ancienne'   # VoxCPM2 ou l'ancien Qwen : à refaire (gratuit)
        print(json.dumps(x, ensure_ascii=False, indent=1)); return
    if a[0] == '--installer': installer(); return
    if a[0] == '--installer-secours': installer_secours(); return
    if a[0] == '--installer-cosy': installer_cosy(); return
    if a[0] == '--relier-modal': relier_modal(); return
    if a[0] == '--delier-modal': delier_modal(); return
    if a[0] == '--credit-modal': print(json.dumps(credit_modal(), ensure_ascii=False)); return
    if a[0] == '--regler': regler(a[1], arg(a, '--id'), arg(a, '--hauteur'), arg(a, '--souffle'), '--vite' in a); return
    if a[0] == '--secours-base': secours_base(a[1], arg(a, '--phrase', '')); return
    if a[0] == '--liste': print(json.dumps(catalogue(), ensure_ascii=False, indent=1)); return
    if a[0] == '--catalogue': print(json.dumps(ranger_catalogue(a[1], arg(a, '--id')), ensure_ascii=False)); return
    if a[0] == '--creer':
        creer(a[1], arg(a, '--id'), arg(a, '--nom', 'Ma voix'), arg(a, '--description', ''), arg(a, '--phrase', ''), arg(a, '--genre')); return
    if a[0] == '--ma-voix':
        ma_voix(a[1], arg(a, '--id'), arg(a, '--nom', 'Ma voix'), arg(a, '--fichier'), arg(a, '--phrase')); return
    d = pathlib.Path(a[0])
    vid = arg(a, '--voix')
    if not vid:
        for p in (d / 'reglages.json', d.resolve().parent.parent / 'reglages.json'):
            try: vid = vid or (json.loads(systeme.lire_texte(p)).get('voix') or {}).get('id')
            except Exception: pass
    fabriquer(d, vid)


if __name__ == '__main__':
    main()
