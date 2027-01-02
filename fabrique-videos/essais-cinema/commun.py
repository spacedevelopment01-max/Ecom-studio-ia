"""Le studio de cinéma des six essais (2 janvier 2027) : décor, caméra, calcul (Blender, gratuit), puis le « labo » : brume, pluie, embruns, étincelles, lumière qui déborde, couleurs de film, grain.
Rien ici n'est dans Clap."""
import bpy, bmesh, json, math, os, pathlib, random, sys, time, urllib.request
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
S = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad'); E = S / 'essais'; PI, TAU = math.pi, 2 * math.pi; D = bpy.data; IPS = 24
TAILLE = float(os.environ.get('TAILLE', 1)); L_, H_ = int(720 * TAILLE), int(1280 * TAILLE)
k01 = lambda t, a=0., b=1.: max(0., min(1., (t - a) / (b - a))); mel = lambda a, b, u: a + (b - a) * u
doux = lambda u: k01(u) ** 2 * (3 - 2 * k01(u)); sort = lambda u, p=3: 1 - (1 - k01(u)) ** p; entre = lambda u, p=3: k01(u) ** p
def lin(c): c = c.lstrip('#'); return tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(c[i:i + 2], 16) / 255) for i in (0, 2, 4))
def cle(t, K, lisse=True):
    """valeur au temps t d'une suite [(temps, valeur)] : courbe qui passe par tous les points, sans à-coup"""
    T = [k[0] for k in K]; V = [np.atleast_1d(np.array(k[1], float)) for k in K]
    if t <= T[0]: return V[0] if len(V[0]) > 1 else float(V[0][0])
    if t >= T[-1]: return V[-1] if len(V[-1]) > 1 else float(V[-1][0])
    i = max(j for j in range(len(T) - 1) if T[j] <= t); h = T[i + 1] - T[i]; u = (t - T[i]) / h
    def pente(j):
        if j == 0 or j == len(T) - 1: return 0 * V[0]
        a, b = (V[j] - V[j - 1]) / (T[j] - T[j - 1]), (V[j + 1] - V[j]) / (T[j + 1] - T[j]); return np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0)
    if not lisse: v = V[i] + (V[i + 1] - V[i]) * u
    else: v = (2 * u ** 3 - 3 * u ** 2 + 1) * V[i] + (u ** 3 - 2 * u ** 2 + u) * h * pente(i) + (3 * u ** 2 - 2 * u ** 3) * V[i + 1] + (u ** 3 - u ** 2) * h * pente(i + 1)
    return v if len(v) > 1 else float(v[0])
def tremble(t, a=1., g=0):
    """la main de l'opérateur : trois ondes lentes qui ne se répètent pas"""
    return np.array([sum(math.sin(t * f * TAU + p + g * 3.1 + k * 1.7) * q for f, p, q in ((.37, 0, .5), (.83, 2, .3), (1.9, 4, .13))) for k in range(3)]) * a
# ------------------------------------------------ scène
def neuf(ech=24, l=L_, h=H_, flou=True, vol=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = D.worlds.new('w'); s.world = w; w.use_nodes = True
    r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = l, h, 100, IPS; c = s.cycles; c.device = 'CPU'; c.samples = ech; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.adaptive_min_samples = 6
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 2; c.transparent_max_bounces = 12; c.volume_bounces = 0
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.blur_glossy = .6; r.use_persistent_data = True; r.use_motion_blur = flou; r.motion_blur_shutter = .5; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('FILS', '4'))
    s.view_layers[0].use_pass_z = True; r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; r.image_settings.exr_codec = 'DWAA'
    k = D.cameras.new('cam'); o = D.objects.new('cam', k); s.collection.objects.link(o); s.camera = o; k.sensor_fit = 'VERTICAL'; k.sensor_height = 24; k.clip_start, k.clip_end = .05, 20000; return s
def lie(o, p=None): bpy.context.scene.collection.objects.link(o); o.parent = p; return o
def filme(oeil, vers, focale=35, roulis=0., net=None, ouv=2.8):
    """place la caméra ; `net` : distance où c'est net (flou d'objectif ailleurs)"""
    o = bpy.context.scene.camera; a, b = Vector(oeil), Vector(vers); q = (b - a).to_track_quat('-Z', 'Y'); o.rotation_mode = 'QUATERNION'; o.location = a; o.rotation_quaternion = q @ Quaternion((0, 0, 1), roulis); o.data.lens = focale
    o.data.dof.use_dof = net is not None
    if net is not None: o.data.dof.focus_distance = net; o.data.dof.aperture_fstop = ouv
