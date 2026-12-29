"""Film 4, « L'usine » : tout un atelier en métal peint, posé sur le circuit de l'ordinateur, sous les touches du clavier."""
from film3d import *
import usine_plans as UP, wave
D_ = UP.D; JA, NU, AC, OR = '#ffbe1a', '#22307a', '#8b93a3', '#e9b85a'
def circuit():
    """le sol : un circuit imprimé bleu nuit, aux pistes dorées (la couleur, et ce qui est en métal)"""
    f, g = TMP / 'circuit.png', TMP / 'circuit-m.png'
    if not f.exists():
        r = random.Random(4); N = 3000; a, b = Image.new('RGB', (N, N), '#0e1a4d'), Image.new('L', (N, N), 0); d, e = ImageDraw.Draw(a), ImageDraw.Draw(b)
        def trait(P, l): [z.line(P, fill=c, width=l, joint='curve') for z, c in ((d, '#c99b3f'), (e, 255))]
        def rond(x, y, q, t): [z.ellipse([x - q, y - q, x + q, y + q], fill=c) for z, c in ((d, '#e2b452'), (e, 255))]; [z.ellipse([x - t, y - t, x + t, y + t], fill=c) for z, c in ((d, '#060b22'), (e, 0))]
        for _ in range(95):
            x, y = r.randrange(0, N, 50), r.randrange(0, N, 50); n = r.choice((1, 2, 3, 5)); s = r.choice((-1, 1)); L1, L2, L3 = r.randrange(150, 900, 50), r.randrange(50, 300, 50), r.randrange(100, 700, 50); h = r.random() < .5
            for k in range(n):
                o = k * 26; P = [(x, y + o), (x + s * L1, y + o), (x + s * (L1 + L2), y + o + L2), (x + s * (L1 + L2 + L3), y + o + L2)]; P = [(q, p) for p, q in P] if h else P; trait(P, 9); rond(*P[0], 13, 6); rond(*P[-1], 13, 6)
        for _ in range(170): rond(r.randrange(N), r.randrange(N), r.choice((9, 12, 18)), r.choice((4, 5, 7)))
        for _ in range(26):
            x, y = r.randrange(N), r.randrange(N); w = r.randrange(120, 360, 40); d.rectangle([x, y, x + w, y + w], outline='#cfd6ee', width=4)
            for k in range(0, w, 40): [z.rectangle([x + k, y - 34, x + k + 20, y - 8], fill=c) for z, c in ((d, '#e2b452'), (e, 255))]
        a.save(f); b.save(g)
    m = bpy.data.materials.new('circuit'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; uv = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5, 5, 5); t.links.new(uv.outputs['UV'], mp.inputs[0])
    for q, k in ((f, 'Base Color'), (g, 'Metallic')):
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(q)); t.links.new(mp.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], b.inputs[k])
        if k == 'Metallic': i.image.colorspace_settings.name = 'Non-Color'; bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .03; t.links.new(i.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .26; b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .10; return m
M = {}
def ma(n):
    if n not in M: M[n] = {'jaune': lambda: matiere('jaune', JA, .34, vernis=.5, bosse=(90, .05)), 'nuit': lambda: matiere('nuit', NU, .36, vernis=.4, bosse=(90, .05)), 'acier': lambda: matiere('acier', AC, .26, metal=1, bosse=(160, .06)), 'noir': lambda: matiere('caou', '#15161b', .6, bosse=(200, .1)), 'laiton': lambda: matiere('laiton', OR, .20, metal=1), 'puce': lambda: matiere('puce', '#14161c', .42, bosse=(260, .12)), 'blanc': lambda: matiere('papier', '#f6f1e4', .75), 'rouge': lambda: matiere('rouge', '#e2333f', .32, vernis=.5), 'chaud': lambda: emission('chaud', '#ffb352', 9), 'vert': lambda: emission('vert', '#59f08a', 7), 'cuivre': lambda: matiere('cuivre', '#d98452', .22, metal=1)}[n]()
    return M[n]
def bloc(l, p, h, x, y, z, m, r=.12, b=.04, rx=0, ry=0, rz=0): o = arrondi(l, p, h, min(r, l * .48, p * .48), b, ma(m) if isinstance(m, str) else m, 4); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), R(rz)); return o
def tube(r, h, x, y, z, m, rx=0, ry=0, b=.03, c=40): o = brut(cylindre(r, h, b, c), ma(m) if isinstance(m, str) else m); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), 0); return o
def ville_puces(graine=3, libre=7.5, devant=-13, n=46):
    """les composants du circuit : des immeubles pour une usine si petite"""
    r = random.Random(graine); P = []
    for _ in range(900):
        if len(P) >= n: break
        x, y = r.uniform(-30, 30), r.uniform(devant, 40); q = r.uniform(1.4, 3.2)
        if abs(x) < libre and y < 6.5 or abs(x) < 4 and y < 9 or any((x - a) ** 2 + (y - b) ** 2 < (q + c) ** 2 for a, b, c in P): continue
        P.append((x, y, q)); k = r.random()
        if k < .42: h = r.uniform(3, 9); tube(q * .62, h, x, y, h / 2 + .2, 'nuit' if r.random() < .6 else 'jaune', b=.12, c=48); tube(q * .56, .10, x, y, h + .22, 'acier', c=48); tube(q * .66, .3, x, y, .15, 'noir', c=48)
        elif k < .8:
            l, p, h = q * 1.35, q * r.uniform(.9, 1.4), r.uniform(.6, 2.6); bloc(l, p, h, x, y, .35, 'puce', .08, .05)
            for i in range(6): [bloc(.13, .5, .28, x - l * .4 + i * l * .16, y + s * (p / 2 + .16), .06, 'laiton', .03, .01) for s in (-1, 1)]
        else: h = r.uniform(1.2, 3); [tube(q * .30, q * 1.5, x, y + j * q * .7, .5 + q * .3, 'cuivre' if j else 'jaune', ry=90, c=32) for j in (0, 1)]
        if r.random() < .5: b = brut(boule(.13, 20), ma('chaud' if r.random() < .7 else 'vert')); b.location = (x + q * .5, y - q * .75, .3)
