#!/usr/bin/env python3
"""Décortiquer les 5 meilleures (3.17, règle du propriétaire) : avant d'écrire une histoire, Clap trouve les 5 Shorts les plus
vus sur cette même histoire, les regarde vraiment, et note comment ils sont construits. Gratuit, une seule fois par histoire.

  python3 outils/decortiquer.py --chercher "<histoire>"
        -> les Shorts les plus vus de la recherche YouTube (filtre « Shorts »), avec leurs vues ; rien n'est téléchargé
  python3 outils/decortiquer.py --compte <compte> --histoire "<histoire>" [--sujet "<sujet de la carte>"] [--recherche "<autres mots>"]… [--exclure <mot>]… [--lien <lien YouTube>]… [--refaire]
        -> cherche (1 recherche par « --recherche », la première étant l'histoire elle-même), garde les 5 plus vus,
           les télécharge un par un dans un dossier provisoire, les transcrit (la transcription de Clap), détecte chaque
           changement d'image, garde une dizaine d'images clés par vidéo, puis EFFACE la vidéo aussitôt.
           Écrit donnees/comptes/<compte>/decortique/<histoire>/decortique.json et le range dans la carte de la demande.
           Déjà fait pour cette histoire : rien n'est refait (sauf --refaire).
           Depuis 3.18, les Shorts dont le titre parle de tout le sujet d'une recherche passent d'abord (« sur_le_sujet ») :
           les plus vus d'une recherche sont souvent à côté (des recettes pour « histoire du croissant »). --exclure retire
           les titres qui ont ce mot.
  python3 outils/decortiquer.py --compte <compte> --histoire "<histoire>" --verifier     -> le contrôle (complet ou non)
  python3 outils/decortiquer.py --compte <compte> --histoire "<histoire>" --tableau      -> les 5 côte à côte

Le mode conforme (3.21, audit : les conditions de YouTube interdisent de télécharger ses vidéos et de lire ses pages par un
programme) : avec --conforme, CLAP_YOUTUBE_CONFORME=1, ou donnees/conformite.json = {"youtube_sans_telechargement": true},
rien n'est téléchargé ni lu sur les pages de YouTube : avec une clé YouTube (YOUTUBE_API_KEY ou donnees/cle-youtube.txt,
l'interface officielle et gratuite), la recherche donne les Shorts les plus vus avec leur titre, leurs vues et leur durée ;
sans clé, Clap prend les liens de preuve de la carte de la demande (trouvés par une recherche sur le web). Clap remplit
ensuite « construction » à partir des titres, des durées et de ce qu'il sait de l'histoire (« conforme » = true, « repli »).

TikTok : Clap cherche sur le web « <histoire> tiktok », puis la même vidéo en Short sur YouTube, et la passe avec --lien.
Jamais Instagram ni Facebook (ils exigent une connexion). Jamais avec le compte du client : aucun cookie, aucune connexion,
aucun navigateur (un compte qui télécharge risque d'être bloqué).
Si YouTube refuse le téléchargement : repli sur les titres et les vues, écrit dans le fichier (« repli ») et dit au client.
La roue de secours (3.17) : si la recherche YouTube ne trouve aucun Short (page changée, panne), l'outil prend les liens de
preuve du sujet dans la carte de la demande (« --sujet », sinon le sujet de la carte qui correspond à l'histoire) et les
décortique à la place (« secours » = "carte"). S'il n'y a vraiment rien à regarder, il l'écrit (« aucune_video » et sa
raison) : Clap écrit quand même l'histoire, le note dans la vidéo (« decortique ») et le dit au client ; une panne de YouTube
ne bloque jamais la fabrication. Une histoire restée sans Short est retentée à la vidéo suivante (sans --refaire).

Ce que l'outil remplit seul : titre, vues, durée, lien, transcription minutée, la phrase de la première seconde, les
changements d'image (et le temps moyen d'un plan), les images clés, des indices de relances, la dernière phrase.
Ce que Clap remplit ensuite, en regardant les images et en lisant la transcription (outils/etat.py n'y touche pas : c'est
un fichier de la chaîne, écrit avec l'outil d'écriture de fichiers) : pour chaque vidéo « relances » [{t, phrase, type}],
« rebondissement » {t, quoi}, « fin », « texte_ecran » ; et pour les 5 ensemble « construction » {accroche, relances,
rebondissement, fin, rythme} : la construction commune qu'il reprend (jamais leurs phrases ni leurs images).
"""
import html, json, os, pathlib, re, shutil, subprocess, sys, tempfile, time, unicodedata, urllib.parse, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
import demande as DM
import systeme
from systeme import lire_texte, ecrire_json, RACINE

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

