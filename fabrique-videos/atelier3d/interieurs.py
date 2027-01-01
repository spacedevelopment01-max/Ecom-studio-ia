"""les vraies pièces du style « objets qui parlent » : le fond (le mur et ses meubles, flous comme derrière un objet photographié de près) et le plan de
travail où l'objet se pose (net) : python interieurs.py <nom>[:fond|:table] …  →  sorties/piece-<nom>.png (le fond) et sorties/table-<nom>.png (transparent)
Repère : 1 unité = 100 points de l'écran à la place de l'objet (y = 0) ; le dessus du plan de travail est à z = 0, à 1330 points du haut de l'écran."""
import sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
O = SP / 'sorties'; D, HC, L0, H0 = 24.0, 5.6, 1160, 2062; COUCHE = 'fond'; T = {}
CELL = 9.0   # la profondeur du mur derrière l'objet


def prise(nom, ambi='#ffffff', force=0.5, ech=90, expo=0.0, contraste='AgX - Medium High Contrast', net=15.0):
    """la caméra est toujours la même : à hauteur des yeux de l'objet, un peu au-dessus de la table ; `net` = où elle fait le point (devant l'objet : le fond est flou)"""
    f = COUCHE == 'fond'; s = neuf(L0 // 2 if f else L0, H0 // 2 if f else H0, ech, transparent=not f, rendu='AgX', contraste=contraste, expo=expo + (0 if f else 0.35)); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 4; s.cycles.glossy_bounces = 3; s.cycles.transparent_max_bounces = 8
    ciel(ambi, force); camera(0, -D, HC, (0, 0, HC), focale=36 * D / (L0 / 100), dy=-(960 - (1330 - 100 * HC)) / L0, flou=(net if f else D, 0.1 if f else 0.45)); random.seed(7); return s


def M(c, rug=0.6, vernis=0.0, **k): return matiere('m', c, rug, vernis, **k)
def soleil(rx, rz, w=3.0, c='#fff0d6', large=3.0):
    q = bpy.data.lights.new('s', 'SUN'); q.energy = w; q.angle = R(large); q.color = lin(c); o = bpy.data.objects.new('s', q); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(rx), 0, R(rz)); return o
def mur(m, y=CELL, z0=-14, z1=30, l=60): return plan(l, z1 - z0, 0, y, (z0 + z1) / 2, 90, m=m)
def carreaux(c, joint='#efe9dd', cote=1.5, h=None, y=CELL, x0=-9, x1=9, z0=-2, z1=22, jeu=0.10, decale=False, varie=0.06, vernis=0.6, rug=0.25):
    """un mur de vrais carreaux émaillés, chacun un peu différent"""
    h = h or cote; mur(M(joint, 0.9), y + 0.12); C = [c] if isinstance(c, str) else c; Mx = []
    for q in C:
        for k in range(4): v = [min(1, max(0, a * (1 + varie * (k - 1.5)))) for a in lin(q)]; Mx.append(matiere('ca', tuple(v), rug, vernis))
    b = boite(cote - jeu, 0.16, h - jeu, 0.05, 3); me = b.data; me.materials.append(Mx[0]); b.hide_render = True; n = 0; z = z0
    while z < z1:
        x = x0 + (cote / 2 if decale and n % 2 else 0)
        while x < x1:
            o = bpy.data.objects.new('ca', me); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (R(random.uniform(-.5, .5)), 0, R(random.uniform(-.5, .5)))
            q = o.modifiers.new('b', 'BEVEL'); q.width = 0.05; q.segments = 2
            o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = random.choice(Mx); x += cote
        z += h; n += 1
