"""« Le lieu disparu » : Pompéi, la veille de l'éruption. On vole dans la rue, on passe au-dessus des toits, le forum s'ouvre, et derrière, la montagne (large et verte : le cône d'aujourd'hui n'existait pas). python pompei.py <images> <dossier>"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from commun import *
DUREE = 15.0; MONTE, FORUM, FIN = 4.9, 8.2, 13.2
from scipy.interpolate import PchipInterpolator as Courbe
T_ = [0, 2, 3.8, 5, 6.2, 7.6, 9.4, 11.6, 13.2, 15]
OEIL = [Courbe(T_, v) for v in zip((.9, -47, 1.25), (-.5, -26, 1.55), (.5, -6, 1.9), (.2, 6, 4.2), (-.3, 18, 11.5), (-1, 35, 21), (-3, 62, 27), (-5, 92, 31), (-6, 109, 33.5), (-6.5, 119, 35))]
REG = [Courbe(T_, v) for v in zip((.02, 1, .03), (.03, 1, .05), (-.03, 1, .07), (.0, 1, .06), (.02, 1, -.10), (.03, 1, -.20), (.02, 1, -.16), (.03, 1, -.05), (.03, 1, .005), (.03, 1, .03))]; FOC = Courbe(T_, [19, 19, 19, 19, 19, 20, 22, 26, 30, 32])
def vue(t):
    o = np.array([float(c(t)) for c in OEIL]) + tremble(t, .035); r = np.array([float(c(t)) for c in REG]) + tremble(t + 9, .006); d = float(OEIL[0](t + .15) - OEIL[0](max(0, t - .15))); return o, o + r * 50, float(FOC(t)), -.05 * d + .012 * math.sin(t * .9)
# ------------------------------------------------ maisons
class Tas:
    """des faces rangées par matière, puis un seul objet"""
    def __init__(s): s.V, s.F, s.M = [], [], []
    def q(s, P, m): n = len(s.V); s.V += [tuple(p) for p in P]; s.F.append(tuple(range(n, n + len(P)))); s.M.append(m)
    def b(s, x0, x1, y0, y1, z0, z1, m, haut=True):
        a = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        for f in [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0)] + ([(4, 5, 6, 7)] if haut else []): s.q([a[i] for i in f], m)
    def objet(s, nom, mats):
        o = objet(nom, s.V, s.F); o.data.polygons.foreach_set('material_index', np.array(s.M, np.int32)); [o.data.materials.append(m) for m in mats]; o.data.update(); return o
MUR, BANDE, TOIT, NOIR, BLANC, LUEUR, TOILE, VERT = range(8)
def tuiles(T, o, u, v, L, W, pas=.40):
    """un pan de toit romain : tuiles plates, et les rangées rondes par-dessus. o : coin bas ; u : le long de l'égout ; v : vers le faîte"""
    o, u, v = (np.array(x, float) for x in (o, u, v)); n = np.cross(u, v); n *= np.sign(n[2]); T.q([o, o + u * W, o + u * W + v * L, o + v * L], TOIT); k = max(2, int(W / pas)); m = max(2, int(L / .55))
    for i in range(k + 1):
        c = o + u * (i * W / k); A = []
        for j in range(m):
            for s_, e in ((0, 1.12), (.96, .88)): A.append([c + v * ((j + s_) * L / m) + (u * math.cos(a) * .115 + n * (math.sin(a) * .115 + .015)) * e for a in np.linspace(0, PI, 5)])
        for a, b in zip(A[:-1], A[1:]):
            for q in range(4): T.q([a[q], a[q + 1], b[q + 1], b[q]], TOIT)
        T.q(A[0], NOIR)
