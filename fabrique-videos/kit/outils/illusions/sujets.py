#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : la réserve de sujets en nuage de points, tous construits dans le code (aucun modèle
téléchargé). Chaque sujet est fait de formes simples (ellipsoïdes, tubes, plaques, surfaces de révolution, segments),
échantillonnées en points répartis selon la surface.

    import sujets
    m = sujets.construire('cheval', n=3600, graine=4)   # -> Modele : m.P (N×3), m.part (N), m.col (N), m.parts, m.pivots
    sujets.SUJETS['cheval']                                # -> {'nom': 'Cheval', 'genre': 'animal', 'allure': 'quadrupede', ...}

Repère de chaque sujet : x = sa gauche, y = le haut, z = l'avant (la tête). Le sol est en y = 0. Taille ~ 1.
Couleurs (indice par point, fixé une fois pour toutes) : 0 = principale, 1 = secondaire (ventre, détails), 2 = touche (bec,
pieds, yeux, cornes). Les morceaux qui bougent (pattes, ailes, queue…) ont leur « partie » et leur pivot.

    python3 outils/illusions/sujets.py --liste       # la liste des sujets
"""
import math, sys
import numpy as np

TAU = 2 * math.pi
DENS = 26000          # points candidats par unité de surface (on en garde n à la fin, tirés au hasard)


def _norm(v):
    v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def rot_axe(axe, a):
    """Matrice 3×3 de rotation d'angle a autour de l'axe (Rodrigues)."""
    x, y, z = _norm(axe); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
                     [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
                     [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


class Modele:
    def __init__(self, graine=0):
        self.rng = np.random.default_rng(graine)
        self.blocs = []            # (points n×3, partie, couleur)
        self.parts = ['corps']; self.pivots = {'corps': np.zeros(3)}

    # ---------- les parties qui bougent ----------
    def partie(self, nom, pivot=(0, 0, 0)):
        if nom not in self.parts:
            self.parts.append(nom); self.pivots[nom] = np.array(pivot, float)
        return nom

    def _ajouter(self, P, partie, col, poids=1.0):
        if len(P) == 0: return
        if isinstance(col, (int, np.integer)): col = np.full(len(P), int(col))
        k = self.parts.index(partie) if partie in self.parts else self.parts.index(self.partie(partie))
        self.blocs.append((np.asarray(P, float), k, np.asarray(col, int), poids))

    def _nombre(self, aire, poids):
        return max(6, int(aire * DENS * poids))

    # ---------- les formes ----------
    def ellipsoide(self, c, ax, partie='corps', col=0, rot=None, poids=1.0, garder=None, coul=None):
        """Surface d'ellipsoïde de centre c et demi-axes ax=(a,b,c) ; rot = matrice 3×3 ; garder(p_local_normalisé) -> bool ;
        coul(p_local_normalisé) -> indice de couleur."""
        a, b, cc = ax
        p = 1.6
        aire = 4 * math.pi * (((a * b) ** p + (a * cc) ** p + (b * cc) ** p) / 3) ** (1 / p)
        n = self._nombre(aire, poids); r = self.rng
        u = r.normal(size=(int(n * 1.8) + 8, 3)); u = _norm(u)
        w = np.sqrt((u[:, 0] / a) ** 2 + (u[:, 1] / b) ** 2 + (u[:, 2] / cc) ** 2) * a * b * cc
        u = u[r.random(len(u)) < w / w.max()][:n]
        if garder is not None: u = u[np.array([garder(q) for q in u], bool)] if len(u) else u
        cols = np.array([coul(q) for q in u], int) if coul is not None else col
        P = u * np.array([a, b, cc])
        if rot is not None: P = P @ np.asarray(rot).T
        self._ajouter(P + np.array(c, float), partie, cols, 1.0)
        return P + np.array(c, float)

    def sphere(self, c, r, **k):
        return self.ellipsoide(c, (r, r, r), **k)

    def tube(self, chemin, rayons, partie='corps', col=0, poids=1.0, bouts=False, ref=None, coul=None):
        """Tube le long d'une ligne (K×3). rayons : K valeurs, ou K×2 (rayon gauche-droite, rayon haut-bas) pour une
        section ovale. coul(s, phi) -> couleur (s de 0 à 1 le long du tube, phi l'angle autour)."""
        C = np.asarray(chemin, float); K = len(C)
        R = np.asarray(rayons, float)
        if R.ndim == 0: R = np.full(K, float(R))
        if R.ndim == 1: R = np.stack([R, R], 1)
        if len(R) != K:   # rayons donnés sur un autre nombre de points : on les répartit le long du tube
            s0, s1 = np.linspace(0, 1, len(R)), np.linspace(0, 1, K)
            R = np.stack([np.interp(s1, s0, R[:, 0]), np.interp(s1, s0, R[:, 1])], 1)
        T = np.gradient(C, axis=0); T = _norm(T)
        if ref is None:
            m = np.abs(T.mean(0)); ref = np.eye(3)[int(np.argmin(m))] if m.max() > 0.85 else np.array([0, 1.0, 0])
            if abs(np.dot(_norm(T.mean(0)), ref)) > 0.9: ref = np.eye(3)[int(np.argmin(m))]
        ref = np.asarray(ref, float)
        N = ref - (T @ ref)[:, None] * T; N = _norm(N); B = np.cross(T, N)
        seg = np.linalg.norm(np.diff(C, axis=0), axis=1)
        rmoy = (R[:-1].mean(1) + R[1:].mean(1)) / 2
        aire = float((TAU * rmoy * seg).sum())
        n = self._nombre(aire, poids); r = self.rng
        k = r.choice(K - 1, size=n, p=(rmoy * seg) / (rmoy * seg).sum())
        u = r.random(n)[:, None]; phi = r.random(n) * TAU
        ctr = C[k] * (1 - u) + C[k + 1] * u; ra = R[k] * (1 - u) + R[k + 1] * u
        nn = _norm(N[k] * (1 - u) + N[k + 1] * u); bb = _norm(B[k] * (1 - u) + B[k + 1] * u)
        P = ctr + nn * (ra[:, 0] * np.cos(phi))[:, None] + bb * (ra[:, 1] * np.sin(phi))[:, None]
        s = (k + u[:, 0]) / (K - 1)
        cols = np.array([coul(si, ph) for si, ph in zip(s, phi)], int) if coul is not None else col
        self._ajouter(P, partie, cols)
        if bouts:
            for i in (0, K - 1):
                m = self._nombre(math.pi * R[i].mean() ** 2, poids)
                q = np.sqrt(r.random(m)); a = r.random(m) * TAU
                D = C[i] + N[i] * (R[i, 0] * q * np.cos(a))[:, None] + B[i] * (R[i, 1] * q * np.sin(a))[:, None]
                self._ajouter(D, partie, col if isinstance(col, (int, np.integer)) else 0)

    def plaque(self, poly, origine, u, v, partie='corps', col=0, poids=1.0, epaisseur=0.0, coul=None):
        """Une forme plate : le polygone 2D poly (M×2) posé dans le plan (origine, u, v). Rempli de points (des deux faces
        si epaisseur > 0)."""
        poly = np.asarray(poly, float); x, y = poly[:, 0], poly[:, 1]
        aire = 0.5 * abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1)))
        n = self._nombre(aire * (2 if epaisseur else 1), poids); r = self.rng
        lo, hi = poly.min(0), poly.max(0)
        Q = lo + r.random((int(n * (hi - lo).prod() / max(aire, 1e-9) * 1.1) + 20, 2)) * (hi - lo)
        Q = Q[_dedans(Q, poly)][:n]
        u, v = np.asarray(u, float), np.asarray(v, float); w = _norm(np.cross(u, v))
        P = np.asarray(origine, float) + Q[:, :1] * u + Q[:, 1:] * v
        if epaisseur: P = P + w * (epaisseur / 2) * np.where(r.random(len(P)) < 0.5, 1, -1)[:, None]
        cols = np.array([coul(q) for q in Q], int) if coul is not None else col
        self._ajouter(P, partie, cols)

    def revolution(self, profil, partie='corps', col=0, poids=1.0, centre=(0, 0, 0), axe=None, coul=None):
        """Surface de révolution autour de l'axe y : profil = liste de (rayon, hauteur). coul(s, phi)."""
        Pr = np.asarray(profil, float); K = len(Pr)
        seg = np.hypot(np.diff(Pr[:, 0]), np.diff(Pr[:, 1])); rm = (Pr[:-1, 0] + Pr[1:, 0]) / 2 + 1e-4
        aire = float((TAU * rm * seg).sum()); n = self._nombre(aire, poids); r = self.rng
        k = r.choice(K - 1, size=n * 3, p=(rm * seg) / (rm * seg).sum()); u = r.random(n * 3)
        rr = Pr[k, 0] * (1 - u) + Pr[k + 1, 0] * u
        ok = r.random(n * 3) * (np.maximum(Pr[k, 0], Pr[k + 1, 0]) + 1e-4) < rr + 1e-4   # densité selon la surface (pas de tas au centre)
        k, u, rr = k[ok][:n], u[ok][:n], rr[ok][:n]; n = len(k)
        hh = Pr[k, 1] * (1 - u) + Pr[k + 1, 1] * u; phi = r.random(n) * TAU
        P = np.stack([rr * np.cos(phi), hh, rr * np.sin(phi)], 1)
        if axe is not None: P = P @ np.asarray(axe).T
        cols = np.array([coul((ki + ui) / (K - 1), ph) for ki, ui, ph in zip(k, u, phi)], int) if coul is not None else col
        self._ajouter(P + np.array(centre, float), partie, cols)

    def segment(self, a, b, partie='corps', col=0, pas=0.006):
        a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); n = max(2, int(L / pas))
        u = (np.arange(n) + self.rng.random()) / n
        self._ajouter(a + (b - a) * u[:, None], partie, col)

    def boite(self, c, d, partie='corps', col=0, poids=1.0, rot=None):
        """Surface d'une boîte de centre c et de demi-côtés d."""
        c, d = np.asarray(c, float), np.asarray(d, float)
        faces = []
        for ax in range(3):
            o = [i for i in range(3) if i != ax]
            aire = 4 * d[o[0]] * d[o[1]]
            for s in (-1, 1):
                n = self._nombre(aire, poids); Q = np.zeros((n, 3))
                Q[:, ax] = s * d[ax]; Q[:, o[0]] = (2 * self.rng.random(n) - 1) * d[o[0]]; Q[:, o[1]] = (2 * self.rng.random(n) - 1) * d[o[1]]
                faces.append(Q)
        P = np.concatenate(faces)
        if rot is not None: P = P @ np.asarray(rot).T
        self._ajouter(P + c, partie, col)

    def tore(self, c, R, r, partie='corps', col=0, poids=1.0, rot=None, arc=(0, TAU), coul=None):
        aire = TAU * R * TAU * r * (arc[1] - arc[0]) / TAU; n = self._nombre(aire, poids); g = self.rng
        u = arc[0] + g.random(int(n * 1.4) + 8) * (arc[1] - arc[0]); v = g.random(len(u)) * TAU
        ok = g.random(len(u)) < (R + r * np.cos(v)) / (R + r); u, v = u[ok][:n], v[ok][:n]
        P = np.stack([(R + r * np.cos(v)) * np.cos(u), r * np.sin(v), (R + r * np.cos(v)) * np.sin(u)], 1)
        if rot is not None: P = P @ np.asarray(rot).T
        cols = np.array([coul(a, b) for a, b in zip(u, v)], int) if coul is not None else col
        self._ajouter(P + np.asarray(c, float), partie, cols)

    def recolorer(self, f):
        """f(p) -> nouvelle couleur ou None (garde)."""
        nb = []
        for P, k, c, w in self.blocs:
            c = c.copy()
            for i, p in enumerate(P):
                x = f(p)
                if x is not None: c[i] = x
            nb.append((P, k, c, w))
        self.blocs = nb

    def recolorer_parties(self, noms, col):
        ks = [self.parts.index(n) for n in noms if n in self.parts]
        self.blocs = [(P, k, (np.full(len(P), col) if k in ks else c), w) for P, k, c, w in self.blocs]

    # ---------- le résultat ----------
    def finir(self, n):
        P = np.concatenate([b[0] for b in self.blocs]); K = np.concatenate([np.full(len(b[0]), b[1]) for b in self.blocs])
        C = np.concatenate([b[2] for b in self.blocs])
        if len(P) > n:
            i = self.rng.choice(len(P), n, replace=False); i.sort(); P, K, C = P[i], K[i], C[i]
        self.P, self.part, self.col = P.astype(np.float64), K.astype(np.uint8), C.astype(np.uint8)
        return self


def _dedans(Q, poly):
    """Points de Q (M×2) dans le polygone (règle pair-impair)."""
    x, y = Q[:, 0], Q[:, 1]; dedans = np.zeros(len(Q), bool); n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        c = ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
        dedans ^= c
    return dedans


def courbe(points, k=24):
    """Ligne lisse (Catmull-Rom) passant par les points donnés : -> (M×3)."""
    P = np.asarray(points, float)
    if len(P) < 3: return np.linspace(P[0], P[-1], k)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, k, endpoint=False):
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return np.array(out)


