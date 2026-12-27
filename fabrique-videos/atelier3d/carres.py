"""carres.py : l'atelier de « Devine l'image en pixels ». Six tables vues d'en haut, chacune avec son panneau à deux compteurs et la plaque où
la réponse s'écrit ; les couteaux qui coupent le pavé en petits carrés ; et ce que la lumière de la table fait au bord d'un carré.
   ATELIER=… env/bin/python -W ignore carres.py table:<nom>[:<k>] | plaque:<nom> | couteau:<nom>:<x|z>[:<k>] | carre:<matiere>
Le repère du moteur (pixels/table.ts) : x vers la droite, y vers le haut, z vers nous. Ici X = x, Y = -z, Z = y."""
import sys, json, random
from atelier import *
from atelier import _json, _prendre
import bpy, bmesh, numpy as np
from mathutils import Matrix
from decoupes import _peinte, _bruit, _maille, _fluide, _acier, _reflet_acier, _damas, fenetre, objets, bornes, torchon

L0, H0 = 1160, 2062                                       # l'image : 1080 × 1920, et 40 et 71 points de marge
ELEV, DIST, PXU, ZO, HAUT, COTE = 62.0, 12.0, 275.0, .3, .42, 3.2   # la caméra et le pavé : les mêmes que dans table.ts
SORTIES = SP / 'sorties'


def prise(l=L0, h=H0, ech=96, transparent=False, flou=None, k=1.0):
    s = neuf(round(l * k), round(h * k), ech, transparent=transparent, rendu='Standard'); s.cycles.max_bounces = 10; s.cycles.diffuse_bounces = 4; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 10
    p = R(ELEV); camera(0, -ZO - DIST * math.cos(p), HAUT + DIST * math.sin(p), (0, -ZO, HAUT), focale=36 * PXU * DIST / l, flou=(DIST, flou) if flou else None); return s


def ecran(x, y, z):
    """un point du moteur -> sa place dans la vidéo (1080 × 1920)"""
    c, s = math.cos(R(ELEV)), math.sin(R(ELEV)); Z, Y = z - ZO, y - HAUT; w = DIST - Z * c - Y * s; k = PXU * DIST / w; return 540 + x * k, 960 + (Z * s - Y * c) * k


def jour(k=1.0):
    """la fenêtre est derrière, à gauche : les ombres viennent vers nous, et tout ce qui brille montre ses carreaux"""
    ciel('#e4ecf4', .42 * k); fenetre(-5.4, 5.2, 6.8, 4.8, 4.8, (0, 0, 0), 1750 * k, '#fff3e0'); aire(5.0, -4.8, 5.6, 240 * k, 4.5, '#ffe3c0', (0, 0, 0))


JOUR = .70       # la force du jour : un papier blanc posé là se lit blanc, jamais brûlé


def pave():
    """le pavé, invisible : il ne fait que son ombre et son reflet sur la table"""
    o = boite(COTE, COTE, HAUT, .05, 4); poser(o, 0, 0, HAUT / 2, m=matiere('pave', '#b9a58c', .4)); o.visible_camera = False; return o


# ---------- le panneau : la question s'écrit en haut, et deux compteurs à rouleaux tournent en bas (les mots et les chiffres sont peints par le moteur) ----------
PL, PH, PK, PY = 940, 433, 3.6 / 940, 2.80                 # sa taille en points de panneau, un point en unités, et sa place derrière le pavé
CASES = [(64 + 88 * i, 290) for i in range(3)] + [(424 + 88 * i + (18 if i > 1 else 0), 290) for i in range(5)]; CASE = (84, 112)


