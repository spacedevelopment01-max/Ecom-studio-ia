"""Film 6, « La résolution » : la neige, les années en lettres d'ampoules, la chaîne congelée, les cadeaux de Clap."""
from objets import *
import annee_plans as AP
from annee_ecrans import chaine, carnet
_H = {}
def h_neige(x, y, col=6.6):
    """la hauteur de la neige : plate devant, puis une grande butte derrière"""
    if 'b' not in _H: _H['b'], _H['c'] = bruit(400, 4, 5), bruit(400, 6, 8)
    X, Y = np.asarray(x, np.float32), np.asarray(y, np.float32); lit = lambda B, e: cv2.remap(B, (np.atleast_2d(X) * e + 200).astype(np.float32), (np.atleast_2d(Y) * e + 90).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); k = np.clip((np.atleast_2d(Y) - 1.6) / 6.2, 0, 1); k = k * k * (3 - 2 * k)
    z = col * k + (lit(_H['b'], 6) - .5) * (.55 + 1.3 * k) + (lit(_H['c'], 14) - .5) * .34; return float(z[0, 0]) if X.ndim == 0 else z
def matiere_neige():
    m = matiere('neige', '#eef3ff', .62, sousp=.0, bosse=(9, .28)); t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexVoronoi'); n.inputs['Scale'].default_value = 60; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 0; r.inputs['From Max'].default_value = .16; r.inputs['To Min'].default_value = .18; r.inputs['To Max'].default_value = .66; t.links.new(n.outputs['Distance'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness']); return m
def nm():
    if 'neige' not in M: M['neige'] = matiere_neige()
    return M['neige']
def sol(col=6.6, trous=()):
    """trous = [(x, y, rayon, hauteur)…] : un petit tas ou un creux autour de ce qui est planté"""
    s = np.sinh(np.linspace(-3.0, 3.0, 190)) / math.sinh(3.0); X, Y = np.meshgrid(s * 34, np.concatenate([np.linspace(-13, 10, 200), 10 + 40 * np.linspace(.01, 1, 30) ** 2])); Z = h_neige(X, Y, col)
    for x, y, r, h in trous: d = np.hypot(X - x, Y - y) / r; Z = Z + h * np.exp(-d * d)
    n, k = X.shape; me = bpy.data.meshes.new('sol'); me.from_pydata(np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), [], [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)]); [setattr(f, 'use_smooth', True) for f in me.polygons]; return objet('sol', me, nm())
def forme(o, res=60):
    """la silhouette d'un mot, vue de face : l'image, puis son coin et son échelle"""
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); V = np.array([v.co for v in me.vertices]); x0, y0 = V[:, 0].min() - .5, V[:, 1].min() - .5; w, h = int((V[:, 0].max() + .5 - x0) * res), int((V[:, 1].max() + .5 - y0) * res); im = np.zeros((h, w), np.uint8)
    for f in me.polygons:
        if abs(f.normal.z) > .9: cv2.fillPoly(im, [((V[list(f.vertices)][:, :2] - (x0, y0)) * res * 16).astype(np.int32)], 255, cv2.LINE_8, 4)
    im = cv2.morphologyEx(im, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); return im, x0, y0, res
def neige_dessus(im, x0, y0, res, prof, epais=.42, graine=1):
    """la neige qui s'est posée sur chaque rebord du mot"""
    r = np.random.default_rng(graine); h, w = im.shape; pas = 3; R_ = []; cur = {}
    for j in range(0, w, pas):
        c = im[:, j] > 0; hauts = [i for i in range(1, h - 1) if c[i] and not c[i + 1:i + int(.45 * res)].any()]; nv = {}
        for i in hauts:
            k = next((k for k in cur if abs(k - i) < .16 * res), None); L_ = cur.pop(k) if k is not None else []
            if not L_: R_.append(L_)
            L_.append((j, i)); nv[i] = L_
        cur = nv
    O = []
    for L_ in R_:
        if len(L_) * pas / res < .28: continue
        P = np.array(L_, float) / res + (x0, y0); z = cv2.GaussianBlur(P[:, 1:2].astype(np.float32), (1, 5), 0)[:, 0]; x = P[:, 0]; n = len(x); pente = np.abs(np.gradient(z, x)); s = np.linspace(-1, 1, n); bo = (1 - np.abs(s) ** 6) ** .5; g = cv2.GaussianBlur(r.normal(0, 1, (n, 1)).astype(np.float32), (1, 0) if 0 else (1, 41), 0)[:, 0]; g = np.clip(g, -.3, .5); ep = epais * bo * np.clip(1.15 - pente * .55, .08, 1) * (1 + 1.4 * g); D_ = np.linspace(-1, 1, 15); V, F = [], []
        for i in range(n):
            for d in D_: q = (1 - abs(d) ** 4) ** .5; V.append((x[i] + (.07 * s[i] if abs(s[i]) > .9 else 0), z[i] - .06 + max(0, ep[i]) * q - .10 * (1 - q), d * (prof + .07)))
        K = len(D_); F = [(i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j) for i in range(n - 1) for j in range(K - 1)]; me = bpy.data.meshes.new('cap'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]; o = objet('cap', me, nm()); O.append(o)
    return O
