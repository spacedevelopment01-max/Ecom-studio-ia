"""Le parcours, calculé à partir de la musique (jamais l'inverse).

Principe : la timeline donne les instants des contacts. On construit la trajectoire morceau par morceau, et chaque
obstacle est posé LÀ OÙ LA BILLE SERA à l'instant de sa note, orienté pour que la loi du rebond (réflexion avec
coefficient de restitution, sans frottement) donne exactement la trajectoire voulue vers la note suivante :
    v_après = v_avant - (1 + e) (v_avant . n) n      =>   n = (v_après - v_avant) / |v_après - v_avant|
    e = -(v_après . n) / (v_avant . n), accepté seulement entre 0,35 et 0,92 (rebond crédible).
Entre deux contacts, la bille vole sur une vraie parabole (gravité), ou roule (accélération 5/7 g sin(pente) d'une
sphère pleine qui roule sans glisser, plus une petite traînée) sur une rampe, un rail, un clavier ou dans un tube.
Les rampes et les tubes sont dimensionnés à rebours : leur longueur est réglée pour que la bille en sorte au bon moment,
et les repères musicaux (traverses, plaques, bagues) sont posés là où la bille passe à l'instant de chaque note.
Une recherche avec retour arrière essaie d'autres choix quand un objet couperait la trajectoire (vérification de toutes
les distances bille / objets, et objets / objets). La graine change tous les choix : deux clients n'ont jamais le même parcours.

Unités : mètres, secondes. Plan vertical x (droite) / z (haut). La bille est à y = 0, le mur du fond à y > 0.
"""
import math, json, random, sys, os
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

G0 = 9.81
K_ROULE = 5.0 / 7.0          # sphère pleine qui roule sans glisser
PAS_VOL = 1.0 / 240          # échantillonnage de la trajectoire pour les vérifications
MARGE = 0.012                # jeu minimal entre la bille et un objet qu'elle ne touche pas


class Echec(Exception):
    pass


# ----------------------------------------------------------------------------------------------- outils géométriques
def dist_points_segments(P, A, B):
    """distances (len(P) x len(A)) entre des points P (n,2) et des segments [A,B] (m,2)"""
    AB = B - A
    L2 = (AB ** 2).sum(1)
    L2 = np.where(L2 < 1e-12, 1e-12, L2)
    AP = P[:, None, :] - A[None, :, :]
    u = np.clip((AP * AB[None]).sum(2) / L2[None], 0, 1)
    Q = A[None] + u[..., None] * AB[None]
    return np.sqrt(((P[:, None, :] - Q) ** 2).sum(2))


def rot2(v, ang):
    c, s = math.cos(ang), math.sin(ang)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])


def unit(v):
    n = math.hypot(v[0], v[1])
    return np.array([v[0] / n, v[1] / n]) if n > 1e-12 else np.array([0.0, 1.0])


# ----------------------------------------------------------------------------------------------- les univers (mécanique)
# Dimensions des composants (m) et choix des mécanismes. La bille fait 12 cm de diamètre (rayon 6 cm).
UNIVERS = {
    1: {'nom': 'sombre-multicolore', 'element': 'plaque', 'ouverture': 'rail', 'passages': ['rail'],
        'modes': {'zigzag': 3, 'colonnes': 2},
        'plaque': {'l': 0.26, 'p': 0.03, 'e': 0.12}, 'ecart_colonnes': (0.36, 0.5)},
    2: {'nom': 'metal-noir-capsules', 'element': 'capsule', 'ouverture': 'plateforme', 'passages': ['plateforme'],
        'modes': {'colonnes': 4, 'zigzag': 2},
        'capsule': {'R': 0.072, 'L': 0.25}, 'ecart_colonnes': (0.30, 0.40)},
    3: {'nom': 'tubes-neon', 'element': 'touche', 'ouverture': 'tube', 'passages': ['tube'],
        'modes': {'zigzag': 2},
        'touche': {'l': 0.2, 'p': 0.03, 'e': 0.09}, 'tube': {'R': 0.082}},
    4: {'nom': 'argent-particules', 'element': 'capsule', 'ouverture': 'plateforme', 'passages': ['plateforme'],
        'modes': {'colonnes': 4, 'zigzag': 2},
        'capsule': {'R': 0.066, 'L': 0.24}, 'ecart_colonnes': (0.30, 0.40)},
}

# RÈGLE DU PROPRIÉTAIRE : chaque note de la mélodie est un rebond sur un élément frappé. Les passages (tube, rail,
# plateforme) ne servent que dans les blancs de la musique, quand deux notes sont séparées d'au moins ECART_MIN secondes :
# la bille y entre après le rebond d'une note et en ressort à temps pour rebondir sur la note suivante. La musique
# n'est jamais modifiée pour caser un passage : s'il n'y a pas de blanc assez long, il n'y a que des rebonds.
ECART_MIN = 0.70
# RÈGLE DE CHOIX D'UNIVERS : l'univers 3 (tubes) ne convient qu'aux morceaux qui ont des blancs, au moins un passage
# possible toutes les 4 s en moyenne ; sinon on prend un univers à plaques ou à capsules (1 par défaut).
TUBES_PAR_SECONDE_MIN = 1 / 4.0