N = 5
# 3.24 (règle du propriétaire : « c'est ce truc à 1777 vues ? ») : un Short peu vu ne prouve rien, il n'est jamais étudié ;
# s'il en reste moins de 5 au-dessus, Clap en étudie moins plutôt que de compléter avec des Shorts faibles. Une vue inconnue
# (un lien donné à la main) reste possible.
VUES_MIN = 50000
DUREE_MAX = 180                 # un Short : 3 minutes au plus
FILTRE_SHORTS = 'EgIQCQ%3D%3D'  # le filtre « Shorts » de la page de résultats YouTube
ENTETES = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
           'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8'}
FORMAT = 'b[ext=mp4][height<=720]/b[height<=720]/18/b'
IMAGES = 10
TYPES = ('question', 'sauf_que', 'chiffre', 'promesse_fin', 'retournement', 'revelation', 'danger', 'toi', 'element')
INDICE = re.compile(r"(?i)\?|\b(mais|sauf que|pourtant|et là|et la|attends?|le dernier|la dernière|le pire|le plus|numéro|n°|"
                    r"but|wait|the last|number one|until|then)\b|\d")


# ——— le mode conforme (3.21) ———
def conforme():
    if os.environ.get('CLAP_YOUTUBE_CONFORME') == '1': return True
    try: return bool(json.loads(lire_texte(RACINE / 'donnees' / 'conformite.json')).get('youtube_sans_telechargement'))
    except Exception: return False

def duree_iso(t):
    """« PT1M5S » → 65"""
    m = re.fullmatch(r'P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', str(t or ''))
    return (int(m.group(1) or 0) * 3600 + int(m.group(2) or 0) * 60 + int(m.group(3) or 0)) if m else None

def chercher_api(q, cle):
    """([{id, url, titre, vues, duree}], raison ou None) : l'interface officielle de YouTube (recherche + statistiques), sans
    rien télécharger ; les adresses gardées dans le cache de la carte ne contiennent jamais la clé"""
    try:
        r = DM.appeler('https://www.googleapis.com/youtube/v3/search?' + urllib.parse.urlencode(
            {'part': 'snippet', 'type': 'video', 'videoDuration': 'short', 'q': q, 'maxResults': 25, 'order': 'viewCount'}), cle)
        ids = [i['id']['videoId'] for i in r.get('items') or [] if (i.get('id') or {}).get('videoId')]
        if not ids: return [], 'aucun Short donné par l’interface de YouTube'
        s = DM.appeler('https://www.googleapis.com/youtube/v3/videos?' + urllib.parse.urlencode(
            {'part': 'snippet,statistics,contentDetails', 'id': ','.join(ids)}), cle)
        R = []
        for i in s.get('items') or []:
            d = duree_iso((i.get('contentDetails') or {}).get('duration'))
            if d is not None and d > DUREE_MAX: continue
            v = (i.get('statistics') or {}).get('viewCount')
            R.append({'id': i['id'], 'url': f"https://www.youtube.com/shorts/{i['id']}", 'titre': (i.get('snippet') or {}).get('title'),
                      'vues': int(v) if v is not None else None, 'duree': d})
        return R, (None if R else 'aucun Short donné par l’interface de YouTube')
    except Exception as x:
        return [], f'l’interface de YouTube ne répond pas ({type(x).__name__})'

# ——— chercher ———
def vues_texte(t):
    """« 289 mille vues », « 2,7 mille vues », « 1,2 million de vues », « 3 vues », « 1 234 vues », « 289K views » -> nombre"""
    m = None
    for m in re.finditer(r'(\d[\d\s \xa0.,]*)\s*(mille|k|millions?|m|milliards?|md|b)?\s*(?:de\s+)?(?:vues|views)\b', str(t), re.I): pass
    if not m: return None
    n, u = m.group(1).strip(), (m.group(2) or '').lower()
    n = re.sub(r'[\s \xa0]', '', n)
    if u: n = n.replace(',', '.')
    else: n = n.replace(',', '').replace('.', '')
    try: x = float(n)
    except ValueError: return None
    return int(round(x * {'': 1, 'mille': 1e3, 'k': 1e3, 'million': 1e6, 'millions': 1e6, 'm': 1e6, 'milliard': 1e9, 'milliards': 1e9, 'md': 1e9, 'b': 1e9}[u]))

def duree_texte(t):
    p = [int(x) for x in re.findall(r'\d+', str(t or ''))]
    if not p: return None
    s = 0
    for x in p: s = s * 60 + x
    return s

