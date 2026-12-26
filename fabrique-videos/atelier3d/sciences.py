"""les lieux de « Et si… ? » : python sciences.py sol_lune recif recif:loin gorgone algue:1 algue:2 rive rive:fenetre collines plage | textures
Même usage que lieux.py ($ATELIER/lieux/<nom>.png + .json), rangés par ranger_lieux.py."""
import sys
from lieux import *
import lieux as LX
V3 = Vector
# ---- le sol de la Lune : de vrais cratères, un soleil rasant
def sol_lune():
    prise((-620, -210, 620, 470), 1.5, 80, distance=14, oeil=1.45, oeilx=0, contraste='AgX - Medium High Contrast', expo=.15); r = np.random.default_rng(4); y = np.concatenate([np.linspace(-13.2, 8, 520), np.geomspace(8.1, 120, 200)]); k = 620
    X = np.stack([np.linspace(-1, 1, k) * (6 + max(0, v + 14) * .62) for v in y]); Y = np.repeat(y[:, None], k, 1); Z = .10 * bruit2(X, Y, 3.4, 6, .5, 3) + .018 * bruit2(X, Y, .5, 5, .55, 9)
    L = [(x, yy, R_) for x, yy, R_ in zip(r.uniform(-60, 60, 900), r.uniform(-13, 90, 900), .10 + .10 * r.pareto(1.45, 900))]; L += [(-3.4, -5.5, 1.35), (2.7, -2.2, 2.1), (-1.0, 5, 2.6), (6.5, 12, 4.5), (-14, 22, 7)]
    for x, yy, R_ in L:
        R_ = min(R_, 7); d = np.hypot(X - x, (Y - yy)) * (1 + .06 * np.sin(5 * np.arctan2(Y - yy, X - x) + x)) / R_; m = d < 2.4
        if not m.any(): continue
        q = d[m]; Z[m] += R_ * (np.where(q < 1, .20 * (q * q - 1), 0) + .052 * np.exp(-((q - 1) / .24) ** 2) + np.where(q > 1, .012 * np.exp(-(q - 1) * 2.2), 0))
    m = matiere('regolithe', '#8d8b88', .98, 0, bosse=(26, .5)); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; tc = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 12; t.links.new(tc.outputs['Object'], n.inputs[0]); c = N('ShaderNodeValToRGB'); c.color_ramp.elements[0].color = (*lin('#6d6b69'), 1); c.color_ramp.elements[1].color = (*lin('#b9b6b1'), 1); c.color_ramp.elements[0].position = .3; c.color_ramp.elements[1].position = .72; t.links.new(n.outputs[0], c.inputs[0]); t.links.new(c.outputs[0], b.inputs['Base Color'])
    grille(X, Y, Z, m, 180, .3)
    for i in range(150):
        x, yy = r.uniform(-8, 8), r.uniform(-12.5, 10); R_ = .02 + .035 * r.pareto(1.7); R_ = min(R_, .34); o = boule(R_, 24 if R_ > .1 else 12); v = o.data.vertices
        for q in v: a = q.co.normalized(); q.co *= 1 + .28 * math.sin(a.x * 4 + i) * math.cos(a.y * 5 + 2 * i) + .10 * math.sin(a.z * 11 + i)
        j_, k_ = int(np.argmin(np.abs(y - yy))), 0; k_ = int(np.argmin(np.abs(X[j_] - x))); poser(o, x, yy, float(Z[j_, k_]) + R_ * .25, rz=r.uniform(0, 360), e=(1.2, 1, .75), m=m)
    ciel('#1a2550', .10); L_ = bpy.data.lights.new('s', 'SUN'); L_.energy = 5.6; L_.color = lin('#fff3e2'); L_.angle = R(.5); s = bpy.data.objects.new('s', L_); bpy.context.scene.collection.objects.link(s); s.rotation_euler = V3((-9, 3.5, 2.7)).to_track_quat('Z', 'Y').to_euler(); garder('sol-lune', sol=True)
# ---- sous l'eau
def vif(nom, c, bout=None, z0=.2, z1=1.6, rug=.62, bosse=(38, .45)):
    m = matiere(nom, c, rug, 0, sousp=.18, bosse=bosse); t = m.node_tree; N = t.nodes.new; b = t.nodes['Principled BSDF']; tc = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], s.inputs[0]); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .05; e[0].color = (*[v * .35 for v in lin(c)], 1); e[1].position = .55; e[1].color = (*lin(c), 1); q = e.new(.96); q.color = (*lin(bout or c), 1); t.links.new(s.outputs[2], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); return m
