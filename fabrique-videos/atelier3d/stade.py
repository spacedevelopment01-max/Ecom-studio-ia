"""le petit stade en marbre du style « course », vu d'en haut : la caméra est juste au-dessus du centre de la piste, les gradins montent donc vers elle.
python stade.py <gradins | piste | sol:<sable|feutre|terre|herbe|velours> | pions | plot | tableau | banderole | laurier> …  →  sorties/decor-stade_<nom>.png
Repère : 1 unité = 100 points de l'écran au niveau du sol (z = 0) ; (0, 0) = le milieu de la piste (664, 890 à l'écran). La lumière vient d'en haut à gauche, comme partout.
Les mêmes nombres (rangs, hauteurs, allées) sont dans moteur/src/formats/course.tsx, qui assoit les supporters."""
from feuilles import *
import bmesh
from mathutils import Matrix
H = 16.0; DEUXPI = 2 * math.pi
R0, PAS, Z0, MONTE, RANGS, ALLEES = 5.05, 0.62, 0.30, 0.26, 10, 14


def oeil(l, h, cx, cy, large, ech=72, transparent=False, ciel_=0.42, soleil=3.0, angle=7):
    s = neuf(l, h, ech, transparent=transparent, rendu='Standard'); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; ciel('#ffffff', ciel_); random.seed(7)
    camera(0, 0, H, (0, 0, 0), focale=36 * H / large, dx=cx / large, dy=cy / large); lampe(soleil, angle); return s
def lampe(force=3.0, angle=7):
    q = bpy.data.lights.new('s', 'SUN'); q.energy = force; q.angle = R(angle); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((0.42, -0.54, -0.73)).to_track_quat('-Z', 'Y').to_euler()
def face_(l, h, large, ech=72, soleil=3.0, ciel_=0.42):   # vue bien droite, sans perspective, sur fond transparent
    s = neuf(l, h, ech, transparent=True, rendu='Standard'); s.cycles.max_bounces = 6; ciel('#ffffff', ciel_); random.seed(7); camera(0, 0, 20, (0, 0, 0), ortho=large); lampe(soleil); return s