def touches():
    """au-dessus : le dessous des touches du clavier, la lumière de la chambre passe entre elles"""
    m = matiere('dessous', '#1428a8', .55);   # bleu franc : sous la lampe chaude, un gris tirait sur le marron 
    for i in range(-5, 6):
        for j in range(-2, 8): bloc(6.6, 6.6, 1.3, i * 7.5 + (j % 2) * 2.4, j * 7.5 - 2, 17.5, m, .9, .22)
def base(libre=7.5, plafond=False, n=46, graine=3, force=1.0):
    ambiance('industrial_workshop_foundry', .34, 40, '2k'); plan(120, 120, 0, 20, 0, m=circuit()); ville_puces(graine, libre, n=n)
    aire(-9, -9, 13, 1500 * force, 5, '#ffdca8', (0, 0, 2)); aire(11, -4, 9, 900 * force, 4, '#86a9ff', (0, 1, 2)); aire(3, 14, 11, 1300 * force, 6, '#ffb765', (0, 0, 2.5))
    if plafond: touches()
class Tapis:
    """un tapis roulant : ses lames avancent vraiment"""
    def __init__(s, l=22, y=0, z=1.5, p=1.9, x=0):
        s.l, s.pas = l, .46; V, F = [], []; n = int(l / s.pas)
        for i in range(n + 1):
            a = -l / 2 + i * s.pas; v = len(V); V += [(a + .02, -p / 2, 0), (a + s.pas - .02, -p / 2, 0), (a + s.pas - .02, p / 2, 0), (a + .02, p / 2, 0), (a + .05, -p / 2, .07), (a + s.pas - .05, -p / 2, .07), (a + s.pas - .05, p / 2, .07), (a + .05, p / 2, .07)]; F += [[v + 4, v + 5, v + 6, v + 7], [v, v + 1, v + 5, v + 4], [v + 1, v + 2, v + 6, v + 5], [v + 3, v, v + 4, v + 7], [v + 2, v + 3, v + 7, v + 6]]
        me = bpy.data.meshes.new('lames'); me.from_pydata(V, [], F); s.o = objet('lames', me, matiere('caoutchouc', '#1c39b8', .5)); s.o.location = (x, y, z); s.x = x; s.z = z + .07; bloc(l, p - .05, .10, x, y, z - .12, 'noir', .04, .01)
        for c in (-1, 1): bloc(l, .16, .34, x, y + c * (p / 2 + .10), z - .16, 'jaune', .05, .03)
        for i in range(int(l / 2.6) + 1):
            X = x - l / 2 + .5 + i * 2.6; [bloc(.20, .20, z - .1, X, y + c * p * .42, 0, 'nuit', .05, .02) for c in (-1, 1)]; [tube(.07, .06, X + 1.3, y + c * (p / 2 + .20), z + .02, 'acier', rx=90, c=20) for c in (-1, 1)]
    def va(s, d): s.o.location.x = s.x + d % s.pas
