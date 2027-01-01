"""le plan de travail au soleil (style « astuce ») : les objets de la cuisine en vraie matière (verre, acier, émail, coquille, fruit), éclairés par la même fenêtre
et vus d'un peu haut, comme dans une vraie vidéo de recette : python astuces.py <nom> …  →  sorties/ast-<nom>.png (vraies couleurs, transparent),
-r.png (la partie qui prend une couleur au choix) et -o.png (l'ombre que l'objet fait sur la table).
1 unité = 100 points du dessin à l'échelle 1 ; l'objet est posé en (0, 0, 0). `bas` : où est ce pied par rapport au (0, 0) du dessin (le milieu de l'objet)."""
import sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
from vivants import tube, lisser, rond
import bmesh
O = SP / 'sorties'; PENTE = 20.0; CP, SI = math.cos(math.radians(PENTE)), math.sin(math.radians(PENTE)); SOLEIL = Vector((0.50, 0.36, -0.79)).normalized(); FICHE = {}


# ---------------------------------------------------------------- la lumière et la caméra, les mêmes pour tout ce qui est posé sur la table
def soleil(w=3.4, large=2.2, c='#fff1da'):
    q = bpy.data.lights.new('s', 'SUN'); q.energy = w; q.angle = R(large); q.color = lin(c); o = bpy.data.objects.new('s', q); bpy.context.scene.collection.objects.link(o); o.rotation_euler = SOLEIL.to_track_quat('-Z', 'Y').to_euler(); return o
def vue_haute(cx, cy, l):
    """la caméra regarde de haut (20°), sans fuite : (cx, cy) = le milieu de l'image, en unités de l'écran autour du pied de l'objet"""
    p = Vector((cx, 0, cy / CP)); d = Vector((0, -CP, SI)) * 60; return camera(*(p + d), vers=tuple(p), ortho=l)
def prise(l, haut, sous, bas, res=2.0, ech=110, droite=None, table='#c99a68', debout=True, net=True):
    """l : la largeur ; haut / sous : ce que l'objet prend au-dessus et au-dessous de son pied (en unités de l'écran) ; bas : le pied, au-dessous du (0, 0) du dessin"""
    g, d = (l / 2, l / 2) if droite is None else (l, droite); W, H = g + d, haut + sous; k = 100 * res
    s = neuf(round(W * k), round(H * k), ech); s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 10; s.cycles.glossy_bounces = 5; s.cycles.transparent_max_bounces = 12; s.cycles.film_transparent_glass = True; s.cycles.film_transparent_roughness = 0.25
    ambiance('studio_small_09', 0.50, 40); vue_haute((d - g) / 2, (haut - sous) / 2, W); soleil(); aire(-11, -9, 11, 520, 4.2, '#ffffff', (0, 0, 1.5), taille_y=6.4); aire(9, -12, 6, 150, 8, '#fff4e6', (0, 0, 1.5))
    if debout: q = plan(60, 60, 0, 0, 0, m=matiere('table', table, 0.7)); q.visible_camera = False; q.visible_transmission = False; q.name = 'TABLE'   # à travers un verre, on verra la vraie table de la vidéo, jamais celle-ci
    FICHE.clear(); FICHE.update({'o': [round(g * k, 1), round((haut + 0) * k - bas * k, 1)], 'k': k}); random.seed(5); return s


# ---------------------------------------------------------------- les matières
def T(c='#d9d9d9', rug=0.35, vernis=0.4, metal=0.0, sousp=0.0, bosse=None): return matiere('r1', c, rug, vernis, metal, sousp, bosse=bosse)   # la partie qui prendra une couleur
def M(c, rug=0.5, vernis=0.0, **k): return matiere('m', c, rug, vernis, **k)
def ACIER(rug=0.2, c='#dfe3e6'): return matiere('m', c, rug, 0.1, 1.0)
def VERRE(c='#f3fbf8', rug=0.0, ior=1.45):
    m = matiere('m', c, rug, 0.0, transmission=1.0); m.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = ior; return m
def noeud(m): return m.node_tree, m.node_tree.nodes['Principled BSDF']
def tacheter(m, fond, tache, ech=9.0, seuil=(0.60, 0.68), detail=3, coord='Object', force=1.0):
    """des taches d'une autre couleur, comme la nature en fait"""
    t, b = noeud(m); N, L = t.nodes.new, t.links.new; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech; n.inputs['Detail'].default_value = detail; L(co.outputs[coord], n.inputs[0]); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = seuil; L(n.outputs[0], r.inputs[0])
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin(fond), 1); x.inputs[7].default_value = (*lin(tache), 1); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = force; L(r.outputs[0], mu.inputs[0]); L(mu.outputs[0], x.inputs[0]); L(x.outputs[2], b.inputs['Base Color']); return m
def degrader(m, points, axe='rayon', mini=0.0, maxi=1.0):
    """une couleur qui change avec la distance au milieu (ou la hauteur) : la chair d'un avocat, la peau d'un citron"""
    t, b = noeud(m); N, L = t.nodes.new, t.links.new; co = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(co.outputs['Object'], s.inputs[0])
    if axe == 'rayon': c = N('ShaderNodeCombineXYZ'); L(s.outputs[0], c.inputs[0]); L(s.outputs[2], c.inputs[2]); v = N('ShaderNodeVectorMath'); v.operation = 'LENGTH'; L(c.outputs[0], v.inputs[0]); q = v.outputs['Value']
    else: q = s.outputs[{'x': 0, 'y': 1, 'z': 2}[axe]]
    p = N('ShaderNodeMapRange'); p.inputs[1].default_value = mini; p.inputs[2].default_value = maxi; L(q, p.inputs[0]); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = points[0][0], (*lin(points[0][1]), 1); e[1].position, e[1].color = points[-1][0], (*lin(points[-1][1]), 1)
    for a, c in points[1:-1]: x = e.new(a); x.color = (*lin(c), 1)
    L(p.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); return m


# ---------------------------------------------------------------- couper, ranger, rendre
def moitie(ob, avant=True, y=0.0):
    """ne garde que la moitié de devant (ou de derrière) : ce qui est dedans se dessine entre les deux"""
    d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(d)); me.transform(ob.matrix_world); b = bmesh.new(); b.from_mesh(me); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0), clear_outer=avant, clear_inner=not avant); b.to_mesh(me); b.free()
    n = bpy.data.objects.new(ob.name + '-m', me); bpy.context.scene.collection.objects.link(n); [setattr(p, 'use_smooth', True) for p in me.polygons]; return n
def cacher(*L):
    for o in L: o.hide_render = True
def rendre_piece(nom, montrer=None, rep=True):
    """`montrer` : seulement ces objets-là (les autres n'existent plus, sauf la table et les lampes)"""
    s = bpy.context.scene; bpy.context.view_layer.update(); objets = [o for o in s.objects if o.type in ('MESH', 'CURVE', 'FONT') and o.name[:5] != 'TABLE']; avant = {o: o.hide_render for o in objets}
    if montrer is not None:
        for o in objets: o.hide_render = o not in montrer
    s.render.image_settings.color_depth = '8'; rendre(O / f'ast-{nom}.png'); vus = [o for o in objets if not o.hide_render]
    if rep and any(sl.material and sl.material.name[:2] == 'r1' for o in vus for sl in o.material_slots):
        E = {}
        for i, c in enumerate(((0, 0, 0), (1, 1, 1))): m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); q = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], q.inputs[0]); E[i] = m
        garde = []
        for o in vus:
            for sl in o.material_slots: garde.append((sl, sl.link, sl.material)); i = 1 if sl.material and sl.material.name[:2] == 'r1' else 0; sl.link = 'OBJECT'; sl.material = E[i]
        L = [o for o in s.objects if o.type == 'LIGHT']; f = s.world.node_tree.nodes['Background'].inputs[1]; v0 = f.default_value, s.view_settings.view_transform, s.view_settings.exposure, s.cycles.samples
        for o in L: o.hide_render = True
        f.default_value = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.exposure = 0; s.cycles.samples = 24; s.cycles.use_denoising = False; rendre(O / f'ast-{nom}-r.png')
        for o in L: o.hide_render = False
        f.default_value, s.view_settings.view_transform, s.view_settings.exposure, s.cycles.samples = v0; s.cycles.use_denoising = True
        for sl, a, m in garde: sl.material = m if a == 'OBJECT' else None; sl.link = a
    for o, h in avant.items(): o.hide_render = h
    (O / f'ast-{nom}.json').write_text(json.dumps(FICHE))
