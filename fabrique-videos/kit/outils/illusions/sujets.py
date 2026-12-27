#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : la réserve des sujets.

De vraies bêtes et de vrais objets sculptés (modeles/<nom>.npz, faits une fois pour toutes ; la plupart des bêtes savent
marcher, nager ou voler), des formes et des mots. Le sujet est coupé ici, au calcul, en RANGS : des lignes régulières posées
sur sa peau, dont le dessin fait du fil de métal ou des perles ; ou il garde ses faces, dont le dessin fait du papier découpé.

  python3 outils/illusions/sujets.py --liste          (tous les sujets)

Repère d'un sujet : x = sa gauche, y = le haut, z = l'avant. Le sol est en y = 0 et le plus grand côté mesure 1.
"""
import difflib, math, pathlib, sys, unicodedata
import numpy as np

ICI = pathlib.Path(__file__).resolve().parent
TAU = 2 * math.pi

# ce que fait la bête quand elle avance (pour les phrases), la durée d'un cycle (s), et si elle est en l'air ou dans l'eau
ALLURES = {'marche': ('marche', 1.35, 0), 'galope': ('galope', 0.8, 0), 'saute': ('saute', 0.95, 0), 'dandine': ('marche', 1.0, 0), 'vole': ('vole', 1.05, 1), 'papillonne': ('vole', 0.7, 1),
           'nage': ('nage', 1.5, 1), 'rampe': ('rampe', 1.9, 0), 'avance': ('avance', 1.6, 0), 'flotte': ('nage', 2.2, 1), 'roule': ('roule', 1.6, 0), 'plane': ('vole', 1.6, 1), 'vogue': ('navigue', 2.6, 0)}

N, B, C_ = '#2b2430', '#f7f0e2', '#f0a08c'


def _b(nom, allure=None, monde='ferme', coupe='z', couleurs=None, genre='animal', modele=None, mat='fpc'):
    """nom à l'écran ; allure (voir ALLURES) ; son monde de papier ; coupe : l'axe des tranches ; couleurs : une par matière du
    modèle (le fil émaillé et les perles les prennent) ; mat : f = fil de métal, p = perles, c = carton découpé."""
    return {'nom': nom, 'genre': genre, 'allure': allure, 'monde': monde, 'coupe': coupe, 'couleurs': couleurs, 'modele': modele, 'mat': mat}


def _o(nom, monde='theatre', coupe='y', mat='fpc', **k): return _b(nom, k.pop('allure', None), monde, coupe, genre='objet', mat=mat, **k)


SUJETS = {
    # ---- la ferme et la maison
    'chat': _b('Chat', 'marche', couleurs=[B, '#8d8791', C_]), 'chien': _b('Chien', 'marche'), 'carlin': _b('Carlin', 'marche', couleurs=['#e2bd8c', '#4a3128']), 'cheval': _b('Cheval', 'marche', couleurs=['#a8643a', '#3a2320']),
    'galop': _b('Cheval au galop', 'galope', couleurs=['#a8643a', '#3a2320']), 'grandcheval': _b('Grand cheval', None), 'vache': _b('Vache', 'marche', couleurs=[B, N, C_]), 'vachereelle': _b('Vache des prés', None),
    'cochon': _b('Cochon', 'marche', couleurs=['#f2a99c', '#c46a62']), 'mouton': _b('Mouton', 'marche', couleurs=[B, N]), 'chevre': _b('Chèvre', 'marche'), 'lama': _b('Lama', 'marche', couleurs=['#a9713f', B, '#8d8791'], coupe='y'),
    'lapin': _b('Lapin', 'saute'), 'lievre': _b('Lièvre assis', None, 'ferme', 'y'), 'poule': _b('Poule', 'marche', couleurs=[B, '#d23c33', '#e8a13a'], coupe='y'), 'coq': _b('Coq', 'marche', coupe='y'),
    'poussin': _b('Poussin', None, couleurs=['#ffd34d', '#e88a2a'], coupe='y'), 'canard': _b('Canard', 'dandine', couleurs=['#e88a2a', B, '#e88a2a', N, N], coupe='y'), 'souris': _b('Souris', None), 'rat': _b('Rat', 'marche'),
    # ---- la forêt
    'loup': _b('Loup', 'marche', 'foret'), 'renard': _b('Renard', None, 'foret', couleurs=['#e07a2c', B]), 'cerf': _b('Cerf', 'galope', 'foret', mat='c'), 'biche': _b('Biche', 'galope', 'foret'), 'ours': _b('Ours', None, 'neige'),
    'herisson': _b('Hérisson', 'marche', 'foret', 'z'), 'ecureuil': _b('Écureuil', None, 'foret', 'y'), 'hibou': _b('Hibou', 'dandine', 'nuit', 'y'), 'grenouille': _b('Grenouille', 'saute', 'foret'),
    'serpent': _b('Serpent', 'rampe', 'desert', 'z', mat='fp'), 'escargot': _b('Escargot', 'avance', 'foret', 'z'), 'coccinelle': _b('Coccinelle', 'marche', 'foret', 'z'), 'tortue': _b('Tortue', 'marche', 'ferme'),
    # ---- la savane, le désert, la neige
    'elephant': _b('Éléphant', None, 'savane'), 'girafe': _b('Girafe', 'marche', 'savane', 'y'), 'zebre': _b('Zèbre', 'marche', 'savane', couleurs=[N, B]), 'lion': _b('Lion', 'marche', 'savane'), 'tigre': _b('Tigre', None, 'foret'),
    'rhinoceros': _b('Rhinocéros', None, 'savane'), 'hippopotame': _b('Hippopotame', None, 'savane'), 'gorille': _b('Gorille', None, 'foret', 'y'), 'crocodile': _b('Crocodile', 'marche', 'savane'), 'flamant': _b('Flamant rose', 'marche', 'savane', 'y'),
    'chameau': _b('Chameau', None, 'desert'), 'kangourou': _b('Kangourou', 'saute', 'desert', 'y'), 'cobra': _b('Cobra', None, 'desert', 'y'), 'pingouin': _b('Pingouin', None, 'neige', 'y'),
    'dinosaure': _b('Tyrannosaure', None, 'desert', modele='albertosaure'), 'diplodocus': _b('Diplodocus', None, 'desert'), 'triceratops': _b('Tricératops', None, 'desert'),
    # ---- le ciel et la nuit
    'aigle': _b('Aigle', 'vole', 'ciel', 'x', couleurs=['#5a3b28', B, '#f0b43c', '#f0b43c']), 'oiseau': _b('Oiseau en vol', None, 'ciel'), 'hirondelle': _b('Hirondelle', None, 'ciel', mat='c'), 'corbeau': _b('Corbeau', 'vole', 'ciel', 'x'),
    'chauvesouris': _b('Chauve-souris', 'vole', 'nuit', 'x', couleurs=['#4b3c5a', '#8a6b9c']), 'papillon': _b('Papillon', 'papillonne', 'ciel', 'x', mat='c'), 'abeille': _b('Abeille', 'papillonne', 'ciel', 'z'), 'frelon': _b('Frelon', 'papillonne', 'ciel', 'z'),
    'dragon': _b('Dragon', None, 'nuit', 'z', mat='c'),
    # ---- la mer
    'baleine': _b('Baleine', 'nage', 'mer', couleurs=['#2f5e86', B]), 'dauphin': _b('Dauphin', 'nage', 'mer', couleurs=[B, '#5b86a8']), 'requin': _b('Requin', 'nage', 'mer', couleurs=[B, '#5c6f80']), 'poisson': _b('Poisson', 'nage', 'mer', couleurs=[B, '#2f7fb0', '#f0b43c']),
    'clown': _b('Poisson-clown', 'nage', 'mer', couleurs=[N, '#f2762e', B]), 'piranha': _b('Piranha', 'nage', 'mer', couleurs=['#f2cf6b', '#6b4a3a', B, N]), 'gardon': _b('Gardon', 'nage', 'mer'), 'raie': _b('Raie manta', 'nage', 'mer', 'x', couleurs=[B, '#33506e']),
    'tortuemer': _b('Tortue de mer', 'nage', 'mer', 'z'), 'hippocampe': _b('Hippocampe', None, 'mer', 'y'), 'pieuvre': _b('Pieuvre', 'nage', 'mer', 'y'), 'meduse': _b('Méduse', 'nage', 'mer', 'y'), 'crabe': _b('Crabe', 'marche', 'mer', 'x'),
    # ---- les objets
    'guitare': _o('Guitare'), 'trompette': _o('Trompette', coupe='z'), 'piano': _o('Piano', mat='c'), 'theiere': _o('Théière'), 'tasse': _o('Tasse'), 'chaise': _o('Chaise', mat='c'), 'ampoule': _o('Ampoule'),
    'montre': _o('Montre à gousset'), 'sablier': _o('Sablier', mat='fc'), 'bougeoir': _o('Chandelier', mat='fc'), 'cloche': _o('Cloche'), 'couronne': _o('Couronne'), 'coeur': _o('Cœur'), 'cle': _o('Clé'),
    'ancre': _o('Ancre', 'mer'), 'globe': _o('Globe terrestre'), 'telescope': _o('Télescope', 'nuit', mat='c'), 'parapluie': _o('Parapluie', 'ville', mat='c'), 'roi': _o("Roi d'échecs"), 'dame': _o("Dame d'échecs"), 'cavalier': _o("Cavalier d'échecs"), 'tourechecs': _o("Tour d'échecs"),
    'champignon': _o('Champignon', 'foret'), 'cactus': _o('Cactus', 'desert'), 'sapin': _o('Sapin', 'neige'), 'toureiffel': _o('Tour Eiffel', 'ville', mat='c'), 'phare': _o('Phare', 'mer'), 'moulin': _o('Moulin à vent', 'ferme', mat='c'),
    'velo': _o('Vélo', 'ville', allure='roule', mat='c'), 'voiture': _o('Voiture', 'ville', 'z', allure='roule'), 'avion': _o('Avion', 'ciel', 'z', allure='plane'), 'biplan': _o('Biplan', 'ciel', allure='plane', mat='c'), 'montgolfiere': _o('Montgolfière', 'ciel'), 'fusee': _o('Fusée', 'nuit'), 'soucoupe': _o('Soucoupe volante', 'nuit'),
    'troismats': _o('Trois-mâts', 'mer', allure='vogue', mat='c'), 'drakkar': _o('Drakkar', 'mer', allure='vogue', mat='c'), 'voilier': _o('Voilier', 'mer', allure='vogue', mat='c'), 'paquebot': _o('Paquebot', 'mer', allure='vogue', mat='c'),
}

for _k, _nom in {'cone': 'Cône', 'cube': 'Cube', 'sphere': 'Sphère', 'cylindre': 'Cylindre', 'tore': 'Tore', 'anneau': 'Anneau', 'pyramide': 'Pyramide', 'octaedre': 'Octaèdre', 'diamant': 'Diamant', 'helice': 'Double hélice', 'ruban': 'Ruban de Möbius', 'etoile': 'Étoile', 'spirale': 'Spirale', 'cube_filaire': 'Cube de Necker'}.items():
    SUJETS[_k] = {'nom': _nom, 'genre': 'forme', 'allure': None, 'monde': None, 'coupe': None, 'couleurs': None, 'modele': None, 'mat': 'f' if _k in ('cube', 'pyramide', 'octaedre', 'diamant', 'cube_filaire') else 'fp'}
for _k, _t in {'mot_oui': 'OUI', 'mot_zen': 'ZEN', 'mot_wow': 'WOW', 'lettre_a': 'A', 'lettre_s': 'S', 'chiffre_8': '8'}.items():
    SUJETS[_k] = {'nom': f'« {_t} »', 'genre': 'lettres', 'allure': None, 'monde': None, 'coupe': None, 'couleurs': None, 'modele': None, 'mat': 'fp', 'mot': _t}

# les sujets étalés (les ailes ouvertes, une raie, une soucoupe) : de face ils ne sont qu'un trait, on les regarde donc d'un peu plus haut
ETALES = {'aigle', 'oiseau', 'hirondelle', 'corbeau', 'chauvesouris', 'papillon', 'abeille', 'frelon', 'raie', 'tortuemer', 'crabe', 'coccinelle', 'grenouille', 'serpent', 'crocodile', 'avion', 'biplan'}
FAIBLES = {'mot_wow', 'rat', 'gardon', 'hirondelle', 'souris', 'tortue', 'lapin', 'cube', 'lettre_a', 'lettre_s'}   # jamais tirés au hasard (moins parlants) ; possibles si l'utilisateur les demande
SERRES = {'tasse', 'couronne', 'sablier', 'ecureuil'}   # leurs parties minces (une anse, des pointes) demandent une trame plus serrée
FAIBLES_ICI = {'anneau': {'aigle', 'corbeau', 'chauvesouris', 'papillon', 'frelon', 'abeille', 'oiseau', 'crabe', 'crocodile', 'biplan', 'grenouille'}, 'tourne': {'serpent'}}   # trop petits sur l'anneau, ou trop minces


AUTREMENT = {'trex': 'dinosaure', 'tyrannosaure': 'dinosaure', 'poissonclown': 'clown', 'nemo': 'clown', 'ours blanc': 'ours', 'fusee spatiale': 'fusee', 'ovni': 'soucoupe', 'soucoupe volante': 'soucoupe', 'boule': 'sphere', 'globe': 'sphere', 'cube de necker': 'cube_filaire'}


def trouver(texte):
    """« T-Rex », « Éléphant », « poisson-clown »… -> le nom du sujet dans la réserve (le texte lui-même s'il n'y est pas)."""
    if texte.startswith('mot:') or texte in SUJETS: return texte
    lisse = lambda x: ''.join(c for c in unicodedata.normalize('NFD', x.lower()) if c.isalnum()); t = lisse(texte)
    for k in SUJETS:
        if lisse(k) == t or lisse(SUJETS[k]['nom']) == t: return k
    return next((v for k, v in AUTREMENT.items() if lisse(k) == t and v in SUJETS), texte)


def info(sujet):
    if sujet.startswith('mot:'): return {**SUJETS['mot_oui'], 'nom': f'« {mot_de(sujet)} »', 'mot': mot_de(sujet)}
    if sujet not in SUJETS:
        proches = difflib.get_close_matches(sujet, list(SUJETS), 4, 0.5); sys.exit(f'Sujet inconnu : « {sujet} ».' + (f' Peut-être : {", ".join(proches)}.' if proches else '') + ' La liste : python3 outils/illusions/sujets.py --liste')
    return SUJETS[sujet]


def mot_de(sujet): return sujet[4:].strip().upper()[:6]


# ---------------- la sculpture : ses poses, ses faces ----------------
class Modele:
    """poses : K×N×3 (un cycle entier ; K = 1 si elle ne bouge pas) ; faces : T×3 ; mat : la matière de chaque face."""
    def __init__(s, poses, faces, mat):
        s.poses, s.faces, s.mat = np.asarray(poses, float), np.asarray(faces, int), np.asarray(mat, int)


def charger(sujet):
    f = ICI / 'modeles' / f"{SUJETS[sujet]['modele'] or sujet}.npz"
    with np.load(f) as z: return Modele(np.cumsum(z['poses'].astype(int), 0) / 30000.0, z['faces'].astype(int), z['mat'].astype(int))


# ---------------- les rangs : la sculpture coupée en tranches régulières ----------------
def boucles(V, F, ax, h, mat):
    """Le contour de la tranche h : liste de ([(sommet a, sommet b, part de b, matière)…], fermé). Valable dans toutes les poses."""
    d = V[:, ax] - h; s = d > 0; o = s[F].any(1) & ~s[F].all(1); lien = {}
    for t, m in zip(F[o].tolist(), mat[o].tolist()):
        e = [(a, b) if a < b else (b, a) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])) if s[a] != s[b]]
        if len(e) == 2 and e[0] != e[1]: lien.setdefault(e[0], []).append((e[1], m)); lien.setdefault(e[1], []).append((e[0], m))
    vus, out = set(), []
    for dep in [e for e in lien if len(lien[e]) == 1] + list(lien):
        if dep in vus: continue
        L = [dep]; M = []; vus.add(dep); c = dep
        while True:
            n = next(((x, m) for x, m in lien[c] if x not in vus), None)
            if n is None: break
            L.append(n[0]); M.append(n[1]); vus.add(n[0]); c = n[0]
        if len(L) < 3: continue
        f = any(x == dep for x, _ in lien[c]); M.append(M[-1]); out.append(([(a, b, float(d[a] / (d[a] - d[b])), m) for (a, b), m in zip(L, M)], f))
    return out


def regulier(V, L, ferme, pas, mini=6):
    """Des points à distance égale le long d'une boucle -> (4 sommets, 4 poids) par point, la matière de chacun, la longueur."""
    A = np.array([x[:2] for x in L]); w = np.array([x[2] for x in L]); m = np.array([x[3] for x in L]); P = V[A[:, 0]] * (1 - w)[:, None] + V[A[:, 1]] * w[:, None]
    if ferme: P, A, w, m = np.vstack([P, P[:1]]), np.vstack([A, A[:1]]), np.append(w, w[0]), np.append(m, m[0])
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1); c = np.r_[0, np.cumsum(seg)]; lg = c[-1]; n = max(mini, int(round(lg / pas))); t = np.arange(n) * lg / n if ferme else np.linspace(0, lg, n)
    i = np.clip(np.searchsorted(c, t, side='right') - 1, 0, len(seg) - 1); u = np.where(seg[i] > 0, (t - c[i]) / np.maximum(seg[i], 1e-9), 0)
    return np.stack([A[i, 0], A[i, 1], A[i + 1, 0], A[i + 1, 1]], 1), np.stack([(1 - u) * (1 - w[i]), (1 - u) * w[i], u * (1 - w[i + 1]), u * w[i + 1]], 1), m[i], lg


