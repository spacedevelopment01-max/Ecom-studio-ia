"""Essai 5 · La nature déchaînée : un phare en pleine mer, une nuit de tempête, et une vague de trente mètres. python tempete.py <images> [dossier]"""
import sys; sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from commun import *
from mer import *
DUREE = 15.0; CHOC = 6.2; FIN = 14.45
LAMPE = np.array([0, 0, 45.2]); ECLAIRS = [(1.05, 1.), (1.21, .55), (4.75, .8), (4.88, 1.), (10.3, 1.), (10.47, .6)]
def eclair(t): return sum(f * math.exp(-(t - a) * 9) * (t >= a) for a, f in ECLAIRS)
def phase_phare(t): return 2.25 + 1.15 * t
def crete(t): return cle(t, [(0, 112), (3, 66), (CHOC, 7), (9, -34), (14.4, -113), (15, -122)])
def haut(t): return cle(t, [(0, 23), (3, 29), (CHOC, 33), (8.5, 27), (11.5, 26), (15, 29)])
def raide(t): return cle(t, [(0, 26), (4, 18), (CHOC, 13), (8.5, 19), (12, 15), (15, 13)])
CAM = {'oeil': [(0, (40, -128, 15)), (3, (32, -118, 17)), (5.6, (22, -108, 27)), (8.4, (4, -112, 37)), (11, (-8, -120, 33)), (13.2, (-12, -122, 22)), (15, (-13, -121, 15))],
       'vers': [(0, (1, 20, 25)), (3, (0, 8, 25)), (5.6, (0, 0, 27)), (8.4, (0, 0, 29)), (11, (-1, 0, 27)), (13.2, (-3, -20, 26)), (15, (-5, -40, 24))], 'foc': [(0, 31), (3, 35), (5.6, 36), (8.4, 32), (11, 35), (13.2, 31), (15, 27)]}
def vue(t):
    h = tremble(t, .55) + np.array([math.sin(t * 61), 0, math.sin(t * 53 + 1)]) * .16 * math.exp(-max(0, t - CHOC) * 1.6) * (t > CHOC); return np.array(cle(t, CAM['oeil'])) + h, np.array(cle(t, CAM['vers'])) + h * .8, cle(t, CAM['foc']), .035 * math.sin(t * .8) + .02 * math.sin(t * 1.9)
HOU = Houle(cote=210., vent=15.5, hs=6.2, g=3); PET = Houle(n=256, cote=47., vent=8.5, hs=1.1, g=8, coupe=.25)
def axe(a, b, fin, gros, c, n):
    u = np.linspace(-1, 1, 4000); x = a + (b - a) * (u + 1) / 2; d = 1 / (fin + (gros - fin) * np.clip(np.abs(x - c) / (b - a) * 2.2, 0, 1)); q = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)]); return np.interp(np.linspace(0, q[-1], n), q, x)
def eau(t, X, Y):
    """la surface de la mer à l'instant t : place des points, et écume"""
    A = HOU.lit(HOU.champs(t, 1.5), X, Y); B = PET.lit(PET.champs(t, 1.3), X, Y); yc, a = crete(t), haut(t); zm, pou, s, c = montagne(X, Y, yc, a, avant=raide(t)); q = np.exp(-(s / 1.2) ** 2); calme = 1 - .45 * q; casse = 1 - (.50 + .10 * np.sin(X / 5.1 + t * 2.1) + .07 * np.sin(X / 2.3 - t * 3.3)) * np.exp(-np.abs(X / 30) ** 3) * doux((t - CHOC + .35) / 1.1) * (1 - .75 * doux((t - 9.5) / 3)); zm = zm * casse; pou = pou * casse
    cl = 1 + 1.6 * np.exp(-((s - .1) / .7) ** 2) * k01((t - CHOC + 1) / 1) * k01((12.5 - t) / 2); Z = A[0] * calme + B[0] * cl + zm; PX = X + A[1] * calme + B[1]; PY = Y + A[2] * calme + B[2] + pou; d = np.hypot(PX, PY); face = .5 + .5 * PY / np.maximum(d, 1e-3); u = math.exp(-((t - CHOC - .15) / .75) ** 2); Z += 15 * u * np.exp(-((d - 7) / 6.5) ** 2) * face ** 1.5; lee = k01((t - CHOC) / .6) * math.exp(-max(0, t - CHOC - .6) / 1.6); Z -= 9 * lee * np.exp(-((d - 9) / 9) ** 2) * (1 - face)
    J = np.minimum(A[3], 1) * .6 + np.minimum(B[3], 1) * .4; e = .10 + 1.9 * np.clip(.78 - J, 0, .5); bord = np.sin(X / 7.3) * .18 + np.sin(X / 3.1 + 2) * .10
    e += .85 * np.exp(-((s - .02 + bord) / .27) ** 2) * k01((a - 20) / 6) + .55 * np.clip(s, 0, 1) * np.exp(-np.clip(s - .1, 0, 9) / 1.1) + .07 * np.exp(-((s + .9) / .6) ** 2); e += 1.0 * np.exp(-np.maximum(d - 12, 0) / 6) + .32 * k01((t - CHOC + .2) / .8) * np.exp(-((PX / 26) ** 2)) * np.exp(-np.abs(PY - yc) / 60) * (PY > yc - 8) + .20 * doux((t - 11.6) / 1.6) * np.exp(-((s + .7) / .7) ** 2) + .26 * np.exp(-np.abs(X / 26) ** 3) * np.exp(-((s + .1) / .5) ** 2) * k01((t - CHOC) / .5) * k01((12 - t) / 2)
    mince = np.clip(np.exp(-((s + .32) / .42) ** 2) * (zm / 34), 0, 1) + np.clip((Z - zm) / 9, 0, .25) + .55 * doux((t - 11.2) / 2) * np.exp(-((s + .75) / .6) ** 2); return np.stack([PX, PY, Z], -1), e, mince