def ovale(cx, cy, rx, ry, k=40, a0=0, a1=TAU):
    a = np.linspace(a0, a1, k, endpoint=(a1 - a0) < TAU - 1e-6)
    return np.stack([cx + rx * np.cos(a), cy + ry * np.sin(a)], 1)


# ============================== les animaux ==============================
def quadrupede(m, **o):
    """Un animal à quatre pattes, réglé par des paramètres (corps, cou, tête, museau, oreilles, pattes, queue, extras)."""
    p = dict(L=0.42, R=0.16, W=0.14, jambe=0.36, jr=0.045, jw=0.09, cou=0.18, cou_a=55, cou_r=0.07, tete=(0.09, 0.09, 0.12),
             museau=0.09, museau_r=0.045, museau_bas=0.02, oreilles='pointu', oreille=0.07, queue='fine', queue_l=0.35, queue_r=0.025,
             ventre=True, yeux=True, pattes_av=0.0)
    p.update(o)
    L, R, W, J = p['L'], p['R'], p['W'], p['jambe']
    h = J + R * 0.55
    coul_v = (lambda q: 1 if q[1] < -0.45 else 0) if p['ventre'] else None
    m.ellipsoide((0, h, 0), (W, R, L), col=0, coul=coul_v)
    # pattes : quatre tubes du haut de la cuisse au sol ; chacune tourne autour de son épaule / sa hanche
    for nom, sx, sz in (('patte_ag', 1, 1), ('patte_ad', -1, 1), ('patte_rg', 1, -1), ('patte_rd', -1, -1)):
        z0 = sz * L * 0.68 + (p['pattes_av'] if sz > 0 else 0); x0 = sx * p['jw']; y0 = h - R * 0.15
        m.partie(nom, (x0, y0, z0))
        jr = p['jr'] * (1.25 if sz < 0 else 1.0)
        chemin = courbe([(x0, y0, z0), (x0, J * 0.5, z0 - sz * 0.0 + (0.02 if sz < 0 else 0.0)), (x0, 0.015, z0 + 0.01)], 8)
        m.tube(chemin, np.linspace(jr * 1.5, jr * 0.75, len(chemin)), partie=nom, col=0, poids=1.3)
        if p.get('sabots'): m.ellipsoide((x0, 0.025, z0 + 0.012), (jr * 0.9, 0.025, jr * 1.1), partie=nom, col=2, poids=1.5)
    # cou et tête
    a = math.radians(p['cou_a']); base = np.array([0, h + R * 0.35, L * 0.8])
    bout = base + p['cou'] * np.array([0, math.sin(a), math.cos(a)])
    m.partie('tete', tuple(base))
    if p['cou'] > 0.02:
        m.tube(courbe([base, (base + bout) / 2 + (0, 0.01, 0.0), bout], 8), np.linspace(p['cou_r'] * 1.25, p['cou_r'], 24), partie='tete', col=0)
    ht = p['tete']; tc = bout + np.array([0, ht[1] * 0.3, ht[2] * 0.25])
    m.ellipsoide(tc, ht, partie='tete', col=0)
    if p['museau'] > 0:
        mb = tc + np.array([0, -p['museau_bas'], ht[2] * 0.7]); me = mb + np.array([0, -p['museau_bas'] * 0.6, p['museau']])
        m.tube(courbe([mb, (mb + me) / 2, me], 8), np.linspace(p['museau_r'] * 1.35, p['museau_r'], 24), partie='tete', col=0, bouts=True)
        m.sphere(me + (0, 0.008, 0.004), p['museau_r'] * 0.45, partie='tete', col=2, poids=2.0)   # la truffe
    if p['yeux']:
        for sx in (1, -1): m.sphere(tc + np.array([sx * ht[0] * 0.75, ht[1] * 0.25, ht[2] * 0.55]), 0.014, partie='tete', col=2, poids=3.5)
    o = p['oreille']; ot = p['oreilles']
    for sx in (1, -1):
        e = tc + np.array([sx * ht[0] * 0.6, ht[1] * 0.75, -ht[2] * 0.15])
        if ot == 'pointu':
            m.tube(courbe([e, e + (sx * o * 0.25, o, -o * 0.1)], 6), np.linspace(o * 0.45, 0.004, 12), partie='tete', col=0, poids=1.6)
        elif ot == 'rond':
            m.plaque(ovale(0, 0, o * 0.55, o * 0.55), e + (sx * 0.01, o * 0.35, 0), (1, 0, 0), (0, 1, 0), partie='tete', col=0, poids=1.6)
        elif ot == 'long':
            m.tube(courbe([e, e + (sx * o * 0.2, o * 0.6, -o * 0.1), e + (sx * o * 0.35, o * 1.15, -o * 0.2)], 8), [ (o * 0.18, o * 0.08) ] * 17, partie='tete', col=0, poids=1.4)
        elif ot == 'tombant':
            m.tube(courbe([e, e + (sx * o * 0.5, -o * 0.1, 0), e + (sx * o * 0.6, -o * 0.8, 0.0)], 8), [(o * 0.12, o * 0.3)] * 17, partie='tete', col=1, poids=1.4)
        elif ot == 'grand':
            m.plaque(ovale(0, 0, o * 0.9, o * 1.1), e + (sx * o * 0.6, -o * 0.4, -o * 0.3), (sx * 0.9, 0, -0.45), (0, 1, 0), partie='tete', col=0, poids=1.0)
        elif ot == 'petit':
            m.sphere(e, o * 0.35, partie='tete', col=0, poids=1.5)
    # queue
    m.partie('queue', (0, h + R * 0.3, -L * 0.95)); q0 = np.array([0, h + R * 0.3, -L * 0.95]); ql = p['queue_l']; qt = p['queue']
    if qt == 'fine':        # chat : longue, qui remonte
        m.tube(courbe([q0, q0 + (0, ql * 0.1, -ql * 0.45), q0 + (0, ql * 0.6, -ql * 0.75), q0 + (0, ql * 0.95, -ql * 0.65)], 8), p['queue_r'], partie='queue', col=0, poids=1.4)
    elif qt == 'touffue':   # renard, écureuil
        c = courbe([q0, q0 + (0, -ql * 0.15, -ql * 0.45), q0 + (0, -ql * 0.2, -ql)], 10)
        m.tube(c, np.concatenate([np.linspace(0.03, ql * 0.22, len(c) // 2), np.linspace(ql * 0.22, 0.01, len(c) - len(c) // 2)]), partie='queue', col=0, coul=lambda s, f: 1 if s > 0.85 else 0)
    elif qt == 'cheval':
        c = courbe([q0, q0 + (0, -ql * 0.3, -ql * 0.3), q0 + (0, -ql * 0.9, -ql * 0.45)], 10)
        m.tube(c, np.linspace(0.035, 0.06, len(c)), partie='queue', col=1, poids=1.4)
    elif qt == 'courte':
        m.ellipsoide(q0 + (0, 0.01, -0.02), (0.035, 0.03, 0.04), partie='queue', col=1, poids=1.5)
    elif qt == 'pompon':
        m.sphere(q0 + (0, 0.02, -0.02), 0.055, partie='queue', col=1, poids=1.3)
    elif qt == 'corde':     # vache, éléphant, lion : fine avec un pompon
        c = courbe([q0, q0 + (0, -ql * 0.3, -ql * 0.15), q0 + (0, -ql * 0.85, -ql * 0.2)], 8)
        m.tube(c, p['queue_r'], partie='queue', col=0, poids=1.5); m.ellipsoide(c[-1] + (0, -0.02, 0), (0.025, 0.045, 0.025), partie='queue', col=1, poids=2)
    elif qt == 'tirebouchon':
        s = np.linspace(0, 1, 40); c = q0 + np.stack([0.03 * np.cos(s * 3 * TAU), 0.03 * np.sin(s * 3 * TAU) + s * 0.04, -s * 0.12], 1)
        m.tube(c, 0.012, partie='queue', col=0, poids=2.5)
    elif qt == 'reptile':
        c = courbe([q0 + (0, -0.03, 0.04), q0 + (0, -0.08, -ql * 0.5), q0 + (0, -h + 0.05, -ql)], 10)
        m.tube(c, np.linspace(p['queue_r'], 0.006, len(c)), partie='queue', col=0)
    return dict(h=h, tc=tc, ht=ht, base=base, bout=bout, L=L, R=R, W=W)


def a_chat(m):
    quadrupede(m, L=0.3, R=0.11, W=0.09, jambe=0.24, jr=0.028, jw=0.06, cou=0.07, cou_a=60, cou_r=0.06, tete=(0.08, 0.075, 0.075),
               museau=0.03, museau_r=0.035, oreilles='pointu', oreille=0.075, queue='fine', queue_l=0.42, queue_r=0.02)
def a_chien(m):
    quadrupede(m, L=0.32, R=0.13, W=0.1, jambe=0.3, jr=0.035, jw=0.07, cou=0.11, cou_a=55, cou_r=0.065, tete=(0.075, 0.08, 0.09),
               museau=0.1, museau_r=0.042, oreilles='tombant', oreille=0.11, queue='fine', queue_l=0.22, queue_r=0.022)
def a_cheval(m):
    d = quadrupede(m, L=0.42, R=0.16, W=0.13, jambe=0.5, jr=0.038, jw=0.08, cou=0.32, cou_a=58, cou_r=0.075, tete=(0.06, 0.07, 0.11),
                   museau=0.17, museau_r=0.05, museau_bas=0.05, oreilles='pointu', oreille=0.06, queue='cheval', queue_l=0.5, sabots=True)
    # la crinière, sur le dessus du cou
    c = courbe([d['base'] + (0, 0.1, -0.06), (d['base'] + d['bout']) / 2 + (0, 0.07, -0.05), d['bout'] + (0, 0.06, -0.06)], 8)
    m.tube(c, [(0.015, 0.05)] * len(c), partie='tete', col=1, poids=1.5)
def a_vache(m):
    d = quadrupede(m, L=0.42, R=0.19, W=0.16, jambe=0.34, jr=0.045, jw=0.1, cou=0.1, cou_a=25, cou_r=0.1, tete=(0.075, 0.085, 0.1),
                   museau=0.08, museau_r=0.06, museau_bas=0.06, oreilles='petit', oreille=0.08, queue='corde', queue_l=0.45, queue_r=0.014, sabots=True, ventre=False)
    for sx in (1, -1):     # les cornes
        e = d['tc'] + (sx * 0.06, 0.07, -0.02); m.tube(courbe([e, e + (sx * 0.06, 0.03, 0), e + (sx * 0.08, 0.08, 0.02)], 6), np.linspace(0.018, 0.006, 18), partie='tete', col=2, poids=2)
    # les taches
    g = np.random.default_rng(5); T = [(g.uniform(-0.15, 0.15), g.uniform(0.4, 0.68), g.uniform(-0.38, 0.38), g.uniform(0.07, 0.12)) for _ in range(9)]
    m.recolorer(lambda q: 1 if any((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 < r * r for x, y, z, r in T) and q[1] > 0.35 else None)
def a_cochon(m):
    d = quadrupede(m, L=0.33, R=0.17, W=0.15, jambe=0.16, jr=0.04, jw=0.08, cou=0.02, cou_a=10, cou_r=0.1, tete=(0.11, 0.11, 0.1),
                   museau=0.05, museau_r=0.055, museau_bas=0.0, oreilles='pointu', oreille=0.07, queue='tirebouchon', ventre=False)
    m.plaque(ovale(0, 0, 0.045, 0.04), d['tc'] + (0, 0, 0.21), (1, 0, 0), (0, 1, 0), partie='tete', col=2, poids=2.5)   # le groin
def a_mouton(m):
    d = quadrupede(m, L=0.3, R=0.17, W=0.16, jambe=0.24, jr=0.025, jw=0.07, cou=0.05, cou_a=45, cou_r=0.06, tete=(0.06, 0.07, 0.09),
                   museau=0.05, museau_r=0.04, oreilles='tombant', oreille=0.06, queue='courte', ventre=False)
    g = m.rng
    for _ in range(55):    # la laine : des boules sur le dos
        a, b = g.uniform(0, TAU), g.uniform(-0.9, 0.9)
        c = np.array([0.16 * math.cos(a) * math.sqrt(1 - b * b), d['h'] + 0.17 * math.sin(a) * math.sqrt(1 - b * b), 0.3 * b])
        if c[1] > d['h'] - 0.08: m.sphere(c, 0.05, col=1, poids=0.6)
    m.recolorer_parties(['tete', 'patte_ag', 'patte_ad', 'patte_rg', 'patte_rd'], 2)
def a_lapin(m):
    quadrupede(m, L=0.2, R=0.13, W=0.11, jambe=0.08, jr=0.035, jw=0.07, cou=0.05, cou_a=70, cou_r=0.06, tete=(0.07, 0.07, 0.075),
               museau=0.02, museau_r=0.035, oreilles='long', oreille=0.22, queue='pompon', pattes_av=0.02)
def a_renard(m):
    quadrupede(m, L=0.3, R=0.1, W=0.08, jambe=0.24, jr=0.024, jw=0.055, cou=0.08, cou_a=45, cou_r=0.05, tete=(0.07, 0.065, 0.07),
               museau=0.12, museau_r=0.03, museau_bas=0.01, oreilles='pointu', oreille=0.1, queue='touffue', queue_l=0.45)
def a_loup(m):
    quadrupede(m, L=0.36, R=0.13, W=0.1, jambe=0.33, jr=0.03, jw=0.065, cou=0.12, cou_a=40, cou_r=0.07, tete=(0.075, 0.075, 0.08),
               museau=0.13, museau_r=0.038, museau_bas=0.02, oreilles='pointu', oreille=0.09, queue='touffue', queue_l=0.4)
def a_ours(m):
    quadrupede(m, L=0.38, R=0.2, W=0.17, jambe=0.26, jr=0.06, jw=0.1, cou=0.06, cou_a=20, cou_r=0.11, tete=(0.11, 0.1, 0.1),
               museau=0.08, museau_r=0.05, museau_bas=0.03, oreilles='rond', oreille=0.08, queue='courte', ventre=False)
def a_elephant(m):
    d = quadrupede(m, L=0.42, R=0.24, W=0.2, jambe=0.36, jr=0.075, jw=0.12, cou=0.02, cou_a=30, cou_r=0.15, tete=(0.15, 0.16, 0.13),
                   museau=0.0, oreilles='grand', oreille=0.2, queue='corde', queue_l=0.4, queue_r=0.015, ventre=False, yeux=True)
    t0 = d['tc'] + (0, -0.02, 0.12)
    m.tube(courbe([t0, t0 + (0, -0.15, 0.1), t0 + (0, -0.38, 0.12), t0 + (0, -0.46, 0.24)], 10), np.linspace(0.06, 0.025, 31), partie='tete', col=1, poids=1.4)
    for sx in (1, -1):   # les défenses
        e = d['tc'] + (sx * 0.07, -0.1, 0.1); m.tube(courbe([e, e + (sx * 0.01, -0.1, 0.08), e + (sx * 0.03, -0.08, 0.18)], 6), np.linspace(0.022, 0.006, 18), partie='tete', col=2, poids=2)
def a_girafe(m):
    d = quadrupede(m, L=0.3, R=0.14, W=0.11, jambe=0.6, jr=0.03, jw=0.07, cou=0.7, cou_a=68, cou_r=0.05, tete=(0.05, 0.055, 0.09),
                   museau=0.09, museau_r=0.035, museau_bas=0.03, oreilles='pointu', oreille=0.05, queue='corde', queue_l=0.4, queue_r=0.01, ventre=False, sabots=True)
    for sx in (1, -1): e = d['tc'] + (sx * 0.025, 0.05, -0.04); m.tube([e, e + (0, 0.07, -0.01)], 0.012, partie='tete', col=2, poids=2); m.sphere(e + (0, 0.075, -0.01), 0.018, partie='tete', col=2, poids=2)
    g = np.random.default_rng(3); T = [g.normal(size=3) for _ in range(1)]
    m.recolorer(lambda q: 1 if (math.sin(q[0] * 40) + math.sin(q[1] * 33 + 1) + math.sin(q[2] * 37 + 2)) > 0.9 and q[1] > 0.55 else None)
def a_zebre(m):
    quadrupede(m, L=0.38, R=0.15, W=0.12, jambe=0.42, jr=0.034, jw=0.075, cou=0.25, cou_a=50, cou_r=0.07, tete=(0.055, 0.065, 0.1),
               museau=0.14, museau_r=0.045, museau_bas=0.04, oreilles='pointu', oreille=0.07, queue='corde', queue_l=0.4, queue_r=0.012, sabots=True, ventre=False)
    m.recolorer(lambda q: 1 if math.sin(q[2] * 55 + q[1] * 20) > 0.25 and q[1] > 0.2 else None)
def a_lion(m):
    d = quadrupede(m, L=0.36, R=0.14, W=0.11, jambe=0.32, jr=0.04, jw=0.075, cou=0.09, cou_a=40, cou_r=0.08, tete=(0.08, 0.08, 0.08),
                   museau=0.07, museau_r=0.045, museau_bas=0.02, oreilles='petit', oreille=0.06, queue='corde', queue_l=0.45, queue_r=0.014)
    m.ellipsoide(d['tc'] + (0, -0.01, -0.03), (0.17, 0.18, 0.11), partie='tete', col=1, poids=0.9, garder=lambda q: q[2] < 0.45)   # la crinière
def a_rhinoceros(m):
    d = quadrupede(m, L=0.42, R=0.2, W=0.17, jambe=0.24, jr=0.06, jw=0.1, cou=0.04, cou_a=5, cou_r=0.13, tete=(0.09, 0.1, 0.17),
                   museau=0.06, museau_r=0.06, museau_bas=0.05, oreilles='pointu', oreille=0.06, queue='corde', queue_l=0.25, queue_r=0.012, ventre=False)
    n = d['tc'] + (0, 0.02, 0.24); m.tube(courbe([n, n + (0, 0.14, 0.03), n + (0, 0.24, -0.04)], 6), np.linspace(0.05, 0.004, 18), partie='tete', col=2, poids=2.5)
    n2 = d['tc'] + (0, 0.07, 0.12); m.tube([n2, n2 + (0, 0.07, -0.01)], np.array([0.025, 0.004]), partie='tete', col=2, poids=2.5)
def a_hippopotame(m):
    quadrupede(m, L=0.42, R=0.21, W=0.2, jambe=0.14, jr=0.06, jw=0.12, cou=0.03, cou_a=10, cou_r=0.15, tete=(0.13, 0.11, 0.15),
               museau=0.1, museau_r=0.1, museau_bas=0.03, oreilles='petit', oreille=0.05, queue='courte', ventre=False)
def a_chameau(m):
    d = quadrupede(m, L=0.36, R=0.14, W=0.11, jambe=0.5, jr=0.032, jw=0.07, cou=0.35, cou_a=25, cou_r=0.055, tete=(0.055, 0.06, 0.1),
                   museau=0.08, museau_r=0.04, museau_bas=0.02, oreilles='petit', oreille=0.035, queue='corde', queue_l=0.3, queue_r=0.012, ventre=False)
    m.ellipsoide((0, d['h'] + 0.12, -0.02), (0.09, 0.14, 0.15), col=1, garder=lambda q: q[1] > -0.2)   # la bosse
    # le cou en col de cygne : remonte vers la tête
    m.partie('tete');
def a_cerf(m):
    d = quadrupede(m, L=0.36, R=0.13, W=0.1, jambe=0.45, jr=0.026, jw=0.065, cou=0.25, cou_a=60, cou_r=0.055, tete=(0.055, 0.06, 0.09),
                   museau=0.08, museau_r=0.033, museau_bas=0.03, oreilles='pointu', oreille=0.07, queue='courte', sabots=True)
    for sx in (1, -1):    # les bois
        e = d['tc'] + (sx * 0.03, 0.05, -0.02); tige = courbe([e, e + (sx * 0.08, 0.12, -0.04), e + (sx * 0.14, 0.27, 0.0), e + (sx * 0.12, 0.38, 0.06)], 8)
        m.tube(tige, np.linspace(0.016, 0.006, len(tige)), partie='tete', col=2, poids=2.2)
        for k, l in ((8, 0.1), (14, 0.11), (19, 0.08)):
            b = tige[k]; m.tube([b, b + (sx * 0.02, l, 0.05)], np.array([0.011, 0.004]), partie='tete', col=2, poids=2.2)
def a_souris(m):
    d = quadrupede(m, L=0.18, R=0.085, W=0.075, jambe=0.06, jr=0.017, jw=0.05, cou=0.01, cou_a=20, cou_r=0.06, tete=(0.055, 0.05, 0.06),
                   museau=0.06, museau_r=0.022, museau_bas=0.0, oreilles='rond', oreille=0.08, queue='reptile', queue_l=0.5, queue_r=0.01)
def a_ecureuil(m):
    d = quadrupede(m, L=0.18, R=0.09, W=0.07, jambe=0.08, jr=0.02, jw=0.05, cou=0.05, cou_a=60, cou_r=0.05, tete=(0.06, 0.06, 0.06),
                   museau=0.03, museau_r=0.028, oreilles='pointu', oreille=0.05, queue='fine', queue_l=0.01, queue_r=0.01)
    q0 = np.array([0, d['h'] + 0.02, -0.17])   # la grande queue en panache, relevée sur le dos
    c = courbe([q0, q0 + (0, 0.12, -0.1), q0 + (0, 0.32, -0.06), q0 + (0, 0.4, 0.06)], 10)
    m.tube(c, np.concatenate([np.linspace(0.04, 0.09, 15), np.linspace(0.09, 0.03, len(c) - 15)]), partie='queue', col=1)
def a_herisson(m):
    d = quadrupede(m, L=0.2, R=0.11, W=0.12, jambe=0.04, jr=0.02, jw=0.06, cou=0.0, cou_a=0, cou_r=0.05, tete=(0.05, 0.045, 0.06),
                   museau=0.06, museau_r=0.022, museau_bas=0.0, oreilles='petit', oreille=0.03, queue='courte', ventre=False)
    g = m.rng                               # les piquants
    for _ in range(260):
        u = _norm(g.normal(size=3)) * np.array([1, 1, 1])
        if u[1] < -0.1 or u[2] > 0.7: continue
        b = np.array([0, d['h'], -0.02]) + u * np.array([0.12, 0.11, 0.2]); m.segment(b, b + u * 0.09, col=1, pas=0.008)
def a_tortue(m):
    d = quadrupede(m, L=0.3, R=0.09, W=0.22, jambe=0.08, jr=0.04, jw=0.17, cou=0.12, cou_a=12, cou_r=0.04, tete=(0.05, 0.045, 0.06),
                   museau=0.0, oreilles='aucune', queue='reptile', queue_l=0.12, queue_r=0.025, ventre=False)
    m.blocs = [b for b in m.blocs if b[1] != 0]       # on remplace le corps par une carapace
    m.ellipsoide((0, 0.11, 0), (0.27, 0.17, 0.34), col=0, garder=lambda q: q[1] > -0.05,
                 coul=lambda q: 1 if (math.sin(q[0] * 9) * math.sin(q[2] * 9) > 0.55) else 0)
    m.ellipsoide((0, 0.1, 0), (0.29, 0.03, 0.36), col=1, poids=0.6)
def a_crocodile(m):
    d = quadrupede(m, L=0.42, R=0.07, W=0.11, jambe=0.08, jr=0.03, jw=0.13, cou=0.04, cou_a=0, cou_r=0.06, tete=(0.07, 0.04, 0.08),
                   museau=0.26, museau_r=0.035, museau_bas=0.0, oreilles='aucune', queue='reptile', queue_l=0.6, queue_r=0.06, ventre=False)
    g = m.rng
    for z in np.linspace(-0.4, 0.35, 16): m.segment((0.05, d['h'] + 0.07, z), (0.05, d['h'] + 0.095, z), col=1, pas=0.004); m.segment((-0.05, d['h'] + 0.07, z), (-0.05, d['h'] + 0.095, z), col=1, pas=0.004)
def a_diplodocus(m):
    d = quadrupede(m, L=0.3, R=0.15, W=0.12, jambe=0.3, jr=0.045, jw=0.08, cou=0.62, cou_a=40, cou_r=0.045, tete=(0.035, 0.035, 0.06),
                   museau=0.03, museau_r=0.025, oreilles='aucune', queue='reptile', queue_l=0.75, queue_r=0.07, ventre=True)
def a_grenouille(m):
    """Une grenouille assise : corps trapu penché, large tête plate, gros yeux sur le dessus, cuisses repliées en Z."""
    m.ellipsoide((0, 0.15, -0.02), (0.15, 0.1, 0.17), col=0, rot=rot_axe((1, 0, 0), -0.3), coul=lambda q: 1 if q[1] < -0.35 else 0)
    m.ellipsoide((0, 0.2, 0.15), (0.13, 0.065, 0.1), col=0, coul=lambda q: 1 if q[1] < -0.3 else 0)
    for sx in (1, -1):
        m.sphere((sx * 0.075, 0.27, 0.17), 0.045, col=2, poids=2.0)        # les gros yeux
        nom = 'patte_r' + ('g' if sx > 0 else 'd'); m.partie(nom, (sx * 0.12, 0.12, -0.12))
        c = courbe([(sx * 0.12, 0.12, -0.12), (sx * 0.22, 0.1, 0.06), (sx * 0.21, 0.04, -0.16), (sx * 0.2, 0.015, 0.02)], 8)
        m.tube(c, np.linspace(0.055, 0.02, len(c)), partie=nom, col=0, poids=1.2)
        m.plaque([(-0.05, 0.0), (0.05, 0.0), (0.0, 0.09)], (sx * 0.2, 0.012, 0.02), (1, 0, 0), (0, 0, 1), partie=nom, col=2, poids=2)
        nom = 'patte_a' + ('g' if sx > 0 else 'd'); m.partie(nom, (sx * 0.08, 0.13, 0.12))
        m.tube(courbe([(sx * 0.08, 0.13, 0.12), (sx * 0.11, 0.06, 0.2), (sx * 0.12, 0.01, 0.22)], 6), 0.02, partie=nom, col=0, poids=1.3)


def bipede(m, **o):
    """Un animal debout sur deux pattes (dinosaure, kangourou, flamant…)."""
    p = dict(corps=(0.15, 0.17, 0.3), c_h=0.6, incl=-15, cou=(0.0, 0.0), cou_r=0.06, tete=(0.08, 0.08, 0.13), museau=0.0, museau_r=0.04,
             jambe=0.45, jr=0.05, jw=0.09, queue_l=0.6, queue_r=0.09, bras=0.12, bec=None, couleur_jambes=0)
    p.update(o); ch = p['c_h']
    m.ellipsoide((0, ch, 0), p['corps'], col=0, rot=rot_axe((1, 0, 0), math.radians(p['incl'])), coul=lambda q: 1 if q[1] < -0.4 else 0)
    for nom, sx in (('patte_g', 1), ('patte_d', -1)):
        x0 = sx * p['jw']; m.partie(nom, (x0, ch - 0.05, 0))
        c = courbe([(x0, ch - 0.05, 0.0), (x0, ch * 0.5, 0.08), (x0, ch * 0.2, -0.06), (x0, 0.015, 0.0)], 6)
        m.tube(c, np.linspace(p['jr'] * 1.6, p['jr'] * 0.6, len(c)), partie=nom, col=p['couleur_jambes'], poids=1.3)
        m.ellipsoide((x0, 0.015, 0.05), (p['jr'] * 0.9, 0.015, p['jr'] * 2.0), partie=nom, col=p['couleur_jambes'], poids=1.5)
    base = np.array([0, ch + p['corps'][1] * 0.5, p['corps'][2] * 0.75]); m.partie('tete', tuple(base))
    bout = base + np.array([0, p['cou'][1], p['cou'][0]])
    if np.linalg.norm(bout - base) > 0.02:
        mid = (base + bout) / 2 + np.array([0, 0, -0.06 if p['cou'][1] > 0.3 else 0])
        m.tube(courbe([base, mid, bout], 8), np.linspace(p['cou_r'] * 1.3, p['cou_r'], 24), partie='tete', col=0)
    ht = p['tete']; m.ellipsoide(bout + (0, ht[1] * 0.3, ht[2] * 0.3), ht, partie='tete', col=0)
    tc = bout + np.array([0, ht[1] * 0.3, ht[2] * 0.3])
    for sx in (1, -1): m.sphere(tc + (sx * ht[0] * 0.7, ht[1] * 0.3, ht[2] * 0.4), 0.013, partie='tete', col=2, poids=3)
    if p['bec']:
        bl, bd = p['bec']; b0 = tc + (0, 0, ht[2] * 0.8)
        m.tube(courbe([b0, b0 + (0, bd * 0.4, bl * 0.5), b0 + (0, bd, bl)], 6), np.linspace(p['museau_r'], 0.004, 18), partie='tete', col=2, poids=2)
    if p['queue_l'] > 0:
        m.partie('queue', (0, ch, -p['corps'][2] * 0.8)); q0 = np.array([0, ch, -p['corps'][2] * 0.8]); ql = p['queue_l']
        c = courbe([q0, q0 + (0, -0.05, -ql * 0.5), q0 + (0, -0.1 - (0.3 if p.get('queue_sol') else 0), -ql)], 8)
        m.tube(c, np.linspace(p['queue_r'], 0.01, len(c)), partie='queue', col=0)
    if p['bras'] > 0:
        for sx in (1, -1):
            a = np.array([sx * p['corps'][0] * 0.8, ch + 0.02, p['corps'][2] * 0.55])
            m.tube(courbe([a, a + (sx * 0.02, -p['bras'] * 0.6, 0.05), a + (sx * 0.02, -p['bras'] * 0.8, 0.12)], 6), 0.018, col=0, poids=1.5)
    return dict(tc=tc, ch=ch)

def a_dinosaure(m):     # un tyrannosaure
    d = bipede(m, corps=(0.14, 0.16, 0.3), c_h=0.55, incl=-12, cou=(0.12, 0.12), cou_r=0.08, tete=(0.08, 0.09, 0.16), jambe=0.5, jr=0.05, jw=0.09,
               queue_l=0.65, queue_r=0.1, bras=0.1)
    m.ellipsoide(d['tc'] + (0, -0.06, 0.07), (0.07, 0.035, 0.13), partie='tete', col=0)       # la mâchoire
def a_kangourou(m):
    d = bipede(m, corps=(0.12, 0.2, 0.14), c_h=0.42, incl=-40, cou=(0.05, 0.18), cou_r=0.05, tete=(0.055, 0.06, 0.09), jambe=0.35, jr=0.045, jw=0.08,
               queue_l=0.55, queue_r=0.06, bras=0.12, queue_sol=True)
    for sx in (1, -1): e = d['tc'] + (sx * 0.03, 0.05, -0.03); m.tube(courbe([e, e + (sx * 0.015, 0.1, -0.02)], 6), [(0.025, 0.01)] * 12, partie='tete', col=0, poids=1.6)
def a_flamant(m):
    d = bipede(m, corps=(0.09, 0.09, 0.17), c_h=0.62, incl=-5, cou=(0.06, 0.32), cou_r=0.022, tete=(0.035, 0.035, 0.045), jambe=0.6, jr=0.013, jw=0.03,
               queue_l=0.0, bras=0.0, bec=(0.09, -0.06), museau_r=0.02, couleur_jambes=1)
def a_pingouin(m):
    corps = m.ellipsoide((0, 0.47, 0), (0.27, 0.40, 0.24), col=0, coul=lambda q: 1 if (q[2] > 0.25 and q[1] < 0.75) else 0)
    m.ellipsoide((0, 0.95, 0.02), (0.17, 0.16, 0.17), partie='tete', col=0, coul=lambda q: 1 if (q[2] > 0.35 and q[1] < 0.1) else 0)
    m.partie('tete', (0, 0.85, 0))
    m.tube([(0, 0.93, 0.17), (0, 0.91, 0.32)], np.array([0.045, 0.005]), partie='tete', col=2, poids=2.5)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.25, 0.72, 0)); m.ellipsoide((sx * 0.28, 0.52, 0), (0.03, 0.22, 0.09), partie=nom, col=0, rot=rot_axe((0, 0, 1), sx * 0.25))
    for nom, sx in (('patte_g', 1), ('patte_d', -1)):
        m.partie(nom, (sx * 0.11, 0.1, 0.04)); m.ellipsoide((sx * 0.11, 0.02, 0.06), (0.085, 0.022, 0.12), partie=nom, col=2, poids=1.5)


def oiseau(m, envergure=0.9, corps=(0.07, 0.07, 0.2), queue=0.15, bec=0.06, tete=0.06, aile_l=0.16, forme='pointue', bec_crochu=False):
    """Un oiseau en vol : corps, tête, bec, queue en éventail, deux grandes ailes (plaques) qui battent."""
    m.ellipsoide((0, 0.5, 0), corps, col=0, coul=lambda q: 1 if q[1] < -0.3 else 0)
    tc = np.array([0, 0.53, corps[2] + tete * 0.6]); m.sphere(tc, tete, col=0)
    for sx in (1, -1): m.sphere(tc + (sx * tete * 0.7, tete * 0.3, tete * 0.4), 0.012, col=2, poids=3)
    b0 = tc + (0, 0, tete * 0.85)
    if bec_crochu: m.tube(courbe([b0, b0 + (0, 0.0, bec * 0.6), b0 + (0, -bec * 0.5, bec)], 6), np.linspace(0.025, 0.004, 18), col=2, poids=2.5)
    else: m.tube([b0, b0 + (0, -0.01, bec)], np.array([0.022, 0.003]), col=2, poids=2.5)
    q = np.array([[0, 0], [-queue * 0.5, -queue], [queue * 0.5, -queue]]) if forme != 'fourche' else np.array([[0, 0], [-queue * 0.55, -queue * 1.2], [0, -queue * 0.6], [queue * 0.55, -queue * 1.2]])
    m.plaque(q, (0, 0.5, -corps[2] * 0.8), (1, 0, 0), (0, 0, 1), col=0, poids=1.4)
    e = envergure / 2
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * corps[0] * 0.8, 0.52, 0.02))
        if forme == 'large':   # aigle : ailes larges, bouts « en doigts »
            poly = [(0, 0.1), (e * 0.5, 0.12), (e * 0.85, 0.08), (e, 0.02), (e * 0.95, -0.04), (e * 0.9, -0.02), (e * 0.86, -0.07), (e * 0.8, -0.04), (e * 0.5, -0.1), (0, -0.08)]
        else:
            poly = [(0, 0.07), (e * 0.45, 0.1), (e, 0.0), (e * 0.55, -0.05), (0, -0.07)]
        poly = [(sx * x, z * aile_l / 0.1) for x, z in poly]
        m.plaque(poly, (sx * corps[0] * 0.8, 0.52, 0.02), (1, 0, 0), (0, 0, 1), partie=nom, col=0, poids=1.1, coul=lambda q: 1 if abs(q[0]) > e * 0.75 else 0)

def a_oiseau(m): oiseau(m, envergure=0.9, forme='fourche', queue=0.16)
def a_aigle(m): oiseau(m, envergure=1.25, corps=(0.08, 0.08, 0.22), queue=0.14, bec=0.07, tete=0.065, aile_l=0.17, forme='large', bec_crochu=True)
def a_hibou(m):
    m.ellipsoide((0, 0.35, 0), (0.17, 0.25, 0.15), col=0, coul=lambda q: 1 if (q[2] > 0.3 and q[1] < 0.6) else 0)
    m.partie('tete', (0, 0.55, 0)); tc = np.array([0, 0.66, 0.01])
    m.ellipsoide(tc, (0.15, 0.12, 0.12), partie='tete', col=0)
    for sx in (1, -1):
        m.plaque(ovale(0, 0, 0.055, 0.055), tc + (sx * 0.06, 0.01, 0.1), (1, 0, 0), (0, 1, 0), partie='tete', col=1, poids=1.6)
        m.sphere(tc + (sx * 0.06, 0.01, 0.115), 0.022, partie='tete', col=2, poids=3)
        m.tube([tc + (sx * 0.09, 0.08, 0.0), tc + (sx * 0.12, 0.17, -0.02)], np.array([0.03, 0.004]), partie='tete', col=0, poids=2)
    m.tube([tc + (0, -0.01, 0.12), tc + (0, -0.05, 0.14)], np.array([0.018, 0.003]), partie='tete', col=2, poids=3)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.16, 0.48, 0)); m.ellipsoide((sx * 0.17, 0.33, -0.02), (0.04, 0.19, 0.1), partie=nom, col=0)
    for nom, sx in (('patte_g', 1), ('patte_d', -1)):
        m.partie(nom, (sx * 0.06, 0.1, 0.03))
        for a in (-0.4, 0, 0.4): m.tube([(sx * 0.06, 0.09, 0.03), (sx * 0.06 + 0.05 * math.sin(a), 0.01, 0.03 + 0.06 * math.cos(a))], 0.01, partie=nom, col=2, poids=2.5)
    m.plaque([(-0.06, 0), (0.06, 0), (0.04, -0.12), (-0.04, -0.12)], (0, 0.16, -0.14), (1, 0, 0), (0, 0.6, -0.8), col=0)