def _shorts(d):
    out = []
    def walk(x):
        if isinstance(x, dict):
            if 'shortsLockupViewModel' in x:
                s = x['shortsLockupViewModel']; a = str(s.get('accessibilityText') or '')
                vid = (((s.get('onTap') or {}).get('innertubeCommand') or {}).get('reelWatchEndpoint') or {}).get('videoId')
                titre = ((s.get('overlayMetadata') or {}).get('primaryText') or {}).get('content') or re.sub(r',\s*[^,]*\b(vues|views)\b.*$', '', a)
                if vid: out.append({'id': vid, 'url': f'https://www.youtube.com/shorts/{vid}', 'titre': titre, 'vues': vues_texte(a), 'duree': None})
                return
            if 'videoRenderer' in x:
                v = x['videoRenderer']; vid = v.get('videoId')
                titre = ''.join(r.get('text', '') for r in (v.get('title') or {}).get('runs') or [])
                vu = (v.get('viewCountText') or {}).get('simpleText') or ''.join(r.get('text', '') for r in (v.get('viewCountText') or {}).get('runs') or [])
                du = duree_texte((v.get('lengthText') or {}).get('simpleText'))
                if vid and (du is None or du <= DUREE_MAX):
                    out.append({'id': vid, 'url': f'https://www.youtube.com/shorts/{vid}', 'titre': titre, 'vues': vues_texte(vu), 'duree': du})
                return
            for v in x.values(): walk(v)
        elif isinstance(x, list):
            for v in x: walk(v)
    walk(d)
    return out

def lire_resultats(page):
    m = re.search(r'var ytInitialData\s*=\s*(\{.+?\});</script>', page, re.S)
    if not m: return []
    try: return _shorts(json.loads(m.group(1)))
    except Exception: return []

def chercher(q):
    """([{id, url, titre, vues, duree}], raison du refus ou None) : la page de résultats YouTube, filtre « Shorts », sans compte"""
    url = f'https://www.youtube.com/results?search_query={urllib.parse.quote_plus(q)}&sp={FILTRE_SHORTS}&hl=fr&gl=FR'
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=ENTETES), timeout=25) as r: page = r.read(6_000_000).decode('utf-8', 'ignore')
    except Exception as x:
        return [], f'la page de recherche YouTube ne s’ouvre pas ({type(x).__name__})'
    R = lire_resultats(page)
    return R, (None if R else 'aucun Short lu sur la page de recherche')

VIDES = set('dans pour avec sans plus moins tout tous toute toutes cette celui celle ceux elle elles nous vous leur leurs mais donc '
             'comme quand quoi quel quelle quels quelles sont etait etre avoir fait faire very what when with from that this '
             'the and your vraie vrai vraiment shorts short video videos'.split())

def _plat(t): return ''.join(c for c in unicodedata.normalize('NFD', str(t or '').lower()) if unicodedata.category(c) != 'Mn')

def mots_cles(q):
    """les mots qui disent le sujet d'une recherche (4 lettres ou plus, sans les petits mots)"""
    return {m for m in re.findall(r"[a-z0-9]+", _plat(q)) if len(m) >= 4 and m not in VIDES}

def sur_le_sujet(titre, recherches):
    """3.18 (vidéo du croissant : « histoire du croissant » ramenait 4 recettes, les plus vues) : un titre est sur le sujet
    s'il a tous les mots qui comptent d'au moins une des recherches. Sans titre (un lien donné à la main), il l'est."""
    if not titre: return True
    t = set(re.findall(r"[a-z0-9]+", _plat(titre)))
    return any(m and all(any(x.startswith(w[:max(4, len(w) - 2)]) for x in t) for w in m) for m in map(mots_cles, recherches))

def meilleurs(listes, n=N, recherches=(), exclure=(), vues_min=VUES_MIN):
    """les n plus vus, sans doublon (une vue inconnue passe après les vues connues). Avec « recherches » : ceux qui sont sur le
    sujet passent d'abord (les plus vus d'entre eux), les autres seulement s'il en manque ; « exclure » retire les titres
    qui ont l'un de ces mots (« recette », « tuto »…)."""
    vus, tout = set(), []
    ex = [_plat(e) for e in exclure if e]
    for L in listes:
        for x in L:
            if x['id'] in vus or any(e in _plat(x.get('titre')) for e in ex): continue
            if x.get('vues') is not None and x['vues'] < vues_min: continue   # trop peu vu pour prouver quoi que ce soit
            vus.add(x['id']); tout.append(x)
    cle_tri = lambda x: (0 if not recherches or sur_le_sujet(x.get('titre'), recherches) else 1, -(x['vues'] if x['vues'] is not None else -1))
    return sorted(tout, key=cle_tri)[:n]


