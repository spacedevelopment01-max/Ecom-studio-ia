#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : les six familles de mouvements, et le calcul de chaque image.

Tout le mouvement est calculé ici, en Python, une seule fois. Pour chaque image et chaque partie du sujet (corps, pattes,
ailes, roues…), on écrit seulement les DEUX lignes qui donnent la position à l'écran (x et y en pixels) à partir du point
du modèle. La profondeur n'est jamais transmise au dessin : il ne peut donc ni grossir, ni éclaircir, ni trier, ni cacher
un point selon qu'il est devant ou derrière. C'est la règle d'or, garantie par construction (et vérifiée par
controle_illusion.py).

Familles :
  tourne      l'objet qui tourne sur lui-même, autour de son axe, dans un sens régulier (le défi : le voir tourner dans l'autre)
  anneau      l'animal (ou le véhicule) qui marche, nage, vole ou roule en rond sur un anneau
  bascule     l'objet qui tourne sur lui-même ET bascule (pointe en haut, de face, pointe en bas…)
  necker      le cube filaire de Necker qui tourne
  sphere      la sphère, l'anneau, le tore… de points qui tourne (bandes de couleur fixes)
  silhouette  la silhouette pleine d'un animal ou d'un objet qui tourne sur elle-même (jamais de personne)
