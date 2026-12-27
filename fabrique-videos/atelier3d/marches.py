"""Les démarches des bêtes modelées à la main (modeleur.py) : la matrice du corps et celle de chaque partie, au temps t."""
import math
import numpy as np
TAU = 2 * math.pi


def rot_axe(ax, a):
    x, y, z = np.asarray(ax, float) / (np.linalg.norm(ax) + 1e-12); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


# ---------------- matrices ----------------
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def aff(R=None, t=(0, 0, 0)):
    A = np.eye(4); A[:3, :3] = np.eye(3) if R is None else R; A[:3, 3] = t; return A
def autour(R, pivot):
    """Rotation (ou toute matrice 3×3) autour d'un point."""
    p = np.asarray(pivot, float); return aff(R, p - R @ p)


# ---------------- les démarches (mouvement des parties, dans le repère du sujet) ----------------
CYCLES = {'quadrupede': 0.95, 'bipede': 0.8, 'dandine': 0.75, 'saut': 0.7, 'vol': 0.55, 'nage': 0.9, 'nage_v': 1.3, 'pieuvre': 1.6,
          'meduse': 1.8, 'ramper': 1.4, 'glisse': 2.0, 'insecte': 0.45, 'roule': 1.0, 'avion': 1.0, 'vogue': 2.6, 'flotte': 2.2}
VERBES = {'quadrupede': 'marche', 'bipede': 'marche', 'dandine': 'marche', 'saut': 'saute', 'vol': 'vole', 'nage': 'nage', 'nage_v': 'nage',
          'pieuvre': 'nage', 'meduse': 'nage', 'ramper': 'rampe', 'glisse': 'avance', 'insecte': 'marche', 'roule': 'roule', 'avion': 'vole',
          'vogue': 'navigue', 'flotte': 'nage'}
EN_L_AIR = {'vol', 'nage', 'nage_v', 'pieuvre', 'meduse', 'avion', 'flotte'}


def demarche(m, allure, t, cycle, vitesse):
    """-> (matrice du corps entier, {partie: matrice locale}) au temps t. Tout est périodique et sans à-coup."""
    w = TAU * t / cycle; P = m.pivots; loc = {}; corps = aff()
    def part(nom, R):
        if nom in P: loc[nom] = autour(R, P[nom])
    if allure == 'quadrupede':
        for nom, ph in (('patte_rg', 0.0), ('patte_ag', 0.25), ('patte_rd', 0.5), ('patte_ad', 0.75)): part(nom, rx(0.42 * math.sin(w + TAU * ph)))
        part('queue', ry(0.25 * math.sin(w))); part('tete', rx(0.05 * math.sin(2 * w)))
        corps = aff(None, (0, 0.012 * math.sin(2 * w), 0))
    elif allure in ('bipede', 'dandine'):
        a = 0.45 if allure == 'bipede' else 0.0
        part('patte_g', rx(a * math.sin(w))); part('patte_d', rx(-a * math.sin(w)))
        if allure == 'dandine':
            for nom, s in (('patte_g', 0), ('patte_d', math.pi)):
                if nom in P: loc[nom] = aff(None, (0, 0.04 * max(0.0, math.sin(w + s)), 0.03 * math.cos(w + s)))
            part('aile_g', rz(0.25 + 0.15 * math.sin(w))); part('aile_d', rz(-0.25 - 0.15 * math.sin(w)))
            corps = autour(rz(0.09 * math.sin(w)), (0, 0, 0))
        else:
            part('aile_g', rz(0.1 * math.sin(w))); part('aile_d', rz(-0.1 * math.sin(w)))
            corps = aff(None, (0, 0.015 * abs(math.sin(w)), 0))
        part('tete', rx(0.08 * math.sin(2 * w))); part('queue', ry(0.15 * math.sin(w)))
    elif allure == 'saut':
        u = (t / cycle) % 1; h = math.sin(math.pi * u) ** 2
        for nom in ('patte_rg', 'patte_rd', 'patte_g', 'patte_d'): part(nom, rx(0.6 * math.sin(w)))
        for nom in ('patte_ag', 'patte_ad'): part(nom, rx(-0.4 * math.sin(w)))
        part('queue', rx(0.2 * math.sin(w))); corps = aff(rx(-0.12 * math.sin(w)), (0, 0.12 * h, 0))
    elif allure == 'vol':
        a = 0.75 * math.sin(w); part('aile_g', rz(a)); part('aile_d', rz(-a)); part('patte_rg', rz(0.3 * a)); part('patte_rd', rz(-0.3 * a))
        corps = aff(None, (0, -0.03 * math.sin(w), 0))
    elif allure == 'insecte':
        for nom in P:
            if nom.startswith('patte_'):
                ph = (0 if nom.endswith('_m') else math.pi) + (math.pi if '-1' in nom else 0)
                part(nom, ry(0.35 * math.sin(w + ph)))
    elif allure == 'nage':
        part('queue', ry(0.45 * math.sin(w))); corps = autour(ry(-0.08 * math.sin(w)), (0, 0.5, 0))
    elif allure == 'nage_v':
        part('queue', rx(0.35 * math.sin(w))); corps = aff(rx(-0.05 * math.sin(w)), (0, 0.03 * math.sin(w - 1), 0))
    elif allure == 'pieuvre':
        for nom in P:
            if nom.startswith('bras_'):
                p = P[nom]; d = np.array([p[0], 0, p[2]]); d = d / (np.linalg.norm(d) + 1e-9); ax = np.cross((0, 1, 0), d)
                part(nom, rot_axe(ax, 0.35 * math.sin(w) + 0.1 * math.sin(2 * w + int(nom[5:]))))
        corps = aff(None, (0, 0.05 * math.sin(w - 0.8), 0))
    elif allure == 'meduse':
        s = 0.5 + 0.5 * math.sin(w)
        if 'cloche' in P: loc['cloche'] = autour(np.diag([1 - 0.13 * s, 1 + 0.06 * s, 1 - 0.13 * s]), P['cloche'])
        for nom in P:
            if nom.startswith('bras_'): part(nom, rz(0.12 * math.sin(w + int(nom[5:]))) @ rx(0.1 * math.sin(w + 1 + int(nom[5:]))))
        corps = aff(None, (0, 0.06 * math.sin(w - 1.2), 0))
    elif allure == 'ramper':
        for nom in P:
            if nom.startswith('seg_'):
                k = int(nom[4:]); loc[nom] = aff(None, (0.05 * math.sin(w - 0.7 * k), 0, 0))
    elif allure == 'glisse':
        part('tete', rx(0.08 * math.sin(w)))
    elif allure == 'roule':
        for nom in P:
            if nom.startswith('roue'):
                r = (0.26 if nom[-2:] in ('av', 'ar') else 0.08) * getattr(m, 's', 1.0)
                part(nom, rx(vitesse * t / r))
    elif allure == 'avion':
        corps = aff(rz(0.0), (0, 0.02 * math.sin(w * 0.5), 0))
    elif allure == 'vogue':
        corps = autour(rx(0.06 * math.sin(w)) @ rz(0.08 * math.sin(w * 0.7)), (0, 0, 0)) @ aff(None, (0, 0.02 * math.sin(w), 0))
    elif allure == 'flotte':
        corps = aff(rz(0.05 * math.sin(w)), (0, 0.04 * math.sin(w), 0))
    return corps, loc
