#!/usr/bin/env python3
"""Deux écritures, un même son ? « ils collent » et « il colle », « petits poissons » et « petit poisson », « épaissit » et « épaisse
si » ne se distinguent pas à l'oreille. La réécoute des voix gratuites (outils/voix_libre.py, note_morceau) compare ce que la
transcription a écrit au texte : elle comptait ces écritures comme des mots faux et relisait jusqu'à trois fois des phrases bien
dites. Mesuré sur 279 phrases de vraies vidéos : une sur quatre était relue, presque toujours pour ça.

Ici, chaque mot français reçoit ses sons (à peu près, et volontairement pas trop large : « bulle » et « boule », « poisson » et
« poison », « désert » et « dessert » restent différents). Une majuscule ou un chiffre est un son : A E I O U, W = ou, X = eu,
1 = an, 2 = in, 3 = on, C = ch, N = gn, Y = ill, Q = le début de « oi »."""
import re, unicodedata
from functools import lru_cache

VOY = 'aeiouyàâäéèêëîïôöùûü'
NASALE = f'(?![{VOY}nm°])'   # « an » de « ruban », pas de « banane » ni de « année » (° : un e final muet)
SONS = {'est': 'E', 'et': 'E', 'es': 'E', 'ai': 'E', 'eh': 'E', 'as': 'A', 'ah': 'A', 'oh': 'O', 'ô': 'O', 'os': 'Os', 'us': 'Us', 'eu': 'U', 'eut': 'U',
        'eue': 'U', 'eues': 'U', 'eus': 'U', 'les': 'lE', 'des': 'dE', 'ces': 'sE', 'ses': 'sE', 'mes': 'mE', 'tes': 'tE', 'le': 'lX', 'de': 'dX', 'ce': 'sX',
        'se': 'sX', 'ne': 'nX', 'me': 'mX', 'te': 'tX', 'je': 'jX', 'que': 'kX', 'cet': 'sEt', 'net': 'nEt', 'femme': 'fAm', 'femmes': 'fAm', 'jean': 'j1',
        'monsieur': 'msIX', 'pied': 'pIE', 'pieds': 'pIE', 'c': 's', 'y': 'I', 'oeufs': 'X', 'boeufs': 'bX', 'oeuf': 'Xf', 'boeuf': 'bXf', 'sens': 's1s',
        'moment': 'mOm1', 'moments': 'mOm1', 'content': 'k3t1', 'contents': 'k3t1'}
# ce que la transcription abrège, et que la voix dit en entier
ABREGES = {'km': 'kilometre', 'cm': 'centimetre', 'mm': 'millimetre', 'kg': 'kilo', 'dr': 'docteur', 'mr': 'monsieur', 'st': 'saint', 'ste': 'sainte'}
SIGNES = (('€', ' euros '), ('$', ' dollars '), ('£', ' livres '), ('%', ' pour cent '), ('°C', ' degrés '), ('°', ' degrés '), ('&', ' et '))
ROMAIN = re.compile(r'\b(?=[IVX]{2,}\b)X{0,3}(?:IX|IV|V?I{0,3})\b')   # « Louis XV » : un nombre, dit en lettres par la voix


def sans_accent(m): return ''.join(c for c in unicodedata.normalize('NFKD', m) if not unicodedata.combining(c))


def mots(t):
    """les mots d'un texte, avec leurs accents ; les signes et les abréviations de nombres (« 1er », « 14h30 », « XV ») dits en mots"""
    t = re.sub(r'\[[^\]]*\]', ' ', str(t or ''))
    for a, b in SIGNES: t = t.replace(a, b)
    t = ROMAIN.sub(' ', t)
    t = re.sub(r'(?<=\d)\s*h(?=\s*\d|\b)', ' heures ', t); t = re.sub(r'(?<=\d)(?:er|ers|re|e|ème|eme|nd|nde)\b', ' ', t)
    t = unicodedata.normalize('NFC', t.lower()).replace('œ', 'oe').replace('æ', 'ae')
    return [m for m in re.findall(r'[^\W_]+', t) if re.search('[a-z0-9]', sans_accent(m))]


