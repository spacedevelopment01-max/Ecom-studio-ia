"""Le film « La montre » (Clap, luxe). python montre.py <plan> <dossier> <image,image… | a-b> [échantillons] [échelle %]"""
from horlo import *
ROM = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
def aiguille(L, w, h, m='orpoli', parent=None, q=.22):
    P = [(0, -q * L, 0), (-w, .10 * L, 0), (0, L, 0), (w, .10 * L, 0), (0, .10 * L, h), (0, -q * L, h * .4), (0, L, h * .2)]; me = D.meshes.new('a'); me.from_pydata(P, [], [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0), (0, 1, 2, 3)]); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return objet('aiguille', me, m, parent)
def tourbillon(r, parent, loc=(0, 0, 0)):
    """la cage qui tourne, son balancier et son ressort bleu"""
    c = vide('cage', parent, loc); anneau(r * .90, r, -.03, .03, 'orpoli', c, b=.012, n=96)
    for i in range(3): p = facettes(r * .10, r * .92, .035, 'orpoli', c, (0, 0, .03)); p.rotation_euler.z = TAU * i / 3
    b = vide('balancier', c, (0, 0, -.10)); anneau(r * .66, r * .78, -.025, .025, 'orbrosse', b, b=.01, n=96)
    for i in range(3): p = objet('b', decoupe([[(-r * .035, 0), (r * .035, 0), (r * .035, r * .70), (-r * .035, r * .70)]], .03, .005), 'orbrosse', b); p.rotation_euler.z = TAU * i / 3 + .5
    for i in range(12): a = TAU * i / 12; tour([(0, .05), (r * .05, .045), (r * .05, -.045), (0, -.05)], 16, 'orpoli', b, (r * .72 * math.cos(a), r * .72 * math.sin(a), 0))
    fil([((.08 + .50 * i / 260) * r * math.cos(i * .145), (.08 + .50 * i / 260) * r * math.sin(i * .145), 0) for i in range(260)], .0022, 'bleui', b, (0, 0, .04), larg=.012); tour([(0, .10), (r * .09, .09), (r * .12, .06), (r * .12, 0)], 32, 'rubis', c, (0, 0, .03)); return c, b
def vis(parent, loc, r=.07, m='bleui'):
    o = objet('vis', decoupe([rond(r, 32)], .06, .014, 3), m, parent, loc); q = objet('fente', decoupe([[(-r * .82, -r * .13), (r * .82, -r * .13), (r * .82, r * .13), (-r * .82, r * .13)]], .008, .001), 'onyx', o, (0, 0, .0285)); o.rotation_euler.z = al(loc[0] * 9, loc[1]) * PI; return o
def pierre(parent, loc, r=.07):
    anneau(r * 1.05, r * 1.45, -.02, .028, 'orpoli', parent, loc, b=.008, n=40); return tour([(r * .22, .012), (r * .45, .030), (r * .85, .026), (r * 1.05, .0), (r * 1.05, -.03)], 40, 'rubis', parent, loc)
def boitier(M):
    C = vide('boitier', M); B = vide('lunette', M); G = vide('verre', M)
    tour(arrondi([(1.97, -.60), (2.12, -.60), (2.27, -.38), (2.29, -.12), (2.24, .05), (1.97, .05)], .06, 6), 192, 'orpoli', C, ferme=True, angle=50); tour(arrondi([(1.93, .06), (2.245, .06), (2.245, .15), (2.06, .40), (1.93, .41)], .035, 6), 192, 'orpoli', B, ferme=True, angle=50)
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = objet('corne', decoupe([[(y * sy, z) for y, z in ((1.70, -.12), (1.98, .06), (2.32, .02), (2.62, -.22), (2.78, -.60), (2.66, -.70), (2.42, -.52), (2.1, -.46), (1.70, -.48))][::sy]], .30, .045, 4, 50), 'orpoli', C, (sx * 1.18, 0, 0)); q.rotation_euler = (PI / 2, 0, PI / 2)
    c = vide('couronne', C, (2.50, 0, -.24)); q = roue(.23, 26, .30, 0, .1, m='orpoli', parent=c, axe=False, biseau=.025); q.rotation_euler.y = PI / 2; q = tour([(0, .02), (.10, .0), (.10, -.03)], 32, 'rubis', c, (.15, 0, 0)); q.rotation_euler.y = PI / 2
    P = [(1.94 * math.sin(.20 * k / 10) / math.sin(.20), .37 + .10 * (math.cos(.20 * k / 10) - math.cos(.20)) / (1 - math.cos(.20))) for k in range(11)]; v = tour(P, 128, 'verre', G); v.visible_shadow = False; return C, B, G
def cadran(M, trou=.44, yt=-.86):
    K = vide('cadran', M); objet('plat', decoupe([rond(1.93, 192), rond(trou, 96, 0, yt)], .05, .008), 'cadran', K, (0, 0, -.025)); anneau(trou - .005, trou + .055, -.04, .035, 'orpoli', K, (0, yt, 0), b=.02, n=96)
    pts = [[(r * math.sin(a + d), r * math.cos(a + d)) for r, d in ((1.70, -w), (1.70, w), (1.83, w), (1.83, -w))] for i in range(60) for a in [TAU * i / 60] for w in [.018 if i % 5 == 0 else .0055]]; objet('minutes', decoupe(pts, .03, .004), 'orpoli', K, (0, 0, .015)); objet('filets', decoupe([rond(1.665, 192), rond(1.65, 192)], .016, .002), 'orpoli', K, (0, 0, .008)); N = []
    for i, s in enumerate(ROM):
        a = TAU * i / 12
        if i == 6: continue
        o = texte(s, .34, .05, .011, 'cinzel-900', 'orsatin', K, (1.44 * math.sin(a), 1.44 * math.cos(a), .03)); o.rotation_euler.z = -a; N.append(o)
    return K, N
def aiguilles(M):
    h, m, s = vide('h', M, (0, 0, .09)), vide('m', M, (0, 0, .155)), vide('s', M, (0, 0, .215)); aiguille(1.02, .105, .05, parent=h); aiguille(1.56, .080, .045, parent=m); facettes(.022, 1.68, .016, 'orpoli', s, pointe=.1); q = facettes(.03, .42, .016, 'orpoli', s); q.rotation_euler.z = PI; anneau(.045, .085, -.01, .02, 'orpoli', s, (0, -.46, 0), b=.008, n=40)
    for e, r in ((h, .13), (m, .105), (s, .085)): tour([(0, .055), (r * .7, .055), (r, .035), (r, -.02), (0, -.02)], 48, 'orpoli', e)
    tour([(0, .095), (.03, .09), (.055, .07), (.055, .04)], 32, 'rubis', s); return h, m, s
def mouvement(M):
    """les étages cachés sous le cadran"""
    P = vide('platine', M, (0, 0, -.52)); objet('p', decoupe([rond(1.94, 128), rond(.16, 32, .62, .55), rond(.12, 32, -.75, .35), rond(.12, 32, .95, -.45), rond(.36, 48, 0, -.86)], .07, .012), 'perlage', P); [pierre(P, (x, y, .04)) for x, y in ((1.35, .7), (-1.3, .85), (-1.2, -.7), (.3, 1.4), (1.3, -.95))]; [vis(P, (1.72 * math.cos(a), 1.72 * math.sin(a), .045)) for a in (.35, 1.9, 3.4, 5.3)]
    R = vide('rouages', M, (0, 0, -.34)); L = [(roue(.72, 72, .08, 6, m='or', parent=R, loc=(.62, .55, 0)), 1), (roue(.40, 40, .08, 5, m='rose', parent=R, loc=(-.42, .97, .02)), -1.8), (roue(.56, 56, .07, 5, m='acier', parent=R, loc=(-1.02, .22, -.02)), 1.2857), (roue(.30, 30, .08, 4, m='or', parent=R, loc=(1.32, -.25, .02)), -2.4), (roue(.46, 46, .07, 5, m='rose', parent=R, loc=(1.05, -.95, 0)), 1.565), (roue(.34, 34, .08, 4, m='or', parent=R, loc=(-.95, -.80, .03)), -2.1)]
    Q = vide('ponts', M, (0, 0, -.20)); a = [(1.90 * math.cos(q), 1.90 * math.sin(q)) for q in np.linspace(.15, 2.0, 24)]; objet('pont', decoupe([a + [(-.45, .75), (.05, .25), (.75, .10)], rond(.40, 48, .62, .75)], .07, .016, 3), 'geneve', Q); b = [(1.90 * math.cos(q), 1.90 * math.sin(q)) for q in np.linspace(2.35, 3.95, 22)]; objet('pont', decoupe([b + [(-.62, -.72), (-.55, -.1), (-.75, .75)], rond(.30, 48, -1.15, .1)], .07, .016, 3), 'geneve', Q)
    [vis(Q, (x, y, .045)) for x, y in ((1.55, .75), (-.1, 1.7), (-1.5, .85), (-1.35, -.95), (.2, .45))]; [pierre(Q, (x, y, .038)) for x, y in ((.15, 1.05), (1.25, .35), (-.9, -.6), (-.95, .85))]; return P, R, L, Q
