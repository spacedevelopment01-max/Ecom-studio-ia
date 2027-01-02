"""« La métamorphose » : un bloc gris devient un château de cinéma. Un mot, un changement, sans jamais couper. python metamorphose.py <images> <dossier>   (FINI=1 : la même caméra, mais tout est déjà là, pour l'écran partagé du début)"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from commun import *
DUREE = 15.0; T0, PAS = 3.0, .75; MOTS = ['Forme', 'Pierre', 'Terre', 'Herbe', 'Arbres', 'Eau', 'Ciel', 'Soleil', 'Brume', 'Feu']; QUAND = {m: T0 + PAS * k for k, m in enumerate(MOTS)}; FINALE = 10.5
from scipy.interpolate import PchipInterpolator as Courbe
T_ = [0, 1.5, 3, 5.5, 8, 10.5, 12.3, 13.8, 15]; AZ, LO, HA, VI, FO = (Courbe(T_, v) for v in ([-40, -33, -26, -13, 0, 12, 17, 15, 12], [176, 172, 168, 166, 164, 158, 128, 104, 94], [34, 33, 32, 30, 26, 19, 11, 10, 11], [19, 19, 20, 24, 27, 28, 32, 39, 44], [25, 25, 25, 25, 25, 25, 24, 22.5, 21.5]))
def vue(t): a, d = math.radians(float(AZ(t))), float(LO(t)); o = np.array([math.sin(a) * d, -math.cos(a) * d, float(HA(t))]) + tremble(t, .10); return o, np.array([0, 0, float(VI(t))]) + tremble(t + 9, .10), float(FO(t)), .035 * math.sin(t * .55)
PLAT = 13.0; TOURS = [(-31, -17, 5.2, 24), (-13, -31, 4.6, 21), (9, -33, 4.3, 23), (20, -29, 4.3, 23), (34, -8, 5.5, 27), (30, 21, 5., 24), (5, 32, 5.2, 26), (-27, 20, 5.6, 31)]; PONT = ((16, -31), (86, -150))
def torches():
    R = [(x + math.sin(a) * 0, y, PLAT + h + 1.2, 1.25) for (x, y, r, h), a in zip(TOURS[1:5], range(4))]; d = np.array(PONT[1]) - PONT[0]; L = np.linalg.norm(d); d = d / L; n = np.array([-d[1], d[0]])
    for k in range(7): R += [(*(np.array(PONT[0]) + d * (6 + k * 15.5) + n * s * 3.3), PLAT - .01 * 0 + 3.0, .75) for s in (-1, 1)]
    return R + [(9, -38.2, PLAT + 6, .8), (20, -34.2, PLAT + 6, .8)]
def part(t, mot, d=.7): return doux((t - QUAND[mot]) / d)
# ------------------------------------------------ le château
class Tas:
    def __init__(s): s.V, s.F, s.M = [], [], []
    def q(s, P, m): n = len(s.V); s.V += [tuple(p) for p in P]; s.F.append(tuple(range(n, n + len(P)))); s.M.append(m)
    def b(s, cx, cy, a, l, p, z0, z1, m, e=1.):
        """boîte tournée ; e : le haut plus étroit que le bas"""
        c, n = math.cos(a), math.sin(a); K = [(-l / 2, -p / 2), (l / 2, -p / 2), (l / 2, p / 2), (-l / 2, p / 2)]; A = [(cx + x * c - y * n, cy + x * n + y * c, z0) for x, y in K] + [(cx + (x * c - y * n) * e, cy + (x * n + y * c) * e, z1) for x, y in K]; [s.q([A[i] for i in f], m) for f in [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]]
    def r(s, cx, cy, P, m, n=44):
        a = np.arange(n) / n * TAU
        for (r0, z0), (r1, z1) in zip(P[:-1], P[1:]): [s.q([(cx + r0 * math.cos(a[j]), cy + r0 * math.sin(a[j]), z0), (cx + r0 * math.cos(a[(j + 1) % n]), cy + r0 * math.sin(a[(j + 1) % n]), z0), (cx + r1 * math.cos(a[(j + 1) % n]), cy + r1 * math.sin(a[(j + 1) % n]), z1), (cx + r1 * math.cos(a[j]), cy + r1 * math.sin(a[j]), z1)], m) for j in range(n)]
    def objet(s, nom, mats, p): o = objet(nom, s.V, s.F, parent=p, lisse=38); [o.data.materials.append(m) for m in mats]; o.data.polygons.foreach_set('material_index', np.array(s.M, np.int32)[:len(o.data.polygons)]); o.data.update(); return o
PIERRE, TOIT, VITRE, NOIR, CLAIR = range(5)
def fenetre(T, x, y, a, z, l=.9, h=2.2):
    """une fenêtre posée sur le mur : encadrement clair, arc, vitre ; a : vers où elle regarde"""
    c, n = math.cos(a), math.sin(a); u = (-n, c); P = [(-l / 2, 0), (l / 2, 0), (l / 2, h * .72), (l * .3, h * .9), (0, h), (-l * .3, h * .9), (-l / 2, h * .72)]; f = lambda k, e, s_=1.: [(x + u[0] * p * s_ + c * e, y + u[1] * p * s_ + n * e, z + h / 2 + (q - h / 2) * k) for p, q in P]; T.q(f(1.22, .06, 1.5), CLAIR); T.q(f(1., .10), VITRE); T.b(x + c * .12, y + n * .12, a + PI / 2, .09, .05, z, z + h * .95, NOIR); T.b(x + c * .14, y + n * .14, a + PI / 2, l * 1.9, .34, z - .34, z - .1, CLAIR)
def creneaux_rond(T, x, y, r, z, n): [T.b(x + math.cos(a) * r, y + math.sin(a) * r, a, .75, TAU * r / n * .58, z, z + 1.35, PIERRE) for a in np.arange(n) / n * TAU]
def tour(x, y, r, h, toit=True, g=0):
    T = Tas(); w = np.random.default_rng(g); k = r + .75; T.r(x, y, [(r * 1.28, -9), (r * 1.22, 0), (r * 1.04, 4.2), (r, 6), (r, h - 2.2), (k, h - .9), (k, h + .1), (k - .7, h + .1), (k - .7, h - .6), (0, h - .6)], PIERRE); T.r(x, y, [(r + .05, h * .55), (r + .22, h * .55 + .1), (r + .22, h * .55 + .45), (r + .02, h * .55 + .6)], CLAIR); creneaux_rond(T, x, y, k - .36, h + .1, max(10, int(k * 2.6)))
    for a in np.arange(int(k * 4.6)) / int(k * 4.6) * TAU: T.b(x + math.cos(a) * (r + .33), y + math.sin(a) * (r + .33), a, .8, .34, h - 2.1, h - .9, CLAIR)
    if toit: q = r * .86; H = r * 2.9; T.r(x, y, [(q, h - .6), (q, h + 2.1)], PIERRE); T.r(x, y, [(q + .55, h + 1.95), (q * .62, h + 2.1 + H * .42), (q * .22, h + 2.1 + H * .80), (.05, h + 2.1 + H)], TOIT); T.r(x, y, [(.10, h + 1.9 + H), (.06, h + 3.9 + H), (0, h + 3.9 + H)], NOIR, 8)
    for z in np.arange(8, h - 4, 5.2):
        a = w.uniform(0, TAU)
        for j in range(3): fenetre(T, x + math.cos(a + j * 2.1) * r, y + math.sin(a + j * 2.1) * r, a + j * 2.1, z + w.uniform(-1, 1), .7, 1.9)
    return T
def mur(p, q, h, porte=None):
    T = Tas(); p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); d /= L; a = math.atan2(d[1], d[0]); m = (p + q) / 2; n = np.array([d[1], -d[0]]); T.b(*m, a, L, 2.8, -9, h, PIERRE); T.b(*(m + n * 1.5), a, L, .5, h - 1.1, h + .0, CLAIR); k = int(L / 2.3)
    for i in range(k): T.b(*(p + d * (i + .5) * L / k + n * 1.25), a, L / k * .58, .7, h, h + 1.5, PIERRE)
    for i in range(int(L / .95)): T.b(*(p + d * (i + .5) * .95 + n * 1.5), a, .34, .8, h - 1.9, h - 1.1, CLAIR)
    for i in range(1, int(L / 7)): fenetre(T, *(p + d * i * 7 + n * 1.4), a - PI / 2, h * .55, .5, 1.7)
    return T
def maison(x, y, a, l, p, h, t, g=0, rangs=3):
    """un grand logis : pierre, hautes fenêtres, toit d'ardoise raide, lucarnes, cheminées"""
    T = Tas(); c, n = math.cos(a), math.sin(a); W = lambda u, v, z: (x + u * c - v * n, y + u * n + v * c, z); T.b(x, y, a, l, p, 0, h, PIERRE); T.b(x, y, a, l + .9, p + .9, h - .5, h + .1, CLAIR); e = .7; A = [W(-l / 2 - e, -p / 2 - e, h), W(l / 2 + e, -p / 2 - e, h), W(l / 2 + e, p / 2 + e, h), W(-l / 2 - e, p / 2 + e, h), W(-l / 2 + 1.5, 0, h + t), W(l / 2 - 1.5, 0, h + t)]; [T.q([A[i] for i in f], TOIT) for f in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4))]
    k = max(2, int(l / 3.6))
    for s_ in (-1, 1):
        for z in np.linspace(3, h - 4.4, rangs): [fenetre(T, *W((i + .5) * l / k - l / 2, s_ * p / 2, 0)[:2], a + s_ * PI / 2, z, 1.1, 2.9) for i in range(k)]
        for i in range(1, k, 2): u = (i + .5) * l / k - l / 2; v = s_ * (p / 2 - 1.1); T.b(*W(u, v, 0)[:2], a, 1.9, 2.2, h, h + 2.8, PIERRE); B = [W(u - 1.2, v + 1.3, h + 2.7), W(u + 1.2, v + 1.3, h + 2.7), W(u + 1.2, v - 1.3, h + 2.7), W(u - 1.2, v - 1.3, h + 2.7), W(u, v + s_ * 1.3, h + 5), W(u, v - s_ * 1.3, h + 4.4)]; [T.q([B[j] for j in f], TOIT) for f in ((0, 3, 5, 4) if s_ > 0 else (0, 3, 4, 5), (1, 2, 5, 4) if s_ > 0 else (1, 2, 4, 5))]; T.q([B[0], B[1], B[4]] if s_ > 0 else [B[3], B[2], B[4]], PIERRE); fenetre(T, *W(u, v + s_ * 1.1, 0)[:2], a + s_ * PI / 2, h + .6, .9, 1.9)
        k2 = max(1, int(p / 3.4)); [fenetre(T, *W(s_ * l / 2, (i + .5) * p / k2 - p / 2, 0)[:2], a + (0 if s_ > 0 else PI), z, 1., 2.7) for i in range(k2) for z in np.linspace(3, h - 4.4, rangs)]; T.b(*W(s_ * (l / 2 - 2.6), .9, 0)[:2], a, 1.3, 1.9, h, h + t + 2.2, PIERRE)
    return T