def a_canard(m):
    m.ellipsoide((0, 0.2, 0), (0.12, 0.1, 0.2), col=0, coul=lambda q: 1 if q[1] < -0.2 else 0)
    m.plaque([(-0.06, 0), (0.06, 0), (0, -0.1)], (0, 0.24, -0.17), (1, 0, 0), (0, 0.5, 0.87), col=0)
    m.partie('tete', (0, 0.26, 0.14)); m.tube(courbe([(0, 0.25, 0.14), (0, 0.33, 0.18), (0, 0.38, 0.19)], 6), 0.045, partie='tete', col=0)
    tc = np.array([0, 0.42, 0.2]); m.sphere(tc, 0.07, partie='tete', col=0)
    for sx in (1, -1): m.sphere(tc + (sx * 0.05, 0.02, 0.03), 0.012, partie='tete', col=2, poids=3)
    m.ellipsoide(tc + (0, -0.02, 0.1), (0.035, 0.014, 0.06), partie='tete', col=2, poids=2.2)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.1, 0.25, 0.02)); m.ellipsoide((sx * 0.11, 0.24, -0.03), (0.025, 0.06, 0.14), partie=nom, col=1)
    for nom, sx in (('patte_g', 1), ('patte_d', -1)):
        m.partie(nom, (sx * 0.05, 0.12, 0)); m.tube([(sx * 0.05, 0.12, 0), (sx * 0.05, 0.02, 0.0)], 0.012, partie=nom, col=2, poids=2)
        m.plaque([(-0.035, 0), (0.035, 0), (0.0, 0.07)], (sx * 0.05, 0.01, 0.0), (1, 0, 0), (0, 0, 1), partie=nom, col=2, poids=2)