# ——— télécharger, transcrire, regarder ———
def _outil_ytdlp():
    try: import yt_dlp  # noqa: F401
    except ImportError:
        uv = RACINE / 'systeme' / 'uv' / ('uv.exe' if systeme.WIN else 'uv')
        base = [str(uv), 'pip', 'install', '--quiet', '--python', sys.executable] if uv.exists() else [sys.executable, '-m', 'pip', 'install', '--quiet']
        r = subprocess.run(base + ['yt-dlp[default]'], capture_output=True, text=True)
        if r.returncode: raise RuntimeError('installation de l’outil de téléchargement impossible : ' + (r.stderr or r.stdout)[-300:])

def commande_telechargement(url, dossier):
    """aucun cookie, aucun compte, aucun navigateur : jamais avec le compte du client"""
    c = [sys.executable, '-m', 'yt_dlp', '--no-playlist', '--no-warnings', '--no-progress', '-f', FORMAT, '--max-filesize', '300M',
         '--socket-timeout', '30', '--no-simulate', '-j', '-o', str(pathlib.Path(dossier) / 'video.%(ext)s'), '--ffmpeg-location', systeme.ffmpeg()]
    node = shutil.which('node') or shutil.which('node.exe')
    if node: c += ['--js-runtimes', f'node:{node}']   # YouTube demande un moteur JavaScript : celui de Clap
    return c + [url]

def raison_refus(t):
    if re.search(r'confirm you.?re not a bot|sign in', t, re.I): return 'YouTube refuse le téléchargement depuis cet ordinateur (il demande une connexion)'
    if re.search(r'private|unavailable|removed', t, re.I): return 'vidéo retirée ou privée'
    return 'téléchargement impossible (' + t.strip().splitlines()[-1][-160:] + ')' if t.strip() else 'téléchargement impossible'

def telecharger(url, dossier):
    _outil_ytdlp()
    r = subprocess.run(commande_telechargement(url, dossier), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
    f = next((p for p in pathlib.Path(dossier).glob('video.*') if p.suffix not in ('.part', '.json')), None)
    if r.returncode or not f: raise RuntimeError(raison_refus(r.stderr or r.stdout))
    info = {}
    for l in (r.stdout or '').splitlines():
        try: info = json.loads(l); break
        except Exception: pass
    return info, f

_whisper = None
def transcrire(f):
    global _whisper
    if _whisper is None:
        from faster_whisper import WhisperModel
        try: _whisper = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
        except Exception: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
    # le son est lu par le FFmpeg de Clap, jamais par la transcription elle-même : avec le module de lecture récent (PyAV 15
    # et plus), faster-whisper ne sait plus ouvrir un fichier (« unexpected keyword argument 'metadata_errors' »)
    import numpy as np
    brut = systeme.pcm16(['-i', str(f)], 16000)
    if not brut: return [], None   # pas de piste son
    S, info = _whisper.transcribe(np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768, vad_filter=False)
    return [{'t': round(s.start, 1), 'fin': round(s.end, 1), 'texte': s.text.strip()} for s in S if s.text.strip()], getattr(info, 'language', None)

LARGEUR, HAUTEUR, PAR_S = 36, 64, 8
def coupes_depuis(images, par_seconde=PAR_S, seuil=22.0, ecart=0.4):
    """les changements d'image (secondes) d'après les images réduites en gris : une coupe franche change beaucoup de pixels
    d'un coup ; un zoom ou un mouvement lent, peu."""
    import numpy as np
    a = np.asarray(images, dtype=np.float32)
    if len(a) < 2: return []
    d = np.abs(np.diff(a.reshape(len(a), -1), axis=0)).mean(axis=1)
    C = []
    for i, x in enumerate(d):
        t = (i + 1) / par_seconde
        if x >= seuil and (not C or t - C[-1] >= ecart): C.append(round(t, 2))
    return C

def coupes(f):
    import numpy as np
    b = systeme.images_grises(['-i', str(f)], LARGEUR, HAUTEUR, PAR_S)
    n = len(b) // (LARGEUR * HAUTEUR)
    if not n: return []
    return coupes_depuis(np.frombuffer(b[:n * LARGEUR * HAUTEUR], dtype=np.uint8).reshape(n, HAUTEUR, LARGEUR))

def instants_images(C, duree, n=IMAGES):
    """une dizaine d'instants : 0 s, 1 s, puis juste après les coupes, réparties sur toute la vidéo"""
    T = [0.0, 1.0]
    apres = [round(c + 0.25, 2) for c in C if 1.2 < c + 0.25 < (duree or 1e9) - 0.2]
    reste = n - len(T)
    if len(apres) > reste: apres = [apres[round(i * (len(apres) - 1) / max(1, reste - 1))] for i in range(reste)]
    T += apres
    if len(T) < n and duree:
        T += [round(duree * k / (n - len(T) + 1), 2) for k in range(1, n - len(T) + 1)]
    return sorted({round(t, 2) for t in T if not duree or t < duree})[:n]

def extraire_images(f, T, dossier, prefixe):
    dossier.mkdir(parents=True, exist_ok=True); out = []
    for t in T:
        g = dossier / f'{prefixe}-{t:06.2f}s.jpg'
        r = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', str(t), '-i', str(f), '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '4', str(g)],
                           capture_output=True)
        if r.returncode == 0 and g.exists(): out.append({'t': t, 'fichier': g.name})
    return out

