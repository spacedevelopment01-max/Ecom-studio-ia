# Les pièces du style « personnages blancs » : chaque lieu est construit en vraie 3D, photographié une fois, avec sa profondeur.
# python lieux.py <lieu> <dossier> [echelle %] [échantillons]   ·   repère de Clap : x à droite, y en haut, z vers la caméra (mètres)
import bpy, sys, math, json, os, numpy as np, mathutils
L, H = 1440, 2560
def B(p): return (p[0], -p[2], p[1])
def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('FILS', '3')); w = bpy.data.worlds.new('m'); s.world = w; w.use_nodes = True; return s
M = {}
def mat(nom, c, rug=0.6, met=0.0, lum=0.0, lumc=None, bosse=0.0, grain=40.0, verni=0.0):
    if nom in M: return M[nom]
    m = bpy.data.materials.new(nom); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = met; b.inputs['Coat Weight'].default_value = verni
    if lum: b.inputs['Emission Color'].default_value = (*(lumc or c), 1); b.inputs['Emission Strength'].default_value = lum
    if bosse:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = grain; t.inputs['Detail'].default_value = 6; k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bosse; k.inputs['Distance'].default_value = 0.01; m.node_tree.links.new(t.outputs['Fac'], k.inputs['Height']); m.node_tree.links.new(k.outputs['Normal'], b.inputs['Normal'])
    M[nom] = m; return m
