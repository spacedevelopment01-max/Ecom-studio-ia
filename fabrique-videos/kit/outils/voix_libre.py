#!/usr/bin/env python3
"""La voix gratuite de Clap : VoxCPM2 (OpenBMB, licence Apache 2.0), fabriquée sur cet ordinateur, sans abonnement ni clé.
Elle remplace Qwen3-TTS et la voix de secours Chatterbox depuis Clap 2.81 : un seul modèle (environ 5 Go), 30 langues.

  python3 outils/voix_libre.py --etat       -> ce que cet ordinateur peut faire (carte, mémoire) et si c'est installé (JSON, gratuit)
  python3 outils/voix_libre.py --installer  -> installe la voix gratuite (une seule fois, environ 5 Go) ; l'avancement est écrit
                                               dans donnees/voix-libre.json ; finit par un essai qui mesure la vitesse, puis retire
                                               l'ancienne voix (Qwen, Chatterbox) si elle était là
  python3 outils/voix_libre.py --creer <compte> --id <id> --nom "<nom>" --genre femme|homme --description "<la voix, en mots>" --phrase "<phrase>"
        -> crée une voix d'après sa description (timbre, âge, ton, rythme…) : donnees/comptes/<compte>/voix/<id>/reference.wav
           (la voix de référence), extrait.mp3 (son extrait, gratuit) et voix.json. Affiche la voix en JSON.
  python3 outils/voix_libre.py --ma-voix <compte> --id <id> --nom "<nom>" --fichier <enregistrement> [--phrase "<phrase>"]
        -> la voix du client lui-même, d'après un enregistrement de 5 à 60 secondes (seulement sa voix, ou celle d'une
           personne qui l'a accepté par écrit)
  python3 outils/voix_libre.py --liste      -> les voix gratuites prêtes de Clap (voix-gratuites/catalogue.json), en JSON (gratuit)
  python3 outils/voix_libre.py --catalogue <compte> --id <id>
        -> range une voix prête de Clap dans la chaîne (voix/<id>/), avec son extrait ; affiche la voix en JSON. Gratuit, instantané,
           et possible même avant d'installer la voix gratuite (il faudra l'installer pour qu'elle lise les vidéos)
  python3 outils/voix_libre.py <dossier de la vidéo> [--voix <id>]
        -> fabrique voix.mp3 (c'est outils/voix.py qui l'appelle quand la voix de la chaîne est une voix gratuite)

Une voix gratuite garde exactement le même timbre d'une vidéo à l'autre : chaque vidéo est lue « à la manière de » sa voix de
référence (copie complète : la référence et son texte). Chaque morceau fabriqué est réécouté par la transcription (gratuite) et
refait s'il manque des mots. Une seule voix gratuite se fabrique à la fois sur l'ordinateur (les autres attendent leur tour).
Dans les fichiers, une voix gratuite garde « moteur: qwen » : c'est son nom d'origine, gardé pour les chaînes déjà faites.
"""
import json, os, re, sys, time, pathlib, subprocess, shutil, unicodedata, difflib

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme

D = RACINE / 'donnees'
FICHIER = D / 'voix-libre.json'
WIN = sys.platform.startswith('win')
MAC = sys.platform == 'darwin'
MODELE = 'openbmb/VoxCPM2'
TAILLE_GO = 4.9
MOTEUR = 'voxcpm2'   # écrit dans donnees/voix-libre.json : une installation d'avant 2.81 (Qwen) se refait toute seule
# les 30 langues de VoxCPM2 (fiche du modèle) : il reconnaît la langue dans le texte, sans qu'on la lui dise
LANGUES = {'fr': 'français', 'en': 'anglais', 'es': 'espagnol', 'de': 'allemand', 'it': 'italien', 'pt': 'portugais',
           'nl': 'néerlandais', 'da': 'danois', 'sv': 'suédois', 'no': 'norvégien', 'fi': 'finnois', 'pl': 'polonais',
           'ru': 'russe', 'el': 'grec', 'tr': 'turc', 'ar': 'arabe', 'he': 'hébreu', 'hi': 'hindi', 'zh': 'chinois',
           'ja': 'japonais', 'ko': 'coréen', 'vi': 'vietnamien', 'th': 'thaï', 'id': 'indonésien', 'ms': 'malais',
           'tl': 'tagalog', 'km': 'khmer', 'lo': 'lao', 'my': 'birman', 'sw': 'swahili'}
CARTE_MIN_GO = 8       # en dessous, la carte est trop petite (le modèle en demande environ 8) : le processeur fait le travail
# la lecture : 30 étapes de calcul. À 10, la voix sonnait robotique (écoute du propriétaire, 5 décembre 2026) ; à 30, elle
# reste plus rapide que Qwen sur un processeur (essai du 5 décembre 2026 : environ 7 s de calcul par seconde de voix, contre 12)
PAS = 30
# Sur un ordinateur lent, 10 étapes : deux fois moins de calcul. Le propriétaire a réécouté le 6 décembre 2026 six phrases de trois
# voix prêtes, à 30 et à 10 étapes : « tout est dit correctement et pas de changement entre 30 et 10 » (le 5 décembre, une écoute
# à 10 lui avait paru robotique) ; les ordinateurs rapides gardent donc 30, les lents passent à 10. Lent = au moins 12 s de calcul
# par seconde de voix, mesurées à 30 étapes à l'installation (la voix y prenait plus de 10 minutes par vidéo).
PAS_RAPIDE = 10
LENT = 12
_pas_force = None
GUIDAGE = 2.0


def pas_lecture():
    """le nombre d'étapes de calcul de la voix sur cet ordinateur : 30, ou 10 sur un ordinateur lent"""
    if _pas_force: return _pas_force
    f = os.environ.get('CLAP_VOIX_PAS', '')
    if f.isdigit() and 4 <= int(f) <= 50: return int(f)
    try: v = float(lire_etat().get('vitesse') or 0)
    except Exception: v = 0
    return PAS_RAPIDE if v >= LENT else PAS
# les anciennes voix gratuites, retirées du disque une fois VoxCPM2 prêt (environ 11 Go rendus)
ANCIENS_MODELES = ['Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', 'Qwen/Qwen3-TTS-12Hz-1.7B-Base', 'Qwen/Qwen3-TTS-12Hz-0.6B-Base', 'ResembleAI/chatterbox']
PY_SECOURS = RACINE / 'systeme' / 'python-secours'