def a_poule(m):
    m.ellipsoide((0, 0.3, 0), (0.12, 0.13, 0.17), col=0)
    m.plaque([(0, 0), (0.07, 0.2), (-0.04, 0.16), (-0.08, 0.02)], (0, 0.33, -0.12), (0, 0, -1), (0, 1, 0), col=0, epaisseur=0.04)
    m.partie('tete', (0, 0.38, 0.12)); tc = np.array([0, 0.5, 0.15]); m.sphere(tc, 0.065, partie='tete', col=0)
    m.tube([(0, 0.38, 0.12), tc], 0.05, partie='tete', col=0)
    m.plaque([(-0.04, 0), (-0.03, 0.05), (-0.01, 0.03), (0.01, 0.06), (0.03, 0.03), (0.05, 0.05), (0.05, 0)], tc + (0, 0.05, -0.01), (0, 0, 1), (0, 1, 0), partie='tete', col=2, poids=3)
    m.tube([tc + (0, 0, 0.06), tc + (0, -0.01, 0.11)], np.array([0.02, 0.003]), partie='tete', col=2, poids=3)
    m.plaque(ovale(0, 0, 0.018, 0.03), tc + (0, -0.06, 0.06), (0, 0, 1), (0, 1, 0), partie='tete', col=2, poids=3)
    for sx in (1, -1): m.sphere(tc + (sx * 0.05, 0.015, 0.03), 0.011, partie='tete', col=2, poids=3)
    for nom, sx in (('patte_g', 1), ('patte_d', -1)):
        m.partie(nom, (sx * 0.05, 0.19, 0)); m.tube([(sx * 0.05, 0.19, 0), (sx * 0.05, 0.01, 0.01)], 0.012, partie=nom, col=2, poids=2)
        for a in (-0.5, 0, 0.5): m.tube([(sx * 0.05, 0.01, 0.01), (sx * 0.05 + 0.05 * math.sin(a), 0.005, 0.01 + 0.05 * math.cos(a))], 0.008, partie=nom, col=2, poids=2)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.11, 0.34, 0.03)); m.ellipsoide((sx * 0.12, 0.3, -0.02), (0.025, 0.08, 0.12), partie=nom, col=1)