def verre(c, force, tr=.0): return matiere('verre', c, .10, vernis=1.0, sousp=.15, emission=force)
def ampoule(m, e=1.0):
    """une idée : une ampoule posée debout"""
    p = vide(); v = brut(tourner([(0, 1.20), (.10, 1.19), (.26, 1.13), (.39, 1.00), (.44, .84), (.42, .68), (.33, .52), (.23, .40), (.19, .30), (.19, .26)], 48), m); c = brut(tourner([(.0, 0), (.09, 0), (.13, .05), (.20, .08)] + [(.20 + .018 * (i % 2), .09 + .022 * i) for i in range(9)] + [(.20, .29), (.0, .30)], 40), ma('acier')); attacher([v, c], p); p.scale = (e, e, e); return p
def cadrer(c, n, t): p, v, f, net, o = UP.CAM[n](t); viser(c, p, v, f, net, o)
def bete(ouverture=106, icone=False):
    """l'ordinateur, vu du dehors : la lumière de l'usine passe entre les touches"""
    ambiance('industrial_workshop_foundry', .10, 40, '2k'); T_ = []; p, m, e = ordinateur(None, ouverture, T_); im = Image.new('RGB', (480, 300), '#0a0f3a'); d = ImageDraw.Draw(im); d.rounded_rectangle([170, 80, 310, 220], 34, fill='#ffd21f'); f = TMP / 'ic.png'; im.save(f); ecran_suivi('ecran', e, f, 1.4 if icone else .5)
    l = panneau(2.70, .98, emission('feu', '#ff9a2e', 7)); l.rotation_euler.x = R(-90); l.location = (0, .42, .1215); tm = matiere('touche', '#1b1d24', .42, vernis=.2)
    for o in T_: o.data.materials.clear(); o.data.materials.append(tm)
    L_ = 'AZERTYUIOP'; bpy.context.view_layer.update(); w = 2.66 / 13
    for i, q in enumerate(L_): o = mot(q, 'Oswald', .0006, 0, .060); o.data.materials.append(emission('l', '#ffe2b0', 1.6)); o.rotation_euler = (0, 0, 0); r = T_[14 * 2 + i + 1]; B = [v.co for v in r.data.vertices]; o.location = (sum(b.x for b in B) / 8, sum(b.y for b in B) / 8, .1352)
    s = plan(60, 40, 0, 8, 0, m=matiere('bureau', '#1a2350', .32, vernis=.3, bosse=(60, .05))); s['miroir'] = 3.0; aire(-4, -3, 5, 190, 2.5, '#7d9bff', (0, 0, .3)); aire(4, 4, 4, 220, 3, '#6f8cff', (0, 0, .4)); aire(2.5, -4, 3, 60, 2, '#ffc27a', (0, 0, .2)); return p, T_
def clavier():
    p, T_ = bete(112); c = camera(0, -3, 1)
    def a(t):
        cadrer(c, 'clavier', t)
        for i, o in enumerate(T_): o.location.z = -.010 * max(0, math.sin(t * 7 + i * 2.1)) ** 6
    return a
def fin():
    p, T_ = bete(108, True); c = camera(0, -3, 1); return lambda t: cadrer(c, 'fin', t)
def machine(x, y, z, l=3.4, p=2.6, h=2.8, m='jaune'):
    """une machine : un corps peint, des boulons, un hublot, des voyants"""
    bloc(l, p, h, x, y, z, m, .35, .12); bloc(l * 1.04, p * 1.04, .22, x, y, z + h * .62, 'nuit', .35, .05)
    for i in range(7): b = brut(boule(.055, 16), ma('acier')); b.location = (x - l * .42 + i * l * .14, y - p / 2 - .04, z + h * .62 + .11)
