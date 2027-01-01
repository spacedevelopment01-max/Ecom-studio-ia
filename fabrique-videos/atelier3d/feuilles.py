"""les vraies feuilles du style « bonhommes » : une feuille posée sur un vrai bureau, vue d'en haut, avec les outils qui ont servi à dessiner dessus.
python feuilles.py <nom>[:feuille] …  →  sorties/bureau-<nom>.png (tout, opaque) et sorties/feuille-<nom>.png (la feuille seule et son ombre : elle glisse sur la pile)
Repère : 1 unité = 100 points de l'écran, (0, 0) = le milieu de l'écran, la feuille est à z = 0. La lumière vient d'en haut à gauche, comme celle du sculpteur ; elle est
la même partout (un soleil et un ciel) : la couleur de la feuille est exactement celle du thème, sans tache claire ni bord sombre."""
import sys, random, math; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
O = SP / 'sorties'; L0, H0 = 1160, 2062; T = {}; TEX = SP / 'reserve' / 'feuilles'; TEX.mkdir(parents=True, exist_ok=True)
FEUILLE = (26, 104, 1054, 1560)   # la feuille à l'écran : gauche, haut, droite, bas (les proportions d'une feuille A4)
def P(x, y): return ((x - 540) / 100, (960 - y) / 100)
def M(c, rug=0.6, vernis=0.0, **k): return matiere('m', c, rug, vernis, **k)
def hexa(c): return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def prise(ech=72, expo=0.0):
    s = neuf(L0, H0, ech, transparent=False, rendu='Standard', expo=expo); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.transparent_max_bounces = 12
    ciel('#ffffff', 0.30); camera(0, 0, 60, (0, 0, 0), focale=36 * 60 / (L0 / 100)); random.seed(5)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = 3.2; q.angle = R(9); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = Vector((0.40, -0.56, -0.73)).to_track_quat('-Z', 'Y').to_euler(); return s


