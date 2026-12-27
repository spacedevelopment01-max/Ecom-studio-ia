"""decoupes.py : l'atelier de « La découpe satisfaisante » et de « Devine l'image en pixels » : les fruits (de vrais fruits photographiés
en relief, Poly Haven, CC0, ou modelés ici), les couteaux, les cuisines, et ce que la lumière de la cuisine fait à une chair mouillée.
   ATELIER=… env/bin/python -W ignore decoupes.py essai:<fruit>[:<cuisine>]
Le repère du moteur (decoupe/rendu.ts) : x vers la droite, y vers le haut, z vers nous, le tout tourné de AZ autour de la verticale ; ici
la pièce est droite devant la caméra, et tout ce qui est sur la planche est tourné de AZ."""
import sys, json
from atelier import *
from atelier import _json, _prendre
import bpy, bmesh, numpy as np
from mathutils import Matrix

L0, H0 = 1160, 2062                       # l'image de décor : 1080 × 1920, et 40 et 71 points de marge
AZ, PENTE, DIST, PXU, HAUT = 36.0, 23.0, 12.0, 300.0, 1.02   # la caméra : la même que dans rendu.ts
SORTIES = SP / 'sorties'


def cadre(l=L0, h=H0, ech=96, transparent=False, flou=None, expo=0.0, k=1.0):
    s = neuf(round(l * k), round(h * k), ech, transparent=transparent, rendu='AgX' if False else 'Standard', expo=expo); s.cycles.max_bounces = 8; s.cycles.diffuse_bounces = 4; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 8
    p = R(PENTE); camera(0, -DIST * math.cos(p), HAUT + DIST * math.sin(p), (0, 0, HAUT), focale=36 * PXU * DIST / l, flou=(DIST, flou) if flou else None); return s


def fenetre(x, y, z, l, h, vers, watts, c='#fff4e2', croix=0.10):
    """une vraie fenêtre à quatre carreaux : son reflet se lit sur tout ce qui brille"""
    v = (Vector(vers) - Vector((x, y, z))).normalized(); d = Vector((0, 0, 1)).cross(v).normalized(); u = v.cross(d)
    for i in (-1, 1):
        for j in (-1, 1):
            p = Vector((x, y, z)) + d * i * (l / 4 + croix / 2) + u * j * (h / 4 + croix / 2); aire(*p, watts / 4, l / 2 - croix, c, tuple(p + v), taille_y=h / 2 - croix)


def lumieres(k=1.0):
    ciel('#dfe8f2', 0.42 * k)
    fenetre(-6.2, -2.6, 6.4, 5.0, 5.0, (0, 0, .7), 1500 * k)
    aire(5.5, 5.0, 5.2, 520 * k, 3.0, '#ffe3c0', (0, 0, .8))


def fini(p):   # tout ce qui est sur la planche tourne avec elle
    p.rotation_euler = (p.rotation_euler[0], p.rotation_euler[1], p.rotation_euler[2] + R(AZ)); return p


def bornes(P):
    bpy.context.view_layer.update(); V = []
    for o in P.children_recursive:
        if o.type == 'MESH': W = np.array(o.matrix_world); v = np.array([x.co for x in o.data.vertices]); V.append(v @ W[:3, :3].T + W[:3, 3])
    V = np.concatenate(V); return V.min(0), V.max(0), V


# les fruits. Chacun : son modèle (un vrai fruit photographié en relief), comment le tourner pour poser son axe et montrer son plus beau côté,
# sa demi-largeur (le fruit fait 2 de large ; un long, un peu plus), et ce qu'on change à sa peau.
FRUITS = {
    'pomme': dict(m='food_apple_01', t=(0, 0, 40), A=1.0),
    'citron': dict(m='lemon', t=(0, -90, 0), A=1.26),
    'citronvert': dict(m='food_lime_01', t=(0, -90, 0), A=1.18, teinte=(0.535, 1.08, 0.92)),
    'kiwi': dict(m='food_kiwi_01', t=(0, -90, 0), A=1.2),
    'oignon': dict(m='yellow_onion', t=(0, 0, 0), A=1.0, teinte=(0.405, 0.92, 0.72)),   # un oignon rouge
    'grenade': dict(m='food_pomegranate_01', t=(0, 0, 0), A=1.0),
    'avocat': dict(m='food_avocado_01', t=(0, -90, 0), A=1.32, garder='food_avocado_01'),
    'litchi': dict(m='food_lychee_01', t=(0, 0, 0), A=1.0),
    # l'orange : l'écorce d'un vrai citron (ses pores, son pédoncule), arrondie en boule et teintée
    'orange': dict(m='lemon', t=(0, -90, 0), A=1.0, boule=(1.0, 0.985, 0.97), teinte=(0.445, 1.12, 1.02)),
    'pasteque': dict(faite='pasteque', A=1.24),
}


def _boule(nu=192, nv=96, R_=(1, 1, 1)):
    """une boule dépliée (axe x), avec ses coordonnées de texture : u le long du tour, v d'un bout à l'autre"""
    V, F, U = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1): a, b = 2 * math.pi * i / nu, math.pi * j / nv; V.append((-R_[0] * math.cos(b), R_[2] * math.sin(b) * math.cos(a), R_[1] * math.sin(b) * math.sin(a))); U.append((i / nu, j / nv))
    for j in range(nv):
        for i in range(nu): a = j * (nu + 1) + i; F.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new('boule'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv')
    for f in me.polygons:
        for k, l in zip(f.vertices, f.loop_indices): uv.data[l].uv = U[k]
    me.update(); return bpy.data.objects.new('boule', me)


def _peinte(nom, im, bosse=None, rug=.35, vernis=.0, force=.2):
    """une matière faite d'une image calculée ici (et d'un relief)"""
    from PIL import Image
    D = RESERVE / 'decoupe'; D.mkdir(exist_ok=True); m = matiere(nom, '#ffffff', rug, vernis); t = m.node_tree; b = t.nodes['Principled BSDF']
    def tex(q, a, brut=False):
        f = D / f'{nom}-{q}.png'; Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1')).save(f); i = bpy.data.images.load(str(f), check_existing=False); n = t.nodes.new('ShaderNodeTexImage'); n.image = i
        if brut: i.colorspace_settings.name = 'Non-Color'
        return n
    t.links.new(tex('c', im).outputs[0], b.inputs['Base Color'])
    if bosse is not None: g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = force; g.inputs['Distance'].default_value = .05; t.links.new(tex('b', bosse, True).outputs[0], g.inputs['Height']); t.links.new(g.outputs[0], b.inputs['Normal'])
    return m


def _bruit(l, h, pas, graine, n=5, k=.55):
    """du bruit doux qui se referme sur lui-même dans le sens du tour (l) ; de 0 à 1"""
    from PIL import Image
    g = np.random.default_rng(graine); s = np.zeros((h, l)); a = 1; t = 0
    for i in range(n):
        q = max(2, round(l / pas * 2 ** i)); w = max(2, round(h / pas * 2 ** i)); b = g.random((w + 1, q)); b = np.concatenate([b, b[:, :3]], 1); im = Image.fromarray(b.astype('f4')).resize((round(l * (q + 3) / q), round(h * (w + 1) / w)), 3); s += a * np.asarray(im)[:h, :l]; t += a; a *= k
    return s / t


def _pasteque(D):
    """une pastèque : des bandes vert sombre, dentelées, d'un bout à l'autre, sur un vert tendre marbré"""
    l, h = 2048, 1024; O = _boule(R_=(D['A'], .93, .93)); u, v = np.meshgrid(np.arange(l) / l, np.arange(h) / h); a, b, c = _bruit(l, h, 170, 1), _bruit(l, h, 60, 2), _bruit(l, h, 26, 3)
    N = 11; d = u * N + .45 * (a - .5) + .42 * (b - .5) + .34 * (c - .5); e = np.abs((d % 1) - .5) * 2; larg = .46 + .34 * (_bruit(l, h, 150, 4) - .5); s = np.clip((larg - e) / .10 + .5, 0, 1)[..., None]
    f = _bruit(l, h, 14, 5)[..., None]; clair = np.array([.50, .64, .29]) + (np.array([.72, .80, .45]) - np.array([.50, .64, .29])) * np.clip((f - .38) * 2.6, 0, 1); sombre = np.array([.075, .20, .075]) + np.array([.06, .12, .05]) * np.clip((f - .4) * 2, 0, 1)
    c = clair * (1 - s) + sombre * s; p = np.clip((np.abs(v - .5) - .43) / .07, 0, 1)[..., None]; c = c * (1 - .55 * p) + np.array([.62, .62, .34]) * .55 * p
    poser(O, 0, 0, .93, m=_peinte('pasteque', c, _bruit(l, h, 9, 6), .30, .35, .05)); return [O]


# les objets modelés ici : on donne, dans chaque direction, à quelle distance est la peau et sa couleur (la même carte que celle du moteur)
GU, GV = 2560, 1280


def _directions(nu=GU, nv=GV):
    """les directions de la carte, dans le repère du moteur (x à droite, y en haut, z vers nous)"""
    a, b = np.meshgrid((np.arange(nu) + .5) / nu * 2 * np.pi, (np.arange(nv) + .5) / nv * np.pi); return np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)