def premiere_seconde(S):
    return S[0]['texte'] if S and S[0]['t'] <= 1.5 else ''

def indices(S):
    return [{'t': s['t'], 'texte': s['texte']} for s in S if s['t'] > 1.5 and INDICE.search(s['texte'])]


# ——— le dossier de l'histoire, et la carte de la demande ———
def cle(histoire): return DM.cle_sujet(histoire).replace(' ', '-')[:60] or 'histoire'
def dossier_histoire(compte, histoire): return comptes.dossier(compte) / 'decortique' / cle(histoire)
def chemin(compte, histoire): return dossier_histoire(compte, histoire) / 'decortique.json'

def ranger_dans_la_carte(compte, histoire):
    base = comptes.dossier(compte); carte = DM.lire_carte(base); k = DM.cle_sujet(histoire)
    e = next((x for x in carte['sujets'] if DM.cle_sujet(x.get('sujet')) == k), None)
    if e is None: e = DM.entree_vide(histoire); carte['sujets'].append(e)
    e['decortique'] = f'decortique/{cle(histoire)}/decortique.json'
    DM.ecrire_carte(base, carte)

ID_YT = re.compile(r'(?:v=|youtu\.be/|/shorts/)([A-Za-z0-9_-]{11})')

def _vues(x): return int(x) if isinstance(x, (int, float)) and not isinstance(x, bool) else None

def liens_de_la_carte(compte, histoire, sujet=None):
    """la roue de secours : les liens YouTube de preuve du sujet, pris dans la carte de la demande (le sujet donné, sinon le
    sujet de la carte qui est dans l'histoire, ou qui la contient ; le plus précis d'abord), les plus vus d'abord"""
    try: carte = DM.lire_carte(comptes.dossier(compte))
    except (Exception, SystemExit): return []
    S = [e for e in carte.get('sujets') or [] if isinstance(e, dict)]
    k = DM.cle_sujet(sujet) if sujet else None
    if k: E = [e for e in S if DM.cle_sujet(e.get('sujet')) == k]
    else:
        h = f' {DM.cle_sujet(histoire)} '
        E = [e for e in S if len(DM.cle_sujet(e.get('sujet'))) >= 5
             and (f" {DM.cle_sujet(e.get('sujet'))} " in h or h in f" {DM.cle_sujet(e.get('sujet'))} ")]
        E.sort(key=lambda e: -len(DM.cle_sujet(e.get('sujet'))))
    R, vus = [], set()
    for e in E:
        for l in e.get('liens') or []:
            m = ID_YT.search(str((l or {}).get('url') or '')) if isinstance(l, dict) else None
            if not m or m.group(1) in vus: continue
            vus.add(m.group(1))
            R.append({'id': m.group(1), 'url': f'https://www.youtube.com/shorts/{m.group(1)}', 'titre': l.get('titre') or None, 'vues': _vues(l.get('vues')),
                      'duree': None, 'carte': e.get('sujet')})
        if R: break
    return R

