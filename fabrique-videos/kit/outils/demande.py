#!/usr/bin/env python3
"""La carte de la demande d'une chaîne : combien le public s'intéresse vraiment à chaque sujet, et les preuves de succès. Gratuit.

  python3 outils/demande.py --compte <compte> --sujets '["Affaire Dutroux", "Jeffrey Epstein"]' [--thematique <id>]
                            [--videos '{"Affaire Dutroux": {"videos": 40, "createurs": 25, "liens": [...], ...}}']
                            [--resultats] [--forcer] [--json]
  python3 outils/demande.py --compte <compte> --fichier <fichier.json> [--thematique <id>] [--forcer] [--json]
                            -> la même chose depuis un fichier {"sujets": [...], "videos": {...}, "thematique"?: "<id>"}
                               (écrit avec l'outil d'écriture de fichiers : pas d'apostrophes à échapper dans la commande)
  python3 outils/demande.py --compte <compte> --voir [--json]     -> affiche la carte, dans l'ordre propre à cette chaîne
  python3 outils/demande.py --compte <compte> --resultats         -> tient compte des résultats des vidéos de la chaîne

Pour chaque sujet, l'outil mesure :
  - les consultations Wikipédia par mois (moyenne des 3 derniers mois complets), en français et en anglais (gratuit, sans clé) ;
  - si une clé YouTube est rangée (variable YOUTUBE_API_KEY, ou donnees/cle-youtube.txt), le nombre de vidéos, de créateurs
    différents et les vues médianes sur YouTube (gratuit ; la clé ne s'affiche ni ne s'écrit jamais). Sans clé, on fait sans.
L'outil ne cherche pas sur le web lui-même : c'est Clap qui fait la recherche et passe ce qu'il a trouvé avec --videos, par sujet :
  videos, createurs (nombres), liens (liste de {url, titre, vues ou null, langue, plateforme : youtube, tiktok, instagram ou
  autre}), chaines (les chaînes qui dominent le sujet), angles_pris (les angles déjà traités), langues (où le sujet marche).
  Une vue inconnue reste null : jamais inventée.
--thematique <id> : la thématique de la chaîne d'où viennent les sujets de cet appel.
--resultats : lit les résultats des vidéos de la chaîne ; une thématique qui a bien gardé les gens (70 % ou plus restés) fait
  monter ses sujets de quelques points, une thématique qui a mal gardé (moins de 50 %) les fait baisser ; un sujet déjà traité
  par une vidéo est marqué, mais reste dans la carte (il peut revenir dans un autre style, sous un autre angle).
--forcer : remesure même un sujet mesuré il y a moins de 7 jours (sinon la carte se refait chaque semaine).
--json : la sortie en JSON.

Politesse : une seconde au moins entre deux appels au même serveur ; un serveur qui refuse (trop de demandes) est réessayé une
seule fois, puis laissé de côté jusqu'à la fin : la mesure se fait sans lui, et la sortie le dit. Les réponses sont gardées
7 jours dans donnees/cache-demande/ (jamais avec la clé YouTube) : une même adresse n'est pas redemandée.

La carte est rangée dans donnees/comptes/<compte>/demande.json. Les autres sujets ne sont jamais effacés. Chaque chaîne a sa
graine : les sujets sont rangés par tranches de score (les plus forts toujours d'abord), et mélangés à l'intérieur d'une
tranche dans un ordre propre à la chaîne (deux chaînes de même thématique ne prennent pas les mêmes sujets dans le même ordre).
Score sur 100 : « très forte » (70 et plus), « forte » (45 et plus), « moyenne » (25 et plus), « faible ».
Pour un programme : prouve(compte_ou_dossier, sujet) rend l'entrée de la carte si le sujet a une vraie preuve de succès, sinon None.
"""
import datetime, hashlib, json, math, os, pathlib, re, secrets, socket, statistics, sys, time, unicodedata
import urllib.error, urllib.parse, urllib.request
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
from systeme import lire_texte, ecrire_json

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

# Wikipédia refuse (429) un appel sans vrai nom de programme.
ENTETES = {'User-Agent': 'Clap/3.17 (https://clapshorts.fr; contact@clapshorts.fr) outil de demande', 'Accept': 'application/json'}
DELAI = 8            # secondes d'attente au plus par appel
PAUSE = 1.0          # au moins une seconde entre deux appels au même serveur
ATTENTE_MAX = 10     # attente plafonnée avant l'unique nouvelle tentative, après un refus (429 ou 503)
FRAIS = 7            # jours pendant lesquels une mesure (et une réponse gardée) reste bonne
CACHE = RACINE / 'donnees' / 'cache-demande'
PLATEFORMES = ('youtube', 'tiktok', 'instagram', 'autre')
SUCCES = 100_000     # un lien « à succès » : au moins 100 000 vues
BONUS = 5            # points ajoutés ou retirés d'après les résultats des vidéos de la chaîne
TRANCHE = 15         # largeur d'une tranche de score pour l'ordre propre à la chaîne
NOMS_SOURCES = {'wikipedia': 'Wikipédia', 'youtube': 'YouTube'}