def cheminee(x, y, z, h=2.6): tube(.34, h, x, y, z + h / 2, 'nuit', c=40); tube(.40, .22, x, y, z + h - .1, 'jaune', c=40)
def hall():
    """toute l'usine d'un coup"""
    base(9.0, True, 60); t1, t2 = Tapis(34, -1.4, 1.5), Tapis(34, 5.0, 3.4); O = []; r = random.Random(2)
    for i in range(12): m = verre('#ffcf4d', 2.6) if i % 4 == 1 else verre('#9fb2d9', .12); o = ampoule(m, 1.15); O.append((o, i * 2.8 - 17))
    I = []
    for i in range(9): q = panneau(1.35, 2.4, tuile(i), .10); d = bloc(1.45, 2.5, .08, 0, 0, 0, 'nuit', .12, .03, 90); d.location = (0, .09, 0); d.parent = q; I.append((q, i * 3.9 - 17))
    machine(-6.4, -1.4, .2, 3.6, 3.0, 4.2); cheminee(-7.2, -1.2, 4.2); machine(7.0, -1.4, .2, 3.6, 3.0, 4.6, 'jaune'); cheminee(7.9, -1.2, 4.6, 3); machine(-1.0, 5.0, .2, 4.4, 3.0, 7.0); cheminee(-2.2, 5.4, 7.0); cheminee(.2, 5.4, 7.0, 1.8); w = []
    for x, y, z, q in ((-6.4, -2.98, 2.0, .80), (7.0, -2.98, 2.2, .85), (-1.0, 3.42, 5.6, 1.0)): g = engrenage(q); g.location = (x, y, z); w.append(g)
    for x in (-11, -3.5, 3.5, 11): tube(.035, 5, x, -1.0, 12.4, 'noir', c=12); a = brut(tourner([(.0, .5), (.14, .5), (.2, .42), (.72, 0), (.70, -.02), (.0, .34)], 48), ma('jaune')); a.location = (x, -1.0, 9.6); b = brut(boule(.22, 24), ma('chaud')); b.location = (x, -1.0, 9.62); projecteur(x, -1.0, 9.4, (x, -1.0, 0), 900, '#ffd08a', 95, .6, .25)
    c = camera(0, -20, 8)
    def a(t):
        cadrer(c, 'hall', t); t1.va(2.4 * t); t2.va(2.0 * t)
        for o, x in O: o.location = ((x + 2.4 * t + 17) % 33.6 - 17, -1.4, 1.57)
        for o, x in I: o.location = ((x + 2.0 * t + 17) % 35 - 17, 5.0, 4.75); o.rotation_euler.z = R(8)
        for k, g in enumerate(w): g.rotation_euler.y = (1 if k % 2 else -1) * t * 1.7
    return a
def engrenage(r=.8, n=12, m='acier', ep=.26):
    """une roue dentée, face à la caméra"""
    P = []
    for i in range(n * 4): a = 2 * math.pi * i / (n * 4) + (.0 if i % 4 in (0, 3) else 0); q = r * (1.0 if i % 4 < 2 else .80); P.append((q * math.cos(a), q * math.sin(a)))
    N = len(P); V = [(x, -ep / 2, z) for x, z in P] + [(x, ep / 2, z) for x, z in P]; me = bpy.data.meshes.new('eng'); me.from_pydata(V, [], [list(range(N)), list(range(N, 2 * N))[::-1]] + [[i, i + N, (i + 1) % N + N, (i + 1) % N] for i in range(N)]); o = objet('eng', me, ma(m)); b = o.modifiers.new('b', 'BEVEL'); b.width = .03 * r / .8; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = R(40)
    j = tube(r * .36, ep * 1.35, 0, 0, 0, 'jaune', rx=90, c=32); j.parent = o; return o