def facade(T, w, h, r, y=0., boutique=True):
    """la rue : portes, boutiques ouvertes avec comptoir, petites fenêtres en haut ; de la vraie épaisseur partout"""
    e = .45; x = -w / 2; L = []
    while x < w / 2 - 1.6:
        g = r.uniform(.5, 1.3); s = r.random(); l = r.uniform(2.3, 3.1) if s < .55 and boutique else r.uniform(1.15, 1.5); 
        if x + g + l > w / 2 - .4: break
        L.append((x + g, x + g + l, 2.9 if l > 2 else 2.6, l > 2)); x += g + l
    def mur(a, b, z0, z1):
        if b - a < .01: return
        for p, q, m in ((z0, min(z1, 1.45), BANDE), (max(z0, 1.45), z1, MUR)):
            if q > p: T.b(a, b, y, y + e, p, q, m)
    hb = 3.35; x = -w / 2
    for a, b, z, shop in L:
        mur(x, a, 0, hb); mur(a, b, z, hb); T.b(a - .09, b + .09, y - .05, y + .1, z, z + .17, BLANC); T.q([(a, y + 2.6, 0), (b, y + 2.6, 0), (b, y + 2.6, z), (a, y + 2.6, z)], LUEUR if shop and r.random() < .55 else NOIR); T.q([(a, y, .02), (b, y, .02), (b, y + 2.6, .02), (a, y + 2.6, .02)], BANDE); T.q([(a, y + e, 0), (a, y + 2.6, 0), (a, y + 2.6, z), (a, y + e, z)], MUR); T.q([(b, y + e, 0), (b, y + 2.6, 0), (b, y + 2.6, z), (b, y + e, z)], MUR); T.q([(a, y + e, z), (b, y + e, z), (b, y + 2.6, z), (a, y + 2.6, z)], MUR)
        if shop:
            T.b(a + .1, a + (b - a) * .62, y + .05, y + .65, 0, 1.0, BLANC)
            if r.random() < .6: d = r.uniform(.9, 1.5); T.q([(a - .15, y - .02, z + .25), (b + .15, y - .02, z + .25), (b + .15, y - d, z - .35), (a - .15, y - d, z - .35)], TOILE); T.q([(a - .15, y - d, z - .35), (b + .15, y - d, z - .35), (b + .15, y - d - .01, z - .6), (a - .15, y - d - .01, z - .6)], TOILE)
        x = b
    mur(x, w / 2, 0, hb); T.b(-w / 2, w / 2, y - .10, y + .05, hb - .02, hb + .14, BLANC); x = -w / 2; z0 = hb
    while h - hb > 1.6 and x < w / 2 - 1.2:
        g = r.uniform(.7, 1.9); l = r.uniform(.5, .85); 
        if x + g + l > w / 2 - .3: break
        a, b = x + g, x + g + l; za = hb + (h - hb) * .32; zb = za + r.uniform(.7, 1.05); T.b(x, a, y, y + e, z0, h, MUR); T.b(a, b, y, y + e, z0, za, MUR); T.b(a, b, y, y + e, zb, h, MUR); T.q([(a, y + .3, za), (b, y + .3, za), (b, y + .3, zb), (a, y + .3, zb)], LUEUR if r.random() < .18 else NOIR); T.b(a - .07, b + .07, y - .05, y + .05, za - .1, za, BLANC); x = b
    T.b(x, w / 2, y, y + e, z0, h, MUR)
def maison(g, w, d, rue=True):
    r = np.random.default_rng(g); T = Tas(); h = r.uniform(5.4, 7.2) if r.random() < .62 else r.uniform(3.7, 4.4); facade(T, w, h, r); atrium = d > 15 and r.random() < .75; e = .45
    T.b(-w / 2, -w / 2 + e, e, d, 0, h, MUR); T.b(w / 2 - e, w / 2, e, d, 0, h, MUR); T.b(-w / 2, w / 2, d - e, d, 0, h, MUR); av = .55; p = math.radians(r.uniform(15, 20)); c, s = math.cos(p), math.sin(p)
    if atrium:   # le toit descend vers le bassin, au milieu ; derrière, le jardin et ses colonnes
        a, b = d * .26, d * .46; L1 = (a + av) / c; tuiles(T, (-w / 2, -av, h), (1, 0, 0), (0, c, s), L1, w); top = h + L1 * s; tuiles(T, (-w / 2, b, top - .9), (1, 0, 0), (0, -c, s * .2), (b - a) * .30, w); T.b(-w / 2, w / 2, a - .1, a + .1, h, top, MUR); m = d * .62; tuiles(T, (-w / 2, m, h), (1, 0, 0), (0, -c, s), (m - b) / c, w); T.b(-w / 2, w / 2, b - .1, b + .1, 0, h + (m - b) / c * s, MUR)
        T.q([(-w / 2, m, .05), (w / 2, m, .05), (w / 2, d, .05), (-w / 2, d, .05)], VERT); [T.b(x_ - .16, x_ + .16, y_ - .16, y_ + .16, 0, 2.9, BLANC) for y_ in (m + 1.5, d - 1.9) for x_ in np.linspace(-w / 2 + 1.9, w / 2 - 1.9, 4)]; tuiles(T, (-w / 2, m + 1.75, 2.8), (1, 0, 0), (0, -c, s), 1.9, w); tuiles(T, (-w / 2, d - 2.1, 2.8), (1, 0, 0), (0, c, s), 2., w)
    else: L1 = (d / 2 + av) / c; tuiles(T, (-w / 2 - .2, -av, h), (1, 0, 0), (0, c, s), L1, w + .4); tuiles(T, (-w / 2 - .2, d + av, h), (1, 0, 0), (0, -c, s), L1, w + .4); z = h + L1 * s; [T.q([(x_, 0, h), (x_, d, h), (x_, d / 2, z)], MUR) for x_ in (-w / 2, w / 2)]; T.b(-w / 2 - .2, w / 2 + .2, d / 2 - .14, d / 2 + .14, z - .05, z + .16, TOIT)
    return T, h
