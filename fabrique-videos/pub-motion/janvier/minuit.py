"""« Minuit » : le compte à rebours du Nouvel An en feu d'artifice, au-dessus d'une ville dorée qui se reflète dans l'eau. Les bombes ouvrent des téléphones, une grande
roue les emporte, le clap en or claque, et −40 % s'écrit dans le ciel. Usage : python minuit.py <dossier> <images a-b ou liste> [échantillons] [échelle %]"""
import json, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI)]
ARG = sys.argv[1:]; sys.argv = sys.argv[:1]
from commun import *
TPS = json.loads((ICI / 'temps.json').read_text())['minuit']; ECH = int(ARG[2]) if len(ARG) > 2 else 6; PC = int(ARG[3]) if len(ARG) > 3 else 50
C5, CV, CR, CC, CP, CF, FIN_ = (TPS[k] for k in ('compte', 'videos', 'roue', 'clap', 'promo', 'bout', 'fin'))   # secondes : le décompte (5 instants), l'explosion, la roue, les 4 mots du clap, −40 %, l'adresse, la fin
neuf(); matieres(); mat('orvif', Base_Color=(1., .58, .12), Metallic=1., Roughness=.24); emission_couleur('etincelle', 1.)
OR, ROSE, CYAN, VERT, VIOL, ROUGE, BLANC = [np.array(c, float) for c in ((1., .56, .14), (1., .16, .42), (.10, .62, 1.), (.20, 1., .42), (.52, .20, 1.), (1., .14, .08), (1., .92, .80))]
MAT['onyx'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .25
# ------------------------------------------------ l'eau et la ville
m = mat('eau', Base_Color=(.004, .006, .014), Roughness=.07, Specular_IOR_Level=.9); t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; c = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.55, 1.9, 1.); no = n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .9; no.inputs['Detail'].default_value = 3; no.noise_dimensions = '4D'; bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .34; bu.inputs['Distance'].default_value = .35
t.links.new(c.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector']); t.links.new(no.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal']); VAGUE = no.inputs['W']
me = D.meshes.new('eau'); me.from_pydata([(-160, -60, 0), (160, -60, 0), (160, 200, 0), (-160, 200, 0)], [], [(0, 1, 2, 3)]); objet('eau', me, 'eau')
g = np.random.default_rng(5); LF, HF = 256, 512; I = np.zeros((HF, LF, 4), np.float32); I[..., 3] = 1; I[..., :3] = (.010, .012, .026)
for i in range(0, LF, 16):
    for j in range(0, HF, 16):
        if g.random() < .40: k = g.uniform(.5, 2.4); I[j + 4:j + 12, i + 4:i + 11, :3] = np.array((1., .62, .26) if g.random() < .84 else (.55, .75, 1.)) * k
im = D.images.new('fenetres', LF, HF, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(I.ravel()); im.pack(); m = D.materials.new('ville'); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); q = t.nodes.new('ShaderNodeTexImage'); q.image = im; q.interpolation = 'Closest'; q.extension = 'REPEAT'; t.links.new(q.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], [z for z in t.nodes if z.type == 'OUTPUT_MATERIAL'][0].inputs[0]); m.cycles.emission_sampling = 'NONE'; MAT['ville'] = m
vs, fs, uv = [], [], []
def tour_(x, y, l, p, h, z0=0.):
    i = len(vs); vs.extend([(x - l, y - p, z0), (x + l, y - p, z0), (x + l, y + p, z0), (x - l, y + p, z0), (x - l, y - p, z0 + h), (x + l, y - p, z0 + h), (x + l, y + p, z0 + h), (x - l, y + p, z0 + h)]); o, r = g.random(2)
    for a, b_, w in ((0, 1, l), (1, 2, p), (3, 0, p)): fs.append((i + a, i + b_, i + b_ + 4, i + a + 4)); uw, uh = 2 * w / 8., h / 16.; uv.extend([(round(o * 16) / 16, round(r * 32) / 32), (round(o * 16) / 16 + uw, round(r * 32) / 32), (round(o * 16) / 16 + uw, round(r * 32) / 32 + uh), (round(o * 16) / 16, round(r * 32) / 32 + uh)])
    fs.append((i + 4, i + 5, i + 6, i + 7)); uv.extend([(0, 0)] * 4)