def blancs(contacts, duree=None):
    """nombre de blancs (écart entre deux notes d'au moins ECART_MIN) et durée considérée"""
    T = [c['t'] for c in contacts if duree is None or c['t'] <= duree]
    n = sum(1 for k in range(len(T) - 1) if T[k + 1] - T[k] >= ECART_MIN)
    d = duree if duree else (T[-1] if T else 0.0)
    return n, d


def choisir_univers(contacts, voulu, duree=None, repli=1):
    """rend (univers retenu, explication en français)"""
    n, d = blancs(contacts, duree)
    if voulu != 3:
        return voulu, f'univers {voulu} demandé'
    if d > 0 and n / d >= TUBES_PAR_SECONDE_MIN:
        return 3, f'univers 3 retenu : {n} blancs de {ECART_MIN:.2f} s ou plus en {d:.0f} s (au moins 1 toutes les 4 s)'
    return repli, (f'univers 3 écarté : seulement {n} blanc(s) de {ECART_MIN:.2f} s ou plus en {d:.0f} s '
                   f'(il en faut au moins 1 toutes les 4 s pour des tubes) ; univers {repli} à la place')


NOTES_PAR_PISTE = {'rail': (2, 3), 'clavier': (4, 6), 'plateforme': (1, 2), 'tube': (2, 4)}
LONGUEUR_MODE = {'zigzag': (2, 4), 'colonnes': (5, 8)}


