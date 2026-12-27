#!/usr/bin/env python3
"""Les bruitages de Clap : une banque de sons libres de droits (moteur/public/bruitages/, jamais montrée à l'utilisateur),
rangée par SITUATIONS (« une porte qui claque », « des pièces qui tombent »…). Chaque son a été écouté par deux modèles
d'écoute, et n'est relié à une situation que s'ils sont d'accord (vendeur/situations.py) : on ne choisit jamais un son au
hasard dans une catégorie.

  python3 outils/bruitages.py --proposer <dossier> [--compte <compte>]
        -> lit ce qu'on voit dans chaque image du texte de la vidéo et propose les bruits, chacun à son moment ; puis la liste de
           toutes les situations, rangées par lieu (sans le dossier : la liste seule, comme --situations)
  python3 outils/bruitages.py --pour "<ce qu'on voit>" -> les situations les plus proches de ces mots (pour trouver l'id)
  python3 outils/bruitages.py --placer <dossier> [--compte <compte>]
        -> lit <dossier>/bruitages.json, la liste des moments où l'on VOIT quelque chose qui fait du bruit :
             [{"situation": "porte-claque", "sur": "la porte claque"}, {"situation": "pluie", "t": 3.2, "duree": 10}, …]
             "sur" = les mots dits à ce moment (le son tombe au début du premier mot ; "fin": true pour la fin du dernier),
             ou "t" = le temps exact en secondes ; "volume" et "duree" facultatifs (sinon ceux de la situation)
             chaque son commence dans le plan où l'on voit ce qui le produit et s'arrête à la fin de ce plan (plans.tsx) ;
             "plans": n = il dure n plans, quand les plans suivants le montrent aussi (la pluie qui continue)
           trouve pour chacun le meilleur son (ceux que la chaîne a le moins entendus d'abord, jamais deux fois le même dans
           une vidéo), le cale, règle son volume selon son type (toujours sous la voix), vérifie qu'il n'y en a ni trop ni
           trop rapprochés, et écrit "sons" dans config.json (les sons de base déjà écrits à la main sont gardés).
Gratuit. Les sons viennent de banques du domaine public (CC0, voir moteur/public/bruitages/LICENCES.txt) ou sont fabriqués par
le calcul ; au montage, chacun est joué un peu plus grave ou plus aigu selon son moment.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import difflib, json, pathlib, random, re, shutil, subprocess, sys, time, unicodedata
RACINE = pathlib.Path(__file__).resolve().parent.parent
BANQUE = RACINE / 'moteur' / 'public' / 'bruitages'
JEUX = ('quiz', 'vraifaux', 'emojis', 'duel', 'preferes')
# depuis la banque de vrais enregistrements (décembre 2026), « on frappe » ou un marteau sont déjà plusieurs coups dans le même
# son : plus rien n'est répété (un son répété trois fois en ferait neuf)
REPETE = {}


def blanc_apres(t, mots, maxi=1.5):
    """si t tombe pendant que la voix parle, le début du premier blanc (au moins 0,25 s sans parole) dans les maxi secondes
    qui suivent ; sinon None. Un bruitage posé sur un mot est couvert par la voix : dans le blanc juste après, il s'entend."""
    M = sorted((float(w['s']), float(w['e'])) for w in mots if 's' in w and 'e' in w)
    if not M: return None
    suivants = [s for s, _ in M[1:]] + [M[-1][1] + 9.0]   # après le dernier mot : un long blanc
    parle = False
    for (s, e), s2 in zip(M, suivants):
        if s - 0.05 <= t <= e + 0.05 or (e <= t <= s2 and s2 - e < 0.25): parle = True; break
    if not parle: return None
    for (s, e), s2 in zip(M, suivants):
        if e >= t - 0.05 and s2 - e >= 0.25:
            return round(e + 0.05, 2) if e + 0.05 - t <= maxi else None
    return None


def lire(f, defaut):
    try: return json.loads(pathlib.Path(f).read_text(encoding='utf-8'))
    except Exception: return defaut


def catalogue(): return lire(BANQUE / 'catalogue.json', [])