def annee(t, allume=True, taille=6.2, casse=False):
    """une année en grandes lettres rouges, avec ses ampoules ; rend le parent"""
    p = vide(); O = []; lam = M.setdefault('lampe', emission('lampe', '#ffb84d', 26)); eteinte = M.setdefault('eteinte', matiere('eteinte', '#8d95a8', .18, vernis=1)); x = 0; E = []
    for i, c in enumerate(t):
        o = mot(c, 'Lilita', .55, .09, taille); o.data.materials.append(ma('rouge')); bpy.context.view_layer.update(); im, x0, y0, res = forme(o); w = im.shape[1] / res - 1.0; q = vide(0, 0, 0); q.rotation_euler = (R(90), 0, 0); o.rotation_euler = (0, 0, 0); d = cv2.distanceTransform(im, cv2.DIST_L2, 5) / res; K = [o]; lig = ((d > .24 * taille / 6.2) * 255).astype(np.uint8); C_, _ = cv2.findContours(lig, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        for ct in C_:
            ct = ct[:, 0].astype(float); per = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.vstack([ct, ct[:1]]), axis=0).T))]); n = int(per[-1] / res / .40)
            for k in range(n): j = np.searchsorted(per, per[-1] * k / n) % len(ct); b = rond(.092, ct[j][0] / res + x0, ct[j][1] / res + y0, .66, lam if allume else eteinte, 14); K.append(b)
        K += neige_dessus(im, x0, y0, res, .64, .34 if allume else .75, i + 3); attacher(K, q); g = vide(); q.parent = g; g.location = (float(x - x0 - .5), 0, float(-y0 - .5)); E.append(g); x += w + .22
    for g in E: g.location.x -= (x - .22) / 2; g.parent = p
    return p, E
def cadrer(c, n, t): p, v, f, net, o = AP.CAM[n](t); viser(c, p, v, f, net, o)
def sapin(h, g):
    """un sapin chargé de neige : des étages de branches, blanches dessus, vertes dessous"""
    r = random.Random(g); V, F, n = [], [], 40; E = 7
    for k in range(E):
        z = h * (.14 + .86 * k / E); ra = h * .30 * (1 - k / E) ** .85 + .06 * h; ep = h * .30 * (1 - .35 * k / E); d = len(V); V.append((0, 0, z + ep)); a0 = r.uniform(0, 6)
        for q, f in ((.55, .52), (1.0, .0)):
            for j in range(n): a = 2 * math.pi * j / n; e = 1 + .16 * math.sin(a * 9 + a0) + r.uniform(-.07, .07); V.append((ra * q * e * math.cos(a), ra * q * e * math.sin(a), z + ep * f + (r.uniform(-.05, .03) * h if q == 1 else 0)))
        F += [(d, d + 1 + j, d + 1 + (j + 1) % n) for j in range(n)] + [(d + 1 + j, d + 1 + n + j, d + 1 + n + (j + 1) % n, d + 1 + (j + 1) % n) for j in range(n)]
    me = bpy.data.meshes.new('sapin'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]
    if 'sapin' not in M:
        m = matiere('sapin', '#16382c', .8, bosse=(5, .8)); t = m.node_tree; b = t.nodes['Principled BSDF']; g_ = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g_.outputs['Position'], s.inputs[0]); w = t.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.7; ad = t.nodes.new('ShaderNodeMapRange'); ad.inputs['From Min'].default_value = .44; ad.inputs['From Max'].default_value = .50; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], w.inputs['Vector']); t.links.new(w.outputs[0], ad.inputs[0]); x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin('#16382c'), 1); x.inputs[7].default_value = (*lin('#eef3ff'), 1); t.links.new(ad.outputs[0], x.inputs[0]); t.links.new(x.outputs[2], b.inputs['Base Color']); M['sapin'] = m
    return objet('sapin', me, M['sapin'])