def a_chauvesouris(m):
    m.ellipsoide((0, 0.5, 0), (0.05, 0.05, 0.1), col=0); tc = np.array([0, 0.52, 0.12]); m.sphere(tc, 0.045, col=0)
    for sx in (1, -1):
        m.tube([tc + (sx * 0.02, 0.03, 0), tc + (sx * 0.04, 0.1, -0.01)], np.array([0.022, 0.004]), col=0, poids=2)
        m.sphere(tc + (sx * 0.025, 0.012, 0.035), 0.009, col=2, poids=3)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.04, 0.51, 0.02))
        poly = [(0, 0.06), (0.15, 0.1), (0.3, 0.07), (0.48, 0.1), (0.45, 0.0), (0.4, -0.08), (0.32, -0.03), (0.25, -0.1), (0.16, -0.04), (0.07, -0.1), (0, -0.08)]
        m.plaque([(sx * x, z) for x, z in poly], (sx * 0.04, 0.51, 0.02), (1, 0, 0), (0, 0, 1), partie=nom, col=0, poids=1.1)
        for x, z in ((0.3, 0.07), (0.48, 0.1), (0.4, -0.08), (0.25, -0.1)): m.segment((sx * 0.04, 0.511, 0.07), (sx * (0.04 + x), 0.511, 0.02 + z), partie=nom, col=1, pas=0.006)


def poisson(m, L=0.5, H=0.17, E=0.07, queue='fourche', dorsale=0.08, nageoires=True, queue_h=0.16, museau=0.0, rayures=False, horizontale=False, bouche=True):
    """Un poisson (ou un cétacé si horizontale=True : la queue est alors à plat et bat de haut en bas)."""
    s = np.linspace(0, 1, 30); z = (s - 0.5) * L
    prof = np.sin(np.pi * np.clip(s * 0.92 + 0.05, 0, 1)) ** 0.7
    # le corps : quatre tronçons (le bout de la queue suit la queue)
    c = np.stack([np.zeros_like(z), 0.5 + 0 * z, z], 1)
    coul = (lambda si, ph: 1 if math.sin(ph) < -0.35 else 0) if not rayures else (lambda si, ph: 1 if math.sin(si * 38) > 0.3 else 0)
    k = 9
    m.partie('queue', (0, 0.5, z[k]))
    m.tube(c[:k + 1], np.stack([E * prof[:k + 1] + 0.006, H * prof[:k + 1] + 0.006], 1), partie='queue', col=0, ref=(1, 0, 0), coul=coul)
    m.tube(c[k:], np.stack([E * prof[k:] + 0.006, H * prof[k:] + 0.006], 1), col=0, ref=(1, 0, 0), coul=coul, bouts=museau > 0)
    if museau > 0: m.tube([c[-1] - (0, 0, 0.02), c[-1] + (0, -0.01, museau)], np.array([0.035, 0.02]), col=0)
    tq = np.array([0, 0.5, -L * 0.5 + 0.005])
    if horizontale:
        poly = [(0, 0.02), (queue_h, -0.06), (queue_h * 0.9, -0.1), (0.0, -0.03), (-queue_h * 0.9, -0.1), (-queue_h, -0.06)]
        m.plaque(poly, tq, (1, 0, 0), (0, 0, 1), partie='queue', col=0, poids=1.3)
    elif queue == 'fourche':
        m.plaque([(0, 0.02), (-0.1, queue_h), (-0.06, 0.0), (-0.1, -queue_h), (0, -0.02)], tq, (0, 0, 1), (0, 1, 0), partie='queue', col=0, poids=1.3)
    elif queue == 'croissant':
        m.plaque([(0.02, 0.02), (-0.07, queue_h * 1.3), (-0.05, 0.02), (-0.06, -queue_h * 0.8), (0.02, -0.02)], tq, (0, 0, 1), (0, 1, 0), partie='queue', col=0, poids=1.3)
    else:
        m.plaque(ovale(-0.06, 0, 0.07, queue_h * 0.8), tq, (0, 0, 1), (0, 1, 0), partie='queue', col=0, poids=1.3)
    if dorsale > 0:
        m.plaque([(-0.08, 0), (0.06, 0), (-0.06 + 0.0, dorsale)] if not horizontale else [(-0.05, 0), (0.06, 0), (-0.06, dorsale)], (0, 0.5 + H * 0.92, -0.02), (0, 0, 1), (0, 1, 0), col=0, poids=1.5)
    if nageoires:
        for sx in (1, -1):
            m.plaque([(0, 0), (-0.03, -0.01), (-0.09, -0.06)], (sx * E * 0.9, 0.5 - H * 0.35, L * 0.18), (0, 0, 1), (sx * 0.6, 0.8, 0), col=0, poids=1.5)
    for sx in (1, -1): m.sphere((sx * E * 0.8, 0.5 + H * 0.25, L * 0.36), 0.015, col=2, poids=3)
    return L

def a_poisson(m):
    poisson(m, L=0.5, H=0.12, E=0.05, queue='fourche', dorsale=0.08, queue_h=0.13)
    m.recolorer(lambda q: 2 if abs(q[2] - 0.05) < 0.03 or abs(q[2] + 0.1) < 0.03 else None)
def a_requin(m):
    poisson(m, L=0.75, H=0.11, E=0.09, queue='croissant', dorsale=0.17, queue_h=0.17, museau=0.0)
    for sx in (1, -1): m.plaque([(0, 0), (-0.04, 0.0), (-0.16, -0.14)], (sx * 0.08, 0.45, 0.14), (0, 0, 1), (sx * 0.5, 0.86, 0), col=0, poids=1.6)
    for i in range(5): m.segment((0.085, 0.47, 0.22 - i * 0.025), (0.085, 0.53, 0.225 - i * 0.025), col=1, pas=0.004); m.segment((-0.085, 0.47, 0.22 - i * 0.025), (-0.085, 0.53, 0.225 - i * 0.025), col=1, pas=0.004)
def a_dauphin(m):
    poisson(m, L=0.75, H=0.12, E=0.1, dorsale=0.12, queue_h=0.17, museau=0.08, horizontale=True)
def a_baleine(m):
    poisson(m, L=0.95, H=0.2, E=0.19, dorsale=0.03, queue_h=0.26, museau=0.0, horizontale=True)
    m.recolorer(lambda q: 1 if q[1] < 0.42 and math.sin(q[0] * 90) > 0.4 and q[2] > 0 else None)
    m.plaque([(0, 0), (-0.04, 0), (-0.22, -0.2)], (0.17, 0.42, 0.2), (0, 0, 1), (0.4, 0.9, 0), col=0); m.plaque([(0, 0), (-0.04, 0), (-0.22, -0.2)], (-0.17, 0.42, 0.2), (0, 0, 1), (-0.4, 0.9, 0), col=0)
def a_hippocampe(m):
    c = courbe([(0, 0.15, -0.02), (0, 0.05, 0.05), (0, 0.1, 0.12), (0, 0.3, 0.12), (0, 0.55, 0.06), (0, 0.72, 0.02), (0, 0.8, 0.06)], 10)
    m.tube(c, np.concatenate([np.linspace(0.012, 0.07, 30), np.linspace(0.07, 0.05, len(c) - 30)]), col=0, coul=lambda s, f: 1 if math.sin(s * 70) > 0.6 else 0)
    m.tube(courbe([(0, 0.8, 0.06), (0, 0.79, 0.16), (0, 0.78, 0.26)], 6), np.linspace(0.045, 0.02, 18), col=0, bouts=True)
    m.plaque([(0, 0), (0.12, 0.02), (0.1, 0.1), (0.0, 0.12)], (0, 0.45, 0.0), (0, 0, -1), (0, 1, 0), col=1, poids=1.5)
    for sx in (1, -1): m.sphere((sx * 0.04, 0.82, 0.1), 0.012, col=2, poids=3)
    m.tube([(0, 0.84, 0.03), (0, 0.9, 0.0)], np.array([0.03, 0.01]), col=0)
def a_pieuvre(m):
    m.ellipsoide((0, 0.62, -0.06), (0.17, 0.2, 0.19), col=0, rot=rot_axe((1, 0, 0), 0.35))
    for sx in (1, -1): m.sphere((sx * 0.1, 0.5, 0.1), 0.028, col=2, poids=2.5)
    for i in range(8):
        a = TAU * (i + 0.5) / 8; d = np.array([math.cos(a), 0, math.sin(a)]); nom = f'bras_{i}'
        b = np.array([0, 0.43, 0.02]) + d * 0.08; m.partie(nom, tuple(b))
        c = courbe([b, b + d * 0.15 + (0, -0.25, 0), b + d * 0.3 + (0, -0.36, 0), b + d * 0.42 + (0, -0.3, 0) + np.cross(d, (0, 1, 0)) * 0.06], 8)
        m.tube(c, np.linspace(0.04, 0.008, len(c)), partie=nom, col=0, poids=1.2, coul=lambda s, f: 1 if (math.sin(f) < -0.6 and math.sin(s * 60) > 0) else 0)
def a_meduse(m):
    m.partie('cloche', (0, 0.7, 0))
    m.ellipsoide((0, 0.6, 0), (0.25, 0.22, 0.25), partie='cloche', col=0, garder=lambda q: q[1] > 0.0, coul=lambda q: 1 if math.sin(math.atan2(q[2], q[0]) * 8) > 0.6 else 0)
    m.ellipsoide((0, 0.6, 0), (0.25, 0.03, 0.25), partie='cloche', col=1, garder=lambda q: True, poids=0.5)
    for i in range(10):
        a = TAU * i / 10; d = np.array([math.cos(a), 0, math.sin(a)]); nom = f'bras_{i % 5}'
        b = np.array([0, 0.6, 0]) + d * 0.2; m.partie(nom, (0, 0.6, 0))
        c = courbe([b, b + (0, -0.2, 0) + d * 0.02, b + (0, -0.4, 0) - d * 0.03, b + (0, -0.58, 0) + d * 0.03], 8)
        m.tube(c, 0.006, partie=nom, col=2, poids=3)
    for i in range(4):
        a = TAU * (i + 0.5) / 4; d = np.array([math.cos(a), 0, math.sin(a)])
        c = courbe([(0, 0.58, 0), d * 0.05 + (0, 0.4, 0), d * 0.02 + (0, 0.25, 0)], 8); m.tube(c, np.linspace(0.035, 0.01, len(c)), partie='bras_0', col=1)
def a_tortuemer(m):
    m.ellipsoide((0, 0.5, 0), (0.24, 0.08, 0.3), col=0, coul=lambda q: 1 if (q[1] > 0 and math.sin(q[0] * 9) * math.sin(q[2] * 9) > 0.5) else 0)
    m.partie('tete', (0, 0.5, 0.28)); m.ellipsoide((0, 0.5, 0.36), (0.05, 0.045, 0.08), partie='tete', col=0)
    for sx in (1, -1): m.sphere((sx * 0.035, 0.52, 0.4), 0.011, partie='tete', col=2, poids=3)
    for nom, sx, sz, l in (('aile_g', 1, 0.15, 0.3), ('aile_d', -1, 0.15, 0.3), ('patte_rg', 1, -0.22, 0.12), ('patte_rd', -1, -0.22, 0.12)):
        m.partie(nom, (sx * 0.2, 0.5, sz))
        m.plaque([(0, 0.04), (l * 0.6, 0.03), (l, -0.06), (l * 0.4, -0.03), (0, -0.04)] if l > 0.2 else ovale(0.05, 0, 0.06, 0.035), (sx * 0.2, 0.5, sz), (sx, 0, 0), (0, 0, 1), partie=nom, col=0, poids=1.4)