for k in range(150):
    x = g.uniform(-62, 62); y = 52 + g.uniform(0, 34); h = g.uniform(3, 8.5) * (1.5 if g.random() < .2 else 1) * (1 + .5 * math.exp(-((abs(x) - 17) / 9) ** 2)); l = g.uniform(1.1, 2.3); tour_(x, y, l, l, h)
    if h > 9: tour_(x, y, l * .6, l * .6, h * .28, h)
me = D.meshes.new('ville'); me.from_pydata(vs, [], fs); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(uv, np.float32).ravel()); objet('ville', me, 'ville')
# le quai doré au bord de l'eau
lampes = Etincelles(260); X = np.linspace(-60, 60, 120); lampes.va(np.concatenate([np.stack([X, np.full(120, 50.), np.full(120, 1.0)], 1), np.stack([X + .5, np.full(120, 49.6), np.full(120, .35)], 1)]), np.concatenate([np.full(120, .16), np.full(120, .07)]), np.outer(np.ones(240), OR) * 5)
# ------------------------------------------------ le ciel : les lettres de feu et les bombes
feux = Etincelles(12000); PT = {s: points_texte(s, 25., 1900, 'jost-800-normal', k) for k, s in enumerate('54321')}; P40 = points_texte('−40%', 9.3, 3300, 'jost-800-normal', 9); CIEL = np.array((0., 40., 17.5)); COUL = [OR, CYAN, ROSE, VERT, VIOL]
def lettre(P, c, t, t0, tenue, coul, taille=.075, graine=2, chute=3.2):
    """l'éclat part du centre et se range en lettre, tient, puis retombe en pluie"""
    u = t - t0
    if u <= 0: return None
    r = np.random.default_rng(graine); n = len(P); d = r.uniform(.85, 1.25, n)[:, None]; k = 1 - np.exp(-11 * u / d); Q = np.stack([P[:, 0], r.uniform(-.35, .35, n), P[:, 1]], 1); w = max(0., u - tenue); z = max(0., 1 - w / .55)
    if z <= 0: return None
    V_ = np.stack([P[:, 0] * .9, r.uniform(-1, 1, n), P[:, 1] * .5], 1); A = np.asarray(c) + Q * k + V_ * w - np.array((0, 0, 1)) * chute * w * w; s = taille * (.7 + .6 * r.random(n)) * z * (1 + .25 * np.sin(40 * u + 9 * r.random(n))); return A, s, coul * (1.5 + 5 * math.exp(-8 * u)) * (.35 + .65 * z)
R_ = lambda k, a, b: al(k, 3, a, b)
BOMBES = []   # (instant, centre, rayon, couleur, graine, étincelles)
for k, (t0, co) in enumerate(zip(C5, COUL)): BOMBES += [(t0 + .02, CIEL + (0, .5, 0), 19., co, k, 150), (t0 + .20, CIEL + (R_(k, -11, -8), 6, R_(k + 9, -2, 7)), 8.5, COUL[(k + 2) % 5], 20 + k, 70), (t0 + .38, CIEL + (R_(k, 8, 11), 6, R_(k + 5, -3, 6)), 8.5, COUL[(k + 3) % 5], 30 + k, 70)]
for k in range(5): BOMBES.append((CV + .05 * k, CIEL + (R_(k, -7, 7), 4 + k, R_(k + 1, -4, 6)), 11. + k, COUL[k], 40 + k, 190))
k = 0; t0 = CV + .75
while t0 < FIN_ + .5: k += 1; BOMBES.append((t0, CIEL + (R_(k, 5, 15) * (-1) ** k, R_(k + 7, 4, 16), R_(k + 3, -5, 9)), R_(k + 2, 7, 12), COUL[k % 5], 60 + k, 130)); t0 += .375 if not CP - .1 < t0 < CP + 1.2 else .22
# ------------------------------------------------ les téléphones : ils jaillissent, puis la grande roue les emporte
NOMS = ['quiz', 'carte', 'course', 'dessin', 'motion', 'illusion', 'emojis', 'miniserie', 'top', 'objets', 'intrus', 'descente']; TEL = [telephone(f'tel{k}', c, 1.15, (k * 23) % 90) for k, c in enumerate(NOMS)]
roue = vide('roue'); roue.location = (0, 24, 12.2); roue.rotation_euler = (PI / 2, 0, 0); RR = 8.2
for r_, e_ in ((RR, .16), (RR - .9, .09), (1.3, .22)): objet('jante', decoupe([[(r_ * math.cos(a), r_ * math.sin(a)) for a in np.linspace(0, TAU, 160, endpoint=False)], [((r_ - e_ * 2) * math.cos(a), (r_ - e_ * 2) * math.sin(a)) for a in np.linspace(0, TAU, 160, endpoint=False)][::-1]], .34, .05, 2, 50), 'orpoli', roue, (0, 0, -.5))
rayons = vide('rayons', roue)
for k in range(12): a = TAU * k / 12; fil([(math.cos(a) * 1.2, math.sin(a) * 1.2, -.5), (math.cos(a) * (RR - .2), math.sin(a) * (RR - .2), -.5)], .055, 'orpoli', rayons)
for s_ in (-1, 1): fil([(0, 0, -1.0), (s_ * 5.2, -12.2, -1.6)], .20, 'orpoli', roue)
perles = Etincelles(216)
def ciel():
    """la nuit du Nouvel An : bleu profond en haut, une lueur prune et cuivre sur la ville"""
    t = bpy.context.scene.world.node_tree; n = t.nodes.new; b = t.nodes['Background']; c = n('ShaderNodeTexCoord'); x = n('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Generated'], x.inputs[0]); q = n('ShaderNodeValToRGB'); t.links.new(x.outputs[2], q.inputs[0]); e = q.color_ramp.elements; e[0].position = 0.; e[0].color = (.34, .10, .085, 1); e[1].position = .62; e[1].color = (.006, .010, .050, 1)
    for p, k in ((.07, (.20, .050, .115, 1)), (.20, (.055, .028, .135, 1)), (.38, (.016, .018, .090, 1))): z = e.new(p); z.color = k
    t.links.new(q.outputs[0], b.inputs[0]); b.inputs[1].default_value = 1.
