"""Film 2, « Le coffre » : un casse, la nuit. Une porte ronde en acier, quatre serrures, et derrière : tes soirées."""
from film3d import *
import coffre_plans as CP
D_ = CP.D; SER = CP.SERRURES
def acier(nom='acier', c='#8d949c', rug=.26, bosse=(1400, .05)): return matiere(nom, c, rug, metal=1.0, bosse=bosse)
def rond(o, y=0, x=0, z=0): o.rotation_euler = (R(90), 0, 0); o.location = (x, y, z); return o   # un objet tourné, face vers nous (-y)
def mur(r=5.0, l=17.0, h=24.0, m=None, n=96):
    """le mur d'acier, percé d'un rond"""
    V, F_ = [], []
    for i in range(n):
        a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a); k = min(l / max(1e-6, abs(c)), h / max(1e-6, abs(s))); V += [(r * c, 0, r * s), (k * c, 0, k * s)]
    F_ = [[2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1] for i in range(n)]; me = bpy.data.meshes.new('mur'); me.from_pydata(V, [], F_); return objet('mur', me, m)
def ecrit(t, taille, m, x=0, y=0, z=0, police='Oswald', ep=.03, biseau=.012, serre=1.05): o = mot(t, police, ep, biseau, taille, serre); o.data.materials.clear(); o.data.materials.append(m); o.rotation_euler = (R(90), 0, 0); o.location = (x, y, z); return o
def coffre(salon=False):
    """la porte et son mur ; rend la charnière, le volant, les cadrans et les barres"""
    sc = bpy.context.scene; ac, som, br, noir = acier(), acier('sombre', '#3a3f47', .38, (900, .08)), acier('chrome', '#d7dbe0', .10, None), matiere('noir', '#0c0d10', .45); jau = matiere('jaune', '#ffcb2e', .35, vernis=.5)
    w = mur(m=som); [setattr(q, 'location', (x, -.0, z)) for q in ()]; g = matiere('joint', '#14161a', .5, metal=.8)
    for x in (-7.8, 7.8): b = arrondi(.16, 48, .10, .04, .02, g); b.rotation_euler.x = R(90); b.location = (x, -.02, 0)
    for z in (-8.6, 9.6): b = arrondi(34, .16, .10, .04, .02, g); b.rotation_euler.x = R(90); b.location = (0, -.02, z)
    cad = rond(brut(tourner([(4.95, -.9), (4.95, .55), (5.10, .72), (6.05, .72), (6.25, .50), (6.25, 0)]), ac)); me = boule(.15, 24).data; bpy.data.objects.remove(bpy.context.object)
    for i in range(28): a = 2 * math.pi * i / 28; o = objet('rivet', me, br); o.location = (5.58 * math.cos(a), -.72, 5.58 * math.sin(a)); o.scale = (1, .55, 1)
    ch = vide(-5.0, .2, 0); P = vide(5.0, -.2, 0); P.parent = ch
    porte = rond(brut(tourner([(0, .9), (1.55, .9), (1.66, .80), (1.66, .60), (3.72, .60), (3.82, .50), (3.82, .30), (4.55, .30), (4.72, .12), (4.86, .12), (4.86, -1.5), (4.3, -1.9), (0, -1.9)]), ac)); O = [porte]
    for r, y in ((2.0, -.60), (3.55, -.60), (4.2, -.30)): O.append(rond(brut(tore(r, .035), g), y))
    for i in range(20): a = 2 * math.pi * (i + .5) / 20; o = objet('rivet', me, br); o.location = (4.2 * math.cos(a), -.32, 4.2 * math.sin(a)); o.scale = (.8, .5, .8); O.append(o)
    v = vide(0, -2.0, 0); W = [rond(brut(tore(1.22, .13), br)), brut(boule(.42, 48), br)]
    for i in range(5):
        a = 2 * math.pi * i / 5 + .3; o = brut(cylindre(.085, 1.75, .02, 32), br); o.rotation_euler = (0, a, 0); o.location = (math.sin(a) * .87, 0, math.cos(a) * .87); q = brut(boule(.19, 32), jau); q.location = (math.sin(a) * 1.82, 0, math.cos(a) * 1.82); W += [o, q]
    ax = rond(brut(cylindre(.24, 1.3, .03, 48), ac), .6); W.append(ax); attacher(W, v); O.append(v); C = []
    for i, (n, x, z) in enumerate(SER):
        O.append(rond(brut(tourner([(0, .16), (.60, .16), (.68, .10), (.70, 0), (0, 0)]), noir), -.60, x, z)); k = vide(x, -.80, z); cy = rond(brut(cylindre(.42, .34, .04, 64), br)); L = [cy]
        for j in range(24): a = 2 * math.pi * j / 24; e = arrondi(.035, .30, .05, .01, .004, som); e.rotation_euler = (0, a, 0); e.location = (.42 * math.sin(a), 0, .42 * math.cos(a)); L.append(e)
        t = arrondi(.07, .26, .03, .02, .006, jau); t.rotation_euler = (R(90), 0, 0); t.location = (0, -.18, .22); L.append(t); attacher(L, k); C.append(k); O.append(k)
        for j in range(12): a = 2 * math.pi * j / 12; e = arrondi(.022, .09, .01, .005, .002, matiere('tr', '#e9edf2', .4)); e.rotation_euler = (R(90), a, 0); e.location = (x + .54 * math.sin(a), -.765, z + .54 * math.cos(a)); O.append(e)
        pl = arrondi(2.05, .62, .07, .09, .02, noir); pl.rotation_euler.x = R(90); pl.location = (x, -.60, z - 1.0); O += [pl, ecrit(n, .47, matiere('gravé', '#ffcb2e', .4, emission=.25), x, -.69, z - 1.0)]
        bz = rond(brut(tourner([(.10, .12), (.15, .12), (.17, .08), (.17, 0)]), br), -.62, x + .62, z + .62); le = panneau(.22, .22, matiere('led', '#1a0504', .2, vernis=1), .11); le.location = (x + .62, -.705, z + .62); O += [bz, le]; SUIVIS[f'led{i}'] = le
    attacher(O, P); pq = arrondi(6.6, 1.55, .16, .18, .05, noir); pq.rotation_euler.x = R(90); pq.location = (0, -.08, 7.55); lt = matiere('lettres', '#ffcb2e', .3, vernis=.6, emission=.35); ecrit('TES SOIRÉES', 1.12, lt, 0, -.26, 7.53, ep=.05, biseau=.02)
    for x in (-3.02, 3.02): o = objet('vis', me, br); o.location = (x, -.26, 7.55); o.scale = (.9, .5, .9)
    if salon: decor_salon()
    return ch, v, C
