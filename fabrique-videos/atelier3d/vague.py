"""la vague énorme qui se lève et se brise : python vague.py [n° d'image …]   (30 images, $ATELIER/lieux/vague-01.png …)
L'eau est une vraie surface (la face avant se creuse, la crête passe par-dessus), l'écume naît sur la crête et coule sur la face, les embruns volent."""
import sys
from lieux import *
import lieux as LX
N = 30; BOITE_V = (-760, -760, 760, 480)
sm = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(np.clip((v - a) / (b - a), 0, 1))
def profil(x, p):
    """en x, au moment p : hauteur de la vague, sa place (profondeur), ce qu'elle penche"""
    env = np.exp(-(np.abs((x - .5 + 1.6 * (p - .5)) / (7.4 + 1.2 * np.sign(x)))) ** 3.4) * (1 + .055 * np.sin(x * .9 + 1.3 + 2 * p) + .035 * np.sin(x * 2.3 + 4 * p) + .02 * np.sin(x * 4.9 - 3 * p)); monte = sm(0, .50, p) * (1 - .80 * sm(.66, 1.0, p)); h = 5.0 * monte * (.30 + .70 * env); yc = 4.6 - 5.2 * p + .012 * x * x + .16 * np.sin(x * .55 + 2) + .04 * np.sin(x * 1.7 - 2 * p); penche = .35 + 1.15 * sm(.30, .74, p) * env; return h, yc, penche
def surface(p, nx=560, nv=330):
    x = np.linspace(-11, 11, nx); q = np.concatenate([np.linspace(-13, -1.0, 90), np.linspace(-1.0, .55, nv - 130)[1:], np.linspace(.55, 5, 41)]); X, Q = np.meshgrid(x, q); H, Y0, L = profil(X, p); w = 1.55 + .42 * H
    s = np.clip(Q, -1.0, 5.0); face = np.where(s < 0, np.cos(s * math.pi / 2) ** 2.1, np.exp(-(s / 1.25) ** 2)); Z = H * face; Y = Y0 + Q * w - L * H * .62 * face ** 2.2; Z = Z - L * H * .16 * np.clip(face - .90, 0, 1) * 10 * sm(.5, .85, p)
    t = p * 2.6; g = 1 - .55 * face * sm(.1, .5, p); n1 = bruit2(X * 1.0 + t * .5, Q * w * 1.7 + t * .8, 2.6, 5, .5, 3); n2 = bruit2(X + t * .9, Q * w * 2.2 - t * .4, .85, 5, .55, 7); Z = Z + (.20 * n1 + .07 * n2) * g; Y = Y + .10 * n1 * face
    # l'écume : la crête, des traînées qui coulent sur la face, puis tout l'avant quand elle s'écroule
    casse = sm(.42, .80, p); tr = bruit2(X * 1.9, s * 1.1 + t * 1.3, .55, 5, .6, 11); gr = bruit2(X * 1.2 + 9, Q * w * 1.2 + t, .5, 6, .62, 15); crete = np.exp(-((s + .02) / (.10 + .22 * casse)) ** 2) * sm(.25, .5, p) * (H / 5)
    E = sm(.18, .75, crete * 1.35 + .28 * tr * sm(-.95, -.05, s) * sm(.12, .5, p) * (s < .3) + .30 * gr * crete); fil = lambda e, g_, a_: sm(a_, a_ + .20, 1 - 2.4 * np.abs(bruit2(X * 1.5 + .5 * n1, s * 1.15 + t * .7 + .3 * n1, e, 5, .55, g_))); nappe = sm(-.25, .45, bruit2(X * .55 + .3 * n1, s * 1.1 + t * .7, .9, 4, .55, 19)); E = np.maximum(E, (.92 * np.maximum(fil(.62, 23, .66), .8 * fil(.30, 29, .70)) + .16) * nappe * sm(.26, .60, p) * sm(-1.0, -.55, s) * (s < .2)); avance = sm(-1.9 - 1.6 * casse, -.6, Q) * (Q < .2) * sm(.70, .94, p); E = np.maximum(E, avance * sm(-.2, .7, gr + .26))
    A = sm(-1.75, -.86, Q + .16 * n2) * (1 - sm(1.2, 2.4, Q)); M = np.clip(face - .62, 0, 1) / .38 * sm(.2, .5, p) * (1 - E) * (s < .15); return X, Y, Z + .07 * E * (1 + gr), E, A, M, H
