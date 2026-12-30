"""Le bureau où l'on filme l'ordinateur avec son téléphone : tout est modelé ici (ordinateur, tasse, carnet, câble…), sauf la lampe et la plante (Poly Haven, domaine public).
Chaque lumière est rendue à part : la pièce d'un côté, et six carreaux de l'écran de l'autre ; le film recolore ensuite les carreaux avec les vraies couleurs de la pub.
  python bureau.py essai <sortie.jpg> <pose> [taille] [échantillons]        python bureau.py plaques <dossier> <n°> <n°> …
1 unité = 10 cm."""
import json, os, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'films-clap'))
from objets import *
from bpy_extras.object_utils import world_to_camera_view as projeter
MOD = pathlib.Path(os.environ.get('MODELES', '/tmp/claude-0/s/262362439077/scratchpad/bureau/modeles')); TMPB = MOD.parent / 'tmp'; TMPB.mkdir(exist_ok=True)
EL, EH = 3.05, 1.906; OUVRE = 17.0; COLS, RANGS = 3, 2   # l'écran (16:10), son inclinaison en arrière, ses carreaux de lumière
def police(t, g=700):
    for f in ('/usr/share/fonts', '/usr/local/share/fonts', str(pathlib.Path.home() / '.fonts')):
        for p in pathlib.Path(f).rglob('*.[ot]tf'):
            if p.stem.lower() in ('inter-semibold', 'inter-medium', 'inter', 'intervariable', 'dejavusans-bold'): return ImageFont.truetype(str(p), t)
    return ImageFont.load_default(t)
def principled(nom, c, rug, metal=0.0, vernis=0.0, taches=0.0, ech=6.0, grain=0.0, ech_grain=400.0, spec=.5, transl=0.0):
    """une matière avec de vraies petites salissures : la brillance varie, la surface n'est jamais parfaite"""
    m = matiere(nom, c, rug, vernis=vernis, metal=metal, speculaire=spec); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; Lk = t.links.new; co = N('ShaderNodeTexCoord')
    if taches:
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .62; r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .72; r.inputs[3].default_value = max(.02, rug - taches); r.inputs[4].default_value = rug + taches
        Lk(co.outputs['Object'], n.inputs['Vector']); Lk(n.outputs[0], r.inputs[0]); Lk(r.outputs[0], b.inputs['Roughness'])
    if grain:
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech_grain; n.inputs['Detail'].default_value = 3; q = N('ShaderNodeBump'); q.inputs['Strength'].default_value = grain; q.inputs['Distance'].default_value = .01; Lk(co.outputs['Object'], n.inputs['Vector']); Lk(n.outputs[0], q.inputs['Height']); Lk(q.outputs[0], b.inputs['Normal'])
    return m
