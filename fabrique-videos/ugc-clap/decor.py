"""Le décor de la vidéo « filmée au téléphone » de Clap : un vrai coin de bureau, en plein jour. Une seule grande photo par angle (Blender, gratuit), et sa
profondeur ; le mouvement de la main est refait ensuite par filme.py, qui pose les vrais écrans de Clap sur l'ordinateur et le téléphone.
  ATELIER=<réserve> python decor.py <angle> <sortie sans extension> [échelle %] [échantillons]      angles : large, pres, cote, tasse, tel, fin"""
import json, math, pathlib, re, sys, warnings; warnings.simplefilter('ignore')
sys.path[:0] = [str(pathlib.Path(__file__).resolve().parent.parent / d) for d in ('pub-clap', 'atelier3d')]
import bpy, numpy as np
from atelier import *
import scenes3d as P
from mathutils import Vector
MARGE = 1.25; L, H = 1080, 1920; DY = -.5   # l'ordinateur, le téléphone, la tasse et l'appareil sont avancés d'autant : l'écran penché ne touche pas les livres
def reglage(ech, pc):
    s = neuf(int(L * MARGE), int(H * MARGE), ech, False, 'AgX', 'AgX - Medium High Contrast', .35); s.cycles.samples = ech; s.cycles.adaptive_threshold = .03; s.render.resolution_percentage = pc; s.cycles.max_bounces = 6; s.cycles.use_light_tree = True; return s
def soleil():
    """le jour entre par une fenêtre à gauche, coupé par ses montants ; la pièce renvoie une lumière douce"""
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = 9.0; l.angle = R(.9); l.color = lin('#ffe9c9'); o = bpy.data.objects.new('soleil', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((1.0, .50, -.86)).to_track_quat('-Z', 'Y').to_euler()
    b = matiere('montant', '#f2f2f0', .5)
    for y in (-9.5, -4.6, .2, 5.0): poser(boite(.3, .45, 16, .03), -9, y, 6, m=b)
    for z in (3.6, 9.0, 14.0): poser(boite(.3, 16, .45, .03), -9, -2, z, m=b)
    for y, l_ in ((-16, 12.6), (12, 13.6)): poser(boite(.4, l_, 26, .03), -9, y, 6, m=b)
    aire(-8, -2, 6, 300, 7, '#dfeaff', (0, 0, 1), taille_y=9); aire(4, -8, 9, 110, 8, '#fff3e2', (0, 0, 0))
def tasse(x, y, z, c, cafe=True):
    p = brut_(tourner([(0, .0), (.36, .0), (.41, .04), (.43, .12), (.43, .92), (.415, .945), (.395, .92), (.39, .14), (.34, .09), (0, .085)]), matiere('tasse', c, .22, vernis=.7)); poser(p, x, y, z)
    a = tore(.27, .055); a.scale = (.8, 1, 1.05); a.rotation_euler = (R(90), 0, R(-28)); a.location = (x + .43 * math.cos(R(-28)), y + .43 * math.sin(R(-28)), z + .5); a.data.materials.clear(); a.data.materials.append(p.data.materials[0])
    if cafe: k = brut_(cylindre(.392, .02, .002), matiere('cafe', '#2a1408', .08, vernis=.8)); poser(k, x, y, z + .74)
def brut_(o, m): o.data.materials.clear(); o.data.materials.append(m); return o
def essaie(*a, **k):
    try: return modele(*a, **k)
    except Exception as x: print('absent', a[0], str(x)[:80])
def P_alu(p):
    for m in bpy.data.materials:   # un portable gris clair, comme on en voit partout
        if m.name.startswith(('alu', 'pave')): b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin('#c3c5c8' if m.name.startswith('alu') else '#b9bbbe'), 1); b.inputs['Roughness'].default_value = .36
def carnet(x, y):
    a = P.arrondi(1.48, 2.1, .13, .07, .012, matiere('couv', '#27406b', .55, bosse=(200, .03))); poser(a, x, y, .0, rz=13); b = P.arrondi(1.44, 2.06, .10, .05, .004, matiere('pages', '#f3eee2', .9)); poser(b, x + .02, y - .012, .014, rz=13)
    c = matiere('stylo', '#e9e9ea', .25, vernis=.5); k = brut_(cylindre(.045, 1.35, .012), c); k.rotation_euler = (R(90), 0, R(50)); k.location = (x - .25, y + .2, .178); q = brut_(cylindre(.047, .34, .012), matiere('bout', '#1c1d21', .3)); q.rotation_euler = (R(90), 0, R(50)); q.location = (x - .25 + .5 * math.sin(R(50)), y + .2 - .5 * math.cos(R(50)), .178)
