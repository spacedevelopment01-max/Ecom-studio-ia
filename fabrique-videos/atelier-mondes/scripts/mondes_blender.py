"""Clap « Mondes étranges » — le rendu dans Blender (de 3.6 à 5.x), piloté par Python.

  blender -b -P mondes_blender.py -- --donnees donnees --sortie images --qualite final
  blender -b -P mondes_blender.py -- --donnees donnees --sortie apercu --qualite apercu --pas 2
  blender -b -P mondes_blender.py -- --donnees donnees --sortie essais --qualite final --images 120,300,600

Lit donnees/scene.json (calculé par prep/preparer.py : le monde, la caméra, le corps image par image) et les textures,
construit la scène (béton, ciel laiteux, brouillard, soleil et ombres, couloir, porte éclairée, le corps avec ses bras,
ses mains gantées et ses jambes), puis rend les images en PNG (image_0000.png…). Le montage (textes, son) se fait
ensuite avec monter_blender.py, dans Blender aussi.
Aucun service payant, aucun modèle téléchargé : tout est fabriqué ici.
"""
import bpy, bmesh, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# ------------------------------------------------------------------ arguments
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(nom, defaut=None):
    return argv[argv.index(nom) + 1] if nom in argv else defaut
ICI = os.path.dirname(os.path.abspath(__file__))
DONNEES = os.path.abspath(arg('--donnees', os.path.join(ICI, 'donnees')))
SORTIE = os.path.abspath(arg('--sortie', os.path.join(ICI, 'images')))
QUALITE = arg('--qualite', 'final')
PAS = int(arg('--pas', '1'))
ECH = arg('--echantillons')
SANS_CORPS = '--sans-corps' in argv
GPU = arg('--gpu', 'auto')            # auto, non
FLOU = arg('--flou', 'oui')           # flou de mouvement

S = json.load(open(os.path.join(DONNEES, 'scene.json'), encoding='utf-8'))
FPS = S['fps']; N = S['images']
VERSION = bpy.app.version


def lin(c): return [x ** 2.2 for x in c]


# ------------------------------------------------------------------ petits outils, sûrs d'une version à l'autre
def entree(noeud, *noms):
    for n in noms:
        if n in noeud.inputs: return noeud.inputs[n]
    raise KeyError(f'{noeud.name} : aucune entrée parmi {noms}')


def sortie_(noeud, *noms):
    for n in noms:
        if n in noeud.outputs: return noeud.outputs[n]
    return noeud.outputs[0]


def materiau(nom):
    m = bpy.data.materials.new(nom)
    try:
        if not m.use_nodes: m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return m, nt


def noeud(nt, type_, **kw):
    n = nt.nodes.new(type_)
    for k, v in kw.items():
        if k == 'op': n.operation = v
        elif k == 'blend': n.blend_type = v
        elif k == 'dt': n.data_type = v
        else: setattr(n, k, v)
    return n


def lien(nt, a, b): nt.links.new(a, b)


def math_(nt, op, a, b=None, val=None):
    n = noeud(nt, 'ShaderNodeMath', op=op)
    if isinstance(a, (int, float)): n.inputs[0].default_value = a
    else: lien(nt, a, n.inputs[0])
    if b is not None:
        if isinstance(b, (int, float)): n.inputs[1].default_value = b
        else: lien(nt, b, n.inputs[1])
    return n.outputs[0]


def principled(nt, couleur=None, rugosite=0.8, speculaire=0.3):
    b = noeud(nt, 'ShaderNodeBsdfPrincipled')
    if couleur is not None: entree(b, 'Base Color').default_value = (*couleur, 1)
    entree(b, 'Roughness').default_value = rugosite
    try: entree(b, 'Specular IOR Level', 'Specular').default_value = speculaire
    except KeyError: pass
    return b


def rampe(nt, stops, entree_=None):
    r = noeud(nt, 'ShaderNodeValToRGB')
    el = r.color_ramp.elements
    while len(el) > 1: el.remove(el[-1])
    for i, (p, c) in enumerate(stops):
        e = el[0] if i == 0 else el.new(p)
        e.position = p; e.color = (*c, 1) if len(c) == 3 else c
    if entree_ is not None: lien(nt, entree_, r.inputs[0])
    return r


def fcurves_de(obj):
    ad = obj.animation_data; act = ad.action
    if hasattr(act, 'layers') and len(act.layers) and hasattr(ad, 'action_slot'):
        return act.layers[0].strips[0].channelbag(ad.action_slot).fcurves
    return act.fcurves


def cles(obj, chemins, valeurs, debut=0):
    """pose une clé par image pour chaque (chemin, indice) ; valeurs[chemin] = tableau (images × composantes)"""
    for ch in chemins: obj.keyframe_insert(data_path=ch, frame=debut)
    fcs = fcurves_de(obj)
    for fc in fcs:
        if fc.data_path not in valeurs: continue
        v = np.asarray(valeurs[fc.data_path])
        col = v[:, fc.array_index] if v.ndim == 2 else v
        n = len(col); kp = fc.keyframe_points
        if len(kp) < n: kp.add(n - len(kp))
        co = np.empty(2 * n); co[0::2] = np.arange(debut, debut + n); co[1::2] = col
        kp.foreach_set('co', co.tolist())
        fc.update()


