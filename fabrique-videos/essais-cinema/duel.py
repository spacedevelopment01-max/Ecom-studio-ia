"""Essai 1 · Le duel en armures : un chevalier (estoc) contre un samouraï (katana), sous la pluie. python duel.py <images> [dossier]"""
import sys; sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from armure import *
DUREE = 15.0
# chaque plan : début, fin, instant du choc, geste du chevalier et du samouraï au moment du choc, avance du geste (temps du film -> temps du geste, autour du choc)
AV = [(-1.2, -.62), (-.45, -.42), (-.16, -.20), (0, 0), (.07, .012), (.35, -.05), (1.0, -.16), (1.9, -.26), (3, -.32)]
PLANS = [dict(a=0., b=2.3, choc=.55, ch=7.30, sa=13.90), dict(a=2.3, b=4.6, choc=3.05, ch=5.25, sa=1.35), dict(a=4.6, b=6.6, choc=4.95, ch=10.80, sa=10.90), dict(a=6.6, b=9.3, choc=7.40, ch=16.05, sa=1.40),
         dict(a=9.3, b=10.6, choc=14.8, ch=5.25, sa=1.35, fin=1), dict(a=10.6, b=11.9, choc=14.8, ch=5.25, sa=1.35, fin=1), dict(a=11.9, b=15., choc=14.8, ch=5.25, sa=1.35, fin=1)]
FEUX = [(-4.6, 5.2, 0), (5.4, 4.4, 1), (-7.5, -1.5, 2), (1.2, 9.5, 3), (8.5, -2.6, 4)]
def plan(t): return next((i for i, p in enumerate(PLANS) if t < p['b']), len(PLANS) - 1)
def geste_t(p, k, t):
    """où en est le geste : l'élan, le choc, puis les lames qui se repoussent, au ralenti"""
    if 'fin' in p: return p[k] + cle(t - 9.3, [(0, -1.10 if k == 'ch' else -.72), (1.3, -1.0 if k == 'ch' else -.84), (2.6, -.86 if k == 'ch' else -.96), (4.0, -.60), (5.0, -.36), (5.5, 0), (6, .02)])
    return p[k] + cle(t - p['choc'], AV)
VIT = [(-9, 1), (-.12, 1), (.03, .10), (.9, .14), (1.25, .5), (1.5, 1), (9, 1)]
def monde(t):
    """le temps qui passe vraiment dans la scène : plein régime avant le choc, presque arrêté après"""
    s = 0.
    for i, p in enumerate(PLANS):
        if t <= p['a']: break
        n = 60; x = np.linspace(p['a'], min(t, p['b']), n + 1); v = np.array([.55 if i in (4, 5) else 1. if 'fin' in p else entre_v(q - p['choc']) for q in x]); s += float(((v[1:] + v[:-1]) / 2).sum() * (x[1] - x[0]))
    return s
def entre_v(x): return float(np.interp(x, [a for a, _ in VIT], [b for _, b in VIT]))
def camera(t, C):
    """C : ce que la caméra suit (entre les deux têtes, la tête du samouraï, ou les lames qui se croisent)"""
    i = plan(t); p = PLANS[i]; u = (t - p['a']) / (p['b'] - p['a']); x, y, z = C; s = math.exp(-max(0, t - p['choc']) * 5) * (t > p['choc']) * .035; h = tremble(t, .008 if i in (4, 5) else .022, i) + s * np.array([math.sin(t * 88), math.sin(t * 71), math.sin(t * 97)])
    K = [dict(o=[(0, (1.5, -4.5, -.90)), (.3, (.9, -3.9, -.78)), (1, (-.9, -3.4, -.58))], v=[(0, (0, 0, -.22)), (1, (0, 0, -.06))], f=[(0, 19), (1, 23)], r=-.05),
         dict(o=[(0, (-2.55, -1.15, .22)), (.45, (-2.0, -.95, .12)), (1, (-1.75, -1.2, .05))], v=[(0, (-.22, 0, -.14)), (1, (-.20, 0, -.10))], f=[(0, 25), (1, 31)], r=.05),
         dict(o=[(0, (.55, -3.0, -.34)), (.2, (.45, -2.75, -.30)), (.42, (.1, -4.6, -.80)), (1, (-1.7, -4.25, -.84))], v=[(0, (0, 0, .03)), (.2, (0, 0, .03)), (.42, (0, 0, -.12)), (1, (0, 0, -.06))], f=[(0, 27), (.2, 27), (.42, 26), (1, 23)], r=-.08),
         dict(o=[(0, (3.1, -3.2, -1.05)), (.43, (1.7, -3.7, -.96)), (1, (-1.6, -3.8, -.75))], v=[(0, (0, 0, -.25)), (1, (0, 0, -.10))], f=[(0, 19), (1, 22)], r=.04),
         dict(o=[(0, (1.02, -.98, -.16)), (1, (.86, -.70, -.10))], v=[(0, (.02, 0, -.06)), (1, (.02, 0, -.03))], f=[(0, 38), (1, 42)], r=.05),
         dict(o=[(0, (-1.02, -.94, -.14)), (1, (-.80, -.70, -.08))], v=[(0, (-.02, 0, -.06)), (1, (-.02, 0, -.03))], f=[(0, 38), (1, 42)], r=-.05),
         dict(o=[(0, (-1.3, -5.2, -.9)), (.55, (-.2, -4.4, -1.0)), (.9, (.25, -3.7, -1.0)), (1, (.3, -3.3, -.95))], v=[(0, (0, 0, -.30)), (1, (0, 0, -.16))], f=[(0, 20.5), (1, 19.5)], r=.03)][i]
    o, v = np.array(cle(u, K['o'])), np.array(cle(u, K['v'])); d = np.array([x, y, z]); o = o + d + h; o[2] = max(.16, o[2]); return o, v + d + h * .6, cle(u, K['f']), K['r'] + .012 * math.sin(t * 1.3)