class Planificateur:
    def __init__(self, contacts, univers=1, graine=1, rayon=0.06, gravite=1.0, vitesse=1.0, complexite=1.0):
        self.c = contacts                       # [{'i', 't', 'notes'}]
        self.T = [c['t'] for c in contacts]
        self.U = UNIVERS[univers]
        self.num_univers = univers
        self.r = rayon
        self.G = G0 * gravite
        self.vitesse = vitesse
        self.complexite = complexite
        self.rng = random.Random(graine * 7919 + univers * 104729)
        self.graine = graine
        # piles (retour arrière = on tronque)
        self.traj = []         # segments {'T','P','V','W'(omega y),'genre'}
        self.obst = []         # {'A','B','rad','t0','t1','id'}  (empreinte 2D : segments épais)
        self.elements = []     # objets à construire dans Blender
        self.evts = []         # contacts réalisés
        self.essais = 0
        self.mode = None       # (nom, notes restantes, données)
        self.n_modes = 0
        import collections
        self.raisons = collections.Counter()

    # ------------------------------------------------------------------ piles
    def _etat(self):
        return (len(self.traj), len(self.obst), len(self.elements), len(self.evts), self.mode)

    def _restaurer(self, e):
        del self.traj[e[0]:]; del self.obst[e[1]:]; del self.elements[e[2]:]; del self.evts[e[3]:]
        self.mode = e[4]

    # ------------------------------------------------------------------ vérifications de collision
    def _obst_arrays(self, excl_t=None):
        if not self.obst:
            return None
        A = np.array([o['A'] for o in self.obst]); B = np.array([o['B'] for o in self.obst])
        R = np.array([o['rad'] for o in self.obst])
        t0 = np.array([o['t0'] for o in self.obst]); t1 = np.array([o['t1'] for o in self.obst])
        return A, B, R, t0, t1

    def libre(self, T, P, ignorer=()):
        """la portion de trajectoire (T, P) ne touche aucun objet existant (hors de leurs fenêtres de contact)"""
        arr = self._obst_arrays()
        if arr is None:
            return True
        A, B, R, t0, t1 = arr
        ok = np.array([o['id'] not in ignorer for o in self.obst])
        if not ok.any():
            return True
        D = dist_points_segments(P, A[ok], B[ok])
        actif = ~((T[:, None] >= t0[ok][None]) & (T[:, None] <= t1[ok][None]))
        return not np.any((D < self.r + R[ok][None] + MARGE) & actif)

    def place_libre(self, nouveaux):
        """les nouveaux objets ne coupent ni la trajectoire déjà faite, ni les objets existants"""
        if not nouveaux:
            return True
        A = np.array([o['A'] for o in nouveaux]); B = np.array([o['B'] for o in nouveaux])
        R = np.array([o['rad'] for o in nouveaux])
        t0 = np.array([o['t0'] for o in nouveaux]); t1 = np.array([o['t1'] for o in nouveaux])
        if self.traj:
            T = np.concatenate([s['T'] for s in self.traj]); P = np.concatenate([s['P'] for s in self.traj])
            D = dist_points_segments(P, A, B)
            actif = ~((T[:, None] >= t0[None]) & (T[:, None] <= t1[None]))
            if np.any((D < self.r + R[None] + MARGE) & actif):
                return False
        if self.obst:
            # objets contre objets : échantillons le long des nouveaux segments
            OA = np.array([o['A'] for o in self.obst]); OB = np.array([o['B'] for o in self.obst])
            OR = np.array([o['rad'] for o in self.obst])
            for k in range(len(nouveaux)):
                u = np.linspace(0, 1, 7)[:, None]
                pts = A[k][None] + u * (B[k] - A[k])[None]
                D = dist_points_segments(pts, OA, OB)
                if np.any(D < R[k] + OR[None] + 0.006):
                    return False
        return True

    # ------------------------------------------------------------------ morceaux de trajectoire
    def vol(self, p, v, t0, t1):
        n = max(2, int(math.ceil((t1 - t0) / PAS_VOL)) + 1)
        T = np.linspace(t0, t1, n)
        tau = (T - t0)[:, None]
        g = np.array([0.0, -self.G])
        P = p[None] + v[None] * tau + 0.5 * g[None] * tau ** 2
        V = v[None] + g[None] * tau
        return T, P, V

    def courbe(self, p0, pieces, phi0, d):
        """pièces [(longueur, cap_final)] ; cap relatif phi (0 = horizontal dans le sens d, négatif = descend).
        Le cap passe en douceur (cosinus) d'une valeur à la suivante. Rend s, x, z, cap absolu alpha."""
        ds = 0.003
        S, PHI = [0.0], [phi0]
        phi = phi0
        for (L, cible) in pieces:
            n = max(2, int(L / ds))
            for k in range(1, n + 1):
                u = k / n
                PHI.append(phi + (cible - phi) * (0.5 - 0.5 * math.cos(math.pi * u)))
                S.append(S[-1] + L / n)
            phi = cible
        S = np.array(S); PHI = np.radians(np.array(PHI))
        TX = d * np.cos(PHI); TZ = np.sin(PHI)
        dS = np.diff(S)
        X = p0[0] + np.concatenate([[0], np.cumsum(0.5 * (TX[1:] + TX[:-1]) * dS)])
        Z = p0[1] + np.concatenate([[0], np.cumsum(0.5 * (TZ[1:] + TZ[:-1]) * dS)])
        return S, X, Z, TX, TZ

    def rouler(self, S, X, Z, TX, TZ, v0, t0, t_max, ouvert=True, trainee=0.2):
        """intègre le roulement le long de la courbe : s'' = -k g sin(pente) - c s'^2"""
        dt = 1.0 / 960
        s, v, t = 0.0, v0, t0
        out_t, out_s, out_v = [t], [s], [v]
        L = S[-1]
        while t < t_max and s < L:
            sz = np.interp(s, S, TZ)
            a = -K_ROULE * self.G * sz - trainee * v * abs(v)
            v += a * dt; s += v * dt; t += dt
            if v < 0.15:
                raise Echec('la bille cale')
            out_t.append(t); out_s.append(s); out_v.append(v)
        Tt = np.array(out_t); Ss = np.array(out_s); Vv = np.array(out_v)
        x = np.interp(Ss, S, X); z = np.interp(Ss, S, Z)
        tx = np.interp(Ss, S, TX); tz = np.interp(Ss, S, TZ)
        if ouvert:
            # la bille reste plaquée : surface jamais trop raide, et dans les bosses v^2 k < g cos
            nz = np.abs(tx)
            if np.any(nz < 0.25):
                raise Echec('pente trop raide pour une piste ouverte')
            cap = np.unwrap(np.arctan2(tz, tx))
            courb = np.gradient(cap) / np.maximum(np.gradient(Ss), 1e-6) * np.sign(tx)
            if np.any((courb < 0) & (Vv ** 2 * np.abs(courb) > self.G * nz * 0.9)):
                raise Echec('la bille décollerait')
        P = np.stack([x, z], 1)
        V = np.stack([tx * Vv, tz * Vv], 1)
        return Tt, Ss, P, V

    # ------------------------------------------------------------------ enregistrement
    def ajouter_traj(self, T, P, V, genre, normales=None):
        if normales is not None:
            W = (normales[:, 1] * V[:, 0] - normales[:, 0] * V[:, 1]) / self.r
        else:
            W = None
        self.traj.append({'T': T, 'P': P, 'V': V, 'W': W, 'genre': genre})

    def couleur(self, i):
        return self.c[i]['notes'][0] % 12

    # ------------------------------------------------------------------ éléments ponctuels (rebond)
    def empreinte_element(self, kind, p, n, t, ident, beta=0.0):
        """objet de rebond posé pour que sa surface touche la bille (centre p) avec la normale n"""
        tg = np.array([n[1], -n[0]])
        if kind in ('plaque', 'touche'):
            dims = self.U[kind]
            c = p - (self.r + dims['e'] / 2) * n
            A = c - tg * dims['l'] / 2; B = c + tg * dims['l'] / 2
            return c, [{'A': A, 'B': B, 'rad': dims['e'] / 2, 't0': t - 0.04, 't1': t + 0.04, 'id': ident}]
        dims = self.U['capsule']
        c = p - (self.r + dims['R']) * n
        h = dims['L'] / 2 * abs(math.sin(beta))
        return c, [{'A': c - tg * h, 'B': c + tg * h, 'rad': dims['R'], 't0': t - 0.04, 't1': t + 0.04, 'id': ident}]

    # ------------------------------------------------------------------ choix d'un mode
    def choisir_mode(self, i, p):
        modes = dict(self.U['modes'])
        if self.mode and self.mode[0] in modes and len(modes) > 1:
            modes[self.mode[0]] *= 0.25            # on évite de refaire deux fois la même chose
        noms = list(modes)
        nom = self.rng.choices(noms, [modes[k] for k in noms])[0]
        self.n_modes += 1
        if nom in LONGUEUR_MODE:
            a, b = self.U.get('longueur_' + nom, LONGUEUR_MODE[nom])
            n = self.rng.randint(a, b)
            data = {'cote': self.rng.choice([-1, 1]), 'x0': p[0]}
            if nom == 'colonnes':
                data['W'] = self.rng.uniform(*self.U['ecart_colonnes'])
            return (nom, n, data)
        return (nom, 1, {})

    # ------------------------------------------------------------------ la recherche
    def planifier(self, budget=20000):
        sys.setrecursionlimit(10000)
        self.budget = budget
        ouv = self.U['ouverture']
        for essai in range(40):
            e = self._etat()
            try:
                if self.ouverture(ouv):
                    return True
            except Echec:
                pass
            self._restaurer(e)
        raise RuntimeError("aucun parcours trouvé (graine à changer)")

    def ouverture(self, genre):
        """départ : si le silence avant la première note est assez long, la bille part d'un passage (sans note) ;
        sinon elle est déjà en vol à la première image et tombe sur la première note"""
        p0 = np.array([0.0, 0.0])
        d = self.rng.choice([-1, 1])
        if self.T and self.T[0] >= ECART_MIN + 0.2:
            return self.piste(genre, p0, np.array([d * 0.4, 0.0]), 0.0, i_premier=0, note_a_l_entree=False,
                              depart=True, sans_note=True)
        # vraie parabole sous gravité, réglée pour arriver sur la première note à vitesse modérée (1,6 à 2,4 m/s)
        v0 = np.array([d * self.rng.uniform(0.3, 0.7), self.G * self.T[0] - self.rng.uniform(1.6, 2.4)])
        T, P, V = self.vol(p0, v0, 0.0, self.T[0])
        self.ajouter_traj(T, P, V, 'vol')
        return self.suite(0, P[-1], V[-1])

    def suite(self, i, p, v):
        """la bille arrive (en vol) sur la note i en p avec la vitesse v ; on décide la suite"""
        self.essais += 1
        if self.essais > self.budget:
            raise RuntimeError('budget de recherche épuisé')
        if i >= len(self.T):
            T, P, V = self.vol(p, v, self.T[-1] if self.T else 0, (self.T[-1] if self.T else 0) + 2.5)
            self.ajouter_traj(T, P, V, 'vol')
            return True
        if self.mode is None or self.mode[1] <= 0:
            self.mode = self.choisir_mode(i, p)
        nom = self.mode[0]
        options = []
        blanc = (self.T[i + 1] - self.T[i]) if i + 1 < len(self.T) else 0.0
        if self.U.get('passages') and blanc >= ECART_MIN:
            options.append(('passage', self.rng.choice(self.U['passages'])))
        options.append((nom, None))
        if nom != 'zigzag':
            options.append(('zigzag', None))       # repli si le mode choisi n'est pas réalisable ici
        for (opt, genre) in options:
            e = self._etat()
            try:
                if opt == 'passage':
                    if self.rebond(i, p, v, 'zigzag', puis_passage=genre):
                        return True
                elif self.rebond(i, p, v, opt):
                    return True
            except Echec:
                pass
            self._restaurer(e)
            if opt == nom:
                self.mode = self.choisir_mode(i, p)
        return False

    # ------------------------------------------------------------------ rebond sur un élément
    def candidats_rebond(self, i, p, v, motif, dt=None):
        if dt is None:
            dt = self.T[i + 1] - self.T[i] if i + 1 < len(self.T) else 0.45
        k = dt / 0.4 * self.vitesse
        nom, reste, data = self.mode if self.mode else ('zigzag', 1, {'cote': 1, 'x0': p[0]})
        cands = []
        if motif == 'colonnes' and 'xc' not in data:
            cote0 = (1 if v[0] > 0 else -1) if abs(v[0]) > 0.2 else self.rng.choice([-1, 1])
            data['xc'] = p[0] - cote0 * data['W'] / 2       # la bille touche la colonne du côté cote0
        for _ in range(260):
            if motif == 'colonnes':
                W = data['W']; xc = data['xc']
                cote = 1 if p[0] > xc else -1          # colonne touchée maintenant ; on part vers l'autre
                dx = (xc - cote * W / 2) - p[0] + self.rng.uniform(-0.025, 0.025)
                dz = -self.rng.uniform(0.12, 0.6) * k
            else:
                cote = data.get('cote', 1)
                if self.rng.random() < 0.5:
                    cote = -cote
                k2 = max(k, 0.8)                       # notes très serrées : on garde assez de choix de déviation
                dx = cote * self.rng.uniform(0.05, 0.6) * k2
                dz = -self.rng.uniform(0.0, 0.8) * k2
            cands.append((dx, dz, cote))
        return cands, dt

    def rebond(self, i, p, v, motif, puis_passage=None):
        kind = self.U['element']
        d_entree = self.rng.uniform(0.14, 0.22) if puis_passage else None
        # avant un passage, la cible est l'entrée du passage (court vol), pas la note suivante
        cands, dt = self.candidats_rebond(i, p, v, motif, dt=d_entree)
        notes = []
        for (dx, dz, cote) in cands:
            q = p + np.array([dx, dz])
            vo = (q - p - 0.5 * np.array([0, -self.G]) * dt * dt) / dt
            dv = vo - v
            if np.hypot(*dv) < 0.3:
                continue
            n = unit(dv)
            vin_n = v @ n
            if vin_n >= -0.05:
                continue
            e = -(vo @ n) / vin_n
            if not (0.35 <= e <= 0.92):
                continue
            nz_min = 0.30 if kind in ('plaque', 'touche') else -0.05
            if n[1] < nz_min:
                continue
            sp = np.hypot(*vo)
            if not (0.5 <= sp <= 4.2):
                continue
            vin2 = vo + np.array([0, -self.G]) * dt
            if np.hypot(*vin2) > max(3.9, self.G * dt * 0.85):
                continue
            # haut de la parabole : pas de grand saut vers le haut (sauf blanc long sans passage : vrai saut)
            if vo[1] > 0 and vo[1] ** 2 / (2 * self.G) > max(0.14, 0.3 * self.G * (dt / 2) ** 2 / 2):
                continue
            score = abs(e - 0.7) * 1.5 + max(0, np.hypot(*vin2) - 3.0) * 1.2
            if motif == 'colonnes':
                if abs(n[0]) < 0.3 or np.sign(n[0]) != -cote:
                    continue                           # parois : la normale pointe vers l'intérieur du couloir
                score += 2.0 * max(0, abs(n[1] - 0.35) - 0.15)
            else:
                score += 0.6 * max(0, abs(dx) - 0.35)
                score += 0.8 * max(0, vo[1])           # on préfère dévier la bille vers le bas que la relancer en l'air
            x_axe = self.mode[2].get('x0', 0.0) if self.mode else 0.0
            score += 0.8 * max(0, abs(q[0] - x_axe) - 0.7)
            score += self.rng.uniform(0, 0.5)
            notes.append((score, q, vo, n, e, cote))
        notes.sort(key=lambda z: z[0])
        for (score, q, vo, n, e, cote) in notes[:6]:
            et = self._etat()
            ident = f'el{i}'
            beta = math.radians(self.rng.uniform(-30, 30)) if kind == 'capsule' else 0.0
            c, emp = self.empreinte_element(kind, p, n, self.T[i], ident, beta)
            if not self.place_libre(emp):
                continue
            t1 = self.T[i + 1] if i + 1 < len(self.T) else self.T[i] + 0.5
            if puis_passage:
                te = self.T[i] + d_entree      # court vol de la touche à l'entrée du passage
                T, P, V = self.vol(p, vo, self.T[i], te)
            else:
                T, P, V = self.vol(p, vo, self.T[i], t1)
            if not self.libre(T[1:], P[1:], ignorer=(ident,)):
                continue
            self.obst.extend(emp)
            self.ajouter_traj(T, P, V, 'vol')
            self.elements.append({'id': ident, 'type': kind, 'x': float(c[0]), 'z': float(c[1]),
                                  'nx': float(n[0]), 'nz': float(n[1]), 'beta': beta, 'contact': i,
                                  'dims': dict(self.U[kind]),
                                  't': self.T[i], 'couleur': self.couleur(i), 'motif': motif,
                                  'groupe': self.groupe})
            self.evts.append({'i': i, 't': self.T[i], 'type': 'rebond', 'element': ident, 'x': float(p[0]),
                              'z': float(p[1]), 'nx': float(n[0]), 'nz': float(n[1]), 'e': float(e),
                              'v_avant': [float(v[0]), float(v[1])], 'v_apres': [float(vo[0]), float(vo[1])]})
            old_mode = self.mode
            if self.mode:
                nm, rest, data = self.mode
                data = dict(data); data['cote'] = cote
                if motif == 'colonnes' and 'xc' in self.mode[2]:
                    data['xc'] = self.mode[2]['xc']
                self.mode = (nm, rest - 1, data)
            try:
                if puis_passage:
                    ok = self.piste(puis_passage, P[-1], V[-1], te, i_premier=i + 1, note_a_l_entree=False,
                                    sans_note=True)
                else:
                    ok = self.suite(i + 1, q, vo + np.array([0, -self.G]) * (t1 - self.T[i]))
                if ok:
                    return True
            except Echec:
                pass
            self._restaurer(et)
            self.mode = old_mode
        return False

    @property
    def groupe(self):
        return self.n_modes

    # ------------------------------------------------------------------ pistes (rail, clavier, plateforme, tube)
    def atterrir(self, i, p, v, genre):
        return self.piste(genre, p, v, self.T[i], i_premier=i, note_a_l_entree=True)

    def programme(self, genre, phi0, d):
        """les pièces de la courbe, selon le genre ; la pièce 'souple' (indice) est celle dont on règle la longueur"""
        R = self.rng
        if genre == 'rail':
            return [(R.uniform(0.2, 0.4), -R.uniform(0, 6)), (R.uniform(0.2, 0.32), R.uniform(18, 34))], 0, 1
        if genre == 'plateforme':
            return [(R.uniform(0.2, 0.4), -R.uniform(0, 5)), (R.uniform(0.2, 0.32), R.uniform(18, 32))], 0, 1
        if genre == 'clavier':
            pente = R.uniform(-4, 3)
            return [(0.12, pente), (R.uniform(0.8, 1.5), pente)], 1, 1
        if genre == 'tube':
            famille = R.choice(['vague', 'serpentin', 'u', 'serpentin', 'vague', 'droit'])
            if famille == 'droit':
                p = [(0.18, -R.uniform(8, 14)), (R.uniform(0.9, 1.4), -R.uniform(8, 14))]
            elif famille == 'vague':
                p = [(0.4, -R.uniform(30, 45)), (0.4, R.uniform(10, 20)), (0.45, -R.uniform(35, 50)),
                     (0.4, R.uniform(5, 15)), (0.45, -R.uniform(35, 50)), (0.8, -R.uniform(10, 20))]
            elif famille == 'u':
                p = [(0.25, -R.uniform(60, 80)), (0.4, -R.uniform(0, 8)), (0.35, R.uniform(15, 30)),
                     (0.7, -R.uniform(15, 30))]
            else:
                a = -R.uniform(10, 20); b = -180 - a
                p = [(0.25, a), (R.uniform(0.15, 0.3), a), (0.7, b), (R.uniform(0.15, 0.3), b), (0.7, a),
                     (R.uniform(0.15, 0.3), a), (0.7, b), (0.8, b)]
            return p, len(p) - 1, len(p) - 1
        raise ValueError(genre)

    def piste(self, genre, p, v, t_entree, i_premier, note_a_l_entree, depart=False, sans_note=False):
        """la bille entre sur une piste en p (vitesse v) à t_entree ; les notes i_premier.. deviennent des repères"""
        R = self.rng
        a, b = self.U.get('notes_' + genre, NOTES_PAR_PISTE[genre])
        for essai in range(6):
            if sans_note:
                # passage dans un blanc : aucune note pendant le passage ; sortie à temps pour la note suivante
                dern = i_premier - 1
                t_dern = t_entree
                t_suiv = self.T[i_premier] if i_premier < len(self.T) else t_entree + 2.0
                t_sortie = t_suiv - R.uniform(0.15, 0.26)
                if t_sortie - t_entree < 0.3:
                    return False
            else:
                nb = R.randint(a, b)
                # notes jouées sur la piste : i_premier (atterrissage) puis les suivantes (repères)
                dern = i_premier + nb - 1
                if dern >= len(self.T):
                    dern = len(self.T) - 1
                if dern < i_premier and note_a_l_entree:
                    return False
                t_dern = self.T[dern] if dern >= i_premier else t_entree
                t_suiv = self.T[dern + 1] if dern + 1 < len(self.T) else t_dern + 0.5
                t_sortie = t_dern + R.uniform(0.3, 0.55) * (t_suiv - t_dern)
            sp = float(np.hypot(*v))
            if genre == 'tube' or depart:
                d = 1 if v[0] >= 0 else -1
                phi0 = math.degrees(math.atan2(v[1], abs(v[0]))) if sp > 1e-6 else -10
                v0 = max(sp, 0.35)
            else:
                d = 1 if v[0] >= 0 else -1
                if abs(v[0]) < 0.25:
                    d = 1 if p[0] < 0 else -1
                phi_in = math.degrees(math.atan2(v[1], d * v[0]))
                phi0 = max(-40.0, min(-8.0, phi_in + R.uniform(0, 12)))
                defl = abs(phi_in - phi0)
                if defl > 62:
                    self.raisons[genre + ':angle'] += 1
                    continue
                v0 = sp * math.cos(math.radians(defl)) * 0.78   # le glissement au contact passe en rotation (5/7 pour une sphère pleine)
                if v0 < 0.3:
                    continue
            if depart:
                phi0 = -R.uniform(18, 28) if genre != 'tube' else -R.uniform(8, 12)
                v0 = 0.3 if genre != 'tube' else 0.6
            pieces, souple, fin_idx = self.programme(genre, phi0, d)
            if depart and genre != 'tube':
                # au départ, la bille est lâchée en haut d'une descente franche qui l'élance
                phi0 = -R.uniform(30, 38)
                pieces = [(R.uniform(0.4, 0.55), phi0)] + pieces
                souple += 1; fin_idx += 1
            ouvert = genre != 'tube'
            # à rebours : on règle la longueur de la pièce souple pour que la bille quitte la piste au bon moment
            ok = False
            if genre == 'tube':
                for it in range(8):
                    total = sum(L for L, _ in pieces)
                    S, X, Z, TX, TZ = self.courbe(p, pieces + [(3.0, pieces[-1][1])], phi0, d)
                    try:
                        Tt, Ss, P, V = self.rouler(S, X, Z, TX, TZ, v0, t_entree, t_sortie, ouvert)
                    except Echec:
                        break
                    if Tt[-1] < t_sortie - 1e-6:
                        break
                    s_sortie = Ss[-1]
                    debut_fin = sum(L for L, _ in pieces[:fin_idx])
                    if s_sortie <= total + 0.5 and s_sortie >= debut_fin * 0.6:
                        ok = True; break
                    Ls = max(0.15, pieces[souple][0] + (s_sortie - total) * 0.9)
                    pieces[souple] = (Ls, pieces[souple][1])
            elif souple == fin_idx:          # clavier : piste droite, coupée là où la bille doit la quitter
                S, X, Z, TX, TZ = self.courbe(p, pieces[:-1] + [(6.0, pieces[-1][1])], phi0, d)
                try:
                    Tt, Ss, P, V = self.rouler(S, X, Z, TX, TZ, v0, t_entree, t_sortie, ouvert)
                    ok = Tt[-1] >= t_sortie - 1e-6
                except Echec:
                    ok = False
            else:                            # rail, plateforme : la sortie se fait sur la remontée finale
                t_lim = t_suiv - 0.13
                t_vise = t_dern + 0.4 * (t_suiv - t_dern)
                meilleur = None
                for L1 in [0.04 * k for k in range(1, 50)]:
                    pc = list(pieces); pc[souple] = (L1, pc[souple][1])
                    debut_fin = sum(L for L, _ in pc[:fin_idx]); L_fin = pc[fin_idx][0]
                    s_cible = debut_fin + 0.75 * L_fin
                    S, X, Z, TX, TZ = self.courbe(p, pc + [(1.0, pc[-1][1])], phi0, d)
                    try:
                        Tt, Ss, P, V = self.rouler(S, X, Z, TX, TZ, v0, t_entree, t_lim, ouvert)
                    except Echec:
                        continue
                    if Ss[-1] < s_cible:
                        continue
                    k = int(np.searchsorted(Ss, s_cible))
                    t_x = Tt[k]
                    if t_x <= t_dern + 0.06:
                        continue              # trop tôt : une piste plus longue fera sortir plus tard
                    if meilleur is None or abs(t_x - t_vise) < abs(meilleur[0] - t_vise):
                        meilleur = (t_x, pc, k, (S, X, Z, TX, TZ), (Tt, Ss, P, V))
                if meilleur is not None:
                    t_x, pieces, k, (S, X, Z, TX, TZ), (Tt, Ss, P, V) = meilleur
                    Tt, Ss, P, V = Tt[:k + 1], Ss[:k + 1], P[:k + 1], V[:k + 1]
                    ok = True
            if not ok:
                self.raisons[genre + ':longueur'] += 1
                continue
            # la piste réelle s'arrête là où la bille la quitte
            s_fin = Ss[-1]
            garder = S <= s_fin + 1e-9
            Sx, Xx, Zx, TXx, TZx = S[garder], X[garder], Z[garder], TX[garder], TZ[garder]
            sgn = np.sign(TX[np.searchsorted(S, np.minimum(Ss, S[-1]))])
            sgn[sgn == 0] = 1
            normales = np.stack([-np.interp(Ss, S, TZ) * sgn, np.interp(Ss, S, TX) * sgn], 1)
            # repères : instants des notes pendant le roulement
            reperes = []
            for j in range(i_premier, dern + 1):
                tj = self.T[j]
                sj = float(np.interp(tj, Tt, Ss)) if tj > Tt[0] else 0.0
                reperes.append((j, tj, sj))
            ident = f'{genre}{i_premier}_{len(self.elements)}'
            # empreinte 2D de la piste (surface sous la bille, ou paroi du tube)
            emp = self.empreinte_piste(genre, Sx, Xx, Zx, TXx, TZx, t_entree, Tt[-1], ident,
                                       marge_entree=min(0.35, 0.3 / max(v0, 0.5)), marge_sortie=min(0.35, 0.3 / max(V[-1] @ V[-1], 0.25) ** 0.5))
            if not self.place_libre(emp):
                self.raisons[genre + ':place'] += 1
                continue
            if not self.libre(Tt[1:], P[1:], ignorer=(ident,)):
                self.raisons[genre + ':roule'] += 1
                continue
            # vol de sortie jusqu'à la note suivante
            t_next = self.T[dern + 1] if dern + 1 < len(self.T) else t_dern + 2.5
            Tv, Pv, Vv = self.vol(P[-1], V[-1], Tt[-1], t_next)
            if not self.libre(Tv[1:], Pv[1:], ignorer=(ident,)):
                self.raisons[genre + ':vol'] += 1
                continue
            if genre != 'tube' and Vv[-1][1] > 0.5:
                self.raisons[genre + ':remonte'] += 1
                continue
            et = self._etat()
            self.obst.extend(emp)
            if not self.libre(Tv[1:], Pv[1:], ignorer=()):
                # la sortie ne doit pas recouper la piste elle-même
                self._restaurer(et); continue
            self.ajouter_traj(Tt, P, V, genre, normales)
            self.ajouter_traj(Tv, Pv, Vv, 'vol')
            self.elements.append({'id': ident, 'type': genre, 'points': np.stack([Xx, Zx], 1).round(5).tolist(),
                                  'abscisses': Sx.round(5).tolist(), 't_entree': t_entree, 't_sortie': float(Tt[-1]),
                                  'reperes': [{'contact': j, 't': tj, 's': sj, 'couleur': self.couleur(j)}
                                              for (j, tj, sj) in reperes],
                                  'roulement': {'t': Tt[::8].round(5).tolist(), 's': Ss[::8].round(5).tolist()},
                                  'couleur': self.couleur(i_premier) if i_premier < len(self.T) else 0,
                                  'R': self.U.get('tube', {}).get('R'),
                                  'groupe': self.groupe, 'depart': depart})
            for (j, tj, sj) in reperes:
                xj = float(np.interp(sj, Sx, Xx)); zj = float(np.interp(sj, Sx, Zx))
                self.evts.append({'i': j, 't': tj, 'type': 'atterrissage' if (j == i_premier and note_a_l_entree)
                                  else 'repere', 'element': ident, 'x': xj, 'z': zj, 's': sj})
            old_mode = self.mode
            self.mode = None
            try:
                if dern + 1 >= len(self.T):
                    return True
                if self.suite(dern + 1, Pv[-1], Vv[-1]):
                    return True
            except Echec:
                pass
            self._restaurer(et)
            self.mode = old_mode
        return False

    def empreinte_piste(self, genre, S, X, Z, TX, TZ, t0, t1, ident, marge_entree=0.12, marge_sortie=0.12):
        pas = max(1, len(S) // 40)
        idx = list(range(0, len(S), pas)) + [len(S) - 1]
        sgn = np.sign(TX[idx]); sgn[sgn == 0] = 1
        N = np.stack([-TZ[idx] * sgn, TX[idx] * sgn], 1)
        C = np.stack([X[idx], Z[idx]], 1)
        if genre == 'tube':
            rad = self.U['tube']['R'] + 0.006
            pts = C
            return [{'A': pts[k], 'B': pts[k + 1], 'rad': rad, 't0': t0 - marge_entree, 't1': t1 + marge_sortie,
                     'id': ident} for k in range(len(pts) - 1)]
        else:
            ep = {'rail': 0.02, 'clavier': 0.02, 'plateforme': 0.05}[genre]
            pts = C - N * (self.r + ep / 2)
            rad = ep / 2
            marge = 0.03
        return [{'A': pts[k], 'B': pts[k + 1], 'rad': rad, 't0': t0 - marge, 't1': t1 + marge, 'id': ident}
                for k in range(len(pts) - 1)]

    # ------------------------------------------------------------------ résultat
    def resultat(self, fps=30, duree=None):
        T = np.concatenate([s['T'] for s in self.traj]); P = np.concatenate([s['P'] for s in self.traj])
        V = np.concatenate([s['V'] for s in self.traj])
        W = []
        w = 0.0
        for s in self.traj:
            if s['W'] is not None:
                W.append(s['W']); w = float(s['W'][-1])
            else:
                W.append(np.full(len(s['T']), w))
        # au rebond, la rotation change : on prend la valeur imposée par la nouvelle vitesse (adhérence partielle)
        W = np.concatenate(W)
        ordre = np.argsort(T, kind='stable')
        T, P, V, W = T[ordre], P[ordre], V[ordre], W[ordre]
        Tu, iu = np.unique(T, return_index=True)
        T, P, V, W = Tu, P[iu], V[iu], W[iu]
        # rotation au rebond : progressive sur 3 centièmes de seconde
        for ev in self.evts:
            if ev['type'] == 'rebond':
                n = np.array([ev['nx'], ev['nz']]); vo = np.array(ev['v_apres'])
                w_new = (n[1] * vo[0] - n[0] * vo[1]) / self.r
                m = T > ev['t']
                prochain = [e['t'] for e in self.evts if e['t'] > ev['t'] + 1e-6]
                if prochain:
                    m &= T < min(prochain)
                W[m] = 0.4 * W[m] + 0.6 * w_new
        fin = duree if duree else T[-1]
        nf = int(math.floor(fin * fps)) + 1
        tf = np.arange(nf) / fps
        x = np.interp(tf, T, P[:, 0]); z = np.interp(tf, T, P[:, 1])
        # angle de rotation (autour de y) intégré finement
        ang = np.concatenate([[0], np.cumsum(0.5 * (W[1:] + W[:-1]) * np.diff(T))])
        rot = np.interp(tf, T, ang)
        vx = np.interp(tf, T, V[:, 0]); vz = np.interp(tf, T, V[:, 1])
        return {'fps': fps, 'rayon': self.r, 'gravite': self.G, 'univers': self.num_univers, 'graine': self.graine,
                'bille': {'x': x.round(5).tolist(), 'z': z.round(5).tolist(), 'rot': rot.round(5).tolist(),
                          'vx': vx.round(4).tolist(), 'vz': vz.round(4).tolist()},
                'trajectoire_fine': {'t': T[::2].round(5).tolist(), 'x': P[::2, 0].round(5).tolist(),
                                     'z': P[::2, 1].round(5).tolist()},
                'elements': self.elements, 'contacts': sorted(self.evts, key=lambda e: e['t']),
                'notes_contacts': [{'i': c['i'], 't': c['t'], 'notes': c['notes']} for c in self.c]}


def _json(o):
    if isinstance(o, np.ndarray):
        return o.tolist()
    if isinstance(o, (np.floating,)):
        return float(o)
    if isinstance(o, (np.integer,)):
        return int(o)
    raise TypeError(type(o))


def calculer(contacts, univers, graine, fps=30, duree=None, **k):
    pl = Planificateur(contacts, univers, graine, **k)
    pl.planifier()
    return pl.resultat(fps, duree), pl