def donjon(x, y, a, c, h):
    T = Tas(); T.b(x, y, a, c * 1.12, c * 1.12, -2, 3, PIERRE); T.b(x, y, a, c, c, 3, h, PIERRE); T.b(x, y, a, c + 1.7, c + 1.7, h - 1.2, h + .2, PIERRE); k = int(c / 1.05)
    for s_ in range(4):
        b = a + s_ * PI / 2; n = np.array([math.cos(b), math.sin(b)]); u = np.array([-n[1], n[0]]); o = np.array([x, y])
        for i in range(k): v = (i + .5) * c / k - c / 2; T.b(*(o + n * (c / 2 + .4) + u * v), b, .9, .4, h - 2.7, h - 1.2, CLAIR)
        for i in range(k // 2): v = (i + .5) * 2 * c / k - c / 2; T.b(*(o + n * (c / 2 + .5) + u * v), b, .7, 1.25, h + .2, h + 1.7, PIERRE)
        for z in np.arange(6, h - 6, 6.4): [fenetre(T, *(o + n * c / 2 + u * v), b, z, 1.3, 3.2) for v in (-c * .27, c * .27)]
        for v in (-c / 2, c / 2): T.b(*(o + n * (c / 2 + .25) + u * v * .98), b, .8, 1.5, 0, h - 3, PIERRE, 1.)
        d = (n + u) * (c / 2 + .25); T.r(x + d[0], y + d[1], [(.2, h - 7), (1.5, h - 4.6), (1.5, h + 3.4), (1.9, h + 3.4)], PIERRE, 24); T.r(x + d[0], y + d[1], [(2.05, h + 3.3), (1.0, h + 6.6), (.05, h + 10)], TOIT, 24)
    T.b(x, y, a, c * .76, c * .76, h, h + 3.6, PIERRE); q = c * .44; A = [(x + math.cos(a + PI / 4 + i * PI / 2) * q * 1.42, y + math.sin(a + PI / 4 + i * PI / 2) * q * 1.42, h + 3.5) for i in range(4)]; s_ = [(x, y, h + 17.5)]; [T.q([A[i], A[(i + 1) % 4], s_[0]], TOIT) for i in range(4)]; return T
def pont():
    """un pont de pierre à grandes arches, du portail jusqu'à l'autre rive"""
    T = Tas(); p, q = (np.array(v, float) for v in PONT); d = q - p; L = np.linalg.norm(d); d /= L; n = np.array([-d[1], d[0]]); a = math.atan2(d[1], d[0]); k = 8; w = L / k; l = 3.1; P = lambda u, s_, z: (*(p + d * u + n * s_ * l), z)
    for i in range(k):
        u0 = i * w; r = w / 2 - 1.5; c = u0 + w / 2; X = [u0, u0 + 1.5] + [c - r * math.cos(b) for b in np.linspace(0, PI, 15)] + [u0 + w - 1.5, u0 + w]; Z = [-20, -20] + [-9.6 + r * 1.12 * math.sin(b) for b in np.linspace(0, PI, 15)] + [-20, -20]; X[1], X[-2] = X[2], X[-3]
        for s_ in (-1, 1): [T.q([P(X[j], s_, Z[j]), P(X[j + 1], s_, Z[j + 1]), P(X[j + 1], s_, 0), P(X[j], s_, 0)], PIERRE) for j in range(len(X) - 1) if X[j + 1] - X[j] > 1e-6]
        [T.q([P(X[j], -1, Z[j]), P(X[j + 1], -1, Z[j + 1]), P(X[j + 1], 1, Z[j + 1]), P(X[j], 1, Z[j])], PIERRE) for j in range(len(X) - 1)]; [T.b(*(p + d * u0 + n * s_ * (l + .5)), a, 2.2, 1.8, -20, -2.2, PIERRE, 1.) for s_ in (-1, 1)]
    m = (p + q) / 2; T.b(*m, a, L, l * 2 + .5, -.1, .25, CLAIR); [T.b(*(m + n * s_ * (l + .1)), a, L, .45, .2, 1.35, PIERRE) for s_ in (-1, 1)]
    for i in range(7): [T.b(*(p + d * (6 + i * 15.5) + n * s_ * 3.3), a, .9, .9, 0, 2.7, CLAIR) for s_ in (-1, 1)]
    return T
# ------------------------------------------------ le terrain
def relief_(X, Y, g, oct=5, cretes=False):
    from mathutils import noise; f = (lambda p: noise.ridged_multi_fractal(p, 1., 2.1, oct, 1., 2.)) if cretes else (lambda p: noise.fractal(p, 1., 2.1, oct)); return np.array([f(Vector((x, y, g))) for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape)
def hauteur(X, Y):
    A = relief_(X / 21, Y / 21, 3, 5); R = np.hypot(X, Y * 1.02) + A * 4.5; ile = 1 / (1 + np.exp((R - 52) / 2.6)); b = relief_(X / 90, Y / 90, 8, 5); D_ = np.hypot(X * (1.30 + .12 * np.sign(X)), Y + 48) + b * 24; rive = doux_((D_ - 128) / 34); C = -7.5 + 7.5 * rive + rive * (6 + 9 * np.clip(b + .3, 0, 2)) + np.clip(D_ - 165, 0, None) * .17 * (1 + .6 * b); return C * (1 - ile) + PLAT * ile + A * 1.5 * (ile * (1 - ile) * 4) - .25 * ile, ile
def doux_(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def cache(f):
    q = E / 'meta-relief.npz'
    if not q.exists():
        u = np.linspace(-1, 1, 430); ax = 62 * np.sinh(u * 2.55) / math.sinh(2.55) * 6.4 + 0 * u; X, Y = np.meshgrid(ax, ax); H, I = hauteur(X, Y); XX, YY = np.meshgrid(np.linspace(-3600, 3600, 330), np.linspace(330, 4200, 170)); r = relief_(XX / 900, YY / 900, 2, 7, True); M = np.clip((YY - 420) / 1500, 0, 1) ** 1.1 * (230 + 560 * np.clip(r - .55, 0, 2)) * (.75 + .5 * doux_(np.abs(XX) / 1900)) * (1 - .72 * doux_((-XX - 700) / 900)) + 4; tmp = q.with_suffix('.part.npz'); np.savez(tmp, X=X, Y=Y, H=H, I=I, XX=XX, YY=YY, M=M); tmp.rename(q)
    return np.load(q)
# ------------------------------------------------ matières : l'argile grise d'abord, la vraie matière ensuite, derrière un front qui avance
def image(t, nom, metres, quoi, res='1k'):
    n = t.nodes.new; k = [x for x in t.nodes if x.name == f'mp{metres}']
    if k: mp = k[0]
    else: c = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.name = f'mp{metres}'; mp.inputs['Scale'].default_value = (1 / metres,) * 3; t.links.new(c.outputs['Object'], mp.inputs[0])
    v = fiche(nom)[quoi][res]; v = v.get('jpg') or v.get('png'); f = telecharge(v['url'], E / 'ph' / v['url'].rsplit('/', 1)[1]); i = n('ShaderNodeTexImage'); i.image = D.images.load(str(f), check_existing=True); i.image.colorspace_settings.name = 'sRGB' if quoi == 'Diffuse' else 'Non-Color'; i.projection = 'BOX'; i.projection_blend = .3; t.links.new(mp.outputs[0], i.inputs[0]); return i.outputs[0]
def mele(t, f, a, b, sorte='MIX'):
    x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = sorte
    for k, v in ((0, f), (6, a), (7, b)): t.links.new(v, x.inputs[k]) if hasattr(v, 'is_linked') else setattr(x.inputs[k], 'default_value', v if k == 0 else (*v, 1))
    return x.outputs[2]
def calc(t, op, a, b=0., c=0., borne=False):
    x = t.nodes.new('ShaderNodeMath'); x.operation = op; x.use_clamp = borne
    for k, v in enumerate((a, b, c)): t.links.new(v, x.inputs[k]) if hasattr(v, 'is_linked') else setattr(x.inputs[k], 'default_value', v)
    return x.outputs[0]
def front(t, axe, large=2., bosse=5.):
    """0 devant le front, 1 derrière ; « haut » : la matière monte ; « rond » : elle s'étale depuis le château"""
    n = t.nodes.new; g = n('ShaderNodeNewGeometry').outputs['Position']; s = n('ShaderNodeSeparateXYZ'); t.links.new(g, s.inputs[0]); b = n('ShaderNodeTexNoise'); b.inputs['Scale'].default_value = .16 if axe == 'haut' else .05; b.inputs['Detail'].default_value = 5; t.links.new(g, b.inputs[0]); d = s.outputs[2] if axe == 'haut' else calc(t, 'SQRT', calc(t, 'MULTIPLY_ADD', s.outputs[0], s.outputs[0], calc(t, 'MULTIPLY', s.outputs[1], s.outputs[1]))); v = n('ShaderNodeValue'); return calc(t, 'DIVIDE', calc(t, 'SUBTRACT', v.outputs[0], calc(t, 'MULTIPLY_ADD', b.outputs[0], bosse, d)), large, borne=True), v
ARGILE = (.36, .365, .375)
def deux(m, fac, entree=None):
    t = m.node_tree; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; v = o.inputs[0].links[0].from_socket; a = t.nodes.new('ShaderNodeBsdfDiffuse'); a.inputs[0].default_value = (*ARGILE, 1); x = t.nodes.new('ShaderNodeMixShader'); t.links.new(fac, x.inputs[0]) if fac is not None else None; t.links.new(a.outputs[0], x.inputs[1]); t.links.new(v, x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); return x
def pierre(nom, tex, metres, teinte, sombre, K, rug=None, mousse=True):
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new; c = image(t, tex, metres, 'Diffuse'); c = mele(t, 1., c, tuple(v * sombre for v in lin(teinte)), 'MULTIPLY'); co = n('ShaderNodeTexCoord').outputs['Object']; mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.5, .5, .07); t.links.new(co, mp.inputs[0]); w = n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.; w.inputs['Detail'].default_value = 6; t.links.new(mp.outputs[0], w.inputs[0]); r = n('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .68; r.inputs[4].default_value = .62; t.links.new(w.outputs[0], r.inputs[0]); c = mele(t, r.outputs[0], c, (.055, .05, .04))
    if mousse: s = n('ShaderNodeSeparateXYZ'); t.links.new(co, s.inputs[0]); q = calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', 1.1, calc(t, 'MULTIPLY', s.outputs[2], .16), borne=True), calc(t, 'MULTIPLY', w.outputs[0], 1.3), borne=True); c = mele(t, q, c, (.055, .075, .022))
    t.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rug or .88; u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = .9; u.inputs['Distance'].default_value = .09; t.links.new(image(t, tex, metres, 'Displacement'), u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); f, v = front(t, 'haut', 2.5, 7.); deux(m, f); K['pierre'].append(v); return m
def sol(nom, K, montagne=False):
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new; E_ = 26. if montagne else 1.; g = n('ShaderNodeNewGeometry'); s = n('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], s.inputs[0]); co = n('ShaderNodeTexCoord').outputs['Object']; w = n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .09 / E_ * (3 if montagne else 1); w.inputs['Detail'].default_value = 8; w.inputs['Roughness'].default_value = .65; t.links.new(co, w.inputs[0])
    roc = mele(t, 1., image(t, 'rock_face_03', 11. * E_, 'Diffuse'), (.72, .66, .60) if not montagne else (.50, .54, .62), 'MULTIPLY'); ter = mele(t, 1., image(t, 'brown_mud_leaves_01', 5. * E_, 'Diffuse'), (.60, .48, .36), 'MULTIPLY'); plat = calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', s.outputs[2], .74 if not montagne else .60), 7., borne=True); c = mele(t, plat, roc, ter); he = mele(t, w.outputs[0], image(t, 'leafy_grass', 4.5 * E_, 'Diffuse'), (.16, .17, .035)); he = mele(t, 1., he, (.62, .72, .40) if not montagne else (.16, .26, .13), 'MULTIPLY'); f2, v2 = front(t, 'rond', 14., 50.); tache = calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', w.outputs[0], .30 if not montagne else .22), 7., borne=True); z = n('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], z.inputs[0]); sec = calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', z.outputs[2], .5), 1.2, borne=True); q = calc(t, 'MULTIPLY', calc(t, 'MULTIPLY', plat, tache), calc(t, 'MULTIPLY', f2, sec)); c = mele(t, q, c, he)
    if montagne: nei = calc(t, 'MULTIPLY', calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', z.outputs[2], calc(t, 'MULTIPLY_ADD', w.outputs[0], -300., 640.)), .012, borne=True), calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', s.outputs[2], .55), 5., borne=True)); c = mele(t, nei, c, (.72, .76, .84))
    t.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .93; b.inputs['Specular IOR Level'].default_value = .2; u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = .8; u.inputs['Distance'].default_value = .55 * E_; t.links.new(image(t, 'rock_face_03', 11. * E_, 'Displacement'), u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); f1, v1 = front(t, 'rond', 14., 50.); deux(m, f1); K['terre'].append(v1); K['herbe'].append(v2); return m