def arme(nom, e):
    R = modele(nom); [setattr(o, 'parent', None) for o in R]; o = R[0]; o.data.transform(o.matrix_world); o.data.transform(Matrix.Diagonal((*e, 1))); o.matrix_world = Matrix(); return o
def sol():
    r = np.random.default_rng(3); from scipy.ndimage import gaussian_filter as gf; n = 900; L = 46.; q = np.linspace(-1, 1, n); q = np.sign(q) * (.35 * np.abs(q) + .65 * np.abs(q) ** 2.6) * L / 2; X, Y = np.meshgrid(q, q); Z = 0 * X
    for s, a in ((60, .09), (22, .045), (7, .022), (2.2, .010)): b = gf(r.standard_normal((n, n)), s); Z += b / b.std() * a * (.5 if s > 50 else 1)
    Z -= .035 * np.exp(-(X ** 2 + Y ** 2) / 9); Z += np.maximum(0, np.hypot(X, Y) - 9) * .012; m = photo('brown_mud_02', 2.4, '2k', 1.6, teinte='#8f7a68', sombre=.55, mouille=.62); grille(X, Y, Z - .02, m, 'boue')
    e = mat('flaque', (.010, .009, .008), .035, 0, IOR=1.33); t = e.node_tree; k = t.nodes.new; c = k('ShaderNodeTexCoord'); w = k('ShaderNodeTexNoise'); w.noise_dimensions = '4D'; w.inputs['Scale'].default_value = 26; w.inputs['Detail'].default_value = 2; t.links.new(c.outputs['Object'], w.inputs[0]); b = k('ShaderNodeBump'); b.inputs['Strength'].default_value = .22; b.inputs['Distance'].default_value = .02; t.links.new(w.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
    objet('eau', [(-30, -30, -.045), (30, -30, -.045), (30, 30, -.045), (-30, 30, -.045)], [(0, 1, 2, 3)], e); return w
def decor():
    fer = mat('fer', '#141313', .45, .8); R = np.random.default_rng(9)
    for x, y, g in FEUX:   # braseros de fer
        tourne([(.10, .72), (.36, .80), (.44, 1.06), (.46, 1.06), (.38, .78), (.10, .69)], 14, fer, loc=(x, y, -.03), lisse=30)
        for k in range(3): a = k * TAU / 3 + g; p = tourne([(.022, 0), (.022, 1.12)], 6, fer, loc=(x + .36 * math.cos(a), y + .36 * math.sin(a), -.06)); p.rotation_euler = (-.28 * math.sin(a), .28 * math.cos(a), 0)
        b = objet('braise', [(x + .36 * math.cos(q) * .9, y + .36 * math.sin(q) * .9, .98) for q in np.linspace(0, TAU, 20)[:-1]], [tuple(range(19))], feu('br', '#ff5a14', 9))
    draps = []
    for k, (x, y, c) in enumerate(((-3.4, 6.8, '#5c0b0b'), (3.1, 7.4, '#101a30'), (-9, 6, '#5c0b0b'), (8.6, 8.2, '#101a30'), (-6.2, 11, '#101a30'), (5.6, 12, '#5c0b0b'))):
        tourne([(.035, 0), (.03, 4.6), (.0, 4.8)], 8, fer, loc=(x, y, -.1)); u, v = np.meshgrid(np.linspace(0, 1, 26), np.linspace(0, 1, 46)); m = mat(f'drap{k}', c, .5, 0, Sheen_Weight=.3); o = grille(x + u * 1.15, 0 * u + y, 4.4 - v * 2.9, m, 'drap'); draps.append((o, x, y, u, v, k))
    for k in range(26):   # lances plantées
        a = R.uniform(.12, .88) * PI; d = R.uniform(7, 17); x, y = d * math.cos(a), d * math.sin(a); q = R.uniform(1.9, 2.7); p = tourne([(.016, 0), (.016, q), (.045, q + .05), (.0, q + .33)], 6, fer, loc=(x, y, -.1)); p.rotation_euler = (R.normal(0, .16), R.normal(0, .16), 0)
    pi = photo('castle_wall_slates', 4, '2k', 1, teinte='#7d7672', sombre=.4)
    for x, l, h in ((-19, 9, 8.), (-8.5, 12, 5.6), (4, 13, 6.2), (16, 10, 7.4)):   # le rempart au fond, à moitié en ruine
        cube(l, 1.6, h, pi, (x, 27, -.3))
        for j in range(int(l / 1.7)):
            if R.random() < .78: cube(.95, 1.5, 1.05, pi, (x - l / 2 + .8 + j * 1.7, 27, h - .32))
    for x, h in ((-13.8, 12.5), (10.4, 11)):
        tourne([(2.9, 0), (2.7, h), (3.1, h + .5), (3.1, h + 1.4), (2.5, h + 1.4)], 28, pi, loc=(x, 26.5, -.3), lisse=40)
        for j in range(9): a = j * TAU / 9; cube(1.1, .8, 1.0, pi, (x + 2.8 * math.cos(a), 26.5 + 2.8 * math.sin(a), h + 1.0), rz=a + PI / 2)
    return draps
def place(A, B, G, p):
    """trouve l'écart entre les deux pour que les lames se touchent vraiment au moment du choc"""
    ga, ua, ea = A.pose(G, p['ch'], (0, 0), PI / 2); gb, ub, eb = B.pose(G, p['sa'], (0, 0), -PI / 2); best = None
    for s in np.linspace(.35, 1.1, 40):
        q = ga + ua * s; r = (q[2] - gb[2]) / ub[2] if abs(ub[2]) > .05 else .4
        if not .15 < r < .7: continue
        w = q - (gb + ub * r); c = (w[0] - 1.72) ** 2 * 1.2 + w[1] ** 2 * 2.5 + (s - .65) ** 2 * .25 + (r - .42) ** 2 * .25
        c += ((q[2] - 1.32) / .3) ** 2 * .2
        if best is None or c < best[0]: best = (c, w, q, s, r)
    return best
def prepare(ech=14):
    neuf(ech); s = bpy.context.scene; A, B = Armure(CHEV), Armure(SAMO); G = Geste(str(E / 'mvt/02_07.bvh')); ep, ka = arme('antique_estoc', (1.5, 1.6, 1.)), arme('antique_katana_01', (1.15, 1.15, 1.08)); ka.data.transform(Matrix.Rotation(PI, 4, 'Z'))
    for o, v, k, w in A.obj + B.obj:
        for m in o.data.materials:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED': n.inputs['Coat Weight'].default_value = .55; n.inputs['Coat Roughness'].default_value = .12   # l'eau qui ruisselle
    PL = [place(A, B, G, p) for p in PLANS[:4]]; PL += [place(A, B, G, PLANS[6])] * 3
    for i, q in enumerate(PL): print('plan', i, q and [np.round(x, 2).tolist() for x in q], flush=True)
    w = sol(); draps = decor(); b, _ = ciel(os.environ.get('CIEL', 'industrial_sunset_puresky'), float(os.environ.get('FC', .30)), float(os.environ.get('RC', 180)), teinte=os.environ.get('TC', '#ff8c62')); soleil = lampe('SUN', 1.1, '#ff8a52', (-9, 24, 7), (0, 0, 1), angle=3); froid = [lampe('AREA', 420, '#86aee6', (6.5, -5, 5.5), (0, 0, 1), 3, cote=4), lampe('AREA', 520, '#9cc0f0', (-5, 5.5, 5.), (0, 0, 1.2), 2.2, cote=3)]; FE = [lampe('POINT', 0, '#ff7a2a', (x, y, 1.45), taille=.22) for x, y, _ in FEUX]; ec = lampe('POINT', 0, '#ffd9a0', (0, 0, 1.3), taille=.03); gros = lampe('AREA', 0, '#ff9a4a', (0, -.9, 1.0), (0, 0, 1.6), .5, cote=.5)
    co = D.collections.new('combattants'); [co.objects.link(o) for o in [ep, ka] + [q[0] for q in A.obj + B.obj]]
    for l in froid: l.light_linking.receiver_collection = co; l.data.energy *= 1.7   # la lumière froide ne touche que les armures, pas la boue
    return dict(s=s, A=A, B=B, G=G, ep=ep, ka=ka, PL=PL, draps=draps, FE=FE, ec=ec, gros=gros, onde=w)
def anime(K):
    tetes = {}
    def f(t):
        i = plan(t); p = PLANS[i]; c, w, q, sa, sb = K['PL'][i]; mi = float(.45 * (w[0] / 2 - q[0])); d = np.array([-q[0] - mi, -q[1], 0])   # le choc tombe presque au-dessus de l'origine
        av = .42 * (1 - doux((t - 13.2) / 1.6)) if 'fin' in p else 0.
        if i not in tetes:
            q_ = []
            for X, k, pos, cap in ((K['A'], 'ch', (d[0], d[1]), PI / 2), (K['B'], 'sa', (w[0] + d[0], w[1] + d[1]), -PI / 2)): X.pose(K['G'], p[k], pos, cap, haut=-.045); q_.append(X.J['tete'] + X.O['tete'] @ np.array([0, 0, .12]))
            tetes[i] = [(q_[0] + q_[1]) / 2, q_[1], np.array([-mi, 0, q[2]]), (q_[0] + q_[1]) / 2, None, None, (q_[0] + q_[1]) / 2][i]
            if i in (4, 5): tetes[i] = None; print('suit', i, np.round(q_, 2).tolist(), flush=True)
        for X, nom, o, k, pos, cap, z in ((K['A'], 'A', K['ep'], 'ch', (d[0] - av, d[1]), PI / 2, 0), (K['B'], 'B', K['ka'], 'sa', (w[0] + d[0] + av, w[1] + d[1]), -PI / 2, 0)): g, u, e = X.pose(K['G'], geste_t(p, k, t), pos, cap, haut=-.045); X.applique(); o.matrix_world = repere(g, u, e)
        for c_, X in ((4, K['A']), (5, K['B'])):
            if i == c_: tetes[i] = (X.J['tete'] + X.O['tete'] @ np.array([0, 0, .12])) * .35 + .65 * tetes.setdefault('k%d' % i, X.J['tete'] + X.O['tete'] @ np.array([0, 0, .12]))
        tm = monde(t)
        for o, x, y, u, v, k in K['draps']: m = .06 + .94 * u; bouge(o, np.stack([x + u * 1.15 - .22 * u * v, y + m * (.24 * np.sin(u * 4.2 - tm * 5.2 + k) + .12 * np.sin(u * 8 + v * 3 - tm * 7.7)) + .35 * u * v, 4.4 - v * 2.9 - .10 * u * np.sin(tm * 3 + v * 3 + k)], -1))
        for j, l in enumerate(K['FE']): l.data.energy = 330 * (1 + .22 * math.sin(tm * 17 + j * 2) + .16 * math.sin(tm * 29 + j)); l.location.x = FEUX[j][0] + .04 * math.sin(t * 13 + j)
        x = t - p['choc']; K['ec'].location = (-mi, -.05, q[2]); K['ec'].data.energy = 130 * math.exp(-x * 9) + 22 * math.exp(-x * 2) if 0 <= x < 2 else 0; K['onde'].inputs['W'].default_value = tm * 2.2; K['gros'].data.energy = (13 + 3 * math.sin(tm * 19)) * (i in (4, 5))
        if i in (4, 5): T_ = tetes[i]; K['gros'].location = (T_[0] + (.95 if i == 4 else -.95), T_[1] - .35, T_[2] - .45); K['gros'].rotation_euler = (Vector(T_) - K['gros'].location).to_track_quat('-Z', 'Y').to_euler()
        o, v, fo, ro = camera(t, tetes[i]); filme(o, v, fo, ro, net=float(np.linalg.norm(tetes[i] - o)), ouv=[3.2, 2.0, 2.0, 3.2, 1.5, 1.5, 3.2][i])
        n = round(t * IPS)
        if abs(t * IPS - n) < 1e-3 and K.get('des'): (pathlib.Path(K['des']) / f'{n:04d}.json').write_text(json.dumps(dict(o=list(map(float, o)), v=list(map(float, v)), f=float(fo), r=float(ro), z=float(q[2]), x=-mi, plan=i)))
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 14))); K['des'] = sys.argv[2] if len(sys.argv) > 2 else str(E / 'duel'); pathlib.Path(K['des']).mkdir(parents=True, exist_ok=True); f = anime(K); f(liste(sys.argv[1])[0] / IPS); calcule(f, liste(sys.argv[1]), K['des'])   # un premier passage à vide : une erreur arrête tout avant de calculer