# 3.18 (« ils doivent pas tous être au même niveau de son à l'écoute ») : les fichiers de la banque n'ont pas la même force
# ressentie (jusqu'à 30 dB d'écart : un plouf bref presque muet, une corne presque aussi forte que la voix). Chaque son posé est
# ramené à la même force, mesurée sur LA PARTIE QU'ON ENTEND (il s'arrête avec son image : un avion coupé au bout d'une seconde
# n'a joué que son approche), avant le réglage de son type. La force se mesure comme l'oreille l'entend (pondération A) ; à cette
# force, un son « action » passe environ 6 dB sous la voix (voix mesurées de −24 à −27,5 dB de la même façon).
CIBLE = -20.0
_FORCE = {}

def oreille(y, sr=22050):
    """le son tel que l'oreille l'entend (pondération A) : les graves sous 150 Hz, presque inaudibles et absents d'un haut-parleur
    de téléphone, ne comptent presque plus (sans elle, un choc sourd fait de graves paraissait fort, était baissé, et disparaissait)"""
    import numpy as np
    if len(y) < 64: return y
    f = np.fft.rfftfreq(len(y), 1 / sr); f2 = f ** 2
    ra = (12194.0 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194.0 ** 2) + 1e-30)
    return np.fft.irfft(np.fft.rfft(y) * ra * 10 ** (2.0 / 20), len(y))