def corne(m, graine, h=1.5, tiges=6, n=4, gros=.075, ouvre=.62, plat=1.0):
    """un corail en bois de cerf"""
    r = random.Random(graine); F = []
    def va(p, d, l, w, k):
        P = [p.copy()]; q = p.copy(); e = d.copy()
        for _ in range(5): e = (e + V3((r.gauss(0, .10), r.gauss(0, .10) * plat, .07))).normalized(); q = q + e * l / 5; P.append(q.copy())
        F.append((P, [w * (1 - .30 * i / 5) for i in range(6)] if k else [w * v for v in (.7, .68, .66, .62, .52, .2)], 10))
        if k:
            for j in range(2 if r.random() < .72 else 3): a = r.random() * 6.28; va(P[-1 if j else r.choice((3, 4, 5))], (e + V3((math.cos(a), math.sin(a) * plat, .25)) * ouvre).normalized(), l * r.uniform(.68, .92), w * .74, k - 1)
    for i in range(tiges): a = 6.28 * i / tiges + r.random(); va(V3((.10 * math.cos(a), .10 * math.sin(a), 0)), V3((math.cos(a) * .6, math.sin(a) * .6 * plat, 1)).normalized(), h * r.uniform(.32, .42), gros, n)
    g = tubes(F, m); return g
def cerveau(m, R_, graine=0):
    o = boule(R_, 160)
    for v in o.data.vertices:
        a = v.co.normalized(); u = a.x * 5.2 + 1.7 * math.sin(a.y * 4 + graine) + .9 * math.sin(a.z * 7 + a.x * 3); w = a.y * 5.2 + 1.7 * math.sin(a.z * 4 + 2 + graine) + .9 * math.cos(a.x * 6); s = math.sin(u * 2.3 + 1.6 * math.sin(w * 1.7)) * math.cos(w * 1.1 + math.sin(u)); v.co *= 1 + .055 * (abs(s) ** .5) - .03
    lisse(o, 180); o.data.materials.append(m); return o
def eponge(m, graine, n=6, h=1.2):
    r = random.Random(graine); L = []
    for i in range(n):
        a = 6.28 * i / n + r.random(); d = .20 + .12 * r.random(); hh = h * r.uniform(.5, 1.0); w = .10 + .05 * r.random(); o = tourner([(w * .8, 0), (w * 1.15, hh * .4), (w * 1.05, hh * .8), (w * 1.22, hh), (w * .86, hh + .02), (w * .72, hh * .8), (w * .6, hh * .3), (0, hh * .28)], 40); poser(o, d * math.cos(a), d * math.sin(a), 0, rx=r.uniform(-9, 9), ry=r.uniform(-9, 9), m=m); lisse(o, 60); L.append(o)
    return groupe(L)
def anemone(m, graine, n=90, h=.42):
    r = random.Random(graine); F = []
    for i in range(n): a = i * 2.39996; q = math.sqrt((i + .5) / n); d = V3((math.cos(a) * q, math.sin(a) * q, .95)).normalized(); p = V3((math.cos(a) * q * .24, math.sin(a) * q * .24, .10)); c = r.random() * 6.28; P = [p + d * h * u + V3((math.cos(c), math.sin(c), 0)) * .09 * u * u + V3((0, 0, -.12 * q * u * u)) for u in (0, .3, .6, .85, 1)]; F.append((P, [.024, .024, .023, .026, .016], 8))
    return tubes(F, m)
def pierre(nom, x, y, z, taille, rz=0, c=None):
    """une vraie pierre, à la taille voulue (sa plus grande longueur)"""
    p = modele(nom, '1k', 0, 0, 0, 0, 0, 0, 1); bpy.context.view_layer.update(); B = [o.matrix_world @ V3(q) for o in p.children_recursive if o.type == 'MESH' for q in o.bound_box]; m = [min(b[i] for b in B) for i in range(3)]; M_ = [max(b[i] for b in B) for i in range(3)]; e = taille / max(M_[i] - m[i] for i in range(3)); p.scale = [e] * 3; p.rotation_euler = (0, 0, R(rz)); a, b = math.cos(R(rz)), math.sin(R(rz)); cx, cy = (m[0] + M_[0]) / 2 * e, (m[1] + M_[1]) / 2 * e; p.location = (x - cx * a + cy * b, y - cx * b - cy * a, z - m[2] * e)
    if c: teinter(p, c)
    return p
