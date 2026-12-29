"""Film 1 : « L'ordinateur sauvage ». Un documentaire animalier, dans les hautes herbes, au soleil couchant."""
from film3d import *
# ---------- les hautes herbes ----------
def paille(nom, c1, c2):
    m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; N, L = t.nodes.new, t.links.new; b = t.nodes['Principled BSDF']; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]
    i = N('ShaderNodeObjectInfo'); r = N('ShaderNodeMix'); r.data_type = 'RGBA'; r.inputs[6].default_value = (*lin(c1), 1); r.inputs[7].default_value = (*lin(c2), 1); L(i.outputs['Random'], r.inputs[0]); L(r.outputs[2], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6
    q = N('ShaderNodeBsdfTranslucent'); L(r.outputs[2], q.inputs[0]); x = N('ShaderNodeMixShader'); x.inputs[0].default_value = .5; L(b.outputs[0], x.inputs[1]); L(q.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); return m
def touffe(rng, n, h, l, epis, etale):
    V, F = [], []
    for k in range(n):
        a = rng.uniform(0, 6.283); ra = etale * math.sqrt(rng.random()); x, y = ra * math.cos(a), ra * math.sin(a); hh = h * rng.uniform(.55, 1.1); an = a + rng.uniform(-.7, .7); pl = hh * rng.uniform(.04, .46); w = l * rng.uniform(.6, 1.2); f = rng.uniform(0, 3.14); dx, dy = math.cos(f) * w, math.sin(f) * w; v0 = len(V); S = 6
        for s in range(S + 1):
            u = s / S; px, py, pz = x + math.cos(an) * pl * u ** 1.6, y + math.sin(an) * pl * u ** 1.6, hh * (u - .10 * u ** 3); e = (1 - u ** 2.5) * .5 + .04; V += [(px - dx * e, py - dy * e, pz), (px + dx * e, py + dy * e, pz)]
        F += [[v0 + 2 * s, v0 + 2 * s + 1, v0 + 2 * s + 3, v0 + 2 * s + 2] for s in range(S)]
        if rng.random() < epis:   # l'épi : un petit plumeau au bout de la tige
            for q in range(16):
                u = 1 - .24 * q / 16; px, py, pz = x + math.cos(an) * pl * u ** 1.6, y + math.sin(an) * pl * u ** 1.6, hh * (u - .10 * u ** 3); b = rng.uniform(0, 6.283); lg = hh * .05 * (1 + q / 10); v = len(V); V += [(px, py, pz), (px + math.cos(b) * lg * .55 - .012, py + math.sin(b) * lg * .55, pz + lg * .8), (px + math.cos(b) * lg * .55 + .012, py + math.sin(b) * lg * .55 + .01, pz + lg * .9)]; F.append([v, v + 1, v + 2])
    me = bpy.data.meshes.new('touffe'); me.from_pydata(V, [], F); return me
def herbes(libre, n=1500, graine=4, h=6.2, prof=(-9, 60), large=16):
    """un champ d'herbes ; libre(x, y) dit où il n'en pousse pas ; rend les touffes pour les faire bouger au vent"""
    rng = random.Random(graine); m = [paille('paille1', '#d9a860', '#b87f3e'), paille('paille2', '#e8c485', '#c79450')]; T = [touffe(rng, rng.randint(34, 60), h, .075, .45, .9) for _ in range(7)]; O = []
    for i, me in enumerate(T): me.materials.append(m[i % 2])
    while len(O) < n:
        u = rng.random() ** 1.6; y = prof[0] + (prof[1] - prof[0]) * u; x = rng.uniform(-1, 1) * (large + max(0, y) * .55)
        if libre(x, y): continue
        o = bpy.data.objects.new('t', rng.choice(T)); bpy.context.scene.collection.objects.link(o); e = rng.uniform(.6, 1.15); o.location = (x, y, 0); o.scale = (e, e, e * rng.uniform(.85, 1.15)); o.rotation_euler = (0, 0, rng.uniform(0, 6.283)); O.append((o, o.rotation_euler.z, rng.uniform(0, 6.28)))
    return O
def vent(O, t, force=1.0):
    for o, rz, f in O:
        x, y = o.location.x, o.location.y; a = (2.2 * math.sin(t * 1.7 + x * .35 + y * .22) + 1.2 * math.sin(t * 3.9 + f)) * force; o.rotation_euler = Euler((R(a * .5), R(a), 0)).to_matrix().to_4x4().to_euler() if False else (R(a * .4 * math.cos(rz) + a * math.sin(rz)), R(a * math.cos(rz) - a * .4 * math.sin(rz)), rz)
def sol(): q = plan(400, 400, m=texture('withered_grass', '2k', 60, teinte='#e0b27c')); return q
def crepuscule(force=1.0, regard=26, fond=1.0):
    lieu('plains_sunset', regard, .9 * force, '4k', fond); soleil((-.30, -1, -.20), 2.6 * force, '#ffb060', 2.0); aire(-5, -8, 7, 260 * force, 6, '#ffe2b8', (0, 0, 1))
# ---------- les prises : l'ordinateur seul, détouré ; les herbes, le ciel et les écrans viennent après, par couches ----------
import savane_plans as SP_
D_ = SP_.D
def cadrer(c, nom, t): p, v, f, *_ = SP_.CAM[nom](t); viser(c, p, v, f)
def seul(ouverture, reflet='guet', z=0):
    crepuscule(); f = TMP / 'reflet.png'
    if reflet == 'icone': im = Image.new('RGB', (480, 300), '#0c1132'); ImageDraw.Draw(im).rounded_rectangle([160, 70, 320, 230], 36, fill='#ffcb2e')
    else: im = Image.new('RGB', (480, 300), '#05070f'); d = ImageDraw.Draw(im); [d.ellipse([x - 58, 86, x + 58, 214], fill='#ffc21f') for x in (144, 336)]
    im.save(f); p, m, e = ordinateur(None, ouverture); ecran_suivi('portable', e, f, 1.6); c = camera(0, -9, 1.2); return p, charniere(p), c
def guet():
    p, ch, c = seul(104); p.rotation_euler.z = R(6); return lambda t: cadrer(c, 'guet', t)
def faim():
    p, ch, c = seul(100)
    def a(t): cadrer(c, 'faim', t); ouvrir(ch, 100 + 2.5 * math.sin(t * 2.6))
    return a
def proie(): p, ch, c = seul(100); return lambda t: cadrer(c, 'proie', t)
def approche():
    """il se ramasse, prêt à bondir : le couvercle s'ouvre comme une gueule"""
    p, ch, c = seul(96)
    def a(t): cadrer(c, 'approche', t); ouvrir(ch, 96 + 26 * lisse_(t / (D_['approche'] * .85)))
    return a
def clac():
    p, ch, c = seul(122); lu = aire(-.2, -.9, .16, 0, 1.6, '#ffd873', (-.2, -4, .5))
    def a(t):
        cadrer(c, 'clac', t); f = borne(t / .085); q = max(0, t - .085); ouvrir(ch, 122 * (1 - f ** 1.6) + 5.0 * math.exp(-7 * q) * abs(math.sin(24 * q)) * (q > 0))
        p.location = (0, 0, .42 * math.exp(-6 * q) * abs(math.sin(11 * q)) if q else 0); p.rotation_euler = (R(3.5 * math.exp(-5 * q) * math.sin(22 * q)) if q else 0, R(2.5 * math.exp(-5 * q) * math.sin(17 * q)) if q else 0, 0); lu.data.energy = 20 * (q > 0)
    return a
def ouvre():
    """il rouvre la gueule : l'idée est devenue une vidéo, qui sort de l'écran"""
    p, ch, c = seul(4, 'icone'); v = panneau(1.62, 2.88, emission('film', '#0a0e24'), .10); ecran_suivi('film', v, None, 1.0); dos = arrondi(1.72, 2.98, .05, .15, .015, matiere('cadre', '#101322', .3, metal=.6)); dos.rotation_euler.x = R(90); dos.location = (0, .056, 0); dos.parent = v; lu = aire(0, .3, .3, 0, 1.4, '#ffdc8a', (0, -.8, 4)); fa = aire(0, -1.2, 2.4, 0, 2.2, '#fff2d8', (0, -8, 2))
    def a(t):
        cadrer(c, 'ouvre', t); u = max(0, t - .15); ouvrir(ch, min(118, 4 + 102 * (1 - math.exp(-5 * u) * math.cos(6 * u)))); k = ressort(t - .55, 6.5, 4.2); pose(v, 0, -.42 - .25 * k, .2 + 2.0 * k + .05 * math.sin(t * 1.8), max(.001, .1 + .9 * k)); v.rotation_euler = (R(-4), 0, R(8 * math.sin(t * .9) * k)); v.hide_render = dos.hide_render = t < .5; lu.data.energy = 45 * lisse_((t - .3) / .3)
    return a
def fier():
    """la vidéo toute neuve devant, l'animal tout content derrière"""
    p, ch, c = seul(106); v = panneau(1.62, 2.88, emission('film', '#0a0e24'), .10); ecran_suivi('film', v, None, 1.0); dos = arrondi(1.72, 2.98, .05, .15, .015, matiere('cadre', '#101322', .3, metal=.6)); dos.rotation_euler.x = R(90); dos.location = (0, .056, 0); dos.parent = v; aire(-1.5, -2.2, 2.4, 40, 2.2, '#fff2d8', (0, 0, 2))
    def a(t): cadrer(c, 'fier', t); pose(v, 1.98, -1.05, 1.62 + .05 * math.sin(t * 1.8), 1); v.rotation_euler = (R(-3), 0, R(10 + 4 * math.sin(t * .9)))
    return a
def royal():
    """sur son rocher, au soleil couchant"""
    p, ch, c = seul(104, 'icone'); b = modele('namaqualand_boulder_05', '1k'); bpy.context.view_layer.update(); B = [o.matrix_world @ Vector(q) for o in b.children_recursive if o.type == 'MESH' for q in o.bound_box]; lx = max(q.x for q in B) - min(q.x for q in B); lz = max(q.z for q in B); f = 7.2 / lx; b.scale = (f, f, f); b.location = (0, .1, 3.0 - lz * f); p.location = (0, 0, 2.90); p.rotation_euler.z = R(-10); bpy.context.view_layer.update()
    H_ = [bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(), Vector((x, y, 2.98)), Vector((0, 0, -1)))[1].z for x in (-1.3, 0, 1.3) for y in (-.9, 0, .9)]; print('sommet', [round(q, 2) for q in H_]); return lambda t: cadrer(c, 'royal', t)
