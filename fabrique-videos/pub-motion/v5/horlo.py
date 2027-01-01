"""L'horlogerie du film « La montre » : matières précieuses, rouages, lumières de studio, caméra. Tout est modelé ici (Blender, gratuit)."""
import bpy, bmesh, json, math, os, pathlib, random, sys, time
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
PI, TAU = math.pi, 2 * math.pi; D = bpy.data; S = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad'); V = bool(os.environ.get('V')); IPS = 24; T = .375   # un temps de la musique (160 à la minute)
fmt = lambda h, v: v if V else h   # 16:9 ou 9:16
k01 = lambda t, a=0., b=1.: max(0., min(1., (t - a) / (b - a))); mel = lambda a, b, u: a + (b - a) * u
sort = lambda u, p=3: 1 - (1 - k01(u)) ** p; entre = lambda u, p=3: k01(u) ** p; doux = lambda u: k01(u) ** 2 * (3 - 2 * k01(u))
def ress(u, f=2.2, a=9): return 0. if u <= 0 else 1 - math.exp(-a * u) * math.cos(TAU * f * u)
def al(i, k=0, a=0., b=1.): x = math.sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453; return a + (b - a) * (x - math.floor(x))
def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.012, .010, .010, 1); return s
def lie(o): bpy.context.scene.collection.objects.link(o); return o
# ------------------------------------------------ matières
MAT = {}
def mat(nom, **k):
    if nom in MAT: return MAT[nom]
    m = D.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.distribution = 'GGX'
    for c, v in k.items(): b.inputs[c.replace('_', ' ')].default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
    MAT[nom] = m; return m
