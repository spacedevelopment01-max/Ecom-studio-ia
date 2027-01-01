"""L'atelier 3D de Clap : fabrique une fois pour toutes les objets et les décors en vraie 3D (Blender, gratuit), livrés ensuite dans Clap
comme de simples images. Rien ici ne part chez les clients : seulement les images rangées dans kit/moteur/public/objets.
  pip install bpy          (le module Python de Blender, gratuit)
Les modèles et les matières photoréalistes viennent de Poly Haven (licence CC0 : libres pour tout usage)."""
import bpy, math, json, os, pathlib, subprocess, time, urllib.request, re
from mathutils import Vector
SP = pathlib.Path(os.environ.get('ATELIER', '/tmp/atelier3d')); RESERVE = SP / 'reserve'; RESERVE.mkdir(parents=True, exist_ok=True)
POLICES = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur' / 'public' / 'polices'
R = math.radians


def neuf(l, h, ech=96, transparent=True, rendu='Standard', contraste=None, expo=0.0):
    """une scène vide, à la taille voulue"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = max(12, round(ech * float(os.environ.get('QUALITE', '0.45')))); s.cycles.use_denoising = True
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.05; s.cycles.adaptive_min_samples = 12; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 2; s.cycles.use_light_tree = False; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False
    s.render.resolution_x = l; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.render.film_transparent = transparent
    s.view_settings.view_transform = rendu; s.view_settings.exposure = expo
    if contraste: s.view_settings.look = contraste
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; s.render.use_persistent_data = True
    w = bpy.data.worlds.new('monde'); s.world = w; w.use_nodes = True
    return s


def lin(c):
    """'#rrggbb' -> couleur linéaire"""
    if not isinstance(c, str): return tuple(c)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def ciel(c='#ffffff', force=0.6):
    n = bpy.context.scene.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*lin(c), 1); n.inputs[1].default_value = force


def matiere(nom='m', c='#ffffff', rug=0.4, vernis=0.0, metal=0.0, sousp=0.0, speculaire=0.5, emission=0.0, bosse=None, transmission=0.0):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    def e(k, v):
        if k in b.inputs: b.inputs[k].default_value = v
    e('Base Color', (*lin(c), 1)); e('Roughness', rug); e('Metallic', metal); e('Coat Weight', vernis); e('Coat Roughness', 0.12); e('Subsurface Weight', sousp); e('Specular IOR Level', speculaire); e('Transmission Weight', transmission)
    if emission: e('Emission Color', (*lin(c), 1)); e('Emission Strength', emission)
    if bosse:   # (échelle, force) : un grain très fin, pour que la matière ne soit pas en plastique parfait
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bosse[0]; n.inputs['Detail'].default_value = 6
        g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = bosse[1]; g.inputs['Distance'].default_value = 0.02; t.links.new(n.outputs[0], g.inputs['Height']); t.links.new(g.outputs[0], b.inputs['Normal'])
    return m


def poser(ob, x=0, y=0, z=0, rx=0, ry=0, rz=0, e=None, m=None):
    if ob.name not in bpy.context.scene.collection.all_objects: bpy.context.scene.collection.objects.link(ob)
    ob.location = (x, y, z); ob.rotation_euler = (R(rx), R(ry), R(rz))
    if e is not None: ob.scale = (e, e, e) if isinstance(e, (int, float)) else e
    if m is not None and hasattr(ob.data, 'materials'):
        if len(ob.data.materials): ob.data.materials[0] = m
        else: ob.data.materials.append(m)
    return ob


def aire(x, y, z, watts, taille, c='#ffffff', vers=(0, 0, 0), forme=None, taille_y=None):
    L = bpy.data.lights.new('aire', 'AREA'); L.energy = watts; L.size = taille; L.color = lin(c)
    if forme: L.shape = forme
    if taille_y: L.shape = 'RECTANGLE'; L.size_y = taille_y
    o = bpy.data.objects.new('aire', L); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z)
    o.rotation_euler = (Vector(vers) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o


def camera(x, y, z, vers=(0, 0, 0), focale=50, ortho=None, flou=None, dx=0.0, dy=0.0):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o
    o.location = (x, y, z); o.rotation_euler = (Vector(vers) - o.location).to_track_quat('-Z', 'Y').to_euler(); c.lens = focale; c.sensor_fit = 'HORIZONTAL'; c.shift_x = dx; c.shift_y = dy; c.clip_end = 5000
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    if flou: c.dof.use_dof = True; c.dof.focus_distance = flou[0]; c.dof.aperture_fstop = flou[1]
    return o


def dalle(l, h, r, ep=0.12, biseau=0.06, seg=12):
    """un rectangle arrondi épais, debout face à la caméra (axe -Y), aux arêtes douces ; dimensions finales l x h, épaisseur 2(ep+biseau)"""
    cu = bpy.data.curves.new('dalle', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep; cu.bevel_depth = biseau; cu.bevel_resolution = seg; cu.resolution_u = 1
    L, H, q = l / 2 - biseau, h / 2 - biseau, max(0.001, min(r - biseau, l / 2 - biseau, h / 2 - biseau)); P = []
    for cx, cy, a0 in ((L - q, H - q, 0), (-L + q, H - q, 90), (-L + q, -H + q, 180), (L - q, -H + q, 270)):
        for i in range(25): a = R(a0 + 90 * i / 24); P.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1); sp.use_cyclic_u = True
    for p, (x, y) in zip(sp.points, P): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('dalle', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); return o


def _contour(cx, cy, l, h, r):
    q = max(0.001, min(r, l / 2, h / 2)); P = []
    for x0, y0, a0 in ((cx + l / 2 - q, cy + h / 2 - q, 0), (cx - l / 2 + q, cy + h / 2 - q, 90), (cx - l / 2 + q, cy - h / 2 + q, 180), (cx + l / 2 - q, cy - h / 2 + q, 270)):
        for i in range(25): a = R(a0 + 90 * i / 24); P.append((x0 + q * math.cos(a), y0 + q * math.sin(a)))
    return P


def plaque(contours, ep=0.5, biseau=0.12, seg=8):
    """une plaque debout, face à la caméra, avec des trous aux bords arrondis : contours = [(cx, cy, l, h, r)…], le premier est le dehors, les autres des trous"""
    cu = bpy.data.curves.new('plaque', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep; cu.bevel_depth = biseau; cu.bevel_resolution = seg; cu.resolution_u = 1
    for i, (cx, cy, l, h, r) in enumerate(contours):
        d = -biseau if i == 0 else biseau; P = _contour(cx, cy, l + 2 * d, h + 2 * d, r + d); sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, P): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('plaque', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); return o


def creux(cx, cy, l, h, r, prof, y0=0.0, m=None, fond=True):
    """l'intérieur d'un trou : ses parois et son fond (vus de face), de la profondeur y0 à y0+prof"""
    P = _contour(cx, cy, l, h, r); n = len(P); V = [(x, y0, z) for x, z in P] + [(x, y0 + prof, z) for x, z in P]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if fond: F.append(tuple(range(n, 2 * n)))
    me = bpy.data.meshes.new('creux'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('creux', me); bpy.context.scene.collection.objects.link(o); biseauter(o, 0.10, 6)
    if m: o.data.materials.append(m)
    return o


def calques(sortie, groupes, ombre=None):
    """rend chaque groupe d'objets dans sa propre image transparente, les autres gardant leurs ombres et cachant ce qu'ils cachent (chaque groupe se colore ensuite à part)"""
    s = bpy.context.scene; tous = [o for g in groupes.values() for o in g]
    for nom, g in groupes.items():
        for o in tous: o.is_holdout = o not in g
        rendre(f'{sortie}-{nom}.png')
    for o in tous: o.is_holdout = False


def mot(texte, police='Lilita', ep=0.16, biseau=0.05, taille=1.0, serre=1.0):
    cu = bpy.data.curves.new('mot', 'FONT'); cu.body = texte; cu.extrude = ep; cu.bevel_depth = biseau; cu.bevel_resolution = 8; cu.size = taille; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = serre; cu.resolution_u = 24
    f = pathlib.Path(police) if '/' in str(police) else next(iter([*(RESERVE / 'polices').glob(police + '*'), *POLICES.glob(police + '*.ttf')]))
    cu.font = bpy.data.fonts.load(str(f)); o = bpy.data.objects.new('mot', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); return o


def lisse(ob, angle=40):
    for p in ob.data.polygons: p.use_smooth = True
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    try: bpy.ops.object.shade_auto_smooth(angle=R(angle))
    except Exception: pass
    ob.select_set(False); return ob


def biseauter(ob, l=0.05, seg=5):
    m = ob.modifiers.new('biseau', 'BEVEL'); m.width = l; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = R(35)
    for p in ob.data.polygons: p.use_smooth = True
    n = ob.modifiers.new('norm', 'WEIGHTED_NORMAL'); n.keep_sharp = True; return ob


def boite(l, p, h, biseau=0.04, seg=5):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (l, p, h); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return biseauter(o, biseau, seg) if biseau else o


def cylindre(r, h, biseau=0.04, cotes=128, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=cotes)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=cotes)
    o = bpy.context.object; return biseauter(o, biseau) if biseau else lisse(o)


def boule(r, seg=96):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2); return lisse(bpy.context.object, 180)


def tore(r, e):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=e, major_segments=160, minor_segments=40); return lisse(bpy.context.object, 180)


def tourner(profil, cotes=128):
    """un objet tourné : profil = [(rayon, hauteur), …]"""
    me = bpy.data.meshes.new('tour'); V, F = [], []; n = len(profil)
    for i in range(cotes):
        a = 2 * math.pi * i / cotes
        for r, z in profil: V.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(cotes):
        for j in range(n - 1): a, b = i * n + j, ((i + 1) % cotes) * n + j; F.append((a, b, b + 1, a + 1))
    me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('tour', me); bpy.context.scene.collection.objects.link(o); return lisse(o, 30)


def px(x, y, l=1080, h=1920):
    """un point de l'écran (1080 x 1920) dans le repère des scènes de face : 1 unité = 100 points"""
    return (x - l / 2) / 100, (h / 2 - y) / 100