def rendre_ombre(nom, montrer=None, res=0.24):
    """l'ombre au soleil, seule : l'objet n'est plus là, mais la table le sait encore"""
    s = bpy.context.scene; t = bpy.data.objects['TABLE']; t.visible_camera = True; t.visible_transmission = True; t.is_shadow_catcher = True; objets = [o for o in s.objects if o.type in ('MESH', 'CURVE', 'FONT') and o is not t]; G = {o: (o.hide_render, o.visible_camera) for o in objets}
    for o in objets: o.visible_camera = False; o.hide_render = o.hide_render if montrer is None else o not in montrer
    # l'ombre part vers la droite : l'image s'élargit de ce côté
    W, H, c = s.render.resolution_x, s.render.resolution_y, s.camera.data; e0 = c.ortho_scale; u = e0 / W; large = round(W * 1.0 + 2 * (H * 0.75)); c.ortho_scale = u * large; s.render.resolution_x = round(large * res); s.render.resolution_y = round(H * 1.25 * res); n = s.cycles.samples, s.cycles.max_bounces, s.cycles.transmission_bounces, s.cycles.adaptive_threshold; s.cycles.samples = 48; s.cycles.max_bounces = 5; s.cycles.transmission_bounces = 5; s.cycles.adaptive_threshold = 0.12; f = s.cycles.film_transparent_glass; s.cycles.film_transparent_glass = False
    rendre(O / f'ast-{nom}-o.png'); (O / f'ast-{nom}-o.json').write_text(json.dumps({'o': [round((FICHE['o'][0] + (large - W) / 2) * res, 1), round((FICHE['o'][1] + H * 0.125) * res, 1)], 'k': FICHE['k'] * res}))
    c.ortho_scale = e0; s.render.resolution_x, s.render.resolution_y = W, H; s.cycles.samples, s.cycles.max_bounces, s.cycles.transmission_bounces, s.cycles.adaptive_threshold = n; s.cycles.film_transparent_glass = f; t.visible_camera = False; t.visible_transmission = False; t.is_shadow_catcher = False
    for o, (h, v) in G.items(): o.hide_render = h; o.visible_camera = v
def recipient(nom, corps, autres_dos=(), autres_face=(), ombre=None):
    """un récipient : son dos, puis sa face (ce qu'il contient se dessine entre les deux)"""
    dos = [moitie(o, False) for o in corps]; face = [moitie(o, True) for o in corps]
    for o in corps: o.hide_render = True
    if ombre is not False: V = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name != 'TABLE' and o not in corps]; rendre_ombre(nom, [*dos, *face, *autres_dos, *autres_face] if ombre is None else ombre)
    rendre_piece(nom + '-dos', [*dos, *autres_dos]); rendre_piece(nom + '-face', [*face, *autres_face])


# ---------------------------------------------------------------- les objets
def bocal():
    prise(5.4, 6.0, 1.7, 1.92, 1.9); v = VERRE()
    P = [(0, 0.10), (1.60, 0.10), (1.60, 0.10), (1.86, 0.03), (2.06, 0.20), (2.10, 0.45), (2.10, 3.30), (2.07, 3.55), (1.90, 3.86), (1.76, 4.02), (1.74, 4.10), (1.74, 4.16), (1.80, 4.20), (1.80, 4.26), (1.74, 4.30), (1.74, 4.40), (1.80, 4.44), (1.80, 4.50), (1.74, 4.54), (1.74, 4.68), (1.72, 4.76), (1.64, 4.78), (1.58, 4.72), (1.58, 4.05), (1.72, 3.82), (1.90, 3.52), (1.94, 3.28), (1.94, 0.50), (1.88, 0.36), (1.70, 0.30), (0, 0.30)]
    c = rond(P, 200, 5); c.data.materials.append(v); recipient('bocal', [c])
def couvercle():
    prise(4.6, 1.6, 1.4, 0.0, 2.0, debout=False); m = T(rug=0.26, vernis=0.6); q = rond([(0, 0.36), (1.30, 0.36), (1.36, 0.33), (1.42, 0.36), (1.78, 0.36), (1.78, 0.36), (1.90, 0.34), (1.95, 0.26), (1.95, 0.26), (1.95, -0.30), (1.95, -0.30), (1.92, -0.36), (1.84, -0.36), (1.80, -0.20), (0, -0.10)], 220, 5); q.data.materials.append(m)
    for i in range(84): a = 2 * math.pi * i / 84; b = cylindre(0.035, 0.42, 0.012, 12); poser(b, 1.95 * math.cos(a), 1.95 * math.sin(a), 0.02, m=m)
    rendre_piece('couvercle')
def _oeuf(k=1.0, n=(200, 140), haut=1.66, large=1.36):
    P = []
    for j in range(n[1] + 1): t = math.pi * j / n[1]; z = -math.cos(t); P.append((max(0.0, large * k * math.sin(t) * (1 - 0.13 * z - 0.02 * z * z)), haut * k * z))
    o = tourner(P, n[0]); lisse(o, 180); return o
def COQUILLE(): m = tacheter(matiere('m', '#d99a62', 0.42, 0.06, sousp=0.12, bosse=(26, 0.10)), '#dba06c', '#a8683c', 7.5, (0.62, 0.74), 5, force=0.75); return m
def BLANC(): m = matiere('m', '#fbf6ea', 0.20, 0.55, sousp=0.35, bosse=(2.2, 0.10)); noeud(m)[1].inputs['Subsurface Radius'].default_value = (0.5, 0.35, 0.25); return m
def oeuf(): prise(3.6, 3.6, 0.8, 1.55, 2.4); o = _oeuf(); poser(o, 0, 0, 1.63, 0, 4, 0, m=COQUILLE()); rendre_ombre('oeuf'); rendre_piece('oeuf')
def oeuf_nu(): prise(3.6, 3.6, 0.8, 1.55, 2.4); o = _oeuf(0.985); poser(o, 0, 0, 1.62, 0, 4, 0, m=BLANC()); rendre_piece('oeuf-nu')
def _morceaux(seed, bande, ecart, garder, soulever, n=90):
    """une coquille d'œuf cassée en vrais morceaux : chacun a son bord, son épaisseur, et se soulève un peu"""
    random.seed(seed); o = _oeuf(1.0, (620, 420)); me = o.data; G = []
    for _ in range(n):
        while True:
            a, z = random.uniform(0, 2 * math.pi), random.uniform(-1, 1)
            if bande[0] <= z <= bande[1]: break
        t = math.acos(-z); r = 1.36 * math.sin(t) * (1 - 0.13 * z - 0.02 * z * z); G.append(Vector((r * math.cos(a), r * math.sin(a), 1.66 * z)))
    from mathutils.kdtree import KDTree
    kd = KDTree(n); [kd.insert(g, i) for i, g in enumerate(G)]; kd.balance(); b = bmesh.new(); b.from_mesh(me); b.faces.ensure_lookup_table(); C = {}; mort = []
    from mathutils.noise import noise
    for f in b.faces:
        c = f.calc_center_median(); c2 = c + Vector((noise(c * 5), noise(c * 5 + Vector((9, 0, 0))), noise(c * 5 + Vector((0, 9, 0))))) * 0.10; (p, i, d), (p2, i2, d2) = kd.find_n(c2, 2); dans = bande[0] * 1.66 - 0.1 < c.z < bande[1] * 1.66 + 0.1
        if not garder(G[i]) or (dans and d2 - d < ecart): mort.append(f)
        else: C.setdefault(i, []).append(f)
    haut = {i: soulever(G[i]) for i in C}; V = {}
    for i, F in C.items():
        for f in F:
            for v in f.verts: V.setdefault(v, i)
    dep = {i: (G[i].normalized() * h[0], h[1]) for i, h in haut.items()}
    from mathutils import Matrix
    for v, i in V.items():
        d, a = dep[i]; ax = Vector((-G[i].y, G[i].x, 0)); ax = ax.normalized() if ax.length > 1e-6 else Vector((1, 0, 0)); v.co = G[i] + Matrix.Rotation(R(a), 3, ax) @ (v.co - G[i]) + d
    bmesh.ops.delete(b, geom=mort, context='FACES'); b.to_mesh(me); b.free(); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.045; s.offset = -1; return o
def oeuf_fele():
    prise(3.6, 3.6, 0.8, 1.55, 2.4); a = _oeuf(0.965); poser(a, 0, 0, 1.63, 0, 4, 0, m=BLANC()); h = lambda g: ((0.05 * random.random() if abs(g.z) < 0.7 else 0.0), (random.uniform(-5, 5) if abs(g.z) < 0.7 else 0)); o = _morceaux(8, (-0.55, 0.50), 0.018, lambda g: True, h, 70); poser(o, 0, 0, 1.63, 0, 4, 0, m=COQUILLE()); rendre_piece('oeuf-fele')