def matieres():
    MAT.clear(); mat('or', Base_Color=(1., .62, .26), Metallic=1., Roughness=.12); mat('orpoli', Base_Color=(1., .59, .22), Metallic=1., Roughness=.045); mat('orbrosse', Base_Color=(.95, .53, .20), Metallic=1., Roughness=.27, Anisotropic=.7)
    mat('orsatin', Base_Color=(1., .57, .19), Metallic=1., Roughness=.24); mat('rose', Base_Color=(.98, .46, .30), Metallic=1., Roughness=.14); mat('acier', Base_Color=(.60, .60, .63), Metallic=1., Roughness=.16); mat('acierbrosse', Base_Color=(.42, .42, .45), Metallic=1., Roughness=.30, Anisotropic=.6); mat('bleui', Base_Color=(.012, .05, .42), Metallic=1., Roughness=.13)
    mat('onyx', Base_Color=(.004, .004, .005), Roughness=.16, Specular_IOR_Level=.22); mat('laque', Base_Color=(.006, .005, .007), Roughness=.22, Specular_IOR_Level=.30); mat('ivoire', Base_Color=(.86, .80, .70), Roughness=.35)
    mat('rubis', Base_Color=(.62, .002, .03), Roughness=.03, Metallic=.35, Coat_Weight=1., Emission_Color=(.8, .0, .03), Emission_Strength=.10)
    # le cadran : noir profond, guilloché en rayons de soleil ; les traits accrochent la lumière quand elle tourne
    m = mat('cadran', Base_Color=(.030, .026, .030), Metallic=1., Roughness=.25); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; c = n('ShaderNodeTexCoord'); x = n('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Object'], x.inputs[0])
    N = 3072; q = (np.arange(N) + .5) / N * 4 - 2; X, Y = np.meshgrid(q, q); an, r = np.arctan2(Y, X), np.hypot(X, Y) + 1e-6; ph = 72 * an + 1.6 * np.sin(26 * r); co = .5 * np.cos(ph) * .022; ga, gr = co * 72 / r, co * 1.6 * 26 * np.cos(26 * r); gx, gy = gr * X / r - ga * Y / r, gr * Y / r + ga * X / r; k = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); im = D.images.new('guilloche', N, N); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.stack([-gx * k * .5 + .5, -gy * k * .5 + .5, k * .5 + .5, np.ones_like(k)], 2).astype(np.float32).ravel()); im.pack()
    mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.25, .25, 1); mp.inputs['Location'].default_value = (.5, .5, 0); t.links.new(c.outputs['Object'], mp.inputs[0]); it = n('ShaderNodeTexImage'); it.image = im; t.links.new(mp.outputs[0], it.inputs[0]); nm = n('ShaderNodeNormalMap'); nm.space = 'OBJECT'; nm.inputs[0].default_value = 1.; t.links.new(it.outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal']); t.nodes.remove(x)
    # la platine : perlage (petits cercles brossés) ; les ponts : rayures droites des manufactures
    m = mat('perlage', Base_Color=(.50, .48, .47), Metallic=1., Roughness=.24); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; c = n('ShaderNodeTexCoord'); vo = n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7.; vo.inputs['Randomness'].default_value = .12; vo.voronoi_dimensions = '2D'; t.links.new(c.outputs['Object'], vo.inputs['Vector'])
    bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .35; bu.inputs['Distance'].default_value = .03; q = n('ShaderNodeMath'); q.operation = 'SINE'; q2 = n('ShaderNodeMath'); q2.operation = 'MULTIPLY'; q2.inputs[1].default_value = 40.; t.links.new(vo.outputs['Distance'], q2.inputs[0]); t.links.new(q2.outputs[0], q.inputs[0]); t.links.new(q.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    m2 = m.copy(); m2.name = 'sombre'; m2.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.045, .042, .046, 1); MAT['sombre'] = m2
    m = mat('geneve', Base_Color=(.62, .60, .58), Metallic=1., Roughness=.20); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; c = n('ShaderNodeTexCoord'); wv = n('ShaderNodeTexWave'); wv.wave_profile = 'SAW'; wv.inputs['Scale'].default_value = 1.5; t.links.new(c.outputs['Object'], wv.inputs['Vector']); bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .30; bu.inputs['Distance'].default_value = .10; t.links.new(wv.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    # le verre : on voit au travers, seuls les reflets le dessinent (aucun grain à l'image)
    m = D.materials.new('verre'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; t.nodes.remove(t.nodes['Principled BSDF']); g = n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .015; tr = n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.97, .98, 1., 1); f = n('ShaderNodeFresnel'); f.inputs[0].default_value = 1.18; mx = n('ShaderNodeMixShader'); t.links.new(f.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(g.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); MAT['verre'] = m
def lumineux(nom, c, force):
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = force; t.links.new(e.outputs[0], [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0].inputs[0]); return m
CLIPS = S / 'v2/clips'
def film(nom, clip, force=1.0, a=0, z=None):
    """un écran qui joue une vraie vidéo de Clap : rend la matière et la fonction qui choisit l'image"""
    L = sorted((CLIPS / clip).glob('*.jpg'))[a:z]; m = lumineux(nom, (1, 1, 1), force); t = m.node_tree; e = [x for x in t.nodes if x.type == 'EMISSION'][0]; x = t.nodes.new('ShaderNodeTexImage'); x.extension = 'EXTEND'; u = t.nodes.new('ShaderNodeUVMap'); t.links.new(u.outputs[0], x.inputs[0]); t.links.new(x.outputs[0], e.inputs[0]); im = {}
    out = [q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'][0]; g = t.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .03; f = t.nodes.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.35; mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(f.outputs[0], mx.inputs[0]); t.links.new(e.outputs[0], mx.inputs[1]); t.links.new(g.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    def va(s):
        i = int(max(0, s) * 30) % len(L)
        if im.get('i') != i:
            v = im.get('im')
            x.image = D.images.load(str(L[i])); im['i'] = i; im['im'] = x.image
            if v: D.images.remove(v)
    va(0); return m, va
# ------------------------------------------------ formes
def lisse(me, angle=35):
    b = bmesh.new(); b.from_mesh(me); r = math.radians(angle)
    for f in b.faces: f.smooth = True
    for e in b.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > r: e.smooth = False
    b.to_mesh(me); b.free(); return me
def objet(nom, me, m=None, parent=None, loc=(0, 0, 0)):
    o = lie(D.objects.new(nom, me)); o.rotation_mode = 'XYZ'; o.location = loc
    if m: me.materials.clear(); me.materials.append(MAT[m] if isinstance(m, str) else m)
    if parent: o.parent = parent
    return o
def vide(nom='v', parent=None, loc=(0, 0, 0)): o = lie(D.objects.new(nom, None)); o.location = loc; o.parent = parent; return o
def decoupe(contours, ep, biseau=.01, seg=2, angle=35):
    """une plaque découpée (avec ses trous) aux arêtes biseautées ; le dessus est à z = +ep/2"""
    c = D.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.0005, ep / 2 - biseau); c.bevel_depth = biseau; c.bevel_resolution = seg - 1; c.offset = -biseau
    for P in contours:
        s = c.splines.new('POLY'); s.points.add(len(P) - 1); s.points.foreach_set('co', np.array([(x, y, 0, 1) for x, y in P], np.float32).ravel()); s.use_cyclic_u = True
    o = lie(D.objects.new('c', c)); dg = bpy.context.evaluated_depsgraph_get(); me = D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); D.curves.remove(c); return lisse(me, angle)
rond = lambda r, n=96, x=0., y=0.: [(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n)) for i in range(n)]
def secteur(r0, r1, a, b, w0=0., n=14):
    """un secteur d'anneau, dont les bords restent à distance w0 des rayons a et b"""
    e0, e1 = (math.asin(min(.9, w0 / r)) for r in (r0, r1)); return [(r1 * math.cos(q), r1 * math.sin(q)) for q in np.linspace(a + e1, b - e1, n)] + [(r0 * math.cos(q), r0 * math.sin(q)) for q in np.linspace(b - e0, a + e0, n)]
def roue(r, n, ep=.10, bras=5, moyeu=None, jante=.13, larg=.05, m='or', parent=None, loc=(0, 0, 0), axe=True, biseau=.010):
    """un rouage : r = rayon primitif, n = nombre de dents"""
    q = 2 * r / n; ra, rf, p = r + .85 * q, r - 1.05 * q, TAU / n; P = []
    for i in range(n):
        for a, z in ((-.30, rf), (-.23, r - .2 * q), (-.12, ra), (.12, ra), (.23, r - .2 * q), (.30, rf)): P.append((z * math.cos((i + a) * p), z * math.sin((i + a) * p)))
    moyeu = moyeu or .22 * r; C = [P, rond(moyeu * .30, 32)]
    if bras: C += [secteur(moyeu, rf - jante * r, TAU * i / bras, TAU * (i + 1) / bras, larg * r) for i in range(bras)]
    o = objet('roue', decoupe(C, ep, biseau), m, parent, loc); o['r'], o['n'] = r, n
    if axe: tour([(0, ep * 1.7), (moyeu * .16, ep * 1.7), (moyeu * .24, ep * 1.5), (moyeu * .28, ep * .9), (moyeu * .28, -ep * 1.4), (0, -ep * 1.4)], 24, 'acier', o); tour([(moyeu * .30, ep * .62), (moyeu * .42, ep * .80), (moyeu * .66, ep * .72), (moyeu * .74, ep * .45), (moyeu * .74, 0)], 36, 'rubis', o)
    return o
def tour(P, n=128, m='or', parent=None, loc=(0, 0, 0), ferme=False, angle=35):
    """une pièce tournée : P = le profil (rayon, hauteur)"""
    A = np.linspace(0, TAU, n, endpoint=False); k = len(P); vs = [(r * math.cos(a), r * math.sin(a), z) for a in A for r, z in P]; F = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k if ferme else k - 1)]
    me = D.meshes.new('tour'); me.from_pydata(vs, [], [f[::-1] for f in F] if False else F); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return objet('tour', lisse(me, angle), m, parent, loc)