def decal(nom, im, l, h, emission=0.0, rug=.5):
    """une image à fond transparent posée à plat"""
    f = TMPB / f'{nom}.png'; im.save(f); m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(f)); t.links.new(i.outputs[0], b.inputs['Base Color']); t.links.new(i.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = rug
    if emission: t.links.new(i.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emission
    o = panneau(l, h, m); return o
def importer(nom, x, y, z, rz=0, e=10.0):
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(MOD / nom / f'{nom}.gltf')); O = [o for o in bpy.data.objects if o not in av]; p = vide(x, y, z, 0, 0, rz); p.scale = (e, e, e)
    for o in O:
        if o.parent is None: o.parent = p
    return p, O
# ---------------------------------------------------------------- l'ordinateur
RANGEES = [
    (.105, [('esc', 1.0)] + [(f'F{i}', 1) for i in range(1, 13)] + [('', 1.0)]),
    (.165, [('²', .72)] + [(a, 1) for a in ('1|&', '2|é', '3|"', '4|\'', '5|(', '6|-', '7|è', '8|_', '9|ç', '0|à', '°|)', '+|=')] + [('⌫', 1.28)]),
    (.165, [('↹', 1.28)] + [(a, 1) for a in 'AZERTYUIOP'] + [('¨|^', 1), ('£|$', 1), ('', .72)]),
    (.165, [('⇪', 1.5)] + [(a, 1) for a in 'QSDFGHJKLM'] + [('%|ù', 1), ('↵', 1.5)]),
    (.165, [('⇧', 1.12), ('>|<', 1)] + [(a, 1) for a in 'WXCVBN'] + [('?|,', 1), ('.|;', 1), ('/|:', 1), ('§|!', 1), ('⇧', 1.88)]),
    (.165, [('ctrl', 1.1), ('fn', 1), ('❖', 1), ('alt', 1.1), ('', 5.4), ('alt gr', 1.2), ('ctrl', 1.1), ('◂', .7), ('▴▾', .7), ('▸', .7)])]
def clavier(z, m_t):
    """les touches une par une, et leurs lettres (un clavier français), à peine éclairées par-dessous"""
    LT, PAS, Y = 2.74, .19, -.30; E = 900; im = Image.new('RGBA', (int(LT * E), int(1.12 * E)), (255, 255, 255, 0)); d = ImageDraw.Draw(im); y = Y; O = []
    for ha, T in RANGEES:
        tot = sum(w for _, w in T); u = (LT + .025) / tot; x = -LT / 2
        for nom, w in T:
            l = w * u - .025; o = arrondi(l, ha, .028, .022, .008, m_t, 3); o.location = (x + l / 2, y - ha / 2, z); O.append(o); cx, cy = (x + l / 2 + LT / 2) * E, (Y - y + ha / 2) * E
            if nom and '|' in nom: a, b = nom.split('|'); d.text((cx, cy - 27), a, font=police(40), fill=(240, 243, 250, 255), anchor='mm'); d.text((cx, cy + 27), b, font=police(40), fill=(240, 243, 250, 255), anchor='mm')
            elif nom: d.text((cx, cy), nom, font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 54 if len(nom) == 1 else 40) if nom[0] in '↹◂▴▸' else police(30 if ha < .15 else 54 if len(nom) == 1 else 32), fill=(240, 243, 250, 255), anchor='mm')
            x += w * u
        y -= ha + .025
    q = decal('lettres', im, LT, 1.12, .07); q.rotation_euler = (R(-90), 0, 0); q.location = (0, Y - .56, z + .0286); return O + [q]
