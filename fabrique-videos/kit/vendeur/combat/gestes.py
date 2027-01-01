# De vrais mouvements captés sur des personnes (université Carnegie Mellon, libres d'emploi) → les rotations de nos os, 30 fois par seconde.
# python gestes.py <dossier bvh> <corps3.npz> <choix.json> <sortie gestes.bin>   choix : {nom: [fichier, debut, fin]} en secondes
import sys, json, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from paquet import ecrire
S = np.load(sys.argv[2], allow_pickle=True); noms = [str(x) for x in S['noms']]; J = {n: S['athlete_J'][i] for i, n in enumerate(noms)}; B = {n: S['athlete_B'][i] for i, n in enumerate(noms)}
LIEN = {'bassin': 'Hips', 'ventre': 'LowerBack', 'dos': 'Spine', 'torse': 'Spine1', 'cou': 'Neck1', 'tete': 'Head'}
for c, C in (('g', 'Left'), ('d', 'Right')): LIEN.update({f'clav.{c}': C + 'Shoulder', f'bras.{c}': C + 'Arm', f'avant.{c}': C + 'ForeArm', f'main.{c}': C + 'Hand', f'cuisse.{c}': C + 'UpLeg', f'tibia.{c}': C + 'Leg', f'pied.{c}': C + 'Foot', f'orteil.{c}': C + 'ToeBase'})
OS = list(LIEN)
def lire(f):
    t = open(f).read().split(); i = 0; N, P, O, Cn, pile = [], [], [], [], []; bout = {}
    while t[i] != 'MOTION':
        if t[i] in ('ROOT', 'JOINT'): N.append(t[i + 1]); P.append(pile[-1] if pile else -1); cur = len(N) - 1; i += 2
        elif t[i] == 'End': cur = ('e', pile[-1]); i += 2
        elif t[i] == '{': pile.append(cur); i += 1
        elif t[i] == '}': pile.pop(); i += 1
        elif t[i] == 'OFFSET':
            o = np.array(t[i + 1:i + 4], float)
            if isinstance(cur, tuple): bout[cur[1]] = o
            else: O.append(o)
            i += 4
        elif t[i] == 'CHANNELS': n = int(t[i + 1]); Cn.append(t[i + 2:i + 2 + n]); i += 2 + n
        else: i += 1
    nf = int(t[i + 2]); dt = float(t[i + 5]); D = np.array(t[i + 6:], float).reshape(nf, -1); return N, P, O, Cn, bout, dt, D
def rot(a, v): c, s = np.cos(np.radians(v)), np.sin(np.radians(v)); z, u = np.zeros_like(c), np.ones_like(c); m = {'X': [u, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, u, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, u]}[a]; return np.stack(m, -1).reshape(-1, 3, 3)
def chaine(N, P, O, Cn, bout, D):
    n = len(D); G, X, k = [], [], 0
    for j in range(len(N)):
        R = np.tile(np.eye(3), (n, 1, 1)); p = np.tile(O[j], (n, 1)).astype(float)
        for c in Cn[j]:
            if c.endswith('position'): p[:, 'XYZ'.index(c[0])] += D[:, k]
            else: R = R @ rot(c[0], D[:, k])
            k += 1
        if P[j] < 0: G.append(R); X.append(p)
        else: G.append(G[P[j]] @ R); X.append(X[P[j]] + (G[P[j]] @ p[:, :, None])[:, :, 0])
    return G, X, {j: X[j] + (G[j] @ o) for j, o in bout.items()}