# ——— l'état, partagé avec le serveur (donnees/voix-libre.json) ———
def lire_etat():
    try: return json.loads(FICHIER.read_text(encoding='utf-8'))
    except Exception: return {}


def ecrire_etat(**k):
    e = lire_etat(); e.update(k); e['maj'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    D.mkdir(exist_ok=True); t = FICHIER.with_suffix('.tmp')
    t.write_text(json.dumps(e, ensure_ascii=False, indent=1), encoding='utf-8'); os.replace(t, FICHIER)
    return e


def prete():
    e = lire_etat(); return e.get('etat') == 'prete' and e.get('moteur') == MOTEUR


def ancienne():
    """une voix gratuite d'avant 2.81 (Qwen) installée : elle se remplace toute seule par VoxCPM2"""
    e = lire_etat(); return e.get('etat') == 'prete' and e.get('moteur') != MOTEUR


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
    """la carte NVIDIA la plus forte : {nom, memoire_go}, ou None"""
    exe = shutil.which('nvidia-smi')
    if not exe and WIN:
        for p in (r'C:\Windows\System32\nvidia-smi.exe', r'C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe'):
            if os.path.exists(p): exe = p; break
    if not exe: return None
    try:
        o = subprocess.run([exe, '--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=15).stdout
        L = [(x.split(',')[0].strip(), float(x.split(',')[1])) for x in o.strip().splitlines() if ',' in x]
        if not L: return None
        n, m = max(L, key=lambda y: y[1]); return {'nom': n, 'memoire_go': round(m / 1024, 1)}
    except Exception: return None


def materiel():
    """le choix pour cet ordinateur : la carte NVIDIA si elle est assez forte, sinon le processeur"""
    c, ram, coeurs = carte_nvidia(), memoire_vive_go(), os.cpu_count() or 2
    sur_carte = bool(c and c['memoire_go'] >= CARTE_MIN_GO)
    taille = round(TAILLE_GO + (2.5 if sur_carte else 0.8), 1)
    if sur_carte: estimation = 'Avec ta carte graphique : quelques secondes à une minute par vidéo.'
    else:
        estimation = ('Sur le processeur (ta carte graphique est trop petite pour aller plus vite) : ' if c else 'Sur le processeur : ') + \
                     'environ 3 à 8 minutes pour une vidéo de 40 secondes, selon l’ordinateur. Je le mesure à la fin de l’installation.'
    pb = None
    # depuis 2.86, le mode petite mémoire (chargement_petite_memoire) fait tourner la voix avec environ 1 Go de mémoire propre :
    # la limite passe de 7,5 Go (un ordinateur de 8 Go, qui en affiche souvent 7,4, était refusé) à 3,5 Go
    if ram is not None and ram < 3.5:
        pb = f'Cet ordinateur a {ram:g} Go de mémoire vive : il en faut au moins 4 pour la voix gratuite.'
    elif ram is not None and ram < 12 and not sur_carte:
        estimation += ' Avec la mémoire de cet ordinateur, la voix lit son modèle sur le disque (mode petite mémoire) : ça peut prendre un peu plus de temps.'
    return {'appareil': 'carte' if sur_carte else 'processeur', 'carte': c, 'ram_go': ram, 'coeurs': coeurs, 'modele': MODELE,
            'taille_go': taille, 'estimation': estimation, 'impossible': pb}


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


def _telecharger(nom, de, a, noter=None):
    """télécharge un modèle (reprend où il s'était arrêté) en montrant l'avancement, de « de » à « a » pour cent"""
    import threading
    from huggingface_hub import snapshot_download, constants
    attendu = TAILLE_GO * 2**30
    dossier = pathlib.Path(constants.HF_HUB_CACHE) / ('models--' + nom.replace('/', '--'))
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
    """retire du disque l'ancienne voix gratuite (Qwen) et celle des autres langues (Chatterbox) : VoxCPM2 fait tout.
    Rend le nombre de gigaoctets rendus."""
    rendu = 0
    try:
        from huggingface_hub import constants
        for nom in ANCIENS_MODELES:
            d = pathlib.Path(constants.HF_HUB_CACHE) / ('models--' + nom.replace('/', '--'))
            if d.is_dir(): rendu += _taille_dossier(d); shutil.rmtree(d, ignore_errors=True)
    except Exception: pass
    if PY_SECOURS.is_dir(): rendu += _taille_dossier(PY_SECOURS); shutil.rmtree(PY_SECOURS, ignore_errors=True)
    return round(rendu / 2**30, 1)


def installer():
    M = materiel()
    if M['impossible']:
        ecrire_etat(etat='impossible', erreur=M['impossible'], **{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'taille_go', 'estimation')})
        print(M['impossible']); sys.exit(2)
    ecrire_etat(etat='installation', moteur=MOTEUR, pid=os.getpid(), erreur=None, etape='Je prépare', pourcent=1, debut=time.strftime('%Y-%m-%dT%H:%M:%S'),
                remplace=bool(ancienne()), secours=None, amelioration=None, version=None, modeles=None,
                **{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'coeurs', 'modele', 'taille_go', 'estimation')})
    try:
        index = [] if MAC else ['--index-url', 'https://download.pytorch.org/whl/' + ('cu126' if M['appareil'] == 'carte' else 'cpu')]
        _pip(['torch', 'torchaudio'] + index, 'J’installe le moteur de calcul', 3)
        _pip(['transformers>=4.57,<5', 'einops', 'safetensors', 'pydantic', 'tqdm', 'librosa', 'soundfile', 'onnxruntime', 'huggingface_hub'],
             'J’installe les outils de la voix', 12)
        # sans ses dépendances : VoxCPM2 n'a besoin à la lecture que des outils ci-dessus (ses autres dépendances servent à son
        # entraînement et à sa page de démonstration, plusieurs gigaoctets inutiles ici)
        _pip(['--no-deps', 'voxcpm==2.0.3'], 'J’installe la voix', 18)
        ecrire_etat(etape='Je télécharge la voix')
        _telecharger(MODELE, 20, 92)
        ecrire_etat(etape='Je fais un essai et je mesure la vitesse (quelques minutes sur un ordinateur sans carte graphique)', pourcent=93, etat='essai')
        v = essai()
        go = retirer_anciens()
        ecrire_etat(etat='prete', etape='Prête', pourcent=100, vitesse=v, vitesse_lecture=None, pid=None, rendu_go=go, fin=time.strftime('%Y-%m-%dT%H:%M:%S'))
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


def essai():
    """crée une petite voix d'essai, la copie sur une autre phrase, et mesure le temps de calcul par seconde de voix"""
    E = D / 'voix-libre-essai'; E.mkdir(parents=True, exist_ok=True)
    # depuis 2.88, l'essai lit une voix prête de Clap au lieu d'en créer une d'abord : une seule voix à calculer, deux fois moins
    # long sur un ordinateur lent (l'installation semblait bloquée à 93 %)
    C = CATALOGUE / 'q-conteur'
    if (C / 'reference.flac').exists() and (C / 'reference.txt').exists():
        w, sr = lire_wav(C / 'reference.flac'); ecrire_wav(E / 'reference.wav', w, sr)
        phrase = (C / 'reference.txt').read_text(encoding='utf-8').strip()
    else:
        phrase = 'Bonjour, je suis la voix gratuite de Clap. Je raconte tes histoires, directement sur ton ordinateur.'
        wav, sr = generer_design(phrase, "Voix d'homme française, chaleureuse et posée, ton de conteur.")
        ecrire_wav(E / 'reference.wav', wav, sr)
    global _pas_force
    t = time.time(); _pas_force = PAS   # la vitesse se mesure toujours à 30 étapes : c'est elle qui dit si l'ordinateur est lent
    try: w2, sr2 = generer_copie(['Et voici la même voix, sur une autre phrase, pour vérifier que tout marche.'], E / 'reference.wav', phrase)[0]
    finally: _pas_force = None
    return round((time.time() - t) / max(0.5, len(w2) / sr2), 1)


# ——— le modèle ———
_modele = None


def _chemin():
    if os.environ.get('CLAP_VOXCPM_DOSSIER'): return os.environ['CLAP_VOXCPM_DOSSIER']   # pour les essais du vendeur (modèle déjà là)
    from huggingface_hub import snapshot_download
    try: return snapshot_download(MODELE, local_files_only=True)
    except Exception: return snapshot_download(MODELE)


def chargement_leger():
    """VoxCPM2 chargé morceau par morceau : ses poids naissent directement dans leur précision finale, puis sont remplis un
    par un depuis le fichier. La façon d'origine construisait tout en grande précision (environ 9 Go) avant de réduire, puis
    lisait le fichier entier d'un coup : 10,2 Go de mémoire au plus fort, contre 5,6 Go ici (mesuré le 5 décembre 2026), pour
    exactement le même son. Un ordinateur de 8 Go manquait de mémoire (« not enough memory »). En cas de souci, la façon
    d'origine reprend la main."""
    import torch
    from voxcpm.model import voxcpm2 as V
    from safetensors import safe_open
    origine = V.VoxCPM2Model.from_local
    if getattr(origine, '_clap_leger', False): return
    def from_local(cls, path, optimize=True, training=False, device=None, lora_config=None):
        if training or lora_config is not None:
            return origine.__func__(cls, path, optimize=optimize, training=training, device=device, lora_config=lora_config)
        try:
            with open(os.path.join(path, 'config.json'), 'r', encoding='utf-8') as f: config = V.VoxCPMConfig.model_validate_json(f.read())
            tokenizer = V.LlamaTokenizerFast.from_pretrained(path)
            avc = getattr(config, 'audio_vae_config', None)
            audio_vae = V.AudioVAEV2(config=avc) if avc else V.AudioVAEV2()
            lm = V.get_dtype(config.dtype); avant = torch.get_default_dtype()
            torch.set_default_dtype(lm)
            try: model = cls(config, tokenizer, audio_vae, None, device=device)
            finally: torch.set_default_dtype(avant)
            model = model.to(lm); model.audio_vae = model.audio_vae.to(torch.float32)
            cibles = model.state_dict()
            def verser(cle, t):
                if cle in cibles:
                    with torch.no_grad(): cibles[cle].copy_(t)
            st = os.path.join(path, 'audiovae.safetensors')
            if os.path.exists(st):
                with safe_open(st, framework='pt', device='cpu') as f:
                    for k in f.keys(): verser('audio_vae.' + k, f.get_tensor(k))
            else:
                ck = torch.load(os.path.join(path, 'audiovae.pth'), map_location='cpu', weights_only=True, mmap=True)
                for k, t in ck.get('state_dict', ck).items(): verser('audio_vae.' + k, t)
                del ck
            with safe_open(os.path.join(path, 'model.safetensors'), framework='pt', device='cpu') as f:
                for k in f.keys(): verser(k, f.get_tensor(k))
            return model.to(model.device).eval().optimize(disable=not optimize)
        except MemoryError: raise
        except Exception as e:
            if MANQUE_MEMOIRE.search(str(e)): raise
            import gc; gc.collect()
            return origine.__func__(cls, path, optimize=optimize, training=training, device=device, lora_config=lora_config)
    from_local._clap_leger = True
    V.VoxCPM2Model.from_local = classmethod(from_local)


def memoire_go():
    """(mémoire totale, mémoire libre) de l'ordinateur, en Go ; (None, None) si on ne sait pas la lire"""
    try:
        if os.name == 'nt':
            import ctypes
            class M(ctypes.Structure):
                _fields_ = [('dwLength', ctypes.c_ulong), ('dwMemoryLoad', ctypes.c_ulong), ('ullTotalPhys', ctypes.c_ulonglong),
                            ('ullAvailPhys', ctypes.c_ulonglong), ('ullTotalPageFile', ctypes.c_ulonglong), ('ullAvailPageFile', ctypes.c_ulonglong),
                            ('ullTotalVirtual', ctypes.c_ulonglong), ('ullAvailVirtual', ctypes.c_ulonglong), ('ullAvailExtendedVirtual', ctypes.c_ulonglong)]
            m = M(); m.dwLength = ctypes.sizeof(M)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)): return m.ullTotalPhys / 1e9, m.ullAvailPhys / 1e9
        elif os.path.exists('/proc/meminfo'):
            I = {l.split(':')[0]: int(l.split()[1]) * 1024 for l in open('/proc/meminfo') if ':' in l}
            return I['MemTotal'] / 1e9, I.get('MemAvailable', I.get('MemFree', 0)) / 1e9
        elif sys.platform == 'darwin':
            total = int(subprocess.run(['sysctl', '-n', 'hw.memsize'], capture_output=True, text=True, timeout=5).stdout.strip())
            return total / 1e9, None
    except Exception: pass
    return None, None