def _etoile(rayon, B, m, nu=256, nv=128):
    V, F, U = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1): a, b = 2 * math.pi * i / nu, math.pi * min(max(j / nv, 1e-4), 1 - 1e-4); x, y, z = math.sin(b) * math.cos(a), math.cos(b), math.sin(b) * math.sin(a); k = float(rayon(x, y, z)); V.append((x * k, -z * k, y * k + B)); U.append((i / nu, 1 - j / nv))
    for j in range(nv):
        for i in range(nu): a = j * (nu + 1) + i; F.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new('etoile'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv')
    for f in me.polygons:
        for k, l in zip(f.vertices, f.loop_indices): uv.data[l].uv = U[k]
    me.update(); o = bpy.data.objects.new('etoile', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); return [o]


def _semis(n, graine, X, k=1):
    """n points semés au hasard sur la boule ; pour chaque point de la carte, le plus proche et à quelle distance"""
    from scipy.spatial import cKDTree
    g = np.random.default_rng(graine); P = g.normal(size=(n, 3)); P /= np.linalg.norm(P, axis=1, keepdims=True); d, i = cKDTree(P).query(np.stack([v.ravel() for v in X], -1), workers=2); return d.reshape(X[0].shape), i.reshape(X[0].shape), g


def _concombre(D):
    X = _directions(); A, C = D['A'], .50; f = lambda x, y, z: ((abs(x) / A) ** 3.3 + (math.hypot(y, z) / C) ** 3.3) ** (-1 / 3.3); r_ = ((np.abs(X[0]) / A) ** 3.3 + (np.hypot(X[1], X[2]) / C) ** 3.3) ** (-1 / 3.3); u = X[0] * r_ / A; t = np.arctan2(X[2], X[1]); n1, n2 = _bruit(GU, GV, 240, 41), _bruit(GU, GV, 30, 42)
    raie = np.clip(.5 + .5 * np.sin(t * 9 + 5 * (n1 - .5)) - .35, 0, 1) * np.clip(np.abs(u) * 1.7 - .25, 0, 1); c = np.array([.115, .235, .075]) * (.75 + .5 * n2[..., None]); c = c + (np.array([.52, .62, .26]) - c) * (raie * .75)[..., None]; d, i, g = _semis(520, 43, X); q = np.clip((.020 - d) / .010, 0, 1); c = c + (np.array([.60, .66, .40]) - c) * (q * .55)[..., None]
    e = np.clip((np.abs(u) - .984) / .012, 0, 1)[..., None]; c = c * (1 - e) + np.array([.55, .52, .30]) * e; return _etoile(f, C, _peinte('concombre', c, np.clip(.5 + .5 * q + .12 * n2, 0, 1), .34, .25, .35))


def _savon(D):
    X = _directions(); R_ = (D['A'], .56, .74); e = 7.0; f = lambda x, y, z: ((abs(x) / R_[0]) ** e + (abs(y) / R_[1]) ** e + (abs(z) / R_[2]) ** e) ** (-1 / e); k = ((np.abs(X[0]) / R_[0]) ** e + (np.abs(X[1]) / R_[1]) ** e + (np.abs(X[2]) / R_[2]) ** e) ** (-1 / e); P = [X[i] * k for i in range(3)]
    n = .30 * np.sin(P[0] * 3.1 + 2.2 * np.sin(P[2] * 2.6 + P[1])) + .22 * np.sin(P[2] * 5.3 - 2 * np.sin(P[0] * 2.3)) + .5 * (_bruit(GU, GV, 200, 51) - .5); v = .5 + .5 * np.sin(9 * n); v = v * v * (3 - 2 * v); c = np.repeat((.76 + .20 * v)[..., None], 3, 2)
    o = ((np.abs(P[0]) / .70) ** 2.6 + (np.abs(P[2]) / .46) ** 2.6) ** (1 / 2.6); dessus = np.exp(-((o - 1) / .055) ** 2) * (P[1] > .3); o2 = ((np.abs(P[0]) / .70) ** 2.6 + (np.abs(P[1]) / .30) ** 2.6) ** (1 / 2.6); devant = np.exp(-((o2 - 1) / .075) ** 2) * (P[2] > .4); return _etoile(f, R_[1], _peinte('savon', c, np.clip(.4 + .6 * np.maximum(dessus, devant), 0, 1), .36, .10, .9))


def _terre(D):
    """la Terre : la vraie carte du relief (Sentinel-2, la même que dans les autres styles), l'Afrique et l'Europe vers nous"""
    from PIL import Image
    M = np.asarray(Image.open(pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public/cartes/monde-relief.jpg').convert('RGB')).astype('f4') / 255; H, L = M.shape[:2]; X = np.stack(_directions(), -1); c = np.array([-.541, .39, .745]); c /= np.linalg.norm(c); haut = np.array([0, 1.0, 0]); haut -= c * (haut @ c); haut /= np.linalg.norm(haut); est = np.cross(haut, c)
    lo, la = R(14), R(22); C0 = np.array([math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)]); E0 = np.array([-math.sin(lo), math.cos(lo), 0]); N0 = np.cross(C0, E0); P = (X @ est)[..., None] * E0 + (X @ haut)[..., None] * N0 + (X @ c)[..., None] * C0; lon, lat = np.arctan2(P[..., 1], P[..., 0]), np.arcsin(np.clip(P[..., 2], -1, 1)); y = (1 - np.log(np.tan(np.pi / 4 + np.clip(lat, -1.4844, 1.4844) / 2)) / np.pi) / 2 * H; x = (lon / (2 * np.pi) + .5) * L
    y0, x0 = np.clip(np.floor(y - .5).astype(int), 0, H - 2), np.floor(x - .5).astype(int); fy, fx = np.clip(y - .5 - y0, 0, 1)[..., None], (x - .5 - x0)[..., None]; g = lambda j, i: M[j, i % L]; T = (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy; q = np.clip((np.abs(lat) - 1.24) / .12, 0, 1)[..., None]; T = T * (1 - q) + np.array([.93, .95, .97]) * q; g_ = T.mean(-1); return _etoile(lambda x, y, z: 1.0, 1.0, _peinte('terre', np.clip(T * 1.06, 0, 1), np.clip(g_, 0, 1), .42, .25, .25))


def _bonbon(D):
    X = _directions(); C = np.array([lin_(v) for v in ('#ff5d73', '#ffd23f', '#3fc1c9', '#7bd389', '#a06cd5', '#ff9f45', '#4d8df6')]); d, i, g = _semis(1500, 61, X); k = g.integers(0, len(C), 1500); t = g.uniform(.018, .042, 1500); q = np.clip((t[i] - d) / .006, 0, 1)[..., None]; n = _bruit(GU, GV, 40, 62)[..., None]; c = np.array([.955, .94, .915]) * (.97 + .05 * n); return _etoile(lambda x, y, z: 1.0, 1.0, _peinte('bonbon', c * (1 - q) + C[k[i]] * q, np.clip(.5 + .2 * (n[..., 0] - .5), 0, 1), .16, .8, .25))


def _gateau(D):
    """un gâteau : la crème blanche peignée, un glaçage rose qui a coulé, et des billes de sucre dessus"""
    B, e = .72, 16.0; X = _directions(); f = lambda x, y, z: (math.hypot(x, z) ** e + (abs(y) / B) ** e) ** (-1 / e); k = (np.hypot(X[0], X[2]) ** e + (np.abs(X[1]) / B) ** e) ** (-1 / e); P = [X[i] * k for i in range(3)]; a = np.arctan2(P[2], P[0]); ro = np.hypot(P[0], P[2]); g = np.random.default_rng(71); n = 17; coul = np.zeros_like(a) - 9
    for i in range(n): c0 = (i + g.uniform(-.25, .25)) / n * 2 * np.pi; L = g.uniform(.10, .62); w = g.uniform(.075, .12); d = np.abs((a - c0 + np.pi) % (2 * np.pi) - np.pi); bas = B - .10 - L; coul = np.maximum(coul, np.minimum(w - d, 9) * 12 * (P[1] > bas + w * .9) + np.where(P[1] <= bas + w * .9, (w - np.hypot(d, P[1] - bas - w * .9)) * 12, 0) - 1e-6)
    gl = np.clip(np.maximum(coul, (P[1] - (B - .16 - .05 * np.sin(a * 9))) * 14) + .5, 0, 1); cr = np.array([.965, .935, .885]) * (.97 + .03 * np.sin(P[1] * 95))[..., None]; c = cr * (1 - gl[..., None]) + np.array([.955, .52, .64]) * gl[..., None]
    C = np.array([lin_(v) for v in ('#ffffff', '#ffd23f', '#3fc1c9', '#7bd389', '#a06cd5', '#ff7f50')]); N = 620; rr, aa = np.sqrt(g.uniform(0, .86, N)), g.uniform(0, 6.283, N); from scipy.spatial import cKDTree; dd, ii = cKDTree(np.stack([rr * np.cos(aa), rr * np.sin(aa)], -1)).query(np.stack([P[0].ravel(), P[2].ravel()], -1), workers=2); dd, ii = dd.reshape(a.shape), ii.reshape(a.shape); q = np.clip((.026 - dd) / .005, 0, 1) * (P[1] > B - .06); c = c * (1 - q[..., None]) + C[g.integers(0, len(C), N)[ii]] * q[..., None]
    return _etoile(f, B, _peinte('gateau', c, np.clip(.30 + .34 * gl + .3 * np.sqrt(np.clip(1 - (dd / .026) ** 2, 0, 1)) * (P[1] > B - .06) + .05 * (1 - gl) * np.sin(P[1] * 95), 0, 1), .38, .25, .8))


lin_ = lambda c: [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
FAITES = {'pasteque': _pasteque, 'concombre': _concombre, 'savon': _savon, 'terre': _terre, 'bonbon': _bonbon, 'gateau': _gateau}
FRUITS.update(concombre=dict(faite='concombre', A=1.46), savon=dict(faite='savon', A=1.08), terre=dict(faite='terre', A=1.0), bonbon=dict(faite='bonbon', A=1.0), gateau=dict(faite='gateau', A=1.0))
# la taille de chacun : le tas de ses morceaux tient tout entier dans l'image
TAILLES = dict(pomme=.97, orange=.93, citron=.93, citronvert=.92, kiwi=.91, pasteque=.93, oignon=.96, grenade=.93, avocat=.95, concombre=1.08, savon=1.0, terre=.93, bonbon=.93, gateau=.91)


def fruit(nom, res='2k'):
    """le fruit, posé sur la planche (z = 0), centré, tourné de AZ avec elle ; rend (repère, demi-tailles x, y, z dans le repère du moteur)"""
    D = FRUITS[nom]; T = TAILLES.get(nom, 1)
    if 'faite' in D:
        O = FAITES[D['faite']](D); bpy.context.view_layer.update(); V = np.concatenate([np.array([o.matrix_world @ x.co for x in o.data.vertices]) for o in O]); a, b = V.min(0), V.max(0); d = (b - a) / 2 * T
        for o in O:
            o.data.transform(Matrix.Scale(T, 4) @ o.matrix_world); o.location = (0, 0, 0); o.rotation_euler = (0, 0, R(AZ))
            for f in o.data.polygons: f.use_smooth = True
        return O, (d[0], d[2], d[1])
    g = D.get('garder'); P = modele(D['m'], res, garder=(lambda n: n == g) if g else None); O = [o for o in P.children_recursive if o.type == 'MESH']
    M = Matrix.Rotation(R(D['t'][2]), 4, 'Z') @ Matrix.Rotation(R(D['t'][1]), 4, 'Y') @ Matrix.Rotation(R(D['t'][0]), 4, 'X'); bpy.context.view_layer.update()
    for o in O: W = M @ o.matrix_world; o.parent = None; o.data = o.data.copy(); o.data.transform(W); o.matrix_world = Matrix(); o.data.update()
    if 'boule' in D:   # arrondie : chaque point garde son petit relief, sur une boule
        for o in O:
            v = np.array([x.co for x in o.data.vertices]); c = (v.min(0) + v.max(0)) / 2; h = (v.max(0) - v.min(0)) / 2; q = (v - c) / h; n = np.linalg.norm(q, axis=1, keepdims=True); q = q / n * (1 + .30 * (n - np.median(n))) * np.array([D['boule'][0], D['boule'][2], D['boule'][1]]); o.data.vertices.foreach_set('co', q.astype('f4').ravel())
    if 'teinte' in D:
        for o in O:
            for sl in o.material_slots:
                t = sl.material.node_tree
                for nd in list(t.nodes):
                    if nd.type == 'BSDF_PRINCIPLED' and nd.inputs['Base Color'].is_linked:
                        l = nd.inputs['Base Color'].links[0]; q = t.nodes.new('ShaderNodeHueSaturation'); q.inputs['Hue'].default_value, q.inputs['Saturation'].default_value, q.inputs['Value'].default_value = D['teinte']; t.links.new(l.from_socket, q.inputs['Color']); t.links.new(q.outputs[0], nd.inputs['Base Color'])
    V = np.concatenate([np.array([x.co for x in o.data.vertices]) for o in O]); a, b = V.min(0), V.max(0); e = 2 * D['A'] * T / (b[0] - a[0]); c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2])
    for o in O:
        o.data.transform(Matrix.Scale(e, 4) @ Matrix.Translation((-c[0], -c[1], -c[2]))); o.rotation_euler = (0, 0, R(AZ))
        for f in o.data.polygons: f.use_smooth = True
    d = (b - a) * e / 2; return O, (d[0], d[2], d[1])


def table_test(l=4.6, p=3.1, ep=0.2):
    m = texture('oak_veneer_01', '2k', 0.42, relief=0.6, rot=90, projection='BOX'); o = boite(l, p, ep, 0.05, 5); poser(o, 0, 0, -ep / 2, rz=AZ, m=m); return o


def ecran(x, y, z, l=L0, h=H0):
    """un point du moteur (x à droite, y en haut, z vers nous, autour du pied du fruit) -> sa place dans l'image de décor, et sa distance"""
    a, p = R(AZ), R(PENTE); x, y, z = np.asarray(x, float), np.asarray(y, float), np.asarray(z, float); X = x * math.cos(a) + z * math.sin(a); Y = x * math.sin(a) - z * math.cos(a); Z = y - HAUT
    w = DIST + Y * math.cos(p) - Z * math.sin(p); k = PXU * DIST / w; return l / 2 + X * k, h / 2 - (Z * math.cos(p) + Y * math.sin(p)) * k, w


NU, NV = 96, 48      # la forme : à quelle distance du centre est la peau, dans chaque direction (tour complet × du haut au bas)
PU, PV = 1280, 640    # la peau dépliée


def relever(O, d, teinte=None):
    """la forme et la peau dépliée d'un fruit posé (avant qu'on le tourne) : on regarde depuis son centre dans toutes les directions"""
    from mathutils.bvhtree import BVHTree
    V, F, U, M, I = [], [], [], [], []; n = 0
    for o in O:
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data if me.uv_layers.active else None; v = np.array([x.co for x in me.vertices]); V.append(v)
        for t in me.loop_triangles:
            F.append([n + k for k in t.vertices]); U.append([tuple(uv[q].uv) for q in t.loops] if uv else [(0, 0)] * 3); M.append(o)
        n += len(v)
    V = np.concatenate(V); B = BVHTree.FromPolygons([tuple(x) for x in V], F); c = Vector((0, 0, d[1])); im = {}
    def image(o):   # la photo de couleur de sa peau
        for sl in o.material_slots:
            for nd in sl.material.node_tree.nodes:
                if nd.type == 'BSDF_PRINCIPLED' and nd.inputs['Base Color'].is_linked:
                    q = nd.inputs['Base Color'].links[0].from_node
                    while q and q.type != 'TEX_IMAGE': q = next((l.from_node for e in q.inputs for l in e.links), None)
                    if q: i = q.image; a = np.empty(i.size[0] * i.size[1] * 4, 'f4'); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], 4)[..., :3]
        return None
    def rayon(u, v):
        a, b = u * 2 * math.pi, v * math.pi; e = Vector((math.sin(b) * math.cos(a), -math.sin(b) * math.sin(a), math.cos(b)))   # moteur (x, y, z) = (x, -z, y) ici
        return B.ray_cast(c, e)
    T = np.zeros((NV, NU), 'f4')
    for j in range(NV):
        for i in range(NU):
            r = rayon((i + .5) / NU, (j + .5) / NV); T[j, i] = r[3] if r[0] else 0
    S = np.zeros((PV, PU, 3), 'f4'); pris = {}
    for j in range(PV):
        for i in range(PU):
            r = rayon((i + .5) / PU, (j + .5) / PV)
            if not r[0]: continue
            k = r[2]; o = M[k]
            if o.name not in pris: pris[o.name] = image(o)
            A = pris[o.name]; a, b, g = (Vector(V[q]) for q in F[k]); p = r[0]; n = (b - a).cross(g - a); q2 = n.dot(n) or 1; w1 = (p - a).cross(g - a).dot(n) / q2; w2 = (b - a).cross(p - a).dot(n) / q2; w0 = 1 - w1 - w2
            if A is None: continue
            u = sum(w * t[0] for w, t in zip((w0, w1, w2), U[k])); v = sum(w * t[1] for w, t in zip((w0, w1, w2), U[k])); S[j, i] = A[int((v % 1) * A.shape[0]) % A.shape[0], int((u % 1) * A.shape[1]) % A.shape[1]]
    if teinte:   # la même retouche de couleur que sur la photo (teinte, saturation, clarté), en lumière réelle
        L = np.where(S <= .04045, S / 12.92, ((S + .055) / 1.055) ** 2.4); M, m = L.max(2), L.min(2); d = np.maximum(M - m, 1e-6); r_, g_, b_ = L[..., 0], L[..., 1], L[..., 2]
        h = np.where(M == r_, ((g_ - b_) / d) % 6, np.where(M == g_, (b_ - r_) / d + 2, (r_ - g_) / d + 4)) / 6; q = np.clip(np.where(M > 0, d / np.maximum(M, 1e-6), 0) * teinte[1], 0, 1); v = M * teinte[2]; h = (h + teinte[0] + .5) % 1 * 6
        f = lambda n: v - v * q * np.clip(np.minimum((n + h) % 6, 4 - (n + h) % 6), 0, 1); L = np.clip(np.stack([f(5), f(3), f(1)], -1), 0, 1); S = np.where(L <= .0031308, L * 12.92, 1.055 * L ** (1 / 2.4) - .055)
    return T, S


