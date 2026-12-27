#!/usr/bin/env python3
"""Les bêtes et les objets du style « illusion » pour lesquels il n'existe pas de vrai modèle libre de droits : modelés ici, à la
main, comme une seule pièce de pâte lissée (les volumes se fondent les uns dans les autres, aucune jointure). Même format que menagerie.py.

  cd <atelier> ; ATELIER=$PWD env/bin/python -W ignore …/atelier3d/modeleur.py [nom …]
"""
import os, sys, math, numpy as np
from skimage import measure
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
A = os.environ.get('ATELIER', '.'); S = os.path.join(A, 'menagerie', 'npz') + '/'
TAU = 2 * math.pi


def nor(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def tour(ax, a):
    x, y, z = nor(ax); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def souple(C, R, n=4):
    """Une ligne brisée devient une courbe qui passe par les mêmes points (et les rayons avec elle)."""
    K = len(C); X = np.concatenate([C, R], 1)
    if K < 3 or K > 16: return C, R
    E = np.concatenate([[2 * X[0] - X[1]], X, [2 * X[-1] - X[-2]]]); o = []
    for i in range(K - 1):
        a, b, c, d = E[i:i + 4]
        for t in np.arange(n) / n: o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.array(o + [X[-1]]); o[:, 3:] = np.maximum(o[:, 3:], X[:, 3:].min(0) * .8); return o[:, :3], o[:, 3:]


class Pate:
    """Une liste de volumes ; chacun sait dire à quelle distance se trouve un point. x = sa gauche, y = le haut, z = l'avant."""
    def __init__(s): s.v = []; s.pivots = {'corps': np.zeros(3)}
    def partie(s, nom, pivot): s.pivots.setdefault(nom, np.array(pivot, float)); return nom
    def _(s, f, lo, hi, partie, k): s.v.append((f, np.asarray(lo, float), np.asarray(hi, float), partie, k))

    def boule(s, c, ax, partie='corps', rot=None, k=None):
        c, ax = np.asarray(c, float), np.asarray(ax if np.ndim(ax) else (ax,) * 3, float); M = np.eye(3) if rot is None else np.asarray(rot); r = ax.max()
        def f(P):
            q = (P - c) @ M; a = np.sqrt(((q / ax) ** 2).sum(-1)); b = np.sqrt(((q / ax ** 2) ** 2).sum(-1)); return np.where(b > 1e-9, a * (a - 1) / np.maximum(b, 1e-9), -ax.min())
        s._(f, c - r, c + r, partie, k)

    def tube(s, C, R, partie='corps', ref=(0, 1, 0), k=None):
        """C : la ligne (K×3) ; R : le rayon, ou un par point, ou deux par point (largeur, hauteur)."""
        C = np.asarray(C, float); K = len(C); R = np.asarray(R, float)
        if R.ndim == 0: R = np.full(K, float(R))
        if R.ndim == 1: R = np.stack([R, R], 1)
        if len(R) != K: u, v = np.linspace(0, 1, len(R)), np.linspace(0, 1, K); R = np.stack([np.interp(v, u, R[:, 0]), np.interp(v, u, R[:, 1])], 1)
        C, R = souple(C, R); K = len(C); T = nor(np.gradient(C, axis=0)); ref = np.asarray(ref, float)
        if abs(np.dot(nor(T.mean(0)), ref)) > .9: ref = np.array([0, 0, 1.]) if abs(ref[1]) > .5 else np.array([0, 1., 0])
        H = nor(ref - (T @ ref)[:, None] * T)
        if np.abs(T @ ref).max() > .93:   # la ligne passe par la direction de repère : le repère glisse le long d'elle
            i0 = int(np.argmin(np.abs(T @ ref)))
            for J in (range(i0 + 1, K), range(i0 - 1, -1, -1)):
                h = H[i0]
                for i in J: h = nor(h - (h @ T[i]) * T[i]); H[i] = h
        G = np.cross(T, H); m = R.max()
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; u = np.linspace(0, l[-1], max(24, min(900, int(l[-1] / .004)))); I = lambda X: np.stack([np.interp(u, l, X[:, i]) for i in range(X.shape[1])], 1)
        C2, R2, T2, G2, H2 = I(C), I(R), nor(I(T)), nor(I(G)), nor(I(H)); A2 = cKDTree(C2)
        def f(P):   # le point de la ligne le plus proche donne la section
            _, i = A2.query(P); q = P - C2[i]; g, h, t = (q * G2[i]).sum(-1), (q * H2[i]).sum(-1), (q * T2[i]).sum(-1); rg, rh = R2[i].T; mi = np.minimum(rg, rh)
            return (np.sqrt((g / rg) ** 2 + (h / rh) ** 2 + (t / mi) ** 2) - 1) * mi
        s._(f, C.min(0) - m, C.max(0) + m, partie, k)

    def tourne(s, profil, c=(0, 0, 0), partie='corps', rot=None, k=None, vide=0, doux=0):
        """Pièce tournée autour de l'axe y : profil = (rayon, hauteur)… fermé sur l'axe ; vide : épaisseur de la paroi (un vase, une cloche)."""
        Pr = np.asarray(profil, float)
        for _ in range(doux):   # les angles s'arrondissent
            Pr = np.concatenate([Pr[:1], np.stack([Pr[:-1] * .75 + Pr[1:] * .25, Pr[:-1] * .25 + Pr[1:] * .75], 1).reshape(-1, 2), Pr[-1:]])
        c = np.asarray(c, float); M = np.eye(3) if rot is None else np.asarray(rot); m = np.abs(Pr).max() * 1.5
        B = Pr if vide else np.concatenate([[[0, Pr[0, 1]]], Pr, [[0, Pr[-1, 1]]]])
        y0, n = B[:, 1].min() - .1, 420; e = max(B[:, 0].max() + .1, np.ptp(B[:, 1]) + .2) / (n - 1); X = np.stack(np.meshgrid(np.arange(n) * e, y0 + np.arange(n) * e, indexing='ij'), -1).reshape(-1, 2); d = np.full(len(X), 1e9); w = np.zeros(len(X), int)
        for i in range(len(B) - (1 if vide else 0)):   # la distance au profil, calculée une fois sur une carte
            a, b = B[i], B[(i + 1) % len(B)]; ab = b - a
            if vide or i != len(B) - 1: u = np.clip(((X - a) @ ab) / (ab @ ab + 1e-12), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(X - a - ab * u, axis=1))
            if not vide: w += ((a[1] > X[:, 1]) != (b[1] > X[:, 1])) & (X[:, 0] < (b[0] - a[0]) * (X[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
        E = (d - vide / 2 if vide else np.where(w % 2 == 1, -d, d)).reshape(n, n); lo_, hi_ = np.array([-B[:, 0].max(), B[:, 1].min(), -B[:, 0].max()]) - vide, np.array([B[:, 0].max(), B[:, 1].max(), B[:, 0].max()]) + vide
        def f(P):
            q = (P - c) @ M; x, y = np.hypot(q[:, 0], q[:, 2]) / e, (q[:, 1] - y0) / e; hors = np.hypot(np.maximum(x - n + 1, 0), np.maximum(np.maximum(-y, y - n + 1), 0)) * e
            return map_coordinates(E, [np.clip(x, 0, n - 1), np.clip(y, 0, n - 1)], order=1) + hors
        m = np.abs(np.array([lo_, hi_])).max(0) if rot is None else np.full(3, np.linalg.norm(np.abs(np.array([lo_, hi_])).max(0)))
        s._(f, c - m, c + m, partie, k)

    def plaque(s, poly, o, u, v, ep, partie='corps', k=None):
        """Une forme découpée : le polygone poly (M×2) dans le plan (o, u, v), d'épaisseur ep."""
        B = np.asarray(poly, float); o = np.asarray(o, float); u, v = nor(u), nor(v); w = np.cross(u, v); m = np.abs(B).max() * 1.5
        def f(P):
            q = P - o; X = np.stack([q @ u, q @ v], 1); d = np.full(len(P), 1e9); n = np.zeros(len(P), int)
            for i in range(len(B)):
                a, b = B[i], B[(i + 1) % len(B)]; ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab + 1e-12), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(X - a - ab * t, axis=1))
                n += ((a[1] > X[:, 1]) != (b[1] > X[:, 1])) & (X[:, 0] < (b[0] - a[0]) * (X[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            d2 = np.where(n % 2 == 1, -d, d); h = np.abs(q @ w) - ep / 2; return np.minimum(np.maximum(d2, h), 0) + np.hypot(np.maximum(d2, 0), np.maximum(h, 0))
        s._(f, o - m, o + m, partie, k)

    def boite(s, c, d, partie='corps', rot=None, r=.0, k=None):
        c, d = np.asarray(c, float), np.asarray(d, float); M = np.eye(3) if rot is None else np.asarray(rot); m = np.linalg.norm(d)
        def f(P): q = np.abs((P - c) @ M) - (d - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
        s._(f, c - m, c + m, partie, k)

    def anneau(s, c, R, r, partie='corps', rot=None, k=None):
        c = np.asarray(c, float); M = np.eye(3) if rot is None else np.asarray(rot)
        def f(P): q = (P - c) @ M; return np.hypot(np.hypot(q[:, 0], q[:, 2]) - R, q[:, 1]) - r
        s._(f, c - R - r, c + R + r, partie, k)

    def fondre(s, k=.03, res=120):
        """-> sommets, faces. k : largeur du raccord entre deux volumes."""
        def champ(X):
            D = np.full(len(X), 1.0)
            for f, a, b, p, kk in s.v:
                kv = k if kk is None else kk; o = np.all((X > a - kv - H) & (X < b + kv + H), 1)
                if o.any(): d = f(X[o]); e = D[o]; q = np.maximum(kv - np.abs(d - e), 0) / max(kv, 1e-9); D[o] = np.minimum(d, e) - q * q * kv * .25
            return D
        grille = lambda lo, hi, h: [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; tous = lambda g: np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3)
        lo = np.min([v[1] for v in s.v], 0) - .02; hi = np.max([v[2] for v in s.v], 0) + .02; h = H = max(hi - lo) / 40; X = tous(grille(lo, hi, h)); D = champ(X); i = X[D < h * 1.8]; lo, hi = i.min(0) - h, i.max(0) + h   # une passe grossière serre la boîte
        H = max(hi - lo) / 44; g = grille(lo, hi, H); D0 = champ(tous(g)).reshape([len(a) for a in g]); h = max(hi - lo) / res; H, G0 = 2.2 * H, H; g = grille(lo, hi, h); X = tous(g)   # la passe fine ne calcule que près de la surface
        D = map_coordinates(D0, ((X - lo) / G0).T, order=1, mode='nearest'); o = np.abs(D) < 2.2 * G0; D[o] = champ(X[o])
        V, F, _, _ = measure.marching_cubes(D.reshape([len(a) for a in g]), 0.0, spacing=(h, h, h)); return V + lo, F[:, ::-1]


# ---------------- les bêtes ----------------
def patte(m, nom, h, r, z=0, pied=1.25, plis=(0, 0)):
    """Une patte : h = la hanche (x, y, z) ; r = rayons (hanche, genou, cheville) ; plis = avancées du genou et de la cheville."""
    x, y, zz = h; m.partie(nom, h); m.tube([(x, y, zz), (x, y * .52, zz + plis[0]), (x, y * .12, zz + plis[1]), (x, .035, zz + plis[1])], [r[0], r[1], r[2], r[2] * 1.05], nom); m.boule((x, .03, zz + plis[1] + r[2] * .5), (r[2] * pied, .03, r[2] * 1.9), nom)

def girafe(m):
    m.boule((0, .92, 0), (.15, .165, .27)); m.boule((0, .99, .15), (.125, .16, .15)); m.boule((0, .9, -.17), (.135, .15, .14))
    m.partie('tete', (0, 1.08, .24)); m.tube([(0, .98, .16), (0, 1.14, .29), (0, 1.38, .40), (0, 1.62, .49), (0, 1.74, .53)], [.13, .092, .066, .055, .055], 'tete')
    m.boule((0, 1.77, .57), (.058, .062, .085), 'tete'); m.tube([(0, 1.765, .58), (0, 1.72, .70), (0, 1.695, .765)], [.052, .038, .033], 'tete')
    for s in (1, -1):
        m.tube([(s * .028, 1.81, .545), (s * .034, 1.885, .525)], .0125, 'tete'); m.boule((s * .035, 1.895, .522), .02, 'tete'); m.tube([(s * .045, 1.79, .52), (s * .12, 1.80, .49)], [(.022, .012), (.008, .006)], 'tete')
        patte(m, 'patte_ag' if s > 0 else 'patte_ad', (s * .085, .9, .17), (.062, .032, .024), plis=(.012, 0)); patte(m, 'patte_rg' if s > 0 else 'patte_rd', (s * .085, .84, -.19), (.075, .034, .024), plis=(.02, -.035))
    m.partie('queue', (0, .95, -.28)); m.tube([(0, .95, -.28), (0, .82, -.345), (0, .60, -.35)], [.02, .011, .009], 'queue'); m.boule((0, .555, -.35), (.02, .05, .02), 'queue')
    m.tube([(0, 1.12, .20), (0, 1.36, .335), (0, 1.60, .43), (0, 1.72, .475)], [(.012, .03)] * 4, 'tete')   # la crinière courte

def lion(m):
    m.boule((0, .50, -.02), (.135, .15, .33)); m.boule((0, .54, .20), (.14, .165, .17)); m.boule((0, .50, -.27), (.125, .145, .15))
    m.partie('tete', (0, .62, .30)); m.boule((0, .66, .33), (.185, .22, .15), 'tete'); m.boule((0, .55, .26), (.15, .19, .15), 'tete')   # la crinière
    for i in range(18): a = TAU * i / 18; m.boule((.165 * math.sin(a), .655 + .20 * math.cos(a), .31), (.03, .045, .06), 'tete', rot=tour((0, 0, 1), -a))
    m.boule((0, .685, .44), (.095, .10, .09), 'tete'); m.boule((0, .645, .53), (.055, .05, .06), 'tete'); m.boule((0, .672, .575), (.026, .018, .02), 'tete', k=.008)
    for s in (1, -1):
        m.boule((s * .10, .80, .40), (.032, .035, .018), 'tete', k=.012)
        patte(m, 'patte_ag' if s > 0 else 'patte_ad', (s * .085, .48, .22), (.068, .047, .042), plis=(-.01, 0), pied=1.3); patte(m, 'patte_rg' if s > 0 else 'patte_rd', (s * .085, .47, -.29), (.082, .045, .038), plis=(.035, -.05), pied=1.3)
    m.partie('queue', (0, .56, -.41)); m.tube([(0, .56, -.39), (0, .50, -.51), (0, .36, -.58), (0, .27, -.655), (0, .30, -.73)], [.03, .02, .016, .015, .015], 'queue'); m.boule((0, .315, -.76), (.035, .04, .06), 'queue')

def kangourou(m):
    m.boule((0, .60, -.02), (.145, .20, .17), rot=tour((1, 0, 0), .35)); m.boule((0, .44, -.08), (.155, .165, .18)); m.tube([(0, .66, .03), (0, .84, .13), (0, .98, .19)], [.125, .082, .058])
    m.partie('tete', (0, .98, .19)); m.boule((0, 1.05, .23), (.06, .065, .085), 'tete'); m.tube([(0, 1.05, .26), (0, 1.02, .37)], [.047, .03], 'tete')
    for s in (1, -1):
        m.boule((s * .045, 1.18, .18), (.027, .095, .018), 'tete', rot=tour((0, 0, 1), -s * .25), k=.015); m.partie('patte_ag' if s > 0 else 'patte_ad', (s * .10, .80, .13)); n = 'patte_ag' if s > 0 else 'patte_ad'
        m.tube([(s * .095, .80, .12), (s * .115, .67, .19), (s * .10, .62, .29)], [.038, .026, .02], n); m.boule((s * .098, .61, .315), (.02, .018, .03), n)
        n = 'patte_rg' if s > 0 else 'patte_rd'; m.partie(n, (s * .11, .44, -.07)); m.boule((s * .12, .40, -.02), (.07, .15, .13), n, rot=tour((1, 0, 0), -.5)); m.tube([(s * .125, .30, .09), (s * .125, .16, -.05), (s * .125, .05, -.10)], [.05, .033, .028], n); m.tube([(s * .125, .035, -.12), (s * .13, .03, .20)], [(.034, .028), (.028, .018)], n)
    m.partie('queue', (0, .38, -.22)); m.tube([(0, .40, -.18), (0, .26, -.34), (0, .11, -.50), (0, .045, -.72), (0, .04, -.94)], [.10, .068, .05, .036, .016], 'queue')

def herisson(m):
    m.boule((0, .27, -.03), (.235, .20, .33)); m.partie('tete', (0, .22, .24)); m.tube([(0, .21, .22), (0, .17, .38), (0, .165, .47)], [.12, .055, .02], 'tete'); m.boule((0, .168, .485), .023, 'tete', k=.006)
    for s in (1, -1):
        m.boule((s * .095, .30, .30), (.035, .04, .014), 'tete', k=.012)
        for z, n in ((.17, 'a'), (-.19, 'r')): q = f'patte_{n}{"g" if s > 0 else "d"}'; m.partie(q, (s * .12, .14, z)); m.tube([(s * .12, .13, z), (s * .13, .04, z)], [.04, .03], q); m.boule((s * .13, .025, z + .025), (.03, .022, .05), q)
    n = 230; g = math.pi * (3 - math.sqrt(5))
    for i in range(n):   # les piquants, rangés en tournesol, couchés vers l'arrière
        y = 1 - (i + .5) / n * 1.35; r = math.sqrt(max(0, 1 - y * y)); d = np.array([r * math.cos(i * g), y, r * math.sin(i * g)])
        if d[2] > .72 - .25 * d[1]: continue
        p = np.array([0, .27, -.03]) + d * (.235, .20, .33); e = nor(d / (.235, .20, .33) + np.array([0, .3, -1.6])); m.tube([p - e * .02, p + e * .085], [.0125, .003], k=.004)

def flamant(m):
    m.boule((0, .80, -.02), (.10, .115, .20), rot=tour((1, 0, 0), .25)); m.tube([(0, .80, -.12), (0, .73, -.27), (0, .69, -.34)], [(.08, .07), (.045, .03), (.012, .01)])
    m.partie('tete', (0, .87, .12)); C = [(0, .84, .10), (0, .93, .21), (0, 1.06, .245), (0, 1.18, .18), (0, 1.29, .10), (0, 1.41, .085), (0, 1.505, .135), (0, 1.53, .205)]
    m.tube(C, [.06, .042, .034, .029, .026, .025, .027, .034], 'tete'); m.boule((0, 1.525, .215), (.036, .042, .052), 'tete'); m.tube([(0, 1.515, .25), (0, 1.475, .32), (0, 1.41, .335)], [.026, .024, .008], 'tete', k=.012)
    for s, n in ((1, 'patte_g'), (-1, 'patte_d')):
        m.partie(n, (s * .045, .73, 0)); m.tube([(s * .045, .73, 0), (s * .045, .39, -.03 if s > 0 else -.03), (s * .045, .03, 0)], [.024, .014, .0125], n); m.boule((s * .045, .39, -.03), .02, n)
        for a in (-.5, 0, .5): m.tube([(s * .045, .02, 0), (s * .045 + .09 * math.sin(a), .012, .10 * math.cos(a))], [.012, .007], n)
        m.boule((s * .085, .82, -.05), (.03, .085, .19), rot=tour((1, 0, 0), .28))

def hibou(m):
    m.boule((0, .40, 0), (.215, .30, .19)); m.boule((0, .72, .01), (.20, .17, .17)); m.boule((0, .20, -.03), (.16, .16, .14)); m.partie('queue', (0, .18, -.13)); m.tube([(0, .24, -.13), (0, .02, -.20)], [(.09, .035), (.075, .018)], 'queue')
    for s in (1, -1):
        m.plaque([(-.055, -.02), (.055, -.02), (0, .15)], (s * .125, .83, -.005), (1, 0, 0), (s * .33, 1, 0), .035); m.anneau((s * .085, .725, .145), .062, .017, rot=tour((1, 0, 0), math.pi / 2 - .1) @ np.eye(3), k=.008); m.boule((s * .085, .725, .155), (.034, .034, .024), k=.004)
        n = 'aile_g' if s > 0 else 'aile_d'; m.partie(n, (s * .20, .60, 0)); m.boule((s * .215, .38, -.03), (.045, .27, .14), n, rot=tour((1, 0, 0), .12), k=.012); m.tube([(s * .225, .30, -.08), (s * .19, .08, -.16)], [(.03, .08), (.01, .025)], n, k=.012)
        for a in (-.45, 0, .45): m.tube([(s * .085, .07, .08), (s * .085 + .07 * math.sin(a), .03, .10 + .11 * math.cos(a))], [.026, .017], k=.012)
    m.tube([(0, .715, .165), (0, .665, .215), (0, .625, .20)], [.03, .02, .005], k=.008)

def coccinelle(m):
    m.tourne([(.36, .10), (.375, .13), (.36, .22), (.31, .31), (.22, .385), (.10, .425), (0, .43)]); m.boule((0, .12, 0), (.35, .05, .36))
    m.partie('tete', (0, .15, .34)); m.boule((0, .20, .34), (.20, .13, .11), 'tete'); m.boule((0, .17, .44), (.125, .095, .085), 'tete')
    for s in (1, -1):
        m.boule((s * .095, .20, .475), .036, 'tete', k=.006); m.tube([(s * .05, .23, .50), (s * .10, .31, .58), (s * .16, .33, .64)], [.013, .011, .010], 'tete', k=.008); m.boule((s * .165, .333, .645), .022, 'tete', k=.004)
        for i, (z, a) in enumerate(((.20, .55), (-.01, 0), (-.21, -.55))): q = f'patte_{"g" if s > 0 else "d"}{"-1" if i == 1 else i}'; m.partie(q, (s * .28, .13, z)); m.tube([(s * .28, .12, z), (s * (.28 + .16 * math.cos(a)), .15, z + .16 * math.sin(a)), (s * (.28 + .25 * math.cos(a)), .015, z + .25 * math.sin(a))], [.03, .022, .013], q, k=.012)

def pieuvre(m):
    m.boule((0, .78, -.05), (.225, .27, .235), rot=tour((1, 0, 0), -.25)); m.boule((0, .50, .02), (.17, .13, .17))
    for s in (1, -1): m.boule((s * .125, .56, .115), .052, k=.012)
    for i in range(8):
        a = TAU * (i + .5) / 8; d = np.array([math.sin(a), 0, math.cos(a)]); q = f'bras_{i}'; m.partie(q, d * .13 + (0, .44, 0)); c = 1 if i % 2 else -1; p = np.array([math.cos(a), 0, -math.sin(a)]) * c
        L = [d * .11 + (0, .45, 0), d * .26 + (0, .36, 0), d * .38 + (0, .20, 0) + p * .02, d * .47 + (0, .075, 0) + p * .05, d * .58 + (0, .045, 0) + p * .10, d * .66 + (0, .07, 0) + p * .19, d * .64 + (0, .12, 0) + p * .27, d * .57 + (0, .13, 0) + p * .28]
        m.tube(L, [.085, .068, .054, .043, .033, .025, .018, .010], q)

def meduse(m):
    m.partie('cloche', (0, .80, 0)); n = 24; T = np.linspace(0, 1, n); m.tourne([(.37 * math.sin(t * 1.72) ** .9 if t else .0, .72 + .32 * math.cos(t * 1.72)) for t in T], partie='cloche', vide=.045)
    for i in range(16): a = TAU * i / 16; m.boule((.355 * math.sin(a), .672, .355 * math.cos(a)), (.045, .035, .03), 'cloche', rot=tour((0, 1, 0), a))
    for i in range(14):
        a = TAU * i / 14; q = f'bras_{i}'; m.partie(q, (.33 * math.sin(a), .67, .33 * math.cos(a))); l = .48 + .12 * math.sin(i * 2.4); m.tube([((.33 - .05 * u + .022 * math.sin(6 * u + i)) * math.sin(a), .67 - l * u, (.33 - .05 * u + .022 * math.sin(6 * u + i)) * math.cos(a)) for u in np.linspace(0, 1, 9)], np.linspace(.0135, .006, 9), q, k=.01)
    for i in range(4):
        a = TAU * (i + .5) / 4; q = f'bras_{20 + i}'; m.partie(q, (0, .85, 0)); m.tube([((.05 + .03 * math.sin(9 * u + i)) * math.sin(a + 1.2 * u), .90 - .66 * u, (.05 + .03 * math.sin(9 * u + i)) * math.cos(a + 1.2 * u)) for u in np.linspace(0, 1, 13)], [(.052 * (1 - .75 * u), .018) for u in np.linspace(0, 1, 13)], q, k=.012)

def tortuemer(m):
    m.boule((0, .20, 0), (.27, .115, .345)); m.boule((0, .155, 0), (.29, .055, .365)); m.partie('tete', (0, .18, .33)); m.tube([(0, .17, .30), (0, .185, .42), (0, .20, .50)], [.075, .06, .062], 'tete'); m.boule((0, .20, .52), (.062, .06, .082), 'tete'); m.boule((0, .185, .595), (.03, .03, .03), 'tete')
    for s in (1, -1):
        n = 'aile_g' if s > 0 else 'aile_d'; m.partie(n, (s * .20, .16, .22)); m.tube([(s * .17, .16, .23), (s * .36, .18, .30), (s * .53, .19, .20), (s * .66, .18, .03), (s * .72, .17, -.10)], [(.075, .032), (.085, .024), (.085, .018), (.055, .013), (.012, .008)], n)
        n = 'patte_rg' if s > 0 else 'patte_rd'; m.partie(n, (s * .15, .15, -.28)); m.tube([(s * .14, .15, -.27), (s * .25, .145, -.40), (s * .30, .14, -.50)], [(.05, .028), (.06, .017), (.02, .010)], n)
    m.tube([(0, .15, -.33), (0, .14, -.43)], [.035, .008])
    for i in range(5): m.boule((0, .302 - .012 * (i - 2) ** 2, -.24 + .12 * i), (.075, .022, .056), k=.01)

def hippocampe(m):
    C = [(0, 1.02, .02), (0, .92, -.045), (0, .78, -.055), (0, .64, .0), (0, .50, .045), (0, .37, .03), (0, .26, -.035), (0, .155, -.075), (0, .065, -.045), (0, .035, .03), (0, .075, .085), (0, .125, .065), (0, .125, .025)]
    m.tube(C, [(.055, .055), (.062, .066), (.075, .095), (.082, .125), (.075, .105), (.05, .062), (.036, .042), (.029, .033), (.024, .026), (.021, .021), (.018, .018), (.014, .014), (.010, .010)], ref=(0, 0, 1))
    for i in range(22):   # ses anneaux osseux
        u = 1.2 + i * .42; j = int(u); w = u - j; p = np.array(C[j]) * (1 - w) + np.array(C[j + 1]) * w; q = nor(np.array(C[j + 1]) - np.array(C[j])); r = np.interp(u, range(13), [.055, .066, .095, .125, .105, .062, .042, .033, .026, .021, .018, .014, .01]); m.anneau(p, r * .93, .0085, rot=np.stack([np.array([1., 0, 0]), q, np.cross([1., 0, 0], q)], 1), k=.012)
    m.boule((0, 1.07, .055), (.052, .068, .075)); m.tube([(0, 1.055, .11), (0, 1.02, .20), (0, 1.0, .265)], [.03, .018, .021]); m.boule((0, 1.0, .275), (.02, .024, .012))
    for i, a in enumerate((-.7, -.25, .2, .65)): m.tube([(0, 1.12, .03), (0, 1.12 + .085 * math.cos(a), .03 + .085 * math.sin(a))], [.018, .006], k=.01)
    for s in (1, -1): m.boule((s * .042, 1.085, .075), .018, k=.004); m.boule((s * .058, 1.02, .02), (.008, .032, .02), k=.008)
    m.partie('queue', (0, .66, -.11)); m.plaque([(0, -.09), (.095, -.06), (.115, .02), (.085, .085), (0, .07)], (0, .66, -.105), (0, 0, -1), (0, 1, 0), .012, 'queue', k=.008)
    for i in range(5): m.tube([(0, .60 + .034 * i, -.10), (0, .585 + .042 * i, -.21)], .008, 'queue', k=.006)

def escargot(m):
    m.tube([(0, .055, -.50), (0, .075, -.25), (0, .09, .05), (0, .10, .28), (0, .16, .40), (0, .26, .46)], [(.012, .012), (.075, .05), (.105, .075), (.095, .075), (.075, .07), (.06, .065)]); m.partie('tete', (0, .16, .38)); m.boule((0, .285, .48), (.06, .062, .068), 'tete')
    for s in (1, -1): m.tube([(s * .03, .33, .49), (s * .06, .43, .535), (s * .075, .51, .56)], [.016, .012, .011], 'tete', k=.012); m.boule((s * .077, .525, .565), .021, 'tete', k=.004); m.tube([(s * .03, .27, .54), (s * .04, .245, .61)], [.012, .008], 'tete', k=.01)
    T = np.linspace(0, 1, 74); L, R = [], []
    for t in T:   # la coquille : un tube qui s'enroule
        a = -1.0 + t * TAU * 2.6; q = (1 - t) ** .95; r = .245 * q + .012; L.append((.075 * t * 1.0, .335 + r * math.sin(-a) * .96, -.055 + r * math.cos(-a))); R.append((.125 * q + .022, .112 * q + .018))
    m.tube(L, R, ref=(1, 0, 0), k=.004)

def abeille(m):
    m.boule((0, .47, 0), (.125, .125, .135)); m.partie('queue', (0, .47, -.10)); T = np.linspace(0, 1, 40)
    m.tube([(0, .46 - .07 * t * t, -.09 - .37 * t) for t in T], [(.045 + .115 * math.sin(math.pi * min(1, t * .93 + .08)) ** .75) * (1 if (t * 5.5) % 1 > .22 else .93) for t in T], 'queue', k=.02); m.tube([(0, .39, -.455), (0, .375, -.52)], [.016, .003], 'queue', k=.008)
    m.partie('tete', (0, .47, .13)); m.boule((0, .465, .195), (.10, .095, .075), 'tete')
    for s in (1, -1):
        m.boule((s * .075, .485, .215), (.035, .055, .04), 'tete', k=.006); m.tube([(s * .03, .53, .25), (s * .05, .60, .31), (s * .075, .59, .40)], [.012, .010, .010], 'tete', k=.008)
        n = 'aile_g' if s > 0 else 'aile_d'; m.partie(n, (s * .06, .57, .02)); m.plaque([(0, -.03), (.12, .02), (.33, .075), (.45, .03), (.43, -.07), (.28, -.13), (.10, -.08)], (s * .05, .575, .03), (s, .42, -.05), (0, .05, 1), .012, n, k=.01); m.plaque([(0, -.02), (.10, .0), (.27, -.02), (.32, -.09), (.22, -.15), (.07, -.08)], (s * .05, .57, -.06), (s, .36, -.35), (0, .05, 1), .012, n, k=.01)
        for i, (z, a) in enumerate(((.07, .6), (0, 0), (-.07, -.6))): m.tube([(s * .08, .39, z), (s * .20, .34, z + .10 * math.sin(a)), (s * .225, .20, z + .17 * math.sin(a)), (s * .25, .145, z + .22 * math.sin(a))], [.018, .016, .012, .008], k=.01)

# ---------------- les objets ----------------
def theiere(m):
    m.tourne([(.20, .02), (.21, .035), (.30, .13), (.335, .25), (.32, .36), (.25, .45), (.16, .49)], doux=2); m.tourne([(.165, .485), (.175, .505), (.13, .545), (.05, .575), (.022, .585), (.03, .61), (.048, .635), (.036, .665), (0, .675)], k=.006, doux=2)
    m.tube([(0, .20, .27), (0, .25, .42), (0, .36, .49), (0, .475, .565), (0, .505, .60)], [.075, .058, .04, .031, .034]); m.tube([(0, .42, -.26), (0, .47, -.42), (0, .40, -.545), (0, .27, -.53), (0, .165, -.40), (0, .15, -.28)], [.028] * 6)
def tasse(m):
    m.tourne([(.13, .10), (.20, .14), (.27, .24), (.30, .37), (.305, .46)], vide=.03, doux=2); m.tourne([(.13, .03), (.14, .09), (.0, .115)]); m.tourne([(.10, .015), (.30, .03), (.42, .075)], vide=.026, doux=2); m.tube([(0, .40, -.29), (0, .43, -.40), (0, .34, -.475), (0, .23, -.42), (0, .20, -.27)], [.024] * 5)
def ampoule(m):
    m.tourne([(.10, .30), (.105, .36), (.15, .47), (.24, .60), (.29, .73), (.285, .85), (.23, .96), (.13, 1.03), (0, 1.055)], doux=2); m.tourne([(.0, .02), (.05, .03), (.06, .06), (.105, .085), (.105, .30)])
    for i in range(5): m.anneau((0, .105 + .043 * i, 0), .108, .014, k=.006)
def coeur(m):
    T = np.linspace(0, TAU, 72, endpoint=False); m.plaque([(.031 * 16 * math.sin(t) ** 3, .031 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in T], (0, .55, 0), (1, 0, 0), (0, 1, 0), .02)
    B = np.array([(.031 * 16 * math.sin(t) ** 3, .031 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in T]); f0 = m.v.pop()[0]
    def bombe(P): d = f0(np.stack([P[:, 0], P[:, 1], np.zeros(len(P))], 1)); e = .24 * np.sqrt(np.clip(-d / .20, 0, 1) * (2 - np.clip(-d / .20, 0, 1))); return np.where(d < 0, np.abs(P[:, 2]) - e, np.hypot(d, P[:, 2])) * .7
    m._(bombe, (-.55, 0, -.3), (.55, 1.05, .3), 'corps', None)
def sapin(m):
    m.tube([(0, 0, 0), (0, .18, 0)], [.065, .055]); n = 5
    for i in range(n): y = .15 + .165 * i; r = .36 * (1 - i / (n + .35)); m.tourne([(r, y), (r * .99, y + .025), (r * .62, y + .125), (r * .28, y + .235), (0, y + .26)], k=.008)
    for i in range(n):
        y = .16 + .165 * i; r = .36 * (1 - i / (n + .35)); q = max(6, 11 - i)
        for j in range(q): a = TAU * (j + .5 * (i % 2)) / q; m.boule((r * math.sin(a), y, r * math.cos(a)), (.045, .03, .05), rot=tour((0, 1, 0), a), k=.02)
    m.plaque([((.075 if j % 2 == 0 else .031) * math.sin(math.pi * j / 5), (.075 if j % 2 == 0 else .031) * math.cos(math.pi * j / 5)) for j in range(10)], (0, 1.12, 0), (1, 0, 0), (0, 1, 0), .03, k=.004)
def sablier(m):
    m.tourne([(.21, .10), (.255, .16), (.255, .27), (.20, .39), (.10, .475), (.032, .51), (.032, .53), (.10, .565), (.20, .65), (.255, .77), (.255, .88), (.21, .94)], k=.004, doux=2)
    for y in (.05, .99): m.tourne([(.36, y - .045), (.375, y - .02), (.375, y + .02), (.36, y + .045)], k=.004)
    for i in range(3): a = TAU * i / 3 + .5; m.tube([(.31 * math.sin(a), .07, .31 * math.cos(a)), (.31 * math.sin(a), .97, .31 * math.cos(a))], .024, k=.004); m.boule((.31 * math.sin(a), .52, .31 * math.cos(a)), (.038, .05, .038), k=.008)
def montgolfiere(m):
    m.tourne([(.055, .33), (.13, .44), (.25, .60), (.33, .76), (.345, .90), (.30, 1.04), (.20, 1.14), (.08, 1.19), (0, 1.195)], doux=2)
    for i in range(12): a = TAU * i / 12; m.tube([(r * 1.0 * math.sin(a), y, r * 1.0 * math.cos(a)) for r, y in ((.055, .33), (.13, .44), (.25, .60), (.33, .76), (.345, .90), (.30, 1.04), (.20, 1.14), (.08, 1.19))], .012, k=.012)
    m.boite((0, .10, 0), (.085, .075, .085), r=.02, k=.004); m.anneau((0, .175, 0), .088, .014, k=.004)
    for i in range(4): a = TAU * (i + .5) / 4; m.tube([(.105 * math.sin(a), .16, .105 * math.cos(a)), (.058 * math.sin(a), .345, .058 * math.cos(a))], .008, k=.003)
def toureiffel(m):
    Y = [0, .10, .20, .31, .44, .60, .80, 1.0, 1.10]; L = [.25, .185, .142, .108, .077, .05, .03, .018, .012]; e = [.045, .040, .034, .028, .022, .017, .014, .012, .010]
    for a in (1, -1):
        for b in (1, -1): m.tube([(a * l, y, b * l) for l, y in zip(L, Y)], e, k=.006)
    for y, l in ((.20, .165), (.44, .10), (1.0, .04)): m.boite((0, y, 0), (l, .016, l), k=.003)
    for y0, y1, l0, l1 in ((.225, .425, .136, .080), (.46, .60, .073, .05), (.60, .78, .05, .032), (.03, .18, .235, .15)):   # le treillis
        for a in (1, -1):
            for q in (0, 1):
                for s in (1, -1): A_, B_ = (s * l0, y0, a * l0), (-s * l1, y1, a * l1); sw = lambda p: (p[2], p[1], p[0]); m.tube([sw(A_), sw(B_)] if q else [A_, B_], .0075, k=.002)
    for q in (0, 1):
        for a in (1, -1): C = [(.19 * math.cos(t), .02 + .135 * math.sin(t), a * .20) for t in np.linspace(0, math.pi, 15)]; m.tube([(p[2], p[1], p[0]) for p in C] if q else C, .011, k=.003)   # les arches
    m.tube([(0, 1.0, 0), (0, 1.25, 0)], [.012, .005], k=.004); m.boite((0, 1.05, 0), (.024, .03, .024), k=.004)
def ancre(m):
    m.tube([(0, .12, 0), (0, .95, 0)], [.05, .036]); m.anneau((0, 1.04, 0), .085, .024, rot=tour((1, 0, 0), math.pi / 2)); m.tube([(-.25, .84, 0), (.25, .84, 0)], .03); [m.boule((s * .27, .84, 0), .045) for s in (1, -1)]
    m.tube([(.40 * math.sin(a), .50 - .42 * math.cos(a), 0) for a in np.linspace(-1.25, 1.25, 17)], [.018 + .042 * math.cos(a) for a in np.linspace(-1.25, 1.25, 17)])
    for s in (1, -1): m.plaque([(-.075, -.085), (.105, -.06), (.025, .125), (-.035, .04)], (s * .365, .40, 0), (s, 0, 0), (0, 1, 0), .055)
def cloche(m):
    m.tourne([(.36, .10), (.31, .20), (.245, .36), (.215, .54), (.20, .68), (.15, .77), (.04, .81)], vide=.04, doux=2); m.anneau((0, .105, 0), .36, .035); m.anneau((0, .87, 0), .06, .024, rot=tour((1, 0, 0), math.pi / 2)); m.tube([(0, .72, 0), (0, .14, 0)], [.018, .022], k=.004); m.boule((0, .08, 0), .07, k=.01)
def couronne(m):
    m.anneau((0, .12, 0), .36, .035, k=.01); m.anneau((0, .26, 0), .37, .022, k=.01); m.tourne([(.355, .10), (.37, .28)], vide=.028)
    for i in range(8):
        a = TAU * i / 8; u = np.array([math.cos(a), 0, -math.sin(a)]); o = np.array([math.sin(a), 0, math.cos(a)]); m.plaque([(-.145, 0), (.145, 0), (.05, .15), (0, .29), (-.05, .15)], o * .372 + (0, .26, 0), u, nor(o * .16 + (0, 1, 0)), .026); m.boule(o * .425 + (0, .575, 0), .036, k=.008); m.boule(o * .385 + (0, .19, 0), (.03, .03, .03), k=.004)
def bougeoir(m):
    m.tourne([(.23, .02), (.235, .04), (.12, .075), (.045, .11), (.04, .16), (.07, .20), (.04, .24), (.032, .42), (.065, .47), (.035, .52), (.04, .56)], k=.004)
    for s in (1, -1): m.tube([(0, .45, 0), (s * .12, .37, 0), (s * .25, .38, 0), (s * .30, .47, 0), (s * .30, .55, 0)], .02, k=.01)
    for x, y in ((0, .56), (.30, .55), (-.30, .55)): m.tourne([(.03, y), (.085, y + .03), (.09, y + .045), (0, y + .05)], (x, 0, 0), k=.004); m.tube([(x, y + .04, 0), (x, y + .28, 0)], .03, k=.004); m.tourne([(0, y + .285), (.022, y + .32), (.024, y + .345), (.012, y + .39), (0, y + .43)], (x, 0, 0), k=.004)
def tourechecs(m):
    m.tourne([(.25, .02), (.26, .06), (.21, .11), (.225, .14), (.17, .19), (.125, .30), (.115, .48), (.135, .58), (.18, .62), (.175, .65), (.20, .67), (.215, .82)]); m.tourne([(.215, .74), (.215, .82)], vide=.06, k=.004)
    for i in range(6): a = TAU * i / 6; m.boite((.19 * math.sin(a), .86, .19 * math.cos(a)), (.055, .055, .035), rot=tour((0, 1, 0), a), r=.008, k=.004)
def roi(m):
    m.tourne([(.25, .02), (.26, .06), (.21, .11), (.225, .14), (.16, .20), (.105, .33), (.085, .56), (.095, .72), (.16, .76), (.155, .785), (.115, .80), (.125, .83), (.165, .98), (.15, 1.0), (.06, 1.04), (.03, 1.055)], k=.004); m.boite((0, 1.13, 0), (.022, .09, .022), r=.006, k=.004); m.boite((0, 1.145, 0), (.065, .022, .022), r=.006, k=.004)
def ecureuil(m):
    m.boule((0, .34, .02), (.135, .20, .15), rot=tour((1, 0, 0), .12)); m.boule((0, .21, -.02), (.16, .16, .165)); m.partie('tete', (0, .54, .10)); m.boule((0, .60, .12), (.098, .10, .12), 'tete'); m.boule((0, .575, .215), (.052, .048, .06), 'tete'); m.boule((0, .585, .275), .014, 'tete', k=.006)
    for s in (1, -1):
        m.tube([(s * .055, .67, .09), (s * .072, .755, .08), (s * .078, .825, .07)], [.034, .024, .005], 'tete', k=.012); m.boule((s * .078, .615, .185), .02, 'tete', k=.004)
        m.tube([(s * .10, .42, .10), (s * .125, .33, .17), (s * .055, .36, .245)], [.042, .03, .022]); m.boule((s * .035, .37, .262), .026, k=.01)
        m.boule((s * .125, .17, .05), (.065, .13, .13), rot=tour((1, 0, 0), -.4)); m.tube([(s * .125, .04, -.05), (s * .13, .03, .20)], [(.045, .032), (.034, .018)])
    m.boule((0, .385, .285), (.04, .05, .04), k=.008); m.boule((0, .43, .285), (.047, .02, .047), k=.004)   # sa noisette
    m.partie('queue', (0, .12, -.12)); m.tube([(0, .11, -.13), (0, .13, -.27), (0, .30, -.36), (0, .50, -.31), (0, .67, -.27), (0, .78, -.35), (0, .74, -.45), (0, .67, -.44)], [(.05, .05), (.085, .085), (.11, .12), (.115, .125), (.105, .115), (.085, .095), (.055, .06), (.025, .025)], 'queue', ref=(1, 0, 0))
def chaise(m):
    for a in (1, -1): m.tube([(a * .20, .50, .19), (a * .235, .0, .23)], [.028, .018], k=.004); m.tube([(a * .19, 1.12, -.29), (a * .185, .80, -.22), (a * .185, .50, -.19), (a * .20, .25, -.21), (a * .225, .0, -.27)], [.02, .026, .03, .026, .019], k=.004); m.tube([(a * .215, .22, .21), (a * .20, .24, -.21)], .014, k=.004)
    m.boite((0, .51, 0), (.25, .026, .235), r=.022, k=.004); m.tube([(-.22, .19, .215), (.22, .19, .215)], .014, k=.004); m.tube([(-.19, 1.08, -.28), (0, 1.13, -.31), (.19, 1.08, -.28)], [(.02, .05), (.02, .07), (.02, .05)], k=.004); m.tube([(-.185, .66, -.205), (0, .67, -.215), (.185, .66, -.205)], [(.016, .026)] * 3, k=.004)
    for i in range(4): x = -.105 + .07 * i; m.tube([(x, .67, -.21), (x * 1.05, 1.08, -.292)], [.0125, .0125], k=.003)
def montre(m):
    m.tourne([(.36, -.03), (.385, -.015), (.39, 0), (.385, .015), (.36, .03), (.335, .045), (0, .045)], (0, .45, 0), rot=tour((1, 0, 0), math.pi / 2), k=.004); m.anneau((0, .45, .045), .335, .02, rot=tour((1, 0, 0), math.pi / 2), k=.004); m.tube([(0, .83, 0), (0, .92, 0)], [.04, .03], k=.004); m.tourne([(.055, .92), (.06, .94), (.06, .965), (.05, .985), (0, .985)], k=.004); m.anneau((0, 1.02, 0), .095, .016, rot=tour((1, 0, 0), math.pi / 2), k=.004)
    for i in range(12): a = TAU * i / 12; m.boite((.275 * math.sin(a), .45 + .275 * math.cos(a), .055), (.012 if i % 3 else .018, .03 if i % 3 else .042, .014), rot=tour((0, 0, 1), -a), k=.002)
    for a, l, e in ((.9, .16, .022), (-1.1, .235, .015)): m.tube([(0, .45, .062), (l * math.sin(a), .45 + l * math.cos(a), .062)], [e, e * .5], k=.002)
    m.boule((0, .45, .065), .03, k=.002)
def globe(m):
    m.boule((0, .66, 0), .335); inc = tour((0, 0, 1), -.41); u = inc @ np.array([0, 1., 0]); m.tube([np.array([0, .66, 0]) - u * .43, np.array([0, .66, 0]) + u * .43], .012, k=.003); C = [np.array([0, .66, 0]) + inc @ np.array([.405 * math.sin(a), .405 * math.cos(a), 0]) for a in np.linspace(0, math.pi, 17)]; m.tube(C, .019, k=.004)
    for q in (1, -1): m.boule(np.array([0, .66, 0]) + u * .43 * q, .025, k=.004)
    m.tourne([(.21, .0), (.215, .03), (.13, .055), (.05, .075), (.035, .12), (.055, .16), (.03, .20), (.028, .27)], (.0, 0, 0), k=.006); m.tube([(0, .20, 0), (.06, .245, 0), (.115, .275, 0)], .024, k=.01)
def cactus(m):
    def cotes(c, r): 
        n = 9; C = np.asarray(c, float); m.tube(C, r, k=.02); T = nor(np.gradient(C, axis=0)); e = np.array([0, 0, 1.])
        for i in range(n): a = TAU * i / n; g = np.cross(T, e); m.tube(C + (e * math.sin(a) + nor(g) * math.cos(a)) * np.asarray(r)[:, None] * .93, np.asarray(r) * .20, k=.012)
    cotes([(0, .16, 0), (0, .45, 0), (0, .80, 0), (0, .96, 0), (0, 1.03, 0), (0, 1.065, 0)], [.105, .125, .115, .085, .05, .012]); cotes([(.09, .42, 0), (.22, .43, 0), (.27, .53, 0), (.27, .74, 0), (.27, .79, 0), (.27, .815, 0)], [.05, .058, .062, .054, .032, .008]); cotes([(-.09, .54, 0), (-.20, .55, 0), (-.245, .64, 0), (-.245, .80, 0), (-.245, .845, 0), (-.245, .868, 0)], [.045, .052, .056, .048, .028, .008])
    m.tourne([(.13, .0), (.18, .17), (.205, .175), (.205, .215), (0, .215)], k=.004)
def champignon(m):
    m.tourne([(.0, .52), (.36, .50), (.39, .56), (.345, .70), (.23, .82), (.10, .87), (0, .88)], k=.004, doux=2); m.tourne([(.13, .0), (.145, .08), (.10, .22), (.085, .52)], k=.02, doux=2); m.tourne([(.095, .36), (.17, .315)], vide=.022, k=.008)
    for i in range(9): a = i * 2.4; r = .30 * math.sqrt((i + .3) / 9); m.boule((r * math.cos(a), .56 + .31 * math.sqrt(max(0, 1 - (r / .39) ** 2)), r * math.sin(a)), (.045, .022, .045), k=.004)


#          fonction, allure (la démarche), raccord, finesse, faces
MODELES = {'girafe': (girafe, 'quadrupede', .035), 'lion': (lion, 'quadrupede', .035), 'kangourou': (kangourou, 'saut', .04), 'herisson': (herisson, 'quadrupede', .03), 'flamant': (flamant, 'bipede', .025), 'hibou': (hibou, 'dandine', .03),
           'coccinelle': (coccinelle, 'insecte', .02), 'pieuvre': (pieuvre, 'pieuvre', .045), 'meduse': (meduse, 'meduse', .012), 'tortuemer': (tortuemer, 'vol', .03), 'hippocampe': (hippocampe, None, .025), 'escargot': (escargot, None, .03), 'abeille': (abeille, 'vol', .02),
           'theiere': (theiere, None, .02), 'tasse': (tasse, None, .015), 'ampoule': (ampoule, None, .012), 'coeur': (coeur, None, .01), 'sapin': (sapin, None, .01), 'sablier': (sablier, None, .006), 'montgolfiere': (montgolfiere, None, .006), 'toureiffel': (toureiffel, None, .005),
           'ancre': (ancre, None, .02), 'cloche': (cloche, None, .012), 'couronne': (couronne, None, .008), 'bougeoir': (bougeoir, None, .008), 'tourechecs': (tourechecs, None, .006), 'roi': (roi, None, .006), 'ecureuil': (ecureuil, None, .03), 'chaise': (chaise, None, .004), 'montre': (montre, None, .003), 'globe': (globe, None, .004), 'cactus': (cactus, None, .012), 'champignon': (champignon, None, .012)}
FINESSE = {'montre': 170, 'chaise': 170, 'globe': 160, 'toureiffel': 200, 'meduse': 170, 'herisson': 170, 'flamant': 170, 'girafe': 160, 'hippocampe': 160, 'bougeoir': 160, 'montgolfiere': 160}
FACES = {'herisson': 6500, 'toureiffel': 7000, 'meduse': 6000, 'pieuvre': 4500, 'cactus': 5000, 'couronne': 4500, 'hippocampe': 4500, 'sapin': 4500, 'montgolfiere': 4000}


def alleger(V, F, n):
    """Moins de faces, même forme (l'outil de Blender)."""
    import bpy
    me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); me.update(); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o)
    l = o.modifiers.new('l', 'SMOOTH'); l.factor, l.iterations = .5, 2; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / len(F)); t = o.modifiers.new('t', 'TRIANGULATE')
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); R = np.array([v.co for v in q.vertices]), np.array([p.vertices for p in q.polygons]); e.to_mesh_clear(); bpy.data.objects.remove(o); return R


def poids(m, V, k):
    W = np.zeros((len(V), len(m.pivots)))
    for i, nom in enumerate(m.pivots):
        d = np.full(len(V), 9.0)
        for f, a, b, p, kk in m.v:
            if p == nom: d = np.minimum(d, f(V))
        W[:, i] = np.exp(-np.maximum(d, 0) / (.35 * k + .004))
    return W / W.sum(1, keepdims=True)


def faire(nom, K=12):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit', 'outils', 'illusions'))
    f, allure, k = MODELES[nom]; m = Pate(); f(m); V, F = m.fondre(k, FINESSE.get(nom, 150)); V, F = alleger(V, F, FACES.get(nom, 3600)); W = poids(m, V, k); P = [V]
    if allure:
        import marches; P = []
        for i in range(K):
            corps, loc = marches.demarche(m, allure, i / K, 1.0, 0.0); M = np.stack([loc.get(n, np.eye(4)) for n in m.pivots]); H = np.concatenate([V, np.ones((len(V), 1))], 1); P.append((np.concatenate([np.einsum('nk,kij,nj->ni', W, M, H)[:, :3], np.ones((len(V), 1))], 1) @ corps.T)[:, :3])
    P = np.array(P); lo, hi = P.min((0, 1)), P.max((0, 1)); s = 1 / max(hi - lo); mi = P.mean(0); c = np.array([(mi[:, 0].min() + mi[:, 0].max()) / 2, lo[1], (mi[:, 2].min() + mi[:, 2].max()) / 2])
    os.makedirs(S, exist_ok=True); np.savez_compressed(S + nom + '.npz', repos=((V - c) * s).astype('f4'), poses=((P - c) * s).astype('f4'), faces=F.astype('i4'), mat=np.zeros(len(F), int), mats=np.array(['pate'])); print('FAIT', nom, 'sommets', len(V), 'faces', len(F), 'poses', len(P), 'boite', ((hi - lo) * s).round(2))


if __name__ == '__main__':
    for nom in (sys.argv[1:] or MODELES):
        try: faire(nom)
        except Exception as x: print('RATE', nom, repr(x)[:300])