def petite_memoire_voulue():
    """Le mode « petite mémoire » seulement pour les ordinateurs qui en manquent : moins de 12 Go en tout, ou moins de 7 Go
    libres au moment de charger la voix. Les autres gardent le chargement habituel (un peu plus rapide)."""
    f = os.environ.get('CLAP_VOIX_PETITE_MEMOIRE')
    if f in ('0', '1'): return f == '1'
    total, libre = memoire_go()
    return (total is not None and total < 12) or (libre is not None and libre < 7)


def grande_precision_voulue():
    """Sur le processeur, la voix se calcule en grande précision (float32) quand l'ordinateur a assez de mémoire : les processeurs
    des ordinateurs personnels n'ont pas d'instructions pour la précision réduite (bf16), ils l'imitent, et c'est lent. Mesuré le
    6 décembre 2026 sur un processeur de portable imité (AVX2, comme celui du propriétaire) : 148,5 s de calcul par seconde de
    voix en bf16, 97,7 en float32 (30 pas) ; puis, voix copiée à 10 pas : 18,5 contre 9,5, deux fois plus vite. La voix occupe
    alors 10,7 Go au lieu de 6 (13,6 Go au plus fort pendant le chargement, contre 10,8) : il faut 15 Go en tout et 12 Go
    libres. CLAP_VOIX_PRECISION = "bf16" ou "f32" force le choix."""
    f = (os.environ.get('CLAP_VOIX_PRECISION') or '').lower()
    if f in ('bf16', 'f32'): return f == 'f32'
    total, libre = memoire_go()
    return total is not None and total >= 15 and (libre is None or libre >= 12)