def piece(nom, k=1.0):
    """un fruit pour le moteur : sa photo (fond transparent) prise par la caméra de la vidéo, sa peau dépliée, sa forme"""
    from PIL import Image
    s = cadre(ech=150, transparent=True, k=k); lumieres(); t = table_test(); t.visible_camera = False; O, d = fruit(nom); T, S = relever(O, d, FRUITS[nom].get('teinte'))
    V = np.concatenate([np.array([x.co for x in o.data.vertices]) for o in O]); x, y, _ = ecran(V[:, 0], V[:, 2], -V[:, 1]); b = [max(0, int(x.min()) - 6), max(0, int(y.min()) - 6), min(L0, int(x.max()) + 7), min(H0, int(y.max()) + 7)]
    s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = b[0] / L0, b[2] / L0, 1 - b[3] / H0, 1 - b[1] / H0
    rendre(SORTIES / f'cut-{nom}.png'); a = np.clip(S, 0, 1); Image.fromarray((a * 255).round().astype('u1')).save(SORTIES / f'cut-{nom}_peau.png')
    im = Image.open(SORTIES / f'cut-{nom}.png'); json.dump({'boite': [b[0], b[1], *im.size], 'R': [round(float(v), 4) for v in d], 'rayons': [round(float(v), 4) for v in T.ravel()]}, open(SORTIES / f'cut-{nom}.json', 'w')); print('PIECE', nom, b, im.size, 'rayons', T.min().round(3), T.max().round(3), 'vides', int((T == 0).sum()))