def idees():
    """les idées défilent ; une pince n'attrape que celle qui brille"""
    base(6.5, n=44, graine=5); t1 = Tapis(26, 0, 1.5); O = []; g = UP.GARDE; v = 2.1
    for i in range(-6, 8): b = i == 0; o = ampoule(verre('#ffc62e', 5.0) if b else verre('#8ea2cc', .10), 1.25 if b else 1.12); O.append((o, i * 1.45, b))
    lu = ponctuelle(0, -.6, 2.6, 160, '#ffc24a', .3); P = vide(); br = [vide(0, 0, 0, rz=a) for a in (30, 150, 270)]; f = []
    for b in br: b.parent = P; w = vide(.30, 0, .25); w.parent = b; k = [bloc(.70, .17, .13, .26, 0, -.02, 'jaune', .05, .03, ry=32), bloc(.16, .17, 1.0, .56, 0, -1.10, 'jaune', .05, .03), bloc(.34, .19, .12, .42, 0, -1.16, 'noir', .05, .03)]; attacher(k, w); f.append(w)
    e = [tube(.36, .5, 0, 0, .45, 'nuit', c=40), tube(.42, .14, 0, 0, .68, 'jaune', c=40), tube(.09, 14, 0, 0, 7.6, 'acier', c=24)]; attacher(e, P); c = camera(0, -9, 4)
    def a(t):
        cadrer(c, 'idees', t); s = lisse_(t / (g + .12)); x0 = -v * 1.0; av = v * min(t, g + .10); xb = x0 + (0 - x0) * min(1, t / (g + .10)); t1.va(v * t if t < g + .1 else v * (g + .1) + 1.6 * (t - g - .1)); prise = t - g - .14; z = 6.8 - 3.35 * lisse_((t - g + .46) / .5) + 2.3 * lisse_((prise - .12) / 1.0); P.location = (0, 0, z); P.scale = (1.15, 1.15, 1.15)
        for w in f: w.rotation_euler.y = R(-26 * (1 - lisse_(prise / .13)))
        for o, x, b in O:
            if b: o.location = (xb, 0, 1.57 + 2.3 * lisse_((prise - .12) / 1.0)); lu.location = (xb, -.7, o.location.z + .9); o.rotation_euler.z = 1.2 * max(0, prise)
            else: q = 0 if t < g + .1 else 1.6 * (t - g - .1); o.location = (xb + x + q, 0, 1.57)
    return a
def lisse_(k): k = max(0, min(1, k)); return k * k * (3 - 2 * k)
def texte():
    """trois marteaux, trois frappes : l'histoire s'imprime sur la bande de papier"""
    base(6.5, n=44, graine=8); T1 = Tapis(26, .2, 1.4, 3.1); pa = bloc(26, 2.5, .03, 0, .2, 1.49, 'blanc', .02, .006); X = (-2.35, 0, 2.35); H_ = []; W = []; bloc(9.2, 1.1, .8, 0, 2.9, 5.2, 'jaune', .3, .12); [bloc(.6, .8, 5.2, x, 2.9, 0, 'nuit', .15, .06) for x in (-4.2, 4.2)]
    for x, m in zip(X, ('UN FACTEUR', 'UNE PIERRE', 'UN PALAIS !')):
        p = vide(x, .2, 0); a = [bloc(2.15, 1.35, .55, 0, 0, 0, 'rouge', .16, .07), tube(.24, 5, 0, 0, 3.0, 'acier', c=32), bloc(2.25, 1.45, .16, 0, 0, .55, 'nuit', .16, .04)]; attacher(a, p); H_.append(p); bloc(.8, 2.9, .5, x, 1.5, 5.3, 'nuit', .15, .06); w = mot(m, 'Oswald', .004, 0, .60); w.data.materials.append(matiere('encre', '#17205c', .5)); w.rotation_euler = (0, 0, 0); w.location = (x, .2, 1.531); W.append(w)
    c = camera(0, -9, 4)
    def a(t):
        cadrer(c, 'texte', t)
        for k, (p, w) in enumerate(zip(H_, W)):
            q = t - UP.TACS[k]; z = 2.75 if q < -.16 else (2.75 - 1.22 * ((q + .16) / .16) ** 2 if q < 0 else 1.53 + 1.22 * lisse_((q - .05) / .34)); p.location.z = z; w.hide_render = q < .01
    return a
def volume():
    """la force de la vraie voix du film, trente fois par seconde"""
    f = os.path.join(os.environ['VOIX'], 'dix-f-usine', 'voix_finale.wav')
    if not os.path.exists(f): return None
    w = wave.open(f); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float).reshape(-1, w.getnchannels())[:, 0]; n = w.getframerate(); k = n // 30; e = np.array([np.sqrt((a[i:i + k] ** 2).mean()) for i in range(0, len(a) - k, k)]); return e / np.percentile(e, 97)