# ——— le réseau : un seul point de passage (les essais le remplacent) ———
class ErreurReseau(Exception):
    def __init__(self, raison, code=None, attente=None):
        super().__init__(raison); self.code = code; self.attente = attente

def obtenir(url):
    """lit une adresse et rend sa réponse JSON ; toute panne devient une ErreurReseau en français (sans l'adresse)"""
    req = urllib.request.Request(url, headers=ENTETES)
    try:
        with urllib.request.urlopen(req, timeout=DELAI) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as x:
        a = str((x.headers or {}).get('Retry-After') or '').strip()
        raise ErreurReseau(f'le serveur a répondu {x.code}', x.code, float(a) if re.fullmatch(r'\d+(\.\d+)?', a) else None) from None
    except (socket.timeout, TimeoutError):
        raise ErreurReseau('pas de réponse à temps') from None
    except urllib.error.URLError as x:
        if isinstance(x.reason, (socket.timeout, TimeoutError)): raise ErreurReseau('pas de réponse à temps') from None
        raise ErreurReseau('serveur injoignable') from None
    except ValueError:
        raise ErreurReseau('réponse illisible') from None

def dormir(s):
    if s > 0: time.sleep(s)

MEMOIRE = {}         # les réponses déjà lues pendant cette exécution
DERNIER = {}         # serveur -> heure du dernier appel
ABANDONNEES = set()  # sources qui ont refusé deux fois : plus aucun appel jusqu'à la fin

def source_de(url):
    h = urllib.parse.urlsplit(url).netloc.lower()
    if h.endswith('wikipedia.org') or h.endswith('wikimedia.org'): return 'wikipedia'
    if h.endswith('googleapis.com'): return 'youtube'
    return h

def sans_cle(url):
    return re.sub(r'([?&])key=[^&]*(&|$)', lambda m: m.group(1) if m.group(2) else '', url).rstrip('?&')

def fichier_cache(url):
    return pathlib.Path(CACHE) / (hashlib.sha256(sans_cle(url).encode('utf-8')).hexdigest()[:40] + '.json')

def lire_cache(url):
    u = sans_cle(url)
    if u in MEMOIRE: return MEMOIRE[u]
    f = fichier_cache(u)
    try:
        c = json.loads(lire_texte(f))
        if time.time() - float(c.get('quand') or 0) < FRAIS * 86400 and c.get('url') == u:
            MEMOIRE[u] = c['reponse']; return c['reponse']
    except Exception: pass
    return None

def ranger_cache(url, reponse):
    u = sans_cle(url); MEMOIRE[u] = reponse
    try:
        pathlib.Path(CACHE).mkdir(parents=True, exist_ok=True)
        ecrire_json(fichier_cache(u), {'url': u, 'quand': time.time(), 'reponse': reponse})
    except Exception: pass   # sans cache sur le disque, on fait sans

def appeler(url, cle=None):
    """une réponse gardée si on l'a, sinon un appel poli ; `cle` (YouTube) n'est ajoutée qu'au moment d'appeler"""
    r = lire_cache(url)
    if r is not None: return r
    src = source_de(url)
    if src in ABANDONNEES: raise ErreurReseau('refus', 'abandon')
    vraie = url + ('&key=' + urllib.parse.quote(cle) if cle else '')
    for essai in (1, 2):
        attendre = PAUSE - (time.monotonic() - DERNIER.get(src, -1e9))
        dormir(attendre)
        DERNIER[src] = time.monotonic()
        try:
            r = obtenir(vraie); break
        except ErreurReseau as x:
            if x.code not in (429, 503): raise
            if essai == 2:
                ABANDONNEES.add(src); raise ErreurReseau('refus', 'abandon') from None
            dormir(min(float(x.attente) if x.attente is not None else 2.0, ATTENTE_MAX))
    ranger_cache(url, r)
    return r

def message_refus(src):
    nom = NOMS_SOURCES.get(src, src)
    return f'{nom} a refusé de répondre pour l’instant : mesure faite sans ' + ('elle' if src == 'wikipedia' else 'lui')

