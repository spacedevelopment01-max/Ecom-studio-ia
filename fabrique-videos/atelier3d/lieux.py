"""les vrais lieux de Clap (histoires qui font peur, « Et si… ? »…), en vraie matière et en vraie lumière : python lieux.py <nom> …
Chaque lieu est cadré dans les points du dessin qu'il remplace (100 points = 1 unité, la hauteur 0 = le sol) et rangé avec sa place :
$ATELIER/lieux/<nom>.png + <nom>.json ; ranger_lieux.py en fait les images du moteur et moteur/src/lieux.ts."""
import sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
import numpy as np
from mathutils import noise, Matrix
O = SP / 'lieux'; O.mkdir(parents=True, exist_ok=True)
BOITE = [0, 0, 0, 0]
def prise(boite, res=1.5, ech=90, transparent=True, distance=46, expo=0.0, contraste='AgX - Base Contrast', oeil=None, oeilx=None, rebonds=6):
    """cadre (x0, y0, x1, y1) en points du dessin, y vers le bas ; `oeil` : la hauteur du regard (les verticales restent droites) ; `distance` : de près, la perspective est forte"""
    x0, y0, x1, y1 = boite; BOITE[:] = boite; neuf(round((x1 - x0) * res), round((y1 - y0) * res), ech, transparent, 'AgX', contraste, expo); s = bpy.context.scene; s.cycles.max_bounces = rebonds; s.cycles.transparent_max_bounces = 16
    cx, cz, W, H = (x0 + x1) / 200, -(y0 + y1) / 200, (x1 - x0) / 100, (y1 - y0) / 100; ex, ez = cx if oeilx is None else oeilx, cz if oeil is None else oeil; G = max(W, H)
    c = camera(ex, -distance, ez, (ex, 0, ez), focale=36 * distance / G); c = c or s.camera; c.data.sensor_fit = 'AUTO'; c.data.sensor_width = 36; c.data.shift_x = (cx - ex) / G; c.data.shift_y = (cz - ez) / G; c.data.clip_end = 2000; return c
def ici(x, y, z):
    """un point du monde → un point du dessin"""
    from bpy_extras.object_utils import world_to_camera_view as w
    s = bpy.context.scene; bpy.context.view_layer.update(); v = w(s, s.camera, Vector((x, y, z))); x0, y0, x1, y1 = BOITE; return [round(x0 + v.x * (x1 - x0), 1), round(y1 - v.y * (y1 - y0), 1)]
def fixe(o):
    """la matière suit le monde, pas l'objet (deux planches voisines ne sont jamais pareilles)"""
    bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); return o
def cache(o): o.is_holdout = True; return o
def teinter(p, c, force=1.0, rug=None):
    """un modèle repeint : sa couleur multipliée"""
    f = set()
    for o in [p] + list(p.children_recursive):
        for q in getattr(o, 'material_slots', []):
            m = q.material
            if not m or m.name in f or not m.use_nodes: continue
            f.add(m.name); t = m.node_tree
            for b in [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED']:
                i = b.inputs['Base Color']; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = force
                if i.links: t.links.new(i.links[0].from_socket, mx.inputs[6])
                else: mx.inputs[6].default_value = i.default_value
                mx.inputs[7].default_value = (*lin(c), 1); t.links.new(mx.outputs[2], i)
                if rug is not None:
                    for l in list(b.inputs['Roughness'].links): t.links.remove(l)
                    b.inputs['Roughness'].default_value = rug
    return p
def groupe(L, x=0, y=0, z=0, rz=0, rx=0, ry=0, e=1.0):
    """des objets qui bougent ensemble"""
    p = bpy.data.objects.new('groupe', None); bpy.context.scene.collection.objects.link(p)
    for o in L:
        if o.parent is None: o.parent = p
    p.location = (x, y, z); p.rotation_euler = (R(rx), R(ry), R(rz)); p.scale = (e, e, e); bpy.context.view_layer.update(); return p
class Bande:
    """retient les objets créés pendant qu'elle est ouverte"""
    def __enter__(s): s.a = set(bpy.context.scene.collection.all_objects); return s
    def __exit__(s, *_): s.L = [o for o in bpy.context.scene.collection.all_objects if o not in s.a]
def lune(force=9.0, c='#c3d6ff', depuis=(9, -5, 8), doux=1.2, ciel_c='#3d5f9c', ciel_f=0.9):
    s = bpy.data.lights.new('lune', 'SUN'); s.energy = force; s.angle = R(doux); s.color = lin(c); q = bpy.data.objects.new('lune', s); bpy.context.scene.collection.objects.link(q); q.rotation_euler = (-Vector(depuis)).to_track_quat('-Z', 'Y').to_euler(); ciel(ciel_c, ciel_f); return q
def garder(nom, **k):
    rendre(O / f'{nom}.png'); (O / f'{nom}.json').write_text(json.dumps({'boite': BOITE[:], **k}))
def maille(V, F, m=None, lisser=40, nom='m'):
    me = bpy.data.meshes.new(nom); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
    if lisser: lisse(o, lisser)
    if m: o.data.materials.append(m)
    return o
def grille(X, Y, Z, m=None, lisser=60, uv=0.25):
    """une nappe : trois tableaux (lignes, colonnes)"""
    h, l = Z.shape; V = np.stack([X, Y, Z], -1).reshape(-1, 3); i = np.arange((h - 1) * (l - 1)); a = i + i // (l - 1); F = np.stack([a, a + 1, a + l + 1, a + l], -1)
    me = bpy.data.meshes.new('n'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4)); me.update(calc_edges=True); me.validate()
    u = me.uv_layers.new(name='UVMap'); P = V[F.ravel()][:, :2] * uv; u.data.foreach_set('uv', P.astype(np.float32).ravel()); o = bpy.data.objects.new('n', me); bpy.context.scene.collection.objects.link(o)
    if lisser: lisse(o, lisser)
    if m: o.data.materials.append(m)
    return o
def bruit2(X, Y, e=1.0, octaves=5, g=0.5, graine=0):
    """un relief naturel (bruit de valeurs, en couches), calculé d'un coup"""
    r = np.random.default_rng(graine); Z = np.zeros_like(X); a = 1.0; f = 1.0 / e
    for k in range(octaves):
        G = r.random((256, 256)) * 2 - 1; x, y = X * f + 13.7 * k, Y * f + 7.1 * k; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - xi, y - yi; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10)
        q = lambda i, j: G[(yi + j) % 256, (xi + i) % 256]; Z += a * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v); a *= g; f *= 2.03
    return Z
def rond(profil, m, x=0, y=0, z=0, cotes=96, lisser=35):
    o = tourner(profil, cotes); poser(o, x, y, z, m=m); lisse(o, lisser); return o
def bloc(l, p, h, x, y, z, m, biseau=0.02, rx=0, ry=0, rz=0):
    """un pavé posé par son centre"""
    o = boite(l, p, h, biseau, 2); return poser(o, x, y, z, rx, ry, rz, m=m)
def rocher(n, x, y, z, e, rz=0, rx=0, ry=0): return modele(n, '1k', x, y, z, rx, ry, rz, e)
def feu(c='#ffb45a', f=30.0): m = bpy.data.materials.new('feu'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*lin(c), 1); e.inputs[1].default_value = f; o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); return m
def lampe(x, y, z, w, c='#ffb060', r=0.05): L = bpy.data.lights.new('l', 'POINT'); L.energy = w; L.color = lin(c); L.shadow_soft_size = r; o = bpy.data.objects.new('l', L); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); return o
VITRE = lambda: matiere('vitre', '#0a0f18', 0.06, 0.6, speculaire=0.8)

# ---------------------------------------------------------------- les histoires qui font peur
def _ile(maison=True):
    x = np.linspace(-6.2, 5.6, 300); y = np.linspace(-3.2, 5.0, 170); X, Y = np.meshgrid(x, y); r = np.hypot((X + 0.35) / 4.45, (Y - 0.9) / 3.3); b = bruit2(X, Y, 2.1, 6, 0.55, 3)
    Z = 0.62 * np.clip(1 - r ** 2.4, -1.6, 1) + 0.34 * b * np.clip(1.25 - np.exp(-((r - 0.55) / 0.5) ** 2) * 0.6, 0.35, 1.3) - 0.62; plat = np.exp(-(((X) / 1.15) ** 2 + ((Y - 0.4) / 1.2) ** 2) ** 2) + (np.exp(-(((X - 1.75) / 1.6) ** 2 + ((Y - 0.5) / 1.3) ** 2) ** 2) if maison else 0); plat = np.clip(plat, 0, 1); Z = Z * (1 - plat) + 0.02 * plat
    grille(X, Y, Z, texture('rock_face_03', '2k', 1.0, relief=1.6, teinte='#9aa0a8'), 60, 0.30)
    for n, u, v, w, e, q in (('namaqualand_boulder_02', -3.5, -1.4, -1.0, .85, 40), ('namaqualand_boulder_04', -2.35, -2.0, -1.2, .95, 120), ('namaqualand_boulder_05', -1.0, -2.2, -1.25, .8, 200), ('namaqualand_boulder_03', 0.5, -2.35, -1.25, .8, 15), ('namaqualand_boulder_06', 2.0, -2.2, -1.2, .85, 75), ('namaqualand_boulder_02', 3.4, -1.7, -1.1, .8, 250), ('namaqualand_boulder_04', 4.2, -0.4, -1.0, .6, 310), ('namaqualand_boulder_05', -4.4, -0.2, -1.05, .6, 100)): teinter(rocher(n, u, v, w, e, q), '#7c8086')
    cache(plan(60, 60, 0, 0, -0.98))