def a_serpent(m):
    s = np.linspace(0, 1, 120); z = 0.55 - 1.1 * s; x = 0.09 * np.sin(s * TAU * 1.6)
    C = np.stack([x, 0.035 + 0 * s, z], 1); R = 0.032 * np.minimum(1, (1 - s) * 6) + 0.004
    K = 10
    for k in range(K):
        a, b = int(k * 119 / K), int((k + 1) * 119 / K) + 1; nom = f'seg_{k}'
        m.partie(nom, tuple(C[a]))
        m.tube(C[a:b], R[a:b], partie=nom, col=0, coul=lambda si, ph: 1 if math.sin(ph) < -0.4 else (2 if math.sin(si * 9 + ph) > 0.85 else 0))
    m.ellipsoide((0, 0.04, 0.6), (0.045, 0.028, 0.07), partie='seg_0', col=0)
    for sx in (1, -1): m.sphere((sx * 0.035, 0.055, 0.63), 0.008, partie='seg_0', col=2, poids=4)
def a_escargot(m):
    s = np.linspace(0, 1, 60); C = np.stack([0 * s, 0.03 + 0 * s, 0.32 - 0.6 * s], 1)
    m.tube(C, np.minimum(0.045, 0.01 + 0.2 * s * (1 - s) * 2), col=1, ref=(0, 1, 0), bouts=True)
    m.partie('tete', (0, 0.05, 0.25))
    for sx in (1, -1): m.tube(courbe([(sx * 0.02, 0.06, 0.28), (sx * 0.04, 0.16, 0.32)], 6), 0.008, partie='tete', col=1, poids=3); m.sphere((sx * 0.04, 0.165, 0.32), 0.015, partie='tete', col=2, poids=3)
    t = np.linspace(0, 3.2 * TAU, 400); r = 0.2 * np.exp(-0.17 * t)
    c = np.stack([0 * t, 0.24 + r * np.sin(t), -0.05 + r * np.cos(t)], 1)
    m.tube(c, r * 0.48 + 0.005, col=0, coul=lambda si, ph: 2 if math.sin(si * 60) > 0.75 else 0)
def a_papillon(m):
    m.tube([(0, 0.5, -0.12), (0, 0.5, 0.12)], np.array([0.014, 0.02]), col=1, bouts=True); m.sphere((0, 0.5, 0.14), 0.025, col=1)
    for sx in (1, -1): m.tube(courbe([(sx * 0.01, 0.51, 0.15), (sx * 0.05, 0.56, 0.25), (sx * 0.08, 0.57, 0.3)], 6), 0.004, col=1, poids=5); m.sphere((sx * 0.08, 0.57, 0.3), 0.012, col=2, poids=3)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.012, 0.5, 0))
        haut = [(0.0, 0.07), (0.12, 0.26), (0.32, 0.3), (0.4, 0.2), (0.3, 0.05), (0.0, 0.0)]
        bas = [(0.0, -0.0), (0.24, -0.02), (0.3, -0.14), (0.24, -0.27), (0.12, -0.27), (0.0, -0.1)]
        for poly in (haut, bas):
            m.plaque([(sx * x, z) for x, z in poly], (sx * 0.012, 0.5, 0.0), (1, 0, 0), (0, 0, 1), partie=nom, col=0, poids=1.0,
                     coul=lambda q: 2 if (abs(q[0]) - 0.22) ** 2 + (q[1] - 0.17) ** 2 < 0.004 or (abs(q[0]) - 0.17) ** 2 + (q[1] + 0.17) ** 2 < 0.003 else (1 if abs(q[0]) > 0.3 or q[1] < -0.22 else 0))
def a_abeille(m):
    m.ellipsoide((0, 0.5, -0.1), (0.09, 0.09, 0.15), col=0, coul=lambda q: 1 if math.sin(q[2] * 11 + 0.5) > 0.2 else 0)
    m.tube([(0, 0.5, -0.25), (0, 0.5, -0.31)], np.array([0.02, 0.002]), col=1, poids=3)
    m.sphere((0, 0.52, 0.08), 0.07, col=1); m.sphere((0, 0.52, 0.18), 0.055, col=1)
    for sx in (1, -1): m.sphere((sx * 0.04, 0.54, 0.21), 0.02, col=2, poids=3); m.tube(courbe([(sx * 0.015, 0.56, 0.22), (sx * 0.05, 0.66, 0.27), (sx * 0.07, 0.68, 0.32)], 6), 0.005, col=1, poids=4)
    for nom, sx in (('aile_g', 1), ('aile_d', -1)):
        m.partie(nom, (sx * 0.03, 0.58, 0.08))
        m.plaque([(sx * x, z) for x, z in ovale(0.15, -0.02, 0.15, 0.07)], (sx * 0.03, 0.58, 0.08), (1, 0, 0), (0, 0, 1), partie=nom, col=2, poids=0.8)
        m.plaque([(sx * x, z) for x, z in ovale(0.1, -0.1, 0.09, 0.045)], (sx * 0.03, 0.58, 0.08), (1, 0, 0), (0, 0, 1), partie=nom, col=2, poids=0.8)
    for sx in (1, -1):
        for z in (0.03, 0.08, 0.13): m.tube([(sx * 0.05, 0.47, z), (sx * 0.09, 0.42, z + 0.01), (sx * 0.1, 0.37, z)], 0.006, col=1, poids=2)
def a_coccinelle(m):
    m.ellipsoide((0, 0.12, 0), (0.2, 0.13, 0.24), col=0, garder=lambda q: q[1] > -0.2,
                 coul=lambda q: 2 if any((q[0] - x) ** 2 + (q[2] - z) ** 2 < 0.05 for x, z in ((0.45, 0.35), (-0.45, 0.35), (0.55, -0.2), (-0.55, -0.2), (0.25, -0.65), (-0.25, -0.65))) else (1 if abs(q[0]) < 0.06 else 0))
    m.ellipsoide((0, 0.09, 0.24), (0.1, 0.07, 0.07), col=1)
    for sx in (1, -1):
        m.sphere((sx * 0.05, 0.12, 0.29), 0.018, col=2, poids=3); m.tube(courbe([(sx * 0.03, 0.13, 0.29), (sx * 0.07, 0.2, 0.35)], 6), 0.005, col=1, poids=4)
        for nom, z in ((f'patte_{sx}_a', 0.12), (f'patte_{sx}_m', 0.0), (f'patte_{sx}_r', -0.12)):
            m.partie(nom, (sx * 0.15, 0.05, z)); m.tube(courbe([(sx * 0.15, 0.05, z), (sx * 0.24, 0.06, z + 0.02), (sx * 0.27, 0.0, z + 0.03)], 6), 0.008, partie=nom, col=1, poids=3)


# ============================== les objets ==============================
def o_voiture(m):
    m.boite((0, 0.2, 0), (0.2, 0.08, 0.48)); m.boite((0, 0.34, -0.06), (0.18, 0.07, 0.24), col=0)
    m.plaque([(-0.16, 0), (0.16, 0), (0.15, 0.12), (-0.15, 0.12)], (0, 0.28, 0.185), (1, 0, 0), (0, 0.6, -0.4), col=1, poids=1.5)    # pare-brise
    for sx in (1, -1):
        m.plaque([(-0.2, 0), (0.2, 0), (0.17, 0.1), (-0.15, 0.1)], (sx * 0.183, 0.29, -0.06), (0, 0, 1), (0, 1, 0), col=1, poids=1.5)  # vitres
        m.sphere((sx * 0.13, 0.22, 0.48), 0.035, col=2, poids=3)                                                                       # phares
    for nom, sx, sz in (('roue_ag', 1, 0.3), ('roue_ad', -1, 0.3), ('roue_rg', 1, -0.3), ('roue_rd', -1, -0.3)):
        m.partie(nom, (sx * 0.2, 0.11, sz))
        m.tore((sx * 0.2, 0.11, sz), 0.08, 0.03, partie=nom, rot=rot_axe((0, 0, 1), math.pi / 2), col=1, coul=lambda u, v: 2 if math.sin(u * 5) > 0.7 else 1)
        for k in range(5):
            a = TAU * k / 5; m.segment((sx * 0.22, 0.11, sz), (sx * 0.22, 0.11 + 0.065 * math.sin(a), sz + 0.065 * math.cos(a)), partie=nom, col=2, pas=0.004)
def o_theiere(m):
    m.revolution([(0.0, 0.02), (0.16, 0.03), (0.24, 0.12), (0.26, 0.22), (0.22, 0.33), (0.12, 0.38), (0.11, 0.4)], col=0)
    m.revolution([(0.11, 0.4), (0.1, 0.44), (0.03, 0.47), (0.0, 0.47)], col=1); m.sphere((0, 0.49, 0), 0.03, col=2, poids=2)
    m.tube(courbe([(0, 0.14, 0.22), (0, 0.22, 0.36), (0, 0.36, 0.44)], 8), np.linspace(0.06, 0.022, 24), col=0)
    m.tube(courbe([(0, 0.32, -0.2), (0, 0.36, -0.34), (0, 0.22, -0.38), (0, 0.12, -0.24)], 8), 0.025, col=0, poids=1.4)
def o_globe(m):
    m.partie('boule', (0, 0.55, 0)); ax = rot_axe((0, 0, 1), math.radians(23))
    def terre(q):
        a, b = math.atan2(q[2], q[0]), math.asin(max(-1, min(1, q[1])))
        v = math.sin(a * 2 + 1) * math.cos(b * 3) + 0.6 * math.sin(a * 3 + b * 4 + 2) + 0.4 * math.sin(a * 5 - b * 2)
        return 1 if v > 0.45 else 0
    m.ellipsoide((0, 0.55, 0), (0.3, 0.3, 0.3), partie='boule', rot=ax, coul=terre)
    m.tore((0, 0.55, 0), 0.34, 0.012, rot=ax @ rot_axe((1, 0, 0), math.pi / 2), col=2, arc=(-2.2, 2.2), poids=2)
    m.tube([(0, 0.0, 0), (0, 0.12, 0)], 0.025, col=2, poids=2); m.revolution([(0.0, 0.0), (0.16, 0.0), (0.16, 0.02), (0.05, 0.04)], col=2)
def o_guitare(m):
    corps = np.vstack([ovale(0, 0.18, 0.2, 0.17, 30, -math.pi / 2 - 0.9, math.pi / 2 + 0.9), ovale(0, 0.46, 0.15, 0.13, 30, math.pi / 2 - 0.7 + math.pi, math.pi / 2 + 0.7 + TAU)])
    poly = np.vstack([ovale(0, 0.18, 0.21, 0.18, 40, -math.pi / 2 - 1.2, -math.pi / 2 + 1.2 + 0.0)])
    # contour en huit : on échantillonne deux disques (le grand et le petit) et la taille entre les deux
    for cy, r in ((0.18, 0.2), (0.46, 0.15)):
        for zz in (-0.05, 0.05):
            m.plaque(ovale(0, cy, r, r * 0.95), (0, 0, zz), (1, 0, 0), (0, 1, 0), col=0, poids=0.7, coul=lambda q: 2 if (q[0] ** 2 + (q[1] - 0.36) ** 2) < 0.045 ** 2 else 0)
    for cy, r in ((0.18, 0.2), (0.46, 0.15)):
        for a in np.linspace(0, TAU, 80): m.segment((r * math.cos(a), cy + r * 0.95 * math.sin(a), -0.05), (r * math.cos(a), cy + r * 0.95 * math.sin(a), 0.05), col=1, pas=0.012)
    m.boite((0, 0.82, 0.05), (0.03, 0.24, 0.015), col=1); m.boite((0, 1.1, 0.04), (0.045, 0.06, 0.012), col=0)
    for k in range(6): m.segment((-0.025 + k * 0.01, 0.2, 0.068), (-0.025 + k * 0.01, 1.05, 0.068), col=2, pas=0.01)
def o_avion(m):
    s = np.linspace(0, 1, 40); z = 0.55 - 1.1 * s; C = np.stack([0 * s, 0.4 + 0.05 * s ** 4, z], 1)
    R = 0.075 * np.minimum(1, np.minimum(s * 6 + 0.25, (1 - s) * 2.5 + 0.15))
    m.tube(C, R, col=0, ref=(0, 1, 0), coul=lambda si, ph: 1 if (abs(math.sin(ph) - 0.5) < 0.12 and 0.1 < si < 0.7 and math.sin(si * 120) > 0) else 0)
    m.plaque([(0.06, 0.12), (0.6, -0.1), (0.6, -0.16), (0.06, -0.08), (-0.06, -0.08), (-0.6, -0.16), (-0.6, -0.1), (-0.06, 0.12)], (0, 0.37, 0.0), (1, 0, 0), (0, 0, 1), col=0, poids=1.2)
    m.plaque([(0.03, 0), (0.22, -0.08), (0.22, -0.12), (-0.22, -0.12), (-0.22, -0.08), (-0.03, 0)], (0, 0.45, -0.42), (1, 0, 0), (0, 0, 1), col=0, poids=1.4)
    m.plaque([(0.0, 0), (-0.12, 0.2), (-0.17, 0.2), (-0.12, 0.0)], (0, 0.45, -0.38), (0, 0, 1), (0, 1, 0), col=1, poids=1.4)
    for sx in (1, -1):
        m.tube([(sx * 0.22, 0.32, 0.12), (sx * 0.22, 0.32, -0.05)], 0.04, col=1, bouts=True)
        m.sphere((sx * 0.6, 0.37, -0.13), 0.015, col=2, poids=3)