def arrondi(P, r=.03, n=4):
    """adoucit les angles d'un profil"""
    Q = []; N = len(P)
    for i in range(N):
        a, b, c = (np.array(P[(i + d) % N], float) for d in (-1, 0, 1)); u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); e = min(r, lu * .45, lv * .45); p, q = b + u / lu * e, b + v / lv * e
        for s in np.linspace(0, 1, n + 1): Q.append(tuple((1 - s) ** 2 * p + 2 * s * (1 - s) * b + s * s * q))
    return Q
anneau = lambda r0, r1, z0, z1, m='or', parent=None, loc=(0, 0, 0), b=.03, n=160: tour(arrondi([(r0, z0), (r1, z0), (r1, z1), (r0, z1)], b), n, m, parent, loc, True, 50)
def dalle(l, h, ep, r=.1, b=.02, m='onyx', parent=None, loc=(0, 0, 0)):
    P = [(cx + r * math.cos(math.radians(a0 + 9 * k)), cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]; return objet('dalle', decoupe([P], ep, b, 3, 50), m, parent, loc)
def ecran(l, h, r, matiere, parent=None, loc=(0, 0, 0), vu=(0., 1.)):
    """une vitre qui porte une image, coins ronds, posée à plat (haut de l'image vers +y)"""
    P = [(cx + r * math.cos(math.radians(a0 + 9 * k)), cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]; me = D.meshes.new('ecran'); me.from_pydata([(x, y, 0) for x, y in P], [], [list(range(len(P)))]); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array([(x / l + .5, vu[0] + (y / h + .5) * (vu[1] - vu[0])) for x, y in P], np.float32).ravel()); return objet('ecran', me, matiere, parent, loc)
def facettes(l, L, h, m='orpoli', parent=None, loc=(0, 0, 0), pointe=0.):
    """un index ou une aiguille en toit : une arête au milieu, deux faces qui prennent la lumière ; part de l'origine vers +y"""
    w = l / 2; me = D.meshes.new('f'); q = L * pointe; vs = [(-w, 0, 0), (w, 0, 0), (w, L - q, 0), (0, L, 0), (-w, L - q, 0), (0, 0 if not pointe else 0, h), (0, L if pointe else L, h * (.25 if pointe else 1))]; me.from_pydata(vs, [], [(0, 5, 6, 3, 4), (5, 1, 2, 3, 6), (0, 1, 5), (0, 4, 3, 2, 1)]); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return objet('f', me, m, parent, loc)
def texte(s, taille=1., ep=.05, biseau=.008, pol='bodoni-moda-800', m='orpoli', parent=None, loc=(0, 0, 0), al_='CENTER'):
    c = D.curves.new('t', 'FONT'); c.body = s; c.size = taille; c.extrude = ep / 2; c.bevel_depth = biseau; c.bevel_resolution = 2; c.align_x = al_; c.align_y = 'CENTER'; c.font = D.fonts.load(str(S / f'v5/pol/{pol}.ttf'), check_existing=True); o = lie(D.objects.new('t', c)); dg = bpy.context.evaluated_depsgraph_get(); me = D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); return objet('texte', lisse(me, 30), m, parent, loc)