def decortiquer(compte, histoire, recherches=(), liens=(), dire=print, sujet=None, exclure=(), sans_telechargement=None):
    d = dossier_histoire(compte, histoire); d.mkdir(parents=True, exist_ok=True)
    conf = conforme() if sans_telechargement is None else sans_telechargement
    cle_yt = DM.cle_youtube() if conf else None
    L, refus = [], []
    for q in [histoire, *recherches]:
        if conf and not cle_yt: break   # mode conforme sans clé : jamais la page de YouTube, seulement la carte (ci-dessous)
        R, r = chercher_api(q, cle_yt) if conf else chercher(q)
        L.append(R)
        if r: refus.append(f'« {q} » : {r}')
    secours = None
    if not any(L):   # la roue de secours : la recherche ne donne aucun Short (page changée, panne)
        C = liens_de_la_carte(compte, histoire, sujet)
        if C:
            L.append(C); secours = 'carte'
            dire(f'La recherche YouTube ne donne aucun Short : je prends les {len(C)} liens de preuve de la carte de la demande.')
    for l in liens:
        m = ID_YT.search(l)
        if m: L.append([{'id': m.group(1), 'url': f'https://www.youtube.com/shorts/{m.group(1)}', 'titre': None, 'vues': None, 'duree': None, 'tiktok': True}])
        else: refus.append(f'lien ignoré (seulement YouTube : la même vidéo que sur TikTok, en Short) : {l}')
    choisis = meilleurs(L, recherches=[histoire, *recherches], exclure=exclure)
    if not choisis and secours is None:   # tout ce que la recherche donne est trop peu vu : les preuves de la carte, à la place
        C = liens_de_la_carte(compte, histoire, sujet)
        if C:
            L.append(C); secours = 'carte'; choisis = meilleurs(L, recherches=[histoire, *recherches], exclure=exclure)
            dire(f'Aucun Short trouvé à plus de {VUES_MIN} vues : je prends les {len(C)} liens de preuve de la carte de la demande.')
    faibles = len({x['id'] for R in L for x in R if x.get('vues') is not None and x['vues'] < VUES_MIN} - {x['id'] for x in choisis})
    sortie = {'histoire': histoire, 'date': time.strftime('%Y-%m-%d %H:%M'), 'recherches': [histoire, *recherches], 'liens_tiktok': list(liens), 'exclure': list(exclure),
              'refus': refus, 'secours': secours, 'repli': False, 'raison_repli': None, 'aucune_video': False, 'raison_aucune': None,
              'videos': [], 'construction': None, 'remarque': None, 'conforme': bool(conf)}
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='clap-decortique-', dir=str(RACINE / 'donnees')))
    try:
        for i, x in enumerate(choisis, 1):
            v = {'rang': i, 'url': x['url'], 'titre': x['titre'], 'vues': x['vues'], 'duree': x['duree'], 'chaine': None, 'lu': 'titre',
                 'sur_le_sujet': sur_le_sujet(x['titre'], [histoire, *recherches]),
                 'refus': None, 'langue': None, 'premiere_seconde': '', 'transcription': [], 'coupes': [], 'plan_moyen': None, 'images': [],
                 'indices_relances': [], 'relances': [], 'rebondissement': None, 'fin': '', 'texte_ecran': None}
            dire(f'[{i}/{len(choisis)}] {x["titre"] or x["url"]} ({x["vues"] if x["vues"] is not None else "?"} vues)…')
            if conf:   # mode conforme : le titre, les vues et la durée, rien de téléchargé
                sortie['videos'].append(v); continue
            w = tmp / f'v{i}'; w.mkdir()
            try:
                info, f = telecharger(x['url'], w)
                v['titre'] = v['titre'] or info.get('title'); v['vues'] = v['vues'] if v['vues'] is not None else info.get('view_count')
                v['duree'] = info.get('duration') or v['duree']; v['chaine'] = info.get('channel') or info.get('uploader')
                S, v['langue'] = transcrire(f)
                v['transcription'], v['premiere_seconde'], v['indices_relances'] = S, premiere_seconde(S), indices(S)
                v['fin'] = S[-1]['texte'] if S else ''
                C = coupes(f); v['coupes'] = C
                if v['duree']: v['plan_moyen'] = round(v['duree'] / (len(C) + 1), 2)
                v['images'] = extraire_images(f, instants_images(C, v['duree']), d / 'images', f'v{i}')
                v['lu'] = 'video'
            except Exception as e:
                v['refus'] = str(e)[:300]; dire('   ' + v['refus'])
            finally:
                shutil.rmtree(w, ignore_errors=True)   # la vidéo est effacée aussitôt
            sortie['videos'].append(v)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if not any(v['lu'] == 'video' for v in sortie['videos']):
        sortie['repli'] = True
        sortie['raison_repli'] = ('mode conforme aux conditions de YouTube : seuls les titres, les vues et les durées sont lus, rien n’est téléchargé'
                                  if conf and sortie['videos'] else None) or next((v['refus'] for v in sortie['videos'] if v['refus']), None) or (refus[0] if refus else 'aucun Short trouvé')
        if not any(v['titre'] or (conf and v['vues'] is not None) for v in sortie['videos']):   # rien de regardé, pas même un titre : il n'y a vraiment rien
            sortie['aucune_video'] = True
            sortie['raison_aucune'] = ('aucun Short trouvé sur YouTube, ni dans la carte de la demande' if not sortie['videos']
                                       else 'les Shorts de la carte de la demande n’ont pas pu être regardés') + (f' ({sortie["raison_repli"]})' if sortie['raison_repli'] else '')
    if len(sortie['videos']) < N and faibles:
        sortie['remarque'] = f"{len(sortie['videos'])} Short(s) seulement à plus de {VUES_MIN:,} vues sur cette histoire ; les {faibles} autres trouvés étaient trop peu vus pour prouver quoi que ce soit".replace(',', ' ')
        if not sortie['videos']: sortie['raison_aucune'] = f'aucun Short à plus de {VUES_MIN:,} vues sur cette histoire'.replace(',', ' ')
    ecrire_json(d / 'decortique.json', sortie, ensure_ascii=False, indent=1)
    ranger_dans_la_carte(compte, histoire)
    return sortie


