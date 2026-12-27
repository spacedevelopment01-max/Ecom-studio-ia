"""« De chaque pays » : le petit avion de ligne vu de derrière et d'en haut (24 caps, un tous les 15 degrés), et de vrais nuages (un volume de brume éclairé).
Usage : ATELIER=<dossier> python voyages.py avion | nuage:<1…4> ; `avion` rend ses 24 vues puis les range en une planche de 6 x 4 ; tout va dans moteur/public/cartes."""
import os, sys, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
T = SP / 'voyages'; T.mkdir(exist_ok=True); CARTES = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public/cartes'

def adoucie(L, n=9):
    """une courbe douce qui passe par les points de L"""
    s = []
    for i in range(len(L) - 1):
        a, b, c, d = L[max(0, i - 1)], L[i], L[i + 1], L[min(len(L) - 1, i + 2)]
        for j in range(n): t = j / n; s.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return [(max(0, r), z) for r, z in s] + [L[-1]]

def aile(P, ep, m, biseau=.02):
    """une surface d'aile : P = [(x, y, z)] dans l'ordre, épaisse de ep au milieu"""
    n = len(P); me = bpy.data.meshes.new('aile'); V = [(x, y, z - ep / 2) for x, y, z in P] + [(x, y, z + ep / 2) for x, y, z in P]
    F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('aile', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); return biseauter(o, biseau, 4)