def precision(grande):
    """règle la précision du modèle avant son chargement : grande (float32) ou celle d'origine (bf16)"""
    import torch
    from voxcpm.model import voxcpm2 as V
    origine = getattr(V, '_clap_get_dtype', None) or V.get_dtype
    V._clap_get_dtype = origine
    V.get_dtype = (lambda d: torch.float32 if str(d).lower() in ('bfloat16', 'bf16', 'float16', 'fp16') else origine(d)) if grande else origine


def chargement_petite_memoire():
    """VoxCPM2 lu directement dans son fichier, sans le recopier en mémoire : ses poids sont déjà rangés dans leur précision
    finale (bf16), le modèle naît vide (« meta ») et chaque poids devient une simple fenêtre sur le fichier. L'ordinateur ne
    garde en mémoire que les morceaux qu'il lit, et peut les relâcher s'il en manque : environ 1,2 Go de mémoire propre au plus
    fort, contre 5,6 Go pour le chargement habituel (mesuré le 5 décembre 2026), avec les mêmes poids, donc le même son. Seuls
    les petits tableaux de calcul des positions (« rope », environ 100 Mo) sont fabriqués en mémoire, comme d'habitude."""
    import json, struct
    import numpy as np, torch
    from voxcpm.model import voxcpm2 as V
    from voxcpm.modules.minicpm4 import model as MM
    def from_local(cls, path, optimize=True, training=False, device=None, lora_config=None):
        with open(os.path.join(path, 'config.json'), 'r', encoding='utf-8') as f: config = V.VoxCPMConfig.model_validate_json(f.read())
        tokenizer = V.LlamaTokenizerFast.from_pretrained(path)
        avc = getattr(config, 'audio_vae_config', None)
        rope_init = MM.MiniCPMLongRoPE.__init__
        def rope_cpu(self, *a, **k):
            with torch.device('cpu'): rope_init(self, *a, **k)
        MM.MiniCPMLongRoPE.__init__ = rope_cpu
        lm = V.get_dtype(config.dtype); avant = torch.get_default_dtype()
        try:
            with torch.device('meta'):
                audio_vae = V.AudioVAEV2(config=avc) if avc else V.AudioVAEV2()
                torch.set_default_dtype(lm)
                model = cls(config, tokenizer, audio_vae, None, device=device)
        finally:
            torch.set_default_dtype(avant); MM.MiniCPMLongRoPE.__init__ = rope_init
        poids = {}
        f = os.path.join(path, 'model.safetensors')
        with open(f, 'rb') as h: n = struct.unpack('<Q', h.read(8))[0]; tete = json.loads(h.read(n))
        brut = np.memmap(f, dtype=np.uint8, mode='r')
        T = {'BF16': (np.uint16, torch.bfloat16), 'F16': (np.float16, None), 'F32': (np.float32, None)}
        for k, v in tete.items():
            if k == '__metadata__': continue
            a, b = v['data_offsets']; npd, vue = T[v['dtype']]
            t = torch.from_numpy(brut[8 + n + a: 8 + n + b].view(npd).reshape(v['shape']))
            t = t.view(vue) if vue is not None else t
            poids[k] = t if t.dtype == lm else t.to(lm)
        st = os.path.join(path, 'audiovae.safetensors')
        if os.path.exists(st):
            from safetensors import safe_open
            with safe_open(st, framework='pt', device='cpu') as g:
                for k in g.keys(): poids['audio_vae.' + k] = g.get_tensor(k).float()
        else:
            ck = torch.load(os.path.join(path, 'audiovae.pth'), map_location='cpu', weights_only=True, mmap=True)
            for k, t in ck.get('state_dict', ck).items(): poids['audio_vae.' + k] = t.float()
        model.load_state_dict(poids, strict=False, assign=True)
        # comme le chargement habituel (« model.to(précision) ») : les tableaux de calcul hors du fichier passent en bf16, sauf
        # ceux du décodeur audio, qui reste en grande précision ; sans cela le son changerait un peu
        for nom, mod in model.named_modules():
            if nom == 'audio_vae' or nom.startswith('audio_vae.'): continue
            for b, t in list(mod._buffers.items()):
                if t is not None and t.is_floating_point() and t.dtype != lm and f'{nom}.{b}'.lstrip('.') not in poids: mod._buffers[b] = t.to(lm)
        vides = [x for x, p in list(model.named_parameters()) + list(model.named_buffers()) if p.is_meta]
        if vides: raise RuntimeError('poids absents du fichier : ' + ', '.join(vides[:5]))
        return model.eval().optimize(disable=not optimize)
    from_local._clap_petite = True
    V.VoxCPM2Model.from_local = classmethod(from_local)