def telecharge(u, f):
    f = pathlib.Path(f)
    if not (f.exists() and f.stat().st_size > 0):
        f.parent.mkdir(parents=True, exist_ok=True); b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'atelier-3d'}), timeout=120).read(); q = f.with_suffix('.part'); q.write_bytes(b); q.rename(f)
    return f
def fiche(nom): return json.loads(telecharge(f'https://api.polyhaven.com/files/{nom}', E / 'ph' / f'{nom}.json').read_text())
def ciel(nom, force=1., rot=0., res='2k', teinte=None):
    u = fiche(nom)['hdri'][res]['hdr']['url']; f = telecharge(u, E / 'ph' / u.rsplit('/', 1)[1]); t = bpy.context.scene.world.node_tree; n = t.nodes.new; b = t.nodes['Background']; e = n('ShaderNodeTexEnvironment'); e.image = D.images.load(str(f)); m = n('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, math.radians(rot)); c = n('ShaderNodeTexCoord')
    t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); o = e.outputs[0]
    if teinte: x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*lin(teinte), 1); t.links.new(o, x.inputs[6]); o = x.outputs[2]
    t.links.new(o, b.inputs[0]); b.inputs[1].default_value = force; return b, m
def lampe(sorte, force, c='#ffffff', oeil=(0, 0, 10), vers=(0, 0, 0), taille=1., angle=None, cote=None):
    k = D.lights.new('l', sorte); k.energy = force; k.color = lin(c); o = lie(D.objects.new('l', k)); o.location = oeil; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(vers) - Vector(oeil)).to_track_quat('-Z', 'Y')
    if sorte == 'AREA':
        k.size = taille
        if cote: k.shape = 'RECTANGLE'; k.size_y = cote
    if sorte == 'SUN': k.angle = math.radians(angle or 1.)
    if sorte in ('POINT', 'SPOT'): k.shadow_soft_size = taille
    return o
# ------------------------------------------------ matières
def mat(nom, c='#808080', rug=.5, metal=0., **k):
    m = D.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*(lin(c) if isinstance(c, str) else c), 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    for q, v in k.items(): b.inputs[q.replace('_', ' ')].default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
    return m
def feu(nom, c, force):
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*(lin(c) if isinstance(c, str) else c), 1); e.inputs[1].default_value = force; t.links.new(e.outputs[0], [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0].inputs[0]); return m
def photo(nom, metres=2., res='2k', relief=1., teinte=None, sombre=1., rug=None, boite=True, bosse=0., mouille=0.):
    """une vraie matière photographiée (Poly Haven, libre de droits), posée à l'échelle sur n'importe quelle forme"""
    F = fiche(nom); m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; lk = t.links.new; b = t.nodes['Principled BSDF']; c = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / metres,) * 3; lk(c.outputs['Object' if boite else 'UV'], mp.inputs[0])
    def tx(k, lineaire):
        if k not in F: return None
        v = F[k][res]; v = v.get('jpg') or v.get('png'); f = telecharge(v['url'], E / 'ph' / v['url'].rsplit('/', 1)[1]); i = n('ShaderNodeTexImage'); i.image = D.images.load(str(f), check_existing=True); i.image.colorspace_settings.name = 'Non-Color' if lineaire else 'sRGB'
        if boite: i.projection = 'BOX'; i.projection_blend = .25
        lk(mp.outputs[0], i.inputs[0]); return i
    d = tx('Diffuse', False); o = d.outputs[0]; h = n('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = sombre; lk(o, h.inputs['Color']); o = h.outputs[0]
    if teinte: x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*lin(teinte), 1); lk(o, x.inputs[6]); o = x.outputs[2]
    lk(o, b.inputs['Base Color']); r = tx('Rough', True)
    if rug is not None: b.inputs['Roughness'].default_value = rug
    elif r:
        q = n('ShaderNodeMapRange'); q.inputs[3].default_value = 0.; q.inputs[4].default_value = 1 - mouille; lk(r.outputs[0], q.inputs[0]); lk(q.outputs[0], b.inputs['Roughness'])
    g = tx('nor_gl', True); z = None
    if g:
        # en projection « boîte », la photo des bosses ne tourne pas avec la face : on prend la hauteur quand elle existe
        dp = tx('Displacement', True) if boite else None
        if dp: z = n('ShaderNodeBump'); z.inputs['Strength'].default_value = min(1, relief); z.inputs['Distance'].default_value = metres * .03 * max(1, relief) + bosse; lk(dp.outputs[0], z.inputs['Height'])
        else: z = n('ShaderNodeNormalMap'); z.inputs['Strength'].default_value = relief; lk(g.outputs[0], z.inputs['Color'])
        lk(z.outputs[0], b.inputs['Normal'])
    return m
