"""les plateaux : des décors en vraie 3D, en gris, que le moteur peint aux couleurs de la chaîne : python plateaux.py <nom> …
Le plan y = 0 est celui de l'écran (1 unité = 100 points) ; l'image déborde de 4 % pour que la caméra puisse bouger."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
O = SP / 'sorties'; O.mkdir(parents=True, exist_ok=True); SOL = -6.0

def scene(ech=64, amb=0.34, distance=30.0, cle=1.0, haut=0.0):
    neuf(1123, 1997, ech, transparent=False); ciel('#ffffff', amb); aire(-11, -15, 17, 3300 * cle, 5.0, vers=(0.5, 1, -1)); aire(12, -18, 3, 330, 10, '#e4eaff', vers=(0, 1, -2)); c = camera_face(distance=distance)
    if haut: c.location.z = haut; c.data.shift_y = -haut * c.data.lens / 36 / distance
def mat(rug=0.6, vernis=0.1, bosse=None): return matiere('p', '#d2d2d2', rug, vernis, bosse=bosse)
def sol(m, y0=12): return plan(60, 60, 0, y0 - 30, SOL, m=m)

def cannele():
    scene(); m = mat(); G = []; f = plan(30, 40, 0, 0.9, 3, 90, m=m); G.append(f)
    for i in range(-11, 12): c = cylindre(0.36, 30, 0, 48); poser(c, i * 0.86, 0.9, 10.2, m=m); G.append(c)
    pl = boite(24, 1.5, 1.25, 0.10); poser(pl, 0, 0.55, SOL + 0.62, m=mat(0.5, 0.2)); b2 = boite(24, 2.6, 0.42, 0.10); poser(b2, 0, 0.2, SOL + 0.21, m=mat(0.5, 0.2)); s = sol(mat(0.35, 0.3)); deux(O / 'plateau-cannele', [G, [pl, b2], [s]])
def arches():
    scene(64, 0.30); A, B, C = [], [], []
    for i in range(5):
        l, y = 9.4 - 1.35 * i, -2.0 + 1.75 * i; p = plaque([(0, 0, 34, 44, 0.2), (0, -11 + (5.2 - 0.62 * i), l, 22, l / 2)], 0.42, 0.10); p.location.y = y; m = mat(0.55, 0.12); p.data.materials.append(m); (A if i % 2 == 0 else B).append(p)
        t = boite(l + 1.2, 1.9, 0.30, 0.06); poser(t, 0, y - 0.35, SOL + 0.15 + 0.30 * i, m=mat(0.45, 0.2)); C.append(t)
    f = plan(40, 40, 0, 8.0, 0, 90, m=mat()); B.append(f); s = sol(mat(0.35, 0.3)); C.append(s); deux(O / 'plateau-arches', [A, B, C])
def escalier():
    scene(64, 0.34); f = plan(40, 50, 0, 10, 5, 90, m=mat()); C, D = [], []
    for i in range(7): b = boite(16 - 0.9 * i, 12 - 1.55 * i, 0.92, 0.10); poser(b, 0, 9 - (12 - 1.55 * i) / 2 + 1, SOL + 0.46 + 0.92 * i, m=mat(0.5, 0.2)); (C if i % 2 == 0 else D).append(b)
    s = sol(mat(0.35, 0.3)); d = cylindre(4.6, 0.7, 0.14, 160); poser(d, 0, 9.4, 4.0, 90, m=mat(0.55, 0.12)); e = tore(4.6, 0.20); poser(e, 0, 9.0, 4.0, 90, m=mat(0.3, 0.4)); deux(O / 'plateau-escalier', [[f, s], C, D, [d, e]])
def rideau():
    scene(72, 0.28); import random; random.seed(4); me = bpy.data.meshes.new('r'); V, F = [], []; nx, nz = 460, 60; X = [-9 + 18 * i / nx for i in range(nx + 1)]; ph = [random.uniform(0, 6.28) for _ in range(4)]
    for j in range(nz + 1):
        z = SOL + 17.5 * j / nz; q = j / nz
        for x in X: V.append((x + 0.10 * math.sin(z * 0.7 + x), 1.2 + 0.40 * math.sin(4.6 * x + 0.55 * math.sin(1.1 * x + ph[0]) + 0.10 * z) + 0.16 * math.sin(9.1 * x + ph[1] + 0.12 * z) * (1 - 0.4 * q), z))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    me.from_pydata(V, [], F); r = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(r); lisse(r, 180); m = matiere('velours', '#cfcfcf', 0.8, 0, speculaire=0.25); m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = 0.6; r.data.materials.append(m)
    P = []
    for i in range(-4, 5): c = cylindre(1.32, 0.35, 0.10, 96); poser(c, i * 2.1, -0.5, 9.3, 90, m=m); P.append(c)
    ba = boite(24, 0.8, 1.5, 0.12); poser(ba, 0, -0.6, 10.0, m=mat(0.4, 0.3)); g = [ba]
    for i in range(-4, 5): t = tore(1.32, 0.10); poser(t, i * 2.1, -0.72, 9.3, 90, m=mat(0.3, 0.5)); g.append(t)
    S = []
    for i in range(-9, 10): l = boite(1.42, 40, 0.3, 0.03, 3); poser(l, i * 1.46, -12, SOL - 0.15, m=mat(0.28, 0.45)); S.append(l)
    deux(O / 'plateau-rideau', [[r, *P], S, g])
def table():
    """un mur où tombe la lumière d'une fenêtre, et une grande table devant"""
    scene(72, 0.42, cle=0.16); m = mat(0.75, 0); f = plan(60, 60, 0, 3, 0, 90, m=m)
    so = bpy.data.lights.new('s', 'SUN'); so.energy = 3.0; so.angle = R(1.6); so.color = lin('#fff4e2'); os_ = bpy.data.objects.new('s', so); bpy.context.scene.collection.objects.link(os_); os_.rotation_euler = (Vector((3.4, 9.0, -4.6))).to_track_quat('-Z', 'Y').to_euler()
    fe = plaque([(0, 0, 90, 90, 0.1), *[(x, z, 3.0, 3.5, 0.05) for x in (-1.75, 1.75) for z in (-4.0, 0.0, 4.0)]], 0.05, 0.01); fe.location = (-6.6, -14.0, 9.4); fe.visible_camera = False; fe.data.materials.append(m)
    t = boite(30, 9, 0.9, 0.12); poser(t, 0, -1.6, -4.45, m=mat(0.4, 0.3)); p = boite(28, 6, 8, 0.05); poser(p, 0, 0.4, -9.0, m=m); deux(O / 'plateau-table', [[f, p, fe], [t]])