# ------------------------------------------------------------------ rendu
def reglages():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.render.fps = FPS
    final = QUALITE == 'final'
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.resolution_percentage = 100 if final else int(arg('--pourcent', '50'))
    cy = sc.cycles
    cy.samples = int(ECH) if ECH else (64 if final else 12)
    try: cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02 if final else 0.05
    except Exception: pass
    cy.use_denoising = True
    for d in ('OPENIMAGEDENOISE', 'OPTIX'):
        try: cy.denoiser = d; break
        except Exception: pass
    try: cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    except Exception: pass
    cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 1; cy.transmission_bounces = 2; cy.volume_bounces = 0
    cy.transparent_max_bounces = 8
    try: cy.caustics_reflective = False; cy.caustics_refractive = False
    except Exception: pass
    cy.blur_glossy = 1.0
    sc.render.use_motion_blur = FLOU == 'oui'
    sc.render.motion_blur_shutter = 0.6
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = float(arg('--exposition', '1.25' if S['ambiance'].get('nuit') else '0.0'))
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.film_transparent = False
    try: sc.render.threads_mode = 'AUTO'
    except Exception: pass
    # la carte graphique : choisie après la construction de la scène, par un essai (voir choisir_appareil)
    cy.device = 'CPU'
    print('Réglages : échantillons', cy.samples, '— taille', sc.render.resolution_x * sc.render.resolution_percentage // 100,
          '×', sc.render.resolution_y * sc.render.resolution_percentage // 100)


def essai_appareil(sc):
    """une petite image d'essai : vrai si le rendu marche et n'est pas noir"""
    r = sc.render; old = (r.resolution_x, r.resolution_y, r.resolution_percentage, sc.cycles.samples, r.filepath, r.use_motion_blur)
    r.resolution_x, r.resolution_y, r.resolution_percentage, sc.cycles.samples, r.use_motion_blur = 72, 128, 100, 4, False
    chemin = os.path.join(SORTIE, '_essai_appareil.png'); r.filepath = chemin
    ok = False
    try:
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(chemin); px = np.array(im.pixels[:]).reshape(-1, 4)[:, :3]
        ok = bool(np.isfinite(px).all() and px.mean() > 0.002); bpy.data.images.remove(im)
    except Exception as e:
        print('  essai raté :', e)
    try: os.remove(chemin)
    except Exception: pass
    (r.resolution_x, r.resolution_y, r.resolution_percentage, sc.cycles.samples, r.filepath, r.use_motion_blur) = old
    return ok


def choisir_appareil():
    """NVIDIA : OptiX, sinon CUDA (une GTX n'a pas d'OptiX matériel : s'il échoue, CUDA prend le relais), sinon le processeur.
    Chaque possibilité est essayée sur une petite image avant le vrai rendu."""
    sc = bpy.context.scene; cy = sc.cycles
    if GPU != 'non':
        try: prefs = bpy.context.preferences.addons['cycles'].preferences
        except Exception: prefs = None
        ordre = [GPU.upper()] if GPU not in ('auto', 'non') else ['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI']
        for typ in (ordre if prefs else []):
            try: prefs.compute_device_type = typ
            except Exception: continue
            try: prefs.refresh_devices()
            except Exception:
                try: prefs.get_devices()
                except Exception: pass
            dev = [d for d in prefs.devices if d.type == typ]
            if not dev: continue
            for d in prefs.devices: d.use = d.type == typ
            cy.device = 'GPU'
            print('Essai de la carte graphique avec', typ, ':', ', '.join(d.name for d in dev), flush=True)
            if essai_appareil(sc):
                print('Carte graphique retenue :', typ, flush=True); break
            print('  ', typ, 'ne marche pas ici, on essaie la suite.', flush=True)
            cy.device = 'CPU'
    if cy.device == 'CPU': print('Rendu sur le processeur (plus lent).', flush=True)
    if QUALITE == 'final' and not ECH:
        cy.samples = 160 if cy.device == 'GPU' else 64      # plus d'échantillons sur une carte graphique
    print('Rendu sur', 'la carte graphique' if cy.device == 'GPU' else 'le processeur', '— échantillons', cy.samples, flush=True)


# ------------------------------------------------------------------ le ciel et le brouillard
A = S['ambiance']
def couleur_ciel(h):
    """même formule que la v2 (h = composante verticale de la direction), en valeurs d'écran"""
    def sm(a, b, x): u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u)
    if h > 0: k = sm(0, 0.85, h) ** 0.75; return [A['horizon'][i] * (1 - k) + A['haut'][i] * k for i in range(3)]
    k = sm(0, 0.95, -h) ** 0.8; return [A['horizon'][i] * (1 - k) + A['bas'][i] * k for i in range(3)]


STOPS_CIEL = [((h + 1) / 2, lin(couleur_ciel(h))) for h in (-1, -0.8, -0.6, -0.4, -0.25, -0.12, -0.05, 0, 0.05, 0.12, 0.25, 0.4, 0.6, 0.85, 1)]


def ciel_depuis_direction(nt, dir_sock):
    sep = noeud(nt, 'ShaderNodeSeparateXYZ'); lien(nt, dir_sock, sep.inputs[0])
    h = math_(nt, 'MULTIPLY_ADD', sep.outputs[2], 0.5)
    h.node.inputs[2].default_value = 0.5
    r = rampe(nt, STOPS_CIEL, h)
    r.color_ramp.interpolation = 'LINEAR'
    return r.outputs[0]


def monde_ciel():
    w = bpy.data.worlds.new('ciel'); bpy.context.scene.world = w
    try:
        if not w.use_nodes: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    tc = noeud(nt, 'ShaderNodeTexCoord')
    col = ciel_depuis_direction(nt, tc.outputs['Generated'])
    bg = noeud(nt, 'ShaderNodeBackground'); lien(nt, col, bg.inputs[0]); bg.inputs[1].default_value = 1.0
    out = noeud(nt, 'ShaderNodeOutputWorld'); lien(nt, bg.outputs[0], out.inputs[0])
    return w


def brouillard(nt, surface_sock, fond=1.0):
    """surface vue par la caméra → mélangée à la couleur du ciel dans la direction du regard, selon la distance (v2)"""
    lp = noeud(nt, 'ShaderNodeLightPath'); geo = noeud(nt, 'ShaderNodeNewGeometry')
    dist = sortie_(lp, 'Ray Length')
    sep = noeud(nt, 'ShaderNodeSeparateXYZ'); lien(nt, geo.outputs['Position'], sep.inputs[0])
    # densité : plus épais vers le bas (sous −15 m)
    bas = math_(nt, 'MULTIPLY_ADD', sep.outputs[2], -1 / 55); bas.node.inputs[2].default_value = -15 / 55
    bas = math_(nt, 'MINIMUM', math_(nt, 'MAXIMUM', bas, 0.0), 4.0)
    dens = math_(nt, 'MULTIPLY_ADD', bas, A['densite'] * A['densiteBas']); dens.node.inputs[2].default_value = A['densite']
    x = math_(nt, 'POWER', math_(nt, 'MULTIPLY', dist, dens), 1.3)
    f = math_(nt, 'SUBTRACT', 1.0, math_(nt, 'EXPONENT', math_(nt, 'MULTIPLY', x, -1.0)))
    f = math_(nt, 'MULTIPLY', f, sortie_(lp, 'Is Camera Ray'))
    vd = noeud(nt, 'ShaderNodeVectorMath', op='SCALE'); lien(nt, geo.outputs['Incoming'], vd.inputs[0]); entree(vd, 'Scale').default_value = -1.0
    col = ciel_depuis_direction(nt, vd.outputs[0])
    if fond != 1.0:
        mm = noeud(nt, 'ShaderNodeMixRGB', blend='MULTIPLY'); mm.inputs[0].default_value = 1.0
        lien(nt, col, mm.inputs[1]); mm.inputs[2].default_value = (fond, fond * 0.92, fond * 0.85, 1); col = mm.outputs[0]
    em = noeud(nt, 'ShaderNodeEmission'); lien(nt, col, em.inputs[0]); em.inputs[1].default_value = 1.0
    mix = noeud(nt, 'ShaderNodeMixShader'); lien(nt, f, mix.inputs[0]); lien(nt, surface_sock, mix.inputs[1]); lien(nt, em.outputs[0], mix.inputs[2])
    return mix.outputs[0]