def fenetre(x, z, l, h, cadre='#fbf7ee', dehors='#dff0ff', force=6.0, y=CELL, croix=True, colline='#a9cf8e', rideau=None):
    """une fenêtre : le jour dehors, une colline, le cadre peint"""
    e = 0.34; m = M(cadre, 0.45, 0.3); plan(l, h, x, y - 0.12, z, 90, m=matiere('j', dehors, 1, emission=force))
    if colline:
        for k, (h1, a, d, f) in enumerate(((0.44, 0.10, 0.4, 0.42), (0.30, 0.08, 2.6, 0.26))):
            V = [(x - l / 2 + l * i / 24, y - 0.14 - 0.02 * k, z - h / 2) for i in range(25)] + [(x - l / 2 + l * i / 24, y - 0.14 - 0.02 * k, z - h / 2 + h * (h1 + a * math.sin(d + 5 * i / 24))) for i in range(25)]
            me = bpy.data.meshes.new('co'); me.from_pydata(V, [], [(i, i + 1, i + 26, i + 25) for i in range(24)]); me.update(); o = bpy.data.objects.new('co', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(matiere('co', colline, 1, emission=force * f))
    for q in ((x, z + h / 2, l + 2 * e, e), (x, z - h / 2, l + 2 * e, e), (x - l / 2, z, e, h), (x + l / 2, z, e, h), *(((x, z, e * 0.6, h), (x, z + h * 0.12, l, e * 0.6)) if croix else ())): b = boite(q[2], 0.5, q[3], 0.06); poser(b, q[0], y - 0.30, q[1], m=m)
    b = boite(l + 1.4, 1.1, 0.26, 0.08); poser(b, x, y - 0.5, z - h / 2 - 0.25, m=m)
    if rideau:
        for sg in (-1, 1): drape(x + sg * (l / 2 + 0.35), z + h / 2 + 0.7, 2.1, h + 2.4, rideau, y - 0.7)
        b = cylindre(0.11, l + 4.4, 0.02, 32); poser(b, x, y - 0.75, z + h / 2 + 0.85, 0, 90, 0, m=M('#c99a4e', 0.3, 0.3, metal=0.9))
def drape(x, z, l, h, c, y=CELL - 0.6, plis=5, prof=0.24, m=None):
    """un tissu qui tombe, avec ses plis"""
    n, k = plis * 14, 24; V, F = [], []
    for j in range(k + 1):
        for i in range(n + 1): u = i / n; v = j / k; V.append((x + (u - .5) * l * (1 + 0.06 * v), y + prof * math.sin(u * plis * 2 * math.pi + 0.6 * math.sin(v * 3)) * (0.55 + 0.45 * v), z - v * h))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new('d'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(m or M(c, 0.85, 0, sousp=0.1)); return o
def etagere(x, z, l, c='#f2eee4', y=CELL, prof=1.9, consoles=True, tex=None):
    m = tex or M(c, 0.5, 0.1); b = boite(l, prof, 0.26, 0.07); poser(b, x, y - prof / 2, z, m=m)
    if consoles:
        for sg in (-1, 1): q = boite(0.14, prof * 0.7, 0.8, 0.04); poser(q, x + sg * l * 0.38, y - prof * 0.38, z - 0.5, m=M('#c99a4e', 0.3, 0.3, metal=0.9))
    return z + 0.13
def pot(x, y, z, r, h, c, couvercle=None, vernis=0.6, rug=0.25, ventre=1.0):
    b = tourner([(0, 0), (r * 0.86, 0), (r * ventre, h * 0.18), (r * ventre, h * 0.72), (r * 0.82, h * 0.96), (r * 0.80, h), (0, h)], 48); poser(b, x, y, z, m=M(c, rug, vernis))
    if couvercle: q = cylindre(r * 0.88, h * 0.16, 0.05, 48); poser(q, x, y, z + h * 1.06, m=M(couvercle, 0.5, 0.2)); q = boule(r * 0.2, 24); poser(q, x, y, z + h * 1.2, m=M(couvercle, 0.5, 0.2))
def livres(x, y, z, L, couleurs, h=2.0, prof=1.4):
    """une rangée de livres debout, chacun sa hauteur et sa couleur"""
    while L > 0: e = random.uniform(0.24, 0.5); k = random.uniform(0.78, 1.0); b = boite(e, prof, h * k, 0.04, 2); poser(b, x + e / 2, y, z + h * k / 2, 0, random.uniform(-1.5, 1.5) if random.random() > .12 else 9, 0, m=M(random.choice(couleurs), 0.55, 0.15)); x += e + 0.02; L -= e
def plante(x, y, z, k=1.0, pot_c='#c56a45', feuille='#3f8a4c', n=9):
    """une plante en pot, ses grandes feuilles qui retombent"""
    pot(x, y, z, 0.62 * k, 1.0 * k, pot_c, vernis=0.1, rug=0.7); m = [M(feuille, 0.42, 0.25, sousp=0.12), M('#58a65b', 0.42, 0.25, sousp=0.12), M('#2f6e44', 0.42, 0.25)]
    for i in range(n):
        a = i * 2.4 + random.uniform(-.3, .3); t = random.uniform(1.4, 2.7) * k; pen = random.uniform(16, 58); V, F = [], []
        for j in range(13): u = j / 12; w = 0.34 * k * math.sin(math.pi * min(1, u * 0.96 + 0.03)) ** 0.8; q = R(90 - pen * (0.35 + 0.9 * u)); r = t * u; V += [(r * math.cos(q) * 1.0, -w, r * math.sin(q)), (r * math.cos(q) + 0.05 * k, 0, r * math.sin(q) - 0.07 * k), (r * math.cos(q), w, r * math.sin(q))]
        for j in range(12): b = j * 3; F += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
        me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.03; q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = 1; poser(o, x, y, z + 0.95 * k, 0, 0, math.degrees(a), m=m[i % 3])
def suspension(x, z, c='#e2a33a', y=CELL - 3.2, r=1.15, allumee=True):
    b = tourner([(0.10, 0.95), (0.22, 0.9), (0.42, 0.72), (r * 0.8, 0.24), (r, 0), (r * 0.96, 0.0), (r * 0.76, 0.22), (0.36, 0.66), (0.10, 0.8)], 64); poser(b, x, y, z, m=M(c, 0.32, 0.5)); q = cylindre(0.035, 20, 0, 12); poser(q, x, y, z + 10.9, m=M('#2a2622', 0.6))
    q = boule(0.34, 32); poser(q, x, y, z + 0.16, m=matiere('a', '#fff0cc', 0.4, emission=9.0 if allumee else 0.0))
    if allumee: p = bpy.data.lights.new('p', 'POINT'); p.energy = 160; p.color = lin('#ffdca0'); p.shadow_soft_size = 0.4; o = bpy.data.objects.new('p', p); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z - 0.4)
def lampe_bras(x, y, z, c='#e2643c'):
    """une lampe de bureau à bras articulé"""
    m = M(c, 0.35, 0.5); q = cylindre(0.95, 0.24, 0.08, 64); poser(q, x, y, z + 0.12, m=m); la = M('#c9c6bf', 0.25, 0.3, metal=1.0)
    for (x0, z0, x1, z1) in ((x, z + 0.2, x - 0.9, z + 2.9), (x - 0.9, z + 2.9, x + 1.0, z + 4.5)):
        L = math.hypot(x1 - x0, z1 - z0); q = cylindre(0.09, L, 0.02, 24); poser(q, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, math.degrees(math.atan2(x1 - x0, z1 - z0)), 0, m=la); q = boule(0.19, 32); poser(q, x1, y, z1, m=m)
    b = tourner([(0.10, 0.9), (0.30, 0.86), (0.42, 0.6), (0.95, 0), (0.91, 0), (0.36, 0.55), (0.08, 0.75)], 64); poser(b, x + 1.55, y, z + 3.75, 0, -28, 0, m=m); q = boule(0.3, 32); poser(q, x + 1.5, y, z + 3.95, m=matiere('a', '#fff0cc', 0.4, emission=8.0))
def cadre(x, z, l, h, c='#8a5a3a', image=('#e8b04a', '#2f7f86', '#d9583b'), y=CELL):
    plan(l, h, x, y - 0.10, z, 90, m=M('#f7efe0', 0.8)); e = 0.24
    for q in ((x, z + h / 2, l + e, e), (x, z - h / 2, l + e, e), (x - l / 2, z, e, h + e), (x + l / 2, z, e, h + e)): b = boite(q[2], 0.3, q[3], 0.05); poser(b, q[0], y - 0.15, q[1], m=M(c, 0.45, 0.2))
    for i, q in enumerate(image): b = cylindre(min(l, h) * (0.30 - 0.05 * i), 0.02, 0, 48); poser(b, x + l * (0.12 * (i - 1)), y - 0.12 - 0.02 * i, z + h * (0.12 - 0.14 * i), 90, m=M(q, 0.8))


def comptoir(dessus, face, ep=0.62, prof=6.6, avant=2.6, bouton='#c99a4e', tiroirs=3, moulure=True, bord=0.14, y1=None):
    """le plan de travail : son dessus (l'objet s'y pose), son chant arrondi, et sa façade de meuble dessous"""
    b = boite(26, prof, ep, bord, 8); poser(b, 0, -avant + prof / 2, -ep / 2, m=dessus)
    if face is None: return
    f = boite(26, 0.3, 14, 0); poser(f, 0, -avant + 0.62, -7 - ep, m=face); w = 13.2 / max(1, tiroirs)
    for i in range(-1, tiroirs + 1):
        x = -6.6 + w * (i + 0.5); q = boite(w - 0.26, 0.34, 3.4, 0.10, 5); poser(q, x, -avant + 0.42, -ep - 2.15, m=face); q2 = boite(w - 0.26, 0.34, 9, 0.10, 5); poser(q2, x, -avant + 0.42, -ep - 8.6, m=face)
        if moulure:
            for (zc, hh) in ((-ep - 2.15, 3.4), (-ep - 8.6, 9)): p = plaque([(0, 0, w - 0.9, hh - 0.66, 0.12), (0, 0, w - 1.16, hh - 0.92, 0.08)], 0.02, 0.05); p.location = (x, -avant + 0.24, zc); p.data.materials.append(face)
        if bouton: k = boule(0.22, 40); poser(k, x, -avant - 0.04, -ep - 2.15, m=M(bouton, 0.22, 0.4, metal=1.0)); k = cylindre(0.10, 0.3, 0.02, 32); poser(k, x, -avant + 0.16, -ep - 2.15, 90, m=M(bouton, 0.22, 0.4, metal=1.0))
def lumiere(chaud='#ffe9c8', froid='#cfe2ff', k=1.0, haut=13):
    """la lumière d'un studio : une grande fenêtre à gauche, un retour doux à droite, une touche derrière"""
    aire(-11, -9, haut, 1500 * k, 7, chaud, (0, 1, 0)); aire(13, -10, 7, 420 * k, 9, froid, (0, 0, 1)); aire(3, 6, 12, 420 * k, 5, chaud, (0, 0, 0))


def terrazzo(fond='#f6f2e9', eclats=('#d9b9a2', '#9fb8b8', '#8a8078')):
    """une pierre claire et polie, semée de petits éclats de couleur"""
    m = matiere('tz', fond, 0.2, 0.5); t = m.node_tree; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeTexCoord'); av = None; c0 = (*lin(fond), 1)
    for i, c in enumerate(eclats):
        v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = (2.6, 3.4, 5.2)[i]; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (i * 3.7, i * 1.9, i); t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], v.inputs['Vector'])
        l = t.nodes.new('ShaderNodeMath'); l.operation = 'LESS_THAN'; l.inputs[1].default_value = (0.16, 0.15, 0.13)[i]; t.links.new(v.outputs['Distance'], l.inputs[0]); x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; t.links.new(l.outputs[0], x.inputs[0]); x.inputs[7].default_value = (*lin(c), 1)
        if av: t.links.new(av.outputs[2], x.inputs[6])
        else: x.inputs[6].default_value = c0
        av = x
    t.links.new(av.outputs[2], b.inputs['Base Color']); return m


# ---------------------------------------------------------------- les pièces
def cuisine():
    en_place(clair=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3), fonce=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3))
    prise('cuisine', '#fff3e0', 0.35)
    if COUCHE == 'fond':
        carreaux(['#f3ead6', '#efe3c9', '#f7f0df'], '#d9cdb6', 1.35, 1.35); fenetre(-3.7, 12.0, 4.6, 5.8, rideau='#f0c9a4'); b = texture('oak_veneer_01', '1k', 2)
        z = etagere(4.1, 9.4, 7.4, tex=b); pot(1.6, 7.9, z, 0.62, 1.5, '#d9583b', '#d3a24a'); pot(3.2, 7.9, z, 0.55, 1.2, '#e2a33a', '#d3a24a'); pot(4.7, 7.9, z, 0.5, 1.7, '#f5efe2', '#d3a24a'); plante(6.5, 7.9, z, 0.95)
        z = etagere(4.1, 13.0, 7.4, tex=b); modele('ceramic_vase_02', '1k', 1.9, 7.9, z, e=5); pot(4.3, 7.9, z, 0.8, 1.0, '#2f7f86'); pot(6.2, 7.9, z, 0.55, 1.6, '#f2dfb8', '#d3a24a')
        q = cylindre(0.07, 8.4, 0.02, 24); poser(q, 3.9, 8.5, 7.7, 0, 90, 0, m=M('#c99a4e', 0.3, 0.3, metal=1.0))
        for i, (c, l) in enumerate((('#2f7f86', 1.9), ('#a6adb3', 1.6), ('#d9583b', 2.1), ('#a6adb3', 1.7), ('#2f7f86', 1.9))): x = 1.0 + i * 1.4; q = boite(0.16, 0.10, l, 0.04); poser(q, x, 8.35, 7.6 - l / 2, m=M(c, 0.4, 0.2)); q = boule(0.38, 32); poser(q, x, 8.35, 7.6 - l, e=(1, 0.3, 1.25), m=M(c, 0.35, 0.3, metal=0.5))
        suspension(1.0, 15.2, '#2f7f86'); suspension(-6.4, 16.6, '#2f7f86'); soleil(52, -38, 2.4); lumiere(k=0.7)
        q = boite(26, 4, 0.6, 0.1); poser(q, 0, 7.2, 0.4, m=b); pot(-4.2, 7.0, 0.7, 1.15, 1.5, '#2f7f86', '#a6adb3')
    else: comptoir(texture('oak_veneer_01', '2k', 2.4, projection='BOX', rug=0.42), M('#5f8d78', 0.42, 0.25)); lumiere(); soleil(50, -38, 1.6)
