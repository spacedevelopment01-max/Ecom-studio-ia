"""les carnets du style « dessinvie » : un carnet d'artiste ouvert sur une vraie table, avec les couleurs qui ont servi, et les outils qui dessinent tout seuls.
python carnets.py <carnet> …  →  sorties/bureau-dv_<carnet>.png (1160 × 2062, opaque ; la page est à z = 0, sa couleur est exactement celle du thème)
python carnets.py outil:<outil> …  →  sorties/ast-dv_<outil>.png, -r.png (ce qui prend une couleur) et -o.png (son ombre) : la pointe est en (0, 0), l'outil penche vers la droite
Repère : 1 unité = 100 points de l'écran, (0, 0) = le milieu de l'écran. La lumière vient d'en haut à gauche, comme celle du sculpteur."""
import json
from feuilles import *
from vivants import tube
from mathutils import Matrix, Quaternion
PAGE = (-60, 96, 1040, 1566)   # la page : elle sort à gauche (la reliure est hors de l'écran), on voit son bord droit et l'épaisseur du carnet


# ---------------------------------------------------------------- la page : un papier à dessin épais, au grain torchon
def torchon(m, force=0.40, taille=19.0):
    """le grain d'un papier d'aquarelle : de petits creux serrés, bien visibles quand la lumière les frôle"""
    t = m.node_tree; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeTexCoord'); L = t.links.new
    a = t.nodes.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = taille; a.inputs['Detail'].default_value = 3; a.inputs['Roughness'].default_value = 0.62; L(co.outputs['Object'], a.inputs['Vector'])
    v = t.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = taille * 0.62; L(co.outputs['Object'], v.inputs['Vector'])
    s = t.nodes.new('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; s.inputs[1].default_value = 0.8; L(a.outputs[0], s.inputs[0]); L(v.outputs['Distance'], s.inputs[2])
    g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = force; g.inputs['Distance'].default_value = 0.035; L(s.outputs[0], g.inputs['Height']); L(g.outputs[0], b.inputs['Normal']); return m
def page(m, z=0.0, pli=0.62, dx=0.0, coin=0.12, bas=0.0):
    """la page de droite d'un carnet ouvert : elle plonge vers la reliure, à gauche, et son coin du bas se soulève à peine"""
    x0, y0, x1, y1 = PAGE; l, h = (x1 - x0) / 100, (y1 - y0) / 100; n, k = 110, 50; V, F = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            u, v = i / n, j / k; q = max(0.0, (u - 0.74) / 0.26) * max(0.0, (v - 0.80) / 0.20); w = max(0.0, 1 - u / 0.17); V.append(((u - .5) * l + dx, (.5 - v) * h, -pli * w ** 2.3 + coin * q ** 1.4 - bas * (1 - u)))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + n + 1, a + n + 2, a + 1))
    me = bpy.data.meshes.new('page'); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices): uv.data[li].uv = ((vi % (n + 1)) / n, 1 - (vi // (n + 1)) / k)
    me.update(); o = bpy.data.objects.new('page', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = 0.02; q.offset = -1; c = P((x0 + x1) / 2, (y0 + y1) / 2); poser(o, c[0], c[1], z, m=m); return o
def carnet(nom, c, couverture, fibres=0.10, taches=0.016, force=0.40, taille=19.0, feuilles=9, tranche=None):
    m = torchon(matiere_image(papier(nom, c, None, fibres, taches), 0.95, 0), force, taille); page(m); b = matiere_image(papier(nom + '-b', tranche or c, None, 0, 0.02), 0.95, 0)
    for i in range(feuilles): page(b, -0.035 * (i + 1), dx=0.022 * (i + 1) + 0.012 * ((i * 7) % 3), coin=0.02, bas=0.0)
    x0, y0, x1, y1 = PAGE; X, Y = P((x0 + x1) / 2 + 12, (y0 + y1) / 2 + 3); poser(boite((x1 - x0) / 100 + 0.36, (y1 - y0) / 100 + 0.42, 0.14, 0.05, 4), X, Y, -0.035 * feuilles - 0.13, m=couverture); return m
Z = -0.035 * 9 - 0.20   # la table, sous le carnet


# ---------------------------------------------------------------- les couleurs et les outils posés autour
def pinceau(x, y, a, c='#7a1f2b', L=6.4, r=0.13, poils='#5a3620', couleur=None, z=Z):
    """un pinceau d'aquarelle couché : le manche verni, la virole, les poils (leur bout garde la dernière couleur)"""
    z += r * 1.15; X, Y = P(x, y); ax = R(a)
    def bout(profil, d, m): o = tourner(profil, 48); lisse(o, 50); poser(o, X + math.cos(ax) * d, Y + math.sin(ax) * d, z, 0, 90, a, m=m)
    bout([(0, -L), (r * .30, -L + .05), (r * .55, -L * .62), (r * 1.12, -L * .20), (r * .92, -.02), (0, -.02)], 0, M(c, 0.16, 0.9)); bout([(r * .93, -.02), (r * .99, .02), (r * .96, .34), (r * 1.03, .38), (r * .96, .42), (r * .82, .95), (0, .95)], 0, M('#d9dce1', 0.2, metal=1.0))
    bout([(r * .80, .93), (r * 1.10, 1.22), (r * .98, 1.52), (r * .50, 1.86), (0.004, 2.08)], 0, M(poils, 0.55, 0.2, bosse=(40, 0.5)))
    if couleur: bout([(r * 1.06, 1.42), (r * 1.0, 1.55), (r * .53, 1.87), (0.004, 2.10)], 0, M(couleur, 0.25, 0.7))
def godet(x, y, c, l=0.62, p=0.86, z=Z, a=0.0, use=0.5):
    """un demi-godet d'aquarelle : le bac blanc, la couleur creusée au milieu par le pinceau, encore un peu humide"""
    X, Y = P(x, y); poser(boite(l, p, 0.22, 0.05, 4), X, Y, z + 0.11, 0, 0, a, m=M('#f3f2ee', 0.3, 0.4)); g = random.Random(int(x * 7 + y)); n = 26; V, F = [], []
    for j in range(n + 1):
        for i in range(n + 1): u, v = i / n * 2 - 1, j / n * 2 - 1; r = math.hypot(u * 0.9 + g.uniform(-.0, .0) + 0.12, v * 0.9 - 0.10); V.append((u * l * .43, v * p * .44, -use * 0.10 * max(0, 1 - r * 1.05) ** 1.2 - 0.06 * max(abs(u), abs(v)) ** 8))
    for j in range(n):
        for i in range(n): q = j * (n + 1) + i; F.append((q, q + 1, q + n + 2, q + n + 1))
    me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('g', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); poser(o, X, Y, z + 0.315, 0, 0, a, m=M(c, 0.34, 0.55, bosse=(5, 0.16)))
def flaque(x, y, r, c, z, g=1, rug=0.12):
    """une flaque de couleur mélangée, au bord irrégulier"""
    q = random.Random(g); n = 40; cu = bpy.data.curves.new('f', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.006; cu.bevel_depth = 0.014; cu.bevel_resolution = 3; sp = cu.splines.new('NURBS'); sp.points.add(n - 1); sp.use_cyclic_u = True; sp.order_u = 4; a, b, e = q.random() * 6, q.random() * 6, q.random() * 6
    for i, p in enumerate(sp.points): u = i / n * 2 * math.pi; k = r * (1 + .16 * math.sin(2 * u + a) + .11 * math.sin(3 * u + b) + .07 * math.sin(5 * u + e)); p.co = (k * math.cos(u) * 1.15, k * math.sin(u) * .86, 0, 1)
    o = bpy.data.objects.new('f', cu); bpy.context.scene.collection.objects.link(o); X, Y = P(x, y); return poser(o, X, Y, z, m=M(c, rug, 0.8))
def boite_couleurs(x, y, a, C, z=Z, metal='#1f2226'):
    """la boîte d'aquarelle en métal, ouverte : deux rangées de godets"""
    X, Y = P(x, y); n = len(C) // 2; l = n * 0.68 + 0.34; ca, sa = math.cos(R(a)), math.sin(R(a)); at = lambda u, v: (540 + (X + u * ca - v * sa) * 100, 960 - (Y + u * sa + v * ca) * 100)
    poser(boite(l + 0.24, 2.34, 0.34, 0.10, 5), X, Y, z + 0.17, 0, 0, a, m=M(metal, 0.28, 0.7)); poser(boite(l + 0.04, 2.14, 0.30, 0.07, 5), X, Y, z + 0.215, 0, 0, a, m=M('#eceae4', 0.25, 0.6))
    for i, c in enumerate(C): u, v = (i % n - (n - 1) / 2) * 0.68, 0.50 if i < n else -0.50; godet(*at(u, v), c, a=a, z=z + 0.16, use=0.35 + 0.5 * ((i * 5) % 7) / 7)
def pot(x, y, c, r=0.72, h=1.05, z=Z, verre='#f7faf8', fond='#dfe4e2'):
    """un pot rempli de couleur ou d'eau teintée, vu d'en haut"""
    X, Y = P(x, y); o = tourner([(0, 0), (r * .94, 0), (r, .08), (r, h), (r * .98, h + .035), (r * .93, h), (r * .92, h * .8), (0, h * .8)], 96); lisse(o, 40); poser(o, X, Y, z, m=M(verre, 0.12, 0.8)); o = cylindre(r * .925, 0.03, 0, 96); poser(o, X, Y, z + h * .80, m=M(c, 0.08, 0.9)); q = tore(r * .905, 0.02); poser(q, X, Y, z + h * .82, m=M(c, 0.1, 0.9))
def encrier(x, y, c='#1b2340', z=Z, a=12):
    X, Y = P(x, y); poser(boite(1.9, 1.9, 1.2, 0.30, 6), X, Y, z + 0.6, 0, 0, a, m=M('#26315c', 0.06, 1.0)); o = tourner([(.42, 0), (.62, 0), (.62, .34), (.58, .38), (.50, .38), (.48, .1), (.42, 0)], 96); lisse(o, 40); poser(o, X, Y, z + 1.18, m=M('#33406e', 0.08, 0.9)); poser(cylindre(0.49, 0.02, 0, 96), X, Y, z + 1.32, m=M(c, 0.04, 1.0))
    poser(tourner([(0, 0), (.66, 0), (.68, .06), (.68, .42), (.62, .50), (0, .50)], 96), X + 2.05, Y - 0.35, z, m=M('#17181c', 0.35, 0.4))
def copeau(x, y, a, c='#e7c48f', bord='#c8352e', z=Z, r=0.42):
    """un copeau de crayon taillé : un éventail de bois mince, son bord ondulé garde la peinture du crayon"""
    X, Y = P(x, y)
    for k0, k1, col in ((0.18, 0.93, c), (0.92, 1.0, bord)):
        n = 80; V, F = [], []
        for i in range(n + 1):
            u = i / n * R(300); on = 0.05 * math.sin(u * 17); [V.append((math.cos(u) * r * k * (1 + .12 * u / 5), math.sin(u) * r * k, 0.06 + 0.30 * (1 - k) + on * k * k + 0.05 * u)) for k in (k0, k1)]
        for i in range(n): F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        me = bpy.data.meshes.new('cp'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('cp', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = 0.012; poser(o, X, Y, z, 0, 0, a, m=M(col, 0.7, 0.0))
def chiffon(x, y, a, l=4.6, p=3.2, tex='rough_linen', teinte='#f1ede4', z=Z, g=3):
    """un linge froissé, posé au coin de la table"""
    q = random.Random(g); A = [(q.uniform(.6, 2.2), q.uniform(0, 6.28), q.uniform(0, 6.28)) for _ in range(9)]; n = 110; V, F = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            u, v = (i / n - .5) * l, (j / n - .5) * p; h = sum(abs(math.sin((u * math.cos(b) + v * math.sin(b)) * f + d)) ** 1.6 / f for f, b, d in A) * 0.13; V.append((u + .10 * math.sin(v * 2.1 + 1), v + .12 * math.sin(u * 1.7), h))
    for j in range(n):
        for i in range(n): k = j * (n + 1) + i; F.append((k, k + 1, k + n + 2, k + n + 1))
    me = bpy.data.meshes.new('ch'); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices): uv.data[li].uv = ((vi % (n + 1)) / n * l / 10, (vi // (n + 1)) / n * p / 10)
    me.update(); o = bpy.data.objects.new('ch', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = 0.04; X, Y = P(x, y); poser(o, X, Y, z + 0.03, 0, 0, a, m=texture(tex, '2k', 1.0, 0.95, teinte, 0.8))
AQUARELLE = ['#d8342b', '#e8702a', '#f0b429', '#f4dc4e', '#5fae4a', '#1f7a4d', '#2f9fb8', '#2456a8', '#3b2f7e', '#a3307c', '#7a4a2a', '#2b2b30']


# ---------------------------------------------------------------- les cinq carnets
def th_creme():
    en_place(clair=('pierre', '#9db3a8', '#64806f', 0.5, 0.2), fonce=('pierre', '#9db3a8', '#64806f', 0.5, 0.2))
    carnet('dv-creme', '#f3e8d2', M('#7a2f2a', 0.6, 0.1), 0.25); bureau('oak_veneer_01', 2.6, z=Z, rot=90); boite_couleurs(330, 1752, 2.5, AQUARELLE); crayon(770, 1880, 6, '#2f6d4f', 5.0, z=Z); copeau(845, 1690, 30); copeau(948, 1745, 200, bord='#2f6d4f', r=0.34); gomme(980, 1650, -18) if False else None; pinceau(620, 1660, 4, couleur='#e8702a', L=3.4)
def th_aquarelle():
    en_place(plywood=('laque', '#f4f1ea'), clair=('pierre', '#d9cbb8', '#a58e70', 0.5, 0.2))
    m = torchon(matiere_image(papier('dv-aquarelle', '#f6f2e9', None, 0.05, 0.012), 0.95, 0), 0.58, 15.0); feuille(m, 0.0, coin=0.0, onde=0.0, boite_=(20, 84, 1060, 1580), ep=0.03)
    x0, y0, x1, y1 = 20, 84, 1060, 1580
    for i, (cx, cy, a, l) in enumerate(((540, y0 + 6, 0.4, 10.9), (540, y1 - 6, -0.5, 10.9), (x0 + 4, 832, 90.3, 15.4), (x1 - 4, 832, 89.7, 15.4))): scotch(cx, cy, a, '#5f8fb4', l, 0.52, 0.035 + 0.03 * (i > 1), 1.0)
    X, Y = P(540, 846); poser(boite(12.6, 16.6, 0.34, 0.06, 4), X, Y, -0.19, m=texture('plywood', '2k', 1.0, None, '#e9cfa4', 0.5)); z = -0.52; bureau('white_oak_veneer', 2.6, z=z, rot=0)
    X, Y = P(300, 1838); o = tourner([(0, 0), (1.95, 0), (2.10, .10), (2.16, .34), (2.06, .36), (1.98, .16), (0, .12)], 128); lisse(o, 40); poser(o, X, Y, z, m=M('#fbfaf6', 0.14, 0.9))
    for k, c in enumerate(('#d8342b', '#f0b429', '#5fae4a', '#2f9fb8', '#3b2f7e', '#a3307c')): u = R(60 * k + 20); flaque(300 + math.cos(u) * 125, 1838 - math.sin(u) * 125, 0.36, c, z + 0.15, k)
    flaque(300, 1838, 0.52, '#7fb8c9', z + 0.15, 11); pinceau(690, 1722, 8, '#20262e', 5.0, couleur='#2f9fb8', z=z); pot(905, 1862, '#8fc3d4', 0.92, 1.3, z)
def th_kraft():
    en_place(clair=('pierre', '#3f5158', '#9db5bb', 0.45, 0.2), fonce=('pierre', '#3f5158', '#9db5bb', 0.45, 0.2))
    carnet('dv-kraft', '#d8b98e', M('#2b2420', 0.6, 0.1), 1.0, 0.03, 0.30, 21.0); bureau('black_walnut_veneer_02', 2.4, z=Z, rot=90, teinte='#8d7a6c'); pot(200, 1730, '#f7f3ea', 0.74); pot(380, 1770, '#b5402c', 0.74); pot(560, 1726, '#1f2a3c', 0.74); crayon(850, 1690, 7, '#f4f2ec', 4.4, mine='#ffffff', gomme=False, z=Z); pinceau(800, 1840, -5, '#c9a24a', 4.6, couleur='#b5402c'); trombone(330, 1885, 24)
def th_bleu():
    carnet('dv-bleu', '#e9eff2', M('#24405e', 0.55, 0.15), 0.08, 0.014); X, Y = P(540, 960); plan(34, 34, 0, 0, Z, m=texture('rough_linen', '2k', 3.4, None, '#b9c9d6', 0.9)); encrier(250, 1760); stylo_plume(760, 1702, 6); flaque(640, 1850, 0.20, '#26315c', Z + 0.02, 4); flaque(560, 1880, 0.09, '#26315c', Z + 0.02, 9); feuille(matiere_image(papier('dv-buvard', '#e8b7b4', None, 0.6, 0.03), 0.98, 0.5, 500), Z + 0.03, 9, boite_=(700, 1780, 1010, 1960), coin=0.05)
def th_nuit():
    en_place(clair=('pierre', '#39374a', '#b99b62', 0.45, 0.2), fonce=('pierre', '#39374a', '#b99b62', 0.45, 0.2))
    carnet('dv-nuit', '#1d2431', M('#0d1016', 0.5, 0.2), 0.0, 0.05, 0.42, 18.0, tranche='#2a3242'); bureau('black_walnut_veneer_01', 2.4, z=Z, rot=90, teinte='#5d4a45')
    boite_couleurs(300, 1752, -2, ['#d8a63a', '#cfd3d9', '#c97b4a', '#f2efe6', '#5f8fc9', '#d86a8f', '#7fb58a', '#b9a0d8'], metal='#3a2f2c'); crayon(790, 1700, 7, '#f4f2ec', 4.8, mine='#ffffff', gomme=False, z=Z); crayon(800, 1850, -5, '#d8a63a', 4.8, mine='#e9bc4a', gomme=False, z=Z)
def stylo_plume(x, y, a, c='#1f3b52', L=5.4, r=0.24, z=Z):
    """un stylo-plume couché, sa plume dorée"""
    z += r; X, Y = P(x, y); ax = R(a)
    def bout(profil, d, m): o = tourner(profil, 64); lisse(o, 50); poser(o, X + math.cos(ax) * d, Y + math.sin(ax) * d, z, 0, 90, a, m=m)
    bout([(0, -L * .55), (r * .7, -L * .54), (r * .92, -L * .45), (r, 0), (r * .96, L * .22), (0, L * .22)], 0, M(c, 0.1, 1.0)); bout([(r * 1.02, L * .20), (r * 1.02, L * .235), (r * .8, L * .24), (r * .72, L * .36), (0, L * .36)], 0, M('#17181c', 0.2, 0.8)); bout([(r * 1.04, L * .19), (r * 1.04, L * .215)], 0, M('#d9ab4a', 0.18, metal=1.0))
    cu = bpy.data.curves.new('pl', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.01; cu.bevel_depth = 0.012; sp = cu.splines.new('BEZIER'); Q = [(0, -.13), (.28, -.17), (.82, -.01), (.82, .01), (.28, .17), (0, .13)]; sp.bezier_points.add(len(Q) - 1); sp.use_cyclic_u = True
    for p, v in zip(sp.bezier_points, Q): p.co = (*v, 0); p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('pl', cu); bpy.context.scene.collection.objects.link(o); d = L * .355; poser(o, X + math.cos(ax) * d, Y + math.sin(ax) * d, z + 0.05, 0, 0, a, m=M('#e0b352', 0.16, metal=1.0))


# ---------------------------------------------------------------- les outils tenus : la pointe touche la page en (0, 0, 0), le reste monte vers nous
SOLEIL = Vector((0.40, -0.56, -0.73)).normalized(); SENS, HAUT = 57.0, 40.0
def outil(nom, corps, k=150, cadre=(2.4, 6.6, 6.4, 1.2)):
    """`corps(poser_bout)` construit l'outil le long de son axe, la pointe à 0. cadre : ce qu'on garde à gauche, en haut, à droite et en bas de la pointe, en unités"""
    g, h, d, b = cadre; W, H = g + d, h + b; s = neuf(round(W * k), round(H * k), int(float(os.environ.get('QUALITE', '1')) * 90), transparent=True, rendu='Standard'); s.cycles.max_bounces = 7
    ciel('#ffffff', 0.34); D = 15.0; c = camera(0, 0, D, (0, 0, 0), focale=36 * D / max(W, H)); c.data.shift_x = (d - g) / 2 / max(W, H); c.data.shift_y = (h - b) / 2 / max(W, H); random.seed(5)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = 3.0; q.angle = R(7); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = SOLEIL.to_track_quat('-Z', 'Y').to_euler(); aire(-6, 5, 9, 260, 4, '#ffffff', (1, 2, 1))
    axe = Vector((math.cos(R(SENS)) * math.cos(R(HAUT)), math.sin(R(SENS)) * math.cos(R(HAUT)), math.sin(R(HAUT)))); rot = axe.to_track_quat('Z', 'Y').to_euler(); L = []
    def bout(ob, m, a0=0.0, tour=0.0):
        lisse(ob, 50); ob.data.materials.clear(); ob.data.materials.append(m); ob.rotation_mode = 'XYZ'; ob.rotation_euler = rot; ob.location = axe * a0
        if tour: ob.rotation_euler = (axe.to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), R(tour))).to_euler()
        L.append(ob); return ob
    corps(bout); table = plan(60, 60, 0, 0, 0, m=M('#efe7d8', 0.9)); table.visible_camera = False; table.name = 'TABLE'; rendre(O / f'ast-dv_{nom}.png')
    # ce qui prend une couleur (les matières nommées r1), en blanc sur noir, avec la même silhouette
    vieux = {o: o.data.materials[0] for o in L}; s.cycles.samples = 12; blanc, noir = matiere('b', '#000000', 1, emission=0), None
    for o, m in vieux.items():
        v = 1.0 if m.name.startswith('r1') else 0.0; e = bpy.data.materials.new('e'); e.use_nodes = True; t = e.node_tree; t.nodes.clear(); a = t.nodes.new('ShaderNodeEmission'); a.inputs[0].default_value = (v, v, v, 1); z = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs[0], z.inputs[0]); o.data.materials[0] = e
    rendre(O / f'ast-dv_{nom}-r.png')
    # son ombre seule : l'outil n'est plus vu, sauf par la lumière
    for o, m in vieux.items(): o.data.materials[0] = m; o.visible_camera = False
    s.cycles.samples = int(float(os.environ.get('QUALITE', '1')) * 90); table.visible_camera = True; attrape_ombre(table); rendre(O / f'ast-dv_{nom}-o.png'); [(O / f'ast-dv_{nom}{x}.json').write_text(json.dumps({'o': [round(g * k, 1), round(h * k, 1)], 'k': k})) for x in ('', '-o')]
def prisme(r, h, cotes=6): o = cylindre(r, h, 0.012, cotes); o.data.transform(Matrix.Translation((0, 0, h / 2))); return o
def tour_(profil, n=64): return tourner(profil, n)
def R1(c='#d9d9d9', rug=0.3, vernis=0.6): return matiere('r1', c, rug, vernis)
def bois(): return M('#e8c792', 0.65, bosse=(12, 0.25))
def le_crayon(laque, mine, bague=True):
    def corps(b):
        b(tour_([(0.004, 0), (0.030, 0.10), (0.062, 0.22)]), M(mine, 0.42, 0.25)); b(tour_([(0.058, 0.205), (0.066, 0.23), (0.182, 0.86), (0.175, 0.90), (0, 0.90)]), bois()); b(prisme(0.19, 4.9), M(laque, 0.24, 0.8), 0.78, 12)
        if bague: b(tour_([(0.196, 5.66), (0.206, 5.68), (0.206, 6.05), (0.196, 6.07), (0, 6.07)]), M('#d6d9de', 0.22, metal=1.0)); [b(tore(0.206, 0.014), M('#aeb3ba', 0.25, metal=1.0), q) for q in (5.76, 5.86, 5.96)]; b(tour_([(0.186, 6.06), (0.19, 6.30), (0.16, 6.40), (0, 6.43)]), M('#e58a8a', 0.8))
        else: b(tour_([(0.192, 5.66), (0.19, 5.72), (0, 5.74)]), M(mine, 0.4, 0.3))
    return corps
def le_pinceau(b):
    b(tour_([(0.004, 0), (0.045, 0.16), (0.098, 0.42), (0.125, 0.66)]), R1('#d9d9d9', 0.25, 0.8)); b(tour_([(0.122, 0.62), (0.137, 0.86), (0.122, 1.10), (0.105, 1.20)]), M('#6b432a', 0.55, 0.2, bosse=(46, 0.5))); b(tour_([(0.106, 1.12), (0.112, 1.14), (0.128, 1.80), (0.142, 1.84), (0.130, 1.88), (0.142, 1.92), (0.134, 1.98), (0.140, 2.18), (0, 2.18)]), M('#dadde2', 0.18, metal=1.0))
    b(tour_([(0.137, 2.16), (0.172, 2.75), (0.165, 3.3), (0.092, 5.2), (0.066, 6.5), (0.050, 6.62), (0, 6.66)]), M('#8c1f2b', 0.16, 1.0)); b(tour_([(0.063, 6.30), (0.069, 6.31), (0.067, 6.48), (0.052, 6.62), (0, 6.665)]), M('#e3b34f', 0.2, metal=1.0))
def la_plume(b):
    n = 40; V, F = [], []   # le bec : une feuille de métal roulée, fendue au milieu
    for j in range(n + 1):
        v = j / n * 1.35; w = 0.012 + 0.205 * min(1, (v / 0.86)) ** 1.25 if v < 0.86 else 0.217 - 0.05 * ((v - 0.86) / 0.49) ** 2
        for i in range(13): u = (i / 12 - .5) * 2; V.append((w * math.sin(u * 1.15) / math.sin(1.15), -0.12 * min(1, v / .8) * math.cos(u * 1.15) + 0.03, v))
    for j in range(n):
        for i in range(12): a = j * 13 + i; F.append((a, a + 1, a + 14, a + 13))
    me = bpy.data.meshes.new('bec'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('bec', me); bpy.context.scene.collection.objects.link(o); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = 0.018; b(o, M('#e3b34f', 0.14, metal=1.0), 0, 150); b(tour_([(0.006, 0.02), (0.05, 0.30), (0.10, 0.62), (0.135, 1.05), (0.150, 1.40), (0, 1.4)]), M('#141518', 0.3, 0.5))
    b(tour_([(0.150, 1.28), (0.185, 1.34), (0.200, 1.9), (0.222, 2.10), (0, 2.10)]), M('#17181c', 0.2, 0.9)); b(tour_([(0.232, 2.06), (0.240, 2.08), (0.240, 2.22), (0.232, 2.24), (0, 2.24)]), M('#e3b34f', 0.16, metal=1.0)); b(tour_([(0.228, 2.22), (0.262, 3.2), (0.262, 5.2), (0.232, 6.3), (0.16, 6.62), (0, 6.68)]), M('#1f3b52', 0.1, 1.0))
OUTILS = {'crayon': lambda: outil('crayon', le_crayon('#e9ae2b', '#2a2a30')), 'blanc': lambda: outil('blanc', le_crayon('#f3f1ea', '#ffffff', False)), 'pinceau': lambda: outil('pinceau', le_pinceau), 'plume': lambda: outil('plume', la_plume)}


if __name__ == '__main__':
    for a in sys.argv[1:]:
        nom, _, quoi = a.partition(':')
        if nom == 'outil': OUTILS[quoi](); continue
        prise(int(float(os.environ.get('QUALITE', '1')) * 72)); globals()['th_' + nom](); rendre(O / f'bureau-dv_{nom}.png')