# ——— le contrôle ———
def _n(x): return isinstance(x, (int, float)) and not isinstance(x, bool)
def _t(x): return isinstance(x, str) and len(x.strip()) >= 3

def verifier(f):
    """la liste de ce qui manque (vide = complet)"""
    try: j = json.loads(lire_texte(f))
    except Exception: return ['le décorticage manque : lance outils/decortiquer.py --compte <compte> --histoire "<histoire>"']
    P, V = [], j.get('videos') or []
    if j.get('aucune_video'): return []   # la roue de secours : rien à regarder, l'histoire s'écrit quand même (panne() le dit)
    if not V: P.append('aucun Short décortiqué : relance avec d’autres mots (--recherche), ou passe des liens (--lien)')
    elif len(V) < N and not _t(j.get('remarque')): P.append(f'{len(V)} Shorts seulement : dis dans « remarque » pourquoi (rien d’autre de vu sur cette histoire)')
    for v in V:
        q = f"Short {v.get('rang')}"
        if v.get('lu') != 'video': continue
        if not _t(v.get('premiere_seconde')): P.append(f'{q} : « premiere_seconde » = la phrase dite à la première seconde')
        R = v.get('relances')
        if not isinstance(R, list) or any(not isinstance(r, dict) or not _n(r.get('t')) or not _t(r.get('phrase')) for r in R):
            P.append(f'{q} : « relances » = [{{t, phrase, type}}] (chaque relance et sa seconde)')
        elif (v.get('duree') or 0) > 20 and not R: P.append(f'{q} : aucune relance notée pour une vidéo de plus de 20 s')
        b = v.get('rebondissement')
        if not (isinstance(b, dict) and _n(b.get('t')) and _t(b.get('quoi'))) and b != 'aucun':
            P.append(f'{q} : « rebondissement » = {{t, quoi}} (ou "aucun")')
        if not _t(v.get('fin')): P.append(f'{q} : « fin » = la dernière phrase, et ce qu’elle laisse')
        if not isinstance(v.get('texte_ecran'), str) or not v['texte_ecran'].strip(): P.append(f'{q} : « texte_ecran » = ce qui est écrit à l’écran (regarde ses images), ou "aucun"')
    c = j.get('construction')
    if not isinstance(c, dict): P.append('« construction » = la construction commune que Clap reprend : {accroche, relances, rebondissement, fin, rythme}')
    else:
        for k in ('accroche', 'relances', 'rebondissement', 'fin', 'rythme'):
            if not _t(c.get(k)): P.append(f'« construction.{k} » manque')
    return P

def tableau(f):
    j = json.loads(lire_texte(f)); L = [f"Les {len(j.get('videos') or [])} Shorts les plus vus : {j.get('histoire')}"]
    if j.get('aucune_video'): L.append(f"⚠️ Aucun Short regardé : {j.get('raison_aucune')}")
    elif j.get('secours') == 'carte': L.append('Roue de secours : la recherche YouTube ne donnait rien, ces Shorts sont les liens de preuve de la carte de la demande.')
    if j.get('repli') and not j.get('aucune_video'): L.append(f"⚠️ Repli sur les titres et les vues seulement : {j.get('raison_repli')}")
    for v in j.get('videos') or []:
        L.append(f"\n{v.get('rang')}. {v.get('titre')} — {v.get('vues') if v.get('vues') is not None else '?'} vues, {v.get('duree') or '?'} s ({v.get('lu')})")
        if v.get('lu') != 'video': continue
        L.append(f"   1re seconde : {v.get('premiere_seconde') or '—'}")
        L.append('   relances : ' + ('; '.join(f"{r.get('t')} s {r.get('phrase')}" for r in v.get('relances') or []) or '—'))
        b = v.get('rebondissement'); L.append('   rebondissement : ' + (f"{b.get('t')} s {b.get('quoi')}" if isinstance(b, dict) else str(b or '—')))
        L.append(f"   fin : {v.get('fin') or '—'}")
        L.append(f"   image : {len(v.get('coupes') or [])} changements, un plan toutes les {v.get('plan_moyen') or '?'} s ; écran : {v.get('texte_ecran') or '—'}")
    c = j.get('construction')
    if isinstance(c, dict):
        L.append('\nLa construction reprise : ' + ' | '.join(f"{k} : {c.get(k)}" for k in ('accroche', 'relances', 'rebondissement', 'fin', 'rythme')))
    return '\n'.join(L)