def _phare():
    blanc = texture('painted_plaster_wall', '1k', 1.0, projection='BOX', teinte='#d9d6cc', relief=0.8); rouge = texture('painted_plaster_wall', '1k', 1.0, projection='BOX', teinte='#8c2118', relief=0.8); fer = matiere('fer', '#1a1d22', 0.45, 0.2, 0.5); pierre = texture('stone_wall_04' if False else 'old_stone_wall_02', '1k', 0.5, projection='BOX')
    rond([(0.0, 0), (0.80, 0), (0.80, 0.22), (0.72, 0.30), (0.0, 0.30)], pierre, 0, 0.4)
    ray = lambda z: 0.62 - 0.22 * (z / 4.0) ** 0.85
    lim = [0.28, 0.85, 1.62, 2.35, 3.05, 3.62, 4.02]
    for i in range(len(lim) - 1): n = 14; rond([(ray(lim[i] + (lim[i + 1] - lim[i]) * k / n), lim[i] + (lim[i + 1] - lim[i]) * k / n) for k in range(n + 1)], blanc if i % 2 == 0 else rouge, 0, 0.4)
    rond([(0.0, 3.98), (0.40, 3.98), (0.46, 4.06), (0.62, 4.12), (0.62, 4.20), (0.0, 4.20)], fer, 0, 0.4)
    for k in range(20): a = 2 * math.pi * k / 20; bloc(0.018, 0.018, 0.30, 0.59 * math.cos(a), 0.4 + 0.59 * math.sin(a), 4.35, fer, 0.004)
    for z in (4.38, 4.50): o = tore(0.59, 0.012); poser(o, 0, 0.4, z, m=fer)
    rond([(0.0, 4.20), (0.36, 4.20), (0.36, 4.40), (0.33, 4.42), (0.33, 4.44), (0, 4.44)], blanc, 0, 0.4)
    for k in range(10): a = 2 * math.pi * k / 10; bloc(0.022, 0.022, 0.46, 0.325 * math.cos(a), 0.4 + 0.325 * math.sin(a), 4.66, fer, 0.004)
    v = rond([(0.31, 4.44), (0.31, 4.88)], matiere('verre', '#cfe0ee', 0.03, transmission=1.0, speculaire=0.6), 0, 0.4); v.visible_shadow = False
    rond([(0.42, 4.87), (0.42, 4.92), (0.30, 5.02), (0.12, 5.18), (0.05, 5.22), (0.07, 5.27), (0.05, 5.32), (0.0, 5.34)], rouge, 0, 0.4); bloc(0.012, 0.012, 0.3, 0, 0.4, 5.45, fer, 0.002)
    for z, a in ((1.25, -78), (2.65, -78)): q = R(a); rr = ray(z); o = bloc(0.17, 0.10, 0.30, rr * math.cos(q), 0.4 + rr * math.sin(q), z, blanc, 0.02, rz=a + 90); o = bloc(0.10, 0.12, 0.22, (rr + .012) * math.cos(q), 0.4 + (rr + .012) * math.sin(q), z, VITRE(), 0.01, rz=a + 90)
    q = R(-100); o = bloc(0.40, 0.12, 0.78, 0.60 * math.cos(q), 0.4 + 0.60 * math.sin(q), 0.68, pierre, 0.02, rz=-10); o = bloc(0.29, 0.12, 0.66, 0.635 * math.cos(q), 0.4 + 0.635 * math.sin(q), 0.63, texture('dark_planks', '1k', 1.4, projection='BOX', teinte='#6a3a2a'), 0.01, rz=-10)
def _logis(fenetre=False):
    mur = texture('painted_plaster_wall', '1k', 0.7, projection='BOX', teinte='#a8a69e', relief=1.0); toit = texture('grey_roof_tiles', '1k', 1.0, teinte='#6d7078'); bois = texture('dark_planks', '1k', 1.4, projection='BOX', teinte='#4d3226'); blanc = matiere('b', '#a9a79f', 0.7)
    bloc(2.3, 1.7, 1.05, 1.75, 0.55, 0.50, mur, 0.01)
    for s in (-1, 1): V = [(0.60, 0.55 + s * 0.85, 1.0), (2.90, 0.55 + s * 0.85, 1.0), (2.90, 0.55, 1.78), (0.60, 0.55, 1.78)] if False else None
    V = [(0.60, -0.30, 1.02), (0.60, 1.40, 1.02), (0.60, 0.55, 1.78), (2.90, -0.30, 1.02), (2.90, 1.40, 1.02), (2.90, 0.55, 1.78)]; maille(V, [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], mur, 0)
    for s in (-1, 1):
        o = plan(2.62, 1.24, 1.75, 0.55 + s * 0.50, 1.44, -41.8 if s > 0 else 41.8, 0, 0); o.data.materials.clear(); o.data.materials.append(toit); u = o.data.uv_layers[0].data
        for q in u: q.uv = (q.uv[0] * 2.4, q.uv[1] * 1.15)
        sd = o.modifiers.new('e', 'SOLIDIFY'); sd.thickness = 0.05
    bloc(2.66, 0.10, 0.07, 1.75, 0.55, 1.90, matiere('f', '#3a3d44', 0.6), 0.02); bloc(0.26, 0.26, 0.62, 2.43, 0.62, 1.86, texture('red_brick' if False else 'old_stone_wall_02', '1k', 0.8, projection='BOX', teinte='#8a6a5c'), 0.01); bloc(0.32, 0.32, 0.06, 2.43, 0.62, 2.18, matiere('f', '#3a3d44', 0.7), 0.01)
    F = feu('#ffb14e', 9.0) if fenetre else VITRE()
    for cx, l, h, z, lit in ((1.80, 0.52, 0.62, 0.69, True), (1.08, 0.36, 0.44, 0.52, False)):
        bloc(l + .12, 0.06, h + .12, cx, -0.31, z, blanc, 0.01); bloc(l, 0.05, h, cx, -0.335, z, F if lit else VITRE(), 0.002); bloc(0.035, 0.04, h, cx, -0.365, z, blanc, 0.004); bloc(l, 0.04, 0.035, cx, -0.365, z + .02, blanc, 0.004); bloc(l + .18, 0.14, 0.05, cx, -0.36, z - h / 2 - .06, blanc, 0.01)
    bloc(0.42, 0.06, 0.84, 2.52, -0.31, 0.42, bois, 0.01)
    if fenetre: a = aire(1.80, -0.42, 0.70, 26, 0.5, '#ffac4a', (1.80, -4, 0.1))
