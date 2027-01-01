"""les lieux, en vraies couleurs (pâte à modeler, lumière douce) : python scenes3d.py <nom> … ; rangés tels quels (« decor-… »)
   les six scènes des « Différences » gardent les lignes d'avant (horizon, sol, plan de travail) : 960 x 620, l'objet posé en (x, y) reste posé"""
import sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
import plateaux as D
O = SP / 'sorties'
W, H, Z = 960, 620, 1.5
def m(c, rug=0.75, vernis=0.0, **k): return matiere('c' + c, c, rug, vernis, **k)
def scene6(ciel_haut, soleil=3.0, force=0.9, chaud='#fff1dc', ech=56):
    """une vue de face : x de 0 à 960, y de 0 à 620, comme le dessin ; la profondeur s'éloigne derrière"""
    neuf(round(W * Z), round(H * Z), ech, transparent=False); ciel(ciel_haut, force)
    c = bpy.data.cameras.new('c'); q = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(q); bpy.context.scene.camera = q
    q.location = (0, -30, 0); q.rotation_euler = (R(90), 0, 0); c.lens = 36 * 30 / 16.0; c.sensor_width = 36; c.clip_end = 400
    s = bpy.data.lights.new('s', 'SUN'); s.energy = soleil; s.angle = R(7); s.color = lin(chaud)[:3] if len(lin(chaud)) > 3 else lin(chaud); q = bpy.data.objects.new('s', s); bpy.context.scene.collection.objects.link(q); q.rotation_euler = Vector((5.5, 8.5, -8.0)).to_track_quat('-Z', 'Y').to_euler()
def P(x, y, prof=0.0):
    """le point de l'espace qui tombe en (x, y) du dessin, à `prof` derrière le plan de l'image (16 unités de large à prof 0)"""
    k = (30 + prof) / 30; return ((x - W / 2) / W * 16 * k, prof, (H / 2 - y) / W * 16 * k)
def fond(c1, c2, prof=60):
    """le ciel : un vrai dégradé, sans lumière dessus"""
    a = plan(90, 60, 0, prof, 0, 90); t = bpy.data.materials.new('ciel'); t.use_nodes = True; n = t.node_tree.nodes; L = t.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); r = n.new('ShaderNodeValToRGB'); g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ')
    k = (30 + prof) / 30 * 16 / W * H; u0 = 0.5 - k / 2 / 60; r.color_ramp.elements[0].position = u0; r.color_ramp.elements[1].position = 1 - u0
    f = lambda c: (*lin(c)[:3], 1); r.color_ramp.elements[0].color = f(c2); r.color_ramp.elements[1].color = f(c1); L.new(g.outputs['UV'], s.inputs[0]); L.new(s.outputs['Y'], r.inputs[0]); L.new(r.outputs[0], e.inputs[0]); L.new(e.outputs[0], o.inputs[0]); a.data.materials.append(t); return a
def nuage(x, y, prof, k, c='#ffffff', n=9):
    X, Y, V = P(x, y, prof); M = m(c, 0.95, sousp=0.2)
    for i in range(n):
        r = random.uniform(0.6, 1.1) * k; b = boule(r, 40); b.location = (X + (i - (n - 1) / 2) * 0.62 * k + random.uniform(-.2, .2) * k, Y + random.uniform(-.4, .4) * k, V + (0.55 * k * math.sin(math.pi * (i + .5) / n)) + random.uniform(-.1, .1) * k); b.scale = (1, .9, .86); b.data.materials.append(M)
def colline(x, y, l, h, prof, c, ep=6):
    """une butte : son sommet en (x, y), large de l, haute de h (en points du dessin)"""
    k = (30 + prof) / 30 * 16 / W; X, Y, V = P(x, y, prof); b = boule(1, 96); b.scale = (l / 2 * k, ep, h * k); b.location = (X, Y, V - h * k); b.data.materials.append(m(c, 0.9)); return b
def arbre(x, y, prof, k, c='#4fae4a', tronc='#8a5a34', sapin=False):
    X, Y, V = P(x, y, prof); t = cylindre(0.13 * k, 1.0 * k, 0.03 * k); poser(t, X, Y, V + 0.45 * k, m=m(tronc))
    if sapin:
        for i, (r, z) in enumerate(((0.85, 1.05), (0.68, 1.65), (0.48, 2.2))): b = cylindre(r * k, 0.95 * k, 0.02 * k, 64, 0.04 * k); poser(b, X, Y, V + z * k, m=m(c, 0.9))
    else:
        for dx, dz, r in ((0, 1.55, 0.72), (-0.42, 1.25, 0.5), (0.45, 1.3, 0.52), (0.1, 2.0, 0.5)): b = boule(r * k, 48); b.location = (X + dx * k, Y, V + dz * k); b.data.materials.append(m(c, 0.9))