def fini(o, m, biseau=0.0, seg=4, lisse=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if biseau: d = o.modifiers.new('b', 'BEVEL'); d.width = biseau; d.segments = seg; d.limit_method = 'ANGLE'; d.harden_normals = False
    if lisse:
        for p in o.data.polygons: p.use_smooth = True
        o.modifiers.new('w', 'WEIGHTED_NORMAL').keep_sharp = True
    return o
def boite(c, t, m, biseau=0.01, tourne=(0, 0, 0)):
    """c : centre, t : taille (largeur x, hauteur y, profondeur z), tourne : degrés autour de x, y, z (repère de Clap)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(c)); o = bpy.context.object; o.scale = (t[0], t[2], t[1]); o.rotation_euler = (math.radians(tourne[0]), -math.radians(tourne[2]), math.radians(tourne[1])); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fini(o, m, min(biseau, min(t) * 0.49))
def coussin(c, t, m, tourne=(0, 0, 0), gonfle=0.28):
    o = boite(c, t, m, 0, tourne); o.modifiers.clear(); s = o.modifiers.new('s', 'SUBSURF'); s.subdivision_type = 'SIMPLE'; s.levels = s.render_levels = 4; b = o.modifiers.new('c', 'CAST'); b.factor = gonfle; b.use_radius_as_size = False; b.size = max(t) * 0.5; d = o.modifiers.new('b', 'BEVEL'); d.width = min(t) * 0.30; d.segments = 6; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(40)
    for p in o.data.polygons: p.use_smooth = True
    return o
def cyl(c, r, h, m, r2=None, biseau=0.006, tourne=(0, 0, 0), cotes=64):
    bpy.ops.mesh.primitive_cone_add(vertices=cotes, radius1=r, radius2=r if r2 is None else r2, depth=h, location=B(c)); o = bpy.context.object; o.rotation_euler = (math.radians(tourne[0]), -math.radians(tourne[2]), math.radians(tourne[1])); return fini(o, m, min(biseau, r * 0.45, h * 0.45))
def boule(c, r, m, ecrase=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=B(c)); o = bpy.context.object; o.scale = (ecrase[0], ecrase[2], ecrase[1]); return fini(o, m)
def tuyau(pts, r, m):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.resolution_u = 16; s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for q, p in zip(s.bezier_points, pts): q.co = B(p); q.handle_left_type = q.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m); return o
def lampe(c, vise, t, puis, coul=(0.80, 0.90, 1.0), t2=None, angle=None):
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size = t; d.size_y = t2 or t; d.energy = puis; d.color = coul; o = bpy.data.objects.new('l', d); bpy.context.scene.collection.objects.link(o); o.location = B(c); o.rotation_euler = (mathutils.Vector(B(vise)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    if angle: d.spread = math.radians(angle)
    return o
def point(c, puis, r=0.05, coul=(0.85, 0.92, 1.0)):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = puis; d.shadow_soft_size = r; d.color = coul; o = bpy.data.objects.new('p', d); bpy.context.scene.collection.objects.link(o); o.location = B(c); return o
def monde(c, f): n = bpy.context.scene.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*c, 1); n.inputs[1].default_value = f
# les matières de la maison : bleu nuit, ardoise, laque, pierre (jamais de bois, de feutrine, de laine ni de velours)
def mur(): return mat('mur', (0.085, 0.098, 0.120), 0.85, bosse=0.10, grain=18)
def mur2(): return mat('mur2', (0.060, 0.070, 0.088), 0.8, bosse=0.10, grain=18)
def sol(): return mat('sol', (0.040, 0.046, 0.058), 0.38, bosse=0.05, grain=9)
def laque(): return mat('laque', (0.030, 0.035, 0.045), 0.28, verni=0.4)
def laque2(): return mat('laque2', (0.070, 0.080, 0.100), 0.35, verni=0.3)
def cuir(): return mat('cuir', (0.050, 0.058, 0.074), 0.48, bosse=0.16, grain=160)
def drap(): return mat('drap', (0.17, 0.19, 0.225), 0.8, bosse=0.35, grain=7)
def drap2(): return mat('drap2', (0.080, 0.092, 0.115), 0.8, bosse=0.35, grain=7)
def metal(): return mat('metal', (0.22, 0.24, 0.28), 0.32, 1.0)
def noir(): return mat('noir', (0.012, 0.014, 0.018), 0.4)
def clair(): return mat('clair', (0.34, 0.37, 0.42), 0.6)
def abat(f=3.0): return mat('abat', (0.75, 0.80, 0.88), 0.9, lum=f, lumc=(0.80, 0.88, 1.0))
def lampe_chevet(x, y, z, f=3.0, h=0.30, p=5): cyl((x, y + 0.01, z), 0.05, 0.02, laque()); cyl((x, y + h * 0.33, z), 0.011, h * 0.62, metal()); cyl((x, y + h * 0.80, z), 0.088, h * 0.44, abat(f), 0.060, biseau=0.002); point((x, y + h * 1.12, z + 0.02), p, 0.05); point((x, y + h * 0.42, z + 0.06), p * 0.5, 0.05)
def cadre(x, y, z, l, h, m=None): boite((x, y, z), (l, h, 0.03), laque(), 0.006); boite((x, y, z + 0.012), (l - 0.06, h - 0.06, 0.02), m or mur2(), 0.002)
def piece(l=4.4, p=3.2, h=3.4, zf=-1.6):
    boite((0, -0.05, zf + p / 2 + 1.5), (l + 2, 0.1, p + 5), sol(), 0); boite((0, h / 2, zf - 0.05), (l + 2, h, 0.1), mur(), 0); boite((-l / 2 - 0.05, h / 2, zf + p / 2 + 1), (0.1, h, p + 4), mur2(), 0); boite((l / 2 + 0.05, h / 2, zf + p / 2 + 1), (0.1, h, p + 4), mur2(), 0); boite((0, h + 0.05, zf + p / 2 + 1), (l + 2, 0.1, p + 4), mur2(), 0); boite((0, 0.05, zf + 0.012), (l, 0.10, 0.024), laque(), 0.005)
def fenetre(x, y, z, l, h, ciel=0.35):
    boite((x, y, z + 0.005), (l, h, 0.02), mat('ciel', (0.10, 0.15, 0.24), 1, lum=ciel, lumc=(0.34, 0.50, 0.82)), 0); c = laque2(); e = 0.045
    for a in ((x, y + h / 2, l + e, e), (x, y - h / 2, l + e, e), (x - l / 2, y, e, h + e), (x + l / 2, y, e, h + e), (x, y, e * 0.7, h), (x, y + h * 0.1, l, e * 0.6)): boite((a[0], a[1], z + 0.03), (a[2], a[3], 0.05), c, 0.006)
# ——— les lieux ———
def salon():
    piece(); zc = -0.55
    for s in (-1, 1): boite((s * 0.98, 0.33, zc + 0.02), (0.20, 0.60, 0.92), cuir(), 0.085)
    boite((0, 0.50, zc - 0.36), (1.94, 0.82, 0.22), cuir(), 0.09, (-7, 0, 0)); boite((0, 0.15, zc + 0.03), (1.80, 0.22, 0.86), cuir(), 0.05)
    for s in (-1, 1): boite((s * 0.44, 0.335, zc + 0.09), (0.86, 0.18, 0.76), cuir(), 0.07); boite((s * 0.44, 0.63, zc - 0.20), (0.84, 0.46, 0.18), cuir(), 0.085, (-11, 0, 0))
    for s in (-1, 1):
        for d in (-1, 1): cyl((s * 0.9, 0.02, zc + 0.03 + d * 0.36), 0.022, 0.07, metal())
    boite((-1.42, 0.25, zc - 0.42), (0.44, 0.50, 0.42), laque(), 0.012); boite((-1.42, 0.33, zc - 0.20), (0.38, 0.14, 0.02), laque2(), 0.006); lampe_chevet(-1.42, 0.50, zc - 0.42, 3.4, 0.36, 7)
    cadre(0.05, 1.98, -1.575, 0.92, 0.66); cadre(1.02, 1.86, -1.575, 0.42, 0.42); tuyau([(1.62, 0.0, -1.2), (1.60, 0.5, -1.2), (1.52, 0.95, -1.15), (1.38, 1.25, -1.1)], 0.010, laque2()); cyl((1.62, 0.17, -1.2), 0.15, 0.34, laque(), 0.18)
    for i in range(7): a = i * 0.9; coussin((1.60 + math.cos(a) * 0.20, 0.62 + i * 0.11, -1.2 + math.sin(a) * 0.13), (0.30, 0.03, 0.16), mat('feuille', (0.045, 0.060, 0.062), 0.45), (20 * math.sin(a), math.degrees(-a), 35))
    boite((0, 0.012, 0.35), (2.5, 0.016, 1.6), mat('tapis', (0.058, 0.066, 0.084), 0.95, bosse=0.5, grain=220), 0.006)
    lampe((-2.0, 2.9, 2.4), (0, 0.6, -0.6), 1.3, 62); lampe((1.9, 2.2, 1.6), (0.2, 0.9, -1.4), 0.8, 16, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return {'camera': {'p': [0, 1.16, 3.62], 'vers': [0, 0.98, -0.5], 'focale': 1.40}, 'lumiere': {'cle': [-0.62, 0.66, 0.62]}, 'places': {'canape-gauche': {'assise': [-0.45, 0.43, -0.42], 'lacet': 0.0}, 'canape-droite': {'assise': [0.45, 0.43, -0.42], 'lacet': 0.0}, 'canape-milieu': {'assise': [0, 0.43, -0.42], 'lacet': 0}, 'derriere-droite': {'debout': [0.92, 0, -1.22], 'lacet': -0.5}, 'derriere-gauche': {'debout': [-0.75, 0, -1.22], 'lacet': 0.5}, 'devant-gauche': {'debout': [-0.55, 0, 0.55], 'lacet': 0.5}, 'devant-droite': {'debout': [0.55, 0, 0.55], 'lacet': -0.5}, 'sol-gauche': {'sol': [-0.42, 0, 0.42], 'lacet': 0.2}, 'sol-droite': {'sol': [0.42, 0, 0.42], 'lacet': -0.2}}}
def A(x, y, z, lacet=0.0): return {'assise': [x, y, z], 'lacet': lacet}
def D(x, z, lacet=0.0): return {'debout': [x, 0, z], 'lacet': lacet}
def S_(x, z, lacet=0.0): return {'sol': [x, 0, z], 'lacet': lacet}
def C_(x, y, z, lacet=0.0): return {'couche': [x, y, z], 'lacet': lacet}   # lacet : où va la tête (0 = vers le fond)
def lieu(p, vers, focale, cle, places): return {'camera': {'p': p, 'vers': vers, 'focale': focale}, 'lumiere': {'cle': cle}, 'places': places}
def rideau(x0, x1, y0, y1, z, m=None, n=9, prof=0.045):
    """un rideau à plis ronds, du sol au plafond"""
    v = []; f = []; k = n * 10
    for i in range(k + 1):
        a = i / k; x = x0 + (x1 - x0) * a; d = math.sin(a * n * math.tau) * prof + math.sin(a * 5.3) * prof * 0.5; v += [B((x, y0, z + d * 1.15)), B((x, y1, z + d * 0.85))]
        if i: q = i * 2; f.append((q - 2, q, q + 1, q - 1))
    me = bpy.data.meshes.new('r'); me.from_pydata(v, [], f); o = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(o); return fini(o, m or mat('rideau', (0.075, 0.088, 0.115), 0.75, bosse=0.12, grain=90), lisse=False) if [setattr(p, 'use_smooth', True) for p in me.polygons] else o
def draperie(x0, x1, z0, z1, y, m, amp=0.018, bord=0.0, graine=3.0, res=90, creux=None, creuset=None):
    """un drap posé : une nappe froissée, qui retombe au bord"""
    v = []; f = []; nx = res; nz = int(res * abs(z1 - z0) / abs(x1 - x0)) + 2; bruit = mathutils.noise.noise
    for j in range(nz + 1):
        for i in range(nx + 1):
            a = i / nx; b = j / nz; x = x0 + (x1 - x0) * a; z = z0 + (z1 - z0) * b; h = amp * (1.3 * bruit((x * 2.3 + graine, z * 1.7, 0.3)) + 0.9 * abs(bruit((x * 4.1 + z * 2.2, z * 1.3 - x, graine))) + 0.35 * bruit((x * 9, z * 8, graine)))
            e = min(a, 1 - a) * abs(x1 - x0); ret = bord * max(0, 1 - e / 0.10) ** 1.6 if bord else 0; e2 = (1 - b) * abs(z1 - z0); ret = max(ret, bord * max(0, 1 - e2 / 0.10) ** 1.6 if bord else 0)
            if creuset: h += creuset(x, z)
            v.append(B((x, y + h - ret, z)))
    for j in range(nz):
        for i in range(nx): q = j * (nx + 1) + i; f.append((q, q + 1, q + nx + 2, q + nx + 1))
    me = bpy.data.meshes.new('d'); me.from_pydata(v, [], f); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); return o
def lit(x=0.0, z0=-1.35, z1=0.75, l=1.72, h=0.44):
    boite((x, h * 0.36, (z0 + z1) / 2), (l + 0.06, h * 0.56, z1 - z0 + 0.04), laque(), 0.02); coussin((x, h * 0.80, (z0 + z1) / 2), (l, h * 0.46, z1 - z0), drap2(), gonfle=0.03); boite((x, 0.66, z0 - 0.09), (l + 0.26, 1.02, 0.13), cuir(), 0.05)
    for s in (-1, 1): coussin((x + s * l * 0.245, h + 0.10, z0 + 0.28), (0.66, 0.17, 0.42), drap(), (24, 0, 0), 0.42)
def chaise(x, z, lacet, m=None):
    m = m or laque(); c, s_ = math.cos(lacet), math.sin(lacet); P = lambda a, y, b: (x + a * c + b * s_, y, z - a * s_ + b * c); g = math.degrees(lacet)
    boite(P(0, 0.43, 0), (0.42, 0.045, 0.42), m, 0.02, (0, g, 0)); boite(P(0, 0.72, -0.20), (0.40, 0.34, 0.035), m, 0.016, (0, g, 0))
    for a in (-1, 1):
        for b in (-1, 1): cyl(P(a * 0.17, 0.205, b * 0.17), 0.014, 0.41, m)
        cyl(P(a * 0.16, 0.60, -0.20), 0.011, 0.36, m)
def store(x, y, z, l, h, n=16, lum=0.9):
    """une fenêtre derrière ses lames"""
    boite((x, y, z), (l, h, 0.02), mat('dehors', (0.3, 0.4, 0.55), 1, lum=lum, lumc=(0.45, 0.60, 0.90)), 0); m = mat('lame', (0.20, 0.225, 0.27), 0.5)
    for i in range(n): boite((x, y - h / 2 + (i + 0.5) * h / n, z + 0.05), (l + 0.02, h / n * 0.94, 0.006), m, 0.002, (58, 0, 0))
    for a in ((x, y + h / 2 + 0.03, l + 0.12, 0.06), (x, y - h / 2 - 0.03, l + 0.12, 0.06), (x - l / 2 - 0.03, y, 0.06, h), (x + l / 2 + 0.03, y, 0.06, h)): boite((a[0], a[1], z + 0.03), (a[2], a[3], 0.07), laque2(), 0.006)
def suspension(x, y, z, p=18, h=3.2): cyl((x, (y + 0.10 + h) / 2, z), 0.005, h - y - 0.10, noir()); cyl((x, y + 0.06, z), 0.17, 0.12, laque2(), 0.05, 0.004); cyl((x, y - 0.004, z), 0.15, 0.012, abat(6), None, 0.002); point((x, y - 0.06, z), p, 0.08)
def tasse(x, y, z, m=None): cyl((x, y + 0.045, z), 0.036, 0.09, m or noir())
def chambre():
    piece(4.6, 3.4, 3.0, -1.62); lit()
    draperie(-0.90, 0.90, -0.42, 0.80, 0.475, drap(), 0.030, 0.30, creuset=lambda x, z: 0.05 * math.exp(-((z + 0.30) / 0.10) ** 2))
    for s in (-1, 1): boite((s * 1.26, 0.24, -1.30), (0.44, 0.46, 0.38), laque(), 0.012); boite((s * 1.26, 0.30, -1.10), (0.38, 0.13, 0.02), laque2(), 0.006)
    lampe_chevet(1.26, 0.47, -1.32, 3.2, 0.36, 6); boite((-1.24, 0.485, -1.26), (0.17, 0.03, 0.12), laque2(), 0.006); boite((-1.22, 0.512, -1.27), (0.15, 0.024, 0.11), clair(), 0.006)
    rideau(1.55, 2.25, 0.02, 2.95, -1.45); cadre(0, 1.86, -1.60, 1.15, 0.58)
    lampe((-2.2, 2.7, 2.2), (0, 0.4, -0.4), 1.3, 58); lampe((1.9, 2.3, 1.2), (0.2, 0.7, -1.3), 0.8, 12, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 1.72, 3.15], [0, 0.70, -0.75], 1.30, [-0.62, 0.66, 0.60], {'bord-gauche': A(-0.45, 0.46, 0.66, 0), 'bord-droite': A(0.45, 0.46, 0.66, 0), 'assis-gauche': A(-0.42, 0.50, -0.92, 0), 'assis-droite': A(0.42, 0.50, -0.92, 0), 'debout-gauche': D(-0.37, 0.88, 0.7), 'debout-droite': D(0.37, 0.88, -0.7)})
def sommeil():
    # le lit vu de près, depuis le pied : les visages sur les oreillers, la couette remontée jusqu'à la poitrine
    boite((0, 1.9, -1.45), (7, 3.8, 0.1), mur(), 0); boite((0, 0.20, 0), (1.96, 0.36, 2.22), laque(), 0.03); coussin((0, 0.42, 0), (1.90, 0.16, 2.12), drap2(), gonfle=0.02); draperie(-0.99, 0.99, -0.98, 1.10, 0.495, drap2(), 0.016, 0.25, 7.0); boite((0, 0.62, -1.24), (2.20, 1.20, 0.14), cuir(), 0.05)
    for s in (-1, 1): coussin((s * 0.40, 0.60, -0.84), (0.74, 0.20, 0.50), drap(), (16, 0, 0), 0.42)
    bosse = lambda x, z: sum(0.26 * math.exp(-((x - c) / 0.25) ** 4) * (0.60 + 0.40 * math.exp(-((z + 0.05) / 0.45) ** 2)) for c in (-0.38, 0.38)) + 0.030 * math.exp(-((z + 0.25) / 0.05) ** 2)
    draperie(-1.08, 1.08, -0.30, 1.60, 0.580, drap(), 0.034, 0.34, 1.2, 130, creuset=bosse)
    for s in (-1, 1): boite((s * 1.36, 0.27, -1.02), (0.46, 0.52, 0.40), laque(), 0.012)
    lampe_chevet(1.34, 0.53, -1.02, 2.6, 0.36, 7)
    lampe((-2.3, 2.9, 0.9), (0, 0.6, -0.6), 1.2, 58); lampe((1.8, 2.4, 1.8), (0.2, 0.6, -0.4), 0.9, 9, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 2.30, 1.55], [0, 0.80, -0.66], 1.38, [-0.60, 0.74, 0.30], {k: {**C_(x, 0.545, 0.0), 'couette': 1} for k, x in (('gauche', -0.38), ('droite', 0.38), ('milieu', 0))})
def dessus():
    boite((0, -0.05, 0), (7, 0.1, 9), sol(), 0); boite((0, 0.012, 0.2), (3.2, 0.016, 3.6), mat('tapis', (0.058, 0.066, 0.084), 0.95, bosse=0.5, grain=220), 0.006)
    boite((0, 0.20, 0), (1.90, 0.36, 2.22), laque(), 0.03); coussin((0, 0.42, 0), (1.82, 0.16, 2.12), drap2(), gonfle=0.02); draperie(-0.95, 0.95, -0.98, 1.10, 0.495, drap2(), 0.020, 0.25, 7.0)
    boite((0, 0.50, -1.20), (2.10, 0.95, 0.14), cuir(), 0.05)
    for s in (-1, 1): coussin((s * 0.45, 0.56, -0.80), (0.68, 0.16, 0.44), drap(), gonfle=0.42); boite((s * 1.28, 0.24, -0.98), (0.44, 0.46, 0.38), laque(), 0.012)
    draperie(-1.0, 1.0, 0.90, 1.34, 0.565, drap(), 0.050, 0.34, 1.2, creuset=lambda x, z: 0.07 * math.exp(-((z - 0.97) / 0.09) ** 2) * (1 + 0.6 * math.sin(x * 5)))
    lampe_chevet(1.28, 0.47, -0.98, 2.6, 0.30, 5); boite((-1.28, 0.485, -0.96), (0.17, 0.03, 0.12), laque2(), 0.006)
    lampe((-2.4, 3.6, -1.4), (0, 0.4, 0), 1.4, 66); lampe((2.0, 3.4, 1.8), (0, 0.4, 0), 1.0, 12, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return {**lieu([0, 4.30, -0.30], [0, 0, -0.3001], 1.34, [-0.50, 0.80, -0.34], {'lit-gauche': C_(-0.42, 0.53, 0.05), 'lit-droite': C_(0.42, 0.53, 0.05), 'lit-milieu': C_(0, 0.53, 0.05)}), 'haut': [0, 0, -1]}
def cuisine():
    piece(4.6, 3.2, 2.9, -1.6); m = laque(); boite((0, 0.44, -1.22), (4.2, 0.80, 0.62), m, 0.008); boite((0, 0.87, -1.20), (4.3, 0.045, 0.68), mat('marbre', (0.075, 0.082, 0.10), 0.22, verni=0.5), 0.01); boite((0, 0.04, -1.24), (4.1, 0.08, 0.54), noir(), 0)
    for i in range(6): x = -1.75 + i * 0.70; boite((x, 0.45, -0.905), (0.67, 0.74, 0.02), laque2() if i % 3 == 1 else m, 0.006); tuyau([(x - 0.18, 0.77, -0.885), (x, 0.77, -0.868), (x + 0.18, 0.77, -0.885)], 0.006, metal())
    store(-0.62, 1.66, -1.58, 1.30, 0.98); boite((1.20, 2.05, -1.42), (1.50, 0.72, 0.34), m, 0.008)
    for x in (0.825, 1.20, 1.575): boite((x, 2.05, -1.245), (0.355, 0.68, 0.02), laque2(), 0.006)
    cyl((-1.55, 0.93, -1.24), 0.075, 0.09, metal()); cyl((-1.55, 1.02, -1.24), 0.055, 0.10, noir(), 0.065); tuyau([(-0.62, 0.89, -1.40), (-0.62, 1.20, -1.40), (-0.62, 1.26, -1.30), (-0.62, 1.18, -1.20)], 0.012, metal())
    for i, r in enumerate((0.045, 0.038, 0.05)): cyl((0.62 + i * 0.13, 0.96, -1.34), r, 0.14 + 0.04 * (i % 2), (laque2(), clair(), noir())[i])
    boite((1.35, 1.03, -1.28), (0.34, 0.28, 0.26), noir(), 0.03); tasse(0.30, 0.892, -1.05)
    suspension(0.95, 1.98, -0.55, 20, 2.9)
    lampe((-2.2, 2.6, 2.3), (0, 0.9, -0.6), 1.3, 62); lampe((1.9, 2.3, 1.5), (0.2, 1.0, -1.3), 0.8, 12, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 1.28, 3.55], [0, 1.02, -0.5], 1.42, [-0.62, 0.66, 0.62], {'gauche': D(-0.44, -0.28, 0.35), 'droite': D(0.44, -0.22, -0.35), 'face-gauche': D(-0.46, -0.20, 1.25), 'face-droite': D(0.46, -0.20, -1.25), 'plan-gauche': D(-0.82, -0.62, 2.75), 'plan-droite': D(0.82, -0.62, -2.75), 'devant-gauche': D(-0.55, 0.60, 0.4), 'devant-droite': D(0.55, 0.60, -0.4)})
def table():
    piece(4.8, 3.2, 3.0, -1.9); m = laque(); boite((0, 0.735, -0.35), (1.22, 0.045, 0.86), mat('marbre', (0.075, 0.082, 0.10), 0.22, verni=0.5), 0.014)
    for s in (-1, 1): boite((s * 0.47, 0.36, -0.35), (0.07, 0.70, 0.60), m, 0.012); chaise(s * 0.83, -0.35, -s * math.pi / 2, m)
    boite((0, 1.0, -1.82), (3.2, 0.03, 0.26), m, 0.004); boite((0, 1.45, -1.82), (3.2, 0.03, 0.26), m, 0.004); import random; random.seed(4)
    for y in (1.015, 1.465):
        x = -1.5
        while x < 1.45: l = random.uniform(0.028, 0.06); h = random.uniform(0.17, 0.27); (random.random() < 0.72) and boite((x + l / 2, y + h / 2, -1.82), (l * 0.94, h, 0.16), (laque2(), noir(), mur2(), clair())[random.choice((0, 0, 1, 1, 2, 3))], 0.004); x += l
    suspension(0, 2.16, -0.35, 24, 3.0)
    lampe((-2.2, 2.5, 2.3), (0, 0.8, -0.4), 1.2, 52); lampe((1.9, 2.3, 1.5), (0.2, 1.0, -1.3), 0.8, 10, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return {**lieu([0, 1.38, 3.60], [0, 0.94, -0.5], 1.34, [-0.55, 0.72, 0.55], {'gauche': A(-0.79, 0.44, -0.35, math.pi / 2), 'droite': A(0.79, 0.44, -0.35, -math.pi / 2), 'derriere-gauche': D(-0.60, -1.25, 0.3), 'derriere-droite': D(0.60, -1.25, -0.3)}), 'table': 0.758}
def entree():
    piece(3.4, 3.0, 2.9, -1.3); m = laque(); boite((0, 1.06, -1.27), (1.02, 2.14, 0.05), laque2(), 0.008); boite((0, 1.03, -1.235), (0.88, 2.04, 0.035), m, 0.008)
    for y, h in ((1.52, 0.86), (0.56, 0.80)): boite((0, y, -1.214), (0.66, h, 0.014), laque2(), 0.006); boite((0, y, -1.208), (0.58, h - 0.08, 0.014), m, 0.006)
    boule((0.35, 1.0, -1.17), 0.032, metal()); cyl((0.35, 1.12, -1.21), 0.018, 0.02, metal(), tourne=(90, 0, 0)); boite((0, 0.012, -0.72), (0.90, 0.018, 0.52), mat('tapis', (0.058, 0.066, 0.084), 0.95, bosse=0.5, grain=220), 0.006)
    boite((0.98, 1.52, -1.285), (0.42, 0.07, 0.025), m, 0.008)
    for i in range(3): x = 0.84 + i * 0.14; tuyau([(x, 1.50, -1.27), (x, 1.47, -1.235), (x, 1.495, -1.215)], 0.006, metal()); (i != 1) and (boite((x, 1.40, -1.225), (0.022, 0.09, 0.006), metal(), 0.002), cyl((x, 1.45, -1.225), 0.016, 0.006, metal(), tourne=(90, 0, 0)))
    boite((-1.10, 0.40, -1.08), (0.56, 0.78, 0.36), m, 0.012); boite((-1.10, 0.60, -0.89), (0.50, 0.26, 0.02), laque2(), 0.006); lampe_chevet(-1.16, 0.79, -1.10, 3.0, 0.36, 7); cadre(-1.05, 1.86, -1.28, 0.46, 0.60)
    lampe((-2.0, 2.5, 2.3), (0, 0.9, -0.6), 1.2, 58); lampe((1.5, 2.3, 1.5), (0.2, 1.0, -1.2), 0.7, 11, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 1.24, 3.4], [0, 1.04, -0.5], 1.46, [-0.62, 0.66, 0.62], {'gauche': D(-0.34, -0.30, 0.5), 'droite': D(0.34, -0.30, -0.5), 'porte': D(0, -0.78, 0), 'porte-dos': D(0, -0.70, math.pi), 'devant-gauche': D(-0.50, 0.50, 0.9), 'devant-droite': D(0.50, 0.50, -0.9), 'sol-porte': S_(0, -0.92, 0)})
def bain():
    piece(3.6, 3.0, 2.9, -1.4); c = mat('carreau', (0.060, 0.070, 0.090), 0.22, verni=0.5)
    for j in range(9):
        for i in range(15): boite((-1.68 + i * 0.24, 0.12 + j * 0.24, -1.385), (0.232, 0.232, 0.02), c, 0.005)
    m = laque(); boite((0, 0.27, -0.55), (1.86, 0.52, 0.80), m, 0.12); boite((0, 0.545, -0.55), (1.92, 0.05, 0.86), laque2(), 0.022); boite((0, 0.562, -0.55), (1.66, 0.03, 0.60), noir(), 0.10); tuyau([(0.80, 0.56, -0.98), (0.80, 0.86, -0.98), (0.78, 0.92, -0.88), (0.76, 0.84, -0.80)], 0.015, metal())
    boite((1.18, 1.58, -1.36), (0.56, 0.78, 0.03), mat('glace', (0.10, 0.12, 0.16), 0.12, 0.6), 0.02); tuyau([(-1.35, 1.62, -1.33), (-1.30, 1.64, -1.28), (-0.72, 1.64, -1.28), (-0.67, 1.62, -1.33)], 0.010, metal())
    b = draperie(-0.0, 0.46, 0, 0.62, 0, drap(), 0.010); b.rotation_euler = (math.radians(90), 0, 0); b.location = B((-1.24, 1.64, -1.255)); cyl((1.18, 2.16, -1.32), 0.06, 0.05, metal()); cyl((1.18, 2.10, -1.28), 0.055, 0.12, abat(4.5)); point((1.18, 2.02, -1.16), 12, 0.07)
    lampe((-2.0, 2.5, 2.3), (0, 0.7, -0.5), 1.2, 58); lampe((1.5, 2.3, 1.5), (0.2, 1.0, -1.2), 0.7, 11, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 1.16, 3.15], [0, 0.88, -0.5], 1.42, [-0.62, 0.66, 0.62], {'bord-gauche': A(-0.40, 0.57, -0.20, 0.25), 'bord-droite': A(0.40, 0.57, -0.20, -0.25), 'bord-milieu': A(0, 0.57, -0.20, 0.0), 'debout-gauche': D(-0.48, 0.38, 0.6), 'debout-droite': D(0.48, 0.38, -0.6), 'sol': S_(0, 0.02, 0.0)})
def bureau():
    piece(4.2, 3.2, 3.0, -1.6); m = laque(); fenetre(0.0, 1.78, -1.57, 1.70, 1.25, 0.10); import random; random.seed(9)
    for i in range(46): x = random.uniform(-0.8, 0.8); y = random.uniform(1.22, 1.72 + 0.35 * abs(math.sin(x * 4))); boite((x, y, -1.555), (0.012, 0.016, 0.004), mat('vit%d' % (i % 3), (1, 0.9, 0.7), 1, lum=(1.2, 2.0, 0.7)[i % 3], lumc=((1, 0.86, 0.62), (0.8, 0.9, 1.0), (1, 0.8, 0.5))[i % 3]), 0)
    boite((0, 0.735, -0.30), (1.62, 0.045, 0.72), mat('marbre', (0.075, 0.082, 0.10), 0.22, verni=0.5), 0.012)
    for s in (-1, 1): boite((s * 0.74, 0.36, -0.30), (0.05, 0.70, 0.62), m, 0.01)
    boite((0, 0.44, 0.02), (1.44, 0.56, 0.02), laque2(), 0.006); lampe_chevet(-0.62, 0.758, -0.42, 3.4, 0.38, 8)
    for i in range(4): boite((0.56 + 0.01 * (i % 2), 0.772 + i * 0.026, -0.34), (0.21, 0.024, 0.28), (laque2(), clair(), noir(), laque2())[i], 0.004, (0, 6 * (i - 1), 0))
    boite((1.45, 0.95, -1.30), (0.62, 1.86, 0.36), m, 0.01)
    for y in (0.5, 0.95, 1.4): boite((1.45, y, -1.10), (0.54, 0.38, 0.02), laque2(), 0.006)
    lampe((-2.2, 2.6, 2.3), (0, 0.9, -0.6), 1.3, 52); lampe((1.9, 2.3, 1.5), (0.2, 1.0, -1.3), 0.8, 11, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return {**lieu([0, 1.30, 3.1], [0, 1.00, -0.5], 1.42, [-0.62, 0.66, 0.60], {'bureau': A(0, 0.47, -0.86, 0), 'devant-gauche': D(-0.50, 0.25, 0.9), 'devant-droite': D(0.50, 0.25, -0.9), 'fenetre-dos': D(0.50, -1.20, math.pi)}), 'table': 0.758}
def deux():
    # un couloir, deux portes ouvertes, deux pièces éclairées
    m = mur2(); z = -0.4; boite((0, -0.05, -1), (7, 0.1, 9), sol(), 0); H_ = 2.9
    boite((0, H_ / 2, z), (0.36, H_, 0.14), m, 0.004)
    for s in (-1, 1):
        boite((s * 1.95, H_ / 2, z), (1.70, H_, 0.14), m, 0.004); boite((s * 0.64, 2.52, z), (0.94, 0.78, 0.14), m, 0.004)
        for x in (s * 0.20, s * 1.08): boite((x, 1.06, z + 0.01), (0.05, 2.14, 0.18), laque(), 0.006)
        boite((s * 0.64, 2.12, z + 0.01), (0.93, 0.05, 0.18), laque(), 0.006); boite((s * 1.075, 1.03, z - 0.52), (0.04, 2.04, 0.84), laque(), 0.006, (0, 0, 0)); boule((s * 1.03, 1.0, z - 0.86), 0.028, metal())
        boite((s * 1.35, H_ / 2, -3.2), (2.7, H_, 0.1), mur(), 0); boite((s * 0.02, H_ / 2, -1.9), (0.04, H_, 2.7), mur(), 0); boite((s * 2.7, H_ / 2, -1.9), (0.1, H_, 2.7), mur(), 0)
        point((s * 1.10, 2.45, -1.5), 46, 0.30); lampe((s * 0.9, 2.75, -1.7), (s * 0.7, 0, -1.8), 0.9, 34)
    boite((0, H_ + 0.05, -1.8), (6, 0.1, 3.0), mur2(), 0)
    # à gauche : un canapé ; à droite : un lit
    boite((-0.95, 0.24, -2.45), (1.30, 0.38, 0.72), cuir(), 0.07); boite((-0.95, 0.62, -2.78), (1.30, 0.56, 0.18), cuir(), 0.07); boite((1.05, 0.22, -2.35), (1.30, 0.34, 1.10), laque(), 0.03); coussin((1.05, 0.44, -2.35), (1.28, 0.16, 1.08), drap2(), gonfle=0.03); coussin((1.42, 0.58, -2.62), (0.42, 0.13, 0.50), drap(), gonfle=0.4)
    lampe((-2.0, 2.6, 3.0), (0, 1.0, -0.4), 1.0, 9); monde((0.10, 0.13, 0.19), 0.07)
    return lieu([0, 1.22, 4.2], [0, 1.12, -0.5], 1.52, [-0.25, 0.90, 0.35], {'gauche': A(-0.72, 0.43, -2.24, 0.15), 'droite': A(0.74, 0.50, -2.02, -1.35), 'couloir-gauche': D(-0.52, 0.75, 1.2), 'couloir-droite': D(0.52, 0.75, -1.2), 'couloir': D(0, 0.55, math.pi)})
def rue():
    boite((0, -0.05, 0), (14, 0.1, 16), mat('pave', (0.040, 0.046, 0.058), 0.26, bosse=0.35, grain=14), 0); import random; random.seed(3); m = mur2()
    for i, (x, l, h) in enumerate(((-3.1, 2.2, 5.2), (-0.95, 2.0, 4.3), (1.15, 2.1, 5.6), (3.2, 2.0, 4.8))):
        boite((x, h / 2, -4.6), (l, h, 1.4), (mur2(), mur())[i % 2], 0.01)
        for a in range(3):
            for b in range(5):
                if 0.9 + b * 0.95 < h - 0.4: q = random.random() < 0.30; boite((x - l * 0.30 + a * l * 0.30, 1.0 + b * 0.95, -3.89), (0.34, 0.56, 0.03), mat('allume', (1, 0.85, 0.6), 1, lum=0.34, lumc=(1.0, 0.80, 0.50)) if q else noir(), 0.004)
    boite((0, 0.05, -2.75), (14, 0.10, 2.2), mat('trottoir', (0.060, 0.068, 0.085), 0.5, bosse=0.2, grain=10), 0.02)
    x = -1.28; cyl((x, 0.10, -0.95), 0.10, 0.20, noir(), 0.07); cyl((x, 1.45, -0.95), 0.035, 2.7, noir()); tuyau([(x, 2.78, -0.95), (x + 0.02, 2.98, -0.95), (x + 0.20, 3.08, -0.93), (x + 0.36, 3.00, -0.90)], 0.022, noir()); cyl((x + 0.37, 2.92, -0.90), 0.14, 0.14, noir(), 0.05); cyl((x + 0.37, 2.845, -0.90), 0.115, 0.014, abat(14)); point((x + 0.37, 2.76, -0.88), 85, 0.10, (0.95, 0.95, 1.0))
    b = noir(); z = -0.55
    for i in range(4): boite((0.15, 0.44, z + 0.16 - i * 0.105), (1.66, 0.028, 0.09), laque2(), 0.008)
    for i in range(3): boite((0.15, 0.58 + i * 0.115, z - 0.24 - i * 0.022), (1.66, 0.09, 0.026), laque2(), 0.008, (-10, 0, 0))
    for s in (-1, 1): boite((0.15 + s * 0.68, 0.22, z), (0.05, 0.42, 0.40), b, 0.012); boite((0.15 + s * 0.68, 0.62, z - 0.27), (0.045, 0.46, 0.04), b, 0.01, (-10, 0, 0))
    lampe((-2.4, 3.0, 2.8), (0, 0.7, -0.5), 1.3, 44); lampe((2.4, 2.4, 1.6), (0.2, 1.0, -1.6), 0.9, 16, (0.50, 0.66, 1.0)); monde((0.07, 0.10, 0.17), 0.16)
    return lieu([0, 1.18, 3.7], [0, 1.06, -0.5], 1.40, [-0.55, 0.72, 0.55], {'banc-gauche': A(-0.28, 0.455, -0.56, 0.1), 'banc-droite': A(0.56, 0.455, -0.56, -0.1), 'banc-milieu': A(0.15, 0.455, -0.56, 0), 'devant-gauche': D(-0.50, 0.45, 1.2), 'devant-droite': D(0.50, 0.45, -1.2), 'loin': D(0.55, -2.2, 2.6), 'marche': D(-0.05, 0.25, 0.35)})
def cafe():
    piece(4.6, 3.2, 3.0, -1.7); m = laque(); fenetre(0, 1.50, -1.67, 2.6, 1.90, 0.085); cyl((0, 0.72, -0.30), 0.34, 0.03, mat('marbre', (0.075, 0.082, 0.10), 0.22, verni=0.5), biseau=0.008); cyl((0, 0.36, -0.30), 0.025, 0.70, metal()); cyl((0, 0.015, -0.30), 0.22, 0.03, m); tasse(-0.13, 0.735, -0.22); tasse(0.13, 0.735, -0.36, clair())
    for s in (-1, 1): chaise(s * 0.68, -0.34, -s * 1.25, m)
    suspension(0, 1.98, -0.30, 22, 3.0); suspension(-1.5, 2.15, -1.1, 6, 3.0); suspension(1.5, 2.15, -1.1, 6, 3.0); import random; random.seed(5)
    for i in range(26): boule((random.uniform(-1.25, 1.25), random.uniform(0.70, 1.7), -1.64), random.uniform(0.018, 0.05), mat('bulle%d' % (i % 4), (1, 1, 1), 1, lum=(0.16, 0.26, 0.12, 0.34)[i % 4], lumc=((0.5, 0.7, 1), (1, 0.8, 0.5), (0.7, 0.85, 1), (1, 0.9, 0.7))[i % 4]), (1, 1, 0.1))
    lampe((-2.2, 2.5, 2.3), (0, 0.8, -0.4), 1.2, 52); lampe((1.9, 2.3, 1.5), (0.2, 1.0, -1.3), 0.8, 11, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return {**lieu([0, 1.26, 3.05], [0, 0.94, -0.4], 1.40, [-0.55, 0.72, 0.55], {'gauche': A(-0.66, 0.455, -0.34, 1.25), 'droite': A(0.66, 0.455, -0.34, -1.25), 'debout-gauche': D(-0.52, -1.00, 0.5), 'debout-droite': D(0.52, -1.00, -0.5)}), 'table': 0.735}
def voiture():
    boite((0, -0.3, -4), (20, 0.1, 30), noir(), 0); c = cuir(); m = laque()
    for s in (-1, 1):
        x = s * 0.40; boite((x, 0.30, -0.20), (0.52, 0.20, 0.52), c, 0.07); boite((x, 0.68, -0.50), (0.50, 0.66, 0.16), c, 0.07, (-12, 0, 0)); boite((x, 1.10, -0.60), (0.28, 0.20, 0.10), c, 0.045, (-8, 0, 0))
        for d in (-1, 1): cyl((x + d * 0.07, 0.99, -0.575), 0.008, 0.14, metal())
    boite((0, 0.36, -0.10), (0.20, 0.16, 0.56), m, 0.03); boite((0, 0.46, 0.44), (1.84, 0.30, 0.34), m, 0.09); boite((0, 0.05, 0.50), (2.1, 0.70, 0.24), m, 0.06); boite((0.0, 0.60, 0.38), (0.30, 0.10, 0.10), noir(), 0.02)
    for s in (-1, 1): boite((s * 0.98, 0.45, -0.1), (0.10, 0.70, 1.7), m, 0.04); tuyau([(s * 0.99, 0.72, 0.62), (s * 0.92, 1.10, 0.30), (s * 0.84, 1.40, -0.05)], 0.032, m); boite((s * 0.86, 1.10, -0.72), (0.07, 0.72, 0.10), m, 0.02, (0, 0, s * 9))
    boite((0, 1.43, -0.45), (1.72, 0.06, 1.0), m, 0.03); boite((0, 1.33, 0.02), (0.24, 0.07, 0.03), noir(), 0.02)
    an = [(-0.40 + 0.17 * math.cos(a), 0.66 + 0.155 * math.sin(a), 0.155 + 0.07 * math.sin(a)) for a in [i * math.tau / 18 for i in range(19)]]; tuyau(an, 0.013, noir()); boite((-0.40, 0.655, 0.17), (0.12, 0.07, 0.03), noir(), 0.02); import random; random.seed(8)
    for i in range(34): z = random.uniform(-9, -4); boule((random.uniform(-3.0, 3.0), random.uniform(0.55, 1.9), z), random.uniform(0.05, 0.13), mat('feu%d' % (i % 4), (1, 1, 1), 1, lum=(0.34, 0.55, 0.22, 0.45)[i % 4], lumc=((1, 0.55, 0.35), (1, 0.85, 0.6), (0.6, 0.8, 1), (1, 0.35, 0.28))[i % 4]), (1, 1, 0.1))
    lampe((-1.8, 2.2, 2.6), (0, 0.8, -0.3), 1.1, 46); lampe((1.8, 1.9, 1.9), (0.2, 0.9, -0.5), 0.7, 10, (0.50, 0.66, 1.0)); point((0, 0.72, 0.30), 1.4, 0.10, (0.6, 0.8, 1.0)); monde((0.05, 0.08, 0.15), 0.20)
    return lieu([0, 1.06, 2.35], [0, 0.90, -0.4], 1.36, [-0.55, 0.60, 0.72], {'gauche': A(-0.40, 0.40, -0.26, 0), 'droite': A(0.40, 0.40, -0.26, 0)})
def couloir():
    m = mur2(); boite((0, -0.05, -4), (2.4, 0.1, 14), mat('sol2', (0.045, 0.052, 0.066), 0.18, verni=0.4), 0); boite((0, 2.85, -4), (2.4, 0.1, 14), m, 0)
    for s in (-1, 1):
        boite((s * 1.15, 1.4, -4), (0.1, 2.9, 14), mur(), 0)
        for i in range(4): z = -0.8 - i * 2.1; boite((s * 1.095, 1.04, z), (0.04, 2.10, 0.92), laque(), 0.008); boite((s * 1.08, 1.02, z), (0.03, 2.02, 0.82), laque2(), 0.008); boule((s * 1.04, 1.0, z + 0.33), 0.028, metal())
    boite((0, 1.4, -9.6), (2.4, 2.9, 0.1), mur(), 0); boite((0, 1.10, -9.53), (0.96, 2.14, 0.03), mat('sortie', (0.8, 0.9, 1), 1, lum=1.5, lumc=(0.80, 0.90, 1.0)), 0); lampe((0, 1.2, -9.3), (0, 0.9, 0), 0.9, 42, t2=2.0)
    for i in range(3): z = -1.4 - i * 2.6; cyl((0, 2.79, z), 0.15, 0.04, abat(1.2)); point((0, 2.62, z), 3.5, 0.12)
    lampe((-0.8, 2.5, 3.0), (0, 1.0, -0.4), 1.0, 40); monde((0.10, 0.13, 0.19), 0.06)
    return lieu([0, 1.14, 3.7], [0, 1.06, -0.5], 1.52, [-0.45, 0.62, 0.72], {'milieu': D(0, -0.20, 0), 'dos': D(0, -0.60, math.pi), 'gauche': D(-0.44, -0.10, 0.4), 'droite': D(0.44, -0.10, -0.4), 'loin': D(0, -5.2, math.pi), 'loin-face': D(0, -5.2, 0), 'sol-gauche': S_(-0.72, -0.35, 1.0), 'sol-droite': S_(0.72, -0.35, -1.0)})
def vide():
    # le lieu des images fortes : un sol qui se perd, un socle de pierre, une seule lumière
    boite((0, -0.05, -3), (30, 0.1, 30), mat('pierre', (0.072, 0.082, 0.102), 0.55, bosse=0.30, grain=6), 0); boite((0, 4, -7.5), (30, 9, 0.1), mur(), 0); cyl((0, 0.09, -0.6), 1.25, 0.18, mat('socle', (0.11, 0.122, 0.148), 0.6, bosse=0.22, grain=12), 1.22, 0.02)
    lampe((-2.2, 4.2, 2.0), (0, 0.6, -0.6), 1.0, 120, angle=70); lampe((2.2, 2.6, 0.4), (0, 1.0, -0.9), 0.7, 18, (0.50, 0.66, 1.0)); lampe((0, 6.5, -3.5), (0, 1.6, -7.5), 3.0, 90, angle=110); monde((0.10, 0.13, 0.19), 0.12)
    return lieu([0, 1.16, 4.1], [0, 1.02, -0.5], 1.52, [-0.50, 0.78, 0.48], {'milieu': {'debout': [0, 0.18, -0.6], 'lacet': 0}, 'gauche': {'debout': [-0.42, 0.18, -0.6], 'lacet': 0.5}, 'droite': {'debout': [0.42, 0.18, -0.6], 'lacet': -0.5}, 'assis': {'sol': [0, 0.18, -0.55], 'lacet': 0}, 'loin-gauche': D(-1.10, -3.4, 0.8), 'loin-droite': D(1.10, -3.4, -0.8), 'devant-gauche': D(-0.47, 0.85, 0.6), 'devant-droite': D(0.47, 0.85, -0.6)})
def cabinet():
    piece(4.6, 3.2, 3.0, -1.7); m = laque()
    for s in (-1, 1):
        g = -s * 38; a = math.radians(g); x0, z0 = s * 0.72, -0.45; P = lambda u, y, w: (x0 + u * math.cos(a) + w * math.sin(a), y, z0 - u * math.sin(a) + w * math.cos(a))
        boite(P(0, 0.27, 0.02), (0.60, 0.30, 0.60), cuir(), 0.07, (0, g, 0)); boite(P(0, 0.66, -0.30), (0.66, 0.66, 0.17), cuir(), 0.08, (0, g, 0))
        for d in (-1, 1): boite(P(d * 0.35, 0.40, 0.0), (0.13, 0.42, 0.62), cuir(), 0.06, (0, g, 0)); cyl(P(d * 0.25, 0.06, 0.22), 0.016, 0.12, metal())
    cyl((0, 0.44, -0.75), 0.20, 0.025, mat('marbre', (0.075, 0.082, 0.10), 0.22, verni=0.5)); cyl((0, 0.22, -0.75), 0.016, 0.43, metal()); cyl((0, 0.012, -0.75), 0.14, 0.022, m); boite((0.02, 0.49, -0.75), (0.13, 0.07, 0.10), clair(), 0.012); rideau(-1.9, -1.1, 0.02, 2.95, -1.55); rideau(1.1, 1.9, 0.02, 2.95, -1.55); fenetre(0, 1.72, -1.67, 2.1, 1.6, 0.075)
    lampe_chevet(0.0, 0.452, -0.80, 0.0001, 0.02, 0.0); x = -1.55; cyl((x, 0.012, -1.1), 0.15, 0.025, m); cyl((x, 0.80, -1.1), 0.012, 1.58, metal()); cyl((x, 1.66, -1.1), 0.17, 0.26, abat(3.0), 0.12, 0.002); point((x, 1.86, -1.05), 8, 0.06); point((x, 1.44, -1.0), 6, 0.06)
    lampe((-2.2, 2.6, 2.3), (0, 0.7, -0.5), 1.3, 58); lampe((1.9, 2.3, 1.5), (0.2, 1.0, -1.3), 0.8, 12, (0.55, 0.70, 1.0)); monde((0.10, 0.13, 0.19), 0.10)
    return lieu([0, 1.20, 3.35], [0, 0.92, -0.5], 1.38, [-0.62, 0.66, 0.62], {'gauche': A(-0.70, 0.43, -0.42, 0.66), 'droite': A(0.70, 0.43, -0.42, -0.66)})
LIEUX = {f.__name__: f for f in (salon, chambre, sommeil, dessus, cuisine, table, entree, bain, bureau, deux, rue, cafe, voiture, couloir, vide, cabinet)}
def photo(nom, dossier, pc, ech):
    s = neuf(); M.clear(); f = LIEUX[nom](); c = f['camera']; c['focale'] = round(c['focale'] * 0.80, 4); cd = bpy.data.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = c['focale'] * 24; cd.clip_end = 200; o = bpy.data.objects.new('c', cd); s.collection.objects.link(o); s.camera = o; o.location = B(c['p']); o.rotation_euler = (mathutils.Vector(B(c['vers'])) - o.location).to_track_quat('-Z', 'Y').to_euler()
    if f.get('haut'): o.rotation_euler = (0, 0, 0)
    r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = L, H, pc; s.cycles.samples = ech; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 3; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; r.image_settings.file_format = 'PNG'; r.filepath = f'{dossier}/{nom}.png'; bpy.ops.render.render(write_still=True)
    # la profondeur : chaque matière remplacée par la distance à la caméra, un seul rayon par point
    d = bpy.data.materials.new('prof'); d.use_nodes = True; n = d.node_tree.nodes; n.clear(); g = n.new('ShaderNodeCameraData'); e = n.new('ShaderNodeEmission'); z = n.new('ShaderNodeOutputMaterial'); d.node_tree.links.new(g.outputs['View Z Depth'], e.inputs['Strength']); d.node_tree.links.new(e.outputs[0], z.inputs[0]); e.inputs[0].default_value = (1, 1, 1, 1)
    for q in s.objects:
        if q.type == 'LIGHT': q.hide_render = True
    bpy.context.view_layer.material_override = d; monde((0, 0, 0), 0); s.cycles.samples = 1; s.cycles.use_denoising = False; s.cycles.max_bounces = 0; s.cycles.pixel_filter_type = 'BOX'; s.cycles.filter_width = 0.01; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '32'; r.filepath = f'{dossier}/{nom}-prof.exr'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1, :, 0]; np.save(f'{dossier}/{nom}.npy', np.where(a < 0.01, 60, a).astype(np.float32)); os.remove(r.filepath); json.dump(f, open(f'{dossier}/{nom}.json', 'w')); print(nom, a.min(), a.max())
def fiches(dossier, noms):
    # les places seules, sans refaire la photo : python lieux.py --places <dossier> [lieu…]
    for nom in noms or [n for n in LIEUX if os.path.exists(f'{dossier}/{n}.json')]: neuf(); M.clear(); f = LIEUX[nom](); f['camera']['focale'] = round(f['camera']['focale'] * 0.80, 4); json.dump(f, open(f'{dossier}/{nom}.json', 'w')); print(nom)
if __name__ == '__main__' and sys.argv[1] == '--places': fiches(sys.argv[2], sys.argv[3:])
elif __name__ == '__main__': photo(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 100, int(sys.argv[4]) if len(sys.argv) > 4 else 64)