def lumiere():
    """ce que la lumière de la cuisine fait à une face, selon où elle regarde : la clarté d'une chair blanche (la fenêtre, puis tout le reste), et
    l'éclat d'une face mouillée. Une boule posée à la place du fruit, photographiée ; rangé en 25 × 25 directions"""
    from PIL import Image
    G, sorties = 25, {}
    for quoi in ('chair', 'mouille'):
        for lampe in ('fenetre', 'reste'):
            s = cadre(ech=200, transparent=True, k=.5); s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; lumieres(); t = table_test(); t.visible_camera = False
            for o in list(bpy.context.scene.objects):
                if o.type == 'LIGHT' and (o.data.energy < 0 or (o.location.x > 0) == (lampe == 'fenetre')): bpy.data.objects.remove(o)
            if lampe == 'fenetre': ciel('#000000', 0)
            b = boule(1.0, 128); poser(b, 0, 0, 1.0, m=matiere('b', '#ffffff' if quoi == 'chair' else '#000000', .5 if quoi == 'chair' else .16, 0, 0, .35 if quoi == 'chair' else 0, 0 if quoi == 'chair' else .6))
            f = SP / f'cut-lum-{quoi}-{lampe}.exr'; s.render.filepath = str(f); bpy.ops.render.render(write_still=True); i = bpy.data.images.load(str(f), check_existing=False); i.colorspace_settings.name = 'Non-Color'; a = np.empty(i.size[0] * i.size[1] * 4, 'f4'); i.pixels.foreach_get(a); sorties[f'{quoi}_{lampe}'] = a.reshape(i.size[1], i.size[0], 4)[::-1, :, :3]
    a, p = 0, R(PENTE); T = {}
    for k, im in sorties.items():
        t = np.zeros((G, G, 3))
        for j in range(G):
            for i in range(G):
                nx, ny = -1 + 2 * i / (G - 1), 1 - 2 * j / (G - 1); q = math.hypot(nx, ny); m = .985 / q if q > .985 else 1; nx *= m; ny *= m; nz = math.sqrt(max(0, 1 - nx * nx - ny * ny))
                # la face regarde (droite nx, dessus ny, vers nous nz) : dans la pièce, puis où ce point de la boule tombe dans l'image
                X = nx; Y = ny * math.sin(p) - nz * math.cos(p); Z = ny * math.cos(p) + nz * math.sin(p); w = DIST + Y * math.cos(p) - (Z + 1 - HAUT) * math.sin(p); kk = PXU * DIST / w; sx = L0 / 2 + X * kk; sy = H0 / 2 - ((Z + 1 - HAUT) * math.cos(p) + Y * math.sin(p)) * kk
                x, y = int(sx * .5), int(sy * .5); t[j, i] = im[max(0, y - 1):y + 2, max(0, x - 1):x + 2].reshape(-1, 3).mean(0)
        T[k] = [round(float(v), 3) for v in t.ravel()]; print(k, t.max((0, 1)).round(2), t.mean((0, 1)).round(2))
    json.dump({'g': G, **T}, open(SORTIES / 'cut-lumiere.json', 'w'))


# ---------- les cuisines : le mur, le plan de travail, la planche, et ce qui traîne autour, tout droit devant la caméra ; seule la planche est tournée ----------
MUR = 5.6   # à quelle distance derrière la planche est le mur


def _bois_debout(D):
    """un vrai billot : des petits pavés de bois debout, chacun ses cernes et sa teinte"""
    c1, c2, c3 = (np.array(lin(c)) for c in D['bois']); l, h = 2400, 1640; g = np.random.default_rng(D.get('graine', 3)); X, Y = np.meshgrid(np.arange(l) / l * D['l'], np.arange(h) / h * D['p']); cote = D.get('pave', .43); jy = np.floor(Y / cote).astype(int); dec = (jy % 2) * .5 * cote; jx = np.floor((X + dec) / cote).astype(int)
    n = 40; cx, cy, ton, fr = g.uniform(-.9, .9, (n, n)), g.uniform(-.9, .9, (n, n)), g.normal(0, 1, (n, n)), g.uniform(26, 44, (n, n)); a, b = jx % n, jy % n; u = X + dec - (jx + .5) * cote; v = Y - (jy + .5) * cote; w = _bruit(l, h, 260, 11) - .5; r = np.hypot(u - cx[b, a], v - cy[b, a]) + .05 * w; cer = .5 + .5 * np.sin(r * fr[b, a] * 2 + 5 * ton[b, a]); cer = cer ** 1.6
    fin_ = _bruit(l, h, 7, 12, 3); t = np.clip(.42 + .17 * ton[b, a], 0, 1)[..., None]; c = c1 * (1 - t) + c2 * t; c = c * (1 - .22 * cer[..., None]) * (.90 + .20 * fin_[..., None]); joint = np.maximum(np.abs(u), np.abs(v)) / (cote / 2); q = np.clip((joint - .965) / .03, 0, 1)[..., None] * .75; c = c * (1 - q) + c3 * q
    return np.clip(np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055), 0, 1), np.clip(.55 - .10 * cer - .35 * q[..., 0] + .08 * fin_, 0, 1)


def _entailles(l, h, n, g):
    """les traces de couteau d'une planche qui sert : de fins sillons, presque tous dans deux sens"""
    from PIL import Image, ImageDraw
    im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        a = g.choice([0.02, 1.57]) + g.normal(0, .16); x, y = g.normal(.5, .19) * l, g.normal(.5, .19) * h; L = g.uniform(.04, .22) * l; d.line([(x - L * math.cos(a), y - L * math.sin(a)), (x + L * math.cos(a), y + L * math.sin(a))], fill=int(g.uniform(70, 220)), width=int(g.choice([1, 1, 2])))
    return np.asarray(im) / 255


def _maille(o):
    """une courbe épaissie devient un vrai solide (pour y creuser, y coller une image)"""
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); q = bpy.data.objects.new(o.name + '_m', me); bpy.context.scene.collection.objects.link(q); bpy.data.objects.remove(o); return q


def planche_(D):
    """la planche : son bois (ou sa pierre), ses bords ronds, sa rigole, ses traces de couteau"""
    l, p, ep = D.setdefault('l', 4.9), D.setdefault('p', 3.5), D.get('ep', .24); g = np.random.default_rng(7)
    if 'bois' in D: c, b = _bois_debout(D); e = _entailles(c.shape[1], c.shape[0], D.get('traces', 150), g); m = _peinte('planche-' + D['nom'], c * (1 - .20 * e[..., None]), np.clip(b - .5 * e, 0, 1), D.get('rug', .42), .12, .16)
    else: m = texture(D['tex'], '2k', D.get('ech', .42), relief=D.get('relief', .7), rot=D.get('rot', 90), projection='BOX', teinte=D.get('teinte'), rug=D.get('rug'))
    r = D.get('rond', .28); o = _maille(plaque([(0, 0, l, p, r)], ep / 2 - .045, .045, 8)); o.data.materials.clear(); poser(o, 0, 0, -ep / 2, m=m)
    if 'bois' in D:   # l'image couvre exactement la planche
        bpy.context.view_layer.update(); me = o.data; uv = me.uv_layers.active or me.uv_layers.new(name='uv'); 
        for q in me.loops: v = me.vertices[q.vertex_index].co; uv.data[q.index].uv = (v.x / l + .5, v.y / p + .5)
    if D.get('rigole', True):
        q = bpy.data.curves.new('rigole', 'CURVE'); q.dimensions = '3D'; q.bevel_depth = .055; q.bevel_resolution = 5; f = q.splines.new('POLY'); P = []; m0, r0 = .20, r * .75
        for k in range(4):
            sx, sy = (1, 1, -1, -1)[k], (-1, 1, 1, -1)[k]; cx, cy = sx * (l / 2 - m0 - r0), sy * (p / 2 - m0 - r0); a0 = (-90, 0, 90, 180)[k]
            for i in range(9): a = R(a0 + i * 90 / 8); P.append((cx + r0 * math.cos(a), cy + r0 * math.sin(a), 0))
        f.points.add(len(P) - 1); f.use_cyclic_u = True
        for i, v in enumerate(P): f.points[i].co = (*v, 1)
        t = bpy.data.objects.new('rigole', q); t2 = _maille(t); t2.hide_render = True; t2.location = (0, 0, .015); t2.rotation_euler = (0, 0, R(AZ))
        k = o.modifiers.new('r', 'BOOLEAN'); k.operation = 'DIFFERENCE'; k.solver = 'EXACT'; k.object = t2
    o.rotation_euler = (0, 0, R(AZ)); return o


