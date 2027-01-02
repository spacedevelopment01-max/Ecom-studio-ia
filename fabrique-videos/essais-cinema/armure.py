"""Une armure sans articulations à qui on en donne : os posés à la main, chaque plaque reste rigide, le tissu plie, les mains se ferment sur la poignée, et de vrais gestes enregistrés l'animent."""
from commun import *
from voir import charge
from geste import Geste
MI = np.diag([-1., 1, 1])
def vers(a, b):
    """la plus petite rotation qui amène a sur b"""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / max(1e-6, 1 + c)
def yaw(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
# os : (parent, articulation enregistrée, articulation suivante)
OS = {'bassin': (None, 'Hips', None), 'ventre': ('bassin', 'LowerBack', None), 'torse': ('ventre', 'Spine1', None), 'tete': ('torse', 'Head', None)}
for c, k in (('g', 'Left'), ('d', 'Right')): OS.update({'bras' + c: ('torse', k + 'Arm', k + 'ForeArm'), 'avant' + c: ('bras' + c, k + 'ForeArm', k + 'Hand'), 'main' + c: ('avant' + c, k + 'Hand', None), 'cuisse' + c: ('bassin', k + 'UpLeg', k + 'Leg'), 'tibia' + c: ('cuisse' + c, k + 'Leg', k + 'Foot'), 'pied' + c: ('tibia' + c, k + 'Foot', None)})
RAYON = dict(bassin=.15, ventre=.15, torse=.16, tete=.13, bras=.065, avant=.055, main=.05, cuisse=.10, tibia=.075, pied=.07)
CHEV = dict(nom='chevalier2', haut=1.90, pts=dict(hanche=(.10, .02, .94), genou=(.115, .0, .545), cheville=(.165, .08, .11), orteil=(.20, -.12, .03), epaule=(.215, .06, 1.47), coude=(.315, .09, 1.19), poignet=(.35, .0, 1.0), paume=(.345, -.045, .925), doigts=(.30, -.07, .81), cou=(0, .03, 1.57), ventre=(0, .02, 1.05), torse=(0, .02, 1.22)))
SAMO = dict(nom='samourai', haut=1.86, dy=.222, sans=['sword'], pts=dict(hanche=(.09, .0, .88), genou=(.115, -.01, .50), cheville=(.135, .03, .12), orteil=(.14, -.12, .02), epaule=(.195, .02, 1.44), coude=(.315, .03, 1.15), poignet=(.42, .0, .935), paume=(.43, -.01, .855), doigts=(.44, -.02, .755), cou=(0, .02, 1.56), ventre=(0, .01, 1.02), torse=(0, .01, 1.2)))
class Armure:
    def __init__(s, F, souple=.035):
        P = {k: np.array(v, float) for k, v in F['pts'].items()}; s.P = P; gd = lambda k, c: P[k] * (np.array([1, 1, 1]) if c == 'g' else np.array([-1, 1, 1])); s.t, s.b = {}, {}   # tête et bout de chaque os, au repos
        s.t.update(bassin=(P['hanche'] * [0, 1, 1]), ventre=P['ventre'], torse=P['torse'], tete=P['cou']); s.b.update(bassin=P['ventre'], ventre=P['torse'], torse=P['cou'], tete=P['cou'] + [0, 0, .26])
        for c in 'gd':
            for o, a, b in (('bras', 'epaule', 'coude'), ('avant', 'coude', 'poignet'), ('main', 'poignet', 'doigts'), ('cuisse', 'hanche', 'genou'), ('tibia', 'genou', 'cheville'), ('pied', 'cheville', 'orteil')): s.t[o + c] = gd(a, c); s.b[o + c] = gd(b, c)
        s.os = list(OS); R = [o for o in charge(F['nom']) if o.type == 'MESH']; bpy.context.view_layer.update(); garde = []
        for o in R:
            if any(q in o.name for q in F.get('sans', [])): D.objects.remove(o); continue
            n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', a); M = np.array(o.matrix_world); garde.append([o, a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]])
        A = np.concatenate([v for _, v in garde]); lo, hi = A.min(0), A.max(0); e = F['haut'] / (hi[2] - lo[2]); c = np.array([(lo[0] + hi[0]) / 2, 0 if 'dy' in F else (lo[1] + hi[1]) / 2, lo[2]]); s.obj = []
        for o, v in garde:
            v = (v - c) * e
            s.obj.append([o, v])
        if 'dy' in F: m = np.concatenate([v for _, v in s.obj]); t = m[(m[:, 2] > 1.1) & (m[:, 2] < 1.4) & (np.abs(m[:, 0]) < .1)]; dy = (t[:, 1].min() + t[:, 1].max()) / 2; [q.__setitem__(1, q[1] - [0, dy, 0]) for q in s.obj]
        s.prise = {c: s.poing(c) for c in 'gd'}
        for q in s.obj:
            o, v = q; w = s.poids(o, v, souple); v = s.ferme(v, w); w3 = np.argsort(-w, 1)[:, :4]; q[1] = v; ww = np.take_along_axis(w, w3, 1); q += [w3, (ww / ww.sum(1, keepdims=True)).astype(np.float32)]; o.parent = None; o.matrix_world = Matrix(); bouge(o, v)
            o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(42))
    def morceaux(s, o, v):
        """les morceaux séparés d'un maillage (les points doublés par les textures sont recollés)"""
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
        n = len(v); _, u = np.unique(np.round(v * 4000).astype(np.int64), axis=0, return_inverse=True); u = u.ravel(); ed = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', ed); ed = u[ed.reshape(-1, 2)]; m = u.max() + 1; _, L = cc(coo_matrix((np.ones(len(ed)), (ed[:, 0], ed[:, 1])), shape=(m, m)), False); return L[u]
    def poids(s, o, v, souple):
        d = np.zeros((len(v), len(s.os)))
        for k, n in enumerate(s.os):
            a, b = s.t[n], s.b[n]; ab = b - a; u = np.clip((v - a) @ ab / (ab @ ab), 0, 1); d[:, k] = np.linalg.norm(v - a - u[:, None] * ab, axis=1) / RAYON[n[:-1] if n[:-1] in RAYON else n]
            if n[-1] in 'gd' and n not in ('bassin',): d[:, k] += np.where((v[:, 0] < -.01) == (n[-1] == 'g'), 3, 0)   # jamais l'autre côté
        x = np.abs(v[:, 0])
        for k, n in enumerate(s.os): d[:, k] += np.where(x < .245, 3, 0) * (n[:-1] in ('avant', 'main')) + np.where(x < .165, 3, 0) * (n[:-1] == 'bras') + np.where(v[:, 2] > s.t['tete'][2] + .045, 0 if n == 'tete' else 4, 0)
        # le bas du torse ne suit pas les mains qui pendent à côté, et les mains ne suivent pas les hanches
        m = d.min(1, keepdims=True); w = np.exp(-(d - m) / (souple / .07)); w[w < .02] = 0; L = s.morceaux(o, v); n = L.max() + 1; cpt = np.bincount(L, minlength=n); lo = np.full((n, 3), 9.); hi = -lo
        for a in range(3): np.minimum.at(lo[:, a], L, v[:, a]); np.maximum.at(hi[:, a], L, v[:, a])
        ta = np.linalg.norm(hi - lo, axis=1); W = np.stack([np.bincount(L, w[:, k] / w.sum(1), n) for k in range(len(s.os))], 1) / np.maximum(cpt, 1)[:, None]; rig = (ta < .46)[L]; g = W.argmax(1); w[rig] = 0; w[np.where(rig)[0], g[L[rig]]] = 1; return w
    def poing(s, c):
        """repère de la main : doigts (f), creux de la paume (n), sens de la lame (a)"""
        sg = 1 if c == 'g' else -1; f = s.b['main' + c] - s.t['main' + c]; f /= np.linalg.norm(f); n = np.array([-sg, 0, 0.]); n -= f * (n @ f); n /= np.linalg.norm(n); a = np.cross(f, n) * sg; a = a if a[1] < 0 else -a; p = s.P['paume'] * [sg, 1, 1]; return f, n, a, p
    def ferme(s, v, w, r=.030):
        v = v.copy()
        for c in 'gd':
            f, n, a, p = s.prise[c]; k = w[:, s.os.index('main' + c)] > .5; x = v[k] - p; u = x @ f; d = x @ n; q = x @ a; rr = np.maximum(r - d, .008); ph = np.clip(u / (r + .008), 0, 4.0); b = u > 0; y = np.where(b[:, None], f * (rr * np.sin(ph))[:, None] + n * (r - rr * np.cos(ph))[:, None] + a * q[:, None], x); v[k] = p + y
        return v
    def pose(s, G, t, ou=(0, 0), cap=0., miroir=True, haut=0., penche=0.):
        """met l'armure dans la posture du geste G à l'instant t ; rend la poignée : (place de la garde, sens de la lame, côté du tranchant)"""
        R, P = G.a(t); Y = yaw(cap); H = P[0].copy(); H[:2] -= G.P[G.n // 2, 0, :2]; e = s.t['bassin'][2] / .985; M = MI if miroir else np.eye(3); H = Y @ (M @ H) * e + np.array([*ou, haut]); O, J = {}, {}
        for n in s.os:
            pa, j, su = OS[n]; jj = j
            if miroir: ec = lambda q: q.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right'); jj = ec(j); su2 = ec(su) if su else None
            else: su2 = su
            g = M @ R[G.ix[jj]] @ M
            if su2: g = g @ vers(s.b[n] - s.t[n], M @ G.off[G.ix[su2]])
            if n == 'tete': U_, _, V_ = np.linalg.svd(.38 * g + .62 * np.eye(3)); g = U_ @ V_   # il garde l'autre à l'œil
            O[n] = Y @ g; J[n] = H if pa is None else J[pa] + O[pa] @ (s.t[n] - s.t[pa])
        s.J, s.O = J, O; W = {c: M @ P[G.ix[('Left' if c == ('d' if miroir else 'g') else 'Right') + 'Hand']] for c in 'gd'}; u = Y @ (W['d'] - W['g']); u /= np.linalg.norm(u); O0 = {c: O['main' + c] for c in 'gd'}
        for _ in range(3):
            pm = {}
            for c in 'gd': f, n, a, p = s.prise[c]; O['main' + c] = vers(O0[c] @ a, u) @ O0[c]; pm[c] = J['main' + c] + O['main' + c] @ (p + n * .030 - s.t['main' + c])
            x = pm['d'] - pm['g']; l = np.linalg.norm(x); u = u if l < .06 or x @ u < .5 * l else x / l
        bas = min(J['pied' + c][2] + (O['pied' + c] @ (s.b['pied' + c] - s.t['pied' + c]))[2] - s.b['pied' + c][2] for c in 'gd'); dz = np.array([0, 0, haut - bas])
        for n in J: J[n] = J[n] + dz
        pm = {c: p + dz for c, p in pm.items()}; s.main = pm; co = J['avantd']; e_ = pm['d'] - co; e_ -= u * (e_ @ u); e_ /= max(1e-6, np.linalg.norm(e_)); return pm['d'] + u * .055, u, e_
    def applique(s, dec=(0, 0, 0)):
        A = np.stack([s.O[n] for n in s.os]); B = np.stack([s.J[n] - s.O[n] @ s.t[n] for n in s.os]) + np.array(dec)
        for o, v, k, w in s.obj:
            r = np.zeros_like(v)
            for q in range(4): r += w[:, q, None] * (np.einsum('nij,nj->ni', A[k[:, q]], v) + B[k[:, q]])
            bouge(o, r)
def repere(p, u, e):
    """matrice d'une arme : lame suivant u, tranchant suivant e, garde en p"""
    n = np.cross(u, e); return Matrix(((e[0], n[0], u[0], p[0]), (e[1], n[1], u[1], p[1]), (e[2], n[2], u[2], p[2]), (0, 0, 0, 1)))