def sapin(g, h, m):
    """un vrai sapin : des étages de branches qui retombent, chacune bordée de rameaux"""
    r = np.random.default_rng(g); T = Tas(); T.r(0, 0, [(h * .016, -1), (h * .013, h * .3), (.02, h * .97)], 1, 7); n = int(h * 1.5)
    for i in range(n):
        q = (i + .5) / n; z = h * (.10 + .88 * q); R = h * .205 * (1 - q) ** .82 * r.uniform(.85, 1.1) + .12; k = int(9 - 4 * q)
        for j in range(k):
            a = TAU * (j + r.uniform(-.25, .25)) / k + i * 1.3; L = R * r.uniform(.8, 1.15); c = np.array([math.cos(a), math.sin(a), 0]); o = np.array([-c[1], c[0], 0]); p = lambda s: c * L * s + np.array([0, 0, z - L * (.30 * s + .22 * s * s) + .10 * L * s ** 4]); N = 7
            for e in range(N):
                s0 = (e + .4) / N; w = L * .30 * (1 - s0 * .65) + .06
                for d in (-1, 1): A = p(s0); B = p(min(1, s0 + .16)); tip = A + o * d * w + c * w * .75 - np.array([0, 0, w * .38]); T.q([A, B, tip], 0)
    o = T.objet(f'sapin{g}', m, None); o.location = (0, 0, -500); return o
