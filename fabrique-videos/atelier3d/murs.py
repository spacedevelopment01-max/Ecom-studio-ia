#!/usr/bin/env python3
"""Les murs du style « illusion » : de vrais murs de face (plâtre, laque ondulée, terre, moulures, pierre, ardoise), une étagère et
quelques objets tout en bas. La place du sujet (le milieu) reste vide et calme.

  cd <atelier> ; ATELIER=$PWD QUALITE=0.55 env/bin/python -W ignore …/atelier3d/murs.py <mur> [<mur> …]
Repère : x à droite, z en haut, la caméra devant (y négatif) ; 1 unité = 100 points de l'écran au ras du mur."""
import sys, math, random
import interieurs as I
from interieurs import *
from atelier import *
from pistes import reflets
L0, H0 = 1160, 2062
X = lambda x: (x - 540) / 100
Z = lambda y: (960 - y) / 100
ETAGERE = 1712


def prise_mur(ech=92):
    s = neuf(L0, H0, ech, transparent=False, rendu='Standard', expo=.02); s.cycles.max_bounces = 8; s.cycles.diffuse_bounces = 3; s.cycles.transparent_max_bounces = 12
    ciel('#ffffff', .32); camera(0, -60, 0, (0, 0, 0), focale=36 * 60 / (L0 / 100)); random.seed(5)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = 3.0; q.angle = R(9); q.color = lin('#fff8ee'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = Vector((0.40, 0.73, -0.56)).to_track_quat('-Z', 'Y').to_euler(); return s
def mur_(m, y=0.0): return plan(12.4, 21.4, 0, y, 0, 90, m=m)
def planche_(m, ep=.34, prof=2.5, l=12.6, y=ETAGERE): poser(boite(l, prof, ep, .035, 3), 0, -prof / 2, Z(y) - ep / 2, m=m)
def equerres(m, xs=(130, 950), prof=1.9, h=1.3, y=ETAGERE):
    for x in xs: poser(boite(.16, prof, .10, .02, 2), X(x), -prof / 2, Z(y) - .40, m=m); poser(boite(.16, .10, h, .02, 2), X(x), -.05, Z(y) - .35 - h / 2, m=m)
def moulure(x0, z0, x1, z1, r, h, m):
    """une baguette demi-ronde qui fait le tour d'un rectangle, coupée d'onglet aux angles"""
    c = bpy.data.curves.new('moulure', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; s = c.splines.new('POLY'); s.points.add(3); s.use_cyclic_u = True
    for p, (x, z) in zip(s.points, ((x0, z0), (x1, z0), (x1, z1), (x0, z1))): p.co = (x, 0, z, 1)
    o = bpy.data.objects.new('moulure', c); bpy.context.collection.objects.link(o); o.scale = (1, h / r, 1); c.materials.append(m); c.use_fill_caps = False; [setattr(k, 'use_smooth', True) for k in c.splines]; return o
def bol(x, C, c, r=.7, y=-1.15, n=70):
    """un bol de perles"""
    z = Z(ETAGERE); poser(tourner([(0, 0), (r * .52, 0), (r * .60, .05), (r * .86, r * .34), (r, r * .78), (r * .95, r * .80), (r * .80, r * .38), (0, r * .30)], 72), x, y, z, m=M(c, .35, .4)); M_ = [M(k, .28, .5) for k in C]; e = .115
    for k, (q0, m_) in enumerate(((r * .82, n), (r * .56, n // 2), (r * .30, n // 6))):
        for i in range(m_): a = i * 2.39996 + k; q = q0 * math.sqrt((i + .5) / m_); poser(boule(e, 20), x + q * math.cos(a), y + q * math.sin(a), z + r * .70 + k * e * 1.45, m=M_[(i * 5 + k) % len(M_)])
def bobine(x, c, bois_, r=.50, h=.95, y=-1.15, metal=1.0):
    """une bobine de fil de métal"""
    z = Z(ETAGERE); [poser(cylindre(r * 1.22, .12, .03, 64), x, y, z + u, m=bois_) for u in (.06, h + .18)]; f = M(c, .24, metal=metal); k = 13
    for i in range(k): poser(tore(r * .86, .040), x, y, z + .16 + (h - .06) * i / (k - 1), m=f)
    poser(cylindre(r * .84, h, .02, 48), x, y, z + .12 + h / 2, m=M(c, .5, metal=metal))
def vase(nom, x, e, y=-1.15, rz=0, garder=None): return modele(nom, '1k', X(x), y, Z(ETAGERE), 0, 0, rz, e, garder)


def platre():
    en_place(clair=('laque', '#f6f1e7'), fonce=('laque', '#f6f1e7'))
    prise_mur(); mur_(texture('white_stucco', '2k', 2.0, .95, '#fffaf0', .55)); planche_(texture('oak_veneer_01', '2k', 1.0, .5, '#e6bd88', .5)); plante(X(196), -1.2, Z(ETAGERE), .92, '#d98a62', '#5f9a5c'); livres(X(690), -1.1, Z(ETAGERE), 1.9, ['#2f5d73', '#d9a441', '#b8523c', '#e9dfcb', '#6f8a63'], 1.75, 1.3); vase('ceramic_vase_03', 930, 5.2)
def velours():
    en_place(clair=('laiton',), fonce=('laiton',))
    s = prise_mur(); n, k = 420, 60; V = []
    for j in range(k + 1):
        for i in range(n + 1): x = -6.4 + 12.8 * i / n; z = -11 + 22 * j / k; V.append((x, .16 * math.sin(x * 2.1 + .5 * math.sin(x * .7)) * (1 + .15 * math.sin(z * .25 + x)) + .05 * math.sin(x * 5.3 + 1), z))
    me = bpy.data.meshes.new('v'); me.from_pydata(V, [], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]); o = bpy.data.objects.new('v', me); s.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
    m = laque('#24335f', .34, .35); o.data.materials.append(m)   # 3.35 : des ondes laquées bleu nuit, plus de velours
    planche_(texture('dark_wood', '2k', 1.0, .4, '#7a4a30', .5)); reflets(force=.9); vase('brass_candleholders', 150, 4.6, garder=lambda n: n.endswith('_02')); vase('brass_candleholders', 470, 4.6, garder=lambda n: n.endswith('_01')); vase('mantel_clock_01', 850, 7.6, garder=lambda n: n.startswith('mantel'))
def terre():
    en_place(clair=('pierre', '#f3e7d8', '#c28f66', 0.6, 0.5), fonce=('pierre', '#f3e7d8', '#c28f66', 0.6, 0.5))
    prise_mur(); mur_(texture('white_stucco', '2k', 1.6, .95, '#de8f68', .7)); planche_(texture('oak_veneer_03', '2k', 1.0, .5, '#c99a68', .5)); vase('ceramic_vase_01', 180, 5.4); vase('ceramic_vase_04', 330, 4.4); vase('ceramic_vase_02', 890, 4.6)
def sauge():
    prise_mur(); m = M('#a9bda2', .62, .15); mur_(m)
    for x0, y0, x1, y1 in ((70, 610, 1010, 1600), (70, 40, 1010, 560), (-420, 610, 20, 1600), (1060, 610, 1500, 1600), (-420, 40, 20, 560), (1060, 40, 1500, 560)):
        for e, r, h in ((0, .085, .10), (.14, .045, .05), (-.14, .045, .05)): moulure(X(x0) - e, Z(y0) + e, X(x1) + e, Z(y1) - e, r, h, m)
    planche_(M('#f3eee2', .5, .2)); livres(X(110), -1.1, Z(ETAGERE), 2.0, ['#e9dfcb', '#c9704e', '#2f5d73', '#e4b84f'], 1.8, 1.3); vase('potted_plant_04', 905, 5.6)
def chene():
    en_place(clair=('pierre', '#d9c7a6', '#a98c5c', 0.5, 0.3), fonce=('pierre', '#d9c7a6', '#a98c5c', 0.5, 0.3))
    prise_mur(); x = -6.3; i = 0; chenes = [texture('oak_veneer_01', '2k', .16, .55, c, .5, 0, 'BOX') for c in ('#f6dcb4', '#eccb9c', '#fbe6c4')]
    while x < 6.3: l = [1.42, 1.20, 1.56, 1.30][i % 4]; poser(boite(l - .035, .16, 21.4, .03, 3), x + l / 2, .02 * (i % 2), 0, m=chenes[i % 3]); x += l; i += 1
    mur_(M('#3a2416', .9), .14); planche_(M('#26262b', .45, .2), .16); equerres(M('#26262b', .45, .2)); vase('ceramic_vase_02', 200, 5.0); livres(X(690), -1.1, Z(ETAGERE), 1.7, ['#26262b', '#e9dfcb', '#8a3b2a', '#4f7d5a'], 1.7, 1.3); vase('potted_plant_01', 925, 2.5)
def ardoise():
    en_place(clair=('laiton',), fonce=('laiton',))
    prise_mur(); mur_(texture('white_stucco', '2k', 1.4, .95, '#73879a', .8)); b = texture('oak_veneer_01', '2k', 1.0, .5, '#dcb07a', .5); planche_(b); reflets(force=.8)
    bobine(X(150), '#d9a441', b); bobine(X(290), '#c8743f', b, .42, .74); bol(X(745), ['#e8694f', '#f7f0e2', '#f2b84b'], '#f3eee2', .78); bol(X(935), ['#2f9a8a', '#f7f0e2', '#8fd0c4'], '#c9704e', .64)


MURS = {f.__name__: f for f in (platre, velours, terre, sauge, chene, ardoise)}
if __name__ == '__main__':
    for n in (sys.argv[1:] or MURS): MURS[n](); rendre(f'sorties/bureau-il_{n}.png'); print('FAIT', n)
