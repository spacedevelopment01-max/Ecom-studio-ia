"""Film 5, « Le décollage » : une vidéo transformée en fusée, son pas de tir, et le poste de commande."""
from film3d import *
import fusee_plans as FP
D_ = FP.D; M = {}
def ma(n):
    if n not in M: M[n] = {'blanc': lambda: matiere('blanc', '#eef0f4', .30, vernis=.6, bosse=(70, .04)), 'rouge': lambda: matiere('rouge', '#e0262f', .28, vernis=.7), 'nuit': lambda: matiere('nuit', '#1a2450', .34, vernis=.4, bosse=(90, .05)), 'jaune': lambda: matiere('jaune', '#ffbe1a', .32, vernis=.5, bosse=(90, .05)), 'acier': lambda: matiere('acier', '#8b93a3', .26, metal=1, bosse=(160, .06)), 'sombre': lambda: matiere('sombre', '#1b1e27', .42, metal=.5, bosse=(140, .08)), 'noir': lambda: matiere('noir', '#0d0e12', .5), 'cuivre': lambda: matiere('cuivre', '#b06a45', .24, metal=1), 'beton': lambda: matiere('beton', '#7d818a', .8, bosse=(12, .25)), 'lampe': lambda: emission('lampe', '#e8f0ff', 22), 'gravure': lambda: matiere('gravure', '#fff6dc', .4, emission=.35)}[n]()
    return M[n]
def bloc(l, p, h, x, y, z, m, r=.12, b=.04, rx=0, ry=0, rz=0): o = arrondi(l, p, h, min(r, l * .48, p * .48), b, ma(m) if isinstance(m, str) else m, 4); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), R(rz)); return o
def tube(r, h, x, y, z, m, rx=0, ry=0, b=.03, c=40): o = brut(cylindre(r, h, b, c), ma(m) if isinstance(m, str) else m); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), 0); return o
def barre(a, b, r, m):
    """une barre entre deux points"""
    a, b = Vector(a), Vector(b); d = b - a; o = brut(cylindre(r, d.length, .0, 10), ma(m)); o.location = (a + b) / 2; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o
def tournee(P, m, c=64): return brut(tourner(P, c), ma(m))
def fusee():
    """la vidéo : un grand écran vertical, avec un nez, deux propulseurs, des ailerons et trois tuyères"""
    p = vide(); O = [bloc(2.24, .52, 4.36, 0, 0, .62, 'blanc', .24, .09)]; v = bloc(2.06, .06, 4.10, 0, -.255, .75, 'noir', .02, .01); O.append(v); e = panneau(1.98, 3.52, None, .14); ecran_suivi('film', e, None, 1.0); e.location = (0, -.292, 2.84); O.append(e)
    n = tournee([(1.12, 0), (1.10, .25), (1.02, .58), (.86, .92), (.62, 1.22), (.36, 1.42), (.16, 1.52), (.05, 1.9), (0, 1.92)], 'rouge'); n.scale = (1, .30, 1); n.location = (0, 0, 4.97); O.append(n)
    for s in (-1, 1):
        O += [tube(.40, 3.3, s * 1.60, .30, 2.05, 'blanc', b=.05, c=56), tube(.415, .28, s * 1.60, .30, 3.1, 'rouge', b=.02, c=56), tube(.415, .16, s * 1.60, .30, 1.1, 'nuit', b=.02, c=56)]; q = tournee([(.40, 0), (.38, .2), (.30, .5), (.17, .8), (.05, 1.0), (0, 1.02)], 'rouge', 56); q.location = (s * 1.60, .30, 3.69); O.append(q); t = tournee([(.20, .42), (.24, .25), (.36, 0), (.33, 0), (.20, .25)], 'cuivre', 48); t.location = (s * 1.60, .30, .06); O.append(t)
        P = [(0, .15), (.95, -.35), (.95, .25), (0, 1.55)]; me = bpy.data.meshes.new('ail'); N = 4; V = [(x, -.05, z) for x, z in P] + [(x, .05, z) for x, z in P]; me.from_pydata(V, [], [[0, 1, 2, 3], [7, 6, 5, 4]] + [[i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4] for i in range(4)]); a = objet('ail', me, ma('rouge')); b = a.modifiers.new('b', 'BEVEL'); b.width = .035; b.segments = 3; a.location = (s * 1.94, .30, .42); a.scale = (s, 1, 1); O.append(a)
    for x in (-.55, .55): t = tournee([(.24, .62), (.28, .4), (.44, 0), (.40, 0), (.24, .4)], 'cuivre', 48); t.location = (x, 0, .06); O.append(t)
    attacher(O, p); return p