def salle_de_bain():
    prise('bain', '#e9f6ff', 0.45)
    if COUCHE == 'fond':
        carreaux(['#8fcfd2', '#a3dada', '#7fc3c9'], '#eef6f4', 1.1, 2.2, decale=False, varie=0.08); mi = M('#dfeaf0', 0.30, 0, metal=1.0); q = cylindre(2.9, 0.2, 0.05, 96); poser(q, -3.4, 8.6, 11.6, 90, m=mi); t = tore(2.95, 0.20); poser(t, -3.4, 8.5, 11.6, 90, m=M('#c99a4e', 0.25, 0.3, metal=1.0))
        q = cylindre(0.10, 5.2, 0.02, 24); poser(q, 4.6, 8.0, 10.6, 0, 90, 0, m=M('#c99a4e', 0.25, 0.3, metal=1.0)); drape(3.9, 10.6, 2.5, 6.4, '#ff8d7a', 7.9, 4, 0.16); drape(5.9, 10.6, 1.5, 4.6, '#fff3e2', 7.8, 3, 0.14)
        z = etagere(4.3, 13.6, 6.2, '#fbf6ea'); pot(2.3, 8.0, z, 0.45, 1.7, '#f6d56a', '#fbf6ea'); pot(3.6, 8.0, z, 0.55, 1.2, '#f4f0e6'); plante(5.6, 8.0, z, 0.95, '#f4f0e6'); aire(0, 2, 20, 1500, 8, '#ffffff', (0, 8, 6)); lumiere('#fff6e8', '#dff2ff', 0.8)
        q = boite(26, 4, 0.6, 0.1); poser(q, 0, 7.2, 0.4, m=M('#fbfbf7', 0.3, 0.5)); pot(-5.6, 6.4, 0.7, 0.5, 2.0, '#ff8d7a', '#fbf6ea'); pot(-4.3, 6.6, 0.7, 0.42, 1.5, '#f4f0e6', '#c99a4e'); plante(6.2, 6.6, 0.7, 1.1, '#c56a45')
    else: comptoir(terrazzo(), M('#fffdf6', 0.4, 0.3)); lumiere('#fff6e8', '#dff2ff')
def chambre():
    en_place(clair=('pierre', '#3d3358', '#b7a2d8', 0.5, 0.3), fonce=('pierre', '#3d3358', '#b7a2d8', 0.5, 0.3))
    prise('chambre', '#8f9ce6', 0.55)
    if COUCHE == 'fond':
        mur(M('#5a68b4', 0.85)); fenetre(-3.6, 12.2, 4.8, 6.4, '#f3edf8', '#2c3f96', 1.5, colline=None, rideau='#8f7fd0'); q = boule(0.95, 48); poser(q, -2.7, 9.0, 13.4, e=(1, 0.05, 1), m=matiere('l', '#fff4cf', 1, emission=6.0))
        for i in range(26): q = boule(random.uniform(.03, .07), 12); poser(q, random.uniform(-5.8, -1.4), 8.98, random.uniform(9.4, 15.2), m=matiere('e', '#ffffff', 1, emission=8))
        b = boite(11, 0.7, 5.4, 0.7, 12); poser(b, 5.6, 8.2, 3.2, m=M('#c8785a', 0.8, sousp=0.1))
        for x in (2.6, 6.4): b = boule(1.0, 48); poser(b, x, 6.6, 2.4, 0, 0, 0, e=(1.9, 0.75, 1.15), m=M('#f3e9dc', 0.85, sousp=0.15))
        cadre(5.2, 11.2, 3.0, 3.8, '#c99a4e', ('#f0b94a', '#8fa8e8', '#e8735a'))
        p = tourner([(0.5, 0), (0.6, 0.1), (0.18, 0.3), (0.14, 2.3), (0.05, 2.4)], 48); poser(p, 6.6, 5.0, 0.2, m=M('#c99a4e', 0.3, 0.3, metal=1.0)); p = tourner([(1.35, 0), (0.85, 1.7), (0.82, 1.7), (1.32, 0)], 64); poser(p, 6.6, 5.0, 2.2, m=matiere('ab', '#ffcf8a', 0.9, emission=2.6))
        p = bpy.data.lights.new('p', 'POINT'); p.energy = 900; p.color = lin('#ffb768'); p.shadow_soft_size = 0.7; o = bpy.data.objects.new('p', p); bpy.context.scene.collection.objects.link(o); o.location = (6.6, 5.0, 3.2); aire(-9, 0, 14, 1500, 8, '#a9b8ff', (0, 8, 6))
    else: comptoir(texture('dark_wood', '2k', 1.6, projection='BOX', rug=0.35), M('#5d4a80', 0.35, 0.35), tiroirs=2); aire(10, -4, 9, 1500, 5, '#ffc07a', (0, 0, 0)); aire(-11, -8, 13, 1300, 8, '#a9b8ff', (0, 0, 0))
def salon():
    en_place(clair=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3), fonce=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3))
    prise('salon', '#ffe9cf', 0.32)
    if COUCHE == 'fond':
        mur(M('#d98a5b', 0.9)); q = boite(40, 0.4, 5.6, 0.05); poser(q, 0, CELL - 0.1, 1.2, m=M('#e9c9a2', 0.7)); q = boite(40, 0.5, 0.3, 0.08); poser(q, 0, CELL - 0.3, 4.1, m=M('#f3dfc0', 0.6)); cadre(-4.4, 12.4, 3.6, 4.6, '#6b3f28'); cadre(-0.4, 13.6, 2.5, 3.0, '#c99a4e', ('#3f8a4c', '#f3c65a')); cadre(-0.4, 9.9, 2.5, 2.6, '#f7efe0', ('#2f4f8f', '#ff8d7a'))
        c = M('#2f7f78', 0.92, sousp=0.05); b = boite(9.4, 1.6, 4.4, 0.8, 12); poser(b, -2.6, 7.2, 2.6, m=c); b = boite(1.7, 3, 3.6, 0.7, 12); poser(b, 2.6, 6.4, 1.7, m=c)
        for x, k in ((-5.0, '#f0b94a'), (-2.4, '#f3e9dc'), (0.2, '#d9583b')): b = boule(1.0, 48); poser(b, x, 5.9, 3.5, 0, random.uniform(-12, 12), 0, e=(1.25, 0.5, 1.1), m=M(k, 0.9))
        plante(6.1, 6.6, -1.6, 2.6, '#f3e9dc', n=13); p = cylindre(0.09, 13, 0.02, 24); poser(p, 4.1, 7.4, 5, m=M('#c99a4e', 0.3, 0.3, metal=1.0)); p = tourner([(1.7, 0), (1.05, 2.0), (1.02, 2.0), (1.67, 0)], 64); poser(p, 4.1, 7.4, 11.2, m=matiere('ab', '#ffdca8', 0.9, emission=1.7)); soleil(56, -42, 2.6); lumiere(k=0.7)
    else: comptoir(texture('walnut_veneer', '2k', 2.0, projection='BOX', rug=0.36), M('#2f736d', 0.34, 0.4), tiroirs=2, moulure=False); lumiere(); soleil(50, -40, 1.4)
def bureau():
    en_place(clair=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3), fonce=('pierre', '#f3f0ea', '#a9a49b', 0.6, 0.3))
    prise('bureau', '#eef4ff', 0.45)
    C = ['#d9583b', '#e2a33a', '#2f7f86', '#3f5fa8', '#f3e9dc', '#6a5aa8', '#4f9a6a', '#22304f']
    if COUCHE == 'fond':
        mur(M('#9fc0bd', 0.9)); fenetre(-3.8, 11.6, 5.0, 7.0, '#ffffff', '#e4f1ff', 5.0, colline=None)
        for i, (x, h) in enumerate(((-5.8, 3.0), (-4.7, 4.4), (-3.6, 3.4), (-2.5, 5.0), (-1.7, 2.8))): q = boite(1.0, 0.02, h, 0); poser(q, x, CELL + 0.02, 8.2 + h / 2, m=matiere('v', ('#a9c4dc', '#8fb0cf', '#b9d0e2')[i % 3], 1, emission=2.4))
        b = texture('oak_veneer_01', '1k', 2)
        for z in (7.6, 11.0, 14.4): zz = etagere(4.6, z, 7.0, tex=b, consoles=False); livres(1.4, 8.0, zz, 3.6 if z < 14 else 5.4, C, 2.1); (plante(6.6, 7.9, zz, 0.8, '#f3e9dc') if z == 11.0 else pot(6.6, 7.9, zz, 0.6, 1.2, '#e2a33a') if z < 9 else None)
        for sg in (-3.6, 3.6): q = boite(0.24, 1.9, 13, 0.05); poser(q, 4.6 + sg, 8.05, 11.0, m=b)
        q = boite(26, 4, 0.6, 0.1); poser(q, 0, 7.2, 0.4, m=b); lampe_bras(-5.0, 6.8, 0.7); soleil(55, -36, 2.0); lumiere('#fff4e2', '#d6e6ff', 0.7)
    else: comptoir(texture('oak_veneer_01', '2k', 2.0, projection='BOX', rug=0.4, teinte='#fff3e0'), M('#f4f1ea', 0.42, 0.2), tiroirs=2, moulure=False); lumiere('#fff4e2', '#d6e6ff')