def micro():
    """un gros micro de studio : la grille en acier, le corps bleu nuit, tenu par sa fourche"""
    p = vide(); a = []; R0, zb, zh = .98, 1.28, 2.30; ray = lambda z: R0 if zb <= z <= zh else R0 * math.sqrt(max(0, 1 - ((zb - z if z < zb else z - zh) / R0) ** 2))
    corps = [(0, zb - R0)] + [(ray(zb - R0 + .02 + k * .08), zb - R0 + .02 + k * .08) for k in range(1, 14)] + [(R0, 1.52), (R0 + .02, 1.56), (R0 - .06, 1.62), (0, 1.62)]; a.append(brut(tourner(corps, 72), ma('nuit')))
    coeur = [(0, 1.5)] + [(.90 * ray(z), z) for z in (1.6, 1.9, 2.2, 2.4, 2.6, 2.8, 2.95, 3.08, 3.17)] + [(0, 3.19)]; a.append(brut(tourner(coeur, 48), ma('noir')))
    for k in range(17):
        z = 1.70 + k * .092; r = ray(z)
        if r > .12: o = brut(tore(r, .026), ma('acier')); o.location.z = z; a.append(o)
    for k in range(12):   # les nervures qui montent jusqu'en haut
        g = k * math.pi / 12; pts = [(ray(z) * 1.012, z) for z in [1.62 + .06 * n for n in range(28)] if z <= zh + R0 - .01]; pts = pts + [(0, zh + R0 * 1.012)] + [(-x, z) for x, z in reversed(pts)]; cu = bpy.data.curves.new('n', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .024; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for q, (x, z) in zip(sp.points, pts): q.co = (x * math.cos(g), x * math.sin(g), z, 1)
        o = bpy.data.objects.new('n', cu); bpy.context.collection.objects.link(o); o.data.materials.append(ma('acier')); a.append(o)
    for z, m_ in ((1.60, 'laiton'),): o = brut(tore(R0 + .02, .075), ma(m_)); o.location.z = z; a.append(o)
    a.append(tube(.13, .42, 0, 0, 0, 'acier', c=32)); a.append(tube(.62, .12, 0, 0, -.04, 'acier', c=48)); f = 1.22
    cu = bpy.data.curves.new('fourche', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .085; cu.bevel_resolution = 5; sp = cu.splines.new('POLY'); P_ = [(-f, 1.60)] + [(-f * math.cos(x), 1.45 - 1.22 * math.sin(x)) for x in [math.pi * k / 24 for k in range(25)]] + [(f, 1.60)]; sp.points.add(len(P_) - 1)
    for q, (x, z) in zip(sp.points, P_): q.co = (x, 0, z, 1)
    o = bpy.data.objects.new('fourche', cu); bpy.context.collection.objects.link(o); o.data.materials.append(ma('jaune')); a.append(o)
    for s_ in (-1, 1): b = tube(.17, .30, 0, 0, 0, 'laiton', c=32); b.rotation_euler.y = R(90); b.location = (s_ * 1.14, 0, 1.60); a.append(b)
    attacher(a, p); return p
def voix():
    """le gros micro qui parle, et ses barres qui dansent sur la vraie voix"""
    base(6.5, n=44, graine=11); machine(-1.5, .6, .2, 3.6, 2.8, 2.5); pv = micro(); pv.location = (-1.55, .35, 2.72); pv.rotation_euler = (R(-6), 0, R(-10))
    B = []; bloc(3.3, .9, .5, 2.0, -.2, .1, 'nuit', .2, .07); E = volume(); d0 = UP.G['voix']; bloc(3.3, .5, .12, 2.0, -.2, .58, 'jaune', .1, .03)
    for i in range(11): m = emission('b', ('#ffc21f', '#ffd75e', '#ff9f3a')[i % 3], 3.2); o = bloc(.19, .19, 1.0, .72 + i * .256, -.2, .68, m, .08, .04); B.append(o)
    en = [engrenage(.62), engrenage(.42, 9, 'cuivre')]; en[0].location = (-2.3, -.88, 1.15); en[1].location = (-1.28, -.88, 1.35); c = camera(0, -9, 4); r = random.Random(1); ph = [(r.uniform(0, 6), r.uniform(7, 15)) for _ in B]
    def a(t):
        cadrer(c, 'voix', t); i = (T_VOIX(d0 + t)) * 30; v = .55 + .4 * math.sin(t * 9) if E is None else float(np.interp(i, range(len(E)), E)); s = 1 + .05 * min(1.2, v); pv.scale = (1.28 * s, 1.28 * s, 1.28 * (1 + .02 * v)); t = math.floor(t * 15 + 1e-4) / 15; i = (T_VOIX(d0 + t)) * 30; v = .55 + .4 * math.sin(t * 9) if E is None else float(np.interp(i, range(len(E)), E))   # les barres changent quinze fois par seconde, comme sur un vrai appareil
        for k, o in enumerate(B): h = .25 + 3.1 * min(1.15, v) * math.exp(-((k - 5) / 4.2) ** 2) * (.55 + .45 * math.sin(ph[k][0] + ph[k][1] * t)); o.scale.z = max(.16, h)
        en[0].rotation_euler.y = 2.2 * t; en[1].rotation_euler.y = -3.0 * t
    return a
def T_VOIX(t):
    """l'instant du film, ramené à l'instant de la voix (sans les pauses ajoutées)"""
    return UP.T.dans_voix(t) if hasattr(UP.T, 'dans_voix') else t
def monte():
    """les images arrivent une par une ; la presse les assemble"""
    base(6.5, n=44, graine=14); T1 = Tapis(28, 0, 1.4, 1.9); I = []; v = 2.3
    for i in range(9): q = panneau(1.35, 2.4, tuile(i), .10); d = bloc(1.47, 2.52, .10, 0, 0, 0, 'nuit', .13, .03, 90); d.location = (0, .12, 0); d.parent = q; f = bloc(1.1, .7, .14, 0, 0, 0, 'jaune', .06, .03); f.location = (0, .1, -1.33); f.parent = q; I.append((q, i * 1.75 - 9.5))
    machine(5.4, .2, .2, 3.4, 3.2, 5.2); bloc(1.7, .5, 3.0, 3.9, -.1, 1.5, 'noir', .1, .04, rz=0); cheminee(6.0, .5, 5.2); g = engrenage(.75); g.location = (5.5, -1.52, 2.3); bras = vide(-3.6, 1.9, 5.9); a1 = bloc(.42, .42, 3.4, 0, 0, 0, 'jaune', .14, .06); a1.rotation_euler.x = R(152); a1.parent = bras; j = brut(boule(.40, 40), ma('nuit')); j.parent = bras; bloc(.7, .7, 5.9, -3.6, 1.9, 0, 'nuit', .2, .06); c = camera(0, -9, 4)
    def a(t):
        cadrer(c, 'monte', t); T1.va(v * t); g.rotation_euler.y = -2.4 * t; bras.rotation_euler.x = R(10 * math.sin(t * v / 1.75 * 2 * math.pi))
        for k, (o, x) in enumerate(I): o.location = (x + v * t, 0, 1.47 + 1.40); o.rotation_euler.z = R(-10)
    return a
def sortie():
    """et hop : la vidéo jaillit de la machine"""
    base(6.0, n=44, graine=17); machine(0, .9, .2, 5.2, 3.0, 2.0); bloc(2.6, 1.3, .16, 0, .4, 2.16, 'noir', .2, .04); [cheminee(x, 1.7, 2.1, h) for x, h in ((-1.9, 3.0), (1.9, 3.6))]; v = panneau(2.05, 3.64, None, .16); ecran_suivi('film', v, None, 1.2); d = bloc(2.19, 3.78, .14, 0, 0, 0, 'nuit', .22, .05, 90); d.location = (0, .16, 0); d.parent = v; G_ = [engrenage(.7), engrenage(.48, 9, 'cuivre'), engrenage(.7)]
    for g, x, z in zip(G_, (-1.75, -.62, 1.7), (.95, .98, .95)): g.location = (x, -.72, z)
    V, F, n = [], [], 7 * 24; res = []   # le ressort qui la pousse
    me = bpy.data.meshes.new('res'); K = 10
    for i in range(n + 1): [V.append((0, 0, 0)) for _ in range(K)]
    for i in range(n): F += [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j] for j in range(K)]
    me.from_pydata(V, [], F); [setattr(p, 'use_smooth', True) for p in me.polygons]; objet('res', me, ma('acier')); h0 = UP.HOP; c = camera(0, -9, 4)
    def a(t):
        cadrer(c, 'sortie', t); q = t - h0; z = -3.9 + 4.75 * ressort(q, 11, 5.5) if q > 0 else -3.9; v.location = (0, .15, 2.2 + z + 1.86); v.rotation_euler = (0, R(3 * math.sin(q * 12) * math.exp(-3 * max(0, q)) if q > 0 else 0), R(5 * math.sin(t * 1.3))); zb = v.location.z - 1.95; P = []
        for i in range(n + 1):
            w = i / 24 * 2 * math.pi; zz = 1.6 + (max(1.7, zb) - 1.6) * i / n; x, y = .55 * math.cos(w), .15 + .55 * math.sin(w)
            for j in range(K): s = 2 * math.pi * j / K; P += [x + .07 * math.cos(s) * math.cos(w), y + .07 * math.cos(s) * math.sin(w), zz + .07 * math.sin(s)]
        me.vertices.foreach_set('co', P); me.update()
        for k, g in enumerate(G_): g.rotation_euler.y = (1 if k % 2 else -1) * t * (2.4 if q < 0 else 3.4)
    return a
def nervure(x, r_, m, e=.05, n=28, K=10):
    """un demi-anneau, pour les côtes du casque"""
    V, F = [], []
    for i in range(n + 1):
        a = math.pi * i / n
        for j in range(K): s = 2 * math.pi * j / K; q = r_ + e * math.cos(s); V.append((x + e * math.sin(s), q * 1.06 * math.cos(a), q * 1.05 * math.sin(a) + .02))
    for i in range(n): F += [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j] for j in range(K)]
    me = bpy.data.meshes.new('nerv'); me.from_pydata(V, [], F); [setattr(p, 'use_smooth', True) for p in me.polygons]; return objet('nerv', me, m)