def trancher(M, ax, nb, pas, court=0.02, mini=6, ici=None):
    """Le sujet coupé en `nb` tranches régulières le long de l'axe `ax` (ou aux seuls endroits `ici`, de 0 à 1).
    -> (poses K×N×3 des points, rangs [(nombre, fermé)…], matière de chaque point)"""
    V = M.poses[0] if len(M.poses) == 1 else M.poses.mean(0); lo, hi = V[:, ax].min(), V[:, ax].max(); I, W, C, R = [], [], [], []
    for h in (np.linspace(lo + (hi - lo) * .012, hi - (hi - lo) * .012, nb) if ici is None else lo + (hi - lo) * np.asarray(ici, float)):
        for L, f in boucles(V, M.faces, ax, h + 1e-7, M.mat):
            i, w, m, lg = regulier(V, L, f, pas, mini)
            if lg >= court: I.append(i); W.append(w); C.append(m); R.append((len(i), f))
    I, W = np.concatenate(I), np.concatenate(W); return np.stack([(P[I] * W[:, :, None]).sum(1) for P in M.poses]), R, np.concatenate(C)


def relier(P, R, C, pas, pres, loin):
    """Un vrai mobile tient d'un seul morceau : chaque bout qui flotte (un anneau de patte, une griffe) est relié au reste par un petit
    fil, jamais plus long que `loin` ; un petit bout trop loin s'enlève. -> (P, R, C)"""
    n = np.array([x for x, _ in R]); rang = np.repeat(np.arange(len(R)), n); debut = np.r_[0, np.cumsum(n)]; X = P[0]; pere = np.arange(len(R))
    def chef(i):
        while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
        return i
    proche = np.full((len(R), len(R)), np.inf)   # la plus petite distance d'un rang à l'autre
    for a in range(0, len(X), 512):
        Y = X[a:a + 512]; d = np.maximum(0, (Y ** 2).sum(1)[:, None] + (X ** 2).sum(1)[None] - 2 * Y @ X.T); m = np.minimum.reduceat(d, debut[:-1], 1); np.minimum.at(proche, rang[a:a + 512], m)
    proche = np.sqrt(np.minimum(proche, proche.T))
    for i, j in np.argwhere(np.triu(proche <= pres, 1)): pere[chef(i)] = chef(j)
    groupe = np.array([chef(i) for i in range(len(R))]); tout = n.sum(); poids = {g: n[groupe == g].sum() for g in set(groupe.tolist())}; tenus = groupe == max(poids, key=poids.get); garde = np.ones(len(R), bool); ajouts = []
    while not tenus.all():
        q = proche[np.ix_(tenus, ~tenus)]; a, b = np.unravel_index(q.argmin(), q.shape); d = q[a, b]; a, b = np.flatnonzero(tenus)[a], np.flatnonzero(~tenus)[b]; g = groupe == groupe[b]
        if d > loin and poids[groupe[b]] < .04 * tout: garde[g] = False; proche[g] = proche[:, g] = np.inf; tenus = tenus | g; continue
        i, j = np.arange(debut[a], debut[a + 1]), np.arange(debut[b], debut[b + 1]); k = ((X[i][:, None] - X[j][None]) ** 2).sum(-1); u, v = np.unravel_index(k.argmin(), k.shape); m = max(2, int(math.ceil(d / pas)) + 1); w = np.linspace(0, 1, m)[None, :, None]
        ajouts.append((P[:, i[u]][:, None] * (1 - w) + P[:, j[v]][:, None] * w, np.full(m, C[j[v]], C.dtype))); tenus = tenus | g
    ici = garde[rang]; return np.concatenate([P[:, ici]] + [x for x, _ in ajouts], 1), [r for r, g in zip(R, garde) if g] + [(x.shape[1], False) for x, _ in ajouts], np.concatenate([C[ici]] + [c for _, c in ajouts])