def oeuf_colle():
    prise(3.6, 3.6, 0.8, 1.55, 2.4); a = _oeuf(0.965); m = BLANC(); poser(a, 0, 0, 1.63, 0, 4, 0, m=m); bpy.context.view_layer.update(); iles = {(0.55, 0.62), (-0.62, 0.50)}
    garder = lambda g: g.z < 0.05 + 0.30 * math.sin(3 * math.atan2(g.y, g.x) + 0.6) or min(math.hypot(g.x - x, g.z - z) + (3 if g.y > 0 else 0) for x, z in iles) < 0.20
    o = _morceaux(21, (-0.45, 0.80), 0.016, garder, lambda g: ((0.05 * random.random(), random.uniform(-7, 7)) if g.z > -0.35 else (0, 0)), 130); poser(o, 0, 0, 1.63, 0, 4, 0, m=COQUILLE())
    for x, z, r in ((0.10, 0.92, 0.17), (-0.16, 0.52, 0.13), (0.72, 0.36, 0.12), (0.34, 1.18, 0.10), (-0.52, 0.98, 0.10)):   # le blanc arraché par endroits
        q = boule(r, 40); y = -1.36 * 0.965 * math.sqrt(max(0.02, 1 - (z / 1.6) ** 2 - (x / 1.3) ** 2)); poser(q, x, y - 0.02, z + 1.63, e=(1.3, 0.55, 0.9)); k = a.modifiers.new('t', 'BOOLEAN'); k.operation = 'DIFFERENCE'; k.object = q; q.hide_render = True
    rendre_piece('oeuf-colle')
def eclats():
    for i, (se, l) in enumerate(((3, 0.0), (11, 0.4), (29, -0.3))):
        prise(1.6, 0.8, 0.8, 0.0, 3.0, 90, debout=False); random.seed(se); g0 = []; o = _morceaux(se, (-0.5, 0.6), 0.02, lambda g: True, lambda g: (0, 0), 46); me = o.data; b = bmesh.new(); b.from_mesh(me)   # un seul morceau, pris au milieu de la face
        b.faces.ensure_lookup_table(); f0 = min(b.faces, key=lambda f: (f.calc_center_median() - Vector((l, -1.3, 0.1))).length); vu, pile = {f0}, [f0]
        while pile:
            f = pile.pop()
            for e in f.edges:
                for q in e.link_faces:
                    if q not in vu: vu.add(q); pile.append(q)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f not in vu], context='FACES'); c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts)); bmesh.ops.translate(b, verts=b.verts[:], vec=-c); b.to_mesh(me); b.free(); poser(o, 0, 0, 0, 8, -10 + 20 * i, 14 - 16 * i, 1.0, COQUILLE()); rendre_piece(f'eclat{i + 1}')
def oeuf_coupe():
    prise(3.6, 3.6, 0.8, 1.55, 2.4); o = _oeuf(0.985); m = BLANC(); noeud(m)[1].inputs['Base Color'].default_value = (*lin('#ddd5c4'), 1); poser(o, 0, 0, 0, m=m); bpy.context.view_layer.update(); h = moitie(o, False); o.hide_render = True; h.data.materials.clear(); h.data.materials.append(m); b = bmesh.new(); b.from_mesh(h.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary]); b.to_mesh(h.data); b.free()
    bpy.context.view_layer.objects.active = h; w = h.modifiers.new('b', 'BEVEL'); w.width = 0.05; w.segments = 5; w.limit_method = 'ANGLE'; w.angle_limit = R(50); lisse(h, 40); y = matiere('m', '#f29a1c', 0.62, 0.0, sousp=0.25, bosse=(20, 0.35)); tacheter(y, '#f39a12', '#ffb93a', 3.0, (0.4, 0.75), 4); q = boule(0.74, 96); poser(q, 0.02, 0.0, -0.30, e=(1, 0.10, 1), m=y); c = tore(0.745, 0.03); poser(c, 0.02, -0.005, -0.30, 90, 0, 0, e=(1, 1, 0.5), m=matiere('m', '#c9b06a', 0.6))
    p = bpy.data.objects.new('p', None); bpy.context.scene.collection.objects.link(p)
    for a in (h, q, c): a.parent = p
    p.rotation_euler = (R(-16), 0, 0); p.location = (0, -0.15, 1.60); rendre_ombre('oeuf-coupe'); rendre_piece('oeuf-coupe')
def _poire(k=1.0, n=(220, 160)):
    """la silhouette d'un avocat : un col étroit, un ventre rond"""
    P = [(0, -1.80), (0.55, -1.76), (1.02, -1.50), (1.26, -1.02), (1.24, -0.48), (1.02, 0.10), (0.82, 0.62), (0.68, 1.12), (0.52, 1.50), (0.26, 1.72), (0, 1.76)]; o = rond([(a * k, b * k) for a, b in P], n[0], 14); lisse(o, 180); return o