def image(nom, couleur=True):
    im = bpy.data.images.load(os.path.join(DONNEES, nom), check_existing=True)
    if not couleur:
        try: im.colorspace_settings.name = 'Non-Color'
        except Exception: pass
    return im


def materiau_beton(nom, tex, fond=1.0):
    m, nt = materiau(nom)
    uv = noeud(nt, 'ShaderNodeUVMap'); uv.uv_map = 'beton'
    t = noeud(nt, 'ShaderNodeTexImage'); t.image = image(tex); t.interpolation = 'Cubic'
    lien(nt, uv.outputs[0], t.inputs[0])
    # les grandes variations (64 m), en coordonnées du monde
    geo = noeud(nt, 'ShaderNodeNewGeometry'); sep = noeud(nt, 'ShaderNodeSeparateXYZ'); lien(nt, geo.outputs['Position'], sep.inputs[0])
    u = math_(nt, 'ADD', math_(nt, 'MULTIPLY', sep.outputs[0], 1 / 64), math_(nt, 'MULTIPLY', sep.outputs[2], 1 / 91))
    v = math_(nt, 'ADD', math_(nt, 'MULTIPLY', sep.outputs[1], -1 / 64), math_(nt, 'MULTIPLY', sep.outputs[2], 1 / 137))
    cmb = noeud(nt, 'ShaderNodeCombineXYZ'); lien(nt, u, cmb.inputs[0]); lien(nt, v, cmb.inputs[1])
    tm = noeud(nt, 'ShaderNodeTexImage'); tm.image = image('beton-macro.png', False); lien(nt, cmb.outputs[0], tm.inputs[0])
    mac = math_(nt, 'MULTIPLY_ADD', math_(nt, 'MULTIPLY', tm.outputs[0], 1.2), 0.85); mac.node.inputs[2].default_value = 0.15
    mul = noeud(nt, 'ShaderNodeMixRGB', blend='MULTIPLY'); mul.inputs[0].default_value = 1.0
    lien(nt, t.outputs[0], mul.inputs[1]); lien(nt, mac, mul.inputs[2])
    b = principled(nt, rugosite=0.88, speculaire=0.25)
    if A.get('nuit'):   # la nuit : béton jaune-vert, taché
        tint = noeud(nt, 'ShaderNodeMixRGB', blend='MULTIPLY'); tint.inputs[0].default_value = 1.0
        lien(nt, mul.outputs[0], tint.inputs[1]); tint.inputs[2].default_value = (0.95, 0.97, 0.62, 1)
        mul = tint
    lien(nt, mul.outputs[0], entree(b, 'Base Color'))
    # relief : la texture sert aussi de bosselage (joints, trous, coulures)
    bump = noeud(nt, 'ShaderNodeBump'); entree(bump, 'Strength').default_value = 0.35; entree(bump, 'Distance').default_value = 0.004
    lien(nt, t.outputs[0], entree(bump, 'Height')); lien(nt, bump.outputs[0], entree(b, 'Normal'))
    out = noeud(nt, 'ShaderNodeOutputMaterial')
    lien(nt, brouillard(nt, b.outputs[0], fond), out.inputs[0])
    return m


def materiau_lampe(nom, couleur, force):
    m, nt = materiau(nom)
    em = noeud(nt, 'ShaderNodeEmission'); em.inputs[0].default_value = (*couleur, 1); em.inputs[1].default_value = force
    out = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, brouillard(nt, em.outputs[0]), out.inputs[0])
    return m


def materiau_halo(couleur, force):
    m, nt = materiau('halo')
    tc = noeud(nt, 'ShaderNodeTexCoord')
    vm = noeud(nt, 'ShaderNodeVectorMath', op='SUBTRACT'); lien(nt, tc.outputs['Generated'], vm.inputs[0]); vm.inputs[1].default_value = (0.5, 0.5, 0.5)
    ln = noeud(nt, 'ShaderNodeVectorMath', op='LENGTH'); lien(nt, vm.outputs[0], ln.inputs[0])
    d = math_(nt, 'MULTIPLY', sortie_(ln, 'Value'), 2.0)
    k = math_(nt, 'POWER', math_(nt, 'MAXIMUM', math_(nt, 'SUBTRACT', 1.0, d), 0.0), 2.2)
    em = noeud(nt, 'ShaderNodeEmission'); em.inputs[0].default_value = (*couleur, 1)
    lien(nt, math_(nt, 'MULTIPLY', k, force), em.inputs[1])
    tr = noeud(nt, 'ShaderNodeBsdfTransparent')
    add = noeud(nt, 'ShaderNodeAddShader'); lien(nt, tr.outputs[0], add.inputs[0]); lien(nt, em.outputs[0], add.inputs[1])
    out = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, add.outputs[0], out.inputs[0])
    try: m.blend_method = 'BLEND'
    except Exception: pass
    return m


# ------------------------------------------------------------------ le monde : toutes les boîtes en un seul objet
def Rz(a): return Matrix.Rotation(a, 3, 'Z')
def Rx(a): return Matrix.Rotation(a, 3, 'X')