def prepare(ech=6):
    neuf(ech, flou=False); s = bpy.context.scene; s.cycles.max_bounces = 4; K = dict(s=s, pierre=[], terre=[], herbe=[]); Q = cache(0); C = D.objects.new('chateau', None); lie(C); K['C'] = C
    pi = pierre('mur', 'medieval_blocks_05', 4.6, '#f6e6cc', 1.35, K); ar = pierre('ardoise', 'roof_slates_02', 3.4, '#8fa0bd', .75, K, .55, False); cl = pierre('claire', 'medieval_blocks_02', 3., '#fff2de', 1.6, K, mousse=False); vi = D.materials.new('vitre'); vi.use_nodes = True; b = vi.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.012, .014, .02, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Emission Color'].default_value = (*lin('#ff9a3a'), 1); b.inputs['Emission Strength'].default_value = 0; f, v = front(vi.node_tree, 'haut', 2.5, 7.); deux(vi, f); K['pierre'].append(v); K['vitre'] = b; no = mat('fer', '#0c0c0e', .5, .6); f, v = front(no.node_tree, 'haut', 2.5, 7.); deux(no, f); K['pierre'].append(v); MT = [pi, ar, vi, no, cl]
    L = [(tour(*q, True, k), q[:2]) for k, q in enumerate(TOURS)]; n = len(TOURS)
    for k in range(n): p, q = np.array(TOURS[k][:2], float), np.array(TOURS[(k + 1) % n][:2], float); L.append((mur(p, q, 17. if k == 2 else 13.5), (p + q) / 2))
    L += [(donjon(-5, 7, .22, 15., 42.), (-5, 7)), (tour(-14.2, 1.5, 2.9, 50, True, 31), (-14, 1)), (tour(5.0, 13.2, 2.6, 56, True, 32), (5, 13)), (maison(16.5, 4, .28, 25, 11, 19, 11, 1), (16, 4)), (maison(-19, -8, 1.25, 17, 9, 13, 9, 2, 2), (-19, -8)), (maison(3, -17, -.05, 15, 8, 11, 7, 3, 2), (3, -17)), (tour(27.5, 9.5, 2.3, 33, True, 33), (27, 9)), (pont(), (50, -90))]
    po = Tas(); a = math.atan2(4, 11); px, py = 14.5, -31.; nx, ny = math.sin(a), -math.cos(a); po.b(px + nx * 1.55, py + ny * 1.55, a, 6.2, .5, 0, 8.4, CLAIR); po.b(px + nx * 1.75, py + ny * 1.75, a, 4.4, .3, 0, 6.2, NOIR); L.append((po, (14, -31))); K['parts'] = [(T.objet(f'part{k}', MT, C), float(np.hypot(*p)) / 60 * .26 + .05 * (k % 3)) for k, (T, p) in enumerate(L)]
    gr = mat('argile', ARGILE, 1.); gr.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; K['bloc'] = cube(58, 58, 50, gr, (0, 0, 0), .8)
    G = sol('sol', K); K['sol'] = (grille(Q['X'], Q['Y'], Q['H'], G, 'sol'), Q['X'], Q['Y'], Q['H']); mo = sol('mont', K, True); M_ = Q['M'].copy(); M_[0] = -40; K['mont'] = grille(Q['XX'], Q['YY'], M_, mo, 'mont'); objet('loin', [(-6000, -700, -.4), (6000, -700, -.4), (6000, 6000, -.4), (-6000, 6000, -.4)], [(0, 1, 2, 3)], gr); K['loin'] = D.objects['loin']
    ea = mat('eau', '#04121a', .035, 0, IOR=1.33); t = ea.node_tree; w = t.nodes.new('ShaderNodeTexNoise'); w.noise_dimensions = '4D'; w.inputs['Scale'].default_value = .55; w.inputs['Detail'].default_value = 5; co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 2.2, 1); t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], w.inputs['Vector']); u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .22; u.inputs['Distance'].default_value = .10; t.links.new(w.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], t.nodes['Principled BSDF'].inputs['Normal']); K['eau'] = (objet('eau', [(-430, -430, 0), (430, -430, 0), (430, 430, 0), (-430, 430, 0)], [(0, 1, 2, 3)], ea), w)
    r = np.random.default_rng(12); ve = [mat(f'aig{k}', c, .8) for k, c in enumerate(('#16301a', '#1f3a1c', '#2a4420'))]; ec = mat('ecorce', '#2b2018', .9); S_ = [sapin(k, h, [ve[k % 3], ec]) for k, h in enumerate((11., 14., 17., 9.))]; K['arbres'] = []; X, Y, H = Q['X'], Q['Y'], Q['H']; gy, gx = np.gradient(H); pente = np.hypot(gx / np.gradient(X, axis=1), gy / np.gradient(Y, axis=0)); ax = X[0]
    def sous(x, y): i, j = np.searchsorted(ax, y), np.searchsorted(ax, x); return H[min(i, 429), min(j, 429)], pente[min(i, 429), min(j, 429)]
    d = np.array(PONT[1], float) - PONT[0]; d /= np.linalg.norm(d); nb = 0
    while nb < 2600:
        x, y = (r.uniform(-390, 390), r.uniform(-300, 390)) if nb > 330 else (r.normal(0, 40), r.normal(0, 40)) if nb > 230 else (r.uniform(-170, 170), r.uniform(20, 150)); z, p = sous(x, y); u = np.array([x, y]) - PONT[0]
        if z < .8 or p > 1.5 or np.hypot(x, y) < 43 or abs(u[0] * d[1] - u[1] * d[0]) < 7 or (y < -60 and np.hypot(x, y) < 190): continue
        K['arbres'].append((copie(S_[int(r.integers(4))], (x, y, z - .3), (0, 0, r.uniform(0, 6))), r.uniform(.6, 1.25) * (.62 if np.hypot(x, y) < 60 else 1), float(np.hypot(x, y)) / 390 * .40 + r.uniform(0, .08))); nb += 1
    f_, mp = ciel(os.environ.get('CIEL', 'evening_road_01_puresky'), 1., 0.); im = [x for x in s.world.node_tree.nodes if x.type == 'TEX_ENVIRONMENT'][0].image; l, h = im.size; P = np.array(im.pixels[:], np.float32).reshape(h, l, -1)[..., :3].sum(-1); j = np.unravel_index(P.argmax(), P.shape); te = (j[1] / l - .5) * TAU; az = -math.degrees(te); el = (j[0] / h - .5) * 180; print('soleil', round(az), round(el, 1)); AZ_ = float(os.environ.get('AZS', 166)); mp.inputs['Rotation'].default_value = (0, 0, math.radians(az - float(os.environ.get('AZC', 116))))
    t = s.world.node_tree; src = f_.inputs[0].links[0].from_socket; a = mele(t, 1., src, (.50, .60, .74), 'MULTIPLY'); K['m_sol'] = t.nodes.new('ShaderNodeMix'); x = K['m_sol']; x.data_type = 'RGBA'; t.links.new(a, x.inputs[6]); lp = t.nodes.new('ShaderNodeLightPath'); vu = calc(t, 'MAXIMUM', lp.outputs['Is Camera Ray'], lp.outputs['Is Glossy Ray']); t.links.new(mele(t, vu, mele(t, 1., src, (.95, 1.25, 1.9), 'MULTIPLY'), mele(t, 1., src, lin('#ffb890'), 'MULTIPLY')), x.inputs[7]); K['m_ciel'] = t.nodes.new('ShaderNodeMix'); y = K['m_ciel']; y.data_type = 'RGBA'; y.inputs[6].default_value = (.40, .41, .43, 1); t.links.new(x.outputs[2], y.inputs[7]); t.links.new(y.outputs[2], f_.inputs[0]); K['fond'] = f_
    a, e = math.radians(AZ_), math.radians(15); v = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); K['soleil'] = lampe('SUN', 0, '#ffae62', v * 100, (0, 0, 0), angle=.6); K['plat'] = lampe('SUN', 1.3, '#ffffff', (-90, -70, 110), (0, 0, 0), angle=12); K['tor'] = [(lampe('POINT', 0, '#ff8a2c', q[:3], (0, 0, 0), .35), q[3]) for q in torches()]; return K