def nuit(cle=1.0, chaud=1.0):
    ambiance('bank_vault', .30, 30, '1k'); aire(-13, -15, 8, 2600 * cle, 9, '#8fb8ff', (0, 0, 1), taille_y=16, forme='RECTANGLE'); aire(13, -9, -7, 900 * chaud, 4, '#ff8a4a', (0, 0, -1), taille_y=12, forme='RECTANGLE'); aire(0, -6, 15, 900 * cle, 12, '#a9ccff', (0, 0, 3), taille_y=3, forme='RECTANGLE'); aire(0, -20, 3, 420 * cle, 7, '#dfe9ff', (0, 0, 0))
def cadrer(c, nom, t): p, v, f, net, o = CP.CAM[nom](t); viser(c, p, v, f, net, o)
def fixe(nom, **k):
    nuit(**k); ch, v, C = coffre(); c = camera(0, -9, 1.2); return ch, v, C, c
def entree(): ch, v, C, c = fixe('entree'); return lambda t: cadrer(c, 'entree', t)
def note():
    """un mot laissé par le voleur, tenu par un aimant sur le volant"""
    ch, v, C, c = fixe('note', cle=.8); f = TMP / 'note.png'; im = Image.new('RGB', (900, 900), '#ffe267'); d = ImageDraw.Draw(im); p = ImageFont.truetype(str(next(POLICES.glob('CaveatBrush*'))), 122); q = ImageFont.truetype(str(next(POLICES.glob('CaveatBrush*'))), 92)
    for i, (l, y, po) in enumerate((('Je garde', 210, p), ('tes soirées !', 335, p), ('Signé :', 540, q), ('le montage vidéo', 650, q))): d.text((450, y), l, font=po, fill='#16204a', anchor='mm')
    im.save(f); m = matiere('papier', '#ffffff', .8); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(f)); t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    n = 14; V = []; F_ = []; me = bpy.data.meshes.new('note')
    for j in range(n + 1):
        for k in range(n + 1): u, w = k / n - .5, j / n - .5; V.append((u * 2.5, -.10 - .55 * max(0, .5 - (w + .5)) ** 2 * (1 + .8 * u), w * 2.5))
    for j in range(n):
        for k in range(n): a = j * (n + 1) + k; F_.append([a, a + 1, a + n + 2, a + n + 1])
    me.from_pydata(V, [], F_); uv = me.uv_layers.new()
    for l in me.loops: q_ = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (q_.x / 2.5 + .5, q_.z / 2.5 + .5)
    for p_ in me.polygons: p_.use_smooth = True
    o = objet('note', me, m); o.location = (.15, -2.35, .1); o.rotation_euler = (0, R(-5), 0); a = rond(brut(cylindre(.20, .14, .03, 48), matiere('aimant', '#e2333f', .25, vernis=.8)), -2.55, .22, 1.12); return lambda t: cadrer(c, 'note', t)