def montre():
    M = vide('montre'); C, B, G = boitier(M); K, N = cadran(M); h, m, s = aiguilles(M); t, b = tourbillon(.40, M, (0, -.86, -.07)); P, R, L, Q = mouvement(M); fond = tour(arrondi([(0, -.66), (1.98, -.66), (1.98, -.60), (0, -.60)], .02), 128, 'orbrosse', M)
    def va(H, bat=0.):   # H = l'heure (en tours de la grande aiguille)
        m.rotation_euler.z = -TAU * H; h.rotation_euler.z = -TAU * H / 12; t.rotation_euler.z = bat * .8; b.rotation_euler.z = 2.2 * math.sin(bat * 14)
        for o, v in L: o.rotation_euler.z = bat * 1.4 * v
    return dict(M=M, boitier=C, lunette=B, verre=G, cadran=K, chiffres=N, h=h, m=m, s=s, tourb=t, bal=b, platine=P, rouages=R, L=L, ponts=Q, fond=fond, va=va)
PLANS = {}
def plan(a, b):
    def f(fn): PLANS[fn.__name__] = (a, b, fn); return fn
    return f
@plan(0, 6)
def heures():
    """l'accroche : les aiguilles s'emballent, la caméra plonge sur le cadran"""
    W = montre(); W['verre'].children[0].hide_render = True; L = plateau(); C = camera(42, .5); d, vd, g = poussiere(90, .012); P = np.stack([g.uniform(-3, 3, 90), g.uniform(-3, 3, 90), g.uniform(.5, 2.6, 90)], 1)
    def anim(t):
        u = max(0., t / (6 * T)); W['va'](.155 + 5.5 * u ** 1.5 + .4 * u, t * 2.2); W['s'].rotation_euler.z = -TAU * (.60 + 9 * u); W['h'].rotation_euler.z = -TAU * (.83 + 1.6 * u); L(mel(-.2, 2.6, u)); a = mel(-2.25, -1.15, sort(u, 1.6)); r, z = mel(3.9, 2.35, sort(u, 1.7)), mel(4.6, 1.75, sort(u, 1.7)); vd(P + np.array((.2, .1, .5)) * t)
        C((r * math.cos(a), r * math.sin(a), z), (0, fmt(.05, 0), 0), mel(-.16, .08, u), net=(0, 0, .1), f=mel(1.4, .7, u), foc=mel(34, 40, u), dec=fmt((0, 0), (0, .10)))
    return anim
def coupe_en_deux(o):
    """tranche un chiffre par le milieu : rend les deux moitiés"""
    R = []
    for s in (-1, 1):
        b = bmesh.new(); b.from_mesh(o.data); r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(-s, .25 * -s, 0), clear_outer=True); bmesh.ops.triangle_fill(b, use_beauty=True, use_dissolve=True, edges=[e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]); me = D.meshes.new('m'); b.to_mesh(me); b.free(); q = objet('moitie', me, 'orsatin', o.parent, o.location[:]); q.rotation_euler = o.rotation_euler; q['z'] = o.rotation_euler.z; q['s'] = s; q['p'] = tuple(o.location); R.append(q)
    o.hide_render = True; return R
@plan(6, 9)
def couper():
    """l'aiguille passe comme une lame et tranche les heures"""
    W = montre(); W['verre'].children[0].hide_render = True; L = plateau(); C = camera(50, 1.2); N = {i: coupe_en_deux(W['chiffres'][k]) for k, i in enumerate([j for j in range(12) if j != 6])}; d, vd, g = poussiere(160, .011, graine=3); D0 = g.normal(0, 1, (160, 3)); qui = g.integers(0, 5, 160)
    W['s'].scale = (1.8, 1.02, 1.5); W['s'].location.z = .10
    def anim(t):
        u = t / (3 * T); W['va'](.62, t); W['h'].rotation_euler.z = -TAU * .52; W['m'].rotation_euler.z = -TAU * .42; x = mel(9.6, 14.7, doux(u) * .75 + .25 * u); W['s'].rotation_euler.z = -TAU * x / 12; L(1.1 + .9 * u); P = np.zeros((160, 3))
        for i, H in N.items():
            i_ = i + 12 if i < 6 else i; q = (x - i_) * .22 if i >= 9 or i < 4 else 0
            for h in H: v = max(0, q); h.location = Vector(h['p']) + Vector((h['s'] * .42 * sort(v * 1.4, 2) * math.cos(h['z']), h['s'] * .42 * sort(v * 1.4, 2) * math.sin(h['z']), .9 * v)); h.rotation_euler = (v * 2.6, h['s'] * v * 5, h['z'] - h['s'] * v * 1.6)
        for j, i_ in enumerate((10, 11, 12, 13, 14)): m = qui == j; v = max(0, (x - i_) * .22); a = TAU * i_ / 12; P[m] = np.array((1.44 * math.sin(a), 1.44 * math.cos(a), .08)) + D0[m] * np.array((.5, .5, .9)) * sort(v, 2) + np.array((0, 0, .5)) * v - np.array((0, 0, 9 if v <= 0 else 0))
        vd(P); a = mel(-1.95, -1.25, u); C((fmt(1.25, 2.4) * math.cos(a), fmt(1.25, 2.4) * math.sin(a), mel(fmt(1.35, 2.7), fmt(1.0, 2.2), u)), (0, fmt(1.30, 1.05), .22), mel(.12, -.07, u), net=(.0, 1.40, .1), f=1.4, foc=fmt(38, 44), dec=fmt((0, .02), (0, .06)))
    return anim
@plan(9, 12)
def caler():
    """deux rouages qui n'arrivent pas à s'emboîter, puis qui s'emboîtent"""
    plateau_ = plateau(); C = camera(50, 1.2); objet('p', decoupe([rond(6, 96)], .08, .01), 'sombre', None, (0, 0, -.62)); A = roue(1.5, 40, .20, 6, m='orbrosse', loc=(-1.42, 0, 0)); B = roue(.98, 26, .20, 5, m='rose', loc=(1.09, 0, 1)); E = roue(1.15, 30, .16, 5, m='acierbrosse', loc=(2.55, 1.55, -.1)); F = roue(.8, 21, .16, 4, m='or', loc=(-1.2, 2.35, -.1)); G = roue(1.3, 34, .16, 6, m='acierbrosse', loc=(.6, -2.2, -.32))
    [vis(None, (x, y, -.55), .16) for x, y in ((.1, 1.6), (-2.6, -1.9), (2.4, -.4))]; [pierre(None, (x, y, -.56), .15) for x, y in ((-.2, -1.0), (1.2, 1.1), (-2.7, 1.6))]
    def anim(t):
        x = t / T; u = x / 3; r = max(0, x - 2.05); rot = .10 * math.sin(x * 9) * (1 - k01(x, 1.9, 2.05)) + 2.6 * r ** 1.6; A.rotation_euler.z = rot; F.rotation_euler.z = -rot * 40 / 21 + .1; G.rotation_euler.z = -rot * 40 / 34; E.rotation_euler.z = rot * 40 / 30 + .05
        h = .62; z = min(abs(math.sin(PI * k01(x, 0, 1))) * h + .22, 9) if x < 1 else (abs(math.sin(PI * (x - 1))) * .42 + .22 if x < 2 else mel(.22, 0, entre((x - 2) / .1))); B.location.z = z; B.rotation_euler = ((.16 * math.sin(x * PI * 1.0 + .6) if x < 2 else 0), (.12 * math.cos(x * 7) if x < 2 else 0), -rot * 40 / 26 + TAU / 52 + (.28 * math.sin(x * 11) * (1 - k01(x, 1.9, 2.05))))
        plateau_(.4 + 1.3 * u); a = mel(-1.9, -1.35, u); s = .05 * math.exp(-9 * abs(x - 1)) * math.sin(x * 60) + .05 * math.exp(-9 * max(0, x - 2.1)) * math.sin(x * 60) * (x > 2.05)
        C((.2 + fmt(3.7, 4.5) * math.cos(a), fmt(3.7, 4.5) * math.sin(a), mel(2.5, 1.7, u) + s), (.12, .1, .05), mel(-.14, .07, u), net=(.2, -.2, .1), f=1.5, foc=fmt(38, 40), dec=fmt((0, .02), (0, .10)))
    return anim