def avocat():
    prise(3.7, 4.0, 0.9, 1.75, 2.2); m = T('#d6d6d6', 0.40, 0.22); t, b = noeud(m); N, L = t.nodes.new, t.links.new; v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 7.5; v.feature = 'SMOOTH_F1'; u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = 0.55; u.inputs['Distance'].default_value = 0.10; u.invert = True; co = N('ShaderNodeTexCoord'); L(co.outputs['Object'], v.inputs[0]); L(v.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    o = _poire(); poser(o, 0, 0, 1.84, 0, 3, 0, m=m); q = rond([(0, 0), (0.17, 0), (0.15, 0.10), (0.11, 0.20), (0, 0.22)], 40, 5); poser(q, 0.09, 0, 3.58, 0, 6, 0, m=M('#7a5a34', 0.8)); rendre_ombre('avocat'); rendre_piece('avocat')
def avocat_coupe():
    prise(3.7, 4.0, 0.9, 1.75, 2.2); p = T('#d6d6d6', 0.42, 0.2); o = _poire(); bpy.context.view_layer.update(); h = moitie(o, False); o.hide_render = True; h.data.materials.clear(); h.data.materials.append(p); f = _poire(0.955); bpy.context.view_layer.update(); c = moitie(f, False); f.hide_render = True
    m = matiere('m', '#e9e58a', 0.34, 0.25, sousp=0.25, bosse=(9, 0.05)); c.data.materials.clear(); c.data.materials.append(m); b = bmesh.new(); b.from_mesh(c.data); r = bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary]); b.to_mesh(c.data); b.free()
    # la chair : verte contre la peau, jaune et crémeuse au milieu : la distance au bord se lit dans une carte peinte sur la face coupée
    S = 512; P = []; Z = [q / S * 4.0 - 2.0 for q in range(S)]; prof = [(-1.80, 0), (-1.76, .55), (-1.50, 1.02), (-1.02, 1.26), (-0.48, 1.24), (0.10, 1.02), (0.62, 0.82), (1.12, 0.68), (1.50, 0.52), (1.72, 0.26), (1.76, 0)]
    import numpy as np; import cv2; B = np.zeros((S, S), np.uint8); pts = [(x, z) for z, x in prof] + [(-x, z) for z, x in reversed(prof)]; cv2.fillPoly(B, [np.array([[(x * 0.955 + 2) / 4 * S, (z * 0.955 + 2) / 4 * S] for x, z in pts], np.int32)], 255); D = cv2.distanceTransform(B, cv2.DIST_L2, 5) / S * 4.0; D = cv2.GaussianBlur(D, (0, 0), 5)
    K = [(0.0, '#5f8f2c'), (0.07, '#8fb93c'), (0.20, '#c9d765'), (0.42, '#eceaa0'), (1.2, '#f3eeb4')]; im = np.ones((S, S, 4), np.float32)
    for ch in range(3): im[..., ch] = np.interp(D, [a for a, _ in K], [int(q[1 + 2 * ch:3 + 2 * ch], 16) / 255 for _, q in K])
    I = bpy.data.images.new('chair', S, S); I.pixels = im.ravel(); t, bs = noeud(m); N, L = t.nodes.new, t.links.new; co = N('ShaderNodeTexCoord'); se = N('ShaderNodeSeparateXYZ'); cb = N('ShaderNodeCombineXYZ'); L(co.outputs['Object'], se.inputs[0])
    for a, e in ((0, 0), (2, 1)): q = N('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = 0.25; q.inputs[2].default_value = 0.5; L(se.outputs[a], q.inputs[0]); L(q.outputs[0], cb.inputs[e])
    tx = N('ShaderNodeTexImage'); tx.image = I; L(cb.outputs[0], tx.inputs[0]); L(tx.outputs[0], bs.inputs['Base Color']); lisse(c, 40)
    n = boule(0.66, 96); poser(n, 0, 0.12, -0.72, e=(1, 1, 1.04), m=tacheter(matiere('m', '#8a4a1e', 0.26, 0.55, bosse=(5, 0.12)), '#8d4c1f', '#6a3412', 3.5, (0.35, 0.7), 4)); g = tore(0.665, 0.035); poser(g, 0, 0.0, -0.72, 90, 0, 0, m=matiere('m', '#cfd070', 0.4, 0.2))
    pr = bpy.data.objects.new('p', None); bpy.context.scene.collection.objects.link(pr)
    for a in (h, c, n, g): a.parent = pr
    pr.rotation_euler = (R(-14), 0, 0); pr.location = (0, -0.10, 1.80); rendre_ombre('avocat-coupe'); rendre_piece('avocat-coupe')
def banane():
    prise(5.6, 2.6, 1.3, 0.55, 2.0); m = T('#dadada', 0.38, 0.18, bosse=(3.0, 0.06)); C = [(-2.25, 0.62), (-1.6, 0.02), (-0.7, -0.40), (0.3, -0.44), (1.2, -0.08), (1.86, 0.52)]; n = 90; V, F = [], []; k = 40; Ps = []
    for i in range(n + 1):
        u = i / n * (len(C) - 1); j = min(len(C) - 2, int(u)); t = u - j; a, b, c, d = C[max(0, j - 1)], C[j], C[j + 1], C[min(len(C) - 1, j + 2)]; Ps.append(tuple(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    for i, (x, z) in enumerate(Ps):
        u = i / n; r = 0.54 * min(1, (math.sin(math.pi * min(1, max(0, u * 0.97 + 0.02))) ** 0.42)) * (0.96 if u < .5 else 0.92); r = max(r, 0.13 if u > 0.9 else 0.10); A = Ps[max(0, i - 1)], Ps[min(n, i + 1)]; q = Vector((A[1][0] - A[0][0], 0, A[1][1] - A[0][1])).normalized(); no = Vector((-q.z, 0, q.x))
        for h in range(k): g = 2 * math.pi * h / k; e = r * (1 + 0.045 * math.cos(5 * g + 0.6)); p = Vector((x, 0, z)) + no * (e * math.cos(g)) + Vector((0, 1, 0)) * (e * math.sin(g)); V.append(tuple(p))
    F = [(i * k + h, i * k + (h + 1) % k, (i + 1) * k + (h + 1) % k, (i + 1) * k + h) for i in range(n) for h in range(k)] + [tuple(range(k)), tuple(range(n * k, n * k + k))]; me = bpy.data.meshes.new('b'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); lisse(o, 60); poser(o, 0, 0, 0.94, 12, 0, 0, m=m)
    tube([(1.84, 0, 1.42), (2.10, 0.02, 1.78), (2.30, 0.03, 2.06)], [0.15, 0.13, 0.17], tacheter(M('#b7a23c', 0.6), '#b9a742', '#6d5a22', 5, (0.4, 0.7), 4)); q = boule(0.13, 32); poser(q, -2.27, 0, 1.58, e=(1.1, 1, 0.9), m=M('#4a3620', 0.8)); rendre_ombre('banane'); rendre_piece('banane')
def pomme():
    prise(3.3, 3.2, 0.9, 1.15, 2.2); m = T('#d8d8d8', 0.24, 0.5, bosse=(30, 0.03)); o = rond([(0, 0.24), (0.16, 0.18), (0.42, 0.06), (0.78, 0.04), (1.10, 0.36), (1.32, 0.96), (1.34, 1.42), (1.18, 1.94), (0.84, 2.26), (0.50, 2.28), (0.22, 2.12), (0, 1.90)], 200, 12); [setattr(v, 'co', v.co * (1 + 0.018 * math.sin(5 * math.atan2(v.co.y, v.co.x)) * (1 if v.co.z < 1.2 else 0.6))) for v in o.data.vertices]; poser(o, 0, 0, 0, 0, 3, 0, m=m)
    tube([(0.1, 0, 1.92), (0.14, 0, 2.3), (0.30, -0.02, 2.62)], [0.05, 0.05, 0.075], M('#6b4526', 0.7)); V, F = [], []
    for j in range(17):
        u = j / 16; w = 0.33 * math.sin(math.pi * u ** 0.85) ** 0.9
        for i in range(7): v = i / 6 - 0.5; V.append((0.24 + 1.02 * u, 2 * v * w, 2.38 + 0.44 * math.sin(math.pi * u * 0.72) - 0.16 * abs(2 * v) ** 1.4 * -1))
    F = [(j * 7 + i, j * 7 + i + 1, j * 7 + i + 8, j * 7 + i + 7) for j in range(16) for i in range(6)]; me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); me.update(); f = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(f); lisse(f, 180); q = f.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.03; q = f.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = 2; f.data.materials.append(M('#4f9c3a', 0.35, 0.3, sousp=0.1)); rendre_ombre('pomme'); rendre_piece('pomme')
def citron():
    prise(3.0, 2.6, 0.6, 1.10, 2.3); z = matiere('m', '#f4c21a', 0.34, 0.35, bosse=(17, 0.35)); q = boule(1.24, 160); poser(q, 0, 0, 0, e=(1, 0.95, 1), m=z); bpy.context.view_layer.update(); h = moitie(q, False); q.hide_render = True; h.data.materials.clear(); h.data.materials.append(z); a = cylindre(1.225, 0.06, 0.02, 160); poser(a, 0, 0.02, 0, 90, 0, 0, m=degrader(M('#fbf3cf', 0.6), [(0, '#fff8df'), (0.86, '#fff6d6'), (0.94, '#f8d64a'), (1, '#f2bd12')], 'rayon', 0, 1.225)); J = matiere('m', '#ffd83a', 0.12, 0.7, sousp=0.5, bosse=(8, 0.35)); L = [h, a]; n = 9
    for i in range(n):
        g0, g1 = 2 * math.pi * i / n + 0.055, 2 * math.pi * (i + 1) / n - 0.055; gm = (g0 + g1) / 2; Q = [(0.13 * math.cos(gm), 0.13 * math.sin(gm))]
        for j in range(15): g = g0 + (g1 - g0) * j / 14; r = 1.03 * (1 - 0.05 * abs(2 * j / 14 - 1) ** 4); Q.append((r * math.cos(g), r * math.sin(g)))
        cu = bpy.data.curves.new('q', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.02; cu.bevel_depth = 0.055; cu.bevel_resolution = 6; cu.offset = -0.05; sp = cu.splines.new('POLY'); sp.points.add(len(Q) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, Q): p.co = (x, y, 0, 1)
        o = bpy.data.objects.new('q', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); o.location = (0, -0.02, 0); o.data.materials.append(J); L.append(o)
    pr = bpy.data.objects.new('p', None); bpy.context.scene.collection.objects.link(pr); [setattr(o, 'parent', pr) for o in L]; pr.rotation_euler = (R(-12), 0, 0); pr.location = (0, 0, 1.22); rendre_ombre('citron'); rendre_piece('citron')
def verre():
    prise(3.4, 3.6, 0.9, 1.39, 2.2); c = rond([(0, 0.02), (0.84, 0.02), (0.84, 0.02), (0.93, 0.08), (0.95, 0.18), (1.30, 2.78), (1.31, 2.84), (1.27, 2.88), (1.22, 2.84), (0.88, 0.42), (0.80, 0.34), (0, 0.32)], 180, 6); c.data.materials.append(VERRE()); recipient('verre', [c])
def saliere():
    prise(2.4, 3.6, 0.7, 1.55, 2.4); clarte(); v = VERRE(); c = rond([(0, 0.04), (0.70, 0.04), (0.78, 0.02), (0.84, 0.14), (0.82, 0.30), (0.62, 2.10), (0.60, 2.2), (0.54, 2.2), (0.55, 2.08), (0.72, 0.42), (0.62, 0.30), (0, 0.28)], 12, 4); c.data.materials.append(v); c.visible_shadow = False
    q = rond([(0, 0.29), (0.60, 0.29), (0.70, 0.40), (0.60, 1.28), (0.40, 1.34), (0, 1.40)], 96, 5); q.data.materials.append(matiere('m', '#e9e6df', 0.9, bosse=(60, 0.5))); a = ACIER(0.18, '#eceff1'); h = rond([(0.63, 2.02), (0.67, 2.06), (0.67, 2.42), (0.60, 2.66), (0.38, 2.86), (0.16, 2.93), (0, 2.94)], 128, 7); h.data.materials.append(a); n = matiere('m', '#1c1d20', 0.8)
    for k in range(7): g = 2 * math.pi * k / 6; d = 0.0 if k == 6 else 0.24; o = boule(0.045, 24); poser(o, d * math.cos(g), d * math.sin(g), 2.935 - 0.30 * d * d * 3, e=(1, 1, 0.4), m=n)
    rendre_ombre('saliere'); rendre_piece('saliere')
def bouteille():
    prise(2.6, 6.4, 0.8, 2.35, 1.9); c = rond([(0, 0.05), (0.62, 0.05), (0.76, 0.03), (0.86, 0.16), (0.86, 0.30), (0.86, 3.80), (0.82, 4.12), (0.56, 4.62), (0.36, 4.98), (0.33, 5.2), (0.33, 5.42), (0.38, 5.46), (0.38, 5.56), (0.32, 5.60), (0.28, 5.56), (0.28, 5.0), (0.50, 4.58), (0.74, 4.08), (0.78, 3.78), (0.78, 0.40), (0.68, 0.26), (0, 0.24)], 160, 6); c.data.materials.append(VERRE('#eef9f6'))
    b = cylindre(0.40, 0.42, 0.05, 96); poser(b, 0, 0, 5.62, m=T(rug=0.3, vernis=0.5)); e = cylindre(0.875, 1.5, 0.0, 160); poser(e, 0, 0, 1.95, m=M('#fbf8f0', 0.75, bosse=(40, 0.12))); bpy.context.view_layer.update(); e2 = moitie(e, True); e.hide_render = True; recipient('bouteille', [c], (), (b, e2))
def casserole():
    prise(6.6, 3.4, 1.2, 0.85, 1.7, droite=4.4) if False else prise(3.0, 3.6, 1.1, 1.10, 1.7, droite=4.6); z0 = 0.0; e = T(rug=0.18, vernis=0.8); i = matiere('m', '#e9ebea', 0.24, 0.5); a = ACIER(0.16)
    co = rond([(0, 0.02), (1.70, 0.02), (1.70, 0.02), (1.94, 0.10), (2.06, 0.34), (2.10, 0.60), (2.10, 2.12), (2.10, 2.12)], 220, 6); co.data.materials.append(e); it = rond([(2.06, 2.12), (2.03, 2.0), (2.01, 0.62), (1.92, 0.30), (1.70, 0.16), (0, 0.14)], 220, 6); it.data.materials.append(i); b = tore(2.085, 0.055); poser(b, 0, 0, 2.14, m=a)
    p = boite(0.5, 0.52, 0.16, 0.06, 6); poser(p, 2.28, 0, 1.78, 0, -4, 0, m=a); q = tube([(2.42, 0, 1.79), (2.9, -0.02, 1.86), (3.6, -0.03, 1.98), (4.18, -0.03, 2.06)], [0.17, 0.20, 0.23, 0.21], M('#3a2417', 0.42, 0.45, bosse=(3, 0.1)), plat=1.25); w = tore(0.10, 0.028); poser(w, 4.12, -0.03, 2.06, 90, 0, 0, m=a); recipient('casserole', [co, it, b], (), (p, q, w))
def rechaud():
    prise(5.6, 1.5, 1.3, 0.0, 1.7); n = matiere('m', '#23262b', 0.22, 0.7); f = matiere('m', '#17181b', 0.6, 0.1); q = rond([(0, 0.34), (1.9, 0.34), (2.2, 0.32), (2.42, 0.24), (2.48, 0.10), (2.44, 0.0), (0, 0)], 200, 5); q.data.materials.append(n); q = rond([(0, 0.50), (0.66, 0.50), (0.78, 0.46), (0.80, 0.36), (0.80, 0.30), (0, 0.30)], 120, 4); q.data.materials.append(ACIER(0.35, '#b9bcc0'))
    for g in range(4): a = R(45 + 90 * g); q = boite(1.55, 0.13, 0.13, 0.04, 4); poser(q, 1.45 * math.cos(a), 1.45 * math.sin(a), 0.84, 0, 0, 45 + 90 * g, m=f); q = boite(0.13, 0.13, 0.62, 0.04, 4); poser(q, 2.12 * math.cos(a), 2.12 * math.sin(a), 0.56, 0, 0, 45 + 90 * g, m=f)
    q = cylindre(0.26, 0.24, 0.05, 64); poser(q, 1.3, -2.36, 0.17, 90, 0, 28, m=ACIER(0.25)); rendre_ombre('rechaud'); rendre_piece('rechaud')
def _paroi(P, H, nu, nv, m, dent=0.0, plis=0.05, haut=None, seed=0):
    """un pan de papier : la ligne P = [(x, y), …] montée sur la hauteur H, froissée, le bord du haut en dents de scie"""
    from mathutils.noise import noise, ridged_multi_fractal
    L = [0.0]; [L.append(L[-1] + math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])) for i in range(len(P) - 1)]; V, F = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            s = L[-1] * i / nu; k = max(0, min(len(P) - 2, next((q for q in range(len(P) - 1) if L[q + 1] >= s - 1e-9), 0))); u = (s - L[k]) / (L[k + 1] - L[k]); x = P[k][0] + (P[k + 1][0] - P[k][0]) * u; y = P[k][1] + (P[k + 1][1] - P[k][1]) * u; d = Vector((P[k + 1][1] - P[k][1], -(P[k + 1][0] - P[k][0]), 0)).normalized(); h = H(s / L[-1]) if callable(H) else H; v = j / nv; z = h * v + (dent * (abs(((s / 0.16) % 1) - 0.5) * 2 - 0.5) if j == nv else 0)
            p = Vector((x * 1.1 + seed, y * 1.1, z * 0.8)); w = plis * (0.45 + 0.9 * v) * (ridged_multi_fractal(p * 0.55, 0.9, 2.1, 4, 0.9, 2.0) - 0.9 + 0.5 * noise(p * 2.3)); V.append((x + d.x * w, y + d.y * w, z))
    F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; me = bpy.data.meshes.new('p'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); lisse(o, 28); o.data.materials.append(m); return o
def KRAFT(): return tacheter(matiere('m', '#c8995e', 0.82, 0.0, bosse=(70, 0.12)), '#cb9d63', '#b98a50', 34, (0.42, 0.62), 6, force=0.6)
def sac():
    prise(5.4, 5.9, 1.2, 2.16, 1.8); k = KRAFT(); l, p = 2.15, 1.0
    a = _paroi([(-l, -p), (l, -p)], 4.24, 420, 220, k, 0.09, 0.05); b = _paroi([(l, p), (-l, p)], 5.08, 420, 240, k, 0.09, 0.05, seed=4); c = _paroi([(l, -p), (l - 0.30, 0), (l, p)], lambda u: 4.24 + 0.84 * u, 120, 220, k, 0.09, 0.03, seed=9); d = _paroi([(-l, p), (-l + 0.30, 0), (-l, -p)], lambda u: 5.08 - 0.84 * u, 120, 220, k, 0.09, 0.03, seed=13); f = plan(2 * l, 2 * p, 0, 0, 0.03, m=k)
    for o in (a, b, c, d): q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.03
    recipient('sac', [b, c, d, f, a])
def sac_ferme():
    prise(5.4, 5.9, 1.2, 2.16, 1.8); k = KRAFT(); l, p = 2.15, 1.0; o = _paroi([(-l, -p), (l, -p)], 1.0, 420, 260, k, 0.0, 0.0); from mathutils.noise import noise, ridged_multi_fractal
    for v in o.data.vertices:
        z = v.co.z; x = v.co.x; q = min(1, max(0, (z - 0.50) / 0.5)); q = q * q * (3 - 2 * q); P = Vector((x * 1.1 + 3, z * 4, 0)); w = 0.055 * (0.5 + z) * (ridged_multi_fractal(P * 0.55, 0.9, 2.1, 4, 0.9, 2.0) - 0.9 + 0.5 * noise(P * 2.3)); v.co = Vector((x, -p * (1 - q) - 0.10 * q - w, z * 3.92))
    lisse(o, 28); c = _paroi([(l, -p), (l - 0.18, 0), (l, p)], 3.6, 90, 160, k, 0, 0.02); r = boite(2 * l + 0.08, 0.10, 0.78, 0.03, 4); poser(r, 0, -0.18, 3.80, 7, 0, 0.0, m=k); s = r.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = 1; bpy.data.objects.remove(c); rendre_ombre('sac-ferme'); rendre_piece('sac-ferme')
def FILM(a=0.10, c='#eef8ff'):
    m = matiere('m', c, 0.10, 0.9, bosse=(1.1, 0.9)); b = noeud(m)[1]; b.inputs['Alpha'].default_value = a; return m
def sachet():
    prise(5.4, 5.9, 1.0, 2.40, 1.8); f = FILM(); l = 2.12
    def film(y, s, seed, m):
        o = _paroi([(-l, 0), (l, 0)], 4.9, 260, 280, m, 0.0, 0.0)
        from mathutils.noise import noise, ridged_multi_fractal
        for v in o.data.vertices:
            x, z = v.co.x, v.co.z; b = max(0.0, 1 - (x / l) ** 4) * max(0.0, math.sin(math.pi * min(1, z / 4.5)) if z < 4.5 else 0) ** 0.6; P = Vector((x + seed, z * 0.7, 0)); v.co = Vector((x, y * b * 0.62 + s * 0.09 * b * (ridged_multi_fractal(P * 0.8, 0.9, 2.2, 4, 0.9, 2.0) - 0.9), z))
        lisse(o, 60); return o
    b = film(1, 1, 2, f); a = film(-1, -1, 7, f); z = boite(2 * l, 0.10, 0.12, 0.03, 3); poser(z, 0, 0, 4.42, m=M('#2f7fd6', 0.3, 0.5)); z2 = boite(2 * l, 0.07, 0.07, 0.02, 3); poser(z2, 0, 0, 4.60, m=M('#7fb6ef', 0.3, 0.5)); rendre_ombre('sachet', [a, z, z2]); rendre_piece('sachet-dos', [b]); rendre_piece('sachet-face', [a, z, z2])
def clarte(force=0.9, y=-15, z=9, l=26, h=13):
    """un grand panneau blanc derrière la caméra, que seul le métal voit : sans lui, l'acier ne reflète que du noir"""
    o = plan(l, h, 0, y, z, 62, m=matiere('blanc', '#ffffff', 1.0, emission=force)); o.name = 'TABLE.001'; o.visible_camera = False; o.visible_diffuse = False; o.visible_shadow = False; return o
def cuillere():
    prise(2.4, 2.0, 3.6, 0.0, 2.2, debout=False); clarte(); a = ACIER(0.20, '#eceff1'); b = boule(1.0, 128); poser(b, 0, 0, 0.42, e=(0.72, 0.34, 0.97)); bpy.context.view_layer.update(); h = moitie(b, False); b.hide_render = True; h.data.materials.clear(); h.data.materials.append(a); q = h.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.07; q.offset = 1
    V, F = [], []; n = 60; k = 24
    for i in range(n + 1):
        u = i / n; z = -0.50 - 2.62 * u; w = 0.10 + 0.13 * max(0, u - 0.25) ** 0.8 + 0.12 * max(0, 0.06 - u) * 12; w = w * (1 - max(0, u - 0.95) * 12) if u > 0.95 else w; y = 0.10 - 0.34 * math.sin(math.pi * u) * 0.5
        for j in range(k): g = 2 * math.pi * j / k; V.append((w * math.copysign(abs(math.cos(g)) ** 0.8, math.cos(g)), y + 0.05 * math.sin(g), z))
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n) for j in range(k)] + [tuple(range(n * k, n * k + k)), tuple(range(k))]; me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); lisse(o, 60); o.data.materials.append(a); p = bpy.data.objects.new('p', None); bpy.context.scene.collection.objects.link(p); h.parent = p; o.parent = p; p.rotation_euler = (R(-14), 0, 0); rendre_piece('cuillere')
def bol():
    prise(5.4, 3.2, 1.5, 0.75, 1.8); e = T(rug=0.16, vernis=0.8); i = matiere('m', '#cfcabd', 0.16, 0.7); a = rond([(0, 0.05), (0.80, 0.05), (0.80, 0.0), (1.0, 0.0), (1.02, 0.10), (1.10, 0.20), (1.62, 0.52), (2.0, 1.10), (2.16, 1.74), (2.16, 1.80)], 220, 7); a.data.materials.append(e); b = rond([(2.16, 1.80), (2.13, 1.85), (2.08, 1.80), (1.90, 1.14), (1.52, 0.62), (0.9, 0.30), (0, 0.24)], 220, 7); b.data.materials.append(i); recipient('bol', [a, b])