def tuile(i):
    """une image de la vidéo, prête à être montée"""
    L = sorted(pathlib.Path(os.environ['FILM']).glob('*.jpg')); return emission('image', image=L[(i * 26 + 6) % len(L)], force=.85)
def casque():
    """le casque de chantier, que personne ne porte"""
    p = vide(); j = ma('jaune'); a = brut(tourner([(0, .98), (.25, .95), (.52, .82), (.74, .58), (.84, .30), (.86, .06), (.86, 0), (.80, 0), (.78, .30), (.0, .90)], 64), j); a.scale = (.92, 1.08, 1); b = brut(tourner([(.80, .06), (1.05, .02), (1.08, -.01), (1.05, -.03), (.80, .0)], 64), j); b.scale = (.92, 1.10, 1); k = [a, b]
    for x in (-.22, 0, .22): q = nervure(x, .93 if x == 0 else .87, j); k.append(q)
    attacher(k, p); return p
def vide_():
    """personne : un tabouret, un casque, et le compteur à zéro"""
    base(6.0, n=44, graine=20, force=.8); bloc(5.6, .5, 3.1, 0, 1.6, 4.0, 'nuit', .3, .10); bloc(5.2, .1, 2.7, 0, 1.33, 4.2, 'noir', .2, .03); e = panneau(5.0, 2.5, None, .14); ecran_suivi('compteur', e, None, 1.0); e.location = (0, 1.26, 5.55); [bloc(.36, .36, 4.2, x, 1.7, 0, 'jaune', .1, .04) for x in (-2.2, 2.2)]
    tube(.80, .22, 0, -.4, 1.9, 'rouge', b=.07, c=64); [tube(.06, 1.95, .52 * math.cos(a), -.4 + .52 * math.sin(a), .95, 'acier', rx=10 * math.sin(a) * -1, ry=10 * math.cos(a), c=16) for a in (.785, 2.356, 3.927, 5.498)]; k = casque(); k.location = (0, -.4, 2.04); k.rotation_euler = (R(0), R(0), R(24)); projecteur(0, -3.5, 10, (0, -.4, 2), 1500, '#ffe2ab', 34, .7, .3); c = camera(0, -9, 4); return lambda t: cadrer(c, 'vide', t)
PRISES = {'clavier': clavier, 'hall': hall, 'idees': idees, 'texte': texte, 'voix': voix, 'monte': monte, 'sortie': sortie, 'vide': vide_, 'fin': fin}
PRISES = {n: (f, D_[n], UP.images(n)) for n, f in PRISES.items()}
if __name__ == '__main__': lancer(PRISES, detoure=True)
