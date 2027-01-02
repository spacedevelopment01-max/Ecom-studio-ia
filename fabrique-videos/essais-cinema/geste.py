"""De vrais gestes enregistrés sur de vraies personnes (Carnegie Mellon, libres d'usage) : lecture, puis mise sur une armure."""
import math, numpy as np
def tourne3(a, axe):
    c, s = np.cos(a), np.sin(a); z, u = np.zeros_like(c), np.ones_like(c); M = {'X': [u, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, u, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, u]}[axe]; return np.stack(M, -1).reshape(c.shape + (3, 3))
class Geste:
    """BVH : pour chaque articulation, l'orientation dans le monde et la position (en mètres, z vers le haut)"""
    def __init__(s, f):
        L = open(f).read().split('\n'); s.nom, s.par, s.off, can = [], [], [], []; pile = []; i = 0; fin = False
        while 'MOTION' not in L[i]:
            m = L[i].split(); i += 1
            if not m: continue
            if m[0] in ('ROOT', 'JOINT'): s.nom.append(m[1]); s.par.append(pile[-1] if pile else -1); s.off.append(None); can.append([]); cur = len(s.nom) - 1; fin = False
            elif m[0] == 'End': fin = True; cur = -2
            elif m[0] == '{': pile.append(cur)
            elif m[0] == '}': pile.pop(); fin = False
            elif m[0] == 'OFFSET':
                v = [float(x) for x in m[1:4]]
                if fin: s.bout = getattr(s, 'bout', {}); s.bout[pile[-2]] = v
                else: s.off[pile[-1]] = v
            elif m[0] == 'CHANNELS': can[pile[-1]] = m[2:]
        s.n = int(L[i + 1].split()[1]) if L[i].strip() == 'MOTION' else int(L[i].split()[1]); k = next(j for j in range(i, i + 5) if 'Frame Time' in L[j]); s.ips = round(1 / float(L[k].split()[2])); D = np.array([[float(x) for x in l.split()] for l in L[k + 1:] if l.strip()]); s.off = np.array(s.off); s.n = len(D); R = np.zeros((s.n, len(s.nom), 3, 3)); P = np.zeros((s.n, len(s.nom), 3)); c = 0
        for j, C in enumerate(can):
            r = np.broadcast_to(np.eye(3), (s.n, 3, 3)); p = np.broadcast_to(s.off[j], (s.n, 3)).copy()
            for q in C:
                v = D[:, c]; c += 1
                if q.endswith('position'): p['XYZ'.index(q[0]) if False else (slice(None), 'XYZ'.index(q[0]))] = v
                else: r = r @ tourne3(np.radians(v), q[0])
            a = s.par[j]; R[:, j] = r if a < 0 else R[:, a] @ r; P[:, j] = p if a < 0 else P[:, a] + np.einsum('nij,j->ni', R[:, a], s.off[j])
        # unités de Carnegie Mellon : 1 = 5,644 cm ; on passe de « y en haut » à « z en haut »
        B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]); e = .0254 / .45; s.R = B @ R @ B.T; s.P = P @ B.T * e; s.off = s.off @ B.T * e; s.ix = {n: i for i, n in enumerate(s.nom)}
    def a(s, t):
        """orientation et position à l'instant t (secondes), lissées entre deux mesures"""
        x = np.clip(t * s.ips, 0, s.n - 1.001); i = int(x); u = x - i; R = s.R[i] * (1 - u) + s.R[i + 1] * u; U, _, V = np.linalg.svd(R); return U @ V, s.P[i] * (1 - u) + s.P[i + 1] * u
