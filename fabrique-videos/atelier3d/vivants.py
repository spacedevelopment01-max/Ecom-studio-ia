"""les objets du quotidien qui parlent (style « objets ») : modelés ici parce qu'aucun émoji ne les montre, ou parce qu'ils ont un état à eux (le pain qui saute,
l'ampoule qui s'allume, le parapluie qui se ferme) : python vivants.py <nom> …  →  sorties/vivant-<nom>.png (en gris) + -r.png (le repérage de ses couleurs)
1 unité = 100 points de l'écran ; l'objet est posé en (0, 0, 0), vu de face et d'un peu dessus. Une matière nommée r0, r1, r2, r3 dit quelle couleur la partie prendra."""
import sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
import bmesh
O = SP / 'sorties'; RES = 1.6; TAILLE = [0, 0, 0]
def prise(l, h, haut=8.4, ech=80, marge=(70, 60, 70, 130)):
    """l x h : la place de l'objet, en unités"""
    g, t, d, b = marge; W, H = l * 100 + g + d, h * 100 + t + b; s = neuf(round(W * RES), round(H * RES), ech); s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 6; ambiance('studio_small_09', 0.55, 40)
    camera((d - g) / 200, -24, haut, ((d - g) / 200, 0, haut), focale=36 * 24 / (W / 100), dy=-(100 * haut + b - H / 2) / W); aire(-9, -12, 13, 1250, 5, '#ffffff', (0, 0, h / 2)); aire(10, -10, 5, 230, 7, '#ffffff', (0, 0, h / 2)); aire(2, 9, 12, 700, 5, '#ffffff', (0, 0, h / 2))
    q = plan(40, 40, 0, 0, 0, m=matiere('sol', '#b0b0b0', 0.8)); q.visible_camera = False; TAILLE[:] = [l, h, 0]; random.seed(5)
def G(i, rug=0.3, vernis=0.5, metal=0.0, c='#d8d8d8', bosse=None, sousp=0.0): return matiere(f'r{i}', c, rug, vernis, metal, sousp, bosse=bosse)
def CHROME(i, rug=0.16): return G(i, rug, 0.2, 1.0, '#e6e6e6')
def fini(nom):
    """l'image en gris, puis son repérage : chaque matière r<n> devient la couleur n"""
    s = bpy.context.scene; l, h, _ = TAILLE; a, b = vue((-l / 2, 0, h)), vue((l / 2, 0, 0)); s.render.image_settings.color_depth = '16'; rendre(O / f'vivant-{nom}.png'); E = {}
    for i, c in enumerate(REPERES): m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); E[i] = m
    for ob in s.objects:
        for sl in ob.material_slots:
            if sl.material and sl.material.name[:1] == 'r' and sl.material.name[1:2].isdigit(): i = int(sl.material.name[1]); sl.link = 'OBJECT'; sl.material = E[i]
    for ob in [o for o in s.objects if o.type == 'LIGHT']: ob.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.image_settings.color_depth = '8'; rendre(O / f'vivant-{nom}-r.png')
    (O / f'vivant-{nom}.json').write_text(json.dumps({'face': [a[0], a[1], round(b[0] - a[0], 1), round(b[1] - a[1], 1)]}))
def tube(P, r, m, ferme=True, seg=20, plat=1.0):
    """un tube qui passe par les points P ; r = un rayon, ou un rayon par point"""
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = seg; cu.use_fill_caps = ferme; cu.resolution_u = 24; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(P) - 1)
    for i, (q, p) in enumerate(zip(sp.bezier_points, P)): q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'; q.radius = r[i] if isinstance(r, (list, tuple)) else r
    o = bpy.data.objects.new('tube', cu); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.scale = (1, plat, 1); return o