def valable(compte, chemin_rel):
    """(True, None) si le décorticage existe et est complet, sinon (False, la raison)"""
    f = comptes.dossier(compte) / str(chemin_rel or '')
    if not chemin_rel or not f.exists(): return False, 'les 5 Shorts les plus vus de cette histoire ne sont pas décortiqués : lance outils/decortiquer.py (recettes/calque.md, « Décortiquer les 5 meilleures »)'
    P = verifier(f)
    return (not P), ('décorticage incomplet : ' + P[0] if P else None)

def panne(compte, chemin_rel):
    """la raison si ce décorticage n'a rien pu regarder (panne de YouTube, rien dans la carte), sinon None"""
    if not chemin_rel: return None
    try: j = json.loads(lire_texte(comptes.dossier(compte) / str(chemin_rel)))
    except Exception: return None
    return (j.get('raison_aucune') or 'aucun Short regardé') if j.get('aucune_video') else None


def main():
    a = sys.argv[1:]
    val = lambda k: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else None
    tous = lambda k: [a[i + 1] for i, x in enumerate(a) if x == k and i + 1 < len(a)]
    if '--chercher' in a:
        R, r = chercher(val('--chercher'))
        if r: print('⚠️ ' + r)
        q = val('--chercher')
        for x in meilleurs([R], 15, recherches=[q], exclure=tous('--exclure'), vues_min=0):
            print(f"{'  ' if sur_le_sujet(x['titre'], [q]) else '✗ '}{x['vues'] if x['vues'] is not None else '?':>10} vues  {x['url']}  {x['titre']}")
        print('(✗ = le titre ne parle pas de tout ce que tu cherches : sans doute hors sujet)')
        return
    compte, histoire = val('--compte'), val('--histoire')
    if not compte or not histoire: print(__doc__); sys.exit(1)
    f = chemin(compte, histoire)
    if '--verifier' in a:
        P = verifier(f)
        print('✅ Les 5 meilleures sont décortiquées' if not P else '⚠️ À compléter')
        for p in P: print('  - ' + p)
        sys.exit(0 if not P else 1)
    if '--tableau' in a: print(tableau(f)); return
    deja = None
    try: deja = json.loads(lire_texte(f)) if f.exists() else None
    except Exception: pass
    # une histoire restée sans Short se retente, et aussi une histoire ratée par la panne de transcription d'avant 3.23
    # (« metadata_errors » : les Shorts téléchargés ne pouvaient pas être écoutés)
    panne_323 = 'metadata_errors' in json.dumps(deja or {}, ensure_ascii=False)
    if f.exists() and '--refaire' not in a and not (deja or {}).get('aucune_video') and not panne_323:
        print(f'Déjà décortiquée (une seule fois par histoire) : {f.relative_to(comptes.dossier(compte))}'); print(tableau(f)); return
    s = decortiquer(compte, histoire, tous('--recherche'), tous('--lien'), sujet=val('--sujet'), exclure=tous('--exclure'),
                    sans_telechargement=True if '--conforme' in a else None)
    rel = f'decortique/{cle(histoire)}/decortique.json'
    print(f"\n✅ Écrit : {rel} (rangé dans la carte de la demande)")
    if s['aucune_video']:
        print(f"⚠️ Aucun Short n'a pu être regardé : {s['raison_aucune']}.\n"
              f"Écris quand même l'histoire (une panne de YouTube ne bloque jamais la vidéo) : note-le dans la vidéo, "
              f"outils/etat.py video <id> '{{\"decortique\": \"{rel}\"}}' --compte {compte}, "
              f"calque la vidéo de la preuve si tu peux la lire (recettes/calque.md), et dis-le au client dans le mot de fin.")
    hors = [v for v in s['videos'] if not v.get('sur_le_sujet', True)]
    if hors and not s['aucune_video']:
        print(f"⚠️ {len(hors)} des {len(s['videos'])} Shorts ne parlent pas de tout ton sujet ({', '.join(repr(v['titre']) for v in hors)}) : "
              "regarde-les ; s'ils parlent d'autre chose (des recettes pour une histoire), relance avec --refaire, des "
              "--recherche plus précises (« origine du … », « d'où vient … ») et --exclure <mot>, et ne calque jamais un Short hors sujet.")
    if s['repli']: print(f"⚠️ Repli sur les titres et les vues seulement : {s['raison_repli']}. Dis-le dans le mot de fin.")
    else: print('Maintenant : regarde les images (decortique/…/images/), lis les transcriptions, et remplis pour chaque Short « relances », '
                '« rebondissement », « fin », « texte_ecran », puis « construction ». Puis --verifier.')

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer('recherche', main)