def construire_monde():
    boites = S['boites']; couloirs = S['couloirs']
    verts, faces, uvs, mats = [], [], [], []
    # faces : (normale locale, axe u, axe v) — X largeur, Y longueur, Z haut
    FACES = [((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, -1, 0), (0, 0, 1)),
             ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
             ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]
    Rc = [(Vector(c[:3]), Rz(c[6]), Vector((c[3] + 0.1, c[4] + 0.1, c[5] + 0.1))) for c in couloirs]
    def dans_couloir(p):
        for c, R, hs in Rc:
            l = R.transposed() @ (p - c)
            if abs(l.x) < hs.x and abs(l.y) < hs.y and abs(l.z) < hs.z: return True
        return False
    for ib, b in enumerate(boites):
        c = Vector(b[:3]); h = Vector(b[3:6]) / 2; R = Rz(b[6]) @ Rx(b[7]); droit = b[6] == 0 and b[7] == 0
        # deux dalles qui se chevauchent dans le même plan font des taches noires dans Cycles : on décale chaque boîte
        # de quelques dixièmes de millimètre (invisible)
        e = 0.0004 * (ib % 9); h = Vector((max(h.x - e, 0.005), max(h.y - e, 0.005), max(h.z - e, 0.005)))
        mat = b[8]
        for (n, u, v) in FACES:
            n, u, v = Vector(n), Vector(u), Vector(v)
            base = len(verts); cl = []
            for (a, bb) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                l = Vector([(n[i] + a * u[i] + bb * v[i]) * h[i] for i in range(3)])
                p = R @ l + c
                verts.append(p[:])
                T = p if droit else Vector((l.x, l.y, l.z + c.z))       # le béton suit le repère de la boîte
                if abs(n.z) > 0.5: uv = (T.x / 4, T.y / 4)
                elif abs(n.x) > 0.5: uv = (T.y / 4, T.z / 4)
                else: uv = (T.x / 4, T.z / 4)
                uvs.append(uv); cl.append(p)
            faces.append((base, base + 1, base + 2, base + 3))
            centre = sum(cl, Vector()) / 4
            if mat == 2: mats.append(4)
            else:
                k = 0 if abs(n.z) > 0.5 else 1
                if dans_couloir(centre - (R @ n) * 0.05): k += 2
                mats.append(k)
    me = bpy.data.meshes.new('monde'); me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name='beton')
    loops = np.zeros(len(me.loops) * 2)
    for i, poly in enumerate(me.polygons):
        for j, li in enumerate(poly.loop_indices):
            loops[2 * li:2 * li + 2] = uvs[poly.vertices[j]]
    uvl.data.foreach_set('uv', loops.tolist())
    me.polygons.foreach_set('material_index', mats)
    me.update()
    o = bpy.data.objects.new('monde', me); bpy.context.scene.collection.objects.link(o)
    for m in (materiau_beton('sol', 'beton-sol.png'), materiau_beton('mur', 'beton-mur.png'),
              materiau_beton('sol_couloir', 'beton-sol.png', 0.1), materiau_beton('mur_couloir', 'beton-mur.png', 0.1),
              materiau_lampe('lampe', (1.0, 0.72, 0.42), 9.0)):
        me.materials.append(m)
    return o


def lumieres():
    sc = bpy.context.scene
    # le soleil froid, presque vertical : les vraies ombres portées
    sd = bpy.data.lights.new('soleil', 'SUN'); sd.energy = 2.4; sd.color = (0.93, 0.96, 1.0)
    if A.get('nuit'): sd.energy = 0.35; sd.color = (0.75, 0.82, 1.0)     # la lune
    try: sd.angle = math.radians(2.5)
    except Exception: pass
    so = bpy.data.objects.new('soleil', sd); sc.collection.objects.link(so)
    so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = Vector(A['soleil']).normalized().to_track_quat('Z', 'Y')
    # les lampes du couloir et la porte éclairée
    for i, l in enumerate(S['lampes']):
        p = Vector(l['p'])
        if l.get('halo'):
            # la porte : une lumière chaude qui sort de la tour, et un halo dans la brume
            pl = bpy.data.lights.new(f'porte{i}', 'POINT'); pl.energy = 900; pl.color = l['c']
            try: pl.shadow_soft_size = 0.8
            except Exception: pass
            po = bpy.data.objects.new(f'porte{i}', pl); sc.collection.objects.link(po)
            po.location = p
            halo(p, l['c'], l['halo'])
        else:
            al = bpy.data.lights.new(f'lampe{i}', 'AREA'); al.energy = 220 * l['force'] / 3.2; al.color = l['c']
            al.shape = 'RECTANGLE'; al.size = 1.0; al.size_y = 0.45
            ao = bpy.data.objects.new(f'lampe{i}', al); sc.collection.objects.link(ao)
            ao.location = p + Vector((0, 0, 0.28))


def halo(p, couleur, taille):
    me = bpy.data.meshes.new('halo')
    s = taille / 2
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('halo', me); bpy.context.scene.collection.objects.link(o)
    o.location = p; me.materials.append(materiau_halo(couleur, 2.2))
    c = o.constraints.new('TRACK_TO'); c.target = bpy.context.scene.camera
    c.track_axis = 'TRACK_Z'; c.up_axis = 'UP_Y'
    try: o.visible_shadow = False
    except Exception: pass
    return o