"""
import math
import numpy as np
import sujets as SJ

FPS = 30
TAU = 2 * math.pi
L, H = 1080, 1920
BAS = 1570   # 3.33 : le sujet s'arrête au-dessus de la légende des applications (avant, 1830 : elle cachait le bas de l'illusion)

FAMILLES = {
    'tourne': "L'objet qui tourne sur lui-même",
    'anneau': "L'animal qui tourne en rond sur un anneau",
    'bascule': "L'objet qui tourne et bascule",
    'necker': 'Le cube de Necker',
    'sphere': 'La forme de points qui tourne',
    'silhouette': 'La silhouette qui tourne',
}
FORMES_POINTS = ['sphere', 'anneau', 'cylindre', 'tore', 'helice', 'spirale', 'ruban', 'cone']


def sujets_de(famille):
    """Les sujets possibles pour une famille."""
    S = SJ.SUJETS
    if famille == 'tourne': return [k for k in S if k != 'cube_filaire']
    if famille == 'anneau': return [k for k, v in S.items() if v['allure']]
    if famille == 'bascule': return [k for k, v in S.items() if v['bascule']]
    if famille == 'necker': return ['cube_filaire']
    if famille == 'sphere': return list(FORMES_POINTS)
    if famille == 'silhouette': return [k for k, v in S.items() if v['silhouette'] and v['genre'] in ('animal', 'objet')]   # les lettres pleines gardent des trous
    raise KeyError(famille)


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
                part(nom, SJ.rot_axe(ax, 0.35 * math.sin(w) + 0.1 * math.sin(2 * w + int(nom[5:]))))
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
    for nom in ('aiguilles',):
        part(nom, rz(-TAU * t / 6))
    if 'boule' in P: part('boule', ry(TAU * t / 8))
    if 'flamme' in P: loc['flamme'] = autour(np.diag([1, 1 + 0.25 * math.sin(7 * t) ** 2, 1]), P['flamme'])
    return corps, loc


# ---------------- la scène ----------------
class Scene:
    """Le sujet, le mouvement et la caméra d'une vidéo. Réglages : voir varier() dans fabriquer.py."""

    def __init__(self, famille, sujet, R):
        self.famille, self.sujet, self.R = famille, sujet, R
        n = R.get('n')
        self.m = SJ.construire(sujet, n=n, graine=R['graine'])
        m = self.m; s = 1.0 / m.taille
        m.P = m.P * s; m.pivots = {k: v * s for k, v in m.pivots.items()}; m.s = s
        self.info = SJ.info(sujet); self.allure = self.info.get('allure')
        self.parts = list(m.parts); self.P = m.P; self.part = m.part.astype(int); self.col = m.col.astype(int)
        self.centre = np.array([0, (m.P[:, 1].min() + m.P[:, 1].max()) / 2, 0])
        if famille == 'sphere' or (famille == 'tourne' and R.get('bandes')):     # des bandes de couleur fixes (méridiens) : la rotation se lit mieux
            a = np.arctan2(m.P[:, 2], m.P[:, 0]); k = R.get('bandes', 8)
            self.col = (np.floor((a + math.pi) / TAU * k).astype(int) % 2) * 3   # une bande claire, une bande sombre
        if famille == 'anneau':     # l'anneau : des points sur un cercle au sol, une partie à lui
            lz = float(m.P[:, 2].max() - m.P[:, 2].min())          # la longueur du sujet : l'anneau est à sa mesure
            ly = float(m.P[:, 1].max() - m.P[:, 1].min())          # et à sa hauteur (un sujet haut sur un petit anneau a l'air à côté)
            ra = R['rayon_anneau'] = round(min(0.95, max(0.55, 0.6 * lz + 0.25, 0.7 * ly)) * R.get('anneau_k', 1.0), 3); na = int(R.get('n_anneau', 900)); g = np.random.default_rng(R['graine'] + 7)
            a = TAU * np.arange(na) / na; e = 0.03 * (g.random(na) - 0.5)
            A = np.stack([(ra + e) * np.cos(a), np.zeros(na), (ra + e) * np.sin(a)], 1)
            self.parts.append('anneau'); self.P = np.vstack([self.P, A]); self.part = np.concatenate([self.part, np.full(na, len(self.parts) - 1)])
            self.col = np.concatenate([self.col, np.full(na, 3)])
        self.vue = rz(math.radians(R.get('roulis', 0.0))) @ rx(math.radians(R.get('elevation', 15.0)))

    # la période du mouvement (une vidéo = un nombre entier de périodes : elle boucle sans à-coup)
    def periode(self):
        f = self.famille
        if f == 'anneau': return self.R['tour']
        if f == 'bascule': return self.R['bascule']
        return self.R['tour']

    def unite(self):
        """Le battement sur lequel les phrases du défi se calent (un tour, un demi-tour d'anneau, une pose de bascule)."""
        f = self.famille
        if f == 'anneau': return self.R['tour'] / 2
        if f == 'bascule': return self.R['bascule'] / 4
        return self.R['tour']

    def monde(self, t):
        """-> liste (une par partie) des matrices 4×4 modèle -> monde (avant la caméra)."""
        R, f, m = self.R, self.famille, self.m; sens = R.get('sens', 1)
        np_ = len(self.parts); out = [aff() for _ in range(np_)]
        c = self.centre
        if f in ('tourne', 'necker', 'sphere', 'silhouette'):
            G = aff(ry(sens * TAU * t / R['tour'])) @ aff(None, -c)
            for k in range(np_): out[k] = G
        elif f == 'bascule':
            x = t / R['bascule']; b = R.get('bascule_sens', 1) * TAU * (x - 0.8 / (8 * math.pi) * math.sin(8 * math.pi * x))   # ralentit sur les 4 poses
            G = aff(rx(b) @ ry(sens * TAU * t / R['tour'])) @ aff(None, -c)
            for k in range(np_): out[k] = G
        elif f == 'anneau':
            ra = R['rayon_anneau']; psi = sens * TAU * t / R['tour']
            pos = np.array([ra * math.cos(psi), R.get('hauteur_vol', 0.0), ra * math.sin(psi)])
            fwd = np.array([-math.sin(psi), 0, math.cos(psi)]) * sens; up = np.array([0, 1.0, 0]); left = np.cross(up, fwd)
            B = np.stack([left, up, fwd], 1)                   # colonnes : gauche, haut, avant du sujet dans le monde
            if self.allure == 'avion': B = B @ rz(-0.22 * sens)  # il penche dans le virage
            vitesse = TAU * ra / R['tour']
            corps, loc = demarche(m, self.allure, t, R['cycle'], vitesse)
            place = aff(B, pos) @ corps
            for k, nom in enumerate(self.parts):
                if nom == 'anneau': out[k] = aff()
                else: out[k] = place @ loc.get(nom, aff())
        return out

    def camera(self, t):
        """-> matrices 4×4 modèle -> caméra (x à droite, y en haut, z vers nous), une par partie."""
        V = aff(self.vue); return [V @ M for M in self.monde(t)]

    # ---------------- cadrage : rien ne sort de l'image, rien ne passe sous les textes ----------------
    def cadrer(self, duree, haut, bas=BAS, marge=90, largeur_max=0.92):
        F = int(round(duree * FPS)); lo = np.array([1e9, 1e9]); hi = -lo
        Ph = np.hstack([self.P, np.ones((len(self.P), 1))])
        for f in range(0, F + 1, 2):
            C = self.camera(f / FPS)
            for k in range(len(self.parts)):
                Q = Ph[self.part == k] @ C[k][:2].T
                if len(Q): lo = np.minimum(lo, Q.min(0)); hi = np.maximum(hi, Q.max(0))
        w, h = hi - lo; place_x = (L - 2 * marge); place_y = bas - haut
        r = max(0.95, self.R.get('remplir', 0.86))   # la place est déjà la bonne : le sujet la remplit
        s = min(place_x * min(r, largeur_max) / w, place_y * r / h)
        self.echelle = s; self.cx = L / 2 - s * (lo[0] + hi[0]) / 2
        self.cy = (haut + bas) / 2 + s * (lo[1] + hi[1]) / 2 + self.R.get('decalage_y', 0) * (place_y - s * h) / 2
        self.boite = (lo, hi)
        return s

    def lignes(self, t):
        """-> tableau (parties × 8) : pour chaque partie, la ligne de x écran et la ligne de y écran (4 nombres chacune)."""
        out = np.zeros((len(self.parts), 8))
        for k, C in enumerate(self.camera(t)):
            out[k, :4] = self.echelle * C[0]; out[k, 3] += self.cx
            out[k, 4:] = -self.echelle * C[1]; out[k, 7] += self.cy
        return out

    def ecran(self, t, miroir=False):
        """Positions à l'écran de tous les points au temps t (pour les contrôles et les aperçus)."""
        Lg = self.lignes(t); Ph = np.hstack([self.P, np.ones((len(self.P), 1))])
        if miroir: Ph[:, 2] *= -1; Lg = Lg.copy(); Lg[:, 2] *= -1; Lg[:, 6] *= -1
        X = np.einsum('ij,ij->i', Ph, Lg[self.part, :4]); Y = np.einsum('ij,ij->i', Ph, Lg[self.part, 4:])
        return np.stack([X, Y], 1)

    def profondeur(self, t):
        Ph = np.hstack([self.P, np.ones((len(self.P), 1))]); C = self.camera(t)
        return np.array([Ph[i] @ C[self.part[i]][2] for i in range(len(Ph))])

    def ecrire(self, dossier, duree):
        """medias/nuage.bin : [points N×3 float32][lignes images×parties×8 float32][partie N uint8][couleur N uint8]."""
        F = int(round(duree * FPS)) + 1
        poses = np.stack([self.lignes(f / FPS) for f in range(F)]).astype('<f4')
        buf = self.P.astype('<f4').tobytes() + poses.tobytes() + self.part.astype(np.uint8).tobytes() + self.col.astype(np.uint8).tobytes()
        (dossier / 'medias').mkdir(parents=True, exist_ok=True); (dossier / 'medias' / 'nuage.bin').write_bytes(buf)
        return {'n': int(len(self.P)), 'parties': len(self.parts), 'images': F}