def phare(etat='nuit', maison='oui'):
    prise((-640, -600, 580, 130), 1.6, 100, distance=30, oeil=1.5); _ile(maison == 'oui'); _phare()
    if maison == 'oui': _logis(etat == 'fenetre')
    if etat == 'lanterne': b = boule(0.13); poser(b, 0, 0.4, 4.66, m=feu('#ffdf9a', 90)); lampe(0, 0.4, 4.66, 260, '#ffcf80', 0.12); lune(0.0, ciel_f=0.0)
    elif etat == 'fenetre': lune(0.0, ciel_f=0.0)
    else: lune()
    F = [ici(1.80 + a * .26, -0.33, .69 + b * .31) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; garder('phare' + ('' if maison == 'oui' else '-seul') + ('' if etat == 'nuit' else '-' + etat), lumiere=etat != 'nuit', fenetre=F, lanterne=ici(0, 0.4, 4.66))

def tubes(L, m, uvl=0.5):
    """des branches, des cordes, des tiges : L = [(points, rayons, côtés)…], en un seul objet"""
    V, F, U = [], [], []
    for pts, ray, n in L:
        b = len(V); k = len(pts); h = 0.0; N = None
        for i in range(k):
            d = (pts[min(k - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            if N is None: N = d.orthogonal().normalized()
            else: N = (N - d * N.dot(d)); N = N.normalized() if N.length > 1e-5 else d.orthogonal().normalized()
            B = d.cross(N); h += (pts[i] - pts[i - 1]).length if i else 0
            for j in range(n): a = 2 * math.pi * j / n; V.append(tuple(pts[i] + (N * math.cos(a) + B * math.sin(a)) * ray[i])); U.append((j / n, h * uvl))
        for i in range(k - 1):
            for j in range(n): F.append((b + i * n + j, b + i * n + (j + 1) % n, b + (i + 1) * n + (j + 1) % n, b + (i + 1) * n + j))
        F.append(tuple(b + (k - 1) * n + j for j in range(n)))
    me = bpy.data.meshes.new('tubes'); me.from_pydata(V, [], F); me.update(); u = me.uv_layers.new(name='UVMap').data
    for q in me.polygons:
        mx = max(U[me.loops[i].vertex_index][0] for i in q.loop_indices)
        for i in q.loop_indices: x, y = U[me.loops[i].vertex_index]; u[i].uv = (x + 1 if mx > .7 and x < .01 else x, y)
    o = bpy.data.objects.new('tubes', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(m); return o
def herbe(n, zone, h=0.5, graine=0, c='#6f6a48', large=0.009, sol=None, penche=0.6, trou=None, fondu=False):
    """de vraies touffes d'herbe folle : n brins dans zone = (x0, x1, y0, y1) ; sol(x, y) = la hauteur du terrain"""
    r = np.random.default_rng(graine); t = r.random((n // 14 + 1, 2)); i = r.integers(0, len(t), n); X = zone[0] + t[i, 0] * (zone[1] - zone[0]) + r.normal(0, .09, n); Y = zone[2] + t[i, 1] * (zone[3] - zone[2]) + r.normal(0, .09, n)
    if fondu: k = r.random(n) < np.clip(1.25 - np.hypot((X - (zone[0] + zone[1]) / 2) / (zone[1] - zone[0]) * 2, (Y - (zone[2] + zone[3]) / 2) / (zone[3] - zone[2]) * 2) ** 2.2, 0, 1); X, Y, i = X[k], Y[k], i[k]; n = len(X)
    if trou is not None: k = ~trou(X, Y); X, Y, i = X[k], Y[k], i[k]; n = len(X)
    H = h * (0.45 + 0.75 * r.random(n)) * (0.7 + .5 * r.random(len(t))[i]); a = r.random(n) * 6.283; p = penche * H * (0.3 + r.random(n)); dx, dy = np.cos(a), np.sin(a); Z = sol(X, Y) if sol else np.zeros(n); P = []
    for q, w in ((0, 1), (.4, .85), (.75, .5), (1, .04)):
        cx, cy, cz = X + dx * p * q * q, Y + dy * p * q * q, Z + H * (q - .12 * q * q); P += [np.stack([cx - dy * large * w, cy + dx * large * w, cz], -1), np.stack([cx + dy * large * w, cy - dx * large * w, cz], -1)]
    V = np.stack(P, 1).reshape(-1, 3); b = np.arange(n)[:, None, None] * 8 + np.array([[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]])[None]; F = b.reshape(-1, 4); me = bpy.data.meshes.new('herbe'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4)); me.update(calc_edges=True); me.validate(); o = bpy.data.objects.new('herbe', me); bpy.context.scene.collection.objects.link(o); m = matiere('herbe', c, 0.75, speculaire=0.25); m.use_backface_culling = False; o.data.materials.append(m); return o
def tas_herbe(n, zone, h=0.5, graine=0, **k):
    for i, c in enumerate(('#5f5a3e', '#45442e', '#2f3423')): herbe(n // 3, zone, h * (1 - .12 * i), graine + i * 7, c, **k)
BOX = lambda nom, e=0.4, **k: texture(nom, '1k', e, projection='BOX', **k)

# ---- la maison abandonnée, vue d'un œil d'homme, un peu de côté
def _planches(axe, a0, a1, haut, m, trous=(), h=0.17, graine=1, absentes=0.04, dehors=0.0):
    """un bardage, planche à planche, un peu de travers ; axe 'x' = le devant, 'y' = le côté ; haut(z) → (a0, a1) ou None ; trous = [(a, b, z0, z1)]"""
    r = random.Random(graine); z = 0.0; k = 0
    while z < 6.2:
        q = haut(z + h / 2)
        if not q: break
        S = [q]
        for t0, t1, b0, b1 in trous:
            if z + h * .6 > b0 and z + h * .4 < b1: S = [u for (u0, u1) in S for u in ((u0, min(u1, t0)), (max(u0, t1), u1)) if u[1] - u[0] > .04]
        for u0, u1 in S:
            c = [u0]
            while u1 - c[-1] > 2.6: c.append(c[-1] + r.uniform(1.3, 2.4))
            c.append(u1)
            for i in range(len(c) - 1):
                if r.random() < absentes: continue
                l = c[i + 1] - c[i]; o = boite(l - .012, 0.035, h + .02, 0.006, 1); d = dehors - .02 - r.random() * .012; g = r.gauss(0, .18) + (r.choice((-1, 1)) * r.uniform(2, 7) if r.random() < .035 else 0); mid = (c[i] + c[i + 1]) / 2
                if axe == 'x': poser(o, mid, d, z + h / 2, 6, g, 0, m=m)
                else: poser(o, d * -1, mid, z + h / 2, 6, g, 90, m=m)
        z += h; k += 1
def _fenetre(cx, cz, l, h, y=0.0, lit=False, volets=(0, 0), clouee=False, bois=None, sombre=None, casse=0):
    b = 0.085
    for u, v, w, q in ((cx - l / 2 - b / 2, cz, b, h + 2 * b), (cx + l / 2 + b / 2, cz, b, h + 2 * b), (cx, cz + h / 2 + b / 2, l + 2 * b + .10, b + .02), (cx, cz - h / 2 - b / 2, l + 2 * b + .14, b)): bloc(w, 0.12, q, u, y - .05, v, bois, .01)
    bloc(l, .02, h, cx, y + .10, cz, feu('#ffae52', 5.5) if lit else VITRE(), 0)
    bloc(.045, .05, h, cx, y + .06, cz, bois, .004); bloc(l, .05, .045, cx, y + .06, cz + .06, bois, .004)
    if lit:   # un rideau déchiré, à contre-jour
        r = random.Random(4); tis = matiere('rideau', '#3a2413', .9)
        for sx in (-1, 1):
            for i in range(6): w = l * .055; hh = h * r.uniform(.55, .98); bloc(w * 1.05, .01, hh, cx + sx * (l / 2 - w * (i + .5)), y + .085, cz + h / 2 - hh / 2, tis, 0, ry=r.gauss(0, 1.5))
    for s, ang in zip((-1, 1), volets):
        if ang is None: continue
        with Bande() as B:
            w = l * .52; bloc(.05, .04, h + .06, s * .025, 0, 0, sombre, .006); bloc(.05, .04, h + .06, s * (w - .025), 0, 0, sombre, .006)
            for i in range(3): bloc(w, .045, .06, s * w / 2, 0, (i - 1) * (h / 2), sombre, .006)
            n = int(h / .085)
            for i in range(n): bloc(w - .08, .02, .075, s * w / 2, 0, -h / 2 + (i + .5) * h / n, sombre, .003, rx=32)
        groupe(B.L, cx + s * (l / 2 + b), y - .10, cz, rz=s * -ang, ry=(0 if ang != 14 and ang != 18 else s * -6))
    if clouee:
        for i, (dz, g) in enumerate(((.24, 9), (-.05, -6), (-.32, 12))): bloc(l + .42, .035, .15, cx + (i - 1) * .04, y - .13, cz + dz, bois, .008, ry=g)
def maison(etat='nuit', p='0'):
    """etat : nuit, fenetre (la lumière de la fenêtre seule), porte (l'ouverture de la porte, de 0 à 5, éclairée par la lune), lueur (la lumière qui sort de la porte)"""
    P = int(p) / 5; prise((-520, -700, 480, 90), 1.45, 90, distance=15, oeil=1.55, oeilx=0.6)
    gris = BOX('weathered_peeling_timber', .30, teinte='#c9ccce', rot=90); fonce = BOX('weathered_brown_planks', .5, teinte='#8b8a86'); nu = BOX('rough_wood', .6, teinte='#b9babb'); ard = texture('grey_roof_tiles_02', '1k', 1.0, teinte='#8d939b', relief=1.5); noir = matiere('noir', '#050608', .9)
    lit = etat == 'fenetre'; lum = etat in ('fenetre', 'lueur')
    with Bande() as B:
        F = [(-2.12, -1.28, 2.78, 3.82), (.78, 1.62, 2.78, 3.82), (-2.12, -1.28, 1.18, 2.22), (.55, 1.75, -.1, 2.36)]; toit = lambda z: (-2.45, 2.45) if z < 4.15 else ((-2.45 * (6.0 - z) / 1.85, 2.45 * (6.0 - z) / 1.85) if z < 5.9 else None)
        _planches('x', 0, 0, toit, gris, F, graine=3); _planches('y', 0, 0, lambda z: (0, 4.4) if z < 4.15 else None, gris, [(1.5, 2.4, 2.78, 3.82), (1.5, 2.4, 1.0, 2.1)], graine=5, dehors=-2.45, absentes=.05)
        maille([(-2.4, .14, 0), (2.4, .14, 0), (2.4, .14, 4.15), (0, .14, 5.95), (-2.4, .14, 4.15), (2.4, 4.4, 0), (2.4, 4.4, 4.15), (0, 4.4, 5.95), (-2.4, 4.4, 0), (-2.4, 4.4, 4.15)], [(1, 5, 6, 2), (0, 4, 9, 8), (5, 8, 9, 7, 6)], noir, 0)
        for (x0, x1, z0, z1) in ((-2.42, -2.12, 0, 4.2), (-1.28, .55, 0, 4.2), (1.75, 2.42, 0, 4.2), (-2.42, -1.28, 0, 1.18), (-2.42, -1.28, 2.22, 2.78), (.55, 1.75, 2.36, 2.78), (-2.12, 2.42, 3.82, 4.2)): bloc(x1 - x0, .05, z1 - z0, (x0 + x1) / 2, .10, (z0 + z1) / 2, noir, 0)
        maille([(-2.4, .11, 4.1), (2.4, .11, 4.1), (0, .11, 5.95)], [(0, 1, 2)], noir, 0)
        for x in (-2.45, 2.45): bloc(.16, .16, 4.2, x, -.02, 2.1, nu, .01)
        bloc(.16, .16, 4.2, 2.45, 4.4, 2.1, nu, .01)
        for sx in (-1, 1):   # le toit, un peu affaissé
            u = np.linspace(0, 1, 26); v = np.linspace(-.42, 4.8, 40); U, W = np.meshgrid(u, v); X = sx * 2.92 * (1 - U); Z = 3.80 + 2.32 * U - .10 * np.sin(np.pi * U) * (1 + .4 * np.sin(W * 1.1)) + .015 * bruit2(U * 9, W * 3, 1, 3, .5, 2); o = grille(X, W, Z, ard, 60, .34); so = o.modifiers.new('e', 'SOLIDIFY'); so.thickness = .07; so.offset = 0
            o = bloc(3.78, .07, .22, sx * 1.46, -.43, 4.88, nu, .01, ry=sx * 38.5)
        bloc(.62, .62, 1.7, 1.42, 2.3, 5.75, BOX('brick_wall_10', .55, teinte='#9a8d88'), .01, ry=2); bloc(.76, .76, .12, 1.45, 2.3, 6.62, BOX('concrete_wall_003', .5, teinte='#8a8a8a'), .02, ry=2)
        _fenetre(-1.70, 3.30, .84, 1.04, lit=False, volets=(9, 14), bois=nu, sombre=fonce); _fenetre(1.20, 3.30, .84, 1.04, lit=lit, volets=(12, 30), bois=nu, sombre=fonce); _fenetre(-1.70, 1.70, .84, 1.04, volets=(18, None), clouee=True, bois=nu, sombre=fonce)
        c = tore(.34, .06); poser(c, 0, -.03, 4.95, rx=90, m=nu); o = cylindre(.32, .03, 0, 48); poser(o, 0, .02, 4.95, rx=90, m=VITRE()); bloc(.03, .05, .6, 0, -.03, 4.95, nu, 0); bloc(.6, .05, .03, 0, -.03, 4.95, nu, 0)
        for x in (.50, 1.80): bloc(.13, .16, 2.46, x, -.04, 1.2, nu, .01)
        bloc(1.46, .18, .16, 1.15, -.05, 2.44, nu, .01)
        piece = matiere('piece', '#6a5238', .9) if lum else noir   # la pièce derrière la porte
        for u in (((1.15, 1.6, 1.15), (2.4, .05, 2.4)), ((-.05, .85, 1.15), (.05, 1.5, 2.4)), ((2.35, .85, 1.15), (.05, 1.5, 2.4)), ((1.15, .85, 2.38), (2.4, 1.5, .05)), ((1.15, .85, -.02), (2.4, 1.5, .05))): bloc(u[1][0], u[1][1], u[1][2], *u[0], piece, 0)
        if etat == 'lueur': lampe(1.25, 1.05, 1.75, 95, '#ffb057', .08)
        with Bande() as Q:
            po = BOX('rough_wood', .7, teinte='#7a5a48')
            for i in range(5): bloc(.215, .05, 2.30, .11 + i * .219, 0, 1.16, po, .006)
            for z in (.35, 1.95): bloc(1.06, .035, .16, .55, -.04, z, po, .006, ry=0)
            b = boule(.045, 24); poser(b, .98, -.09, 1.08, m=matiere('laiton', '#8a6a30', .4, 0, 1))
        groupe(Q.L, .60, .02, 0, rz=P * 72)
        s2 = BOX('wood_planks_dirt', .6, teinte='#b5b2ab')   # le perron
        for i in range(9): bloc(2.1, .148, .05, 1.15, -.10 - i * .152, -.03, s2, .008, ry=random.Random(i).gauss(0, .5))
        bloc(2.0, 1.3, .22, 1.15, -.68, -.18, noir, 0)
        for i in range(2): bloc(1.5, .30, .06, 1.15, -1.55 - i * .30, -.10 - i * .11, s2, .01, rz=random.Random(i + 5).gauss(0, 1.5)); bloc(1.4, .04, .16, 1.15, -1.43 - i * .30, -.16 - i * .11, noir, 0)
        bloc(.11, .11, 2.75, .18, -1.32, 1.34, nu, .01); bloc(.11, .11, 2.72, 2.12, -1.32, 1.33, nu, .01, ry=2.2)
        X, W = np.meshgrid(np.linspace(-.02, 2.36, 16), np.linspace(-1.62, 0, 16)); o = grille(X, W, 3.02 + W * .22 + (X - 1.1) * -.05 - .05 * np.sin((X) * 1.4), ard, 60, .34); so = o.modifiers.new('e', 'SOLIDIFY'); so.thickness = .06
        bloc(2.38, .06, .15, 1.17, -1.60, 2.62, nu, .01, ry=2.8)
        for i in range(5):
            if i != 2: bloc(.05, .05, .74, .18 + 0, -1.18 + i * .24, .34, nu, .005, ry=random.Random(i).gauss(0, 4))
        bloc(.07, 1.3, .06, .18, -.66, .74, nu, .008, rx=1.5)
    G = groupe(B.L, -.25, 0, 0, rz=-19)
    terre = plan(60, 60, 0, 0, -.30); attrape_ombre(terre) if not lum else cache(terre)
    if not lum: tas_herbe(15000, (-4.9, 4.4, -2.2, 1.6), .60, 11, fondu=True, sol=lambda x, y: np.full_like(x, -.31), trou=lambda x, y: (np.abs(x - .75) < .85) & (y < -.6))
    if etat == 'nuit' or etat == 'porte': lune(depuis=(8, -9, 9))
    else: ciel('#000000', 0)
    M = G.matrix_world; pt = lambda x, y, z: ici(*(M @ Vector((x, y, z)))); nom = {'nuit': 'maison', 'fenetre': 'maison-fenetre', 'porte': f'maison-porte-{p}', 'lueur': f'maison-lueur-{p}'}[etat]
    k = {'fenetre': [pt(1.20 + a * .42, .1, 3.30 + b * .52) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]}
    if etat in ('porte', 'lueur'):   # seulement la porte et ce qu'elle éclaire
        x0, y0, x1, y1 = BOITE; q = [pt(.45, -.1, 2.5), pt(1.85, -.1, 2.5), pt(1.85, -.1, -.05), pt(.45, -.1, -.05)]; m = (8, 330 if etat == 'lueur' else 8); a, b, c, d = min(u[0] for u in q) - m[0] * (18 if m[1] > 9 else 1), min(u[1] for u in q) - 8, max(u[0] for u in q) + m[0] * (10 if m[1] > 9 else 1), max(u[1] for u in q) + (100 if m[1] > 9 else 4); z = bpy.context.scene.render; z.use_border = True; z.use_crop_to_border = True; a, b, c, d = max(a, x0), max(b, y0), min(c, x1), min(d, y1); z.border_min_x = (a - x0) / (x1 - x0); z.border_max_x = (c - x0) / (x1 - x0); z.border_min_y = (y1 - d) / (y1 - y0); z.border_max_y = (y1 - b) / (y1 - y0); BOITE[:] = [round(u, 1) for u in (a, b, c, d)]
    garder(nom, lumiere=lum, **k)
def porte():
    for i in range(1, 6): maison('porte', str(i))
def lueur():
    for i in range(1, 6): maison('lueur', str(i))

# ---- les arbres morts
def arbre(graine='1', h='6.4'):
    from mathutils import Quaternion
    r = random.Random(int(graine) * 17 + 3); h = float(h); L = []
    def branche(p, d, l, r0, niv):
        n = max(4, int(l / .15)); pts = [p.copy()]; ray = [r0]; d = d.normalized(); f = r.random() * 9
        for i in range(n):
            q = (i + 1) / n; d = (d + Vector((r.gauss(0, .15) + .10 * math.sin(f + q * 7), r.gauss(0, .13), r.gauss(0, .10))) * (1.0 if niv else .5) + Vector((0, 0, .10 if not niv else (.03 if q < .6 else -.02)))).normalized(); p = p + d * (l / n); pts.append(p.copy()); ray.append(max(.006, r0 * (1 - (q * .80 if niv else q ** 1.25 * .94)) * (1 + r.gauss(0, .05))))
            if niv < 4 and q > (.30 if niv == 0 else .18) and q < .97 and r.random() < (.62 if niv == 0 else .55 if niv < 3 else .4):
                a = r.uniform(.55, 1.2); ax = Vector((r.choice((-1, 1)) * r.uniform(.5, 1), r.uniform(-.7, .7), r.uniform(-.3, .5))); ax = (ax - d * ax.dot(d)).normalized(); branche(p, d * math.cos(a) + ax * math.sin(a), l * (1.05 - q * .6) * r.uniform(.34, .66), ray[-1] * r.uniform(.45, .72), niv + 1)
        L.append((pts, ray, (16, 10, 7, 5, 4)[niv]))
    r0 = .24 * h / 6.4; branche(Vector((0, 0, -.35)), Vector((r.uniform(-.12, .12), 0, 1)), h * .92, r0, 0); T = L[-1]
    for i, q in enumerate(T[0]): T[1][i] *= 1 + 1.1 * math.exp(-max(0, q.z + .3) * 2.6)
    xs = [q.x for u in L for q in u[0]]; zs = [q.z for u in L for q in u[0]]; prise((round(min(xs) * 100) - 14, round(-max(zs) * 100) - 14, round(max(xs) * 100) + 14, 26), 1.15, 70, distance=30, oeil=1.6)
    tubes(L, texture('bark_brown_02', '1k', 1.0, teinte='#b8bcc0', relief=1.8), .55); s = random.Random(3)
    for i in range(6): a = i * 1.05 + r.random(); tubes([([Vector((math.cos(a) * u * .75, math.sin(a) * u * .75, .10 - u * .42 + .05 * math.sin(u * 5 + i))) for u in (.1, .3, .55, .8, 1.0)], [r0 * .7, r0 * .55, r0 * .36, r0 * .2, .02], 9)], texture('bark_brown_02', '1k', 1.0, teinte='#b8bcc0', relief=1.8), .55)
    attrape_ombre(plan(30, 30, 0, 0, -.18)); tas_herbe(3600, (-1.5, 1.5, -1.0, 1.0), .36, int(graine), fondu=True, sol=lambda x, y: np.full_like(x, -.2)); lune(depuis=(8, -6, 9)); garder(f'arbre-{graine}')

# ---- les tombes, une à une, et la grille
def _debout(P, ep, m, biseau=.03):
    """une forme découpée dans une dalle : P = son contour (x, z)"""
    cu = bpy.data.curves.new('d', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep / 2 - biseau; cu.bevel_depth = biseau; cu.bevel_resolution = 3; sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1); sp.use_cyclic_u = True
    for p, (x, y) in zip(sp.points, P): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('d', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); o.data.materials.append(m); bpy.context.view_layer.update(); return o
def _erode(o, f=.035, e=3.0, coupe=5):
    """la pierre usée : le contour s'effrite"""
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; fixe(o); rm = o.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .022; t = bpy.data.textures.new('b', 'CLOUDS'); t.noise_scale = .28; t.noise_depth = 3; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = f * 2; d.texture_coords = 'GLOBAL'; t2 = bpy.data.textures.new('c', 'VORONOI'); t2.noise_scale = .16; d = o.modifiers.new('d2', 'DISPLACE'); d.texture = t2; d.strength = f * .8; d.texture_coords = 'GLOBAL'
    for p in o.data.polygons: p.use_smooth = True
    o.select_set(False); return o
def tombe(n='1'):
    n = int(n); arc = lambda cx, cz, r, a0, a1, k=18: [(cx + r * math.cos(R(a0 + (a1 - a0) * i / k)), cz + r * math.sin(R(a0 + (a1 - a0) * i / k))) for i in range(k + 1)]
    prise((-90, -260, 90, 34), 2.0, 70, distance=14, oeil=1.5, oeilx=.8); pierre = BOX(('concrete_wall_006', 'concrete_wall_003', 'concrete_moss', 'rock_surface', 'concrete_wall_008', 'concrete_moss', 'concrete_wall_006')[n - 1], .8, teinte='#c6b2d0' if n in (3, 6) else '#c9ccd2', relief=1.6); S = []
    if n == 1: S += [_debout([(-.5, -.3), (.5, -.3), (.5, 1.35)] + arc(0, 1.35, .5, 0, 180)[1:-1] + [(-.5, 1.35)], .26, pierre)]
    if n == 2: S += [_debout([(-.13, .3), (.13, .3), (.13, 1.38), (.52, 1.38), (.52, 1.64), (.13, 1.64), (.13, 2.15), (-.13, 2.15), (-.13, 1.64), (-.52, 1.64), (-.52, 1.38), (-.13, 1.38)], .24, pierre), bloc(.9, .7, .34, 0, 0, .0, pierre, .04), bloc(.62, .48, .24, 0, 0, .24, pierre, .04)]
    if n == 3: S += [_debout([(-.42, -.3), (.42, -.3), (.42, 1.15)] + arc(-.42, 1.15, .84, 0, 60)[1:] + arc(.42, 1.15, .84, 120, 180)[1:-1] + [(-.42, 1.15)], .22, pierre), bloc(1.06, .5, .24, 0, 0, -.02, pierre, .03)]
    if n == 4: S += [bloc(.95, .95, .3, 0, 0, 0, pierre, .03), bloc(.7, .7, .42, 0, 0, .34, pierre, .03)]; o = tourner([(.36, 0), (.21, 1.55), (0, 1.80)], 4); poser(o, 0, 0, .54, rz=45, m=pierre); S.append(o)
    if n == 5: S += [_debout([(-.52, -.3), (.52, -.3), (.52, .72), (.30, .80), (.12, .98), (-.08, 1.02), (-.26, 1.22), (-.52, 1.30)], .24, pierre)]; b = _debout([(-.5, -.2), (.5, -.35), (.5, .1)] + arc(0, .1, .5, 0, 180)[1:-1] + [(-.5, .1)], .24, pierre); b.location = (.35, -.75, -.10); b.rotation_euler = (R(8), R(6), R(24)); S.append(b)
    if n == 6: S += [_debout([(-.15, .2), (.15, .2), (.12, 1.42), (.50, 1.40), (.50, 1.68), (.12, 1.66), (.13, 2.12), (-.13, 2.12), (-.12, 1.66), (-.50, 1.68), (-.50, 1.40), (-.12, 1.42)], .22, pierre), bloc(.8, .6, .5, 0, 0, .0, pierre, .05)]; t = tore(.34, .07); poser(t, 0, 0, 1.54, rx=90, m=pierre); S.append(t)
    if n == 7: S += [_debout([(-.55, -.3), (.55, -.3), (.55, .80), (.42, .80), (.42, .92)] + arc(0, .92, .42, 0, 180)[1:-1] + [(-.42, .92), (-.42, .80), (-.55, .80)], .22, pierre)]
    if n in (1, 3, 7):   # une croix gravée, usée
        z = {1: 1.35, 3: 1.25, 7: .85}[n]; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = S[0]; S[0].select_set(True); bpy.ops.object.convert(target='MESH'); S[0] = bpy.context.object; fixe(S[0])
        for l, h, dz in ((.07, .56, 0), (.36, .07, .10)):
            c = boite(l, .16, h, 0); poser(c, 0, -.13, z + dz); fixe(c); q = S[0].modifiers.new('b', 'BOOLEAN'); q.object = c; q.operation = 'DIFFERENCE'; q.solver = 'EXACT'; c.hide_render = True; c.hide_viewport = False
    for o in S: _erode(o, .022)
    attrape_ombre(plan(30, 30, 0, 0, -.12)); tas_herbe(3600, (-1.05, 1.05, -1.0, .8), .42, n + 40, fondu=True, sol=lambda x, y: np.full_like(x, -.14)); lune(depuis=(8, -6, 9)); garder(f'tombe-{n}')
def grille_fer():
    prise((0, -210, 480, 40), 1.4, 70, distance=260, oeil=1.2); fer = BOX('rusty_metal_02', 1.2, teinte='#7d8085'); L = lambda x, h, r=.024: poser(cylindre(r, h, 0, 14), x, 0, h / 2 - .4, m=fer)
    for i in range(-1, 13):
        x = .2 + i * .4; L(x, 1.95); c = cylindre(.055, .22, 0, 4, .002); poser(c, x, 0, 1.66, rz=45, m=fer); b = boule(.046, 20); poser(b, x, 0, 1.54, m=fer); c = tore(.10, .013); poser(c, x + .2, 0, 1.22, rx=90, m=fer)
    for z in (-.05, 1.08, 1.36): bloc(5.6, .05, .045, 2.4, 0, z, fer, .006)
    lune(depuis=(6, -8, 8)); garder('grille')
def pilier():
    prise((-80, -330, 80, 40), 1.8, 70, distance=14, oeil=1.5, oeilx=.8); p = BOX('old_stone_wall_02', .55, teinte='#b9bcc2', relief=1.5); fixe(bloc(.9, .9, 2.5, 0, 0, .85, p, .04)); fixe(bloc(1.12, 1.12, .20, 0, 0, 2.15, p, .05)); fixe(bloc(.86, .86, .12, 0, 0, 2.31, p, .04)); b = boule(.34, 48); poser(b, 0, 0, 2.66, m=p)
    attrape_ombre(plan(30, 30, 0, 0, -.12)); tas_herbe(3600, (-1.05, 1.05, -1.1, .8), .42, 77, fondu=True, sol=lambda x, y: np.full_like(x, -.14)); lune(depuis=(8, -6, 9)); garder('pilier')

# ---- les sols, vus d'un œil d'homme : la ligne d'horizon à 170 points au-dessus du lieu
def _terrain(m, graine=1, f=.10, e=2.6, uv=.22, loin=70):
    y = np.concatenate([np.linspace(-13.6, 6, 260), np.geomspace(6.2, loin, 90)]); L = []; X = np.stack([np.linspace(-1, 1, 260) * (9 + max(0, v + 14) * .95) for v in y]); Y = np.repeat(y[:, None], 260, 1); Z = -.30 + f * bruit2(X, Y, e, 5, .5, graine) * np.clip((Y + 15) / 8, .35, 1.4); grille(X, Y, Z, m, 80, uv)
    return lambda x, y: -.30 + f * bruit2(np.atleast_2d(x), np.atleast_2d(y), e, 5, .5, graine)[0] * np.clip((y + 15) / 8, .35, 1.4)
def _brume_loin(c, k=.030):
    """tout s'efface dans l'air de la nuit avec la distance"""
    for m in bpy.data.materials:
        if not m.use_nodes or m.name.startswith('feu'): continue
        t = m.node_tree; o = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not o or not o.inputs[0].links: continue
        a = o.inputs[0].links[0].from_socket; N = t.nodes.new; d = N('ShaderNodeCameraData'); q = N('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = -k; q.inputs[2].default_value = k * 14; x = N('ShaderNodeMath'); x.operation = 'EXPONENT'; t.links.new(d.outputs['View Distance'], q.inputs[0]); t.links.new(q.outputs[0], x.inputs[0]); mi = N('ShaderNodeMath'); mi.operation = 'MINIMUM'; mi.inputs[1].default_value = 1; t.links.new(x.outputs[0], mi.inputs[0]); e = N('ShaderNodeEmission'); e.inputs[0].default_value = (*lin(c), 1); e.inputs[1].default_value = 1.0; X = N('ShaderNodeMixShader'); t.links.new(mi.outputs[0], X.inputs[0]); t.links.new(e.outputs[0], X.inputs[1]); t.links.new(a, X.inputs[2]); t.links.new(X.outputs[0], o.inputs[0])
SOL = (-360, -190, 1440, 790)
def usee(m, e=5.0, seuil=.5):
    """une peinture usée : elle manque par endroits"""
    t = m.node_tree; N = t.nodes.new; b = t.nodes['Principled BSDF']; tc = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .72; t.links.new(tc.outputs['Object'], n.inputs[0]); c = N('ShaderNodeValToRGB'); c.color_ramp.elements[0].position = seuil - .04; c.color_ramp.elements[1].position = seuil + .05; t.links.new(n.outputs[0], c.inputs[0]); t.links.new(c.outputs[0], b.inputs['Alpha']); return m
def NEIGE(): return matiere('neige', '#e6eefb', .62, .0, sousp=.12, bosse=(34, .32))
def _cadre_sol(res=.95, ech=60): prise(tuple(v - (540 if i % 2 == 0 else 0) for i, v in enumerate(SOL)), res, ech, distance=14, oeil=1.7, oeilx=0)
def sol(genre='herbe'):
    _cadre_sol(); t = {'herbe': ('withered_grass', '#a7a893', .10), 'foret': ('forest_leaves_02', '#a3a08f', .14), 'neige': (None, '#f2f6ff', .12), 'terre': ('brown_mud_leaves_01', '#a8a8a4', .08)}[genre]; f = _terrain(texture(t[0], '2k', 1.0, teinte=t[1], relief=1.4) if t[0] else NEIGE(), {'herbe': 1, 'foret': 5, 'neige': 9, 'terre': 13}[genre], t[2]); g = lambda x, y: f(x, y)
    if genre == 'herbe': tas_herbe(60000, (-13, 13, -11.5, 6), .44, 21, sol=g); tas_herbe(30000, (-34, 34, 5, 32), .55, 31, sol=g, large=.02)
    if genre == 'foret':
        r = random.Random(4); ec = texture('bark_brown_02', '1k', 1.0, teinte='#b8bcc0', relief=1.6)
        for i in range(26): x, y, a, l = r.uniform(-9, 9), r.uniform(-11, 10), r.random() * 6.28, r.uniform(.6, 2.4); w = r.uniform(.03, .10); z = float(g(np.array([x]), np.array([y]))[0]); tubes([([Vector((x + math.cos(a) * l * q + .06 * math.sin(q * 9 + i), y + math.sin(a) * l * q, z + .05 + .05 * math.sin(q * 5 + i))) for q in (0, .2, .4, .6, .8, 1)], [w, w * .95, w * .8, w * .65, w * .45, .01], 8)], ec)
        herbe(5000, (-13, 13, -10, 8), .38, 5, '#5f6446', sol=g)
    if genre == 'neige': herbe(2600, (-13, 13, -11, 9), .34, 8, '#8a8468', sol=g)
    lune(depuis=(8, -4, 7)); _brume_loin('#7f93b8'); garder('sol-' + genre, sol=True)
def route(genre='seche', etat='nuit'):
    """une vieille route droite, vue du milieu ; le lampadaire (son feu seul : etat = lampe) est à part"""
    _cadre_sol(); n = genre == 'neige'; bas = NEIGE() if n else texture('withered_grass', '2k', 1.0, teinte='#a7a893', relief=1.4); y = np.concatenate([np.linspace(-13.6, 6, 240), np.geomspace(6.2, 90, 110)]); k = 300
    X = np.stack([np.linspace(-1, 1, k) * (9 + max(0, v + 14) * .95) for v in y]); Y = np.repeat(y[:, None], k, 1); D = np.abs(X); h = np.clip((D - 2.0) / 1.2, 0, 1); Z = -.42 + .34 * h * h * (3 - 2 * h) + (.05 + .10 * h) * bruit2(X, Y, 2.0, 5, .5, 6) * (h if not n else np.maximum(h, .22)) - .02 * X * X * (1 - h) * .3
    if n: Z -= .075 * (np.exp(-((D - .72) / .19) ** 4)) * (1 + .3 * bruit2(X, Y, .5, 3, .5, 8))
    grille(X, Y, Z, bas, 80, .22); g = lambda x, y_: np.full_like(x, -.12)
    if not n:
        ro = texture('asphalt_03', '2k', 1.0, teinte='#8c9098', relief=1.3); yy = np.concatenate([np.linspace(-13.6, 6, 120), np.geomspace(6.2, 90, 80)]); XX, YY = np.meshgrid(np.linspace(-2.08, 2.08, 60), yy); grille(XX, YY, -.395 - .006 * XX * XX + .012 * bruit2(XX, YY, 1.6, 4, .5, 3), ro, 80, .26)
        bl = usee(BOX('painted_plaster_wall', .8, teinte='#cfc9b2'), 5.5, .47)
        r = random.Random(2)
        for i in range(26): u = -12.6 + i * 3.6; V, F = [], []; grille(*np.meshgrid(np.linspace(-.055, .055, 4), np.linspace(u, u + 1.7, 24)), np.full((24, 4), -.375), bl, 0, 1)
        for sx in (-1, 1): grille(*np.meshgrid(np.linspace(sx * 1.84 - .045, sx * 1.84 + .045, 3), np.concatenate([np.linspace(-13.6, 6, 60), np.geomspace(6.2, 90, 50)])), np.full((110, 3), -.388), bl, 0, 1)
    c = lambda x, y_: np.abs(x) < 2.2
    if etat == 'nuit':
        if n: herbe(4200, (-13, 13, -11, 9), .45, 8, '#8a8468', sol=g, trou=c)
        else: tas_herbe(60000, (-13, 13, -11.5, 6), .5, 21, sol=g, trou=c); tas_herbe(30000, (-34, 34, 5, 32), .6, 31, sol=g, trou=c, large=.02)
    if etat == 'nuit': lune(depuis=(8, -4, 7)); _brume_loin('#7f93b8')
    else: ciel('#000000', 0); L = aire(1.62, -4.97, 3.45, 300, .34, '#ffcf86', (1.55, -4.9, -.4)); L.data.spread = R(150)
    garder('route' + ('-neige' if n else '') + ('' if etat == 'nuit' else '-' + etat), sol=True, lumiere=etat != 'nuit')

def lampadaire(etat='nuit'):
    prise((-190, -680, 90, 40), 1.7, 80, distance=14, oeil=1.7, oeilx=-1); fer = BOX('rusty_painted_metal', 1.0, teinte='#6c7378', relief=1.2); V = Vector
    o = tourner([(0, -.3), (.26, -.3), (.26, .02), (.20, .10), (.16, .55), (.19, .60), (.12, .72), (.085, .95), (.07, 3.4), (.058, 5.9), (0, 5.9)], 48); o.data.materials.append(fer); lisse(o, 40)
    tubes([([V((-.55 + .55 * math.cos(a), 0, 5.85 + .50 * math.sin(a))) for a in np.linspace(0, math.pi * .93, 24)], [.045] * 24, 12)], fer); tubes([([V((-.02, 0, 5.3)), V((-.20, 0, 5.55)), V((-.42, 0, 5.75)), V((-.62, 0, 6.22))], [.022] * 4, 8)], fer)
    o = tourner([(0, .36), (.05, .36), (.07, .28), (.16, .22), (.42, .04), (.45, 0), (.41, 0), (.14, .18), (0, .18)], 64); poser(o, -1.09, 0, 5.62, m=matiere('abat', '#39423f', .45, .3, .3)); lisse(o, 35); b = boule(.13, 48); poser(b, -1.09, 0, 5.66, m=feu('#ffd994', 60) if etat != 'nuit' else matiere('ampoule', '#d9d4c4', .2, .5)); poser(tore(.13, .02), -1.09, 0, 5.76, m=fer)
    if etat == 'nuit': attrape_ombre(plan(30, 30, 0, 0, -.12)); tas_herbe(2600, (-.9, .9, -.8, .7), .40, 12, fondu=True, sol=lambda x, y: np.full_like(x, -.14)); lune(depuis=(8, -6, 9))
    else: ciel('#000000', 0); lampe(-1.09, 0, 5.52, 24, '#ffcf86', .10)
    garder('lampadaire' + ('' if etat == 'nuit' else '-' + etat), lumiere=etat != 'nuit', tete=ici(-1.09, 0, 5.62))

# ---- l'horloge arrêtée : le cadran, puis chaque aiguille dans son image (elles tournent dans le film)
def horloge(etat='cadran'):
    prise((-250, -250, 250, 250), 1.9, 110, distance=16, contraste='AgX - Medium High Contrast', expo=.2)
    fer = matiere('fer', '#15120f', .35, .5, .7); lait = matiere('laiton', '#8c6a34', .32, .2, 1.0, bosse=(24, .05))
    if etat == 'cadran':
        o = tourner([(1.98, .0), (1.98, .34), (2.06, .40), (2.14, .34), (2.16, .26), (2.24, .30), (2.36, .22), (2.42, .06), (2.42, -.2), (0, -.2)], 160); poser(o, 0, 0, 0, rx=90, m=BOX('dark_wood', .55, teinte='#b58a68', relief=.8)); lisse(o, 40)
        o = tore(1.99, .045); poser(o, 0, -.36, 0, rx=90, m=lait)
        em = matiere('email', '#d6c8a6', .30, .35); t = em.node_tree; N = t.nodes.new; b = t.nodes['Principled BSDF']; tc = N('ShaderNodeTexCoord'); n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.6; n1.inputs['Detail'].default_value = 9; t.links.new(tc.outputs['Object'], n1.inputs[0]); cr = N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .36; cr.color_ramp.elements[0].color = (*lin('#7d5f38'), 1); cr.color_ramp.elements[1].position = .62; cr.color_ramp.elements[1].color = (*lin('#ddd0b0'), 1); t.links.new(n1.outputs[0], cr.inputs[0])
        g = N('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.44, .44, .44); t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0]); c2 = N('ShaderNodeValToRGB'); c2.color_ramp.elements[0].position = .06; c2.color_ramp.elements[0].color = (.12, .07, .03, 1); c2.color_ramp.elements[1].position = .42; c2.color_ramp.elements[1].color = (1, 1, 1, 1); t.links.new(g.outputs[0], c2.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(cr.outputs[0], mx.inputs[6]); t.links.new(c2.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], b.inputs['Base Color'])
        o = tourner([(0, .10), (1.2, .07), (1.98, .0)], 128); poser(o, 0, 0, 0, rx=90, m=em); lisse(o, 180)
        for i, c in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')): a = R(30 * i); o = mot(c, 'Caladea', .004, .0, .50); o.data.space_character = .92; o.location = (1.50 * math.sin(a), -.075, 1.50 * math.cos(a)); o.rotation_euler = (R(90), R(30 * i), 0); o.data.materials.append(fer)
        for i in range(60): a = R(6 * i); g5 = i % 5 == 0; o = bloc(.045 if g5 else .018, .012, .13 if g5 else .09, 1.84 * math.sin(a), -.03, 1.84 * math.cos(a), fer, 0, ry=6 * i)
        for q, k in ((1.79, .008), (1.885, .008)): o = tore(q, k); poser(o, 0, -.035, 0, rx=90, m=fer)
        r_ = random.Random(6); F = []
        for a0, l in ((205, 1.5), (68, .9), (222, .7)):
            a = R(a0); q = Vector((1.95 * math.cos(a), -.05, 1.95 * math.sin(a))); d = a + math.pi + .25; P = [q.copy()]
            for i in range(14): d += r_.gauss(0, .32); q = q + Vector((math.cos(d), 0, math.sin(d))) * l / 14; P.append(Vector((q.x, -.045 - .06 * max(0, 1 - math.hypot(q.x, q.z) / 1.9), q.z)))
            F.append((P, [.011 * (1 - i / 15) + .002 for i in range(15)], 5))
        tubes(F, matiere('fente', '#1c130a', 1))
        for x, z in ((-.42, -.35), (.42, -.35)): o = tore(.085, .018); poser(o, x, -.09, z, rx=90, m=lait); o = cylindre(.075, .01, 0, 32); poser(o, x, -.08, z, rx=90, m=matiere('trou', '#050403', 1))
    else:
        h = etat == 'heure'; l = 1.0 if h else 1.58; w = .10 if h else .062; P = [(-w * .8, -.32), (w * .8, -.32), (w * .55, 0), (w * .5, l * .55), (w * 1.0, l * .60), (w * (2.0 if h else 1.5), l * .70), (w * .8, l * .82), (w * .25, l * .90), (0, l), (-w * .25, l * .90), (-w * .8, l * .82), (-w * (2.0 if h else 1.5), l * .70), (-w * 1.0, l * .60), (-w * .5, l * .55), (-w * .55, 0)]
        o = _debout(P, .045, fer, .014); o.location.y = -.20; o = cylindre(.13 if h else .105, .05, .012, 48); poser(o, 0, -.21, 0, rx=90, m=fer)
        if not h: o = boule(.055, 32); poser(o, 0, -.26, 0, m=lait)
    ciel('#5b75a8', .55); aire(6, -8, 6, 1500, 3, '#cddcff'); aire(-7, -6, 1, 260, 4, '#ffb877'); aire(0, -9, 8, 200, 1.2, '#ffffff'); garder({'cadran': 'horloge', 'heure': 'aiguille-heure', 'minute': 'aiguille-minute'}[etat])

# ---- le repas resté sur la table, à la bougie
def table(etat='nuit'):
    if etat == 'chaise': prise((-120, -300, 700, 420), 1.5, 90, distance=15, oeil=3.35, oeilx=0)
    else: prise((-540, -640, 540, 330) if etat == 'bougie' else (-480, -260, 480, 270), 1.5 if etat != 'bougie' else 1.0, 100, distance=15, oeil=3.35, oeilx=0)
    lum = etat == 'bougie'; bois = BOX('wood_table_worn', .22, teinte='#a98f7a', relief=1.3); V = Vector; u = 1 / .288
    if etat != 'chaise':
        for i in range(5): o = fixe(bloc(8.1, .545, .15, 0, -1.10 + i * .55, .12 + random.Random(i).gauss(0, .006), bois, .02))
        for x in (-3.55, 3.55):
            for y in (-1.05, 1.05): o = tourner([(.0, -2.2), (.10, -2.2), (.13, -2.05), (.09, -1.95), (.15, -1.6), (.17, -1.0), (.11, -.75), (.17, -.65), (.17, -.55), (.14, -.5), (.14, 0), (0, 0)], 32); poser(o, x, y, .05, m=bois)
        for y in (-1.05, 1.05): fixe(bloc(7.0, .10, .42, 0, y, -.18, bois, .01))
        for x in (-3.55, 3.55): fixe(bloc(.10, 2.1, .42, x, 0, -.18, bois, .01))
        faience = matiere('faience', '#cfc9bb', .16, .6, speculaire=.6); etain = matiere('etain', '#8d8f92', .32, .1, 1.0, bosse=(30, .06)); pain = BOX('clay_plaster', .9, teinte='#b98a52'); ragout = matiere('ragout', '#5a3a22', .35, .5, bosse=(9, .9)); os_ = matiere('os', '#d8cba8', .5)
        for i, x in enumerate((-2.15, .05, 2.25)):
            y = -.35 + (.10 if i == 1 else 0); o = tourner([(0, .0), (.42, .0), (.50, .03), (.62, .05), (.80, .12), (.82, .15), (.78, .15), (.60, .09), (.48, .06), (0, .05)], 72); poser(o, x, y, .20, m=faience); lisse(o, 40)
            r_ = random.Random(i + 2)
            if i != 1:
                for k in range(7): b = boule(r_.uniform(.07, .14), 20); poser(b, x + r_.gauss(0, .17), y + r_.gauss(0, .13), .30, e=(1.25, 1, .6), m=ragout)
            else: tubes([([V((x - .30, y - .05, .30)), V((x - .1, y, .33)), V((x + .12, y + .02, .33)), V((x + .32, y + .05, .30))], [.075, .035, .035, .08], 12)], os_)
            f = [([V((x + .98, y - .42, .215)), V((x + 1.0, y - .1, .225)), V((x + 1.02, y + .18, .225))], [.028, .018, .02], 8)]; f += [([V((x + 1.02 + d, y + .18, .225)), V((x + 1.02 + d, y + .44, .225))], [.011, .006], 6) for d in (-.045, -.015, .015, .045)]; tubes(f, etain)
            bloc(.09, .60, .018, x - 1.0, y + .12, .215, etain, .006, rz=4); bloc(.07, .34, .06, x - 1.02, y - .36, .23, matiere('manche', '#2c1c12', .5), .02, rz=4)
        for k, (x, y, q) in enumerate(((-1.0, .62, 25), (-.72, .50, 70))): b = boule(.30, 32); poser(b, x, y, .36, e=(1.5, .8, .62), rz=q, m=pain)
        for x, y, t in ((1.18, .30, 0), (-3.05, .15, 0), (3.28, -.72, 86)):
            o = tourner([(0, 0), (.15, 0), (.16, .02), (.17, .46), (.15, .46), (.14, .05), (0, .05)], 40); poser(o, x, y, .20 if not t else .37, ry=t, rz=30 if t else 0, m=etain)
        o = tourner([(0, 0), (.22, 0), (.24, .04), (.24, .85), (.20, 1.0), (.09, 1.18), (.085, 1.45), (.10, 1.46), (.10, 1.52), (0, 1.52)], 48); poser(o, 1.55, .62, .20, m=matiere('verre-vert', '#17271a', .06, .8, transmission=.25))
        o = tourner([(0, 0), (.42, 0), (.44, .03), (.40, .06), (.14, .09), (.07, .14), (.06, .30), (.10, .34), (.06, .38), (.06, .52), (.17, .60), (.18, .64), (.10, .64), (0, .60)], 56); poser(o, .02, .62, .20, m=matiere('laiton', '#8c6a34', .32, .2, 1.0)); lisse(o, 35)
        cire = matiere('cire', '#e6dac0', .45, .2, sousp=.25); fixe(poser(cylindre(.085, 1.0, .02, 40), .02, .62, 1.30, m=cire)); r_ = random.Random(9)
        for i in range(7): a = r_.random() * 6.28; l = r_.uniform(.12, .62); tubes([([V((.02 + .088 * math.cos(a), .62 + .088 * math.sin(a), 1.80)), V((.02 + .098 * math.cos(a), .62 + .098 * math.sin(a), 1.80 - l * .6)), V((.02 + .10 * math.cos(a), .62 + .10 * math.sin(a), 1.80 - l))], [.016, .02, .034], 10)], cire)
        tubes([([V((.02, .62, 1.78)), V((.02, .62, 1.86)), V((.035, .62, 1.92))], [.011, .011, .008], 6)], matiere('meche', '#0a0806', 1))
    sol_ = plan(60, 40, 0, 0, -2.2)
    if etat in ('nuit', 'chaise'): attrape_ombre(sol_)
    if etat == 'chaise': c = modele('WoodenChair_01', '1k', 4.7, -1.95, -1.60, 0, -90, 24, u * .8); teinter(c, '#8d7a6c')
    if lum:
        ciel('#000000', 0); lampe(.03, .60, 2.02, 420, '#ffab4e', .10); bpy.data.objects.remove(sol_)
    else: lune(force=5, depuis=(8, -8, 9), ciel_f=.75)
    garder('table' + ('' if etat == 'nuit' else '-' + etat), lumiere=lum, flamme=ici(.03, .62, 1.94) if etat != 'chaise' else None)
def piece(etat='nuit'):
    """une vieille pièce, la nuit : la lune entre par une fenêtre qu'on ne voit pas"""
    prise((-600, -1040, 600, 1040), .95, 110, distance=15, oeil=.65, oeilx=0, rebonds=8); Z = -4.90; Y = 4.17   # le milieu de l'image = (540, 960)
    pap = texture('floral_jacquard', '2k', 1.0, projection='BOX', teinte='#6f7f78', relief=.5, rug=.85); t = pap.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; l0 = b.inputs['Base Color'].links[0].from_socket; tc = N('ShaderNodeTexCoord'); n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = .32; n1.inputs['Detail'].default_value = 11; n1.inputs['Roughness'].default_value = .62; t.links.new(tc.outputs['Object'], n1.inputs[0]); cr = N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .34; cr.color_ramp.elements[0].color = (.10, .075, .05, 1); cr.color_ramp.elements[1].position = .60; cr.color_ramp.elements[1].color = (1, 1, 1, 1); t.links.new(n1.outputs[0], cr.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(l0, mx.inputs[6]); t.links.new(cr.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    # des rayures passées, une large et un filet, comme sur les vieux papiers peints
    l1 = b.inputs['Base Color'].links[0].from_socket; sx = N('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Object'], sx.inputs[0]); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 1.9; t.links.new(sx.outputs[0], mu.inputs[0]); fr = N('ShaderNodeMath'); fr.operation = 'FRACT'; t.links.new(mu.outputs[0], fr.inputs[0]); ra = N('ShaderNodeValToRGB'); ra.color_ramp.interpolation = 'CONSTANT'; e = ra.color_ramp.elements; e[0].position = 0; e[0].color = (1, 1, 1, 1); e[1].position = .5; e[1].color = (.44, .47, .46, 1)
    for q, v in ((.06, .5), (.10, 1), (.40, .5), (.44, 1)): el = e.new(q); el.color = (v, v, v, 1)
    mi = N('ShaderNodeMix'); mi.data_type = 'RGBA'; mi.blend_type = 'MULTIPLY'; mi.inputs[0].default_value = .85; t.links.new(l1, mi.inputs[6]); t.links.new(ra.outputs[0], mi.inputs[7]); t.links.new(mi.outputs[2], b.inputs['Base Color'])
    w = fixe(bloc(60, .1, 40, 0, Y + .05, 10, pap, 0)); lam = BOX('dark_wood', .35, teinte='#4e5661'); n = 24
    for i in range(-n, n): fixe(bloc(.60, .05, 2.7, i * .62 + .2, Y - .03, Z + 1.35, lam, .02))
    for z, h, e in ((Z + 2.78, .16, .20), (Z + .22, .44, .14), (Z + 2.62, .06, .12)): fixe(bloc(60, e, h, 0, Y - e / 2, z, lam, .02))
    par = texture('old_wooden_floor_02', '2k', 1.0, teinte='#9a8878', relief=1.3); X, W = np.meshgrid(np.linspace(-20, 20, 4), np.linspace(-14, Y, 4)); grille(X, W, np.full_like(X, Z), par, 0, .16)
    for x, z, l, h, a in ((3.1, 4.3, 1.5, 1.9, 5),): 
        for k, (u, v, q, d) in enumerate(((0, h / 2, l + .2, .16), (0, -h / 2, l + .2, .16), (l / 2, 0, .16, h), (-l / 2, 0, .16, h))): R_ = Matrix.Rotation(R(a), 4, 'Y'); p_ = R_ @ Vector((u, 0, v)); fixe(bloc(q, .10, d, x + p_.x, Y - .06, z + p_.z, matiere('cadre', '#4b3a22', .4, .3, .6), .03, ry=a))
        fixe(bloc(l, .03, h, x, Y - .02, z, matiere('toile', '#1a1712', .5, .3, bosse=(6, .3)), 0, ry=a))
    noir = matiere('volet', '#000000', 1); S = Vector((9.5, -7.0, 8.6)).normalized(); C = Vector((-2.7, Y, 1.0)) + S * 24
    if etat == 'bougie':   # la bougie posée sur la table (à sa place habituelle) éclaire le vrai mur ; la table fait son ombre
        ciel('#000000', 0); lampe(.03, .60, .12, 2600, '#ffab4e', .10); o = bloc(8.1, 2.75, .15, 0, 0, -1.80, noir); o.visible_camera = False; garder('piece-bougie', lumiere=True); return
    with Bande() as B:   # la fenêtre, hors de l'image : quatre carreaux de lune sur le mur
        for u, v, l, h in ((0, 33.2, 160, 60), (0, -33.2, 160, 60), (-51.75, 0, 100, 160), (51.75, 0, 100, 160), (0, 0, .24, 8), (0, .75, 5, .22)): bloc(l, .05, h, u, 0, v, noir, 0)
    for o in B.L: o.visible_camera = o.visible_diffuse = o.visible_glossy = False   # elle ne fait que découper la lumière
    g = groupe(B.L, *C); g.rotation_euler = S.to_track_quat('Y', 'Z').to_euler(); lune(force=26, depuis=tuple(S), doux=.6, ciel_c='#5a70a0', ciel_f=.85); garder('piece', plein=True)

# ---- les bateaux
def bateau(etat='nuit'):
    prise((-190, -190, 200, 34), 3.2, 90, distance=40, oeil=.5); lum = etat == 'feux'; u = np.linspace(-1, 1, 90); v = np.linspace(0, 1, 26); U, W = np.meshgrid(u, v); f = np.where(U > 0, 1 - np.clip(U, 0, 1) ** 2.6, 1 - np.clip(-U, 0, 1) ** 5 * .75); haut = .16 + .16 * np.clip(U, 0, 1) ** 2.2 + .09 * np.clip(-U, 0, 1) ** 2
    acier = matiere('coque', '#1b2027', .42, .25, .35, bosse=(5, .12)); pont = BOX('wood_planks_grey', 2.0, teinte='#9b958a'); blanc = BOX('painted_plaster_wall', 1.2, teinte='#c8c8c2'); rouge = matiere('rouge', '#7c1f18', .6); fer = matiere('fer', '#22262c', .5, .2, .4); jaune = feu('#ffc56a', 16); vit = VITRE(); cre = lambda W_: np.clip(1 - (1 - W_) ** 3, 0, 1)
    for s in (-1, 1): X = 1.62 * U + .10 * W * np.clip(U, 0, 1); Z = -.42 + (haut + .42) * W; grille(X, s * .34 * f * (.35 + .65 * cre(W)), Z, acier, 60, 1.0)
    X, W2 = np.meshgrid(1.60 * u, np.linspace(-1, 1, 6)); ff = np.where(u > 0, 1 - np.clip(u, 0, 1) ** 2.6, 1 - np.clip(-u, 0, 1) ** 5 * .75); hh = .16 + .16 * np.clip(u, 0, 1) ** 2.2 + .09 * np.clip(-u, 0, 1) ** 2; grille(X, W2 * .33 * ff[None], np.repeat((hh - .03)[None], 6, 0), pont, 60, 1.0)
    fixe(bloc(1.55, .44, .20, -.12, 0, .25, blanc, .01)); fixe(bloc(1.62, .50, .02, -.12, 0, .36, fer, .004)); fixe(bloc(.62, .38, .20, .22, 0, .46, blanc, .01)); fixe(bloc(.70, .46, .02, .22, 0, .57, fer, .004)); fixe(bloc(.34, .40, .17, .34, 0, .66, blanc, .01)); fixe(bloc(.42, .48, .02, .34, 0, .755, fer, .004))
    for x in (-.28,): o = cylindre(.105, .78, 0, 48); poser(o, x, 0, .74, ry=-6, m=matiere('chem', '#1c1d20', .5)); o = cylindre(.108, .16, 0, 48); poser(o, x - .015, 0, .90, ry=-6, m=rouge); o = tore(.105, .012); poser(o, x - .04, 0, 1.13, ry=-6, m=fer)
    L = []; V = Vector
    for x, h in ((-1.12, 1.35), (1.02, 1.55)): L.append(([V((x, 0, .1)), V((x - .05, 0, h))], [.020, .010], 8)); L += [([V((x - .045, 0, h - .1)), V((x + d, sy * .3, .2))], [.0035, .0035], 4) for d in (-.45, .45, .2, -.2) for sy in (-1, 1)]
    L.append(([V((-1.165, 0, 1.28)), V((-.3, 0, 1.12)), V((.98, 0, 1.46))], [.003] * 3, 4)); L += [([V((.98, 0, 1.45)), V((1.66, 0, .33))], [.0035] * 2, 4), ([V((-1.16, 0, 1.25)), V((-1.6, 0, .27))], [.0035] * 2, 4)]
    for s in (-1, 1): L += [([V((x_, s * .335 * f_, h_ + d)) for x_, f_, h_ in zip(1.6 * u, ff, hh)], [.0035] * len(u), 4) for d in (.05, .10)]; L += [([V((1.6 * u[i], s * .335 * ff[i], hh[i])), V((1.6 * u[i], s * .335 * ff[i], hh[i] + .10))], [.004] * 2, 4) for i in range(2, 88, 4)]
    tubes(L, fer)
    for x in (-.62, -.30, -.0): o = boule(.085, 24); poser(o, x - .05, -.25, .43, e=(1.55, .55, .55), m=blanc)
    F = jaune if lum else vit
    for x in np.linspace(-1.15, 1.15, 15): o = cylindre(.022, .02, 0, 16); q = float(np.interp(x / 1.62, u, ff)); poser(o, x, -.335 * q * .93, .02 + .05 * max(0, x), rx=90, m=F if (round(x * 10) % 4 or not lum) else vit)
    for x in np.linspace(-.80, .55, 9): bloc(.085, .02, .085, x, -.222, .27, F if (round(x * 10) % 3 or not lum) else vit, .003)
    for x in (-.0, .14, .28, .42): bloc(.075, .02, .08, x, -.192, .47, F, .003)
    bloc(.28, .02, .07, .34, -.202, .69, F, .003)
    if lum: o = boule(.028, 16); poser(o, .985, -.02, 1.34, m=feu('#ffffff', 60)); o = boule(.022, 16); poser(o, .30, -.27, .60, m=feu('#ff3a2a', 50)); ciel('#000000', 0)
    else: lune(depuis=(7, -5, 8))
    cache(plan(60, 60, 0, 0, -.12)); garder('bateau' + ('' if etat == 'nuit' else '-' + etat), lumiere=lum, cheminee=ici(-.32, 0, 1.13))
def voilier():
    prise((-330, -560, 330, 40), 1.6, 90, distance=40, oeil=1.6); m = modele('dutch_ship_large_01', '1k', 0, 0, 0, 0, 0, 0, 1); bpy.context.view_layer.update(); P = [o.matrix_world @ Vector(c) for o in m.children_recursive if o.type == 'MESH' for c in o.bound_box]; mn = [min(q[i] for q in P) for i in range(3)]; mxx = [max(q[i] for q in P) for i in range(3)]; print('voilier', [round(v, 2) for v in mn + mxx], flush=True)
    l = max(mxx[0] - mn[0], mxx[1] - mn[1]); e = 5.9 / l; long_y = (mxx[1] - mn[1]) > (mxx[0] - mn[0]); m.scale = (e, e, e); m.rotation_euler = (0, 0, R(90 + 46 if long_y else 46)); bpy.context.view_layer.update(); P = [o.matrix_world @ Vector(c) for o in m.children_recursive if o.type == 'MESH' for c in o.bound_box]; m.location = (-(min(q.x for q in P) + max(q.x for q in P)) / 2, 0, -min(q.z for q in P) - .55); teinter(m, '#b9b4ab'); cache(plan(60, 60, 0, 0, -.12)); lune(depuis=(7, -5, 8)); garder('voilier')

def copies(p, n, place):
    """un modèle répété (les copies partagent sa matière) : place(i) → (x, y, z, rz, e)"""
    K = [o for o in p.children_recursive if o.type == 'MESH']; bpy.context.view_layer.update(); M = p.matrix_world.inverted(); B = [(o.data, M @ o.matrix_world) for o in K]
    for i in range(n):
        x, y, z, rz, e = place(i); W = Matrix.Translation((x, y, z)) @ Matrix.Rotation(R(rz), 4, 'Z') @ Matrix.Scale(e, 4)
        for d, m in B: o = bpy.data.objects.new('copie', d); bpy.context.scene.collection.objects.link(o); o.matrix_world = W @ m
    for o in K: o.hide_render = True
def lisiere():
    """l'orée d'un bois de sapins, au loin : elle se pose derrière un sol"""
    prise((-900, -560, 900, 20), .95, 60, distance=14, oeil=1.7, oeilx=0); m = modele('fir_tree_01', '1k', 0, 0, 0, 0, 0, 0, 1); bpy.context.view_layer.update(); P = [o.matrix_world @ Vector(c) for o in m.children_recursive if o.type == 'MESH' for c in o.bound_box]; h = max(q.z for q in P) - min(q.z for q in P); r = random.Random(8); print('sapin', round(h, 2), len(m.children_recursive), flush=True)
    copies(m, 58, lambda i: (-30 + 60 * ((i * .618) % 1) + r.gauss(0, .5), 18 + (i % 4) * 5 + r.random() * 3, -.35, r.random() * 360, (5.6 + r.random() * 4.6) / h)); lune(depuis=(8, -4, 7)); _brume_loin('#7f93b8', .011); garder('lisiere')
if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q.split(':')[0]](*q.split(':')[1:])
        except Exception as e: import traceback; print('RATE', q, repr(e)[:200], traceback.format_exc()[-500:], flush=True)