MANQUE_MEMOIRE = re.compile(r'not enough memory|DefaultCPUAllocator|out of memory|MemoryError|Unable to allocate|bad_alloc', re.I)
MSG_MEMOIRE = ('Ton ordinateur n’a plus assez de mémoire libre pour la voix gratuite, même en mode petite mémoire (il lui faut '
               'environ 2 Go libres). Ferme les autres programmes ouverts (navigateur, jeux, montage…), puis réessaie.')


def charger():
    """VoxCPM2, chargé une fois : il crée les voix d'après une description et lit les textes avec une voix déjà créée"""
    global _modele
    if _modele is not None: return _modele
    import warnings; warnings.filterwarnings('ignore')
    os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1'); os.environ.setdefault('TRANSFORMERS_VERBOSITY', 'error')
    import io, contextlib
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        import torch
        from voxcpm import VoxCPM
        E = lire_etat()
        if E.get('appareil') == 'carte' and torch.cuda.is_available(): appareil = 'cuda'
        else:
            # le processeur, aussi sur Mac : le seul chemin essayé (la puce graphique du Mac n'a pas été essayée)
            appareil = 'cpu'; torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
        # VoxCPM2 lit la voix à copier avec torchaudio.load, qui demande torchcodec (et les bibliothèques de ffmpeg) depuis
        # torchaudio 2.9 : sans lui, copier une voix échouait. La lecture passe donc par soundfile, déjà installé.
        import torchaudio, soundfile
        def _lire_son(f, *a, **k):
            w, sr = soundfile.read(str(f), dtype='float32', always_2d=True)
            return torch.from_numpy(w.T.copy()), sr
        torchaudio.load = _lire_son
        petite = appareil == 'cpu' and petite_memoire_voulue()
        grande = appareil == 'cpu' and not petite and grande_precision_voulue()
        if appareil == 'cpu':
            try: chargement_petite_memoire() if petite else chargement_leger()
            except Exception: pass
        try: precision(grande)
        except Exception: grande = False
        try: _modele = VoxCPM(voxcpm_model_path=_chemin(), enable_denoiser=False, optimize=False, device=appareil)
        except Exception as e:
            if appareil != 'cpu' or not MANQUE_MEMOIRE.search(f'{type(e).__name__} {e}'): raise
            import gc; gc.collect()
            if grande:
                # la grande précision demande trop de mémoire en ce moment : la précision d'origine, comme avant 2.89
                grande = False; precision(False)
                try: _modele = VoxCPM(voxcpm_model_path=_chemin(), enable_denoiser=False, optimize=False, device=appareil)
                except Exception as e2:
                    if petite or not MANQUE_MEMOIRE.search(f'{type(e2).__name__} {e2}'): raise
                    gc.collect(); chargement_petite_memoire(); petite = True
                    _modele = VoxCPM(voxcpm_model_path=_chemin(), enable_denoiser=False, optimize=False, device=appareil)
            else:
                # la mémoire a manqué quand même (beaucoup de programmes ouverts) : on réessaie en lisant la voix dans son fichier
                if petite: raise
                chargement_petite_memoire(); petite = True
                _modele = VoxCPM(voxcpm_model_path=_chemin(), enable_denoiser=False, optimize=False, device=appareil)
        _modele._clap_precision = 'float32' if grande else 'bf16'
    return _modele


def _calculer(**k):
    import io, contextlib, numpy as np
    m = charger()
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        w = m.generate(cfg_value=GUIDAGE, inference_timesteps=pas_lecture(), **k)
    return np.asarray(w, dtype='float32'), m.tts_model.sample_rate


def generer_design(texte, description):
    """une voix nouvelle, d'après sa description (entre parenthèses au début du texte, comme le veut VoxCPM2)"""
    d = re.sub(r'[()]', ' ', str(description or '')).strip()
    return _calculer(text=f'({d}){texte}')


def generer_copie(textes, reference, texte_reference):
    """lit chaque texte avec la voix de référence (copie complète : la référence et son texte) ; rend [(audio, frequence), …]"""
    r = str(reference_prete(reference))
    return [_calculer(text=t, prompt_wav_path=r, prompt_text=texte_reference, reference_wav_path=r) for t in textes]


def ecrire_wav(f, wav, sr):
    import soundfile as sf
    pathlib.Path(f).parent.mkdir(parents=True, exist_ok=True); sf.write(str(f), wav, sr)


def lire_wav(f):
    import soundfile as sf, numpy as np
    w, sr = sf.read(str(f), dtype='float32', always_2d=False)
    if getattr(w, 'ndim', 1) > 1: w = w.mean(axis=1)
    return np.asarray(w, dtype='float32'), sr


def rogner(w, sr, seuil=0.012, marge=0.06):
    """retire le silence au début et à la fin"""
    import numpy as np
    if not len(w): return w
    pas = max(1, int(sr * 0.02)); n = len(w) // pas
    if n < 2: return w
    e = np.sqrt(np.mean(np.square(w[:n * pas].reshape(n, pas)), axis=1))
    i = np.where(e > seuil)[0]
    if not len(i): return w
    a = max(0, i[0] * pas - int(sr * marge)); b = min(len(w), (i[-1] + 1) * pas + int(sr * marge))
    return w[a:b]


def vers_mp3(wav, mp3, debit='192k'):
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(wav), '-b:a', debit, str(mp3)], check=True, timeout=300)


# ——— la réécoute : la transcription (déjà installée avec Clap) dit si tous les mots sont là ———
_whisper = None