# ------------------------------------------------------------------ la caméra
def camera():
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('yeux'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24.0; cd.sensor_width = 24.0 * 9 / 16
    cd.clip_start = 0.03; cd.clip_end = 3000
    co = bpy.data.objects.new('yeux', cd); sc.collection.objects.link(co); sc.camera = co
    co.rotation_mode = 'QUATERNION'
    C = np.array(S['camera'])
    cles(co, ['location', 'rotation_quaternion'], {'location': C[:, 0:3], 'rotation_quaternion': C[:, 3:7]})
    lens = 12.0 / np.tan(np.radians(C[:, 7]) / 2)
    cles(cd, ['lens'], {'lens': lens})
    return co


# ------------------------------------------------------------------ le corps
REPOS = {k: (Vector(v[0]), Vector(v[1]), Vector(v[2])) for k, v in S['corps']['repos'].items()}


def repere_repos(nom):
    h, t, z = REPOS[nom]
    y = (t - h).normalized(); x = y.cross(z).normalized(); z2 = x.cross(y)
    M = Matrix.Identity(4)
    for i in range(3): M[i][0], M[i][1], M[i][2], M[i][3] = x[i], y[i], z2[i], h[i]
    return M


def armature():
    sc = bpy.context.scene
    ad = bpy.data.armatures.new('corps'); ob = bpy.data.objects.new('corps', ad); sc.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for nom, (h, t, z) in REPOS.items():
        eb = ad.edit_bones.new(nom)
        eb.head = h; eb.tail = t
        M = repere_repos(nom); M.translation = h
        eb.matrix = M
        eb.length = (t - h).length
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def animer_corps(ob):
    R = np.array(S['corps']['racine'])
    ob.rotation_mode = 'QUATERNION'
    cles(ob, ['location', 'rotation_quaternion'], {'location': R[:, 0:3], 'rotation_quaternion': R[:, 3:7]})
    OS = S['corps']['os']
    for pb in ob.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        Mloc_inv = pb.bone.matrix_local.inverted()
        d = np.array(OS[pb.name]); n = len(d)
        loc = np.zeros((n, 3)); rq = np.zeros((n, 4))
        for k in range(n):
            M = Quaternion(d[k, 3:7]).to_matrix().to_4x4(); M.translation = Vector(d[k, 0:3])
            B = Mloc_inv @ M
            l, q, _ = B.decompose()
            loc[k] = l; rq[k] = q
        for k in range(1, n):
            if np.dot(rq[k], rq[k - 1]) < 0: rq[k] = -rq[k]
        p = f'pose.bones["{pb.name}"]'
        cles(ob, [p + '.location', p + '.rotation_quaternion'], {p + '.location': loc, p + '.rotation_quaternion': rq})


def tube(nom, anneaux, n=24, fermer_debut=True, fermer_fin=True):
    """anneaux : liste de (centre, axe y, axe x, rayon x, rayon z, poids {os: w}) → maillage lisse (avec sous-division)"""
    verts, faces, poids = [], [], []
    for (c, y, x, rx, rz, w) in anneaux:
        y = Vector(y).normalized(); x = Vector(x); x = (x - y * x.dot(y)).normalized(); z = x.cross(y)
        for i in range(n):
            a = 2 * math.pi * i / n
            verts.append((Vector(c) + x * (rx * math.cos(a)) + z * (rz * math.sin(a)))[:]); poids.append(w)
    na = len(anneaux)
    for j in range(na - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    def bouchon(j, sens):
        c0 = anneaux[j]; y = Vector(c0[1]).normalized()
        k = len(verts); verts.append((Vector(c0[0]) + y * sens * 0.35 * min(c0[3], c0[4]))[:]); poids.append(c0[5])
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, k, b) if sens < 0 else (b, k, a))
    if fermer_debut: bouchon(0, -1)
    if fermer_fin: bouchon(na - 1, 1)
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces)
    for p in me.polygons: p.use_smooth = True
    me.update()
    return me, poids


def objet_maillage(nom, me, poids, arm, materiaux, subdiv=2):
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
    o.parent = arm
    groupes = {}
    for i, w in enumerate(poids):
        for os_, x in w.items():
            if x <= 1e-4: continue
            if os_ not in groupes: groupes[os_] = o.vertex_groups.new(name=os_)
            groupes[os_].add([i], float(x), 'REPLACE')
    md = o.modifiers.new('os', 'ARMATURE'); md.object = arm
    if subdiv:
        sd = o.modifiers.new('lisse', 'SUBSURF'); sd.levels = min(subdiv, 1); sd.render_levels = subdiv
    for m in materiaux: me.materials.append(m)
    return o


def mel(a, b, k): return {**{o: (1 - k) * v for o, v in a.items()}, **{o: k * v + (1 - k) * a.get(o, 0) for o, v in b.items()}}


def poids_chaine(t, joints):
    """t le long d'une chaîne ; joints = [(position, os avant, os après, demi-largeur du mélange)]"""
    w = None
    for (pj, a, b, d) in joints:
        k = min(1, max(0, (t - (pj - d)) / (2 * d)))
        k = k * k * (3 - 2 * k)
        if w is None: w = {a: 1 - k, b: k}
        else:
            if t > pj - d: w = {o: v * (1 - k) for o, v in w.items()}; w[b] = w.get(b, 0) + k
    return w


def materiau_tissu(nom, couleur, rugosite=0.85, echelle=900, relief=0.25, reflet=0.0):
    m, nt = materiau(nom)
    b = principled(nt, lin(couleur), rugosite, 0.35)
    try:
        entree(b, 'Sheen Weight', 'Sheen').default_value = 0.4
    except KeyError: pass
    tc = noeud(nt, 'ShaderNodeTexCoord')
    nz = noeud(nt, 'ShaderNodeTexNoise'); entree(nz, 'Scale').default_value = echelle; entree(nz, 'Detail').default_value = 2.0
    lien(nt, tc.outputs['Object'], nz.inputs[0])
    w = noeud(nt, 'ShaderNodeTexNoise'); entree(w, 'Scale').default_value = 18; entree(w, 'Detail').default_value = 3.0
    lien(nt, tc.outputs['Object'], w.inputs[0])
    h = math_(nt, 'ADD', math_(nt, 'MULTIPLY', sortie_(nz, 'Fac'), 0.35), sortie_(w, 'Fac'))
    bump = noeud(nt, 'ShaderNodeBump'); entree(bump, 'Strength').default_value = relief; entree(bump, 'Distance').default_value = 0.003
    lien(nt, h, entree(bump, 'Height')); lien(nt, bump.outputs[0], entree(b, 'Normal'))
    # un léger dégradé de couleur (le tissu n'est jamais uni)
    mix = noeud(nt, 'ShaderNodeMixRGB', blend='MULTIPLY'); mix.inputs[0].default_value = 0.35
    lien(nt, sortie_(w, 'Color'), mix.inputs[2]); mix.inputs[1].default_value = (*lin(couleur), 1)
    lien(nt, mix.outputs[0], entree(b, 'Base Color'))
    out = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, b.outputs[0], out.inputs[0])
    return m