def poele():
    prise(3.3, 2.4, 1.3, 0.30, 1.6, droite=5.6); e = T(rug=0.22, vernis=0.6); i = matiere('m', '#2b2c2f', 0.42, 0.25, bosse=(60, 0.05)); a = rond([(0, 0.0), (2.05, 0.0), (2.22, 0.06), (2.62, 0.60), (2.64, 0.66)], 220, 7); a.data.materials.append(e); b = rond([(2.64, 0.66), (2.60, 0.68), (2.55, 0.62), (2.16, 0.16), (2.0, 0.10), (0, 0.10)], 220, 7); b.data.materials.append(i); m = ACIER(0.2); p = boite(0.6, 0.6, 0.12, 0.05, 6); poser(p, 2.80, 0, 0.60, 0, -8, 0, m=m); q = tube([(2.98, 0, 0.64), (3.6, 0, 0.80), (4.5, 0, 1.02), (5.1, 0, 1.12)], [0.18, 0.22, 0.25, 0.22], M('#3a2417', 0.42, 0.45, bosse=(3, 0.1)), plat=1.25); rendre_ombre('poele'); rendre_piece('poele')
def planche():
    en_place(clair=('pierre', '#f4f1eb', '#a9a49b', 0.6, 0.4), fonce=('pierre', '#f4f1eb', '#a9a49b', 0.6, 0.4))
    prise(7.6, 1.6, 1.6, 0.0, 1.7); m = texture('plywood', '2k', 0.30, rug=0.5, teinte='#fff0d6', rot=90, projection='BOX'); o = dalle(6.8, 4.3, 0.55, 0.12, 0.06, 6); o.data.materials.append(m); o.rotation_euler = (0, 0, 0); o.location = (0, 0, -0.02 + 0.18); g = tore(1.0, 0.05); g.hide_render = True; rendre_ombre('planche'); rendre_piece('planche')