def raison(x, src, cle=None):
    """la raison d'une panne, lisible, et jamais avec la clé dedans"""
    if isinstance(x, ErreurReseau) and x.code == 'abandon': return message_refus(src)
    t = f"{NOMS_SOURCES.get(src, src)} : {x if isinstance(x, ErreurReseau) else 'erreur réseau'}"
    return t.replace(cle, '…') if cle else t


# ——— outils ———
def cle_sujet(s):
    """pour comparer deux sujets : sans accents, sans majuscules, sans ponctuation"""
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().casefold()
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', s).split())

def nombre(x):
    if isinstance(x, bool) or x is None: return None
    if isinstance(x, (int, float)): return float(x) if math.isfinite(x) else None
    m = re.search(r'\d+(?:[.,]\d+)?', str(x).replace(' ', '').replace('\xa0', '').replace(' ', ''))
    return float(m.group(0).replace(',', '.')) if m else None

def milliers(n): return f'{int(round(n)):,}'.replace(',', ' ')
def borne(x): return max(0.0, min(1.0, x))

def trois_mois(aujourdhui):
    """les 3 derniers mois complets, au format de l'API des consultations (AAAAMMJJ00)"""
    fin = aujourdhui.replace(day=1) - datetime.timedelta(days=1)
    a, m = fin.year, fin.month - 2
    if m <= 0: a, m = a - 1, m + 12
    return f'{a}{m:02d}0100', fin.strftime('%Y%m%d00')

def dossier_compte(compte):
    import comptes
    return comptes.dossier(compte)

def dossier_de(compte_ou_dossier):
    if isinstance(compte_ou_dossier, pathlib.Path): return compte_ou_dossier
    s = str(compte_ou_dossier)
    if os.sep in s or '/' in s or pathlib.Path(s).is_dir(): return pathlib.Path(s)
    return dossier_compte(s)


# ——— la carte, et l'ordre propre à la chaîne ———
def lire_carte(dossier):
    try:
        c = json.loads(lire_texte(pathlib.Path(dossier) / 'demande.json'))
        if isinstance(c, dict) and isinstance(c.get('sujets'), list): return c
    except Exception: pass
    return {'date': None, 'graine': None, 'sujets': []}