def materiau_gant():
    m, nt = materiau('gant')
    b = principled(nt, lin((0.07, 0.07, 0.075)), 0.62, 0.45)
    try: entree(b, 'Coat Weight', 'Clearcoat').default_value = 0.08
    except KeyError: pass
    tc = noeud(nt, 'ShaderNodeTexCoord')
    nz = noeud(nt, 'ShaderNodeTexNoise'); entree(nz, 'Scale').default_value = 2200; entree(nz, 'Detail').default_value = 1.0
    lien(nt, tc.outputs['Object'], nz.inputs[0])
    vo = noeud(nt, 'ShaderNodeTexVoronoi'); entree(vo, 'Scale').default_value = 420
    lien(nt, tc.outputs['Object'], vo.inputs[0])
    h = math_(nt, 'ADD', sortie_(nz, 'Fac'), math_(nt, 'MULTIPLY', sortie_(vo, 'Distance'), 0.6))
    bump = noeud(nt, 'ShaderNodeBump'); entree(bump, 'Strength').default_value = 0.22; entree(bump, 'Distance').default_value = 0.0015
    lien(nt, h, entree(bump, 'Height')); lien(nt, bump.outputs[0], entree(b, 'Normal'))
    # la paume et l'intérieur des doigts un peu plus mats (cuir synthétique)
    out = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, b.outputs[0], out.inputs[0])
    return m


def segments_main(s):
    c = 'G' if s < 0 else 'D'
    W = REPOS['main' + c][0]
    seg = [('avb' + c, W - Vector((0, 0.07, 0)), W - Vector((0, 0.005, 0)), 0.034, None)]
    seg.append(('main' + c, W, W + Vector((0, 0.075, 0)), 0.034, 'avb' + c))
    for i in range(4):
        for j in range(3):
            h, t, _ = REPOS[f'doigt{c}{i}{j}']
            seg.append((f'doigt{c}{i}{j}', h, t, 0.0105 - 0.0007 * j - (0.001 if i == 3 else 0), 'main' + c if j == 0 else f'doigt{c}{i}{j - 1}'))
    for j in range(3):
        h, t, _ = REPOS[f'pouce{c}{j}']
        seg.append((f'pouce{c}{j}', h, t, 0.0135 - 0.0012 * j, 'main' + c if j == 0 else f'pouce{c}{j - 1}'))
    return seg


def gant(s, arm, mat):
    """la main gantée : des métaballes (formes douces qui se fondent) au repos, transformées en maillage, puis pondérées"""
    c = 'G' if s < 0 else 'D'
    K = 1 / 0.574            # rayon métaballe → rayon de la surface (mesuré)
    mb = bpy.data.metaballs.new('gant' + c); mb.resolution = mb.render_resolution = 0.0032; mb.threshold = 0.6
    W = REPOS['main' + c][0]
    def capsule(a, b, r, raideur=2.0):
        a, b = Vector(a), Vector(b); e = mb.elements.new(type='CAPSULE')
        e.co = (a + b) / 2; e.radius = r * K; e.size_x = (b - a).length / 2; e.stiffness = raideur
        e.rotation = Vector((1, 0, 0)).rotation_difference((b - a).normalized())
    def ellipse(p, r, sx, sy, sz, raideur=2.0):
        e = mb.elements.new(type='ELLIPSOID'); e.co = Vector(p); e.radius = r * K; e.size_x, e.size_y, e.size_z = sx, sy, sz; e.stiffness = raideur
    # poignet (le revers du gant, qui rentre dans la manche)
    capsule(W - Vector((0, 0.075, 0)), W + Vector((0, 0.01, 0)), 0.031)
    # la paume : large et plate
    ellipse(W + Vector((s * 0.003, 0.048, 0.0)), 0.05, 0.92, 1.0, 0.36, 2.0)
    ellipse(W + Vector((s * 0.004, 0.072, 0.001)), 0.045, 0.95, 0.55, 0.38, 1.6)
    for i in range(4):
        for j in range(3):
            h, t, _ = REPOS[f'doigt{c}{i}{j}']
            r = 0.0098 - 0.0006 * j - (0.0009 if i == 3 else 0)
            capsule(h, t if j < 2 else t - (t - h).normalized() * 0.003, r, 2.0)
    for j in range(3):
        h, t, _ = REPOS[f'pouce{c}{j}']
        capsule(h, t if j < 2 else t - (t - h).normalized() * 0.004, 0.0128 - 0.0013 * j, 2.0)
    tmp = bpy.data.objects.new('gant_mb' + c, mb); bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp); bpy.data.metaballs.remove(mb)
    me.name = 'gant' + c
    for p in me.polygons: p.use_smooth = True
    # poids : le segment le plus proche (distance rapportée au rayon), mélangé avec le parent près des articulations
    seg = segments_main(s)
    V = np.array([v.co[:] for v in me.vertices])
    H = np.array([x[1][:] for x in seg]); T = np.array([x[2][:] for x in seg]); Rr = np.array([x[3] for x in seg])
    D = T - H; Ln = np.linalg.norm(D, axis=1); U = D / Ln[:, None]
    rel = V[:, None, :] - H[None]
    tt = np.clip(np.einsum('vsk,sk->vs', rel, U), 0, Ln[None])
    proj = H[None] + U[None] * tt[..., None]
    dist = np.linalg.norm(V[:, None, :] - proj, axis=2) / Rr[None]
    best = dist.argmin(1)
    enfants = {}
    for i, x in enumerate(seg):
        if x[4]: enfants.setdefault(x[4], []).append(x[0])
    idx = {x[0]: i for i, x in enumerate(seg)}
    poids = []
    for vi in range(len(V)):
        b = best[vi]; nom, par = seg[b][0], seg[b][4]
        t0 = tt[vi, b]; L = Ln[b]; bl = min(0.6 * Rr[b] * 1.6, L * 0.45)
        w = {nom: 1.0}
        if par and t0 < bl:
            k = 0.5 + 0.5 * t0 / bl; w = {nom: k, par: 1 - k}
        elif nom in enfants and len(enfants[nom]) == 1 and t0 > L - bl:
            ch = enfants[nom][0]; k = 0.5 + 0.5 * (L - t0) / bl; w = {nom: k, ch: 1 - k}
        poids.append(w)
    return objet_maillage('gant' + c, me, poids, arm, [mat], subdiv=1)