@plan(12, 16)
def recommencer():
    """tout repart en arrière : les heures se recollent, les aiguilles tournent à l'envers"""
    W = montre(); W['verre'].children[0].hide_render = True; L = plateau(); C = camera(40, 1.); N = {i: coupe_en_deux(W['chiffres'][k]) for k, i in enumerate([j for j in range(12) if j != 6])}
    def anim(t):
        u = max(0., t / (4 * T)); W['va'](.7 - 7 * u ** 1.2, -t * 3); W['s'].rotation_euler.z = TAU * 8 * u; W['h'].rotation_euler.z = TAU * (1.9 * u + .1); L(2.4 - 3.2 * u)
        for i, H in N.items():
            v = (1 - sort((u - .05 * (11 - i) * .9) / .42, 3)) * 1.0
            for h in H: h.location = Vector(h['p']) * (1 + .35 * v) + Vector((h['s'] * .5 * v * math.cos(h['z']), h['s'] * .5 * v * math.sin(h['z']), (.7 + .5 * al(i, h['s'])) * v)); h.rotation_euler = (v * 2.6, h['s'] * v * 4, h['z'] - h['s'] * v * 1.6)
        a = mel(-.9, -2.6, doux(u)); r, z = mel(1.9, 2.9, u), mel(2.4, 5.4, sort(u, 2)); C((r * math.cos(a), r * math.sin(a), z), (0, 0, 0), mel(.35, -.2, u), net=(0, 0, .1), f=2., foc=fmt(36, 36), dec=fmt((0, 0), (0, .08)))
    return anim
def eclats(n=64, R=1.93, graine=5):
    """brise un disque de verre en morceaux (cellules de Voronoï), plus petits près du choc"""
    g = np.random.default_rng(graine); a = g.uniform(0, TAU, n); r = R * g.uniform(0, 1, n) ** .8; P = np.stack([.25 + r * np.cos(a), .2 + r * np.sin(a)], 1); O = []
    for i in range(n):
        poly = [np.array(p) for p in rond(R, 48)]
        for j in range(n):
            if i == j or not poly: continue
            m, v = (P[i] + P[j]) / 2, P[j] - P[i]; new = []
            for k in range(len(poly)):
                p, q = poly[k], poly[(k + 1) % len(poly)]; dp, dq = (p - m) @ v, (q - m) @ v
                if dp <= 0: new.append(p)
                if dp * dq < 0: new.append(p + (q - p) * dp / (dp - dq))
            poly = new
        if len(poly) < 3: continue
        c = np.mean(poly, 0); q = [tuple(p - c) for p in poly]; A = sum(q[k][0] * q[(k + 1) % len(q)][1] - q[(k + 1) % len(q)][0] * q[k][1] for k in range(len(q))) / 2
        if A > .004: O.append((q, c, A))
    return O
