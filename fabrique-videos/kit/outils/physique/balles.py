"""Clap — des balles dans des anneaux qui tournent (moteur de echappe et du fond « anneaux »).

Le calcul se fait à l'avance, en petits pas de 1/600 s (vectorisé avec numpy) :
- gravité (ou pas), rebonds sans perte d'énergie sur la face intérieure de l'anneau actif (le plus petit encore entier),
  avec l'instant exact du contact (on remonte le petit pas en arrière : précision bien meilleure qu'une milliseconde) ;
- chaque anneau a une ouverture qui tourne ; une balle qui arrive en face de l'ouverture passe : l'anneau se brise
  (règle « couches ») ou la balle s'évade (dernier anneau) ;
- les règles qui pimentent : la balle grossit à chaque rebond, une nouvelle balle naît à chaque rebond, la balle
  accélère à chaque rebond ;
- un petit écart d'angle tiré de la graine à chaque rebond : jamais deux fois la même trajectoire.
Tout le hasard vient d'un seul générateur (numpy, graine donnée) : même graine = même calcul, à l'octet près.
"""
import math
import numpy as np

DT = 1 / 600
ECH = 10            # un échantillon enregistré tous les 10 petits pas = 60 par seconde


def _wrap(a):
    return (a + np.pi) % (2 * np.pi) - np.pi