def calin():
    p, ch, c = seul(100, 'icone')
    def a(t): cadrer(c, 'calin', t); m = t - SP_.T_MORD; ouvrir(ch, 100 - (26 * math.exp(-9 * m) * abs(math.sin(16 * m)) if m > 0 else 0)); p.rotation_euler.y = R(3.2 * math.sin(t * 5.2) * lisse_((t - .5) / .3))
    return a
def ampoule():
    """la proie : une ampoule allumée qui vole avec des ailes de papillon (une boucle de 12 images)"""
    crepuscule(); ailes = ailes_de_papillon(); p = vide(); ve = matiere('verre', '#ffe9b0', .03, transmission=1.0); g = brut(boule(.5, 64), ve); g.scale = (.5, .5, .56); g.location.z = .12; co = brut(cylindre(.2, .34, .03, 48), matiere('culot', '#c9c4b8', .28, metal=1)); co.location.z = -.62; fi = brut(boule(.5, 32), emission('fil', '#ffb733', 26)); fi.scale = (.15, .15, .2); fi.location.z = .1; vis = [brut(tore(.205, .022), matiere('v', '#a9a498', .3, metal=1)) for _ in range(3)]
    for i, q in enumerate(vis): q.location.z = -.60 + i * .09
    A = []
    for s in (-1, 1): q = vide(s * .16, .12, 0); w = panneau(2.0, 2.3, ailes, 0); w.location = (s * 1.0, 0, .25); w.scale = (s, 1, 1); w.parent = q; A.append((q, s))
    attacher([g, co, fi, *vis] + [q for q, _ in A], p); ponctuelle(0, -.1, .15, 14, '#ffc04d', .3); c = camera(0, -9, 0); viser(c, (0, -11, .7), (0, 0, .15), 50)
    def a(t):
        u = 2 * math.pi * t * 30 / 12
        for q, s in A: q.rotation_euler.z = s * R(-18 + 50 * math.sin(u))
        p.rotation_euler = (R(-8), R(5 * math.sin(u)), 0); p.location.z = .05 * math.sin(u)
    return a