def placard():
    en_place(clair=('pierre', '#37485a', '#a9bdcb', 0.45, 0.3), fonce=('pierre', '#37485a', '#a9bdcb', 0.45, 0.3))
    prise('placard', '#ffe2bd', 0.12); C = ['#d9583b', '#2f7f86', '#f3e9dc', '#e2a33a', '#3f5fa8', '#c8785a', '#6a5aa8', '#4f9a6a', '#f2c4c0', '#22304f']
    if COUCHE == 'fond':
        mur(texture('wood_planks_grey' if False else 'oak_veneer_01', '1k', 3, teinte='#c08a5c')); q = cylindre(0.13, 24, 0.02, 24); poser(q, 0, 5.6, 14.6, 0, 90, 0, m=M('#c9c6bf', 0.25, 0.3, metal=1.0)); x = -6.6; i = 0
        while x < 7: l = random.uniform(1.0, 1.7); drape(x, 13.6, l, random.uniform(7.5, 10.5), C[i % len(C)], 5.6 + random.uniform(-.3, .3), 3, 0.18); t = tore(0.36, 0.05); poser(t, x, 5.6, 14.5, 90, m=M('#c9c6bf', 0.25, 0.3, metal=1.0)); x += l * 0.92; i += 1
        for k in range(4): b = boite(3.2, 2.0, 0.55, 0.22, 8); poser(b, -4.6, 6.0, 1.0 + k * 0.58, 0, 0, random.uniform(-3, 3), m=M(C[(k * 3) % 10], 0.92)); b = boite(3.0, 2.0, 0.5, 0.2, 8); poser(b, 4.9, 6.0, 1.0 + k * 0.53, 0, 0, random.uniform(-3, 3), m=M(C[(k * 3 + 1) % 10], 0.92))
        aire(0, 1.5, 19, 1700, 3, '#ffdcae', (0, 6, 5)); aire(-9, -6, 9, 260, 6, '#cfe0ff', (0, 5, 6))
    else: comptoir(texture('oak_veneer_01', '2k', 2.0, projection='BOX', rug=0.5, teinte='#d8a878'), M('#53697d', 0.38, 0.3), tiroirs=1); aire(0, -3, 14, 1500, 4, '#ffdcae', (0, 0, 0)); aire(-10, -9, 8, 420, 7, '#cfe0ff', (0, 0, 0))
def frigo():
    prise('frigo', '#eaf6ff', 0.7); V = matiere('v', '#dff1f8', 0.06, 0.4, transmission=0.0)
    if COUCHE == 'fond':
        mur(M('#f2f8fb', 0.5, 0.3)); C = [('#4fa35a', 1.0), ('#e8452f', 0.8), ('#f3b53a', 0.8), ('#8d4bb0', 0.6), ('#f08a3a', 0.8)]
        for z in (5.2, 9.6, 14.0): q = boite(16, 5, 0.16, 0.04); poser(q, 0, 6.6, z, m=M('#cfe6ee', 0.1, 0.5)); q = boite(16, 0.3, 0.34, 0.08); poser(q, 0, 4.0, z, m=M('#ffffff', 0.3, 0.4))
        for z, L in ((5.3, (('b', -5.2, '#ffffff', 3.4), ('b', -3.4, '#f7c948', 3.0), ('o', -0.8, '#e8452f', .8), ('o', 0.8, '#e8452f', .75), ('o', 3.3, '#4fa35a', 1.2), ('b', 5.8, '#8d4bb0', 2.8))), (9.7, (('o', -5.0, '#f08a3a', .9), ('o', -3.3, '#f08a3a', .85), ('b', -0.6, '#2f7f86', 2.6), ('b', 1.1, '#d9583b', 3.2), ('c', 4.4, '#f3d06a', 1.5))), (14.1, (('c', -4.2, '#f6efe0', 1.6), ('b', -0.2, '#3f8a4c', 3.0), ('o', 2.4, '#f3b53a', .9), ('b', 5.0, '#f2c4c0', 3.0)))):
            for k, x, c, h in L:
                if k == 'b': q = tourner([(0, 0), (0.62, 0), (0.66, 0.2), (0.66, h * 0.62), (0.28, h * 0.82), (0.26, h), (0, h)], 48); poser(q, x, 6.4, z, m=M(c, 0.2, 0.6))
                elif k == 'o': q = boule(h, 48); poser(q, x, 6.2, z + h * 0.94, m=M(c, 0.35, 0.4, sousp=0.1))
                else: q = cylindre(1.5, h, 0.12, 64); poser(q, x, 6.2, z + h / 2, m=M(c, 0.5, 0.2))
        aire(0, -2, 18, 2300, 6, '#f2fbff', (0, 6, 6)); aire(0, -9, 6, 500, 9, '#e2f3ff', (0, 6, 6))
    else: comptoir(M('#d6ebf2', 0.08, 0.6), None, 0.28, 6.0, 2.4, bord=0.06); q = boite(26, 0.42, 0.7, 0.16); poser(q, 0, -2.5, -0.18, m=M('#ffffff', 0.3, 0.5)); q = boite(26, 5, 5.4, 0.3); poser(q, 0, 0.6, -6.6, m=M('#c9e6ee', 0.12, 0.5)); q = boite(26, 0.4, 14, 0); poser(q, 0, 3.2, -7.3, m=M('#eef7fa', 0.5)); q = boite(5, 0.4, 0.5, 0.2); poser(q, 0, -2.2, -4.9, m=M('#ffffff', 0.3, 0.4)); aire(0, -4, 14, 1700, 6, '#f2fbff', (0, 0, 0)); aire(-10, -10, 5, 500, 8, '#e2f3ff', (0, 0, -2))
def classe():
    en_place(clair=('pierre', '#f0ebdf', '#b6a98f', 0.6, 0.3), fonce=('pierre', '#f0ebdf', '#b6a98f', 0.6, 0.3))
    prise('classe', '#fff3df', 0.4)
    if COUCHE == 'fond':
        mur(M('#f0dfb8', 0.9)); q = boite(12.2, 0.3, 7.6, 0.08); poser(q, -0.4, 8.7, 11.6, m=M('#f2eee4', 0.35, 0.35)); plan(11.4, 6.8, -0.4, 8.5, 11.6, 90, m=M('#2f5a4a', 0.8)); m = M('#f4f7f2', 0.95)
        for x, z, l in ((-4.2, 13.6, 3.0), (-4.2, 12.4, 4.4), (-4.2, 11.2, 2.4)): q = boite(l, 0.02, 0.14, 0.05); poser(q, x + l / 2 - 1.4, 8.47, z, 0, random.uniform(-2, 2), 0, m=m)
        t = tore(1.05, 0.06); poser(t, 3.2, 8.46, 12.2, 90, m=m); q = boite(2.6, 0.02, 0.12, 0.04); poser(q, 3.2, 8.46, 10.2, m=m); q = boite(11.4, 0.7, 0.2, 0.06); poser(q, -0.4, 8.3, 7.7, m=M('#f2eee4', 0.35, 0.35)); q = boite(26, 4, 0.6, 0.1); poser(q, 0, 7.2, 0.4, m=texture('oak_veneer_01', '1k', 2)); livres(3.4, 6.8, 0.7, 2.6, ['#d9583b', '#e2a33a', '#2f7f86', '#3f5fa8'], 2.2); q = boule(1.15, 64); poser(q, -5.0, 6.8, 2.6, m=M('#3f7fb8', 0.35, 0.4)); t = tore(1.35, 0.08); poser(t, -5.0, 6.8, 2.6, 90, 20, 0, m=M('#c99a4e', 0.3, metal=1.0)); pot(-5.0, 6.8, 0.7, 0.7, 0.6, '#8a5a3a'); soleil(54, -40, 2.4); lumiere(k=0.75)
    else: comptoir(texture('oak_veneer_01', '2k', 2.2, projection='BOX', rug=0.42, teinte='#ffd9a0'), M('#3f8189', 0.36, 0.35), tiroirs=1, moulure=False, bouton=None); lumiere(); soleil(50, -38, 1.4)