def verre_epais():
    m = D.materials.new('eclat'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; t.nodes.remove(t.nodes['Principled BSDF']); g = n('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .01; tr = n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.965, .985, 1., 1); f = n('ShaderNodeLayerWeight'); f.inputs[0].default_value = .32; k = n('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = .75; k.inputs[2].default_value = .07; t.links.new(f.outputs['Facing'], k.inputs[0]); mx = n('ShaderNodeMixShader'); t.links.new(k.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(g.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); MAT['eclat'] = m
@plan(16, 24)
def arret():
    """tic… tac… le verre éclate, et tout s'arrête en l'air ; seule la caméra tourne encore"""
    W = montre(); W['verre'].children[0].hide_render = True; verre_epais(); M = W['M']; M.rotation_euler.x = PI / 2; L = plateau(); C = camera(45, 2.); E = []
    for q, c, A in eclats():
        o = objet('eclat', decoupe([q], .045, .006, 1, 20), 'eclat', M, (c[0], c[1], .42)); o.visible_shadow = False; v = Vector((c[0] * 1.1 + al(len(E), 1, -.3, .3), c[1] * 1.1 + al(len(E), 2, -.3, .3), al(len(E), 3, 1.1, 4.2) * (1.25 - .35 * math.hypot(*c)))); E.append((o, Vector((c[0], c[1], .42)), v, Vector((al(len(E), 4, -3, 3), al(len(E), 5, -3, 3), al(len(E), 6, -2, 2)))))
    F = [(o, Vector(o.location), o.rotation_euler.z, i) for i, o in enumerate(W['chiffres'])]; d, vd, g = poussiere(260, .014, graine=8); G = g.normal(0, 1, (260, 3)); G[:, 1] = -np.abs(G[:, 1]) * 1.9
    def anim(t):
        x = t / T; u = x / 8; tic = min(2, math.floor(x)) + ress((x - math.floor(x)) * T, 7, 22) if x < 2 else 3; W['va'](.168, .9 + min(t, 2 * T) * .8); W['h'].rotation_euler.z = -TAU * .84; W['s'].rotation_euler.z = -TAU * (.955 + .0167 * tic); q = max(0, t - 2 * T); e = 1 - math.exp(-5.2 * q) + .035 * q
        for o, p, v, r in E: o.location = p + v * e; o.rotation_euler = r * e; o.hide_render = q <= 0
        for o, p, z, i in F: o.location = p + Vector((p.x * .10, p.y * .10, (.35 + .5 * al(i, 9))) ) * e; o.rotation_euler = (.5 * e * al(i, 7, -1, 1), .5 * e * al(i, 8, -1, 1), z)
        W['h'].location.z = .09 + .5 * e; W['m'].location.z = .155 + .95 * e; W['s'].location.z = .215 + 1.4 * e; W['lunette'].location.z = .25 * e; vd(np.array((0, -.4, 0)) + G * e * .95, 1. if q > 0 else .001); L(.3 + 1.6 * u, True)
        w = k01(x, 2, 7.6); a = mel(-1.35, -2.75, doux(w)) if x > 2 else -1.35 - .02 * x; r = mel(9.6, 7.6, k01(x, 0, 2)) if x < 2 else mel(7.6, 9.2, math.sin(PI * w) * .8) - 2.6 * entre(k01(x, 7, 8), 2); C((r * math.cos(a), r * math.sin(a), mel(.35, 1.7, math.sin(PI * .5 * w))), (0, -.5 * w, 0), mel(0, .14, math.sin(PI * w)), net=(0, -.35 - .8 * w, 0), f=2.4, foc=fmt(40, 40), dec=fmt((0, 0), (0, .06)))
    return anim
@plan(24, 30)
def eclate():
    """la montre éclate en étages ; la caméra plonge au milieu, au travers de tous les anneaux"""
    W = montre(); W['verre'].children[0].hide_render = True; W['fond'].hide_render = True; W['platine'].children[0].hide_render = True; L = plateau(); C = camera(24, 3.5); K = W['cadran']; [setattr(o, 'hide_render', True) for o in K.children if o.name.startswith('plat')]; g = random.Random(4); QU = []
    for i in range(12): q = objet('quartier', decoupe([secteur(.10, 1.93, TAU * i / 12, TAU * (i + 1) / 12, .006, 16)], .05, .008), 'cadran', W['M'], (0, 0, -.02)); QU.append((q, TAU * (i + .5) / 12))
    for o in K.children: o['r0'] = 1
    X = [roue(g.uniform(.25, .8), n, .09, g.choice((4, 5, 6)), m=g.choice(('or', 'rose', 'acier', 'orbrosse'))) for n in [g.randrange(20, 44, 2) for _ in range(34)]]; XP = [(g.uniform(0, TAU), g.uniform(1.15, 2.7), -2.6 - .50 * i, g.uniform(-3, 3), g.uniform(.3, 1.2)) for i in range(34)]
    A = [(anneau(r, r + .10, -.05, .05, m, None, b=.02), z) for r, z, m in ((1.75, -5.5, 'orpoli'), (1.55, -8.2, 'rose'), (1.85, -10.8, 'orpoli'), (1.45, -13.2, 'acier'))]; d, vd, gg = poussiere(420, .016, graine=6); P = np.stack([gg.normal(0, 1.7, 420), gg.normal(0, 1.7, 420), gg.uniform(-17, 5, 420)], 1)
    def anim(t):
        x = t / T; u = x / 6; e = sort(x / 1.6, 4) + .16 * x; W['va'](.168, t * 3); L(1.2 * u); W['lunette'].location.z = 2.3 * e; W['boitier'].location.z = -.9 * e; W['h'].location.z = .09 + 1.0 * e; W['m'].location.z = .155 + 1.35 * e; W['s'].location.z = .215 + 1.7 * e
        for o, a in ((W['h'], .6), (W['m'], 2.8), (W['s'], 4.6)): o.location.x, o.location.y = 1.25 * e * math.cos(a), 1.25 * e * math.sin(a); o.rotation_euler.x = .8 * e
        K.location.z = .55 * e; K.scale = (1 + .16 * e,) * 3; K.rotation_euler.z = .5 * e; W['tourb'].location = (0, -.86 - 1.5 * e, -.07 - .5 * e)
        for q, a in QU: f = sort((x - .15) / 1.5, 3); q.location = (1.25 * f * math.cos(a), 1.25 * f * math.sin(a), -.02 + .1 * f); q.rotation_euler = (0, 0, .9 * f)
        for k, z in (('ponts', -1.6), ('rouages', -2.3), ('platine', -3.2)): W[k].location.z = z * e
        for o in W['ponts'].children: v = Vector((o.location.x, o.location.y, 0)); 
        W['ponts'].scale = (1 + .55 * e, 1 + .55 * e, 1); W['rouages'].scale = (1 + .75 * e, 1 + .75 * e, 1); W['platine'].scale = (1 + .5 * e, 1 + .5 * e, 1); W['rouages'].rotation_euler.z = -.8 * e
        for o, (a, r, z, v, w) in zip(X, XP): o.location = (r * math.cos(a + .5 * t), r * math.sin(a + .5 * t), z); o.rotation_euler = (w * math.sin(a), w * math.cos(a), v * t * 2)
        for (o, z), k in zip(A, range(4)): o.location.z = z; o.rotation_euler = (.5 * math.sin(t * 2.5 + k * 1.7), .5 * math.cos(t * 2.1 + k), 0)
        vd(P); z = mel(6.6, 5.6, k01(x, 0, .6)) if x < .6 else 5.6 - 20.5 * k01(x, .6, 6) ** 1.55; r = .34 * k01(x, 1, 3); C((r * math.cos(t * 2), r * math.sin(t * 2), z), (.12 * math.cos(t * 2 + .6), .12 * math.sin(t * 2 + .6), z - 3), .5 + 1.5 * u, net=(0, 0, z - 2.6), foc=mel(28, 19, k01(x, .6, 3)), f=3.5)
    return anim
def bandes(l, h, n, ep, m, parent, loc, sens=1):
    """les bandes obliques d'un clap, incrustées en or dans la laque"""
    p = l / n; R = []
    for i in range(n):
        x0 = -l / 2 + i * p + p * .06; q = [(x0 + (0 if sens > 0 else h * .7), -h / 2), (x0 + p * .5 + (0 if sens > 0 else h * .7), -h / 2), (x0 + p * .5 + (h * .7 if sens > 0 else 0), h / 2), (x0 + (h * .7 if sens > 0 else 0), h / 2)]; q = [(max(-l / 2, min(l / 2, x)), y) for x, y in q]
        if abs(q[0][0] - q[1][0]) > .05 or abs(q[2][0] - q[3][0]) > .05: R.append(q)
    return objet('bandes', decoupe(R, ep, .012, 2, 40), m, parent, loc)
def clap():
    """le clap de haute horlogerie : laque noire, cadre d'or, et le mouvement de la montre qui bat derrière sa fenêtre"""
    M = vide('clap'); P = {}; P['corps'] = objet('corps', decoupe([[(x, y) for x, y in ((-1.80, -1.45), (1.80, -1.45), (1.80, .82), (-1.80, .82))], rond(.86, 96, 0, -.33)], .34, .05, 4, 50), 'onyx', M); P['cadre'] = objet('cadre', decoupe([[(-1.90, -1.55), (1.90, -1.55), (1.90, .90), (-1.90, .90)], [(-1.78, -1.43), (1.78, -1.43), (1.78, .78), (-1.78, .78)]], .42, .035, 4, 50), 'orpoli', M)
    P['hublot'] = anneau(.84, .97, -.1, .24, 'orpoli', M, (0, -.33, 0), b=.04); f = vide('fond', M, (0, -.33, -.12)); objet('f', decoupe([rond(.9, 64)], .04, .005), 'sombre', f); P['fond'] = f; r1 = roue(.44, 44, .06, 6, m='or', parent=M, loc=(-.30, -.10, .02)); r2 = roue(.30, 30, .06, 5, m='rose', parent=M, loc=(.40, -.33, .02)); r3 = roue(.24, 24, .06, 4, m='acier', parent=M, loc=(-.22, -.80, .03)); r4 = roue(.22, 22, .06, 4, m='or', parent=M, loc=(.30, .22, .0)); P.update(r1=r1, r2=r2, r3=r3, r4=r4)
    a, b, c = .17, .30, .50; tr = objet('jouer', decoupe([[(-.26, -.38), (.44, 0), (-.26, .38)], [(-.19, -.265), (.30, 0), (-.19, .265)]], .07, .02, 3, 50), 'orpoli', M, (0, -.33, .17)); P['jouer'] = tr
    P['bas'] = b0 = vide('bas', M, (0, 1.12, 0)); dalle(3.8, .40, .34, .04, .03, 'onyx', b0); bandes(3.72, .34, 7, .06, 'orpoli', b0, (0, 0, .17), 1); br = vide('bras', M, (-1.84, 1.36, 0)); P['bras'] = br; dalle(3.8, .40, .34, .04, .03, 'onyx', br, (1.86, .22, 0)); bandes(3.72, .34, 7, .06, 'orpoli', br, (1.86, .22, .17), -1); anneau(.0, .17, .15, .26, 'orpoli', br, (.04, .02, 0), b=.03, n=64); tour([(0, .33), (.06, .32), (.10, .28), (.10, .2)], 32, 'rubis', br, (.04, .02, 0)); V_ = [vis(M, (x, y, .20), .07, 'bleui') for x, y in ((-1.55, -1.2), (1.55, -1.2), (-1.55, .55), (1.55, .55))]; P.update({f'v{i}': v for i, v in enumerate(V_)}); N = texte('CLAP', .36, .06, .010, 'cinzel-900', 'orsatin', M, (0, .0, .2)); N.hide_render = True
    def bat(t):
        for o, v in ((r1, 1), (r2, -44 / 30), (r3, -44 / 24), (r4, -2)): o.rotation_euler.z = t * 2.2 * v
    return M, P, bat
@plan(30, 36)
def forge():
    """toutes les pièces tournoient et s'assemblent en un clap d'or et de laque, qui claque"""
    M, P, bat = clap(); M.rotation_euler.x = PI / 2; L = plateau(); C = camera(42, 2.8); B = {k: Vector(o.location) for k, o in P.items()}; O = ['fond', 'r1', 'r3', 'r2', 'r4', 'hublot', 'corps', 'cadre', 'jouer', 'v0', 'v1', 'v2', 'v3', 'bas', 'bras']; g = random.Random(9); X = [(roue(g.uniform(.12, .42), g.randrange(14, 34, 2), .07, 4, m=g.choice(('or', 'rose', 'acier'))), g.uniform(0, TAU), g.uniform(2.6, 5.5), g.uniform(-2.4, 2.4), g.uniform(.6, 1.5)) for _ in range(26)]; d, vd, gg = poussiere(500, .015, graine=2); G = gg.normal(0, 1, (500, 3)); G /= np.linalg.norm(G, axis=1)[:, None]; F = gg.uniform(1.2, 4.6, 500); S0 = np.stack([gg.uniform(0, TAU, 500), gg.uniform(1.5, 6, 500), gg.uniform(-2.5, 2.5, 500)], 1)
    def anim(t):
        x = t / T; u = x / 6; bat(t + 1.5)
        for i, k in enumerate(O):
            o = P[k]; p = sort((x - .16 * i * 1.15) / 2.1, 3); a = (1 - p) * 4.2 + i * 2.4 * (1 - p); r = (1 - p) * (5 + 2 * al(i)); o.location = B[k] + Vector((r * math.cos(a), r * math.sin(a), (1 - p) * al(i, 2, -3, 5)));
            z = (0 if k[0] != 'r' or k == 'bras' else o.rotation_euler.z); o.rotation_euler = ((1 - p) * 6 * al(i, 3, -1, 1), (1 - p) * 6 * al(i, 4, -1, 1), z + (1 - p) * 4)
        o = P['bras']; o.rotation_euler.z += .62 * sort((x - 2.8) / 1.4) * (1 - entre((x - 4.78) / .22, 2)) if x < 5 else .05 * math.exp(-10 * (x - 5) * T) * abs(math.sin((x - 5) * 14))
        for o, a, r, z, v in X: q = k01(x, 0, 4.4); r_ = r * (1 - entre(q, 2.2)) + .02; a_ = a + 1.5 * x * v; o.location = (r_ * math.cos(a_), r_ * math.sin(a_) * .8 + .5, z * (1 - entre(q, 2)) - .2); o.rotation_euler = (a + t * 3 * v, t * 2, t * 6); o.scale = (max(.001, 1 - entre(q, 5)),) * 3
        c = x - 5; vd((np.array((0, 0, 1.2)) + G * (F * sort(c * T / .9, 3))[:, None] * np.array((1.25, .8, .9))) if c > 0 else np.stack([S0[:, 1] * (1 - .6 * u) * np.cos(S0[:, 0] + 1.6 * x), S0[:, 1] * (1 - .6 * u) * np.sin(S0[:, 0] + 1.6 * x), S0[:, 2]], 1)); L(-.6 + 2.0 * u, True)
        a = mel(-2.35, -1.42, sort(u, 1.8)); r = mel(7.5, 12.2, sort(x / 2.2, 2)) if x < 2.2 else mel(12.2, fmt(10.6, 11.4), doux((x - 2.2) / 2.6)) - .5 * (sort(c / .5) if c > 0 else 0); s = .10 * math.exp(-8 * max(0, c) * T) * math.sin(c * 40) if c > 0 else 0; C((r * math.cos(a), r * math.sin(a), mel(1.6, .5, u)), (s, 0, .42 + s), mel(-.22, .0, sort(u, 2)), net=(0, -.2, 0), f=2.4, foc=fmt(50, 46), dec=fmt((0, 0), (0, .06)))
    return anim
@plan(36, 40)
def theme():
    """la grande lunette gravée : on tourne, ça clique, c'est choisi"""
    L = plateau(); C = camera(46, 1.6); A = vide('anneau'); R = 3.6; TH = ['MYSTÈRE', 'ESPACE', 'HISTOIRE', 'ANIMAUX', 'CUISINE', 'SPORT', 'SCIENCE', 'VOYAGE']; tour(arrondi([(3.02, -.35), (4.25, -.35), (4.25, -.05), (4.10, .06), (3.12, .30), (3.02, .30)], .04, 5), 256, 'laque', A, ferme=True, angle=50); tour(arrondi([(4.12, -.30), (4.42, -.30), (4.42, .02), (4.12, .10)], .05, 5), 256, 'orpoli', A, ferme=True, angle=50); tour(arrondi([(2.82, -.30), (3.10, -.30), (3.10, .40), (2.82, .40)], .05, 5), 256, 'orpoli', A, ferme=True, angle=50); pente = math.atan2(.24, .98); rn = roue(4.44, 120, .22, 0, m='orbrosse', parent=A, axe=False, biseau=.02, loc=(0, 0, -.18)); rn.data = decoupe([[((4.42 + .05 * math.sin(k * PI / 4)) * math.cos(TAU * k / 960), (4.42 + .05 * math.sin(k * PI / 4)) * math.sin(TAU * k / 960)) for k in range(960)], rond(4.2, 128)], .22, .012); rn.data.materials.append(MAT['orbrosse'])
    MO = {}
    for i, w in enumerate(TH):
        a = -PI / 2 + TAU * i / 8; e = vide('mot', A); e.rotation_euler.z = a + PI / 2; m = MAT['orsatin'].copy(); o = texte(w, fmt(.62, .44), .06, .012, 'cinzel-900', 'orsatin', e, (0, -3.62, .20)); o.rotation_euler.x = pente; o.data.materials.clear(); o.data.materials.append(m); MO[i] = m
        c = TAU * (i + .5) / 8 - PI / 2; tour([(0, .10), (.05, .09), (.08, .05), (.08, -.05)], 32, 'rubis', A, (3.62 * math.cos(c), 3.62 * math.sin(c), .17))
    po = objet('repere', decoupe([[(-.17, 0), (.17, 0), (0, -.34)]], .10, .03, 3, 50), 'rubis', None, (0, -2.62, .42)); objet('chaton', decoupe([[(-.26, .06), (.26, .06), (0, -.46)], [(-.155, 0), (.155, 0), (0, -.31)]], .12, .02, 3, 50), 'orpoli', None, (0, -2.62, .40)); objet('centre', decoupe([rond(2.8, 128)], .05, .01), 'cadran', A, (0, 0, .0)); Q = vide('q', None, (0, 0, .1)); [setattr(facettes(.10, 1.0, .05, 'orpoli', Q, (0, 0, 0), .3), 'rotation_euler', (0, 0, TAU * i / 12)) for i in range(12)]; anneau(.3, .5, 0, .16, 'orpoli', Q, b=.04)
    def anim(t):
        x = t / T; cr = sum(ress((x - k) * T, 4.5, 15) for k in (.35, 1.2, 2.05)); A.rotation_euler.z = -TAU / 8 * (cr - 3 + 1); Q.rotation_euler.z = t * .8; L(.4 + 1.5 * x / 4)
        for i, m in MO.items(): on = k01(x, 2.25, 2.5) if i == 1 else 0; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .60, .22, 1); b.inputs['Emission Strength'].default_value = .45 * on
        u = x / 4; C((mel(1.5, -.35, sort(u, 1.7)), mel(-7.4, -6.6, u), mel(3.3, 2.15, sort(u, 1.7))), (0, fmt(-3.15, -3.0), .1), mel(.14, -.02, sort(u)), net=(0, -3.62, .2), f=1.4, foc=mel(fmt(42, 40), fmt(50, 45), u), dec=fmt((0, .05), (0, .14)))
    return anim
VRAIES = [('dessin', 14, 72), ('quiz', 0, 72), ('film', 500, 590), ('peur', 0, 56), ('carte', 0, 72), ('film', 850, 930), ('etsi', 0, 60), ('dossier', 0, 72)]   # de vraies vidéos faites par Clap
@plan(40, 44)
def style():
    """le tambour de vitrines : huit vraies vidéos de Clap serties d'or"""
    L = plateau(); C = camera(40, 2.6); A = vide('tambour'); CL = VRAIES; h, l = 3.5, 1.97; r = (l / 2 + .16) / math.tan(PI / 8); VA = []; F = []
    for i, (c, i0, i1) in enumerate(CL):
        e = vide('face', A); e.rotation_euler = (0, 0, TAU * i / 8); m, va = film(f'f{i}', c, .95, i0, i1); VA.append(va); q = ecran(l, h, .16, m, e, (0, -r - .06, 0)); q.rotation_euler.x = PI / 2; o = objet('cadre', decoupe([[(x, y) for x, y in rr_(l + .20, h + .20, .24)], [(x, y) for x, y in rr_(l, h, .16)]], .20, .035, 3, 50), 'orpoli', e, (0, -r, 0)); o.rotation_euler.x = PI / 2; F.append((q, o)); p = tour([(0, 2.15), (.06, 2.12), (.09, 2.02), (.05, 1.95), (.05, -1.95), (.09, -2.02), (.06, -2.12), (0, -2.15)], 32, 'orpoli', e, (0, 0, 0)); a = PI / 8; p.location = (math.sin(a) * r / math.cos(PI / 8) * 1.02, -math.cos(a) * r / math.cos(PI / 8) * 1.02, 0)
    for z in (-2.02, 2.02): anneau(r * .55, r * 1.16, z - .08, z + .08, 'orpoli', A, b=.04)
    sol()
    def anim(t):
        x = t / T; cr = sum(ress((x - k) * T, 3.6, 13) for k in (.25, 1.1, 1.95)); A.rotation_euler.z = TAU / 8 * (cr - 3) ; [va(1.2 + i * .7 + t) for i, va in enumerate(VA)]; v = sort((x - 2.35) / .8, 3); [setattr(o, 'location', (0, -r - (.06 if o is F[0][0] else 0) - .9 * v, 0)) for o in F[0]]; L(-.5 + 1.8 * x / 4, True); u = x / 4; a = mel(-1.95, -1.52, sort(u, 1.8))
        R_ = mel(fmt(9.6, 11.6), fmt(11.4, 12.4), sort(u, 1.8)); C((R_ * math.cos(a), R_ * math.sin(a), mel(2.6, .35, sort(u))), (0, -1.0, 0), mel(-.22, .0, sort(u)), net=(0, -r - .5, 0), f=2.4, foc=fmt(38, 40), dec=fmt((0, 0), (0, .06)))
    return anim
def rr_(l, h, r): return [(cx + r * math.cos(math.radians(a0 + 9 * k)), cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]
def sol(z=-2.25, r=26):
    """un sol de laque noire : il double l'objet dans son reflet"""
    m = mat('sol', Base_Color=(.004, .003, .004), Roughness=.10); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .9; me = D.meshes.new('sol'); me.from_pydata([(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)], [], [(0, 1, 2, 3)]); return objet('sol', me, 'sol')
@plan(44, 47)
def idee():
    """l'ampoule : un globe de verre, un culot d'or, et le ressort de la montre pour filament"""
    L = plateau(); C = camera(48, 2.2); A = vide('ampoule'); P = [(1.12 * math.sin(a), .55 - 1.12 * math.cos(a) * -1) for a in np.linspace(0, 2.30, 40)]; P += [(mel(P[-1][0], .46, k) - .05 * math.sin(PI * k), mel(P[-1][1], -.92, k)) for k in np.linspace(.12, 1, 14)]; v = tour(P, 128, 'verre', A); v.visible_shadow = False
    tour(arrondi([(.44, -.86), (.56, -.86), (.56, -1.02), (.44, -1.02)], .03), 96, 'orpoli', A, ferme=True, angle=50); tour([(.50, -1.0)] + [(.50 + .035 * math.sin(k * PI / 3), -1.0 - .0148 * k) for k in range(40)] + [(.44, -1.62), (.26, -1.76), (.14, -1.80), (0, -1.82)], 96, 'orsatin', A); m = lumineux('filament', (1, .50, .14), 1.); em = [n for n in m.node_tree.nodes if n.type == 'EMISSION'][0]
    S_ = [((.05 + .47 * i / 230) * math.cos(i * .126), 0, .62 + (.05 + .47 * i / 230) * math.sin(i * .126)) for i in range(230)]; f = fil(S_, .008, m, A, larg=.02); [fil(p, .016, 'orpoli', A) for p in ([(-.16, 0, -.9), (-.16, 0, -.2), (-.52, 0, .25), (-.52, 0, .62)], [(.16, 0, -.9), (.16, 0, -.2), (.02, 0, .3), (.0, 0, .60)])]; tour([(0, .02), (.10, 0), (.13, -.3), (.24, -.9)], 48, 'verre', A, (0, 0, -.2))
    R = [(anneau(r, r + .09, -.06, .06, m_, None, (0, 0, .35), b=.02), k) for k, (r, m_) in enumerate(((1.62, 'orpoli'), (1.92, 'rose'), (2.24, 'orpoli')))]; G = [roue(.22 + .05 * (i % 3), 18 + 2 * (i % 3), .07, 4, m=('or', 'rose', 'acier')[i % 3], parent=R[i % 3][0], loc=((1.665, 1.965, 2.285)[i % 3] * math.cos(i * 2.1), (1.665, 1.965, 2.285)[i % 3] * math.sin(i * 2.1), .08)) for i in range(9)]
    lu = D.lights.new('l', 'POINT'); lu.color = (1, .52, .18); lu.shadow_soft_size = .3; lo = lie(D.objects.new('l', lu)); lo.location = (0, 0, .62)
    def anim(t):
        x = t / T; u = x / 3; on = k01(x, .42, .5) * (1 - .8 * (k01(x, .56, .58) - k01(x, .66, .68))) ; em.inputs[1].default_value = .25 + 7 * on; lu.energy = 420 * on; A.rotation_euler.z = -.5 + 1.0 * u; f.rotation_euler.y = 0; L(.2 + 1.6 * u)
        for o, k in R: o.rotation_euler = (1.2 + .5 * k + 2.2 * u * (1 if k % 2 else -1), .5 * k + 1.6 * u, 3 * u)
        a = mel(-2.1, -1.35, sort(u, 1.6)); r = mel(9.5, 7.0, sort(u, 1.8)); C((r * math.cos(a), r * math.sin(a), mel(-.9, .9, sort(u))), (0, 0, .05), mel(.18, -.05, u), net=(0, -.6, .4), f=1.8, foc=fmt(44, 42), dec=fmt((0, .05), (0, .08)))
    return anim
@plan(47, 50)
def voix():
    """la voix, en or liquide : chaque syllabe soulève une vague"""
    L = plateau(); C = camera(36, 2.); N = 420; q_ = np.linspace(-1, 1, N); q_ = np.sign(q_) * np.abs(q_) ** 1.35 * 9; X, Y = np.meshgrid(q_, q_); R = np.hypot(X, Y); me = D.meshes.new('mer'); i = np.arange(N * N).reshape(N, N); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); me.from_pydata(np.stack([X, Y, X * 0], -1).reshape(-1, 3).tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); objet('mer', me, 'orpoli'); A = np.arctan2(Y, X); co = np.stack([X, Y, X * 0], -1).astype(np.float32); GO = [(objet('goutte', sphere(.05 + .10 * al(k, 1) ** 2), 'orpoli'), al(k, 2, 0, TAU), al(k, 3, .05, 1.5), al(k, 4, 2.6, 5.6), al(k, 5, 0, .30)) for k in range(34)]; CO = (.05, .85, 1.70, 2.35)
    def anim(t):
        x = t / T; u = x / 3; H = .035 * np.sin(2.1 * X + 2.6 * t) * np.cos(1.7 * Y - 2.2 * t)
        for k, c in enumerate(CO):
            s = (x - c) * T
            if s <= 0: continue
            d = R - 5.2 * s; H += (.42 / (1 + 1.2 * s)) * np.exp(-(d / .75) ** 2) * np.cos(6.2 * d) * (1 + .10 * np.cos(9 * A + k)); H += 1.35 * math.sin(PI * k01(s, 0, .34)) * np.exp(-(R / (.22 + .25 * s)) ** 2) - .5 * math.sin(PI * k01(s, .16, .5)) * np.exp(-(R / .6) ** 2)
        co[..., 2] = H; me.vertices.foreach_set('co', co.ravel()); me.update()
        for o, a, w, v, r_ in GO:
            c = CO[int(a * 10) % 3]; s = (x - c) * T - r_ * .3; z = v * s - 5.2 * s * s; o.location = (w * s * 1.9 * math.cos(a), w * s * 1.9 * math.sin(a), z if s > 0 and z > -.2 else -5); o.scale = (1 - .12 * math.sin(s * 30), 1 - .12 * math.sin(s * 30), 1 + .2 * math.sin(s * 30))
        L(-.8 + 2.2 * u); a = mel(-1.1, -2.0, u); r = mel(6.8, 5.4, u); C((r * math.cos(a), r * math.sin(a), mel(1.15, 2.1, u)), (0, 0, fmt(.35, .25)), mel(-.10, .10, u), net=(0, -.3, .3), f=2.0, foc=fmt(38, 36), dec=fmt((0, .10), (0, .16)))
    return anim
def sphere(r, n=3): b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=r); me = D.meshes.new('s'); b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); return me
@plan(50, 53)
def images():
    """un diaphragme d'or qui s'ouvre et se referme sur de vraies images"""
    L = plateau(); C = camera(44, 3.); A = vide('objectif'); A.rotation_euler.x = PI / 2; n = 9; B = []; sol(-3.7)
    for i in range(n): e = vide('p', A); e.rotation_euler.z = TAU * i / n; o = objet('lame', decoupe([[(0, -1.55), (0, 1.35), (.25, 1.85), (1.7, 1.3), (1.85, -.6), (1.0, -1.75)]], .03, .010, 2, 40), 'orbrosse' if i % 2 else 'orsatin', e); o.rotation_euler.x = .085; B.append(o)
    tour(arrondi([(1.78, .10), (1.90, .42), (2.15, .50), (3.35, .50), (3.55, .30), (3.55, -.6), (3.3, -.6), (3.3, .10)], .06, 5), 192, 'onyx', A, ferme=True, angle=50); anneau(1.74, 1.90, .30, .48, 'orpoli', A, b=.04, n=192); anneau(3.30, 3.42, .44, .56, 'orpoli', A, b=.03, n=192); G = vide('g', A); objet('tr', decoupe([[(r * math.sin(a + w), r * math.cos(a + w)) for r, w in ((2.02 if i % 6 else 1.98, -.008), (2.02 if i % 6 else 1.98, .008), (2.16 if i % 6 else 2.28, .008), (2.16 if i % 6 else 2.28, -.008))] for i in range(72) for a in [TAU * i / 72]], .05, .004), 'orpoli', G, (0, 0, .50))
    for i, w in enumerate(('MYSTÈRE', 'ESPACE', 'HISTOIRE', 'ANIMAUX', 'CUISINE', 'SPORT', 'SCIENCE', 'VOYAGE')):
        for k, l in enumerate(w): a = TAU * i / 8 + (k - (len(w) - 1) / 2) * .088; o = texte(l, .27, .05, .006, 'cinzel-900', 'orsatin', G, (2.78 * math.sin(a), 2.78 * math.cos(a), .51)); o.rotation_euler.z = -a
    k_ = roue(3.62, 90, .55, 0, m='orbrosse', parent=A, axe=False, biseau=.03, loc=(0, 0, -.10)); k_.data = decoupe([[((3.62 + .05 * math.sin(k * PI / 4)) * math.cos(TAU * k / 960), (3.62 + .05 * math.sin(k * PI / 4)) * math.sin(TAU * k / 960)) for k in range(960)], rond(3.4, 128)], .5, .015); k_.data.materials.append(MAT['orbrosse'])
    E = []
    for j, (c, a, z) in enumerate((('film', 505, 560), ('peur', 0, 56), ('dessin', 14, 72))): m, va = film(f'i{j}', c, 1.05, a, z); q = ecran(4.2, 4.2, .02, m, A, (0, 0, -.45), ((.20, .7625), (.26, .8225), (.175, .7375))[j]); E.append((q, va))
    def anim(t):
        x = t / T; j = min(2, int(x + .10)); s = x + .10 - j; ouv = sort(s / .42, 3) * (1 - entre((s - .80) / .20, 2) if j < 2 else 1); d = mel(-.03, 1.50, ouv)
        for o in B: o.location = (d, -.35 * ouv, 0)
        G.rotation_euler.z = -.7 * (j + sort(s / .5)) + .1; A.rotation_euler.y = 0; k_.rotation_euler.z = G.rotation_euler.z; [setattr(q, 'hide_render', i != j) for i, (q, _) in enumerate(E)]; E[j][1](.2 + t); L(.6 + 1.3 * x, True); u = x / 3; a = mel(-1.98, -1.50, sort(u, 1.6)); r = mel(12.6, fmt(9.6, 12.2), sort(u, 1.6)) - 5.0 * entre((x - 2.1) / .9, 2); C((r * math.cos(a), r * math.sin(a), mel(1.4, .1, sort(u))), (0, 0, 0), mel(-.16, .02, u), net=(0, -.4, 0), f=3.2, foc=fmt(44, 42), dec=fmt((0, 0), (0, .05)))
    return anim