def forets():
    for i, (x, y, h) in enumerate(((-7.6, 7.2, 4.6), (-9.4, 10.5, 6.2), (7.9, 7.8, 4.2), (9.6, 11, 6.6), (-5.6, 14.5, 6.0), (6.2, 15, 6.4), (-12.5, 13, 7), (12.6, 14, 6.4), (-4.6, 3.6, 2.0), (4.9, 3.2, 1.7))): o = sapin(h, i); o.location = (x, y, h_neige(x, y) - .25)
def nuit(force=1.0, chaud=1.0):
    lieu('rogland_clear_night', 0, .30 * force, '4k', 0); aire(-13, 1, 4.2, 900 * force, 3, '#7fa8ff', (0, -1, .5)); aire(11, 5, 6, 520 * force, 3, '#7f9dff', (0, 0, 1)); aire(3, -11, 5, 210 * chaud, 3, '#ffd2a0', (0, 0, 2.4)); aire(-6, -11, 8, 560 * force, 5, '#b9cdff', (0, 0, 3)); forets()
def reso(n, an, allume, z, pench, enfoui):
    def fn():
        nuit(1.0 if allume else .8, 1.0 if allume else .25); y = 9.4; p, E = annee(an, allume); p.location = (0, y, h_neige(0, y) + (.10 if allume else -.15)); sol(6.6, [(0, 0, 1.6, .30 + enfoui * .28), *(() if allume else ((-3, 8.6, 3, 1.1), (3.5, 8.4, 2.5, .8)))])
        if not allume: aire(-4, y - 7, h_neige(0, y) + 5, 900, 5, '#a9c4ff', (0, y, h_neige(0, y) + 2))
        if allume: aire(0, y - 3.4, h_neige(0, y) + 3, 620, 9, '#ffb14a', (0, 0, h_neige(0, 2)), taille_y=3)
        if enfoui > 1:
            for g, rz, dz, dx in zip(E, (9, -7, 5, -24), (.2, -.9, .1, -1.7), (0, .1, -.1, .7)): g.rotation_euler = (0, R(rz), 0); g.location.z += dz; g.location.x += dx
        q, e = tel(corps='nuit', image=image_png(carnet(an), 'c' + an)); regler_ecran(e, .85 if allume else .30); q.location = (0, 0, z); q.rotation_euler = (R(-4), R(pench), R(-5 if n != 'b25' else 8)); cap = neige_tel(.26 if allume else .62); cap.parent = q; c = camera(0, -8, 2); return lambda t: cadrer(c, n, t)
    return fn
def regler_ecran(e, f): m = e.data.materials[0]; m.node_tree.nodes[m['e']].inputs[1].default_value = f
def neige_tel(ep):
    """la neige sur le haut du téléphone"""
    im = np.zeros((200, 210), np.uint8); cv2.rectangle(im, (38, 20), (171, 60), 255, -1); O = neige_dessus(im, -210 / 120, 0, 60, .20, ep, 9); g = vide(0, 0, 4.40 - 60 / 60 + .02, 0); g.rotation_euler = (0, 0, 0)
    for o in O: o.rotation_euler = (R(90), 0, 0); o.parent = g
    return g
def verre_glace():
    m = matiere('glace', '#e6f4ff', .06, transmission=1.0); b = m.node_tree.nodes['Principled BSDF']; b.inputs['IOR'].default_value = 1.18; t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 3; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector']); g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = .35; g.inputs['Distance'].default_value = .35; t.links.new(n.outputs[0], g.inputs['Height']); t.links.new(g.outputs[0], b.inputs['Normal']); return m