def panneau(genre, bord='#1f3f6b', fond='#efe9da', metal=('#c79a4e', .22), rouleau='#16181a', cadre_='#c9a06e'):
    P = bpy.data.objects.new('panneau', None); bpy.context.scene.collection.objects.link(P); X = lambda x: (x - PL / 2) / 100; Z = lambda y: (PH / 2 - y) / 100; T = []
    def ajoute(q, m=None, y=0.0):
        if m: q.data.materials.clear(); q.data.materials.append(m)
        if q.name not in bpy.context.scene.collection.all_objects: bpy.context.scene.collection.objects.link(q)
        q.location.y += y; T.append(q); return q
    l, h = PL / 100, PH / 100; met = matiere('metal', metal[0], metal[1], 0, 1.0)
    if genre == 'ardoise':
        m = matiere('ardoise', '#23282b', .78, 0, bosse=(5.5, .10)); g = m.node_tree; N = g.nodes.new; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.1; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .62; g.links.new(co.outputs['Object'], n.inputs['Vector']); w = N('ShaderNodeMix'); w.data_type = 'RGBA'; w.inputs[6].default_value = (*lin('#1d2225'), 1); w.inputs[7].default_value = (*lin('#454c4f'), 1); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .38; mr.inputs[2].default_value = .78; g.links.new(n.outputs[0], mr.inputs[0]); g.links.new(mr.outputs[0], w.inputs[0]); g.links.new(w.outputs[2], g.nodes['Principled BSDF'].inputs['Base Color'])
        ajoute(plaque([(0, 0, l - .2, h - .2, .02)], .05, .01, 2), m, .02); b, b2 = (texture('oak_veneer_01', '2k', .5, relief=1, rot=r, projection='BOX', teinte=cadre_, rug=.5) for r in (90, 0)); e = .24
        for sx, sz, L_, V in ((0, 1, l, 0), (0, -1, l, 0), (1, 0, h, 1), (-1, 0, h, 1)):   # quatre baguettes, coupées en onglet
            bm = bmesh.new(); a, d = L_ / 2, e; Q = [(-a, 0), (a, 0), (a - d, -d), (-a + d, -d)]; F = [bm.verts.new((u, yy, v)) for yy in (-.13, .10) for u, v in Q]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([F[k] for k in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); biseauter(o, .03, 3); o.location = (sx * l / 2, 0, sz * h / 2); o.rotation_euler = (0, R(0 if sz > 0 else 180 if sz < 0 else 90 if sx > 0 else -90), 0); ajoute(o, b if V else b2)
    elif genre == 'email':
        a, b = matiere('email', fond, .15, .9, bosse=(1.4, .05)), matiere('bord', bord, .15, .9); ajoute(plaque([(0, 0, l, h, .3)], .04, .04, 6), b); ajoute(plaque([(0, 0, l - .24, h - .24, .22)], .085, .02, 5), a); ajoute(plaque([(0, 0, l - .38, h - .38, .16), (0, 0, l - .44, h - .44, .13)], .108, .003, 2), b)
    else:
        b = texture('oak_veneer_01', '2k', .30, relief=1.0, rot=0, projection='BOX', rug=.5, teinte=fond); q = _maille(plaque([(0, 0, l, h, .24)], .06, .06, 6)); q.rotation_euler = (R(90), 0, 0); ajoute(q, b); ajoute(plaque([(0, 0, l - .22, h - .22, .16), (0, 0, l - .28, h - .28, .13)], .119, .002, 1), matiere('brule', bord, .9))
    dessus = {'ardoise': .06, 'email': .105, 'bois': .12}[genre]; fo = matiere('rouleau', rouleau, .38, .15); a, d = CASE
    for G in (CASES[:3], CASES[3:]):   # un cadre de métal, une fenêtre par chiffre, et derrière, un bout de rouleau
        x0, x1 = G[0][0] - 14, G[-1][0] + a + 14; y0, y1 = G[0][1] - 12, G[0][1] + d + 12; W = [(X(gx + a / 2), Z(gy + d / 2), a / 100 - .05, d / 100 - .02, .08) for gx, gy in G]
        ajoute(plaque([(X((x0 + x1) / 2), Z((y0 + y1) / 2), (x1 - x0) / 100, (y1 - y0) / 100, .15)] + W, .06, .035, 5), met, -dessus - .08)
        V, F = [], []; l2 = (x1 - x0) / 200 - .06; n = 40
        for k in range(n + 1): t = R(-14.6 + 29.2 * k / n); V += [(sx * l2, 2.3 - 2.3 * math.cos(t), 2.3 * math.sin(t)) for sx in (-1, 1)]
        for k in range(n): F.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        me = bpy.data.meshes.new('rouleau'); me.from_pydata(V, [], F); me.update(); q = bpy.data.objects.new('rouleau', me); poser(q, X((x0 + x1) / 2), 0, Z((y0 + y1) / 2)); lisse(q, 60); ajoute(q, fo, -dessus - .078)
    bpy.context.view_layer.update()
    for o in T: M = o.matrix_world.copy(); o.parent = P; o.matrix_world = M
    P.scale = (PK * 100,) * 3; P.rotation_euler = (R(-90), 0, 0); P.location = (0, PY, .10 * PK * 100); bpy.context.view_layer.update(); return P


# ---------- de petites choses qui traînent ----------
def bonbon(x, y, r, c, z=0, e=(1, 1, .82), vernis=.9): o = boule(r, 48); poser(o, x, y, z + r * e[2], rz=random.uniform(0, 360), e=e, m=matiere('b', c, .12, vernis, sousp=.25)); return o


def entasser(x, y, r, z0, haut, rb, faire, graine=3, essais=60):
    """des choses rondes qui tombent une à une dans un creux, chacune à la place la plus basse qu'elle trouve"""
    g = random.Random(graine); T = []
    for _ in range(420):
        best = None
        for _ in range(essais):
            a, d = g.uniform(0, 6.28), (r - rb) * math.sqrt(g.random()); u, v = d * math.cos(a), d * math.sin(a); w = max([z0 + rb] + [c + math.sqrt(max(0, 4 * rb * rb - (u - i) ** 2 - (v - j) ** 2)) for i, j, c in T if (u - i) ** 2 + (v - j) ** 2 < 4 * rb * rb])
            if best is None or w + .4 * math.hypot(u, v) * rb < best[3]: best = (u, v, w, w + .4 * math.hypot(u, v) * rb)
        if best[2] > haut: break
        T.append(best[:3]); faire(x + best[0], y + best[1], best[2], g)


def coupelle(x, y, r, c='#fbfaf5', h=.34, m=None):
    """un petit plat rond, vu d'en haut"""
    q = tourner([(0, .035), (r * .50, .035), (r * .80, h * .45), (r * .97, h), (r, h + .012), (r * 1.02, h - .01), (r * .84, h * .32), (r * .56, 0), (0, 0)], 128); lisse(q, 60); return poser(q, x, y, 0, m=m or matiere('porcelaine', c, .10, .9))


def dragees(x, y, r, C, c='#fbfaf5', rb=.12, graine=3):
    coupelle(x, y, r, c); M_ = [matiere('b', k, .12, .9, sousp=.25) for k in C]; b0 = boule(rb, 40); b0.hide_render = True
    def une(u, v, w, g): o = bpy.data.objects.new('b', b0.data.copy()); bpy.context.scene.collection.objects.link(o); o.location = (u, v, w); o.data.materials.append(g.choice(M_)); lisse(o, 180)
    entasser(x, y, r * .86, .06, .06 + rb * 3.2, rb, une, graine)


def petit(module, f, x, y, a, e, *q, z=0, **k):
    """une chose d'un autre atelier (crayon, ciseaux, pot…), posée ici à sa taille"""
    import importlib
    m = importlib.import_module(module); vieux = m.P; m.P = lambda u, v: (u, v); avant = set(bpy.data.objects); getattr(m, f)(0, 0, *q, **k); m.P = vieux; E = bpy.data.objects.new('groupe', None); bpy.context.scene.collection.objects.link(E); bpy.context.view_layer.update()
    for o in set(bpy.data.objects) - avant - {E}:
        if not o.parent: M_ = o.matrix_world.copy(); o.parent = E; o.matrix_world = M_
    E.location = (x, y, z); E.rotation_euler = (0, 0, R(a)); E.scale = (e,) * 3; return E


def corde(P, r, m, ferme=False):
    """un fil qui passe par ces points"""
    cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; s = cu.splines.new('NURBS' if len(P) > 4 else 'POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = ferme; s.use_endpoint_u = not ferme; s.order_u = 3
    for p, v in zip(s.points, P): p.co = (*v, 1)
    o = bpy.data.objects.new('fil', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m); return o


def savon_(x, y, a, c, l=1.25, p=.82, h=.42, z=0, ficelle=True, marque=True):
    m = matiere('savon', c, .38, .1, sousp=.3, bosse=(2.2, .10)); q = boite(l, p, h, .11, 8); poser(q, x, y, z + h / 2, rz=a, m=m); lisse(q, 60); w = lambda u, v, t: (x + u * math.cos(R(a)) - v * math.sin(R(a)), y + u * math.sin(R(a)) + v * math.cos(R(a)), z + t)
    if marque: t = tore(.21, .014); poser(t, *w(l * .22 if ficelle else 0, 0, h - .002), rz=a, e=(1.35, .9, 1), m=m)
    if ficelle:
        f = matiere('ficelle', '#c8a878', .8, bosse=(60, .6))
        for d in (-.02, .02):
            corde([w(-l * .18 + d, v, t) for v, t in ((-p / 2 - .012, .06), (-p / 2 - .012, h * .5), (-p / 2 + .02, h - .01), (-p / 2 + .10, h + .014), (0, h + .014), (p / 2 - .10, h + .014), (p / 2 - .02, h - .01), (p / 2 + .012, h * .5), (p / 2 + .012, .06))], .015, f)
        for sg in (-1, 1): corde([w(-l * .18, 0, h + .03), w(-l * .18 + .10 * sg, .10, h + .07), w(-l * .18 + .19 * sg, .03, h + .05), w(-l * .18 + .10 * sg, -.03, h + .03), w(-l * .18, 0, h + .03), w(-l * .18 + .07 * sg, -.16, h + .02), w(-l * .18 + .12 * sg, -.25, h + .02)], .014, f)


def lavande(x, y, a, n=15, L=1.9, graine=5, lien=True):
    """un bouquet couché : les tiges d'un côté, les épis de l'autre"""
    g = random.Random(graine); V = [matiere('fleur', c, .7, sousp=.2) for c in ('#7a5fb5', '#947bcb', '#654a9c', '#a893d8')]; T = matiere('tige', '#8a9c66', .7); F = boule(1, 12); F.hide_render = True
    for i in range(n):
        b, d = R(a + g.uniform(-9, 9)), g.uniform(-.13, .13); ca, sa = math.cos(b), math.sin(b); h0 = .04 + .20 * g.random() * (1 - abs(d) / .16); ox, oy = x - math.sin(R(a)) * d, y + math.cos(R(a)) * d; l = L * g.uniform(.82, 1.05)
        corde([(ox - ca * l * .42, oy - sa * l * .42, h0 * .7 + .02), (ox, oy, h0 + .02), (ox + ca * l * .3, oy + sa * l * .3, h0 + .03), (ox + ca * l * .62, oy + sa * l * .62, h0 + .03)], .012, T)
        for k in range(9):
            u = l * (.30 + .040 * k); w = .055 * math.sin(math.pi * min(1, (k + 1.6) / 9.5)) + .014
            for j in range(6): t = j * 1.047 + k * .5; o = bpy.data.objects.new('f', F.data.copy()); bpy.context.scene.collection.objects.link(o); o.location = (ox + ca * u - sa * w * math.cos(t), oy + sa * u + ca * w * math.cos(t), h0 + .035 + w * math.sin(t)); o.scale = (.030, .018, .018); o.rotation_euler = (0, -.4 * math.sin(t), b + .5 * math.cos(t)); o.data.materials.append(g.choice(V))
    if lien: t = tore(.15, .022); poser(t, x - math.cos(R(a)) * .12, y - math.sin(R(a)) * .12, .13, 0, 90, a, (.85, 1.0, 1), m=matiere('ficelle', '#c8a878', .8, bosse=(60, .6)))


def tissu(nom, im, ech, bosse=None, rug=.85):
    """une nappe : son dessin se répète tous les `ech` ; elle fait quelques vagues"""
    m = _peinte(nom, im, bosse, rug, 0, .35); t = m.node_tree; co, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / ech,) * 3; t.links.new(co.outputs['Object'], mp.inputs[0])
    for n in t.nodes:
        if n.type == 'TEX_IMAGE': t.links.new(mp.outputs[0], n.inputs[0])
    return m


def fraise(x, y, a, r=.27, z=0):
    g = random.Random(int(x * 91 + y * 17)); m = matiere('fraise', '#cf1f33', .22, .7, sousp=.2, bosse=(9, .12)); q = tourner([(0, -r * 1.22), (r * .28, -r * 1.12), (r * .62, -r * .70), (r * .92, -r * .05), (r * .96, r * .32), (r * .74, r * .66), (r * .32, r * .74), (0, r * .70)], 64); lisse(q, 90); b = R(a); M_ = Matrix.Translation((x, y, z + r * .86)) @ Matrix.Rotation(b, 4, 'Z') @ Matrix.Rotation(R(96), 4, 'Y'); q.matrix_world = M_; q.data.materials.append(m); gr = matiere('graine', '#f0c65a', .4, .4); G = boule(1, 10); G.hide_render = True; pro = [(-1.22, 0), (-1.12, .28), (-.70, .62), (-.05, .92), (.32, .96), (.66, .74)]
    for i in range(64):
        t = -1.02 + 1.55 * (i + .5) / 64; rr = next(p0[1] + (p1[1] - p0[1]) * (t - p0[0]) / (p1[0] - p0[0]) for p0, p1 in zip(pro, pro[1:]) if p0[0] <= t <= p1[0]); w = i * 2.39996; o = bpy.data.objects.new('g', G.data.copy()); bpy.context.scene.collection.objects.link(o); o.matrix_world = M_ @ Matrix.Translation((r * rr * math.cos(w) * 1.0, r * rr * math.sin(w) * 1.0, r * t)) @ Matrix.Rotation(w, 4, 'Z') @ Matrix.Diagonal((r * .035, r * .045, r * .075, 1)); o.data.materials.append(gr)
    f = matiere('feuille', '#5b9a3a', .5, .1, sousp=.1)
    for i in range(7):
        w = i * .8976 + g.uniform(-.1, .1); L = r * g.uniform(.72, .95); V = [(0, -.02, 0), (0, .02, 0), (L * .45, -r * .17, r * .10), (L * .45, r * .17, r * .10), (L, 0, -r * .02)]; me = bpy.data.meshes.new('f'); me.from_pydata(V, [], [(0, 2, 3, 1), (2, 4, 3)]); me.update(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = M_ @ Matrix.Translation((0, 0, r * .72)) @ Matrix.Rotation(w, 4, 'Z'); q_ = o.modifiers.new('e', 'SOLIDIFY'); q_.thickness = .012; u = o.modifiers.new('s', 'SUBSURF'); u.levels = u.render_levels = 2; o.data.materials.append(f)
    cy = cylindre(.018, r * .5, .006, 16); cy.matrix_world = M_ @ Matrix.Translation((0, 0, r * .92)); cy.data.materials.append(f)


def guimauve(x, y, c, a=0, couche=False, r=.21, h=.30, z=0):
    q = cylindre(r, h, .07, 64); lisse(q, 60); poser(q, x, y, z + (r if couche else h / 2), 90 if couche else 0, 0, a, m=matiere('guimauve', c, .85, sousp=.45, bosse=(14, .10))); return q


def biscuit(x, y, r=.46, z=0, graine=1):
    """un biscuit rond aux pépites de chocolat"""
    g = random.Random(graine); m = matiere('biscuit', '#c98a45', .8, sousp=.1, bosse=(7, .55)); q = tourner([(0, 0), (r * .92, 0), (r, .05), (r * .97, .12), (r * .80, .165), (r * .4, .185), (0, .18)], 72); poser(q, x, y, z, m=m); lisse(q, 50); k = matiere('pepite', '#3a1d12', .25, .4)
    for v in q.data.vertices: e = 1 + .035 * math.sin(3 * math.atan2(v.co.y, v.co.x) + graine) + g.uniform(-.008, .008); v.co.x *= e; v.co.y *= e
    for _ in range(13): b, d = g.uniform(0, 6.28), r * .82 * math.sqrt(g.random()); o = boite(.10, .09, .08, .03, 3); poser(o, x + d * math.cos(b), y + d * math.sin(b), z + .165 - .05 * (d / r) ** 3, g.uniform(-25, 25), g.uniform(-25, 25), g.uniform(0, 90), m=k); lisse(o, 60)


def verre_lait(x, y, r=.42, h=1.15, paille=('#ffffff', '#e2476a')):
    q = tourner([(0, .05), (r * .80, .05), (r * .93, h), (r * .97, h + .012), (r, h), (r * .86, 0), (0, 0)], 128); lisse(q, 50); poser(q, x, y, 0, m=matiere('verre', '#ffffff', .01, 0, transmission=1.0)); o = cylindre(r * .905, h * .74, .01, 96, r * .815); poser(o, x, y, .06 + h * .37, m=matiere('lait', '#fdfaf2', .15, .4, sousp=.4)); lisse(o, 40); p = sucre_orge(0, 0, 0, 1.9, .055, paille, tours=2.4); p.location = (x + .10, y + .02, h * .92); p.rotation_euler = (R(-14), R(16), 0)


def carreau(x, y, z, c, a=0, rx=0, ry=0, k=.17, h=.075, vernis=1.0): q = boite(k, k, h, .018, 3); lisse(q, 60); return poser(q, x, y, z, rx, ry, a, m=c if not isinstance(c, str) else matiere('t', c, .08, vernis, sousp=.15))


def tas(x, y, r, C, n=60, graine=1, z=.05, bosse=.42):
    """des petits carreaux de verre en tas"""
    g = random.Random(graine); M_ = [matiere('t', c, .08, 1.0, sousp=.15) for c in C]
    for i in range(n): a, d = g.uniform(0, 6.28), r * math.sqrt(g.random()); w = max(z + bosse * (1 - (d / r) ** 2) * g.uniform(.55, 1), z + max(0, d - r * .62) * 1.05) + .05; carreau(x + d * math.cos(a), y + d * math.sin(a), w, g.choice(M_), g.uniform(0, 90), g.uniform(-32, 32), g.uniform(-32, 32), g.uniform(.15, .19))


def tablette(x, y, a, nx, ny, c, k=.40, z=0, sauf=()):
    """du chocolat en carrés ; sauf : les carrés déjà cassés"""
    m = matiere('chocolat', c, .26, .25, sousp=.05); ca, sa = math.cos(R(a)), math.sin(R(a))
    for i in range(nx):
        for j in range(ny):
            if (i, j) in sauf: continue
            u, v = (i - (nx - 1) / 2) * k, (j - (ny - 1) / 2) * k; X, Y = x + u * ca - v * sa, y + u * sa + v * ca; q = boite(k * .995, k * .995, .10, .012, 2); poser(q, X, Y, z + .05, rz=a, m=m); q = cylindre(k * .62, .10, .02, 4, k * .50); poser(q, X, Y, z + .145, rz=a + 45, m=m); lisse(q, 30)


def feve(x, y, a, c='#6d3d24', z=0): o = boule(1, 40); poser(o, x, y, z + .075, 0, 0, a, (.19, .105, .075), m=matiere('feve', c, .5, .1, bosse=(3.5, .5))); return o


def cannelle(x, y, a, L=1.5, r=.085, z=0):
    """un bâton de cannelle : l'écorce roulée des deux côtés"""
    m = matiere('cannelle', '#a2602f', .75, bosse=(9, .35)); ca, sa = math.cos(R(a)), math.sin(R(a))
    for sg in (-1, 1):
        V, F = [], []; n = 60
        for k in range(n + 1): t = k / n; w = t * 11; q = r * (1 - .62 * t); V += [(e * L / 2, sg * (r * .92 - q * math.cos(w)), r + q * math.sin(w)) for e in (-1, 1)]
        for k in range(n): F.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        me = bpy.data.meshes.new('c'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('c', me); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = .014; poser(o, x, y, z, rz=a, m=m); lisse(o, 60)


def badiane(x, y, a, r=.30, z=0):
    m, s = matiere('badiane', '#7a4423', .6, bosse=(8, .4)), matiere('graine', '#8c4a22', .12, .9)
    for i in range(8):
        w = R(a + i * 45); o = boule(1, 32); poser(o, x + math.cos(w) * r * .56, y + math.sin(w) * r * .56, z + .06, 0, -8, math.degrees(w), (r * .46, r * .17, .055), m=m); o = boule(1, 24); poser(o, x + math.cos(w) * r * .60, y + math.sin(w) * r * .60, z + .105, 0, -8, math.degrees(w), (r * .17, r * .085, .03), m=s)


def fouet(x, y, a, L=2.7, z=.17):
    """un fouet de cuisine couché"""
    ac = matiere('acier', '#cfd3d6', .18, 0, 1.0); b = R(a); ca, sa = math.cos(b), math.sin(b); w = lambda u, v, t: (x + u * ca - v * sa, y + u * sa + v * ca, z + t); q = tourner([(0, -L * .5), (.06, -L * .5 + .01), (.085, -L * .46), (.075, -L * .25), (.085, -.10), (.055, 0), (0, 0)], 64); lisse(q, 60); poser(q, x, y, z, 0, 90, a, m=ac)
    for i in range(7): t = i * math.pi / 7; c, s = math.cos(t), math.sin(t); corde([w(u, v * c, v * s * .8) for u, v in ((-.05, .02), (.15, .05), (.45, .16), (.85, .27), (1.12, .24), (1.28, .10), (1.31, 0), (1.28, -.10), (1.12, -.24), (.85, -.27), (.45, -.16), (.15, -.05), (-.05, -.02))], .0095, ac)


def sucre_orge(x, y, a, L, r, C, z=0, tours=1.6):
    """un bâton de sucre d'orge : ses rayures tournent autour de lui"""
    m = matiere('orge', '#ffffff', .12, .9, sousp=.2); t = m.node_tree; N, K = t.nodes.new, t.links.new; co = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); K(co.outputs['Object'], s.inputs[0]); an = N('ShaderNodeMath'); an.operation = 'ARCTAN2'; K(s.outputs[1], an.inputs[0]); K(s.outputs[0], an.inputs[1]); q = N('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = tours * 6.283; K(s.outputs[2], q.inputs[0]); K(an.outputs[0], q.inputs[2]); u = N('ShaderNodeMath'); u.operation = 'SINE'; K(q.outputs[0], u.inputs[0]); r_ = N('ShaderNodeValToRGB'); e = r_.color_ramp.elements; e[0].position, e[1].position = .60, .64; e[0].color, e[1].color = (*lin(C[0]), 1), (*lin(C[1]), 1); mp = N('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; K(u.outputs[0], mp.inputs[0]); K(mp.outputs[0], r_.inputs[0]); K(r_.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    o = cylindre(r, L, r * .5, 48); poser(o, x, y, z + r, 0, 90, a, m=m); return o


def papillote(x, y, a, c, r=.20, z=0):
    """un bonbon emballé : la boule, et deux queues de papier froissé"""
    m = matiere('papier', c, .30, .35, bosse=(9, .5)); o = boule(r, 64); poser(o, x, y, z + r * .9, rz=a, e=(1.25, .95, .9), m=m); g = random.Random(int(x * 97 + y * 31))
    for s in (-1, 1):
        V, F = [], []; n = 36
        for j in range(6):
            t = j / 5; rr = r * (.22 + 1.05 * t)
            for i in range(n): b = i * 2 * math.pi / n; k = 1 + .30 * t * math.sin(b * 9 + g.uniform(-.2, .2)); V.append((s * (r * 1.12 + t * r * 1.0), rr * k * math.cos(b), max(-r * .8, rr * k * math.sin(b) * .62)))
        for j in range(5):
            for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
        me = bpy.data.meshes.new('queue'); me.from_pydata(V, [], F); me.update(); q = bpy.data.objects.new('queue', me); poser(q, x, y, z + r * .9, rz=a, m=m); lisse(q, 60)


def table(m, z=0):
    """la table, à sa vraie taille : le dessin d'une matière y garde la sienne"""
    me = bpy.data.meshes.new('table'); me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)]); u = me.uv_layers.new(name='uv')
    for q in me.loops: v = me.vertices[q.vertex_index].co; u.data[q.index].uv = (v.x, v.y)
    me.update(); o = bpy.data.objects.new('table', me); return poser(o, 0, 0, z, m=m)


def marbre(nom, c, v1, v2, graine=17, vernis=.35, rug=.22, ech=9.0):
    """une dalle de marbre calculée : son fond, ses veines fondues, ses fils"""
    from PIL import Image
    l = h = 2300; A, B, C = _bruit(l, h, 900, graine, 6, .5) - .5, _bruit(l, h, 420, graine + 5, 6, .55) - .5, _bruit(l, h, 160, graine + 9, 5, .6) - .5; y, x = np.mgrid[0:h, 0:l] / 420; v = np.exp(-np.abs(np.sin(x * .9 + y * 1.5 + A * 14 + C * 1.6)) * 13) * np.clip(.55 + B * 3.0, 0, 1); w = np.exp(-np.abs(np.sin(x * 2.1 - y * 1.1 + B * 12)) * 30) * np.clip(.3 + A * 2.8, 0, 1); f = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    im = f(c) * (1 + A * .09)[..., None]; im = im * (1 - v[..., None] * .75) + f(v1) * v[..., None] * .75; im = im * (1 - w[..., None] * .6) + f(v2) * w[..., None] * .6; m = _peinte('marbre-' + nom, im, None, rug, vernis); t = m.node_tree; i = next(n for n in t.nodes if n.type == 'TEX_IMAGE'); co, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / ech,) * 3; t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], i.inputs[0]); return m