@plan(53, 56)
def musique():
    """la boîte à musique : le cylindre piqué d'or soulève les lames d'acier"""
    L = plateau(); C = camera(48, 1.4); n = 25; pas = .19; X = [(i - (n - 1) / 2) * pas for i in range(n)]; cy = vide('cyl', None, (0, .82, 0)); q = tour(arrondi([(0, -2.62), (.80, -2.62), (.80, 2.62), (0, 2.62)], .03), 160, 'orbrosse', cy, angle=50); q.rotation_euler.y = PI / 2
    for s in (-1, 1): q = roue(.98, 40, .14, 0, m='orpoli', parent=cy, axe=False, loc=(s * 2.76, 0, 0)); q.rotation_euler.y = PI / 2; q = tour([(0, .3), (.10, .28), (.14, .2), (.14, 0)], 32, 'rubis', cy, (s * 2.84, 0, 0)); q.rotation_euler.y = s * PI / 2
    g = random.Random(12); PI_ = []; V_ = []; pv = sphere(.036, 2)
    for i in range(n):
        for k in range(7):
            a = TAU * (k + g.random() * .8) / 7; PI_.append((i, a)); o = D.objects.new('pic', pv); lie(o); o.parent = cy; o.location = (X[i], -.815 * math.cos(a), .815 * math.sin(a))
    pv.materials.append(MAT['orpoli']); LA = []
    for i in range(n): e = vide('lame', None, (X[i], -1.95 + .55 * (1 - i / n), .06)); lo = -.02 - e.location.y; objet('l', decoupe([[(-.075, -.3), (.075, -.3), (.075, lo - .16), (.028, lo), (-.028, lo), (-.075, lo - .16)]], .05, .010, 2, 40), 'acier', e); LA.append(e)
    objet('talon', decoupe([[(-2.7, -3.0), (2.7, -3.0), (2.7, -1.62), (-2.7, -2.12)]], .22, .03, 3, 50), 'acierbrosse', None, (0, 0, .0)); [vis(None, (x, -2.55, .13), .17) for x in (-2.0, 0, 2.0)]; objet('socle', decoupe([rr_(9, 9, .3)], .1, .02), 'sombre', None, (0, 0, -1.05)); w = 2.9
    def anim(t):
        x = t / T; u = x / 3; cy.rotation_euler.x = -w * t
        for i, e in enumerate(LA):
            z = 0.
            for j, a in PI_:
                if j != i: continue
                p = ((w * t - a + .22) % TAU) - .22   # l'angle du picot par rapport à la pointe de la lame
                if -.22 < p < 0: z = max(z, (p + .22) / .22 * .10)
                elif p < 1.2: z += .045 * math.exp(-4.2 * p) * math.sin(p * 46)
            e.rotation_euler.x = z
        L(.3 + 1.7 * u); a = mel(-1.05, -1.85, u); r = mel(4.6, 5.6, u); C((r * math.cos(a) + .2, r * math.sin(a) + .2, mel(1.7, 2.7, u)), (mel(.5, -.1, u), -.10, .05), mel(.15, -.09, u), net=(0, -.15, .2), f=1.3, foc=fmt(40, 40), dec=fmt((0, .02), (0, .10)))
    return anim