def camera_face(l=1080, h=1920, marge=1.04, distance=24.0):
    """la caméra des scènes de face : dans le plan y = 0, 1 unité = 100 points de l'écran (marge : ce qui dépasse, pour les mouvements)"""
    s = bpy.context.scene; s.render.resolution_x = round(l * marge); s.render.resolution_y = round(h * marge); return camera(0, -distance, 0, (0, 0, 0), focale=36 * distance / (l * marge / 100))


def attrape_ombre(ob):
    ob.is_shadow_catcher = True; return ob


def plan(l, h, x=0, y=0, z=0, rx=0, ry=0, rz=0, m=None):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (l, h, 1); return poser(o, x, y, z, rx, ry, rz, (l, h, 1), m)


# ---------- la bibliothèque libre Poly Haven (CC0) ----------
def _json(u):
    f = RESERVE / (''.join(c if c.isalnum() else '_' for c in u)[-120:] + '.json')
    if not f.exists():
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'atelier-3d'}), timeout=60) as r: f.write_bytes(r.read())
    return json.loads(f.read_text())


def _prendre(u, f):
    f = pathlib.Path(f); f.parent.mkdir(parents=True, exist_ok=True)
    if not f.exists() or not f.stat().st_size: subprocess.run(['curl', '-sS', '-m', '120', '--retry', '3', '-L', '-A', 'atelier-3d', '-o', str(f), u], check=True)
    return f


