"""le tableau d'enquête du style « dossier » : un vrai tableau accroché au mur (liège, feutrine ou planches), le bureau devant lui, et ce qu'on y punaise.
python enquete.py fond:<matiere>[:loin] …  →  sorties/bureau-dos_<matiere>.png (de près : la matière seule, elle remplit l'écran) et bureau-dos_<matiere>_loin.png (le tableau entier, dans son cadre)
python enquete.py objet:<nom> …  →  sorties/ast-dos_<nom>.png, -r.png (ce qui prend une couleur) et -o.png (son ombre)
python enquete.py devant  →  sorties/table-dos_devant.png (le bureau, vu de face)        python enquete.py papiers  →  sorties/piece-pap_<nom>.png
Repère : 1 unité = 100 points de l'écran, (0, 0) = le milieu de l'écran. La lumière vient d'en haut à gauche, comme celle du sculpteur."""
import json
from feuilles import *
from vivants import tube
from mathutils import Matrix, Quaternion
CADRE = (62, 318, 1018, 1548)   # de loin : ce qu'on voit du tableau, à l'intérieur du cadre (gauche, haut, droite, bas)
Q = float(os.environ.get('QUALITE', '1'))


# ---------------------------------------------------------------- les matières
def liege(e=1.0, valeur=1.0):
    """le liège : des grains serrés, tous de la même famille de bruns, quelques éclats d'écorce, un fin duvet ; les grains sont mesurés en unités de l'écran, quel que soit le plan"""
    m = bpy.data.materials.new('liege'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.95; b.inputs['Specular IOR Level'].default_value = 0.15; L = t.links.new; N = t.nodes.new
    co = N('ShaderNodeNewGeometry'); dn = N('ShaderNodeTexNoise'); dn.inputs['Scale'].default_value = 3.4 / e; dn.inputs['Detail'].default_value = 2; L(co.outputs['Position'], dn.inputs['Vector']); mx = N('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = (0.22 * e,) * 3
    L(dn.outputs['Color'], mx.inputs[0]); L(co.outputs['Position'], mx.inputs[2])
    def rampe(P_, constant=False):
        r = N('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT' if constant else 'LINEAR'
        while len(r.color_ramp.elements) < len(P_): r.color_ramp.elements.new(0.5)
        for q, (p, c) in zip(r.color_ramp.elements, P_): q.position = p; q.color = (*lin(c)[:3], 1)
        return r
    def grain(ech): v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = ech / e; L(mx.outputs[0], v.inputs['Vector']); s = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], s.inputs[0]); return s
    def mele(mode, k, A, B): x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; (L(k, x.inputs['Factor']) if hasattr(k, 'links') else setattr(x.inputs['Factor'], 'default_value', k)); L(A, x.inputs['A']); (L(B, x.inputs['B']) if hasattr(B, 'links') else setattr(x.inputs['B'], 'default_value', (*lin(B)[:3], 1))); return x.outputs['Result']
    s1, s2 = grain(3.1), grain(7.5); c1 = rampe([(0.0, '#b98552'), (0.35, '#c8955f'), (0.7, '#d3a36c'), (1.0, '#dfb47f')]); L(s1.outputs[0], c1.inputs[0]); c2 = rampe([(0.0, '#a8743f'), (0.35, '#c9965f'), (0.75, '#d6a770'), (1.0, '#e8c492')]); L(s2.outputs[1], c2.inputs[0]); a = mele('MIX', 0.5, c1.outputs[0], c2.outputs[0])
    e1 = rampe([(0.0, '#ffffff'), (0.035, '#000000')], True); L(s2.outputs[2], e1.inputs[0]); a = mele('MIX', e1.outputs[0], a, '#7a4d2b')
    j = N('ShaderNodeTexVoronoi'); j.feature = 'DISTANCE_TO_EDGE'; j.inputs['Scale'].default_value = 3.1 / e; L(mx.outputs[0], j.inputs['Vector']); jr = rampe([(0.0, '#c9c9c9'), (0.045, '#ffffff'), (1.0, '#ffffff')]); L(j.outputs[0], jr.inputs[0]); a = mele('MULTIPLY', 1.0, a, jr.outputs[0])
    fn = N('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 24 / e; fn.inputs['Detail'].default_value = 3; L(co.outputs['Position'], fn.inputs['Vector']); fr = rampe([(0.30, '#d6d6d6'), (0.55, '#ffffff')]); L(fn.outputs[0], fr.inputs[0]); a = mele('MULTIPLY', 0.7, a, fr.outputs[0])
    h = N('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = valeur; L(a, h.inputs['Color']); L(h.outputs[0], b.inputs['Base Color'])
    f = N('ShaderNodeMath'); f.operation = 'MULTIPLY_ADD'; f.inputs[1].default_value = 0.5; L(s2.outputs[0], f.inputs[0]); L(jr.outputs[0], f.inputs[2]); f2 = N('ShaderNodeMath'); f2.operation = 'MULTIPLY_ADD'; f2.inputs[1].default_value = 0.5; L(fn.outputs[0], f2.inputs[0]); L(f.outputs[0], f2.inputs[2])
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.45; bu.inputs['Distance'].default_value = 0.035 * e; L(f2.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def cadre_bois(z=0.34, m=None, e=0.62, boite_=CADRE):
    x0, y0, x1, y1 = boite_; X, Y = P((x0 + x1) / 2, (y0 + y1) / 2); l, h = (x1 - x0) / 100, (y1 - y0) / 100; m = m or texture('oak_veneer_03', '2k', 1.4, 0.42, '#c78a4c', 0.7)
    for a, b, L, H, r in ((0, h / 2 + e / 2, l + 2 * e, e, 0), (0, -h / 2 - e / 2, l + 2 * e, e, 0), (-l / 2 - e / 2, 0, h, e, 90), (l / 2 + e / 2, 0, h, e, 90)): poser(boite(L, H, 0.5, 0.09, 5), X + a, Y + b, z - 0.25, 0, 0, r, m=m)
def fond_tableau(m, z=0.0, boite_=CADRE): x0, y0, x1, y1 = boite_; X, Y = P((x0 + x1) / 2, (y0 + y1) / 2); return plan((x1 - x0) / 100 + 0.1, (y1 - y0) / 100 + 0.1, X, Y, z, m=m)


BOIS = {'liege': '#c78a4c', 'feutre': '#a8683a', 'planches': '#8a5a34'}   # le bois du cadre de chaque tableau
def cadres():
    """une baguette du cadre vue de près, une par tableau (1160 × 260 points) : le moteur la répète en miroir le long du bord du tableau"""
    prise(int(Q * 72)); plan(34, 34, 0, 0, -0.6, m=M('#8a8a86', 0.9))
    for k, (nom, c) in enumerate(BOIS.items()): X, Y = P(540, 400 + 560 * k); poser(boite(16, 2.6, 1.2, 0.26, 8), X, Y, 0, 0, 0, 0, m=texture('oak_veneer_03', '2k', 0.42, 0.4, c, 0.9))
    f = O / 'cadres-dos.tmp.png'; rendre(f); im = Image.open(f).convert('RGB')
    for k, nom in enumerate(BOIS): y = 400 + 560 * k + 71; im.crop((0, y - 130, 1160, y + 130)).save(O / f'piece-dos_cadre_{nom}.png')
    f.unlink()

# ---------------------------------------------------------------- ce qu'on accroche ou qu'on pose
def rubalise(x, y, a, L=16.0, p=0.92, z=0.05, g=2):
    """le ruban jaune et noir des enquêteurs, à peine froissé (rien n'y est écrit)"""
    n, k = 260, 8; q = random.Random(g); V, F = [], []; w = [(q.uniform(.6, 1.7), q.uniform(0, 6.3), q.uniform(.02, .07)) for _ in range(6)]
    for i in range(n + 1):
        for j in range(k + 1): u = (i / n - .5) * L; v = (j / k - .5) * p; V.append((u, v + 0.05 * math.sin(u * .7), 0.05 + sum(c * (1 + math.sin(u * f + d + v * 1.3)) for f, d, c in w) * .5))
    for i in range(n):
        for j in range(k): c = i * (k + 1) + j; F.append((c, c + k + 1, c + k + 2, c + 1))
    me = bpy.data.meshes.new('ruban'); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices): uv.data[li].uv = ((vi // (k + 1)) / n, (vi % (k + 1)) / k)
    me.update(); o = bpy.data.objects.new('ruban', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.012; l, h = int(L * 90), int(p * 90); i = Image.new('RGB', (l, h), (247, 201, 28)); d = ImageDraw.Draw(i)
    for c in range(-h, l + h, 118): d.polygon([(c, h), (c + 58, h), (c + 58 + h, 0), (c + h, 0)], fill=(28, 26, 24))
    pth = TEX / 'rubalise.png'; i.save(pth); X, Y = P(x, y); poser(o, X, Y, z, 0, 0, a, m=matiere_image(pth, 0.38, 0, 700, 0.35)); return o
def cle_ancienne(x, y, a, e=1.0, c='#8d7a55', z=0.12):
    """une clé d'autrefois : l'anneau ajouré, la tige, le panneton"""
    m = M(c, 0.34, metal=1.0, bosse=(9, 0.12)); X, Y = P(x, y); ca, sa = math.cos(R(a)), math.sin(R(a)); at = lambda u, v=0: (X + (u * ca - v * sa) * e, Y + (u * sa + v * ca) * e)
    for u, v, r in ((-1.62, 0, .36), (-1.98, .26, .22), (-1.98, -.26, .22)): q = tore(r * e, 0.075 * e); poser(q, *at(u, v), z, m=m)
    for u, L, r in ((-.1, 2.6, .085), (-1.2, .22, .15), (-1.02, .10, .18)): poser(cylindre(r * e, L * e, 0.02, 48), *at(u), z, 0, 90, a, m=m)
    for u, l, h in ((.94, .16, .62), (1.16, .16, .50), (.75, .13, .40)): poser(boite(l * e, h * e, 0.10 * e, 0.02, 3), *at(u, -h / 2 * 1.0), z, 0, 0, a, m=m)
def trousseau(x, y):
    """deux clés sur un anneau, pendues à une punaise"""
    X, Y = P(x, y); q = tore(0.62, 0.05); poser(q, X, Y - 0.60, 0.16, 8, 0, 0, m=M('#b9bec6', 0.25, metal=1.0)); cle_ancienne(x - 34, y + 318, -99, 1.0, '#8d7a55'); cle_ancienne(x + 62, y + 296, -76, 0.86, '#7d8188', 0.24); punaise(x, y, '#2f6fb0', 0.10)
def enveloppe(x, y, a, l=4.7, h=3.3, c='#c99a5f', z=0.03):
    """une enveloppe de papier fort, fermée par une ficelle autour de deux rondelles rouges"""
    m = matiere_image(papier('dos-kraft', c, None, 1.0, 0.03, 1000, 720), 0.9, 0.35, 700); X, Y = P(x, y); ca, sa = math.cos(R(a)), math.sin(R(a)); at = lambda u, v: (X + u * ca - v * sa, Y + u * sa + v * ca)
    poser(boite(l, h, 0.05, 0.02, 2), X, Y, z, 0, 0, a, m=M(c, 0.9, bosse=(26, 0.25))); r = plan(l, h, X, Y, z + 0.03, 0, 0, a, m=m)
    cu = bpy.data.curves.new('rabat', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.012; cu.bevel_depth = 0.008; sp = cu.splines.new('POLY'); V = [(-l / 2, h / 2), (l / 2, h / 2), (l * .36, -h * .02), (-l * .36, -h * .02)]; sp.points.add(3); sp.use_cyclic_u = True
    for p, v in zip(sp.points, V): p.co = (*v, 0, 1)
    o = bpy.data.objects.new('rabat', cu); bpy.context.scene.collection.objects.link(o); poser(o, X, Y, z + 0.075, 0, 0, a, m=M('#d2a66d', 0.9, bosse=(26, 0.25)))
    for v in (h * .12, -h * .20): poser(cylindre(0.24, 0.04, 0.012, 48), *at(0, v), z + 0.11, m=M('#a8281e', 0.6)); poser(boule(0.06, 24), *at(0, v), z + 0.14, 0, 0, 0, (1, 1, .5), m=M('#c9ccd2', 0.25, metal=1.0))
    pts = [(*at(.10, h * .12), z + .15), (*at(.17, h * .02), z + .13), (*at(-.17, -h * .10), z + .13), (*at(-.10, -h * .20), z + .15), (*at(.12, -h * .27), z + .15), (*at(.20, -h * .12), z + .14), (*at(-.12, h * .10), z + .15), (*at(-.02, h * .22), z + .15), (*at(.30, h * .06), z + .10), (*at(.62, -h * .10), z + .08), (*at(.80, -h * .30), z + .08)]
    fil_de_fer(pts, 0.028, M('#efe4cd', 0.9))
def tirage(x, y, a, l=2.5, h=3.0, c='#f4efe2', dedans='#3b3a36', z=0.03):
    """le dos d'une vieille photo, ou une photo trop sombre pour qu'on y voie quelque chose"""
    X, Y = P(x, y); poser(boite(l, h, 0.035, 0.012, 2), X, Y, z, 0, 0, a, m=M(c, 0.55, 0.15)); plan(l - .36, h - .62, X - math.sin(R(a)) * .13, Y + math.cos(R(a)) * .13, z + 0.022, 0, 0, a, m=M(dedans, 0.22, 0.5, bosse=(2.2, 0.5)))
def allumettes(x, y, a, c='#b3261c'):
    X, Y = P(x, y); poser(boite(2.2, 1.25, 0.46, 0.04, 3), X, Y, 0.23, 0, 0, a, m=M(c, 0.55, 0.15)); poser(boite(2.22, 1.10, 0.36, 0.02, 3), X, Y, 0.23, 0, 0, a, m=M('#e2c89c', 0.8)); poser(boite(1.5, 0.72, 0.03, 0.01, 2), X, Y, 0.465, 0, 0, a, m=M('#f3e2ba', 0.7))
def chemise(x, y, a, l=8.6, h=5.4, c='#d9b073', z=0.0, dossier=True):
    """la chemise cartonnée, ses feuilles qui dépassent, son trombone"""
    X, Y = P(x, y); ca, sa = math.cos(R(a)), math.sin(R(a)); at = lambda u, v: (X + u * ca - v * sa, Y + u * sa + v * ca); poser(boite(l, h, 0.06, 0.03, 3), X, Y, z + 0.03, 0, 0, a, m=M('#c79a5c', 0.85, bosse=(18, 0.2)))
    for i, (du, dv, r) in enumerate(((.10, .22, 1.4), (-.06, .15, -1.0), (.05, .10, .5))): poser(boite(l - .5, h - .2, 0.02, 0.006, 2), *at(du, dv), z + 0.075 + 0.02 * i, 0, 0, a + r, m=M(['#f7f1e2', '#efe6d0', '#faf6ea'][i], 0.92))
    cu = bpy.data.curves.new('ch', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.02; cu.bevel_depth = 0.014; sp = cu.splines.new('POLY'); w = l * .30; V = [(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2 - .55), (-l / 2 + w + .55, h / 2 - .55), (-l / 2 + w, h / 2 + .06), (-l / 2, h / 2 + .06)]; sp.points.add(len(V) - 1); sp.use_cyclic_u = True
    for p, v in zip(sp.points, V): p.co = (*v, 0, 1)
    o = bpy.data.objects.new('ch', cu); bpy.context.scene.collection.objects.link(o); poser(o, X, Y, z + 0.17, 0, 0, a - .6, m=M(c, 0.82, bosse=(18, 0.2)))
def loupe_corps(m1, m2, r=1.55, z=0.2, ax=-52, at=(0, 0)):
    """la monture d'une loupe et son manche ; `ax` = le sens du manche"""
    L = []; q = tore(r + .09, 0.13); poser(q, at[0], at[1], z, 0, 0, 0, (1, 1, 1.25), m=m1); L.append(q); q = tore(r + .02, 0.05); poser(q, at[0], at[1], z + .11, m=m1); L.append(q); ca, sa = math.cos(R(ax)), math.sin(R(ax))
    def bout(prof, d, m): o = tourner(prof, 64); lisse(o, 50); poser(o, at[0] + ca * d, at[1] + sa * d, z, 0, 90, ax, m=m); L.append(o)
    bout([(0, 0), (.13, 0), (.13, .34), (.19, .36), (.21, .44), (.19, .52), (.22, .55), (.22, .74), (0, .74)], r + .15, m1); bout([(0, 0), (.20, 0), (.24, .10), (.235, .6), (.27, 1.5), (.29, 2.1), (.25, 2.55), (.12, 2.68), (0, 2.70)], r + .86, m2); return L


# ---------------------------------------------------------------- les trois tableaux, de près (la matière seule : le moteur la répète en miroir) et de loin (dans leur cadre)
def feutrine(e=1.0): return M('#2f6d63', 0.98, bosse=(46 / e, 0.5))
def th_liege(): plan(34, 34, 0, 0, 0, m=liege(0.62))
def th_feutre(): plan(34, 34, 0, 0, 0, m=feutrine())
def th_planches(): bureau('weathered_brown_planks', 3.0, z=0, rot=90, teinte='#ffe0b8')
def loin(m, mur, bois): plan(34, 34, 0, 0, -0.30, m=M(mur, 0.88, bosse=(1.7, 0.12))); fond_tableau(m); cadre_bois(m=texture('oak_veneer_03', '2k', 1.4, 0.42, bois, 0.7))
def th_liege_loin(): loin(liege(0.42), '#46626b', '#c78a4c')
def th_feutre_loin(): loin(feutrine(0.42), '#c9b899', '#a8683a')
def th_planches_loin(): loin(texture('weathered_brown_planks', '2k', 2.2, None, '#ffe0b8', 0.6, rot=90), '#5b6b58', '#8a5a34')


# ---------------------------------------------------------------- le bureau de l'enquêteur, devant le tableau (vu de face, comme les pièces d'interieurs.py ; son dessus est à 1330)
def appareil_photo(x, y, a):
    """un appareil d'autrefois, fait ici : aucune marque, aucune lettre"""
    avant = set(bpy.data.objects); noir = M('#1d1c20', 0.55, 0.15, bosse=(38, 0.55)); ch = M('#cfd2d8', 0.2, metal=1.0); vr = M('#0b1020', 0.03, 1.0); P0 = bpy.data.objects.new('appareil', None); bpy.context.scene.collection.objects.link(P0)
    poser(boite(2.35, .82, 1.02, .16, 6), 0, 0, .56, m=noir); poser(boite(2.37, .84, .34, .12, 6), 0, 0, 1.20, m=ch); poser(boite(2.37, .84, .12, .05, 4), 0, 0, .06, m=ch); poser(boite(.62, .60, .24, .08, 5), .02, 0, 1.42, m=ch)
    for u, l in ((.02, .40), (-.78, .30), (.80, .24)): poser(boite(l, .06, .19 if u > .01 else .15, .03, 3), u, -.42, 1.24 if u != .02 else 1.42, m=vr)
    for u, r, h in ((-.86, .24, .16), (.86, .21, .20), (.48, .10, .12)): q = cylindre(r, h, .03, 48); poser(q, u, 0, 1.37 + h / 2, m=ch)
    o = tourner([(0, 0), (.58, 0), (.60, .04), (.60, .22), (.54, .25), (.54, .42), (.585, .44), (.585, .62), (.50, .66), (.44, .60), (.40, .52), (0, .48)], 96); lisse(o, 35); poser(o, .06, -.40, .60, 90, m=M('#26262b', .3, .5)); poser(tore(.585, .022), .06, -.62, .60, 90, m=ch); q = boule(.42, 48); poser(q, .06, -.82, .60, 90, 0, 0, (1, 1, .28), m=vr); q = boule(.07, 24); poser(q, -.09, -.955, .74, m=M('#dfe9ff', .1, 1.0))
    for o in [o for o in bpy.data.objects if o not in avant and o is not P0 and o.parent is None]: o.parent = P0
    P0.location = (x, y, 0); P0.rotation_euler = (0, 0, R(a)); P0.scale = (1.04,) * 3
def devant():
    import interieurs as I; I.COUCHE = 'table'; I.prise('devant', '#eef2ff', 0.45, ech=int(Q * 90)); I.comptoir(texture('american_walnut_veneer', '2k', 2.2, projection='BOX', rug=0.32, teinte='#e6b184'), M('#6b4630', 0.5, 0.2), prof=5.6, tiroirs=2, moulure=False, bouton='#c9a24a'); I.lumiere('#fff2dc', '#d6e6ff', 1.0)
    for i, (l, p, h, c, r) in enumerate(((3.5, 2.6, 0.42, '#2f5d73', 2), (3.3, 2.5, 0.34, '#c99a5f', -3), (3.0, 2.3, 0.30, '#a8322a', 5))):
        z = sum((0.42, 0.34, 0.30)[:i]); poser(boite(l, p, h, 0.05, 4), -3.9, 0.7, z + h / 2, 0, 0, r, m=M(c, 0.62, 0.12)); poser(boite(l - .10, p - .04, h - .12, 0.02, 2), -3.88, 0.66, z + h / 2, 0, 0, r, m=M('#f3ead6', 0.9))
    appareil_photo(3.75, 0.7, -16)
    for i, (x, y, r) in enumerate(((0.4, -.3, 7), (0.7, .2, -4))): poser(boite(2.9, 2.1, 0.02, 0.006, 2), x, y, 0.012 + .022 * i, 0, 0, r, m=M(['#efe6d0', '#faf6ea'][i], 0.92))
    f = [(tourner([(0, 0), (.17, .02), (.17, 3.0), (.12, 3.1), (0, 3.1)], 48), '#1c1d22'), ]
    for o, c in f: lisse(o, 40); poser(o, -0.7, -.55, 0.22, 0, 90, 14, m=M(c, 0.15, 1.0))
    poser(tourner([(0, 0), (.10, .05), (.11, .3), (.16, .34), (.175, .5), (0, .5)], 48), 2.3, .2, 0.22, 0, 90, 14, m=M('#c9a24a', 0.2, metal=1.0)); poser(tore(.178, .02), 1.3, -.05, 0.22, 0, 90, 14, m=M('#c9a24a', 0.2, metal=1.0))


# ---------------------------------------------------------------- les objets : ce qui arrive, se plante, frappe ou s'en va
SOLEIL = Vector((0.40, -0.56, -0.73)).normalized()
def objet(nom, faire, cadre, k=150, table_z=0.0):
    """`faire()` pose l'objet autour de (0, 0, 0) (le point qui touche le tableau) ; cadre = (gauche, haut, droite, bas) en unités autour de ce point. Les matières r1 prennent la couleur demandée"""
    g, h, d, b = cadre; W, H = g + d, h + b; s = neuf(round(W * k), round(H * k), int(Q * 110), transparent=True, rendu='Standard'); s.cycles.max_bounces = 8; ciel('#ffffff', 0.34); D = 16.0; c = camera(0, 0, D, (0, 0, 0), focale=36 * D / max(W, H)); c.data.shift_x = (d - g) / 2 / max(W, H); c.data.shift_y = (h - b) / 2 / max(W, H); random.seed(5)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = 3.1; q.angle = R(7); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = SOLEIL.to_track_quat('-Z', 'Y').to_euler()
    avant = set(bpy.data.objects); faire(); L = [x for x in bpy.data.objects if x not in avant and x.type in ('MESH', 'CURVE') and x.data.materials]; table = plan(60, 60, 0, 0, table_z, m=M('#c9a06a', 0.9)); table.visible_camera = False; rendre(O / f'ast-dos_{nom}.png')
    vieux = {o: o.data.materials[0] for o in L}; s.cycles.samples = 14
    for o, m in vieux.items():
        v = 1.0 if m.name.startswith('r1') else 0.0; e = bpy.data.materials.new('e'); e.use_nodes = True; t = e.node_tree; t.nodes.clear(); a = t.nodes.new('ShaderNodeEmission'); a.inputs[0].default_value = (v, v, v, 1); z = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs[0], z.inputs[0]); o.data.materials[0] = e
    rendre(O / f'ast-dos_{nom}-r.png')
    for o, m in vieux.items(): o.data.materials[0] = m; o.visible_camera = False
    s.cycles.samples = int(Q * 110); table.visible_camera = True; attrape_ombre(table); rendre(O / f'ast-dos_{nom}-o.png'); [(O / f'ast-dos_{nom}{x}.json').write_text(json.dumps({'o': [round(g * k, 1), round(h * k, 1)], 'k': k})) for x in ('', '-o')]
def R1(rug=0.3, vernis=0.6): return matiere('r1', '#d9d9d9', rug, vernis)
def pencher(L, sens, haut):
    """tout ce que L contient (construit debout, la pointe en 0) penche : `sens` = vers où, `haut` = sa pente"""
    axe = Vector((math.cos(R(sens)) * math.cos(R(haut)), math.sin(R(sens)) * math.cos(R(haut)), math.sin(R(haut)))); r = Vector((0, 0, 1)).rotation_difference(axe).to_matrix().to_4x4()
    for o in L: bpy.context.view_layer.update(); o.matrix_world = r @ o.matrix_world
def o_punaise():
    a = tourner([(0, 0), (.012, .02), (.035, .28), (.035, .5), (0, .5)], 24); a.location.z = -.34; a.data.materials.append(M('#c9ccd2', .2, metal=1.0)); b = tourner([(0, .10), (.30, .10), (.33, .14), (.33, .19), (.28, .23), (.17, .27), (.135, .40), (.135, .58), (.17, .70), (.27, .76), (.30, .80), (.30, .86), (.26, .90), (0, .915)], 96); lisse(b, 40); b.data.materials.append(R1(.22, .9)); pencher([a, b], 62, 57)
def o_epingle():
    a = tourner([(0, 0), (.010, .02), (.026, .24), (.026, .72), (0, .72)], 24); a.location.z = -.26; a.data.materials.append(M('#c9ccd2', .2, metal=1.0)); b = boule(.25, 64); b.location.z = .64; b.data.materials.append(R1(.18, 1.0)); pencher([a, b], 60, 55)
def o_tampon():
    """un tampon de bureau : le caoutchouc, le socle de bois, le manche tourné ; il se redresse après avoir frappé"""
    L = []
    def met(o, m, z=0, x=0, y=0): o.location = (x, y, z); o.data.materials.append(m); L.append(o)
    met(boite(4.4, 1.55, .10, .03, 3), M('#8f1d18', .7), .05); met(boite(4.5, 1.65, .10, .03, 3), M('#2a2422', .6), .15); b = texture('oak_veneer_01', '2k', 1.2, .4, '#b8763c', .4); met(boite(4.6, 1.75, .62, .10, 5), M('#a8652f', .32, .7, bosse=(5, .12)), .51)
    q = tourner([(0, 0), (.62, 0), (.66, .06), (.60, .16), (.34, .30), (.27, .62), (.27, .95), (.36, 1.25), (.62, 1.62), (.78, 1.98), (.76, 2.34), (.58, 2.62), (.28, 2.76), (0, 2.78)], 96); lisse(q, 50); met(q, M('#7a3d1c', .20, 1.0), .82); met(tore(.40, .05), M('#c9a24a', .25, metal=1.0), .98); pencher(L, 63, 50)
def o_feutre():
    """un gros feutre : la pointe biseautée, le corps blanc, la bague et le bout de la couleur"""
    L = []
    def met(prof, m): o = tourner(prof, 96); lisse(o, 50); o.data.materials.append(m); L.append(o)
    met([(0.02, 0), (.07, .02), (.105, .12), (.105, .46), (0, .46)], R1(.7, 0)); met([(.12, .40), (.18, .46), (.30, 1.02), (.33, 1.10), (0, 1.10)], M('#26262b', .35, .5)); met([(.335, 1.08), (.40, 1.16), (.42, 1.30), (.42, 5.2), (.40, 5.3), (0, 5.3)], M('#f4f2ec', .28, .7)); met([(.424, 1.62), (.430, 1.64), (.430, 2.05), (.424, 2.07), (.41, 2.07), (.41, 1.62)], R1(.28, .7)); met([(.424, 4.9), (.430, 4.92), (.430, 5.30), (.40, 5.42), (0, 5.44)], R1(.28, .7)); pencher(L, 57, 40)
def o_loupe(): loupe_corps(M('#c9a24a', 0.18, metal=1.0), M('#2a1a12', 0.2, 1.0), 1.55, 0.42, -52)
OBJETS = {'punaise': (o_punaise, (.55, 1.0, 1.0, .5), 150), 'epingle': (o_epingle, (.45, .95, .9, .45), 150), 'tampon': (o_tampon, (3.0, 4.2, 4.6, 2.2), 110), 'feutre': (o_feutre, (.8, 4.6, 3.6, .9), 130), 'loupe': (o_loupe, (2.1, 2.1, 4.0, 4.6), 130)}
def o_cles(): trousseau(540, 960)
def o_enveloppe(): enveloppe(540, 960, 0, z=0.10)
def o_ruban(): rubalise(540, 960, 0, 12.4, 0.92, 0.02)
OBJETS |= {'cles': (o_cles, (1.0, .8, 1.7, 5.6), 110), 'enveloppe': (o_enveloppe, (2.6, 1.9, 2.8, 2.1), 110), 'ruban': (o_ruban, (6.3, .7, 6.5, .9), 90)}
def papiers():
    for nom, c, f, t in (('note', '#f2e8cf', .35, .03), ('vieux', '#e3cda0', .7, .06), ('carton', '#d3aa70', 1.2, .035), ('photo', '#f6f1e4', .05, .012)): p = papier('dos-' + nom, c, None, f, t, 1440, 1440); Image.open(p).resize((1080, 1080), Image.LANCZOS).save(O / f'piece-pap_{nom}.png')


if __name__ == '__main__':
    for a in sys.argv[1:]:
        quoi, _, nom = a.partition(':')
        if quoi == 'papiers': papiers(); continue
        if quoi == 'cadres': cadres(); continue
        if quoi == 'devant': devant(); rendre(O / 'table-dos_devant.png'); continue
        if quoi == 'objet': f, cadre, k = OBJETS[nom]; objet(nom, f, cadre, k); continue
        nom = nom.replace(':', '_'); prise(int(Q * 72)); globals()['th_' + nom](); rendre(O / f'bureau-dos_{nom}.png')