def mots(t):
    t = unicodedata.normalize('NFKD', str(t or '').lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    return re.findall(r'[a-z0-9]+', t)


def entendu(w, sr, code_langue):
    global _whisper
    import numpy as np
    if _whisper is False: return None
    try:
        if _whisper is None:
            from faster_whisper import WhisperModel
            try: _whisper = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
            except Exception: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
        x = w if sr == 16000 else __import__('librosa').resample(np.asarray(w, dtype='float32'), orig_sr=sr, target_sr=16000)
        s, _ = _whisper.transcribe(np.asarray(x, dtype='float32'), language=code_langue, beam_size=1)
        return ' '.join(y.text for y in s)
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


GENRE = RACINE / 'voix-gratuites' / 'genre'   # reconnaître une voix d'homme ou de femme (empreinte de voix + 20 voix connues)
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


def ecart_genre(w, sr):
    """> 0 : la voix sonne comme une femme, < 0 : comme un homme (écart d'empreinte avec les voix connues de Clap) ; None si
    l'outil manque. Sur les 20 voix du catalogue : 20 bonnes réponses, écarts de 0,12 à 0,58 (essai du 1er décembre 2026)."""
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
        e = _empreinte.run(None, {_empreinte.get_inputs()[0].name: f[None]})[0][0]; e = e / np.linalg.norm(e)
        C = json.loads((GENRE / 'centres.json').read_text(encoding='utf-8'))
        return float(e @ np.array(C['femme']) - e @ np.array(C['homme']))
    except Exception:
        return None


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


def bon_morceau(fabriquer, texte, code_langue, essais=3, seuil=0.88, genre=None):
    """fabrique un morceau, le réécoute, le refait (jusqu'à 3 fois en tout) s'il manque des mots ou si sa durée est anormale ;
    garde le meilleur. Rend (audio, frequence, note sur 1, nombre d'essais)."""
    meilleur = None
    for k in range(essais):
        w, sr = fabriquer()
        w = rogner(w, sr); d = len(w) / sr
        vitesse = len(texte) / max(d, 0.1)
        note = ressemblance(texte, entendu(w, sr, code_langue))
        if not 6 <= vitesse <= 32: note = min(note, 0.5)   # trop lent (blancs, bégaiements) ou trop rapide (mots avalés)
        if genre and not bon_genre(genre, w, sr): note = min(note, 0.3)   # une voix d'homme qui sonne comme une femme, ou l'inverse
        if meilleur is None or note > meilleur[2]: meilleur = (w, sr, note, k + 1)
        if note >= seuil: break
    return meilleur


# ——— les textes ———
def nettoyer(t):
    """le texte joué sans ses indications de jeu entre crochets (elles servent à ElevenLabs), et sans parenthèses : VoxCPM2
    prendrait des parenthèses au début d'un morceau pour une consigne de voix et ne les dirait pas (elles deviennent une pause)"""
    t = re.sub(r'\[[^\]]*\]', ' ', str(t or ''))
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
    # l'ancienne référence et sa copie préparée partent : sinon le modèle copierait encore l'ancienne voix
    for f in ('reference.wav', 'reference-prete.wav', 'reference.flac-prete.wav'): (V / f).unlink(missing_ok=True)
    for f in ('reference.flac', 'reference.txt', 'extrait.mp3'): shutil.copyfile(S / f, V / f)
    (V / 'voix.json').write_text(json.dumps({'moteur': 'qwen', 'id': vid, 'nom': x['nom'], 'description': x['description'],
                                             'pour': x.get('pour'), 'langue': x.get('langue', 'fr'), 'genre': x.get('genre'), 'catalogue': True, 'modele': MOTEUR}, ensure_ascii=False, indent=1), encoding='utf-8')
    return {'id': vid, 'nom': x['nom'], 'description': x['description'], 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True}


def a_renouveler(compte, vid):
    """'catalogue' : une voix prête de Clap faite avant 2.81 (sa nouvelle version se copie, sans calcul) ; 'copie' : une voix
    créée ou la propre voix du client, faite avant 2.81 (son extrait se refait avec la nouvelle voix, d'après sa référence) ;
    None : déjà à jour"""
    x = fiche(compte, vid)
    if not x or x.get('moteur') != 'qwen': return None
    cree = not x.get('propre') and (x.get('description') or '').strip()
    # 2.82 recopiait les voix créées (le timbre de l'ancienne voix restait) : 2.83 les refait
    if x.get('modele') == MOTEUR and not (x.get('renouvelee') and cree and not x.get('refaite') and not x.get('catalogue')): return None
    if not x.get('propre') and not x.get('cree') and any(y['id'] == vid for y in catalogue()): return 'catalogue'
    return 'copie'


def renouveler(seul=None, catalogue_seulement=False):
    """passe toutes les voix gratuites des chaînes à la nouvelle voix (2.81), sans changer leur nom : les voix prêtes de Clap
    reprennent leur nouvelle version ; les voix créées sont refaites par la nouvelle voix d'après leur description, et la
    propre voix du client d'après son enregistrement. Une ligne JSON par voix."""
    comptes = sorted(p.name for p in (D / 'comptes').iterdir() if p.is_dir()) if (D / 'comptes').is_dir() else []
    for compte in comptes:
        if seul and compte != seul: continue
        dv = D / 'comptes' / compte / 'voix'
        for V in sorted(dv.iterdir()) if dv.is_dir() else []:
            renouveler_une(compte, V.name, catalogue_seulement)


def renouveler_une(compte, vid, catalogue_seulement=False):
    """une voix de la chaîne encore faite par l'ancienne voix gratuite (Qwen) passe à la nouvelle. Vrai si elle est à jour."""
    import shutil as _sh
    quoi = a_renouveler(compte, vid)
    if not quoi: return True
    V = dossier_voix(compte, vid)
    if quoi == 'catalogue':
        ranger_catalogue(compte, vid); print(json.dumps({'compte': compte, 'voix': vid, 'fait': 'catalogue'}), flush=True); return True
    if catalogue_seulement or not prete(): return False
    try:
        systeme.tour('voix', f'renouveler {compte} {vid}')
        x = fiche(compte, vid)
        nouvelle = not x.get('propre') and (x.get('description') or '').strip()
        if not nouvelle and not preparer_voix(compte, vid): print(json.dumps({'compte': compte, 'voix': vid, 'fait': 'impossible'}), flush=True); return False
        for f in V.glob('*-prete.wav'): f.unlink(missing_ok=True)
        ref = reference_de(V)
        txt = (V / 'reference.txt').read_text(encoding='utf-8').strip() if (V / 'reference.txt').exists() else ''
        code = x.get('langue') or langue_de(compte=compte)
        phrase = nettoyer(x.get('phrase') or ('Salut, c’est moi. À partir de maintenant, c’est avec ma voix que Clap raconte les histoires de ma chaîne.'
                                              if x.get('propre') and code == 'fr' else txt) or
                          'Bonjour ! À partir de maintenant, c’est moi qui raconte les histoires de ta chaîne. Installe-toi bien, on commence.')
        g = x.get('genre') if x.get('genre') in ('homme', 'femme') else genre_de(x.get('description') or '')
        A = V / 'avant-2.81'; A.mkdir(exist_ok=True)   # l'ancienne voix, rangée (jamais effacée)
        for f in ('extrait.mp3', 'reference.wav', 'reference.flac', 'reference.txt'):
            if (V / f).exists() and not (A / f).exists(): _sh.copyfile(V / f, A / f)
        if nouvelle:
            # une voix créée (atelier, troupe, sur mesure) : refaite entièrement par la nouvelle voix, d'après sa
            # description et sa phrase. La copier aurait gardé le timbre de l'ancienne (le propriétaire, 5 décembre
            # 2026 : « c'est toujours les voix de qwen, je n'en veux plus du tout »)
            w, sr, note, n = bon_morceau(lambda: generer_design(phrase, consigne(x['description'], g)), phrase, code, essais=5 if g else 3, genre=g)
            for f in ('reference.flac',): (V / f).unlink(missing_ok=True)
            ecrire_wav(V / 'reference.wav', w, sr); (V / 'reference.txt').write_text(phrase, encoding='utf-8')
            x['phrase'] = phrase; x['refaite'] = True
        else:
            # la propre voix du client : copiée sur son enregistrement, comme à sa création
            w, sr, note, n = bon_morceau(lambda: generer_copie([phrase], ref, txt)[0], phrase, code, genre=g)
        for f in V.glob('*-prete.wav'): f.unlink(missing_ok=True)
        ecrire_wav(V / 'extrait.wav', w, sr); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
        x['modele'] = MOTEUR; x['renouvelee'] = time.strftime('%Y-%m-%d')
        (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
        print(json.dumps({'compte': compte, 'voix': vid, 'fait': 'copie', 'note': round(note, 2)}), flush=True)
        return True
    except Exception as e:
        print(json.dumps({'compte': compte, 'voix': vid, 'fait': 'erreur', 'detail': str(e)[-300:]}), flush=True)
        return False
    finally:
        systeme.rendre_tour('voix')   # une vidéo qui attend sa voix passe entre deux voix renouvelées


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
              "La voix gratuite passe à sa nouvelle version (gratuit, une seule fois) : elle sera prête dans quelques minutes "
              "(Coulisses › La voix)."); sys.exit(7)


def langue_ok(code):
    if code not in LANGUES:
        print(f'La voix gratuite ne parle pas cette langue ({code}) : choisis une voix ElevenLabs pour cette chaîne.'); sys.exit(8)


def creer(compte, vid, nom, description, phrase, genre=None):
    verifier_pret()
    if not re.fullmatch(r'q-[a-z0-9-]{2,40}', vid): print('Identifiant de voix gratuite : « q- » suivi de lettres, chiffres ou tirets.'); sys.exit(1)
    if not (D / 'comptes' / compte).is_dir(): print('Compte inconnu :', compte); sys.exit(1)
    code = langue_de(compte=compte); langue_ok(code)
    phrase = nettoyer(phrase)
    if len(phrase) < 60: print('La phrase de l’extrait doit faire au moins 60 caractères (une dizaine de secondes de voix).'); sys.exit(1)
    systeme.tour('voix', f'creer {compte} {vid}')
    g = genre if genre in ('homme', 'femme') else genre_de(description)
    w, sr, note, n = bon_morceau(lambda: generer_design(phrase, consigne(description, g)), phrase, code, essais=5 if g else 3, genre=g)
    if g and not bon_genre(g, w, sr):
        print(f'Je n’ai pas réussi à faire sonner cette voix comme une voix {"d’homme" if g == "homme" else "de femme"} en 5 essais : '
              'rien n’est gardé ; réécris la description (le genre d’abord, puis le timbre et le ton) et relance.'); sys.exit(10)
    # la création est rare et la voix servira à toutes les vidéos : le client l'écoute avant de la prendre
    V = dossier_voix(compte, vid)
    ecrire_wav(V / 'reference.wav', w, sr); vers_mp3(V / 'reference.wav', V / 'extrait.mp3', '160k')
    (V / 'reference.txt').write_text(phrase, encoding='utf-8')
    x = {'moteur': 'qwen', 'modele': MOTEUR, 'id': vid, 'nom': nom, 'description': description, 'phrase': phrase, 'langue': code, 'genre': g,
         'note': round(note, 2), 'cree': time.strftime('%Y-%m-%d')}
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'id': vid, 'nom': nom, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True,
                      'note_lecture': round(note, 2)}, ensure_ascii=False))