def rebonds(): s = bpy.context.scene.cycles; s.max_bounces = 12; s.transmission_bounces = 10; s.glossy_bounces = 4
def bloc_glace():
    """la chaîne, prise dans un gros bloc de glace"""
    v = verre_glace(); o = arrondi(3.5, 1.9, 5.5, .28, .16, v, 5); o.location = (0, 0, -.35); r = random.Random(6); O = [o]; bl = M.setdefault('bulle', matiere('bulle', '#f4fbff', .3, emission=.15))
    for i in range(34): a = r.choice((-1, 1)); O.append(rond(r.uniform(.02, .055), a * r.uniform(1.18, 1.62), r.uniform(-.6, .6), r.uniform(.3, 4.7), bl, 10))
    for i in range(7):   # les fêlures blanches, dans l'épaisseur
        x, z = r.choice((-1, 1)) * r.uniform(1.2, 1.5), r.uniform(.8, 4.6); P = [(x, -.62, z)]
        for k in range(5): P.append((P[-1][0] + r.uniform(-.10, .10), -.62 + r.uniform(-.05, .1), P[-1][2] + r.uniform(.12, .34)))
        O += [barre(P[k], P[k + 1], .010, bl) for k in range(5)]
    O += [setattr_(neige_dessus(plein(3.5), -4, -1, 60, .92, .50, 4))]; return o, O
def setattr_(L_): g = vide(0, 0, 5.15); [setattr(o, 'rotation_euler', (R(90), 0, 0)) or setattr(o, 'parent', g) for o in L_]; return g
def plein(l): im = np.zeros((200, 480), np.uint8); cv2.rectangle(im, (int(240 - l * 30 + 8), 5), (int(240 + l * 30 - 8), 60), 255, -1); return im
def glace():
    nuit(1.1, .2); rebonds(); sol(6.6, [(0, 0, 2.9, .25)]); aire(0, 5, 5.5, 900, 5, '#9cc9ff', (0, 0, 2.5)); q, e = tel(image=image_png(chaine(), 'chaine')); q.location = (0, .1, .42); q.rotation_euler = (0, R(5), 0); bloc_glace(); [glacon(x, y) for x, y in ((-2.4, -1.3), (2.6, -.9), (2.2, -1.9))]; c = camera(0, -9, 2)
    def a(t): cadrer(c, 'glace', t); s = max(0, 1 - t / .5); q.rotation_euler = (0, R(5), R(1.5 * math.sin(t * 60) * s))
    return a
def eclat(r, t):
    """un morceau de glace, aux faces nettes"""
    b = bmesh.new(); [b.verts.new((r.uniform(-1, 1) * t * r.uniform(.5, 1), r.uniform(-1, 1) * t * .7, r.uniform(-1, 1) * t)) for _ in range(11)]; q = bmesh.ops.convex_hull(b, input=b.verts); [b.verts.remove(v) for v in {v for v in q['geom_interior'] if isinstance(v, bmesh.types.BMVert)}]; me = bpy.data.meshes.new('ecl'); b.to_mesh(me); b.free(); return objet('ecl', me, M.setdefault('eclat_g', verre_glace()))