# ------------------------------------------------ le clap en or
mat('laquerouge', Base_Color=(.20, .0015, .010), Roughness=.24, Specular_IOR_Level=.5, Coat_Weight=1., Coat_Roughness=.03)
clap, bras = le_clap(None, 1.55, 'laquerouge', 'orvif'); clap.rotation_mode = 'XYZ'
LAMPE = []
for k in range(3): a = D.lights.new('eclair', 'POINT'); a.shadow_soft_size = 3.; o = lie(D.objects.new('eclair', a)); LAMPE.append((a, o))
boite((-10, 2, 21), (0, 20, 12.5), 8, 14, 11000, (1, .84, .62)); boite((12, 3, 10), (0, 20, 12.5), 6, 14, 7000, (.60, .72, 1.)); boite((0, -2, 3), (0, 20, 12.5), 16, 5, 6000, (1, .66, .46)); ciel()
pose = camera(36); C0 = (CC[0] - .32)
VA = route([(-.4, (0, -13., 2.6), (0, 40, 16.5), 34, .03), (C5[2], (-2.2, -4., 3.4), (0, 40, 17.5), 34, -.03), (C5[4] + .5, (1.5, 5., 4.6), (0, 40, 17.6), 33, .03), (CV + .9, (-1.2, 2., 8.), (0, 30, 14.5), 31, -.05), (CR + .3, (-9.5, 2., 6.0), (0, 24, 16.2), 29, -.08), ((CR + C0) / 2 + .2, (0.5, -1., 12.5), (0, 24, 16.2), 29, .04), (C0, (6., 4.5, 15.), (0, 24, 15.8), 32, .07), (CC[1], (2.4, .2, 13.), (0, 14, 14.5), 35, .03), (CC[3] + .2, (-2.6, 1., 12.6), (0, 14, 14.7), 35, -.04), (CP, (0, -3., 9.), (0, 40, 19.), 34, 0), (CF, (.8, 1.5, 7.5), (0, 40, 18.8), 34, .02), (FIN_ + .2, (-.6, 4.5, 6.5), (0, 40, 18.6), 34, -.02)])
def anim(t):
    VAGUE.default_value = t * .55; L = [eclate(c, R, t - a, n, co, s, traine=7, r=.15) for a, c, R, co, s, n in BOMBES if 0 < t - a < 1.7]
    for k, s in enumerate('54321'): L.append(lettre(PT[s], CIEL, t, C5[k] - (.14 if k else .6), (C5[k + 1] - C5[k] if k < 4 else CV - C5[4]) - (.18 if k else -.28), COUL[k] * .65 + BLANC * .35, .155, k))
    L.append(lettre(P40, CIEL + (0, 0, 2.2), t, CP, 99., np.array((1., .40, .035)) * 1.25, .098, 11))
    feux.va(*assemble(L)[:3])
    for j, (a, o) in enumerate(LAMPE):   # la lumière des trois dernières bombes tombe sur l'eau et sur l'or
        q = sorted([b for b in BOMBES if b[0] <= t], key=lambda b: -b[0])[j:j + 1]
        if q: a.energy = 26000 * math.exp(-4.2 * (t - q[0][0])); a.color = np.clip(q[0][3], 0, 1); o.location = q[0][1] - np.array((0, 12, 0))
        else: a.energy = 0
    vu = CV - .02 <= t < CP + .25; ro = CR - .55 <= t < CP + .1; montre_si(roue, ro); an = .55 * (t - CR) + .2; rayons.rotation_euler = (0, 0, an); ap = ress((t - CR + .5) / 1.2, 1.2, 5) if ro else 0; roue.scale = [max(.001, ap)] * 3
    for k, (v, va) in enumerate(TEL):
        montre_si(v, vu)
        if not vu: continue
        va(t - CV + k * .3); u = t - CV; d = sphere(12, 3)[k]; a = an + TAU * (k + .5) / 12; J = Vector((0, 24, 12.2)) + Vector((math.cos(a) * RR, -.9, math.sin(a) * RR)) * 1.; e = 1 - math.exp(-3.4 * max(0, u)); F = Vector((0, 30, 15)) + Vector((d[0] * 7.5, -14 * (.55 + .45 * abs(d[1])), d[2] * 10 - 2.6)) * e; w = doux((t - (CR - .75) - .03 * k) / .75)
        fuite = entre((t - C0 + .05) / .5) if t > C0 - .05 else 0.; Q = F.lerp(J, w); Q = Q + Vector((d[0] * 26, 6, d[2] * 30)) * fuite; v.location = Q; tour_y = (1 - w) * (TAU * math.exp(-4.2 * max(0, u)) * (-1) ** k); v.rotation_euler = (PI / 2 + (1 - w) * .35 * math.sin(2 * t + k), (1 - w) * .25 * math.sin(3 * t + k), tour_y + .10 * math.sin(2.2 * t + k)); v.scale = [max(.001, (1.5 * (1 - w) + 1.28 * w) * sort(u / .25))] * 3
    if ro: b = TAU * np.arange(216) / 216 + an; z = (np.arange(216) + int(t * 16)) % 6 < 3; perles.va(np.stack([np.cos(b) * (RR - .16) * ap, np.full(216, 24 + .15), 12.2 + np.sin(b) * (RR - .16) * ap], 1), .085, np.where(z[:, None], OR * 7, ROSE * 1.5))
    else: perles.va([(0, 0, -90)], .01, OR)
    cl = C0 - .05 <= t < CP + .15; montre_si(clap, cl)
    if cl:
        u = t - C0; s = ress(u / .8, 1.6, 6); x = entre((t - CP + .28) / .42) if t > CP - .28 else 0; clap.location = (0, 14 - 2 * x, 13. + 22 * x); k = max([0.] + [math.exp(-7 * (t - c)) for c in CC if t >= c]); clap.scale = [max(.001, s * (1 + .10 * k))] * 3; clap.rotation_euler = (PI / 2 - .06 + .07 * math.sin(2.1 * t), .05 * math.sin(1.7 * t), .30 * math.sin(1.5 * (t - C0) - .7))
        pr = [c for c in CC if c > t]; o_ = doux(1 - (pr[0] - t) / .34) if pr and pr[0] - t < .34 else 0.; bras.rotation_euler = (0, 0, .62 * o_)
    a, b_, f, r = VA(t); ch = max([0.] + [math.exp(-9 * (t - c)) for c in [*C5, CV, *CC, CP] if t >= c]); pose(Vector(a) + Vector((.10 * ch * math.sin(70 * t), 0, .10 * ch * math.cos(63 * t))), b_, r, f - 1.6 * ch)
s = reglage(ECH, PC, True, .0); s.cycles.max_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 0; s.view_settings.look = 'AgX - Punchy'
if __name__ == '__main__': im = ARG[1]; calcule(anim, range(int(im.split('-')[0]), int(im.split('-')[1]) + 1) if '-' in im else [int(x) for x in im.split(',')], ARG[0])