def fil(P, r=.01, m='bleui', parent=None, loc=(0, 0, 0), ferme=False, larg=None):
    """un fil métallique qui suit des points ; larg = un ruban plat (le spiral d'une montre)"""
    c = D.curves.new('fil', 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY'); s.points.add(len(P) - 1); s.points.foreach_set('co', np.array([(*p, 1) for p in P], np.float32).ravel()); s.use_cyclic_u = ferme; s.use_smooth = True
    if larg: c.extrude = larg; c.bevel_depth = r
    else: c.bevel_depth = r; c.bevel_resolution = 3
    o = lie(D.objects.new('fil', c)); o.parent = parent; o.location = loc; c.materials.append(MAT[m] if isinstance(m, str) else m); return o
# ------------------------------------------------ lumière et caméra
def boite(loc, vers, l, h, w, c=(1, .95, .88), degrade=True, parent=None):
    """une boîte à lumière de studio : son reflet s'estompe sur les bords, comme sur une photo de bijou"""
    a = D.lights.new('boite', 'AREA'); a.shape = 'RECTANGLE'; a.size = l; a.size_y = h; a.energy = w; a.color = c; o = lie(D.objects.new('boite', a)); o.location = loc; o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.parent = parent
    if degrade:
        a.use_nodes = True; t = a.node_tree; n = t.nodes.new; e = [x for x in t.nodes if x.type == 'EMISSION'][0]; g = n('ShaderNodeNewGeometry'); x = n('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Parametric'], x.inputs[0]); R = []
        for i in (0, 1):
            q = n('ShaderNodeMath'); q.operation = 'SINE'; p = n('ShaderNodeMath'); p.operation = 'MULTIPLY'; p.inputs[1].default_value = PI; t.links.new(x.outputs[i], p.inputs[0]); t.links.new(p.outputs[0], q.inputs[0]); R.append(q.outputs[0])
        m = n('ShaderNodeMath'); m.operation = 'MULTIPLY'; t.links.new(R[0], m.inputs[0]); t.links.new(R[1], m.inputs[1]); f = n('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = 2.2; t.links.new(m.outputs[0], f.inputs[0]); t.links.new(f.outputs[0], e.inputs[1])
    return o
def vise(o, loc, cible, roulis=0.):
    q = (Vector(cible) - Vector(loc)).to_track_quat('-Z', 'Y'); o.location = loc; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q @ Quaternion((0, 0, 1), roulis)
def plateau(fond=(.010, .008, .009), force=1., teinte=1.):
    """le plateau d'un photographe de bijoux, peint sur une sphère : de grandes boîtes douces, des lames fines, du noir entre les deux (c'est le noir qui dessine le métal). On le fait tourner autour de l'objet."""
    L, H = 1024, 512; y, x = np.mgrid[0:H, 0:L]; la, lo = (y + .5) / H * PI - PI / 2, (x + .5) / L * TAU - PI; I = np.zeros((H, L, 3), np.float32); ch = np.array((1., .80, .58)); bl = np.array((1., .95, .88)); fr = np.array((.62, .78, 1.))
    I += (.055 * np.exp(-((la - .05) / .55) ** 2) + .012)[..., None] * ch
    def b(lo0, la0, l, h, v, c, d=.35):
        u = (lo - lo0 + PI) % TAU - PI; m = lambda q, w: np.clip((w - np.abs(q)) / (w * d), 0, 1); k = m(u * np.cos(la0), l / 2) * m(la - la0, h / 2); k = k * k * (3 - 2 * k); I[:] += (k * v * (.55 + .45 * np.clip((la - la0) / h + .5, 0, 1)))[..., None] * c
    b(-2.2, .95, 1.5, .55, 7.5, bl, .8); b(.9, 1.05, 1.0, .5, 5.5, ch, .8); b(-.4, .42, .16, .75, 13, bl, .5); b(1.9, .38, .55, .55, 4.2, ch, .9); b(2.75, .30, .10, .9, 11, bl, .5); b(-1.25, .22, .9, .12, 6., fr, .6); b(-2.9, -.25, .8, .35, 1.3, ch, .9); b(.35, -.35, 1.4, .25, .9, ch, .9); z_ = np.clip((la - .92) / .62, 0, 1); I += ((z_ * z_ * (3 - 2 * z_)) * 1.7)[..., None] * bl
    im = D.images.new('plateau', L, H, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(np.concatenate([I * force, np.ones((H, L, 1), np.float32)], 2).astype(np.float32).ravel()); im.pack()
    t = bpy.context.scene.world.node_tree; n = t.nodes.new; o = [q for q in t.nodes if q.type == 'OUTPUT_WORLD'][0]; b0 = t.nodes['Background']; c = n('ShaderNodeTexCoord'); m = n('ShaderNodeMapping'); m.vector_type = 'TEXTURE'; e = n('ShaderNodeTexEnvironment'); e.image = im; e.interpolation = 'Cubic'; t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], b0.inputs[0]); b0.inputs[1].default_value = 1.
    n2 = n('ShaderNodeBackground'); n2.inputs[0].default_value = (*fond, 1); lp = n('ShaderNodeLightPath'); mx = n('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); t.links.new(b0.outputs[0], mx.inputs[1]); t.links.new(n2.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); bpy.context.scene.world.cycles.sampling_method = 'MANUAL'; bpy.context.scene.world.cycles.sample_map_resolution = 512
    def tourne(z=0., debout=False): m.inputs['Rotation'].default_value = (PI / 2 - .42, -z, 0) if debout else (0, 0, z)   # debout : la lumière du dessus passe devant l'objet
    return tourne
def camera(focale=50, ouv=0.):
    c = D.cameras.new('cam'); c.lens = focale; c.sensor_width = c.sensor_height = 36; c.sensor_fit = 'HORIZONTAL' if not V else 'VERTICAL'; c.clip_start = .01; c.clip_end = 400; o = lie(D.objects.new('cam', c)); bpy.context.scene.camera = o; c.dof.use_dof = ouv > 0; c.dof.aperture_fstop = ouv or 8; c.dof.aperture_blades = 0
    def pose(loc, cible, roulis=0., foc=None, net=None, f=None, dec=(0, 0)):
        c.shift_x, c.shift_y = dec
        vise(o, loc, cible, roulis); c.dof.focus_distance = (Vector(net if net is not None else cible) - Vector(loc)).length
        if foc: c.lens = foc
        if f: c.dof.aperture_fstop = f
    return pose
def poussiere(n, taille, m='orpoli', graine=1):
    """une nuée de paillettes : une seule forme, dont on déplace chaque grain"""
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=1, radius=1.); vb = np.array([v.co[:] for v in b.verts]); fb = np.array([[v.index for v in f.verts] for f in b.faces]); b.free(); g = np.random.default_rng(graine); s = taille * g.uniform(.4, 1.6, n); k = len(vb); me = D.meshes.new('p'); me.from_pydata([(0, 0, 0)] * (n * k), [], (fb[None] + k * np.arange(n)[:, None, None]).reshape(-1, 3).tolist()); o = objet('poussiere', me, m)
    def va(P, ech=1.): me.vertices.foreach_set('co', (P[:, None] + vb[None] * (s * ech)[:, None, None]).astype(np.float32).ravel()); me.update()
    return o, va, g
