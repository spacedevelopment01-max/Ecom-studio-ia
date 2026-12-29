"""Film 8, « La météo » : lundi le désert, mercredi le brouillard, dimanche la flemme ; puis Clap se lève comme un soleil et il pleut des vidéos."""
from objets import *
import meteo_plans as MP
def cadrer(c, n, t): p, v, f, net, o = MP.CAM[n](t); viser(c, p, v, f, net, o)
def fixer(o):
    """le résultat des outils devient la vraie forme"""
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; return o
def nuage(l=3.0, h=1.5, g=1, m='nuage'):
    """un nuage bien rond, à fond plat"""
    if 'nuage' not in M: M['nuage'] = matiere('nuage', '#f7f9ff', .95, sousp=.12); b = M['nuage'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (.55, .74, 1, 1); b.inputs['Emission Strength'].default_value = .16; M['gris'] = matiere('gris', '#8f9ab4', .95, sousp=.10)
    r = random.Random(g); S_ = []; n = 7
    for i in range(n): u = (i + .5) / n * 2 - 1; q = h * (.24 + .24 * (1 - u * u)) * r.uniform(.88, 1.12); S_.append((u * l * .42, r.uniform(-.12, .12) * h, q * .9, q))
    for i in range(6): x = r.uniform(-.27, .27) * l; S_.append((x, r.uniform(-.22, .22) * h, h * r.uniform(.45, .70) * (1 - abs(x) / (l * .75)), h * r.uniform(.24, .34)))
    B = []
    for x, y, z, q in S_: b = boule(q, 24); b.location = (x, y, z); B.append(b)
    bpy.context.view_layer.update(); V, F = [], []
    for b in B: d = len(V); V += [tuple(b.matrix_world @ v.co) for v in b.data.vertices]; F += [[d + i for i in f.vertices] for f in b.data.polygons]; bpy.data.objects.remove(b)
    me = bpy.data.meshes.new('nuage'); me.from_pydata(V, [], F); o = objet('nuage', me); a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = h * .035; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 5; fixer(o); b_ = .10 * h
    for v in o.data.vertices:
        if v.co.z < 2 * b_: v.co.z = b_ + max(0, v.co.z) ** 2 / (4 * b_)
    o.data.materials.clear(); o.data.materials.append(ma(m)); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; return o
CIEL = 'kloofendal_48d_partly_cloudy_puresky'
def ciel(force=1.0, regard=None, loin=True, soleil_=4.2):
    """le grand ciel de jour, et des nuages au loin"""
    regard = MP.REGARD if regard is None else regard; lieu(CIEL, regard, force, '4k', 0); soleil((-.55, .75, -.80), soleil_, '#fff0d2', 2.5); aire(-7, -13, 7, 900, 6, '#dcebff', (0, 0, 2))
    if loin:
        for i, (x, y, z, l) in enumerate(((-9, 14, 5.6, 7), (10, 18, 8.0, 9), (-14, 26, 12, 12), (4, 30, 1.0, 12), (13, 12, -2.6, 7), (-10, 10, -4.0, 8), (2, 16, -6.5, 10), (-3, 24, 15.5, 9))): o = nuage(l, l * .42, 20 + i); o.location = (x, y, z)
def ile(r=4.0, dessus='#4fae3c', roche=('#5b6078', '#787f9a', '#4a4e66'), bosse=.35, prof=3.6, g=1, m=None):
    """une île qui flotte ; rend (parent, hauteur du sol en un point)"""
    B = bruit(300, 5, g); lit = lambda x, y, e: float(cv2.remap(B, np.array([[x * e + 150]], np.float32), np.array([[y * e + 150]], np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)[0, 0]) - .5
    bord = lambda a: r * (1 + .42 * lit(math.cos(a) * 14, math.sin(a) * 14, 1)); na, nr = 120, 24
    def haut(x, y): d = min(1, math.hypot(x, y) / bord(math.atan2(y, x))); return bosse * 2 * lit(x, y, 11) * (1 - d ** 4) - .10 * d ** 6
    V, F = [(0, 0, haut(0, 0))], []
    for k in range(1, nr + 4):
        for j in range(na):
            a = 2 * math.pi * j / na; e = bord(a)
            if k <= nr: q = e * k / nr; V.append((q * math.cos(a), q * math.sin(a), haut(q * math.cos(a), q * math.sin(a))))
            else: w = (k - nr) / 3; q = e * (1 + .05 * math.sin(w * math.pi)); V.append((q * math.cos(a), q * math.sin(a), -.10 - (.42 + .30 * lit(j * 3.1, 7, 3)) * w))
    F = [(0, 1 + j, 1 + (j + 1) % na) for j in range(na)] + [(1 + (k - 1) * na + j, 1 + k * na + j, 1 + k * na + (j + 1) % na, 1 + (k - 1) * na + (j + 1) % na) for k in range(1, nr + 3) for j in range(na)]
    me = bpy.data.meshes.new('ile'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]; o = objet('ile', me, m or matiere('dessus', dessus, .9, bosse=(16, .6))); V, F = [], []; nk = 26
    for k in range(nk + 1):
        w = k / nk
        for j in range(na): a = 2 * math.pi * j / na; c = lit(math.cos(a) * 26, math.sin(a) * 26 + w * 40, 1.0); q = bord(a) * .985 * max(.0, 1 - w ** 1.5) ** .8 * (1 + .55 * c * w + .10 * math.sin(w * 22 + a * 2) * (1 - w)); V.append((q * math.cos(a), q * math.sin(a), -.28 - prof * w * (1 + .5 * c)))
    F = [(k * na + j, (k + 1) * na + j, (k + 1) * na + (j + 1) % na, k * na + (j + 1) % na) for k in range(nk) for j in range(na)]; me = bpy.data.meshes.new('roche'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]
    mr = matiere('roche', roche[0], .9, bosse=(2.2, .9)); t = mr.node_tree; b = t.nodes['Principled BSDF']; c = t.nodes.new('ShaderNodeTexCoord'); w = t.nodes.new('ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = .55; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 4; t.links.new(c.outputs['Object'], w.inputs['Vector']); ra = t.nodes.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].color = coul(roche[0]); ra.color_ramp.elements[1].color = coul(roche[1]); e = ra.color_ramp.elements.new(.45); e.color = coul(roche[2]); t.links.new(w.outputs[0], ra.inputs[0]); t.links.new(ra.outputs[0], b.inputs['Base Color'])
    return groupe([o, objet('roche', me, mr)]), haut
def coul(h): h = h.lstrip('#'); return (*[(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)], 1)
def herbe(haut, r, n, coul_, g=1, taille=.30):
    """des brins d'herbe, tous dans un seul objet"""
    q = random.Random(g); V, F = [], []
    for _ in range(n): a, d = q.uniform(0, 6.283), r * q.random() ** .5; x, y = d * math.cos(a), d * math.sin(a); z = haut(x, y); b = q.uniform(0, 3.14); h = taille * q.uniform(.6, 1.3); w = .022; i = len(V); V += [(x - w * math.cos(b), y - w * math.sin(b), z - .02), (x + w * math.cos(b), y + w * math.sin(b), z - .02), (x + q.uniform(-.09, .09), y + q.uniform(-.09, .09), z + h)]; F.append((i, i + 1, i + 2))
    me = bpy.data.meshes.new('herbe'); me.from_pydata(V, [], F); return objet('herbe', me, matiere('brin', coul_, .7, sousp=.03))
def craquele():
    """une terre sèche, toute fendillée"""
    m = matiere('sec', '#e8b877', .92); t = m.node_tree; b = t.nodes['Principled BSDF']; c = t.nodes.new('ShaderNodeTexCoord'); v = t.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 1.7; no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 3; mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'ADD'; sc = t.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = .22; t.links.new(c.outputs['Object'], no.inputs['Vector']); t.links.new(no.outputs['Color'], sc.inputs[0]); t.links.new(c.outputs['Object'], mx.inputs[0]); t.links.new(sc.outputs[0], mx.inputs[1]); t.links.new(mx.outputs[0], v.inputs['Vector'])
    ra = t.nodes.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].color = coul('#6e3a2c'); ra.color_ramp.elements[1].position = .055; ra.color_ramp.elements[1].color = coul('#f0bf80'); t.links.new(v.outputs[0], ra.inputs[0]); t.links.new(ra.outputs[0], b.inputs['Base Color']); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .9; bu.inputs['Distance'].default_value = .12; r2 = t.nodes.new('ShaderNodeMapRange'); r2.inputs['From Max'].default_value = .10; t.links.new(v.outputs[0], r2.inputs[0]); t.links.new(r2.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal']); return m
def lettres(t, taille, m='blanc', ep=.34): return ecrit(t, taille, m, police='Lilita', ep=ep, biseau=.05)
def astre(e=1.0, m=None):
    """le soleil, avec ses rayons et ses yeux ; rend (parent, couronne, yeux)"""
    p = vide(); m = m or matiere('soleil', '#ffc21f', .45, vernis=.3, sousp=.1, emission=.55); a = matiere('rayon', '#ff9d1e', .45, sousp=.1, emission=.45); d = rond(1.25, 0, 0, 0, m, 64); d.parent = p; c = vide(); c.parent = p
    for i in range(14): q = 2 * math.pi * i / 14; o = brut(cylindre(.20, .78 if i % 2 else .56, .05, 24, .03), a); o.location = (1.72 * math.sin(q), .15, 1.72 * math.cos(q)); o.rotation_euler = (0, q, 0); o.parent = c
    Y = yeux(p, 0, -1.02, .22, .30, .36, (0, 0), .35, m, 16); b = brut(tore(.42, .055), ma('noir')); b.rotation_euler = (R(90 - 12), 0, 0); b.scale = (1, .55, 1); b.location = (0, -1.13, -.42); b.parent = p; p.scale = (e, e, e); return p, c, Y
def cactus(e=1.0):
    m = matiere('cactus', '#2f8f4e', .55, sousp=.05, bosse=(40, .2)); O = []
    def bras(P, r):
        o = tournee([(0, 0), (r * .9, .02), (r, .3), (r, P - r), (r * .8, P - r * .4), (r * .4, P - .06), (0, P)], m, 60)
        for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); k = 1 + .10 * math.cos(a * 10); v.co.x *= k; v.co.y *= k
        return o
    O.append(bras(2.7, .38))
    for s, z, h in ((-1, 1.0, 1.0), (1, 1.45, .8)): c = bras(.62, .22); c.location = (s * .25, 0, z); c.rotation_euler = (0, R(s * 90), 0); d = bras(h, .22); d.location = (s * .85, 0, z - .06); O += [c, d]
    O.append(rond(.15, 0, 0, 2.76, 'rouge', 20)); return groupe(O, e=e)
def titre():
    ciel(); ile_, h = ile(3.4, '#58b843', g=5, bosse=.3, prof=3.0); H_ = herbe(h, 3.2, 2600, '#58b843'); H_.parent = ile_; ile_.location = (0, .6, -.6); L_ = [lettres(t, s, m, .42) for t, s, m in (('LA MÉTÉO', 2.10, 'nuit'), ('DE TES', 1.10, 'jaune'), ('VIDÉOS', 2.35, 'rouge'))]
    for o, z in zip(L_, (4.45, 2.80, .98)): o.location = (0, 0, z)
    s, co, Y = astre(1.0); n1, n2 = nuage(3.4, 1.7, 3), nuage(2.8, 1.4, 4); c = camera(0, -17, 2)
    def a(t):
        cadrer(c, 'titre', t); s.location = (1.75, 1.9, 6.55 + .10 * math.sin(t * 2)); co.rotation_euler.y = t * .7; regler_yeux(Y, (-.3 + .5 * t / 2, -.35), .10, 0); n1.location = (-2.7 - .10 * t, -1.6, -1.35); n2.location = (2.9 + .12 * t, -1.2, -1.1); ile_.location.z = -.6 + .05 * math.sin(t * 1.8)
        for i, o in enumerate(L_): q = max(0, t * 1.0 + .32 - i * .10); o.scale = (1, 1, 1) if q > .9 else (lambda k: (k, k, k))(max(.86, ressort(q, 11, 7)))
    return a
def jour(nom, y=-2.3, z=.0, taille=1.45, m='blanc'): o = lettres(nom, taille, m); o.location = (0, y, z); return o
def lundi():
    """la sécheresse : l'idée a fané"""
    import personnages as E
    ciel(); p, h = ile(4.0, roche=('#a8605a', '#c98a76', '#7f4550'), g=2, bosse=.45, m=craquele()); O = []; k1, k2 = cactus(1.0), cactus(.62); k1.location = (-2.55, 1.2, h(-2.55, 1.2) - .05); k2.location = (2.75, 1.7, h(2.75, 1.7) - .05); k2.rotation_euler.z = R(160); O += [k1, k2]
    v = matiere('tige', '#7b8a4a', .7); T_ = vide(.25, -.2, h(.25, -.2) - .05); f = fil([(0, 0, 0), (-.10, 0, 1.1), (.05, 0, 2.2), (.55, 0, 2.95), (1.15, 0, 2.85), (1.42, 0, 2.35)], .085, v); f.parent = T_; b, Y = E.la_panne(); b.scale = (.40,) * 3; b.rotation_euler = (0, R(168), 0); b.location = (1.45, 0, 2.42); b.parent = T_
    for x, z, a in ((-.05, 1.15, 200), (.0, 1.7, -20)): l = tournee([(0, 0), (.16, .22), (.20, .45), (.10, .75), (0, .9)], v, 24); l.scale = (1, .18, 1); l.rotation_euler = (0, R(a), 0); l.location = (x, 0, z); l.parent = T_
    O.append(T_); r = random.Random(5)
    for i in range(16): a, d = r.uniform(0, 6.28), r.uniform(1.6, 3.5); x, y = d * math.cos(a), d * math.sin(a); q = r.uniform(.07, .22); s = rond(q, x, y, h(x, y) + q * .3, 'caillou' if 'caillou' in M else M.setdefault('caillou', matiere('caillou', '#c98f74', .9, bosse=(5, .8))), 12); s.scale = (1.3, 1, .7); O.append(s)
    j = jour('LUNDI', -2.9, h(0, -2.9) + .62, 1.95, 'rouge'); O.append(j); attacher(O, p); s, co, Ys = astre(1.35); c = camera(0, -14, 4)
    def a(t): cadrer(c, 'lundi', t); s.location = (-2.1, 3.2, 6.5 + .10 * math.sin(t * 2.2)); s.scale = (1.35 * (1 + .02 * math.sin(t * 9)),) * 3; co.rotation_euler.y = t * .8; regler_yeux(Ys, (.55, -.6), .38, 18); regler_yeux(Y, (.1, .3), .45, -20); b.rotation_euler = (0, R(168 + 5 * math.sin(t * 2.4)), 0); p.location.z = .06 * math.sin(t * 1.7)
    return a
def mercredi():
    """le brouillard : les morceaux du montage, perdus dans la brume"""
    ciel(.62, None, True, 1.0); p, h = ile(4.0, '#4d9a58', g=8, bosse=.5); O = [herbe(h, 3.8, 3000, '#4d9a58', 2)]
    for i, (x, y, l, z, m) in enumerate(((-2.7, 1.5, .95, 3.4, 'nuit'), (-1.45, 2.2, .85, 4.6, 'jaune'), (1.55, 2.0, .95, 4.0, 'rouge'), (2.75, 1.0, .85, 2.7, 'vert'), (-2.9, -.6, .8, 1.7, 'rouge'), (2.6, -.9, .8, 1.5, 'jaune'))): O.append(bloc(l, .8, z, x, y, h(x, y) - .15, m, .14, .06, rz=8 * math.sin(i * 7), ry=4 * math.sin(i * 5))); O += [bloc(.12, .05, .30, x - l * .28 + q * l * .28, y - .42, h(x, y) + z * .55 + .22 * math.sin(q * 2.1 + i), 'blanc', .03, .01) for q in range(3)]
    k, br = montage(); k.scale = (1.55,) * 3; k.location = (-.15, -.4, h(-.15, -.4)); k.rotation_euler = (0, R(-5), R(-10)); O.append(k); O.append(jour('MERCREDI', -2.9, h(0, -2.9) + .52, 1.50, 'jaune')); attacher(O, p); n = nuage(6.6, 2.7, 11, 'gris'); Y = yeux(n, -.1, -1.02, 1.05, .33, .42, (0, 0), .45, 'gris', -14); c = camera(0, -14, 4)
    def a(t): cadrer(c, 'mercredi', t); n.location = (.35 - .5 * t / 2.5, .8, 4.75 + .08 * math.sin(t * 2)); regler_yeux(Y, (.5 * math.sin(t * 1.9), -.4), .42 + .5 * max(0, 1 - abs(t - 1.2) / .09), -14); br.rotation_euler = (0, R(-24 - 6 * math.sin(t * 3)), 0); p.location.z = .06 * math.sin(t * 1.7)
    return a
def dimanche():
    """la grosse flemme, et son panneau de vigilance"""
    import personnages as E
    ciel(); p, h = ile(4.0, '#c77fd6', roche=('#5a4a86', '#7f6cb0', '#453a6c'), g=4, bosse=.45); O = [herbe(h, 3.8, 3000, '#c77fd6', 3)]; f, Y = E.la_flemme(); f.scale = (.98,) * 3; f.location = (-.75, .3, h(-.75, .3) - .05); f.parent = p
    P = [(math.sin(a) * 1.05, math.cos(a) * 1.05) for a in (0, 2 * math.pi / 3, 4 * math.pi / 3)]; g = vide(2.35, .5, h(2.35, .5) + 2.45); tr = []
    for e, y, m in ((1.0, 0, 'rouge'), (.72, -.07, 'blanc')): me = bpy.data.meshes.new('tri'); me.from_pydata([(x * e, s, z * e) for s in (-.05, .05) for x, z in P], [], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); q = objet('tri', me, ma(m)); q.location.y = y; b = q.modifiers.new('b', 'BEVEL'); b.width = .16; b.segments = 5; b.affect = 'EDGES'; b.limit_method = 'ANGLE'; b.angle_limit = R(80); tr.append(q)
    attacher([*tr, ecrit('Zzz', .50, 'noir', 0, -.15, -.12, 'Lilita', .03, .01), tube(.07, 2.6, 0, .10, -1.35, 'acier')], g); O.append(g); O.append(jour('DIMANCHE', -2.9, h(0, -2.9) + .52, 1.50, 'jaune')); attacher(O, p); n1, n2 = nuage(3.2, 1.5, 6), nuage(2.4, 1.2, 9); c = camera(0, -14, 4)
    def a(t): cadrer(c, 'dimanche', t); q = 1 + .02 * math.sin(t * 2.2); f.scale = (.98 / q ** .5, .98 / q ** .5, .98 * q); regler_yeux(Y, (.2, -.5), .84 + .15 * math.sin(t * 1.5), -6); p.location.z = .06 * math.sin(t * 1.7); n1.location = (-3.4 + .25 * t, 2.6, 4.9); n2.location = (3.3 - .2 * t, 3.4, 6.1); g.rotation_euler = (0, R(4 * math.sin(t * 2.6)), 0)
    return a
def lever(n, extra=None):
    """Clap se lève comme un soleil au-dessus des nuages"""
    p, ch = portable(100); so = vide(0, 2.1, 1.42); d = tube(2.25, .30, 0, 0, 0, matiere('disque', '#ffcf2e', .4, vernis=.3, sousp=.05, emission=.5), rx=90, b=.10, c=96); a_ = matiere('rayon', '#ff9d1e', .45, sousp=.1, emission=.45); d.parent = so; c_ = vide(); c_.parent = so
    for i in range(16): q = 2 * math.pi * i / 16; o = brut(cylindre(.36, 1.10 if i % 2 else .78, .06, 32, .05), a_); r_ = 2.95 if i % 2 else 2.80; o.location = (r_ * math.sin(q), 0, r_ * math.cos(q)); o.rotation_euler = (0, q, 0); o.parent = c_
    g = vide(); so.parent = g; p.parent = g; return g, p, ch, c_
def mer(z=-.9):
    """la mer de nuages"""
    L_ = [(-4.6, .6, 5.2, 2.1), (4.7, .9, 5.4, 2.2), (0, 2.6, 6.0, 2.2), (-2.6, -1.5, 4.2, 1.45), (2.7, -1.7, 4.4, 1.5), (0, -2.4, 3.6, 1.15), (-6.5, 3.5, 6, 2.6), (6.8, 3.8, 6, 2.6)]; return [(lambda o: (setattr(o, 'location', (x, y, z - .15 * (i % 2))), o)[1])(nuage(l, q, 30 + i)) for i, (x, y, l, q) in enumerate(L_)]
def clap():
    ciel(); g, p, ch, c_ = lever('clap'); mer(-1.55); c = camera(0, -13, 2)
    def a(t): cadrer(c, 'clap', t); k = max(0, t / .52); g.location = (0, 0, -4.6 * (1 - ressort(k * .9, 7, 5.5)) + .25); c_.rotation_euler.y = t * .9
    return a
def paie():
    ciel(); g, p, ch, c_ = lever('paie'); g.location.z = .25; mer(-1.55); c = camera(0, -11, 2)
    def a(t): cadrer(c, 'paie', t); c_.rotation_euler.y = 1 + t * .5; g.location.z = .25 + .06 * math.sin(t * 2)
    return a
def arc():
    """un arc-en-ciel, et les quatre métiers posés dessus"""
    ciel(); C_ = ('#ee3340', '#ff8a1f', '#ffcf1e', '#2fb457', '#2f7be8', '#7a45d6')
    for i, h in enumerate(C_): q = 4.35 - i * .36; fil([(q * math.cos(a), 0, -1.6 + q * 1.12 * math.sin(a)) for a in np.linspace(-.1, math.pi + .1, 25).tolist()], .19, matiere('arc', h, .28, vernis=.7, sousp=.05))
    mer(-2.5)[1]; g, p, ch, c_ = lever('arc'); g.scale = (.70,) * 3; g.location = (0, .3, -.95); S_ = []
    for (x, z), f, e in zip(((-3.15, 2.75), (-1.38, 5.35), (1.38, 5.35), (3.15, 2.75)), (lambda: idee(1.0), feuille, lambda: voix(.70), lambda: montage()[0]), (1.75, 1.42, None, 1.34)): q = vide(x, -1.0, z); n = nuage(2.7, 1.1, int(50 + x * 3)); n.parent = q; n.location = (0, 0, -.80); o = f(); e and setattr(o, 'scale', (e,) * 3); o.parent = q; o.location = (0, -.02, .0 if e else .30); S_.append(q)
    c = camera(0, -17, 3)
    def a(t):
        cadrer(c, 'arc', t); c_.rotation_euler.y = t * .5
        for i, (q, x) in enumerate(zip(S_, MP.VUS)): k = max(.001, ressort((t - x) / .42 * 1.0, 8, 5.5)) if t > x else .001; q.scale = (k, k, k); q.rotation_euler = (0, R(5 * math.sin(t * 2.4 + i)), R(10 * (1 if i < 2 else -1)))
    return a
def parapluie(e=1.0):
    n, k = 96, 14; V, F, I = [], [], []
    for i in range(k + 1):
        for j in range(n): a = 2 * math.pi * j / n; b = i / k * R(78); s = abs(math.sin(a * 4)); r = 2.0 * math.sin(b) * (1 - .05 * s * (i / k) ** 2); V.append((r * math.cos(a), r * math.sin(a), 1.5 * math.cos(b) + .20 * s * (i / k) ** 4))
    for i in range(k):
        for j in range(n): F.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n)); I.append(int(j / n * 8) % 2)
    me = bpy.data.meshes.new('toile'); me.from_pydata(V, [], F); [me.materials.append(ma(c)) for c in ('jaune', 'blanc')]
    for f, q in zip(me.polygons, I): f.material_index = q; f.use_smooth = True
    o = objet('toile', me); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = .035; return groupe([o, tube(.055, 3.6, 0, 0, -.15, 'acier', c=20), fil([(0, 0, -1.9), (0, 0, -2.15), (.16, 0, -2.36), (.34, 0, -2.2)], .09, 'rouge'), rond(.09, 0, 0, 1.60, 'rouge', 20)], e=e)