def ma_voix(compte, vid, nom, fichier, phrase=None):
    verifier_pret()
    code = langue_de(compte=compte); langue_ok(code)
    if not re.fullmatch(r'q-[a-z0-9-]{2,40}', vid): print('Identifiant de voix gratuite : « q- » suivi de lettres, chiffres ou tirets.'); sys.exit(1)
    V = dossier_voix(compte, vid); V.mkdir(parents=True, exist_ok=True)
    brut = V / 'enregistrement.wav'
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(fichier), '-ac', '1', '-ar', '24000', str(brut)], check=True, timeout=120)
    w, sr = lire_wav(brut); w = rogner(w, sr)
    if len(w) / sr < 5: print('L’enregistrement est trop court : il faut au moins 5 secondes de voix (10 à 20 secondes, c’est idéal).'); sys.exit(9)
    w = w[:int(sr * 20)]   # 20 secondes suffisent : au-delà, la voix n'est pas mieux copiée
    texte = entendu(w, sr, code)
    if not texte or len(mots(texte)) < 6: print('Je n’entends pas assez de paroles dans l’enregistrement : parle normalement, près du micro, sans musique.'); sys.exit(9)
    ecrire_wav(V / 'reference.wav', w, sr); (V / 'reference.txt').write_text(texte.strip(), encoding='utf-8')
    systeme.tour('voix', f'ma voix {compte} {vid}')
    phrase = nettoyer(phrase or ('Salut, c’est moi. À partir de maintenant, c’est avec ma voix que Clap raconte les histoires de ma chaîne.' if code == 'fr' else texte.strip()))
    w2, sr2, note, n = bon_morceau(lambda: generer_copie([phrase], V / 'reference.wav', texte.strip())[0], phrase, code)
    ecrire_wav(V / 'extrait.wav', w2, sr2); vers_mp3(V / 'extrait.wav', V / 'extrait.mp3', '160k'); (V / 'extrait.wav').unlink()
    try: brut.unlink()
    except OSError: pass
    x = {'moteur': 'qwen', 'modele': MOTEUR, 'id': vid, 'nom': nom, 'description': 'Ta propre voix', 'propre': True, 'langue': code,
         'note': round(note, 2), 'cree': time.strftime('%Y-%m-%d')}
    (V / 'voix.json').write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'id': vid, 'nom': nom, 'extrait': f'voix/{vid}/extrait.mp3', 'moteur': 'qwen', 'gratuite': True, 'propre': True,
                      'note_lecture': round(note, 2)}, ensure_ascii=False))


