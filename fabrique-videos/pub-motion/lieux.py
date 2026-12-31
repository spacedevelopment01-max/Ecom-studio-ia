"""Six autres endroits où l'on filme l'écran avec son téléphone : balcon à la mer, chambre de joueur, cuisine au soleil, parc en automne, salle de cinéma, hall de palace.
Tout ce qui est posé est modelé ici ou vient de Poly Haven (domaine public) ; le fond est un vrai lieu photographié à 360° (domaine public aussi).
  python lieux.py essai <lieu> <sortie.jpg> <n° de vue> [taille] [échantillons] [image de l'écran]        python lieux.py plaques <lieu> <dossier> <n°> …
1 unité = 10 cm. Les vues de chaque lieu sont en bas (VUES)."""
import json, math, os, pathlib, sys, time, random
import bureau; from bureau import *
from mathutils import Euler, Vector
CIELS = pathlib.Path(os.environ.get('CIELS', '/tmp/claude-0/s/262362439077/scratchpad/v3/hdri')); COUL = {}
_pr = bureau.principled
def principled(nom, c, *a, **k): return _pr(nom, COUL.get(nom, c), *a, **k)
bureau.principled = principled
def ciel(nom, force, rot, fond=1.0, sat=1.0, teinte=None):
    """un vrai lieu tout autour : il éclaire avec « force », et on le voit avec « fond »"""
    s = bpy.context.scene; w = s.world; t = w.node_tree; N, Lk = t.nodes.new, t.links.new; b = t.nodes['Background']; e = N('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(str(CIELS / f'{nom}.hdr')); m = N('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, R(rot)); c = N('ShaderNodeTexCoord'); Lk(c.outputs['Generated'], m.inputs[0]); Lk(m.outputs[0], e.inputs[0]); h = N('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; Lk(e.outputs[0], h.inputs['Color']); so = h.outputs[0]
    if teinte: mu = N('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = lin(teinte); Lk(so, mu.inputs[0]); so = mu.outputs[0]
    b2 = N('ShaderNodeBackground'); b2.inputs[1].default_value = fond; b.inputs[1].default_value = force; Lk(so, b.inputs[0]); Lk(so, b2.inputs[0]); lp = N('ShaderNodeLightPath'); x = N('ShaderNodeMixShader'); Lk(lp.outputs['Is Camera Ray'], x.inputs[0]); Lk(b.outputs[0], x.inputs[1]); Lk(b2.outputs[0], x.inputs[2]); Lk(x.outputs[0], t.nodes['World Output'].inputs[0])
def groupes(ecran):
    vl = bpy.context.view_layer; s = bpy.context.scene
    for n in ['salle'] + ([f'e{r}{c}' for r in range(RANGS) for c in range(COLS)] if ecran else []): vl.lightgroups.add(name=n)
    s.world.lightgroup = 'salle'
    for o in bpy.data.objects:
        if o.type == 'LIGHT' or any(m and m.name.startswith('lum_') for m in getattr(o.data, 'materials', []) or []): o.lightgroup = 'salle'
def soleil(vers, force, c='#fff1d6', taille=.6):
    d = bpy.data.lights.new('soleil', 'SUN'); d.energy = force; d.angle = R(taille); d.color = lin(c); o = bpy.data.objects.new('soleil', d); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(vers).to_track_quat('-Z', 'Y').to_euler(); return o
def verre(nom, c='#ffffff', rug=0.0, ior=1.45):
    """du verre ou du liquide : la lumière du soleil le traverse aussi (sinon il ferait une ombre noire)"""
    m = matiere(nom, c, rug, transmission=1.0); t = m.node_tree; N, Lk = t.nodes.new, t.links.new; b = t.nodes['Principled BSDF']; b.inputs['IOR'].default_value = ior; tr = N('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*[.25 + .75 * v for v in lin(c)], 1); lp = N('ShaderNodeLightPath'); x = N('ShaderNodeMixShader'); Lk(lp.outputs['Is Shadow Ray'], x.inputs[0]); Lk(b.outputs[0], x.inputs[1]); Lk(tr.outputs[0], x.inputs[2]); Lk(x.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m
def image_mat(nom, im, rug=.6, emission=0.0, vernis=0.0):
    f = TMPB / f'{nom}.png'; im.save(f); m = matiere(nom, '#ffffff', rug, vernis=vernis); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(f)); t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    if emission: t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Emission Color']); t.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = emission
    return m
def boisson(x, y, liquide, paille=None, glacons=3, h=1.25, r=.33, niveau=.86, rondelle=None, graine=1):
    g = random.Random(graine); v = verre('verre_clair'); P = [(0, 0), (r * .82, 0), (r * .86, .03), (r, h - .015), (r - .008, h), (r - .022, h - .01), (r * .84 - .012, .10), (0, .085)]; o = brut(tourner(P, 72), v); o.location = (x, y, 0); doux(o, 1); ra = lambda z: (r * .84 + (r - r * .84) * z / h) - .016
    if liquide: q = brut(tourner([(0, .095), (ra(.1), .10), (ra(h * niveau), h * niveau), (0, h * niveau)], 64), liquide); q.location = (x, y, 0)
    for i in range(glacons): a = i * 2.2 + .4; c = arrondi(.20, .20, .19, .035, .02, verre(f'glacon{i}', '#f4fbff', .04, 1.31), 3); c.location = (x + .13 * math.cos(a), y + .13 * math.sin(a), h * niveau - .10 + .03 * (i % 2)); c.rotation_euler = (g.uniform(-.5, .5), g.uniform(-.5, .5), g.uniform(0, 3))
    if paille:
        A, B = Vector((x - .10, y + .05, .13)), Vector((x + .30, y + .10, h + .72)); n = 13
        for i in range(n): a, b = A.lerp(B, i / n), A.lerp(B, (i + 1) / n); d = b - a; o = brut(cylindre(.034, d.length + .001, .0, 16), principled(f'paille{i % 2}', paille if i % 2 else '#ffffff', .4)); o.location = (a + b) / 2; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    if rondelle:
        im = Image.new('RGB', (512, 512), rondelle[0]); d = ImageDraw.Draw(im); d.ellipse((8, 8, 504, 504), fill=rondelle[1]); d.ellipse((34, 34, 478, 478), fill='#fff8e6')
        for i in range(9): a = 2 * math.pi * i / 9; b = a + 2 * math.pi / 9 - .09; d.pieslice((48, 48, 464, 464), math.degrees(a), math.degrees(b), fill=rondelle[2])
        d.ellipse((240, 240, 272, 272), fill='#fff8e6'); t = brut(cylindre(.27, .05, .008, 48), principled('zeste', rondelle[0], .45)); t.location = (x - r * .92, y - .04, h - .02); t.rotation_euler = (R(82), 0, R(-24)); m = image_mat('rondelle' + rondelle[0][1:], im, .25)
        for s in (-1, 1): p = panneau(.53, .53, m, .264); p.parent = t; p.location = (0, 0, s * .0265); p.rotation_euler = (R(-90) if s > 0 else R(90), 0, 0)
def assiette(x, y, r=.95, c='#fbfaf7'): o = brut(tourner([(0, 0), (r * .55, 0), (r * .60, .03), (r * .97, .11), (r, .125), (r * .985, .135), (r * .62, .055), (0, .045)], 96), principled('faience', c, .12, vernis=.7, taches=.03)); o.location = (x, y, 0); doux(o, 1)
def expresso(x, y, c='#fbfaf7', rz=0):
    m = principled('faience2', c, .12, vernis=.7, taches=.03); s = brut(tourner([(0, 0), (.34, 0), (.40, .03), (.62, .085), (.625, .10), (.60, .105), (.36, .05), (0, .045)], 80), m); s.location = (x, y, 0); doux(s, 1); t = brut(tourner([(0, .05), (.20, .05), (.27, .10), (.315, .24), (.335, .50), (.33, .52), (.312, .515), (.29, .25), (.22, .12), (0, .10)], 72), m); t.location = (x, y, 0); doux(t, 2); k = brut(cylindre(.316, .004, 0, 48), principled('mousse', '#a8683a', .35)); k.location = (x, y, .455)
    a = [(x + math.cos(R(rz)) * (.31 + .15 * math.cos(u)), y + math.sin(R(rz)) * (.31 + .15 * math.cos(u)), .32 + .13 * math.sin(u)) for u in [-1.4 + 2.8 * i / 14 for i in range(15)]]; fil(a, .030, m); c = arrondi(.09, .62, .02, .04, .008, principled('cuillere', '#d9dbe0', .15, 1.0), 2); c.location = (x - .40, y - .22, .10); c.rotation_euler = (0, R(-6), R(28))
def seul(nom, x, y, z, rz, e, garde=0):
    """certains modèles sont livrés en plusieurs exemplaires posés côte à côte : on n'en garde qu'un, au centre"""
    p, O = importer(nom, x, y, z, rz, e); M = [o for o in O if o.type == 'MESH']
    for i, o in enumerate(M):
        if i != garde: bpy.data.objects.remove(o)
        else: o.location = (0, 0, 0)
    return p
# ---------------------------------------------------------------- 1. le balcon au bord de la mer
def balcon():
    COUL.update(alu='#c9ccd2', pave='#bcbfc6'); table = principled('terrazzo', '#f4f1ea', .26, vernis=.25, taches=.05, ech=2); t = table.node_tree; N, Lk = t.nodes.new, t.links.new; co = N('ShaderNodeTexCoord'); vo = N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 5.5; vo.inputs['Randomness'].default_value = 1; Lk(co.outputs['Object'], vo.inputs['Vector']); r = N('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; E = r.color_ramp.elements; E[0].position = 0; E[0].color = (*lin('#d98f6c'), 1); E[1].position = .17; E[1].color = (*lin('#f4f1ea'), 1)
    for p, c in ((.36, '#4f6f73'), (.47, '#f4f1ea'), (.66, '#e8c07a'), (.78, '#f4f1ea')): e = E.new(p); e.color = (*lin(c), 1)
    d = N('ShaderNodeTexVoronoi'); d.inputs['Scale'].default_value = 5.5; Lk(co.outputs['Object'], d.inputs['Vector']); mr = N('ShaderNodeMath'); mr.operation = 'LESS_THAN'; mr.inputs[1].default_value = .30; Lk(d.outputs['Distance'], mr.inputs[0]); sx = N('ShaderNodeSeparateColor'); Lk(vo.outputs['Color'], sx.inputs[0]); Lk(sx.outputs[0], r.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*lin('#f4f1ea'), 1); Lk(r.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color'])
    p = arrondi(9.4, 5.6, .32, .9, .05, table, 6); p.location = (.2, -1.0, -.32); g, ch, ve = ordinateur()
    boisson(2.55, -.15, verre('citronnade', '#fff3a6', 0, 1.33), '#ff5b4d', 3, rondelle=('#f4c51d', '#fff6cf', '#ffe25c')); assiette(-2.72, -.95); importer('croissant', -2.72, -.95, .05, 28, 11); importer('round_spectacles', 2.45, -1.75, .02, 200, 11); seul('cheiridopsis_succulent', -2.55, .95, .58, 10, 4.2); o = brut(tourner([(0, 0), (.36, 0), (.40, .03), (.52, .62), (.52, .66), (.47, .66), (.46, .55), (0, .52)], 64), principled('pot', '#e86f4c', .55, grain=.2)); o.location = (-2.55, .95, 0); q = brut(cylindre(.47, .03, 0, 40), principled('terre', '#3a2a20', .95, grain=.6, ech_grain=20)); q.location = (-2.55, .95, .58)
    ciel('illovo_beach_balcony', .85, float(os.environ.get('ROT', 118)), .95); soleil((.62, .55, -1), 5.2); return ve
# ---------------------------------------------------------------- 2. la chambre du joueur, la nuit
def joueur():
    noir, gris = principled('boitier', '#101116', .42, taches=.08), principled('boitier2', '#1b1d25', .5); t = arrondi(17, 7.0, .25, .05, .018, principled('plateau', '#2a2c38', .38, taches=.10, ech=1.3, grain=.06, ech_grain=300), 4); t.location = (0, -1.0, -.25); mur = principled('mur2', '#8c8fa6', .92, grain=.40, ech_grain=24); m = panneau(44, 44, mur); m.location = (0, 2.9, 6)
    ch = vide(0, .15, .62, -4); D = []; c = arrondi(EL + .12, EH + .22, .10, .05, .02, noir, 4); c.rotation_euler = (R(90), 0, 0); c.location = (0, .115, .165 + EH / 2 - .03); D.append(c); ve = panneau(EL, EH, principled('verre', '#020203', .16, taches=.04, ech=5, spec=.5), .012); ve.location = (0, 0, .165 + EH / 2); ve.name = 'ecran'; D.append(ve); attacher(D, ch)
    p = arrondi(.42, .16, 1.5, .05, .02, noir, 3); p.location = (0, .42, 0); p = arrondi(1.7, 1.05, .05, .30, .015, noir, 4); p.location = (0, .35, 0)
    d = bpy.data.lights.new('bandeau', 'AREA')   # le ruban de lumière derrière l'écran, et celui du bord de la table
    for x, c, w in ((-3.1, '#ff2fa8', 700), (3.1, '#22d3ff', 560)): aire(x, 1.55, 1.7, w, 1.6, c, (x * 1.15, 3.0, 3.0))
    avant = set(bpy.data.objects)
    bi = arrondi(4.6, 2.05, .02, .10, .006, principled('tapis', '#0b0c12', .85, grain=.35, ech_grain=90), 3); bi.location = (.35, -1.45, .0)
    # le clavier : des touches qui s'allument en arc-en-ciel
    kx, ky = -.28, -1.28; k = arrondi(2.95, 1.06, .10, .07, .02, gris, 4); k.location = (kx, ky, .02); im = Image.new('RGBA', (2950, 1060), (0, 0, 0, 0)); dr = ImageDraw.Draw(im); y = .46; import colorsys
    for ha, T in [(.13, RANGEES[0][1])] + [(.15, T) for _, T in RANGEES[1:]]:
        tot = sum(w for _, w in T); u = 2.82 / tot; x = -1.41
        for nom, w in T:
            l = w * u - .032; cx = x + l / 2; h_ = (.92 - .55 * (cx + 1.41) / 2.82 + .04 * y) % 1; col = '#%02x%02x%02x' % tuple(int(255 * v) for v in colorsys.hsv_to_rgb(h_, .82, 1)); q = panneau(l + .03, ha + .03, matiere('lum_' + nom, col, .5, emission=2.6), .02); q.rotation_euler = (R(-90), 0, 0); q.location = (kx + cx, ky + y - ha / 2, .1225); o = arrondi(l, ha, .075, .02, .014, principled('touche2', '#15161c', .45, taches=.06), 3); o.location = (kx + cx, ky + y - ha / 2, .125)
            n = nom.split('|')[-1]
            if n: dr.text(((cx + 1.475) * 1000, (.53 - y + ha / 2) * 1000), n, font=police(62 if len(n) == 1 else 34) if n[0] not in '↹◂▴▸' else ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 60), fill=tuple(int(255 * v) for v in colorsys.hsv_to_rgb(h_, .45, 1)) + (255,), anchor='mm')
            x += w * u
        y -= ha + .032
    q = decal('lettres2', im, 2.95, 1.06, 1.4); q.rotation_euler = (R(-90), 0, 0); q.location = (kx, ky, .2012); q.lightgroup = 'salle'
    s = brut(boule(1, 48), principled('souris2', '#14151b', .35, vernis=.2)); s.scale = (.27, .48, .17); s.location = (1.92, -1.35, .05); s.rotation_euler = (0, 0, R(-6)); b = arrondi(.03, .5, .01, .01, .002, matiere('lum_s', '#22d3ff', .5, emission=5), 2); b.location = (1.92, -1.40, .212)
    g_ = vide(0, 0, 0); [setattr(o, 'parent', g_) for o in set(bpy.data.objects) - avant if o.parent is None and o is not g_]; g_.scale = (.66,) * 3; g_.location = (0, -.42, 0); importer('gamepad', -2.05, -1.30, .02, 24, 8); importer('rubber_duck_toy', 2.05, -.15, 0, 205, 3.0)
    # la tour de l'ordinateur, vitrée, avec ses ventilateurs allumés
    c = arrondi(1.5, 3.2, 3.3, .08, .03, noir, 4); c.location = (-4.35, .9, 0)
    for i in range(3):
        f = brut(boule(1, 8), noir); f.scale = (.001,) * 3; a = brut(tourner([(.36, 0), (.42, 0), (.42, .05), (.36, .05)], 64), matiere('lum_v', ['#ff2fa8', '#9b5cff', '#22d3ff'][i], .5, emission=9)); a.rotation_euler = (R(90), 0, 0); a.location = (-4.35, -.72, .62 + i * 1.0)
        for j in range(7): p = arrondi(.10, .36, .01, .03, .003, gris, 2); g_ = vide(-4.35, -.735, .62 + i * 1.0, 90, 0, 0); p.parent = g_; p.location = (.18 * math.cos(j * .9), .18 * math.sin(j * .9), 0); p.rotation_euler = (0, 0, j * .9 - 1.57)
    # au mur : un cœur en gros pixels allumé, et une étagère de cartouches
    C = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
    for j, l in enumerate(C):
        for i, v in enumerate(l):
            if v == '#': o = arrondi(.20, .20, .10, .03, .01, matiere('lum_coeur', '#ff3b5c' if not (i == 1 and j == 1) else '#ffd7de', .4, emission=3.4), 2); o.rotation_euler = (R(90), 0, 0); o.location = (2.35 + i * .215, 2.86, 4.75 - j * .215)
    e = arrondi(2.9, .75, .07, .02, .008, principled('etag', '#e9eaf0', .5), 3); e.location = (-2.35, 2.5, 3.72)
    for i in range(9): c = arrondi(.21, .55, .74 + .05 * (i % 3), .025, .01, principled(f'cart{i}', ['#ff4f5e', '#ffc42e', '#38b6ff', '#5fd068', '#9b5cff', '#ff8a3d', '#f2f2f6', '#22c7b8', '#ff6fb1'][i], .42), 2); c.location = (-3.55 + i * .262, 2.5, 3.79)
    w = bpy.context.scene.world.node_tree.nodes['Background']; w.inputs[0].default_value = (*lin('#4b57a8'), 1); w.inputs[1].default_value = .16; aire(3, -9, 9, 900, 6, '#c9b4ff', (0, 0, 1)); aire(-6, -5, 8, 500, 4, '#ff9ad6', (0, -1, 0)); return ve
# ---------------------------------------------------------------- 3. la cuisine, un matin de soleil
def cuisine():
    COUL.update(alu='#b9bcc3'); t = arrondi(17, 6.6, .4, .05, .02, principled('quartz', '#f3f3f1', .16, vernis=.4, taches=.05, ech=1.4), 4); t.location = (0, -1.0, -.40); joint = principled('joint', '#cfcac0', .9); m = panneau(40, 24, joint); m.location = (0, 2.42, 8); g = random.Random(4); tuiles = [principled(f'tuile{i}', c, .10, vernis=.6, taches=.04) for i, c in enumerate(('#fdfdfb', '#f7f8f6', '#eef3f3'))]; bl = [principled(f'tuileb{i}', c, .10, vernis=.6, taches=.04) for i, c in enumerate(('#ffd23f', '#ffcb2b'))]
    for j in range(13):
        for i in range(-9, 10): o = arrondi(.97, .48, .06, .02, .015, bl[g.randrange(2)] if j == 5 else tuiles[g.randrange(3)], 2); o.rotation_euler = (R(90) + g.uniform(-.006, .006), 0, 0); o.location = (i * 1.0 + .5 * (j % 2), 2.40, .30 + j * .51)
    gch, ch, ve = ordinateur(); boisson(2.50, -.55, verre('jus', '#ff9d1e', .12, 1.33), '#38b6a5', 2, rondelle=('#ff8a1c', '#fff0d2', '#ffa63a'), graine=5)
    b = brut(tourner([(0, 0), (.45, 0), (.50, .04), (.85, .34), (1.05, .62), (1.03, .64), (.82, .37), (.46, .09), (0, .07)], 96), principled('saladier', '#2f9e93', .16, vernis=.7)); b.location = (-2.95, .55, 0); doux(b, 1); ora = principled('orange', '#ff8412', .42, grain=.55, ech_grain=26)
    for x, y, z, r in ((-.32, -.22, .46, .40), (.42, -.10, .48, .41), (-.02, .42, .50, .40), (.05, .02, 1.02, .41)): o = brut(boule(r, 64), ora); o.location = (-2.95 + x, .55 + y, z); o.scale = (1, 1, .95); q = rond(.03, -2.95 + x + .05, .55 + y - .1, z + r * .93, 'noir', 12)
    importer('food_kiwi_01', 2.98, -1.52, 0, 30, 10); importer('lemon', -2.72, -1.35, 0, 70, 10); importer('food_apple_01', -2.10, -.02, 0, 10, 10); importer('potted_plant_02', 3.35, 1.25, 0, 60, 7.5)
    ciel('lebombo', .75, 150, .6); s = soleil((-.70, .62, -.80), 5.6, '#ffe9c2', .5)   # le soleil passe entre les lames d'un store
    for i in range(16): o = bloc(9, .02, .42, 6.2, -6.5, 1.2 + i * .74, 'blanc'); o.rotation_euler = (R(24), 0, R(42))
    return ve
# ---------------------------------------------------------------- 4. le parc, en automne
def feuille_morte(g, m):
    """une feuille d'érable : un contour à cinq pointes, un peu recroquevillé"""
    P = []; n = 60
    for i in range(n): a = 2 * math.pi * i / n; r = .20 + .16 * abs(math.cos(2.5 * (a - math.pi / 2))) ** 1.6 + .018 * math.cos(a * 15); r *= 1 - .45 * math.exp(-((a - 1.5 * math.pi) / .35) ** 2); P.append((r * math.cos(a), r * math.sin(a)))
    k = g.uniform(.25, .9); z = lambda x, y: k * (x * x + y * y) * 1.4 + .05 * math.sin(7 * x) * k; V = [(0, 0, 0)] + [(x * .5, y * .5, z(x * .5, y * .5)) for x, y in P] + [(x, y, z(x, y)) for x, y in P]; F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o
def parc():
    COUL.update(alu='#d9b8a4', pave='#d2ae99'); g = random.Random(11); n = 24; im = Image.new('RGB', (n * 64, n * 64)); d = ImageDraw.Draw(im)
    for j in range(n):
        for i in range(n): a = (i % 2) + (j % 2); d.rectangle((i * 64, j * 64, i * 64 + 63, j * 64 + 63), fill=('#fbf7ee', '#f6b9a8', '#e8553f')[a])
    a = np.asarray(im).astype(np.float32); yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; a *= (1 - .10 * ((xx // 3 + yy // 3) % 2) * (np.random.default_rng(1).random(xx.shape) * .6 + .4))[..., None]; m = image_mat('nappe', Image.fromarray(a.clip(0, 255).astype(np.uint8)), .9)
    N = 90; V, F, U = [], [], []; T = 15.0; pli = lambda x, y: .06 * math.sin(x * .9 + 1.1 * math.sin(y * .7)) + .045 * math.sin(y * 1.3 + x * .5 + 2) + .02 * math.sin(3.1 * x - 2.2 * y); plat_ = lambda x, y: max(0, min(1, (max(abs(x) / 2.1, abs(y + 1.1) / 1.7) - 1) * 2.2)); haut = lambda x, y: pli(x, y) * plat_(x, y) - .012
    for j in range(N + 1):
        for i in range(N + 1): u, v = i / N, j / N; x, y = (u - .5) * T, (v - .5) * T * .72 - .4; V.append((x, y, haut(x, y))); U.append((u, v * .72))
    for j in range(N):
        for i in range(N): q = j * (N + 1) + i; F.append((q, q + 1, q + N + 2, q + N + 1))
    me = bpy.data.meshes.new('nappe'); me.from_pydata(V, [], F); uv = me.uv_layers.new(); [setattr(uv.data[l.index], 'uv', U[l.vertex_index]) for l in me.loops]; [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('nappe', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    gch, ch, ve = ordinateur()
    ME = [principled(f'feuille{i}', c, .55, vernis=.1) for i, c in enumerate(('#e8a11c', '#d8621b', '#f0c02e', '#b23a1c', '#c98a1e'))]
    for q in ME: q.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = .0
    k = 0
    while k < 60:
        x, y = g.uniform(-6.8, 6.8), g.uniform(-2.9, 4.4)
        if abs(x) < 2.0 and -2.6 < y < 1.0 or (k > 26 and abs(x) < 5): k += 1 if g.random() < .02 else 0; continue
        o = feuille_morte(g, ME[g.randrange(5)]); s = g.uniform(.7, 1.25); o.scale = (s, s, s); o.location = (x, y, haut(x, y) + .02); o.rotation_euler = (g.uniform(-.25, .25), g.uniform(-.25, .25), g.uniform(0, 6.3)); k += 1
    r = random.Random(3); o = feuille_morte(r, ME[1]); o.scale = (.85,) * 3; o.location = (1.18, -2.0, .15); o.rotation_euler = (0, 0, 1.0)
    importer('food_apple_01', 2.35, -1.25, .0, 40, 10.5)
    th = principled('thermos', '#17695f', .30, vernis=.4, taches=.05); x, y = -2.75, .55; q = brut(tourner([(0, 0), (.40, 0), (.43, .04), (.43, 1.75), (.36, 1.95), (0, 1.95)], 72), th); q.location = (x, y, 0); q = brut(tourner([(0, 1.95), (.35, 1.95), (.35, 2.02), (.38, 2.04), (.37, 2.62), (.33, 2.68), (0, 2.68)], 64), principled('gobelet', '#e9e6df', .3, .6)); q.location = (x, y, 0); expresso(-2.55, -1.15, '#fff6e2', 200)
    ciel('sunny_vondelpark', .85, float(os.environ.get('ROT', 200)), 1.25, 1.05); soleil((.45, -.75, -.62), 6.0, '#ffd9a0', .8); return ve
# ---------------------------------------------------------------- 5. la salle de cinéma
def popcorn(g, x, y, z, m, s=.085):
    O = []
    for i in range(5): a = g.uniform(0, 6.28); b = g.uniform(-.6, 1); r = s * g.uniform(.62, 1.05); o = brut(boule(r, 14), m); o.location = (x + .75 * s * math.cos(a) * (1 - abs(b) * .4), y + .75 * s * math.sin(a) * (1 - abs(b) * .4), z + b * s * .7); O.append(o)
    return O
def cinema():
    COUL.update(alu='#2b2d33', pave='#25272c'); g = random.Random(5); t = arrondi(11, 5.2, .22, .3, .03, principled('tablette', '#121216', .30, taches=.10, ech=1.6, vernis=.2), 5); t.location = (0, -1.1, -.22); gch, ch, ve = ordinateur(); vel = principled('velours', '#8f0f18', .82, grain=.5, ech_grain=70); vel.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .5
    for i in range(-3, 4):   # le rang de devant : les dossiers rouges
        o = arrondi(2.55, .55, 3.7, .24, .16, vel, 6); o.location = (i * 2.95 + .6, 3.3, -1.9); o.rotation_euler = (R(-9), 0, 0); b = arrondi(.24, 1.6, .20, .08, .04, principled('accoudoir', '#0d0d10', .4), 3); b.location = (i * 2.95 + .6 + 1.475, 2.7, .25)
    im = Image.new('RGB', (1024, 512), '#f7f0e2'); d = ImageDraw.Draw(im)
    for i in range(16): d.rectangle((i * 64, 0, i * 64 + 31, 511), fill='#d3121f')
    x, y, h = 2.62, .05, 1.75; m = image_mat('seau', im, .5, vernis=.2); n = 64; V, F, U = [], [], []
    for i in range(n + 1):
        a = 2 * math.pi * i / n; w = .02 * math.cos(a * 16)
        for z, r in ((0, .52), (h, .78 + w)): V.append((r * math.cos(a), r * math.sin(a), z + (.03 * math.cos(a * 16) if z else 0))); U.append((i / n, z / h))
    F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]; me = bpy.data.meshes.new('seau'); me.from_pydata(V, [], F); uv = me.uv_layers.new(); [setattr(uv.data[l.index], 'uv', U[l.vertex_index]) for l in me.loops]; [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('seau', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o.location = (x, y, 0)
    mp = [principled(f'mais{i}', c, .75, grain=.5, ech_grain=40) for i, c in enumerate(('#fff6da', '#ffe9ad', '#fff9ea', '#f6d488'))]
    for i in range(150): a = g.uniform(0, 6.28); r = .72 * math.sqrt(g.random()); popcorn(g, x + r * math.cos(a), y + r * math.sin(a), h - .12 + .34 * (1 - (r / .72) ** 2) + g.uniform(-.05, .08), mp[g.randrange(4)])
    for px, py in ((1.85, -.95), (2.15, -1.35), (2.75, -1.05), (1.95, -1.75), (3.1, -1.5), (-1.95, -2.05), (2.45, -1.95)): popcorn(g, px, py, .07, mp[g.randrange(4)])
    r_, bl = verre('rouge3d', '#ff2a2a'), verre('bleu3d', '#25b9ff'); pap = principled('carton', '#f6f3ec', .8); G = []   # les lunettes en carton
    for s, v in ((-1, r_), (1, bl)):
        for a, b, c, e in ((.44, .07, 0, .165), (.44, .09, 0, -.155), (.07, .40, -.22, 0), (.07, .40, .22, 0)): o = arrondi(a, b, .012, .02, .003, pap, 2); o.location = (s * .29 + c, e, 0); G.append(o)
        o = arrondi(.42, .30, .004, .01, .001, v, 2); o.location = (s * .29, 0, .004); G.append(o); o = arrondi(.09, 1.05, .012, .03, .003, pap, 2); o.location = (s * .53, .55, .0); G.append(o)
    gg = vide(-2.55, -1.55, .02, 0, 0, 24); attacher(G, gg); gg.scale = (1.35,) * 3
    go = brut(tourner([(0, 0), (.36, 0), (.38, .04), (.50, 1.45), (.52, 1.48), (.52, 1.54), (0, 1.56)], 72), principled('gobelet2', '#d3121f', .35, vernis=.3)); go.location = (-2.75, .35, 0); c = brut(cylindre(.53, .07, .02, 64), principled('couvercle', '#f4f4f4', .3, vernis=.3)); c.location = (-2.75, .35, 1.55); tube(.045, 1.15, -2.68, .30, 1.6, 'blanc', rx=-8, ry=9)
    ciel('pretville_cinema', .10, float(os.environ.get('ROT', 90)), .5); aire(-7, 6, 9, 2200, 3, '#ffb36b', (0, 2, 1)); aire(8, 7, 8, 1700, 3, '#ff7a4a', (1, 2, 1)); aire(0, -9, 10, 420, 6, '#9fb4ff', (0, 0, 1)); return ve
# ---------------------------------------------------------------- 6. le hall d'un palace, l'après-midi
def marbre(nom, fond, veine, dore, ech=1.0):
    """un marbre poli : de grandes veines et de fines veines dorées"""
    m = principled(nom, '#ffffff', .07, vernis=.55, taches=.02, ech=1.5); t = m.node_tree; N, Lk = t.nodes.new, t.links.new; b = t.nodes['Principled BSDF']; co = N('ShaderNodeTexCoord')
    def crete(e, w, det, dis):
        z = N('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = e * ech; z.inputs['Detail'].default_value = det; z.inputs['Distortion'].default_value = dis; Lk(co.outputs['Object'], z.inputs['Vector']); r = N('ShaderNodeValToRGB'); E = r.color_ramp.elements; E[0].position = .5 - w; E[0].color = (0, 0, 0, 1); E[1].position = .5 + w; E[1].color = (0, 0, 0, 1); q = E.new(.5); q.color = (1, 1, 1, 1); Lk(z.outputs[0], r.inputs[0]); return r.outputs[0]
    def mele(f, a, c, k): x = N('ShaderNodeMix'); x.data_type = 'RGBA'; g = N('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = k; Lk(f, g.inputs[0]); Lk(g.outputs[0], x.inputs[0]); x.inputs[7].default_value = (*lin(c), 1); (setattr(x.inputs[6], 'default_value', (*lin(a), 1)) if isinstance(a, str) else Lk(a, x.inputs[6])); return x.outputs[2]
    Lk(mele(crete(.8, .010, 3, 1.8), mele(crete(.55, .10, 4, 1.6), fond, veine, .85), dore, .85), b.inputs['Base Color']); return m
def palace():
    """la table de marbre vert, cerclée de laiton, dans un vrai hall de château ; la sonnette du film est posée à côté de l'ordinateur"""
    COUL.update(alu='#cfc7b8'); or_ = principled('or', '#e8b45a', .10, 1.0, taches=.03, ech=4); laque = principled('laque', '#0a4a34', .10, vernis=.7); t = arrondi(9.8, 6.0, .30, 1.3, .06, marbre('calacatta', '#f6f3ec', '#cfc8bb', '#d9ab5c', .55), 6); t.location = (.1, -1.0, -.30); c = arrondi(9.92, 6.12, .15, 1.36, .05, or_, 5); c.location = (.1, -1.0, -.24); t['couche'] = c['couche'] = 0; g, ch, ve = ordinateur()
    r = .56; x, y = 2.42, -.55; o = [brut(tourner([(0, 0), (r * 1.18, 0), (r * 1.18, .035), (r * 1.06, .115), (0, .115)], 96), laque), brut(tourner([(r * 1.10, 0), (r * 1.22, 0), (r * 1.22, .03), (r * 1.10, .03)], 96), or_), brut(tourner([(r * .97, .150), (r, .145), (r, .158), (r * .93, .172)] + [(r * .90 * math.cos(a) ** .92, .178 + r * .60 * math.sin(a)) for a in [math.pi / 2 * .96 * i / 30 for i in range(31)]], 128), or_), brut(tourner([(.034, .48), (.034, .60)], 32), or_), brut(tourner([(0, .585), (.085, .585), (.104, .61), (.085, .645), (0, .660)], 64), or_)]
    for q in o: q.location = (x, y, 0); doux(q, 2)
    expresso(-2.62, -.62, '#fbfaf7', 200); assiette(-2.72, .62, .50); g_ = random.Random(3)
    for i, c_ in enumerate(('#f3a6a0', '#f7e2b4', '#8fc7a4', '#f3a6a0', '#f7e2b4')):   # des macarons
        a = i * 1.256; q = (-2.72 + .23 * math.cos(a) * (i < 4), .62 + .23 * math.sin(a) * (i < 4), .06 + .17 * (i == 4)); m = principled(f'macaron{i}', c_, .55, grain=.35, ech_grain=60)
        for z in (0, .10): k = brut(tourner([(0, z), (.155, z), (.170, z + .025), (.150, z + .055), (.09, z + .072), (0, z + .076)], 48), m); k.location = q; doux(k, 1)
        k = brut(cylindre(.150, .03, .004, 40), principled('creme_m', '#fff4dd', .5)); k.location = (q[0], q[1], q[2] + .088)
    G = vide(2.62, -1.95, .035, 0, 0, 24); P = []   # la clé et son étiquette de laque
    for i in range(3): a = i * 2.094 + math.pi / 2; P.append(fil([(.115 * math.cos(a) + .085 * math.cos(u), .47 + .115 * math.sin(a) + .085 * math.sin(u), 0) for u in [6.2832 * k / 24 for k in range(25)]], .024, or_))
    P += [fil([(0, .36, 0), (0, -.42, 0)], .030, or_), arrondi(.16, .10, .05, .012, .008, or_, 3), arrondi(.12, .07, .05, .012, .008, or_, 3)]; P[-2].location = (.10, -.36, -.025); P[-1].location = (.08, -.20, -.025)
    e = arrondi(.52, .86, .035, .10, .012, laque, 4); e.location = (-.52, .30, -.03); f = arrondi(.56, .90, .022, .12, .008, or_, 4); f.location = (-.52, .30, -.033); im = Image.new('RGBA', (520, 860), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.text((260, 450), 'CLAP', font=police(168, 800), fill='#f6e3b8', anchor='mm'); d.ellipse((230, 90, 290, 150), fill='#f6e3b8'); l = decal('etiquette', im, .52, .86, 0, .3); l.rotation_euler = (R(-90), 0, 0); l.location = (-.52, .30, .0125); P += [e, f, l]; attacher(P, G)
    deja = set(bpy.data.objects); ev = marbre('emeraude', '#0c5a42', '#063426', '#d8a94f', .10)   # deux colonnes de marbre vert, un lustre, une plante
    for x, y in ((-6.6, 9.5), (6.4, 8.2)):
        o = [brut(cylindre(1.45, 46, .1, 96), ev), brut(tourner([(0, 0), (2.3, 0), (2.3, .9), (1.95, 1.2), (2.05, 1.6), (1.62, 2.2), (1.46, 2.6), (0, 2.6)], 96), or_)]; o[0].location = (x, y, 15.5); o[1].location = (x, y, -7.5); [doux(q, 2) for q in o]
        b = brut(tourner([(1.44, 0), (1.62, .1), (1.62, .5), (1.44, .6)], 96), or_); b.location = (x, y, 2.4); doux(b, 2)
    amp = matiere('lum_lustre', '#ffd08a', .4); q = amp.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = (*lin('#ffbf6b'), 1); q.inputs['Emission Strength'].default_value = 26
    cx, cy, cz = 1.2, 17, 8.0
    for ra, z, n in ((4.2, 0, 18), (2.6, 1.7, 12)):
        fil([(cx + ra * math.cos(6.2832 * k / 60), cy + ra * math.sin(6.2832 * k / 60), cz + z) for k in range(61)], .13, or_)
        for k in range(n):
            a = 6.2832 * k / n; u, v = cx + ra * math.cos(a), cy + ra * math.sin(a); f = brut(tourner([(0, 0), (.10, .05), (.19, .28), (.12, .58), (0, .86)], 20), amp); f.location = (u, v, cz + z + .55); f = brut(cylindre(.13, .55, .02, 20), principled('bougie', '#fff6e2', .4)); f.location = (u, v, cz + z)
            if k % 3 == 0: fil([(u, v, cz + z), (cx + (u - cx) * .4, cy + (v - cy) * .4, cz + z + 2.6), (cx, cy, cz + 5.2)], .05, or_)
    fil([(cx, cy, cz + 5), (cx, cy, cz + 30)], .09, or_); importer('potted_plant_04', -4.9, 4.4, -4.6, 40, 9)
    for o in bpy.data.objects:
        if o not in deja: o['couche'] = 1
    ciel('solitude_interior', 1.05, float(os.environ.get('ROT', 180)), .92, 1.0, '#fff3e4'); soleil((.62, .55, -.95), 4.2, '#ffe2b0', 1.2); aire(-6, -5, 7, 320, 3, '#ffd9a0', (0, 0, 1)); return ve
LIEUX = dict(balcon=(balcon, False), joueur=(joueur, True), cuisine=(cuisine, False), parc=(parc, False), cinema=(cinema, True), palace=(palace, False))
V_ = lambda *L: [dict(p=l[:3], v=l[3:6], f=36, net=round(math.dist(l[:3], (l[3], l[4] - .1, l[5])), 3), ech=l[6] if len(l) > 6 else 24) for l in L]
VUES = dict(
    balcon=V_((-1.75, -5.9, 3.9, -.05, .2, 1.55), (-1.15, -4.55, 2.95, 0, .3, 1.38), (-.35, -3.85, 2.45, 0, .3, 1.32), (.55, -3.75, 2.55, 0, .3, 1.32), (1.15, -4.05, 2.75, 0, .3, 1.36), (.3, -4.7, 3.3, 0, .28, 1.45)),
    joueur=V_((1.35, -6.6, 4.5, 0, .2, 2.0), (.75, -5.0, 3.35, 0, .15, 1.78), (.10, -4.0, 2.60, 0, .15, 1.72), (-.75, -3.95, 2.55, 0, .15, 1.72), (.95, -4.05, 2.35, 0, .15, 1.72), (0, -4.8, 3.6, 0, .15, 1.8)),
    cuisine=V_((0, -6.2, 5.2, 0, .1, 1.35), (.35, -4.9, 3.6, 0, .25, 1.38), (.9, -3.95, 2.7, 0, .3, 1.32), (.05, -3.7, 2.5, 0, .3, 1.32), (-.85, -3.85, 2.55, 0, .3, 1.32), (-.35, -4.6, 3.15, 0, .28, 1.42)),
    parc=V_((1.9, -5.7, 3.0, .1, .2, 1.45), (1.35, -4.5, 2.45, .02, .3, 1.36), (.5, -3.85, 2.30, 0, .3, 1.32), (-.35, -3.80, 2.55, 0, .3, 1.32), (-1.1, -4.0, 2.65, 0, .3, 1.34), (0, -4.7, 3.2, 0, .28, 1.45)),
    cinema=V_((-1.3, -6.3, 4.3, .1, .2, 1.75), (-.8, -4.9, 3.2, 0, .27, 1.48), (-.1, -3.85, 2.45, 0, .3, 1.33), (.8, -3.85, 2.50, 0, .3, 1.33), (-.95, -3.90, 2.45, 0, .3, 1.33), (.2, -4.7, 3.2, 0, .28, 1.45)),
    palace=V_((1.7, -6.1, 4.0, .1, .2, 1.55, 16), (1.05, -4.7, 3.0, 0, .3, 1.40, 16), (.30, -3.90, 2.48, 0, .3, 1.32, 16), (-.65, -3.80, 2.55, 0, .3, 1.32, 16), (1.05, -3.95, 2.60, 0, .3, 1.33, 16), (-.2, -4.7, 3.25, 0, .28, 1.45, 16)) + [dict(p=(.9, -4.6, 2.9), v=(.35, .3, 1.5), f=21, net=4.6, ech=14, couche=n, taille=(1512, 2688)) for n in (0, 1)] + V_((2.1, -5.15, 2.88, .85, .2, 1.05, 16)))
if __name__ == '__main__':
    mode, lieu = sys.argv[1:3]; f, ecr = LIEUX[lieu]; s = reglage(1080, 1920, 48, 0); s.cycles.max_bounces = 9; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 8; s.cycles.transparent_max_bounces = 12; s.cycles.sample_clamp_indirect = 6; ve = f(); ch = ve.parent
    if ecr: lumieres_ecran(ch)
    bpy.context.view_layer.update(); groupes(ecr)
    if ecr:
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name[0] == 'e' and len(o.name) == 3: o.lightgroup = o.name
    if mode == 'plaques':
        D = pathlib.Path(sys.argv[3]); D.mkdir(parents=True, exist_ok=True); LX, LY = 1008, 1792; s.render.resolution_x, s.render.resolution_y = LX, LY; vl = bpy.context.view_layer; vl.use_pass_z = True; vl.use_pass_normal = True; vl.cycles.denoising_store_passes = True
        if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
        s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '16'; s.cycles.use_denoising = False
        for k in map(int, sys.argv[4:]):
            q = VUES[lieu][k]; LX, LY = q.get('taille', (1008, 1792)); s.render.resolution_x, s.render.resolution_y = LX, LY; f = D / f'{k:02d}.exr'
            for o in bpy.data.objects:   # une vue « couche » montre ce qu'il y a derrière : le reste ne se voit plus, mais garde ses ombres et ses reflets
                if o.type != 'LIGHT': o.visible_camera = o.get('couche', 2) <= q.get('couche', 9)
            c = poser_camera(q['p'], q['v'], q['f'], 0, q['net']); s.cycles.samples = q['ech']; s.render.filepath = str(f); t = time.time(); bpy.ops.render.render(write_still=True); t1 = time.time() - t
            c.data.dof.use_dof = False; s.cycles.samples = 1; s.render.filepath = str(D / f'{k:02d}-z.exr'); bpy.ops.render.render(write_still=True); bpy.context.view_layer.update()
            (D / f'{k:02d}.json').write_text(json.dumps(dict(M=[list(x) for x in c.matrix_world], f=q['f'], l=LX, h=LY, **({'couche': q['couche']} if 'couche' in q else {}), ecran=[list(ve.matrix_world @ Vector((x * EL / 2, 0, z * EH / 2))) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]))); print('plaque', k, round(t1, 1), round(time.time() - t, 1), 's', flush=True)
    else:
        T = int(sys.argv[5]) if len(sys.argv) > 5 else 540; s.render.resolution_x, s.render.resolution_y = T, T * 16 // 9; s.cycles.samples = int(sys.argv[6]) if len(sys.argv) > 6 else 24; q = VUES[lieu][int(sys.argv[4])]
        im = ve.active_material.node_tree; i = im.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(sys.argv[7] if len(sys.argv) > 7 else str(MOD.parent / 'ecran.png')); b = im.nodes['Principled BSDF']; im.links.new(i.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0 if not ecr else .35
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name[0] == 'e' and len(o.name) == 3: o.data.energy *= .10
        poser_camera(q['p'], q['v'], q['f'], 0, q['net']); s.render.filepath = sys.argv[3]
        if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'IMAGE'
        s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92; t = time.time(); bpy.ops.render.render(write_still=True); print('rendu', round(time.time() - t, 1), 's')