def glacon(x, y): r = random.Random(int(x * 10)); o = eclat(r, .42); o.location = (x, y, .22); return o
def brise():
    """la glace éclate : la chaîne redémarre"""
    nuit(1.1, .7); rebonds(); sol(6.6, [(0, 0, 2.9, .25)]); aire(0, 5, 5.5, 900, 5, '#9cc9ff', (0, 0, 2.5)); q, e = tel('film'); fixe = panneau(2.02, 4.10, emission('tel', image=image_png(chaine(), 'chaine'), force=1.0), .17); fixe.location = (0, -.20, 2.20); fixe.parent = q; q.location = (0, .1, .42); o, B = bloc_glace(); lu = ponctuelle(0, -.75, 2.6, 0, '#ffd27a', .5); r = random.Random(11); K = []
    for i in range(64): p0 = Vector((r.uniform(-1.6, 1.6), r.choice((-.75, -.6, .5, .8)), r.uniform(0, 4.9))); s = eclat(r, r.uniform(.16, .52)); v = Vector((p0.x * r.uniform(2.2, 4.4), p0.y * r.uniform(2.0, 6.5), r.uniform(1.0, 6.5))); K.append((s, p0, v, [r.uniform(-7, 7) for _ in range(3)], r.uniform(.05, .22)))
    c = camera(0, -9, 2); cas = AP.CASSE
    def a(t):
        cadrer(c, 'brise', t); w = t - cas; av = w < 0; q.rotation_euler = (0, R(5 * max(0, 1 - max(0, w) / .5)), R((1.2 * math.sin(t * 70) * t / cas) if av else 0)); e.hide_render = av; fixe.hide_render = not av
        for x in B: x.hide_render = not av; [setattr(k, 'hide_render', not av) for k in x.children]
        lu.data.energy = 700 * (t / cas) ** 3 if av else 900 * math.exp(-w * 3) + 120
        for s, p0, v, g, z in K:
            s.hide_render = av; w_ = max(0, w); f = min(w_, 1.6); P = p0 + v * ((1 - math.exp(-1.4 * f)) / 1.4) + Vector((0, 0, -5.6 * f * f)); sl = h_neige(P.x, P.y) + z
            if P.z < sl: P.z = sl
            tf = min(f, (v.z + math.sqrt(max(0, v.z ** 2 + 4 * 5.6 * max(.01, p0.z)))) / 11.2); s.location = P; s.rotation_euler = [k * tf for k in g]
    return a
def clap():
    """le portable sort de la neige, chapeau de fête sur l'oreille"""
    nuit(1.0, 1.0); sol(6.6, [(0, 0, 2.6, .10)]); p, ch = portable(104); h = cone_fete(.92); h.parent = ch; h.location = (1.02, .03, 1.98); h.rotation_euler = (R(6), R(17), 0); lu = aire(0, -1.0, 1.3, 0, 2.4, '#ffc65c', (0, -6, .4)); lu.data.spread = R(120); r = random.Random(5); K = []
    for i in range(46): o = brut(boule(r.uniform(.04, .13), 12), nm()); a = r.uniform(0, 6.28); K.append((o, Vector((1.6 * math.cos(a), .9 * math.sin(a), .1)), Vector((3.2 * math.cos(a) * r.uniform(.5, 1), 3.0 * math.sin(a) - .6, r.uniform(2.5, 6)))))
    for x, y, m, m2, z in ((-2.7, 2.2, 'rouge', 'blanc', 14), (2.6, 2.7, 'jaune', 'nuit', -20)): g = vide(x, y, h_neige(x, y) - .08, rz=z); attacher(boite(m, m2), g); g.scale = (.5, .5, .5)
    c = camera(0, -8, 2)
    def a(t):
        cadrer(c, 'clap', t); k = max(0, min(1, t / .34)); z = -1.9 + 2.25 * (1 - math.exp(-k * 5) * math.cos(k * 7)); p.location = (0, 0, z); p.rotation_euler = (0, 0, R(5 * math.exp(-t * 4) * math.sin(t * 22))); lu.data.energy = 130 * lisse_((t - .1) / .3)
        for o, P, v in K: w = max(0, t - .06); q = P + v * w + Vector((0, 0, -7 * w * w)); o.location = (q.x, q.y, max(h_neige(q.x, q.y) - .1, q.z))
    return a
def boite(c1, c2, l=2.05):
    """un cadeau : la boîte, son ruban, son couvercle"""
    O = [bloc(l, l, l * .82, 0, 0, 0, c1, .06, .04), bloc(l + .03, .34, l * .82, 0, 0, .0, c2, .04, .02), bloc(.34, l + .03, l * .82, 0, 0, .0, c2, .04, .02)]; C = [bloc(l + .16, l + .16, .36, 0, 0, 0, c1, .07, .05), bloc(l + .19, .34, .38, 0, 0, 0, c2, .04, .02), bloc(.34, l + .19, .38, 0, 0, 0, c2, .04, .02)]
    for s in (-1, 1): b = brut(tore(.27, .085), ma(c2)); b.scale = (1.15, .62, 1); b.rotation_euler = (R(90), 0, R(s * 22)); b.location = (s * .28, 0, .60); C.append(b)
    C.append(rond(.12, 0, 0, .46, c2, 24)); return groupe(O), groupe(C, z=l * .82 - .08)