def preparer_voix(compte, v):
    """une voix gratuite prête à lire avec VoxCPM2 : une voix prête de Clap d'avant 2.81 reprend sa nouvelle version (même nom,
    même rôle) ; une voix qui n'a qu'un extrait (la voix de base des autres langues, faite par Chatterbox avant 2.81) en tire
    sa référence et son texte (transcription). Les autres voix (créées, ou la propre voix du client) gardent leur référence :
    VoxCPM2 la copie. Rend True si la voix peut lire."""
    x = fiche(compte, v)
    if not est_gratuite(compte, v) and est_gratuite(compte, v, catalogue_aussi=True): ranger_catalogue(compte, v); x = fiche(compte, v)
    elif x and x.get('catalogue') and x.get('modele') != MOTEUR and any(y['id'] == v for y in catalogue()): ranger_catalogue(compte, v); x = fiche(compte, v)
    if not x or x.get('moteur') != 'qwen': return False
    V = dossier_voix(compte, v)
    if reference_de(V) and (V / 'reference.txt').exists(): return True
    if (V / 'extrait.mp3').exists():
        try:
            subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(V / 'extrait.mp3'), '-ac', '1', '-ar', '24000', str(V / 'reference.wav')], check=True, timeout=120)
            w, sr = lire_wav(V / 'reference.wav'); t = entendu(w, sr, x.get('langue') or langue_de(compte=compte))
            if t and len(mots(t)) >= 4: (V / 'reference.txt').write_text(t.strip(), encoding='utf-8'); return True
        except Exception: pass
    return False


# ——— la voix d'une vidéo ———
def fabriquer(dossier, voix_id):
    """voix.mp3 d'une vidéo (narration : texte_joue.txt ; sketch : dialogue.json), avec la voix gratuite voix_id"""
    import numpy as np
    dossier = pathlib.Path(dossier).resolve(); compte = dossier.parent.parent.name
    code = langue_de(dossier); langue_ok(code)
    verifier_pret()
    dia = dossier / 'dialogue.json'
    if dia.exists(): lignes = [(x['voix'], nettoyer(x['texte']), 0.3) for x in json.loads(dia.read_text(encoding='utf-8'))]
    else: lignes = [(voix_id, t, p) for t, p in morceaux(nettoyer(systeme.lire_texte(dossier / 'texte_joue.txt')))]
    for v in {x[0] for x in lignes}:
        # une voix encore faite par l'ancienne voix gratuite passe d'abord à la nouvelle : aucune vidéo ne se monte plus
        # avec l'ancienne (le propriétaire, 5 décembre 2026 : « toutes les voix qui servent au montage, je n'en veux plus de qwen »)
        if a_renouveler(compte, v) and not renouveler_une(compte, v):
            print(f'La voix « {v} » n’a pas pu passer à la nouvelle voix gratuite : je ne lis pas cette vidéo avec l’ancienne. '
                  'Rien n’a été payé.'); sys.exit(1)
    for v in {x[0] for x in lignes}:
        if not preparer_voix(compte, v):
            print(f'La voix « {v} » n’est pas une voix gratuite de cette chaîne (voix/{v}/reference manque).'); sys.exit(1)
    AV = dossier / 'voix_libre_avancement.json'   # où en est la voix, lu par la page (morceau n sur total)
    AV.unlink(missing_ok=True)   # celui d'une voix arrêtée en route ferait croire qu'elle avance pendant qu'elle attend son tour
    systeme.tour('voix', str(dossier))
    debut = time.time(); sr0 = None; parts = []; notes = []; reprises = 0
    def avance(fait): AV.write_text(json.dumps({'fait': fait, 'total': len(lignes), 'debut': debut}), encoding='utf-8')
    avance(0)
    refs = {}
    for v, t, pause in lignes:
        if not t: continue
        if v not in refs:
            V = dossier_voix(compte, v); refs[v] = (reference_de(V), systeme.lire_texte(V / 'reference.txt').strip())
        def un(v=v, t=t): return generer_copie([t], *refs[v])[0]
        w, sr, note, n = bon_morceau(un, t, code)
        sr0 = sr0 or sr; reprises += n - 1; notes.append(round(note, 2))
        parts += [fondu(np.asarray(w, dtype='float32'), sr), np.zeros(int(sr0 * pause), dtype='float32')]
        print(f'Morceau {len(notes)}/{len(lignes)} : fait' + (f' (refait {n - 1} fois)' if n > 1 else ''), flush=True)
        avance(len(notes))
    if not parts: print('Le texte est vide.'); sys.exit(1)
    tout = np.concatenate(parts); pic = float(np.max(np.abs(tout))) or 1.0
    tout = tout * min(1.0, 0.95 / pic)
    ecrire_wav(dossier / 'voix_libre.wav', tout, sr0)
    vers_mp3(dossier / 'voix_libre.wav', dossier / 'voix.mp3'); (dossier / 'voix_libre.wav').unlink()
    info = {'moteur': 'qwen', 'voix': voix_id, 'modele': MODELE, 'pas': pas_lecture(), 'appareil': lire_etat().get('appareil'),
            'precision': getattr(_modele, '_clap_precision', None),
            'duree': round(len(tout) / sr0, 1), 'calcul_s': round(time.time() - debut), 'morceaux': len(notes), 'reprises': reprises,
            'notes': notes, 'faible': [i + 1 for i, x in enumerate(notes) if x < 0.88]}
    (dossier / 'voix_libre.json').write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
    # la vitesse réelle de lecture sur cet ordinateur (2.89) : le temps prévu des prochaines voix la suit (le serveur)
    if info['duree'] >= 5:
        try: ecrire_etat(vitesse_lecture=round(info['calcul_s'] / info['duree'], 1))
        except Exception: pass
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
        x = {**{k: M[k] for k in ('appareil', 'carte', 'ram_go', 'taille_go', 'estimation', 'impossible', 'modele')}, **e}
        if e.get('etat') == 'prete' and e.get('moteur') != MOTEUR: x['etat'] = 'ancienne'   # Qwen : à remplacer (gratuit)
        print(json.dumps(x, ensure_ascii=False, indent=1)); return
    if a[0] == '--installer': installer(); return
    if a[0] == '--renouveler': renouveler(arg(a, '--compte'), '--catalogue-seulement' in a); return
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
