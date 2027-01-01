"""les archives du style « decryptage », noir et or : le marbre noir veiné d'or, le cuir, la laque noire, le laiton ; l'assemblée en demi-cercle, le livre sur ses marches, la grande porte.
python archives.py matcap  →  sorties/piece-dec_<metal>.png : une bille de métal éclairée ; le moteur y lit la couleur de chaque pente de ses lettres et de ses plaques (moteur/src/metal.ts)
python archives.py fond:<marbre|cuir|bois>  →  bureau-dec_<nom>.png       python archives.py assemblee:<5|8|11>  →  bureau-dec_assemblee_<n>.png (les gradins vides)
python archives.py sieges  →  piece… decor-dec_sieges.png       python archives.py livre  →  decor-dec_livre.png et son repérage       python archives.py porte[:<n>]  →  decor-dec_porte.png et decor-dec_porte_<n>.png
Repère des fonds : 1 unité = 100 points de l'écran. La lumière vient d'en haut à gauche, comme celle du sculpteur ; rien ne brille tout seul."""
import json
from feuilles import *
from bpy_extras.object_utils import world_to_camera_view
Q = float(os.environ.get('QUALITE', '1'))
LAITON, NOIR = '#c79a45', '#0d0c0b'
laiton = lambda rug=0.24, c=LAITON: M(c, rug, metal=1.0)


# ---------------------------------------------------------------- le métal
METAUX = {'laiton': ('#d3a64e', 0.20), 'bronze': ('#6b5230', 0.30), 'argent': ('#c9ccd2', 0.20)}
def matcap():
    """une bille de métal, vue de face, dans un studio : de grandes surfaces claires en haut à gauche, du noir en bas, un liseré à droite"""
    for nom, (c, rug) in METAUX.items():
        neuf(512, 512, int(160 * Q), transparent=True); bpy.context.scene.cycles.max_bounces = 3; ciel('#8d8578', 0.16); camera(0, 0, 20, (0, 0, 0), ortho=2.0); poser(boule(1.0, 128), 0, 0, 0, m=M(c, rug, metal=1.0))
        aire(-4.6, 5.0, 4.4, 520, 4.2, '#fff6e6', forme='RECTANGLE', taille_y=2.6); aire(5.4, 0.4, 1.6, 120, 0.9, '#ffe9c4', forme='RECTANGLE', taille_y=6.0); aire(0.4, 0.8, 9.0, 120, 5.0, '#fff3dc'); aire(-1.0, -6.0, 1.0, 40, 3.0, '#c98f4a'); rendre(O / f'mat-{nom}.tmp.png')
        i = Image.open(O / f'mat-{nom}.tmp.png').convert('RGBA'); a = np.asarray(i, 'f4'); al = a[..., 3:] / 255; k = a[..., :3]
        for _ in range(24):   # le bord de la bille se prolonge : jamais un point vide sous une pente raide
            f = np.asarray(Image.fromarray(np.clip(np.concatenate([k * (al > 0.98), 255 * (al > 0.98)], 2), 0, 255).astype('u1'), 'RGBA').filter(__import__('PIL.ImageFilter', fromlist=['x']).BoxBlur(3)), 'f4'); w = f[..., 3:] / 255; n = np.where(w > 0.02, f[..., :3] / np.maximum(w, 0.02), k); k = np.where(al > 0.98, k, n); al = np.where((al <= 0.98) & (w > 0.02), 1.0, al)
        Image.fromarray(np.clip(k, 0, 255).astype('u1')).resize((256, 256), Image.LANCZOS).save(O / f'piece-dec_{nom}.png'); (O / f'mat-{nom}.tmp.png').unlink()


