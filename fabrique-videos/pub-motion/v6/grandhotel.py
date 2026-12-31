"""Le grand hôtel : marbres, laiton, argent, lumière du jour, et les pièces qui se construisent toutes seules. S'appuie sur la boîte à outils de l'horloger (v5/horlo) et du joaillier."""
from joaillerie import *
import horlo as h_
from bpy import data as D
BRUME = (.86, .62, .42)
def noeuds(nom, base=None):
    m = D.materials.new(nom); m.use_nodes = True; t = m.node_tree; MAT[nom] = m; return m, t, t.nodes.new, [q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'][0], t.nodes['Principled BSDF']
def marbre(nom, fond, veine, fil_, ech=1., rug=.10, force=.85):
    """un marbre poli : de grandes veines, de fines veines dorées ; chaque pièce a son propre dessin"""
    m, t, n, o, b = noeuds(nom); L = t.links.new; c = n('ShaderNodeTexCoord'); oi = n('ShaderNodeObjectInfo'); mu = n('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = (ech,) * 3; sc = n('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[0].default_value = (17., 31., 23.); L(oi.outputs['Random'], sc.inputs['Scale']); L(c.outputs['Object'], mu.inputs[0]); L(sc.outputs[0], mu.inputs[2])
    def crete(e, w, det, dis):
        z = n('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = e; z.inputs['Detail'].default_value = det; z.inputs['Distortion'].default_value = dis; L(mu.outputs[0], z.inputs['Vector']); s = n('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[1].default_value = .5; L(z.outputs[0], s.inputs[0]); a = n('ShaderNodeMath'); a.operation = 'ABSOLUTE'; L(s.outputs[0], a.inputs[0]); r = n('ShaderNodeMapRange'); r.inputs['From Max'].default_value = w; r.inputs['To Min'].default_value = 1.; r.inputs['To Max'].default_value = 0.; L(a.outputs[0], r.inputs['Value']); return r.outputs[0]
    def mele(f, a, col, k): x = n('ShaderNodeMix'); x.data_type = 'RGBA'; g = n('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = k; L(f, g.inputs[0]); L(g.outputs[0], x.inputs[0]); x.inputs[7].default_value = (*col, 1); (L(a, x.inputs[6]) if not isinstance(a, tuple) else setattr(x.inputs[6], 'default_value', (*a, 1))); return x.outputs[2]
    q = mele(crete(.55, .10, 4, 1.6), fond, veine, force); q = mele(crete(.8, .012, 3, 1.8), q, fil_, .8); L(q, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rug; b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .03; return m
def palace():
    """les matières du palace : rien de mat ni de terne, tout est poli"""
    marbre('creme', (.80, .72, .59), (.46, .34, .21), (.62, .36, .10)); marbre('emeraude_m', (.004, .075, .040), (.05, .30, .19), (.75, .45, .12), 1.2, .07, .7); marbre('blanc_m', (.86, .82, .75), (.55, .50, .44), (.60, .40, .16), .8, .09, .6)
    mat('laiton', Base_Color=(1., .62, .22), Metallic=1., Roughness=.085); mat('laitonsatin', Base_Color=(1., .60, .22), Metallic=1., Roughness=.24); mat('argent', Base_Color=(.93, .91, .88), Metallic=1., Roughness=.035); mat('argentsatin', Base_Color=(.86, .84, .81), Metallic=1., Roughness=.20)
    mat('laquev', Base_Color=(.002, .095, .052), Roughness=.07, Coat_Weight=1., Coat_Roughness=.03); mat('lcreme', Base_Color=(.84, .77, .64), Roughness=.16, Coat_Weight=.6); mat('papier', Base_Color=(.97, .94, .86), Roughness=.42, Emission_Color=(1., .95, .84), Emission_Strength=.16); mat('ivoirel', Base_Color=(.95, .88, .72), Roughness=.3, Emission_Color=(1., .86, .62), Emission_Strength=.35); mat('encre', Base_Color=(.004, .05, .030), Roughness=.30); mat('noir', Base_Color=(.004, .005, .005), Roughness=.18); MAT['ampoule'] = lumineux('ampoule', (1., .72, .36), 9.); MAT['ampoule2'] = lumineux('ampoule2', (1., .80, .50), 3.2)
def jour(force=1., ciel=True, chaud=1., nom='jour', partout=0., couleurs=None):
    """la lumière d'un grand salon à dix heures du matin : hautes fenêtres tout autour, verrière, sol chaud"""
    LL, HH = 1024, 512; y, x = np.mgrid[0:HH, 0:LL]; la, lo = (y + .5) / HH * PI - PI / 2, (x + .5) / LL * TAU - PI; I = np.zeros((HH, LL, 3), np.float32); cr = np.array((1., .86, .66)); bl = np.array((1., .97, .92)); I += (.20 + .16 * np.clip(la, 0, 1.5))[..., None] * cr; I[la < 0] = (np.array((.11, .085, .055)) * chaud)
    for k in range(9):
        u = (lo - (k + .5) * TAU / 9 + PI) % TAU - PI; w = np.clip((.17 - np.abs(u)) / .02, 0, 1) * np.clip((la - .04) / .03, 0, 1) * np.clip((.86 - la) / .05, 0, 1); ba = 1 - .8 * ((np.abs(u) < .010) | (np.abs(la - .32) < .012) | (np.abs(la - .60) < .012)); I[:] = I * (1 - w[..., None]) + (w * ba * (3.4 if k % 3 else 6.5))[..., None] * (bl if k % 2 else cr)
    z = np.clip((la - 1.02) / .3, 0, 1); I += (z * z * (3 - 2 * z) * 1.5)[..., None] * bl; im = D.images.new(nom, LL, HH, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(np.concatenate([I * force, np.ones((HH, LL, 1), np.float32)], 2).astype(np.float32).ravel()); im.pack()
    t = bpy.context.scene.world.node_tree; n = t.nodes.new; o = [q for q in t.nodes if q.type == 'OUTPUT_WORLD'][0]; b0 = t.nodes['Background']; c = n('ShaderNodeTexCoord'); m = n('ShaderNodeMapping'); m.vector_type = 'TEXTURE'; e = n('ShaderNodeTexEnvironment'); e.image = im; e.interpolation = 'Cubic'; L = t.links.new; L(c.outputs['Generated'], m.inputs[0]); L(m.outputs[0], e.inputs[0]); L(e.outputs[0], b0.inputs[0]); b0.inputs[1].default_value = 1.
    if ciel:   # la caméra voit un ciel du matin : pêche à l'horizon, bleu profond en haut, de longs nuages clairs
        n2 = n('ShaderNodeBackground'); sx = n('ShaderNodeSeparateXYZ'); L(c.outputs['Generated'], sx.inputs[0]); ra = n('ShaderNodeValToRGB'); e_ = ra.color_ramp.elements; e_[0].position = 0.; e_[0].color = (*BRUME, 1); e_[1].position = .88; e_[1].color = (.012, .12, .32, 1); e2 = e_.new(.16); e2.color = (.82, .55, .46, 1); e4 = e_.new(.34); e4.color = (.36, .47, .60, 1); e3 = e_.new(.58); e3.color = (.07, .29, .52, 1); [setattr(e, 'color', (*k, 1)) for e, k in zip(e_, couleurs or [])]; L(sx.outputs[2], ra.inputs[0])
        v = n('ShaderNodeMapping'); v.inputs['Scale'].default_value = (1.6, 1.6, 6.); L(c.outputs['Generated'], v.inputs[0]); z = n('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.7; z.inputs['Detail'].default_value = 6; z.inputs['Distortion'].default_value = .5; L(v.outputs[0], z.inputs['Vector']); r = n('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .52; r.inputs['From Max'].default_value = .78; r.inputs['To Max'].default_value = .75; L(z.outputs[0], r.inputs['Value']); x_ = n('ShaderNodeMix'); x_.data_type = 'RGBA'; x_.inputs[7].default_value = (1., .82, .64, 1); L(r.outputs[0], x_.inputs[0]); L(ra.outputs[0], x_.inputs[6]); L(x_.outputs[2], n2.inputs[0]); n2.inputs[1].default_value = .8
        lp = n('ShaderNodeLightPath'); mx = n('ShaderNodeMixShader'); L(lp.outputs['Is Camera Ray'], mx.inputs[0]); L(b0.outputs[0], mx.inputs[1]); L(n2.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
        if partout: L(n2.outputs[0], o.inputs[0]); n2.inputs[1].default_value = partout   # dehors : les reflets montrent aussi le ciel
    bpy.context.scene.world.cycles.sampling_method = 'MANUAL'; bpy.context.scene.world.cycles.sample_map_resolution = 512
    def tourne(z=0., debout=False): m.inputs['Rotation'].default_value = (PI / 2 - .35, -z, 0) if debout else (0, 0, z)
    return tourne
def soleil(loc, vers, force=3., taille=.05, c=(1., .86, .66)):
    l = D.lights.new('soleil', 'SUN'); l.energy = force; l.angle = taille; l.color = c; o = lie(D.objects.new('soleil', l)); vise(o, loc, vers); return o
def brume(d0, d1, c=BRUME, sauf=(), k=1.):
    """la profondeur : tout s'éclaircit au loin, sans calcul de fumée"""
    for nom, m in list(MAT.items()):
        if nom in sauf or not m.use_nodes: continue
        t = m.node_tree; o = [q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'][0]
        if not o.inputs[0].links or t.nodes.get('brume'): continue
        n = t.nodes.new; s = o.inputs[0].links[0].from_socket; cd = n('ShaderNodeCameraData'); r = n('ShaderNodeMapRange'); r.inputs['From Min'].default_value = d0; r.inputs['From Max'].default_value = d1; r.inputs['To Max'].default_value = k; e = n('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); x = n('ShaderNodeMixShader'); x.name = 'brume'; lp = n('ShaderNodeLightPath'); g = n('ShaderNodeMath'); g.operation = 'MULTIPLY'; L = t.links.new; L(cd.outputs['View Distance'], r.inputs['Value']); L(r.outputs[0], g.inputs[0]); L(lp.outputs['Is Camera Ray'], g.inputs[1]); L(g.outputs[0], x.inputs[0]); L(s, x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])
def chemin(K):
    """une trajectoire souple qui passe par des points (instant, valeurs) : la caméra ne s'arrête jamais"""
    X = np.array([k[0] for k in K], float); Y = np.array([k[1] for k in K], float); M = np.zeros_like(Y); d = np.diff(Y, axis=0) / np.diff(X)[:, None]; M[1:-1] = (d[:-1] + d[1:]) / 2; M[0], M[-1] = d[0], d[-1]
    for j in range(Y.shape[1]):
        for i in range(1, len(X) - 1):
            if d[i - 1, j] * d[i, j] <= 0: M[i, j] *= .35
    def f(x):
        x = min(max(x, X[0]), X[-1]); i = min(len(X) - 2, max(0, int(np.searchsorted(X, x, 'right')) - 1)); w = X[i + 1] - X[i]; u = (x - X[i]) / w; return (2 * u ** 3 - 3 * u ** 2 + 1) * Y[i] + (u ** 3 - 2 * u ** 2 + u) * w * M[i] + (-2 * u ** 3 + 3 * u ** 2) * Y[i + 1] + (u ** 3 - u ** 2) * w * M[i + 1]
    return f
rebond = lambda u: 0. if u <= 0 else 1 - math.exp(-6.5 * u) * math.cos(9 * u)   # une pièce qui se pose, avec un petit rebond
# ------------------------------------------------ les objets de l'hôtel
def sonnette(parent=None, m='laiton', mot='SONNEZ', e=1.):
    """la sonnette de comptoir : un dôme de laiton poli, un bouton, un socle de laque verte"""
    G = vide('sonnette', parent); G.scale = (e,) * 3; tour(arrondi([(0, 0), (1.34, 0), (1.34, .09), (1.20, .30), (0, .30)], .05, 5), 200, 'laquev', G); anneau(1.24, 1.40, -.01, .055, 'laiton', G, b=.025, n=200); anneau(1.10, 1.19, .27, .335, 'laiton', G, b=.02, n=200)
    a = np.linspace(0, PI / 2 * .955, 40); P = [(1.10, .405), (1.135, .40), (1.135, .43), (1.06, .455)] + [(1.02 * math.cos(q) ** .92 + .0, .47 + .70 * math.sin(q)) for q in a]; do = tour(P, 240, m, G, angle=60); dm = vide('dome', G); do.parent = dm
    B = vide('bouton', G); tour([(.075, 1.05), (.075, 1.34)], 48, 'laiton', B); tour(arrondi([(0, 1.30), (.20, 1.30), (.235, 1.36), (.20, 1.43), (0, 1.47)], .05, 6), 96, m, B, angle=60); anneau(.10, .20, 1.145, 1.20, 'laiton', dm, b=.02, n=96)
    if mot: [inscription(mot, 1.285, .15, 'laiton', G, -PI / 2 + i * TAU / 4, .03, esp=.05).__class__ for i in range(4)]
    return G, dm, B
def cannelee(r, h, n=20, m='creme', parent=None):
    """un fût de colonne cannelé"""
    P = [];
    for i in range(n * 8): a = TAU * i / (n * 8); k = (i % 8) / 8; P.append(((r - .10 * r * math.sin(PI * min(1, k / .8)) * (k < .8)) * math.cos(a), (r - .10 * r * math.sin(PI * min(1, k / .8)) * (k < .8)) * math.sin(a)))
    return objet('fut', decoupe([P], h, .005, 1, 40), m, parent, (0, 0, h / 2))
def colonne(r=.55, h=7.2, m='creme', parent=None):
    G = vide('colonne', parent); tour([(r * 1.0, .5), (r * 1.03, h * .33), (r * .88, h - .6)], 72, m, G); [anneau(r * .9, r * 1.10, z - .05, z + .05, 'laiton', G, b=.02, n=64) for z in (.95,)]; tour(arrondi([(0, 0), (r * 1.55, 0), (r * 1.55, .28), (r * 1.25, .42), (r * 1.3, .55), (r * 1.02, .68), (0, .68)], .05, 3), 64, 'laiton', G); tour(arrondi([(0, h - .75), (r * 1.0, h - .75), (r * 1.18, h - .62), (r * 1.05, h - .5), (r * 1.7, h - .08), (r * 1.7, h + .12), (0, h + .12)], .05, 3), 64, 'laiton', G); return G
def colonnade(x0, x1, y, pas=4.2, h=6.4, r=.48, m='emeraude_m'):
    """une rangée de colonnes et d'arches, derrière la scène"""
    mc = colonne(r, h, m); ra = pas / 2; n = int(round((x1 - x0) / pas)) + 1; A = [(ra * math.cos(q), ra * math.sin(q)) for q in np.linspace(0, PI, 40)]; m1 = decoupe([A + [(.78 * ra * math.cos(q), .78 * ra * math.sin(q)) for q in np.linspace(PI, 0, 40)]], .8, .03, 2, 50); m2 = decoupe([[(.78 * a, .78 * b) for a, b in A] + [(.73 * ra * math.cos(q), .73 * ra * math.sin(q)) for q in np.linspace(PI, 0, 40)]], .9, .01, 2, 50)
    for i in range(n):
        c = mc if i == 0 else vide('c'); [setattr(objet('p', o.data, None, c, o.location), 'rotation_euler', o.rotation_euler) for o in mc.children] if i else None; c.location = (x0 + i * pas, y, 0)
        if i < n - 1: [setattr(objet('a', q, z, None, (x0 + (i + .5) * pas, y, h + .1)), 'rotation_euler', (PI / 2, 0, 0)) for q, z in ((m1, 'creme'), (m2, 'laiton'))]
    e = dalle(x1 - x0 + 2, 1.3, 1.1, .03, .03, 'creme', None, ((x0 + x1) / 2, y, h + .1 + ra + .6)); e.rotation_euler.x = PI / 2; f = dalle(x1 - x0 + 2, .12, 1.25, .03, .02, 'laiton', None, ((x0 + x1) / 2, y, h + .1 + ra + .2)); f.rotation_euler.x = PI / 2
