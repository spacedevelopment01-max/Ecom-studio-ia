"""« La demande » : une boîte à bague s'ouvre, une pierre brute se taille en diamant, chaque facette devient une vidéo. Vraie 3D (Blender), 170 temps par minute."""
from joaillerie import *
T = 60 / 170; PLANS = {}
def plan(a, b):
    def f(fn): PLANS[fn.__name__] = (a, b, fn); return fn
    return f
@plan(0, 9)
def ouverture():
    """l'accroche : le coffret s'ouvre comme une fleur mécanique, la bague monte dans la lumière"""
    K, ouvre = coffret(); B, d, GR = bague(.76); L = nuit(); C = camera(40, 1.8); feu(); d0, vd, g = poussiere(220, .010, 'eclat'); an = g.uniform(0, TAU, 220); rr = g.uniform(.2, 2.6, 220); vz = g.uniform(.6, 4.5, 220)
    def anim(t):
        x = t / T; u = (x + 1.1) / 4.2; ouvre(max(0, u), .10); m = sort((x + .2) / 3.4, 3); B.location.z = mel(-.55, 1.12, m) + .05 * math.sin(t * 2.4); B.rotation_euler.z = -2.6 + 1.9 * t + 2.2 * m; d.rotation_euler.z = .8 * t
        q = sort((x - .1) / 7, 2.2); vd(np.stack([rr * q * np.cos(an + t), rr * q * np.sin(an + t), .3 + vz * q], 1), 1. if x > .1 else .001); L(.3 + 1.1 * t)
        v = x / 9; a = mel(-1.95, -1.25, v) ; r = mel(7.6, 4.6, sort(v, 1.6)) - 2.6 * entre((x - 6.6) / 2.4, 2.4); z = mel(4.6, 2.9, sort(v, 1.8)); C((r * math.cos(a), r * math.sin(a), z), (0, 0, mel(.55, fmt(1.75, 1.6), sort(x / 6))), mel(-.16, .05, sort(v)), net=(0, 0, B.location.z + 1.4), f=2.2, foc=fmt(40, 40), dec=fmt((0, 0), (0, .06)))
    return anim
@plan(9, 17)
def choix():
    """une pierre brute flotte au-dessus d'une serrure à deux bagues : on tourne, un thème ; on tourne, un style"""
    L = nuit(); C = camera(46, 2.2); r = 2.45; H = .80; P = en_objet(brute(3, .74), 'brute'); BA = []; ST = vide('serrure')
    for k, (mots, m0) in enumerate(((('MYSTÈRE', 'ESPACE', 'HISTOIRE', 'SCIENCE'), 0), (('DESSIN ANIMÉ', 'QUIZ', 'DOSSIER', 'MINI-SÉRIE'), 0))):
        G = vide('bague', ST, (0, 0, -1.75 - k * (H + .12))); tour(arrondi([(r - .3, -H / 2), (r, -H / 2), (r, H / 2), (r - .3, H / 2)], .02, 3), 240, 'nuit', G, ferme=True, angle=50)
        for z in (-H / 2, H / 2): anneau(r - .12, r + .055, z - .035, z + .035, 'platine', G, b=.02, n=240)
        W = [inscription(m, r + .015, .50 if k == 0 else .40, 'blanc', G, -PI / 2 + i * TAU / 4, .05, esp=.08) for i, m in enumerate(mots)]; [diamant('eclat', G, ((r + .03) * math.cos(a), (r + .03) * math.sin(a), 0), .075) for a in [-PI / 2 + (i + .5) * TAU / 4 for i in range(4)]]; BA.append(G)
    tour(arrondi([(0, .06), (r - .12, .06), (r - .12, -.1), (0, -.1)], .02), 200, 'nuit', ST, (0, 0, -1.75 + H / 2 - .08)); anneau(r + .02, r + .16, -.05, .05, 'platine', ST, (0, 0, -1.75 - 1.5 * H - .16), b=.03, n=240); BO = objet('repere', decoupe([[(-.17, .15), (.17, .15), (0, -.13)]], .10, .02), 'eclat', ST, (0, -r - .06, -1.75 + H / 2 + .16)); BO.rotation_euler = (PI / 2, 0, 0)
    d, vd, g = poussiere(160, .012, 'eclat', 4); Q = np.stack([g.uniform(-3.4, 3.4, 160), g.uniform(-2.5, 2.5, 160), g.uniform(-3, 2.4, 160)], 1)
    def anim(t):
        x = t / T
        for k, (x0, x1, to) in enumerate(((.0, 2.7, 1.6), (2.2, 5.3, -1.6))): q = k01(x, x0, x1); G = BA[k]; G.rotation_euler.z = to * TAU * (1 - (1 - q) ** 2.4) - to * TAU + (.05 * math.exp(-9 * (x - x1) * T) * math.sin(60 * (x - x1) * T) if x > x1 else 0)
        s = 1 + .05 * sum(math.exp(-14 * (x - c) * T) for c in (2.7, 5.3) if x >= c); P.scale = (s,) * 3; P.rotation_euler = (.3 + .4 * math.sin(t), .2, 1.6 * t + 1.2 * entre((x - 6) / 2, 2)); P.location.z = .02 + .07 * math.sin(3 * t); vd(Q + np.array((0, .1, .35)) * t); L(.2 + .8 * t, True)
        v = x / 8; a = mel(-2.15, -1.44, sort(v, 1.8)); r_ = mel(12, fmt(10.6, 11.8), sort(v, 1.6)) - 2.2 * entre((x - 6.4) / 1.6, 2.2); C((r_ * math.cos(a), r_ * math.sin(a), mel(2.6, .5, sort(v, 1.6))), (0, 0, mel(-.9, fmt(-1.25, -1.1), sort(v)) + 1.5 * entre((x - 6.2) / 1.8, 2)), mel(.16, -.02, sort(v)), net=(0, -1.6, -1.2), f=2.6, foc=fmt(42, 40), dec=fmt((-.17, -.075), (0, .02)))
    return anim
