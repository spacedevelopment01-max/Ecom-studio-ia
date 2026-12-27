#!/usr/bin/env python3
"""Les petits théâtres de papier du style « illusion » : des feuilles découpées, posées l'une devant l'autre, éclairées par une
vraie lampe (chaque feuille porte son ombre sur la suivante). Le milieu reste clair et calme : c'est la place du sujet.

  cd <atelier> ; ATELIER=$PWD QUALITE=0.55 env/bin/python -W ignore …/atelier3d/theatres.py <monde> [<monde> …]
"""
import sys, math, random
import numpy as np
from shapely.geometry import Polygon, Point, LineString, box, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity as af
from feuilles import *
from pistes import forme
from atelier import *
TAU = 2 * math.pi


def carton(c, grain=.10, varie=.05):
    """du papier épais : mat, son grain, sa teinte à peine irrégulière"""
    m = bpy.data.materials.new('carton'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .96; b.inputs['Specular IOR Level'].default_value = .12
    g = t.nodes.new('ShaderNodeNewGeometry'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 34; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .72; t.links.new(g.outputs['Position'], n.inputs['Vector'])
    q = t.nodes.new('ShaderNodeBump'); q.inputs['Strength'].default_value = grain * 3; q.inputs['Distance'].default_value = .012; t.links.new(n.outputs[0], q.inputs['Height']); t.links.new(q.outputs[0], b.inputs['Normal'])
    w = t.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .55; w.inputs['Detail'].default_value = 3; t.links.new(g.outputs['Position'], w.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = 1 - varie; r.inputs['To Max'].default_value = 1 + varie; t.links.new(w.outputs[0], r.inputs['Value'])
    x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; x.inputs[6].default_value = (*lin(c), 1); t.links.new(r.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], b.inputs['Base Color']); return m


def P2(x, y): return ((x - 540) / 100, (960 - y) / 100)
def poser_papier(g, c, z, ep=.05, m=None):
    """une découpe (en points d'écran) devient une feuille à la hauteur z"""
    m = m or carton(c)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon' or p.area < 12: continue
        p = p.simplify(.35); o = forme([[P2(*q) for q in list(r.coords)[:-1]] for r in [p.exterior, *p.interiors]], ep, m, bis=.012); o.location = (0, 0, z + ep / 2)


# ---------------- les découpes ----------------
def bruit(r, n=5): A = [(r.uniform(.4, 1) / (i + 1), r.uniform(0, TAU), i + 1) for i in range(n)]; s = sum(a for a, _, _ in A); return lambda t: sum(a * math.sin(t * k + p) for a, p, k in A) / s
def sol(y, amp, r, n=4, ech=1.0, x0=-80, x1=1160): f = bruit(r, n); return Polygon([(x, y + amp * f(x / 1080 * TAU * ech)) for x in range(x0, x1 + 1, 8)] + [(x1, 2060), (x0, 2060)])
def cadre(r, bx, by, cx=540, cy=960, amp=.10, n=7, p=3.2):
    """une feuille percée d'une ouverture irrégulière (bx, by : demi-largeur et demi-hauteur de l'ouverture)"""
    f = bruit(r, n); T = []
    for i in range(360):
        t = TAU * i / 360; c, s = math.cos(t), math.sin(t); k = (abs(c) ** p + abs(s) ** p) ** (-1 / p) * (1 + amp * f(t)); T.append((cx + bx * k * c, cy + by * k * s))
    return box(-80, -110, 1160, 2030).difference(Polygon(T).buffer(0))
def ovale(x, y, a, b=None, rot=0): return af.rotate(af.scale(Point(x, y).buffer(1, 48), a, b or a), rot)
def nuage(x, y, l, r, plat=True):
    k = l / 5; B = [ovale(x + (i - 2) * k * .92, y - k * (.32 + .62 * math.exp(-((i - 2 + r.uniform(-.4, .4)) / 1.35) ** 2)), k * r.uniform(.66, .92)) for i in range(5)]; g = unary_union(B + [box(x - l * .46, y - k * .6, x + l * .46, y)]).buffer(6).buffer(-6)
    return g.intersection(box(x - l, y - l, x + l, y)).buffer(5).buffer(0) if plat else g
def trait_(pts, e, bout=1): return LineString(pts).buffer(e, cap_style='round' if bout else 'flat')
def fuseau(pts, e0, e1): return unary_union([LineString([a, b]).buffer(e0 + (e1 - e0) * i / max(1, len(pts) - 2)) for i, (a, b) in enumerate(zip(pts, pts[1:]))])
def courbe(a, b, c, n=16): return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in np.linspace(0, 1, n)]
def etoile_(x, y, r, a=0, n=5, k=.42): return Polygon([(x + (r if i % 2 == 0 else r * k) * math.sin(a + math.pi * i / n), y - (r if i % 2 == 0 else r * k) * math.cos(a + math.pi * i / n)) for i in range(2 * n)]).buffer(2.5).buffer(-1)
def feuille_(x, y, l, e, a): return af.rotate(ovale(x, y, l / 2, e / 2).intersection(af.translate(ovale(x, y, l / 2, e * .9), 0, e * .42)).union(af.scale(ovale(x, y, l / 2, e / 2).intersection(af.translate(ovale(x, y, l / 2, e * .9), 0, e * .42)), 1, -1, origin=(x, y))), a, origin=(x, y))
def branche(x, y, L, a, r, l=62, e=24, k=9):
    """une tige et ses feuilles, de (x, y) vers l'angle a"""
    c, s = math.cos(a), math.sin(a); b = r.uniform(-.35, .35) * L; pts = courbe((x, y), (x + c * L / 2 - s * b, y + s * L / 2 + c * b), (x + c * L, y + s * L), 24); G = [fuseau(pts, 5.5, 2)]
    for i in range(k):
        u = .12 + .86 * i / k; j = int(u * 22); p, q = pts[j], pts[j + 1]; d = math.atan2(q[1] - p[1], q[0] - p[0]); m = (1 - .45 * u) * l; w = .85 * (1 if i % 2 else -1); G.append(feuille_(p[0] + math.cos(d + w) * m * .52, p[1] + math.sin(d + w) * m * .52, m, e * (1 - .3 * u), math.degrees(d + w)))
    G.append(feuille_(pts[-1][0] + c * l * .3, pts[-1][1] + s * l * .3, l * .7, e * .7, math.degrees(a))); return unary_union(G)
def sapin_(x, y, h, r, n=5):
    G = [box(x - h * .035, y - h * .14, x + h * .035, y + 40)]
    for i in range(n): u = i / n; w = h * .30 * (1 - u * .82); b = y - h * (.10 + .80 * u); G.append(Polygon([(x - w, b)] + courbe((x - w, b), (x - w * .5, b + h * .03), (x, b - 4), 7) + courbe((x, b - 4), (x + w * .5, b + h * .03), (x + w, b), 7) + [(x + w * .10, b - h * .27), (x, b - h * .30), (x - w * .10, b - h * .27)]).buffer(0))
    return unary_union(G).buffer(3).buffer(-1.5)
def acacia(x, y, h, r, s=1):
    G = [fuseau(courbe((x, y + 60), (x + s * h * .06, y - h * .35), (x - s * h * .05, y - h * .62)), h * .030, h * .017)]
    for dx, dy, l in ((-.36, -.84, .30), (.05, -.93, .36), (.36, -.80, .28), (-.10, -.76, .22)): G += [fuseau(courbe((x - s * h * .05, y - h * .60), (x + dx * h * .5, y - h * .70), (x + dx * h, y + dy * h + h * .02)), h * .013, h * .006)] + [ovale(x + (dx + q * .30 * l) * h, y + (dy - .012 * (1 - abs(q))) * h, l * h * .30, h * .042 * r.uniform(.8, 1.1)) for q in np.linspace(-1.6, 1.6, 6)]
    return unary_union(G).buffer(4).buffer(-4)
def rond_arbre(x, y, h, r): return unary_union([box(x - h * .035, y - h * .5, x + h * .035, y + 40)] + [ovale(x + math.cos(a) * h * .17, y - h * .68 + math.sin(a) * h * .16, h * r.uniform(.16, .21)) for a in np.arange(7) * .9])
def herbes(x0, x1, y, h, r, pas=13): return unary_union([box(x0, y, x1, y + 34)] + [Polygon([(x - 6, y + 8), (x + d * .6 + h_ * .02, y - h_ * .6), (x + d, y - h_), (x + d * .3 + 7, y - h_ * .4), (x + 7, y + 8)]).buffer(0) for x in np.arange(x0, x1, pas) for d, h_ in [(r.uniform(-24, 24), h * r.uniform(.45, 1))]])
def pre(y, h, c, z, r, pas=13): m = carton(c); poser_papier(herbes(-80, 1160, y, h, r, pas), c, z, m=m); poser_papier(box(-80, y + 20, 1160, 2060), c, z - .006, m=m)   # une bande d'herbe et son sol
def algue(x, y, h, r, n=3):
    G = []
    for i in range(n): d = (i - (n - 1) / 2) * h * .11; a = r.uniform(0, 6); C = [(x + d * (1 + .6 * u) + math.sin(u * 5 + a) * h * .055, y + 30 - u * h * r.uniform(.96, 1.0)) for u in np.linspace(0, 1, 26)]; G.append(unary_union([LineString([C[j], C[j + 1]]).buffer(h * .030 * math.sin(math.pi * min(1, .25 + j / 26 * .80)) + 2) for j in range(25)]))
    return unary_union(G)
def corail(x, y, h, r, prof=4):
    G = []
    def b(x, y, a, l, e, k):
        X, Y = x + math.sin(a) * l, y - math.cos(a) * l; G.append(fuseau([(x, y), (X, Y)], e, e)); G.append(ovale(X, Y, e * 1.05))
        if k: [b(X, Y, a + w + r.uniform(-.12, .12), l * r.uniform(.68, .84), e * .84, k - 1) for w in (-.48, .42)]
    b(x, y + 20, r.uniform(-.1, .1), h * .36, h * .042, prof); return unary_union(G).buffer(3)
def poisson_(x, y, l, s=1): return unary_union([ovale(x, y, l * .36, l * .17), Polygon([(x - s * l * .26, y), (x - s * l * .55, y - l * .19), (x - s * l * .46, y), (x - s * l * .55, y + l * .19)]), Polygon([(x - s * l * .06, y - l * .14), (x + s * l * .10, y - l * .15), (x - s * l * .10, y - l * .26)])]).buffer(2).difference(ovale(x + s * l * .22, y - l * .04, l * .028))
def oiseau_(x, y, l): return unary_union([fuseau(courbe((x - l, y - l * .24), (x - l * .45, y - l * .50), (x, y), 14), 1.2, l * .055), fuseau(courbe((x, y), (x + l * .45, y - l * .50), (x + l, y - l * .24), 14), l * .055, 1.2)])


def scene(ech=96):
    s = prise(ech, expo=.02); return s



# ---------------- les mondes ----------------
def fonds():   # sous la mer : des feuilles de plus en plus sombres vers les bords, la clarté au milieu
    r = random.Random(4); scene(); poser_papier(box(-80, -110, 1160, 2030), '#d9f2ea', 0); C = ['#a9dfd8', '#6cc3c6', '#3a9db3', '#1f7396', '#154f75']
    for i, c in enumerate(C): k = 1 - i / 5.6; poser_papier(cadre(random.Random(20 + i), 372 + 58 * i, 640 + 92 * i, 540, 985 - 14 * i, .085, 9, 2.6), c, .34 * (i + 1))
    for x, y, l, s in ((180, 640, 92, 1), (905, 800, 74, -1), (860, 860, 52, -1)): poser_papier(poisson_(x, y, l, s), '#f28f5b', 1.15)
    for x, y, h, c, z in ((85, 1800, 420, '#e8694f', 1.95), (985, 1850, 460, '#f0a04b', 1.95), (265, 1890, 250, '#f6c667', 2.1), (800, 1900, 240, '#e2557a', 2.1)): poser_papier(corail(x, y, h, r), c, z)
    for x, h, c in ((10, 620, '#0f3d4f'), (170, 380, '#1c6a5f'), (905, 430, '#1c6a5f'), (1070, 660, '#0f3d4f')): poser_papier(algue(x, 1960, h, r), c, 2.25)
    poser_papier(sol(1842, 26, r, 4, 1.4), '#f3dcae', 2.35); poser_papier(sol(1900, 20, r, 5, 2), '#e4c188', 2.55)
def mer():   # la surface : un grand soleil, des nuages pendus à leur fil, des vagues en rangs
    r = random.Random(9); scene(); poser_papier(box(-80, -110, 1160, 2030), '#fbe6c8', 0); poser_papier(ovale(540, 1010, 400), '#fcf3de', .22); poser_papier(sol(1395, 7, r, 3, .7), '#f3b58a', .34)
    for x, y, l, c, z in ((60, 640, 330, '#fff9ee', .55), (1030, 560, 380, '#fff9ee', .62), (985, 1180, 270, '#fdeedd', .5), (70, 1130, 220, '#fdeedd', .5)): poser_papier(trait_([(x, -100), (x, y - l * .1)], 1.5), '#b98b66', z); poser_papier(nuage(x, y, l, r), c, z)
    for x, y, l in ((250, 470, 26), (322, 520, 19), (800, 760, 22)): poser_papier(oiseau_(x, y, l), '#7a4a4a', .5)
    for i, (y, c) in enumerate(((1470, '#8fc7c4'), (1548, '#5fa9b4'), (1632, '#33829b'), (1726, '#1f5f80'), (1830, '#163f60'))):
        l = 150 + 16 * i; d = r.uniform(0, l); G = [box(-90, y + 30, 1170, 2060)]
        for k in range(-1, 10):   # chaque vague : une crête qui se penche
            x = k * l - d; G.append(Polygon([(x, y + 44)] + courbe((x, y + 44), (x + l * .42, y + 34), (x + l * .60, y - 16), 12) + courbe((x + l * .60, y - 16), (x + l * .80, y - 34), (x + l * .93, y - 2), 9) + courbe((x + l * .93, y - 2), (x + l * .78, y - 4), (x + l * .80, y + 18), 7) + [(x + l * 1.02, y + 44)]).buffer(0))
        poser_papier(unary_union(G), c, .8 + .36 * i)
def savane():
    r = random.Random(3); scene(); poser_papier(box(-80, -110, 1160, 2030), '#f9c98a', 0); poser_papier(ovale(540, 1000, 418), '#fff0cf', .24); poser_papier(sol(1330, 34, r, 3, .8), '#ee9a5b', .5); poser_papier(sol(1420, 24, r, 3, 1.1), '#d9713f', .8)
    poser_papier(acacia(958, 1490, 640, r, -1), '#8a3b2a', 1.0); poser_papier(acacia(60, 1470, 460, r), '#a24a2e', .95); poser_papier(sol(1500, 20, r, 4, 1.3), '#b04f30', 1.15); pre(1610, 92, '#7d3226', 1.55, r, 14); pre(1740, 120, '#54202a', 1.95, r, 15)
    for x, y, l in ((250, 560, 30), (330, 600, 22), (190, 640, 18)): poser_papier(oiseau_(x, y, l), '#8a3b2a', .55)
def ferme():
    r = random.Random(12); scene(); poser_papier(box(-80, -110, 1160, 2030), '#cfe9ea', 0); poser_papier(ovale(540, 1000, 405), '#f4f8ec', .22)
    for x, y, l, z in ((80, 660, 360, .6), (1010, 780, 400, .7), (1060, 480, 260, .55)): poser_papier(nuage(x, y, l, r), '#ffffff', z)
    poser_papier(sol(1400, 40, r, 3, .7), '#a9d08c', .5); poser_papier(rond_arbre(965, 1450, 300, r), '#5f9e5a', .85); poser_papier(rond_arbre(1062, 1465, 230, r), '#4d8a50', .95); poser_papier(sol(1490, 30, r, 3, .9), '#7fb869', 1.05)
    g = unary_union([Polygon([(30, 1560), (30, 1420), (62, 1352), (140, 1306), (218, 1352), (250, 1420), (250, 1560)])]); poser_papier(g, '#c5453a', 1.15); poser_papier(unary_union([trait_([(12, 1424), (52, 1342), (140, 1290), (228, 1342), (268, 1424)], 11, 0)]), '#8e2b2a', 1.25)
    poser_papier(unary_union([box(98, 1452, 182, 1570).difference(unary_union([Polygon([(108, 1462), (172, 1462), (140, 1505)]), Polygon([(108, 1564), (172, 1564), (140, 1521)]), Polygon([(105, 1472), (105, 1556), (134, 1513)]), Polygon([(175, 1472), (175, 1556), (146, 1513)])])), box(118, 1364, 162, 1404)]), '#fbeedd', 1.25); poser_papier(sol(1580, 22, r, 4, 1.2), '#549a55', 1.45)
    F = [box(-80, 1650, 1160, 1666), box(-80, 1704, 1160, 1720)] + [Polygon([(x - 13, 1790), (x - 13, 1626), (x, 1606), (x + 13, 1626), (x + 13, 1790)]) for x in range(-20, 1160, 96)]; poser_papier(unary_union(F), '#fffaf0', 1.75); pre(1786, 74, '#2f7446', 2.05, r, 12)
def foret():
    r = random.Random(21); scene(); poser_papier(box(-80, -110, 1160, 2030), '#f6f2d2', 0); poser_papier(ovale(540, 1000, 395), '#fffbe8', .2)
    def tronc(x, l, s, z, c, hs=()):
        a, b = bruit(r), bruit(r); G = [Polygon([(x - l / 2 * (1 + .10 * a(y / 300)) - (34 if y > 1640 else 0) * max(0, (y - 1640) / 300), y) for y in range(-110, 2061, 30)] + [(x + l / 2 * (1 + .10 * b(y / 300)) + (34 if y > 1640 else 0) * max(0, (y - 1640) / 300), y) for y in range(2050, -111, -30)])]
        for y, d, h in hs: G.append(fuseau(courbe((x, y), (x + d * .5, y - h * .1), (x + d, y - h), 14), l * .16, l * .05))
        poser_papier(unary_union(G), c, z)
    poser_papier(sol(1440, 20, r, 3, 1), '#cfdc9a', .4); [tronc(x, l, 1, .5, '#d3dca0') for x, l in ((258, 30), (818, 34))]; [tronc(x, l, 1, .75, '#a9c07a', h) for x, l, h in ((168, 56, ((760, 150, 190),)), (905, 62, ((700, -170, 170),)))]; poser_papier(sol(1530, 24, r, 4, 1.2), '#8fb067', .95)
    tronc(40, 104, 1, 1.3, '#4f7a4b', ((620, 230, 250), (1010, 150, 170))); tronc(1052, 120, 1, 1.4, '#3f6b45', ((560, -260, 240), (900, -170, 180)))
    for x, y, a, L in ((-20, 520, .15, 330), (-10, 760, -.2, 240), (1100, 430, 2.9, 350), (1100, 760, 3.4, 260), (300, -40, 1.9, 300), (780, -40, 1.2, 320)): poser_papier(branche(x, y, L, a, r, 84, 34, 9), r.choice(['#5f8f4d', '#7ba659', '#3f7a4d']), 1.65 + r.uniform(0, .3))
    poser_papier(sol(1640, 24, r, 4, 1.3), '#5c8a4c', 1.6)
    for x, a in ((90, -1.9), (150, -1.35), (40, -1.1), (980, -1.25), (1040, -1.9), (930, -1.75), (420, -1.9), (640, -1.2)): poser_papier(branche(x, 1900, 270 if x < 200 or x > 900 else 170, a, r, 58, 18, 13), '#356b44', 1.95 + r.uniform(0, .2))
    for x, y, e, c in ((262, 1748, 1.0, '#d8503f'), (318, 1782, .66, '#d8503f'), (842, 1764, .86, '#e3a23c')): poser_papier(unary_union([box(x - 13 * e, y - 6, x + 13 * e, y + 120)]), '#fff3dc', 2.2); poser_papier(ovale(x, y, 58 * e, 50 * e).intersection(box(0, 0, 1200, y + 4)), c, 2.3); [poser_papier(ovale(x + dx * e, y - dy * e, 7 * e), '#fff6e6', 2.38) for dx, dy in ((-26, 14), (0, 32), (26, 12))]
    pre(1868, 60, '#1f4d38', 2.45, r, 13)
def neige():
    r = random.Random(33); scene(); poser_papier(box(-80, -110, 1160, 2030), '#b9d6ea', 0); poser_papier(ovale(540, 1000, 405), '#e6f1f7', .22)
    poser_papier(Polygon([(-80, 1500), (60, 1180), (150, 1290), (300, 1010), (420, 1230), (520, 1330), (680, 1150), (770, 1250), (930, 960), (1040, 1140), (1160, 1040), (1160, 1500)]), '#8fb4d2', .45)
    for a in ([(300, 1010), (252, 1098), (280, 1084), (304, 1120), (330, 1080), (354, 1108)], [(930, 960), (872, 1066), (906, 1046), (934, 1090), (962, 1044), (992, 1060)], [(60, 1180), (22, 1266), (52, 1246), (76, 1272), (100, 1230)]): poser_papier(Polygon(a), '#ffffff', .52)
    poser_papier(sol(1430, 26, r, 3, .8), '#dcebf4', .8)
    for x, h, z, c in ((168, 380, 1.0, '#4f86a0'), (890, 440, 1.0, '#4f86a0'), (985, 620, 1.35, '#2d6480'), (62, 560, 1.35, '#2d6480')):
        g = sapin_(x, 1560 if z < 1.2 else 1650, h, r); poser_papier(g, c, z); poser_papier(g.difference(af.translate(g, 0, h * .055)).buffer(-2).buffer(2), '#ffffff', z + .06)
    poser_papier(sol(1546, 22, r, 3, 1), '#eef5f9', 1.2); poser_papier(sol(1650, 26, r, 3, 1.2), '#ffffff', 1.6); poser_papier(sol(1770, 22, r, 4, 1.1), '#e3eff6', 1.95)
    for i in range(20):
        x, y = r.uniform(30, 1050), r.uniform(430, 1340)
        if (x - 540) ** 2 / 420 ** 2 + (y - 1000) ** 2 / 420 ** 2 < 1: continue
        q = r.uniform(11, 21); poser_papier(unary_union([trait_([(x - math.cos(a) * q, y - math.sin(a) * q), (x + math.cos(a) * q, y + math.sin(a) * q)], 2.3) for a in (0, 1.047, 2.094)] + [ovale(x, y, q * .32)]), '#ffffff', .30)
def desert():
    r = random.Random(41); scene(); poser_papier(box(-80, -110, 1160, 2030), '#fbd9b4', 0); poser_papier(ovale(540, 990, 410), '#fff6e2', .22)
    M = lambda x, l, h, y: Polygon([(x - l / 2 - 26, y), (x - l / 2, y - h * .5), (x - l / 2 + 8, y - h + 10), (x - l / 2 + 24, y - h), (x + l / 2 - 22, y - h - 8), (x + l / 2 - 6, y - h + 8), (x + l / 2 + 4, y - h * .45), (x + l / 2 + 34, y)])
    poser_papier(unary_union([M(140, 210, 430, 1480), M(300, 90, 250, 1480)]), '#eda574', .5); poser_papier(unary_union([M(985, 260, 560, 1500), M(800, 84, 300, 1500)]), '#e58a5c', .65)
    for i, (y, a, c) in enumerate(((1440, 40, '#f0b47e'), (1530, 46, '#e08a55'), (1640, 44, '#c7643f'), (1760, 34, '#9d4334'))): poser_papier(sol(y, a, r, 2, .8 + .15 * i), c, .95 + .36 * i)
    def cac(x, y, h, z, c): e = h * .075; poser_papier(unary_union([trait_([(x, y + 60), (x, y - h)], e), trait_(courbe((x, y - h * .38), (x + h * .26, y - h * .36), (x + h * .26, y - h * .68)), e * .72), trait_(courbe((x, y - h * .52), (x - h * .24, y - h * .50), (x - h * .24, y - h * .84)), e * .70)]), c, z)
    cac(92, 1640, 420, 1.6, '#4f7d5a'); cac(1000, 1720, 330, 1.95, '#3c6650'); cac(196, 1760, 190, 2.0, '#3c6650'); poser_papier(sol(1850, 18, r, 4, 1.4), '#6e2b2d', 2.3)
def ciel():   # rien que des nuages, tout autour
    r = random.Random(52); scene(); poser_papier(box(-80, -110, 1160, 2030), '#9fd3ea', 0); poser_papier(ovale(540, 1000, 400), '#d9eff6', .22)
    for x, y, l, c, z in ((60, 600, 420, '#c6e6f2', .5), (1040, 700, 460, '#c6e6f2', .55), (1010, 1330, 380, '#d6edf5', .6), (50, 1250, 400, '#d6edf5', .65)): poser_papier(trait_([(x + (30 if x < 500 else -30), -100), (x + (30 if x < 500 else -30), y - l * .08)], 1.5), '#6fa9c4', z); poser_papier(nuage(x, y, l, r), c, z)
    for i, (y, c) in enumerate(((1560, '#c9e3ee'), (1670, '#dbedf4'), (1800, '#eaf4f8'), (1930, '#d6e9f1'))): poser_papier(unary_union([box(-90, y + 40, 1170, 2060)] + [ovale(x, y + 40 + r.uniform(-16, 16), r.uniform(82, 150)) for x in range(-60, 1180, 118)]).buffer(6).buffer(-6), c, 1.0 + .38 * i)
    for x, y, l, c, z in ((-10, 880, 330, '#ffffff', 1.3), (1100, 1010, 300, '#ffffff', 1.3)): poser_papier(nuage(x, y, l, r), c, z)
def nuit():
    r = random.Random(63); scene(); poser_papier(box(-80, -110, 1160, 2030), '#28335f', 0); poser_papier(ovale(540, 1005, 408), '#f6e6b8', .30)
    for x, y, q in ((420, 860, 46), (650, 1120, 62), (600, 800, 24), (470, 1210, 30)): poser_papier(ovale(x, y, q), '#ecd59c', .34, ep=.02)
    for i in range(17):
        x = (40 + i * 63 + r.uniform(-20, 20)) % 1080; y = r.uniform(420, 1300) if abs(x - 540) > 400 else r.uniform(430, 560); q = r.uniform(15, 32); poser_papier(trait_([(x, -100), (x, y - q * .8)], 1.2), '#6d78a8', .5); poser_papier(etoile_(x, y, q, r.uniform(-.2, .2)), r.choice(['#ffe9a8', '#ffd36b', '#fff6dc']), .5)
    for x, y, l, z in ((40, 1290, 420, .8), (1050, 1180, 440, .9), (1060, 640, 300, .7)): poser_papier(nuage(x, y, l, r), '#4d5c94', z)
    poser_papier(sol(1490, 40, r, 3, .8), '#3a3f70', 1.0)
    for x, h, z in ((130, 330, 1.2), (30, 460, 1.35), (960, 380, 1.2), (1050, 520, 1.35)): poser_papier(sapin_(x, 1640, h, r), '#222a52', z)
    poser_papier(sol(1610, 30, r, 3, 1), '#262c55', 1.5)
    poser_papier(unary_union([box(224, 1560, 356, 1700), Polygon([(204, 1566), (290, 1486), (376, 1566)]), box(322, 1486, 346, 1540)]), '#151a3a', 1.65); [poser_papier(box(x, 1602, x + 30, 1640), '#ffcf6b', 1.72, ep=.02) for x in (246, 304)]
    poser_papier(sol(1710, 22, r, 4, 1.2), '#141937', 1.9)
def ville():
    r = random.Random(74); scene(); poser_papier(box(-80, -110, 1160, 2030), '#f9c3b0', 0); poser_papier(ovale(540, 1010, 408), '#fff0dc', .24)
    for x, y, l, z in ((60, 640, 340, .5), (1040, 540, 360, .55), (1010, 1010, 250, .5)): poser_papier(nuage(x, y, l, r), '#ffe0d2', z)
    def rue(y, c, f, z, lmin, lmax, hmin, hmax):   # des immeubles, leurs toits, leurs fenêtres découpées
        x = -70; G, W = [box(-90, y, 1170, 2060)], []
        while x < 1150:
            l = r.uniform(lmin, lmax); h = r.uniform(hmin, hmax) * (1.35 if x < 170 or x > 860 else .8); t = r.randrange(4); b = y - h; G.append(box(x, b, x + l, y + 5))
            if t == 0: G.append(Polygon([(x - 6, b), (x + 14, b - l * .30), (x + l - 14, b - l * .30), (x + l + 6, b)]))
            elif t == 1: G.append(Polygon([(x - 6, b), (x + l / 2, b - l * .55), (x + l + 6, b)]))
            elif t == 2: G.append(unary_union([ovale(x + l / 2, b, l * .42).intersection(box(0, -100, 1200, b)), box(x + l / 2 - 3, b - l * .72, x + l / 2 + 3, b)]) if x > 0 else box(x, b - 10, x + l, b))
            else: G += [box(x - 5, b - 12, x + l + 5, b), box(x + l * .2, b - 46, x + l * .32, b)]
            n = max(2, int(l / 42)); p = l / n
            for i in range(n):
                for j in range(int((h - 20) / 58)):
                    if r.random() < .78: W.append(box(x + p * (i + .5) - 9, b + 24 + j * 58, x + p * (i + .5) + 9, b + 54 + j * 58))
            x += l + r.choice([0, 0, 10])
        g = unary_union(G); poser_papier(g.buffer(0), f, z - .10, ep=.02); poser_papier(g.difference(unary_union(W)), c, z)
    rue(1500, '#e79a8c', '#fbd7b4', .75, 74, 128, 150, 330); rue(1600, '#c06a78', '#ffd98f', 1.2, 90, 150, 170, 330); rue(1730, '#7b3f5e', '#ffc95f', 1.7, 100, 170, 150, 270); poser_papier(sol(1840, 8, r, 3, 1), '#46264a', 2.1)
    for x in (110, 540, 970): poser_papier(unary_union([box(x - 5, 1640, x + 5, 1900), box(x - 14, 1880, x + 14, 1900), Polygon([(x - 17, 1604), (x + 17, 1604), (x + 11, 1646), (x - 11, 1646)]), Polygon([(x - 21, 1604), (x, 1584), (x + 21, 1604)])]), '#2c1836', 2.25)
def theatre():
    r = random.Random(85); scene(); poser_papier(box(-80, -110, 1160, 2030), '#f3dfb8', 0); poser_papier(ovale(540, 1000, 408), '#fff6e0', .24)
    poser_papier(box(-80, 1560, 1160, 2060), '#a5683a', .7); [poser_papier(box(-80, y, 1160, y + 5), '#7d4a26', .73, ep=.012) for y in (1606, 1664, 1734, 1818, 1916)]
    for s in (1, -1):   # les rideaux : des pans de papier, l'un devant l'autre
        for i in range(6):
            x0, w = -100, 356 - 52 * i; e = [(x0, -110)] + [(x0 + w * (1 - .30 * math.sin(math.pi * min(1, max(0, (y - 300) / 1250))) ** 1.5) + 5 * math.sin(y / 60 + i), y) for y in range(-110, 1720 + 20 * i, 20)] + [(x0, 1720 + 20 * i)]
            g = Polygon(e).buffer(0); g = g if s > 0 else af.scale(g, -1, 1, origin=(540, 0)); poser_papier(g, ['#8e1f2b', '#a92836', '#c03441', '#a92836', '#8e1f2b', '#6e1522'][i], 1.0 + .22 * i)
        x = 150 if s > 0 else 930; poser_papier(trait_(courbe((x - s * 250, 1010), (x - s * 80, 1130), (x + s * 40, 1050)), 15), '#e8b64a', 2.45); poser_papier(ovale(x + s * 40, 1050, 25), '#f2cb6c', 2.55)
    for i, (y, c) in enumerate(((330, '#8e1f2b'), (250, '#b52e3b'))): poser_papier(unary_union([box(-90, -120, 1170, y - 80)] + [ovale(x, y - 80, 96, 92) for x in range(-20 + 48 * i, 1200, 172)]), c, 2.2 + .3 * i); poser_papier(unary_union([ovale(x, y - 80, 96, 92).difference(ovale(x, y - 92, 96, 92)).intersection(box(-90, y - 78, 1170, y + 60)) for x in range(-20 + 48 * i, 1200, 172)]), '#e8b64a', 2.24 + .3 * i)
    for x in range(60, 1100, 160): poser_papier(ovale(x, 1890, 62, 56).intersection(box(-90, 1700, 1170, 1890)), '#f2cb6c', 2.3)
    poser_papier(box(-80, 1880, 1160, 2060), '#5b2f1c', 2.5)


MONDES = {f.__name__: f for f in (fonds, mer, savane, ferme, foret, neige, desert, ciel, nuit, ville, theatre)}
if __name__ == '__main__':
    for n in (sys.argv[1:] or MONDES): MONDES[n](); rendre(f'sorties/bureau-il_{n}.png'); print('FAIT', n)