# ---------- les six tables ----------
from stade import regler


def _confiserie():
    table(marbre('rose', '#f1e2dc', '#c99a94', '#b98783', ech=5.5)); panneau('email', '#b23a5a', '#f6efe2', ('#d0a250', .20), '#fbf5e8')
    objets('brass_pan_01', -2.15, 4.35, l=3.0, rz=150, z=0); dragees(1.62, 4.38, .62, ['#f06a8a', '#ffd45e', '#8fd3c4', '#b99be0', '#ff9c66', '#fff4ea'], rb=.12)
    for x, y, a, L in ((.10, 4.62, 8, 2.0), (.18, 4.95, -6, 1.9)): sucre_orge(x, y, a, L, .10, ('#fff6ef', '#d8324f'))
    for x, y, c in ((1.93, 1.15, '#f06a8a'), (1.86, .52, '#fff4ea'), (-1.92, -.72, '#8fd3c4'), (-1.90, .35, '#ffd45e'), (1.92, -1.25, '#b99be0')): bonbon(x, y, .13, c)
    for x, y, a, c in ((-1.25, -2.65, 25, '#e2476a'), (-.72, -3.18, -35, '#f2b134'), (1.05, -2.45, 100, '#2f9e8f'), (1.42, -3.15, 20, '#e2476a')): papillote(x, y, a, c)
    for x, y, c in ((-.35, -2.55, '#fff4ea'), (.30, -2.95, '#f06a8a'), (.62, -3.5, '#8fd3c4'), (-1.6, -3.5, '#b99be0'), (.1, -3.62, '#ffd45e')): bonbon(x, y, .13, c)