# ------------------------------------------------ le reste de la ville
def colonne(h, r, m, nom='col'): P = [(r * 1.35, 0), (r * 1.35, .12), (r * 1.2, .2), (r * 1.25, .3), (r, .42)] + [(r * (1 - .14 * q ** 2), .42 + (h - 1.1) * q) for q in np.linspace(.1, 1, 7)] + [(r * .95, h - .62), (r * 1.3, h - .25), (r * 1.45, h - .16), (r * 1.45, h), (0, h)]; return tourne(P, 20, m, nom, lisse=40)
def gens(M, peau, cheveux):
    """des passants vus de dos ou de loin : tunique, cheveux, jambes qui marchent ; aucun visage"""
    from geants_modeles import tube, fond; R = []
    for k, m in enumerate(M):
        lg = .30 if k % 2 else .62; pli = lambda v, b: .016 * b(Vector((v.x * 12 + k, v.y * 12, v.z * 1.8))) * min(1, max(.2, (1.3 - v.z) * 2)) + .005 * b(v * 20); co = [tube([(0, .01, lg), (0, .01, .85), (0, 0, 1.02), (0, 0, 1.2), (0, -.01, 1.38), (0, 0, 1.46)], [(.235, .19), (.20, .165), (.165, .125), (.205, .14), (.19, .125), (.075, .07)], 40)]
        for s in (-1, 1): co.append(tube([(s * .17, 0, 1.37), (s * .225, .0, 1.22), (s * .23, .02, 1.13)], [(.065, .07), (.075, .08), (.078, .082)], 18))
        a = fond(co, 'tun', .014, m, pli, 3); b = fond([tube([(s * .215, .0, 1.2), (s * .225, .03, 1.02), (s * .20, .16, .90), (s * .12, .25, .93)], [(.045, .048), (.040, .042), (.034, .034), (.032, .03)], 14) for s in (-1, 1)] + [tube([(0, 0, 1.40), (0, .01, 1.52)], [(.055, .06), (.055, .06)], 16), tube([(0, .035, 1.50), (0, .035, 1.58), (0, .02, 1.66)], [(.055, .06), (.072, .08), (.05, .06)], 20)], 'peau', .012, peau, None, 3); c = fond([tube([(0, -.025, 1.495), (0, -.022, 1.56), (0, -.005, 1.64), (0, .0, 1.70), (0, .01, 1.725)], [(.062, .05), (.082, .085), (.085, .10), (.06, .075), (.02, .02)], 24)] + ([tube([(0, -.10, 1.60), (0, -.135, 1.61), (0, -.16, 1.61)], [(.03, .03), (.045, .045), (.02, .02)], 14)] if k % 2 else []), 'chev', .012, cheveux, lambda v, b: .005 * b(v * 45), 2)
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in (a, b, c)]; bpy.context.view_layer.objects.active = a; bpy.ops.object.join(); R.append(a)
    j = fond([tube([(0, 0, .05), (0, .005, -.18), (0, .0, -.42), (0, -.02, -.62), (0, -.01, -.80)], [(.075, .08), (.068, .072), (.05, .055), (.052, .058), (.034, .038)], 18), tube([(0, -.05, -.845), (0, .06, -.85), (0, .15, -.865)], [(.04, .028), (.043, .026), (.03, .018)], 14)], 'jambe', .011, peau, None, 3); return R, j