def arene():
    """deux camps face à face : chacun son panneau et son estrade, à sa couleur"""
    scene(64, 0.34); s = sol(mat(0.3, 0.4)); G, D = [], []
    for sg, L in ((-1, G), (1, D)):
        p = plan(16, 40, sg * 7.6, 3.4, 2, 90, 0, sg * -16, mat(0.6, 0.1)); L.append(p)
        for k in range(6): c = boite(0.34, 0.5, 26, 0.10); poser(c, sg * (1.2 + 1.15 * k), 5.0 - 0.36 * k - 0.3, 4, 0, 0, sg * -16, m=mat(0.5, 0.2)); L.append(c)
        e = cylindre(2.35, 0.66, 0.10); poser(e, sg * 2.75, -0.6, SOL + 0.33, m=mat(0.4, 0.3)); L.append(e); e = cylindre(1.95, 0.40, 0.09); poser(e, sg * 2.75, -0.6, SOL + 0.86, m=mat(0.4, 0.3)); L.append(e)
    c = boite(0.5, 0.9, 40, 0.14); poser(c, 0, 3.6, 4, m=mat(0.35, 0.4)); deux(O / 'plateau-arene', [[s], G, D, [c]])
def duel(haut=5.0):
    """l'arène du duel : deux camps, une arête au milieu ; les deux colonnes et le tableau des scores se posent devant"""
    scene(64, 0.34); c = plan(80, 60, 0, -8, SOL + haut, m=mat(0.3, 0.4)); G, Q = [], []
    for sg, L in ((-1, G), (1, Q)):
        p = plan(16, 40, sg * 7.6, 3.4, 2 + haut, 90, 0, sg * -16, mat(0.6, 0.1)); L.append(p)
        for k in range(6): b = boite(0.34, 0.5, 26, 0.10); poser(b, sg * (1.2 + 1.15 * k), 5.0 - 0.36 * k - 0.3, 4 + haut, 0, 0, sg * -16, m=mat(0.5, 0.2)); L.append(b)
    b = boite(0.5, 0.9, 40, 0.14); poser(b, 0, 3.6, 4 + haut, m=mat(0.35, 0.4)); deux(O / 'plateau-duel', [[c], G, Q, [b]])