def bureau():
    mur = matiere('peinture', '#ece7dc', .85, bosse=(26, .035)); laque = matiere('laque', '#e9e7e2', .30, vernis=.25, bosse=(300, .015))
    m = panneau_mur(mur); poser(boite(24, 7.4, .3, .05), 0, .6, -.15, m=laque)
    p, e, o = P.ordinateur(None, 112); p.location = (0, DY, 0); p.rotation_euler.z = R(-4); P_alu(p); noir = matiere('dalle', '#030405', .07, vernis=.5); o.data.materials.clear(); o.data.materials.append(noir)
    lum = o.copy(); lum.data = o.data.copy(); bpy.context.scene.collection.objects.link(lum); lum.data.materials.clear(); lum.data.materials.append(P.emission('halo', '#f3efe4', 1.0)); lum.location.y -= .002; lum.visible_camera = False; lum.visible_glossy = False
    tasse(2.45, -.55 + DY, 0, '#f4b81c')
    essaie('potted_plant_04', '1k', 3.3, 2.0, 0, rz=60, e=10); L_ = essaie('decorative_book_set_01', '1k', -2.55, 2.45, 0, rz=4, e=10); essaie('round_spectacles', '1k', -2.5, -.95 + DY, 0, rz=32, e=10); carnet(-2.75, -.55 + DY)
    for k, (x, z, c, r) in enumerate(((-1.6, 4.1, '#ffd84a', 3), (-.75, 4.25, '#9fd8c9', -4), (-1.25, 3.3, '#ffb3a7', 2))):   # trois petits papiers au mur
        q = plan(.76, .76, x, 3.33, z, rx=90, rz=0, m=matiere('papier%d' % k, c, .9)); q.rotation_euler.y = R(r)
    c = bpy.data.curves.new('fil', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .022; c.bevel_resolution = 6; s = c.splines.new('NURBS'); pts = [(-1.55, .75, .06), (-2.0, .8, .03), (-2.3, .35, .025), (-2.0, -.1, .025), (-2.5, -.35, .025), (-3.2, .6, .025), (-4.2, 1.4, .025), (-5.2, 3.0, .02)]; s.points.add(len(pts) - 1)
    for a, q in zip(s.points, pts): a.co = (q[0], q[1] + DY * (q[0] > -4), q[2], 1)
    s.use_endpoint_u = True; s.order_u = 4; f = bpy.data.objects.new('fil', c); bpy.context.scene.collection.objects.link(f); c.materials.append(matiere('gaine', '#f4f4f2', .5))
    return p, o
def panneau_mur(m): w = plan(34, 26, 0, 3.4, 8, rx=90, m=m); return w
def telephone():
    p, e, o = P.telephone(None); o.data.materials.clear(); o.data.materials.append(matiere('dalle2', '#030405', .06, vernis=.6)); return p, o
ANGLES = {   # d'où l'on filme, ce qu'on regarde, la focale (26 = le grand-angle d'un téléphone)
    'large': ((.95, -5.3, 3.9), (.12, .45, 1.05), 26), 'pres': ((-.5, -1.75, 2.45), (-.08, 1.0, 1.02), 26), 'cote': ((1.7, -2.6, 2.2), (.25, 1.0, 1.15), 26),
    'tasse': ((2.0, -3.3, 2.0), (2.25, .1, .60), 34), 'tel': ((.1, -3.3, 1.9), (.12, -.2, .72), 30), 'fin': ((-1.3, -4.6, 3.3), (.2, .5, 1.0), 26),
    'matin-large': ((.75, -5.7, 4.3), (.55, .55, .75), 26), 'matin-carnet': ((.95, -3.55, 3.2), (1.06, -1.35, .0), 28), 'matin-pres': ((-.45, -.85, 2.45), (-.97, 2.3, 1.05), 26), 'matin-croissant': ((3.45, -3.6, 1.95), (2.55, .45, .52), 32), 'matin-tel': ((1.75, -1.75, 1.75), (1.86, 1.35, .80), 34),
    'train-tel': ((1.62, -2.45, 1.42), (1.34, .10, 1.02), 38), 'train-large': ((1.25, -4.9, 2.75), (.42, .55, 1.62), 26), 'train-pres': ((-.45, -.85, 2.45), (-.97, 2.3, 1.05), 26),
    'soir-anneau': ((-.75, -4.9, 3.0), (-.95, .5, 2.62), 26), 'soir-tel': ((-.92, -2.95, 2.98), (-1.14, -.75, 2.74), 40), 'soir-ordi': ((1.0, -4.2, 3.2), (1.75, 1.6, 1.25), 26), 'soir-pres': ((1.35, -1.5, 2.45), (1.95, 1.7, 1.05), 26)}
def coins(o, l, h):
    """les quatre coins de l'écran dans la pièce : haut gauche, haut droite, bas droite, bas gauche"""
    bpy.context.view_layer.update(); return [list(o.matrix_world @ Vector(v)) for v in ((-l / 2, 0, h / 2), (l / 2, 0, h / 2), (l / 2, 0, -h / 2), (-l / 2, 0, -h / 2))]
def sphere(r): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=20, ring_count=12); return bpy.context.object
def soir():
    """le même coin, le soir, chez quelqu'un qui voudrait se lancer : un anneau de lumière, le téléphone prêt à filmer au milieu, une guirlande, l'ordinateur à côté"""
    mur = matiere('peinture_soir', '#75689c', .88, bosse=(26, .035)); laque = matiere('laque', '#ddd8cf', .32, vernis=.25, bosse=(300, .015)); panneau_mur(mur); poser(boite(24, 7.4, .3, .05), 0, .6, -.15, m=laque)
    p, e, o = P.ordinateur(None, 112); p.location = (2.05, .25, 0); p.rotation_euler.z = R(-13); P_alu(p); o.data.materials.clear(); o.data.materials.append(matiere('dalle', '#030405', .07, vernis=.5))
    lum = o.copy(); lum.data = o.data.copy(); bpy.context.scene.collection.objects.link(lum); lum.data.materials.clear(); lum.data.materials.append(P.emission('halo', '#f3efe4', 1.6)); lum.location.y -= .002; lum.visible_camera = False; lum.visible_glossy = False
    noir = matiere('support', '#1b1c20', .38); x, y, z = ANNEAU; a = tore(1.34, .15); a.rotation_euler = (R(90), 0, 0); a.location = (x, y + .10, z); a.data.materials.clear(); a.data.materials.append(noir)
    b = tore(1.34, .125); b.rotation_euler = (R(90), 0, 0); b.location = (x, y + .045, z); b.data.materials.clear(); b.data.materials.append(P.emission('anneau', '#ffeed6', 3.4))
    for m, r_ in ((cylindre(.055, z - 1.40, .01), None),): poser(brut_(m, noir), x, y + .16, (z - 1.40) / 2)
    poser(brut_(cylindre(.82, .09, .03), noir), x, y + .16, .045); k = brut_(cylindre(.04, 2.6, .01), noir); k.location = (x, y + .20, z); poser(k, x, y + .20, z)
    t, q = telephone(); t.rotation_euler = (R(-3), 0, 0); t.location = (x, y, z); 
    for k in (-1, 1): poser(boite(.07, .16, .30, .02), x + k * .405, y + .03, z - .1, m=noir)
    poser(boite(.80, .05, .16, .02), x, y + .13, z - .1, m=noir)
    rng = np.random.default_rng(4); c = bpy.data.curves.new('guirlande', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .012; s = c.splines.new('NURBS'); X = np.linspace(-6.5, 6.5, 40); Z = 5.35 - .55 * np.abs(np.sin(X * .62 + .5)); s.points.add(39)
    for u, (xx, zz) in zip(s.points, zip(X, Z)): u.co = (xx, 3.25, zz, 1)
    s.use_endpoint_u = True; f = bpy.data.objects.new('guirlande', c); bpy.context.scene.collection.objects.link(f); c.materials.append(noir); am = P.emission('ampoule', '#ff9c3f', 11)
    for xx, zz in zip(X[::2], Z[::2]): poser(brut_(sphere(.065), am), xx, 3.2, zz - .10)
    tasse(3.95, -.75, 0, '#e9e4da'); essaie('potted_plant_04', '1k', -3.25, 1.75, 0, rz=60, e=12); essaie('decorative_book_set_01', '1k', 4.75, 2.45, 0, rz=-3, e=10); essaie('Camera_01', '1k', -3.0, -.55, 0, rz=24, e=10)
    aire(-6.8, 1.0, 5.0, 520, 2.4, '#ffa95a', (-2.6, 3.4, 2.4)); aire(7, -3, 7, 170, 5, '#a9c2ff', (1, 1, 0)); aire(-1, -8, 7, 330, 7, '#ffdcb4', (0, 0, 1.5))
    return p, o, q
ANNEAU = (-1.15, -.75, 2.75)
def granito():
    """des éclats de pierre de toutes les tailles, noyés dans un ciment clair et polis"""
    n = 3072; rng = np.random.default_rng(4); im = np.empty((n, n, 3), np.float32); im[:] = lin('#eeebe3')[:3]; im *= 1 + .02 * rng.normal(size=(n, n, 1)); C = [np.array(lin(c)[:3]) for c in ('#b9b4aa', '#8d9a93', '#d8cfbd', '#c98f6d', '#6f7a76', '#d9b98a', '#f8f6f0')]
    for r0, r1, nb in ((44, 92, 170), (20, 44, 900), (7, 20, 5200)):
        for _ in range(nb):
            r = rng.uniform(r0, r1); cx, cy = rng.uniform(0, n, 2); q = rng.integers(4, 8); a = np.sort(rng.uniform(0, 6.28, q)); a = a + np.linspace(0, 6.28, q, endpoint=False); a = np.sort(a % 6.28); d = r * rng.uniform(.55, .95, q); w = int(r) + 2; x0, y0 = int(cx) - w, int(cy) - w
            if x0 < 0 or y0 < 0 or x0 + 2 * w >= n or y0 + 2 * w >= n: continue
            yy, xx = np.mgrid[0:2 * w, 0:2 * w]; xx = xx + x0 - cx; yy = yy + y0 - cy; m = np.full(xx.shape, 9.0)
            for t, h in zip(a, d): m = np.minimum(m, h - (xx * math.cos(t) + yy * math.sin(t)))
            m = np.minimum(m, r - np.hypot(xx, yy)); m = np.clip(m + .5, 0, 1)[..., None]; z = im[y0:y0 + 2 * w, x0:x0 + 2 * w]; z[:] = z * (1 - m) + m * C[rng.integers(len(C))] * rng.uniform(.88, 1.08)
    i = bpy.data.images.new('granito', n, n, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; B = np.ones((n, n, 4), np.float32); B[..., :3] = im; i.pixels.foreach_set(B.ravel()); i.update()
    m = matiere('granito', '#ffffff', .20, vernis=.25); t = m.node_tree; u, k = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeTexImage'); g = t.nodes.new('ShaderNodeMapping'); g.inputs['Scale'].default_value = (2.4, 1.8, 1); k.image = i; t.links.new(u.outputs['UV'], g.inputs[0]); t.links.new(g.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); return m
def alveoles():
    """la mie du croissant : des alvéoles étirées, aux parois claires"""
    m = matiere('mie', '#f2d49a', .85); t = m.node_tree; N, L = t.nodes.new, t.links.new; g = N('ShaderNodeNewGeometry'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (13, 13, 24); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 2.2; mx = N('ShaderNodeVectorMath'); mx.operation = 'ADD'
    v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 1.0; c = N('ShaderNodeValToRGB'); c.color_ramp.elements[0].position = .02; c.color_ramp.elements[0].color = (*lin('#fbe6b8')[:3], 1); c.color_ramp.elements[1].position = .34; c.color_ramp.elements[1].color = (*lin('#b9803c')[:3], 1); b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = .06; b.invert = True
    L(g.outputs['Position'], mp.inputs[0]); L(mp.outputs[0], no.inputs['Vector']); L(mp.outputs[0], mx.inputs[0]); L(no.outputs['Color'], mx.inputs[1]); L(mx.outputs[0], v.inputs['Vector']); L(v.outputs['Distance'], c.inputs[0]); L(v.outputs['Distance'], b.inputs['Height']); p = t.nodes['Principled BSDF']; L(c.outputs[0], p.inputs['Base Color']); L(b.outputs[0], p.inputs['Normal']); return m
def croquer(k, n, rng):
    """« n » bouchées dans le croissant : la mie apparaît, et des miettes tombent dans l'assiette ; à trois, il ne reste que les miettes"""
    if not k: return
    bpy.context.view_layer.update(); O = [o for o in bpy.data.objects if o.type == 'MESH' and (o.parent is k or (o.parent and o.parent.parent is k))]; croute = matiere('miette', '#c98a45', .8)
    for _ in range(n * 34):   # des éclats de croûte, minces et irréguliers
        a, r = rng.uniform(0, 6.28), .74 * math.sqrt(rng.uniform()); t = rng.uniform(.008, .024) * (1.9 if rng.uniform() < .12 else 1); me = bpy.data.meshes.new('eclat'); k_ = rng.integers(4, 7); an = np.sort(rng.uniform(0, 6.28, k_)); ry = rng.uniform(.6, 1.3, k_); me.from_pydata([(t * q * math.cos(b), t * q * math.sin(b), t * rng.uniform(-.25, .35)) for q, b in zip(ry, an)] + [(0, 0, t * .45), (0, 0, -t * .2)], [], [(i, (i + 1) % k_, k_) for i in range(k_)] + [((i + 1) % k_, i, k_ + 1) for i in range(k_)]); g = P.objet('eclat', me, croute); g.location = (ASSIETTE[0] + r * math.cos(a), ASSIETTE[1] + r * math.sin(a), .083)
    if n >= 3:
        for o in O: o.hide_render = True
        return
    mie = alveoles()
    for o in O:
        W = np.array([o.matrix_world @ v.co for v in o.data.vertices]); c = W.mean(0); _, _, V = np.linalg.svd(W[::7] - c, full_matrices=False); ax = V[0] * np.sign(-V[0][0]); u = (W - c) @ ax; lo, hi = u.min(), u.max(); lg = hi - lo
        for q in range(n):
            bord = hi - lg * (.30, .60)[q]
            for j in (-1, 0, 1):
                sect = W[np.abs(u - bord) < lg * .08].mean(0); d = np.cross(ax, (0, 0, 1)); d /= np.linalg.norm(d); b = sphere(1); b.data.materials.clear(); b.data.materials.append(mie); r = lg * .155; b.scale = (r, r, r * 1.5); b.location = Vector(sect + ax * (r * .78 + lg * .02 * abs(j)) + d * j * r * .80); bpy.context.view_layer.update()
                m = o.modifiers.new('b', 'BOOLEAN'); m.object = b; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'; b.hide_render = True; b.hide_set(True)
            # tout ce qui dépasse après la bouchée est mangé
            bx = boite(lg, lg, lg, 0); bx.data.materials.clear(); bx.data.materials.append(mie); bx.location = Vector(c + ax * (bord - 0 + lg * .16 + lg / 2)); bx.rotation_euler.z = math.atan2(ax[1], ax[0]); m = o.modifiers.new('b', 'BOOLEAN'); m.object = bx; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'; bx.hide_render = True
ASSIETTE = (3.12, -.62)
PAGE = (1.86, 2.52)   # la page du carnet, écrite au montage
def matin(bouchees=0):
    """le matin, dans la cuisine : le plan de travail en granito, les carreaux au mur, le petit déjeuner, un carnet ouvert et l'ordinateur qui travaille"""
    rng = np.random.default_rng(11); joint = matiere('joint', '#e8e4da', .9); w = plan(34, 26, 0, 3.52, 8, rx=90, m=joint); T = [matiere(f'carreau{k}', c, .10, vernis=.9, bosse=(3.2, .10)) for k, c in enumerate(('#8fb3a4', '#86ab9c', '#9abcac', '#7fa595'))]; G = [boite(.93, .10, .93, .03) for _ in T]
    for g, m in zip(G, T): g.data.materials.clear(); g.data.materials.append(m)
    for i in range(-9, 10):
        for j in range(9):
            g = G[rng.integers(4)]; o = g.copy(); bpy.context.scene.collection.objects.link(o); o.location = (i * .97 + .2, 3.46, .47 + j * .97); o.rotation_euler = [R(a) for a in rng.normal(0, .9, 3)]
    for g in G: g.location = (0, 40, 0)
    t = plan(12, 9, 0, -.6, 0, m=granito()); poser(boite(24, 8.6, .3, .04), 0, -.8, -.152, m=matiere('chant', '#efece6', .25))
    p, e, o = P.ordinateur(None, 112); p.location = (-1.0, .75, 0); p.rotation_euler.z = R(9); P_alu(p); o.data.materials.clear(); o.data.materials.append(matiere('dalle', '#030405', .07, vernis=.5))
    lum = o.copy(); lum.data = o.data.copy(); bpy.context.scene.collection.objects.link(lum); lum.data.materials.clear(); lum.data.materials.append(P.emission('halo', '#f3efe4', .8)); lum.location.y -= .002; lum.visible_camera = False; lum.visible_glossy = False
    # le carnet : la couverture, un bloc de pages, et la page du dessus (son écriture est posée au montage, à l'encre)
    rz = -9; x, y = 1.12, -1.95; a = P.arrondi(2.02, 2.70, .05, .09, .012, matiere('couv', '#e4573d', .5, bosse=(200, .03))); poser(a, x, y, 0, rz=rz); b = P.arrondi(1.94, 2.62, .13, .05, .006, matiere('pages', '#f6f3ea', .9)); poser(b, x, y, .05, rz=rz)
    q = P.panneau(*PAGE, matiere('page', '#f7f4ec', .92)); q.rotation_euler = (R(-90), 0, R(rz)); q.location = (x, y, .1835)
    s = matiere('spirale', '#c9ccd1', .25, metal=1.0); c_, s_ = math.cos(R(rz)), math.sin(R(rz))
    for k in range(13): u = -.84 + k * .14; h = tore(.075, .012); brut_(h, s); h.rotation_euler = (0, R(90), R(rz)); v = 1.30; h.location = (x + u * c_ - v * s_, y + u * s_ + v * c_, .115)
    f = matiere('feutre', '#1c1d21', .3); d = brut_(cylindre(.055, 1.35, .014), f); d.rotation_euler = (R(90), 0, R(-38)); d.location = (2.42, -2.35, .057); d = brut_(cylindre(.058, .42, .012), matiere('bague', '#ffd42e', .35)); d.rotation_euler = (R(90), 0, R(-38)); d.location = (2.42 + .43 * math.sin(R(-38)) * -1, -2.35 + .43 * math.cos(R(-38)), .06)
    # l'assiette et le croissant, le café, le bol de pommes où s'appuie le téléphone
    blanc = matiere('porcelaine', '#f6f5f1', .14, vernis=.9); a = brut_(tourner([(0, .0), (.62, .0), (.70, .03), (1.02, .12), (1.06, .15), (1.03, .16), (.70, .075), (0, .055)]), blanc); poser(a, *ASSIETTE, 0)
    croquer(essaie('croissant', '1k', ASSIETTE[0] - .02, ASSIETTE[1], .075, rz=205, e=13), bouchees, rng)
    tasse(3.75, 1.15, 0, '#e4573d'); g = brut_(tourner([(0, .0), (.42, .0), (.46, .05), (.86, .42), (1.02, .80), (.985, .82), (.80, .46), (.40, .12), (0, .10)]), matiere('gres', '#f1ead9', .35, vernis=.4, bosse=(40, .05))); poser(g, 2.05, 2.15, 0)
    for x, y, z, r in ((1.68, 2.05, .48, 20), (2.42, 2.0, .50, 130), (2.05, 2.55, .50, 250), (2.08, 2.12, .95, 70)): essaie('food_apple_01', '1k', x, y, z - .05, rz=r, e=8.5)
    t, q2 = telephone(); t.rotation_euler = (R(-15), 0, R(-7)); t.location = (1.82, 1.02, .80)
    essaie('potted_plant_04', '1k', -3.75, 2.2, 0, rz=60, e=11)
    return p, o, q2, q
def jour():
    """le grand soleil du matin, par la fenêtre de droite, coupé par ses montants et par un feuillage"""
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = 7.5; l.angle = R(1.0); l.color = lin('#ffe2b4'); o = bpy.data.objects.new('soleil', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((-1.0, .62, -.74)).to_track_quat('-Z', 'Y').to_euler(); b = matiere('montant', '#f2f2f0', .5)
    for y in (-11.5, -6.9, -2.2, 2.6): poser(boite(.3, .5, 16, .03), 9.5, y, 6, m=b)
    for z in (3.2, 7.6, 12.5): poser(boite(.3, 18, .5, .03), 9.5, -4, z, m=b)
    aire(8, -3, 6.5, 170, 7, '#fff0d8', (0, 0, .6), taille_y=8); aire(-6, -7, 8, 80, 8, '#dfeaff', (0, 0, .4)); aire(0, -9, 5, 40, 8, '#ffffff', (0, 1, 1))
def casque(x, y, rz, c):
    """un casque audio posé à plat : l'arceau rembourré et deux coques"""
    v = P.vide(x, y, 0, rz=rz); m, n = matiere('casque', c, .38, vernis=.35), matiere('mousse', '#26282d', .75); O = []
    cu = bpy.data.curves.new('arceau', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .075; cu.bevel_resolution = 8; sp = cu.splines.new('NURBS'); pts = [(-.78, -.30, .24), (-.80, .15, .22), (-.62, .72, .17), (0, 1.02, .13), (.62, .72, .17), (.80, .15, .22), (.78, -.30, .24)]; sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for a, q in zip(sp.points, pts): a.co = (*q, 1)
    o = bpy.data.objects.new('arceau', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m); o.scale = (1, 1, 1.0); O.append(o)
    for s_ in (-1, 1):
        for r_, h_, d_, k in ((.40, .17, .0, m), (.38, .16, -.13, n), (.25, .19, .015, matiere('rond', '#f4f1ea', .3))): q = brut_(cylindre(r_, h_, .05), k); q.rotation_euler = (0, R(90 - s_ * 62), 0); q.location = (s_ * (.80 + d_), -.42, .36 + d_ * .4); O.append(q)
    P.attacher(O, v); return v
def gobelet(x, y):
    """un café à emporter : le carton, son manchon jaune, le couvercle"""
    poser(brut_(tourner([(0, .0), (.30, .0), (.315, .02), (.415, 1.12), (.40, 1.13), (0, 1.12)]), matiere('carton', '#f3eee4', .55)), x, y, 0); poser(brut_(tourner([(.338, .26), (.35, .26), (.402, .84), (.390, .84)]), matiere('manchon', '#ffc91f', .6, bosse=(60, .03))), x, y, 0)
    poser(brut_(tourner([(.425, 1.09), (.445, 1.10), (.445, 1.15), (.41, 1.17), (.39, 1.27), (.36, 1.285), (.33, 1.25), (0, 1.25)]), matiere('couvercle', '#2a2c31', .35, vernis=.3)), x, y, 0)
def stratifie():
    """la tablette du train : un plastique bleu-gris très finement moucheté"""
    m = matiere('tablette', '#8fa4b0', .36, vernis=.22, bosse=(520, .02)); t = m.node_tree; N, L = t.nodes.new, t.links.new; g = N('ShaderNodeNewGeometry'); v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 26; c = N('ShaderNodeValToRGB'); c.color_ramp.interpolation = 'CONSTANT'; c.color_ramp.elements[0].color = (*lin('#8fa4b0')[:3], 1); c.color_ramp.elements[1].position = .80; c.color_ramp.elements[1].color = (*lin('#a9bac4')[:3], 1); e = c.color_ramp.elements.new(.93); e.color = (*lin('#6d8390')[:3], 1); L(g.outputs['Position'], v.inputs['Vector']); L(v.outputs['Color'], c.inputs[0]); L(c.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); return m
def train():
    """dans le train, à la table près de la fenêtre : dehors, rien (le vrai paysage est posé au montage, il défile)"""
    paroi = matiere('paroi', '#dcdad4', .48, bosse=(420, .02)); joint = matiere('gomme', '#15161a', .55); alu = matiere('profil', '#c5c8cc', .28, metal=1.0)
    T = [(-2.35, 5.0, 10.4, 7.9, .85), (9.75, 5.0, 10.4, 7.9, .85)]; w = plaque([(0, 4.0, 40, 14, .1), *T], .16, .07); w.data.materials.append(paroi); w.location.y = 3.55
    for cx, cz, l, h, r_ in T: g = plaque([(cx, cz, l + .12, h + .12, r_ + .06), (cx, cz, l - .30, h - .30, r_ - .15)], .05, .035); g.data.materials.append(joint); g.location.y = 3.44
    poser(boite(40, .34, .10, .04), 0, 3.24, .56, m=alu); fente = matiere('fente', '#3c3e43', .7)
    for k in range(-34, 35): poser(boite(.20, .05, .035, .015), k * .30, 3.31, .28, m=fente)
    # la patère sur le montant, entre les deux fenêtres
    poser(boite(.34, .08, .62, .05), 3.70, 3.30, 3.9, m=alu); q = brut_(cylindre(.07, .34, .03), alu); q.rotation_euler = (R(90), 0, 0); q.location = (3.70, 3.14, 4.0)
    t = P.arrondi(9.4, 7.2, .22, .55, .07, stratifie()); poser(t, .1, -.35, -.22); b = P.arrondi(9.52, 7.32, .12, .60, .05, matiere('chant', '#2b2f36', .6)); poser(b, .1, -.35, -.20)
    p, e, o = P.ordinateur(None, 112); p.location = (-1.0, .75, 0); p.rotation_euler.z = R(9); P_alu(p); o.data.materials.clear(); o.data.materials.append(matiere('dalle', '#030405', .07, vernis=.5))
    lum = o.copy(); lum.data = o.data.copy(); bpy.context.scene.collection.objects.link(lum); lum.data.materials.clear(); lum.data.materials.append(P.emission('halo', '#f3efe4', .8)); lum.location.y -= .002; lum.visible_camera = False; lum.visible_glossy = False
    # la tablette se replie : une charnière et un joint ; un billet et des lunettes posés là
    poser(boite(9.4, .035, .012, .004), .1, -2.02, .0, m=matiere('rainure', '#3a4046', .7)); [poser(boite(.42, .16, .02, .008), x, -2.02, .004, m=alu) for x in (-2.6, 2.7)]
    b = P.arrondi(1.55, .74, .006, .05, .002, matiere('billet', '#fbfaf5', .7)); poser(b, -.55, -1.42, .002, rz=-17); c_, s_ = math.cos(R(-17)), math.sin(R(-17)); v_ = lambda u, v: (-.55 + u * c_ - v * s_, -1.42 + u * s_ + v * c_)
    for u, v, l_, h_, k in ((-.60, 0, .24, .74, '#1f8a70'), (-.10, .20, .62, .10, '#23262b'), (-.16, .02, .50, .05, '#9aa0a6'), (-.20, -.10, .42, .05, '#9aa0a6'), (-.13, -.22, .56, .05, '#9aa0a6')): poser(boite(l_, h_, .004, .001), *v_(u, v), .008, rz=-17, m=matiere('encre' + k, k, .7))
    for i in range(6):
        for j in range(6):
            if (i * 7 + j * 5 + i * j) % 3 != 1: poser(boite(.052, .052, .004, .001), *v_(.42 + i * .055, -.14 + j * .055), .008, rz=-17, m=matiere('code', '#17181b', .7))
    essaie('round_spectacles', '1k', 1.35, -2.45, 0, rz=-24, e=9)
    gobelet(1.62, .78); t, q2 = telephone(); t.rotation_euler = (R(-15), 0, R(-5)); t.location = (1.34, .10, .80); casque(2.85, -.50, 24, '#ef6a50')
    return p, o, q2
def dehors():
    """le soleil arrive par la fenêtre, face à nous ; le grand ciel éclaire la table"""
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = 6.5; l.angle = R(1.2); l.color = lin('#ffeccb'); o = bpy.data.objects.new('soleil', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((-.62, -1.0, -.92)).to_track_quat('-Z', 'Y').to_euler()
    aire(-2, 10, 9, 1500, 14, '#d5e6ff', (0, 0, 1), taille_y=9); aire(2, -8, 7, 260, 8, '#fff4e6', (.5, 1, 1), taille_y=6)
def photo(angle, sortie, pc=100, ech=160):
    s = reglage(ech, pc)
    if angle.startswith('soir'): ambiance('brown_photostudio_02', .10, 120); p, o, q = soir(); E = {'ordi': coins(o, 3.02, 1.888), 'tel': coins(q, .705, 1.545)}
    elif angle.startswith('matin'): angle, _, nb = angle.partition(':'); ambiance('brown_photostudio_02', .30, 60); jour(); s.view_settings.exposure = .12; p, o, q, c = matin(int(nb or 0)); E = {'ordi': coins(o, 3.02, 1.888), 'tel': coins(q, .705, 1.545), 'carnet': coins(c, *PAGE)}
    elif angle.startswith('train'): ambiance('brown_photostudio_02', .30, 60); s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; dehors(); p, o, q = train(); E = {'ordi': coins(o, 3.02, 1.888), 'tel': coins(q, .705, 1.545)}
    else: ambiance('brown_photostudio_02', .55, 120); soleil(); p, o = bureau(); E = {'ordi': coins(o, 3.02, 1.888)}
    if angle == 'tel':
        t, q = telephone(); t.rotation_euler = (R(-14), 0, R(5)); t.location = (.12, -1.55 + DY, .79); E['tel'] = coins(q, .705, 1.545)
        so = P.arrondi(.62, .5, .06, .1, .02, matiere('socle', '#2a2b30', .4)); so.location = (.12, -1.45 + DY, 0); d = P.arrondi(.5, .9, .05, .1, .02, matiere('socle', '#2a2b30', .4)); d.rotation_euler = (R(76), 0, R(5)); d.location = (.10, -1.44 + DY, .42)
    pos, vers, foc = ANGLES[angle]; pos, vers = ((a, b + DY, c) for a, b, c in (pos, vers)); c = camera(*pos, vers=vers, focale=foc / MARGE); c.data.sensor_width = 36; c.data.sensor_fit = 'AUTO'
    d = (Vector(vers) - Vector(pos)).length; c.data.dof.use_dof = True; c.data.dof.focus_distance = d * {'tel': .55, 'soir-anneau': .78, 'matin-croissant': .60, 'soir-tel': .97, 'train-tel': .97}.get(angle, .92); c.data.dof.aperture_fstop = .9 if angle in ('tasse', 'tel', 'matin-croissant', 'train-tel') else 1.1 if angle == 'soir-anneau' else 1.6
    entier = pathlib.Path(re.sub(r'-[123]$', '-0', sortie) + '.png'); bout = angle == 'matin-croissant' and sortie[-2:] in ('-1', '-2', '-3') and entier.exists(); X0, X1, Y0, Y1 = .10, 1.0, .42, .78   # une bouchée de plus : on ne recalcule que l'assiette
    if bout: s.render.use_border = True; s.render.use_crop_to_border = False; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = X0, X1, 1 - Y1, 1 - Y0
    rendre(f'{sortie}.png'); bpy.context.view_layer.update(); M = np.array(c.matrix_world); s.render.use_border = False
    if bout:
        def lire(f): i = bpy.data.images.load(str(f)); i.colorspace_settings.name = 'Non-Color'; B = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(B); return i, B.reshape(i.size[1], i.size[0], 4)[::-1]
        (_, a), (i, b) = lire(entier), lire(f'{sortie}.png'); h, w = b.shape[:2]; assert a.shape == b.shape, 'refaire d’abord l’image entière'; y, x = np.mgrid[0:h, 0:w].astype(np.float32); k = np.clip(np.minimum(np.minimum(x - X0 * w - 3, y - Y0 * h - 3), Y1 * h - 3 - y) / 24, 0, 1)[..., None]; b = a * (1 - k) + b * k; b[..., 3] = 1; i.pixels.foreach_set(b[::-1].astype(np.float32).ravel()); i.update(); i.filepath_raw = f'{sortie}.png'; i.file_format = 'PNG'; i.save()
    # la profondeur : la même vue, chaque point peint de sa distance
    m = bpy.data.materials.new('z'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a, e, f = t.nodes.new('ShaderNodeCameraData'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs['View Z Depth'], e.inputs[0]); t.links.new(e.outputs[0], f.inputs[0])
    bpy.context.view_layer.material_override = m; c.data.dof.use_dof = False; s.cycles.samples = 1; s.cycles.use_denoising = False; s.cycles.max_bounces = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = f'{sortie}-z.exr'
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: l.hide_render = True
    lum = [o for o in bpy.data.objects if o.visible_camera is False]; [setattr(o, 'hide_render', True) for o in lum]
    bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f'{sortie}-z.exr'); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; z = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(z); z = z.reshape(h, w, 4)[::-1, :, 0]; z[z <= 0] = 8.5 if angle.startswith('train') else 60; np.save(f'{sortie}-z.npy', z.astype(np.float32)); pathlib.Path(f'{sortie}-z.exr').unlink()
    json.dump({'camera': M.tolist(), 'f': (foc / MARGE) / 36 * h, 'taille': [w, h], 'ecrans': E, **({'fenetre': True} if angle.startswith('train') else {})}, open(f'{sortie}.json', 'w')); print('profondeur', round(float(z.min()), 2), round(float(np.median(z)), 2))
if __name__ == '__main__': photo(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 100, int(sys.argv[4]) if len(sys.argv) > 4 else 160)