def mini(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def quat(R):
    q = np.zeros((len(R), 4)); q[:, 3] = np.sqrt(np.maximum(0, 1 + R[:, 0, 0] + R[:, 1, 1] + R[:, 2, 2])) / 2; q[:, 0] = np.sqrt(np.maximum(0, 1 + R[:, 0, 0] - R[:, 1, 1] - R[:, 2, 2])) / 2; q[:, 1] = np.sqrt(np.maximum(0, 1 - R[:, 0, 0] + R[:, 1, 1] - R[:, 2, 2])) / 2; q[:, 2] = np.sqrt(np.maximum(0, 1 - R[:, 0, 0] - R[:, 1, 1] + R[:, 2, 2])) / 2
    m = q.argmax(1); r = np.arange(len(R)); d21, d02, d10 = R[:, 2, 1] - R[:, 1, 2], R[:, 0, 2] - R[:, 2, 0], R[:, 1, 0] - R[:, 0, 1]; s10, s20, s21 = R[:, 1, 0] + R[:, 0, 1], R[:, 2, 0] + R[:, 0, 2], R[:, 2, 1] + R[:, 1, 2]; sg = lambda x: np.where(x < 0, -1, 1)
    S_ = np.ones((len(R), 4)); a = m == 3; S_[a, 0], S_[a, 1], S_[a, 2] = sg(d21[a]), sg(d02[a]), sg(d10[a]); a = m == 0; S_[a, 3], S_[a, 1], S_[a, 2] = sg(d21[a]), sg(s10[a]), sg(s20[a]); a = m == 1; S_[a, 3], S_[a, 0], S_[a, 2] = sg(d02[a]), sg(s10[a]), sg(s21[a]); a = m == 2; S_[a, 3], S_[a, 0], S_[a, 1] = sg(d10[a]), sg(s20[a]), sg(s21[a]); q *= S_; q /= np.linalg.norm(q, axis=1, keepdims=True)
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q
choix = json.load(open(sys.argv[3])); T, I = {}, {}; memo = {}
for nom, (f, a, b, *ref) in choix.items():
    if f not in memo: memo[f] = lire(f'{sys.argv[1]}/{f}.bvh')
    N, P, O, Cn, bout, dt, D = memo[f]; nf = len(D); b = min(b if b else 1e9, (nf - 1) * dt); ti = np.arange(a, b, 1 / 30); k = np.clip(np.round(ti / dt).astype(int), 1, nf - 1); G, X, Bo = chaine(N, P, O, Cn, bout, D[np.r_[0, k]])
    ix = {n: N.index(s) for n, s in LIEN.items()}; fils = lambda j: next((X[c][0] for c in range(len(N)) if P[c] == j and 'Thumb' not in N[c]), Bo[j][0] if j in Bo else None); Q = []
    for n in OS:
        j = ix[n]; dl = G[j][1:] @ G[j][0].T; A = np.eye(3)
        if n[:-2] in ('bras', 'avant', 'main', 'cuisse', 'tibia'): vs = fils(j); vs = None if vs is None else vs - X[j][0]; vs = X[j][0] - X[P[j]][0] if vs is None or np.linalg.norm(vs) < 1e-4 else vs; A = mini(B[n] - J[n], vs)
        elif n[:-2] in ('pied', 'orteil'): u, v = B[n] - J[n], fils(j) - X[j][0]; A = mini(np.array([u[0], 0, u[2]]), np.array([v[0], 0, v[2]]))
        elif n[:-2] == 'clav': A = np.eye(3)
        Q.append(dl @ A)
    e = J['bassin'][1] / (X[0][0][1] - min(X[ix['orteil.g']][0][1], X[ix['orteil.d']][0][1])) if 0 else (J['cuisse.g'][1] - J['pied.g'][1]) / (X[ix['cuisse.g']][0][1] - X[ix['pied.g']][0][1]); H = X[0][1:] * e
    # la hauteur : le point le plus bas des pieds touche le sol (dixième centile : il peut sauter ou tomber)
    bas = np.min([X[ix[p]][1:, 1] * e - J[p][1] for p in ('pied.g', 'pied.d')] + [X[ix[p]][1:, 1] * e - J[p][1] for p in ('orteil.g', 'orteil.d')], 0); H[:, 1] -= np.percentile(bas, 10) if len(bas) > 3 else 0; H[:, 1] += J['bassin'][1] - J['bassin'][1]; off = J['bassin'] * 0
    # il regarde droit devant lui (vers +z) à l'instant de référence, et il en part
    r = min(len(H) - 1, int((ref[0] if ref else 0) * 30)); fa = Q[0][r] @ np.array([0, 0, 1.]); ya = -np.arctan2(fa[0], fa[2]) + (np.radians(ref[1]) if len(ref) > 1 else 0); Y = np.array([[np.cos(ya), 0, np.sin(ya)], [0, 1, 0], [-np.sin(ya), 0, np.cos(ya)]]); Q = [quat(Y @ q) for q in Q]; H = H @ Y.T
    H[:, [0, 2]] -= H[r, [0, 2]]; T[nom + '_q'] = (np.round(np.stack(Q, 1) * 32767), 'i2'); T[nom + '_p'] = (H, 'f4'); I[nom] = dict(n=len(H), f=f)
print(ecrire(sys.argv[4], T, dict(os=OS, gestes=I)) // 1024, 'Ko', {k: v['n'] for k, v in I.items()})