def arc(r0, r1, z0, z1, a0, a1, m, bis=0.012, fil=1.0):
    """une planche courbe : son fil suit la courbe"""
    n = max(2, math.ceil((a1 - a0) / 0.035)); V, F, UV = [], [], []; du, dv = random.random() * 9, random.random() * 9; rm = (r0 + r1) / 2; prof = [(r0, z0), (r1, z0), (r1, z1), (r0, z1)]; c = [0, r1 - r0, r1 - r0 + z1 - z0, 2 * (r1 - r0) + z1 - z0, 2 * (r1 - r0 + z1 - z0)]
    for i in range(n + 1): a = a0 + (a1 - a0) * i / n; V += [(r * math.cos(a), r * math.sin(a), z) for r, z in prof]
    for i in range(n):
        u0, u1 = [(a0 + (a1 - a0) * k / n) * rm * fil + du for k in (i, i + 1)]
        for j in range(4): a, b = i * 4 + j, i * 4 + (j + 1) % 4; F.append((a, b, b + 4, a + 4)); UV.append([(c[j] + dv, u0), (c[j + 1] + dv, u0), (c[j + 1] + dv, u1), (c[j] + dv, u1)])
    F += [(3, 2, 1, 0), (n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 3)]; UV += [[(dv, du), (dv + r1 - r0, du), (dv + r1 - r0, du + .1), (dv, du + .1)]] * 2
    me = bpy.data.meshes.new('arc'); me.from_pydata(V, [], F); u = me.uv_layers.new()
    for f, q in zip(me.polygons, UV):
        for k, li in enumerate(f.loop_indices): u.data[li].uv = q[k]
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); o = bpy.data.objects.new('arc', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    if bis: biseauter(o, bis, 2)
    return o
def bois(nom, teinte, echelle=0.42, rug=0.5, rot=0): return texture(nom, '1k', echelle=echelle, rug=rug, teinte=teinte, relief=0.5, rot=rot)
def regler(m, sat=1.0, val=1.0):
    """la couleur d'une texture, plus ou moins vive, plus ou moins claire"""
    t = m.node_tree; i = next((n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color'), None)
    if i is None: return m   # une pierre, une laque : sa couleur est déjà la bonne
    q = t.nodes.new('ShaderNodeHueSaturation'); q.inputs['Saturation'].default_value = sat; q.inputs['Value'].default_value = val; vers = [l.to_socket for l in i.outputs[0].links]
    for v in vers: t.links.new(q.outputs[0], v)
    t.links.new(i.outputs[0], q.inputs['Color']); return m
PEINT = '#b4b4b4'   # la partie qui prendra la couleur du stade


def rigole():
    """le cercle où tient le mur, la rigole où tombent les billes éliminées, et son rebord"""
    en_place(fonce=('pierre', '#2a2f36', '#b99b62', 0.45, 0.5))
    noyer = [bois('american_walnut_veneer', t, 0.5, 0.42) for t in ('#c9a98c', '#b7967a', '#d4b598')]
    for i in range(20): a = DEUXPI * i / 20; arc(3.20, 3.87, -0.30, 0.0, a + 0.004, a + DEUXPI / 20 - 0.004, noyer[i % 3], 0.02)
    prof = [(3.86, -0.02), (3.885, -0.07), (3.95, -0.19), (4.06, -0.28), (4.25, -0.32), (4.44, -0.28), (4.55, -0.19), (4.615, -0.05), (4.64, 0.05), (4.665, 0.075), (4.70, 0.085), (4.84, 0.085), (4.86, 0.06)]
    o = tourner(prof, 256); u = o.data.uv_layers.new(); L = o.data.loops; V = o.data.vertices
    for p in o.data.polygons:
        A = [math.atan2(V[L[i].vertex_index].co.y, V[L[i].vertex_index].co.x) for i in p.loop_indices]; k = max(A) - min(A) > 3
        for i, a in zip(p.loop_indices, A): v = V[L[i].vertex_index].co; u.data[i].uv = (math.hypot(v.x, v.y) + v.z, (a + (DEUXPI if k and a < 0 else 0)) * 4.2)
    o.data.materials.append(bois('american_walnut_veneer', '#a98768', 0.5, 0.34))
def palissade():
    """la barrière : des panneaux peints, un sur quatre à la couleur du stade… et une lisse en laiton"""
    en_place(clair=('laiton',), fonce=('laiton',))
    A, creme = M(PEINT, 0.42, 0.25), M('#efe6d2', 0.45, 0.2); G = []; n = 56
    for i in range(n):
        a = DEUXPI * i / n; o = arc(4.90, 4.97, 0.0, 0.40, a + 0.003, a + DEUXPI / n - 0.003, A if i % 4 != 3 else creme, 0.008)
        if i % 4 != 3: G.append(o)
    lisse_ = bois('oak_veneer_01', '#ffffff', 0.5, 0.4)
    for i in range(14): a = DEUXPI * i / 14; arc(4.87, 5.01, 0.40, 0.455, a + 0.002, a + DEUXPI / 14 - 0.002, lisse_, 0.016)
    return G
def gradins_():
    """dix rangs de bancs en chêne, leurs contremarches peintes, quatorze allées"""
    en_place(clair=('pierre', '#ece7de', '#b9ad98', 0.5, 0.35), fonce=('laiton',))
    chene = [bois('oak_veneer_01', t, 0.42, 0.5) for t in ('#ffffff', '#f3e6d6', '#fff4e2', '#e9d8c2')]; noyer = bois('american_walnut_veneer', '#d8bda2', 0.5, 0.45); A, creme = M(PEINT, 0.5, 0.1), M('#efe6d2', 0.5, 0.1); G = []
    for i in range(RANGS):
        r, z, zb = R0 + PAS * i, Z0 + MONTE * i, Z0 + MONTE * (i - 1) if i else 0.0
        for k in range(ALLEES):
            c = DEUXPI * k / ALLEES; d = (DEUXPI / ALLEES) / 2 - 0.25 / (r + 0.3); a0, a1 = c - d, c + d
            G.append(arc(r - 0.03, r + 0.01, zb, z - 0.035, a0 + 0.004, a1 - 0.004, A, 0))
            arc(r - 0.035, r + 0.285, z - 0.05, z, a0, a1, chene[random.randrange(4)]); arc(r + 0.30, r + PAS - 0.035, z - 0.05, z, a0, a1, chene[random.randrange(4)])
            b0, b1 = c + d + 0.03 / r, c + DEUXPI / ALLEES - d - 0.03 / r
            arc(r, r + PAS / 2, zb - 0.1, z - MONTE / 2, b0, b1, noyer); arc(r + PAS / 2, r + PAS, zb - 0.1, z, b0, b1, noyer)
            for q, h in ((r, z - MONTE / 2), (r + PAS / 2, z)): arc(q - 0.004, q + 0.035, h - 0.05, h + 0.004, b0 + 0.002, b1 - 0.002, creme, 0)
    return G


def ranger_(nom, groupes): deux(O / f'decor-stade_{nom}', groupes, {})
def gradins():
    s = oeil(L0, H0, -1.24, -0.70, L0 / 100); rigole(); G = palissade() + gradins_(); poser(plan(9, 9, 0, 0, -0.33), m=M('#7d858c', 0.8)); ranger_('gradins', [[], G])
def piste():
    """le milieu, en plus fin (la caméra s'en approche) : le même dessin, effacé vers son bord"""
    n = 1440; c = 4.80; oeil(n, n, 0, 0, 2 * c, 72, transparent=True); rigole(); palissade(); f = O / 'decor-stade_piste'; deux(f, [[]], {}); im = Image.open(f'{f}.png').convert('RGBA'); a = np.asarray(im).copy(); y, x = np.mgrid[0:n, 0:n]; d = np.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / n * 2 * c
    v = np.clip((4.74 - d) / 0.10, 0, 1); a[..., 3] = (a[..., 3] * v * v * (3 - 2 * v)).astype('u1'); Image.fromarray(a).save(f'{f}.png')


# ---------- les cinq sols ----------
def disque(m, r=3.34, n=420, haut=None):
    """un sol rond, en grille fine quand il a du relief"""
    if haut is None: o = cylindre(r, 0.02, 0, 200); o.location.z = -0.01; o.data.materials.append(m); return o
    V, F, UV, I = [], [], [], {}; p = 2 * r / n
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = -r + i * p, -r + j * p
            if math.hypot(x, y) <= r + p: I[i, j] = len(V); V.append((x, y, haut(x, y)))
    for j in range(n):
        for i in range(n):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in I for k in q): F.append([I[k] for k in q])
    me = bpy.data.meshes.new('sol'); me.from_pydata(V, [], F); u = me.uv_layers.new()
    for f in me.polygons:
        for li in f.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; u.data[li].uv = (v.x, v.y)
    o = bpy.data.objects.new('sol', me); bpy.context.scene.collection.objects.link(o); lisse(o, 60); me.materials.append(m); return o
def anneau(r, l, m, z=0.004):
    prof = [(r - l / 2, 0.0), (r - l / 2 + 0.004, z), (r + l / 2 - 0.004, z), (r + l / 2, 0.0)]; o = tourner(prof, 256); o.data.materials.append(m); return o
def lignes(m, l=0.045, z=0.004):
    anneau(1.12, l, m, z); anneau(2.64, l, m, z)
    for s in (-1, 1): poser(boite(2.16, l, z * 0.8, 0, 1), s * (1.12 + 1.08), 0, z * 0.4, m=m)   # un peu plus bas que les cercles : deux faces à la même hauteur feraient une encoche noire
def sol(nom):
    n = 1000; oeil(n, n, 0, 0, 6.68, 90, transparent=True); g = np.random.default_rng(3); T = g.random((64, 64))
    def bruit(x, y, p):
        u, v = x / p + 31, y / p + 31; i, j = int(math.floor(u)), int(math.floor(v)); u -= i; v -= j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); t = lambda a, b: T[a % 64, b % 64]
        return (t(i, j) * (1 - u) + t(i + 1, j) * u) * (1 - v) + (t(i, j + 1) * (1 - u) + t(i + 1, j + 1) * u) * v - 0.5
    if nom == 'sable':   # du sable fin, ratissé en cercles
        def h(x, y): d = math.hypot(x, y); return 0.017 * math.cos(DEUXPI * (d + 0.03 * bruit(x, y, 0.9)) / 0.165) * min(1, max(0, (d - 0.15) / 0.2)) + 0.02 * bruit(x, y, 0.35) + 0.012 * bruit(x, y, 0.08)
        disque(regler(texture('coast_sand_01', '2k', echelle=0.42, rug=0.95, teinte='#fff0d8', relief=0.7), 0.85, 2.5), haut=h, n=520)
    elif nom == 'terre':   # de la terre battue, ses lignes blanches
        disque(regler(texture('clay_plaster', '2k', echelle=0.30, rug=0.95, teinte='#f09a68', relief=0.8), 1.0, 1.75), haut=lambda x, y: 0.014 * bruit(x, y, 0.5) + 0.006 * bruit(x, y, 0.09), n=300); lignes(M('#fbf6ec', 0.8), 0.055, 0.018)
    elif nom == 'herbe':   # une pelouse rase, tondue en cercles
        a, b = [texture('grass_ground', '2k', echelle=0.34, rug=0.9, teinte=t, relief=1.0) for t in ('#c4f09a', '#93cf73')]
        for i in range(8): o = tourner([(0.42 * i, 0.0), (min(3.34, 0.42 * (i + 1)), 0.0)], 200); u = o.data.uv_layers.new(); [setattr(u.data[li], 'uv', o.data.vertices[o.data.loops[li].vertex_index].co.xy) for f in o.data.polygons for li in f.loop_indices]; o.data.materials.append((a, b)[i % 2])
        lignes(M('#ffffff', 0.8), 0.06, 0.012)
    elif nom == 'feutre':   # un sol de salle de sport en résine bleue, ses lignes blanches (le nom reste : d'anciennes vidéos l'appellent)
        disque(matiere('resine', '#2f74c0', 0.34, 0.35, bosse=(26, 0.04))); lignes(M('#e9f1fb', 0.8), 0.035, 0.010)
    else:   # du marbre violet, des lignes de laiton
        disque(pierre('#5b3a9c', '#c9b2ee', 0.4, 0.3, 0.24, 0.3)); lignes(M('#e2b04a', 0.35, 0.2, metal=0.6), 0.035, 0.016)
    ranger_(f'sol_{nom}', [[]])
def tissu(c, grain, force):
    m = M(c, 0.95); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; b.inputs['Specular IOR Level'].default_value = 0.15; b.inputs['Sheen Weight'].default_value = 0.4
    co = N('ShaderNodeTexCoord'); q = N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = grain / 4; q.inputs['Detail'].default_value = 8; L(co.outputs['Object'], q.inputs['Vector']); g = N('ShaderNodeBump'); g.inputs['Strength'].default_value = force; g.inputs['Distance'].default_value = 0.02; L(q.outputs[0], g.inputs['Height']); L(g.outputs[0], b.inputs['Normal'])
    r = N('ShaderNodeValToRGB'); k = lin(c); r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.7; r.color_ramp.elements[0].color = (*[v * 0.8 for v in k], 1); r.color_ramp.elements[1].color = (*[min(1, v * 1.2) for v in k], 1); L(q.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); return m


# ---------- les supporters : 24 directions, debout puis tombés ----------
def pions():
    """12 × 4 cases d'une unité : debout (0° à 345°), puis couchés ; penchés vers l'extérieur, comme on les voit d'en haut"""
    face_(1560, 520, 12, 96); bois_, yeux = M('#f1eadf', 0.42, 0.35), M('#2a1a12', 0.3); P0 = M(PEINT, 0.34, 0.5); G = []
    for k in range(48):
        a, tombe = DEUXPI * (k % 24) / 24, k >= 24; x, y = -5.5 + k % 12, 1.5 - k // 12
        corps = tourner([(0.0, 0.0), (0.155, 0.0), (0.172, 0.02), (0.170, 0.10), (0.150, 0.24), (0.105, 0.36), (0.075, 0.40), (0.0, 0.42)], 48); tete = boule(0.135, 40); tete.location = (0, 0, 0.50); corps.data.materials.append(P0); tete.data.materials.append(bois_); L = [corps, tete]
        for s in (-1, 1): e = boule(0.017, 16); e.location = (-0.122, s * 0.047, 0.525); e.data.materials.append(yeux); L.append(e)
        v = bpy.data.objects.new('pion', None); bpy.context.scene.collection.objects.link(v)
        for o in L: o.parent = v
        t = 82 if tombe else 27; q = Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(R(t), 4, 'Y'); v.matrix_world = Matrix.Translation((x - math.cos(a) * 0.12 * (2 if tombe else 1), y - math.sin(a) * 0.12 * (2 if tombe else 1), 0)) @ q; G.append(corps)
    ranger_('pions', [[], G])


def plot():
    """le plot du milieu : un champignon de bois tourné, sa calotte peinte, son cercle de laiton"""
    en_place(clair=('laiton',), fonce=('laiton',))
    face_(384, 384, 1.92, 120); poser(tourner([(0.0, 0.0), (0.62, 0.0), (0.64, 0.03), (0.60, 0.10), (0.0, 0.10)], 160), m=bois('oak_veneer_01', '#f0dcc2', 0.6))
    poser(tourner([(0.60, 0.05), (0.645, 0.09), (0.64, 0.15), (0.585, 0.17), (0.56, 0.12)], 160), m=M('#d8a545', 0.24, 0.3, metal=1.0)); c = tourner([(0.575, 0.10), (0.57, 0.19), (0.52, 0.27), (0.40, 0.35), (0.22, 0.395), (0.0, 0.41)], 160); poser(c, m=M(PEINT, 0.22, 0.9))
    poser(tourner([(0.27, 0.36), (0.275, 0.392), (0.24, 0.398), (0.235, 0.37)], 120), m=M('#f4ecd8', 0.35, 0.5)); aire(-3, 3.4, 5, 130, 1.6, vers=(0, 0, 0.2), taille_y=1.0); ranger_('plot', [[], [c]])
def tableau():
    """une ardoise d'école, son cadre de chêne et ses quatre équerres de laiton (on l'étire : les coins restent)"""
    en_place(clair=('laiton',), fonce=('laiton',))
    l, h = 2.90, 9.60; face_(377, 1248, 2.90, 96); ch = [bois('oak_veneer_01', t, 0.5, 0.45) for t in ('#e8cfae', '#dcc09a')]; e = 0.17; m = 0.05; L, Hh = l - 2 * m, h - 2 * m
    ard = texture('slate_floor_02', '2k', echelle=0.35, rug=0.8, teinte='#5b6a66', relief=0.12); poser(plan(L - e, Hh - e, 0, 0, 0.0), m=tissu('#2c3a38', 60, 0.05))
    for s in (-1, 1): poser(boite(e, Hh, 0.16, 0.03, 3), s * (L - e) / 2, 0, 0.06, m=ch[0]); poser(boite(L - 2 * e, e, 0.15, 0.03, 3), 0, s * (Hh - e) / 2, 0.055, m=ch[1])
    for sx in (-1, 1):
        for sy in (-1, 1): poser(cylindre(0.035, 0.03, 0.01, 32), sx * (L - e) / 2, sy * (Hh - e) / 2, 0.15, m=M('#d8a545', 0.3, 0.2, metal=1.0))
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and not o.data.uv_layers: pass
    ranger_('tableau', [[]])
def banderole():
    """une toile écrue tendue par quatre cordes : elle plisse un peu, son ourlet est piqué"""
    l, h = 9.7, 2.25; face_(1404, 429, 10.8, 96, soleil=2.6, ciel_=0.5); V, F, UV = [], [], []; nx, ny = 240, 60; g = random.Random(4); plis = [(g.uniform(-1, 1), g.uniform(-0.5, 0.5), g.uniform(0.5, 1)) for _ in range(9)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx * 2 - 1, j / ny * 2 - 1; x, y = u * l / 2, v * h / 2; z = 0.05 * math.sin(x * 1.3 + 0.6) * (0.4 + 0.6 * abs(v)) + 0.035 * math.sin(x * 3.1 + y * 0.9) * (1 - abs(u)) + 0.02 * math.sin(x * 0.7 - y * 3.3)
            for s in (-1, 1): d = math.hypot((x - s * l / 2) / 1.6, (abs(y) - h / 2) / 0.8); z += 0.07 * math.exp(-d * d * 2) * math.sin(9 * math.atan2(h / 2 - abs(y) + 0.02, abs(x - s * l / 2) + 0.02))
            V.append((x, y * (1 - 0.035 * (1 - u * u)) - 0.05 * (1 - u * u), z + 0.25))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('toile'); me.from_pydata(V, [], F); w = me.uv_layers.new()
    for f in me.polygons:
        for li in f.loop_indices: k = me.vertices[me.loops[li].vertex_index].co; w.data[li].uv = (k.x, k.y)
    o = bpy.data.objects.new('toile', me); bpy.context.scene.collection.objects.link(o); lisse(o, 60); me.materials.append(regler(texture('rough_linen', '2k', echelle=0.6, rug=0.95, teinte='#fff0d6', relief=0.5), 0.0, 1.45))
    fil, laiton, corde = M('#b98d56', 0.8), M('#d8a545', 0.25, 0.2, metal=1.0), M('#c9a871', 0.9)
    for s in (-1, 1):   # la couture de l'ourlet, point par point
        for i in range(118): x = -l / 2 + 0.22 + i * (l - 0.44) / 117; u = x / (l / 2); poser(boite(0.05, 0.014, 0.012, 0.004, 1), x, s * (h / 2 - 0.115) * (1 - 0.035 * (1 - u * u)) - 0.05 * (1 - u * u), 0.34, m=fil)
        for t in (-1, 1):
            ox, oy = s * (l / 2 - 0.17), t * (h / 2 - 0.17); poser(tore(0.075, 0.024), ox, oy, 0.36, m=laiton); a = math.atan2(t * 0.75, s); n = 26
            for k in range(n): poser(tore(0.034, 0.020), ox + math.cos(a) * (0.03 + k * 0.05), oy + math.sin(a) * (0.03 + k * 0.05), 0.38, 62, 0, math.degrees(a) + 90, m=corde)
    attrape_ombre(plan(14, 8, 0, 0, -0.10)); ranger_('banderole', [[]])
def laurier():
    """la couronne du vainqueur, posée à plat : des feuilles de laurier dorées, des baies, un ruban rouge"""
    face_(720, 720, 5.4, 110, soleil=2.2, ciel_=0.25); ambiance('brown_photostudio_02', 0.9, 40); g = random.Random(2); or_ = [matiere('or', c, r, 0.2, metal=1.0) for c, r in (('#e2ac3c', 0.26), ('#d39a2c', 0.32), ('#f0c35a', 0.22))]; ruban = M('#c22a34', 0.45, 0.2)
    def feuille_(L, W):
        n, k = 14, 6; V, F = [], []
        for i in range(n + 1):
            u = i / n; w = W * math.sin(math.pi * min(1, u ** 0.82)) ** 0.8 * (1 - 0.15 * u)
            for j in range(-k, k + 1): q = j / k; V.append((u * L, q * w, 0.10 * L * math.sin(u * 2.4) + 0.12 * w * abs(q) ** 1.5 - (0.03 * w if j == 0 else 0)))
        for i in range(n):
            for j in range(2 * k): a = i * (2 * k + 1) + j; F.append((a, a + 1, a + 2 * k + 2, a + 2 * k + 1))
        me = bpy.data.meshes.new('f'); me.from_pydata(V, [], F); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); lisse(o, 70); return o
    poser(tore(1.92, 0.05), 0, 0, 0.1, m=or_[1])
    for c in (-1, 1):   # deux branches qui montent du bas vers le haut
        for i in range(30):
            a = -math.pi / 2 + c * (0.16 + 2.72 * i / 29); p = (1.92 * math.cos(a), 1.92 * math.sin(a)); T_ = math.degrees(a) + c * 90
            for s, z in ((-1, 0.14), (1, 0.18), (0, 0.26)): poser(feuille_(0.62 - 0.12 * i / 29 + g.uniform(-.04, .04), 0.125), p[0], p[1], z, g.uniform(-14, 14), g.uniform(-10, 2), T_ + s * c * 34 + g.uniform(-6, 6), m=or_[g.randrange(3)])
            if i % 4 == 2: poser(boule(0.062, 24), 1.80 * math.cos(a + 0.05), 1.80 * math.sin(a + 0.05), 0.32, m=or_[2])
    for s in (-1, 1): o = poser(boite(0.62, 0.30, 0.10, 0.09, 4), s * 0.34, -1.96, 0.36, 0, s * 12, s * 14, m=ruban); o = poser(boite(0.24, 0.62, 0.05, 0.02, 2), s * 0.20, -2.30, 0.22, 0, 0, s * 16, m=ruban)
    poser(boite(0.24, 0.26, 0.20, 0.07, 4), 0, -1.95, 0.46, m=M('#9f1f2a', 0.45, 0.2)); attrape_ombre(plan(9, 9, 0, 0, 0.0)); ranger_('laurier', [[]])


if __name__ == '__main__':
    for q in sys.argv[1:]:
        n, _, k = q.partition(':'); {'gradins': gradins, 'piste': piste, 'pions': pions, 'plot': plot, 'tableau': tableau, 'banderole': banderole, 'laurier': laurier}[n]() if not k else sol(k)