def bruit2(X, Y, g=0, oct=6, cretes=False):
    from mathutils import noise; f = (lambda p: noise.ridged_multi_fractal(p, 1., 2.1, oct, 1., 2.)) if cretes else (lambda p: noise.fractal(p, 1., 2.1, oct)); return np.array([f(Vector((x, y, g))) for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape)
def montagne():
    """le Vésuve d'avant : une montagne large, au sommet aplati et échancré, verte de vignes et de bois"""
    X, Y = np.meshgrid(np.linspace(-9000, 9000, 900), np.linspace(2600, 12600, 480)); cx, cy = 300, 8800; D_ = np.hypot((X - cx) / 1.28, Y - cy); H = 1290 * np.exp(-(D_ / 2650) ** 1.55); R_ = bruit2(X / 2100, Y / 2100, 3, 6, True); A = np.arctan2(Y - cy, X - cx); H *= .80 + .20 * np.clip(R_ / 1.6, 0, 1.5); H = np.where(H > 960, 960 + (H - 960) * .42, H); H += 120 * np.exp(-((D_ - 900) / 330) ** 2) * (.5 + .5 * np.sin(A * 2 + 2.2)) + 50 * np.exp(-((X + 900) / 500) ** 2) * (H > 700); H += bruit2(X / 700, Y / 700, 9, 5) * 42 * np.clip(H / 300, 0, 1) + 6 - 20 * (Y < 2900); H -= (bruit2(X / 780 + .6 * np.sin(A * 5), Y / 780, 21, 5, True) - .8) * 105 * np.clip(H / 420, 0, 1) * np.clip((1250 - H) / 500, .25, 1)
    # des bois sombres, des vignes claires en parcelles, et le relief des arbres
    m = D.materials.new('mont'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; lk = t.links.new; b = t.nodes['Principled BSDF']; co = n('ShaderNodeTexCoord').outputs['Object']; a = n('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = .0021; a.inputs['Detail'].default_value = 10; a.inputs['Roughness'].default_value = .70; lk(co, a.inputs[0]); pa = n('ShaderNodeTexVoronoi'); pa.inputs['Scale'].default_value = .0078; pa.voronoi_dimensions = '2D'; lk(co, pa.inputs[0]); ar = n('ShaderNodeTexVoronoi'); ar.inputs['Scale'].default_value = .030; lk(co, ar.inputs[0])
    r = n('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .44; e[0].color = (.012, .034, .012, 1); e[1].position = .60; e[1].color = (.155, .135, .045, 1); q = e.new(.505); q.color = (.034, .068, .018, 1); lk(a.outputs[0], r.inputs[0]); x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'OVERLAY'; x.inputs[0].default_value = .55; g = n('ShaderNodeSeparateColor'); lk(pa.outputs['Color'], g.inputs[0]); lk(r.outputs[0], x.inputs[6]); lk(g.outputs[0], x.inputs[7]); lk(x.outputs[2], b.inputs['Base Color']); u = n('ShaderNodeBump'); u.invert = True; u.inputs['Strength'].default_value = 1.; u.inputs['Distance'].default_value = 16.; lk(ar.outputs['Distance'], u.inputs['Height']); lk(u.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = .95; b.inputs['Specular IOR Level'].default_value = .1; return grille(X, Y, H, m, 'montagne')
def basalte():
    """la chaussée de Pompéi : de grands pavés de lave, à pans irréguliers, polis par les roues"""
    m = D.materials.new('basalte'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; lk = t.links.new; b = t.nodes['Principled BSDF']; co = n('ShaderNodeTexCoord').outputs['Object']; no = n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 5; no.inputs['Detail'].default_value = 8; no.inputs['Roughness'].default_value = .7; lk(co, no.inputs[0]); d = n('ShaderNodeVectorMath'); d.operation = 'MULTIPLY_ADD'; lk(no.outputs['Color'], d.inputs[0]); d.inputs[1].default_value = (.10, .10, 0); lk(co, d.inputs[2])
    V = []
    for f in ('DISTANCE_TO_EDGE', 'F1'): v = n('ShaderNodeTexVoronoi'); v.feature = f; v.voronoi_dimensions = '2D'; v.inputs['Scale'].default_value = 1.75; v.inputs['Randomness'].default_value = .85; lk(d.outputs[0], v.inputs[0]); V.append(v)
    r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = .0; r.inputs[2].default_value = .16; lk(V[0].outputs['Distance'], r.inputs[0]); c = n('ShaderNodeValToRGB'); e = c.color_ramp.elements; e[0].color = (.060, .055, .052, 1); e[1].color = (.19, .175, .16, 1); sp = n('ShaderNodeSeparateColor'); lk(V[1].outputs['Color'], sp.inputs[0]); lk(sp.outputs[0], c.inputs[0]); x = n('ShaderNodeMix'); x.data_type = 'RGBA'; lk(r.outputs[0], x.inputs[0]); x.inputs[6].default_value = (.085, .062, .040, 1); lk(c.outputs[0], x.inputs[7]); lk(x.outputs[2], b.inputs['Base Color'])
    q = n('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; lk(no.outputs[0], q.inputs[0]); q.inputs[1].default_value = .12; lk(r.outputs[0], q.inputs[2]); u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = .9; u.inputs['Distance'].default_value = .06; lk(q.outputs[0], u.inputs['Height']); lk(u.outputs[0], b.inputs['Normal']); g = n('ShaderNodeMapRange'); g.inputs[3].default_value = .75; g.inputs[4].default_value = .38; lk(r.outputs[0], g.inputs[0]); lk(g.outputs[0], b.inputs['Roughness']); return m
def nuance(m, f=1.):
    """chaque maison a sa teinte : des toits neufs, d'autres passés au soleil"""
    t = m.node_tree; b = t.nodes['Principled BSDF']; so = b.inputs['Base Color'].links[0].from_socket; h = t.nodes.new('ShaderNodeHueSaturation'); oi = t.nodes.new('ShaderNodeObjectInfo'); L = []
    for k, (a, c) in enumerate(((.502, .530), (1 - .42 * f, 1 + .05 * f), (1 - .34 * f, 1 + .16 * f))):
        w = t.nodes.new('ShaderNodeMath'); w.operation = 'FRACT'; u = t.nodes.new('ShaderNodeMath'); u.operation = 'MULTIPLY'; u.inputs[1].default_value = (1., 7.31, 13.7)[k]; t.links.new(oi.outputs['Random'], u.inputs[0]); t.links.new(u.outputs[0], w.inputs[0]); v = t.nodes.new('ShaderNodeMapRange'); v.inputs[3].default_value = a; v.inputs[4].default_value = c; t.links.new(w.outputs[0], v.inputs[0]); t.links.new(v.outputs[0], h.inputs[k])
    t.links.new(so, h.inputs['Color']); t.links.new(h.outputs[0], b.inputs['Base Color'])
def etoffe(nom, c):
    m = mat(nom, c, .45); t = m.node_tree; n = t.nodes.new; tr = n('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (*[min(1, v * 1.5) for v in lin(c)], 1); x = n('ShaderNodeMixShader'); x.inputs[0].default_value = .55; o = [q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'][0]; t.links.new(t.nodes['Principled BSDF'].outputs[0], x.inputs[1]); t.links.new(tr.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); return m
def prepare(ech=7):
    neuf(ech); s = bpy.context.scene; s.cycles.max_bounces = 3; r = np.random.default_rng(79)
    en = [photo('plastered_wall_02', 3.2, '1k', .8, teinte=c, sombre=1.15) for c in ('#fff0d4', '#f6d9a4', '#e9b98a', '#f3e6d2')]; ba = [photo('worn_plaster_wall', 2.6, '1k', .8, teinte=c, sombre=.9) for c in ('#b5311f', '#a8281c', '#c9922e', '#7c2018')]; to = photo('clay_roof_tiles_02', 2.4, '1k', .3, teinte='#ffb48c', sombre=1.0); nuance(to); [nuance(x, .5) for x in en]; noir = mat('ombre', '#0a0705', .9); bl = photo('white_sandstone_bricks', 3., '1k', .5, teinte='#fff3df', sombre=1.25); lu = feu('lueur', '#ff9a3c', 1.3); vert = photo('grass_path_2', 3., '1k', .6, sombre=.8)
    toi = [etoffe(f'toile{k}', c) for k, c in enumerate(('#b8231c', '#d8902a', '#e9dcc2', '#8c1f3a'))]; pav = basalte(); tro = photo('white_sandstone_bricks', 2.4, '1k', .6, teinte='#cfc4b2', sombre=.8); terre = photo('park_dirt', 5., '1k', .6, teinte='#ffe2b8', sombre=.9); dal = photo('marble_tiles', 4., '1k', .3, teinte='#fff2dc', sombre=1.1)
    TY = {}
    def pose_maison(g, w, d, x, y, rz):
        k = (g, round(w, 1), round(d, 1))
        if k not in TY: T, h = maison(g, w, d); TY[k] = T.objet(f'm{g}', [en[g % 4], ba[(g // 2) % 4], to, noir, bl, lu, toi[g % 4], vert]); o = TY[k]; o.location = (x, y, 0); o.rotation_euler[2] = rz; return o
        return copie(TY[k], (x, y, 0), (0, 0, rz))
    # la grande rue : des façades toutes différentes, des deux côtés
    for s_ in (-1, 1):
        y = -66.
        g = 100 if s_ > 0 else 200
        while y < 52: w = float(r.choice([8.5, 10., 11.5, 13.])); pose_maison(g, w, float(r.choice([14., 17., 20.])), s_ * 3.75, y + w / 2, PI / 2 * -s_); y += w + (.02 if r.random() < .85 else 2.6); g += 1
    # les autres quartiers : rues droites, maisons reprises d'un petit nombre de plans
    LOTS = [(300 + k, [9., 10.5, 12., 14.][k % 4], [15., 18., 21.][k % 3]) for k in range(16)]; n = 0
    for bx in range(-7, 8):
        for by in range(-2, 11):
            x0, y0 = bx * 49 + (0 if bx < 0 else 0), by * 62 - 62
            for cote in (-1, 1):
                y = y0
                while y < y0 + 54:
                    g, w, d = LOTS[int(r.integers(16))]; xm = x0 + cote * 21.5; x1 = xm - cote * d / 2; y1 = y + w / 2
                    if (abs(x1) < 24 and y1 < 56) or (abs(x1) < 33 and 54 < y1 < 208) or y + w > y0 + 58: y += w; continue
                    pose_maison(g, w, d, xm, y1, PI / 2 * cote); y += w + .05; n += 1
    print('maisons', n)
    # la chaussée, les trottoirs, les pierres pour traverser
    objet('rue', [(-2.5, -120, 0), (2.5, -120, 0), (2.5, 60, 0), (-2.5, 60, 0)], [(0, 1, 2, 3)], pav)
    for s_ in (-1, 1): cube(1.35, 180, .34, tro, (s_ * 3.15, -30, 0), .03)
    for y in (-31, -9, 13):
        for x in (-1.25, 0, 1.25): cube(.72, .95, .30, bl, (x, y + r.uniform(-.06, .06), 0), .09)
    objet('terre', [(-700, -300, -.06), (700, -300, -.06), (700, 660, -.06), (-700, 660, -.06)], [(0, 1, 2, 3)], terre); ch = photo('aerial_grass_rock', 90., '1k', .0, teinte='#d8d27a', sombre=.9, rug=.95); objet('champs', [(-9000, -400, -1.2), (9000, -400, -1.2), (9000, 7000, -1.2), (-9000, 7000, -1.2)], [(0, 1, 2, 3)], ch)
    # le forum : dalles claires, portiques à deux étages, un temple sur son socle
    objet('forum', [(-19, 58, .02), (19, 58, .02), (19, 204, .02), (-19, 204, .02)], [(0, 1, 2, 3)], dal); c1 = colonne(4.6, .36, bl); c2 = colonne(3.4, .27, bl); c1.location = c2.location = (0, -200, 0)
    for s_ in (-1, 1):
        for k in range(37): y = 60 + k * 3.9; copie(c1, (s_ * 19.5, y, .35)); copie(c2, (s_ * 19.5, y, 5.55))
        cube(1.1, 144, .6, bl, (s_ * 19.5, 130, 4.95), .05); cube(1.0, 144, .5, bl, (s_ * 19.5, 130, 8.95), .05); cube(9., 146, .35, bl, (s_ * 23.5, 130, 0), .04); T = Tas(); p = math.radians(17); q = math.cos(p), math.sin(p); tuiles(T, (s_ * 18.7, 58, 9.4), (0, 1, 0), (s_ * q[0], 0, q[1]), 10.5, 145); T.b(*sorted((s_ * 28.2, s_ * 28.7)), 58, 203, 0, 12.4, MUR); T.objet('port', [en[0], ba[0], to, noir, bl, lu, toi[0], vert])
    cube(17, 32, 3., bl, (0, 184, 0), .06); [cube(12 - .0 * k, .42, 3. - k * .3, bl, (0, 168 - k * .42 - .2, 0), .02) for k in range(10)]; ct = colonne(8.6, .55, bl); ct.location = (-6.9, 169.6, 3)
    for k in range(6):
        for j in range(4): copie(ct, (-6.9 + k * 2.76, 169.6 + j * 3.1, 3)) if (j == 0 or k in (0, 5)) and (k or j) else None
    cube(13.6, 17, 8.6, en[3], (0, 190.5, 3)); cube(15.6, 31, 1.2, bl, (0, 184.2, 11.6), .06); T = Tas(); p = math.radians(19); q = math.cos(p), math.sin(p); [tuiles(T, (s_ * 8.3, 168.2, 12.8), (0, 1, 0), (-s_ * q[0], 0, q[1]), 8.3 / q[0], 32) for s_ in (-1, 1)]; z = 12.8 + 8.3 * q[1] / q[0]; T.q([(-7.9, 168.7, 12.8), (7.9, 168.7, 12.8), (0, 168.7, z - .1)], BANDE); T.objet('temple', [en[3], ba[0], to, noir, bl, lu, toi[0], vert])
    br = mat('bronze', '#6b4a22', .32, .95); fo = [(-9, 92), (9, 92), (-9, 128), (9, 128)]; [(cube(1.5, 2.4, 2.2, bl, (x, y, 0), .05), tourne([(.42, 2.2), (.34, 3.0), (.30, 3.4), (.42, 3.9), (.36, 4.3), (.13, 4.4), (.17, 4.6), (.0, 4.85)], 20, br, loc=(x, y, 0), lisse=60)) for x, y in fo]
    # la rue vit : amphores, étoffes tendues, fontaine, passants
    arg = [mat('argile', '#a8562f', .6), mat('argile2', '#c98a5a', .65)]; am = [tourne([(0, 0), (.05, .02), (.09, .12), (.17, .35), (.20, .58), (.17, .78), (.075, .90), (.065, 1.05), (.10, 1.10), (.07, 1.10), (.05, .95)], 20, m, lisse=60) for m in arg]; [setattr(a, 'location', (0, -210, 0)) for a in am]
    for k in range(46): s_ = 1 if r.random() < .5 else -1; y = r.uniform(-50, 30); [copie(am[int(r.integers(2))], (s_ * (3.45 + r.uniform(-.1, .16)), y + j * .42, .34), (r.normal(0, .05), r.normal(0, .05) + s_ * .10, r.uniform(0, 6)), r.uniform(.75, 1.05)) for j in range(int(r.integers(1, 4)))]
    sus = []
    for k, y in enumerate((-30, -14, 3)):
        X, Y = np.meshgrid(np.linspace(-3.9, 3.9, 30), np.linspace(-.95, .95, 12)); z = 5.5 + .3 * math.sin(k * 2.1); sus.append((grille(X, Y + y, X * 0 + z, toi[(k * 3 + 1) % 4], 'voile'), X, Y + y, z + .25 * np.sign(math.sin(k * 4 + 1)) * X / 3.9, k))
    mg = [mat(f'g{k}', c, .75, Sheen_Weight=.25) for k, c in enumerate(('#efe4cf', '#9c2c1c', '#e6dac0', '#c98d34', '#5d7285', '#dccbb0', '#7a3b2a'))]; G, ja = gens(mg, mat('peau', '#b98360', .55), mat('chev', '#1d120b', .6)); [setattr(g, 'location', (0, -220 - k, 0)) for k, g in enumerate(G + [ja])]; foule = []
    for k in range(44): s_ = 1 if r.random() < .5 else -1; av = r.random() < .8; x = s_ * (r.uniform(2.75, 3.3) if r.random() < .6 else r.uniform(1.3, 2.2)); y = r.uniform(-38, 48) if av else r.uniform(18, 50); foule.append((copie(G[int(r.integers(7))], e=r.uniform(.92, 1.04)), x, y, 1 if av else -1, r.uniform(1.0, 1.5), r.uniform(0, 6), 'rue', copie(ja), copie(ja)))
    for k in range(230): a = r.uniform(0, 6.28); foule.append((copie(G[int(r.integers(7))], e=r.uniform(.92, 1.06)), r.uniform(-16, 16), r.uniform(62, 164), a, r.uniform(.5, 1.3), r.uniform(0, 6), 'forum', None, None))
    # la campagne : cyprès, oliviers
    fe = mat('cypres', '#1c3314', .9); ol = mat('olivier', '#4a5a34', .9)
    def touffe(g, sx, h, m):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); rr = np.random.default_rng(g); from mathutils import noise
        for v in b.verts: c = v.co.copy(); q = 1 + .28 * noise.noise(c * 2.2 + Vector((g, 0, 0))) + .22 * noise.noise(c * 6 + Vector((0, g, 0))); v.co = Vector((c.x * sx * q * (1 - .35 * max(0, c.z)), c.y * sx * q * (1 - .35 * max(0, c.z)), (c.z + 1) * h / 2 * (.9 + .1 * q)))
        me = D.meshes.new('t'); b.to_mesh(me); b.free(); me.materials.append(m); o = lie(D.objects.new('touffe', me)); o.location = (0, -230, 0); return o
    tt = [touffe(1, .9, 10, fe), touffe(2, 1.1, 12, fe), touffe(3, 2.6, 5, ol), touffe(4, 3.2, 5.5, ol)]
    for k in range(3800): x, y = r.uniform(-1900, 1900), (675 + 30 * (k % 40) + r.normal(0, 2)) if k % 3 else 700 + 2300 * r.random() ** 1.4; copie(tt[int(r.integers(4))], (x, y, -1), (0, 0, r.uniform(0, 6)), r.uniform(.8, 1.5))
    for k in range(190): bx, by = int(r.integers(-7, 7)), int(r.integers(-1, 10)); x, y = bx * 49 + r.uniform(-6, 6), by * 62 - 62 + r.uniform(4, 50); (abs(x) > 34) and copie(tt[int(r.integers(4))], (x, y, 0), (0, 0, r.uniform(0, 6)), r.uniform(.6, .95))
    montagne(); f_, _ = ciel(os.environ.get('CIEL', 'kloofendal_48d_partly_cloudy_puresky'), .8, float(os.environ.get('RC', 90)), teinte='#ffe2c4'); so = lampe('SUN', 6.2, '#ffc27e', (-150, -28, 66), (0, 0, 0), angle=.8); return dict(s=s, fond=f_, sol=so, voiles=sus, foule=foule)
def anime(K):
    def f(t):
        for o, X, Y, z, k in K['voiles']: q = 1 - (X / 3.9) ** 2; Z = z - .42 * q + .10 * q * np.sin(X * 1.7 + t * 3.1 + k) + .07 * np.sin(Y * 2.6 - t * 4.1 + k * 2) * q; bouge(o, np.stack([X, Y, Z], -1))
        for o, x, y, a, v, p, ou, j1, j2 in K['foule']:
            if ou == 'rue': yy = y + a * v * t; o.location = (x + .05 * math.sin(t * 3 + p), yy, (.34 if abs(x) > 2.5 else 0) + .025 * abs(math.sin(t * v * 3.6 + p))); o.rotation_euler = (0, .02 * math.sin(t * v * 3.6 + p), (0 if a > 0 else PI) + .05 * math.sin(t + p)); M_ = Matrix.Translation(o.location) @ o.rotation_euler.to_matrix().to_4x4()
            if ou == 'rue': w = .42 * math.sin(t * v * 3.6 + p); j1.matrix_world = M_ @ Matrix.Translation((-.085, 0, .885)) @ Matrix.Rotation(w, 4, 'X'); j2.matrix_world = M_ @ Matrix.Translation((.085, 0, .885)) @ Matrix.Rotation(-w, 4, 'X')
            else: o.location = (x + math.cos(a) * v * t, y + math.sin(a) * v * t, .03 + .025 * abs(math.sin(t * v * 3.6 + p))); o.rotation_euler = (0, .02 * math.sin(t * v * 3.6 + p), a - PI / 2)
        o, v, fo, ro = vue(t); filme(o, v, fo, ro); q = doux((t - FIN) / 1.5); K['fond'].inputs[1].default_value = (.8 - .38 * q); K['sol'].data.energy = 6.2 * (1 - .55 * q)
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 7))); anime(K)(0.); calcule(anime(K), liste(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else E / 'pompei')