def ailes_de_papillon():
    """deux ailes dorées, avec leurs nervures et leur bord sombre"""
    f = TMP / 'aile.png'; W, HH = 1000, 1150; y, x = __import__('numpy').mgrid[0:HH, 0:W].astype('float32'); import numpy as np
    A = np.zeros((HH, W, 4), np.float32)
    for (px, py), an, lo, la in (((0, 640), 34, 1000, 330), ((0, 660), -40, 720, 300)):   # l'aile du haut, puis celle du bas
        c, s = math.cos(R(an)), math.sin(R(an)); u = ((x - px) * c - (y - py) * s) / lo; v = ((x - px) * s + (y - py) * c) / la; b = np.clip(u, 0, 1) ** .62 * np.clip(1 - u, 0, 1) ** .36 * 1.25; d = np.abs(v) / np.maximum(b, 1e-3); m = np.clip((1 - d) * 26 * np.maximum(b, .05), 0, 1) * (u > 0) * (u < 1); g = np.arctan2(v * la, np.maximum(u * lo, 1)) ; ner = np.clip(1.25 - np.abs(np.sin(g * 26)) * np.maximum(u, .08) * 14, 0, 1) * (u > .10); bord = np.clip((d - .80) * 9, 0, 1); bord = np.maximum(bord, np.clip((u - .84) * 12, 0, 1)); t = np.clip(u * 1.1, 0, 1)[..., None]
        col = np.array([1.0, .86, .42]) * (1 - t) + np.array([1.0, .47, .06]) * t; som = np.maximum(ner * .75, bord)[..., None]; col = col * (1 - som) + np.array([.20, .07, .015]) * som
        for q in range(-2, 3): e = np.clip(1.6 - np.hypot((u - .905 + .03 * abs(q)) * lo, (v - q * .17) * la) / 13, 0, 1)[..., None]; col = col * (1 - e) + np.array([1, .95, .8]) * e
        m = m[..., None]; A[..., :3] = A[..., :3] * (1 - m) + col * m; A[..., 3:] = np.maximum(A[..., 3:], m)
    Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).resize((500, 575), Image.LANCZOS).save(f); return transparente('aile', f, 1.0)
def borne(u): return max(0.0, min(1.0, u))
def cadence(d, pas): return list(range(0, int(round(d * 30)) + pas, pas))
PAS = dict(guet=6, faim=5, proie=6, approche=3, ouvre=2, fier=6, royal=6, calin=2)
PRISES = {n: (f, D_[n], cadence(D_[n], PAS[n])) for n, f in dict(guet=guet, faim=faim, proie=proie, approche=approche, ouvre=ouvre, fier=fier, royal=royal, calin=calin).items()}; PRISES['clac'] = (clac, D_['clac'], list(range(22)) + list(range(22, 90, 5))); PRISES['ampoule'] = (ampoule, .4, range(12))
if __name__ == '__main__': lancer(PRISES, detoure=True)
