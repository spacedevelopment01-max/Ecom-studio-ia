#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : les six familles de mouvements, et le calcul de chaque image.

Tout le mouvement est calculé ici, en Python, une seule fois. Pour chaque image, on écrit seulement les DEUX lignes qui
donnent la position à l'écran (x et y en pixels) à partir d'un point du sujet. La profondeur n'est jamais transmise au
dessin : il ne peut donc ni grossir, ni éclaircir, ni trier, ni cacher un point selon qu'il est devant ou derrière. C'est la
règle d'or, garantie par construction (et vérifiée par controle_illusion.py).

Familles :
  tourne      le sujet qui tourne sur lui-même, autour de son axe, dans un sens régulier (le défi : le voir tourner dans l'autre)
  anneau      la bête (ou le véhicule) qui fait le tour d'un anneau
  bascule     l'objet qui tourne sur lui-même ET bascule (pointe en haut, de face, pointe en bas…)
  necker      le cube de Necker, en tiges, qui tourne
  sphere      une forme (sphère, anneau, tore…) qui tourne, en deux couleurs
  silhouette  la silhouette d'une bête ou d'un objet, en carton découpé, qui tourne sur elle-même (jamais de personne)
"""
import math
import numpy as np
import sujets as SJ

FPS = 30
TAU = 2 * math.pi
L, H = 1080, 1920
BAS = 1570
FIL_MAX, PERLES_MAX = 4600, 2400   # au plus ce nombre de petits segments de fil, ou de perles, dans un sujet   # 3.33 : le sujet s'arrête au-dessus de la légende des applications (avant, 1830 : elle cachait le bas de l'illusion)

FAMILLES = {
    'tourne': "Le sujet qui tourne sur lui-même",
    'anneau': "La bête qui fait le tour d'un anneau",
    'bascule': "L'objet qui tourne et bascule",
    'necker': 'Le cube de Necker',
    'sphere': 'La forme qui tourne',
    'silhouette': 'La silhouette qui tourne',
}
FORMES = ['sphere', 'anneau', 'cylindre', 'tore', 'helice', 'spirale', 'ruban', 'cone']
MATIERES = {'fil': 'fil de métal', 'perles': 'perles', 'papier': 'carton découpé', 'tiges': 'tiges et boules'}
EN_TIGES = ('cube', 'pyramide', 'octaedre', 'diamant', 'cube_filaire')


def sujets_de(famille):
    """Les sujets possibles pour une famille."""
    S = SJ.SUJETS
    if famille == 'tourne': return [k for k, v in S.items() if k != 'cube_filaire' and set(v['mat']) & set('fp')]
    if famille == 'anneau': return [k for k, v in S.items() if v['allure']]   # ceux qui savent avancer
    if famille == 'bascule': return [k for k, v in S.items() if v['genre'] in ('objet', 'forme', 'lettres') and set(v['mat']) & set('fp') and k not in ('sphere', 'cube_filaire')]
    if famille == 'necker': return ['cube_filaire']
    if famille == 'sphere': return list(FORMES)
    if famille == 'silhouette': return [k for k, v in S.items() if 'c' in v['mat'] and v['genre'] in ('animal', 'objet')]
    raise KeyError(famille)


def matieres_de(famille, sujet):
    """Les matières qui vont à ce sujet dans cette famille."""
    if famille == 'silhouette': return ['papier']
    if sujet in EN_TIGES: return ['tiges']
    m = SJ.info(sujet)['mat']; M = [x for x, c in (('fil', 'f'), ('perles', 'p')) if c in m]
    return M + (['papier'] if famille == 'anneau' and 'c' in m else [])


# ---------------- matrices ----------------
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def aff(R=None, t=(0, 0, 0)):
    A = np.eye(4); A[:3, :3] = np.eye(3) if R is None else R; A[:3, 3] = t; return A


# ---------------- la scène ----------------
class Scene:
    """Le sujet, le mouvement et la caméra d'une vidéo. Réglages : voir varier() dans fabriquer.py."""

    def __init__(self, famille, sujet, R):
        self.famille, self.sujet, self.R = famille, sujet, R; self.info = I = SJ.info(sujet); self.matiere = R['matiere']; self.allure = I['allure']; self.miroir = None
        self.modele = self.rangs = self.solide = None
        if self.matiere == 'tiges': S, A = SJ.solide(sujet); self.solide = A; poses = S[None]
        elif I['genre'] in ('animal', 'objet'): self.modele = SJ.charger(sujet); poses = self.modele.poses
        else: self.rangs = SJ.forme(sujet, self.matiere, I.get('mot')); poses = np.concatenate([r[0] for r in self.rangs])[None]
        if len(poses) > 1 and not R.get('vivant', True):   # la bête garde une seule pose
            poses = poses[[R.get('pose', 0) % len(poses)]]
            if self.modele: self.modele.poses = poses
        self.poses = poses; self.centre = np.array([0, (poses[..., 1].min() + poses[..., 1].max()) / 2, 0]); self.cycle = None
        if len(poses) > 1: self.cycle = SJ.ALLURES[self.allure or 'marche'][1] * R.get('cycle', 1.0)
        if famille == 'anneau':     # l'anneau est à la mesure du sujet : sa longueur, et sa hauteur (un sujet haut sur un petit anneau a l'air à côté)
            lz, ly = np.ptp(poses[..., 2]), np.ptp(poses[..., 1]); R['rayon_anneau'] = round(min(0.8, max(0.40, 0.42 * lz + 0.16, 0.46 * ly)) * R.get('anneau_k', 1.0), 3)
        if 'depart' not in R: R['depart'] = self.profil()
        self.vue = rz(math.radians(R.get('roulis', 0.0))) @ rx(math.radians(R.get('elevation', 15.0)))

    def profil(self):
        """L'angle de la première image (en degrés) : le sujet est à un cheveu de sa plus belle vue, celle où on le reconnaît d'un coup
        d'œil (de profil, ou de face quand il est plus large que long), jamais de dos."""
        R = self.R; f = self.famille; cote = 1 if R.get('graine', 0) % 2 else -1; vite = R.get('sens', 1) * 360 / R['tour']   # degrés par seconde
        if f in ('sphere', 'necker'): return 28.0
        if f == 'anneau': return round(90 * cote - vite * 0.5, 1)
        long_, large = np.ptp(self.poses[..., 2]), np.ptp(self.poses[..., 0]); return round((90 * cote if long_ > large else 0) - vite * (0.1 if self.info['genre'] == 'lettres' else 0.35), 1)

    def reflet(self):
        """L'autre lecture : le sujet vu dans un miroir, qui tourne dans l'autre sens, vu d'en dessous. La règle d'or : elle donne
        exactement les mêmes nombres au dessin (voir controle_illusion.py)."""
        R = dict(self.R); R['sens'] = -R.get('sens', 1); R['elevation'] = -R.get('elevation', 15.0); R['bascule_sens'] = -R.get('bascule_sens', 1); R['depart'] = -self.R['depart']
        B = Scene(self.famille, self.sujet, R); B.miroir = 0 if self.famille == 'anneau' else 2; B.cycle = self.cycle
        B.echelle, B.cx, B.cy = self.echelle, self.cx, self.cy; return B

    # la période du mouvement (une vidéo = un nombre entier de périodes : elle boucle sans à-coup)
    def periode(self): return self.R['bascule'] if self.famille == 'bascule' else self.R['tour']

    def unite(self):
        """Le battement sur lequel les phrases du défi se calent (un tour, un demi-tour d'anneau, une pose de bascule)."""
        return {'anneau': self.R['tour'] / 2, 'bascule': self.R.get('bascule', 0) / 4}.get(self.famille, self.R['tour'])

    def boucler(self, duree):
        """Le pas de la bête tombe juste à la fin de la vidéo : elle repart comme elle a commencé."""
        if self.cycle: self.cycle = duree / max(1, round(duree / self.cycle))

    def phase(self, t): return (t / self.cycle * len(self.poses)) % len(self.poses) if self.cycle else 0.0

    def monde(self, t):
        """-> la matrice 4×4 du sujet vers le monde (avant la caméra)."""
        R, f, c = self.R, self.famille, self.centre; sens = R.get('sens', 1); depart = math.radians(R['depart'])
        if f == 'anneau':
            ra = R['rayon_anneau']; psi = sens * TAU * t / R['tour'] + depart; pos = np.array([ra * math.cos(psi), R.get('hauteur_vol', 0.0), ra * math.sin(psi)])
            fwd = np.array([-math.sin(psi), 0, math.cos(psi)]) * sens; up = np.array([0, 1.0, 0]); Q = np.stack([np.cross(up, fwd), up, fwd], 1)   # colonnes : gauche, haut, avant du sujet dans le monde
            if self.allure == 'plane': Q = Q @ rz(-0.22 * sens)   # il penche dans le virage
            return aff(Q, pos)
        G = aff(ry(sens * TAU * t / R['tour'] + depart)) @ aff(None, -c)
        if f == 'bascule':
            x = t / R['bascule']; b = R.get('bascule_sens', 1) * TAU * (x - 0.8 / (8 * math.pi) * math.sin(8 * math.pi * x)); G = aff(rx(b)) @ G   # ralentit sur les 4 poses
        return G

    def camera(self, t):
        """-> la matrice 4×4 du sujet vers la caméra (x à droite, y en haut, z vers nous)."""
        return aff(self.vue) @ self.monde(t)

    def pose(self, t, P=None):
        """Les points du sujet au temps t, dans son repère (entre deux poses, on mélange)."""
        P = self.poses if P is None else P; q = self.phase(t); k = int(q); w = q - k; X = P[k] if w < 1e-9 else P[k] * (1 - w) + P[(k + 1) % len(P)] * w
        if self.miroir is not None: X = X.copy(); X[:, self.miroir] *= -1
        return X

    # ---------------- cadrage : rien ne sort de l'image, rien ne passe sous les textes ----------------
    def cadrer(self, duree, haut, bas=BAS, marge=90, largeur_max=0.97):
        F = int(round(duree * FPS)); lo = np.array([1e9, 1e9]); hi = -lo; pas = max(1, self.poses.shape[1] // 1500); P = self.poses[:, ::pas]
        for f in range(0, F + 1, 2):
            M = self.camera(f / FPS)[:2]; Q = self.pose(f / FPS, P) @ M[:, :3].T + M[:, 3]; lo, hi = np.minimum(lo, Q.min(0)), np.maximum(hi, Q.max(0))
        if self.famille == 'anneau':
            a = TAU * np.arange(90) / 90; r = self.R['rayon_anneau']; Q = np.stack([r * np.cos(a), 0 * a, r * np.sin(a)], 1) @ self.vue[:2].T; lo, hi = np.minimum(lo, Q.min(0)), np.maximum(hi, Q.max(0))
        w, h = hi - lo; place_x = L - 2 * marge; place_y = bas - haut; r = max(0.95, self.R.get('remplir', 0.86)); s = min(place_x * min(r, largeur_max) / w, place_y * r / h)
        self.echelle = s; self.cx = L / 2 - s * (lo[0] + hi[0]) / 2; y = min(bas - s * h / 2, max(haut + s * h / 2, 1005 if self.matiere == 'papier' else 1045)); self.cy = y + s * (lo[1] + hi[1]) / 2   # au milieu du décor
        self.finesse = min(1.0, s / 820) ** 0.6   # un petit sujet a un fil plus fin, des perles plus petites
        self.cadre = [self.cx + s * lo[0], self.cy - s * hi[1], self.cx + s * hi[0], self.cy - s * lo[1]]; return s

    def lignes(self, t):
        """-> la ligne de x à l'écran et la ligne de y à l'écran (4 nombres chacune)."""
        C = self.camera(t); o = np.concatenate([self.echelle * C[0], -self.echelle * C[1]]); o[3] += self.cx; o[7] += self.cy
        if self.miroir is not None: o[[self.miroir, self.miroir + 4]] *= -1
        return o

    def ecran(self, t, P=None):
        """Positions à l'écran de tous les points au temps t (pour les contrôles)."""
        C = self.camera(t)[:2]; Q = self.pose(t, P) @ C[:, :3].T + C[:, 3]; return np.stack([self.echelle * Q[:, 0] + self.cx, -self.echelle * Q[:, 1] + self.cy], 1)

    def profondeur(self, t): C = self.camera(t)[2]; return self.pose(t) @ C[:3] + C[3]

    # ---------------- ce que le dessin reçoit ----------------
    def points(self):
        """-> (poses K×N×3 des points à dessiner, rangs [(nombre, fermé)…], couleur de chaque point, faces) selon la matière."""
        I = self.info; r = self.R.get('perle', 10.0) * self.finesse; pas = (11.0 * self.finesse if self.matiere == 'fil' else 2.06 * r) / self.echelle
        if self.matiere == 'tiges': return self.poses, [], np.zeros(self.poses.shape[1], int), np.zeros((0, 3), int)
        if self.matiere == 'papier': return self.poses, [], np.zeros(self.poses.shape[1], int), self.modele.faces
        if self.modele:
            ax = 'xyz'.index(I['coupe']); ecart = (self.R.get('ecart', 20.0) * self.finesse if self.matiere == 'fil' else 2.3 * r) / self.echelle   # d'un rang à l'autre
            for _ in range(3):
                coupes = [(ax, ecart)] + ([(2 if ax == 1 else 1, ecart * self.R['trame'])] if self.matiere == 'fil' and self.R.get('trame') else [])   # le fil a une trame : des rangs dans l'autre sens
                T = [SJ.trancher(self.modele, a, max(10, int(round(np.ptp(self.poses.mean(0)[:, a]) / e))), pas, court=(15 * self.finesse if self.matiere == 'fil' else 3.2 * r) / self.echelle, mini=8 if self.matiere == 'fil' else 3) for a, e in coupes]
                if self.matiere == 'fil' and self.R.get('trame'):   # le trait de profil, comme un sculpteur le ferait : le dos, le ventre, la tête d'une bête ; tout le contour d'un objet plat
                    b = 3 - ax - coupes[1][0]; E = np.ptp(self.poses.mean(0), 0); T.append(SJ.trancher(self.modele, b, 0, pas, court=60 * self.finesse / self.echelle, mini=8, ici=(.1, .5, .9) if E[b] < .3 * E.max() and self.info['genre'] == 'objet' else (.5,)))
                P, R, C = np.concatenate([x[0] for x in T], 1), sum((x[1] for x in T), []), np.concatenate([x[2] for x in T])
                if self.matiere == 'perles':   # trop de perles : elles grossissent
                    k = math.sqrt(P.shape[1] / PERLES_MAX)
                    if k <= 1.07: break
                    self.R['perle'] = round(self.R['perle'] * k, 1); r = self.R['perle'] * self.finesse; pas = 2.06 * r / self.echelle; ecart = 2.3 * r / self.echelle; continue
                plafond = FIL_MAX * (1.6 if self.sujet in SJ.SERRES else 1)
                if P.shape[1] <= plafond * 1.1: break
                ecart *= P.shape[1] / plafond   # trop serré, on ne verrait plus au travers : la trame s'élargit
            P, R, C = SJ.relier(P, R, C, pas, 0.8 * pas if self.matiere == 'fil' else 3 * r / self.echelle, 80 / self.echelle)
        else:
            P, R, C = [], [], []
            for X, ferme, m in self.rangs:   # une forme : ses lignes, reprises à distance égale
                Y = np.vstack([X, X[:1]]) if ferme else X; g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Y, axis=0), axis=1))]; n = max(3, int(round(g[-1] / pas))); t = np.arange(n) * g[-1] / n if ferme else np.linspace(0, g[-1], n)
                P.append(np.stack([np.interp(t, g, Y[:, i]) for i in range(3)], 1)); R.append((n, ferme)); C.append(np.full(n, m))
            P, C = np.concatenate(P)[None], np.concatenate(C)
        if self.matiere == 'perles':   # les perles n'ont ni dessus ni dessous : une perle posée deux fois au même endroit ne sert à rien
            Q = np.round(P[0] / (pas * .45)).astype(int); _, i = np.unique(Q, axis=0, return_index=True)
            if len(i) < len(Q):
                garde = np.zeros(len(Q), bool); garde[i] = True; R2, d = [], 0
                for n, f in R: R2.append((int(garde[d:d + n].sum()), f)); d += n
                P, C, R = P[:, garde], C[garde], [x for x in R2 if x[0]]
        return P, R, C, np.zeros((0, 3), int)

    def attache(self):
        """La hauteur où l'axe sort du sujet, en haut (c'est là que tient le fil qui le suspend) ; None si l'axe ne touche rien."""
        Y = []
        for X in self.poses:
            if self.modele:   # les faces que traverse l'axe
                T = X[self.modele.faces]; a, b, c = (T[:, i][:, [0, 2]] for i in range(3)); d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); d = np.where(np.abs(d) < 1e-12, np.nan, d)
                u = (-a[:, 0] * (c[:, 1] - a[:, 1]) + (c[:, 0] - a[:, 0]) * a[:, 1]) / d; v = (-(b[:, 0] - a[:, 0]) * a[:, 1] + a[:, 0] * (b[:, 1] - a[:, 1])) / d; k = (u >= 0) & (v >= 0) & (u + v <= 1); y = (T[:, 0, 1] + u * (T[:, 1, 1] - T[:, 0, 1]) + v * (T[:, 2, 1] - T[:, 0, 1]))[k]
            else: k = np.hypot(X[:, 0], X[:, 2]) < 0.035; y = X[k, 1]
            if not len(y): return None
            Y.append(float(y.max()))
        return min(Y)

    def ecrire(self, dossier, duree):
        """medias/illusion.bin : [poses K×N×3 float32][phase, images float32][lignes images×8 float32][couleurs N uint8][+ jusqu'à un multiple de 4]
        [rangs nombre et fermé, R×2 uint32][faces T×3 uint32][arêtes A×2 uint32]."""
        F = int(round(duree * FPS)) + 1; P, R, C, T = self.points(); q = np.array([self.phase(f / FPS) for f in range(F)], '<f4') % len(self.poses); G = np.stack([self.lignes(f / FPS) for f in range(F)]).astype('<f4'); A = np.array(self.solide or [], '<u4').reshape(-1, 2)
        c = C.astype(np.uint8).tobytes(); c += b'\0' * (-len(c) % 4); (dossier / 'medias').mkdir(parents=True, exist_ok=True)
        (dossier / 'medias' / 'illusion.bin').write_bytes(P.astype('<f4').tobytes() + q.tobytes() + G.tobytes() + c + np.array(R, '<u4').reshape(-1, 2).tobytes() + T.astype('<u4').tobytes() + A.tobytes())
        o = {'poses': int(P.shape[0]), 'n': int(P.shape[1]), 'images': F, 'rangs': len(R), 'faces': int(len(T)), 'aretes': int(len(A)), 'cadre': [round(float(x), 1) for x in self.cadre]}
        if self.famille == 'anneau': V = self.vue; r = self.R['rayon_anneau'] * self.echelle; o['anneau'] = [round(float(x), 2) for x in (self.cx, self.cy, r, r * abs(V[1, 2]))]
        elif self.famille != 'bascule':
            y = self.attache()
            if y is not None: V = self.camera(0)[:2] @ [0, y, 0, 1]; o['attache'] = [round(float(self.cx + self.echelle * V[0]), 1), round(float(self.cy - self.echelle * V[1]), 1)]
        return o