def magasin():
    prise('magasin', '#fff8ec', 0.55); C = ['#e8452f', '#f3b53a', '#2f7f86', '#3f5fa8', '#4fa35a', '#f08a3a', '#8d4bb0', '#f2dfb8', '#e85a8a', '#ffffff']
    if COUCHE == 'fond':
        mur(M('#f4efe4', 0.8))
        for r, z in enumerate((-1.0, 3.2, 7.4, 11.6, 15.8)):
            q = boite(30, 3.2, 0.24, 0.05); poser(q, 0, 6.6, z, m=M('#ffffff', 0.4, 0.3)); q = boite(30, 0.1, 0.55, 0.03); poser(q, 0, 4.95, z, m=M('#ffd23f', 0.5)); x = -8.6; k = r * 3
            while x < 8.6:
                c = C[k % len(C)]; n = 3 + k % 2; f = k % 3
                for i in range(n):
                    if f == 0: b = boite(0.95, 0.9, 2.5, 0.05); poser(b, x + 0.5, 5.7, z + 1.4, m=M(c, 0.5, 0.2)); b = boite(0.7, 0.02, 0.8, 0.02); poser(b, x + 0.5, 5.23, z + 1.7, m=M('#ffffff', 0.6)); x += 1.0
                    elif f == 1: b = cylindre(0.46, 1.5, 0.05, 40); poser(b, x + 0.5, 5.7, z + 0.9, m=M(c, 0.3, 0.4)); b = cylindre(0.47, 0.7, 0.02, 40); poser(b, x + 0.5, 5.7, z + 0.9, m=M('#ffffff', 0.6)); x += 1.0
                    else: b = tourner([(0, 0), (0.42, 0), (0.45, 0.2), (0.45, 1.5), (0.2, 2.1), (0.2, 2.6), (0, 2.6)], 40); poser(b, x + 0.5, 5.7, z + 0.13, m=M(c, 0.2, 0.6)); x += 0.96
                x += 0.12; k += 1
        aire(0, -4, 21, 3200, 9, '#fff8ec', (0, 6, 6)); aire(-10, -9, 8, 600, 8, '#e8f0ff', (0, 6, 6))
    else: comptoir(M('#ffffff', 0.35, 0.4), None, 0.3, 6.4, 2.5, bord=0.08); q = boite(26, 0.16, 1.1, 0.05); poser(q, 0, -2.6, -0.35, m=M('#ffd23f', 0.5, 0.1)); q = boite(26, 0.3, 14, 0); poser(q, 0, 3.4, -7.3, m=M('#e9e2d4', 0.7)); x = -7
    if COUCHE != 'fond':
        for i in range(15): b = boite(0.95, 0.9, 2.6, 0.05); poser(b, x + i * 1.0, -1.6, -2.9, m=M(C[(i // 3) % 10], 0.5, 0.2))
        q = boite(26, 5, 0.3, 0.06); poser(q, 0, 0, -4.4, m=M('#ffffff', 0.4, 0.3)); q = boite(26, 0.16, 1.1, 0.05); poser(q, 0, -2.6, -4.75, m=M('#ffd23f', 0.5, 0.1)); aire(0, -6, 14, 1900, 8, '#fff8ec', (0, 0, 0)); aire(-10, -10, 5, 500, 8, '#e8f0ff', (0, 0, -3))


def feuillage(x, y, z, r, c, n=60, k=0.62):
    """un buisson : une masse de petites boules de feuilles, de plusieurs verts"""
    m = [M(v, 0.75, 0.05, sousp=0.1) for v in c]
    for i in range(n):
        a, b = random.uniform(0, 6.28), random.uniform(-0.3, 1.57); q = boule(r * random.uniform(0.20, 0.34), 16); poser(q, x + r * k * math.cos(a) * math.cos(b) * 1.35, y + r * 0.4 * math.sin(a) * math.cos(b), z + r * k * math.sin(b), m=m[i % len(m)])
def fleur(x, y, z, c, coeur='#f3c65a', r=0.36):
    for i in range(6): a = i * 1.047; q = boule(r * 0.46, 16); poser(q, x + r * 0.62 * math.cos(a), y, z + r * 0.62 * math.sin(a), e=(1, 0.4, 1), m=M(c, 0.6, 0.1, sousp=0.15))
    q = boule(r * 0.36, 16); poser(q, x, y - 0.1, z, m=M(coeur, 0.6))
def jardin():
    en_place(clair=('laque', '#f4f2ec'), fonce=('laque', '#f4f2ec'))
    prise('jardin', '#cfe8ff', 0.8); V = ['#4f9a4a', '#66ad55', '#3f8443', '#7dbb5f']
    if COUCHE == 'fond':
        mur(matiere('ciel', '#a9d8f5', 1, emission=1.25), 16); b = boule(9, 48); poser(b, -7, 15, 1.5, e=(1.4, 0.1, 1), m=matiere('co', '#9ccb86', 1, emission=0.7)); b = boule(8, 48); poser(b, 9, 14.6, 0.2, e=(1.5, 0.1, 1), m=matiere('co', '#86bd72', 1, emission=0.66))
        for x, z, k in ((-3.6, 16.4, 1.5), (4.8, 14.2, 1.2)):
            for i in range(6): q = boule(k * random.uniform(.55, .95), 32); poser(q, x + (i - 2.5) * k * 0.72, 15, z + random.uniform(-.2, .3) * k, e=(1, .3, .8), m=matiere('n', '#ffffff', 1, emission=1.35))
        q = cylindre(0.55, 13, 0.1, 24); poser(q, 6.4, 10.5, 5.0, m=M('#8a6242', 0.9)); feuillage(5.9, 10.2, 12.6, 4.6, V, 120)
        for i in range(9): x = -8.4 + i * 2.1; q = boite(1.25, 0.24, 6.2, 0.1); poser(q, x, 9.4, 2.6, m=M('#fbf7ee', 0.6, 0.1)); q = cylindre(0.625, 0.24, 0.02, 32); poser(q, x, 9.4, 5.7, 90, m=M('#fbf7ee', 0.6, 0.1))
        for z in (1.6, 4.2): q = boite(24, 0.2, 0.5, 0.05); poser(q, 0, 9.65, z, m=M('#f1ebdd', 0.6))
        feuillage(-5.6, 7.6, 1.4, 2.6, V, 80); feuillage(5.2, 7.2, 0.9, 2.3, V, 70); feuillage(-0.6, 7.8, 0.4, 1.9, V, 60)
        for x, z, c in ((-6.8, 3.2, '#ff7a8a'), (-5.4, 2.3, '#ffffff'), (-4.2, 3.0, '#ff7a8a'), (-5.9, 1.3, '#f7b23a'), (4.2, 2.2, '#8f7fe0'), (5.6, 2.7, '#ffffff'), (6.5, 1.5, '#8f7fe0'), (-0.9, 1.6, '#f7b23a'), (0.4, 1.2, '#ff7a8a')): fleur(x, 5.4, z, c)
        plan(60, 14, 0, 11.5, -1.9, m=M('#7fb860', 0.9)); plan(60, 24, 0, 4.4, -13.9, 90, m=M('#6fa853', 0.9)); feuillage(-3.6, 3.2, -8.6, 2.4, V, 60); feuillage(3.4, 3.4, -9.4, 2.8, V, 70); soleil(48, -36, 4.2, '#fff1d2'); aire(-9, -6, 12, 700, 9, '#ffffff', (0, 6, 4))
    else: planches(texture('weathered_planks' if False else 'oak_veneer_01', '2k', 1.6, projection='BOX', rug=0.62, teinte='#e3b98a')); lumiere('#fff1d2', '#cfe6ff', 0.9); soleil(48, -36, 2.4, '#fff1d2')
def planches(m, n=4, ep=0.42, l=1.55, y0=-2.7):
    """une table de lattes laquées, ses pieds dessous"""
    for i in range(n): q = boite(26, l - 0.10, ep, 0.10, 6); poser(q, random.uniform(-1, 1), y0 + l * (i + 0.5), -ep / 2, m=m)
    q = boite(26, 0.36, 1.1, 0.08); poser(q, 0, y0 + 0.7, -ep - 0.6, m=m)
    for x in (-4.3, 4.3): q = boite(1.1, 0.7, 12, 0.10); poser(q, x, y0 + 0.9, -ep - 6.4, 0, 6 if x < 0 else -6, 0, m=m)
    q = boite(8.6, 0.3, 0.6, 0.08); poser(q, 0, y0 + 1.1, -ep - 5.4, m=m)
def atelier_():
    en_place(clair=('laiton', '#a9b2bb', 0.25), fonce=('pierre', '#5b6770', '#b9c6cd', 0.5, 0.3))
    prise('atelier', '#ffeccd', 0.35)
    if COUCHE == 'fond':
        mur(M('#6f8f9a', 0.85)); b = texture('oak_veneer_01', '1k', 2.6, teinte='#e8c79a'); q = boite(11.4, 0.2, 7.6, 0.05); poser(q, 0.6, 8.7, 10.6, m=b); F = M('#c9ccd0', 0.25, 0.3, metal=1.0); B = [M(c, 0.4, 0.3) for c in ('#d9583b', '#e2a33a', '#2f7f86', '#8a5a3a')]
        for i, (x, k) in enumerate(((-3.6, 'marteau'), (-1.9, 'tournevis'), (-0.7, 'tournevis'), (0.8, 'cle'), (2.6, 'scie'), (5.0, 'cle'))):
            z = 13.2; bm = B[i % 4]
            if k == 'marteau': q = boite(0.34, 0.3, 3.4, 0.12); poser(q, x, 8.3, z - 1.9, m=bm); q = boite(1.7, 0.5, 0.62, 0.14); poser(q, x, 8.3, z, m=F)
            elif k == 'tournevis': q = cylindre(0.28, 1.5, 0.12, 32); poser(q, x, 8.3, z - 0.4, m=bm); q = cylindre(0.08, 2.0, 0.02, 24); poser(q, x, 8.3, z - 2.1, m=F)
            elif k == 'cle': q = boite(0.42, 0.24, 3.0, 0.12); poser(q, x, 8.3, z - 1.4, m=F); q = tore(0.46, 0.17); poser(q, x, 8.3, z + 0.3, 90, m=F); q = tore(0.40, 0.17); poser(q, x, 8.3, z - 3.1, 90, m=F)
            else: q = boite(3.2, 0.10, 0.9, 0.03); poser(q, x + 0.4, 8.3, z - 0.9, 0, 32, 0, m=F); q = boite(1.0, 0.4, 1.3, 0.2); poser(q, x - 0.9, 8.3, z + 0.2, 0, 32, 0, m=bm)
        z = etagere(0.6, 7.9, 11.0, tex=b)
        for i, c in enumerate(('#d9583b', '#c9ccd0', '#e2a33a', '#2f7f86', '#c9ccd0', '#4f9a6a', '#d9583b')): pot(-4.0 + i * 1.5, 7.9, z, 0.5, 1.2, c, '#4a4540')
        q = boite(26, 4, 0.6, 0.1); poser(q, 0, 7.2, 0.4, m=b); q = boite(3.4, 2.2, 1.7, 0.14); poser(q, -4.9, 6.8, 1.6, m=B[0]); q = boite(2.0, 0.3, 0.3, 0.1); poser(q, -4.9, 6.8, 2.8, m=F); q = cylindre(0.95, 2.1, 0.08, 48); poser(q, 5.4, 6.8, 1.8, m=B[2]); q = cylindre(0.75, 1.5, 0.08, 48); poser(q, 3.4, 6.8, 1.5, m=B[1])
        suspension(-5.4, 14.6, '#e2a33a'); suspension(4.6, 16.6, '#e2a33a'); soleil(52, -38, 2.0); lumiere(k=0.8)
    else: comptoir(texture('dark_wood', '2k', 1.4, projection='BOX', rug=0.55, teinte='#ffd9ac'), None, 0.95, 6.6, 2.6, bord=0.12); [poser(boite(1.5, 1.5, 14, 0.12), x, -1.4, -8.0, m=texture('oak_veneer_01', '1k', 2, projection='BOX', teinte='#d8a878')) for x in (-4.6, 4.6)]; poser(boite(26, 4.2, 0.4, 0.08), 0, 0.2, -6.4, m=texture('oak_veneer_01', '1k', 2, projection='BOX', teinte='#d8a878')); poser(boite(26, 0.3, 14, 0), 0, 3.4, -8, m=M('#55707a', 0.85)); [poser(boite(l, 2.0, h, 0.12), x, -0.6, -6.2 + h / 2, m=M(c, 0.5, 0.2)) for x, l, h, c in ((-1.6, 2.6, 1.9, '#d9583b'), (1.5, 2.2, 1.4, '#2f7f86'))]; lumiere(); soleil(50, -38, 1.5)
def pluie():
    prise('pluie', '#8ea2c4', 0.55)
    if COUCHE == 'fond':
        mur(matiere('ciel', '#5a6c93', 1, emission=0.7), 15); F = [('#7a86a8', -7.4, 5.4, 13), ('#a77a72', -2.4, 4.6, 16), ('#5f7f8f', 2.4, 5.0, 12.4), ('#8a7f9f', 7.2, 5.0, 17)]
        for i, (c, x, l, h) in enumerate(F):
            q = boite(l, 2, h + 6, 0.06); poser(q, x, 12, h / 2 - 4, m=M(c, 0.9)); q = boite(l + 0.5, 2.4, 0.5, 0.1); poser(q, x, 12, h - 1.2, m=M('#4d5670', 0.8))
            for r in range(4):
                for k in (-1, 1):
                    on = (i * 7 + r * 3 + k) % 3 != 0; q = boite(1.05, 0.1, 1.6, 0.03); poser(q, x + k * l * 0.24, 10.95, 3.4 + r * 3.0, m=matiere('fe', '#ffcf7a' if on else '#3c4663', 0.3, emission=3.4 if on else 0.12))
            q = boite(l - 0.8, 0.3, 2.6, 0.05); poser(q, x, 10.9, -0.2, m=matiere('vi', ('#ffd68a', '#ffb27a', '#ffe0a0', '#ff9f8a')[i], 0.3, emission=2.4)); q = boite(l - 0.4, 1.4, 0.16, 0.04); poser(q, x, 10.2, 1.6, -16, m=M(('#d9583b', '#2f7f86', '#e2a33a', '#6a5aa8')[i], 0.6))
        for x in (-4.9, 5.2): q = cylindre(0.13, 16, 0.02, 24); poser(q, x, 7.2, 4, m=M('#2a3048', 0.4, 0.4)); q = boule(0.62, 48); poser(q, x, 7.2, 12.3, m=matiere('la', '#ffe3ae', 0.4, emission=11)); p = bpy.data.lights.new('p', 'POINT'); p.energy = 900; p.color = lin('#ffcf8a'); p.shadow_soft_size = 0.6; o = bpy.data.objects.new('p', p); bpy.context.scene.collection.objects.link(o); o.location = (x, 7.0, 12.2)
        q = plan(60, 14, 0, 6, -2.2, m=M('#3b4560', 0.12, 0.6)); aire(-9, -4, 16, 900, 10, '#b7c8ee', (0, 8, 5))
    else: comptoir(M('#7d879c', 0.16, 0.7, bosse=(9, 0.25)), None, 0.8, 5.6, 2.4, bord=0.16); m = [M(c, 0.35, 0.35, bosse=(7, 0.4)) for c in ('#6d7790', '#5f6a84', '#78829a')]; [[poser(boite(2.5, 1.6, 1.15, 0.12), -7.8 + 2.62 * i + (1.31 if j % 2 else 0), -1.3, -1.45 - 1.25 * j, m=m[(i * 2 + j) % 3]) for i in range(7)] for j in range(9)]; poser(boite(26, 0.4, 14, 0), 0, -0.9, -8, m=M('#454e66', 0.8)); aire(-9, -8, 13, 1300, 8, '#b7c8ee', (0, 0, 0)); aire(9, -4, 9, 900, 4, '#ffcf8a', (0, 0, 0))

def eau(l, y0, y1, z, creux='#0798c8', clair='#8fe9fb', maille=0.16, vague=0.5, reflet=0.16):
    """l'eau claire d'un bassin : la dentelle de lumière au fond, les petites vagues dessus"""
    m = bpy.data.materials.new('eau'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
    b.inputs['Roughness'].default_value = 0.06; b.inputs['Specular IOR Level'].default_value = reflet; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = maille * 1.3; n.inputs['Detail'].default_value = 3; L(co.outputs['Object'], n.inputs['Vector'])
    a = N('ShaderNodeMix'); a.data_type = 'VECTOR'; a.inputs[0].default_value = 0.32; L(co.outputs['Object'], a.inputs[4]); k = N('ShaderNodeVectorMath'); k.operation = 'SCALE'; k.inputs['Scale'].default_value = 14.0; L(n.outputs['Color'], k.inputs[0]); L(k.outputs[0], a.inputs[5])
    v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = maille; L(a.outputs[1], v.inputs['Vector']); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.0; r.color_ramp.elements[0].color = (*lin(clair), 1); r.color_ramp.elements[1].position = 0.16; r.color_ramp.elements[1].color = (*lin(creux), 1); L(v.outputs['Distance'], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); L(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.34
    w = N('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = maille * 2.6; w.inputs['Detail'].default_value = 4; L(co.outputs['Object'], w.inputs['Vector']); g = N('ShaderNodeBump'); g.inputs['Strength'].default_value = vague; g.inputs['Distance'].default_value = 1.2; L(w.outputs[0], g.inputs['Height']); L(g.outputs[0], b.inputs['Normal'])
    me = bpy.data.meshes.new('eau'); me.from_pydata([(-l / 2, y0, z), (l / 2, y0, z), (l / 2, y1, z), (-l / 2, y1, z)], [], [(0, 1, 2, 3)]); me.update(); o = bpy.data.objects.new('eau', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); return o
def horizon(haut='#1f86dc', bas='#9fdcf7', y=420, force=0.92):
    """un grand ciel d'été, plus clair vers le bas"""
    m = bpy.data.materials.new('ciel'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new; e = N('ShaderNodeEmission'); e.inputs[1].default_value = force; o = N('ShaderNodeOutputMaterial'); L(e.outputs[0], o.inputs[0]); c = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); r = N('ShaderNodeValToRGB'); L(c.outputs['Generated'], s.inputs[0]); L(s.outputs[1], r.inputs[0]); L(r.outputs[0], e.inputs[0]); r.color_ramp.elements[0].position = 0.30; r.color_ramp.elements[0].color = (*lin(bas), 1); r.color_ramp.elements[1].position = 0.78; r.color_ramp.elements[1].color = (*lin(haut), 1); plan(1400, 700, 0, y, 200, 90, m=m)
def cumulus(x, y, z, k, n=9):
    for i in range(n): q = boule(k * random.uniform(.5, .95), 32); poser(q, x + (i - n / 2 + .5) * k * 0.62, y, z + random.uniform(-.15, .3) * k + k * .3 * math.sin(math.pi * i / (n - 1)), e=(1, .3, .75), m=matiere('n', '#ffffff', 1, emission=1.2))
def parasol(x, y, h, r, c1, c2, incline=8):
    """un parasol à rayures, son mât et ses pans"""
    g = bpy.data.objects.new('parasol', None); bpy.context.scene.collection.objects.link(g); g.location = (x, y, 0); g.rotation_euler = (0, R(incline), 0); q = cylindre(r * 0.022, h, 0, 24); poser(q, 0, 0, h / 2, m=M('#f6efe2', 0.4, 0.3)); q.parent = g; n = 12
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; V, F = [], []
        for j in range(9):
            u = j / 8; rr = r * math.sin(u * 1.32) / math.sin(1.32); zz = h - r * 0.42 * (1 - math.cos(u * 1.32)) / (1 - math.cos(1.32))
            for i2 in range(5): a = a0 + (a1 - a0) * i2 / 4; k = 1 - 0.035 * math.sin(math.pi * i2 / 4) * u; V.append((rr * k * math.cos(a), rr * k * math.sin(a), zz))
        for j in range(8):
            for i2 in range(4): b = j * 5 + i2; F.append((b, b + 1, b + 6, b + 5))
        for i2 in range(5): a = a0 + (a1 - a0) * i2 / 4; V.append((r * math.cos(a), r * math.sin(a), h - r * 0.42 - r * 0.10 * (1 - 0.5 * abs(i2 / 2 - 1))))
        for i2 in range(4): F.append((40 + i2, 41 + i2, 46 + i2, 45 + i2))
        me = bpy.data.meshes.new('p'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); lisse(o, 60); o.data.materials.append(M(c1 if i % 2 else c2, 0.8, 0, sousp=0.1)); o.parent = g
def palmier(x, y, h, k, penche=6, n=15):
    """un palmier : son tronc qui se courbe, sa couronne de palmes"""
    m = M('#9a7550', 0.9); px = x
    for i in range(22): u = i / 21; q = cylindre(k * (0.62 - 0.22 * u), h / 20, k * 0.05, 20, k * (0.72 - 0.22 * u)); px = x + penche * u * u; poser(q, px, y, h * u, m=m)
    V2 = [M(c, 0.6, 0.1) for c in ('#3f8f45', '#57a94c', '#2f7a42')]
    for i in range(n):
        a = i * 2.4 + random.uniform(-.2, .2); t = k * random.uniform(8.5, 11); pen = random.uniform(-10, 45); V, F = [], []; ks = 26
        for j in range(ks + 1):
            u = j / ks; q = R(pen) + u * 1.5; dx = t * (u - 0.18 * u * u); zz = h + t * (0.42 * u * math.cos(R(pen)) - 0.95 * u * u * (0.6 + math.sin(R(max(0, pen))) * 0.6)); w = k * 1.7 * math.sin(math.pi * min(1, u * 0.93 + 0.05)) ** 0.7 * (0.55 if j % 2 else 1.0)
            for sg in (-1, 0, 1): V.append((px + math.cos(a) * dx - math.sin(a) * w * sg, y + math.sin(a) * dx + math.cos(a) * w * sg, zz - (0.34 * w if sg else 0)))
        for j in range(ks): b = j * 3; F += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
        me = bpy.data.meshes.new('palme'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('palme', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(V2[i % 3])
def piscine():
    """au bord d'une grande piscine : la margelle de pierre devant (on s'y pose, on s'y accoude), l'eau turquoise jusqu'aux parasols"""
    prise('piscine', '#d6efff', 0.75, net=22.0)
    if COUCHE == 'fond':
        horizon(); cumulus(-110, 380, 150, 26); cumulus(90, 390, 190, 20, 7); eau(300, 1, 172, -0.9)
        q = boite(300, 5, 2.6, 0.4); poser(q, 0, 174, -0.2, m=M('#f3e8d6', 0.6, 0.1)); plan(600, 200, 0, 276, 0.6, m=M('#ecdcc2', 0.8)); q = boite(400, 3, 17, 0.5); poser(q, 0, 262, 9, m=M('#fbf4e8', 0.7)); feuillage(0, 258, 14, 1, ['#4f9a4a'], 1)
        for i in range(15): x = -119 + i * 17 + random.uniform(-3, 3); [poser(boule(random.uniform(6, 9), 24), x + random.uniform(-5, 5), 268 + random.uniform(-2, 2), 16 + random.uniform(-2, 7), m=M(random.choice(['#4f9a4a', '#66ad55', '#3f8443']), 0.8)) for _ in range(4)]
        palmier(-62, 246, 86, 4.6, 10); palmier(70, 252, 104, 5.0, -14); parasol(-32, 200, 50, 25, '#ff6f5e', '#fff6e6', 6); parasol(36, 206, 48, 24, '#ffc93c', '#fff6e6', -8)
        for x, c in ((-44, '#ffffff'), (-20, '#ffffff'), (26, '#ffffff'), (50, '#ffffff')): q = boite(9, 30, 1.2, 0.4); poser(q, x, 196, 7, m=M(c, 0.6)); q = boite(9, 14, 1.2, 0.4); poser(q, x, 214, 12.6, 48, m=M(c, 0.6)); [poser(cylindre(0.5, 7, 0, 12), x + a, 196 + b, 3.4, m=M(c, 0.5)) for a in (-3.8, 3.8) for b in (-12, 12)]
        t = tore(8.6, 3.1); poser(t, 27, 74, 0.6, 5, 4, m=M('#ff7a93', 0.28, 0.6)); [poser(boite(4.2, 6.8, 6.8, 0.5), 27 + 8.6 * math.cos(a), 74 + 8.6 * math.sin(a), 0.6, 0, 0, math.degrees(a) + 90, e=(1, .96, .96), m=M('#ffffff', 0.28, 0.6)) for a in ()]; b = boule(5.4, 64); poser(b, -24, 92, 3.2, m=ballon(['#ffd23f', '#ffffff', '#2f7fe0', '#ffffff', '#ff5a4f', '#ffffff']))
        soleil(46, -34, 4.0, '#fff1d2')
    else:
        C = [M(c, 0.55, 0.12, bosse=(5, 0.5)) for c in ('#eadcc4', '#e4d3b7', '#efe3cf', '#e0cfb4')]; J = M('#b9a688', 0.9); plan(60, 40, 0, -16.6, -0.16, m=J); q = boite(40, 0.5, 6, 0.05); poser(q, 0, 3.2, -3.2, m=J)
        for i in range(-4, 5): q = boite(4.3, 2.3, 0.62, 0.24, 8); poser(q, i * 4.4 + 0.9, 2.62, -0.31, m=C[(i * 5) % 4])   # la margelle
        for j in range(8):
            for i in range(-5, 6): q = boite(4.3, 4.3, 0.4, 0.09, 4); poser(q, i * 4.4 + (2.2 if j % 2 else 0), 1.40 - 2.2 - 4.4 * j, -0.2, m=C[(i * 7 + j * 3) % 4])
        lumiere('#fff1d2', '#cfeaff', 0.8); soleil(48, -36, 2.6, '#fff1d2')
def ballon(couleurs):
    """un ballon de plage : un quartier par couleur"""
    m = bpy.data.materials.new('ballon'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.3; N = t.nodes.new; L = t.links.new; c = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0.9, 0.5, 0); L(c.outputs['Object'], mp.inputs[0]); s = N('ShaderNodeSeparateXYZ'); L(mp.outputs[0], s.inputs[0]); a = N('ShaderNodeMath'); a.operation = 'ARCTAN2'; L(s.outputs[1], a.inputs[0]); L(s.outputs[0], a.inputs[1]); d = N('ShaderNodeMath'); d.operation = 'MULTIPLY_ADD'; d.inputs[1].default_value = 1 / (2 * math.pi); d.inputs[2].default_value = 0.5; L(a.outputs[0], d.inputs[0]); r = N('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; n = len(couleurs); r.color_ramp.elements[0].color = (*lin(couleurs[0]), 1); r.color_ramp.elements[1].position = 1 / n; r.color_ramp.elements[1].color = (*lin(couleurs[1]), 1)
    for i in range(2, n): e = r.color_ramp.elements.new(i / n); e.color = (*lin(couleurs[i]), 1)
    L(d.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); return m
def baignoire():
    """la salle d'eau, vue du bord de la baignoire : l'émail devant (on s'y accoude), la pomme de douche et les carreaux derrière"""
    prise('baignoire', '#eef8ff', 0.5); laiton = M('#c99a4e', 0.22, 0.3, metal=1.0)
    if COUCHE == 'fond':
        carreaux(['#fbf8f0', '#f4f0e4', '#fffdf7'], '#d8d2c2', 2.7, 1.35, decale=True, varie=0.03); q = boite(26, 0.24, 0.5, 0.08); poser(q, 0, 8.86, 6.1, m=M('#2f7f86', 0.25, 0.6)); [poser(boite(1.25, 0.2, 1.25, 0.05), -9 + i * 1.35, 8.94, 5.16, m=M(('#2f7f86', '#7fc3c9')[i % 2], 0.25, 0.6)) for i in range(15)]
        q = cylindre(0.17, 7.4, 0.02, 40); poser(q, -3.9, 7.8, 6.9, m=laiton); q = cylindre(0.17, 4.2, 0.02, 40); poser(q, -3.9, 5.8, 10.6, 90, m=laiton); q = boule(0.24, 32); poser(q, -3.9, 7.8, 10.6, m=laiton); q = cylindre(0.15, 0.9, 0.02, 32); poser(q, -3.9, 3.8, 10.2, m=laiton); q = tourner([(0, 0.5), (0.3, 0.46), (0.5, 0.3), (1.9, 0.12), (2.0, 0.0), (1.9, -0.08), (0, -0.08)], 96); poser(q, -3.9, 3.8, 9.5, m=laiton)
        for a in (-0.9, 0.9): q = cylindre(0.42, 0.5, 0.08, 40); poser(q, -3.9 + a, 7.9, 4.4, 90, m=laiton); q = boite(1.0, 0.24, 0.24, 0.1); poser(q, -3.9 + a, 7.5, 4.4, 0, 20 * a, 0, m=laiton); q = boule(0.2, 24); poser(q, -3.9 + a, 7.45, 4.4, m=M('#fbf8f0', 0.2, 0.6))
        q = boite(2.6, 0.4, 0.4, 0.15); poser(q, -3.9, 7.9, 4.4, m=laiton); fenetre(3.4, 13.0, 3.6, 4.4, '#fbf7ee', '#e4f4ff', 5.0, colline=None)
        q = cylindre(0.11, 30, 0.02, 24); poser(q, 0, 5.4, 19.4, 0, 90, 0, m=laiton); drape(-8.4, 19.4, 4.6, 24, '#ffffff', 5.4, 6, 0.34, m=rayures('#2f7f86', '#fff6e8', 1.5)); drape(8.6, 19.4, 4.2, 24, '#ffffff', 5.4, 6, 0.34, m=rayures('#2f7f86', '#fff6e8', 1.5))
        z = etagere(3.6, 7.9, 5.4, '#fbf6ea'); pot(1.7, 8.0, z, 0.42, 1.6, '#f6c25a', '#fbf6ea'); pot(2.8, 8.0, z, 0.5, 1.1, '#2f7f86', '#fbf6ea'); plante(4.9, 8.0, z, 0.8, '#f4f0e6'); aire(0, 1, 20, 1300, 8, '#ffffff', (0, 8, 6)); lumiere('#fff3df', '#dff2ff', 0.8)
    else:
        e = M('#fdfbf5', 0.12, 0.8); b = boite(30, 3.4, 1.15, 0.56, 16); poser(b, 0, 2.02, -0.575, m=e); P = [(0.62, -0.9), (0.45, -1.6), (0.55, -3.0), (1.0, -5.2), (1.9, -7.6), (3.4, -10.0)]; V, F = [], []; k = 40; pts = []
        for i in range(len(P) - 1):
            for j in range(k): u = j / k; pts.append((P[i][0] + (P[i + 1][0] - P[i][0]) * (u * u * (3 - 2 * u)), P[i][1] + (P[i + 1][1] - P[i][1]) * u))
        for y, z in pts: V += [(-16, y, z), (16, y, z)]
        F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]; me = bpy.data.meshes.new('cuve'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('cuve', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(M('#f2765f', 0.18, 0.8))
        q = plan(60, 30, 0, -6, -10, m=M('#e8dcc6', 0.6, 0.2)); q = boite(30, 0.4, 9, 0); poser(q, 0, 3.6, -5.2, m=e)
        for x, y, r in ((-4.7, 1.8, 0.5), (4.9, 1.6, 0.42)): [poser(boule(r * random.uniform(.5, 1), 32), x + random.uniform(-1.1, 1.1) * r * 1.6, y + random.uniform(-.5, .5), 0.12 * r + random.uniform(0, .2), m=matiere('mousse', '#ffffff', 0.4, 0.2, sousp=0.3)) for _ in range(16)]
        lumiere('#fff3df', '#dff2ff')
def rayures(c1, c2, n=1.5):
    m = bpy.data.materials.new('ray'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85; N = t.nodes.new; L = t.links.new; c = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(c.outputs['Object'], s.inputs[0]); a = N('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = n; L(s.outputs[0], a.inputs[0]); f = N('ShaderNodeMath'); f.operation = 'FRACT'; L(a.outputs[0], f.inputs[0]); g = N('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 0.5; L(f.outputs[0], g.inputs[0]); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin(c1), 1); x.inputs[7].default_value = (*lin(c2), 1); L(g.outputs[0], x.inputs[0]); L(x.outputs[2], b.inputs['Base Color']); return m
def plage():
    """le comptoir de planches d'une paillote : la plage, la mer et les parasols derrière"""
    en_place(clair=('laque', '#eef5f3'), fonce=('laque', '#eef5f3'))
    prise('plage', '#d6efff', 0.75, net=22.0)
    if COUCHE == 'fond':
        horizon('#1f86dc', '#b9e6f8'); cumulus(-90, 390, 120, 24); cumulus(120, 395, 170, 26, 8); eau(1600, 150, 419, -3.4, '#0a7ab4', '#3fb8dc', 0.05, 0.7, 0.2); eau(1600, 116, 152, -3.2, '#1fb2cf', '#9beef4', 0.08, 0.6, 0.2)
        s = texture('sand_01', '2k', 0.02, projection='BOX', rug=0.95, teinte='#ffe9c2'); plan(900, 130, 0, 60, -4.2, m=s)
        for y, r in ((114, 1.0), (121, 0.8), (133, 0.6)): [poser(boule(random.uniform(1.6, 3.2) * r, 20), -150 + i * 3.4 + random.uniform(-1, 1), y + 1.8 * math.sin(i * .35) + random.uniform(-.6, .6), -3.2, e=(1.6, 0.7, 0.35), m=M('#ffffff', 0.7)) for i in range(90)]
        parasol(-25, 84, 30, 17, '#2f8fe0', '#fff6e6', -7); parasol(31, 98, 31, 17, '#ff6f5e', '#fff6e6', 9); palmier(-74, 170, 74, 4.6, 26); q = boite(13, 34, 0.5, 0.1); poser(q, -18, 74, -3.9, 0, 0, 12, m=rayures('#ffd23f', '#ffffff', 0.35)); b = boule(4.4, 64); poser(b, 12, 78, 0.2, m=ballon(['#ff5a4f', '#ffffff', '#ffd23f', '#ffffff', '#2f7fe0', '#ffffff']))
        for x, z in ((70, 0.0), (-150, 3.0)): V = [(x - 9, 300, -3.2), (x + 9, 300, -3.2), (x + 11, 300, 0), (x - 11, 300, 0)]; me = bpy.data.meshes.new('v'); me.from_pydata(V + [(x + 1, 299, 1.5), (x + 1, 299, 30), (x + 13, 299, 3)], [], [(0, 1, 2, 3), (4, 5, 6)]); me.update(); o = bpy.data.objects.new('v', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(matiere('voile', '#ffffff', 0.8, emission=0.5))
        soleil(50, -30, 4.0, '#fff0cf')
    else:
        planches(texture('oak_veneer_01', '2k', 1.6, projection='BOX', rug=0.7, teinte='#fff6e6')); lumiere('#fff1d2', '#cfeaff', 0.9); soleil(48, -36, 2.4, '#fff1d2')
def studio_():
    """le studio de couleur : un socle rond, un fond de papier et de grandes formes derrière ; en gris, le moteur le peint à la couleur voulue"""
    if COUCHE != 'fond': raise SystemExit
    s = neuf(L0, H0, 90, transparent=False); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 4; ciel('#ffffff', 0.42); camera(0, -D, HC, (0, 0, HC), focale=36 * D / (L0 / 100), dy=-(960 - (1330 - 100 * HC)) / L0, flou=(D - 1.0, 0.22))
    a, b, c = matiere('r0', '#d8d8d8', 0.85), matiere('r1', '#d8d8d8', 0.35, 0.4), matiere('r2', '#d8d8d8', 0.6, 0.1); mur(a, 12); q = cylindre(4.3, 1.3, 0.16, 200); poser(q, 0, 0.6, -0.65, m=b); q = cylindre(5.6, 1.3, 0.16, 200); poser(q, 0, 0.6, -1.95, m=b); q = cylindre(7.0, 12, 0.16, 200); poser(q, 0, 0.6, -8.62, m=b)
    P = [(4.4 * math.cos(R(180 * i / 60)), 9.4 + 4.4 * math.sin(R(180 * i / 60))) for i in range(61)]; cu = plaque([(0, 0, 0.1, 0.1, 0.02)], 0.1, 0.02); bpy.data.objects.remove(cu)
    for k, (ex, ep, y) in enumerate(((0, 0.7, 10.6), (1.5, 0.7, 11.2))):
        cu = bpy.data.curves.new('arche', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep / 2; cu.bevel_depth = 0.12; cu.bevel_resolution = 6; sp = cu.splines.new('POLY'); Q = [((4.4 + ex) * math.cos(R(180 * i / 60)), 9.0 + (4.4 + ex) * math.sin(R(180 * i / 60))) for i in range(61)] + [(-(4.4 + ex), -8), (4.4 + ex, -8)]; sp.points.add(len(Q) - 1); sp.use_cyclic_u = True
        for p, (x, z) in zip(sp.points, Q): p.co = (x, z, 0, 1)
        o = bpy.data.objects.new('arche', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (R(90), 0, 0); o.location = (0, y, 0); o.data.materials.append(c if k == 0 else b)
    q = boule(1.7, 96); poser(q, -5.6, 7.2, 1.0, m=b); q = boule(1.0, 96); poser(q, 5.4, 6.4, 0.6, m=c); aire(-10, -9, 15, 1700, 6, '#ffffff', (0, 2, 3)); aire(12, -10, 6, 260, 9, '#ffffff', (0, 0, 2)); s.render.image_settings.color_depth = '16'; rendre(O / 'vivant-studio.png'); E = {}
    for i, k in enumerate(REPERES): m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*k, 1); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); E[i] = m
    for ob in s.objects:
        for sl in ob.material_slots: i = int(sl.material.name[1]); sl.link = 'OBJECT'; sl.material = E[i]
    for ob in [o for o in s.objects if o.type == 'LIGHT']: ob.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.view_transform = 'Raw'; s.cycles.use_denoising = False; s.render.image_settings.color_depth = '8'; rendre(O / 'vivant-studio-r.png'); (O / 'vivant-studio.json').write_text(json.dumps({'face': [40, 200, 1080, 800]})); raise SystemExit


if __name__ == '__main__':
    for a in sys.argv[1:]:
        n, *q = a.split(':')
        for c in (q or ['fond', 'table']):
            COUCHE = c
            try: globals().get(n + '_', globals().get(n))(); rendre(O / f"{'piece' if c == 'fond' else 'table'}-{n}.png")
            except SystemExit: pass
            except Exception as e:
                import traceback; print('RATE', a, c, repr(e)[:300], traceback.format_exc()[-500:], flush=True)