def force(y, sr=22050):
    """la force ressentie (dB) : la moyenne des moments actifs (à moins de 20 dB du plus fort), après la pondération de l'oreille"""
    import numpy as np
    y = oreille(y, sr); h = max(1, int(0.05 * sr)); m = max(1, len(y) // h)
    e = np.sqrt((y[:m * h].reshape(m, h) ** 2).mean(1)) + 1e-9 if len(y) >= h else np.array([np.sqrt((y ** 2).mean()) + 1e-9])
    db = 20 * np.log10(e); actif = db[db > db.max() - 20]
    return float(20 * np.log10(np.sqrt((10 ** (actif / 10)).mean())))

def lire_mono(f, secondes=None):
    """le son (ses « secondes » premières secondes) en mono à 22 050 Hz, pour le mesurer. 3.29 : par le FFmpeg de Clap, et dans
    un fichier temporaire refermé avant de s'en servir : sous Windows, resté ouvert, il ne pouvait pas être effacé, la mesure
    échouait sans rien dire (chaque son gardait le réglage du catalogue, son attaque valait 0) et le fichier restait sur le disque."""
    import numpy as np, os, tempfile, wave
    try:
        import systeme; ff = systeme.ffmpeg()
    except Exception: ff = 'ffmpeg'
    fd, nom = tempfile.mkstemp(suffix='.wav'); os.close(fd); tmp = pathlib.Path(nom)
    try:
        subprocess.run([ff, '-v', 'error', '-y', '-i', str(f), *(['-t', str(secondes)] if secondes else []), '-ac', '1', '-ar', '22050',
                        '-c:a', 'pcm_s16le', str(tmp)], check=True, capture_output=True)
        with wave.open(str(tmp)) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768.0
    finally:
        try: tmp.unlink()
        except OSError: pass   # tenu un instant par un antivirus : la mesure, elle, est faite

_ATTAQUE = {}
def attaque(fichier):
    """le temps (secondes, 0,3 au plus) entre le début du fichier et le moment où son bruit arrive vraiment (le premier
    instant à 30 % de sa force la plus haute) : certains fichiers commencent par un petit silence, qui ferait arriver le choc
    après l'image ; la pose le joue donc d'autant plus tôt"""
    if fichier in _ATTAQUE: return _ATTAQUE[fichier]
    a = 0.0
    try:
        import numpy as np
        y = lire_mono(BANQUE.parent / fichier, 3)
        h = 220
        e = np.sqrt((y[:len(y) // h * h].reshape(-1, h) ** 2).mean(1)) if len(y) >= h else np.array([0.0])
        if e.max() > 0: a = min(0.3, float(np.argmax(e >= 0.3 * e.max())) * h / 22050)
    except Exception: pass
    _ATTAQUE[fichier] = round(a, 2); return _ATTAQUE[fichier]

_CRETE = {}
def vol_permis(fichier, du=None):
    """le volume le plus haut permis pour la partie jouée de ce son : au-delà de 1 pour un fichier enregistré trop bas (le moteur
    l'accepte), mais jamais au point que sa crête, jouée sous la voix (× 0,75), dépasse 0,7 : un son remonté ne sature jamais"""
    egal_joue(fichier, du); c = _CRETE.get((fichier, round(float(du), 2) if du else None))
    return 1.0 if not c else round(max(0.3, min(4.0, 0.7 / (0.75 * c))), 3)

def egal_joue(fichier, du=None):
    """le facteur (0,25 à 8) qui ramène la partie jouée de ce son (ses `du` premières secondes) à la force commune"""
    cle = (fichier, round(float(du), 2) if du else None)
    if cle in _FORCE: return _FORCE[cle]
    k = None
    try:
        import numpy as np
        y = lire_mono(BANQUE.parent / fichier, du)
        k = 10 ** ((CIBLE - force(y)) / 20)
        _CRETE[cle] = float(np.abs(y).max()) if len(y) else 0.0
    except Exception:
        k = next((x.get('egal') for x in catalogue() if x.get('fichier') == fichier), None)
    try: k = max(0.25, min(8.0, float(k or 1)))
    except (TypeError, ValueError): k = 1.0
    _FORCE[cle] = round(k, 3); return _FORCE[cle]
def situations(): return lire(BANQUE / 'situations.json', [])


def arg(a, nom, defaut=None):
    return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else defaut


def simple(t):
    # l'apostrophe courbe sépare aussi deux mots (« s’envole » devenait « senvole », et « l’eau » « leau »)
    t = str(t).replace('œ', 'oe').replace('Œ', 'Oe').replace('æ', 'ae').replace('’', ' ')
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.findall(r'[a-z0-9]+', t)


VIDES = {'un', 'une', 'des', 'de', 'du', 'la', 'le', 'les', 'qui', 'que', 'on', 'l', 'd', 'qu', 'dans', 'sur', 'au', 'a', 'et', 'se', 's'}


def proches(texte, S, n=5):
    """les situations auxquelles ce texte fait penser, puis celles dont les mots lui ressemblent le plus"""
    try: D = devines(texte)
    except ImportError: D = []
    m = [w for w in simple(texte) if w not in VIDES]
    def note(s):
        cible = [w for w in simple(s['fr'] + ' ' + s['id'].replace('-', ' ')) if w not in VIDES]
        if not m or not cible: return 0
        return sum(max(difflib.SequenceMatcher(None, w, c).ratio() for c in cible) for w in m) / len(m)
    return sorted(S, key=lambda s: (D.index(s['id']) if s['id'] in D else 99, -note(s)))[:n]


_MOTIFS = None
def devines(texte):
    """les situations auxquelles ce texte fait penser (outils/bruitages_mots.py), la plus précise d'abord : [id]"""
    global _MOTIFS
    if _MOTIFS is None:
        from bruitages_mots import FAMILLES
        motif = lambda m: re.compile(r'\b' + re.escape(m.strip().rstrip('*')) + (r'\w*' if m.strip().endswith('*') else r'(?:s|x|es)?') + r'\b')
        _MOTIFS = [(i.strip(), [[motif(m) for m in a.split('+')] for a in L.split('|') if a.strip()])
                   for t in FAMILLES.values() for i, _, L in (l.partition(':') for l in t.strip().splitlines())]
    t, R = ' '.join(simple(texte)), []
    for i, A in _MOTIFS:
        P = [(len(a), -min(m.start() for m in v)) for a in A for v in [[x.search(t) for x in a]] if all(v)]
        if P: R.append((max(P), i))
    return [i for _, i in sorted(R, key=lambda x: x[0], reverse=True)]


def debuts_phrases(T, mots):
    """le moment où commence chaque phrase du texte dans la voix (None si elle ne s'y retrouve pas)"""
    M = [(s, float(w['s'])) for w in mots if 's' in w for s in simple(w.get('w', ''))]; i, R = 0, []
    for p in T:
        m = simple(p)[:5]
        def juste(j): return sum(j + k < len(M) and difflib.SequenceMatcher(None, M[j + k][0], c).ratio() >= 0.75 for k, c in enumerate(m)) >= max(1, len(m) - 1)
        j = next((j for j in range(i, len(M)) if juste(j)), None) if m else None
        R.append(None if j is None else M[j][1]); i = i if j is None else j + 1
    return R


def etat_video(d, compte=None):
    etat = lire(d.parent.parent / 'etat.json' if compte is None else RACINE / 'donnees' / 'comptes' / compte / 'etat.json', {})
    return (etat.get('videos') or {}).get(d.name) or {}


def liste_situations():
    """toutes les situations qui ont un son, une ligne par lieu (3.33 : 6 fois plus court qu'une par une) ; ce qu'on voit n'est
    écrit que lorsque l'id ne suffit pas"""
    from bruitages_mots import FAMILLES
    S = {s['id']: s['fr'] for s in situations() if s['sons']}; vus = set()
    def dit(i):
        connus = [m[:4] for m in simple(i)]; reste = [m for m in simple(S[i]) if m not in VIDES and m not in ('quelqu', 'chose', 'quelque', 'tout', 'fait') and m[:4] not in connus]
        return f'{i} ({S[i]})' if len(reste) > 1 else i
    for nom, t in FAMILLES.items():
        L = [i for i in (l.split(':')[0].strip() for l in t.strip().splitlines()) if i in S]; vus |= set(L)
        if L: print(f'- {nom} : ' + ', '.join(dit(i) for i in L))
    if set(S) - vus: print('- autres : ' + ', '.join(dit(i) for i in S if i not in vus))


def proposer(d, compte=None):
    """3.33 : une montre à gousset en gros plan restait sans son tic-tac. Clap lit ce qu'on voit dans chaque image et propose les
    bruits, au moment où la phrase commence : Claude garde ceux qu'on voit vraiment faire ce bruit, et les cale sur l'image."""
    d = pathlib.Path(d); T = [t for t in etat_video(d, compte).get('texte') or [] if isinstance(t, dict)]
    S = {s['id']: s for s in situations() if s['sons']}; mots = (lire(d / 'minutage.json', {}) or {}).get('mots') or []
    D, n, V = debuts_phrases([t.get('phrase') or '' for t in T], mots), 0, [[i for i in devines(t.get('image') or '') if i in S][:3] for t in T]
    for k, (t, deb) in enumerate(zip(T, D)):
        vu = [i for i in V[k] if not k or i not in V[k - 1]]; dit = [i for i in devines(t.get('phrase') or '') if i in S and i not in V[k]][:2]
        if not vu and not dit: continue
        if not n: print('Ce qui fait du bruit dans tes images. Garde ce qu’on voit vraiment faire ce bruit, cale « t » sur l’image, ajoute ce qui manque :')
        n += 1; quand = f'"t": {round(deb, 2)}' if deb is not None else f'"sur": {json.dumps(" ".join((t.get("phrase") or "").split()[:4]), ensure_ascii=False)}'
        print(f"« {(t.get('phrase') or '').strip()} »")
        for i in vu:
            n2 = next((m for m in range(1, len(T) - k) if i not in V[k + m]), len(T) - k)   # encore là à l'image d'après : un seul son, qui dure
            print(f'   {{"situation": "{i}", {quand}' + (f', "plans": {n2}' if n2 > 1 else '') + f'}}   {S[i]["fr"]}')
        if dit: print('   seulement dit (à garder si on le voit) : ' + ', '.join(f'{i} ({S[i]["fr"]})' for i in dit))
    if T and not n: print('Rien dans tes images ne fait penser à un bruit : regarde quand même la liste.')
    print('\nToutes les situations, par lieu :'); liste_situations()


def bornes_plans(d):
    """les plans de la vidéo [(début, fin)], dans l'ordre : lus par le moteur (outils/plans_temps.mjs, qui comprend les
    constantes et les calculs : « [S[2], S[3], … »), sinon dans les lignes « [début, fin, () => … » de <dossier>/plans.tsx"""
    try:
        node = shutil.which('node')
        r = subprocess.run([node, str(RACINE / 'outils' / 'plans_temps.mjs'), str(d)], capture_output=True, text=True, timeout=90) if node else None
        P = json.loads(r.stdout) if r and r.stdout.strip() else []
        if P: return sorted((float(a), float(b)) for a, b in P)
    except Exception: pass
    try: t = (pathlib.Path(d) / 'plans.tsx').read_text(encoding='utf-8')
    except Exception: return []
    i = t.find('export const PLANS')
    if i < 0: return []
    B = [(float(a), float(b)) for a, b in re.findall(r'(?m)^\s*\[\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,', t[i:])]
    if not B:
        # PLANS fabriqué depuis une liste de temps (« export const PLANS = TL.map(([a, b], i) => [a, b, S[i]]) ») : on lit la liste
        m = re.search(r'PLANS[^=]*=\s*(\w+)\s*\.map', t[i:])
        j = t.find(f'const {m.group(1)}') if m else -1
        if j >= 0:
            k = t.find('];', j)
            B = [(float(a), float(b)) for a, b in re.findall(r'\[\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\]', t[j:k if k > 0 else None])]
    return sorted(B)


def fin_du_plan(t, plans, n=1):
    """un son ne dure que tant qu'on voit ce qui le produit : la fin du plan où il commence, ou des n plans à partir de
    celui-là (« plans » dans bruitages.json) ; None si les plans sont inconnus"""
    k = next((j for j, (a, b) in enumerate(plans) if a - 0.05 <= t < b), None)
    if k is None: return None
    return plans[min(len(plans) - 1, k + max(1, int(n)) - 1)][1]


AMBIANCES = None
def est_ambiance(fichier):
    """ce son de la banque est-il une ambiance (un son qui dure : pluie, vent, foule…) ?"""
    global AMBIANCES
    if AMBIANCES is None:
        A = {s['id'] for s in situations() if s.get('type') == 'ambiance'}
        AMBIANCES = {x['fichier'] for x in catalogue() if any(s[0] in A for s in x.get('situations') or [])}
    return fichier in AMBIANCES or bool(re.search(r'bruitages/(ambiance|vent|eau|orage|feu|nature|vehicule|applaudissements|horloge|tension)/', fichier))


def moment(x, mots):
    """le temps du son : "t", ou le début (la fin avec "fin") des mots "sur" dans la voix (minutage.json)"""
    if isinstance(x.get('t'), (int, float)): return float(x['t'])
    cible = [w for w in simple(x.get('sur', ''))]
    if not cible or not mots: return None
    # 3.17 (essai « poignee-portiere » : « Et là » tombait sur le premier « et la » du texte) : d'abord les mots exacts, accents
    # compris ; seulement s'ils manquent, les mots qui ressemblent (la transcription écrit parfois un mot un peu autrement)
    exact = lambda t: re.findall(r"[a-zà-ÿœæç0-9]+", str(t).lower())
    ce = exact(x.get('sur', ''))
    E = [(s, w) for w in mots for s in (exact(w.get('w', '')) or [''])]
    for i in range(len(E) - len(ce) + 1):
        if ce and [E[i + k][0] for k in range(len(ce))] == ce:
            return float(E[i + len(ce) - 1][1]['e'] if x.get('fin') else E[i][1]['s'])
    M = [(simple(w.get('w', '')), w) for w in mots]
    plats = [(s, w) for ws, w in M for s in (ws or [''])]
    for i in range(len(plats)):
        if all(i + k < len(plats) and difflib.SequenceMatcher(None, plats[i + k][0], c).ratio() >= 0.8 for k, c in enumerate(cible)):
            return float(plats[i + len(cible) - 1][1]['e'] if x.get('fin') else plats[i][1]['s'])
    return None


def placer(d, compte=None):
    d = pathlib.Path(d)
    demandes = lire(d / 'bruitages.json', None)
    if not isinstance(demandes, list): print(f'{d}/bruitages.json manque : la liste des moments où l’on voit quelque chose qui fait du bruit.'); sys.exit(1)
    S = {s['id']: s for s in situations()}; C = {x['id']: x for x in catalogue()}
    mots = (lire(d / 'minutage.json', {}) or {}).get('mots') or []
    cfg = lire(d / 'config.json', {}) or {}
    plans = bornes_plans(d)
    if not plans: print('Attention : je ne trouve pas les temps des plans dans plans.tsx ; les sons ne seront pas coupés à la fin de leur image.', file=sys.stderr)
    style = etat_video(d, compte).get('style') or ''
    compte = compte or d.parent.parent.name
    FU = RACINE / 'donnees' / 'comptes' / compte / 'bruitages.json'
    U = lire(FU, {})
    random.seed(f'{compte}-{d.name}-{time.time()}')
    poses, refus, pris = [], [], set()
    for x in demandes:
        s = S.get(x.get('situation'))
        if not s:
            p = [y['id'] for y in proches(x.get('situation', '') + ' ' + x.get('sur', ''), [y for y in S.values() if y['sons']], 3)]
            refus.append(f"situation inconnue « {x.get('situation')} » (les plus proches : {', '.join(p)})"); continue
        if not s['sons']: refus.append(f"« {s['fr']} » : la banque n’a aucun son sûr pour cette situation, je n’en mets pas"); continue
        t = moment(x, mots)
        if t is None: refus.append(f"« {s['fr']} » : je ne trouve pas les mots « {x.get('sur')} » dans la voix"); continue
        # chaque son appartient à l'image qui le produit : il commence dans le plan où on la voit, et s'arrête à la fin de ce plan
        # (ou des n plans suivants, « plans » dans bruitages.json, quand eux aussi la montrent) ; jamais il ne déborde sur
        # une autre image
        nplans = max(1, int(x.get('plans') or 1))
        fin_plan = fin_du_plan(t, plans, nplans)
        limite = (fin_plan - 0.25) if fin_plan is not None else 1e9   # le dernier moment où il peut encore commencer
        vu, monte = t, 0.0
        if s['type'] != 'ambiance' and not isinstance(x.get('t'), (int, float)):
            b = blanc_apres(t, mots)
            if b is not None and b <= limite: t = b            # dans le blanc juste après les mots : on l'entend
            elif any(float(w['s']) - 0.05 <= t <= float(w['e']) + 0.05 for w in mots): monte = 0.1   # pas de blanc proche : un peu plus fort
        L = [i for i in s['sons'] if i in C and i not in pris]
        if not L: refus.append(f"« {s['fr']} » : plus de son différent pour cette situation dans cette vidéo"); continue
        # chaque son d'une situation a été gardé à l'écoute, et plusieurs exprès pour que deux chaînes n'aient pas le même son sur la
        # même image : ceux que la chaîne a le moins entendus d'abord, puis au hasard parmi tous (jamais toujours le premier)
        L.sort(key=lambda i: (U.get(i, 0), random.random()))
        son = C[L[0]]; pris.add(son['id'])
        vol = min(float(x.get('volume', s['volume'])) + monte, {'discret': 0.3, 'ambiance': 0.3, 'action': 0.45, 'jeu': 0.4, 'fort': 0.5}[s['type']])
        duree = float(x['duree']) if x.get('duree') else (min(30.0, float(s.get('duree', 12))) if s['type'] == 'ambiance' else None)
        poses.append({'t': round(max(0.0, t), 2), 'vu': vu, 'son': son['fichier'], 'vol': round(vol, 2), 'duree': duree, 'nplans': nplans,
                      'fin_plan': fin_plan, 'limite': limite, 'sit': s['id'], 'type': s['type']})
    # une action qu'on voit n'est jamais retirée : si elle tombe pendant le son d'avant, elle se décale juste après lui (au plus
    # 2 s plus tard, dans un blanc de la voix si l'un est tout près, et jamais hors de son image : sinon elle reste à sa place).
    # Les ambiances (pluie, vent…) ne comptent pas.
    poses.sort(key=lambda p: p['t'])
    duree_de = {x['fichier']: float(x.get('duree') or 0.5) for x in C.values()}
    garde, fin_avant = [], -9.0
    for p in poses:
        if p['type'] == 'ambiance': garde.append(p); continue
        voulu = p['t']
        if p['t'] < fin_avant:
            t2 = round(fin_avant, 2); b = blanc_apres(t2, mots, maxi=0.6)
            if b is not None and b - t2 <= 0.6: t2 = b
            if t2 - voulu > 2.0: refus.append(f"{p['son']} à {voulu} s : la seconde d’avant est déjà pleine de sons, retiré"); continue
            if t2 <= p['limite']: p['t'] = t2
        n, e = REPETE.get(p['sit'], (1, 0))
        fin_avant = p['t'] + min(1.2, duree_de.get(p['son'], 0.5)) + (n - 1) * e + 0.1
        garde.append(p)
    # trop de sons pour la durée : seuls les petits sons discrets partent (les derniers d'abord), jamais une action
    duree_v = float(cfg.get('duree') or (mots[-1]['e'] if mots else 30))
    jeu = style in JEUX; plafond = max(3, int(duree_v / (2 if jeu else 2.5)))
    for q in reversed([q for q in garde if q['type'] == 'discret']):
        if len([x for x in garde if x['type'] != 'ambiance']) <= plafond: break
        garde.remove(q); refus.append(f"{q['son']} à {q['t']} s : trop de bruitages pour {duree_v:.0f} s, ce petit son est retiré")
    # la fin de chaque son : jamais après la fin de son image (un fondu de 0,3 s au plus au changement de plan)
    for p in garde:
        if p['fin_plan'] is None: continue
        reste = p['fin_plan'] + 0.3 - p['t']
        long = p['duree'] if p['duree'] is not None else duree_de.get(p['son'], 0.5) * 1.05
        if long > reste: p['duree'] = round(max(0.4, reste), 2)
    # config.json : les sons de la banque sont remplacés ; les autres (sons de base écrits à la main) restent
    anciens = [s for s in cfg.get('sons') or [] if isinstance(s, list) and len(s) >= 2 and not str(s[1]).startswith('bruitages/')]
    # une suite de coups (« toc-toc-toc ») : le même son répété ; il compte pour un seul bruitage dans les règles ci-dessus
    joues = []
    for p in garde:
        n, e = REPETE.get(p['sit'], (1, 0))
        for k in range(n):
            t0 = round(p['t'] + k * e, 2)
            if p['fin_plan'] is not None and k and t0 > p['fin_plan'] - 0.1: break
            du = p['duree'] if p['duree'] is None or p['fin_plan'] is None else round(min(p['duree'], max(0.3, p['fin_plan'] + 0.3 - t0)), 2)
            # le bruit tombe pile sur l'image : un fichier qui commence par un petit silence part d'autant plus tôt (jamais avant le
            # début de son plan), et dure d'autant plus (sa fin ne bouge pas)
            if p['type'] != 'ambiance':
                deb = next((a for a, b in plans if a - 0.05 <= t0 < b), 0.0)
                av = round(min(attaque(p['son']), max(0.0, t0 - deb)), 2)
                if av >= 0.03: t0 = round(t0 - av, 2); du = round(du + av, 2) if du is not None else None
            joues.append([t0, p['son'], round(min(vol_permis(p['son'], du), p['vol'] * egal_joue(p['son'], du)), 3)] + ([du] if du is not None or p['nplans'] > 1 else []) + ([p['nplans']] if p['nplans'] > 1 else []))
    cfg['sons'] = sorted(anciens + joues, key=lambda s: float(s[0]))
    # 3.29 : la pose dit si chaque son a vraiment été mesuré (et pas réglé d'après le catalogue, faute de mesure). Le contrôle
    # (outils/verifier.py) ne passe alors rien : la tolérance « posé avant 3.29 sous Windows » ne vaut que pour les anciennes poses
    if all((s[1], round(float(s[3]), 2) if len(s) > 3 and s[3] else None) in _CRETE for s in joues): cfg['sons_mesure'] = 'reelle'
    else: cfg.pop('sons_mesure', None)
    (d / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding='utf-8')
    for p in garde:
        i = next((x['id'] for x in C.values() if x['fichier'] == p['son']), None)
        if i: U[i] = U.get(i, 0) + 1
    FU.parent.mkdir(parents=True, exist_ok=True); FU.write_text(json.dumps(U), encoding='utf-8')
    r = {'poses': [{'t': p['t'], 'son': p['son'], 'volume': p['vol'], 'situation': p['sit'], **({'duree': p['duree']} if p['duree'] is not None else {}),
                    **({'coups': REPETE[p['sit']][0]} if p['sit'] in REPETE else {})} for p in garde], 'refus': refus}
    print(json.dumps(r, ensure_ascii=False, indent=1))
    return r


def main():
    a = sys.argv[1:]
    S = situations()
    if not a: print(__doc__); sys.exit(1)
    if a[0] == '--proposer' and len(a) > 1 and not a[1].startswith('--'): proposer(a[1], arg(a, '--compte')); return
    if a[0] in ('--situations', '--liste', '--proposer'): liste_situations(); return
    if a[0] == '--pour':
        print(json.dumps([{'id': s['id'], 'on_voit': s['fr'], 'sons': len(s['sons'])} for s in proches(' '.join(a[1:]), S)], ensure_ascii=False, indent=0)); return
    if a[0] == '--placer': placer(a[1], arg(a, '--compte')); return
    if a[0] == '--choisir':
        print('« --choisir » n’existe plus : écris les moments dans bruitages.json, puis « --placer <dossier> » (voir --situations).'); sys.exit(1)
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main()