def matiere_mer():
    m = D.materials.new('mer'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; lk = t.links.new; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.006, .022, .026, 1); b.inputs['Roughness'].default_value = .10; b.inputs['IOR'].default_value = 1.33
    at = n('ShaderNodeAttribute'); at.attribute_name = 'place'; ec = n('ShaderNodeAttribute'); ec.attribute_name = 'ecume'; mi = n('ShaderNodeAttribute'); mi.attribute_name = 'mince'
    def bruit(ech, det, rug, dist=0., etire=(1, 1, 1)):
        mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = etire; lk(at.outputs['Vector'], mp.inputs[0]); x = n('ShaderNodeTexNoise'); x.noise_dimensions = '2D'; x.inputs['Scale'].default_value = ech; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rug; x.inputs['Distortion'].default_value = dist; lk(mp.outputs[0], x.inputs[0]); return x.outputs[0]
    def calc(op, a, b_=None, c=None, borne=False):
        x = n('ShaderNodeMath'); x.operation = op; x.use_clamp = borne
        for i, v in enumerate((a, b_, c)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: lk(v, x.inputs[i])
        return x.outputs[0]
    # la dentelle de l'écume : des crêtes de bruit, étirées dans le sens du vent
    a1 = calc('ABSOLUTE', calc('SUBTRACT', bruit(.27, 6, .66, 1.1, (1, .40, 1)), .5)); a2 = calc('ABSOLUTE', calc('SUBTRACT', bruit(1.05, 5, .7, .7, (1, .5, 1)), .5)); gr = bruit(.045, 3, .5, 0, (1, .5, 1)); fin = bruit(3.1, 4, .7)
    den = calc('ADD', calc('ADD', calc('MULTIPLY', a1, 2.3), calc('MULTIPLY', a2, 1.7)), calc('ADD', calc('MULTIPLY', gr, -.35), calc('MULTIPLY', fin, .25)))
    masque = calc('MULTIPLY', calc('SUBTRACT', ec.outputs['Fac'], den), 3.2, borne=True)
    bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .35; lk(calc('ADD', bruit(.9, 6, .6, .3, (1, .7, 1)), calc('MULTIPLY', masque, .35)), bu.inputs['Height']); lk(bu.outputs[0], b.inputs['Normal'])
    tr = n('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (.12, .50, .44, 1); mx = n('ShaderNodeMixShader'); lk(calc('MULTIPLY', mi.outputs['Fac'], .62, borne=True), mx.inputs[0]); lk(b.outputs[0], mx.inputs[1]); lk(tr.outputs[0], mx.inputs[2])
    bl = n('ShaderNodeBsdfDiffuse'); cr = n('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .30; e[0].color = (.16, .24, .27, 1); e[1].position = .62; e[1].color = (.72, .79, .81, 1); lk(calc('ADD', calc('MULTIPLY', fin, .55), calc('MULTIPLY', a2, 1.4)), cr.inputs[0]); lk(cr.outputs[0], bl.inputs[0]); b2 = n('ShaderNodeBump'); b2.inputs['Strength'].default_value = .8; b2.inputs['Distance'].default_value = 1.1; lk(calc('ADD', fin, den), b2.inputs['Height']); lk(b2.outputs[0], bl.inputs['Normal']); m2 = n('ShaderNodeMixShader'); lk(masque, m2.inputs[0]); lk(mx.outputs[0], m2.inputs[1]); lk(bl.outputs[0], m2.inputs[2]); lk(m2.outputs[0], t.nodes['Material Output'].inputs[0]); return m
def phare():
    pi = photo('medieval_blocks_02', 5.2, '2k', 1.2, teinte='#b9b4a8', sombre=.62, mouille=.35); pc = photo('granite_wall', 3.0, '2k', .8, teinte='#d6d0c2', sombre=.85, mouille=.3); roc = photo('rock_face_03', 7, '2k', 1.5, teinte='#8a8378', sombre=.42, mouille=.5); fer = mat('fer', '#14181a', .35, .7); rouge = mat('rouge', '#5d0f0c', .35, .2)
    def octo(P, m, nom='o'): o = tourne(P, 8, m, nom, lisse=20); o.rotation_euler[2] = PI / 8; return o
    octo([(10.2, -14), (9.9, 3), (9.6, 9.2), (9.9, 9.3), (9.9, 10.1), (5.9, 10.1)], pi); octo([(5.9, 10), (5.25, 37.2)], pi)
    for z, r in ((10.1, 6.25), (19.2, 5.85), (28.4, 5.65)): octo([(r - .6, z), (r, z + .05), (r, z + .75), (r - .6, z + .95)], pc)
    octo([(5.2, 36.6), (6.0, 37.4), (6.7, 37.9), (6.7, 38.5), (0, 38.5)], pc); octo([(4.1, 38.4), (4.0, 42.2), (4.7, 42.4), (4.7, 42.8), (0, 42.8)], pi)
    for k in range(8):   # les chaînes de pierre claire aux angles
        a = k * TAU / 8 + PI / 8
        for j in range(21):
            z = 11 + j * 1.24; r = 5.9 + (5.25 - 5.9) * (z - 10) / 27.2; c = cube(1.15 if j % 2 else .8, .62, 1.18, pc, (math.cos(a) * (r - .12), math.sin(a) * (r - .12), z), .04); c.rotation_euler[2] = a + PI / 2
    def garde(r, z, h=1.15):
        for k in range(40): a = k * TAU / 40; tourne([(.035, 0), (.035, h)], 6, fer, loc=(r * math.cos(a), r * math.sin(a), z))
        for q in (.5, 1.): tourne([(r - .05, z + h * q - .04), (r + .05, z + h * q - .04), (r + .05, z + h * q + .04), (r - .05, z + h * q + .04), (r - .05, z + h * q - .04)], 64, fer)
    garde(6.35, 38.5); garde(4.45, 42.8); garde(9.6, 10.1)
    fen = feu('fen', '#ffb257', 5.5); noir = mat('vit', '#050608', .1)
    for k, z, al in ((6, 15.2, 1), (6, 23.6, 1), (6, 32.0, 0), (7, 19.6, 0), (7, 28.4, 1), (5, 19.6, 1), (5, 28.4, 0), (5, 34.0, 1)):
        a = k * TAU / 8; r = (5.9 + (5.25 - 5.9) * (z - 10) / 27.2) * math.cos(PI / 8); u = (math.cos(a), math.sin(a)); c = cube(1.25, .5, 2.2, pc, (u[0] * r, u[1] * r, z - .25), .05); c.rotation_euler[2] = a + PI / 2; c = cube(.72, .5, 1.55, fen if al else noir, (u[0] * (r + .03), u[1] * (r + .03), z)); c.rotation_euler[2] = a + PI / 2
    a = 6 * TAU / 8; po = cube(1.3, .5, 2.5, fer, (math.cos(a) * 5.5, math.sin(a) * 5.5, 10.1)); po.rotation_euler[2] = a + PI / 2
    # la lanterne
    tourne([(2.5, 42.8), (2.5, 43.7), (2.35, 43.7)], 32, fer); tourne([(.62, 43.9), (.95, 44.6), (1.02, 45.2), (.95, 45.8), (.62, 46.5)], 24, feu('len', '#ffd9a0', 42), lisse=60)
    for k in range(16): b = tourne([(.05, 43.7), (.05, 47.1)], 6, fer, loc=(2.38 * math.cos(k * TAU / 16), 2.38 * math.sin(k * TAU / 16), 0))
    for z in (44.8, 46.): tourne([(2.34, z - .04), (2.44, z - .04), (2.44, z + .04), (2.34, z + .04), (2.34, z - .04)], 48, fer)
    tourne([(2.75, 47.0), (2.75, 47.35), (2.45, 47.9), (1.7, 48.7), (.7, 49.2), (.35, 49.3), (.35, 49.8), (.45, 50.1), (.25, 50.4), (0, 50.5)], 32, rouge, lisse=50); tourne([(.05, 50.4), (.03, 53.6)], 6, fer)
    r = np.random.default_rng(5); n, k = 150, 60; a = np.linspace(0, TAU, n); v = np.linspace(0, 1, k); A, VV = np.meshgrid(a, v); from scipy.ndimage import gaussian_filter as gf; b = gf(r.standard_normal((k, n)), (3, 5), mode=('nearest', 'wrap')); b /= b.std(); f = gf(r.standard_normal((k, n)), 1.1, mode=('nearest', 'wrap')); f /= f.std(); R_ = 8 + 15 * VV + b * 1.9 + f * .45; Z = 5.6 - 11 * VV ** 1.3 + b * 1.1 + f * .3; grille(R_ * np.cos(A), R_ * np.sin(A) * .9, Z, roc, 'roc')
def prepare(ech=14):
    neuf(ech); s = bpy.context.scene; s.cycles.transparent_max_bounces = 4; phare(); xs, ys = axe(-240, 240, .42, 2.2, 0, 760), axe(-150, 430, .46, 2.6, -40, 820); X, Y = np.meshgrid(xs, ys); P, e, mi = eau(0, X, Y); o = grille(P[..., 0], P[..., 1], P[..., 2], matiere_mer(), 'mer'); o.cycles.use_motion_blur = False
    a = o.data.attributes.new('place', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.stack([X, Y, 0 * X], -1).astype(np.float32).ravel()); b, _ = ciel('kloppenheim_07_puresky', 1., 120, teinte='#8fb0c2')
    lune = lampe('SUN', 0, '#b4cfdd', (-190, 42, 120), (0, 0, 0), angle=8); foudre = lampe('SUN', 0, '#cfe2ff', (90, 260, 170), (0, 0, 0), angle=3); phares = []
    for q in (0, 1): l = lampe('SPOT', 0, '#ffd49a', tuple(LAMPE), (100, 0, 45), .5); l.data.spot_size = math.radians(21); l.data.spot_blend = .9; phares.append(l)
    helico = lampe('SPOT', 0, '#e6f1ff', (0, -100, 20), (0, 0, 0), .3); helico.data.spot_size = math.radians(38); helico.data.spot_blend = 1.
    return dict(s=s, helico=helico, mer=o, X=X, Y=Y, fond=b, lune=lune, foudre=foudre, phares=phares)
def anime(K):
    def f(t):
        i = round(t * IPS)
        if K.get('i') != i: K['i'] = i; P, e, mi = eau(i / IPS, K['X'], K['Y']); bouge(K['mer'], P); note(K['mer'], 'ecume', e); note(K['mer'], 'mince', mi)
        fl = eclair(t); K['fond'].inputs[1].default_value = .25 + .42 * fl; K['lune'].data.energy = 1.1; K['foudre'].data.energy = 5.5 * fl
        for q, l in enumerate(K['phares']): a = phase_phare(t) + q * PI; l.rotation_quaternion = Vector((math.cos(a), math.sin(a), -.16)).to_track_quat('-Z', 'Y'); l.data.energy = 9e5
        o, v, fo, ro = vue(t); filme(o, v, fo, ro); l = K['helico']; l.location = Vector(o) + Vector((.5, 0, .4)); w = (Vector(v) - Vector(o)).normalized() + Vector((.05 * math.sin(t * 1.3), 0, -.10 + .05 * math.sin(t * .9))); l.rotation_quaternion = w.to_track_quat('-Z', 'Y'); l.data.energy = 15 * max(20, abs(crete(t) - o[1])) ** 2 * doux((t - 10.6) / .5)
    return f
if __name__ == '__main__':
    K = prepare(int(os.environ.get('ECH', 14))); calcule(anime(K), liste(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else E / 'tempete')