def nappe(y0, y1, c, bosses=0.12, pas=2.6, rug=0.9, vernis=0.0, prof0=0.0, prof1=60.0, seme=1, grain=0.0):
    """un sol qui part du bas de l'image (y0) et file jusqu'à la ligne y1"""
    random.seed(seme); n, q = 160, 90; V = []; F = []; a, b = P(0, y0, prof0), P(0, y1, prof1)
    from mathutils import noise
    for j in range(q + 1):
        t = (j / q) ** 1.8; Y = a[1] + (b[1] - a[1]) * t; zz = a[2] + (b[2] - a[2]) * t
        for i in range(n + 1): X = (i / n - .5) * 16 * (30 + Y) / 30 * 1.25; V.append((X, Y, zz + bosses * (noise.noise((X / pas, Y / pas, seme * 3.1)) + 0.35 * noise.noise((X / pas * 3, Y / pas * 3, 5.0)))))
    for j in range(q):
        for i in range(n): k = j * (n + 1) + i; F.append((k, k + 1, k + n + 2, k + n + 1))
    me = bpy.data.meshes.new('n'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('n', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); o.data.materials.append(m(c, rug, vernis, bosse=(60, grain)) if grain else m(c, rug, vernis)); return o

def S(x, y, y0, y1, prof0, prof1):
    """le point du sol (une nappe de y0 à y1) qui tombe en (x, y) du dessin : ce qui s'y pose touche vraiment le sol"""
    a, b = P(0, y0, prof0), P(0, y1, prof1); u, v = 0.0, 1.0
    for _ in range(40):
        t = (u + v) / 2; Y = a[1] + (b[1] - a[1]) * t; z = a[2] + (b[2] - a[2]) * t; yy = H / 2 - z * W / 16 * 30 / (30 + Y)
        if yy > y: u = t
        else: v = t
    return P(x, y, a[1] + (b[1] - a[1]) * u)

def plage():
    random.seed(4); scene6('#cfeeff', 2.7, 0.8); fond('#58bdf5', '#d6f3ff')
    for x, y, k in ((150, 100, 1.5), (470, 62, 1.0), (330, 150, 0.8)): nuage(x, y, 26, k)
    X, Y, V = P(780, 112, 40); b = boule(2.05); b.location = (X, Y, V); b.data.materials.append(m('#ffd84a', 0.6, emission=0.55))
    nappe(446, 291, '#27b6d8', 0.10, 1.5, 0.16, 0.5, 6, 58, 3)
    for y, pr, c in ((352, 24, '#8fe6ea'), (392, 13, '#b9f2ee')): nappe(y + 6, y - 2, c, 0.05, 2.0, 0.4, 0, pr, pr + 1.2, 5)
    nappe(640, 424, '#f3cd86', 0.13, 3.0, 0.95, 0, -2, 7.5, 8);
    for i in range(70): X, Y, V = S(-20 + i * 14.5, 431 + 5 * math.sin(i * .55) + random.uniform(-2, 2), 640, 424, -2, 7.5); b = boule(random.uniform(.24, .36), 24); b.scale = (1.5, .8, .42); b.location = (X, Y, V + .04); b.data.materials.append(m('#fffaf0', 0.9, sousp=0.2))
    for x, y, r in ((905, 452, .42), (945, 470, .6), (28, 468, .5)): X, Y, V = S(x, y + 14, 640, 424, -2, 7.5); b = boule(r, 48); b.scale = (1.25, 1, .8); b.location = (X, Y, V + r * .35); b.data.materials.append(m('#b79a80', 0.9))
    rendre(O / 'decor-scene-plage.png')
def prairie():
    random.seed(2); scene6('#d9f1ff', 2.7, 0.8); fond('#6cc3fb', '#e9f8ff')
    for x, y, k in ((180, 96, 1.3), (560, 70, 1.0), (820, 130, 1.25)): nuage(x, y, 30, k)
    colline(210, 262, 760, 260, 34, '#a9d99c'); colline(760, 250, 900, 280, 36, '#b9e0a6'); colline(520, 335, 860, 240, 22, '#8fd070'); colline(60, 330, 620, 240, 20, '#84c868')
    for x, y, pr, k, s in ((96, 352, 15, 1.35, False), (868, 356, 15, 1.5, False), (800, 372, 13, 1.0, False), (190, 366, 13, .9, False)): arbre(x, y, pr, k, '#4aa84a' if x < 500 else '#5ab552')
    nappe(640, 392, '#6cc04f', 0.22, 5.0, 0.95, 0, -2, 14, 6)
    for i in range(40):
        X, Y, V = S(random.uniform(10, 950), random.uniform(440, 612), 640, 392, -2, 14); e = 1.0; c = m(random.choice(['#ffffff', '#ffe066', '#ff9ec4']))
        t = cylindre(.014 * e, .16 * e, 0, 12); poser(t, X, Y, V + .06 * e, m=m('#3f8f35'))
        for q in range(5): b = boule(.052 * e, 16); b.scale = (1, .5, 1); b.location = (X + .062 * e * math.cos(q * 1.2566), Y - .01, V + .17 * e + .062 * e * math.sin(q * 1.2566)); b.data.materials.append(c)
        b = boule(.042 * e, 16); b.location = (X, Y - .035, V + .17 * e); b.data.materials.append(m('#ffb300'))
    rendre(O / 'decor-scene-prairie.png')
def nuit():
    random.seed(9); scene6('#5a63c8', 1.5, 0.42, '#b9c8ff'); fond('#0d1548', '#43358c')
    for i in range(70): X, Y, V = P(random.uniform(0, 960), random.uniform(6, 350), 50); b = boule(random.choice([.05, .06, .09]), 16); b.location = (X, Y, V); b.data.materials.append(m('#ffffff', emission=1.6))
    X, Y, V = P(186, 122, 40); b = boule(2.5); b.location = (X, Y, V); b.data.materials.append(m('#fdf0c4', 0.9, emission=0.62))
    for dx, dz, r in ((-.7, .6, .5), (.75, -.4, .62), (.1, -1.2, .36), (.55, 1.05, .3)): b = boule(r, 40); b.scale = (1, .25, 1); b.location = (X + dx, Y - 2.25, V + dz); b.data.materials.append(m('#e6d49a', 0.95, emission=0.45))
    colline(230, 345, 900, 260, 28, '#3a3180'); colline(800, 352, 860, 260, 26, '#352c76')
    for x, y, pr, k in ((70, 440, 9, 1.35), (150, 452, 8, 1.0), (890, 436, 9, 1.55), (806, 450, 8, 1.05), (944, 456, 7, .9)): arbre(x, y, pr, k, '#2b3f7d', '#3a2a55', True)
    nappe(640, 432, '#33408a', 0.2, 4.6, 0.95, 0, -2, 12, 4); rendre(O / 'decor-scene-nuit.png')
def cuisine():
    random.seed(1); scene6('#fff3e2', 2.6, 0.95); fond('#ffffff', '#ffffff'); a = plan(40, 30, 0, 1.6, 0, 90, m=m('#e7dccb', 0.9)); M = m('#fbf5ea', 0.35, 0.35)
    for j in range(8):
        for i in range(14):
            x, y = 34 + i * 74, 20 + j * 58; 
            if 62 < x < 380 and 50 < y < 262: continue
            X, Y, V = P(x, y, 1.4); b = boite(1.19, .16, .92, .05); poser(b, X, Y, V, m=M)
    X, Y, V = P(220, 155, 1.6); poser(plan(5.2, 3.5, m=None), X, Y - .02, V, 90, m=m('#aee0fb', 0.6, emission=0.75)); C = m('#ffffff', 0.4, 0.3)
    for dx, dz, l, h in ((-2.62, 0, .3, 3.7), (2.62, 0, .3, 3.7), (0, 1.75, 5.5, .3), (0, -1.75, 5.9, .34), (0, 0, .2, 3.5)): b = boite(l, .42, h, .06); poser(b, X + dx, Y - .16 - (.03 if l > 1 else 0), V + dz, m=C)   # les traverses un peu devant : deux faces au même endroit se noircissent
    for x, k in ((130, .55), (182, .75), (300, .5)): q = P(x, 214, 1.5); b = boule(k, 40); b.location = (q[0], q[1] - .02, q[2] + .0); b.scale = (1, .05, 1); b.data.materials.append(m('#8fd07a', 0.9, emission=0.35))
    X, Y, V = P(480, 438, 0); b = boite(19, 3.6, .56, .10); poser(b, 0, .2, V, m=m('#2f7f86', 0.3, 0.45))
    X, Y, V = P(480, 540, 0); b = boite(19, 3.0, 3.2, .05); poser(b, 0, .45, V - .15, m=m('#f0e4d2', 0.6, 0.1))
    for x in (164, 480, 796): X, Y, V = P(x, 546, 0); b = boite(4.9, .3, 2.0, .10); poser(b, X, -1.06, V, m=m('#fbf3e6', 0.5, 0.2)); b = boule(.16, 32); b.location = (X, -1.36, V + .55); b.data.materials.append(m('#2f7f86', 0.3, 0.4))
    rendre(O / 'decor-scene-cuisine.png')
def espace():
    random.seed(12); scene6('#7a6cff', 3.0, 0.22, '#fff0dc'); fond('#070a26', '#2c1a63')
    for i in range(120): X, Y, V = P(random.uniform(0, 960), random.uniform(4, 616), 55); b = boule(random.choice([.045, .06, .06, .10]), 16); b.location = (X, Y, V); b.data.materials.append(m(random.choice(['#ffffff', '#ffffff', '#ffe9a8', '#a8d8ff']), emission=1.7))
    X, Y, V = P(824, 566, 10); b = boule(4.6); b.location = (X, Y, V); t = m('#f08a5a', 0.85); b.data.materials.append(t)
    for z, r, c in ((2.6, .30, '#ffb27a'), (1.2, .42, '#d9663f'), (-.6, .36, '#ffb27a'), (3.7, .2, '#d9663f')): a = 4.6 * math.cos(math.asin(z / 4.6)); o = tore(a - .02, r * .42); poser(o, X, Y, V + z, m=m(c, 0.85))
    for r, e, c in ((6.6, .30, '#ffe1b0'), (7.4, .20, '#e9b98a')): o = tore(r, e); o.scale = (1, 1, .22); poser(o, X, Y, V, 14, -13, 0, m=m(c, 0.6))
    X, Y, V = P(150, 136, 20); b = boule(1.7); b.location = (X, Y, V); b.data.materials.append(m('#b9bfd8', 0.95))
    for dx, dz, r in ((-.6, .5, .42), (.55, -.2, .55), (-.2, -.9, .3), (.7, .8, .28)): b = boule(r, 40); b.scale = (1, .3, 1); b.location = (X + dx, Y - 1.55, V + dz); b.data.materials.append(m('#949bbb', 0.95))
    rendre(O / 'decor-scene-espace.png')
def fondmarin():
    random.seed(6); scene6('#8fe6ff', 2.6, 0.75, '#e4fbff'); fond('#3fd0ea', '#0b5a9a')
    colline(170, 440, 520, 220, 30, '#1b86b4'); colline(720, 420, 760, 240, 32, '#1f8fbd'); nappe(640, 508, '#f0d69c', 0.22, 3.4, 0.95, 0, -2, 12, 3)
    def corail(x, y, k, c, pr=5):
        X, Y, V = P(x, y, pr); M = m(c, 0.7, 0.15)
        def br(a, l, r, x, z, n):
            x2, z2 = x + l * math.sin(a), z + l * math.cos(a); b = cylindre(r, l, .01); poser(b, x + (x2 - x) / 2, Y, z + (z2 - z) / 2, 0, math.degrees(a), 0, m=M); q = boule(r * 1.12, 24); q.location = (x2, Y, z2); q.data.materials.append(M)
            if n: br(a - random.uniform(.35, .6), l * .74, r * .8, x2, z2, n - 1); br(a + random.uniform(.35, .6), l * .74, r * .8, x2, z2, n - 1)
        for a in (-.5, 0, .5): br(a, .95 * k, .17 * k, X, V - .2, 2)
    corail(82, 520, 1.35, '#ff7a6b'); corail(888, 522, 1.5, '#ff9f5a'); corail(800, 534, .9, '#e06bd0', 3)
    for x, k, c in ((176, 1.5, '#3fbf7f'), (206, 1.1, '#58d08f'), (720, 1.4, '#3fbf7f'), (744, 1.0, '#58d08f')):
        X, Y, V = P(x, 536, 4)
        for i in range(9): b = boule(.24 * k * (1 - i * .07), 24); b.scale = (.75, .5, 1.25); b.location = (X + .22 * k * math.sin(i * .9), Y, V + i * .34 * k); b.data.materials.append(m(c, 0.7))
    for x, y, r in ((286, 575, .5), (640, 566, .42), (930, 600, .62)): X, Y, V = S(x, y, 640, 508, -2, 12); b = boule(r, 40); b.scale = (1.3, 1, .75); b.location = (X, Y, V + r * .4); b.data.materials.append(m('#7b93a6', 0.9))
    rendre(O / 'decor-scene-fondmarin.png')
if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q.split(':')[0]](*q.split(':')[1:])
        except Exception as e: import traceback; print('RATE', q, repr(e)[:200], traceback.format_exc()[-400:], flush=True)