def _savonnerie():
    m = texture('oak_veneer_01', '2k', .20, relief=1.0, rot=90, projection='UV', rug=.5); regler(m, .62, 2.0); table(m); panneau('ardoise', metal=('#c79a4e', .22), rouleau='#16181a', cadre_='#b98a55')
    savon_(-1.72, 4.40, 14, '#e8c6cf'); savon_(-1.66, 4.44, -8, '#f3ead4', z=.42, l=1.15, p=.76); lavande(1.05, 4.52, 6, 17, 2.1)
    savon_(-1.02, -2.62, 18, '#b9a3dd'); savon_(1.12, -3.05, -14, '#a9cdb4', ficelle=False); lavande(.05, -3.05, 118, 5, 1.7, 9, False)
    g = random.Random(4)
    for x, y in ((1.88, .9), (-1.90, .15), (1.90, -.95), (-1.86, -1.25), (.62, -2.35), (-.1, -2.2), (-1.5, -3.45), (.45, -3.55)): o = boule(1, 20); poser(o, x, y, .035, 0, 0, g.uniform(0, 180), (.062, .036, .032), m=matiere('fleur', g.choice(('#7a5fb5', '#947bcb')), .7, sousp=.2))


def _gouter():
    n = 1024; y, x = np.mgrid[0:n, 0:n]; a, b = (x * 4 // n) % 2, (y * 4 // n) % 2; k = np.where((x + y) // 8 % 2 == 0, a, b) * .7 + (a + b) * .15; C, D = np.array([250, 246, 238]) / 255, np.array([214, 74, 92]) / 255; im = C * (1 - k[..., None]) + D * k[..., None]; f = .5 + .25 * np.sin(x * math.pi / 8) + .25 * np.sin(y * math.pi / 8); im = im * (.94 + .08 * f[..., None])
    table(tissu('vichy', im, 1.36, f)); panneau('bois', '#7a4a24', '#e3c08f', ('#c79a4e', .22), '#fbf3e2')
    q = tourner([(0, .05), (.70, .05), (.84, .12), (1.02, .15), (1.035, .165), (1.02, .18), (.82, .15), (.68, .08), (0, .08)], 128); lisse(q, 50); poser(q, -1.62, 4.92, 0, m=matiere('assiette', '#fbfaf6', .12, .9)); biscuit(-1.50, 4.62, .44, .08, 1); biscuit(-1.98, 4.80, .42, .12, 2); biscuit(-1.55, 5.0, .42, .20, 3)
    coupelle(1.52, 4.62, .66, h=.36)
    for k, (u, v, a) in enumerate(((-.22, -.16, 40), (.22, -.18, 150), (0, .20, 270), (.02, -.02, 80))): fraise(1.52 + u, 4.62 + v, a, .24, .10 + .22 * (k == 3))
    for x, y, c, a, k in ((-.05, 4.52, '#fffaf2', 30, 1), (.36, 4.72, '#fbd3dc', 0, 0)): guimauve(x, y, c, a, bool(k))
    for x, y, a in ((-1.28, -2.55, 30), (-.78, -2.92, 160), (1.42, -3.30, 75)): fraise(x, y, a, .30)
    for x, y, c, a, k in ((.95, -2.45, '#fbd3dc', 20, 0), (1.38, -2.72, '#fffaf2', 60, 1), (.55, -2.95, '#fffaf2', 0, 0), (-.05, -2.52, '#fbd3dc', 130, 1), (1.90, .75, '#fffaf2', 0, 0), (-1.93, -.55, '#fbd3dc', 0, 0)): guimauve(x, y, c, a, bool(k))
    biscuit(-1.30, -3.45, .46, 0, 5)


def _mosaique():
    m = texture('blue_painted_planks', '2k', .24, relief=1.0, rot=90, projection='UV', rug=.6); regler(m, .8, 1.5); table(m); panneau('email', '#1f5f9b', '#f5f1e6', ('#c79a4e', .22), '#fbf5e8')
    A, B, C = ['#1f7fb8', '#3fb0c9', '#0f5a94', '#8fd6dc'], ['#e8b23a', '#d9572f', '#f3dca0', '#c23a2e'], ['#2f9e7a', '#7cc7a0', '#f4efe2']; coupelle(-1.62, 4.45, .78, '#c9653f', .42, matiere('terre', '#c9704a', .75)); tas(-1.62, 4.45, .56, A, 95, 1, .08, .34); coupelle(1.60, 4.45, .78, '#c9653f', .42, matiere('terre', '#c9704a', .75)); tas(1.60, 4.45, .56, B, 95, 2, .08, .34); coupelle(0, 4.72, .60, '', .36, matiere('terre', '#c9704a', .75)); tas(0, 4.72, .42, C, 60, 3, .07, .28)
    g = random.Random(8); Z_ = A + B + C
    for k in range(3):   # une petite fleur de mosaïque, commencée, pour la main de l'artisan
        cx, cy, S_ = ((-1.05, -2.72, 1.0), (.98, -2.55, .85), (.15, -3.45, .8))[k]; carreau(cx, cy, .04, B[(k * 2) % 4], 20)
        for i in range(8): w = i * math.pi / 4 + k; carreau(cx + math.cos(w) * .27 * S_, cy + math.sin(w) * .27 * S_, .04, (B, A, C)[k][i % 2], math.degrees(w))
        if k < 2:
            for i in range(14 - 5 * k): w = i * math.pi / 7 + k; carreau(cx + math.cos(w) * .50 * S_, cy + math.sin(w) * .50 * S_, .04, (A, C, B)[k][i % 3], math.degrees(w))
    for x, y in ((1.90, 1.05), (1.86, .45), (-1.90, .30), (-1.94, -.85), (1.92, -1.2), (-.15, -2.15), (1.62, -3.35), (-1.62, -3.42), (-.35, -3.25), (.62, -2.95), (1.72, -2.05)): carreau(x, y, .04, g.choice(Z_), g.uniform(0, 90))


def _chocolaterie():
    m = matiere('ardoise', '#26292b', .62, .1, bosse=(3.2, .25)); t = m.node_tree; N = t.nodes.new; n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .7; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .65; co = N('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], n.inputs['Vector']); w = N('ShaderNodeMix'); w.data_type = 'RGBA'; w.inputs[6].default_value = (*lin('#1f2224'), 1); w.inputs[7].default_value = (*lin('#4b5053'), 1); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .36; mr.inputs[2].default_value = .78; t.links.new(n.outputs[0], mr.inputs[0]); t.links.new(mr.outputs[0], w.inputs[0]); t.links.new(w.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color'])
    table(m); panneau('bois', '#f0d7a8', '#8a5636', ('#d2a052', .20), '#f8eedb'); N_, L_, B_ = '#3b1f15', '#7d4b2d', '#f1dfbd'
    q = tourner([(0, .06), (.72, .06), (.78, .12), (.80, .50), (.84, .54), (.86, .51), (.85, .10), (.75, 0), (0, 0)], 128); lisse(q, 45); poser(q, -1.55, 4.72, 0, m=matiere('cuivre', '#d98a5c', .20, 0, 1.0)); q = cylindre(.785, .02, 0, 128); poser(q, -1.55, 4.72, .34, m=matiere('fondu', '#4a2618', .06, .8)); fouet(1.15, 4.42, 172, 2.5)
    tablette(-1.05, -2.62, 22, 3, 2, N_, sauf=((2, 1),)); tablette(1.12, -2.95, -16, 2, 3, L_); tablette(-.15, -3.35, 8, 2, 1, B_); cannelle(.18, -2.42, 28, 1.25); cannelle(.05, -2.70, 20, 1.2)
    for x, y, a in ((1.90, .9, 30), (1.93, .15, 100), (-1.92, -.35, 60), (-1.90, -1.15, 150), (1.75, -1.95, 10), (-1.62, -3.42, 40), (.62, -3.62, 80), (-1.25, -3.6, 170), (1.52, 4.05, 20), (1.88, 4.25, 110)): feve(x, y, a)
    badiane(.52, -3.02, 10); badiane(1.88, -1.05, 30, .24)


def _bricolage():
    m = texture('ash_veneer', '2k', .22, relief=.8, rot=0, projection='UV', rug=.5); regler(m, .8, 1.35); table(m); from PIL import Image, ImageDraw, ImageFont
    k = 420; l, h = int(4.5 * k), int(4.3 * k); i = Image.new('RGB', (l, h), '#2f8f74'); d = ImageDraw.Draw(i); u = int(.42 * k); o_ = (l % u) // 2 or u // 2; F = ImageFont.truetype(str(pathlib.Path(__file__).resolve().parents[1] / 'kit/moteur/public/polices/Instrument-700.ttf'), 40)
    for q in range(0, l // u + 1): x = o_ + q * u; d.line([(x, o_), (x, h - o_)], fill='#bfe3d2', width=5 if q % 5 == 0 else 3)
    for q in range(0, h // u + 1): y = o_ + q * u; y < h - o_ // 2 and d.line([(o_, y), (l - o_, y)], fill='#bfe3d2', width=5 if q % 5 == 0 else 3)
    a = np.asarray(i, 'f4') / 255; a = a * (.97 + .06 * _bruit(l, h, 5, 3, 3)[..., None]); p = boite(4.5, 4.3, .05, .02, 3); poser(p, 0, .02, .02, m=matiere('tapis', '#2a8068', .6)); q = plan(4.48, 4.28, 0, .02, .0465); q.data.materials.clear(); q.data.materials.append(_peinte('tapis', a, None, .55, 0))
    panneau('ardoise', metal=('#c9ccd0', .22), rouleau='#fbf5e8', cadre_='#e9b53c')
    for x, y, c in ((-1.95, 4.32, '#e2483d'), (-1.22, 4.62, '#f2b632'), (-.62, 4.24, '#2f7fc4')): petit('carnets', 'pot', x, y, 0, .43, c, z=0)
    petit('feuilles', 'ciseaux', 1.32, 4.42, 14, .46, 0, '#e2683d')
    for x, y, a, c in ((-.95, -2.42, 14, '#e2483d'), (-.85, -2.70, 9, '#f2b632'), (-.98, -2.98, 16, '#2f9e6b'), (-.82, -3.30, 6, '#2f7fc4')): petit('feuilles', 'crayon', x, y, 0, .36, a, c)
    q = tourner([(.30, 0), (.42, 0), (.43, .02), (.43, .24), (.42, .26), (.30, .26), (.29, .24), (.29, .02), (.30, 0)], 96); lisse(q, 40); poser(q, 1.22, -2.52, 0, m=matiere('ruban', '#ef8f6a', .5, .2)); petit('feuilles', 'gomme', 1.05, -3.35, -24, .42, 0)


TABLES = {'confiserie': _confiserie, 'savonnerie': _savonnerie, 'gouter': _gouter, 'mosaique': _mosaique, 'chocolaterie': _chocolaterie, 'bricolage': _bricolage}


# ---------- la lumière au bord d'un carré : mesurée ici, elle sert ensuite à toutes les couleurs et à toutes les tailles ----------
#            le rayon de ses bords, la rugosité, la lumière qui entre dedans, le vernis
MATIERES = {'gelee': (.085, .16, .55, .5), 'savon': (.060, .34, .35, .0), 'mat': (.120, .72, .20, .0)}


def carre(nom):
    """quatre carrés serrés, photographiés par la caméra de la vidéo : en blanc (ce que la lumière fait à la couleur) puis en noir (ce qui brille).
    On lit ce qui se passe de chaque côté d'une rainure, au bord du pavé, et sur sa tranche ; en unités, depuis le bord."""
    ray, rug, entre, vernis = MATIERES[nom]; K = 1.5; T = {}; N = 64; LARG = .20
    for quoi in ('blanc', 'noir'):
        s = prise(ech=80, k=K); s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; jour(JOUR); table(matiere('t', '#b9a893', .5)); m = matiere('c', '#cfcfcf' if quoi == 'blanc' else '#000000', rug, vernis if quoi == 'noir' else 0, 0, entre if quoi == 'blanc' else 0, 0 if quoi == 'blanc' else .55); c = COTE / 2 - .006
        for i in (-1, 1):
            for j in (-1, 1): o = boite(c, c, HAUT, ray, 10); poser(o, i * COTE / 4, j * COTE / 4, HAUT / 2, m=m); lisse(o, 60)
        f = SP / f'pix-carre-{nom}-{quoi}.exr'; s.render.filepath = str(f); bpy.ops.render.render(write_still=True); i = bpy.data.images.load(str(f), check_existing=False); i.colorspace_settings.name = 'Non-Color'; a = np.empty(i.size[0] * i.size[1] * 4, 'f4'); i.pixels.foreach_get(a); T[quoi] = a.reshape(i.size[1], i.size[0], 4)[::-1, :, :3]
    def lire(im, x, y, z, r=3):
        X, Y = ecran(x, y, z); X, Y = (X + 40) * K, (Y + 71) * K; i, j = int(X), int(Y); return im[max(0, j - r):j + r + 1, max(0, i - r):i + r + 1].reshape(-1, 3).mean(0)
    def ligne(im, f):   # la moyenne sur une bande, le long du bord
        return np.array([np.mean([lire(im, *f((k + .5) / N * LARG, u), 0) for u in np.linspace(.35, 1.2, 40)], 0) for k in range(N)])
    D = {}; h, c = HAUT, COTE / 2
    for quoi, im in T.items():
        plat = np.mean([lire(im, x, h, z, 4) for x in (-1, -.8, -.6, .6, .8, 1) for z in (-1, -.8, -.6, .6, .8, 1)], 0)
        P = {'gauche': lambda d, u: (d, h, -u), 'droite': lambda d, u: (-d, h, -u), 'derriere': lambda d, u: (u, h, d), 'devant': lambda d, u: (u, h, -d), 'bord_gauche': lambda d, u: (-c + d, h, u - .8), 'bord_droite': lambda d, u: (c - d, h, u - .8), 'bord_derriere': lambda d, u: (u - .8, h, -c + d), 'bord_devant': lambda d, u: (u - .8, h, c - d)}
        D[quoi] = {'plat': plat, **{k: ligne(im, f) for k, f in P.items()}, 'tranche': np.array([np.mean([lire(im, u, h * (1 - (k + .5) / N), c, 0) for u in np.linspace(.35, 1.2, 40)], 0) for k in range(N)])}
    json.dump({'large': LARG, 'n': N, **{q: {k: [round(float(v), 4) for v in np.ravel(w)] for k, w in E.items()} for q, E in D.items()}}, open(SORTIES / f'pix-carre_{nom}.json', 'w')); np.save(SP / f'pix-carre_{nom}.npy', np.concatenate([T['blanc'], T['noir']], 1).astype('f4')); print('PIECE', nom, 'plat', D['blanc']['plat'].round(3), D['noir']['plat'].round(3))


# ---------- les couteaux : longs et fins, comme ceux qui coupent les gâteaux et les pavés de bonbon ----------
#            de côté, la lame penche un peu : on voit son plat, qui prend le jour
LONG, TALON, PENCHE = 3.75, 1.95, {'x': 40.0, 'z': 22.0}


def _lame(nom):
    if nom == 'confiseur': bas = [(0, 0), (1.2, 0), (2.4, 0), (3.3, 0), (3.55, .03), (3.69, .12), (3.75, .28)]; haut = [(3.735, .42), (3.64, .54), (3.44, .60), (2.4, .62), (1.2, .63), (0, .63)]
    else: bas = [(0, 0), (1.2, 0), (2.4, .01), (2.95, .05), (3.35, .14), (3.75, .33)]; haut = [(3.75, .355), (3.1, .50), (2.4, .575), (1.2, .61), (0, .62)]
    return bas, haut


def couteau(nom, sens, k=1.3):
    """un couteau, au moment où son fil touche la table : x = il coupe une colonne (le manche vers nous), z = il coupe une ligne (le manche à gauche)"""
    l, h = (L0, H0 + 900) if sens == 'x' else (L0 + 1500, H0); s = prise(l, h, ech=150, transparent=True, k=k); jour(JOUR); from pistes import reflets; reflets('brown_photostudio_02', .55, 60); t = table(matiere('t', '#cbb9a6', .5)); t.visible_camera = t.visible_glossy = False
    bas, haut = _lame(nom); T = _fluide(bas) + _fluide(haut); ep = .040; bm = bmesh.new(); F = [bm.verts.new((u, sg * ep / 2 * min(1, max(.02, v / .40)), v)) for sg in (-1, 1) for u, v in T]; n = len(T); bm.faces.new(F[:n][::-1]); bm.faces.new(F[n:])
    for i in range(n): bm.faces.new((F[i], F[(i + 1) % n], F[n + (i + 1) % n], F[n + i]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('lame'); bm.to_mesh(me); bm.free(); uv = me.uv_layers.new(name='uv')
    for q in me.loops: v = me.vertices[q.vertex_index].co; uv.data[q.index].uv = (v.x / LONG, v.z / .64)
    L = bpy.data.objects.new('lame', me); bpy.context.scene.collection.objects.link(L); P = [L]; poli = matiere('mitre', '#c4c9cc', .16, 0, 1.0)
    def manche(V, demi, m, carre_=.55):
        bm = bmesh.new(); A = []
        for u, v, h_ in V: A.append([bm.verts.new((u, demi * math.copysign(abs(math.cos(a)) ** carre_, math.cos(a)), v + h_ * math.copysign(abs(math.sin(a)) ** .75, math.sin(a)))) for a in [i * 2 * math.pi / 28 for i in range(28)]])
        for a, b in zip(A, A[1:]):
            for i in range(28): bm.faces.new((a[i], a[(i + 1) % 28], b[(i + 1) % 28], b[i]))
        bm.faces.new(A[0][::-1]); bm.faces.new(A[-1]); me = bpy.data.meshes.new('manche'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); q = bpy.data.objects.new('manche', me); bpy.context.scene.collection.objects.link(q); w = q.modifiers.new('u', 'SUBSURF'); w.levels = w.render_levels = 2; lisse(q, 180); q.data.materials.append(m); P.append(q)
    if nom == 'confiseur':
        X = _reflet_acier(); L.data.materials.append(_acier('acier-long', X * (.97 + .06 * (_bruit(2048, 640, 9, 33, 2) - .5)))); q = boite(.22, .19, .44, .05, 5); q.location = (-.09, 0, .40); q.data.materials.append(poli); P.append(q)
        manche([(-.08, .395, .20), (-.28, .39, .20), (-.80, .38, .215), (-1.5, .365, .20), (-2.05, .345, .215), (-2.45, .30, .25), (-2.62, .285, .20)], .125, matiere('manche', '#17181a', .34, .3, bosse=(40, .04)))
        for u in (-.62, -1.25, -1.88): q = cylindre(.058, .272, .010, 48); q.rotation_euler = (R(90), 0, 0); q.location = (u, 0, .375); q.data.materials.append(poli); P.append(q)
    else:
        d, dos = _damas(); L.data.materials.append(_acier('damas-long', (_reflet_acier() * .62 + .30) * (d / .62) ** 1.25)); q = cylindre(.185, .36, .03, 8); q.rotation_euler = (0, R(90), 0); q.location = (-.20, 0, .38); q.data.materials.append(matiere('corne', '#1d1613', .22, .5)); P.append(q)
        q = cylindre(.178, 2.45, .03, 8); q.rotation_euler = (0, R(90), 0); q.location = (-1.60, 0, .38); q.data.materials.append(texture('oak_veneer_01', '1k', .9, relief=.8, projection='BOX', teinte='#e2c39a', rug=.5, rot=90)); P.append(q)
    a = R(PENCHE[sens]); c, d = math.cos(a), math.sin(a); M = Matrix(((0, -c, d, 0), (1, 0, 0, -TALON), (0, d, c, 0), (0, 0, 0, 1))) if sens == 'x' else Matrix(((1, 0, 0, -TALON), (0, c, d, 0), (0, -d, c, 0), (0, 0, 0, 1)))
    bpy.context.view_layer.update()
    for o in P: o.matrix_world = M @ o.matrix_world
    bpy.context.view_layer.update(); f = SORTIES / f'pix-couteau_{nom}_{sens}.png'; rendre(f)
    from PIL import Image
    im = Image.open(f); b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im.crop(b).save(f); json.dump({'boite': [round(b[0] / k - (l - 1080) / 2, 3), round(b[1] / k - (h - 1920) / 2, 3), round((b[2] - b[0]) / k, 3), round((b[3] - b[1]) / k, 3)], 'k': k}, open(f.with_suffix('.json'), 'w')); print('PIECE', nom, sens, b, flush=True)


# ---------- la plaque de la réponse : elle tombe sur la question, à la fin ----------
PLAQUES = {'confiserie': ('#b23a5a', '#f6efe2'), 'savonnerie': ('#5d4a8a', '#f3ecdc'), 'gouter': ('#c5344a', '#fbf3e2'), 'mosaique': ('#1f5f9b', '#f5f1e6'), 'chocolaterie': ('#d3a24a', '#4a2616'), 'bricolage': ('#ecb23a', '#2c3338')}
PLAQUE = (470, 137, 872, 206)      # son milieu et sa taille, en points de panneau


def plaque_(nom, k=1.0):
    """une plaque d'émail, un filet, quatre rivets ; vide : la réponse est écrite par le moteur"""
    fond, filet = PLAQUES[nom]; prise(ech=140, transparent=True, k=k); jour(JOUR); x, y, l, h = (v * PK for v in PLAQUE); X, Y, z = x - PL * PK / 2, PY + PH * PK / 2 - y, .088; T = []
    for F, ep, b, dz, m in (([(0, 0, l, h, .13)], .014, .020, .034, matiere('email', fond, .14, .9)), ([(0, 0, l - .13, h - .13, .08), (0, 0, l - .165, h - .165, .065)], .0012, .001, .0690, matiere('filet', filet, .2, .8))): o = plaque(F, ep, b, 5); poser(o, X, Y, z + dz, 0, 0, 0, m=m); T.append(o)
    laiton = matiere('laiton', '#d0a250', .2, 0, 1.0)
    for sx in (-1, 1):
        for sy in (-1, 1): o = boule(.035, 32); poser(o, X + sx * (l / 2 - .13), Y + sy * (h / 2 - .13), z + .069, e=(1, 1, .5), m=laiton)
    q = plan(l + 1.2, h + .6, X, Y, z - .001, m=matiere('ombre', '#ffffff', .9)); q.is_shadow_catcher = True; q.visible_glossy = False; f = SORTIES / f'pix-plaque_{nom}.png'; rendre(f)
    from PIL import Image
    im = Image.open(f); a = np.asarray(im).astype('f4'); al = a[..., 3]; noir = (a[..., :3].max(-1) < 6) & (al < 250); al = np.where(noir, np.clip(al - 26, 0, 255) * 1.1, al)   # l'ombre seule : son voile lointain est ôté
    im = Image.fromarray(np.dstack([a[..., :3], al]).clip(0, 255).astype('u1'), 'RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im.crop(b).save(f); json.dump({'boite': [round(b[0] / k - 40, 3), round(b[1] / k - 71, 3), round((b[2] - b[0]) / k, 3), round((b[3] - b[1]) / k, 3)], 'k': k}, open(f.with_suffix('.json'), 'w')); print('PIECE', nom, b, flush=True)


def table_(nom, k=1.0, flou=1.1):
    prise(ech=120, k=k, flou=flou); jour(JOUR); TABLES[nom](); pave(); rendre(SORTIES / f'pix-table_{nom}.png')


if __name__ == '__main__':
    for a in sys.argv[1:]:
        q = a.split(':')
        if q[0] == 'carre': carre(q[1])
        if q[0] == 'couteau': couteau(q[1], q[2], float(q[3]) if len(q) > 3 else 1.3)
        if q[0] == 'plaque': plaque_(q[1], float(q[2]) if len(q) > 2 else 1.0)
        if q[0] == 'table': table_(q[1], float(q[2]) if len(q) > 2 else 1.0)
