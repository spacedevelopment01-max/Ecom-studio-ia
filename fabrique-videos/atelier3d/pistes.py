"""les huit parcours du style « descente » : on regarde d'en haut un vrai plateau de jeu, avec ses obstacles en vraie matière.
python pistes.py <monde>[:objets|:murs|:piste|:dehors] …   (cahier | neon | glace | lave | jungle | bonbon | espace | chantier)
→ sorties/decor-piste_<monde>.png       les objets du parcours (880 × 560 points, à 1,5) : le plancher qui casse, le sol, les deux pointes, la plaque, la boule à pointes (12 positions), le rebond, le plot, le moyeu, la lampe
  sorties/decor-piste_<monde>_murs.png  les deux bords du couloir (160 × 1440, à 1,25), qui se répètent
  sorties/bureau-piste_<monde>.png      le couloir (860 × 1440, à 1,25), qui se répète ; sorties/bureau-piste_<monde>_dehors.png  ce qu'il y a autour (1400 × 1440)
Les places sont les mêmes dans moteur/src/formats/descente-monde.ts (PLACES). La lumière vient d'en haut à gauche, comme partout. Jamais de lueur."""
import feuilles, os
from atelier import _json, _prendre
from feuilles import *
from archives import cuir
from stade import regler
F = {'l': 880, 'h': 560}
def p(x, y): return ((x - F['l'] / 2) / 100, (F['h'] / 2 - y) / 100)
feuilles.P = p; POL = lambda n, t: ImageFont.truetype(str(POLICES / n), t)
def reflets(nom='brown_photostudio_02', force=1.15, rot=140):
    """la lumière reste un soleil et un ciel uni ; seuls les métaux et les vernis voient un vrai studio autour d'eux"""
    t = bpy.context.scene.world.node_tree; N = t.nodes.new; L = t.links.new; uni_ = next(n for n in t.nodes if n.type == 'BACKGROUND'); sortie = next(n for n in t.nodes if n.type == 'OUTPUT_WORLD')
    u = _json(f'https://api.polyhaven.com/files/{nom}')['hdri']['1k']['hdr']['url']; i = N('ShaderNodeTexEnvironment'); i.image = bpy.data.images.load(str(_prendre(u, RESERVE / 'ambiances' / u.rsplit('/', 1)[1])))
    c = N('ShaderNodeTexCoord'); m = N('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, R(rot)); L(c.outputs['Generated'], m.inputs[0]); L(m.outputs[0], i.inputs[0]); b = N('ShaderNodeBackground'); L(i.outputs[0], b.inputs[0]); z = N('ShaderNodeSeparateXYZ'); L(c.outputs['Generated'], z.inputs[0]); k = N('ShaderNodeMapRange'); k.interpolation_type = 'SMOOTHSTEP'; [setattr(k.inputs[j], 'default_value', v) for j, v in ((1, 0.88), (2, 0.985), (3, force), (4, force * 0.16))]; L(z.outputs[2], k.inputs[0]); L(k.outputs[0], b.inputs[1])   # une face à plat garde sa vraie couleur
    p_ = N('ShaderNodeLightPath'); x = N('ShaderNodeMixShader'); L(p_.outputs['Is Glossy Ray'], x.inputs[0]); L(uni_.outputs[0], x.inputs[1]); L(b.outputs[0], x.inputs[2]); L(x.outputs[0], sortie.inputs[0])
def scene(l, h, res, ech=60, transparent=True, soleil=3.2, jour=0.34):
    F.update(l=l, h=h); s = neuf(round(l * res), round(h * res), ech, transparent=transparent, rendu='Standard'); s.cycles.max_bounces = 7; s.cycles.diffuse_bounces = 3; s.cycles.transparent_max_bounces = 10; ciel('#ffffff', jour); reflets(); camera(0, 0, 60, (0, 0, 0), ortho=l / 100); random.seed(7)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = soleil; q.angle = R(7); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = Vector((0.42, -0.54, -0.73)).to_track_quat('-Z', 'Y').to_euler(); return s


# ---------- les outils ----------
def en(ob, x, y, z=0, rx=0, ry=0, rz=0, m=None, e=None): X, Y = p(x, y); return poser(ob, X, Y, z, rx, ry, rz, e, m)
def axe(profil, x, y, s, m, z=0.0, cotes=96, e=None): return en(tourner(profil, cotes), x, y, z, 0, 90 * s, 0, m, e)   # un objet tourné, couché, qui part de (x, y) vers la droite (s = 1) ou la gauche (s = -1)
def forme(C, ep, m, x=0, y=0, z=0, rz=0, bis=0.02, miroir=1):
    """une plaque découpée : ses contours (le premier dehors, les autres sont des trous), son épaisseur, son biseau"""
    c = bpy.data.curves.new('f', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(0.0, ep / 2 - bis); c.bevel_depth = bis; c.bevel_resolution = 3; c.offset = -bis
    for K in C:
        s = c.splines.new('POLY'); s.points.add(len(K) - 1); s.use_cyclic_u = True
        for q, (u, v) in zip(s.points, K): q.co = (u * miroir, v, 0, 1)
    o = bpy.data.objects.new('f', c); bpy.context.scene.collection.objects.link(o); return en(o, x, y, z + ep / 2, 0, 0, rz, m)
def corne(pts, rayons, m):
    """une corne : un chemin, et son épaisseur à chaque point"""
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1.0; c.bevel_resolution = 12; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = 4; s.use_endpoint_u = True; s.resolution_u = 8
    for q, P_, r in zip(s.points, pts, rayons): q.co = (*P_, 1); q.radius = r
    o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); return o
def rond_(l, h, r, n=10): return [(x0 + r * math.cos(a0 + math.pi / 2 * i / n), y0 + r * math.sin(a0 + math.pi / 2 * i / n)) for x0, y0, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, math.pi / 2), (-l / 2 + r, -h / 2 + r, math.pi), (l / 2 - r, -h / 2 + r, 1.5 * math.pi)) for i in range(n + 1)]
def cercle(r, n=64, x=0, y=0): return [(x + r * math.cos(6.28318 * i / n), y + r * math.sin(6.28318 * i / n)) for i in range(n)]
def astre(n, r, c, a=math.pi / 2, x=0, y=0): return [(x + (c if i % 2 else r) * math.cos(a + math.pi * i / n), y + (c if i % 2 else r) * math.sin(a + math.pi * i / n)) for i in range(2 * n)]
def image(nom, l, h, peindre, fond='#ffffff'): i = Image.new('RGB', (l, h), fond); peindre(ImageDraw.Draw(i, 'RGBA'), i); f = TEX / f'piste_{nom}.png'; i.save(f); return f
SANS_BOIS_IM = {'ash_veneer': None, 'weathered_planks': 'concrete_wall_006', 'oak_veneer_01': 'concrete_wall_008', 'wood_planks_dirt': 'metal_plate'}   # plus de bois : de l'aluminium brossé (None), de la pierre, de la tôle
def bois_im(nom, l, h, ech=1.0, tour=False, clair=1.0, sat=1.0):
    """un morceau d'une vraie matière (sa photo), à la taille voulue : on peut y imprimer des traits"""
    nom = SANS_BOIS_IM[nom]
    if nom is None:
        g = np.random.default_rng(9).normal(0, 1, (h, max(2, l // 60)) if l > h else (max(2, h // 60), l)).astype('f4'); g = np.asarray(Image.fromarray(g, 'F').resize((l, h), Image.BICUBIC)); return Image.fromarray(np.clip(np.array([214, 220, 227], 'f4')[None, None] * (1 + g * .028)[..., None], 0, 255).astype('u1'))
    texture(nom, '2k'); f = next(q for q in sorted((RESERVE / 'matieres' / nom).iterdir()) if 'diff' in q.name or 'col' in q.name.lower()); i = Image.open(f).convert('RGB'); i = i.rotate(90, expand=True) if tour else i; i = i.resize((round(i.width * ech), round(i.height * ech)), Image.LANCZOS); o = Image.new('RGB', (l, h))
    for y in range(0, h, i.height):
        for x in range(0, l, i.width): o.paste(i, (x, y))
    a = np.asarray(o, 'f4'); return Image.fromarray(np.clip(a * 168 / a.mean(), 0, 255).astype('u1'))   # toutes aussi claires
def par_image(i, nom): f = TEX / f'piste_{nom}.png'; i.save(f); return f
def pointes(x, y, k, n, coeur, pointe, r=0.265, R1=0.50, base=0.085, bout=0.010, cotes=24, haut=(38, 68), tete=None):
    """une boule hérissée : une couronne de pointes couchées, une autre qui monte, une dernière en l'air. Elle a n fois la même face : douze positions suffisent pour un tour"""
    a0 = 2 * math.pi / n * k; X, Y = p(x, y); poser(boule(r, 64), X, Y, 0, m=coeur)
    for j, (el, m) in enumerate(((0, n), (haut[0], n), (haut[1], max(3, n // 3) if n % 3 == 0 else n // 2))):
        for i in range(m):
            a = a0 + 2 * math.pi * (i + (0.5 if j == 1 else 0)) / m; d = Vector((math.cos(a) * math.cos(R(el)), math.sin(a) * math.cos(R(el)), math.sin(R(el)))); L = R1 - r * 0.86; q = cylindre(base, L, 0, cotes, bout); q.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); q.location = Vector((X, Y, 0)) + d * (r * 0.86 + L / 2); q.data.materials.append(pointe)
            if tete: t = boule(tete[0], 24); t.location = Vector((X, Y, 0)) + d * R1; t.data.materials.append(tete[1])
def lampe(x, y, c='#f4f1ea', bord='#c9ccd2'): en(cylindre(0.29, 0.30, 0.05, 96), x, y, 0.15, m=M(bord, 0.24, metal=1.0)); en(boule(0.215, 64), x, y, 0.28, m=M(c, 0.10, 1.0), e=(1, 1, 0.62))
CHROME = lambda c='#d9dde3', r=0.16: M(c, r, metal=1.0)
def vis_(x, y, z, r=0.07, m=None): en(cylindre(r, 0.05, 0.018, 48), x, y, z, m=m or CHROME()); en(boite(r * 1.5, r * 0.26, 0.012, 0), x, y, z + 0.026, 0, 0, 34, m=M('#4a4d55', 0.5))


# ---------- un cahier ouvert sur un bureau d'écolier ----------
def gradue(l, h, pas, nom, vertical=False, res=2, ec='#3b2a18'):
    """une règle en bois : ses millimètres, ses chiffres"""
    i = bois_im('ash_veneer', l * res, h * res, 0.5, not vertical, 1.16, 1.9); d = ImageDraw.Draw(i, 'RGBA'); L = h if vertical else l; H = l if vertical else h; t = POL('Oswald-variable.ttf', round(H * res * 0.36)); n = 0
    for k in range(0, L + 1, pas):
        q = (k // pas) % 10; lg = H * (0.40 if q == 0 else 0.30 if q == 5 else 0.18) * res; e = 3 if q % 5 == 0 else 2; a = k * res; c = (*hexa(ec), 235)
        if vertical: d.line([(0, a), (lg, a)], fill=c, width=e)
        else: d.line([(a, 0), (a, lg)], fill=c, width=e)
        if q == 0 and 0 < k < L:
            s = str(k // pas // 10); w = Image.new('L', (80, 80), 0); ImageDraw.Draw(w).text((40, 40), s, 255, font=t, anchor='mm'); w = w.rotate(90) if vertical else w; m = (round(lg + H * res * 0.26), a) if vertical else (a, round(lg + H * res * 0.26)); i.paste(Image.new('RGB', (80, 80), ec), (m[0] - 40, m[1] - 40), w)
    return par_image(i, nom)
class cahier:
    def plancher(x, y): en(boite(8.3, 0.52, 0.16, 0.03), x, y, 0.08, m=M('#f0b93a', 0.4, 0.4)); en(plan(8.26, 0.48, 0, 0, 0), x, y, 0.1615, m=matiere_image(gradue(826, 48, 12, 'cahier_regle'), 0.34, 0.10, 300, 0.5))
    def socle(x, y):
        for s, l, c in ((-1, 5.0, '#f0929b'), (1, 3.7, '#6f86b8')): b = boite(l, 0.72, 0.5, 0.10, 6); en(b, x + s * (430 - l * 50), y, 0.25, m=M(c, 0.92, bosse=(16, 0.35)))
        en(boite(0.5, 0.735, 0.515, 0.08, 5), x + 72, y, 0.25, m=M('#f7f3ea', 0.8, bosse=(16, 0.25)))
    def pic(x, y, s):   # une équerre rouge, sa pointe vers le couloir
        m = M('#e0342f', 0.14, 1.0, sousp=0.15); b = M('#fff6ef', 0.4); K = [(-0.3, 0.70), (0.05, 0.70), (2.38, 0.03), (2.38, -0.03), (0.05, -0.70), (-0.3, -0.70)]; forme([K, [(0.16, 0.40), (0.16, -0.40), (1.40, -0.02), (1.40, 0.02)]], 0.12, m, x, y, 0, 0, 0.03, s)
        for i in range(1, 22):
            for v in (1, -1): u = i / 23; X, Y = 0.05 + 2.33 * u, (0.70 - 0.67 * u) * v; L = 0.15 if i % 5 == 0 else 0.09; a = math.atan2(-0.67 * v, 2.33); en(plan(0.016, L * (1 - u * 0.35), 0, 0, 0), x + s * 100 * (X - math.sin(a) * L * -0.62 * v), y - 100 * (Y - math.cos(a) * L * 0.62 * v), 0.122, 0, 0, math.degrees(a) * s, m=b)
    def mine(x, y, k): pointes(x, y, k, 8, M('#d8343b', 0.85), M('#e8413f', 0.85, bosse=(30, 0.12)), 0.22, 0.51, 0.150, 0.004, 4)   # une étoile en papier plié
    def champignon(x, y):   # une boule d'élastiques
        X, Y = p(x, y); g = random.Random(3); poser(boule(0.40, 64), X, Y, 0, m=M('#d8433b', 0.7))
        for i in range(54): q = tore(0.415 + g.random() * 0.03, 0.026 + g.random() * 0.018); poser(q, X, Y, 0, g.uniform(0, 180), g.uniform(0, 180), g.uniform(0, 180), m=M(g.choice(['#e23c3c', '#2f6fd6', '#35a35c', '#f2b632', '#f4efe4', '#ee7f33', '#e76aa0']), 0.55, 0.15))
    def plot(x, y): punaise(x, y, '#2563c9'); en(tourner([(0, 0.50), (0.215, 0.475), (0.225, 0.42)], 48), x, y, 0.001, m=M('#2563c9', 0.16, 1.0))
    def moyeu(x, y): en(boule(0.27, 64), x, y, 0, m=CHROME('#e0b352', 0.2), e=(1, 1, 0.42)); en(tore(0.265, 0.022), x, y, 0.01, m=CHROME('#c08f35', 0.25))
    def plaque(x, y):   # une étiquette d'écolier
        forme([rond_(2.9, 1.5, 0.16)], 0.05, M('#fffdf6', 0.8), x, y, 0, 0, 0.012)
        for e, w, c in ((0.09, 0.045, '#d8343b'), (0.17, 0.018, '#2c56b8')): forme([rond_(2.9 - 2 * e, 1.5 - 2 * e, 0.12), rond_(2.9 - 2 * e - 2 * w, 1.5 - 2 * e - 2 * w, 0.09)[::-1]], 0.004, M(c, 0.7), x, y, 0.0505, 0, 0.0005)
    def murs(x, s): f = gradue(36, 1440, 12, 'cahier_mur', True); en(boite(0.38, 16, 0.42, 0.03), x, 720, 0.21, m=M('#f0b93a', 0.4, 0.4)); en(plan(0.345, 14.4, 0, 0, 0), x, 720, 0.4215, 0, 0, 0 if s > 0 else 180, m=matiere_image(f, 0.34, 0.10, 300, 0.5))


# ---------- un flipper ----------
class neon:
    def plancher(x, y):
        en(boite(8.3, 0.50, 0.20, 0.05), x, y, 0.10, m=CHROME('#c9ced8', 0.22))
        for i in range(9): X = x - 372 + i * 93; c = ['#ffc21f', '#ff4f8f', '#25b8c9'][i % 3]; en(boite(0.80, 0.36, 0.24, 0.05), X, y, 0.13, m=M(c, 0.12, 1.0)); forme([astre(5, 0.135, 0.058)], 0.012, M('#ffffff', 0.4), X, y, 0.25, 0, 0.003)
    def socle(x, y):
        en(boite(8.7, 0.74, 0.5, 0.10), x, y, 0.25, m=CHROME('#c4c9d4', 0.24)); en(boite(8.5, 0.50, 0.03, 0.01), x, y, 0.505, m=M('#17131f', 0.2, 0.8))
        for i in range(34):
            for j in (0, 1): (i + j) % 2 or en(plan(0.25, 0.25, 0, 0, 0), x - 412.5 + i * 25, y - 12.5 + j * 25, 0.5215, m=M('#fbf8f2', 0.3, 0.6))
    def pic(x, y, s):   # un triangle en plastique sur ses plots, son élastique autour
        K = [(-0.3, 0.60), (0.02, 0.60), (2.24, 0.05), (2.24, -0.05), (0.02, -0.60), (-0.3, -0.60)]; forme([K], 0.16, M('#ff3f86', 0.10, 1.0, sousp=0.2), x, y, 0.06, 0, 0.04, s); forme([[(u * 0.80 + 0.12, v * 0.72) for u, v in K[1:5]], [(u * 0.74 + 0.16, v * 0.60) for u, v in K[1:5]][::-1]], 0.006, M('#ffe9f2', 0.4), x, y, 0.2205, 0, 0.001, s)
        fil_de_fer([(p(x, y)[0] + s * u, p(x, y)[1] + v, 0.10) for u, v in [(-0.3, 0.66), (0.03, 0.66), (2.28, 0.075), (2.33, 0), (2.28, -0.075), (0.03, -0.66), (-0.3, -0.66)]], 0.055, M('#f7f4ec', 0.65), False); forme([astre(5, 0.21, 0.09)], 0.02, M('#ffd23f', 0.2, 0.8), x + s * 52, y, 0.215, 0, 0.005)
        for u, v in ((1.72, 0), (0.10, 0.38), (0.10, -0.38)): X = x + s * 100 * u; en(cylindre(0.085, 0.10, 0.02, 48), X, y - 100 * v, 0.25, m=CHROME()); en(boule(0.05, 32), X, y - 100 * v, 0.30, m=CHROME(), e=(1, 1, .6))
    def mine(x, y, k): pointes(x, y, k, 9, CHROME('#cdd3de', 0.10), CHROME('#aeb6c6', 0.14), 0.28, 0.48, 0.085)
    def champignon(x, y):   # le champignon du flipper
        en(cylindre(0.46, 0.10, 0.04), x, y, 0.05, m=M('#f7f2e9', 0.25, 0.8)); en(tore(0.40, 0.045), x, y, 0.13, m=CHROME()); en(cylindre(0.345, 0.16, 0.05), x, y, 0.20, m=M('#e8283c', 0.10, 1.0)); forme([astre(10, 0.29, 0.20)], 0.012, M('#ffd23f', 0.25, 0.7), x, y, 0.28, 0, 0.003); en(cylindre(0.145, 0.03, 0.01), x, y, 0.30, m=M('#fffaf0', 0.2, 0.8)); vis_(x, y, 0.33, 0.06)
    def plot(x, y): en(tore(0.165, 0.072), x, y, 0.10, m=M('#ffc21f', 0.55, 0.25)); en(cylindre(0.12, 0.24, 0.03), x, y, 0.12, m=CHROME()); vis_(x, y, 0.25, 0.07)
    def moyeu(x, y): en(cylindre(0.285, 0.10, 0.03), x, y, 0.05, m=M('#1b1526', 0.15, 1.0)); en(cylindre(0.215, 0.14, 0.02, 6), x, y, 0.13, m=CHROME()); en(boule(0.13, 48), x, y, 0.19, m=CHROME())
    def plaque(x, y):
        forme([rond_(2.9, 1.5, 0.20)], 0.10, CHROME('#cfd4de', 0.2), x, y, 0, 0, 0.035); forme([rond_(2.72, 1.32, 0.13)], 0.05, M('#1d1440', 0.14, 1.0), x, y, 0.07, 0, 0.012)
        for u in (-1, 1):
            for v in (-1, 1): vis_(x + u * 122, y + v * 52, 0.125, 0.055)
    def murs(x, s): en(boite(0.30, 16, 0.34, 0.04), x - s * 3, 720, 0.17, m=M('#1a1430', 0.12, 1.0)); en(plan(0.035, 14.4, 0, 0, 0), x - s * 9, 720, 0.3415, m=M('#ff4f8f', 0.3, 0.6)); en(cylindre(0.085, 16, 0, 64), x + s * 10.5, 720, 0.33, 90, 0, 0, m=CHROME('#d5dae2', 0.12))


# ---------- un glacier ----------
GLACE = lambda c='#bfe4fa', r=0.10, t=0.35: M(c, r, 1.0, sousp=0.35, transmission=t, bosse=(3.0, 0.10)); NEIGE = lambda: M('#f3f9ff', 0.85, sousp=0.3, bosse=(22, 0.5))
def tas_neige(x, y, z, l, n, r, g):
    """de la neige posée en petits paquets, le long d'un bord"""
    G = random.Random(g); m = NEIGE()
    for i in range(n): q = r * G.uniform(0.6, 1.15); en(boule(q, 32), x - l / 2 + l * (i + G.uniform(0.2, 0.8)) / n, y + G.uniform(-4, 4), z, m=m, e=(G.uniform(1.1, 1.9), 1, 0.7))
class glace:
    def plancher(x, y):
        en(boite(8.3, 0.50, 0.30, 0.07, 4), x, y, 0.15, m=GLACE('#8fccf2', 0.12, 0.25)); g = random.Random(5); b = M('#eaf7ff', 0.5)
        for i in range(26): u = x - 400 + 800 * g.random(); a = g.uniform(30, 150); en(plan(g.uniform(0.14, 0.42), 0.012, 0, 0, 0), u, y + g.uniform(-12, 12), 0.3015, 0, 0, a, m=b)
        tas_neige(x, y - 21, 0.28, 830, 30, 0.095, 8)
    def socle(x, y):
        for i in range(5): en(boite(1.70, 0.70, 0.55, 0.09, 6), x - 344 + i * 172, y, 0.27, m=M(['#d5ecfb', '#c6e4f8', '#deF1fc'][i % 3], 0.45, 0.4, sousp=0.4, bosse=(5, 0.35)))
        tas_neige(x, y - 32, 0.50, 860, 26, 0.13, 3)
    def pic(x, y, s):   # une grosse stalactite
        g = random.Random(4 if s > 0 else 9); n = 40; prof = [(0.66 * (1 - i / n) ** 0.86 * (1 + 0.10 * math.sin(i * 0.9) + g.uniform(-.03, .03)) + 0.012, -0.3 + 2.68 * i / n) for i in range(n + 1)]; axe(prof, x, y, s, GLACE('#7cc4f2', 0.06, 0.30), 0, 64)
        for v, L, r in ((0.52, 1.25, 0.19), (-0.54, 1.0, 0.17)): q = [(r * (1 - i / 20) ** 0.8 * (1 + 0.12 * math.sin(i * 1.2)) + 0.008, -0.3 + (L + .3) * i / 20) for i in range(21)]; axe(q, x, y - 100 * v, s, GLACE('#a5daf8', 0.06, 0.35), 0.05, 48)
        m = NEIGE()
        for i in range(9): en(boule(g.uniform(0.13, 0.24), 32), x + s * g.uniform(-22, 16), y - 66 + 132 * i / 8, 0.42, m=m, e=(1.1, 1, 0.8))
    def mine(x, y, k): pointes(x, y, k, 8, GLACE('#4fa9e6', 0.10, 0.2), GLACE('#8fd0f7', 0.06, 0.3), 0.24, 0.50, 0.125, 0.012, 6)
    def champignon(x, y):   # une bouée
        en(tore(0.30, 0.155), x, y, 0.14, m=M('#fbf8f4', 0.30, 0.7)); X, Y = p(x, y)
        for i in range(4): a = R(45 + 90 * i); corne([(X + 0.30 * math.cos(a + d), Y + 0.30 * math.sin(a + d), 0.14) for d in [(-0.36 + 0.09 * j) for j in range(9)]], [0.161] * 9, M('#e5322d', 0.28, 0.8))
        fil_de_fer([(X + 0.47 * math.cos(t) * (1 - 0.05 * abs(math.sin(2 * t))), Y + 0.47 * math.sin(t) * (1 - 0.05 * abs(math.sin(2 * t))), 0.14) for t in [6.28318 * i / 64 for i in range(64)]], 0.018, M('#f0e4cc', 0.8), True)
    def plot(x, y): en(boule(0.235, 64), x, y, 0, m=M('#f4f9ff', 0.85, sousp=0.35, bosse=(14, 0.75)))
    def moyeu(x, y): en(cylindre(0.285, 0.12, 0.03, 6), x, y, 0.06, m=CHROME('#8fb8da', 0.2)); en(boule(0.17, 48), x, y, 0.12, m=GLACE('#5fb4ec', 0.05, 0.2))
    def plaque(x, y): forme([rond_(2.9, 1.5, 0.17)], 0.14, GLACE('#9fd4f4', 0.10, 0.15), x, y, 0, 0, 0.05); forme([rond_(2.70, 1.30, 0.12)], 0.03, M('#eef8ff', 0.55, 0.3, bosse=(6, 0.12)), x, y, 0.13, 0, 0.012)
    def murs(x, s):
        g = random.Random(6)
        for i in range(-1, 11): en(boite(0.37, 1.41, 0.50, 0.06, 5), x, 72 + 144 * i, 0.25, m=M(['#a9d8f5', '#bfe3f8', '#95cdf1'][i % 3], 0.22, 0.8, sousp=0.4, bosse=(4, 0.25)))
        m = NEIGE()
        for i in range(-2, 50): r = [.10, .13, .085, .12, .11][i % 5]; en(boule(r, 32), x - s * 12, 15 + 30 * i, 0.46, m=m, e=(0.9, 1.7, 0.7))


# ---------- l'intérieur d'un volcan ----------
PIERRE = lambda c, r=0.8, b=(7, 0.7): M(c, r, bosse=b); BRONZE = lambda c='#c98f3c', r=0.28: M(c, r, metal=1.0, bosse=(9, 0.12))
class lave:
    def plancher(x, y):
        for i in range(5): en(boite(1.63, 0.50, 0.32, 0.05, 3), x - 332 + i * 166, y, 0.16, m=PIERRE(['#cdb596', '#c2a887', '#d5bea0'][i % 3], 0.85, (6, 0.8)))
        for i in range(4): en(boite(0.13, 0.54, 0.35, 0.02), x - 249 + i * 166, y, 0.175, m=BRONZE()); [en(boule(0.035, 24), x - 249 + i * 166, y + v, 0.35, m=BRONZE('#e0ac58')) for v in (-16, 16)]
    def socle(x, y):
        for i in range(6): en(boite(1.42, 0.74, 0.55, 0.08, 4), x - 360 + i * 144, y, 0.27, m=PIERRE(['#8b7567', '#7c675a', '#978172'][i % 3], 0.85, (5, 0.8)))
        en(boite(8.7, 0.11, 0.60, 0.02), x, y, 0.29, m=BRONZE())
    def pic(x, y, s):   # un croc de dragon
        X, Y = p(x, y); n = 14; pts = [(X + s * (-0.3 + 2.66 * i / n), Y - 0.13 * math.sin(math.pi * (i / n) ** 1.3) * 1.0, 0) for i in range(n + 1)]; corne(pts, [0.60 * (1 - (i / n) ** 1.7) ** 0.75 + 0.012 for i in range(n + 1)], M('#f0e2c2', 0.30, 0.6, sousp=0.12, bosse=(3.0, 0.16)))
        for u, e, r in ((0.02, 0.075, 0.625), (0.21, 0.035, 0.615)): en(tore(r, e), x + s * 100 * u, y, 0, 0, 90, 0, m=BRONZE())
    def mine(x, y, k): pointes(x, y, k, 9, M('#4a4648', 0.42, metal=0.9, bosse=(8, 0.4)), BRONZE('#d99a3e', 0.24), 0.285, 0.49, 0.085)
    def champignon(x, y):   # un tambour
        en(cylindre(0.455, 0.30, 0.05), x, y, 0.15, m=M('#a92f22', 0.3, 0.6)); en(cylindre(0.40, 0.05, 0.02), x, y, 0.31, m=M('#f1dfbd', 0.6, 0.15, bosse=(4, 0.15))); en(tore(0.40, 0.028), x, y, 0.33, m=BRONZE()); forme([cercle(0.235), cercle(0.205)[::-1]], 0.004, M('#a92f22', 0.6), x, y, 0.3355, 0, 0.001)
        for i in range(14): a = 6.28318 * i / 14; en(boule(0.034, 24), x + 43 * math.cos(a), y + 43 * math.sin(a), 0.30, m=BRONZE('#e6b45e', 0.2))
    def plot(x, y): en(cylindre(0.235, 0.11, 0.035), x, y, 0.055, m=BRONZE('#dba14a', 0.2)); en(boule(0.185, 48), x, y, 0.09, m=M('#f4e7c8', 0.26, 0.8, sousp=0.1), e=(1, 1, .75))
    def moyeu(x, y): en(cylindre(0.285, 0.14, 0.03, 12), x, y, 0.07, m=M('#4b4547', 0.4, metal=0.9)); en(boule(0.18, 48), x, y, 0.13, m=BRONZE('#e0aa52', 0.2), e=(1, 1, .7))
    def plaque(x, y):
        forme([rond_(2.9, 1.5, 0.13)], 0.14, BRONZE('#bd8436', 0.3), x, y, 0, 0, 0.035); forme([rond_(2.68, 1.28, 0.08)], 0.05, PIERRE('#3a2c29', 0.75, (6, 0.35)), x, y, 0.11, 0, 0.012)
        for u in (-1, 1):
            for v in (-1, 1): en(boule(0.05, 24), x + u * 138.5, y + v * 68.5, 0.14, m=BRONZE('#eabf6d', 0.2))
    def murs(x, s):
        for i in range(-1, 13): en(boite(0.37, 1.17, 0.52, 0.06, 4), x, 60 + 120 * i, 0.26, m=PIERRE(['#8a7466', '#7a6558', '#96806f', '#83705f'][i % 4], 0.85, (5, 0.9)))
        for i in range(-1, 13): en(boule(0.052, 24), x, 120 * i + 120, 0.50, m=BRONZE('#e0aa52', 0.2))


# ---------- une jungle ----------
CORDE = lambda: M('#c9a468', 0.9, bosse=(28, 0.6))
def bambou(x, y, a, L, r, z, noeuds, c='#b9c04f'):
    """une canne de bambou couchée : ses nœuds, un peu plus larges"""
    X, Y = p(x, y); m = M(c, 0.32, 0.55, bosse=(2.2, 0.10)); f = M('#8d9438', 0.5); q = poser(cylindre(r, L, 0.02, 64), X, Y, z, 0, 90, a, m=m)
    for u in noeuds: d = Vector((math.cos(R(a)), math.sin(R(a)), 0)) * u; poser(tore(r * 0.985, r * 0.085), X + d.x, Y + d.y, z, 0, 90, a, m=m); d2 = d * (1 + 0.0); poser(cylindre(r * 1.006, 0.022, 0, 64), X + d2.x + math.cos(R(a)) * r * .15, Y + d2.y + math.sin(R(a)) * r * .15, z, 0, 90, a, m=f)
    return q
def ligature(x, y, r, z, n=5, a=0, pas=0.045):
    for i in range(n): d = (i - (n - 1) / 2) * pas * 100; en(tore(r, 0.026), x + d * math.cos(R(a)), y - d * math.sin(R(a)), z, 0, 90, a, m=CORDE())
class jungle:
    def plancher(x, y):
        m = matiere_image(par_image(bois_im('weathered_planks', 1660, 100, 0.55, True, 2.0, 1.5), 'jungle_planche'), 0.75, 0.3, 300); en(boite(8.3, 0.50, 0.20, 0.03, 3), x, y, 0.10, m=M('#8b948f', 0.8, bosse=(9, 0.4))); en(plan(8.26, 0.46, 0, 0, 0), x, y, 0.2015, m=m)
        for u in (-330, 0, 330):
            for i in range(5): en(boite(0.052, 0.56, 0.27, 0.024, 4), x + u + (i - 2) * 5.6, y, 0.115, m=CORDE())
    def socle(x, y):
        m = pierre('#747f78', '#aab6aa', 0.62, 0.15); q = cylindre(0.37, 8.8, 0.03, 128); en(q, x, y, 0, 0, 90, 0, m=m); g = random.Random(2)
        for i in range(120): u = x - 430 + 860 * g.random(); v = g.uniform(-30, -6) if g.random() < .8 else g.uniform(-6, 20); en(boule(g.uniform(0.03, 0.085), 16), u, y + v, math.sqrt(max(0, 0.37 ** 2 - (v / 100) ** 2)), m=M(g.choice(['#6f9a35', '#5d8a2c', '#88ad45']), 0.95), e=(1.5, 1, .6))
    def pic(x, y, s):   # trois pointes de pierre taillée, liées (3.35 : plus de pieux en bois)
        for v, L, r, z in ((0.56, 0.72, 0.13, 0), (-0.56, 0.66, 0.13, 0), (0.33, 1.46, 0.165, 0.03), (-0.33, 1.38, 0.165, 0.03), (0, 2.36, 0.215, 0.08)):
            c = 0.60 if v == 0 else 0.44 if L > 1 else 0.32; en(cylindre(r, L - c + 0.3, 0.02, 64), x + s * 50 * (L - c - 0.3), y - 100 * v, z, 0, 90, 0, m=pierre('#87918a', '#b9c3b8', 0.6, 0.15)); axe([(r * 0.99, 0), (r * 0.96, 0.02), (r * 0.52, c * 0.5), (0.012, c)], x + s * 100 * (L - c), y - 100 * v, s, M('#e9e4d6', 0.5, bosse=(5, 0.3)), z, 12)
        for i in range(5): en(boite(0.055, 1.42, 0.10, 0.03, 4), x + s * (38 + i * 5.6), y, 0.235, m=CORDE())
    def mine(x, y, k):   # un cactus en boule, sa fleur au milieu
        pointes(x, y, k, 9, M('#4f9a4a', 0.6, 0.2, bosse=(7, 0.35)), M('#fff3c4', 0.5), 0.325, 0.47, 0.030, 0.006, 12); a0 = 40 * k; X, Y = p(x, y)
        for i in range(9): a = R(a0 + 40 * i + 20); corne([(X + 0.315 * math.cos(a) * math.cos(R(e)), Y + 0.315 * math.sin(a) * math.cos(R(e)), 0.315 * math.sin(R(e))) for e in (0, 20, 40, 60, 78)], [0.045] * 5, M('#6bb35a', 0.55, 0.2))
        for i in range(6): en(boule(0.075, 24), x + 8.5 * math.cos(R(a0 + 60 * i)), y - 8.5 * math.sin(R(a0 + 60 * i)), 0.36, 0, 0, a0 + 60 * i, m=M('#f2578f', 0.45, 0.2), e=(1.35, .72, .4))
        en(boule(0.05, 24), x, y, 0.40, m=M('#ffd447', 0.6))
    def champignon(x, y):   # une vraie amanite
        en(boule(0.46, 96), x, y, 0, m=M('#d92a1f', 0.22, 0.9), e=(1, 1, 0.62)); g = random.Random(11); m = M('#fff6e6', 0.85, bosse=(18, 0.4))
        for r, n, e in ((0.0, 1, 0.075), (0.19, 6, 0.058), (0.33, 10, 0.046), (0.42, 13, 0.030)):
            for i in range(n): a = 6.28318 * (i + g.uniform(-.18, .18)) / n + r * 9; en(boule(e * g.uniform(.8, 1.2), 24), x + 100 * r * math.cos(a), y + 100 * r * math.sin(a), 0.62 * math.sqrt(max(0, 0.46 ** 2 - r * r)), m=m, e=(1.1, 1, .55))
    def plot(x, y):   # une demi-noix de coco, sa chair blanche en haut
        en(tourner([(0, 0.06), (0.10, 0.075), (0.15, 0.125), (0.178, 0.205), (0.188, 0.218), (0.208, 0.222), (0.213, 0.21)], 64), x, y, 0, m=M('#fffaf0', 0.42, 0.35, sousp=0.15)); en(tourner([(0.206, 0.205), (0.214, 0.226), (0.229, 0.224), (0.238, 0.20), (0.236, 0.10), (0.20, 0.0)], 64), x, y, 0, m=M('#7a4a26', 0.9, bosse=(24, 0.9)))
    def moyeu(x, y):   # un médaillon de jade, cerclé d'or (3.35 : plus de rondelle de bois)
        en(cylindre(0.285, 0.20, 0.03), x, y, 0.10, m=M('#d8a03c', 0.28, metal=0.95)); en(cylindre(0.245, 0.22, 0.01), x, y, 0.105, m=M('#3f9a74', 0.3, 0.5))
        for r in (0.20, 0.15, 0.10, 0.05): forme([cercle(r), cercle(r - 0.014)[::-1]], 0.003, M('#d8a03c', 0.3, metal=0.9), x, y, 0.2155, 0, 0.0005)
    def plaque(x, y):   # une pancarte de pierre, encordée
        m = matiere_image(par_image(bois_im('oak_veneer_01', 580, 300, 0.42, True, 1.10, 1.1), 'jungle_plaque'), 0.6, 0.25, 300); forme([rond_(2.9, 1.5, 0.10)], 0.14, M('#6f7d78', 0.7, bosse=(8, 0.4)), x, y, 0, 0, 0.03); en(plan(2.80, 1.40, 0, 0, 0), x, y, 0.1415, m=m)
        for u in (-1, 1): [en(boite(0.05, 1.56, 0.20, 0.022, 4), x + u * (126 + i * 5.2), y, 0.07, m=CORDE()) for i in range(3)]
    def murs(x, s):
        X, Y = p(x, 720); m = M('#a9b545', 0.32, 0.55, bosse=(2.2, 0.10)); poser(cylindre(0.175, 16, 0, 96), X, Y, 0.20, 90, 0, 0, m=m); f = M('#7f8a30', 0.5)
        for i in range(-1, 13): v = 60 + 120 * i; en(tore(0.172, 0.017), x, v, 0.20, 90, 0, 0, m=m); en(cylindre(0.177, 0.03, 0, 96), x, v + 3, 0.20, 90, 0, 0, m=f)
        for i in range(0, 6): v = 118 + 240 * i; [en(tore(0.182, 0.022), x, v + j * 4.2, 0.20, 90, 0, 0, m=CORDE()) for j in range(4)]


# ---------- une confiserie ----------
SUCRE = lambda c, r=0.16: M(c, r, 1.0, sousp=0.12)
class bonbon:
    def plancher(x, y):   # une tablette de chocolat
        m = M('#74401f', 0.30, 0.35); en(boite(8.3, 0.50, 0.14, 0.03), x, y, 0.07, m=m)
        for i in range(10): X = x - 373.5 + i * 83; en(boite(0.77, 0.44, 0.14, 0.055, 6), X, y, 0.17, m=m); en(boite(0.56, 0.25, 0.012, 0.004), X, y, 0.243, m=M('#7a4427', 0.28, 0.5))
    def socle(x, y):   # une gaufrette
        for z, c in ((0.08, '#e2b06c'), (0.20, '#fff0dd'), (0.32, '#e2b06c')): en(boite(8.7, 0.74, 0.12, 0.02), x, y, z, m=M(c, 0.7, bosse=(12, 0.3)))
        a = M('#c98f49', 0.75)
        for i in range(-30, 31):
            for s in (45, -45): en(boite(1.02, 0.022, 0.03, 0.006, 2), x + i * 14.5, y, 0.385, 0, 0, s, m=a)
    def pic(x, y, s):   # un cornet de glace
        L = 2.36; g = M('#dd9f55', 0.55, 0.25, bosse=(10, 0.2)); axe([(0.62, 0.10), (0.60, 0.12), (0.045, L - 0.02), (0.0, L)], x, y, s, g, 0, 128); X, Y = p(x, y); m = M('#b97530', 0.6)
        for t in range(14):
            for sens in (-1, 1): pts = []; a = 6.28318 * t / 14; [pts.append((X + s * (0.12 + (L - 0.16) * u), Y + (0.605 * (1 - u) + 0.045 * u) * math.cos(a + sens * u * 2.5), (0.605 * (1 - u) + 0.045 * u) * math.sin(a + sens * u * 2.5))) for u in [q / 26 for q in range(27)]]; corne(pts, [0.016] * 27, m)
        en(cylindre(0.655, 0.16, 0.06, 128), x + s * 6, y, 0, 0, 90, 0, m=g)
        for v in (-0.42, -0.14, 0.14, 0.42): en(boule(0.24, 48), x - s * 8, y - 100 * v, 0.20, m=M('#ff9dbd', 0.45, 0.4, sousp=0.2, bosse=(6, 0.3)))
    def mine(x, y, k):   # un konpeito : une étoile de sucre
        X, Y = p(x, y); a0 = 40 * k; m = M('#46c79b', 0.42, 0.5, sousp=0.25, bosse=(26, 0.25)); poser(boule(0.35, 64), X, Y, 0, m=m)
        for el, n, d in ((0, 9, 0), (40, 9, 20), (72, 3, 0)):
            for i in range(n): a = R(a0 + 360 * i / n + d); q = 0.355; poser(boule(0.108, 32), X + q * math.cos(a) * math.cos(R(el)), Y + q * math.sin(a) * math.cos(R(el)), q * math.sin(R(el)), m=m)
    def champignon(x, y):   # un beignet glacé
        en(tore(0.285, 0.175), x, y, 0.15, m=M('#d99a55', 0.6, 0.1, bosse=(8, 0.2))); en(tore(0.285, 0.168), x, y, 0.185, m=M('#5a2c16', 0.16, 1.0)); g = random.Random(8); C = ['#ffffff', '#ffd23f', '#5bc6f2', '#ff7fae', '#7fdc9b']
        for i in range(34): a = 6.28318 * i / 34 + g.uniform(-.06, .06); r = 0.285 + g.uniform(-.115, .115); z = 0.185 + math.sqrt(max(0, .168 ** 2 - (r - .285) ** 2)); q = cylindre(0.014, 0.075, 0.012, 16); en(q, x + 100 * r * math.cos(a), y + 100 * r * math.sin(a), z, 90, 0, g.uniform(0, 180), m=M(C[i % 5], 0.3, 0.8))
    def plot(x, y): en(boule(0.235, 64), x, y, 0, m=SUCRE('#7f56d9', 0.08))
    def moyeu(x, y):   # un bonbon à la menthe
        en(boule(0.285, 96), x, y, 0, m=SUCRE('#fffaf4'), e=(1, 1, .45))
        for i in range(8):
            a = R(45 * i); pts = []; [pts.append((0.02 + 0.255 * u, a + 0.75 * u)) for u in [q / 8 for q in range(9)]]; X, Y = p(x, y); corne([(X + r * math.cos(t), Y + r * math.sin(t), .45 * math.sqrt(max(0, .285 ** 2 - r * r)) - .012) for r, t in pts], [0.012 + 0.036 * q / 8 for q in range(9)], M('#e5313a', 0.14, 1.0))
    def plaque(x, y):   # un biscuit et son glaçage
        forme([rond_(2.9, 1.5, 0.24)], 0.16, M('#e0ab68', 0.6, 0.1, bosse=(9, 0.25)), x, y, 0, 0, 0.06); forme([rond_(2.62, 1.22, 0.16)], 0.06, M('#fffaf5', 0.22, 0.7), x, y, 0.13, 0, 0.028); fil_de_fer([(p(x, y)[0] + u, p(x, y)[1] + v, 0.165) for u, v in rond_(2.60, 1.20, 0.15)], 0.036, M('#ff8db4', 0.25, 0.7), True)
    def murs(x, s):   # un sucre d'orge
        def rayer(d, i):
            for k in range(-4, 44): y = k * 72; d.polygon([(0, y), (160, y - 52), (160, y - 16), (0, y + 36)], fill=(228, 44, 58, 255)); d.polygon([(0, y + 48), (160, y - 4), (160, y + 2), (0, y + 54)], fill=(238, 120, 128, 255))
        f = image('bonbon_mur', 160, 2880, rayer, '#fffaf4'); X, Y = p(x, 720); n = 48; V, FF = [], []
        for j in range(2):
            for i in range(n + 1): a = math.pi * i / n; V.append((-0.185 * math.cos(a), (0.5 - j) * 14.4, 0.185 * math.sin(a)))
        for i in range(n): FF.append((i, i + n + 1, i + n + 2, i + 1))
        me = bpy.data.meshes.new('m'); me.from_pydata(V, [], FF); uv = me.uv_layers.new()
        for q in me.polygons:
            for li, vi in zip(q.loop_indices, q.vertices): uv.data[li].uv = ((vi % (n + 1)) / n, 1 - (vi // (n + 1)))
        me.update(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); mm = matiere_image(f, 0.12, 0, 100, 1.0); o.data.flip_normals(); poser(o, X, Y, 0.18, m=mm)


# ---------- une station dans l'espace ----------
COQUE = lambda c='#eef0f4', r=0.34: M(c, r, 0.5)
class espace:
    def plancher(x, y):   # un panneau solaire
        en(boite(8.3, 0.50, 0.14, 0.03), x, y, 0.07, m=CHROME('#cfd4dc', 0.26)); c = M('#17307e', 0.12, 1.0); f = M('#aeb9d6', 0.35, metal=0.8)
        for i in range(12):
            X = x - 376.8 + i * 68.5
            for v in (-11, 11): en(boite(0.635, 0.195, 0.02, 0.012, 3), X, y + v, 0.145, m=c); [en(plan(0.012, 0.195, 0, 0, 0), X + d, y + v, 0.1562, m=f) for d in (-16, 0, 16)]
    def socle(x, y):
        en(boite(8.7, 0.74, 0.5, 0.06), x, y, 0.25, m=COQUE('#dfe3ea'))
        for i in range(12): en(boite(0.30, 0.20, 0.012, 0.003), x - 385 + i * 70, y + 21, 0.503, m=M('#f07a22' if i % 2 == 0 else '#2b3350', 0.4, 0.4))
        for i in range(18): en(cylindre(0.035, 0.03, 0.01, 24), x - 408 + i * 48, y - 24, 0.51, m=CHROME('#aab2c2', 0.25))
    def pic(x, y, s):   # la coiffe d'une fusée
        L = 2.36; r = lambda u: 0.64 * math.sqrt(max(0, 1 - u ** 1.75)); U = [i / 40 for i in range(41)]; z = lambda u: 0.04 + (L - 0.04) * u
        for a, b, c in ((0, .13, '#f5f6f8'), (.13, .20, '#e23b30'), (.20, .62, '#f5f6f8'), (.62, 1, '#e23b30')): axe([(r(u), z(u)) for u in [a + (b - a) * i / 16 for i in range(17)]], x, y, s, COQUE(c, 0.18), 0, 128)
        en(cylindre(0.655, 0.34, 0.03, 128), x - s * 9, y, 0, 0, 90, 0, m=CHROME('#9aa3b5', 0.28)); zz = r(.36) * .97; X = x + s * 100 * z(.36); en(tore(0.165, 0.036), X, y, zz, 0, 9 * s, 0, m=CHROME()); en(cylindre(0.16, 0.03, 0.01), X, y, zz, 0, 9 * s, 0, m=M('#1d3f8c', 0.05, 1.0))
    def mine(x, y, k): pointes(x, y, k, 9, M('#59637c', 0.34, metal=0.85, bosse=(10, 0.12)), M('#e5432f', 0.2, 0.9), 0.30, 0.47, 0.080, 0.040, 32)
    def champignon(x, y):   # une soucoupe
        en(tourner([(0, 0.24), (0.20, 0.23), (0.34, 0.15), (0.455, 0.05), (0.46, 0.02), (0.44, 0)], 128), x, y, 0, m=CHROME('#cfd6e2', 0.16)); en(boule(0.185, 64), x, y, 0.20, m=M('#2fb7c9', 0.04, 1.0, sousp=0.1), e=(1, 1, .8)); en(tore(0.195, 0.022), x, y, 0.225, m=CHROME('#aab3c4', 0.2))
        for i in range(10): a = 6.28318 * i / 10; en(boule(0.038, 24), x + 33.5 * math.cos(a), y + 33.5 * math.sin(a), 0.155, m=M('#ffc93a' if i % 2 else '#ff6a4a', 0.12, 1.0))
    def plot(x, y): en(cylindre(0.235, 0.05, 0.015), x, y, 0.025, m=CHROME('#b9c0cd', 0.24)); en(cylindre(0.19, 0.18, 0.03, 6), x, y, 0.12, 0, 0, 12, m=M('#2b3350', 0.34, 0.6)); en(cylindre(0.105, 0.04, 0.012), x, y, 0.22, m=M('#f07a22', 0.3, 0.6))
    def moyeu(x, y): en(tore(0.235, 0.05), x, y, 0.06, m=CHROME('#c3cad6', 0.2)); en(cylindre(0.22, 0.08, 0.01), x, y, 0.04, m=M('#2b3350', 0.4, 0.3)); [en(boite(0.13, 0.07, 0.10, 0.015), x + 19 * math.cos(R(120 * i)), y - 19 * math.sin(R(120 * i)), 0.10, 0, 0, 120 * i, m=M('#f07a22', 0.3, 0.6)) for i in range(3)]; en(boule(0.09, 32), x, y, 0.08, m=CHROME())
    def plaque(x, y):
        forme([rond_(2.9, 1.5, 0.15)], 0.12, COQUE('#f1f3f7', 0.3), x, y, 0, 0, 0.03); forme([rond_(2.66, 1.26, 0.09), rond_(2.62, 1.22, 0.08)[::-1]], 0.003, M('#aab2c2', 0.5), x, y, 0.1205, 0, 0.0005)
        for u in (-1, 1):
            for v in (-1, 1): en(cylindre(0.055, 0.03, 0.01, 6), x + u * 122, y + v * 52, 0.13, m=CHROME('#b4bccb', 0.22)); en(boite(0.30, 0.055, 0.006, 0.001), x + u * 104, y + v * 66.5, 0.1205, m=M('#f07a22', 0.4, 0.4))
    def murs(x, s):
        en(boite(0.36, 16, 0.30, 0.04), x, 720, 0.15, m=COQUE('#c9cfda')); X, Y = p(x, 720); poser(cylindre(0.10, 16, 0, 64), X + s * 0.05, Y, 0.34, 90, 0, 0, m=COQUE('#f4f6f9', 0.2))
        for i in range(-1, 13): en(cylindre(0.108, 0.26, 0.01, 64), x + s * 5, 60 + 120 * i, 0.34, 90, 0, 0, m=M('#f07a22' if i % 2 else '#2b3350', 0.25, 0.7)); en(cylindre(0.035, 0.03, 0.01, 6), x - s * 11.5, 120 * i, 0.31, m=CHROME('#8d97a9', 0.25))


# ---------- un chantier ----------
class chantier:
    def plancher(x, y):
        m = matiere_image(par_image(bois_im('wood_planks_dirt', 1660, 100, 0.5, True, 1.35, 1.2), 'chantier_planche'), 0.8, 0.3, 300); en(boite(8.3, 0.50, 0.18, 0.02, 3), x, y, 0.09, m=M('#c59a62', 0.8, bosse=(9, 0.4))); en(plan(8.26, 0.47, 0, 0, 0), x, y, 0.1815, m=m)
        for u in (-1, 1): en(boite(0.26, 0.53, 0.205, 0.01), x + u * 402, y, 0.10, m=CHROME('#aeb4bd', 0.4)); [en(cylindre(0.03, 0.02, 0.008, 24), x + u * 402, y + v, 0.21, m=CHROME('#8b929d')) for v in (-13, 13)]
    def socle(x, y):   # une poutre, sa bande de sécurité
        en(boite(8.7, 0.74, 0.5, 0.03), x, y, 0.25, m=M('#7d848e', 0.42, metal=0.85, bosse=(9, 0.1)))
        def bande(d, i): d.rectangle([0, 0, 1740, 60], fill=(255, 199, 31, 255)); [d.polygon([(k * 60, 60), (k * 60 + 30, 60), (k * 60 + 78, 0), (k * 60 + 48, 0)], fill=(30, 27, 24, 255)) for k in range(-2, 30)]
        en(plan(8.6, 0.30, 0, 0, 0), x, y - 17, 0.5015, m=matiere_image(image('chantier_bande', 1740, 60, bande), 0.4, 0.05, 300, 0.3)); a = M('#a3aab4', 0.3, metal=0.9)
        for i in range(58): en(boite(0.13, 0.034, 0.02, 0.008, 2), x - 425 + i * 15, y + (13 if i % 2 else 24), 0.505, 0, 0, 45 if i % 2 else -45, m=a)
    def pic(x, y, s):   # un cône de chantier
        o = lambda c: M(c, 0.36, 0.35); L = 2.32; r = lambda u: 0.57 * (1 - u) + 0.085 * u; z = lambda u: 0.10 + (L - 0.10) * u
        for a, b, c in ((0, .20, '#f4601c'), (.20, .40, '#f8f6f1'), (.40, .56, '#f4601c'), (.56, .72, '#f8f6f1'), (.72, 1, '#f4601c')): axe([(r(a), z(a)), (r(b), z(b))], x, y, s, o(c), 0, 128)
        axe([(0.085, L), (0.06, L + .012), (0.05, L)], x, y, s, o('#d94f12')); en(boite(0.16, 1.42, 1.30, 0.05), x + s * 4, y, 0, m=M('#2f2c2b', 0.75)); axe([(0.66, 0.10), (0.63, 0.15), (0.575, 0.20)], x, y, s, o('#f4601c'), 0, 128)
    def mine(x, y, k): pointes(x, y, k, 9, M('#8a4a2b', 0.75, metal=0.35, bosse=(9, 0.7)), M('#9aa0a8', 0.34, metal=0.9), 0.30, 0.48, 0.085)
    def champignon(x, y):   # un pneu
        g = M('#26262a', 0.78, bosse=(14, 0.25)); en(tore(0.325, 0.135), x, y, 0.13, m=g); en(cylindre(0.455, 0.17, 0.03), x, y, 0.13, m=g); en(cylindre(0.235, 0.24, 0.02), x, y, 0.12, m=M('#ffc71f', 0.3, 0.6)); en(cylindre(0.11, 0.27, 0.02), x, y, 0.13, m=CHROME('#b9bfc8', 0.3))
        for i in range(24): a = 360 * i / 24; en(boite(0.10, 0.035, 0.05, 0.01, 2), x + 41 * math.cos(R(a)), y - 41 * math.sin(R(a)), 0.215, 0, 0, a + 20, m=M('#1b1b1e', 0.8))
        for i in range(5): a = R(72 * i); en(cylindre(0.028, 0.03, 0.008, 6), x + 17 * math.cos(a), y - 17 * math.sin(a), 0.25, m=CHROME())
    def plot(x, y):   # un casque
        en(cylindre(0.245, 0.035, 0.015), x, y, 0.02, m=M('#f5b70f', 0.2, 0.8), e=(0.94, 1.0, 1)); en(boule(0.205, 64), x, y, 0.03, m=M('#ffc71f', 0.14, 1.0), e=(0.92, 1, .9)); [en(boite(0.045, 0.33, 0.05, 0.02, 4), x + d, y, 0.205 - abs(d) * .004, m=M('#ffd040', 0.16, 0.9)) for d in (-7, 0, 7)]
    def moyeu(x, y): en(cylindre(0.285, 0.05, 0.015), x, y, 0.025, m=CHROME('#8b929d', 0.35)); en(cylindre(0.20, 0.20, 0.03, 6), x, y, 0.13, 0, 0, 10, m=CHROME('#b9bfc8', 0.28)); en(cylindre(0.10, 0.28, 0.02), x, y, 0.15, m=CHROME('#d0d5dc', 0.25))
    def plaque(x, y):
        forme([rond_(2.9, 1.5, 0.17)], 0.08, M('#1f1c1a', 0.3, 0.6), x, y, 0, 0, 0.02); forme([rond_(2.74, 1.34, 0.11)], 0.02, M('#ffc71f', 0.30, 0.6), x, y, 0.075, 0, 0.006)
        for u in (-1, 1):
            for v in (-1, 1): vis_(x + u * 124, y + v * 54, 0.10, 0.045, CHROME('#6d727b', 0.35))
    def murs(x, s):   # une poutrelle d'acier, peinte
        j = M('#f5b81c', 0.34, 0.45, bosse=(10, 0.12)); en(boite(0.38, 16, 0.10, 0.02), x, 720, 0.10, m=j)
        for d in (-15.5, 15.5): en(boite(0.075, 16, 0.44, 0.02), x + d, 720, 0.24, m=j)
        for i in range(-1, 13): en(boite(0.26, 0.05, 0.34, 0.01), x, 60 + 120 * i, 0.20, m=j); [en(cylindre(0.045, 0.05, 0.012, 6), x, 60 + 120 * i + d, 0.17, m=CHROME('#8b929d', 0.35)) for d in (32, 88)]


MONDES = {k: globals()[k] for k in ('cahier', 'neon', 'glace', 'lave', 'jungle', 'bonbon', 'espace', 'chantier')}
def objets(nom):
    W = MONDES[nom]; scene(880, 560, 1.5, 64); W.plancher(440, 36); W.socle(440, 118); W.pic(14, 245, 1); W.pic(546, 245, -1); W.plaque(725, 245)
    for k in range(12): W.mine(55 + 110 * (k % 6), 395 + 110 * (k // 6), k / 12)
    W.champignon(725, 395); W.plot(830, 380); W.moyeu(830, 490); lampe(725, 505); rendre(O / f'decor-piste_{nom}.png')
def murs(nom): scene(160, 1440, 1.25, 56); W = MONDES[nom]; W.murs(40, 1); W.murs(120, -1); rendre(O / f'decor-piste_{nom}_murs.png')


if __name__ == '__main__':
    for q in sys.argv[1:]:
        nom, _, quoi = q.partition(':')
        if quoi in ('', 'objets'): objets(nom)
        if quoi in ('', 'murs'): murs(nom)
        if quoi in ('', 'piste', 'dehors'): from pistes_sols import piste, dehors; quoi != 'dehors' and piste(nom); quoi != 'piste' and dehors(nom)
        print('RENDU', q)