def _eau(fond='#2b8fc4', f=.95):
    ciel(fond, f); L_ = bpy.data.lights.new('s', 'SUN'); L_.energy = 3.4; L_.color = lin('#dff6ff'); L_.angle = R(9); s = bpy.data.objects.new('s', L_); bpy.context.scene.collection.objects.link(s); s.rotation_euler = V3((-3, -3.2, 8)).to_track_quat('Z', 'Y').to_euler(); aire(6, -8, 3, 300, 5, '#8fd8ff')
def recif(etat='pres'):
    loin = etat == 'loin'; prise((-620, -430, 620, 700), 1.35 if not loin else .8, 70, distance=13, oeil=1.5, oeilx=0, contraste='AgX - Medium High Contrast', expo=.25); r = random.Random(11 if loin else 6); rn = np.random.default_rng(3)
    y = np.linspace(-11.2, 12, 280); X = np.stack([np.linspace(-1, 1, 300) * (9 + max(0, v + 10) * .7) for v in y]); Y = np.repeat(y[:, None], 300, 1); f = lambda a, b: .30 * bruit2(np.atleast_2d(a), np.atleast_2d(b), 3.6, 5, .5, 5) + .045 * np.sin(b * 7 + 1.4 * np.sin(a * .8) + a * .7) * np.clip(1 - np.abs(b + 5) / 9, .2, 1)
    if not loin: grille(X, Y, f(X, Y) - .55, texture('coast_sand_01', '2k', 1.0, teinte='#fff4d8', relief=1.0), 180, .28)
    C = [vif('magenta', '#c22c6e', '#ffb3cf'), vif('orange', '#e06a14', '#ffd9a0'), vif('violet', '#6a3fc0', '#d9c2ff'), vif('jaune', '#e0aa1c', '#fff2b0'), vif('rouge', '#b8251f', '#ff9c86'), vif('turquoise', '#118f8a', '#a6fff0'), vif('rose', '#e0708f', '#ffe1ea')]; G_ = 1.65 if not loin else 1.4
    for i, (x, yy, e) in enumerate(((-4.2, .9, 2.6), (3.6, .5, 2.9), (-.6, 2.4, 3.4), (-6.0, 3.0, 3.6), (6.2, 3.2, 3.6), (1.2, -3.4, 1.1), (-2.9, -4.4, .8), (4.9, -4.6, .9)) if not loin else ((-5, 2, 4.2), (.6, 3, 4.0), (5.4, 2.4, 4.6))): pierre(('moon_rock_01', 'moon_rock_03', 'moon_rock_05', 'moon_rock_07')[i % 4], x, yy, float(f(float(x), float(yy))[0, 0]) - .55 - e * .16, e, 60 * i, '#b9b3a2')
    P = [(-5.0, -1.4), (-3.9, -.2), (-2.9, -2.6), (-1.9, -.6), (-.9, -3.0), (.1, -.8), (1.0, -2.4), (2.0, -.4), (2.9, -2.8), (3.9, -.9), (4.9, -2.0), (5.6, .4), (-5.6, .8), (-4.5, 1.8), (-2.6, 1.6), (-.8, 1.4), (1.0, 1.9), (3.0, 1.5), (4.4, 1.9), (-3.5, 3.4), (-1.4, 3.6), (1.8, 3.6), (5.2, 3.2)]
    for i, (x, yy) in enumerate(P):
        x += r.gauss(0, .2); yy += r.gauss(0, .2); z = float(f(x, yy)[0, 0]) - .62 + max(0, yy) * .16; k = (i * 5 + 2) % 7; m = C[(i * 3 + 1) % 7]; g = i % 5
        if g in (0, 3): o = corne(m, i, r.uniform(1.0, 1.7) * G_, 7, 4, r.uniform(.055, .085) * G_)
        elif g == 1: o = cerveau(m, r.uniform(.42, .72) * 1.4, i)
        elif g == 2: o = eponge(m, i, 6, r.uniform(.8, 1.5)); o.scale = [G_] * 3
        else: o = anemone(m, i, 130, r.uniform(.4, .6)); o.scale = [G_] * 3
        e_ = o.scale[0]; poser(o, x, yy, z + (.12 if g == 1 else 0), rz=r.random() * 360, e=e_)
        if not loin and i < 12:
            for j in range(4): a = r.random() * 6.28; b = cerveau(C[(i + j) % 7], r.uniform(.07, .16), i + j) if j % 2 else corne(C[(i + j) % 7], i * 9 + j, .5, 4, 2, .035); poser(b, x + .75 * math.cos(a), yy - .4 + .55 * math.sin(a), z + .04)
    if not loin:
        for i in range(60): R_ = .02 + .05 * r.random(); o = boule(R_, 14); a, b = r.uniform(-6, 6), r.uniform(-7, 1); poser(o, a, b, float(f(a, b)[0, 0]) - .55 + R_ * .4, e=(1.3, 1, .7), rz=r.random() * 360, m=matiere('galet', r.choice(('#b9a98a', '#8f8672', '#d9cdb2', '#6f6a60')), .7))
    _eau(); LX._brume_loin('#2b8fc4', .045 if not loin else .10); garder('recif' + ('' if not loin else '-loin'), sol=True)