STADES = (0, 3, 6, 9)
@plan(17, 30)
def taille():
    """quatre coups de taille : à chaque verbe, la pierre perd ses morceaux et gagne ses facettes"""
    L = nuit(); C = camera(50, 2.4); feu(12); b = brute(); P = coupes(); X = vide('pierre'); ET = []; EC = []; g = np.random.default_rng(3); par = [[p for p in P if p[2] == s] for s in range(4)]; lam = lumineux('lame', (.55, .78, 1.), 14.)
    def fige(x0): o = en_objet(b.copy(), 'brute', 'etat', X, 'diamant'); ET.append((x0, o))
    fige(-9.)
    for s, L_ in enumerate(par):
        gr = max(1, len(L_) // (8 if s == 1 else 5)); lots = [L_[i:i + gr] for i in range(0, len(L_), gr)]
        for i, lot in enumerate(lots):
            x0 = STADES[s] + .12 + 1.5 * i / len(lots)
            for j, (n, d, _) in enumerate(lot):
                c = b.copy(); tranche(c, n, d, False)
                if len(c.verts) > 5 and (s != 1 or j % 2 == 0):
                    co = np.array([v.co[:] for v in c.verts]); ce = co.mean(0); ta = np.ptp(co, 0).max()
                    if ta > .12:
                        for v in c.verts: v.co = v.co - Vector(ce)
                        e = en_objet(c, 'brute' if s != 2 else ('rubis', 'saphir', 'emeraude', 'topaze')[len(EC) % 4], 'morceau', X, 'eclat' if s != 2 else ('rubis', 'saphir', 'emeraude', 'topaze')[len(EC) % 4]); EC.append((e, x0, Vector(ce), Vector(n), g.normal(0, 1, 3), g.uniform(.8, 1.5))); c = None
                if c: c.free()
                tranche(b, n, d)
            n, d, _ = lot[0]; rq = 1.55 + .5 * g.random(); q = fil([(rq * math.cos(w), rq * math.sin(w), 0) for w in np.linspace(0, TAU, 90, endpoint=False)], .010, lam, X, ferme=True); q.rotation_mode = 'QUATERNION'; q.rotation_quaternion = Vector(n).to_track_quat('Z', 'Y'); q.location = Vector(n) * d; q['x0'] = x0; EC.append((q, x0, None, None, None, None)); fige(x0)
    LET = [(texte(c, .34, .07, .010, 'playfair-display-800-normal', 'platine', None), g.uniform(0, TAU), g.uniform(-.7, .9), g.uniform(2.2, 4.2), g.normal(0, 3, 3)) for c in 'UNEHISTOIREQUITIENTENHALEINE']; ON = [anneau(1, 1.035, -.012, .012, 'platine', None, b=.006, n=160) for _ in range(7)]
    def anim(t):
        x = t / T; xi = round((t + 1e-6) * IPS + (17 * T * IPS)) / IPS / T - 17; vu = max(i for i, (c, o) in enumerate(ET) if c <= xi + 1e-6)
        for i, (c, o) in enumerate(ET): o.hide_render = i != vu
        for o, x0, ce, n, w, v in EC:
            k = (x - x0) * T
            if ce is None: o.hide_render = not (0 <= (xi - x0) * T < .10); continue
            o.hide_render = xi < x0 or (xi - x0) * T > 1.5; k = max(0, k); m = v * (2.6 * (1 - math.exp(-5 * k)) + .8 * k); o.location = ce + n * m + Vector((0, 0, -.5 * k * k)); o.rotation_euler = [float(q) * 3.2 * (1 - math.exp(-3 * k)) + .8 * float(q) * k for q in w]; o.scale = (1 - entre(k / 1.5, 3),) * 3
        for i, (o, a, z, v, w) in enumerate(LET): k = (x - .12 - .03 * i) * T; o.hide_render = not (0 < k < 1.15); m = .6 + v * (1 - math.exp(-3.2 * max(0, k))); o.location = (m * math.cos(a), m * math.sin(a), z * m * .7); o.rotation_euler = [float(q) * (.3 + max(0, k)) for q in w]; o.scale = (max(.001, sort(k / .1) * (1 - entre(k / 1.15, 4))),) * 3
        for i, o in enumerate(ON): k = (x - 3.0 - .30 * i) * T; o.hide_render = not (0 < k < .75); m = 1.0 + 4.6 * sort(k / .75, 1.7); o.scale = (m, m, 1 + 4 * (1 - k01(k, 0, .75))); o.rotation_euler = (PI / 2 + .3, 0, 0); o.location = (0, 0, 0)
        se = sum(.05 * math.exp(-10 * (x - c) * T) * math.sin(55 * (x - c) * T) for c in STADES if x >= c); X.rotation_euler = (.42 - .25 * sort((x - 9) / 3), se, .9 * t + sum(1.05 * sort((x - c) / 1.6, 3) for c in STADES)); L(.4 + 1.2 * t, True)
        i = min(3, int(x // 3)); u = k01(x - 3 * i, 0, 3.9 if i == 3 else 3); a0, a1, z0, z1, r0, r1, ro = ((-2.3, -1.9, 2.8, 1.6, 7.4, 6.0, .18), (-1.0, -1.35, -.6, .5, 7.2, 6.0, -.16), (-1.9, -1.45, 3.9, 3.0, 6.4, 5.4, .20), (-1.2, -1.57, .4, 1.5, 6.4, 4.7, -.10))[i]; e = sort(u, 2.2); a, z, r = mel(a0, a1, e), mel(z0, z1, e), mel(r0, r1, e) * fmt(1., 1.15); C((r * math.cos(a), r * math.sin(a), z + se), (0, 0, -.05), mel(ro, ro * .2, e), f=2.8, foc=fmt(46, 44), dec=fmt((-.15, 0), (0, .03)))
    return anim
VRAIES = [('dessin', 14, 72), ('quiz', 0, 72), ('peur', 0, 56), ('film', 850, 930), ('etsi', 0, 60), ('dossier', 0, 72), ('course2', 0, 90), ('film', 500, 590), ('carte', 0, 72)]   # de vraies vidéos faites par Clap
def facette_video(P, n, matiere, parent, zoom=1.):
    """une facette du diamant devient un écran : l'image est droite et remplit la facette"""
    n = Vector(n); Y = Vector((0, 1, 0)); v = (Y - n * n.dot(Y)).normalized(); u = v.cross(n); c = sum((Vector(p) for p in P), Vector()) / len(P); uv = [((Vector(p) - c).dot(u), (Vector(p) - c).dot(v)) for p in P]; w = max(abs(a) for a, b in uv); h = max(abs(b) for a, b in uv); k = max(w, h * 9 / 16) / zoom ** -1 if zoom > 1 else max(w, h * 9 / 16); me = D.meshes.new('fv'); me.from_pydata([tuple(Vector(p) - c) for p in P], [], [list(range(len(P)))]); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array([(.5 + a / k * .5, .585 + b / k * .5 * 9 / 16) for a, b in uv], np.float32).ravel())
    o = objet('facette', me, matiere, parent, c); o['n'] = tuple(n); o['c'] = tuple(c); return o
@plan(30, 41)
def prete():
    """le diamant est fini : ses facettes s'allument une à une, chacune joue une vraie vidéo de Clap"""
    L = nuit(force=1.25); C = camera(50, 3.2); feu(12); X = vide('x'); d = diamant('diamant', X); d.scale = (.994,) * 3; F = []
    for p in d.data.polygons:
        n = p.normal; P = [tuple(d.data.vertices[i].co) for i in p.vertices]
        if n.z > .99: F.append((-1, P, n))
        elif abs(math.degrees(math.acos(n.z)) - 34.5) < 1: F.append((round(math.atan2(n.y, n.x) / (TAU / 8)) % 8, P, n))
    F.sort(key=lambda f: f[0]); E = []
    for k, P, n in F: c, a, z = VRAIES[(k + 1) % 9]; m, va = film(f'fv{k}', c, 1.05, a, z); E.append((facette_video(P, n, m, X, 1.14 if k < 0 else 1.), va, 1.0 if k < 0 else 2.2 + .5 * k))
    AN = [(fil([(r * math.cos(w), r * math.sin(w), 0) for w in np.linspace(0, TAU, 160, endpoint=False)], .012, 'platine', None, ferme=True), r) for r in (1.75, 1.95, 2.2)]; PE = [[diamant('eclat', o, (r * math.cos(w), r * math.sin(w), 0), .06) for w in np.linspace(0, TAU, 9)[:8]] for o, r in AN]
    d0, vd, g = poussiere(260, .010, 'eclat', 9); Q = g.normal(0, 1, (260, 3)); Q /= np.linalg.norm(Q, axis=1)[:, None]; rr = g.uniform(1.4, 4.2, 260)[:, None]
    def anim(t):
        x = t / T; xi = round((t + 1e-6 + 30 * T) * IPS) / IPS / T - 30; q = sort(x / 3.2, 3); X.rotation_euler = (PI / 2 + .20 * math.sin(1.9 * t + .5) + .7 * (1 - q), .10 * math.sin(1.5 * t), (1 - q) * -7.0 + .10 * math.sin(1.3 * t))
        for o, va, x0 in E:
            o.hide_render = xi < x0; va(t); k = max(0, x - x0) * T; m = .34 * math.exp(-7 * k) * math.cos(13 * k); n, c = Vector(o['n']), Vector(o['c']); o.location = c + n * (.004 + max(0, m)); o.scale = (1 - .5 * math.exp(-16 * k),) * 3
        for i, (o, r) in enumerate(AN): e = sort((x + .3 - .4 * i) / 2.4, 3); o.rotation_mode = 'ZYX'; o.rotation_euler = (PI / 2 + .55 * math.sin(1.4 * t + 2 * i), .55 * math.cos(1.1 * t + 1.3 * i), 1.6 * t * (-1) ** i); o.scale = (max(.01, e),) * 3; o.hide_render = False
        vd(Q * rr * (.35 + .65 * sort(x / 2.5, 3)) + np.array((0, 0, .2)) * t); L(-.4 + 1.3 * t, True); p = entre((x - 8.6) / 2.4, 2.6); v = sort(x / 8, 1.8); a = mel(-2.25, -1.50, v); r = mel(6.4, fmt(4.25, 6.0), v) * (1 - p) + .62 * p; a = mel(a, -PI / 2, p); C((r * math.cos(a), r * math.sin(a), mel(1.6, .15, v) * (1 - p)), (0, 0, 0), mel(.22, -.04, v) * (1 - p), net=(0, -.33, 0), f=mel(3.2, 8, p), foc=fmt(47, 43), dec=fmt((-.16 * (1 - p), 0), (0, .03 * (1 - p))))
    return anim
@plan(41, 56)
def miroirs():
    """à l'intérieur du diamant : une salle de miroirs, où chaque vidéo se répète à l'infini"""
    L = nuit(); C = camera(20, 0); c_ = bpy.context.scene.cycles; c_.max_bounces = 12; c_.glossy_bounces = 12; mi = mat('miroir', Base_Color=(.90, .94, 1.), Metallic=1., Roughness=0.); S_ = []; h = 2.; w = h * 9 / 16; LO = 4.2
    for k, (cl, a, z) in enumerate((('dessin', 14, 72), ('dossier', 0, 72), ('peur', 0, 56))):
        G = vide('salle', None, (0, 0, 40 * k)); m, va = film(f'mi{k}', cl, 1.15, a, z); e = ecran(w, h, .015, m, G, (0, 0, 0)); e.rotation_euler = (PI / 2, 0, 0); e.location = (0, LO, 0); W = []
        R_ = 3.1; o_ = (R_ + LO) / R_; co = [(sx * w / 2, sz * h / 2) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(4): (x0, z0), (x1, z1) = co[i], co[(i + 1) % 4]; me = D.meshes.new('mur'); me.from_pydata([(x0, LO, z0), (x1, LO, z1), (x1 * o_, 0, z1 * o_), (x0 * o_, 0, z0 * o_)], [], [(0, 1, 2, 3)]); W.append(objet('mur', me, 'miroir', G))
        [fil([(x0 * .995, LO, z0 * .995), (x0 * o_ * .995, 0, z0 * o_ * .995)], .012, 'platine', G) for x0, z0 in co]; fil([(x0 * .99, LO - .01, z0 * .99) for x0, z0 in co], .018, 'platine', G, ferme=True)
        GE = [diamant(('diamant', 'rubis', 'saphir')[0] if False else 'eclat', G, (0, 0, 0), .05) for _ in range(9)]; S_.append((G, va, GE))
    def anim(t):
        x = t / T; xi = round((t + 1e-6 + 41 * T) * IPS) / IPS / T - 41; k = min(2, int(xi // 5)); u = max(0, x - 5 * k) / 5; G, va, GE = S_[k]
        for i, (g, _, _) in enumerate(S_): g.hide_render = i != k; [setattr(o, 'hide_render', i != k) for o in g.children]
        va(t * 1.0); G.rotation_mode = 'XYZ'; e = sort(u / .55, 2.6); p = entre((u - .72) / .28, 2.4); sg = (-1) ** k; y = mel(.10, 1.35, e) + .18 * u + (LO - 1.75) * p
        for i, o in enumerate(GE): a = TAU * i / 9 + t * 2.2; o.location = (.36 * w * math.cos(a) * 1.15, 1.6 + 2.2 * i / 9, .40 * h * math.sin(a)); o.rotation_euler = (t * 3 + i, t * 2, i)
        L(.6 * t, True); C((.18 * w * math.sin(2.1 * t) * (1 - p), y, .10 * h * math.cos(1.7 * t) * (1 - p) + 40 * k), (.10 * w * math.sin(1.2 * t + 1), LO, 40 * k), sg * (mel(.95, .06, e) - .22 * u * (1 - p)), foc=mel(fmt(15, 22), fmt(21, 27), e) + 12 * p, dec=(0, 0))
    return anim
@plan(56, 70)
def seul_oui():
    """l'alliance : UN SEUL OUI, elle pivote, UN SEUL PAIEMENT ; le diamant tourne au milieu"""
    L = nuit(force=1.15); C = camera(46, 2.6); feu(12); r = 2.3; H = .92; G = vide('alliance'); tour(arrondi([(r - .16, -H / 2), (r, -H / 2), (r, H / 2), (r - .16, H / 2)], .03, 3), 300, 'nuit', G, ferme=True, angle=50); tour([(r - .165, -H / 2), (r - .165, H / 2)], 300, 'platine', G)
    for z in (-H / 2, H / 2): anneau(r - .19, r + .075, z - .045, z + .045, 'platine', G, b=.03, n=300)
    A = inscription('UN SEUL OUI', r + .02, .48, 'blanc', G, -PI / 2, .07, esp=.09); B = inscription('UN SEUL PAIEMENT', r + .02, .37, 'blanc', G, PI / 2, .07, esp=.05); [diamant('eclat', G, ((r + .04) * math.cos(a), (r + .04) * math.sin(a), 0), .13) for a in (0, PI)]
    PV = [diamant('eclat', G, ((r - .06) * math.cos(a), (r - .06) * math.sin(a), z), .052) for a in np.linspace(0, TAU, 73)[:72] for z in (H / 2 + .05,)]; Dm = diamant('diamant', None, (0, 0, .75), 1.05)
    d0, vd, g = poussiere(200, .012, 'eclat', 12); an = g.uniform(0, TAU, 200); vv = g.uniform(.5, 2.4, 200); vz = g.uniform(-.8, 2.6, 200)
    def anim(t):
        x = t / T; q = sort((x + .4) / 2.4, 3); f = doux(k01(x, 6.4, 8.0)); f = f + .06 * math.sin(max(0, x - 8) * T * 22) * math.exp(-7 * max(0, x - 8) * T) if x > 8 else f
        G.rotation_euler = (0, .0 + .05 * math.sin(2 * t), mel(-2.6, 0, q) - .10 - .15 * (1 - k01(x, 6.4, 8.0)) + .035 * x + (PI - .34) * f); G.location.z = -.35 + .22 * math.sin(PI * k01(x, 6.4, 8.0)); Dm.rotation_euler = (.38 * math.sin(1.3 * t) + .25, .2 * math.cos(t), 2.2 * t + 3 * f); Dm.location.z = .78 + .06 * math.sin(3 * t) + .5 * math.sin(PI * k01(x, 6.4, 8.0))
        k = max(0, x - 8.0) * T; m = 1 - math.exp(-3.4 * k); vd(np.stack([(r + .1 + vv * m) * np.cos(an), (r + .1 + vv * m) * np.sin(an), -.35 + vz * m - .6 * k * k], 1), (1 - entre(k / 1.9, 2)) if k > 0 else .001); L(-.5 + .9 * t, True)
        v = x / 14; a = mel(-2.15, -1.48, sort(v * 1.6, 2)); r_ = mel(11.5, fmt(8.0, 10.6), sort(v * 1.7, 2)) - .5 * v; C((r_ * math.cos(a), r_ * math.sin(a), mel(4.2, 1.55, sort(v * 1.5, 2))), (0, 0, fmt(.10, .15)), mel(-.18, .03, sort(v * 1.5)), net=(0, -r, 0), f=2.8, foc=fmt(43, 42), dec=fmt((0, 0), (0, .02)))
    return anim
@plan(70, 84)
def fin():
    """le coffret se rouvre sur la bague ; le nom se pose ; la question reste"""
    K, ouvre = coffret(); B, d, GR = bague(.70); L = nuit(force=1.15); C = camera(44, 3.2); feu(); d0, vd, g = poussiere(260, .012, 'eclat', 21); P = np.stack([g.uniform(-9, 6, 260), g.uniform(-1, 4, 260), g.uniform(-3, 6, 260)], 1); W = larg_lettres('CLAP', 'playfair-display-800-normal', 1.9 * .72 / .72); esp = .26; tot = sum(W) + 3 * esp; X0 = fmt(-4.7, 0) - tot / 2; LE = []; xx = X0
    for c, l in zip('CLAP', W): o = texte(c, 1.9, .26, .03, 'playfair-display-800-normal', 'lettre', None, (xx + l / 2, 0, 0)); o.rotation_euler = (PI / 2, 0, 0); LE.append((o, xx + l / 2)); xx += l + esp
    zl = fmt(2.35, 4.55)
    def anim(t):
        x = t / T; ouvre(k01((x + .9) / 4.2), .10); m = sort((x + .2) / 3.2, 3); B.location.z = mel(-.55, .98, m) + .05 * math.sin(2.4 * t); B.rotation_euler.z = -1.2 + 1.5 * t; d.rotation_euler.z = .6 * t; vd(P + np.array((0, 0, .35)) * t)
        for i, (o, lx) in enumerate(LE): k = max(0, x - 1.0 - .5 * i) * T; e = sort(k / .42, 3); o.hide_render = k <= 0; o.location = (lx, mel(-3.5, 0, e), zl + (1 - e) * 1.2); o.rotation_euler = (PI / 2 + (1 - e) * 1.9, 0, (1 - e) * (-1) ** i * .8 + .05 * math.sin(1.6 * t + i))
        L(.35 + .55 * t, True); v = sort(x / 6, 2); r = mel(10.6, fmt(13.4, 16.4), v) - .06 * x; a = mel(-1.95, -PI / 2, v); cx, cz = fmt(-2.7, 0) * v, mel(1.2, fmt(1.35, 1.95), v); C((cx + r * math.cos(a), r * math.sin(a), mel(4.4, 2.7, v)), (cx, 0, cz), mel(-.10, 0, v), net=(0, 0, 1.2), f=3.6, foc=fmt(44, 44))
    return anim
if __name__ == '__main__':
    nom, dos, im = sys.argv[1:4]; a, b, fn = PLANS[nom]; neuf(); bijoux(); reglage(int(sys.argv[4]) if len(sys.argv) > 4 else 8, int(sys.argv[5]) if len(sys.argv) > 5 else 100, flou=not os.environ.get('NET')); t = time.time(); anim = fn(); print('décor', round(time.time() - t, 1), 's', flush=True)
    calcule(anim, range(*map(int, im.split('-'))) if '-' in im else [int(x) for x in im.split(',')], dos, a * T)