def plan_travail(m, y0=-9, y1=MUR, z=-.24):
    q = boite(30, y1 - y0, .5, .02, 2); poser(q, 0, (y0 + y1) / 2, z - .25, m=m); return q


def objets(nom, x, y, h=None, l=None, rz=0, z=-.24, res='1k', garder=None):
    """un objet posé sur le plan de travail, à sa vraie proportion (h : sa hauteur, ou l : sa largeur)"""
    P = modele(nom, res, garder=garder); a, b, _ = bornes(P); d = b - a; e = h / d[2] if h else l / max(d[0], d[1]); P.scale = (e, e, e); P.rotation_euler = (0, 0, R(rz)); a, b, _ = bornes(P); P.location = (x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2, z - a[2]); return P


def torchon(x, y, l, p, c, raie, z=-.24, rz=0, plis=4.5, h=.20):
    """un torchon de lin à rayures, un peu froissé"""
    import random; m = matiere('lin', c, .9, 0); t = m.node_tree; N = t.nodes.new; L = t.links.new; b = t.nodes['Principled BSDF']; k = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(k.outputs['UV'], s.inputs[0]); w = N('ShaderNodeMath'); w.operation = 'FRACT'; q = N('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 5; L(s.outputs[0], q.inputs[0]); L(q.outputs[0], w.inputs[0]); g = N('ShaderNodeMath'); g.operation = 'LESS_THAN'; g.inputs[1].default_value = .16; L(w.outputs[0], g.inputs[0]); x_ = N('ShaderNodeMix'); x_.data_type = 'RGBA'; x_.inputs[6].default_value = (*lin(c), 1); x_.inputs[7].default_value = (*lin(raie), 1); L(g.outputs[0], x_.inputs[0]); L(x_.outputs[2], b.inputs['Base Color'])
    v = N('ShaderNodeTexWave'); v.inputs['Scale'].default_value = 60; v.inputs['Distortion'].default_value = .6; L(k.outputs['UV'], v.inputs['Vector']); u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = .12; L(v.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    n = 90; g = np.random.default_rng(5); F = [(g.uniform(0, 6.28), g.uniform(1.2, 3.2), g.uniform(-.9, .9)) for _ in range(6)]; V, Q, U = [], [], []
    for j in range(n + 1):
        for i in range(n + 1): a, e = i / n - .5, j / n - .5; zz = sum(math.sin(f * plis * (a * math.cos(o) + e * math.sin(o)) * 2 + d) for d, f, o in F) / 6; bord = min(1, 6 * (.5 - max(abs(a), abs(e)))); V.append((a * l + .06 * zz, e * p + .05 * math.sin(a * 9), .03 + h * max(0, zz + .1) * bord)); U.append((i / n, j / n))
    for j in range(n):
        for i in range(n): k_ = j * (n + 1) + i; Q.append((k_, k_ + 1, k_ + n + 2, k_ + n + 1))
    me = bpy.data.meshes.new('torchon'); me.from_pydata(V, [], Q); uv = me.uv_layers.new(name='uv')
    for f in me.polygons:
        for a, b_ in zip(f.vertices, f.loop_indices): uv.data[b_].uv = U[a]
    me.update(); o = bpy.data.objects.new('torchon', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .025; poser(o, x, y, z, rz=rz, m=m); return o


def _verres(x, y, c, z=-.24, r=.55, h=1.35, plein=.8, couvercle='#c9a06a'):
    """un bocal d'épices : du verre, ce qu'il y a dedans, et son bouchon"""
    q = tourner([(0, 0), (r * .94, 0), (r, .06), (r, h * .84), (r * .84, h * .93), (r * .84, h)]); poser(q, x, y, z, m=matiere('verre', '#ffffff', .03, 0, transmission=1.0)); q = cylindre(r * .92, h * .82 * plein, .04, 64); poser(q, x, y, z + .05 + h * .41 * plein, m=matiere('epice', c, .85, 0, bosse=(26, .5))); q = cylindre(r * .82, .24, .05, 64); poser(q, x, y, z + h + .08, m=matiere('bouchon', couvercle, .7, 0, bosse=(14, .2)))


def _herbes(x, y, c=('#4f8f3a', '#6aa84a', '#3d7a30'), pot_c='#b9613f', z=-.24, r=.95, h=1.5, feuilles=150, graine=2):
    """un pot d'herbes fraîches : de vraies petites feuilles bombées"""
    import random; random.seed(graine); q = tourner([(0, 0), (r * .72, 0), (r * .98, h * .80), (r * 1.08, h * .80), (r * 1.08, h), (r * .93, h), (r * .88, h * .86), (0, h * .86)]); poser(q, x, y, z, m=matiere('terre', pot_c, .82, .03, bosse=(8, .12))); m = [matiere('f', v, .42, .2, sousp=.10) for v in c]
    for i in range(feuilles):
        a, t = random.uniform(0, 6.28), random.random(); d = r * (.15 + 1.12 * t ** .6); k = random.uniform(.24, .46); V, F = [], []
        for j in range(7):
            u = j / 6; w = k * .52 * math.sin(math.pi * min(1, u * .94 + .04)) ** .8; V += [(u * k * 1.5, -w, .10 * k), (u * k * 1.5, 0, -.10 * k), (u * k * 1.5, w, .10 * k)]
        for j in range(6): b = j * 3; F += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
        me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('u', 'SUBSURF'); q.render_levels = 1; o.data.materials.append(m[i % len(m)]); o.location = (x + d * math.cos(a), y + d * math.sin(a), z + h + .1 + (1 - t) * 1.15 * random.uniform(.5, 1.05) + random.uniform(-.05, .2)); o.rotation_euler = (random.uniform(-.5, .5), random.uniform(-.75, .35), a + random.uniform(-.6, .6))


def _carreaux(C, joint, cote=1.3, h=None, decale=False, y=MUR, vernis=.7, rug=.16, bombe=.02, jeu=.07, varie=.10, graine=4):
    """un mur de carreaux émaillés à la main : chacun sa teinte, sa bosse et son reflet"""
    import random; random.seed(graine); h = h or cote; m = matiere('joint', joint, .9); plan(40, 16, 0, y + .06, 6, 90, m=m); Mx = []
    for q in C:
        for k in range(5): v = [min(1, max(0, a * (1 + varie * (k - 2)))) for a in lin(q)]; Mx.append(matiere('ca', tuple(v), rug, vernis, bosse=(1.6, .10)))
    b = boite(cote - jeu, .16, h - jeu, .05, 4); base = b.data; b.hide_render = True; n = 0; z = -.24
    while z < 12:
        x = -10 + (cote / 2 if decale and n % 2 else 0)
        while x < 10: o = bpy.data.objects.new('c', base.copy()); o.data.materials.append(random.choice(Mx)); bpy.context.scene.collection.objects.link(o); o.location = (x, y + random.uniform(-.012, .012), z + h / 2); o.rotation_euler = (R(random.uniform(-1.1, 1.1)), 0, R(random.uniform(-1.1, 1.1))); x += cote
        z += h; n += 1


def _inox(rug=.30):
    """de l'acier brossé : de fines rayures dans un sens"""
    m = matiere('inox', '#a9afb3', rug, 0, 1.0); t = m.node_tree; N = t.nodes.new; L = t.links.new; b = t.nodes['Principled BSDF']; k = N('ShaderNodeTexCoord'); q = N('ShaderNodeMapping'); q.inputs['Scale'].default_value = (1.2, 160, 160); L(k.outputs['Object'], q.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.0; n.inputs['Detail'].default_value = 3; L(q.outputs[0], n.inputs['Vector']); u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = .10; L(n.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal']); return m


def _casserole(x, y, r=1.5, h=1.7, a=200, z=-.24, m=None):
    m = m or matiere('acier', '#c4c9cc', .16, 0, 1.0); q = tourner([(0, 0), (r * .95, 0), (r, .06), (r, h - .05), (r + .07, h), (r - .02, h + .02), (r - .06, h - .08), (r - .08, .12), (0, .10)]); poser(q, x, y, z, m=m); lisse(q, 40)
    q = boite(2.6, .34, .11, .05, 4); poser(q, x + math.cos(R(a)) * (r + 1.2), y + math.sin(R(a)) * (r + 1.2), z + h * .82, rz=a, m=m)


def _bouteille(x, y, c='#1d3a22', r=.86, h=7.2, z=-.24, bouchon='#b98a5a'):
    q = tourner([(0, .18), (r * .7, .05), (r * .92, 0), (r, .12), (r, h * .58), (r * .93, h * .64), (r * .5, h * .74), (r * .36, h * .80), (r * .35, h * .97), (r * .41, h * .972), (r * .41, h), (r * .30, h), (0, h * .99)]); poser(q, x, y, z, m=matiere('verre', c, .04, .5, 0, 0, .7)); lisse(q, 40)


def _cageot(x, y, fruit_, l=3.3, p=2.3, h=1.15, cote=1.2, rz=0, z=-.24, bois='#c79a63', graine=1, nb=11):
    """un cageot de marché : ses lattes, et ses fruits bien rangés (aucun ne rentre dans un autre)"""
    import random; random.seed(graine); m = texture('oak_veneer_01', '1k', .5, relief=.8, rot=0, projection='BOX', teinte=bois, rug=.7); c, s_ = math.cos(R(rz)), math.sin(R(rz)); W = lambda u, v: (x + u * c - v * s_, y + u * s_ + v * c)
    for k in range(3):
        for sv in (-1, 1): q = boite(l, .07, h * .27, .015, 2); poser(q, *W(0, sv * p / 2), z + .08 + h * (.14 + k * .335), rz=rz + random.uniform(-.5, .5), m=m)
        for su in (-1, 1): q = boite(.07, p, h * .27, .015, 2); poser(q, *W(su * l / 2, 0), z + .08 + h * (.14 + k * .335), rz=rz, m=m)
    for su in (-1, 1):
        for sv in (-1, 1): q = boite(.24, .24, h + .16, .02, 2); poser(q, *W(su * (l / 2 - .16), sv * (p / 2 - .16)), z + h / 2 + .08, rz=rz, m=m)
    q = boite(l, p, .06, .01, 1); poser(q, x, y, z + h * .38, rz=rz, m=m); d = cote * .97; T = []; bas = z + h * .42
    for _ in range(nb):   # chacun roule jusqu'à la place la plus basse
        best = None
        for _ in range(2500):
            u, v = random.uniform(-1, 1) * (l / 2 - d * .52), random.uniform(-1, 1) * (p / 2 - d * .52); w = max([bas] + [c_ + math.sqrt(d * d - (u - a) ** 2 - (v - b) ** 2) for a, b, c_ in T if (u - a) ** 2 + (v - b) ** 2 < d * d]) + .10 * math.hypot(u, v)
            if best is None or w < best[2]: best = (u, v, w)
        u, v, w = best; T.append((u, v, w - .10 * math.hypot(u, v)))
    for u, v, w in T: a, b = W(u, v); objets(fruit_, a, b, l=cote * random.uniform(.96, 1.02), rz=random.uniform(0, 360), z=w)


def _campagne():
    _carreaux(['#e9d9b9', '#e2cfaa', '#eee2c6'], '#cdbd9f', 1.25, vernis=.45, rug=.24); plan_travail(texture('wood_table_001', '2k', .16, rot=0, projection='BOX', relief=.8))
    objets('brass_pot_01', -2.6, 3.7, l=2.9, rz=30); _herbes(2.7, 3.7, graine=2); objets('yellow_onion', 1.05, 4.6, l=1.25, rz=40); objets('yellow_onion', -.45, 4.85, l=1.15, rz=160)
    torchon(1.15, -2.75, 2.5, 1.7, '#cdc3b0', '#a3442e', rz=30)
    return dict(nom='campagne', bois=('#b9824a', '#7d4a24', '#3c2110'))


def _bistrot():
    _carreaux(['#f4f1e8', '#eeebe2'], '#5d5a54', 2.0, 1.0, True, vernis=.7, rug=.10, bombe=.03, varie=.03); plan_travail(texture('marble_rock_02', '2k', .10, projection='BOX', teinte='#4b5350', rug=.25, relief=.2))
    _bouteille(-2.55, 4.1, '#17301b'); 
    for x, y, z, q in ((-.95, 4.7, -.24, 20), (.05, 4.5, -.24, 100), (-.2, 5.05, -.24, 160)): o = boule(.42, 64); poser(o, x, y, z + .40, rz=q, e=(1.28, .98, .98), m=matiere('oeuf', '#c98d63', .5, .05, sousp=.08, bosse=(18, .05)))
    objets('carved_wooden_plate', 2.35, 3.7, l=3.1); objets('croissant', 2.1, 3.5, l=1.75, rz=25, z=-.02); objets('croissant', 2.75, 4.05, l=1.75, rz=200, z=.18)
    torchon(1.15, -2.75, 2.5, 1.7, '#cfcabd', '#27406b', rz=30)
    return dict(nom='bistrot', bois=('#d8b485', '#b48852', '#6b4420'), pave=.52, graine=8)


def _mer():
    _carreaux(['#2f7ea1', '#3f92b3', '#23698c', '#69aebf', '#e4e9e1'], '#e6e9e2', 1.05, vernis=.7, rug=.12, varie=.08); plan_travail(texture('white_stucco', '2k', .12, projection='BOX', teinte='#efe9dc', rug=.5, relief=.4))
    q = tourner([(0, 0), (.7, 0), (.78, .10), (1.25, .55), (1.55, 1.15), (1.62, 1.18), (1.60, 1.10), (1.30, .55), (.75, .20), (0, .16)]); poser(q, -2.35, 3.7, -.24, m=matiere('faience', '#f4f1e8', .14, .8)); lisse(q, 50)
    for x, y, z, r in ((-2.95, 3.45, .42, 20), (-1.85, 3.35, .42, 130), (-2.35, 4.35, .46, 250), (-2.38, 3.6, 1.02, 70)): objets('lemon', x, y, l=1.12, rz=r, z=z)
    objets('ceramic_vase_01', 2.9, 4.2, h=3.4); objets('food_lime_01', 1.25, 4.3, l=1.0, rz=50); objets('food_lime_01', .1, 4.8, l=.98, rz=170)
    torchon(1.15, -2.75, 2.5, 1.7, '#cdc9bc', '#2f7ea1', rz=30)
    return dict(nom='mer', bois=('#dfc296', '#bf955f', '#7d5527'), pave=.46, graine=5)


def _chef():
    _carreaux(['#1f4a3c', '#26574a', '#193d33', '#2c6152'], '#12241e', 1.5, .75, True, vernis=.7, rug=.10, varie=.10); plan_travail(_inox())
    _casserole(-2.35, 3.8); _verres(1.35, 4.7, '#b5411f'); _verres(2.6, 4.5, '#d9a12f'); _verres(.05, 4.8, '#4d6b2a')
    torchon(1.15, -2.75, 2.5, 1.7, '#c3c7c0', '#1f4a3c', rz=30)
    return dict(nom='chef', bois=('#8a6242', '#5a3822', '#26150b'), pave=.40, graine=6, rug=.36)


def _marche():
    m = texture('blue_painted_planks', '2k', .11, rot=90, projection='BOX', teinte='#b7dcd3', relief=.7); plan(40, 16, 0, MUR + .4, 6, 90, m=m); plan_travail(texture('weathered_planks', '2k', .13, projection='BOX', relief=.8))
    _cageot(-2.5, 3.9, 'food_apple_01', cote=1.18, rz=7, graine=2, nb=6); _cageot(2.0, 4.1, 'lemon', cote=1.05, rz=-9, graine=5, nb=8)
    torchon(1.15, -2.75, 2.5, 1.7, '#cbbd9f', '#6d7d35', rz=30)
    return dict(nom='marche', tex='oak_veneer_01', ech=.34, rug=.45)


def _dehors(nom, force, rot, res='4k'):
    """ce qu'on voit au loin est une vraie photo à 360° ; la lumière, elle, reste celle de toutes les cuisines"""
    t = bpy.context.scene.world.node_tree; N = t.nodes.new; L = t.links.new; uni_ = next(n for n in t.nodes if n.type == 'BACKGROUND'); sortie = next(n for n in t.nodes if n.type == 'OUTPUT_WORLD'); u = _json(f'https://api.polyhaven.com/files/{nom}')['hdri'][res]['hdr']['url']
    e = N('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(str(_prendre(u, RESERVE / 'ciels' / u.rsplit('/', 1)[1]))); m = N('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, R(rot)); c = N('ShaderNodeTexCoord'); L(c.outputs['Generated'], m.inputs[0]); L(m.outputs[0], e.inputs[0]); b = N('ShaderNodeBackground'); L(e.outputs[0], b.inputs[0]); b.inputs[1].default_value = force
    p_ = N('ShaderNodeLightPath'); x = N('ShaderNodeMixShader'); L(p_.outputs['Is Camera Ray'], x.inputs[0]); L(uni_.outputs[0], x.inputs[1]); L(b.outputs[0], x.inputs[2]); L(x.outputs[0], sortie.inputs[0])


def _jardin():
    _dehors('killesberg_park', 3.0, 40); plan_travail(texture('weathered_planks', '2k', .15, rot=90, projection='BOX', relief=.8, teinte='#b59a78'), y1=4.4)
    _herbes(-2.7, 3.2, ('#5f9d3f', '#79b552', '#4a8434'), graine=4); objets('watering_can_metal_01', 2.05, 3.3, l=3.2, rz=150)
    torchon(1.15, -2.75, 2.5, 1.7, '#cdc4b0', '#c46f28', rz=30)
    return dict(nom='jardin', bois=('#c78f55', '#8f5a2c', '#4a2a12'), pave=.48, graine=9)


CUISINES = {'campagne': _campagne, 'bistrot': _bistrot, 'mer': _mer, 'chef': _chef, 'marche': _marche, 'jardin': _jardin}


# ---------- les couteaux : la lame est faite dans son plan (u du talon à la pointe, v du fil au dos), puis posée pour trancher dans chaque sens ----------
def _lame(couteau):
    """le tour de la lame, et ses deux faces : épaisse au dos, rien au fil"""
    if couteau == 'chef':
        bas = [(0, 0), (.6, 0), (1.3, .0), (1.9, .02), (2.4, .075), (2.8, .17), (3.1, .29), (3.34, .43)]; haut = [(3.34, .47), (3.0, .66), (2.5, .82), (1.9, .92), (1.2, .965), (.5, .98), (0, .98)]
    else:
        bas = [(0, 0), (.8, 0), (1.6, 0), (2.4, .0), (2.95, .015), (3.06, .05)]; haut = [(3.10, .13), (3.10, .74), (3.04, .90), (2.92, .97), (2.2, .985), (1.1, .985), (0, .985)]
    return bas, haut


def _fluide(P, n=10):
    """les mêmes points, reliés par une courbe douce"""
    P = np.array(P, float); Q = np.concatenate([P[:1] * 2 - P[1:2], P, P[-1:] * 2 - P[-2:-1]]); R_ = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; R_.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return R_ + [tuple(P[-1])]


def _reflet_acier(l=2048, h=640):
    """ce que l'acier poli renvoie : une pièce claire, en larges bandes douces qui filent en biais"""
    X, Y = np.meshgrid(np.arange(l) / l, np.arange(h) / h); d = X * 1.0 + Y * .16 + .02 * (_bruit(l, h, 500, 31, 3) - .5); g = lambda c, w: np.exp(-((d - c) / w) ** 2); return np.clip(.50 + .42 * g(.20, .10) + .20 * g(.36, .035) + .34 * g(.74, .15) - .16 * g(.50, .07) - .10 * g(1.02, .10), 0, 1.1)


def _acier(nom, fond):
    """un acier clair : un peu miroir, et le reflet de la pièce peint dessus"""
    m = _peinte(nom, np.clip(np.repeat(fond[..., None], 3, 2) * np.array([.965, .99, 1.02]), 0, 1), None, .26, 0); g = m.node_tree; b = g.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = .30; q = b.inputs['Base Color'].links[0].from_socket; g.links.new(q, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .30; return m


def _damas(l=2048, h=640):
    """l'acier replié d'un couteau japonais : des veines qui ondulent le long du fil, et des coups de marteau vers le dos"""
    X, Y = np.meshgrid(np.arange(l) / l, np.arange(h) / h); n = _bruit(l, h, 300, 21, 4) - .5; m = _bruit(l, h, 90, 22, 3) - .5; v = np.sin((Y * 11 + 2.6 * n + .8 * m) * 6.28); v = .5 + .5 * np.sign(v) * np.abs(v) ** .45; f = np.clip((Y - .20 - .03 * np.sin(X * 40) - .05 * n) / .02, 0, 1); f2 = np.clip((.66 - Y - .05 * n) / .02, 0, 1); return np.clip(.62 + f * f2 * (.20 * v - .12), 0, 1), f2


def couteau(nom, sens, k=1.3):
    """un couteau, au moment où son fil touche la planche, dans un des trois sens de coupe : x (le plan de gauche à droite), z (de l'avant vers l'arrière), y (à plat, à mi-hauteur)"""
    LARGE = 1160 + 1000; s = cadre(l=LARGE, ech=150, transparent=True, k=k); lumieres(); from pistes import reflets; reflets('brown_photostudio_02', .55, 60); t = table_test(6, 4.4); t.visible_camera = t.visible_glossy = False; bas, haut = _lame(nom); T = _fluide(bas) + _fluide(haut) if nom == 'chef' else bas + haut
    ep = .055; bm = bmesh.new(); F = [bm.verts.new((u, sg * ep / 2 * min(1, max(.02, v / .62)), v)) for sg in (-1, 1) for u, v in T]; n = len(T); bm.faces.new(F[:n][::-1]); bm.faces.new(F[n:])
    for i in range(n): bm.faces.new((F[i], F[(i + 1) % n], F[n + (i + 1) % n], F[n + i]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('lame'); bm.to_mesh(me); bm.free(); uv = me.uv_layers.new(name='uv')
    for q in me.loops: v = me.vertices[q.vertex_index].co; uv.data[q.index].uv = (v.x / 3.34, v.z)
    L = bpy.data.objects.new('lame', me); bpy.context.scene.collection.objects.link(L); P = []
    if nom == 'chef':
        X = _reflet_acier(); m = _acier('acier', X * (.97 + .06 * (_bruit(2048, 640, 9, 33, 2) - .5)))
    else:
        d, dos = _damas(); m = _acier('damas', (_reflet_acier() * .62 + .30) * (d / .62) ** 1.25); g = m.node_tree; b = g.nodes['Principled BSDF']; N = g.nodes.new; co = N('ShaderNodeTexCoord'); w = N('ShaderNodeTexVoronoi'); w.inputs['Scale'].default_value = 8.5; w.feature = 'SMOOTH_F1'; g.links.new(co.outputs['Object'], w.inputs['Vector']); sp = N('ShaderNodeSeparateXYZ'); g.links.new(co.outputs['Object'], sp.inputs[0]); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .62; mr.inputs[2].default_value = .74; g.links.new(sp.outputs[2], mr.inputs[0]); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; g.links.new(w.outputs[0], mu.inputs[0]); g.links.new(mr.outputs[0], mu.inputs[1]); u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = .30; u.inputs['Distance'].default_value = .10; g.links.new(mu.outputs[0], u.inputs['Height']); g.links.new(u.outputs[0], b.inputs['Normal'])
    L.data.materials.append(m); P.append(L); poli = matiere('mitre', '#c4c9cc', .16, 0, 1.0)
    if nom == 'chef':   # la mitre, la soie, les plaquettes noires et leurs trois rivets
        q = boite(.30, .25, .66, .06, 5); q.location = (-.12, 0, .63); q.data.materials.append(poli); P.append(q); noir = matiere('manche', '#17181a', .34, .3, bosse=(40, .04)); V = [(-.10, .62, .30), (-.34, .615, .30), (-.9, .60, .31), (-1.7, .575, .29), (-2.3, .54, .32), (-2.75, .47, .37), (-2.98, .44, .30)]; bm = bmesh.new(); R_ = []
        for u, v, h in V: R_.append([bm.verts.new((u, .155 * math.copysign(abs(math.cos(a)) ** .55, math.cos(a)), v + h * math.copysign(abs(math.sin(a)) ** .75, math.sin(a)))) for a in [i * 2 * math.pi / 28 for i in range(28)]])
        for a, b in zip(R_, R_[1:]):
            for i in range(28): bm.faces.new((a[i], a[(i + 1) % 28], b[(i + 1) % 28], b[i]))
        bm.faces.new(R_[0][::-1]); bm.faces.new(R_[-1]); me = bpy.data.meshes.new('manche'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); q = bpy.data.objects.new('manche', me); bpy.context.scene.collection.objects.link(q); w = q.modifiers.new('u', 'SUBSURF'); w.levels = w.render_levels = 2; lisse(q, 180); q.data.materials.append(noir); P.append(q)
        for u in (-.75, -1.45, -2.15): q = cylindre(.075, .335, .012, 48); q.rotation_euler = (R(90), 0, 0); q.location = (u, 0, .59); q.data.materials.append(poli); P.append(q)
    else:   # une virole de corne, un manche octogonal en bois clair
        q = cylindre(.235, .42, .03, 8); q.rotation_euler = (0, R(90), 0); q.location = (-.24, 0, .60); q.data.materials.append(matiere('corne', '#1d1613', .22, .5)); P.append(q); q = cylindre(.225, 2.7, .03, 8); q.rotation_euler = (0, R(90), 0); q.location = (-1.79, 0, .60); q.data.materials.append(texture('oak_veneer_01', '1k', .9, relief=.8, projection='BOX', teinte='#e2c39a', rug=.5, rot=90)); P.append(q)
    # du plan de la lame au repère de la planche : (u, épaisseur, v) -> atelier (x, y, z), puis on tourne avec la planche
    u0 = 1.68; M = {'x': Matrix(((0, 1, 0, 0), (1, 0, 0, -u0), (0, 0, 1, 0), (0, 0, 0, 1))), 'z': Matrix(((-1, 0, 0, u0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))), 'y': Matrix(((0, 0, 1, 0), (1, 0, 0, -u0), (0, 1, 0, .95), (0, 0, 0, 1)))}[sens]; T = Matrix.Rotation(R(AZ), 4, 'Z') @ M; bpy.context.view_layer.update()
    for o in P: o.matrix_world = T @ o.matrix_world
    bpy.context.view_layer.update(); f = SORTIES / f'cut-couteau_{nom}_{sens}.png'; rendre(f)
    from PIL import Image
    im = Image.open(f); b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im.crop(b).save(f); json.dump({'boite': [round(b[0] / k - (LARGE - L0) / 2, 3), round(b[1] / k, 3), round((b[2] - b[0]) / k, 3), round((b[3] - b[1]) / k, 3)], 'k': k}, open(f.with_suffix('.json'), 'w')); print('PIECE', nom, sens, b, flush=True)


def cuisine(nom, k=1.0, flou=1.1):
    cadre(ech=140, k=k, flou=flou); lumieres(); D = CUISINES[nom](); planche_(D); aire(0, 1.5, 9.5, 260, 7.0, '#fff1dc', (0, MUR, 1.5)); rendre(SORTIES / f'cut-cuisine_{nom}.png')


# ---------- l'enseigne : une tringle, deux crochets, un panneau, et deux compteurs à rouleaux (les chiffres et les mots sont écrits par le moteur) ----------
EL, EH = 1160, 480      # l'image : 100 points par unité ; son coin est à (-40, 60) dans la vidéo
PANNEAU = (110, 90, 940, 340, 26)                          # x, y, l, h, arrondi, dans l'image
CASES = [(212 + 70 * i, 302) for i in range(3)] + [(502 + 70 * i + (18 if i > 2 else 0), 302) for i in range(6)]; CASE = (66, 88)   # le coin de chaque chiffre, et sa taille


def enseigne(nom):
    s = neuf(EL, EH, 150, transparent=True, rendu='Standard'); s.cycles.max_bounces = 8; ciel('#dfe8f2', .55); camera(0, -40, 0, (0, 0, 0), ortho=EL / 100); aire(-7, -9, 6.5, 900, 5, '#fff4e2', (0, 0, 0)); aire(6, -8, -1, 180, 4, '#ffe3c0', (0, 0, 0))
    from pistes import reflets; reflets('brown_photostudio_02', .75, 60); X = lambda x: x / 100 - EL / 200; Z = lambda y: EH / 200 - y / 100
    ton = {'ardoise': ('#c79a4e', .24), 'email': ('#c79a4e', .20), 'bois': ('#3a3d40', .34)}[nom]; metal = matiere('metal', ton[0], ton[1], 0, 1.0)
    q = cylindre(.085, 14, .0, 48); poser(q, 0, .55, Z(46), 0, 90, 0, m=metal)
    for x in (220, 940):   # deux crochets en S
        P = [(0, .55 + .16 * math.sin(a), Z(46) + .16 * math.cos(a) + .02) for a in [R(v) for v in range(-150, 91, 20)]] + [(0, .60, Z(64)), (0, .30, Z(84)), (0, .10, Z(96))] + [(0, .02 + .14 * math.cos(R(v)), Z(104) - .14 + .14 * math.sin(R(v))) for v in range(60, -160, -24)]
        c = bpy.data.curves.new('crochet', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .042; c.bevel_resolution = 6; f = c.splines.new('NURBS'); f.points.add(len(P) - 1); f.use_endpoint_u = True; f.order_u = 4
        for k, v in enumerate(P): f.points[k].co = (*v, 1)
        o = bpy.data.objects.new('crochet', c); bpy.context.scene.collection.objects.link(o); o.location = (X(x), 0, 0); c.materials.append(metal)
    x, y, l, h, r = PANNEAU; cx, cz = X(x + l / 2), Z(y + h / 2); l, h, r = l / 100, h / 100, r / 100
    if nom == 'ardoise':
        m = matiere('ardoise', '#23282b', .78, 0, bosse=(5.5, .10)); g = m.node_tree; N = g.nodes.new; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.1; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .62; g.links.new(co.outputs['Object'], n.inputs['Vector']); w = N('ShaderNodeMix'); w.data_type = 'RGBA'; w.inputs[6].default_value = (*lin('#1d2225'), 1); w.inputs[7].default_value = (*lin('#4a5154'), 1); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .38; mr.inputs[2].default_value = .78; g.links.new(n.outputs[0], mr.inputs[0]); g.links.new(mr.outputs[0], w.inputs[0]); g.links.new(w.outputs[2], g.nodes['Principled BSDF'].inputs['Base Color'])
        q = plaque([(cx, cz, l - .2, h - .2, .02)], .05, .01, 2); q.location.y = .04; q.data.materials.append(m); b = texture('oak_veneer_01', '2k', .5, relief=1, rot=90, projection='BOX', teinte='#c9a06e', rug=.55); b2 = texture('oak_veneer_01', '2k', .5, relief=1, rot=0, projection='BOX', teinte='#c9a06e', rug=.55); e = .24
        for sx, sz, L_, V in ((0, 1, l, 0), (0, -1, l, 0), (1, 0, h, 1), (-1, 0, h, 1)):   # quatre baguettes, coupées en onglet
            bm = bmesh.new(); a, d = L_ / 2, e; P = [(-a, 0), (a, 0), (a - d, -d), (-a + d, -d)]; F = [bm.verts.new((u, yy, v)) for yy in (-.10, .10) for u, v in P]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([F[k] for k in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); biseauter(o, .025, 3); o.location = (cx + sx * l / 2, 0, cz + sz * h / 2); o.rotation_euler = (0, R(0 if sz > 0 else 180 if sz < 0 else 90 if sx > 0 else -90), 0); o.data.materials.append(b if V else b2)
    elif nom == 'email':
        blanc = matiere('email', '#efe9da', .16, .9, bosse=(1.4, .05)); bleu = matiere('bleu', '#1f3f6b', .16, .9); q = plaque([(cx, cz, l, h, r)], .03, .035, 6); q.data.materials.append(bleu); q = plaque([(cx, cz, l - .22, h - .22, r * .72)], .075, .02, 5); q.data.materials.append(blanc); q = plaque([(cx, cz, l - .36, h - .36, r * .5), (cx, cz, l - .42, h - .42, r * .42)], .098, .003, 2); q.data.materials.append(bleu)
        for sx in (-1, 1):
            for sz in (-1, 1): q = cylindre(.085, .06, .02, 40); q.rotation_euler = (R(90), 0, 0); q.location = (cx + sx * (l / 2 - .40), -.11, cz + sz * (h / 2 - .40)); q.data.materials.append(metal)
    else:
        b = texture('oak_veneer_01', '2k', .30, relief=1.0, rot=0, projection='BOX', rug=.5, teinte='#ffdca6'); q = _maille(plaque([(cx, cz, l, h, r)], .05, .05, 6)); q.rotation_euler = (R(90), 0, 0); q.data.materials.clear(); q.data.materials.append(b); q = plaque([(cx, cz, l - .22, h - .22, r * .6), (cx, cz, l - .27, h - .27, r * .52)], .099, .002, 1); q.data.materials.append(matiere('brule', '#4a2a14', .9))
    # les deux compteurs : un cadre de métal, une fenêtre par chiffre, et derrière, un rouleau
    fond = matiere('rouleau', {'ardoise': '#16181a', 'email': '#e9e2cf', 'bois': '#16181a'}[nom], .38, .15); a, d = CASE
    for G in (CASES[:3], CASES[3:]):
        x0, x1 = G[0][0] - 12, G[-1][0] + a + 12; y0, y1 = G[0][1] - 10, G[0][1] + d + 10; W = [(X(gx + a / 2), Z(gy + d / 2), a / 100 - .05, d / 100 - .02, .07) for gx, gy in G]
        q = plaque([(X((x0 + x1) / 2), Z((y0 + y1) / 2), (x1 - x0) / 100, (y1 - y0) / 100, .13)] + W, .07, .03, 5); q.location.y = -.24; q.data.materials.append(metal)
        V, F = [], []; l2 = (x1 - x0) / 200 - .06; n = 40   # un bout de rouleau, juste ce que la fenêtre montre
        for k in range(n + 1): b = R(-29 + 58 * k / n); V += [(sx * l2, .72 - math.cos(b), math.sin(b)) for sx in (-1, 1)]
        for k in range(n): F.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        me = bpy.data.meshes.new('rouleau'); me.from_pydata(V, [], F); me.update(); q = bpy.data.objects.new('rouleau', me); poser(q, X((x0 + x1) / 2), 0, Z((y0 + y1) / 2), m=fond); lisse(q, 60)
    rendre(SORTIES / f'cut-enseigne_{nom}.png')


if __name__ == '__main__':
    for a in sys.argv[1:]:
        q = a.split(':')
        if q[0] == 'piece': piece(q[1], 2.0)
        if q[0] == 'lumiere': lumiere()
        if q[0] == 'couteau': couteau(q[1], q[2], float(q[3]) if len(q) > 3 else 1.3)
        if q[0] == 'enseigne': enseigne(q[1])
        if q[0] == 'cuisine': cuisine(q[1], float(q[2]) if len(q) > 2 else 1.0)