def gorgone():
    """un éventail de mer, à part : il ondule"""
    prise((-240, -470, 240, 20), 1.5, 80, distance=14, contraste='AgX - Medium High Contrast', expo=.25); corne(vif('gorgone', '#a8327e', '#ff9ad2', bosse=(60, .3)), 8, 3.1, 6, 6, .052, .60, plat=.10); _eau(); garder('gorgone')
def algue(n='1'):
    """un bouquet de rubans"""
    prise((-110, -420, 110, 20), 1.8, 80, distance=14, contraste='AgX - Medium High Contrast', expo=.25); r = random.Random(int(n)); m = matiere('algue', '#4f8a2c' if n == '1' else '#8a6a1e', .42, .2, sousp=.25, bosse=(9, .25))
    for i in range(9):
        h = r.uniform(2.2, 4.0); a = r.uniform(-.55, .55); ph = r.random() * 6; k = 60; u = np.linspace(0, 1, k); cx = a * u * 1.1 + .16 * np.sin(u * 7 + ph) * u; cy = r.uniform(-.2, .2) + .10 * np.cos(u * 6 + ph); w = .085 * np.sin(np.clip(u * .90 + .085, 0, 1) * math.pi) ** .6; X = np.stack([cx - w, cx - w * .4, cx, cx + w * .4, cx + w], 1); on = .03 * np.sin(u * 34 + ph); Y = np.stack([cy + on, cy - .02, cy - .035, cy - .02, cy - on], 1); grille(X, Y, np.repeat((u * h)[:, None], 5, 1), m, 180, .5)
    _eau(); garder('algue-' + n)