def construire_corps():
    arm = armature()
    veste = materiau_tissu('veste', (0.17, 0.19, 0.22), 0.8, 700, 0.3)
    pantalon = materiau_tissu('pantalon', (0.06, 0.062, 0.068), 0.9, 900, 0.25)
    gant_m = materiau_gant()
    objets = []
    for s in (-1, 1):
        c = 'G' if s < 0 else 'D'
        Sh, E, _ = REPOS['bras' + c]; W = REPOS['main' + c][0]
        # la manche : de l'épaule au poignet (bras tendu devant au repos, donc le long de +Y)
        y = Vector((0, 1, 0)); x = Vector((1, 0, 0))
        prof = [(-0.07, 0.066, 0.07), (-0.035, 0.068, 0.068), (0.0, 0.066, 0.064), (0.08, 0.061, 0.06), (0.16, 0.057, 0.056),
                (0.24, 0.054, 0.052), (0.29, 0.053, 0.05), (0.34, 0.05, 0.047), (0.40, 0.048, 0.044), (0.46, 0.046, 0.042),
                (0.50, 0.045, 0.041), (0.515, 0.047, 0.043), (0.535, 0.047, 0.043), (0.545, 0.044, 0.040)]
        an = []
        for (d, rx, rz) in prof:
            w = poids_chaine(d, [(0.29, 'bras' + c, 'avb' + c, 0.07)])
            if d < 0.02: w = mel(w, {'torse': 1.0}, 0.35 * (1 - min(1, max(0, (d + 0.07) / 0.09))))
            # des plis au creux du coude et au poignet (le tissu se tasse)
            pl = 1 + 0.035 * math.sin(d * 140) * math.exp(-((d - 0.31) / 0.05) ** 2) + 0.03 * math.sin(d * 190) * math.exp(-((d - 0.47) / 0.04) ** 2)
            an.append((Sh + y * d, y, x, rx * pl, rz * pl, w))
        me, po = tube('manche' + c, an, 28, True, False)
        objets.append(objet_maillage('manche' + c, me, po, arm, [veste]))
        objets.append(gant(s, arm, gant_m))
        # la jambe de pantalon : de la hanche à la cheville (debout au repos)
        Hh, K, _ = REPOS['cuisse' + c]; Ak = REPOS['jambe' + c][1]
        y = Vector((0, 0, -1)); x = Vector((1, 0, 0))
        prof = [(-0.10, 0.085, 0.085), (-0.04, 0.095, 0.095), (0.0, 0.09, 0.092), (0.12, 0.08, 0.082), (0.25, 0.072, 0.074), (0.38, 0.062, 0.064), (0.445, 0.058, 0.06),
                (0.52, 0.058, 0.06), (0.62, 0.054, 0.055), (0.72, 0.05, 0.05), (0.80, 0.049, 0.049), (0.86, 0.05, 0.05), (0.875, 0.047, 0.047)]
        an = []
        for (d, rx, rz) in prof:
            w = poids_chaine(d, [(0.445, 'cuisse' + c, 'jambe' + c, 0.07)])
            if d < 0.03: w = mel(w, {'torse': 1.0}, 0.5 * (1 - min(1, max(0, (d + 0.08) / 0.1))))
            pl = 1 + 0.03 * math.sin(d * 150) * math.exp(-((d - 0.45) / 0.05) ** 2) + 0.025 * math.sin(d * 120 + 1) * math.exp(-((d - 0.82) / 0.05) ** 2)
            an.append((Hh + y * d, y, x, rx * pl, rz * pl, w))
        me, po = tube('pantalon' + c, an, 24, True, True)
        objets.append(objet_maillage('pantalon' + c, me, po, arm, [pantalon]))
        objets.append(chaussure(s, arm))
    # le torse (la veste) : du bassin au cou
    Bs, Cu, _ = REPOS['torse']
    y = Vector((0, 0, 1)); x = Vector((1, 0, 0))
    # seulement le bas du torse (ventre, hanches) : le haut, juste sous les yeux, remplissait l'image quand on regarde en bas
    prof = [(-0.07, 0.13, 0.08), (-0.03, 0.155, 0.088), (0.03, 0.158, 0.085), (0.12, 0.15, 0.078), (0.2, 0.142, 0.072), (0.26, 0.13, 0.066),
            (0.30, 0.10, 0.05), (0.32, 0.05, 0.03)]
    an = [(Bs + y * d + Vector((0, -0.01, 0)), y, x, rx, rz, {'torse': 1.0}) for (d, rx, rz) in prof]
    me, po = tube('torse', an, 28, True, True)
    torse = objet_maillage('torse', me, po, arm, [veste])
    # seulement le ventre et les hanches, aplatis : vu d'en haut, on voit le bas de sa veste, puis ses jambes
    objets.append(torse)
    return arm, objets