def telephone(clip, h=3.2, f=1., parent=None, nom='t'):
    """un écran de téléphone en laque noire, cerclé d'or, qui joue une vraie vidéo ; debout, face à -y"""
    l = h * 9 / 16; e = vide('tel', parent); b = objet('c', decoupe([rr_(l + .16, h + .16, .26 * h / 3.2)], .16, .04, 4, 50), 'onyx', e); b.rotation_euler.x = PI / 2; a = objet('b', decoupe([rr_(l + .24, h + .24, .30 * h / 3.2), rr_(l + .13, h + .13, .245 * h / 3.2)], .20, .035, 4, 50), 'orpoli', e); a.rotation_euler.x = PI / 2; m, va = film(nom, clip[0], f, clip[1], clip[2]); q = ecran(l, h, .18 * h / 3.2, m, e, (0, -.085, 0)); q.rotation_euler.x = PI / 2; return e, va
@plan(56, 62)
def planetes():
    """ta vidéo est prête : elle monte au centre, les autres tournent autour comme des planètes"""
    L = plateau(); C = camera(40, 2.8); G, vg = telephone(VRAIES[0], 3.5, 1.0, None, 'g'); PT = [telephone(VRAIES[1 + k], 1.55, .95, None, f'p{k}') for k in range(6)]; R = [(anneau(r, r + .11, -.07, .07, m, b=.025, n=192), k) for k, (r, m) in enumerate(((2.75, 'orpoli'), (3.05, 'rose'), (3.35, 'orpoli')))]; sol(-2.9)
    for (o, k), r in zip(R, (2.75, 3.05, 3.35)): objet('gr', decoupe([[((r + a) * math.cos(b + w), (r + a) * math.sin(b + w)) for a, w in ((.02, -.004), (.09, -.004), (.09, .004), (.02, .004))] for i in range(120) for b in [TAU * i / 120]], .16, .003), 'onyx', o)
    d, vd, gg = poussiere(260, .014, graine=7); P = gg.normal(0, 2.6, (260, 3)); OR = vide('orbite'); orb = anneau(3.9 if not V else 3.5, 3.95 if not V else 3.55, -.02, .02, 'orpoli', OR, b=.008, n=192)
    def anim(t):
        x = t / T; u = x / 6; p = sort((x + .25) / 1.7, 3); G.location = (0, 0, mel(-3.4, 0, p)); G.rotation_euler.z = (1 - p) * -TAU * 1.5 + .16 * math.sin(t * 1.6) * p; vg(.3 + t); inc = fmt(.34, 1.12); OR.rotation_euler = (inc, 0, 0); ro = fmt(3.92, 3.52)
        for k, (e, va) in enumerate(PT):
            a = TAU * k / 6 + 1.15 * t + 1.2 * (1 - sort(x / 2.5)); q = sort((x + .35 - .10 * k) / 1.3, 3); r = ro * (1.9 - .9 * q); y, z = r * math.sin(a) * math.cos(inc), r * math.sin(a) * math.sin(inc); e.location = (r * math.cos(a), y, z + (1 - q) * 2); e.rotation_euler = (0, 0, .25 * math.sin(a * 1 + t) + (1 - q) * 3); va(t + k * .3)
        for o, k in R: o.rotation_mode = 'ZYX'; o.rotation_euler = (PI / 2 + .42 * math.sin(1.7 * t + k * 2.1), .42 * math.cos(1.4 * t + k * 1.3), 1.5 * t * (1 if k % 2 else -1)); o.location.y = .55
        vd(P + np.array((0, 0, .5)) * t); L(-.4 + 1.9 * u, True); a = mel(-2.3, -1.48, sort(u, 1.7)); r = mel(15, fmt(10.4, 14.0), sort(u, 1.7)) - 1.3 * entre((x - 4.8) / 1.2, 2); C((r * math.cos(a), r * math.sin(a), mel(3.4, .9, sort(u, 1.5))), (0, 0, 0), mel(-.2, .03, sort(u)), net=(0, -.4, 0), f=2.8, foc=fmt(42, 42), dec=fmt((0, 0), (0, .05)))
    return anim