def forme(P, ep, m, biseau=0.12, y=0.0, seg=10, trous=()):
    """une silhouette épaisse, debout face à nous : P = son contour [(x, z), …]"""
    cu = bpy.data.curves.new('f', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(0.001, ep / 2 - biseau); cu.bevel_depth = biseau; cu.bevel_resolution = seg
    for Q in (P, *trous):
        sp = cu.splines.new('POLY'); sp.points.add(len(Q) - 1); sp.use_cyclic_u = True
        for p, (x, z) in zip(sp.points, Q): p.co = (x, z, 0, 1)
    cu.offset = -biseau; o = bpy.data.objects.new('f', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); o.location = (0, y, 0); o.data.materials.append(m); return o
def lisser(P, n=8):
    """arrondit un contour (Catmull-Rom)"""
    Q = []; N = len(P)
    for i in range(N):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % N], P[(i + 2) % N]
        for j in range(n): t = j / n; Q.append(tuple(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return Q
def rond(P, cotes=160, n=9):
    """un objet tourné au profil arrondi : la courbe passe par tous les points ; un point donné deux fois de suite reste un angle vif"""
    Q = []; N = len(P)
    for i in range(N - 1):
        b, c = P[i], P[i + 1]; a = P[i - 1] if i and P[i - 1] != b else b; d = P[i + 2] if i + 2 < N and P[i + 2] != c else c
        if b == c: continue
        for j in range(n): t = j / n; Q.append(tuple(max(0.0, 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) if k == 0 else 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    Q.append(P[-1]); o = tourner(Q, cotes); lisse(o, 50); return o
def bombe(l, p, h, coin, m, z=0.0, haut=None, seg=14):
    """un corps d'appareil : une boîte aux grands arrondis"""
    o = boite(l, p, h, 0); q = o.modifiers.new('b', 'BEVEL'); q.width = coin; q.segments = seg; q.limit_method = 'NONE'; lisse(o, 180); n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); poser(o, 0, 0, z + h / 2, m=m); return o


# ---------------------------------------------------------------- la cuisine
def grille_pain():
    prise(5.4, 4.0, 9.4); e, c, n = G(0, 0.22, 0.8), CHROME(1), G(2, 0.35, 0.4)
    bombe(5.0, 2.9, 3.3, 0.78, e, 0.42); b = boite(4.7, 2.7, 0.34, 0.12, 6); poser(b, 0, 0, 0.36, m=c)
    for x in (-1.8, 1.8):
        for y in (-0.9, 0.9): q = cylindre(0.26, 0.3, 0.06, 40); poser(q, x, y, 0.14, m=n)
    for y in (-0.52, 0.52): q = boite(3.5, 0.52, 0.12, 0.05); poser(q, 0, y, 3.71, m=c); q = boite(3.2, 0.32, 0.14, 0.04); poser(q, 0, y, 3.74, m=n)
    q = boite(0.10, 0.34, 1.9, 0.04); poser(q, 2.52, -0.5, 2.3, m=n); k = cylindre(0.34, 0.14, 0.05, 48); poser(k, 1.75, -1.47, 0.98, 90, m=c); k = boite(0.07, 0.10, 0.34, 0.03); poser(k, 1.75, -1.56, 1.04, 0, 24, 0, m=n); fini('grille_pain')
def levier():
    prise(1.2, 0.7, 9.4); q = boite(0.95, 0.42, 0.36, 0.15, 8); poser(q, 0, 0, 0.3, m=G(0, 0.25, 0.6)); fini('levier')
def tranche():
    """une tranche de pain de mie, de face"""
    prise(3.4, 3.3, 9.4); P = lisser([(-1.42, 0.10), (0, 0.06), (1.42, 0.10), (1.50, 0.6), (1.50, 1.4), (1.50, 2.0), (1.63, 2.4), (1.52, 2.92), (0.8, 3.16), (0, 3.20), (-0.8, 3.16), (-1.52, 2.92), (-1.63, 2.4), (-1.50, 2.0), (-1.50, 1.4), (-1.50, 0.6)]); forme(P, 0.5, G(1, 0.7, 0.05, bosse=(5, 0.5)), 0.14)
    forme([(x * 0.88, 1.62 + (z - 1.62) * 0.89) for x, z in P], 0.5, G(0, 0.85, 0.0, bosse=(7, 1.0)), 0.06, -0.06); fini('tranche')
def tasse():
    prise(5.4, 3.7, 9.0); m = G(0, 0.2, 0.8); o = rond([(0, 0.0), (1.25, 0.0), (1.25, 0.0), (1.52, 0.12), (1.68, 0.55), (1.76, 1.4), (1.82, 2.6), (1.86, 3.4), (1.80, 3.55), (1.71, 3.45), (1.66, 2.4), (1.5, 0.7), (0, 0.45)]); poser(o, -0.3, 0, 0, m=m)
    tube([(1.32, 0, 2.95), (2.25, 0, 2.95), (2.5, 0, 1.9), (2.0, 0, 0.95), (1.2, 0, 0.8)], 0.23, m); q = cylindre(1.69, 0.05, 0, 96); poser(q, -0.3, 0, 3.05, m=G(1, 0.12, 0.6)); fini('tasse')
def bouilloire():
    prise(6.4, 6.0, 8.6); m, n, c = G(0, 0.18, 0.9), G(1, 0.3, 0.5), CHROME(2); o = rond([(0, 0.1), (2.1, 0.1), (2.1, 0.1), (2.34, 0.26), (2.42, 0.8), (2.22, 1.9), (1.76, 3.05), (1.26, 3.74), (1.1, 3.88), (0, 3.98)]); poser(o, -0.2, 0, 0, m=m); o = tourner([(2.2, 0), (2.3, 0.02), (2.3, 0.22), (2.1, 0.24)], 128); poser(o, -0.2, 0, 0, m=c)
    o = rond([(0, 4.12), (0.75, 4.05), (1.14, 3.86), (1.2, 3.74)]); poser(o, -0.2, 0, 0, m=c); q = boule(0.3, 48); poser(q, -0.2, 0, 4.36, m=n); tube([(-1.75, 0, 2.2), (-2.5, 0, 2.7), (-2.85, 0, 3.5), (-3.0, 0, 3.75)], [0.52, 0.36, 0.26, 0.28], m, True); tube([(-1.35, 0, 3.6), (-1.05, 0, 5.0), (0.3, 0, 5.62), (1.6, 0, 5.0), (1.35, 0, 3.3)], [0.16, 0.24, 0.27, 0.24, 0.16], n); fini('bouilloire')
def cafetiere():
    """la cafetière italienne : ses huit pans et son bec"""
    prise(5.2, 6.4, 8.6); a, n = G(0, 0.24, 0.3, 1.0, '#e2e2e2'), G(1, 0.3, 0.5)
    def pans(P, m):
        me = bpy.data.meshes.new('p'); V, F = [], []
        for r, z in P: V += [(r * math.cos(R(22.5 + 45 * i)), r * math.sin(R(22.5 + 45 * i)), z) for i in range(8)]
        for j in range(len(P) - 1): F += [(j * 8 + i, j * 8 + (i + 1) % 8, j * 8 + 8 + (i + 1) % 8, j * 8 + 8 + i) for i in range(8)]
        F += [tuple(range(7, -1, -1)), tuple(range((len(P) - 1) * 8, len(P) * 8))]; me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); biseauter(o, 0.09, 5); o.data.materials.append(m); return o
    pans([(1.95, 0.0), (1.62, 2.4)], a); q = cylindre(1.6, 0.42, 0.10, 96); poser(q, 0, 0, 2.62, m=a); pans([(1.42, 2.85), (1.92, 5.1)], a); pans([(1.98, 5.14), (1.5, 5.55), (0.3, 5.8)], a); q = boule(0.3, 48); poser(q, 0, 0, 6.08, m=n)
    tube([(1.5, 0, 4.8), (2.35, 0, 4.85), (2.45, 0, 4.0), (2.2, 0, 2.9)], [0.2, 0.3, 0.27, 0.2], n); forme([(-1.6, 5.05), (-2.35, 5.2), (-1.7, 4.2)], 0.7, a, 0.12); q = boule(0.17, 32); poser(q, 1.15, -1.15, 1.2, m=n); fini('cafetiere')
def frigo():
    prise(4.6, 7.6, 7.4); m, c, n = G(0, 0.25, 0.7), CHROME(1), G(2, 0.4, 0.3)
    bombe(4.4, 3.2, 7.2, 0.62, m, 0.24); q = boite(4.5, 3.0, 0.07, 0); poser(q, 0, -0.32, 5.35, m=n)
    for z, h in ((6.2, 0.95), (4.35, 1.25)): q = boite(0.24, 0.24, h, 0.11, 8); poser(q, 1.62, -1.86, z, m=c); [poser(cylindre(0.08, 0.3, 0, 24), 1.62, -1.7, z + s * h * 0.36, 90, m=c) for s in (-1, 1)]
    q = boite(1.2, 0.05, 0.26, 0.05); poser(q, -1.2, -1.62, 6.75, m=c)
    for x in (-1.5, 1.5): q = cylindre(0.22, 0.32, 0.05, 40); poser(q, x, -1.0, 0.14, m=n)
    fini('frigo')
def micro_ondes():
    prise(6.6, 4.1, 9.4); m, v, n = G(0, 0.25, 0.6), G(1, 0.08, 0.9), CHROME(2); bombe(6.4, 3.4, 3.7, 0.34, m, 0.22); q = dalle(4.3, 2.9, 0.34, 0.05, 0.06); q.location = (-0.78, -1.76, 2.08); q.data.materials.append(v); q = boite(0.2, 0.24, 2.6, 0.09, 8); poser(q, 1.62, -1.95, 2.08, m=n)
    for i in range(3):
        for j in range(3): q = dalle(0.32, 0.26, 0.08, 0.03, 0.03); q.location = (2.06 + 0.42 * i, -1.75, 1.72 - 0.36 * j); q.data.materials.append(v)
    q = dalle(1.16, 0.5, 0.1, 0.03, 0.03); q.location = (2.48, -1.75, 3.05); q.data.materials.append(v); k = cylindre(0.3, 0.2, 0.06, 48); poser(k, 2.48, -1.82, 2.4, 90, m=n)
    for x in (-2.5, 2.5): q = cylindre(0.24, 0.28, 0.05, 40); poser(q, x, -1.1, 0.12, m=v)
    fini('micro_ondes')
# ---------------------------------------------------------------- la salle de bain, le linge
def machine_a_laver():
    prise(5.6, 6.4, 8.4); m, c, v, k = G(0, 0.28, 0.6), CHROME(1), G(2, 0.06, 0.95), G(3, 0.3, 0.5); bombe(5.4, 3.8, 6.0, 0.36, m, 0.24); q = dalle(5.0, 0.9, 0.16, 0.02, 0.03); q.location = (0, -1.93, 5.62); q.data.materials.append(k)
    q = dalle(1.5, 0.56, 0.12, 0.03, 0.04); q.location = (-1.55, -2.0, 5.62); q.data.materials.append(m); b = cylindre(0.34, 0.3, 0.09, 64); poser(b, 0.5, -2.08, 5.62, 90, m=c); [poser(cylindre(0.11, 0.12, 0.03, 32), 1.3 + 0.4 * i, -2.0, 5.62, 90, m=c) for i in range(3)]
    t = tore(1.62, 0.25); poser(t, 0, -1.98, 2.72, 90, m=c); q = boule(1.52, 96); poser(q, 0, -1.86, 2.72, e=(1, 0.34, 1), m=v); q = boite(0.26, 0.3, 0.8, 0.11, 8); poser(q, 1.88, -2.14, 2.72, m=c)
    for x in (-2.0, 2.0): q = cylindre(0.26, 0.34, 0.05, 40); poser(q, x, -1.3, 0.15, m=v)
    fini('machine_a_laver')
def chaussette():
    prise(5.0, 5.6, 8.4); a, b, c = (G(i, 0.95, 0.0, bosse=(26, 0.55), sousp=0.05) for i in (0, 1, 2)); P = [(1.0, 0, 5.2), (1.0, 0, 3.6), (0.98, 0, 2.3), (0.62, 0, 1.28), (-0.4, 0, 0.94), (-1.35, 0, 0.88), (-2.05, 0, 0.86)]; r = [1.06, 1.02, 1.02, 1.16, 0.94, 0.86, 0.60]
    tube(P, r, a, True, 24, 0.8); tube([(1.0, 0, 5.42), (1.0, 0, 4.72)], [1.17, 1.15], c, True, 24, 0.82)
    for z in (4.05, 3.35): tube([(1.0, 0, z + 0.17), (1.0, 0, z - 0.17)], [1.075, 1.075], c, True, 24, 0.82)
    q = cylindre(1.0, 0.02, 0, 64); poser(q, 1.0, 0, 5.43, e=(1, 0.8, 1), m=G(3, 0.95, 0)); q = boule(0.90, 64); poser(q, 1.18, 0, 1.12, 0, -36, 0, e=(1.12, 0.94, 1.06), m=b); q = boule(0.80, 64); poser(q, -1.62, 0, 0.88, e=(1.14, 0.88, 1.0), m=b); fini('chaussette')
def brosse_a_dents():
    prise(2.6, 8.4, 7.4); m, b, c = G(0, 0.2, 0.8, sousp=0.1), G(1, 0.7, 0.1), G(2, 0.7, 0.1); P = lisser([(-0.55, 0.06), (0, 0.0), (0.55, 0.06), (0.86, 0.9), (0.98, 2.4), (0.94, 3.8), (0.62, 5.0), (0.34, 5.7), (0.40, 6.2), (0.62, 6.7), (0.62, 7.6), (0.40, 8.1), (0, 8.22), (-0.40, 8.1), (-0.62, 7.6), (-0.62, 6.7), (-0.40, 6.2), (-0.34, 5.7), (-0.62, 5.0), (-0.94, 3.8), (-0.98, 2.4), (-0.86, 0.9)]); forme(P, 0.86, m, 0.30)
    for i in range(5):
        for j in range(3): q = cylindre(0.15, 0.95, 0.03, 24); poser(q, -0.34 + 0.34 * j, -0.78, 6.72 + 0.29 * i, 90, m=c if i in (0, 4) else b)
    fini('brosse_a_dents')
def poubelle():
    prise(4.6, 5.8, 8.6); m, c, n = G(0, 0.2, 0.8), CHROME(1), G(2, 0.35, 0.4); o = tourner([(0, 0.2), (1.82, 0.2), (1.92, 0.32), (1.98, 4.3), (0, 4.3)], 128); poser(o, m=m); t = tore(1.98, 0.09); poser(t, 0, 0, 4.3, m=c); o = rond([(2.02, 4.36), (1.98, 4.70), (1.56, 5.18), (0.85, 5.46), (0, 5.54)]); poser(o, m=m); o = tourner([(0, 0), (1.9, 0), (1.96, 0.1), (1.9, 0.24), (0, 0.24)], 96); poser(o, m=n); q = boite(1.0, 0.9, 0.14, 0.06); poser(q, 0, -2.2, 0.16, 8, m=c); fini('poubelle')
def robinet():
    prise(5.2, 5.6, 8.4); c = CHROME(0, 0.12); a = G(1, 0.25, 0.6); o = tourner([(0, 0), (1.3, 0), (1.34, 0.1), (1.24, 0.3), (0.86, 0.5), (0.82, 2.2), (0.0, 2.2)], 96); poser(o, 0.8, 0, 0, m=c); tube([(0.8, 0, 1.9), (0.8, 0, 3.6), (0.1, 0, 4.9), (-1.3, 0, 4.7), (-1.75, 0, 3.6), (-1.75, 0, 3.0)], [0.80, 0.62, 0.50, 0.46, 0.46, 0.46], c); t = tore(0.44, 0.10); poser(t, -1.75, 0, 3.0, m=c)
    for x in (-0.95, 2.55): o = tourner([(0, 0), (0.42, 0), (0.36, 0.7), (0, 0.7)], 64); poser(o, x, 0, 0, m=c); q = boule(0.52, 64); poser(q, x, 0, 1.06, e=(1, 1, 0.8), m=a); [poser(tube([(-0.72, 0, 0), (0.72, 0, 0)], 0.17, a), x, 0, 1.06, 0, 0, z) for z in (20, 110)]
    fini('robinet')
def seche_cheveux():
    prise(6.4, 6.0, 8.4); m, n, c = G(0, 0.2, 0.8), G(1, 0.35, 0.4), CHROME(2); o = rond([(0, -1.9), (0.9, -1.8), (1.42, -1.3), (1.56, -0.4), (1.4, 0.7), (1.08, 1.9), (0.98, 2.5), (0.98, 2.5), (0, 2.5)]); poser(o, 0.7, 0, 4.2, 0, -90, 0, m=m); o = tourner([(1.0, 2.4), (0.86, 3.3), (0.76, 3.3), (0.8, 2.4)], 96); poser(o, 0.7, 0, 4.2, 0, -90, 0, m=n); t = tore(1.02, 0.09); poser(t, -1.75, 0, 4.2, 0, 90, 0, m=c)
    tube([(1.0, 0, 3.2), (1.15, 0, 1.9), (1.45, 0, 0.55)], [0.72, 0.62, 0.66], m, True, 20, 0.9); q = boite(0.24, 0.2, 0.8, 0.08); poser(q, 0.86, -0.62, 2.05, 0, 6, 0, m=n); tube([(1.45, 0, 0.5), (1.7, 0.2, 0.12), (2.4, 0.4, 0.1), (2.9, 0.8, 0.1)], 0.12, n); fini('seche_cheveux')
# ---------------------------------------------------------------- la maison
def ampoule():
    prise(4.0, 6.2, 8.4); g, c, n = G(0, 0.08, 1.0, sousp=0.0), CHROME(1, 0.24), G(2, 0.4, 0.3); o = rond([(0.0, 6.04), (0.55, 5.96), (1.18, 5.64), (1.64, 5.02), (1.80, 4.2), (1.66, 3.4), (1.28, 2.68), (0.97, 2.1), (0.86, 1.62), (0.86, 1.62), (0, 1.6)]); poser(o, m=g); P = [(0.90, 1.7)]
    for i in range(4): z = 1.52 - 0.27 * i; P += [(0.90, z), (0.78, z - 0.13)]
    P += [(0.72, 0.36), (0.5, 0.18), (0.5, 0.18), (0, 0.18)]; o = rond(P); poser(o, m=c); o = tourner([(0.46, 0.2), (0.34, 0.03), (0, 0.0)], 64); poser(o, m=n); fini('ampoule')
def reveil():
    prise(5.6, 6.2, 8.0); m, k, c, n = G(0, 0.2, 0.8), G(1, 0.6, 0.2), CHROME(2, 0.2), G(3, 0.4, 0.3); q = cylindre(2.25, 1.5, 0.28, 160); poser(q, 0, 0, 2.75, 90, m=m); q = cylindre(1.9, 0.1, 0.02, 160); poser(q, 0, -0.76, 2.75, 90, m=k); t = tore(1.95, 0.10); poser(t, 0, -0.78, 2.75, 90, m=c)
    for i in range(12): a = R(30 * i); q = boite(0.12 if i % 3 else 0.17, 0.05, 0.22 if i % 3 else 0.36, 0.03); poser(q, 1.62 * math.sin(a), -0.83, 2.75 + 1.62 * math.cos(a), 0, 30 * i, 0, m=n)
    for s in (-1, 1): o = rond([(0, 0.78), (0.45, 0.70), (0.82, 0.40), (0.94, 0.0), (0.94, 0.0), (0.86, 0.0), (0.86, 0.0), (0, 0.5)]); poser(o, s * 1.42, 0, 4.82, 0, s * 32, 0, m=c); q = boule(0.14, 32); poser(q, s * 1.84, 0, 5.5, m=c); tube([(s * 1.2, 0, 1.0), (s * 1.8, -0.1, 0.12)], [0.2, 0.24], c)
    fini('reveil')
def marteau():
    prise(1.0, 1.4, 8.0); c = CHROME(0, 0.2); q = cylindre(0.07, 1.0, 0.02, 32); poser(q, 0, 0, 0.5, m=c); q = cylindre(0.26, 0.6, 0.10, 48); poser(q, 0, 0, 1.1, 0, 90, 0, m=c); fini('marteau')
def _toile(ouvert, retourne=False):
    a, b, c, h = G(0, 0.5, 0.2, sousp=0.06), G(1, 0.5, 0.2, sousp=0.06), CHROME(2), G(3, 0.3, 0.6); N = 8; n = 14; k = 12
    if ouvert:
        for i in range(N):
            V, F = [], []
            for j in range(k + 1):
                u = j / k; rr = 3.7 * math.sin(u * 1.32) / math.sin(1.32)
                for q in range(n + 1):
                    w = q / n; ang = R(45 * (i + w) + 22.5); creuse = math.sin(math.pi * w); r = rr * (1 - 0.075 * creuse * u); z = (3.1 * math.cos(u * 1.40) - 0.30 * creuse * u * (1 - u) * 2 + 0.30 * creuse * u ** 3) * (-0.9 if retourne else 1); V.append((r * math.cos(ang), r * math.sin(ang), z))
            for j in range(k):
                for q in range(n): x = j * (n + 1) + q; F.append((x, x + 1, x + n + 2, x + n + 1))
            me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = 0.05; o.location = (0, 0, 4.1 if not retourne else 6.4); o.data.materials.append(a if i % 2 else b)
    return a, b, c, h
def parapluie():
    prise(7.8, 7.8, 5.2); a, b, c, h = _toile(True); q = cylindre(0.10, 6.2, 0.02, 32); poser(q, 0, 0, 4.2, m=c); q = cylindre(0.05, 0.5, 0.02, 24, 0.1); poser(q, 0, 0, 7.36, 180, m=c); tube([(0, 0, 1.9), (0, 0, 0.75), (0.42, 0, 0.2), (0.95, 0, 0.2), (1.3, 0, 0.72), (1.28, 0, 1.05)], 0.22, h); fini('parapluie')
def parapluie_retourne():
    prise(7.8, 7.8, 8.6); a, b, c, h = _toile(True, True); q = cylindre(0.10, 5.6, 0.02, 32); poser(q, 0, 0, 4.0, m=c); tube([(0, 0, 1.9), (0, 0, 0.75), (0.42, 0, 0.2), (0.95, 0, 0.2), (1.3, 0, 0.72), (1.28, 0, 1.05)], 0.22, h); fini('parapluie_retourne')
def parapluie_ferme():
    """debout, la poignée en l'air, comme dans un porte-parapluies"""
    prise(3.2, 8.4, 7.6); a, b, c, h = _toile(False); n = 96; k = 22; V, F = [], []
    for j in range(k + 1):
        u = j / k; r = 0.12 + 0.98 * math.sin(min(1, u * 1.04) * 1.5) ** 1.2 if u < 0.93 else 1.05 - (u - 0.93) * 3
        for i in range(n): t = 2 * math.pi * i / n; w = r * (1 + 0.16 * u * math.cos(8 * t + 2.4 * u)); V.append((w * math.cos(t), w * math.sin(t), 0.45 + 4.9 * u + 0.16 * u * math.cos(8 * t + 2.4 * u)))
    for j in range(k): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(a); tube([(0, 0, 3.52), (0, 0, 3.26)], 1.03, b, True); q = cylindre(0.05, 0.5, 0.01, 24, 0.11); poser(q, 0, 0, 0.25, m=c); q = cylindre(0.11, 1.4, 0.02, 32); poser(q, 0, 0, 5.8, m=c); tube([(0, 0, 6.2), (0, 0, 7.2), (0.42, 0, 7.9), (0.98, 0, 7.8), (1.2, 0, 7.2)], 0.25, h); fini('parapluie_ferme')
def aspirateur():
    prise(7.0, 6.0, 8.4); m, n, c = G(0, 0.2, 0.8), G(1, 0.4, 0.3), CHROME(2); q = boule(1.0, 96); poser(q, 0.7, 0, 1.75, e=(2.35, 1.5, 1.5), m=m); t = tore(1.02, 0.05); poser(t, 0.7, 0, 1.75, e=(2.33, 1.5, 1.4), m=c); [(poser(cylindre(1.0, 0.45, 0.14, 96), 2.0, y, 1.0, 90, m=n), poser(cylindre(0.45, 0.5, 0.08, 64), 2.0, y - 0.03, 1.0, 90, m=c)) for y in (-1.45, 1.45)]; q = boule(0.42, 48); poser(q, -1.0, -0.9, 0.42, m=n)
    tube([(0.0, 0, 3.05), (0.5, 0, 3.75), (1.5, 0, 3.7), (1.9, 0, 2.9)], 0.18, n); tube([(-1.55, 0, 1.9), (-2.5, 0, 2.3), (-2.95, 0, 3.7), (-2.4, 0, 5.1), (-1.6, 0, 5.5)], 0.30, n); [poser(tore(0.31, 0.05), *p, 0, r, 0, m=n) for p, r in (((-2.2, 0, 2.12), 110), ((-2.72, 0, 2.7), 145), ((-2.94, 0, 3.4), 172), ((-2.82, 0, 4.2), 200))]; tube([(-1.6, 0, 5.5), (-0.6, 0, 5.72)], 0.24, c); fini('aspirateur')
def fer_a_repasser():
    """la coque et la semelle suivent le même contour : une pointe à gauche, un arrière rond"""
    prise(6.8, 4.2, 8.6); m, c, n = G(0, 0.2, 0.8), CHROME(1), G(2, 0.35, 0.4); N, K = 90, 40; X = lambda u: -3.15 + 6.05 * u; W = lambda u: 1.32 * max(0.0, 1 - (1 - u) ** 2.3) ** 0.62 * max(0.0, 1 - u ** 22) ** 0.5
    def nappe(haut, base, l=1.0, dx=0.0):
        V, F = [], []
        for i in range(N + 1):
            u = 0.5 - 0.5 * math.cos(math.pi * i / N)
            for k in range(K + 1): a = math.pi * k / K; V.append((X(u) * l + dx, -W(u) * l * math.cos(a), base + haut(u) * math.sin(a) ** 0.62))
        for i in range(N):
            for k in range(K): a = i * (K + 1) + k; F.append((a, a + K + 1, a + K + 2, a + 1))
        me = bpy.data.meshes.new('n'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('n', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); return o
    o = nappe(lambda u: 2.0 * (u ** 0.85) * max(0.0, 1 - u ** 16) ** 0.45, 0.46, 0.965, 0.0); o.data.materials.append(m)
    for l, z, h in ((1.0, 0.30, 0.16), (1.0, 0.0, 0.0)):
        if h: q = nappe(lambda u: h * min(1.0, 8 * u * (1 - u) + 0.35), z, l); q.data.materials.append(c)
    V, F = [], []; U = [0.5 - 0.5 * math.cos(math.pi * i / N) for i in range(N + 1)]; T = [(X(u), -W(u)) for u in U] + [(X(u), W(u)) for u in U[::-1]]
    for x, y in T: V += [(x, y, 0.08), (x, y, 0.32)]
    n0 = len(T)
    for i in range(n0): a, b = 2 * i, 2 * ((i + 1) % n0); F.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('s'); me.from_pydata(V, [], F); me.update(); q = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(q); lisse(q, 180); q.data.materials.append(c)
    tube([(-0.95, 0, 0.9), (-0.9, 0, 2.3), (-0.2, 0, 3.4), (1.35, 0, 3.55), (2.25, 0, 2.95), (2.4, 0, 1.6)], [0.44, 0.37, 0.36, 0.36, 0.38, 0.46], m, True, 20, 1.15); k = cylindre(0.46, 0.4, 0.1, 64); poser(k, 0.78, 0, 1.98, m=n); k = cylindre(0.17, 0.3, 0.05, 40); poser(k, -0.62, 0, 3.32, 0, -42, 0, m=n); fini('fer_a_repasser')
def telecommande():
    prise(2.8, 7.0, 7.8); m, b, r_, c = G(0, 0.35, 0.4), G(1, 0.5, 0.2), G(2, 0.3, 0.5), CHROME(3); q = dalle(2.4, 6.8, 0.9, 0.22, 0.24, 14); q.location = (0, 0, 3.45); q.data.materials.append(m); k = cylindre(0.24, 0.2, 0.06, 48); poser(k, -0.62, -0.5, 6.1, 90, m=r_)
    for i in range(3):
        for j in range(3): k = cylindre(0.21, 0.2, 0.06, 48); poser(k, -0.62 + 0.62 * i, -0.5, 1.9 - 0.56 * j, 90, m=b)
    k = cylindre(0.16, 0.2, 0.05, 40); poser(k, 0.62, -0.5, 6.1, 90, m=b); fini('telecommande')
def oreiller():
    prise(7.0, 4.6, 8.4); n = 56; V, F = [], []
    for s in (-1, 1):
        for j in range(n + 1):
            for i in range(n + 1): u, v = 2 * i / n - 1, 2 * j / n - 1; k = max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.55; p = 1 - 0.10 * (1 - abs(u) ** 2) * abs(v) ** 6 - 0.0; q = 1 - 0.10 * (1 - abs(v) ** 2) * abs(u) ** 6; pli = 0.05 * math.sin(9 * u + 4 * v) * (abs(u) ** 3 + abs(v) ** 3) * k; V.append((3.35 * u * q, s * (1.15 * k + pli), 2.2 + 2.1 * v * p))
    m = (n + 1) ** 2
    for s in (0, 1):
        for j in range(n):
            for i in range(n): a = s * m + j * (n + 1) + i; f = (a, a + 1, a + n + 2, a + n + 1); F.append(f if s == 0 else f[::-1])
    me = bpy.data.meshes.new('o'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.rotation_euler = (R(-8), 0, R(0)); o.data.materials.append(G(0, 0.9, 0.0, bosse=(30, 0.12), sousp=0.1))
    B = [(3.35 * u * (1 - 0.10 * (1 - v * v) * abs(u) ** 6), 0, 2.2 + 2.1 * v * (1 - 0.10 * (1 - u * u) * abs(v) ** 6)) for u, v in [(-1 + 2 * i / 12, -1) for i in range(12)] + [(1, -1 + 2 * i / 12) for i in range(12)] + [(1 - 2 * i / 12, 1) for i in range(12)] + [(-1, 1 - 2 * i / 12) for i in range(12)]]; B = B[6:] + B[:6]; t = tube(B + [B[0]], 0.075, G(1, 0.7, 0.1)); t.rotation_euler = (R(-8), 0, 0); fini('oreiller')
def radiateur():
    prise(7.0, 5.4, 8.4); m, c = G(0, 0.3, 0.6), CHROME(1)
    for i in range(9): q = boite(0.62, 0.95, 4.5, 0.28, 10); poser(q, -2.88 + 0.72 * i, 0, 2.75, m=m)
    for z in (0.95, 4.5): tube([(-3.1, 0, z), (3.1, 0, z)], 0.24, m)
    for x in (-2.4, 2.4): q = boite(0.34, 1.1, 0.62, 0.12); poser(q, x, 0, 0.32, m=m)
    q = cylindre(0.34, 0.7, 0.10, 64); poser(q, 3.25, -0.1, 4.5, 0, 90, 0, m=c); fini('radiateur')


if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q]()
        except Exception as e:
            import traceback; print('RATE', q, repr(e)[:200], traceback.format_exc()[-420:], flush=True)