def chaussure(s, arm):
    """une chaussure de course : tige sombre, semelle claire épaisse, bout relevé"""
    c = 'G' if s < 0 else 'D'
    A, T, _ = REPOS['pied' + c]
    M = repere_repos('pied' + c)       # repère du pied (y vers le bout, z vers le haut)
    R = M.to_3x3()
    verts, faces = [], []
    n = 20
    # sections le long du pied (de -0.07 derrière la cheville à +0.19), forme « super-ellipse »
    sections = []
    for k in range(15):
        u = k / 14
        yy = -0.075 + u * 0.265
        larg = 0.034 + 0.016 * math.sin(math.pi * min(1, u * 1.25)) ** 0.7
        if u > 0.85: larg *= 1 - 0.5 * ((u - 0.85) / 0.15) ** 2
        haut = 0.085 * (1 - u) ** 0.6 + 0.032
        if u < 0.08: larg *= 0.75 + 0.25 * u / 0.08; haut *= 0.85 + 0.15 * u / 0.08
        bas = -0.092 + 0.018 * max(0, u - 0.8) / 0.2
        sections.append((yy, larg, haut, bas))
    for (yy, larg, haut, bas) in sections:
        for i in range(n):
            a = 2 * math.pi * i / n
            cx, sz = math.cos(a), math.sin(a)
            ex = 4.0
            r = (abs(cx) ** ex + abs(sz) ** ex) ** (-1 / ex)
            x = larg * cx * r * 0.95
            zc = (bas + (bas + haut)) / 2; hz = haut / 2
            z = zc + hz * sz * r * (0.9 if sz > 0 else 1.0)
            verts.append((x, yy, z))
    for j in range(len(sections) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    for (j, sens) in ((0, -1), (len(sections) - 1, 1)):
        k = len(verts); yy, larg, haut, bas = sections[j]
        verts.append((0, yy + sens * 0.008, bas + haut / 2))
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, k, b) if sens < 0 else (b, k, a))
    # du repère du pied (cheville à l'origine, en coordonnées « pied plat ») vers l'armature au repos
    Mp = Matrix.Identity(4); Mp.translation = A
    out = [(Mp @ Vector((x, y, z)))[:] for (x, y, z) in verts]
    me = bpy.data.meshes.new('chaussure' + c); me.from_pydata(out, [], faces)
    mats = []
    for p in me.polygons:
        zc = sum(verts[v][2] for v in p.vertices) / len(p.vertices)
        yc = sum(verts[v][1] for v in p.vertices) / len(p.vertices)
        if zc < -0.072: mats.append(1)
        elif -0.072 <= zc < -0.06 and yc > -0.02: mats.append(2)
        else: mats.append(0)
        p.use_smooth = True
    me.polygons.foreach_set('material_index', mats)
    me.update()
    tige, nt = materiau('tige')
    b = principled(nt, lin((0.12, 0.125, 0.135)), 0.65, 0.4); out_ = noeud(nt, 'ShaderNodeOutputMaterial')
    tc = noeud(nt, 'ShaderNodeTexCoord'); vo = noeud(nt, 'ShaderNodeTexVoronoi'); entree(vo, 'Scale').default_value = 600
    lien(nt, tc.outputs['Object'], vo.inputs[0])
    bump = noeud(nt, 'ShaderNodeBump'); entree(bump, 'Strength').default_value = 0.3; lien(nt, sortie_(vo, 'Distance'), entree(bump, 'Height'))
    lien(nt, bump.outputs[0], entree(b, 'Normal')); lien(nt, b.outputs[0], out_.inputs[0])
    sem, nt = materiau('semelle'); b = principled(nt, lin((0.78, 0.77, 0.74)), 0.7, 0.3); out_ = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, b.outputs[0], out_.inputs[0])
    lis, nt = materiau('liseré'); b = principled(nt, lin((0.85, 0.36, 0.12)), 0.55, 0.4); out_ = noeud(nt, 'ShaderNodeOutputMaterial'); lien(nt, b.outputs[0], out_.inputs[0])
    poids = [{'pied' + c: 1.0}] * len(out)
    return objet_maillage('chaussure' + c, me, poids, arm, [tige, sem, lis], subdiv=2)


# ------------------------------------------------------------------ assembler et rendre
def images_a_rendre():
    if arg('--images'):
        out = []
        for x in arg('--images').split(','):
            x = x.strip()
            out.append(int(round(float(x[:-1]) * FPS)) if x.endswith('s') else int(x))
        return out
    d = int(arg('--debut', '0')); f = int(arg('--fin', str(N - 1)))
    return list(range(d, min(f, N - 1) + 1, PAS))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.frame_start = 0; sc.frame_end = N - 1
    reglages()
    monde_ciel()
    construire_monde()
    camera()
    lumieres()
    if not SANS_CORPS:
        arm, objets = construire_corps()
        animer_corps(arm)
        for o in objets:
            try: o.visible_shadow = True
            except Exception: pass
    if arg('--gros-plan'):
        # vérifier le corps de près : une caméra fixée au corps, qui regarde la main (ou les jambes)
        vise = {'mainD': (Vector((0.05, -0.05, 0.02)), Vector((0.22, 0.32, -0.32)), 45), 'mainG': (Vector((-0.05, -0.05, 0.02)), Vector((-0.22, 0.32, -0.32)), 45),
                'cote': (Vector((3.2, 0.25, -0.75)), Vector((0.0, 0.15, -0.75)), 40), 'face': (Vector((0.4, 3.0, -0.7)), Vector((0.0, 0.1, -0.75)), 40),
                'dessus': (Vector((0.0, 0.25, 0.25)), Vector((0.0, 0.45, -0.3)), 35), 'mainCote': (Vector((0.9, 0.35, -0.3)), Vector((0.2, 0.35, -0.3)), 60),
                'poing': (Vector((0.55, 0.62, -0.05)), Vector((-0.12, 0.26, -0.27)), 70), 'poingOeil': (Vector((0.0, 0.0, 0.0)), Vector((-0.12, 0.30, -0.27)), 75)}[arg('--gros-plan')]
        cd = bpy.data.cameras.new('gp'); cd.lens = vise[2]; cd.sensor_fit = 'VERTICAL'; cd.clip_start = 0.01
        co = bpy.data.objects.new('gp', cd); sc.collection.objects.link(co); co.parent = arm
        co.location = vise[0]; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = (vise[1] - vise[0]).to_track_quat('-Z', 'Y')
        sc.camera = co
        if '--sans-monde' in argv: bpy.data.objects['monde'].hide_render = True
    print(f'Scène construite en {time.time() - t0:.1f} s (Blender {bpy.app.version_string})')
    if '--blend' in argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SORTIE, 'scene.blend'))
    os.makedirs(SORTIE, exist_ok=True)
    choisir_appareil()
    temps = []
    liste = images_a_rendre()
    a_faire = [f for f in liste if not ('--garder' in argv and os.path.exists(os.path.join(SORTIE, f'image_{f:04d}.png')))]
    if len(a_faire) < len(liste): print(f'{len(liste) - len(a_faire)} images déjà faites, on reprend.', flush=True)
    for i, f in enumerate(a_faire):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(SORTIE, f'image_{f:04d}.png')
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        temps.append(time.time() - t1)
        moy = sum(temps) / len(temps); reste = moy * (len(a_faire) - i - 1)
        print(f'image {f} ({i + 1}/{len(a_faire)}) en {temps[-1]:.1f} s — reste environ {int(reste // 3600)} h {int(reste % 3600 // 60):02d} min', flush=True)
    if temps:
        print(f'Temps moyen par image : {sum(temps) / len(temps):.1f} s ({len(temps)} images)')


main()