def avion():
    from PIL import Image
    for k in range(24):
        f = T / f'{k:02d}.png'
        if f.exists() and '--tout' not in sys.argv: continue
        neuf(256, 256, 110); ciel('#cfe2ff', .75)
        blanc, rouge, gris, noir = matiere('blanc', '#f7f8fa', .28, .6), matiere('rouge', '#e5342f', .3, .6), matiere('gris', '#c4cad2', .25, 0, .9), matiere('noir', '#141a26', .2, .5)
        G = bpy.data.objects.new('avion', None); bpy.context.scene.collection.objects.link(G); Q = []
        c = tourner(adoucie([(0, -2.12), (.075, -2.0), (.15, -1.6), (.235, -1.0), (.255, -.3), (.255, .9), (.245, 1.35), (.2, 1.68), (.12, 1.92), (0, 2.04)]), 64); poser(c, 0, 0, 0, -90, 0, 0, m=blanc); Q.append(c)
        for s in (1, -1):
            Q.append(aile([(s * a, b, z) for a, b, z in ((.1, .62, -.09), (.62, .30, -.05), (2.02, -.46, .13), (2.06, -.68, .135), (.7, -.26, -.045), (.1, -.30, -.09))][::s], .055, blanc, .022))
            Q.append(aile([(s * a, b, z) for a, b, z in ((2.0, -.47, .12), (2.05, -.70, .12), (2.16, -.78, .36), (2.13, -.64, .36))][::s], .03, rouge, .01))
            Q.append(aile([(s * a, b, z) for a, b, z in ((.05, -1.55, .05), (.80, -1.98, .10), (.82, -2.12, .10), (.05, -1.93, .05))][::s], .04, blanc, .015))
            m = tourner(adoucie([(.085, -.34), (.12, -.16), (.145, .1), (.14, .26), (.118, .3)]), 40); poser(m, s * .74, .38, -.21, -90, 0, 0, m=rouge); Q.append(m)
            r = tourner([(.14, .24), (.148, .28), (.136, .315), (.112, .3), (.1, .2)], 40); poser(r, s * .74, .38, -.21, -90, 0, 0, m=gris); Q.append(r); d = cylindre(.112, .02, .004, 40); poser(d, s * .74, .60, -.21, 90, 0, 0, m=noir); Q.append(d)
            for i in range(25): h = boite(.02, .042, .05, .008); poser(h, s * .249, 1.22 - i * .092, .07, m=noir); Q.append(h)
            v = boite(.10, .13, .05, .015); poser(v, s * .075, 1.70, .155, -38, 0, s * -26, m=noir); Q.append(v)
        me = bpy.data.meshes.new('derive'); P = [(-1.42, .2), (-1.98, .86), (-2.2, .86), (-2.08, .1)]; e = .022; V = [(-e, y, z) for y, z in P] + [(e, y, z) for y, z in P]
        me.from_pydata(V, [], [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, 4 + i, 4 + (i + 1) % 4, (i + 1) % 4) for i in range(4)]); me.update(); o = bpy.data.objects.new('derive', me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(rouge); Q.append(biseauter(o, .015, 3))
        for o in Q: o.parent = G
        G.rotation_euler = (0, 0, R(-15 * k)); s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.9; s.angle = R(3); s.color = lin('#fff3e0'); q = bpy.data.objects.new('s', s); bpy.context.scene.collection.objects.link(q); q.rotation_euler = Vector((.55, .30, -.78)).to_track_quat('-Z', 'Y').to_euler()
        camera(0, -20 * math.cos(R(44)), 20 * math.sin(R(44)), (0, 0, 0), ortho=4.75); rendre(f)
    P = Image.new('RGBA', (1536, 1024))
    for k in range(24): P.paste(Image.open(T / f'{k:02d}.png'), (k % 6 * 256, k // 6 * 256))
    P.save(CARTES / 'avion.webp', quality=88, method=6)

def nuage(n):
    random.seed(n * 7 + 1); neuf(640, 440, 70); s = bpy.context.scene; s.cycles.volume_bounces = 10; s.cycles.max_bounces = 12; s.cycles.adaptive_threshold = .08; ciel('#b4cdf2', .62)
    long = {1: 2.5, 2: 1.75, 3: 2.9, 4: 1.35}[n]; B = []
    for i in range(int(26 * long)):
        a = random.uniform(-1, 1); x = a * long; r = random.uniform(.32, .78) * (1 - .62 * abs(a) ** 1.7) ; y = random.gauss(0, .42) * (1 - .5 * abs(a)); z = abs(random.gauss(0, .5)) * (1 - .7 * abs(a)) + r * .35
        b = boule(r, 24); b.location = (x, y, z); B.append(b)
    bpy.ops.object.select_all(action='DESELECT')
    for b in B: b.select_set(True)
    bpy.context.view_layer.objects.active = B[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
    v = o.modifiers.new('v', 'REMESH'); v.mode = 'VOXEL'; v.voxel_size = .035
    for e, f in ((.62, .34), (.22, .13), (.085, .05)):
        t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = e; t.noise_depth = 2; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.texture_coords = 'GLOBAL'; d.strength = f; d.mid_level = .5
    v = o.modifiers.new('v2', 'REMESH'); v.mode = 'VOXEL'; v.voxel_size = .028
    m = bpy.data.materials.new('brume'); m.use_nodes = True; N = m.node_tree; N.nodes.clear(); p = N.nodes.new('ShaderNodeVolumePrincipled'); p.inputs['Color'].default_value = (.97, .975, .985, 1); p.inputs['Density'].default_value = 5.2; p.inputs['Anisotropy'].default_value = .25
    q = N.nodes.new('ShaderNodeOutputMaterial'); N.links.new(p.outputs[0], q.inputs['Volume']); o.data.materials.clear(); o.data.materials.append(m)
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 6.0; s.angle = R(2); s.color = lin('#fff4e4'); q = bpy.data.objects.new('s', s); bpy.context.scene.collection.objects.link(q); q.rotation_euler = Vector((.55, .30, -.78)).to_track_quat('-Z', 'Y').to_euler()
    camera(0, -20 * math.cos(R(44)), 20 * math.sin(R(44)) + .3, (0, 0, .3), ortho=2 * long + (2.7 if long < 2 else 1.7)); f = T / f'nuage{n}.png'; rendre(f)
    from PIL import Image
    im = Image.open(f); im.crop(im.getbbox()).save(CARTES / f'nuage{n}.webp', quality=84, method=6); print(im.getbbox(), im.size)

if __name__ == '__main__':
    for a in [x for x in sys.argv[1:] if not x.startswith('--')]: avion() if a == 'avion' else nuage(int(a.split(':')[1]))