def ordinateur():
    alu, noir, plast = principled('alu', '#a6a9af', .37, 1.0, taches=.035, ech=1.1, grain=.08, ech_grain=900), principled('bord', '#08090b', .30, taches=.08), principled('touche', '#141518', .52, taches=.10, ech=5)
    g = vide(0, 0, 0, 0, 0, -3.5); Lb, Pb, E = 3.22, 2.24, .115; z0 = .02; c = arrondi(Lb, Pb, E, .13, .026, alu, 5); c.location = (0, -Pb / 2, z0); zt = z0 + E; O = [c]
    f = arrondi(2.80, 1.10, .003, .05, .0008, principled('fond', '#0c0d0f', .6), 2); f.location = (0, -.30 - .545, zt - .0022); O.append(f); O += clavier(zt - .012, plast)
    tp = arrondi(1.30, .80, .004, .05, .0012, principled('pave', '#9a9da3', .30, .9, taches=.045, ech=1.6), 3); tp.location = (0, -1.80, zt - .0025); O.append(tp); b = arrondi(1.312, .812, .002, .055, .0004, noir, 2); b.location = (0, -1.80, zt - .0015); O.append(b)
    for s in (-1, 1):   # les petits trous des haut-parleurs
        im = Image.new('RGBA', (170, 1100), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        for yy in range(12, 1100, 17):
            for xx in range(12, 170, 17): d.ellipse((xx - 3.4, yy - 3.4, xx + 3.4, yy + 3.4), fill=(6, 6, 8, 255))
        q = decal(f'trous{s}', im, .13, 1.06); q.rotation_euler = (R(-90), 0, 0); q.location = (s * 1.495, -.84, zt + .0006); O.append(q)
    for s in (-1, 1): p = arrondi(.5, .12, .02, .05, .006, noir, 2); p.location = (s * 1.2, -2.05, 0); O.append(p); p = arrondi(.5, .12, .02, .05, .006, noir, 2); p.location = (s * 1.2, -.2, 0); O.append(p)
    ch = vide(0, .015, zt + .01, -OUVRE); O.append(ch); ha = 2.16; D = []
    v = arrondi(Lb, ha, .055, .13, .02, alu, 5); v.rotation_euler = (R(90), 0, 0); v.location = (0, .06, ha / 2 + .02); D.append(v)   # le dos
    k = panneau(Lb - .03, ha - .03, noir, .12); k.location = (0, .003, ha / 2 + .02); D.append(k)
    ve = panneau(EL, EH, principled('verre', '#020203', .07, taches=.05, ech=5, spec=.55), .035); ve.location = (0, 0, .165 + EH / 2); ve.name = 'ecran'; D.append(ve); o = tube(.011, .004, 0, .0005, .165 + EH + .052, 'noir', rx=90); D.append(o)
    j = brut(cylindre(.045, 2.5, .01, 20), noir); j.rotation_euler = (0, R(90), 0); j.location = (0, .02, zt + .005); O.append(j); attacher(D, ch); attacher(O, g); return g, ch, ve
def lumieres_ecran(ch):
    """six panneaux de lumière à la place de l'écran, chacun dans son propre groupe"""
    l, h = EL / COLS, EH / RANGS
    for r in range(RANGS):
        for c in range(COLS):
            d = bpy.data.lights.new(f'e{r}{c}', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = l, h; d.energy = math.pi * l * h; d.color = (1, 1, 1); o = bpy.data.objects.new(f'e{r}{c}', d); bpy.context.scene.collection.objects.link(o); o.parent = ch
            o.location = (-EL / 2 + (c + .5) * l, -.006, .165 + EH - (r + .5) * h); o.rotation_euler = (R(90), 0, 0); o.visible_camera = False; o.visible_glossy = True; o.lightgroup = f'e{r}{c}'
# ---------------------------------------------------------------- la table et ses affaires
def postit(x, z, c, T, rz, y):
    im = Image.new('RGB', (600, 600), c); d = ImageDraw.Draw(im); f = ImageFont.truetype(str(next(pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad/bureau').glob('main*.ttf'))), 128)
    for i, t in enumerate(T): d.text((300, 300 + (i - (len(T) - 1) / 2) * 128), t, font=f, fill='#20242e', anchor='mm')
    fi = TMPB / f'postit{x:.2f}.png'; im.save(fi); m = matiere(f'pi{x}', '#ffffff', .85, sousp=0); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(fi)); t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    n = 12; V, F, U = [], [], []; k = .76
    for j in range(n + 1):
        for a in range(n + 1): u, v = a / n, j / n; V.append(((u - .5) * k, -.012 - .10 * (1 - v) ** 2.4 * (.7 + .6 * u), (v - .5) * k)); U.append((u, v))
    for j in range(n):
        for a in range(n): q = j * (n + 1) + a; F.append((q, q + 1, q + n + 2, q + n + 1))
    me = bpy.data.meshes.new('pi'); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = U[l.vertex_index]
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('pi', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o.location = (x, y, z); o.rotation_euler = (0, R(rz), 0); return o
def tasse(x, y, c='#26406b'):
    m = principled('tasse', c, .22, vernis=.6, taches=.06, ech=2); P = [(0, 0), (.30, 0), (.355, .03), (.40, .12), (.415, .30), (.415, .92), (.41, .945), (.385, .945), (.375, .92), (.372, .30), (.34, .09), (0, .07)]; o = brut(tourner(P, 72), m); o.location = (x, y, 0); doux(o, 2)
    k = brut(cylindre(.371, .004, 0, 64), principled('cafe', '#1c0d06', .06, spec=.6)); k.location = (x, y, .76); a = []
    for i in range(17): t = -1.45 + 2.9 * i / 16; a.append((x + math.cos(.5) * (.395 + .285 * math.cos(t)), y - math.sin(.5) * (.395 + .285 * math.cos(t)), .50 + .275 * math.sin(t)))
    fil(a, .052, m)
def souris(x, y, rz):
    m = principled('souris', '#e8e8ea', .34, vernis=.2, taches=.07); o = brut(boule(1, 48), m); o.scale = (.31, .56, .19); o.location = (x, y, .05); o.rotation_euler = (0, 0, R(rz)); b = arrondi(.03, .16, .02, .014, .006, principled('molette', '#2b2c30', .5), 3); b.location = (x + .02 + .27 * math.sin(R(-rz)) * 1, y + .27 * math.cos(R(rz)), .205); b.rotation_euler = (R(-14), 0, R(rz))
def carnet(x, y, rz):
    g = vide(x, y, 0, 0, 0, rz); co = principled('couv', '#1d1f25', .62, taches=.08, grain=.25, ech_grain=120); a = arrondi(1.36, 2.02, .022, .06, .006, co, 3); p = arrondi(1.31, 1.97, .13, .04, .004, principled('pages', '#efe9da', .85, grain=.5, ech_grain=30), 2); p.location = (.01, 0, .022); b = arrondi(1.36, 2.02, .022, .06, .006, co, 3); b.location = (0, 0, .152)
    e = arrondi(.05, 2.03, .004, .002, .001, principled('elast', '#ff5a46', .7), 2); e.location = (.52, 0, .174); s = brut(cylindre(.042, 1.30, .012, 24), principled('stylo', '#f2f3f5', .25, vernis=.5)); s.rotation_euler = (R(90), 0, R(24)); s.location = (-.08 + .26, .58, .216); t = brut(cylindre(.043, .18, .01, 24), principled('bout', '#3b5bff', .3, vernis=.5)); t.rotation_euler = (R(90), 0, R(24)); t.location = (-.08 + .26 + .0, .58, .216)
    attacher([a, p, b, e, s, t], g)
def decor():
    s = bpy.context.scene; W = s.world; table = principled('table', '#e3e4e6', .34, vernis=.12, taches=.10, ech=1.1, grain=.05, ech_grain=260); t = arrondi(16, 7.6, .25, .06, .018, table, 4); t.location = (0, -.95, -.25); bloc(15, .1, 6, 0, 2.0, -6.4, 'gris' if False else 'noir')
    mur = principled('mur', '#d3d1ce', .92, grain=.42, ech_grain=26, taches=.03); m = panneau(40, 40, mur); m.location = (0, 2.98, 6); sol = arrondi(60, 60, .1, .1, .01, principled('sol', '#8f949c', .6, taches=.1, ech=.4), 2); sol.location = (0, -20, -7.4)
    g, ch, ve = ordinateur(); tasse(-2.32, -1.05); souris(2.28, -1.45, 8); carnet(3.35, -.55, -9)
    p, O = importer('potted_plant_04', 2.55, 1.35, 0, 40); lp, LO = importer('desk_lamp_arm_01', -2.55, 1.75, .56, -98, 6.5); tube(.60, .05, -2.55, 1.75, .0, 'noir', b=.02); tube(.085, .55, -2.55, 1.75, .04, 'noir')
    noir = principled('cable', '#e9e9ea', .5); fil([(-1.60, -.35, .075), (-1.78, -.36, .072), (-2.0, -.33, .03), (-2.35, .05, .025), (-2.2, .75, .025), (-1.55, 1.35, .025), (-1.2, 2.1, .025), (-1.15, 2.86, .02), (-1.15, 2.95, -.6)], .021, noir); b = arrondi(.17, .085, .055, .02, .01, noir, 3); b.location = (-1.68, -.352, .047); b.rotation_euler = (0, 0, R(-3))
    postit(1.15, 4.75, '#ffd84a', ['la pub', 'est finie !'], 2.5, 2.97); postit(2.14, 5.0, '#ff9d8c', ['idées', 'de vidéos'], -3, 2.97); postit(1.98, 4.02, '#9fd9ff', ['café', 'x 3'], 1.5, 2.97)
    return g, ch, ve, lp, LO
# ---------------------------------------------------------------- la lumière du soir, et la place du téléphone
def eclairer(lp, LO):
    """le soir : la lampe de bureau, une guirlande de lumière chaude dans le dos, et le bleu du dehors qui tombe par la gauche"""
    s = bpy.context.scene; ambiance('lythwood_room', .10, 150); vl = bpy.context.view_layer
    for n in ['salle'] + [f'e{r}{c}' for r in range(RANGS) for c in range(COLS)]: vl.lightgroups.add(name=n)
    s.world.lightgroup = 'salle'; bpy.context.view_layer.update(); A = [aire(-10, -7, 9, 620, 5, '#9db4ff', (0, 0, 0)), aire(4, -10, 12, 1500, 7, '#ffe3c4', (0, 1, 1))]
    o = next(o for o in LO if o.type == 'MESH'); am = o.matrix_world @ Vector((-.006, .172, .668)); bas = o.matrix_world @ Vector((-.045, .245, .45))   # l'ampoule, et vers où regarde l'abat-jour
    q = bpy.data.lights.new('ampoule', 'SPOT'); q.energy = 520; q.spot_size = R(128); q.spot_blend = .55; q.shadow_soft_size = .16; q.color = lin('#ffc487'); b = bpy.data.objects.new('ampoule', q); s.collection.objects.link(b); b.location = am; b.rotation_euler = (bas - am).to_track_quat('-Z', 'Y').to_euler()
    m = next(m for m in o.data.materials if m.name.endswith('_light')); n = m.node_tree.nodes['Principled BSDF']; n.inputs['Emission Color'].default_value = (*lin('#ffd9a8'), 1); n.inputs['Emission Strength'].default_value = 26
    return A + [b]
def poser_camera(p, vers, focale=43.45, roulis=0.0, net=None):
    """un téléphone : 45° de large, tout petit objectif (3,9 mm d'ouverture)"""
    s = bpy.context.scene; c = s.camera or camera(0, -8, 3); c.data.sensor_fit = 'HORIZONTAL'; c.data.sensor_width = 36; viser(c, p, vers, focale); c.rotation_euler = (c.rotation_euler.to_matrix() @ Euler((0, 0, R(roulis))).to_matrix()).to_euler()
    if net: c.data.dof.use_dof = True; c.data.dof.focus_distance = net; c.data.dof.aperture_fstop = focale / 1000 / .039
    return c
def coins(ve, c):
    s = bpy.context.scene; bpy.context.view_layer.update(); return [[q.x, 1 - q.y, q.z] for q in (projeter(s, c, ve.matrix_world @ Vector((x * EL / 2, 0, z * EH / 2))) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1)))]
POSES = dict(loin=((.9, -8.6, 5.6), (.1, 0, 1.5)), pres=((.15, -3.75, 2.55), (.02, .3, 1.22)))
if __name__ == '__main__':
    from mathutils import Euler
    s = reglage(1080, 1920, 48, 0); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; g, ch, ve, lp, LO = decor(); A = eclairer(lp, LO); mode = sys.argv[1]
    if mode == 'plaques':
        import json; D = pathlib.Path(sys.argv[2]); D.mkdir(parents=True, exist_ok=True); lumieres_ecran(ch); LX, LY = 1008, 1792; s.render.resolution_x, s.render.resolution_y = LX, LY; vl = bpy.context.view_layer; vl.use_pass_z = True; vl.use_pass_normal = True; vl.cycles.denoising_store_passes = True
        s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(s.render.image_settings, 'media_type') else s.render.image_settings.media_type; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '16'; s.cycles.use_denoising = False
        for k in sys.argv[4:]:
            q = json.loads(pathlib.Path(sys.argv[3]).read_text())[int(k)]; f = D / f'{int(k):02d}.exr'
            if f.exists(): continue
            c = poser_camera(q['p'], q['v'], q['f'], q.get('r', 0), q['net']); s.cycles.samples = q.get('ech', 32); s.render.filepath = str(f); t = time.time(); bpy.ops.render.render(write_still=True); t1 = time.time() - t
            c.data.dof.use_dof = False; s.cycles.samples = 1; s.render.filepath = str(D / f'{int(k):02d}-z.exr'); bpy.ops.render.render(write_still=True); bpy.context.view_layer.update()
            (D / f'{int(k):02d}.json').write_text(json.dumps(dict(M=[list(x) for x in c.matrix_world], f=q['f'], l=LX, h=LY, ecran=[list(ve.matrix_world @ Vector((x * EL / 2, 0, z * EH / 2))) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]))); print('plaque', k, round(t1, 1), round(time.time() - t, 1), 's', flush=True)
    if mode == 'essai':
        T = int(sys.argv[4]) if len(sys.argv) > 4 else 540; ech = int(sys.argv[5]) if len(sys.argv) > 5 else 24; s.render.resolution_x, s.render.resolution_y = T, T * 16 // 9; s.cycles.samples = ech; p, v = POSES[sys.argv[3]]
        im = ve.active_material.node_tree; i = im.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(MOD.parent / 'ecran.png')); b = im.nodes['Principled BSDF']; im.links.new(i.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
        lumieres_ecran(ch); c = poser_camera(p, v, net=(Vector(p) - Vector((0, 0, 1.2))).length)
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name[0] == 'e' and len(o.name) == 3: o.data.energy *= .32; o.data.color = lin('#3b5bff')
        s.render.filepath = sys.argv[2]; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92; t = time.time(); bpy.ops.render.render(write_still=True); print('rendu', round(time.time() - t, 1), 's')