# ---- le bord d'un lac, la nuit
def rive(etat='nuit'):
    prise((-620, -470, 620, 800), 1.2, 70, distance=14, oeil=2.1, oeilx=0); y = np.concatenate([np.linspace(-13.6, 2, 240)]); X = np.stack([np.linspace(-1, 1, 300) * (9 + max(0, v + 14) * .7) for v in y]); Y = np.repeat(y[:, None], 300, 1); g = lambda a, b: -.02 + .16 * bruit2(np.atleast_2d(a), np.atleast_2d(b), 2.8, 5, .5, 4) + .10 * np.clip(-3 - b, 0, 6) * .5 - np.clip(b + 2.2 + .8 * np.sin(a * .7 + 1) + 2.4 * np.exp(-((a - .3) / 2.2) ** 2), 0, 9) * .30 + .55 * np.exp(-((a + 2.75) / 1.9) ** 2 - ((b + 1.0) / 2.4) ** 2) + .5 * np.exp(-((a - 4.6) / 1.6) ** 2 - ((b + .8) / 2.2) ** 2); lum = etat == 'fenetre'
    Z = g(X, Y); eau = cache(plan(200, 200, 0, 0, -.42)); grille(X, Y, Z, texture('withered_grass', '2k', 1.0, teinte='#a7ad93', relief=1.4), 80, .22); ga = lambda a, b: g(a, b)[0]
    if not lum: tas_herbe(52000, (-9, 9, -11, 1.2), .40, 21, sol=ga, trou=lambda a, b: ga(a, b) < -.34); herbe(1500, (-7, 7, -4.8, .8), 1.05, 5, '#7d7a4c', sol=ga, trou=lambda a, b: np.abs(ga(a, b) + .28) > .12)
    # la petite maison de bois
    mu = BOX('wood_planks_grey', 1.2, teinte='#a08d78', relief=1.3); toit = BOX('roof_slates_02', .9, teinte='#767b86', relief=1.6); hx, hy, hz = -2.75, -.7, float(ga(np.array([-2.75]), np.array([-.7]))[0]) - .05; L = []
    for i in range(9): L.append(bloc(2.5, .10, .20, 0, -.85, .10 + i * .20, mu, .012)); L.append(bloc(.10, 1.7, .20, 1.22, 0, .10 + i * .20, mu, .012)); L.append(bloc(.10, 1.7, .20, -1.22, 0, .10 + i * .20, mu, .012))
    for i in range(6): w = 1.75 * (1 - i / 6); L.append(bloc(.10, w, .19, 1.22, 0, 1.9 + i * .17, mu, .01)); L.append(bloc(.10, w, .19, -1.22, 0, 1.9 + i * .17, mu, .01))
    for s in (-1, 1): L.append(bloc(3.0, 1.45, .08, 0, s * .55, 2.36, toit, .02, rx=s * -44))
    L.append(bloc(.36, .36, 1.2, .7, .35, 2.75, BOX('old_stone_wall_02', .5, teinte='#a8a8aa'), .03)); vi = feu('#ffb75e', 9) if lum else VITRE(); bl = BOX('painted_plaster_wall', 1.2, teinte='#c9c6bb')
    L.append(bloc(.62, .04, .62, -.55, -.91, 1.12, vi, 0)); L += [bloc(.74, .07, .07, -.55, -.93, 1.12 + d, bl, .01) for d in (-.34, .34)] + [bloc(.07, .07, .74, -.55 + d, -.93, 1.12, bl, .01) for d in (-.34, .34)] + [bloc(.03, .06, .62, -.55, -.94, 1.12, bl, 0), bloc(.62, .06, .03, -.55, -.94, 1.12, bl, 0)]; L.append(bloc(.62, .06, 1.35, .55, -.91, .72, BOX('dark_wood', .8, teinte='#8a6a52'), .015)); groupe(L, hx, hy, hz, rz=-14)
    A = modele('island_tree_01', '1k', 5.1, .2, float(ga(np.array([4.6]), np.array([.2]))[0]) - .1, 0, 0, 40, 1.0); bpy.context.view_layer.update(); P = [o.matrix_world @ V3(c) for o in A.children_recursive if o.type == 'MESH' for c in o.bound_box]; h = max(q.z for q in P) - min(q.z for q in P); print('arbre', round(h, 2), flush=True); A.scale = [3.9 / h] * 3
    if lum: ciel('#000000', 0); lampe(-2.95, -2.4, 1.0 + hz, 26, '#ffb75e', .3)
    else: lune(depuis=(7, 5, 7)); aire(-8, -10, 9, 700, 8, '#8fb0e6')
    garder('rive' + ('' if not lum else '-fenetre'), lumiere=lum, sol=True)
def collines():
    prise((-620, -330, 620, 20), .95, 60, distance=14, oeil=1.0, oeilx=0); x = np.linspace(-60, 60, 400); y = np.linspace(20, 90, 140); X, Y = np.meshgrid(x, y); g = lambda a, b: 9.5 * np.exp(-((b - 62) / 16) ** 2) * (.55 + .45 * np.sin(a * .085 + 1) + .22 * np.sin(a * .21 + 2)) + 4.2 * np.exp(-((b - 34) / 8) ** 2) * (.5 + .5 * np.sin(a * .13 + 4)) + .5 * bruit2(np.atleast_2d(a), np.atleast_2d(b), 6, 5, .55, 3) - .5; grille(X, Y, g(X, Y), texture('withered_grass', '1k', 1.0, teinte='#7d8a72', relief=1.4), 80, .12)
    m = modele('fir_tree_01', '1k', 0, 0, 0, 0, 0, 0, 1); bpy.context.view_layer.update(); P = [o.matrix_world @ V3(c) for o in m.children_recursive if o.type == 'MESH' for c in o.bound_box]; h = max(q.z for q in P) - min(q.z for q in P); r = random.Random(8)
    def ou(i):
        a, b = -38 + 76 * ((i * .618) % 1) + r.gauss(0, 1), r.uniform(24, 66); return (a, b, float(g(np.array([a]), np.array([b]))[0, 0]) - .3, r.random() * 360, (2.4 + r.random() * 2.2) / h)
    copies(m, 420, ou); lune(depuis=(7, 5, 7)); LX._brume_loin('#6f87b4', .012); garder('collines')