def image(i):
    p = (i - .5) / N; prise(BOITE_V, .75, 70, distance=17, oeil=1.9, oeilx=0, expo=.35); LX.QUOI = None
    X, Y, Z, E, A, M, H = surface(p); m = bpy.data.materials.new('eau'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; b = t.nodes['Principled BSDF']; a = n('ShaderNodeVertexColor'); a.layer_name = 'c'; sp = n('ShaderNodeSeparateColor'); t.links.new(a.outputs['Color'], sp.inputs[0])
    mx = n('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*lin('#0c1f2b'), 1); mx.inputs[7].default_value = (*lin('#eef4fa'), 1); t.links.new(sp.outputs[0], mx.inputs[0]); m2 = n('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.inputs[7].default_value = (*lin('#2f7480'), 1); k = n('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = .55; t.links.new(sp.outputs[2], k.inputs[0]); t.links.new(k.outputs[0], m2.inputs[0]); t.links.new(mx.outputs[2], m2.inputs[6]); t.links.new(m2.outputs[2], b.inputs['Base Color'])
    ru = n('ShaderNodeMapRange'); ru.inputs[3].default_value = .09; ru.inputs[4].default_value = .85; t.links.new(sp.outputs[0], ru.inputs[0]); t.links.new(ru.outputs[0], b.inputs['Roughness']); b.inputs['IOR'].default_value = 1.33; t.links.new(sp.outputs[1], b.inputs['Alpha'])
    no = n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 5.5; no.inputs['Detail'].default_value = 10; tc = n('ShaderNodeTexCoord'); mp = n('ShaderNodeMapping'); mp.inputs['Location'].default_value = (p * 2, p * 3, 0); t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs[0]); bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .30; bu.inputs['Distance'].default_value = .12; t.links.new(no.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    o = grille(X, Y, Z, m, 180, 1.0); c = o.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); d = np.stack([E, A, M, np.ones_like(E)], -1).astype(np.float32); assert len(o.data.vertices) == E.size; c.data.foreach_set('color', d.reshape(-1))
    # les embruns : arrachés à la crête, ils partent vers l'avant et retombent
    r = np.random.default_rng(5); q = 15000; xb = r.uniform(-9, 9, q); tb = r.uniform(.30, .92, q); to = (p - tb) * 2.6; ok = (to > 0) & (to < r.uniform(.25, .95, q)); xb, tb, to = xb[ok], tb[ok], to[ok]; vz, vy, vx = r.gamma(2.2, .9, ok.sum()), -r.uniform(.4, 3.4, ok.sum()), r.normal(0, .8, ok.sum()); hb, yb, lb = zip(*[profil(np.array(x_), t_) for x_, t_ in zip(xb, tb)]) if len(xb) else ((), (), ()); hb, yb, lb = map(np.array, (hb, yb, lb)); garde_ = hb > 1.6 if len(xb) else np.zeros(0, bool)
    P = np.stack([xb + vx * to, yb - lb * hb * .62 + vy * to, hb + vz * to - 4.2 * to * to], -1)[garde_] if len(xb) else np.zeros((0, 3)); bl = matiere('embrun', '#f4f8fc', .7)
    for j, ra in enumerate((.008, .014, .025)):
        V = P[j::3] if j < 2 else P[2::9]
        if not len(V): continue
        me = bpy.data.meshes.new('e'); me.from_pydata([tuple(v) for v in V], [], []); pa = bpy.data.objects.new('e', me); bpy.context.scene.collection.objects.link(pa); g = boule(ra, 8); g.data.materials.append(bl); g.parent = pa; pa.instance_type = 'VERTS'
    ambiance('kloppenheim_07_puresky', 1.5, 200, '2k'); lune(force=5.5, depuis=(5, 9, 7), doux=1.5, ciel_f=0) if False else aire(7, 13, 12, 5200, 6, '#d5e2ff'); aire(-11, -8, 10, 2300, 14, '#8fb0e6'); aire(10, -10, 11, 1500, 12, '#a8c2ee'); garder(f'vague-{i:02d}')
if __name__ == '__main__':
    for i in ([int(v) for v in sys.argv[1:]] or range(1, N + 1)): image(i)