def pluie():
    """il pleut des vidéos : de vraies images de vidéos que Clap a faites seul"""
    import glob
    ciel(); p, h = ile(4.4, '#58b843', g=5, bosse=.35, prof=3.4); O = [herbe(h, 4.2, 3600, '#58b843')]; r = random.Random(11)
    for i in range(60): a, d = r.uniform(0, 6.28), 4.1 * r.random() ** .5; x, y = d * math.cos(a), d * math.sin(a); z = h(x, y) + r.uniform(.12, .22); q = r.uniform(.06, .10); O += [rond(q, x, y, z, r.choice(('rouge', 'blanc', 'jaune')), 10)]
    k, ch = portable(104); k.scale = (.92,) * 3; k.location = (0, -.6, h(0, -.6) + .05); O.append(k); u = parapluie(1.0); u.location = (0, 1.9, 3.35); O.append(u); attacher(O, p); FI = sorted(glob.glob(os.environ['PLUIE'] + '/*.jpg')); P = []; c = camera(0, -14, 3)
    for i in range(44):
        e = r.uniform(.36, .52) if i % 5 else .62; o, _ = tel('x', r.choice(('blanc', 'jaune', 'rouge', 'nuit')), image=FI[i % len(FI)]); o.scale = (e,) * 3
        while True:
            x, y = r.uniform(-4.9, 4.9), r.uniform(-3.4, 5.5)
            if abs(x) > 2.0 or y > 3.4: break
        P.append((o, x, y, r.uniform(0, 1.15), r.uniform(-28, 28), r.uniform(-22, 22), r.uniform(-1, 1)))
    def a(t):
        cadrer(c, 'pluie', t); p.location.z = .05 * math.sin(t * 1.7); u.rotation_euler = (0, R(3 * math.sin(t * 3)), t * .3)
        for o, x, y, d, rx, rz, w in P: s = t - MP.TOMBE - d * 1.5; v = 8.4; o.location = (x, y, 4.6 + .86 * (11.9 + y) - v * max(0, s)); o.rotation_euler = (R(rx * .6 + 20 * w * s), R(rz), R(rx + 25 * w * s)); 
    return a
PRISES = {n: (globals()[n], MP.D[n], MP.images(n)) for n in MP.D}
if __name__ == '__main__': lancer(PRISES, detoure=True)
