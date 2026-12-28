"""Le décor de la vidéo « filmée au téléphone » de Clap : un vrai coin de bureau, en plein jour. Une seule grande photo par angle (Blender, gratuit), et sa
profondeur ; le mouvement de la main est refait ensuite par filme.py, qui pose les vrais écrans de Clap sur l'ordinateur et le téléphone.
  ATELIER=<réserve> python decor.py <angle> <sortie sans extension> [échelle %] [échantillons]      angles : large, pres, cote, tasse, tel, fin"""
import json, math, pathlib, sys, warnings; warnings.simplefilter('ignore')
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
def photo(angle, sortie, pc=100, ech=160):
    s = reglage(ech, pc)
    if angle.startswith('soir'): ambiance('brown_photostudio_02', .10, 120); p, o, q = soir(); E = {'ordi': coins(o, 3.02, 1.888), 'tel': coins(q, .705, 1.545)}
    else: ambiance('brown_photostudio_02', .55, 120); soleil(); p, o = bureau(); E = {'ordi': coins(o, 3.02, 1.888)}
    if angle == 'tel':
        t, q = telephone(); t.rotation_euler = (R(-14), 0, R(5)); t.location = (.12, -1.55 + DY, .79); E['tel'] = coins(q, .705, 1.545)
        so = P.arrondi(.62, .5, .06, .1, .02, matiere('socle', '#2a2b30', .4)); so.location = (.12, -1.45 + DY, 0); d = P.arrondi(.5, .9, .05, .1, .02, matiere('socle', '#2a2b30', .4)); d.rotation_euler = (R(76), 0, R(5)); d.location = (.10, -1.44 + DY, .42)
    pos, vers, foc = ANGLES[angle]; pos, vers = ((a, b + DY, c) for a, b, c in (pos, vers)); c = camera(*pos, vers=vers, focale=foc / MARGE); c.data.sensor_width = 36; c.data.sensor_fit = 'AUTO'
    d = (Vector(vers) - Vector(pos)).length; c.data.dof.use_dof = True; c.data.dof.focus_distance = d * {'tel': .55, 'soir-anneau': .78, 'soir-tel': .97}.get(angle, .92); c.data.dof.aperture_fstop = .9 if angle in ('tasse', 'tel') else 1.1 if angle == 'soir-anneau' else 1.6
    rendre(f'{sortie}.png'); bpy.context.view_layer.update(); M = np.array(c.matrix_world)
    # la profondeur : la même vue, chaque point peint de sa distance
    m = bpy.data.materials.new('z'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a, e, f = t.nodes.new('ShaderNodeCameraData'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs['View Z Depth'], e.inputs[0]); t.links.new(e.outputs[0], f.inputs[0])
    bpy.context.view_layer.material_override = m; c.data.dof.use_dof = False; s.cycles.samples = 1; s.cycles.use_denoising = False; s.cycles.max_bounces = 0; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = f'{sortie}-z.exr'
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: l.hide_render = True
    lum = [o for o in bpy.data.objects if o.visible_camera is False]; [setattr(o, 'hide_render', True) for o in lum]
    bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f'{sortie}-z.exr'); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; z = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(z); z = z.reshape(h, w, 4)[::-1, :, 0]; z[z <= 0] = 60; np.save(f'{sortie}-z.npy', z.astype(np.float32)); pathlib.Path(f'{sortie}-z.exr').unlink()
    json.dump({'camera': M.tolist(), 'f': (foc / MARGE) / 36 * h, 'taille': [w, h], 'ecrans': E}, open(f'{sortie}.json', 'w')); print('profondeur', round(float(z.min()), 2), round(float(np.median(z)), 2))
if __name__ == '__main__': photo(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 100, int(sys.argv[4]) if len(sys.argv) > 4 else 160)