def etagere():
    en_place(clair=('pierre', '#f4f1eb', '#a9a49b', 0.6, 0.4), fonce=('pierre', '#f4f1eb', '#a9a49b', 0.6, 0.4))
    prise(10.6, 0.9, 1.6, 0.0, 1.5, debout=False); m = texture('oak_veneer_01', '2k', 0.42, rug=0.5, teinte='#edc090', rot=90, projection='BOX'); b = boite(9.8, 1.9, 0.36, 0.05, 5); poser(b, 0, 0.95, -0.18, m=m); a = ACIER(0.3, '#d7b277')
    for x in (-3.6, 3.6): q = boite(0.16, 1.5, 0.16, 0.04); poser(q, x, 1.05, -0.44, m=a); q = boite(0.16, 0.16, 0.9, 0.04); poser(q, x, 1.8, -0.8, m=a)
    w = plan(60, 60, 0, 1.92, 0, 90, m=matiere('table', '#d8d8d8', 0.8)); w.visible_camera = False; w.name = 'TABLE'; rendre_ombre('etagere', res=0.5); rendre_piece('etagere')
def _face(l=0.84, res=4.0): prise(2 * l, l, l, 0.0, res, debout=False); p = bpy.data.objects.new('p', None); bpy.context.scene.collection.objects.link(p); return p
def minuteur():
    p = _face(1.0); L = []; m = T(rug=0.24, vernis=0.7)
    def tourne(P, mat, y=0.0): o = rond(P, 160, 6); o.data.materials.append(mat); o.rotation_euler = (R(90), 0, 0); o.location = (0, y, 0); L.append(o); return o
    tourne([(0, -0.30), (0.56, -0.30), (0.68, -0.24), (0.75, -0.10), (0.75, 0.10), (0.71, 0.18), (0.66, 0.21), (0.62, 0.20)], m); tourne([(0.665, 0.19), (0.66, 0.245), (0.62, 0.26), (0.585, 0.235), (0.58, 0.16)], ACIER(0.14)); tourne([(0, 0.17), (0.60, 0.17)], matiere('m', '#fdfcf7', 0.4, 0.3))
    q = cylindre(0.10, 0.16, 0.03, 48); q.location = (0, 0.02, 0.83); q.data.materials.append(ACIER(0.2)); L.append(q); q = cylindre(0.19, 0.07, 0.03, 64); q.location = (0, 0.02, 0.92); q.data.materials.append(m); L.append(q)
    for x in (-0.42, 0.42): q = cylindre(0.085, 0.24, 0.03, 48); q.location = (x, 0.04, -0.70); q.rotation_euler = (0, R(-30 if x > 0 else 30), 0); q.data.materials.append(ACIER(0.2)); L.append(q)
    for o in L: o.parent = p
    p.rotation_euler = (R(-PENTE), 0, 0); rendre_piece('minuteur')
def cadran():
    p = _face(0.66, 4.0); d, r = M('#20232b', 0.4, 0.3), M('#e2382c', 0.3, 0.5)
    for i in range(60):
        g = i % 5 == 0; a = 2 * math.pi * i / 60; h = 0.105 if g else 0.055; o = boite(0.030 if g else 0.013, 0.02, h, 0.004, 2); o.location = ((0.555 - h / 2) * math.sin(a), 0, (0.555 - h / 2) * math.cos(a)); o.rotation_euler = (0, a, 0); o.data.materials.append(r if i == 0 else d); o.parent = p
    p.rotation_euler = (R(-PENTE), 0, 0); rendre_piece('cadran')