def serrures(): ch, v, C, c = fixe('serrures'); return lambda t: cadrer(c, 'serrures', t)
def gros(i):
    def fn():
        """tout près d'une serrure ; le cadran tourne pendant le deuxième passage (les « clics »)"""
        ch, v, C, c = fixe('gros', cle=.75)
        def a(t): cadrer(c, f'gros{i}', t); C[i].rotation_euler = (0, R(CP.cadran(i, t)), 0)
        return a
    return fn
def horloge():
    nuit(1.4); mur(.01, m=acier('sombre', '#3a3f47', .38, (900, .08))); g = acier('chrome', '#d7dbe0', .12, None); rond(brut(tourner([(2.45, 0), (2.45, .55), (2.55, .66), (2.78, .66), (2.90, .5), (2.90, 0)]), g)); f = panneau(4.92, 4.92, None, 2.45); ecran_suivi('cadran', f, None, .4); f.location = (0, -.30, 0); c = camera(0, -9, 1.2); return lambda t: cadrer(c, 'horloge', t)
def equipe():
    """le complice : un ordinateur branché sur la serrure, un bandeau de voleur sur les yeux"""
    ch, v, C, c = fixe('equipe', cle=.9); p, m, e = ordinateur(None, 104); im = Image.new('RGB', (480, 300), '#05070f'); d = ImageDraw.Draw(im); [d.ellipse([x - 58, 86, x + 58, 214], fill='#ffc21f') for x in (144, 336)]; f = TMP / 'r.png'; im.save(f); ecran_suivi('portable', e, f, 2.2); p.scale = (1.5, 1.5, 1.5); p.location = (0, -10.5, -3.0); p.rotation_euler.z = R(5)
    ta = arrondi(9, 5, .25, .3, .05, acier('table', '#4a5059', .34)); ta.location = (0, -10.3, -3.13); aire(-1, -14, 2.4, 60, 2, '#cfe0ff', (0, -10.4, -2)); aire(3.5, -8, 1.5, 90, 1.2, '#ff9a55', (0, -10.4, -1.5))
    for (x0, x1, z1, co) in ((-1.5, SER[2][1], SER[2][2], '#e2333f'), (-.9, SER[0][1], SER[0][2], '#ffcb2e'), (.9, SER[1][1], SER[1][2], '#39c0ff'), (1.5, SER[3][1], SER[3][2], '#5fe08a')):   # quatre fils, un par serrure
        cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .055; cu.bevel_resolution = 6; s = cu.splines.new('BEZIER'); s.bezier_points.add(2)
        for b, q in zip(s.bezier_points, ((x0, -9.0, -2.86), ((x0 + x1) / 2 * 1.3, -5.5, -4.2), (x1, -.9, z1))): b.co = q; b.handle_left_type = b.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('fil', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(matiere('fil', co, .4, vernis=.3))
    return lambda t: cadrer(c, 'equipe', t)
def canape(y=14.6, sol=-4.9, c='#33549c', cc='#ffcb2e'):
    """un canapé rond et moelleux, tout en tissu"""
    ti = matiere('tissu', c, .92, bosse=(260, .22)); tf = matiere('tissu2', '#2a4684', .92, bosse=(260, .22)); g = lambda l, p, h, r, b, x, yy, z, m=ti, rx=0, rz=0: setattr(arrondi(l, p, h, r, b, m, 8), 'matrix_world', Matrix.Translation((x, yy, z)) @ Euler((R(rx), 0, R(rz))).to_matrix().to_4x4())
    g(9.4, 4.8, 1.5, .6, .30, 0, y - .3, sol + .25, tf)
    for x in (-2.95, 0, 2.95): g(2.90, 4.3, 1.10, .55, .42, x, y - .65, sol + 1.40); g(2.86, 2.55, 1.05, .6, .44, x, y + 1.05, sol + 2.35, ti, 78)
    for s in (-1, 1): g(1.45, 5.2, 3.3, .60, .55, s * 5.15, y - .35, sol + .25, tf)
    g(1.9, 1.9, .55, .5, .27, -3.7, y + .15, sol + 2.75, matiere('coussin', cc, .9, bosse=(260, .2)), 66, 12); g(1.8, 1.8, .55, .5, .27, 3.9, y + .15, sol + 2.75, matiere('coussin2', '#f3efe6', .9, bosse=(260, .2)), 66, -14)
def decor_salon():
    """derrière la porte : un petit salon tout chaud"""
    s = plan(26, 22, 0, 12.0, -4.92, m=matiere('tapis', '#d9b98c', .95)); m = matiere('murchaud', '#c98f63', .9); f = plan(26, 18, 0, 19, 2, 90, m=m); [plan(22, 18, x, 11, 2, 90, 0, 90, m) for x in (-9, 9)]; plan(26, 22, 0, 11.5, 9, 180, m=m)
    canape(); aire(0, 9, 8, 1500, 5, '#ffd9ab', (0, 14, -4)); ponctuelle(6.2, 15, 1.2, 420, '#ffb566', .5); b = brut(boule(1.0, 48), emission('lampe', '#ffd9a0', 7)); b.location = (6.2, 15, 1.2); pi = brut(cylindre(.09, 6, .02, 24), matiere('pied', '#20222a', .3, metal=1)); pi.location = (6.2, 15, -2)
    so = matiere('rouge', '#d8323e', .5); bl = matiere('blanc', '#fff6e6', .6); g = random.Random(5); q = brut(tourner([(0, 0), (.62, 0), (.88, 1.7), (.84, 1.7), (.60, .06), (0, .06)], 64), so); q.location = (-1.85, 12.7, -2.42)
    for k in range(70): a, r = g.uniform(0, 6.28), .78 * math.sqrt(g.random()); u = brut(boule(g.uniform(.10, .16), 10), bl); u.location = (-1.85 + r * math.cos(a), 12.7 + r * math.sin(a), -2.42 + 1.66 + .28 * (1 - r) + g.uniform(-.04, .08))
    for k in range(17): x = -8 + k; u = brut(boule(.13, 16), emission('guirlande', ('#ffe08a', '#ff9f5a', '#ffd0a0')[k % 3], 14)); u.location = (x, 18.6, 6.6 - 1.3 * math.sin(math.pi * ((x + 8) % 8) / 8))
def ouverture():
    """le volant tourne, la porte pivote, et la lumière chaude sort"""
    nuit(.8, .5); ch, v, C = coffre(True); c = camera(0, -9, 1.2)
    def a(t): cadrer(c, 'ouverture', t); v.rotation_euler = (0, R(CP.volant(t)), 0); ch.rotation_euler = (0, 0, R(-CP.porte(t)))
    return a
def salon():
    """dedans : l'ordinateur sur le canapé, avec le pop-corn, tout content"""
    ambiance('bank_vault', .30, 30, '1k'); decor_salon(); p, m, e = ordinateur(None, 106); im = Image.new('RGB', (480, 300), '#0c1132'); ImageDraw.Draw(im).rounded_rectangle([160, 70, 320, 230], 36, fill='#ffcb2e'); f = TMP / 'r.png'; im.save(f); ecran_suivi('portable', e, f, 1.4); p.scale = (1.5, 1.5, 1.5); p.location = (1.5, 12.35, -2.42); p.rotation_euler.z = R(-6); aire(-3, 6, 3, 260, 3, '#ffe2bd', (0, 13, -1.5)); c = camera(0, -9, 1.2); return lambda t: cadrer(c, 'salon', t)
PRISES = {n: (globals()[n] if n in globals() else gros(int(n[-1])), D_[n] if n in D_ else CP.DG[n], CP.images(n)) for n in ('entree', 'note', 'serrures', 'gros0', 'gros1', 'gros2', 'gros3', 'horloge', 'equipe', 'ouverture', 'salon')}
if __name__ == '__main__': lancer(PRISES, detoure=True)