# ---------- les matières peintes : le papier, ses lignes, son grain ----------
def _bruit(l, h, pas, g):
    r = np.random.default_rng(g).random((max(2, h // pas + 2), max(2, l // pas + 2))).astype('f4'); return np.asarray(Image.fromarray((r * 255).astype('u1')).resize((l, h), Image.BICUBIC), 'f4') / 255 - 0.5
def papier(nom, c, dessiner=None, fibres=0.0, taches=0.012, l=2056, h=2912):
    """la feuille peinte à deux points par point d'écran : sa couleur, à peine irrégulière, ses fibres, ses lignes imprimées"""
    a = np.ones((h, l, 3), 'f4') * np.array(hexa(c), 'f4'); v = _bruit(l, h, 260, 3) * 0.6 + _bruit(l, h, 60, 4) * 0.4; a *= (1 + v * taches * 2)[..., None]; i = Image.fromarray(np.clip(a, 0, 255).astype('u1')); d = ImageDraw.Draw(i, 'RGBA'); g = random.Random(9)
    for _ in range(int(5200 * fibres)):
        x, y, w, n = g.random() * l, g.random() * h, g.random() * 6.28, 8 + g.random() * 34; s = g.random() > 0.45; d.line([(x, y), (x + math.cos(w) * n * .5 + g.uniform(-4, 4), y + math.sin(w) * n * .5), (x + math.cos(w) * n, y + math.sin(w) * n)], fill=(70, 40, 16, 34) if s else (255, 246, 226, 46), width=1 + (g.random() > .7))
    if dessiner: k = Image.new('RGBA', i.size, (0, 0, 0, 0)); dessiner(ImageDraw.Draw(k), l, h); i.paste(k.convert('RGB'), (0, 0), k.getchannel('A'))
    p = TEX / f'{nom}.png'; i.save(p); return p
def matiere_image(p, rug=0.92, grain=0.35, taille=900, vernis=0.0, rep='UV'):
    m = bpy.data.materials.new('feuille'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rug; b.inputs['Specular IOR Level'].default_value = 0.25; b.inputs['Coat Weight'].default_value = vernis
    n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(p), check_existing=False); n.extension = 'EXTEND'; t.links.new(n.outputs[0], b.inputs['Base Color'])
    if grain:
        q = t.nodes.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = taille / 100; q.inputs['Detail'].default_value = 5; c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], q.inputs['Vector']); g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = grain; g.inputs['Distance'].default_value = 0.03; t.links.new(q.outputs[0], g.inputs['Height']); t.links.new(g.outputs[0], b.inputs['Normal'])
    return m
def feuille(m, z=0.0, rot=0.0, dx=0.0, dy=0.0, coin=0.16, boite_=FEUILLE, ep=0.014, onde=0.02):
    """une feuille : ses coins se soulèvent à peine, elle n'est jamais tout à fait plate"""
    x0, y0, x1, y1 = boite_; l, h = (x1 - x0) / 100, (y1 - y0) / 100; n, k = 40, 56; V, F = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            u, v = i / n, j / k; X, Y = (u - .5) * l, (.5 - v) * h; q = max(0.0, abs(u - .5) * 2 - 0.62) / 0.38 * max(0.0, abs(v - .5) * 2 - 0.72) / 0.28; r = [1, .55, .3, .8][(u > .5) + 2 * (v > .5)]; V.append((X, Y, coin * r * q ** 1.3 + onde * math.sin(u * 5 + v * 3) * abs(u - .5)))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + n + 1, a + n + 2, a + 1))
    me = bpy.data.meshes.new('feuille'); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices): uv.data[li].uv = ((vi % (n + 1)) / n, 1 - (vi // (n + 1)) / k)
    me.update(); o = bpy.data.objects.new('feuille', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = ep; q.offset = -1; c = P((x0 + x1) / 2, (y0 + y1) / 2); poser(o, c[0] + dx, c[1] + dy, z, 0, 0, rot, m=m); return o
def pile(m, n=3, ecart=1.0):
    """les feuilles d'en dessous : leurs bords dépassent"""
    for i in range(n): feuille(m, -0.03 * (i + 1), [0.55, -0.75, 1.2, -1.5][i] * ecart, [0.03, -0.05, 0.02, 0.05][i], [-0.05, 0.03, 0.06, -0.08][i], coin=0.05)


# ---------- le bureau ----------
def bureau(tex, echelle=2.4, z=-0.14, rot=0.0, teinte=None, rug=None, relief=0.6): o = plan(34, 34, 0, 0, z, 0, 0, rot, m=texture(tex, '2k', echelle * 1.7, rug, teinte, relief)); return o
def uni(c, z=-0.14, rug=0.6, **k): return plan(20, 34, 0, 0, z, m=M(c, rug, **k))


# ---------- les outils, posés à plat : (x, y) en points de l'écran, a = leur sens en degrés (0 = vers la droite) ----------
def long(ob, x, y, z, a, d, m): X, Y = P(x, y); return poser(ob, X + math.cos(R(a)) * d, Y + math.sin(R(a)) * d, z, 0, 90, a, m=m)
def crayon(x, y, a, c='#f0b323', L=5.4, r=0.17, mine='#2a2a30', gomme=True, z=0.0):
    z += r; long(cylindre(r, L, 0.012, 6), x, y, z, a, 0, M(c, 0.28, 0.6)); long(cylindre(r * 0.98, 0.52, 0, 48, r * 0.30), x, y, z, a, L / 2 + 0.26, M('#e6c18c', 0.7)); long(cylindre(r * 0.31, 0.19, 0, 32, 0.012), x, y, z, a, L / 2 + 0.61, M(mine, 0.45, 0.2))
    if gomme:
        long(cylindre(r * 1.04, 0.40, 0.02, 48), x, y, z, a, -L / 2 - 0.20, M('#c9ccd2', 0.28, metal=0.9)); long(cylindre(r * 0.95, 0.34, 0.06, 48), x, y, z, a, -L / 2 - 0.56, M('#ef8f93', 0.8))
        for k in (-0.3, -0.1): q = tore(r * 1.05, 0.018); long(q, x, y, z, a, -L / 2 + k, M('#9aa0a8', 0.3, metal=0.9))
    else: long(cylindre(r * 0.99, 0.05, 0.02, 48), x, y, z, a, -L / 2 - 0.02, M('#2b2b30', 0.4))
def feutre(x, y, a, c='#e63946', corps='#f4f2ee', L=4.4, r=0.27, z=0.0, ouvert=False):
    z += r; mc = M(c, 0.3, 0.6); long(cylindre(r, L * 0.62, 0.05, 64), x, y, z, a, -L * 0.16, M(corps, 0.35, 0.5)); long(cylindre(r * 1.02, 0.30, 0.03, 64), x, y, z, a, -L / 2 + 0.05, mc); long(cylindre(r * 1.01, 0.16, 0.02, 64), x, y, z, a, L * 0.09, mc)
    if ouvert: long(cylindre(r * 0.86, 0.5, 0.03, 48, r * 0.55), x, y, z, a, L * 0.15 + 0.32, M(corps, 0.4, 0.3)); long(cylindre(r * 0.40, 0.42, 0.05, 32), x, y, z, a, L * 0.15 + 0.72, mc)
    else: long(cylindre(r * 1.13, L * 0.34, 0.07, 64), x, y, z, a, L * 0.33, mc); X, Y = P(x, y); q = boite(L * 0.26, 0.13, 0.06, 0.02, 3); poser(q, X + math.cos(R(a)) * L * 0.34, Y + math.sin(R(a)) * L * 0.34, z + r * 1.17, 0, 0, a, m=mc)
def stylo(x, y, a, c='#2456b8', L=5.0, r=0.19):
    z = r; long(cylindre(r, L * 0.7, 0.03, 6), x, y, z, a, -0.2, M('#e8eef8', 0.12, 0.6, transmission=0.55)); long(cylindre(r * 0.42, L * 0.7, 0, 24), x, y, z, a, -0.2, M(c, 0.4)); long(cylindre(r * 0.95, 0.5, 0.02, 48, r * 0.4), x, y, z, a, L * 0.35 + 0.05, M(c, 0.35, 0.4)); long(cylindre(r * 0.3, 0.16, 0, 24, 0.03), x, y, z, a, L * 0.35 + 0.38, M('#d7dade', 0.2, metal=1.0)); long(cylindre(r * 0.98, 0.26, 0.05, 48), x, y, z, a, -L * 0.35 - 0.3, M(c, 0.35, 0.4))
def gomme(x, y, a, l=1.75, p=0.95, h=0.44, c='#3f73c4'):
    X, Y = P(x, y); b = boite(l, p, h, 0.12, 6); poser(b, X, Y, h / 2, 0, 0, a, m=M('#f7f4ee', 0.85, bosse=(9, 0.25))); q = boite(l * 0.56, p * 1.025, h * 1.05, 0.05, 4); d = -l * 0.23; poser(q, X + math.cos(R(a)) * d, Y + math.sin(R(a)) * d, h / 2, 0, 0, a, m=M(c, 0.7)); q = boite(l * 0.1, p * 1.03, h * 1.055, 0.05, 4); d = l * 0.02; poser(q, X + math.cos(R(a)) * d, Y + math.sin(R(a)) * d, h / 2, 0, 0, a, m=M('#fbfaf6', 0.7))
def craie(x, y, a, c='#fbf8f0', L=1.9, r=0.2): long(cylindre(r, L, 0.05, 48, r * 0.9), x, y, r, a, 0, M(c, 0.95, bosse=(14, 0.5)))
def fil_de_fer(pts, r=0.035, m=None, ferme=False, z=0.05):
    cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5; cu.resolution_u = 14; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3; sp.use_cyclic_u = ferme
    for p, v in zip(sp.points, pts): p.co = (v[0], v[1], v[2] if len(v) > 2 else z, 1)
    o = bpy.data.objects.new('fil', cu); bpy.context.scene.collection.objects.link(o)
    if m: cu.materials.append(m)
    return o
def trombone(x, y, a, c='#c9ccd2', e=1.0):
    q = [(-.62, .2), (.42, .2), (.62, .2), (.62, 0), (.62, -.2), (.42, -.2), (-.5, -.2), (-.68, -.2), (-.68, -.03), (-.68, .12), (-.5, .12), (.3, .12), (.46, .12), (.46, 0), (.46, -.11), (.3, -.11), (-.36, -.11)]; o = fil_de_fer(q, 0.034, M(c, 0.25, metal=0.9)); X, Y = P(x, y); poser(o, X, Y, 0, 0, 0, a, e); return o
def punaise(x, y, c='#e63946', z=0.0): X, Y = P(x, y); poser(tourner([(0, 0), (0.24, 0), (0.26, 0.05), (0.15, 0.10), (0.11, 0.22), (0.12, 0.34), (0.21, 0.42), (0.22, 0.47), (0, 0.50)], 48), X, Y, z, 8, 6, 0, m=M(c, 0.25, 0.7))
def rouleau(x, y, c, r=0.95, trou=0.62, h=0.52, motif=None, z=0.0):
    """un rouleau de ruban adhésif décoré, posé à plat"""
    X, Y = P(x, y); poser(tourner([(trou, 0), (r, 0), (r, h), (trou, h), (trou, 0)], 96), X, Y, z, m=M(c, 0.45, 0.25)); poser(tourner([(trou - 0.05, -0.01), (trou + 0.015, -0.01), (trou + 0.015, h + 0.02), (trou - 0.05, h + 0.02), (trou - 0.05, -0.01)], 96), X, Y, z, m=M('#d9b98a', 0.8))
    for k in range(5): q = tore(trou + (r - trou) * (k + .7) / 5.6, 0.006); poser(q, X, Y, z + h, m=M(motif or '#ffffff', 0.5))
def scotch(x, y, a, c='#eadfae', l=1.9, p=0.66, z=0.03, alpha=0.82):
    X, Y = P(x, y); n = 26; V = []
    for i in range(n + 1): u = i / n; d = 0.03 * ((i * 7) % 3 - 1) if i in (0, n) else 0; V += [((u - .5) * l, -p / 2, 0), ((u - .5) * l, p / 2, 0)]
    dents = [(sg * l / 2 + (0.05 if k % 2 else 0) * sg, -p / 2 + p * k / 14, 0) for sg in (-1, 1) for k in range(15)]; g, d = dents[:15], dents[15:]; me = bpy.data.meshes.new('scotch'); me.from_pydata(g + d[::-1], [], [tuple(range(30))]); me.update(); o = bpy.data.objects.new('scotch', me); bpy.context.scene.collection.objects.link(o)
    m = M(c, 0.55, 0.1, bosse=(3, 0.15)); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alpha; q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = 0.012; poser(o, X, Y, z, 0, 0, a, m=m)
def regle(x, y, a, c='#e3c188', L=9.0, p=1.02, metal=False):
    l, h = int(L * 200), int(p * 200); i = Image.new('RGB', (l, h), hexa(c)); d = ImageDraw.Draw(i)
    if not metal:
        for k in range(70): yy = random.random() * h; d.line([(0, yy), (l, yy + random.uniform(-5, 5))], fill=tuple(int(v * random.uniform(.93, 1.03)) for v in hexa(c)), width=random.choice((1, 1, 2, 4)))
    f = ImageFont.truetype(str(pathlib.Path(__file__).resolve().parents[1] / 'kit/moteur/public/polices/Instrument-700.ttf'), 40); e = '#3a2a1c' if not metal else '#2f343b'; mm = 9.0
    for k in range(int((l - 60) / mm) + 1): xx = 30 + k * mm; n = 62 if k % 10 == 0 else 44 if k % 5 == 0 else 28; d.line([(xx, 0), (xx, n)], fill=e, width=3 if k % 10 == 0 else 2); (k % 10 == 0) and d.text((xx, 86), str(k // 10), font=f, fill=e, anchor='mm')
    pth = TEX / f'regle-{"m" if metal else "b"}.png'; i.save(pth); m = matiere_image(pth, 0.32 if metal else 0.5, 0.08, 700, 0.3); X, Y = P(x, y); b = plan(L, p, X, Y, 0.09, 0, 0, a, m=m)
    if metal: m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.75
    q = boite(L, p, 0.085, 0.02, 3); poser(q, X, Y, 0.042, 0, 0, a, m=M(c, 0.4, 0.2)); return b
def tasse(x, y, c='#f4efe6', cafe='#3a2115', anse=-40, r=1.22, z=0.0):
    X, Y = P(x, y); poser(tourner([(0, 0.0), (r * 0.72, 0.0), (r * 0.80, 0.08), (r * 0.97, 1.4), (r, 2.0), (r * 0.96, 2.06), (r * 0.92, 2.0), (r * 0.89, 1.4), (0, 1.4)], 96), X, Y, z, m=M(c, 0.18, 0.8)); poser(cylindre(r * 0.915, 0.02, 0, 96), X, Y, z + 1.62, m=M(cafe, 0.12, 0.6)); q = tore(r * 0.885, 0.035); poser(q, X, Y, z + 1.63, m=M('#a87544', 0.3, 0.3))
    q = tore(0.62, 0.15); poser(q, X + math.cos(R(anse)) * (r + 0.34), Y + math.sin(R(anse)) * (r + 0.34), z + 1.05, 90, 0, anse, m=M(c, 0.18, 0.8)); poser(tourner([(0, 0), (r * 1.55, 0.02), (r * 1.72, 0.2), (r * 1.66, 0.22), (r * 1.3, 0.1), (0, 0.08)], 96), X, Y, z - 0.1, m=M(c, 0.18, 0.8))
def ciseaux(x, y, a, c='#d9483b'):
    X, Y = P(x, y); ac = M('#cfd3d9', 0.22, metal=0.95); ca, sa = math.cos(R(a)), math.sin(R(a)); at = lambda u, v: (X + u * ca - v * sa, Y + u * sa + v * ca)
    for sg in (-1, 1):
        cu = bpy.data.curves.new('lame', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.028; cu.bevel_depth = 0.02; sp = cu.splines.new('POLY'); q = [(-0.5, -0.16 * sg), (0.0, -0.24 * sg), (3.3, -0.02 * sg), (3.34, 0.04 * sg), (0.2, 0.20 * sg), (-0.5, 0.16 * sg)]; sp.points.add(len(q) - 1); sp.use_cyclic_u = True
        for p, v in zip(sp.points, q): p.co = (*v, 0, 1)
        o = bpy.data.objects.new('lame', cu); bpy.context.scene.collection.objects.link(o); poser(o, X, Y, 0.10 + 0.06 * (sg > 0), 0, 0, a + 9 * sg, m=ac)
        b = R(a + 9 * sg + 180); bx, by = X + math.cos(b) * 1.5 + math.cos(b + 1.57) * 0.16 * sg, Y + math.sin(b) * 1.5 + math.sin(b + 1.57) * 0.16 * sg; t = tore(0.62, 0.15); poser(t, bx + math.cos(b) * .5, by + math.sin(b) * .5, 0.17, 0, 0, a + 9 * sg, (1.38, 0.86, 1), m=M(c, 0.32, 0.5)); t = boite(1.0, 0.30, 0.24, 0.1, 4); poser(t, X + math.cos(b) * 0.75, Y + math.sin(b) * 0.75, 0.15, 0, 0, a + 9 * sg, m=M(c, 0.32, 0.5))
    poser(cylindre(0.13, 0.08, 0.02, 48), X, Y, 0.25, m=M('#8f959d', 0.25, metal=1.0))
def pelote(x, y, r=1.0, c='#c9a26a', n=54):
    X, Y = P(x, y); poser(boule(r * 0.95, 48), X, Y, r, m=M(c, 0.95)); m = M(c, 0.9, bosse=(30, 0.9)); m2 = M('#b58c54', 0.9, bosse=(30, 0.9))
    for i in range(n): q = tore(r * random.uniform(0.965, 1.0), 0.042); poser(q, X, Y, r, random.uniform(-34, 34) + (90 if i % 3 == 0 else 0), random.uniform(-50, 50), random.uniform(0, 180), m=m if i % 4 else m2)
    fil_de_fer([(X + r * .6, Y - r * .5, .2), (X + r * 1.3, Y - r * .9, .05), (X + r * 2.0, Y - r * .5, .05), (X + r * 2.7, Y - r * 1.0, .05), (X + r * 3.3, Y - r * .7, .05)], 0.042, m)
def pince(x, y, a, c='#dcb47c'):
    X, Y = P(x, y); ca, sa = math.cos(R(a)), math.sin(R(a))
    for sg in (-1, 1): b = boite(2.5, 0.2, 0.3, 0.05, 3); poser(b, X - sa * 0.13 * sg, Y + ca * 0.13 * sg, 0.15, 0, 0, a + 2.2 * sg, m=M(c, 0.7, bosse=(6, 0.3)))
    for k in (-.1, 0, .1): q = tore(0.17, 0.028); poser(q, X + ca * (0.25 + k * .5), Y + sa * (0.25 + k * .5), 0.17, 0, 90, a, m=M('#aeb4bd', 0.25, metal=0.95))
def etoile(x, y, r=0.55, a=0, c='#e9b83a', ep=0.07, z=0.0, metal=0.75):
    cu = bpy.data.curves.new('e', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep; cu.bevel_depth = 0.035; cu.bevel_resolution = 4; sp = cu.splines.new('POLY'); sp.points.add(9); sp.use_cyclic_u = True
    for i, p in enumerate(sp.points): q = r if i % 2 == 0 else r * 0.46; p.co = (q * math.sin(i * math.pi / 5), q * math.cos(i * math.pi / 5), 0, 1)
    o = bpy.data.objects.new('e', cu); bpy.context.scene.collection.objects.link(o); X, Y = P(x, y); return poser(o, X, Y, z + ep + 0.04, 0, 0, a, m=M(c, 0.28, 0.3, metal=metal))
def eponge(x, y, a, c='#f0c24a', l=2.6, p=1.7, h=0.8):
    X, Y = P(x, y); b = boite(l, p, h, 0.14, 5); q = b.modifiers.new('s', 'SUBSURF'); q.subdivision_type = 'SIMPLE'; q.levels = q.render_levels = 5; t = bpy.data.textures.new('v', 'VORONOI'); t.noise_scale = 0.17; d = b.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.09; d.mid_level = 0.9; poser(b, X, Y, h / 2, 0, 0, a, m=M(c, 0.95, bosse=(9, 0.8)))
def coeur(x, y, r=0.3, a=0, c='#e8447a', z=0.0):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.03; cu.bevel_depth = 0.02; sp = cu.splines.new('POLY'); n = 40; sp.points.add(n - 1); sp.use_cyclic_u = True
    for i, p in enumerate(sp.points): u = i / n * 2 * math.pi; p.co = (r * math.sin(u) ** 3, r * (13 * math.cos(u) - 5 * math.cos(2 * u) - 2 * math.cos(3 * u) - math.cos(4 * u)) / 16, 0, 1)
    o = bpy.data.objects.new('c', cu); bpy.context.scene.collection.objects.link(o); X, Y = P(x, y); return poser(o, X, Y, z + 0.05, 0, 0, a, m=M(c, 0.6))


# ---------- les sept feuilles : theme(seule) pose la feuille du dessus, et le reste si elle n'est pas seule ----------
def th_papier(seule):
    en_place(clair=('pierre', '#a8bdb4', '#6f8b81', 0.5, 0.2), fonce=('pierre', '#a8bdb4', '#6f8b81', 0.5, 0.2))
    def pts(d, l, h):
        for y in range(96, h - 60, 80):
            for x in range(68, l - 40, 80): d.ellipse((x - 3.4, y - 3.4, x + 3.4, y + 3.4), fill=(176, 160, 128, 150))
    m = matiere_image(papier('papier', '#fbf6ea', pts, 0.25), 0.95, 0.5, 700); feuille(m)
    if seule: return
    bureau('oak_veneer_01', 2.6, rot=90); pile(m); tasse(1094, -30, '#2f7f86', z=0.12); crayon(330, 1690, 7); gomme(800, 1672, -16); feutre(300, 1850, -5, '#e63946'); feutre(760, 1856, 176, '#2b2d42'); trombone(985, 1790, 62); trombone(1030, 1690, 20, '#d9583b')
def th_cahier(seule):
    def car(d, l, h):
        for x in range(56, l, 108): d.line([(x, 0), (x, h)], fill=(120, 160, 210, 120), width=3)
        for y in range(110, h, 108): d.line([(0, y), (l, y)], fill=(120, 160, 210, 120), width=3)
    trou = lambda d, l, h: (car(d, l, h), [d.rounded_rectangle((x - 13, 40, x + 13, 76), 12, fill=(70, 84, 110, 235)) for x in range(68, l - 30, 80)])
    m = matiere_image(papier('cahier', '#fdfdf6', trou, 0.12), 0.9, 0.3, 700); feuille(m, coin=0.12)
    for x in range(26 + 34, 1054, 40):   # la spirale : un anneau par trou
        X, Y = P(x, 104 + 29); r = 0.36; fil_de_fer([(X, Y + r * math.cos(u) + 0.30, 0.02 + r * 0.62 * math.sin(u)) for u in [k * math.pi / 9 for k in range(-1, 11)]] , 0.05, M('#3a4252', 0.25, metal=0.9))
    if seule: return
    bureau('white_oak_veneer' if False else 'denim_fabric_04', 3.0, rot=0); X, Y = P(540, 838); poser(boite(10.5, 14.8, 0.12, 0.05), X, Y, -0.09, m=M('#e4572e', 0.55, 0.2))
    for i in range(4): feuille(m, -0.02 - 0.012 * i, 0, 0.02 * i, -0.025 * i, coin=0.02)
    regle(470, 1706, 3.0); stylo(360, 1840, -7); stylo(800, 1850, 171, '#d8402f'); gomme(985, 1700, 24, c='#2a9d8f')
def th_ardoise(seule):
    en_place(clair=('laiton',), planche=('pierre', '#55656c', '#a9bcc0', 0.5, 0.2), wood_table_worn=('pierre', '#55656c', '#a9bcc0', 0.5, 0.2))
    def traces(d, l, h): pass
    p = papier('ardoise', '#263c33', traces, 0.0, 0.05); i = Image.open(p); l, h = i.size; k = Image.new('L', i.size, 0); d = ImageDraw.Draw(k); g = random.Random(4)   # les traces d'une ardoise effacée : de larges coups d'éponge, à peine visibles
    for _ in range(30): x, y = g.random() * l, g.random() * h; w = g.uniform(-.35, .35); n = g.uniform(400, 1100); [d.line([(x + math.cos(w) * n * .5 * 0 - n / 2, y + q), (x + n / 2, y + math.sin(w) * n + q)], fill=g.randint(5, 17), width=g.randint(2, 9)) for q in range(-70, 70, 9)]
    i = Image.composite(Image.new('RGB', i.size, (226, 232, 222)), i, k.filter(ImageFilter.GaussianBlur(11))); i.save(p); m = matiere_image(p, 0.8, 0.35, 420); x0, y0, x1, y1 = FEUILLE; X, Y = P(540, (y0 + y1) / 2); feuille(m, 0.0, coin=0, onde=0, ep=0.05)
    bo = texture('oak_veneer_03', '2k', 1.0, None, '#e9c08a', 0.6); e = 0.50; l, h = (x1 - x0) / 100, (y1 - y0) / 100
    for a, b, L, H in ((0, h / 2 - e / 2 + 0.30, l + 0.32, e), (0, -h / 2 + e / 2 - 0.30, l + 0.32, e), (-l / 2 + e / 2 - 0.16, 0, e, h + 0.6 - 2 * e), (l / 2 - e / 2 + 0.16, 0, e, h + 0.6 - 2 * e)):
        q = boite(L, H, 0.34, 0.10, 5); q.data.uv_layers.new() if not q.data.uv_layers else None; poser(q, X + a, Y + b, 0.12, m=M('#c3ccd6', 0.30, metal=0.9))
    for a in (-1, 1):
        for b in (-1, 1): poser(cylindre(0.09, 0.05, 0.02, 32), X + a * (l / 2 - 0.09), Y + b * (h / 2 + 0.05), 0.30, m=M('#b9a06a', 0.3, metal=0.9))
    if seule: return
    bureau('wood_table_worn', 2.2, z=-0.2, rot=0); eponge(860, 1745, -12); craie(300, 1700, 12); craie(430, 1770, -24, '#f7a8b4'); craie(250, 1840, 35, '#f3d66a'); craie(520, 1880, 4, '#9fcdea'); craie(640, 1690, 70)
def th_kraft(seule):
    en_place(clair=('pierre', '#5c7480', '#a9c0c8', 0.5, 0.2), fonce=('pierre', '#5c7480', '#a9c0c8', 0.5, 0.2))
    m = matiere_image(papier('kraft', '#e8d1aa', None, 1.0, 0.03), 0.9, 0.5, 520); feuille(m, coin=0.08)
    for x, y, a in ((70, 128, 42), (1010, 128, -42), (70, 1536, -42), (1010, 1536, 42)): scotch(x, y, a, '#d9583b' if False else '#f1e6bd', 1.7, 0.6, 0.07, 0.9)
    if seule: return
    bureau('plywood', 2.2, rot=90, teinte='#d9c0a0'); pile(m, 2, 0.8); ciseaux(430, 1755, 14); trombone(850, 1752, 24, e=1.25); trombone(945, 1790, -34, '#e2a33a', 1.25); trombone(905, 1690, 78, '#d9583b', 1.25); pince(300, 1900, -8, '#2f9c95'); crayon(760, 1905, 4, '#2f6d4f', 4.2)
def th_nuit(seule):
    en_place(clair=('pierre', '#2f3340', '#b99b62', 0.45, 0.2), fonce=('pierre', '#2f3340', '#b99b62', 0.45, 0.2))
    def pts(d, l, h):
        for y in range(96, h - 60, 80):
            for x in range(68, l - 40, 80): d.ellipse((x - 3.2, y - 3.2, x + 3.2, y + 3.2), fill=(140, 156, 210, 120))
    m = matiere_image(papier('nuit', '#1b2342', pts, 0.0, 0.03), 0.9, 0.5, 560); feuille(m)
    if seule: return
    bureau('black_walnut_veneer_01', 2.4, rot=90, teinte='#6b5650'); pile(m); crayon(350, 1690, 6, '#f2f2ee', 5.4, mine='#f7f5ee', gomme=False); crayon(420, 1800, -4, '#d8a63a', 5.0, mine='#e9bc4a', gomme=False)
    for x, y, r, a in ((820, 1690, .62, 12), (935, 1800, .42, 40), (1020, 1700, .34, -8), (740, 1870, .36, 20), (90, 40, .55, -14), (215, 88, .28, 30)): etoile(x, y, r, a)
def th_rose(seule):
    def lig(d, l, h):
        for y in range(300, h - 40, 124): d.line([(0, y), (l, y)], fill=(214, 140, 160, 130), width=3)
        d.line([(188, 0), (188, h)], fill=(240, 110, 140, 150), width=4)
    m = matiere_image(papier('rose', '#ffeef1', lig, 0.2), 0.92, 0.35, 640); feuille(m)
    if seule: return
    bureau('rough_linen', 3.4, teinte='#f3c3cf'); pile(m); rouleau(790, 1745, '#7b2cbf'); rouleau(965, 1700, '#f6b73c', 0.85, 0.56); feutre(330, 1690, 6, '#ff5d8f'); feutre(360, 1830, -7, '#7b2cbf')
    for x, y, r, a, c in ((620, 1850, .36, 14, '#e8447a'), (700, 1915, .24, -20, '#ff9db8'), (110, 46, .42, -12, '#e8447a'), (990, 66, .3, 18, '#7b2cbf')): coeur(x, y, r, a, c, -0.13)
def th_plan(seule):
    def gr(d, l, h):
        for i, x in enumerate(range(28, l, 54)): d.line([(x, 0), (x, h)], fill=(150, 192, 240, 105 if i % 4 == 0 else 44), width=3 if i % 4 == 0 else 2)
        for i, y in enumerate(range(28, h, 54)): d.line([(0, y), (l, y)], fill=(150, 192, 240, 105 if i % 4 == 0 else 44), width=3 if i % 4 == 0 else 2)
    m = matiere_image(papier('plan', '#1d4b86', gr, 0.0, 0.03), 0.85, 0.3, 600); feuille(m, coin=0.0); dos = M('#c6d6ea', 0.8)
    for y in (96, 1572): X, Y = P(540, y); q = cylindre(0.34, 10.28, 0.01, 96); poser(q, X, Y, 0.30, 0, 90, 0, m=dos); q = fil_de_fer([(X + 5.15, Y + 0.05 * k * math.cos(k * 1.1) * .9, 0.30 + 0.05 * k * math.sin(k * 1.1) * .9) for k in range(6)], 0.01, M('#1d4b86', 0.6))
    if seule: return
    def tapis(d, l, h):
        for i, x in enumerate(range(0, l, 100)): d.line([(x, 0), (x, h)], fill=(190, 226, 205, 90 if i % 5 == 0 else 34), width=3 if i % 5 == 0 else 2)
        for i, y in enumerate(range(0, h, 100)): d.line([(0, y), (l, y)], fill=(190, 226, 205, 90 if i % 5 == 0 else 34), width=3 if i % 5 == 0 else 2)
    t = matiere_image(papier('tapis', '#1f6a57', tapis, 0.0, 0.02, 2320, 4124), 0.75, 0.25, 900); plan(11.6, 20.62, 0, 0, -0.14, m=t); regle(480, 1712, -2.5, '#cfd3d9', 9.6, 0.95, True); crayon(340, 1850, 5, '#25282e', 5.2); X, Y = P(870, 1840)
    cu = bpy.data.curves.new('eq', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = 0.04; cu.bevel_depth = 0.02
    for k in (1.0, 0.46):
        sp = cu.splines.new('POLY'); sp.points.add(2); sp.use_cyclic_u = True; g = (0.72, 0.52)
        for p, v in zip(sp.points, ((0, 0), (2.9, 0), (0, 2.2))): p.co = (g[0] + (v[0] - g[0]) * k, g[1] + (v[1] - g[1]) * k, 0, 1)
    o = bpy.data.objects.new('eq', cu); bpy.context.scene.collection.objects.link(o); poser(o, X, Y, 0.06, 0, 0, 24, m=M('#ffb347', 0.15, 0.5, transmission=0.45))


THEMES = {k[3:]: v for k, v in list(globals().items()) if k.startswith('th_')}
if __name__ == '__main__':
    for a in sys.argv[1:]:
        nom, _, quoi = a.partition(':'); s = prise(int(float(os.environ.get('QUALITE', '1')) * 72))
        if quoi: s.render.film_transparent = True
        THEMES[nom](bool(quoi))
        if quoi: attrape_ombre(plan(20, 34, 0, 0, -0.03))
        rendre(O / f'{"feuille" if quoi else "bureau"}-{nom}.png')