@plan(62, 67)
def une_fois():
    """le poinçon d'or : il tombe une fois, une seule"""
    L = plateau(); C = camera(46, 2.6); l, h = fmt((5.6, 2.9), (3.3, 4.3)); objet('plaque', decoupe([rr_(l, h, .22)], .40, .06, 4, 50), 'laque', None, (0, 0, -.2)); objet('cadre', decoupe([rr_(l + .22, h + .22, .30), rr_(l + .02, h + .02, .23)], .50, .05, 4, 50), 'orpoli', None, (0, 0, -.18)); objet('f', decoupe([rr_(l - .34, h - .34, .12), rr_(l - .40, h - .40, .10)], .03, .006), 'orpoli', None, (0, 0, .012))
    TX = fmt([('PAYÉ', .62, 0, .80), ('UNE SEULE FOIS', .66, 0, -.04)], [('PAYÉ', .46, 0, 1.42), ('UNE', .92, 0, .62), ('SEULE', .80, 0, -.28), ('FOIS', .92, 0, -1.20)]); LT = [texte(w, s, .09, .014, 'cinzel-900', 'orsatin' if s > .5 else 'orpoli', None, (x, y, .03)) for w, s, x, y in TX]; LT += [vis(None, (sx * (l / 2 - .32), sy * (h / 2 - .32), .02), .085) for sx in (-1, 1) for sy in (-1, 1)]
    if not V: q = facettes(.05, 1.4, .03, 'orpoli', None, (-.7, -.72, .012)); q.rotation_euler.z = -PI / 2; q2 = facettes(.05, 1.4, .03, 'orpoli', None, (.7, -.72, .012)); q2.rotation_euler.z = PI / 2; tour([(0, .10), (.07, .09), (.11, .05), (.11, -.05)], 32, 'rubis', None, (0, -.72, .02)); LT += [q, q2]
    Z = vide('poincon'); objet('b', decoupe([rr_(l - .5, h - .5, .14)], .9, .06, 4, 50), 'orbrosse', Z, (0, 0, .45)); tour(arrondi([(0, .9), (.62, .9), (.62, 1.1), (.42, 1.3), (.42, 4.6), (0, 4.6)], .06, 5), 96, 'orpoli', Z, angle=50); d, vd, gg = poussiere(420, .016, graine=11); an = gg.uniform(0, TAU, 420); vv = gg.uniform(.6, 3.2, 420); vz = gg.uniform(.2, 2.6, 420); bx, by = (l / 2 - .2), (h / 2 - .2); W0 = np.stack([np.clip(1.6 * np.cos(an), -1, 1) * bx, np.clip(1.6 * np.sin(an), -1, 1) * by, an * 0 + .05], 1)
    def anim(t):
        x = t / T; c = (x - .95) * T; Z.location.z = 5.5 * (1 - entre(x / .95, 2.4)) if c < 0 else 6.5 * entre((x - 1.25) / .9, 1.7); [setattr(o, 'hide_render', c < 0) for o in LT]; k = max(0, c)
        vd(W0 + np.stack([np.cos(an) * vv, np.sin(an) * vv, vz], 1) * (sort(k / .8, 3) * 1.1) - np.array((0, 0, 1.6)) * k * k, 1. if c > 0 else .001); s = .09 * math.exp(-9 * k) * math.sin(k * 70) if c > 0 else 0; u = x / 5; L(-.2 + 2.3 * sort(u, 1.3)); a = mel(-1.0, -1.72, sort(u, 1.8)); r = mel(fmt(6.4, 7.4), fmt(4.4, 5.0), sort(u, 1.8)); z = mel(3.6, fmt(6.4, 7.6), sort(u, 1.8))
        C((r * math.cos(a) * .9, r * math.sin(a), z + s), (0, .0, s), mel(.12, -.02, sort(u)), net=(0, 0, .05), f=2.6, foc=fmt(44, 46), dec=fmt((0, 0), (0, .04)))
    return anim