# ---------------- les formes et les lettres : leurs rangs sont construits directement ----------------
def _rang(P, ferme=True, m=0): return (np.asarray(P, float), ferme, m)
def _cercle(r, y=0.0, n=120, cx=0.0, cz=0.0): a = TAU * np.arange(n) / n; return np.stack([cx + r * np.cos(a), np.full(n, y), cz + r * np.sin(a)], 1)
def _aretes(S, A): return [_rang(np.linspace(S[a], S[b], 60), False) for a, b in A]


def contours(texte, epaisseur=0.0):
    """Les contours des lettres (liste de lignes fermées M×2, y vers le haut), tracés dans la police des titres."""
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    f = None
    for p in (ICI.parents[1] / 'moteur' / 'public' / 'polices' / 'Baloo2-800.ttf', 'DejaVuSans-Bold.ttf'):
        try: f = ImageFont.truetype(str(p), 200); break
        except OSError: pass
    f = f or ImageFont.load_default(200); x0, y0, x1, y1 = f.getbbox(texte); im = Image.new('L', (int(x1 - x0) + 40, int(y1 - y0) + 40), 0); ImageDraw.Draw(im).text((20 - x0, 20 - y0), texte, font=f, fill=255)
    im = im.filter(ImageFilter.GaussianBlur(2.4)); q = 4; a = np.asarray(im.resize((im.width // q, im.height // q), Image.BILINEAR), float) / 255; h, w = a.shape
    V = np.stack([np.tile(np.arange(w), h), np.repeat(np.arange(h), w), a.ravel()], 1); i = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).ravel(); F = np.concatenate([np.stack([i, i + 1, i + w], 1), np.stack([i + 1, i + w + 1, i + w], 1)])
    out = []
    for L, ferme in boucles(V, F, 2, 0.5, np.zeros(len(F), int)):
        P = np.array([V[a_] * (1 - u) + V[b_] * u for a_, b_, u, _ in L])[:, :2]
        for _ in range(2): P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
        out.append(P * [1, -1])
    lo, hi = np.min([p.min(0) for p in out], 0), np.max([p.max(0) for p in out], 0); return [(p - [(lo[0] + hi[0]) / 2, lo[1]]) / max(hi - lo) for p in out]


def forme(nom, matiere, mot=None):
    """-> liste de rangs (points, fermé, matière) d'une forme ou d'un mot."""
    fil = matiere == 'fil'; R = []; n = 220
    if mot:
        e = .15; C = contours(mot)
        for z in ((-e / 2, e / 2) if fil else np.linspace(-e / 2, e / 2, 4)): R += [_rang(np.stack([p[:, 0], p[:, 1], np.full(len(p), z)], 1), True, 0 if abs(z) > e * .4 else 1) for p in C]
        if fil:
            for p in C: g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; k = max(3, round(g[-1] / .085)); R += [_rang(np.linspace([*p[j], -e / 2], [*p[j], e / 2], 14), False, 1) for j in np.searchsorted(g, np.arange(k) * g[-1] / k)]
        return R
    if nom == 'sphere':   # des fuseaux de deux couleurs, d'un pôle à l'autre
        for i in range(24): b = np.linspace(.09, math.pi - .09, n // 2); a = TAU * i / 24; R.append(_rang(np.stack([.5 * np.sin(b) * math.cos(a), .5 - .5 * np.cos(b), .5 * np.sin(b) * math.sin(a)], 1), False, (i // 3) % 2))
        if fil: R += [_rang(_cercle(.5 * math.sin(b), .5 - .5 * math.cos(b)), True, 2) for b in np.linspace(.09, math.pi - .09, 9)]
    elif nom in ('tore', 'anneau'):
        r0, r1, k = (.34, .16, 40) if nom == 'tore' else (.44, .06, 60)
        for i in range(k): a = TAU * i / k; b = TAU * np.arange(90) / 90; q = r0 + r1 * np.cos(b); R.append(_rang(np.stack([q * math.cos(a), r0 + r1 + q * math.sin(a), r1 * (1 if nom == 'tore' else 2.4) * np.sin(b)], 1), True, (i // (k // 10)) % 2))
    elif nom == 'cylindre':
        for i in range(28): a = TAU * i / 28; R.append(_rang(np.linspace([.32 * math.cos(a), .02, .32 * math.sin(a)], [.32 * math.cos(a), .98, .32 * math.sin(a)], 60), False, (i // 4) % 2))
        R += [_rang(_cercle(.32, y), True, 2) for y in (.02, .98)]
    elif nom == 'cone':
        for i in range(28): a = TAU * i / 28; R.append(_rang(np.linspace([.42 * math.cos(a), .02, .42 * math.sin(a)], [.02 * math.cos(a), .96, .02 * math.sin(a)], 60), False, (i // 4) % 2))
        R += [_rang(_cercle(.42 * (1 - y), .02 + .96 * y), True, 2) for y in ((0, .25, .5, .75) if fil else (0,))]
    elif nom == 'helice':
        t = np.linspace(0, 1, 260); f = lambda d, r=.21: np.stack([r * np.cos(TAU * 2.25 * t + d), t, r * np.sin(TAU * 2.25 * t + d)], 1); a, b = f(0), f(2.5); R += [_rang(a, False, 0), _rang(b, False, 1)]; R += [_rang(np.linspace(a[j], b[j], 40), False, 2) for j in range(6, 260, 13)]
        if not fil: R += [_rang(f(d, .235), False, m) for d, m in ((.10, 0), (-.10, 0), (2.6, 1), (2.4, 1))]
    elif nom == 'spirale':
        for d, m in ((0, 0), (math.pi, 1)): t = np.linspace(0, 1, 320); r = .06 + .40 * t; R.append(_rang(np.stack([r * np.cos(TAU * 3 * t + d), .98 - .96 * t, r * np.sin(TAU * 3 * t + d)], 1), False, m))
        if not fil:
            for d, m in ((0, 0), (math.pi, 1)): t = np.linspace(0, 1, 320); r = .06 + .40 * t; R.append(_rang(np.stack([r * np.cos(TAU * 3 * t + d), .955 - .96 * t, r * np.sin(TAU * 3 * t + d)], 1), False, m))
    elif nom == 'ruban':
        q = lambda a, s: np.stack([(.37 + s * np.cos(a / 2)) * np.cos(a), .5 + (.37 + s * np.cos(a / 2)) * np.sin(a), s * np.sin(a / 2)], -1)
        for i in range(72): a = TAU * i / 72; R.append(_rang(q(a, np.linspace(-.14, .14, 24)), False, (i // 6) % 2))
        a = np.linspace(0, 2 * TAU, 420); R.append(_rang(q(a, .14), True, 2))
    elif nom == 'etoile':
        S = [((.5 if j % 2 == 0 else .205) * math.sin(math.pi * j / 5), .5 + (.5 if j % 2 == 0 else .205) * math.cos(math.pi * j / 5)) for j in range(10)]; T = np.concatenate([np.linspace(S[j], S[(j + 1) % 10], 26)[:-1] for j in range(10)])
        for k, z in ((1, 0), (.8, .055), (.58, .10), (.36, .135), (.16, .16), (.8, -.055), (.58, -.10), (.36, -.135), (.16, -.16)): R.append(_rang(np.stack([T[:, 0] * k, .5 + (T[:, 1] - .5) * k, np.full(len(T), z)], 1), True, 0 if k in (1, .58, .16) else 1))
        if fil: R += [_rang(np.stack([np.linspace(0, x, 40), np.linspace(.5, y, 40), np.linspace(s * .17, 0, 40)], 1), False, 2) for x, y in S for s in (1, -1)]
    return R


def solide(nom):
    """Les formes en tiges : (sommets, arêtes)."""
    if nom in ('cube', 'cube_filaire'): S = [(x, y + .29, z) for x in (-.29, .29) for y in (-.29, .29) for z in (-.29, .29)]; return np.array(S), [(i, j) for i in range(8) for j in range(i + 1, 8) if bin(i ^ j).count('1') == 1]
    if nom == 'pyramide': S = [(.42, 0, .42), (-.42, 0, .42), (-.42, 0, -.42), (.42, 0, -.42), (0, .78, 0)]; return np.array(S), [(0, 1), (1, 2), (2, 3), (3, 0), (0, 4), (1, 4), (2, 4), (3, 4)]
    if nom == 'octaedre': S = [(.42, .5, 0), (0, .5, .42), (-.42, .5, 0), (0, .5, -.42), (0, 1, 0), (0, 0, 0)]; return np.array(S), [(0, 1), (1, 2), (2, 3), (3, 0)] + [(i, j) for i in range(4) for j in (4, 5)]
    if nom == 'diamant':
        k = 8; T = [(.27 * math.cos(TAU * i / k), .80, .27 * math.sin(TAU * i / k)) for i in range(k)]; G = [(.47 * math.cos(TAU * (i + .5) / k), .60, .47 * math.sin(TAU * (i + .5) / k)) for i in range(k)]
        return np.array(T + G + [(0, 0, 0)]), [(i, (i + 1) % k) for i in range(k)] + [(k + i, k + (i + 1) % k) for i in range(k)] + [(i, k + i) for i in range(k)] + [((i + 1) % k, k + i) for i in range(k)] + [(k + i, 2 * k) for i in range(k)]
    raise KeyError(nom)


if __name__ == '__main__':
    if '--liste' in sys.argv:
        for g, t in (('animal', 'animaux'), ('objet', 'objets'), ('forme', 'formes'), ('lettres', 'lettres et mots')):
            L = [k for k, v in SUJETS.items() if v['genre'] == g]; print(f'{t} ({len(L)}) : ' + ', '.join(L))
        print('Un mot libre de 1 à 6 signes : --sujet "mot:BRAVO"')