# ------------------------------------------------ calcul
def reglage(ech=8, pc=100, flou=True, expo=0., fil_=False):
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = (1080, 1920) if V else (1920, 1080); r.resolution_percentage = pc; r.fps = IPS; c = s.cycles; c.device = 'CPU'; c.samples = ech; c.use_adaptive_sampling = True; c.adaptive_threshold = .08; c.adaptive_min_samples = 4; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 5; c.diffuse_bounces = 1; c.glossy_bounces = 4; c.transmission_bounces = 4; c.transparent_max_bounces = 12; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 0; c.blur_glossy = .3; c.use_light_tree = False; r.use_persistent_data = True; r.use_motion_blur = flou; r.motion_blur_shutter = .5
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = expo; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 95; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('FILS', '4')); return s
def calcule(anim, images, dossier, t0=0.):
    """anim(t) pose toute la scène ; le flou de mouvement vient du même anim, appelé entre deux images"""
    s = bpy.context.scene; pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
    def suit(sc, *a): anim(sc.frame_current_final / IPS - t0)
    bpy.app.handlers.frame_change_pre.clear(); bpy.app.handlers.frame_change_pre.append(suit)
    for i in images:
        q = pathlib.Path(dossier) / f'{i:04d}.jpg'
        if q.exists() and q.stat().st_size > 5000: continue
        t = time.time(); s.frame_set(i); s.render.filepath = str(q); bpy.ops.render.render(write_still=True); print(i, round(time.time() - t, 1), 's', flush=True)