def fondu():
    """un fond de studio photo : le mur rejoint le sol dans une grande courbe"""
    scene(64, 0.36); P = [(-40, SOL)] + [(-3.0 + 6 * math.sin(R(a)), SOL + 6 * (1 - math.cos(R(a)))) for a in range(0, 91, 3)] + [(3.0, 40)]; me = bpy.data.meshes.new('f'); V = [(x, y, z) for x in (-30, 30) for y, z in P]; n = len(P); me.from_pydata(V, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(mat(0.55, 0.08)); deux(O / 'plateau-studio', [[o]])
def bois(nom='oak_veneer_01', echelle=0.16, contraste=0.9, rot=0.0, rug=0.42, axes='XZ'):
    """un vrai bois, en gris : seulement son veinage autour du gris des pièces, pour que le moteur le peigne de la couleur voulue"""
    import numpy as np
    m = texture(nom, '2k', 1.0, rug=rug, relief=0.5); t = m.node_tree; N = t.nodes.new; L = t.links.new; b = t.nodes['Principled BSDF']; c = b.inputs['Base Color'].links[0].from_node; im = c.image
    v = np.empty(len(im.pixels), 'f4'); im.pixels.foreach_get(v); moy = float((v[0::4] * 0.2126 + v[1::4] * 0.7152 + v[2::4] * 0.0722).mean())
    g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); k = N('ShaderNodeCombineXYZ'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle, echelle, echelle); mp.inputs['Rotation'].default_value = (0, 0, R(rot))
    L(g.outputs['Position'], s.inputs[0]); L(s.outputs[axes[0]], k.inputs[0]); L(s.outputs[axes[1]], k.inputs[1]); L(k.outputs[0], mp.inputs[0])
    for n in t.nodes:
        if n.type == 'TEX_IMAGE': L(mp.outputs[0], n.inputs[0])
    bw = N('ShaderNodeRGBToBW'); mr = N('ShaderNodeMapRange'); mr.clamp = False; mr.inputs['From Min'].default_value = moy * (1 - 0.5); mr.inputs['From Max'].default_value = moy * 1.5; mr.inputs['To Min'].default_value = 0.62 * (1 - 0.5 * contraste); mr.inputs['To Max'].default_value = 0.62 * (1 + 0.5 * contraste)
    L(c.outputs[0], bw.inputs[0]); L(bw.outputs[0], mr.inputs[0]); L(mr.outputs[0], b.inputs['Base Color']); return m