# ------------------------------------------------ formes
def objet(nom, V, F, m=None, parent=None, loc=(0, 0, 0), lisse=None):
    me = D.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); me.validate(); o = lie(D.objects.new(nom, me), parent); o.location = loc
    if m: me.materials.append(m)
    if lisse: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(lisse))
    return o
def grille(X, Y, Z, m, nom='g'):
    """une nappe de points (ny, nx) : le sol, la mer, un drap"""
    ny, nx = X.shape; me = D.meshes.new(nom); i = np.arange(nx * ny).reshape(ny, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4).astype(np.int32); me.vertices.add(nx * ny); me.loops.add(q.size); me.polygons.add(len(q))
    me.vertices.foreach_set('co', np.stack([X, Y, Z], -1).astype(np.float32).ravel()); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32)); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(m); return lie(D.objects.new(nom, me))
def bouge(o, P): o.data.vertices.foreach_set('co', P.astype(np.float32).ravel()); o.data.update()
def note(o, nom, v):
    """une valeur par point (écume, mouillé…), lue par la matière"""
    a = o.data.attributes.get(nom) or o.data.attributes.new(nom, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, np.float32).ravel())
def lit(m, nom): x = m.node_tree.nodes.new('ShaderNodeAttribute'); x.attribute_name = nom; return x.outputs['Fac']
def tourne(profil, cotes=64, m=None, nom='t', lisse=35, **k):
    """un profil (rayon, hauteur) qui tourne : tour, colonne, vase"""
    n = len(profil); a = np.arange(cotes) / cotes * TAU; V = [(r * math.cos(q), r * math.sin(q), z) for r, z in profil for q in a]; F = [(i * cotes + j, i * cotes + (j + 1) % cotes, (i + 1) * cotes + (j + 1) % cotes, (i + 1) * cotes + j) for i in range(n - 1) for j in range(cotes)]; return objet(nom, V, F, m, lisse=lisse, **k)
def cube(l, p, h, m=None, loc=(0, 0, 0), biseau=0., nom='c', rz=0., **k):
    """boîte posée sur son dessous"""
    x, y = l / 2, p / 2; o = objet(nom, [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, h), (x, -y, h), (x, y, h), (-x, y, h)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, loc=loc, **k); o.rotation_euler[2] = rz
    if biseau: b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 2; b.limit_method = 'NONE'
    return o
def copie(o, loc=None, rot=None, e=None, parent=None):
    c = D.objects.new(o.name, o.data); lie(c, parent)
    for q in o.modifiers:
        if q.type == 'BEVEL': b = c.modifiers.new('b', 'BEVEL'); b.width, b.segments = q.width, q.segments; b.limit_method = 'NONE'
    if loc is not None: c.location = loc
    if rot is not None: c.rotation_euler = rot
    if e is not None: c.scale = (e,) * 3 if np.isscalar(e) else e
    return c
def modele(nom, res='2k'):
    """un vrai modèle de Poly Haven (libre de droits) : rend la liste de ses objets"""
    F = fiche(nom)['blend'][res]['blend']; q = E / 'ph' / 'modeles' / nom; telecharge(F['url'], q / f'{nom}.blend')
    for k, v in F.get('include', {}).items(): telecharge(v['url'], q / k)
    with D.libraries.load(str(q / f'{nom}.blend')) as (a, b): b.objects = a.objects
    R = [o for o in b.objects if o and o.type == 'MESH']
    for o in b.objects:
        if o: lie(o, o.parent)
    bpy.context.view_layer.update(); return R
# ------------------------------------------------ calcul
def calcule(anim, images, dossier, t0=0.):
    s = bpy.context.scene; pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
    def suit(sc, *a): anim(sc.frame_current_final / IPS - t0)
    bpy.app.handlers.frame_change_pre.clear(); bpy.app.handlers.frame_change_pre.append(suit)
    for i in images:
        q = pathlib.Path(dossier) / f'{i:04d}.exr'
        if q.exists() and q.stat().st_size > 5000: continue
        t = time.time(); s.frame_set(i); s.render.filepath = str(q.with_suffix('.part.exr')); bpy.ops.render.render(write_still=True); q.with_suffix('.part.exr').rename(q); print(i, round(time.time() - t, 1), 's', flush=True)
def liste(a):
    """« 0,12,48 » ou « 0-359 » ou « 0-359/8 »"""
    R = []
    for x in a.split(','):
        if '-' in x: q, *p = x.split('/'); u, v = q.split('-'); R += range(int(u), int(v) + 1, int(p[0]) if p else 1)
        else: R.append(int(x))
    return R