def modele(nom, res='1k', x=0, y=0, z=0, rx=0, ry=0, rz=0, e=1.0, garder=None):
    """un modèle photoréaliste, posé dans la scène ; rend un repère (Empty) parent de toutes ses pièces"""
    d = _json(f'https://api.polyhaven.com/files/{nom}')['blend'][res]['blend']; D = RESERVE / 'modeles' / nom / res; f = _prendre(d['url'], D / f'{nom}.blend')
    for k, v in (d.get('include') or {}).items(): _prendre(v['url'], D / k)
    with bpy.data.libraries.load(str(f), link=False) as (a, b): b.objects = list(a.objects)
    s = bpy.context.scene; p = bpy.data.objects.new('repere-' + nom, None); s.collection.objects.link(p); L = [o for o in b.objects if o and o.type in ('MESH', 'EMPTY', 'CURVE') and (garder is None or garder(o.name))]
    for o in L:
        if o.name not in s.collection.all_objects: s.collection.objects.link(o)
    for o in L:
        if o.parent is None or o.parent not in L: o.parent = p
    for i in bpy.data.images:
        if i.filepath and i.filepath.startswith('//') and not i.packed_file:
            q = D / i.filepath[2:].replace('\\', '/')
            if q.exists(): i.filepath = str(q)
    p.location = (x, y, z); p.rotation_euler = (R(rx), R(ry), R(rz)); p.scale = (e, e, e); return p