class Monde:
    def __init__(self, rng, centre, anneaux, regle='aucune', gravite=900.0, balles=1, rayon=16.0, vitesse=700.0,
                 croissance=0.0, max_balles=48, acceleration=1.0, vmax=2600.0, ecart=2.5, epaisseur=10.0, ferme=False):
        self.rng = rng
        self.c = np.array(centre, float)
        # anneaux : [{R, ouverture (rad), angle0 (rad), omega (rad/s)}], du plus petit au plus grand
        self.A = anneaux
        self.regle = regle; self.g = gravite; self.rayon0 = rayon
        self.croissance = croissance; self.max_balles = max_balles
        self.accel = acceleration; self.vmax = vmax; self.ecart = math.radians(ecart)
        self.e = epaisseur; self.ferme = ferme
        n = balles
        a = rng.uniform(0, 2 * np.pi, n)
        rr = rng.uniform(0, 0.35, n) * anneaux[0]['R']
        self.p = np.stack([self.c[0] + rr * np.cos(a), self.c[1] + rr * np.sin(a)], 1)
        dirs = rng.uniform(0, 2 * np.pi, n)
        self.v = np.stack([np.cos(dirs), np.sin(dirs)], 1) * vitesse * rng.uniform(0.9, 1.1, (n, 1))
        self.r = np.full(n, rayon)
        self.E = 0.5 * (self.v ** 2).sum(1) - self.g * self.p[:, 1]     # énergie par balle (y vers le bas)
        self.etat = np.zeros(n, int)          # 0 dedans, 1 en passage, 2 dehors (évadée)
        self.ne = np.zeros(n)                 # instant de naissance
        self.parent = np.full(n, -1)
        self.actif = 0                        # indice de l'anneau actif (le plus petit encore entier)
        self.casse = [None] * len(anneaux)    # instant où chaque anneau s'est brisé
        self.rebonds = []                     # (t, balle, x, y, vitesse, anneau)
        self.passages = []                    # (t, anneau, balle)
        self.evasions = []                    # (t, balle)
        self.naissances = []                  # (t, balle, parent)
        self.t = 0.0
        self.ech = []                         # échantillons : (t, p[n,2], r[n]) — copiés

    def angle_ouverture(self, k, t):
        a = self.A[k]
        return a['angle0'] + a['omega'] * t

    def _ajouter(self, p, v, r, t, parent):
        self.p = np.vstack([self.p, p]); self.v = np.vstack([self.v, v]); self.r = np.append(self.r, r)
        self.E = np.append(self.E, 0.5 * float((v ** 2).sum()) - self.g * float(p[1]))
        self.etat = np.append(self.etat, 0); self.ne = np.append(self.ne, t); self.parent = np.append(self.parent, parent)
        self.naissances.append((round(t, 5), len(self.r) - 1, parent))

    def pas(self):
        t = self.t + DT
        dedans = self.etat < 2
        # 1. mouvement (Euler semi-implicite) ; les évadées continuent leur vol libre
        self.v[:, 1] += self.g * DT
        self.p += self.v * DT
        if self.actif >= len(self.A):
            self.t = t; return
        k = self.actif; a = self.A[k]; R = a['R']; Rin = R - self.e / 2; Rout = R + self.e / 2
        d_vec = self.p - self.c
        d = np.sqrt((d_vec ** 2).sum(1)) + 1e-9
        phi = np.arctan2(d_vec[:, 1], d_vec[:, 0])
        go = self.angle_ouverture(k, t)
        delta = np.abs(_wrap(phi - go))
        demi = a['ouverture'] / 2 - np.arcsin(np.clip(self.r / R, 0, 1))
        en_face = (delta < demi) & (not self.ferme)
        # 2. une balle qui touche le bord
        touche = (self.etat == 0) & (d + self.r >= Rin)
        passe = touche & en_face
        self.etat[passe] = 1
        rebond = touche & ~en_face
        for i in np.where(rebond)[0]:
            n_ = d_vec[i] / d[i]
            vn = float(self.v[i] @ n_)
            if vn <= 0:
                # elle repart déjà vers l'intérieur : on la remet seulement à sa place
                self.p[i] = self.c + n_ * (Rin - self.r[i]); continue
            depasse = d[i] + self.r[i] - Rin
            tc = t - depasse / max(vn, 1e-6)           # l'instant exact du contact
            self.p[i] = self.c + n_ * (Rin - self.r[i] - 0.01)
            v = self.v[i] - 2 * vn * n_
            # un tout petit écart d'angle (graine) : la trajectoire ne se répète jamais
            th = self.rng.normal(0, self.ecart); ca, sa = math.cos(th), math.sin(th)
            v = np.array([v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca])
            if self.regle == 'accelere':
                self.E[i] = 0.5 * min(self.vmax ** 2, float((v ** 2).sum()) * self.accel ** 2) - self.g * self.p[i, 1]
            # énergie conservée : la vitesse est recalée sur l'énergie de la balle (aucune dérive du calcul)
            v2 = max(1.0, 2 * (self.E[i] + self.g * self.p[i, 1]))
            v = v / (np.linalg.norm(v) + 1e-9) * math.sqrt(v2)
            self.v[i] = v
            self.rebonds.append((round(tc, 5), int(i), float(self.p[i, 0]), float(self.p[i, 1]), float(math.sqrt(v2)), k))
            if self.regle == 'grossit':
                self.r[i] = min(self.r[i] + self.croissance, Rin * 0.92)
                self.p[i] = self.c + n_ * (Rin - self.r[i] - 0.01)
            elif self.regle == 'naissance' and i == 0 and len(self.r) < self.max_balles:
                th2 = self.rng.uniform(0.35, 0.8) * self.rng.choice([-1, 1])
                c2, s2 = math.cos(th2), math.sin(th2)
                v_new = np.array([v[0] * c2 - v[1] * s2, v[0] * s2 + v[1] * c2])
                self._ajouter(self.p[i].copy(), v_new, self.r[i], tc, int(i))
        # 3. une balle en passage : sortie quand elle a franchi l'anneau
        if len(self.r) != len(d):   # des balles sont nées : on recalcule les distances
            d_vec = self.p - self.c; d = np.sqrt((d_vec ** 2).sum(1)) + 1e-9
        # une balle en passage qui retombe vers l'intérieur redevient prisonnière de l'anneau
        revenue = (self.etat == 1) & (d + self.r < Rin - 2)
        self.etat[revenue] = 0
        sortie = (self.etat == 1) & (d - self.r > Rout)
        for i in np.where(sortie)[0]:
            self.passages.append((round(t, 5), k, int(i)))
            if k == len(self.A) - 1:
                self.etat[i] = 2; self.evasions.append((round(t, 5), int(i)))
            else:
                self.etat[self.etat == 1] = 0
            if self.regle == 'couches':
                self.casse[k] = round(t, 5)
                self.actif = k + 1
            elif k < len(self.A) - 1:
                self.actif = k + 1
            break
        self.t = t

    def enregistrer(self):
        self.ech.append((self.t, self.p.copy(), self.r.copy()))


def tableau(monde, nmax=None):
    """les échantillons en un tableau float32 [échantillon][balle][x, y, r] ; NaN avant la naissance"""
    n = nmax or max(len(e[2]) for e in monde.ech)
    T = np.full((len(monde.ech), n, 3), np.nan, np.float32)
    for k, (_, p, r) in enumerate(monde.ech):
        m = len(r); T[k, :m, 0] = p[:, 0]; T[k, :m, 1] = p[:, 1]; T[k, :m, 2] = r
    return T