# ---- la plage en coupe : un bloc de sable, vu de face et un peu d'au-dessus (l'eau est dessinée dans le film)
PROFIL = lambda x: np.where(x < .32, .40, .40 + (3.70 - .40) * (lambda u: u ** 1.35)(np.clip((x - .32) / .68, 0, 1.12)))   # hauteur du sable (en unités, 4,2 de haut) selon x de 0 à 1
def plage():
    prise((-470, -420, 470, 0), 1.6, 90, distance=17, oeil=5.6, oeilx=0, contraste='AgX - Medium High Contrast', expo=.3); x = np.linspace(-.2, 1.25, 330); y = np.linspace(0, 3.0, 90); X, Y = np.meshgrid(x, y); n = .05 * bruit2(X * 9.4, Y, 1.2, 5, .5, 2) + .012 * np.sin(X * 95 + 2 * np.sin(Y * 2.2) + Y * 3); Z = PROFIL(X) + n * np.clip(Y * 6, 0, 1); sable = texture('coast_sand_01', '2k', 1.0, teinte='#f3dfb4', relief=1.1); grille((X - .5) * 9.6, Y, Z, sable, 180, .35)
    U, W = np.meshgrid(x, np.linspace(0, 1, 40)); co = matiere('coupe', '#d9bd86', .95, bosse=(60, .5)); t = co.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, 1, 3.4); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.5; no.inputs['Detail'].default_value = 8; t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs[0]); c = N('ShaderNodeValToRGB'); e = c.color_ramp.elements; e[0].position = .30; e[0].color = (*lin('#b08a52'), 1); e[1].position = .70; e[1].color = (*lin('#f0d9a6'), 1); t.links.new(no.outputs[0], c.inputs[0]); t.links.new(c.outputs[0], b.inputs['Base Color']); grille((U - .5) * 9.6, np.zeros_like(U), W * PROFIL(U), co, 0, .3)
    r = random.Random(3)
    for i in range(46): q = r.uniform(.05, .97); d = r.uniform(.15, 2.8); R_ = r.uniform(.02, .055); o = boule(R_, 16); poser(o, (q - .5) * 9.6, d, float(PROFIL(np.array(q))) + R_ * .3, e=(1.4, 1, .6), rz=r.random() * 360, m=matiere('g', r.choice(('#8f8672', '#c9bfa8', '#6f7278', '#e9dfcc')), .6))
    for q, d, c in ((.70, .7, '#e0622c'), (.88, 1.5, '#d8a13a')): et = []; [et.append(([V3((0, 0, .03)), V3((.10 * math.cos(a), .10 * math.sin(a), .035)), V3((.22 * math.cos(a), .22 * math.sin(a), .012))], [.052, .042, .014], 10)) for a in [k * 6.2832 / 5 + q for k in range(5)]]; o = tubes(et, matiere('etoile', c, .7, bosse=(70, .5))); u = (3.70 - .40) * 1.35 / .68 * ((q - .32) / .68) ** .35 / 9.6; poser(o, (q - .5) * 9.6, d, float(PROFIL(np.array(q))) + .02, ry=-math.degrees(math.atan(u)))
    ciel('#bfe0ff', .9); L_ = bpy.data.lights.new('s', 'SUN'); L_.energy = 3.2; L_.color = lin('#fff1d8'); L_.angle = R(3); s = bpy.data.objects.new('s', L_); bpy.context.scene.collection.objects.link(s); s.rotation_euler = V3((-5, -6, 7)).to_track_quat('Z', 'Y').to_euler(); garder('plage')
def textures():
    """quatre matières du sol, en gris, sans couture : elles prennent la couleur de la couche"""
    from PIL import Image; import atelier, pathlib; S = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public/objets'
    for n, i in (('terre', 'brown_mud_leaves_01'), ('roche', 'rock_face_03'), ('lave', 'aerial_rocks_02'), ('metal', 'rusty_metal_02')): m = atelier.texture(i, '1k', 1.0); f = [q for q in m.node_tree.nodes if q.type == 'TEX_IMAGE'][0].image.filepath; im = Image.open(bpy.path.abspath(f)).convert('L').resize((512, 512), Image.LANCZOS); a = np.asarray(im).astype(np.float32); a = np.clip((a - a.mean()) / (a.std() + 1e-3) * 38 + 168, 0, 255); Image.fromarray(a.astype(np.uint8)).save(S / f'tex-{n}.webp', quality=62, method=6); print('RENDU tex-' + n, flush=True)
if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q.split(':')[0]](*q.split(':')[1:])
        except Exception as e: import traceback; print('RATE', q, repr(e)[:200], traceback.format_exc()[-600:], flush=True)