def cadeaux():
    """quatre cadeaux, un par métier"""
    nuit(.85, .7); sol(6.6, [(0, 0, 2.6, .05), (-1.5, 3.0, 2.0, .9), (1.5, 3.0, 2.0, .9)]); aire(0, -9, 8, 480, 5, '#ffe2bd', (0, 1, 2.6)); S_ = []
    for i, (x, y, z, c1, c2, f, e) in enumerate(((-1.42, 3.0, 2.15, 'rouge', 'blanc', lambda: idee(3.0), 1.45), (1.42, 3.0, 2.15, 'jaune', 'nuit', lambda: feuille(1.15, 1.5), 1.30), (-1.42, 0, .0, 'nuit', 'jaune', lambda: voix(.60), None), (1.42, 0, .0, 'blanc', 'rouge', lambda: montage()[0], 1.08))):
        if i < 2: bloc(2.5, 2.3, 2.6, x, y, -.45, 'nuit' if i else 'blanc', .06, .04); 
        b, c = boite(c1, c2); b.location = (x, y, z); c.location = (x, y, z + 2.05 * .82 - .08); o = f(); e0 = e or .60; lu = ponctuelle(x, y - .1, z + 1.9, 0, '#ffd27a', .3); S_.append((c, Vector(c.location), o, Vector((x, y, z + .3)), e0, lu, i))
    c_ = camera(0, -11, 4)
    def a(t):
        cadrer(c_, 'cadeaux', t)
        for (c, p0, o, q0, e, lu, i), x in zip(S_, AP.OUVRE):
            w = max(0, t - x); s = -1 if i % 2 == 0 else 1; v = Vector((s * 2.6, 3.4, 8.2)); P = p0 + v * w + Vector((0, 0, -9.5 * w * w)); c.location = P; c.rotation_euler = (R(-300 * min(w, 1.2)), R(s * 190 * min(w, 1.2)), 0); k = ressort(w * 1.0, 11, 5.5) if w > 0 else 0; o.location = q0 + Vector((0, 0, 1.45 * k)); o.scale = [e * (.35 + .65 * min(1.15, k))] * 3; o.rotation_euler = (0, 0, R(16 * math.sin(t * 2.2 + i * 1.6))); o.hide_render = w <= 0; [setattr(z, 'hide_render', w <= 0) for z in o.children_recursive]; lu.data.energy = 90 * min(1, w * 8)
    return a
def feux():
    """la nouvelle année brille, la vidéo tourne, et le portable fait la fête"""
    nuit(.9, .8); y = 7.4; p, E = annee('2027', True, 6.0); p.location = (0, y, h_neige(0, y, 5.2) + .1); sol(5.2, [(-1.35, 0, 1.6, .3), (1.6, -.2, 1.9, .1)]); aire(0, y - 3.2, h_neige(0, y, 5.2) + 3, 560, 9, '#ffb14a', (0, 0, h_neige(0, 2, 5.2)), taille_y=3)
    q, e = tel('film'); q.location = (-1.42, .35, -.05); q.rotation_euler = (R(-3), 0, R(-7)); neige_tel(.2).parent = q; g, ch = portable(104); g.location = (1.72, -.35, .14); g.scale = (1.0, 1.0, 1.0); g.rotation_euler.z = R(9); h = cone_fete(.92); h.parent = ch; h.location = (1.02, .03, 1.98); h.rotation_euler = (R(6), R(17), 0); c = camera(0, -11, 2)
    def a(t): cadrer(c, 'feux', t); g.location.z = .14 + .10 * abs(math.sin(t * 5.2)); g.rotation_euler = (0, R(2.5 * math.sin(t * 5.2)), R(9))
    return a
PRISES = {'promis': reso('promis', '2027', True, -.35, 3, 0), 'b26': reso('b26', '2026', False, -.62, -9, 1), 'b25': reso('b25', '2025', False, -2.10, 15, 2), 'glace': glace, 'clap': clap, 'cadeaux': cadeaux, 'brise': brise, 'feux': feux}
PRISES = {n: (f, AP.D[n], AP.images(n)) for n, f in PRISES.items()}
if __name__ == '__main__': lancer(PRISES, detoure=True)