def _lire(m):
    """les sons d'une écriture déjà débarrassée de sa fin muette"""
    for a, b in ((r'aii', 'aï'), (r'ph', 'f'), (r'tch', 'C'), (r'ch', 'C'), (r'gn', 'N'), (r'qu|q|ck', 'k'), (r'dj', 'j'), (r'h', ''),
                 (r'(?<=[aeou])ill', 'Y'), (r'(?<=[aeu])il$', 'Y'), (r'ill', 'IY'),
                 (r'(?<!s)ti(?=on|eux|al|el|enc)', 'Si'), (r'sc(?=[eiyéèêë°])', 'S'), (r'cc(?=[eiyéèêë])', 'kS'), (r'c(?=[eiyéèêë°])|ç|ss', 'S'), (r'c', 'k'),
                 (r'ge(?=[aouàâôù])', 'j'), (r'gu(?=[eiyéèêë°])', 'G'), (r'g(?=[eiyéèêë°])', 'j'),
                 (f'(?<=[{VOY}])s(?=[{VOY}°])', 'z'), (r'x', 'ks'), (r'w', 'v'),
                 (f'oin{NASALE}', 'Q2'), (f'(?<=[iyé])en{NASALE}', '2'), (f'(?:ain|aim|ein|eim|in|im|yn|ym|un|um){NASALE}', '2'),
                 (f'(?:an|am|en|em){NASALE}', '1'), (f'(?:on|om){NASALE}', '3'),
                 (r'eau|au', 'O'), (r'oeu|eu|eû', 'X'), (r'ou|où|oû', 'W'), (r'oi|oî|oy', 'QA'), (r'ai|aî|ei|ay|ey|[éèêë]', 'E'),
                 (r'e(?=([bdfgjklmnprstvzS])\1|[bcdfgklmnprstvzCNSjY]+$|[lrsSkpgfdtv][bdfgjkmnpstvzCS])', 'E'),
                 (r'e(?=Y)', 'E'), (r'e', ''), (r'[iyîï]', 'I'), (r'[aàâä]', 'A'), (r'[oôö]', 'O'), (r'[uûùü]', 'U'), (r'°', '')):
        m = re.sub(a, b, m)
    return re.sub(r'(.)\1+', r'\1', m.replace('S', 's').replace('G', 'g'))


@lru_cache(maxsize=4096)
def sons(m):
    """les façons de dire un mot : une, ou deux quand l'écriture ne tranche pas (« couvent », « hiver » et « virer »)"""
    if m in SONS: return (SONS[m],)
    if len(m) == 1 or m.isdigit(): return (sans_accent(m).upper() if m in VOY else m,)
    F = []
    if m.endswith('aient'): F = [m[:-5] + 'ai']
    elif m.endswith('ent') and len(m) > 4: F = [m[:-3] + 'e', m]
    elif m.endswith(('er', 'ers')) and len(m) > 3: k = m.rstrip('s')[:-2]; F = [k + 'é', k + 'èr']
    elif m.endswith('ez'): F = [m[:-2] + 'é']
    else: F = [m]
    R = []
    for f in F:
        if len(f) > 2: f = re.sub(r'[sxz]$', '', f)
        if len(f) > 2:
            if f.endswith('et'): f = f[:-2] + 'è'
            elif f.endswith('e'): f = f[:-1] + '°'
            else:
                if re.search('[pg]$', f): R.append(_lire(f + '°'))   # « tulip », « blog » : ce p et ce g s'entendent parfois
                f = re.sub(r'(?<=.)[tdpg]+$', '', f)
        s = _lire(f)
        if s and s not in R: R.append(s)
    return tuple(R) or (m,)


def _ensemble(L):
    """les façons de dire plusieurs mots d'affilée, sans blanc : c'est ce que l'oreille entend"""
    T = {''}
    for m in L: T = {t + s for t in T for s in sons(m)}
    return {re.sub(r'(.)\1+', r'\1', t) for t in T}


def meme_son(x, y):
    """vrai si deux suites de mots (avec leurs accents) se disent pareil : « ta tulipe » et « tatulip », « a d n » et « adn »"""
    if ''.join(map(sans_accent, x)) == ''.join(map(sans_accent, y)): return True
    if len(x) == len(y) == 1 and ABREGES.get(y[0]) and sans_accent(x[0]).startswith(ABREGES[y[0]]): return True
    return bool(_ensemble(x) & _ensemble(y))


def accorder(a, b):
    """`b`, les mots entendus, où chaque passage qui sonne comme le texte `a` reprend les mots du texte. Le reste ne bouge pas."""
    import difflib
    A, B, R = [sans_accent(m) for m in a], [sans_accent(m) for m in b], []
    for o, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
        x, y = a[i1:i2], b[j1:j2]
        if o != 'replace' or len(x) > 14 or len(y) > 14: R += A[i1:i2] if o == 'equal' else B[j1:j2]; continue
        # la meilleure suite de petits groupes (1 à 3 mots de chaque côté) qui se disent pareil
        M = {}
        for i in range(len(x), -1, -1):
            for j in range(len(y), -1, -1):
                c = [(0, [])] if i == len(x) or j == len(y) else [M[i + 1, j], (M[i, j + 1][0], [sans_accent(y[j])] + M[i, j + 1][1])]
                if i == len(x) or j == len(y): c = [(0, [sans_accent(m) for m in y[j:]])]
                else: c += [(M[i + n, j + k][0] + n, [sans_accent(m) for m in x[i:i + n]] + M[i + n, j + k][1])
                            for n in (1, 2, 3) for k in (1, 2, 3) if i + n <= len(x) and j + k <= len(y) and meme_son(x[i:i + n], y[j:j + k])]
                M[i, j] = max(c, key=lambda q: q[0])
        R += M[0, 0][1]
    return R