# ---------------------------------------------------------------- le décor : un mur de couleur, un plan de travail, le soleil par la fenêtre
MUR = 5.85   # le mur touche le plan de travail à 930 points du haut de l'écran ; le pied d'un objet posé au milieu, à 1130
def hasarder(m, k=37.0):
    """chaque lame prend un autre morceau de la même matière : jamais deux planches pareilles"""
    t = m.node_tree
    if not any(n.type == 'TEX_COORD' for n in t.nodes): return m   # une pierre continue d'une dalle à l'autre
    co = next(n for n in t.nodes if n.type == 'TEX_COORD'); mp = next(n for n in t.nodes if n.type == 'MAPPING'); oi = t.nodes.new('ShaderNodeObjectInfo'); mu = t.nodes.new('ShaderNodeVectorMath'); mu.operation = 'SCALE'; mu.inputs['Scale'].default_value = k; cb = t.nodes.new('ShaderNodeCombineXYZ'); [t.links.new(oi.outputs['Random'], cb.inputs[i]) for i in range(3)]; t.links.new(cb.outputs[0], mu.inputs[0]); ad = t.nodes.new('ShaderNodeVectorMath'); t.links.new(co.outputs['Object'], ad.inputs[0]); t.links.new(mu.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], mp.inputs[0]); return m
def lames(m, large=1.45, y0=-27.0, y1=MUR, ep=0.5, lmin=5, lmax=10, jeu=0.012, biseau=0.018, x0=-8.5, x1=8.5):
    L = []; y = y0
    while y < y1 - 0.01:
        w = min(large, y1 - y); x = x0 - random.uniform(0, lmax if lmin < x1 - x0 else lmin - (x1 - x0) - 0.5)   # une longue planche couvre toute l'image : jamais de bout au milieu
        while x < x1: l = random.uniform(lmin, lmax); b = boite(l - jeu, w - jeu, ep, biseau, 2); poser(b, x + l / 2, y + w / 2, -ep / 2 + random.uniform(-0.004, 0.004), m=m); L.append(b); x += l
        y += w
    return L
def fenetre_soleil(barreaux=((-4.6, 2.2), (-3.5, 3.6, 9.6)), cadre=(-10.5, 6.0, -12.0, 15.0), e=0.42, dist=36.0, feuilles=None):
    """le soleil passe par une fenêtre et par quelques feuilles, hors de l'image : leurs ombres se posent sur le mur et sur la table.
    Tout se mesure dans le plan qui regarde le soleil (u : vers la droite et vers nous, v : vers le haut) ; `cadre` = la fenêtre, `barreaux` = ses montants et ses traverses ;
    une branche = (le point du mur ou de la table où tombe son départ, sa direction en degrés, son nombre de feuilles, sa taille)"""
    c = -SOLEIL * dist; u = SOLEIL.cross(Vector((0, 0, 1))).normalized(); v = u.cross(SOLEIL).normalized(); m = M('#2a2420', 0.9)
    def barre(a, b, la, ha): V = [c + u * (a + sx * la / 2) + v * (b + sz * ha / 2) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; me = bpy.data.meshes.new('b'); me.from_pydata([tuple(p) for p in V], [], [(0, 1, 2, 3)]); me.update(); o = bpy.data.objects.new('GOBO', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    G = 90
    if cadre:
        a0, a1, b0, b1 = cadre; ma, mb = (a0 + a1) / 2, (b0 + b1) / 2
        for a, b, la, ha in ((a0 - G / 2, mb, G, 2 * G), (a1 + G / 2, mb, G, 2 * G), (ma, b1 + G / 2, a1 - a0, G), (ma, b0 - G / 2, a1 - a0, G)): barre(a, b, la, ha)
        for a in barreaux[0]: barre(a, mb, e, b1 - b0)
        for b in barreaux[1]: barre(ma, b, a1 - a0, e)
    feuilles = feuilles or (((5.4, MUR, 10.4), 243, 11, 1.15), ((-5.7, MUR, 10.0), 28, 10, 0.95), ((-5.6, 0.6, 0), 48, 7, 0.55))
    if feuilles:
        for (ou, g, n, t) in feuilles:
            d = Vector((math.cos(R(g)), math.sin(R(g)))); P = Vector((Vector(ou).dot(u), Vector(ou).dot(v)))
            for i in range(n):
                s = i / (n - 1); base = P + d * (s * 5.2 * t) + Vector((-d.y, d.x)) * (0.5 * math.sin(s * 2.4)); cote = 1 if i % 2 else -1; ga = R(g + cote * (52 - 20 * s)); lo = (1.75 - 0.8 * s) * t; la = 0.30 * lo; V = []
                for j in range(13): w = j / 12; k = math.sin(math.pi * w ** 0.8) * la; q = base + Vector((math.cos(ga), math.sin(ga))) * (w * lo); no = Vector((-math.sin(ga), math.cos(ga))) * k; V.append((q + no, q - no))
                W = [tuple(c + u * p.x + v * p.y - SOLEIL * 1.5) for p, _ in V] + [tuple(c + u * p.x + v * p.y - SOLEIL * 1.5) for _, p in reversed(V)]; me = bpy.data.meshes.new('f'); me.from_pydata(W, [], [tuple(range(len(W)))]); me.update(); o = bpy.data.objects.new('GOBO', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
            tg = [tuple(c + u * (P + d * (s * 5.2 * t)).x + v * (P + d * (s * 5.2 * t)).y - SOLEIL * 1.5) for s in (-0.2, 0.3, 0.7, 1.0)]; o = tube(tg, 0.05, m); o.name = 'GOBO'; o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
def plateau(ambi='#ffffff', force=0.55, expo=0.0, w=4.2):
    s = neuf(1160, 2062, 100, transparent=False, rendu='AgX', contraste='AgX - Medium High Contrast', expo=expo); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 4; ciel(ambi, force); vue_haute(0, 1.70, 11.60); soleil(w, 1.3); aire(-9, -16, 14, 900, 12, '#fff6ea', (0, 2, 1)); random.seed(11); return s
def ranger_decor(nom):
    """le décor entier (le mur, le plan de travail et ce qui est posé au fond), puis le repérage de ce qui prend la couleur de la vidéo (le mur)"""
    s = bpy.context.scene; rendre(O / f'mur-{nom}.png'); E = {}
    for i, c in enumerate(((0, 0, 0), (1, 1, 1))): m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); q = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], q.inputs[0]); E[i] = m
    for o in s.objects:
        if o.type in ('MESH', 'CURVE'):
            if not len(o.data.materials): o.data.materials.append(E[0])
            for sl in o.material_slots: i = 1 if sl.material and sl.material.name[:2] == 'r1' else 0; sl.link = 'OBJECT'; sl.material = E[i]
        if o.type == 'LIGHT': o.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.cycles.samples = 24; s.cycles.use_denoising = False; rendre(O / f'mur-{nom}-r.png')