FINI = os.environ.get('FINI') == '1'
def anime(K):
    saut = lambda x: 0. if x <= 0 else 1 - math.exp(-6.2 * x) * math.cos(8.5 * x)
    def f(t):
        te = 30. + t if FINI else t; p = {m: part(te, m) for m in MOTS}; u = te - QUAND['Forme']; z = max(.0001, 1 - doux(u / .38)); K['bloc'].scale = (.35 + .65 * z if z < .5 else 1, .35 + .65 * z if z < .5 else 1, z); K['bloc'].hide_render = z < .01; lev = saut((te - QUAND['Terre']) / 1.1) if te < 20 else 1.; K['C'].location = (0, 0, PLAT * lev)
        for o, d in K['parts']: q = saut((u - .12 - d) / .85) if te < 20 else 1.; o.scale = (1, 1, max(.0005, q)); o.hide_render = q <= 0
        K['loin'].hide_render = te > QUAND['Terre'] + .5; K['mont'].hide_render = te < QUAND['Terre']; K['mont'].scale = (1, 1, max(.001, lev)); o, X, Y, H = K['sol']
        if te < 20 and te < QUAND['Terre'] + 2.4: v = te - QUAND['Terre'] - np.hypot(X, Y) / 900; a = np.where(v > 0, 1 - np.exp(-6.2 * np.maximum(v, 0) / 1.1) * np.cos(8.5 * np.maximum(v, 0) / 1.1), 0); bouge(o, np.stack([X, Y, H * a - .05], -1)); K['pose'] = False
        elif not K.get('pose'): bouge(o, np.stack([X, Y, H], -1)); K['pose'] = True
        v = -12 + 105 * p['Pierre']; [setattr(n.outputs[0], 'default_value', v + PLAT * lev) for n in K['pierre']]; v = -60 + 560 * p['Terre'] + 5e3 * doux((te - QUAND['Terre'] - .4) / .5); [setattr(n.outputs[0], 'default_value', v) for n in K['terre']]; v = -60 + 560 * p['Herbe'] + 5e3 * doux((te - QUAND['Herbe'] - .4) / .5); [setattr(n.outputs[0], 'default_value', v) for n in K['herbe']]
        for o, e, d in K['arbres']: q = saut((te - QUAND['Arbres'] - d) / .8) if te < 20 else 1.; o.hide_render = q <= 0; o.scale = (e * (.5 + .5 * q), e * (.5 + .5 * q), max(.001, e * q)); o.rotation_euler[0] = .012 * math.sin(te * 1.7 + o.location.x * .1)
        q = p['Eau']; K['eau'][0].hide_render = te < QUAND['Eau']; K['eau'][0].location = (0, 0, -7.6 * (1 - q)); K['eau'][1].inputs['W'].default_value = t * .55; c, so = p['Ciel'], p['Soleil']; K['m_ciel'].inputs[0].default_value = c; K['m_sol'].inputs[0].default_value = so; K['fond'].inputs[1].default_value = 1 - .35 * c - (.65 - float(os.environ.get('FC', .36))) * so; K['soleil'].data.energy = 11. * so; K['plat'].data.energy = 1.3 * (1 - .72 * c) * (1 - so); fe = p['Feu']; K['vitre'].inputs['Emission Strength'].default_value = 4.5 * fe * (.95 + .05 * math.sin(te * 9)); [setattr(l.data, 'energy', 1000 * g * fe * (.85 + .15 * math.sin(te * 17 + k * 2.3))) for k, (l, g) in enumerate(K['tor'])]
        o, v, fo, ro = vue(t); filme(o, v, fo, ro)
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 6))); anime(K)(0.); calcule(anime(K), liste(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else E / 'metamorphose')