def o_fusee(m):
    m.revolution([(0.0, 0.95), (0.05, 0.88), (0.1, 0.78), (0.13, 0.62), (0.14, 0.4), (0.13, 0.2), (0.1, 0.12)], col=0,
                 coul=lambda s, f: 1 if s < 0.18 else (2 if abs(s - 0.55) < 0.03 else 0))
    m.revolution([(0.1, 0.12), (0.07, 0.07), (0.09, 0.02)], col=1)
    m.plaque(ovale(0, 0, 0.045, 0.045), (0, 0.62, 0.135), (1, 0, 0), (0, 1, 0), col=2, poids=2.5)
    for k in range(3):
        a = TAU * k / 3 + math.pi / 2; d = np.array([math.cos(a), 0, math.sin(a)])
        m.plaque([(0.11, 0.35), (0.22, 0.12), (0.23, 0.0), (0.1, 0.12)], (0, 0, 0), d, (0, 1, 0), col=1, poids=1.5)
    m.partie('flamme', (0, 0.02, 0)); m.revolution([(0.07, 0.02), (0.06, -0.06), (0.0, -0.18)], partie='flamme', col=2, poids=1.5)
def o_chaise(m):
    m.boite((0, 0.45, 0), (0.2, 0.02, 0.2))
    for sx in (1, -1):
        for sz in (1, -1): m.tube([(sx * 0.17, 0.43, sz * 0.17), (sx * 0.18, 0.0, sz * 0.18)], 0.018, col=1, poids=1.6)
        m.tube([(sx * 0.17, 0.47, -0.17), (sx * 0.18, 0.95, -0.22)], 0.018, col=1, poids=1.6)
    for y in (0.62, 0.75, 0.88): m.boite((0, y, -0.195 - (y - 0.47) * 0.05), (0.18, 0.025, 0.01), col=0)
def o_tasse(m):
    m.revolution([(0.0, 0.0), (0.12, 0.0), (0.15, 0.04), (0.17, 0.3), (0.165, 0.3), (0.145, 0.04), (0.0, 0.035)], col=0)
    m.tore((0.17, 0.16, 0), 0.1, 0.026, rot=rot_axe((1, 0, 0), math.pi / 2), col=1, arc=(-1.7, 1.7), poids=2.2)
    m.revolution([(0.0, 0.25), (0.15, 0.25)], col=1, poids=0.6)
    m.revolution([(0.0, -0.01), (0.22, -0.01), (0.24, 0.01)], col=1, poids=0.5)
def o_ampoule(m):
    m.revolution([(0.0, 0.78), (0.12, 0.76), (0.21, 0.68), (0.24, 0.56), (0.2, 0.42), (0.12, 0.32), (0.1, 0.24)], col=0)
    m.revolution([(0.1, 0.24), (0.1, 0.06), (0.06, 0.02), (0.0, 0.0)], col=1, coul=lambda s, f: 2 if math.sin(s * 40) > 0.3 else 1)
    m.tube(courbe([(-0.03, 0.3, 0), (-0.04, 0.45, 0), (-0.01, 0.52, 0.0), (0.01, 0.48, 0), (0.03, 0.53, 0), (0.04, 0.45, 0), (0.03, 0.3, 0)], 6), 0.006, col=2, poids=4)
def o_montre(m):
    m.revolution([(0.0, 0.0), (0.2, 0.0), (0.22, 0.03), (0.2, 0.06), (0.0, 0.06)], axe=rot_axe((1, 0, 0), math.pi / 2), centre=(0, 0.5, 0), col=0)
    for k in range(12):
        a = TAU * k / 12; m.segment((0.15 * math.cos(a), 0.5 + 0.15 * math.sin(a), 0.035), (0.18 * math.cos(a), 0.5 + 0.18 * math.sin(a), 0.035), col=2, pas=0.004)
    m.partie('aiguilles', (0, 0.5, 0.04))
    m.segment((0, 0.5, 0.04), (0, 0.63, 0.04), partie='aiguilles', col=2, pas=0.003); m.segment((0, 0.5, 0.045), (0.1, 0.48, 0.045), partie='aiguilles', col=2, pas=0.003)
    m.tube([(0, 0.48, 0.0), (0, 0.27, -0.03)], [(0.1, 0.012)] * 2, col=1); m.tube([(0, 0.72, 0.0), (0, 0.93, -0.03)], [(0.1, 0.012)] * 2, col=1)
    m.tube([(0.22, 0.5, 0.0), (0.26, 0.5, 0.0)], 0.02, col=2, poids=2)
def o_velo(m):
    for nom, z in (('roue_av', 0.36), ('roue_ar', -0.36)):
        m.partie(nom, (0, 0.28, z)); m.tore((0, 0.28, z), 0.26, 0.012, partie=nom, rot=rot_axe((0, 0, 1), math.pi / 2), col=0, poids=2.5)
        for k in range(8): a = TAU * k / 8; m.segment((0, 0.28, z), (0, 0.28 + 0.25 * math.sin(a), z + 0.25 * math.cos(a)), partie=nom, col=1, pas=0.008)
    P = {'pedalier': (0, 0.26, -0.02), 'selle': (0, 0.62, -0.12), 'guidon': (0, 0.7, 0.28), 'ar': (0, 0.28, -0.36), 'av': (0, 0.28, 0.36)}
    for a, b in (('pedalier', 'selle'), ('pedalier', 'guidon'), ('selle', 'guidon'), ('pedalier', 'ar'), ('selle', 'ar'), ('guidon', 'av')):
        m.tube([P[a], P[b]], 0.016, col=2, poids=1.8)
    m.ellipsoide((0, 0.66, -0.12), (0.05, 0.02, 0.1), col=1, poids=2); m.tube([(-0.14, 0.72, 0.27), (0.14, 0.72, 0.27)], 0.014, col=1, poids=2)
def o_voilier(m):
    m.revolution([(0.0, 0.0), (0.1, 0.05), (0.16, 0.16), (0.0, 0.16)], axe=np.diag([1.0, 1.0, 2.8]), col=1)
    m.tube([(0, 0.16, 0.05), (0, 1.0, 0.05)], 0.012, col=2, poids=2)
    m.plaque([(0.08, 0.2), (0.08, 0.97), (-0.32, 0.22)], (0, 0, 0.0), (0, 0, 1), (0, 1, 0), col=0, poids=1.2)
    m.plaque([(0.11, 0.24), (0.11, 0.85), (0.4, 0.24)], (0, 0, 0.0), (0, 0, 1), (0, 1, 0), col=0, poids=1.2)
def o_parapluie(m):
    m.revolution([(0.0, 0.85), (0.2, 0.8), (0.36, 0.7), (0.45, 0.58)], col=0, coul=lambda s, f: 1 if math.sin(f * 4) > 0 else 0)
    m.tube([(0, 0.9, 0), (0, 0.15, 0)], 0.012, col=2, poids=2)
    m.tube(courbe([(0, 0.15, 0), (0, 0.06, 0), (0, 0.04, 0.06), (0, 0.08, 0.1)], 6), 0.02, col=2, poids=2)
def o_coeur(m):
    """Un cœur bombé : la courbe classique du cœur, gonflée en coussin (épais au milieu, fin au bord)."""
    t = np.linspace(0, TAU, 200, endpoint=False)
    poly = np.stack([16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)], 1) / 17 * 0.45
    g = m.rng; n = int(DENS * 0.9); Q = g.uniform(-0.46, 0.46, (n * 3, 2)); Q = Q[_dedans(Q, poly)][:n]
    c = np.array([0.0, -0.02]); d = Q - c; a = np.arctan2(d[:, 1], d[:, 0])
    # rayon du bord dans chaque direction (le plus proche point du contour dans cet angle)
    ap = np.arctan2(poly[:, 1] - c[1], poly[:, 0] - c[0]); rp = np.hypot(poly[:, 0] - c[0], poly[:, 1] - c[1])
    o = np.argsort(ap); rb = np.interp(a, ap[o], rp[o], period=TAU)
    rho = np.clip(np.hypot(d[:, 0], d[:, 1]) / rb, 0, 1); z = 0.15 * np.sqrt(1 - rho ** 2) * np.where(g.random(len(Q)) < 0.5, 1, -1)
    m._ajouter(np.stack([Q[:, 0], Q[:, 1] + 0.45, z], 1), 'corps', 0)
    m._ajouter(np.stack([poly[:, 0], poly[:, 1] + 0.45, 0 * poly[:, 0]], 1).repeat(6, 0) + g.normal(0, 0.004, (len(poly) * 6, 3)), 'corps', 1)
def o_diamant(m):
    haut, ceinture, bas = 0.72, 0.6, 0.0
    for k in range(8):
        a0, a1 = TAU * k / 8, TAU * (k + 1) / 8
        A, B = np.array([0.3 * math.cos(a0), ceinture, 0.3 * math.sin(a0)]), np.array([0.3 * math.cos(a1), ceinture, 0.3 * math.sin(a1)])
        C, D = np.array([0.18 * math.cos(a0), haut, 0.18 * math.sin(a0)]), np.array([0.18 * math.cos(a1), haut, 0.18 * math.sin(a1)])
        for a, b in ((A, B), (C, D), (A, C), (A, np.array([0, bas, 0]))): m.segment(a, b, col=0, pas=0.004)
        m.segment(C, np.array([0, haut, 0]), col=1, pas=0.005)
def o_sapin(m):
    for y0, r, h in ((0.15, 0.36, 0.38), (0.4, 0.28, 0.34), (0.62, 0.2, 0.3)):
        m.revolution([(0.0, y0), (r, y0), (0.0, y0 + h)], col=0, coul=lambda s, f: 2 if (math.sin(f * 7 + s * 20) > 0.97) else 0)
    m.tube([(0, 0.0, 0), (0, 0.16, 0)], 0.05, col=1, poids=1.6)
    m.sphere((0, 0.95, 0), 0.03, col=2, poids=3)
def o_cle(m):
    m.tore((0, 0.78, 0), 0.13, 0.03, rot=rot_axe((1, 0, 0), math.pi / 2), col=0, poids=1.4)
    m.tube([(0, 0.65, 0), (0, 0.05, 0)], 0.03, col=0, poids=1.4)
    for y, l in ((0.08, 0.13), (0.18, 0.1), (0.26, 0.13)): m.boite((0.05 + l / 2 - 0.03, y, 0), (l / 2, 0.025, 0.02), col=1)


# ============================== les formes et les lettres ==============================
def f_cone(m):
    m.revolution([(0.0, 0.0), (0.42, 0.0)], col=1, poids=0.8); m.revolution([(0.42, 0.0), (0.0, 0.9)], col=0)
def f_cube(m): m.boite((0, 0.4, 0), (0.4, 0.4, 0.4))
def f_sphere(m): m.sphere((0, 0.5, 0), 0.45)
def f_cylindre(m):
    m.revolution([(0.0, 0.0), (0.32, 0.0)], col=1, poids=0.8); m.revolution([(0.32, 0.0), (0.32, 0.8)], col=0); m.revolution([(0.32, 0.8), (0.0, 0.8)], col=1, poids=0.8)
def f_tore(m): m.tore((0, 0.4, 0), 0.36, 0.14, rot=rot_axe((1, 0, 0), 0.0))
def f_anneau(m): m.tore((0, 0.4, 0), 0.45, 0.035)
def f_pyramide(m):
    S = [np.array([0.0, 0.85, 0.0])] + [np.array([0.42 * math.cos(a), 0.0, 0.42 * math.sin(a)]) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]
    for i in range(4):
        A, B = S[1 + i], S[1 + (i + 1) % 4]; m.plaque([(0, 0), (1, 0), (0, 1)], A, B - A, S[0] - A, col=0 if i % 2 else 1)