@plan(67, 79)
def fin():
    """les heures reviennent une à une à leur place ; la montre repart, à toi"""
    W = montre(); W['verre'].children[0].hide_render = True; M = W['M']; M.rotation_euler.x = PI / 2; L = plateau(); C = camera(42, 3.2); F = [(o, Vector(o.location), o.rotation_euler.z, i) for i, o in enumerate(W['chiffres'])]; d, vd, g = poussiere(200, .014, graine=21); P = np.stack([g.uniform(-9, 5, 200), g.uniform(-3, 2, 200), g.uniform(-4, 5, 200)], 1); LE = []
    RO = []; ri = fmt(15.2, 17.2); c0, c1 = fmt((-2.35, -.1), (0, 1.55))   # des rouages au fond, jamais derrière un texte
    for k in range(26):
        q, y_ = al(k, 9), al(k, 4, 2.5, 9); xa, za = ((al(k, 3, -9, 4.5), al(k, 5, 2.4, 4.0)) if q < .6 else (al(k, 3, 2.9, 4.6), al(k, 5, -4.2, 3))) if not V else ((al(k, 3, 2.7, 4.3) * (1 if k % 2 else -1), al(k, 5, -2.2, 1.6)) if q < .5 else (al(k, 3, -4, 4), al(k, 5, -6.4, -3.9) if q < .85 else al(k, 5, 7.6, 9)))
        f = (ri + y_) / ri; RO.append((roue(al(k, 1, .22, .75), 18 + 2 * int(al(k, 2, 0, 9)), .10, 4 + k % 3, m=('or', 'rose', 'acier', 'orbrosse')[k % 4]), c0 + (xa - c0) * f, y_, c1 + (za - c1) * f, al(k, 6, -1.5, 1.5)))
    NX = fmt([-7.35, -6.20, -4.90, -3.52], [-1.95, -.75, .60, 2.02])
    for i, c in enumerate('CLAP'): o = texte(c, fmt(1.62, 1.72), .30, .035, 'cinzel-900', 'orpoli', None, (NX[i], 0, fmt(.62, 4.15))); o.rotation_euler.x = PI / 2; LE.append(o)
    texte('CLAP', .19, .03, .005, 'cinzel-900', 'orsatin', W['cadran'], (0, .74, .02)); W['L'][0][0]['x'] = 1
    def anim(t):
        x = t / T; h = 10 + 10 / 60; v = 1 - sort(x / 2.6, 3); W['va'](h - 5 * v, t * 1.3); W['h'].rotation_euler.z = -TAU * (h / 12 - 1.5 * v); s = math.floor(x) + ress((x - math.floor(x)) * T, 7, 22) if x > 2.6 else 2.6 * x / 2.6; W['s'].rotation_euler.z = -TAU * (.55 + .0167 * s - 3 * v)
        for o, p, z, i in F:
            n = i if i < 6 else i + 1; q = sort((x - .14 * n) / 1.15, 3); e = 1 - q; o.location = p * (1 + 1.3 * e) + Vector((0, 0, 4.2 * e)); o.rotation_euler = (5 * e * al(i, 1, -1, 1), 5 * e * al(i, 2, -1, 1), z + 2 * e)
        g_ = doux((x - 2.5) / 1.4)
        for i, o in enumerate(LE): q = ress((x - 3.0 - .28 * i) * T, 2.0, 8); o.location.z = fmt(.62, 4.15) + (1 - q) * 3.2; o.hide_render = q == 0; o.rotation_euler.z = (1 - q) * 1.4
        for o, x_, y_, z_, w_ in RO: o.location = (x_ + .12 * t * w_, y_, z_ + .10 * t); o.rotation_euler = (1.2 + w_ + .5 * t * w_, .6 * w_ + .4 * t, 2.2 * t * w_)
        vd(P + np.array((.12, 0, .22)) * t); L(-.5 + .62 * x * T * 1.1, True); u = k01(x, 0, 12); r = mel(7.4, fmt(15.2, 17.2), g_) - .10 * x + (1 - sort(x / 1.6)) * 1.5; a = mel(-1.95, -1.46, sort(x / 4, 2)) - .014 * x; cx, cz = mel(0, fmt(-2.35, 0), g_), mel(0, fmt(-.10, 1.55), g_)
        C((cx + r * math.cos(a), r * math.sin(a), cz + mel(.9, .25, g_)), (cx, 0, cz), mel(-.12, 0, sort(x / 3)), net=(0, -.1, 0), f=3.4, foc=fmt(42, 40), dec=(0, mel(0, fmt(0, .02), g_)))
    return anim
if __name__ == '__main__':
    nom, dos, im = sys.argv[1:4]; a, b, fn = PLANS[nom]; neuf(); matieres(); t = time.time(); anim = fn(); reglage(int(sys.argv[4]) if len(sys.argv) > 4 else 24, int(sys.argv[5]) if len(sys.argv) > 5 else 100, flou=not os.environ.get('NET')); print('décor', round(time.time() - t, 1), 's', flush=True)
    calcule(anim, range(*map(int, im.split('-'))) if '-' in im else [int(x) for x in im.split(',')], dos, a * T)