# —— plus aucun bois (« Bois feutrine laine, je ne veux pas », retiré partout le 1er janvier 2027) ——
# Toute matière dont le nom dit « bois » est remplacée par celle que la scène a choisie avec en_place(…) : du marbre, de la
# laque ou du métal. Ainsi, même une scène écrite plus tard ne peut pas remettre du bois sans le vouloir.
BOIS = re.compile(r'veneer|wood|oak|walnut|plank|timber|cherry|parquet')
FONCES = re.compile(r'walnut|dark|cherry'); PLANCHES = re.compile(r'plank|timber|rough_wood|old_wooden')
EN_PLACE = {'clair': ('pierre', '#e9e1d4', '#b9a88c'), 'fonce': ('pierre', '#23292f', '#b79a66'), 'planche': ('pierre', '#b9b6ae', '#8e8a82')}
def en_place(**k): EN_PLACE.update(k)
def pierre(c='#efebe4', veine='#b5aea4', force=0.62, ech=0.42, rug=0.2, vernis=0.35, fin=0.016):
    """du marbre, calculé dans l'espace : il couvre n'importe quelle forme sans couture (ech = plus grand, veines plus serrées)"""
    m = bpy.data.materials.new('pierre'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; g = N('ShaderNodeNewGeometry')
    def vers(sx, sy, sz, rz, d=0.0):   # les veines courent en biais : l'espace est tourné, puis étiré dans leur sens
        a = N('ShaderNodeMapping'); a.inputs['Rotation'].default_value = (0.35, 0.25, rz); a.inputs['Location'].default_value = (d, d * .7, d * .3); L(g.outputs['Position'], a.inputs[0]); e = N('ShaderNodeMapping'); e.inputs['Scale'].default_value = (sx * ech, sy * ech, sz * ech); L(a.outputs[0], e.inputs[0]); return e.outputs[0]
    def bruit(v, s, d, r=0.55): n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; n.inputs['Roughness'].default_value = r; L(v, n.inputs['Vector']); return n
    def calc(op, a, x=0.0, serre=False):
        n = N('ShaderNodeMath'); n.operation = op; n.use_clamp = serre; L(a, n.inputs[0]); L(x, n.inputs[1]) if hasattr(x, 'links') else setattr(n.inputs[1], 'default_value', x); return n.outputs[0]
    def rampe(a, x0, x1, y0=0.0, y1=1.0):
        r = N('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
        for k, v in (('From Min', x0), ('From Max', x1), ('To Min', y0), ('To Max', y1)): r.inputs[k].default_value = v
        L(a, r.inputs[0]); return r.outputs[0]
    def fil(v, s, tord, e):   # un fil : là où le bruit passe par son milieu, tordu par un autre bruit
        w = bruit(v, s * 1.7, 4); k = N('ShaderNodeVectorMath'); k.operation = 'MULTIPLY_ADD'; L(w.outputs['Color'], k.inputs[0]); k.inputs[1].default_value = (tord,) * 3; L(v, k.inputs[2]); return rampe(calc('ABSOLUTE', calc('SUBTRACT', bruit(k.outputs[0], s, 2.2, 0.42).outputs[0], 0.5)), 0, e, 1, 0)
    A, B = vers(0.42, 1.5, 1.0, 0.62), vers(0.8, 2.3, 1.5, 0.95, 7.3); P = vers(1, 1, 1, 0.2, 3.1)
    v = calc('MAXIMUM', calc('MULTIPLY', fil(A, 1.0, 0.55, fin), rampe(bruit(P, 0.8, 2).outputs[0], 0.40, 0.62)), calc('MULTIPLY', fil(B, 1.9, 0.35, fin * 0.55), rampe(bruit(P, 1.5, 2).outputs[0], 0.46, 0.66, 0, 0.55)))
    nu = rampe(bruit(A, 1.2, 6, 0.6).outputs[0], 0.40, 0.74, 0, 0.24 * min(1, force * 1.6)); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin(c), 1); x.inputs[7].default_value = (*lin(veine), 1)
    L(calc('MAXIMUM', calc('MULTIPLY', v, force), nu), x.inputs[0]); L(x.outputs[2], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rug; b.inputs['Coat Weight'].default_value = vernis; b.inputs['Coat Roughness'].default_value = 0.08; return m
def laque(c='#f2eee6', rug=0.26, vernis=0.55): return matiere('laque', c, rug, vernis)
def laiton(c='#c99a4b', rug=0.27): return matiere('laiton', c, rug, metal=1.0, bosse=(38, 0.05))
def sans_bois(nom, teinte=None):
    d = EN_PLACE.get(nom) or EN_PLACE['planche' if PLANCHES.search(nom) else 'fonce' if FONCES.search(nom) else 'clair']
    if teinte and len(d) > 1 and d[0] != 'photo':   # deux planches de deux teintes restent deux pièces de deux nuances
        r = [int(teinte[i:i + 2], 16) for i in (1, 3, 5)]; k = min(1.04, max(0.88, 0.80 + 0.24 * sum(r) / 765)); d = (d[0], '#%02x%02x%02x' % tuple(min(255, round(int(d[1][i:i + 2], 16) * k)) for i in (1, 3, 5)), *d[2:])
    return {'pierre': pierre, 'laque': laque, 'laiton': laiton}[d[0]](*d[1:])


def texture(nom, res='2k', echelle=1.0, rug=None, teinte=None, relief=1.0, rot=0.0, projection='UV', bump=None):
    """une matière photoréaliste ; echelle = combien de fois elle se répète"""
    if BOIS.search(nom):
        d = EN_PLACE.get(nom)
        if not (d and d[0] == 'photo'): return sans_bois(nom, teinte)
        nom = d[1]; teinte = d[2] if len(d) > 2 else None; rug = d[3] if len(d) > 3 else rug
    J = _json(f'https://api.polyhaven.com/files/{nom}'); D = RESERVE / 'matieres' / nom
    def im(k, ext='jpg'):
        if k not in J: return None
        u = J[k][res][ext if ext in J[k][res] else list(J[k][res])[0]]['url']; return bpy.data.images.load(str(_prendre(u, D / u.rsplit('/', 1)[1])))
    m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
    co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle, echelle, echelle); mp.inputs['Rotation'].default_value = (0, 0, R(rot)); L(co.outputs['UV' if projection == 'UV' else 'Object'], mp.inputs[0])
    def tex(k, brut=False):
        i = im(k)
        if i is None: return None
        n = N('ShaderNodeTexImage'); n.image = i; L(mp.outputs[0], n.inputs[0])
        if projection == 'BOX': n.projection = 'BOX'; n.projection_blend = 0.25
        if brut: i.colorspace_settings.name = 'Non-Color'
        return n
    c = tex('Diffuse') or tex('diffuse') or tex('Color')
    if c:
        if teinte: mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L(c.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*lin(teinte), 1); L(mx.outputs[2], b.inputs['Base Color'])
        else: L(c.outputs[0], b.inputs['Base Color'])
    r = tex('Rough', True)
    if rug is not None: b.inputs['Roughness'].default_value = rug
    elif r: L(r.outputs[0], b.inputs['Roughness'])
    n = tex('nor_gl', True)
    if n: nm = N('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = relief; L(n.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal'])
    return m