def f_octaedre(m):
    V = [np.array(v, float) * 0.45 + (0, 0.45, 0) for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
    for a in (0, 1):
        for b in (2, 3):
            for c in (4, 5): m.plaque([(0, 0), (1, 0), (0, 1)], V[a], V[b] - V[a], V[c] - V[a], col=(a + b + c) % 2)
def f_helice(m):
    t = np.linspace(0, 1, 300)
    for k, col in ((0, 0), (1, 1)):
        a = t * 2.5 * TAU + k * math.pi; m.tube(np.stack([0.22 * np.cos(a), 0.05 + 0.85 * t, 0.22 * np.sin(a)], 1), 0.03, col=col)
    for i in range(18):
        a = (i + 0.5) / 18 * 2.5 * TAU; y = 0.05 + 0.85 * (i + 0.5) / 18
        m.segment((0.22 * math.cos(a), y, 0.22 * math.sin(a)), (-0.22 * math.cos(a), y, -0.22 * math.sin(a)), col=2, pas=0.006)
def f_ruban(m):    # le ruban de Möbius
    u = m.rng.random(int(DENS * 1.6)) * TAU; v = m.rng.uniform(-0.12, 0.12, len(u))
    P = np.stack([(0.38 + v * np.cos(u / 2)) * np.cos(u), 0.45 + v * np.sin(u / 2), (0.38 + v * np.cos(u / 2)) * np.sin(u)], 1)
    m._ajouter(P, 'corps', (np.sin(u * 3) > 0).astype(int))
def f_etoile(m):
    poly = [(0.45 * (1 if k % 2 == 0 else 0.45) * math.sin(TAU * k / 10), 0.45 * (1 if k % 2 == 0 else 0.45) * math.cos(TAU * k / 10)) for k in range(10)]
    for zz in (-0.06, 0.06): m.plaque(poly, (0, 0.45, zz), (1, 0, 0), (0, 1, 0), col=0)
    for k in range(10):
        a, b = poly[k], poly[(k + 1) % 10]
        for s in np.linspace(0, 1, 40): x, y = a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s; m.segment((x, 0.45 + y, -0.06), (x, 0.45 + y, 0.06), col=1, pas=0.012)
def f_spirale(m):
    t = np.linspace(0, 1, 500); a = t * 5 * TAU; r = 0.05 + 0.38 * t
    m.tube(np.stack([r * np.cos(a), 0.05 + 0.8 * t, r * np.sin(a)], 1), 0.028, col=0, coul=lambda s, f: 1 if math.sin(s * 40) > 0 else 0)
def f_cube_filaire(m):
    S = [np.array([x, y, z], float) * 0.4 for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    for i in range(8):
        for j in range(i + 1, 8):
            if np.sum(np.abs(S[i] - S[j]) > 1e-6) == 1: m.segment(S[i] + (0, 0.4, 0), S[j] + (0, 0.4, 0), col=0, pas=0.0035)


def lettres(m, texte):
    """Un mot en relief : les lettres sont dessinées par la police fournie avec Pillow, épaissies, puis mises en volume."""
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    f = ImageFont.load_default(size=200); b = f.getbbox(texte)
    W, H = b[2] - b[0] + 40, b[3] - b[1] + 40
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).text((20 - b[0], 20 - b[1]), texte, fill=255, font=f)
    im = im.filter(ImageFilter.MaxFilter(13)); A = np.array(im) > 128
    bord = A & ~np.array(Image.fromarray((A * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(bool)
    s = 0.9 / max(W, H * 1.0); ys, xs = np.nonzero(A); ye, xe = np.nonzero(bord); ep = 0.07
    g = m.rng; P = []
    n = int(len(xs) * s * s * DENS * 2)
    k = g.integers(0, len(xs), n); P.append(np.stack([(xs[k] + g.random(n) - W / 2) * s, (H - ys[k] - g.random(n)) * s, np.where(g.random(n) < 0.5, ep, -ep)], 1))
    n2 = int(len(xe) * s * 2 * ep * DENS * 1.2)
    k = g.integers(0, len(xe), n2); P.append(np.stack([(xe[k] + g.random(n2) - W / 2) * s, (H - ye[k] - g.random(n2)) * s, g.uniform(-ep, ep, n2)], 1))
    P = np.concatenate(P); m._ajouter(P, 'corps', (np.abs(P[:, 2]) < ep * 0.98).astype(int))


# ============================== le catalogue ==============================
# allure : la démarche sur l'anneau (famille « anneau ») ; None = ne va pas sur l'anneau.
# genre : animal, objet, forme, lettres ; silhouette : se lit bien en silhouette pleine.
FAIBLES = {'grenouille', 'voiture', 'montre', 'chauvesouris', 'mot_wow'}   # lisibles mais moyens : jamais tirés au hasard, seulement sur demande


def _s(nom, genre, f, allure=None, silhouette=True, bascule=False, n=3600, vue=None):
    if vue is None: vue = (55, 35) if allure == 'vol' else ((20, 14) if genre == 'lettres' else (55, 14))
    return {'nom': nom, 'genre': genre, 'f': f, 'allure': allure, 'silhouette': silhouette, 'bascule': bascule, 'n': n, 'vue': vue}

SUJETS = {
    # animaux (36)
    'chat': _s('Chat', 'animal', a_chat, 'quadrupede'), 'chien': _s('Chien', 'animal', a_chien, 'quadrupede'),
    'cheval': _s('Cheval', 'animal', a_cheval, 'quadrupede'), 'vache': _s('Vache', 'animal', a_vache, 'quadrupede'),
    'cochon': _s('Cochon', 'animal', a_cochon, 'quadrupede'), 'mouton': _s('Mouton', 'animal', a_mouton, 'quadrupede'),
    'lapin': _s('Lapin', 'animal', a_lapin, 'saut'), 'renard': _s('Renard', 'animal', a_renard, 'quadrupede'),
    'loup': _s('Loup', 'animal', a_loup, 'quadrupede'), 'ours': _s('Ours', 'animal', a_ours, 'quadrupede'),
    'elephant': _s('Éléphant', 'animal', a_elephant, 'quadrupede'), 'girafe': _s('Girafe', 'animal', a_girafe, 'quadrupede'),
    'zebre': _s('Zèbre', 'animal', a_zebre, 'quadrupede'), 'lion': _s('Lion', 'animal', a_lion, 'quadrupede'),
    'rhinoceros': _s('Rhinocéros', 'animal', a_rhinoceros, 'quadrupede'), 'hippopotame': _s('Hippopotame', 'animal', a_hippopotame, 'quadrupede'),
    'chameau': _s('Chameau', 'animal', a_chameau, 'quadrupede'), 'cerf': _s('Cerf', 'animal', a_cerf, 'quadrupede'),
    'souris': _s('Souris', 'animal', a_souris, 'quadrupede'), 'ecureuil': _s('Écureuil', 'animal', a_ecureuil, 'saut'),
    'herisson': _s('Hérisson', 'animal', a_herisson, 'quadrupede'), 'tortue': _s('Tortue', 'animal', a_tortue, 'quadrupede'),
    'crocodile': _s('Crocodile', 'animal', a_crocodile, 'quadrupede'), 'diplodocus': _s('Diplodocus', 'animal', a_diplodocus, 'quadrupede'),
    'grenouille': _s('Grenouille', 'animal', a_grenouille, 'saut'), 'dinosaure': _s('Dinosaure', 'animal', a_dinosaure, 'bipede'),
    'kangourou': _s('Kangourou', 'animal', a_kangourou, 'saut'), 'flamant': _s('Flamant rose', 'animal', a_flamant, 'bipede'),
    'pingouin': _s('Pingouin', 'animal', a_pingouin, 'dandine'), 'poule': _s('Poule', 'animal', a_poule, 'bipede'),
    'canard': _s('Canard', 'animal', a_canard, 'bipede'), 'hibou': _s('Hibou', 'animal', a_hibou, 'dandine'),
    'oiseau': _s('Oiseau en vol', 'animal', a_oiseau, 'vol'), 'aigle': _s('Aigle', 'animal', a_aigle, 'vol'),
    'chauvesouris': _s('Chauve-souris', 'animal', a_chauvesouris, 'vol'), 'papillon': _s('Papillon', 'animal', a_papillon, 'vol'),
    'abeille': _s('Abeille', 'animal', a_abeille, 'vol'), 'coccinelle': _s('Coccinelle', 'animal', a_coccinelle, 'insecte'),
    'poisson': _s('Poisson', 'animal', a_poisson, 'nage'), 'requin': _s('Requin', 'animal', a_requin, 'nage'),
    'dauphin': _s('Dauphin', 'animal', a_dauphin, 'nage_v'), 'baleine': _s('Baleine', 'animal', a_baleine, 'nage_v'),
    'hippocampe': _s('Hippocampe', 'animal', a_hippocampe, 'flotte'), 'pieuvre': _s('Pieuvre', 'animal', a_pieuvre, 'pieuvre'),
    'meduse': _s('Méduse', 'animal', a_meduse, 'meduse'), 'tortuemer': _s('Tortue de mer', 'animal', a_tortuemer, 'vol'),
    'serpent': _s('Serpent', 'animal', a_serpent, 'ramper'), 'escargot': _s('Escargot', 'animal', a_escargot, 'glisse'),
    # objets (17)
    'voiture': _s('Voiture', 'objet', o_voiture, 'roule', bascule=True), 'theiere': _s('Théière', 'objet', o_theiere, None, bascule=True),
    'globe': _s('Globe', 'objet', o_globe, None, silhouette=False, bascule=True), 'guitare': _s('Guitare', 'objet', o_guitare, None, bascule=True, vue=(25, 10)),
    'avion': _s('Avion', 'objet', o_avion, 'avion', bascule=True), 'fusee': _s('Fusée', 'objet', o_fusee, None, bascule=True),
    'chaise': _s('Chaise', 'objet', o_chaise, None, bascule=True), 'tasse': _s('Tasse', 'objet', o_tasse, None, bascule=True, vue=(-10, 28)),
    'ampoule': _s('Ampoule', 'objet', o_ampoule, None, bascule=True), 'montre': _s('Montre', 'objet', o_montre, None, bascule=True, vue=(25, 10)),
    'velo': _s('Vélo', 'objet', o_velo, 'roule', bascule=True), 'voilier': _s('Voilier', 'objet', o_voilier, 'vogue', bascule=True),
    'parapluie': _s('Parapluie', 'objet', o_parapluie, None, bascule=True), 'coeur': _s('Cœur', 'objet', o_coeur, None, bascule=True, vue=(20, 10)),
    'diamant': _s('Diamant', 'objet', o_diamant, None, silhouette=False, bascule=True), 'sapin': _s('Sapin', 'objet', o_sapin, None, bascule=True),
    'cle': _s('Clé', 'objet', o_cle, None, bascule=True),
    # formes (13)
    'cone': _s('Cône', 'forme', f_cone, None, silhouette=False, bascule=True, n=5200), 'cube': _s('Cube', 'forme', f_cube, None, silhouette=False, bascule=True),
    'sphere': _s('Sphère', 'forme', f_sphere, None, silhouette=False, bascule=False), 'cylindre': _s('Cylindre', 'forme', f_cylindre, None, silhouette=False, bascule=True),
    'tore': _s('Tore', 'forme', f_tore, None, silhouette=False, bascule=True), 'anneau': _s('Anneau', 'forme', f_anneau, None, silhouette=False, bascule=True, n=2400),
    'pyramide': _s('Pyramide', 'forme', f_pyramide, None, silhouette=False, bascule=True), 'octaedre': _s('Octaèdre', 'forme', f_octaedre, None, silhouette=False, bascule=True),
    'helice': _s('Double hélice', 'forme', f_helice, None, silhouette=False, bascule=True), 'ruban': _s('Ruban de Möbius', 'forme', f_ruban, None, silhouette=False, bascule=True),
    'etoile': _s('Étoile', 'forme', f_etoile, None, silhouette=True, bascule=True, vue=(20, 10)), 'spirale': _s('Spirale', 'forme', f_spirale, None, silhouette=False, bascule=True),
    'cube_filaire': _s('Cube de Necker', 'forme', f_cube_filaire, None, silhouette=False, bascule=False, n=2600),
    # lettres et mots (6)
    'mot_oui': _s('« OUI »', 'lettres', lambda m: lettres(m, 'OUI'), None, bascule=True), 'mot_zen': _s('« ZEN »', 'lettres', lambda m: lettres(m, 'ZEN'), None, bascule=True),
    'mot_wow': _s('« WOW »', 'lettres', lambda m: lettres(m, 'WOW'), None, bascule=True), 'lettre_a': _s('« A »', 'lettres', lambda m: lettres(m, 'A'), None, bascule=True),
    'lettre_s': _s('« S »', 'lettres', lambda m: lettres(m, 'S'), None, bascule=True), 'chiffre_8': _s('« 8 »', 'lettres', lambda m: lettres(m, '8'), None, bascule=True),
}


def construire(sujet, n=None, graine=0):
    """Construit le sujet (nom du catalogue, ou « mot:TEXTE » pour un mot libre de 1 à 6 signes)."""
    m = Modele(graine)
    if sujet.startswith('mot:'):
        lettres(m, sujet[4:].strip().upper()[:6]); n = n or 3600
    else:
        S = SUJETS[sujet]; S['f'](m); n = n or S['n']
    m.finir(n)
    # on pose le sujet : le sol en y = 0 (ou le bas du sujet), centré en x et z
    lo, hi = m.P.min(0), m.P.max(0); dx = (lo[0] + hi[0]) / 2; dz = (lo[2] + hi[2]) / 2; dy = lo[1]
    m.P -= np.array([dx, dy, dz]); m.pivots = {k: v - np.array([dx, dy, dz]) for k, v in m.pivots.items()}
    m.taille = float(np.max(hi - lo))
    return m


def info(sujet):
    if sujet.startswith('mot:'): return {'nom': f'« {sujet[4:].strip().upper()[:6]} »', 'genre': 'lettres', 'allure': None, 'silhouette': True, 'bascule': True, 'vue': (20, 14)}
    return SUJETS[sujet]


if __name__ == '__main__':
    if '--liste' in sys.argv:
        for g in ('animal', 'objet', 'forme', 'lettres'):
            L = [k for k, v in SUJETS.items() if v['genre'] == g]
            print(f'{g} ({len(L)}) : ' + ', '.join(L))