def perfore(pas=0.78, r=0.105):
    """un panneau d'atelier percé de trous réguliers"""
    m = matiere('perfore', '#d2d2d2', 0.55, 0.08); t = m.node_tree; N = t.nodes.new; L = t.links.new; b = t.nodes['Principled BSDF']; g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Position'], s.inputs[0]); D = []
    def calc(op, a, x=None):
        n = N('ShaderNodeMath'); n.operation = op; L(a, n.inputs[0])
        if x is not None: (L(x, n.inputs[1]) if hasattr(x, 'links') else setattr(n.inputs[1], 'default_value', x))
        return n.outputs[0]
    for k in 'XZ': D.append(calc('POWER', calc('MULTIPLY', calc('SUBTRACT', calc('FRACT', calc('ADD', calc('DIVIDE', s.outputs[k], pas), 100.5)), 0.5), pas), 2))
    d = calc('SQRT', calc('ADD', D[0], D[1])); mr = N('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value = r - 0.018; mr.inputs['From Max'].default_value = r + 0.03; mr.inputs['To Min'].default_value = 0.0; mr.inputs['To Max'].default_value = 1.0; L(d, mr.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (0.05, 0.05, 0.05, 1); mx.inputs[7].default_value = (*lin('#d2d2d2'), 1); L(mx.outputs[2], b.inputs['Base Color'])
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.9; bu.inputs['Distance'].default_value = 0.06; L(mr.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def etabli(H=6.0):
    """l'atelier de mesure (les chiffres) : un mur percé, un établi en bois vu un peu d'en haut (son dessus de y = 1080 à 1210), et ses tiroirs"""
    scene(72, 0.40, cle=0.95, haut=H); w = plan(40, 50, 0, 3.75, 6, 90, m=perfore()); yf = -1.5; k = 30 / (30 + yf); zt = H + (-2.5 - H) / k
    t = boite(30, 5.4, 0.5, 0.07); poser(t, 0, yf + 2.7, zt - 0.25, m=bois(axes='XY', echelle=0.13)); c = plan(30, 30, 0, yf + 0.42, zt - 15.4, 90, m=mat(0.6, 0.1)); T, P = [], []
    for x0, x1 in ((48, 528), (552, 1032)):
        for y0, y1 in ((1262, 1460), (1484, 1682), (1706, 1904), (1928, 2100)):
            l, h = (x1 - x0) / 100 / k, (y1 - y0) / 100 / k; d = dalle(l, h, 0.16, 0.5, 0.07); poser(d, ((x0 + x1) / 2 - 540) / 100 / k, yf + 0.36, H + ((960 - (y0 + y1) / 2) / 100 - H) / k, 90, m=bois(axes='XZ', echelle=0.13)); T.append(d)
    l = boite(30, 0.5, 0.34, 0.06); poser(l, 0, 3.5, H + (-1.2 - H) * (30 + 3.5) / 30 + 0.1, m=mat(0.5, 0.2)); deux(O / 'plateau-etabli', [[w], [t, *T], [c, l]])
def decoupe(points, ep=0.12, biseau=0.03, trou=True, bord=(34, 46)):
    """une grande feuille percée d'un trou libre (`trou`), ou une forme libre découpée : `points` = son contour (x, z)"""
    c = bpy.data.curves.new('f', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = ep / 2; c.bevel_depth = biseau; c.bevel_resolution = 3
    def boucle(P):
        q = c.splines.new('POLY'); q.points.add(len(P) - 1); q.use_cyclic_u = True
        for i, (x, z) in enumerate(P): q.points[i].co = (x, z, 0, 1)
    boucle(points)
    if trou: L, H = bord[0] / 2, bord[1] / 2; boucle([(-L, -H), (L, -H), (L, H), (-L, H)])
    o = bpy.data.objects.new('f', c); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); return o
def papier():
    """des feuilles de papier découpées et superposées (le graphique animé, « formes ») : chacune fait son ombre sur la suivante"""
    scene(72, 0.36); import random; random.seed(11); m = matiere('papier', '#d2d2d2', 0.9, 0, bosse=(55, 0.10)); C = []
    for k, (a, b, y) in enumerate(((5.75, 9.75, -1.5), (5.15, 8.75, -0.75), (4.55, 7.7, 0.0), (3.95, 6.6, 0.75))):
        ph = [random.uniform(0, 6.28) for _ in range(6)]; P = []
        for i in range(260):
            t = i / 260 * 2 * math.pi; e = 2.7; r = (abs(math.cos(t) / a) ** e + abs(math.sin(t) / b) ** e) ** (-1 / e); r *= 1 + 0.050 * math.sin(3 * t + ph[0]) + 0.036 * math.sin(5 * t + ph[1]) + 0.020 * math.sin(8 * t + ph[2]); P.append((r * math.cos(t), r * math.sin(t) + 0.9))
        o = decoupe(P, 0.10, 0.025); o.location.y = y; o.data.materials.append(m); C.append(o)
    f = plan(40, 50, 0, 1.6, 0, 90, m=m); deux(O / 'plateau-papier', [[f, C[3]], [C[2]], [C[1]], [C[0]]])
def eventail(n=26):
    """un grand éventail de papier plié (« rayons ») : des plis réguliers autour d'un point, éclairés d'un seul côté"""
    scene(72, 0.30); m = matiere('papier', '#d2d2d2', 0.88, 0, bosse=(55, 0.08)); X0, Z0 = 0.0, 1.5; me = [bpy.data.meshes.new('e') for _ in range(2)]; V = [[], []]; F = [[], []]; pas = 2 * math.pi / n
    for i in range(n):
        for q in range(2):   # chaque pli a deux faces ; un pli sur deux est de l'autre couleur
            a0, a1 = i * pas + q * pas / 2, i * pas + (q + 1) * pas / 2; y0, y1 = (0.0, 1.0) if q == 0 else (1.0, 0.0); L = V[i % 2]; b = len(L)
            for r in (0.35, 17.0):
                for a, y in ((a0, y0), (a1, y1)): L.append((X0 + r * math.cos(a), 1.3 - y * (0.16 + r * 0.085), Z0 + r * math.sin(a)))
            F[i % 2].append((b, b + 1, b + 3, b + 2))
    G = []
    for k in range(2): me[k].from_pydata(V[k], [], F[k]); o = bpy.data.objects.new('e', me[k]); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); G.append(o)
    c = cylindre(1.5, 0.22, 0.08, 96); poser(c, X0, 0.75, Z0, 90, m=mat(0.5, 0.2)); d = cylindre(1.05, 0.22, 0.08, 96); poser(d, X0, 0.55, Z0, 90, m=mat(0.5, 0.2)); deux(O / 'plateau-eventail', [[G[0], d], [G[1]], [c]])
def carreaux(pas=1.35):
    """un mur de carreaux émaillés (« grille ») : chacun un peu de travers, comme posés à la main ; quelques-uns d'une autre couleur"""
    scene(72, 0.40, cle=0.9); import random; random.seed(5); A, B, D = [], [], []; j = plan(40, 50, 0, 0.62, 0, 90, m=mat(0.9, 0))
    for i in range(-5, 6):
        for k in range(-8, 9):
            t = dalle(pas - 0.075, pas - 0.075, 0.10, 0.30, 0.07); poser(t, i * pas, 0.45 + random.uniform(-0.03, 0.03), k * pas, 90 + random.uniform(-0.9, 0.9), random.uniform(-0.9, 0.9), 0, m=mat(0.24, 0.35)); u = random.random(); (B if u < 0.12 else D if u < 0.17 else A).append(t)
    deux(O / 'plateau-carreaux', [A, B, D, [j]])
def points():
    """un panneau d'atelier percé et sa tablette (« points »)"""
    scene(72, 0.42, cle=0.95); w = plan(40, 50, 0, 1.2, 2, 90, m=perfore(0.72, 0.095)); t = boite(30, 2.4, 0.42, 0.08); poser(t, 0, 0.1, -7.0, m=mat(0.45, 0.2)); u = boite(30, 0.5, 6, 0.05); poser(u, 0, 0.9, -10.3, m=mat(0.6, 0.1)); L = []
    for x in (-3.6, 3.6): c = boite(0.34, 1.7, 1.1, 0.08); poser(c, x, 0.35, -7.72, m=mat(0.45, 0.2)); L.append(c)
    deux(O / 'plateau-points', [[w], [t, *L], [u]])
def nuages():
    scene(64, 0.55, cle=0.8); import random; random.seed(7); f = plan(60, 60, 0, 14, 0, 90, m=mat(0.9, 0)); N = []; m = matiere('nuage', '#e2e2e2', 0.95, 0, sousp=0.3)
    def nuage(x, y, z, k, n=11):
        for _ in range(n): r = random.uniform(0.55, 1.15) * k; b = boule(r, 40); b.location = (x + random.uniform(-2.2, 2.2) * k, y + random.uniform(-0.7, 0.7) * k, z + random.uniform(-0.25, 0.55) * k + (0.5 * k if _ < 4 else 0)); b.data.materials.append(m); N.append(b)
    for x, y, z, k in ((-4.6, 6, 7.2, 1.0), (5.0, 8, 4.4, 0.9), (-5.4, 9, 0.6, 0.8), (-4.4, 1, -7.4, 1.5), (0.4, 0, -8.4, 1.7), (4.8, 1, -7.2, 1.5), (-1.5, 5, -6.9, 1.3), (3.0, 5, -6.4, 1.2), (5.8, 9, -1.8, 0.7)): nuage(x, y, z, k)
    deux(O / 'plateau-nuages', [[f], N])

if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q]()
        except Exception as e: print('RATE', q, repr(e)[:300], flush=True)