def ordre_chaine(carte):
    """les sujets rangés par tranches de score (les plus forts d'abord), mélangés à l'intérieur d'une tranche par la graine
    de la chaîne : toujours le même ordre pour une chaîne, un autre ordre pour une autre chaîne"""
    g = str(carte.get('graine') or '')
    def place(e):
        m = hashlib.sha256(f"{g}|{cle_sujet(e.get('sujet'))}".encode('utf-8')).hexdigest()
        return (-(int(e.get('score') or 0) // TRANCHE), m)
    return sorted(carte.get('sujets') or [], key=place)

def ecrire_carte(dossier, carte):
    """écrit la carte : la graine est tirée une fois pour toutes, puis les sujets prennent leur rang"""
    if not carte.get('graine'):
        ancienne = lire_carte(dossier).get('graine')
        carte['graine'] = ancienne or secrets.token_hex(8)
    carte['sujets'] = ordre_chaine(carte)
    for i, e in enumerate(carte['sujets'], 1): e['rang'] = i
    garde = {'date': carte.get('date'), 'graine': carte['graine'], 'sujets': carte['sujets']}
    if carte.get('resultats'): garde['resultats'] = carte['resultats']   # quand la carte a tenu compte des vidéos de la chaîne
    ecrire_json(pathlib.Path(dossier) / 'demande.json', garde)
    return carte


# ——— Wikipédia ———
def article(langue, sujet, sources):
    u = f'https://{langue}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(
        {'action': 'query', 'list': 'search', 'srsearch': sujet, 'srlimit': 1, 'format': 'json', 'formatversion': 2})
    sources.append(u)
    r = (appeler(u).get('query') or {}).get('search') or []
    return r[0].get('title') if r else None

def lien_anglais(titre_fr, sources):
    u = 'https://fr.wikipedia.org/w/api.php?' + urllib.parse.urlencode(
        {'action': 'query', 'prop': 'langlinks', 'lllang': 'en', 'titles': titre_fr, 'format': 'json', 'formatversion': 2})
    sources.append(u)
    for p in (appeler(u).get('query') or {}).get('pages') or []:
        for l in p.get('langlinks') or []:
            if l.get('title'): return l['title']
    return None

def vues_mois(langue, titre, aujourdhui, sources):
    debut, fin = trois_mois(aujourdhui)
    t = urllib.parse.quote(titre.replace(' ', '_'), safe='')
    u = f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/{langue}.wikipedia/all-access/user/{t}/monthly/{debut}/{fin}'
    sources.append(u)
    try: items = appeler(u).get('items') or []
    except ErreurReseau as x:
        if x.code == 404: return 0   # aucune consultation enregistrée sur la période
        raise
    v = [int(i.get('views') or 0) for i in items]
    return round(sum(v) / len(v)) if v else 0

def mesurer_wikipedia(sujet, aujourdhui, sources, erreurs):
    """{'fr': {titre, vues_mois} ou None si non mesuré, 'en': ...} ; un article absent donne titre None et 0 vue"""
    res, titre_fr = {}, None
    for langue, nom in (('fr', 'français'), ('en', 'anglais')):
        try:
            titre = None
            if langue == 'en' and titre_fr:
                try: titre = lien_anglais(titre_fr, sources)
                except ErreurReseau as x:
                    if x.code == 'abandon': raise
            if not titre: titre = article(langue, sujet, sources)
            if langue == 'fr': titre_fr = titre
            res[langue] = {'titre': titre, 'vues_mois': vues_mois(langue, titre, aujourdhui, sources) if titre else 0}
        except Exception as x:
            res[langue] = None
            r = raison(x, 'wikipedia')
            r = r if isinstance(x, ErreurReseau) and x.code == 'abandon' else r.replace('Wikipédia :', f'Wikipédia en {nom} :')
            if r not in erreurs: erreurs.append(r)
    return res


# ——— YouTube (seulement avec une clé, gratuite) ———
def cle_youtube():
    c = os.environ.get('YOUTUBE_API_KEY')
    f = RACINE / 'donnees' / 'cle-youtube.txt'
    if not c and f.exists():
        try: c = f.read_text(encoding='utf-8').strip()
        except Exception: c = None
    return c or None

def mesurer_youtube(sujet, cle, sources, erreurs):
    base = 'https://www.googleapis.com/youtube/v3/search?' + urllib.parse.urlencode(
        {'part': 'snippet', 'type': 'video', 'q': sujet, 'maxResults': 50, 'relevanceLanguage': 'fr'})
    sources.append(base)   # l'adresse sans la clé
    try:
        r = appeler(base, cle)
        items = r.get('items') or []
        ids = [i.get('id', {}).get('videoId') for i in items if i.get('id', {}).get('videoId')]
        # totalResults est une estimation de YouTube : elle suffit pour dire « beaucoup » ou « peu »
        y = {'videos': int((r.get('pageInfo') or {}).get('totalResults') or len(items)),
             'createurs': len({(i.get('snippet') or {}).get('channelId') for i in items} - {None}),
             'vues_mediane': None, 'source': 'YouTube'}
        if ids:
            b2 = 'https://www.googleapis.com/youtube/v3/videos?' + urllib.parse.urlencode({'part': 'statistics', 'id': ','.join(ids)})
            sources.append(b2)
            s = appeler(b2, cle)
            v = [int(i['statistics']['viewCount']) for i in s.get('items') or [] if (i.get('statistics') or {}).get('viewCount') is not None]
            if v: y['vues_mediane'] = int(statistics.median(v))
        return y
    except Exception as x:
        r = raison(x, 'youtube', cle)
        if r not in erreurs: erreurs.append(r)
        return None


# ——— les preuves passées par Clap (--videos) ———
def nettoyer_lien(l):
    if not isinstance(l, dict): return None
    url = str(l.get('url') or '').strip()
    if not re.match(r'https?://\S+$', url): return None
    v = nombre(l.get('vues'))
    p = str(l.get('plateforme') or '').strip().lower()
    return {'url': url, 'titre': str(l.get('titre') or '').strip(), 'vues': int(v) if v is not None else None,
            'langue': str(l['langue']).strip().lower() or None if l.get('langue') else None,
            'plateforme': p if p in PLATEFORMES else 'autre',
            # 3.17 (recettes/calque.md) : la durée lue, pour calquer de préférence une vidéo au même format (moins de 3 min)
            'duree': int(nombre(l.get('duree'))) if nombre(l.get('duree')) is not None else None}

def unir(avant, nouveaux):
    k = lambda x: str(x).strip().casefold()
    out, vus = list(avant or []), {k(x) for x in avant or []}
    for x in nouveaux or []:
        if isinstance(x, str) and x.strip() and k(x) not in vus: out.append(x.strip()); vus.add(k(x))
    return out

def ranger_preuves(e, p):
    """range dans l'entrée e ce que Clap a trouvé (p) : sans doublon d'adresse, sans rien perdre de ce qui y était"""
    if not isinstance(p, dict): return
    v = dict(e.get('videos') or {})
    donnes = False
    for k_in, k in (('videos', 'videos'), ('createurs', 'createurs'), ('vues_mediane', 'vues_mediane'), ('vues_medianes', 'vues_mediane')):
        n = nombre(p.get(k_in))
        if n is not None: v[k] = int(n); donnes = True
    if donnes:
        v['source'] = 'YouTube et recherche de Clap' if 'YouTube' in str(v.get('source') or '') else 'recherche de Clap'
        e['videos'] = v
    liens = [dict(l) for l in e.get('liens') or []]
    index = {l['url']: l for l in liens}
    for brut in p.get('liens') or []:
        l = nettoyer_lien(brut)
        if not l:
            r = 'un lien sans adresse web valable a été ignoré'   # une remarque, pas une panne : le sujet n'est pas remesuré pour ça
            if r not in e.setdefault('remarques', []): e['remarques'].append(r)
            continue
        if l['url'] in index:   # même adresse : on complète, une vue connue n'est jamais remplacée par null
            a = index[l['url']]
            for k, x in l.items():
                if x not in (None, '') and (a.get(k) in (None, '') or k == 'vues'): a[k] = x
        else: liens.append(l); index[l['url']] = l
    e['liens'] = liens
    for k in ('chaines', 'angles_pris', 'langues'):
        e[k] = unir(e.get(k), p.get(k) if isinstance(p.get(k), list) else [])
    e['langues'] = list(dict.fromkeys(x.lower() for x in e['langues']))


# ——— le score ———
# Chaque signal est ramené entre 0 et 1 sur une échelle logarithmique (passer de 1 000 à 10 000 compte autant que de 10 000 à
# 100 000), puis on fait la moyenne pondérée des SEULS signaux connus : un signal absent ne fait pas chuter le score, et
# chaque signal plus fort fait monter le score. Échelles :
#   wikipedia     vues fr + en par mois : 100 -> 0, 316 000 -> 1                       poids 40
#   videos        nombre de vidéos sur le sujet : 0 -> 0, 500 -> 1                      poids 10
#   createurs     créateurs différents : 0 -> 0, 50 -> 1                                poids 10
#   liens         liens à succès (100 000 vues ou plus) : 0 -> 0, 10 -> 1              poids 15
#   vues_mediane  vues médianes connues (liens et YouTube) : 100 -> 0, 1 million -> 1   poids 15
#   vues_somme    somme des vues connues des liens : 1 000 -> 0, 10 millions -> 1       poids 10
# Puis : score = 100 × moyenne pondérée, plus l'ajustement des résultats de la chaîne (--resultats), entre 0 et 100.
POIDS = {'wikipedia': 40, 'videos': 10, 'createurs': 10, 'liens': 15, 'vues_mediane': 15, 'vues_somme': 10}

def lg(x): return math.log10(1 + max(0.0, x))

def signaux(e):
    s = {}
    W = e.get('wikipedia') or {}
    mesures = [W.get(l) for l in ('fr', 'en') if isinstance(W.get(l), dict)]
    if mesures: s['wikipedia'] = borne((lg(sum(m.get('vues_mois') or 0 for m in mesures)) - 2) / 3.5)
    v = e.get('videos') or {}
    if nombre(v.get('videos')) is not None: s['videos'] = borne(lg(nombre(v['videos'])) / lg(500))
    if nombre(v.get('createurs')) is not None: s['createurs'] = borne(lg(nombre(v['createurs'])) / lg(50))
    liens = e.get('liens') or []
    connues = [l['vues'] for l in liens if isinstance(l.get('vues'), (int, float))]
    if liens: s['liens'] = borne(lg(sum(1 for x in connues if x >= SUCCES)) / lg(10))
    medianes = [m for m in (statistics.median(connues) if connues else None, nombre(v.get('vues_mediane'))) if m is not None]
    if medianes: s['vues_mediane'] = borne((lg(max(medianes)) - 2) / 4)
    if connues: s['vues_somme'] = borne((lg(sum(connues)) - 3) / 4)
    return s

def niveau(score):
    return 'très forte' if score >= 70 else 'forte' if score >= 45 else 'moyenne' if score >= 25 else 'faible'

def noter(e):
    s = signaux(e)
    total = sum(POIDS[k] for k in s)
    base = round(100 * sum(POIDS[k] * x for k, x in s.items()) / total) if total else 0
    e['score_mesure'] = base
    e['score'] = int(max(0, min(100, base + int(e.get('ajustement') or 0))))
    e['niveau'] = niveau(e['score'])
    return e


# ——— la preuve de succès ———
def vues_wikipedia(e):
    W = e.get('wikipedia') or {}
    return sum((W.get(l) or {}).get('vues_mois') or 0 for l in ('fr', 'en') if isinstance(W.get(l), dict))

def a_une_preuve(e):
    """une vraie preuve qu'une VIDÉO sur ce sujet a déjà cartonné (depuis 3.17, après la relecture de l'audit) : au moins une
    vidéo à 100 000 vues lues, ou, mesuré par YouTube lui-même (clé), 3 créateurs ou plus et des vues médianes de 50 000 ou
    plus. Les consultations Wikipédia disent que le sujet intéresse, pas qu'une vidéo a marché : elles comptent dans le
    score, jamais comme preuve. Des liens ou un nombre de vidéos sans vues lues ne prouvent rien."""
    L = [l for l in e.get('liens') or [] if isinstance(l, dict) and re.match(r'https?://', str(l.get('url') or ''))]
    if any((nombre(l.get('vues')) or 0) >= SUCCES for l in L): return True
    y = e.get('youtube') or {}
    return (nombre(y.get('createurs')) or 0) >= 3 and (nombre(y.get('vues_mediane')) or 0) >= SUCCES // 2

def prouve(compte_ou_dossier, sujet):
    """l'entrée de la carte si le sujet y est et qu'il a une vraie preuve de succès (a_une_preuve), sinon None"""
    try: d = dossier_de(compte_ou_dossier)
    except SystemExit: return None
    k = cle_sujet(sujet)
    if not k: return None
    for e in lire_carte(d)['sujets']:
        if cle_sujet(e.get('sujet')) == k: return e if a_une_preuve(e) else None
    return None


# ——— mesurer et ranger ———
def frais(e, aujourdhui):
    try: d = datetime.date.fromisoformat(str(e.get('date')))
    except ValueError: return False
    return (aujourdhui - d).days < FRAIS and not e.get('erreurs')


def entree_vide(s):
    return {'sujet': s, 'thematique': None, 'score': 0, 'score_mesure': 0, 'niveau': 'faible', 'wikipedia': {'fr': None, 'en': None},
            'videos': None, 'liens': [], 'chaines': [], 'angles_pris': [], 'langues': [], 'sources': [], 'erreurs': [], 'date': None}

def mesurer(dossier, sujets, preuves=None, thematique=None, forcer=False, aujourdhui=None):
    """mesure les sujets, les range dans la carte du dossier et rend leurs entrées (dans l'ordre de la chaîne) ;
    chaque entrée rendue porte en plus `deja_mesure` (jamais écrit dans la carte)"""
    aujourdhui = aujourdhui or datetime.date.today()
    preuves = preuves if isinstance(preuves, dict) else {}
    par_cle = {cle_sujet(k): v for k, v in preuves.items()}
    liste, vus = [], set()
    for s in [x for x in sujets or [] if isinstance(x, str)] + list(preuves.keys()):
        k = cle_sujet(s)
        if k and k not in vus: vus.add(k); liste.append(s.strip())
    carte = lire_carte(dossier)
    index = {cle_sujet(e.get('sujet')): e for e in carte['sujets']}
    cle = cle_youtube()
    deja = {}
    for s in liste:
        k = cle_sujet(s)
        e = index.get(k)
        if e is None:
            e = entree_vide(s); carte['sujets'].append(e); index[k] = e
        deja[k] = bool(not forcer and frais(e, aujourdhui))
        if not deja[k]:
            sources, erreurs = [], []
            W = mesurer_wikipedia(s, aujourdhui, sources, erreurs)
            avant = e.get('wikipedia') or {}
            # une langue qu'on n'a pas pu mesurer cette fois garde sa dernière mesure
            e['wikipedia'] = {l: W.get(l) if W.get(l) is not None else avant.get(l) for l in ('fr', 'en')}
            if cle:
                y = mesurer_youtube(s, cle, sources, erreurs)
                if y:
                    e['videos'] = {**(e.get('videos') or {}), **y}
                    e['youtube'] = {'createurs': y['createurs'], 'vues_mediane': y['vues_mediane']}   # mesuré par YouTube : peut prouver
            e['sources'], e['erreurs'], e['date'] = sources, erreurs, aujourdhui.isoformat()
        if thematique: e['thematique'] = thematique
        e.setdefault('thematique', None)
        if k in par_cle: ranger_preuves(e, par_cle[k])
        noter(e)
    carte['date'] = aujourdhui.isoformat()
    ecrire_carte(dossier, carte)
    if cle:   # par prudence : la clé ne doit jamais avoir atteint le fichier
        f = pathlib.Path(dossier) / 'demande.json'
        t = lire_texte(f)
        if cle in t: f.write_text(t.replace(cle, '…'), encoding='utf-8')
    return [{**e, 'deja_mesure': deja[cle_sujet(e['sujet'])]} for e in carte['sujets'] if cle_sujet(e['sujet']) in deja]


# ——— les résultats des vidéos de la chaîne (--resultats) ———
def tenir_compte_des_resultats(dossier):
    """monte ou baisse les sujets d'une thématique d'après ce que ses vidéos ont gardé, et marque les sujets déjà traités"""
    try: etat = json.loads(lire_texte(pathlib.Path(dossier) / 'etat.json'))
    except Exception: etat = {}
    par_theme, traites, titres, notees = {}, {}, {}, 0
    for vid, v in (etat.get('videos') or {}).items():
        if not isinstance(v, dict): continue
        p = v.get('preuve') if isinstance(v.get('preuve'), dict) else {}
        if p.get('sujet'): traites.setdefault(cle_sujet(p['sujet']), []).append(vid)
        elif v.get('titre'): titres[vid] = f" {cle_sujet(v['titre'])} "   # une vidéo d'avant 3.17, sans preuve : son titre dit son sujet
        if isinstance(v.get('resultats'), dict) and v['resultats']: notees += 1
        R = v.get('resultats') if isinstance(v.get('resultats'), dict) else {}
        reste = nombre(R.get('reste'))
        th = v.get('categorie') or p.get('thematique')
        if reste is not None and th: par_theme.setdefault(th, []).append(reste)
    moyennes = {th: sum(r) / len(r) for th, r in par_theme.items()}
    carte = lire_carte(dossier)
    for e in carte['sujets']:
        e.pop('ajuste', None); e['ajustement'] = 0
        th = e.get('thematique'); m = moyennes.get(th)
        if m is not None and (m >= 70 or m < 50):
            n = len(par_theme[th]); signe = BONUS if m >= 70 else -BONUS
            e['ajustement'] = signe
            e['ajuste'] = (f"{'+' if signe > 0 else '−'}{BONUS} points : les vidéos de la thématique « {th} » ont "
                           f"{'bien' if signe > 0 else 'mal'} gardé les gens ({round(m)} % restés en moyenne, sur {n} vidéo{'s' if n > 1 else ''})")
        k = cle_sujet(e.get('sujet'))
        t = list(traites.get(k) or [])
        # les vidéos d'avant 3.17 n'ont pas de preuve : le sujet est traité quand leur titre le nomme (« Le Titanic » dans
        # « Le Titanic aurait pu être sauvé »), seulement pour un nom de sujet assez long pour ne pas se tromper
        if len(k) >= 5: t += [vid for vid, ti in titres.items() if f' {k} ' in ti and vid not in t]
        if t: e['traite'] = t
        else: e.pop('traite', None)
        noter(e)
    carte['date'] = carte.get('date') or datetime.date.today().isoformat()
    carte['resultats'] = {'date': datetime.date.today().isoformat(), 'videos_notees': notees}
    return ecrire_carte(dossier, carte)


# ——— la sortie en français ———
def ligne(e):
    W = e.get('wikipedia') or {}
    def part(l, nom):
        x = W.get(l)
        if not isinstance(x, dict): return f'{nom} non mesuré'
        if not x.get('titre'): return f"pas d'article en {nom}"
        return f"{milliers(x.get('vues_mois') or 0)}" + (' vues par mois' if l == 'fr' else '') + f' en {nom}'
    d = [f"Wikipédia : {part('fr', 'français')}, {part('en', 'anglais')}"]
    v = e.get('videos') or {}
    if v.get('videos') is not None: d.append(f"{milliers(v['videos'])} vidéo{'s' if v['videos'] > 1 else ''}")
    if v.get('createurs') is not None: d.append(f"{milliers(v['createurs'])} créateur{'s' if v['createurs'] > 1 else ''}")
    if v.get('vues_mediane') is not None: d.append(f"{milliers(v['vues_mediane'])} vues médianes")
    L = e.get('liens') or []
    if L:
        connues = [l['vues'] for l in L if isinstance(l.get('vues'), (int, float))]
        t = f"{len(L)} lien{'s' if len(L) > 1 else ''}"
        if connues: t += f' ({milliers(sum(connues))} vues connues au total)'
        if not any(v >= SUCCES for v in connues): t += f', aucun à {milliers(SUCCES)} vues lues'
        d.append(t)
    s = f"{e['sujet']} : {e['score']}/100, {e['niveau']} ({', '.join(d)})"
    if e.get('thematique'): s += f" ; thématique {e['thematique']}"
    if e.get('ajuste'): s += f" ; {e['ajuste']}"
    if e.get('traite'): s += f" ; déjà traité par : {', '.join(e['traite'])}"
    if e.get('erreurs'): s += f" ; mesure incomplète : {' ; '.join(e['erreurs'])}"
    if e.get('remarques'): s += f" ; {' ; '.join(e['remarques'])}"
    if e.get('deja_mesure'): s += f" ; mesuré le {e.get('date')}, pas remesuré"
    if e.get('angles_pris'): s += f" ; angles déjà pris : {' ; '.join(map(str, e['angles_pris'][:4]))}"
    s += ' ; PROUVÉ' if a_une_preuve(e) else ' ; PAS ENCORE PROUVÉ (Clap ne peut pas le proposer)'
    return s

def valeur(a, nom):
    i = a.index(nom) if nom in a else -1
    return a[i + 1] if 0 <= i < len(a) - 1 else None

def main(argv=None):
    a = list(sys.argv[1:] if argv is None else argv)
    aide = any(x in a for x in ('--aide', '-h', '--help'))
    if not a or aide or '--compte' not in a:
        print(__doc__); return 0 if aide else 1
    d = dossier_compte(valeur(a, '--compte'))
    en_json = '--json' in a
    if '--voir' in a:
        c = lire_carte(d); c['sujets'] = ordre_chaine(c)
        if en_json: print(json.dumps(c, ensure_ascii=False)); return 0
        if not c['sujets']: print("La carte de la demande de cette chaîne est vide : mesure d'abord des sujets avec --sujets."); return 0
        try: age = (datetime.date.today() - datetime.date.fromisoformat(str(c.get('date')))).days
        except ValueError: age = None
        print(f"La carte de la demande de cette chaîne (mise à jour le {c.get('date')}), dans l'ordre où je la prends :")
        if age is not None and age >= FRAIS:
            print(f"  (elle a {age} jours : fais d'abord la mise à jour légère de la semaine, recettes/demande.md)")
        for e in c['sujets']: print('  ' + ligne(e))
        return 0
    theme = valeur(a, '--thematique')
    try:
        if '--fichier' in a:
            F = json.loads(lire_texte(pathlib.Path(valeur(a, '--fichier') or '')))
            if not isinstance(F, dict): raise ValueError
            sujets, preuves, theme = F.get('sujets') or [], F.get('videos') or {}, theme or F.get('thematique')
        else:
            sujets = json.loads(valeur(a, '--sujets') or '[]')
            preuves = json.loads(valeur(a, '--videos') or '{}')
        if isinstance(sujets, str): sujets = [sujets]
        if not isinstance(sujets, list) or not isinstance(preuves, dict): raise ValueError
    except (ValueError, OSError):
        print('--sujets attend une liste JSON (["Sujet 1", "Sujet 2"]) et --videos un objet JSON ({"Sujet 1": {"videos": 40}}) ; '
              '--fichier, un fichier JSON lisible {"sujets": [...], "videos": {...}}.')
        return 1
    if not sujets and not preuves and '--resultats' not in a:
        print('Aucun sujet à mesurer : donne-les avec --sujets \'["Sujet 1", "Sujet 2"]\'.'); return 1
    rendus = mesurer(d, sujets, preuves, thematique=theme, forcer='--forcer' in a) if (sujets or preuves) else []
    if '--resultats' in a:
        carte = tenir_compte_des_resultats(d)
        neufs = {cle_sujet(e['sujet']): e for e in carte['sujets']}
        rendus = [{**neufs[cle_sujet(e['sujet'])], 'deja_mesure': e['deja_mesure']} for e in rendus] if rendus else carte['sujets']
    rendus = ordre_chaine({'graine': lire_carte(d).get('graine'), 'sujets': rendus})
    refus = [message_refus(s) for s in sorted(ABANDONNEES)]
    if en_json: print(json.dumps({'sujets': rendus, 'refus': refus}, ensure_ascii=False)); return 0
    if '--resultats' in a and not (sujets or preuves): print('La carte, après les résultats des vidéos de la chaîne :')
    for e in rendus: print(ligne(e))
    for r in refus: print(r + '.')
    return 0

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    sys.exit(temps.mesurer('recherche:demande', main))