# ---------------------------------------------------------------- les fonds
def _fbm(l, h, pas, g, n=6, k=0.55):
    a = np.zeros((h, l), 'f4'); f = 1.0; s = 0.0
    for i in range(n): q = max(2, int(pas / 2 ** i)); r = np.random.default_rng(g + i).random((max(2, h // q + 2), max(2, l // q + 2))).astype('f4') - .5; a += f * np.asarray(Image.fromarray(r, 'F').resize((l, h), Image.BICUBIC)); s += f; f *= k
    return a / s
def _pris(a, X, Y): h, l = a.shape; return a[np.clip(Y, 0, h - 1).astype(int), np.clip(X, 0, l - 1).astype(int)]
def fond_marbre(l=1160, h=2062, g=11, nom='bureau-dec_marbre', e=1.0):
    """le portoro : un marbre noir, vrai, traversé en biais de veines d'or mat qui s'ouvrent et se referment, et de fils blancs. Les veines sont des morceaux de pierre : une couleur, un bord net, jamais une lueur"""
    L, H = l * 2, h * 2; y, x = np.mgrid[0:H, 0:L].astype('f4'); a_ = R(-58); u, v = (x * math.cos(a_) - y * math.sin(a_)) / e, (x * math.sin(a_) + y * math.cos(a_)) / e; doux = lambda a, b, k: (lambda q: q * q * (3 - 2 * q))(np.clip((k - a) / (b - a), 0, 1))
    N1, N2, N3, N4 = _fbm(L, H, 1500, g, 8, 0.50), _fbm(L, H, 620, g + 20, 7, 0.55), _fbm(L, H, 260, g + 40, 6, 0.6), _fbm(L, H, 60, g + 60, 5, 0.6); T = _fbm(L, H, 1000, g + 80, 5, 0.5)
    c = np.array(hexa('#0e0d0d'), 'f4')[None, None] + (N2 * 22 + N3 * 8)[..., None] * np.array([1.0, .95, .88], 'f4'); c = np.clip(c, 5, 44)
    def pierre(c, coul, coul2, k): t = np.clip(N4 * 1.5 + N3 * 0.8 + .5, 0, 1)[..., None]; k = np.clip(k, 0, 1)[..., None]; return c * (1 - k) + (np.array(hexa(coul), 'f4') * (1 - t) + np.array(hexa(coul2), 'f4') * t) * k
    # chaque famille de veines : des bandes presque parallèles, déformées par la pierre, plus ou moins ouvertes, interrompues
    for pas_, dec, large, ou, c1, c2, g2 in ((760, 0, .030, .10, '#7a5524', '#b88c48', 1), (430, 210, .014, .02, '#8d6530', '#c9a063', 2), (980, 480, .012, -.06, '#a9a296', '#ddd6c8', 3), (250, 90, .006, .06, '#6e4f25', '#94703a', 4)):
        w = (v + N1 * 900 + N2 * 240 + N3 * 60 + dec) / pas_; d = np.abs(w - np.round(w)); o = np.clip((np.roll(T, 337 * g2, 0) + ou) * 5 + N3 * 1.6, 0, 1); k = doux(large * o + .0032 * 300 / pas_, large * o, d) * doux(.04, .20, o); c = pierre(c, c1, c2, k * (.92 if g2 != 4 else .7))
    # dans les veines les plus ouvertes, des éclats noirs : la pierre s'est cassée puis ressoudée
    jour = np.clip(1 - np.hypot((x / L - .10) * .9, (y / H - .04) * 1.15) / 1.35, 0, 1) ** 1.6; c = c * (.80 + .42 * jour)[..., None] + (jour ** 2 * 9)[..., None] * np.array([1.0, .97, .92], 'f4')
    Image.fromarray(np.clip(c, 0, 255).astype('u1')).resize((l, h), Image.LANCZOS).save(O / f'{nom}.png'); print('RENDU', nom)
def cuir(c='#171310', e=1.0, rug=0.40, plat=False, force=0.75):
    """du cuir de reliure : un grain de galets serrés, des plis fins entre eux ; mesuré en unités de l'écran"""
    m = bpy.data.materials.new('cuir'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N, L = t.nodes.new, t.links.new; b.inputs['Base Color'].default_value = (*lin(c)[:3], 1); b.inputs['Roughness'].default_value = rug; b.inputs['Coat Weight'].default_value = 0.15; b.inputs['Coat Roughness'].default_value = 0.35
    co = N('ShaderNodeNewGeometry' if plat else 'ShaderNodeTexCoord'); ou = co.outputs['Position' if plat else 'Object']; n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5 / e; n.inputs['Detail'].default_value = 3; L(ou, n.inputs['Vector']); d = N('ShaderNodeVectorMath'); d.operation = 'MULTIPLY_ADD'; d.inputs[1].default_value = (0.10 * e,) * 3; L(n.outputs['Color'], d.inputs[0]); L(ou, d.inputs[2]); H = None
    for ech, f in ((6.2, 1.0), (15.0, 0.35)):
        v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = ech / e; L(d.outputs[0], v.inputs['Vector']); r = N('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'; r.inputs['From Max'].default_value = 0.30; r.inputs['To Max'].default_value = f; L(v.outputs[0], r.inputs['Value'])
        if H is None: H = r.outputs[0]
        else: a = N('ShaderNodeMath'); a.operation = 'ADD'; L(H, a.inputs[0]); L(r.outputs[0], a.inputs[1]); H = a.outputs[0]
    u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = force; u.inputs['Distance'].default_value = 0.035 * e; L(H, u.inputs['Height']); L(u.outputs[0], b.inputs['Normal']); return m
def fond_cuir():
    """le sous-main d'un bureau de ministre : du cuir noir, grainé, éclairé de biais"""
    s = prise(int(96 * Q)); [bpy.data.objects.remove(o) for o in list(s.collection.objects) if o.type == 'LIGHT']; ciel('#fff6ea', 0.30); plan(34, 34, 0, 0, 0, m=cuir('#120e0c', 0.62, 0.44, True, 0.5)); aire(-13, 15, 9, 6500, 7, '#fff3e0', (0, 0, 0)); rendre(O / 'bureau-dec_cuir.png')
def etalonner(f, gamma, couleur, contraste):
    """le cuir sort pâle de l'atelier : on lui rend sa profondeur et sa couleur"""
    from PIL import Image, ImageEnhance
    im = Image.open(f).convert('RGB').point([round(255 * (v / 255) ** gamma) for v in range(256)] * 3)
    for outil, k in ((ImageEnhance.Color, couleur), (ImageEnhance.Contrast, contraste)): im = outil(im).enhance(k)
    im.save(f)
def fond_grenat():
    """un mur tendu de cuir grenat, avec sa moulure et son filet de laiton : celui d'un grand bureau (jamais de bois : le propriétaire n'en veut pas)"""
    s = prise(int(96 * Q)); [bpy.data.objects.remove(o) for o in list(s.collection.objects) if o.type == 'LIGHT']; ciel('#fff2e2', 0.26); m = cuir('#4a1118', 0.62, 0.40, True, 0.42); plan(34, 34, 0, 0, 0, m=m)
    for a, l, r in ((0.0, 0.34, 0.10), (0.52, 0.10, 0.045)):
        x0, y0, x1, y1 = -5.02 + a, -7.35 + a, 5.02 - a, 7.75 - a
        for X, Y, L, z in (((x0 + x1) / 2, y1, x1 - x0 + l, 0), ((x0 + x1) / 2, y0, x1 - x0 + l, 0), (x0, (y0 + y1) / 2, y1 - y0 - l * .96, 90), (x1, (y0 + y1) / 2, y1 - y0 - l * .96, 90)): poser(boite(L, l, 2 * r, r * .9, 8), X, Y, r * .3, 0, 0, z, m=cuir('#3a0c12', 0.5, 0.34, False, 0.3) if a == 0 else laiton(0.3))
    aire(-11, 14, 10, 5200, 8, '#ffeeda', (0, 1, 0)); rendre(O / 'bureau-dec_grenat.png')
    etalonner(O / 'bureau-dec_grenat.png', 1.5, 1.45, 1.12)


# ---------------------------------------------------------------- l'assemblée : des gradins en demi-cercle, vus depuis la tribune
RANGS = {11: (2.30, 5.30), 8: (2.40, 5.20), 5: (2.60, 4.90)}   # le premier et le dernier rang (unités) : les mêmes dans le moteur (decryptage.tsx)
HAUTEUR = 1.55                                                 # du premier au dernier rang
OEIL, VISE, FOCALE = (0.0, -9.8, 14.4), (0.0, -0.58, 0.0), 45.0
def demi_anneau(r0, r1, z0, z1, a0=-0.06, n=180):
    V, F = [], []
    for i in range(n + 1):
        a = a0 + (math.pi - 2 * a0) * i / n; c, s = -math.cos(a), math.sin(a)
        for r, z in ((r0, z0), (r0, z1), (r1, z1), (r1, z0)): V.append((c * r, s * r, z))
    for i in range(n):
        for j in range(4): b, d = i * 4 + j, i * 4 + (j + 1) % 4; F.append((b, b + 4, d + 4, d))
    F += [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)]; me = bpy.data.meshes.new('gradin'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('gradin', me); bpy.context.scene.collection.objects.link(o); return biseauter(o, 0.015, 3) or o
def scene_assemblee(n, ech):
    s = neuf(L0, H0, ech, transparent=False); s.cycles.max_bounces = 6; ciel('#fff4e2', 0.42); camera(*OEIL, VISE, focale=FOCALE); r0, r1 = RANGS[n]; p = (r1 - r0) / (n - 1); bois, tapis, or_ = M('#1f3a4a', 0.32, 0.5, bosse=(3, 0.05)), M('#33261c', 0.9, bosse=(60, 0.2)), laiton(0.22)
    sol = bpy.data.materials.new('sol'); sol.use_nodes = True; t = sol.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.55; b.inputs['Specular IOR Level'].default_value = 0.12; f = TEX / 'marbre-salle.png'
    if not f.exists(): fond_marbre(2048, 2048, 31, 'marbre-salle.tmp', 0.62); os.replace(O / 'marbre-salle.tmp.png', f)
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(f)); t.links.new(i.outputs[0], b.inputs['Base Color']); plan(30, 30, 0, 2, 0, m=sol)
    for k in range(n):
        r = r0 + p * k; z = HAUTEUR * k / (n - 1) + 0.10; q = demi_anneau(r - p * .5, r1 + p * .9, 0, z); q.data.materials.append(tapis); q.data.materials.append(bois)
        for f_ in q.data.polygons: f_.material_index = 0 if f_.normal.z > 0.5 else 1
        w = demi_anneau(r - p * .5 - 0.012, r - p * .5 + 0.028, z - 0.035, z + 0.012); w.data.materials.append(or_)
    # le mur du fond : des colonnes, dans l'ombre
    for k in range(15):
        a = math.pi * (k + 0.5) / 15; X, Y, t_ = -math.cos(a) * (r1 + 1.30), math.sin(a) * (r1 + 1.30), math.degrees(math.pi / 2 - a); poser(cylindre(0.27, 9.0, 0.02, 48), X, Y, 4.5, m=M('#2a3038', 0.38, 0.3)); poser(boite(.86, .86, .5, .05), X, Y, HAUTEUR + .25, 0, 0, t_, m=M('#1a1d22', 0.4, 0.3))
        for z in (.52, .66): poser(cylindre(.34 if z < .6 else .30, .07, .02, 48), X, Y, HAUTEUR + z, m=or_)
    w = demi_anneau(r1 + 1.75, r1 + 2.2, 0, 16.0, -0.4); w.data.materials.append(M('#191c21', 0.5, 0.2)); w = demi_anneau(r1 + .62, r1 + .70, HAUTEUR + .62, HAUTEUR + .70, -0.05); w.data.materials.append(or_)
    # la tribune, au premier plan : trois étages, de face
    for l, d, h, y in ((2.7, .62, .42, -.05), (1.9, .60, .80, .42), (1.05, .55, 1.16, .84)): poser(boite(l, d, h, 0.05), 0, y, h / 2, m=bois); poser(boite(l + .05, d + .05, .035, .01), 0, y, h, m=or_)
    aire(-9, -3.5, 13, 3600, 4.5, '#fff1da', (0, 3, 0)); aire(9, 4, 12, 900, 5, '#ffe9cf', (0, 3, 0)); return s
def assemblee(n): scene_assemblee(n, int(110 * Q)); rendre(O / f'bureau-dec_assemblee_{n}.png')
ANGLES = 15   # un fauteuil vu de la tribune, tourné vers elle : quinze orientations, de tout à gauche à tout à droite
def sieges():
    """les fauteuils d'une assemblée, en cuir noir (en haut) puis en velours d'or (en bas) : une planche de 15 × 2 cases de 128 points"""
    T = Image.new('RGBA', (ANGLES * 128, 256))
    for l, (c, rug, v) in enumerate((('#2b241d', 0.40, 0.3), ('#e6b045', 0.55, 0.1))):
        for k in range(ANGLES):
            a = math.pi * (k + 0.5) / ANGLES; pos = Vector((-math.cos(a) * 3.9, math.sin(a) * 3.9, .8)); d = (Vector(OEIL) - pos).normalized(); neuf(128, 128, int(110 * Q), transparent=True); ciel('#fff4e2', 0.45); camera(*(d * 20 + Vector((0, 0, .46))), (0, 0, 0.46), ortho=1.75); m = M(c, rug, v)
            g = bpy.data.objects.new('g', None); bpy.context.scene.collection.objects.link(g); g.rotation_euler = (0, 0, math.pi / 2 - a)
            for o in [poser(boite(.92, .80, .34, .13, 8), 0, 0, .30, m=m), poser(boite(1.00, .24, 1.0, .11, 8), 0, .44, .56, m=m)] + [poser(boite(.18, .82, .56, .085, 8), x, .02, .38, m=m) for x in (-.50, .50)]: o.parent = g
            aire(-6, -3, 8, 520, 3, '#fff1da', (0, 0, .4)); aire(5, 2, 4, 60, 3, '#cfe0ff', (0, 0, .4)); rendre(O / 'siege.tmp.png'); T.paste(Image.open(O / 'siege.tmp.png').convert('RGBA'), (k * 128, l * 128))
    os.remove(O / 'siege.tmp.png'); T.save(O / 'decor-dec_sieges.png'); print('RENDU decor-dec_sieges')


# ---------------------------------------------------------------- le livre, sur ses marches de marbre
LL, LH = 1450, 2578   # la caméra s'approche : l'image est plus grande que l'écran
def coins(s, pts): cam = s.camera; bpy.context.view_layer.update(); return [[round(v.x * s.render.resolution_x, 1), round((1 - v.y) * s.render.resolution_y, 1)] for v in (world_to_camera_view(s, cam, Vector(p)) for p in pts)]
def marbre_objet(e=0.25):
    f = TEX / 'marbre-sol.png'
    if not f.exists(): fond_marbre(1400, 1400, 23, 'marbre-sol.tmp'); os.replace(O / 'marbre-sol.tmp.png', f)
    m = bpy.data.materials.new('marbre'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.13; c = t.nodes.new('ShaderNodeTexCoord'); p = t.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = (e, e, e); i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(f)); i.projection = 'BOX'; i.projection_blend = 0.05; t.links.new(c.outputs['Object'], p.inputs[0]); t.links.new(p.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], b.inputs['Base Color']); return m
def prisme(pts, z0, z1, seg=3):
    n = len(pts); me = bpy.data.meshes.new('prisme'); me.from_pydata([(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts], [], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); me.update(); o = bpy.data.objects.new('prisme', me); bpy.context.scene.collection.objects.link(o); return biseauter(o, .008, seg)
def livre():
    s = neuf(LL, LH, int(110 * Q), transparent=False); s.cycles.max_bounces = 7; ciel('#fff2de', 0.16); camera(3.1, -6.5, 6.6, (0.02, -0.10, 0.70), focale=88, flou=(9.0, 6.5)); mb, or_ = marbre_objet(), laiton(0.2); plan(60, 60, 0, 0, 0, m=mb)
    for l, z, p in ((5.6, .30, 4.9), (4.4, .60, 3.8), (3.3, .90, 2.9)): poser(boite(l, p, .30, .018, 3), 0, 0, z - .15, m=mb); poser(boite(l + .012, p + .012, .030, .008, 2), 0, 0, z - .045, m=or_)
    peau = cuir('#b9b9b9', 0.17, 0.36, force=0.45)
    papier_ = M('#e9dcbb', 0.7); L, H, E = 1.72, 2.36, .46; g = bpy.data.objects.new('livre', None); s.collection.objects.link(g); g.location = (0, 0, .905); g.rotation_euler = (0, 0, R(14)); C = []
    def dans(o, x, y, z, m, rx=0, ry=0, rz=0): poser(o, x, y, z, rx, ry, rz, m=m); o.parent = g; return o
    dans(boite(L - .10, H - .12, E - .10, .012, 2), .02, 0, E / 2, papier_)
    for k in range(26): dans(boite(L - .094, H - .114, .0045, .001, 1), .02, 0, .065 + k * (E - .13) / 25, M('#b89a5c', 0.5))   # la tranche dorée, feuille après feuille
    for z in (.028, E - .028): C.append(dans(boite(L, H, .056, .022, 5), 0, 0, z, peau))
    C.append(dans(boite(.10, H, E, .045, 8), -L / 2 + .02, 0, E / 2, peau))
    for y in (-.82, -.41, 0, .41, .82): C.append(dans(boite(.07, .075, E * .96, .03, 6), -L / 2 - .035, y, E / 2, peau))
    for x in (-1, 1):
        for y in (-1, 1): p_ = [(x * (L / 2 + .006), y * (H / 2 + .006)), (x * (L / 2 - .34), y * (H / 2 + .006)), (x * (L / 2 + .006), y * (H / 2 - .34))]; dans(prisme(p_ if x * y > 0 else p_[::-1], 0, .022), 0, 0, E - .002, or_)
    dans(boite(.30, .26, .05, .02, 5), L / 2 - .10, 0, E + .012, or_); dans(boite(.05, .26, E * .9, .018, 5), L / 2 + .02, 0, E / 2, or_)
    for x, y in ((-5.4, 6.6), (-2.6, 8.0), (.4, 9.2), (3.6, 10.4), (-8.4, 5.2)): poser(cylindre(.62, 14, .02, 64), x, y, 7, m=M('#2a2119', 0.42)); poser(boite(1.75, 1.75, .5, .05), x, y, .25, m=mb); poser(tore(.74, .11), x, y, .58, m=or_)
    aire(-6.5, -1.0, 9.0, 1500, 3.0, '#fff1da', (0, 0, .8)); aire(7.5, 1.0, 5.5, 300, 4.0, '#ffe9cf', (0, 0, .8)).visible_glossy = False; aire(-3, 6, 9, 900, 5.0, '#ffe2b4', (0, 9, 3)).visible_glossy = False; poser(boite(60, .4, 30, .0), 0, 15, 15, 0, 0, 18, m=M('#33271d', 0.6)); poser(boite(60, .7, 1.1, .05), 0, 14.6, .55, 0, 0, 18, m=mb); bpy.context.view_layer.update(); mw = g.matrix_world; q = coins(s, [mw @ Vector((x * L / 2, y * H / 2, E + .001)) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]); bpy.context.view_layer.update()
    deux(O / 'decor-dec_livre', [[], C], {'q': [v for p in q for v in p]}); print('coins de la couverture', q)


# ---------------------------------------------------------------- la grande porte, au bout de la galerie
BATTANTS = 16
def scene_porte(k, ech):
    s = neuf(LL, LH, ech, transparent=False); s.cycles.max_bounces = 7; ciel('#fff2de', 0.13); camera(0.0, -13.5, 1.72, (0, 0, 2.86), focale=58); mb, bois, bois2, or_, mur = marbre_objet(0.2), M('#15181d', 0.30, 0.5, bosse=(2.4, 0.06)), M('#20252c', 0.28, 0.5, bosse=(2.4, 0.06)), laiton(0.2), M('#4a3c2f', 0.55); mb.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.24; plan(40, 40, 0, 0, 0, m=mb)
    for x in (-1, 1):
        poser(boite(.4, 26, 9, .02), x * 4.1, -6, 4.5, m=mur)
        for y in (-9.2, -6.2, -3.2): poser(boite(.36, .82, 8.6, .04), x * 3.82, y, 4.3, m=M('#262a30', 0.45)); poser(boite(.5, 1.0, .5, .05), x * 3.80, y, .25, m=mb); poser(boite(.46, .94, .06, .015), x * 3.80, y, .53, m=or_)
        poser(boite(2.3, .4, 9, .02), x * 2.82, .2, 4.5, m=mur)
    poser(boite(3.36, .4, 3.6, .0), 0, .2, 7.40, m=mur); poser(boite(9, 28, .4, .02), 0, -6, 8.95, m=M('#14161a', 0.6)); [poser(boite(8.4, .5, .42, .04), 0, y, 8.62, m=M('#262a30', 0.45)) for y in (-10.6, -7.7, -4.7, -1.7)]
    for x in (-1, 1): poser(boite(.30, .22, 5.48, .05, 6), x * 1.72, -.06, 2.74, m=or_)
    poser(boite(3.74, .22, .30, .05, 6), 0, -.06, 5.62, m=or_); poser(boite(4.3, .46, .20, .05), 0, -.12, 6.98, m=bois); poser(boite(4.1, .36, 1.05, .05), 0, -.05, 6.36, m=bois2)
    # derrière : une salle, un sol qui file, une haute fenêtre au fond
    poser(boite(.3, 12, 8, .02), -3.6, 7, 4, m=M('#7d8790', 0.7)); poser(boite(.3, 12, 8, .02), 3.6, 7, 4, m=M('#7d8790', 0.7)); poser(boite(7.4, .3, 8, .02), 0, 12.6, 4, m=M('#8b959e', 0.7)); poser(boite(7.6, 12.4, .3, .02), 0, 6.8, 8.1, m=M('#7d8790', 0.7))
    for x in (-1.55, 0, 1.55):
        plan(1.05, 4.2, x, 12.42, 3.4, 90, 0, 0, matiere('jour', '#b9cbd8', emission=0.75))
        for z in (1.9, 3.0, 4.1, 5.2): poser(boite(1.1, .08, .07, .01), x, 12.36, z, m=M('#1a1d22', 0.5))
        poser(boite(.07, .08, 4.2, .01), x, 12.36, 3.4, m=M('#1a1d22', 0.5)); [poser(boite(.12, .14, 4.4, .02), x + c * .56, 12.34, 3.4, m=M('#1a1d22', 0.5)) for c in (-1, 1)]
    aire(0, 11.6, 5.6, 420, 4.5, '#f4f6ff', (0, 4, 1.0)).visible_glossy = False
    for c in (-1, 1):
        g = bpy.data.objects.new('battant', None); s.collection.objects.link(g); g.location = (c * 1.56, .02, 0); g.rotation_euler = (0, 0, R(-c * 34 * k))
        def dans(o, x, y, z, m): poser(o, x, y, z, m=m); o.parent = g
        dans(boite(1.545, .16, 5.42, .015, 3), -c * .775, 0, 2.73, bois)
        for z, h in ((.92, 1.22), (2.72, 1.86), (4.55, 1.30)): dans(boite(1.10, .06, h, .028, 5), -c * .775, -.085, z, or_); dans(boite(1.02, .10, h - .08, .045, 6), -c * .775, -.092, z, bois2)
        dans(boite(.10, .05, .62, .02, 5), -c * 1.40, -.10, 2.62, or_); c < 0 and dans(boite(.075, .06, 5.40, .015, 4), 1.552, -.095, 2.73, or_); dans(boule(.085, 48), -c * 1.40, -.22, 2.62, or_)
    aire(-3.0, -8.5, 8.2, 520, 2.4, '#fff1da', (0, 0, 2.4)); aire(3.0, -11, 6.5, 130, 2.6, '#e8efff', (0, 0, 2.2)); return s
PORTE = (385, 750, 1065, 2060)   # ce qui change quand la porte s'ouvre (points de l'image de 1450 × 2578)
def porte(n=None):
    if n is None: s = scene_porte(0, int(110 * Q)); rendre(O / 'decor-dec_porte.png'); print('coins du passage', coins(s, [(-1.56, 0, 5.46), (1.56, 0, 5.46), (1.56, 0, 0), (-1.56, 0, 0)]), 'fronton', coins(s, [(-2.05, -.25, 6.88), (2.05, -.25, 5.84)])); return
    k = (n + 1) / BATTANTS; s = scene_porte(k * k * (3 - 2 * k), int(90 * Q)); x0, y0, x1, y1 = PORTE; r = s.render; r.use_border = True; r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / LL, x1 / LL, 1 - y1 / LH, 1 - y0 / LH; rendre(O / 'porte.tmp.png')
    i = np.asarray(Image.open(O / 'porte.tmp.png').convert('RGBA')).copy(); H = i.shape[0]; q = np.clip((H - np.arange(H)) / 190, 0, 1); i[..., 3] = (255 * q * q * (3 - 2 * q)).astype('u1')[:, None]; Image.fromarray(i).save(O / f'decor-dec_porte_{n:02d}.png'); os.remove(O / 'porte.tmp.png'); print('RENDU', n)   # son reflet se fond dans le sol


if __name__ == '__main__':
    for a in [x for x in sys.argv[1:] if not x.startswith('-')]:
        q, _, v = a.partition(':')
        if q == 'matcap': matcap()
        elif q == 'fond': {'marbre': fond_marbre, 'cuir': fond_cuir, 'grenat': fond_grenat}[v]()
        elif q == 'assemblee': assemblee(int(v or 11))
        elif q == 'sieges': sieges()
        elif q == 'livre': livre()
        elif q == 'porte': porte(int(v) if v else None)