def _mur(m, z1=16): return plan(60, z1, 0, MUR, z1 / 2, 90, m=m)
def _platre(): m = T('#cfcfcf', 0.9, 0.0); t, b = noeud(m); N, L = t.nodes.new, t.links.new; n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 9; u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = 0.35; u.inputs['Distance'].default_value = 0.10; co = N('ShaderNodeTexCoord'); L(co.outputs['Object'], n.inputs[0]); n.inputs['Scale'].default_value = 60; L(n.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal']); return m
def decor_cuisine():
    en_place(clair=('pierre', '#e9dfd0', '#b39a76', 0.6, 0.28), fonce=('pierre', '#e9dfd0', '#b39a76', 0.6, 0.28))
    from interieurs import carreaux, pot, plante
    plateau('#fff4e4', 0.55); fenetre_soleil(); carreaux(['#f7f3e8', '#fbf8f0', '#f1ece0'], '#ddd4c4', 1.46, y=MUR - 0.10, x0=-8.03, x1=8, z0=0.02, z1=4.3, jeu=0.07, varie=0.03, vernis=0.9, rug=0.14); plan(60, 16, 0, MUR - 0.13, 12.5, 90, m=_platre())
    b = boite(20, 0.34, 0.24, 0.05); poser(b, 0, MUR - 0.14, 4.54, m=texture('oak_veneer_01', '1k', 0.4, rug=0.5, teinte='#ffe9cc', rot=90, projection='BOX')); w = hasarder(texture('oak_veneer_01', '2k', 0.34, rug=0.42, teinte='#fff0d8', rot=90, projection='BOX')); lames(w, 60, lmin=60, lmax=70)
    pot(-4.5, 4.55, 0, 0.92, 1.5, '#c8643f', vernis=0.1, rug=0.7); random.seed(4); plante(-4.5, 4.55, 0.5, 1.45, '#c8643f', '#3f8f4c', 16); pot(4.45, 4.7, 0, 0.86, 1.9, '#f4efe4', vernis=0.8, rug=0.2)
    for i, (dx, a, k) in enumerate(((-0.35, -9, 0), (0.05, 3, 1), (0.42, 13, 2))): tube([(4.45 + dx, 4.7, 1.2), (4.45 + dx + math.sin(R(a)) * 2.6, 4.7, 3.7)], 0.085, M('#c9ced3', 0.25, metal=1.0)); q = boule(1, 48); poser(q, 4.45 + dx + math.sin(R(a)) * 3.0, 4.7, 4.1, 0, a, 0, (0.36, 0.12, 0.52), M(('#e2632f', '#2f8f83', '#f0b93a')[k], 0.3, 0.4))
    q = cylindre(0.5, 2.1, 0.12, 64); poser(q, 2.95, 5.0, 1.05, m=M('#7f8f2a', 0.12, 0.8, transmission=0.4)); q = cylindre(0.17, 0.8, 0.04, 48); poser(q, 2.95, 5.0, 2.45, m=M('#7f8f2a', 0.12, 0.8)); q = cylindre(0.2, 0.34, 0.05, 48); poser(q, 2.95, 5.0, 2.95, m=M('#d8b27a', 0.8)); ranger_decor('cuisine')
def decor_eau():
    from interieurs import carreaux, pot, plante, terrazzo
    plateau('#eef6ff', 0.62); fenetre_soleil(); Mx = T('#d2d2d2', 0.14, 0.9); random.seed(3); b0 = boite(1.0 - 0.05, 0.14, 1.0 - 0.05, 0.05, 3); b0.data.materials.append(Mx); b0.hide_render = True; plan(60, 30, 0, MUR + 0.04, 8, 90, m=M('#f4f4f0', 0.8))
    for i in range(-8, 9):
        for j in range(0, 12): o = bpy.data.objects.new('ca', b0.data); bpy.context.scene.collection.objects.link(o); o.location = (i * 1.0, MUR - 0.02, 0.5 + j); o.rotation_euler = (R(random.uniform(-.8, .8)), 0, R(random.uniform(-.8, .8))); q = o.modifiers.new('b', 'BEVEL'); q.width = 0.05; q.segments = 3
    t = boite(24, 34, 0.5, 0.05); poser(t, 0, MUR - 17, -0.25, m=terrazzo())
    q = rond([(0, 0), (0.70, 0), (0.76, 0.08), (0.76, 1.72), (0.62, 1.96), (0.24, 2.06), (0.22, 2.3), (0, 2.3)], 80, 5); poser(q, -4.35, 4.7, 0, m=M('#c98a3c', 0.10, 0.9, transmission=0.35)); q = cylindre(0.10, 0.6, 0.02, 32); poser(q, -4.35, 4.7, 2.5, m=M('#26262a', 0.3, 0.4)); q = boite(0.95, 0.26, 0.20, 0.06); poser(q, -4.12, 4.7, 2.86, m=M('#26262a', 0.3, 0.4)); q = boite(0.86, 0.02, 0.9, 0.0); poser(q, -4.35, 3.93, 0.98, m=M('#fbf7ee', 0.7))
    for k, (c, l) in enumerate((('#fbf7ee', 2.7), ('#f3d9c6', 2.6), ('#fbf7ee', 2.5))): b = boite(l, 2.0, 0.56, 0.24, 8); poser(b, 4.1, 4.4, 0.30 + 0.56 * k, rz=2 - 2 * k, m=M(c, 0.95, bosse=(45, 0.6)))
    random.seed(4); plante(4.2, 4.5, 1.9, 1.05, '#f4efe4', '#4b9a5a', 12); ranger_decor('eau')
def decor_atelier():
    en_place(clair=('pierre', '#77848c', '#c3cdd3', 0.5, 0.28), fonce=('pierre', '#77848c', '#c3cdd3', 0.5, 0.28))
    from interieurs import pot
    plateau('#fff2e0', 0.5); fenetre_soleil(); m = T('#cccccc', 0.55, 0.1, bosse=(6, 0.08)); x = -9.0; random.seed(6)
    while x < 9: b = boite(1.36, 0.3, 16, 0.05, 3); poser(b, x, MUR + 0.05, 8, m=m); x += 1.40
    plan(60, 30, 0, MUR + 0.2, 8, 90, m=M('#8f8579', 0.9)); w = hasarder(texture('plywood', '2k', 0.24, rug=0.55, teinte='#ffdcae', rot=0, projection='BOX')); lames(w, 2.3, ep=0.7, lmin=60, lmax=70, jeu=0.03, biseau=0.05); plan(60, 60, 0, MUR - 30, -0.3, m=M('#1a0f08', 0.95))
    q = cylindre(0.82, 1.9, 0.04, 96); poser(q, -4.4, 4.7, 0.95, m=ACIER(0.3, '#cfd4d8'))
    for dx, a, c, e in ((-0.4, -10, '#e2632f', 0.16), (0.0, 2, '#2f6fb0', 0.15), (0.35, 11, '#e2b02f', 0.13)): tube([(-4.4 + dx, 4.7, 1.0), (-4.4 + dx + 2.6 * math.sin(R(a)), 4.7, 3.6)], e, M(c, 0.35, 0.4)); tube([(-4.4 + dx + 2.6 * math.sin(R(a)), 4.7, 3.6), (-4.4 + dx + 3.0 * math.sin(R(a)), 4.7, 4.0)], e * 0.5, ACIER(0.3))
    q = rond([(0.55, -0.35), (1.0, -0.35), (1.02, 0.35), (0.55, 0.35), (0.55, -0.35)], 100, 4); poser(q, 4.2, 4.5, 0.36, m=M('#e6c26a', 0.5, 0.2)); q = rond([(0.55, -0.3), (0.95, -0.3), (0.97, 0.3), (0.55, 0.3), (0.55, -0.3)], 100, 4); poser(q, 4.3, 4.55, 1.02, m=M('#3d86c6', 0.45, 0.2)); q = cylindre(0.62, 2.1, 0.08, 96); poser(q, 2.75, 5.0, 1.05, m=M('#c8442f', 0.3, 0.6)); q = cylindre(0.5, 0.3, 0.12, 64); poser(q, 2.75, 5.0, 2.25, m=ACIER(0.3)); ranger_decor('atelier')
def decor_jardin():
    en_place(clair=('pierre', '#d8cab2', '#a8926c', 0.5, 0.3), fonce=('pierre', '#d8cab2', '#a8926c', 0.5, 0.3))
    from interieurs import pot, plante, feuillage
    plateau('#e9f4ff', 0.75, w=4.6); fenetre_soleil(cadre=None, feuilles=(((5.7, MUR, 5.6), 243, 10, 0.95), ((-5.9, 2.2, 0), 48, 9, 0.75), ((-5.8, MUR, 5.4), 28, 9, 0.8), ((5.9, -2.6, 0), 226, 9, 0.75))); m = T('#cfcfcf', 0.6, 0.05, bosse=(5, 0.12)); x = -9.0; random.seed(9)
    while x < 9: b = boite(1.62, 0.26, 9.4, 0.10, 4); poser(b, x, MUR + 0.05, 4.1, m=m); x += 1.70
    plan(60, 30, 0, MUR + 0.2, 8, 90, m=M('#dff0ff', 1.0, emission=1.4)); [feuillage(xx, MUR + 0.8, zz, rr, ['#5da04c', '#4f9446', '#79b85e', '#3f8443'], 90) for xx, zz, rr in ((-5.0, 10.1, 3.0), (5.2, 10.4, 3.2), (0.4, 10.9, 2.8))]
    w = hasarder(texture('oak_veneer_01', '2k', 0.30, rug=0.6, teinte='#fff4e4', rot=90, projection='BOX')); lames(w, 1.9, ep=0.4, lmin=60, lmax=70, jeu=0.10, biseau=0.05); plan(60, 60, 0, MUR - 30, -0.3, m=M('#1a0f08', 0.95)); pot(-4.4, 4.5, 0, 1.0, 1.5, '#c8643f', vernis=0.05, rug=0.8); random.seed(8); plante(-4.4, 4.5, 0.5, 1.35, '#c8643f', '#4f9a4c', 16); pot(4.5, 4.7, 0, 0.72, 1.1, '#d07a50', vernis=0.05, rug=0.8); pot(3.0, 4.9, 0, 0.62, 0.95, '#e2a47e', vernis=0.05, rug=0.8); random.seed(5); plante(4.5, 4.7, 0.35, 0.95, '#d07a50', '#6bb04f', 11); ranger_decor('jardin')
def decor_uni(): plateau('#fff4e4', 0.55); fenetre_soleil(); plan(60, 60, 0, MUR, 0, 90, m=_platre()); ranger_decor('uni')


if __name__ == '__main__':
    for a in sys.argv[1:]:
        try: globals()[a]()
        except Exception as e:
            import traceback; print('RATE', a, repr(e)[:300], traceback.format_exc()[-600:], flush=True)