def ambiance(nom, force=1.0, rot=0.0, res='1k'):
    """un vrai ciel ou un vrai studio photographié à 360° (HDRI, CC0)"""
    u = _json(f'https://api.polyhaven.com/files/{nom}')['hdri'][res]['hdr']['url']; f = _prendre(u, RESERVE / 'ciels' / u.rsplit('/', 1)[1]); w = bpy.context.scene.world; t = w.node_tree; b = t.nodes['Background']
    e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(str(f)); m = t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, R(rot)); c = t.nodes.new('ShaderNodeTexCoord')
    t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], b.inputs[0]); b.inputs[1].default_value = force


def rendre(sortie):
    s = bpy.context.scene; sortie = pathlib.Path(sortie); sortie.parent.mkdir(parents=True, exist_ok=True); s.render.filepath = str(sortie); t = time.time(); bpy.ops.render.render(write_still=True); print('RENDU', sortie.name, round(time.time() - t, 1), 's', flush=True)


# ---------- une pièce : son image en gris (la matière, la lumière, l'ombre) et son repérage (quelle partie prend quelle couleur) ----------
REPERES = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)]


def deux(sortie, groupes, fiche=None):
    """rend la pièce en gris (16 bits) puis son repérage ; groupes = [[objets de la couleur 0], [couleur 1], …] ; fiche : ce que le moteur doit savoir"""
    s = bpy.context.scene; s.render.image_settings.color_depth = '16'; rendre(f'{sortie}.png')
    E = []
    for c in REPERES:
        m = bpy.data.materials.new('rep'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); E.append(m)
    for i, g in enumerate(groupes):
        for ob in g:
            if not hasattr(ob.data, 'materials'): continue
            if not len(ob.data.materials): ob.data.materials.append(E[i])
            for sl in ob.material_slots: sl.link = 'OBJECT'; sl.material = E[i]
    for ob in s.objects:
        if ob.is_shadow_catcher: ob.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.exposure = 0; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.image_settings.color_depth = '8'
    if len(groupes) > 1: rendre(f'{sortie}-r.png')
    if fiche is not None: pathlib.Path(f'{sortie}.json').write_text(json.dumps(fiche))


def vue(p):
    """où tombe un point de la scène dans l'image, en points"""
    from bpy_extras.object_utils import world_to_camera_view as w
    s = bpy.context.scene; bpy.context.view_layer.update(); v = w(s, s.camera, Vector(p)); return round(v.x * s.render.resolution_x, 1), round((1 - v.y) * s.render.resolution_y, 1)


def face(l, h, y, cx=0.0, cz=0.0):
    """le rectangle (x, y, l, h) que prend à l'image la face avant d'une pièce"""
    a, b = vue((cx - l / 2, y, cz + h / 2)), vue((cx + l / 2, y, cz - h / 2)); return [a[0], a[1], round(b[0] - a[0], 1), round(b[1] - a[1], 1)]