Z0 = 1.35
def pas_de_tir(bras=0.0, force=1.0):
    """la nuit étoilée, le béton, la tour rouge et ses projecteurs"""
    lieu('rogland_clear_night', FP_REGARD, .8, '4k', 0); s = plan(160, 160, 0, 30, 0, m=texture('asphalt_02', '2k', 16, rug=.45, teinte='#79829a')); s['miroir'] = 6.0; tube(5.4, .7, 0, 0, .35, 'beton', b=.10, c=96); tube(2.3, .16, 0, 0, .72, 'sombre', b=.04, c=72); [bloc(.9, .34, .03, 4.7 * math.cos(a), 4.7 * math.sin(a), .70, 'jaune' if i % 2 else 'noir', .02, .005, rz=math.degrees(a) + 90) for i, a in enumerate([2 * math.pi * k / 32 for k in range(32)])]; [bloc(.34, .34, .62, x, y, .72, 'acier', .05, .03) for x in (-1.60, 1.60) for y in (-.25, .85)]
    X, Y, w, h = 4.7, 1.8, 1.7, 14.5; A = [(X + a * w / 2, Y + b * w / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [barre((x, y, 0), (x, y, h), .085, 'rouge') for x, y in A]; n = 9
    for i in range(n):
        z0, z1 = h * i / n, h * (i + 1) / n
        for j in range(4): a, b = A[j], A[(j + 1) % 4]; barre((*a, z1), (*b, z1), .05, 'rouge'); barre((*(a if i % 2 else b), z0), (*(b if i % 2 else a), z1), .035, 'acier')
    B_ = []
    for z in (3.3, 5.9): q = vide(X - w / 2, Y - .4, z); k = [bloc(2.6, .5, .22, -1.3, 0, 0, 'jaune', .06, .03), bloc(.28, .8, .7, -2.5, 0, -.2, 'nuit', .08, .04)]; attacher(k, q); B_.append(q)
    for x, y, r in ((-11, 9, 30), (10.5, 12, -30), (-15, 20, 25), (17, 22, -25)):
        tube(.13, 9, x, y, 4.5, 'sombre', c=16); bloc(2.6, .3, 1.5, x, y, 8.6, 'sombre', .1, .05, rz=r)
        for i in range(8): o = brut(boule(.22, 20), ma('lampe')); o.location = (x - .95 + .63 * (i % 4), y - .28, 8.98 + .66 * (i // 4))
    projecteur(-9, -8, 9, (0, 0, 3.5), 5200 * force, '#dfe9ff', 34, .5, .5); projecteur(9, -9, 7, (0, 0, 3), 3000 * force, '#ffd9a6', 34, .5, .5); aire(-6, 9, 9, 1700 * force, 4, '#8fb0ff', (0, 0, 3)); aire(0, -14, 1.5, 240 * force, 6, '#cfdcff', (0, 0, 4))
    f = fusee(); f.location = (0, 0, Z0 - .55); return f, B_
FP_REGARD = 0
def cadrer(c, n, t): p, v, f, net, o = FP.CAM[n](t); viser(c, p, v, f, net, o)
def tir(n):
    def fn():
        f, B_ = pas_de_tir(); c = camera(0, -20, 3); lu = ponctuelle(0, -.6, .8, 0, '#ff9a3c', .6) if n in ('feu', 'c1', 'c2') else None
        def a(t):
            cadrer(c, n, t); q = {'pas': 0, 'c5': 0, 'c4': .0, 'c3': max(0, min(1, t / D_['c3'] * 1.4)), 'c2': 1, 'c1': 1, 'feu': 1}[n]
            for b in B_: b.rotation_euler.z = R(-78 * q * q * (3 - 2 * q))
            if n == 'feu': z = FP.altitude(t); f.location.z = Z0 - .55 + z; lu.location.z = .8 + z; lu.data.energy = 9000 * max(0, min(1, (t - FP.DEPART) / .12)) * (.85 + .15 * math.sin(t * 61))
        return a
    return fn
def vol():
    lieu('rogland_clear_night', FP_REGARD, .9, '4k', 0); f = fusee(); f.location = (0, 0, .2); f.rotation_euler = (0, R(5), 0); aire(-7, -8, 9, 1500, 4, '#cfe0ff', (0, 0, 3)); aire(7, 4, 6, 1400, 4, '#7ea2ff', (0, 0, 3)); lu = ponctuelle(0, -.8, -.9, 2600, '#ff9436', .8); c = camera(0, -9, 2)
    def a(t): cadrer(c, 'vol', t); f.rotation_euler = (R(1.2 * math.sin(t * 5)), R(5 + 1.6 * math.sin(t * 3.4)), R(3 * math.sin(t * 2.1))); lu.data.energy = 2600 * (.8 + .2 * math.sin(t * 57))
    return a
def espace():
    lieu('rogland_clear_night', FP_REGARD, .5, '4k', 0); f = fusee(); aire(-10, -7, 9, 3000, 3, '#fff0d8', (0, 0, 3)); aire(3, 2, -9, 2600, 8, '#5fa2ff', (0, 0, 3)); aire(0, -14, 3, 340, 5, '#ffffff', (0, 0, 3)); lu = ponctuelle(0, -.5, -.2, 260, '#ff9436', .4); c = camera(0, -14, 3)
    def a(t): cadrer(c, 'espace', t); f.location = (.0, 0, .15 + .12 * math.sin(t * 1.5)); f.rotation_euler = (R(-3), R(9 - 5 * t / D_['espace']), R(-14 + 14 * t / D_['espace']))
    return a
def poste(force=1.0): ambiance('studio_small_09', .10, 20); aire(-7, -5, 9, 620 * force, 4, '#cfdcff', (0, 0, 1.5)); aire(7, -3, 6, 420 * force, 3, '#ffb163', (0, 0, 1.5)); aire(0, 7, 7, 520 * force, 5, '#4f7dff', (0, 0, 1.5))
def console():
    """quatre leviers, quatre voyants"""
    poste(1.6); aire(-1.5, -9, 5, 520, 5, '#e6ecff', (0, 0, 2)); aire(5, -6, 1, 260, 2.5, '#ffc98f', (.5, 0, 1.5)); bloc(16, .5, 20, 0, .25, -7, 'nuit', .2, .08); L_ = []
    for i, nom in enumerate(FP.NOMS):
        z = 4.05 - i * 1.28; bloc(5.0, .20, 1.10, 0, -.05, z - .55, 'sombre', .09, .04); [setattr(brut(boule(.05, 16), ma('acier')), 'location', (sx * 2.34, -.16, z + sz * .40)) for sx in (-1, 1) for sz in (-1, 1)]
        w = mot(nom, 'Oswald', .012, .004, .62); w.data.materials.append(ma('gravure')); w.data.align_x = 'LEFT'; w.location = (-2.05, -.17, z - .02); b = tube(.24, .10, 1.02, -.19, z, 'acier', rx=90, c=40); p = vide(1.02, -.22, z); t = brut(tourner([(.0, .92), (.10, .90), (.135, .80), (.12, .66), (.075, .30), (.085, 0), (0, 0)], 32), ma('acier')); r = tube(.125, .22, 0, 0, .70, 'rouge', b=.03, c=32); attacher([t, r], p); L_.append(p)
        c_ = tube(.20, .08, 1.92, -.18, z, 'acier', rx=90, c=40); e = panneau(.28, .28, None, .13); ecran_suivi(f'led{i}', e, None, .6); e.location = (1.92, -.232, z)
    c = camera(0, -9, 3)
    def a(t):
        cadrer(c, 'console', t)
        for p, x in zip(L_, FP.PRETS): k = 1 - math.exp(-max(0, t - x + .02) * 34); p.rotation_euler.x = R(90 + 36 - 72 * k)
    return a
def casque_audio(p):
    """le casque du contrôleur, posé sur l'écran"""
    V, F, K, n = [], [], 12, 40
    for i in range(n + 1):
        a = math.pi * (i / n) * 1.12 - .06 * math.pi
        for j in range(K): s = 2 * math.pi * j / K; q = 1.72 + .07 * math.cos(s); V.append((q * math.cos(a), .13 * math.sin(s), 1.02 * q * math.sin(a)))
    for i in range(n): F += [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j] for j in range(K)]
    me = bpy.data.meshes.new('arc'); me.from_pydata(V, [], F); [setattr(q, 'use_smooth', True) for q in me.polygons]; O = [objet('arc', me, ma('jaune'))]
    for s in (-1, 1): O += [tube(.42, .28, s * 1.70, 0, -.32, 'nuit', ry=90, b=.09, c=48), tube(.36, .16, s * 1.56, 0, -.32, 'noir', ry=90, b=.07, c=48)]
    m = [(-1.72, -.10, -.62), (-1.62, -.75, -1.02), (-1.15, -1.15, -1.18), (-.72, -1.22, -1.16)]; O += [barre(m[i], m[i + 1], .035, 'acier') for i in range(3)]; b = brut(boule(.13, 24), ma('noir')); b.location = m[-1]; O.append(b); attacher(O, p)
def portable(icone=False):
    p, m, e = ordinateur(None, 104); im = Image.new('RGB', (480, 300), '#070a16'); d = ImageDraw.Draw(im); [d.ellipse([x - 52, 92, x + 52, 208], fill='#ffc21f') for x in (150, 330)]; f = TMP / 'yf.png'; im.save(f); ecran_suivi('portable', e, f, 1.6); bpy.context.view_layer.update(); q = vide(0, .92, 1.42, rx=-14); casque_audio(q); q.parent = p; return p
def ecran():
    poste(); s = plan(60, 30, 0, -5, 0, m=matiere('pupitre', '#222c52', .28, vernis=.4, bosse=(60, .05))); s['miroir'] = 3.0; p = portable(); c = camera(0, -8, 3); bloc(1.0, .8, .10, 2.5, -.8, 0, 'sombre', .1, .03); return lambda t: cadrer(c, 'ecran', t)
def pointeur():
    """la flèche de la souris, en vrai volume : c'est toi"""
    P = [(0, 0), (0, -1.62), (.37, -1.27), (.62, -1.86), (.88, -1.75), (.63, -1.17), (1.14, -1.13)]; p = vide(); O = []
    for k, (e, m, y) in enumerate(((.0, 'blanc', -.10), (.085, 'noir', .0))):
        cx, cy = .40, -.95; Q = [(x + (x - cx) * e * 1.1, -z - (z - cy) * e * 1.1) for x, z in P][::-1]; N = len(Q); V = [(x, y - .11, z) for x, z in Q] + [(x, y + .11, z) for x, z in Q]; me = bpy.data.meshes.new('fl'); me.from_pydata(V, [], [list(range(N)), list(range(N, 2 * N))[::-1]] + [[i, i + N, (i + 1) % N + N, (i + 1) % N] for i in range(N)]); o = objet('fl', me, ma(m)); b = o.modifiers.new('b', 'BEVEL'); b.width = .035; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = R(20); O.append(o)
    attacher(O, p); return p
def choix():
    """deux gros boutons : le thème, le style. C'est tout ce que tu choisis"""
    poste(1.1); s = plan(40, 40, 0, 3, 0, m=ma('nuit')); s['miroir'] = 3.0; bloc(6.3, 4.4, .42, 0, .1, 0, 'sombre', .4, .12); B = []
    for x, nom, m in ((-1.5, 'THÈME', 'jaune'), (1.5, 'STYLE', 'rouge')):
        tube(1.12, .22, x, .55, .50, 'acier', b=.06, c=72); b = tournee([(0, .62), (.35, .60), (.68, .52), (.88, .36), (.93, .16), (.93, 0)], m, 72); b.location = (x, .55, .52); B.append(b); w = mot(nom, 'Oswald', .012, .004, .74); w.data.materials.append(ma('gravure')); w.rotation_euler = (0, 0, 0); w.location = (x, -1.28, .435)
    f = pointeur(); f.scale = (1.15, 1.15, 1.15); c = camera(0, -8, 4)
    def a(t):
        cadrer(c, 'choix', t); a0, a1 = FP.APPUIS; L = lambda k: (lambda z: z * z * (3 - 2 * z))(max(0, min(1, k))); app = [max(0, 1 - abs(t - q - .06) / .13) for q in (a0, a1)]; x = -1.5 + 3.0 * L((t - a0 - .22) / max(.15, a1 - a0 - .34)); h = 2.9 - 1.45 * max(L((t - q + .20) / .20) * (1 - L((t - q - .10) / .20)) for q in (a0, a1)); x -= 1.4 * (1 - L(t / max(.2, a0 - .1)))
        for b, k in zip(B, app): b.location.z = .52 - .24 * L(k)
        f.location = (x - .05, .30, h - .24 * max(app)); f.rotation_euler = (R(-20), R(4), R(4))
    return a
def base():
    """le poste, après : une tasse bien chaude, et le portable tout content"""
    poste(1.1); s = plan(60, 30, 0, -5, 0, m=matiere('pupitre', '#222c52', .28, vernis=.4, bosse=(60, .05))); s['miroir'] = 3.0; p = portable(); p.location = (.55, 1.4, 0); p.rotation_euler.z = R(-10); t = tournee([(0, .06), (.60, .06), (.66, .02), (.70, .06), (.72, .3), (.74, 1.45), (.72, 1.50), (.68, 1.48), (.66, 1.40), (.64, .2), (0, .16)], 'blanc', 96); t.location = (-1.05, -1.35, 0); t.scale = (.95, .95, .95); h = brut(tore(.40, .085), ma('blanc')); h.rotation_euler.x = R(90); h.location = (-1.92, -1.35, .75); h.scale = (.85, 1, 1); ca = brut(cylindre(.63, .02, 0, 48), matiere('cafe', '#2a1408', .1)); ca.location = (-1.05, -1.35, 1.24)
    cu = mot('COMMANDANT', 'Oswald', .0, .0, .335); me = bpy.data.meshes.new_from_object(cu.evaluated_get(bpy.context.evaluated_depsgraph_get())); cu.hide_render = True; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .12], cuts=2); bm.to_mesh(me); bm.free(); r = .712
    for v in me.vertices: x, z = v.co.x, v.co.y; a = x / r; v.co = (r * math.sin(a), -r * math.cos(a), z)
    o = objet('txt', me, matiere('encre', '#d3202f', .4)); o.location = (-1.05, -1.35, .78); o.rotation_euler.z = R(12); c = camera(0, -8, 3); return lambda t: cadrer(c, 'base', t)
PRISES = {**{n: tir(n) for n in ('pas', 'c5', 'c4', 'c3', 'c2', 'c1', 'feu')}, 'console': console, 'ecran': ecran, 'choix': choix, 'vol': vol, 'espace': espace, 'base': base}
PRISES = {n: (f, D_[n], FP.images(n)) for n, f in PRISES.items()}
if __name__ == '__main__': lancer(PRISES, detoure=True)
