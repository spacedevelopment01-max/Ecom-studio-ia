"""Les prises en 3D du film de promotion de Clap (« 3 h 12 »), faites avec Blender, gratuit. Modèles et ciels : Poly Haven (CC0) ; le reste est modelé ici.
  ATELIER=<réserve> python scenes3d.py <prise> <sortie> [image de début] [image de fin] [pas] [échelle %] [échantillons]
prises : nuit (la chambre et le réveil), bureau (l'ordinateur s'allume, on plonge dedans), matin (le téléphone), clap (le logo qui claque)"""
import math, os, pathlib, random, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'atelier3d'))
import bpy, numpy as np
from atelier import *
from mathutils import Vector, noise
ICI = pathlib.Path(__file__).resolve().parent; JAUNE, NUIT = '#ffcb2e', '#14193a'
lisse_ = lambda u: (lambda x: x * x * x * (x * (x * 6 - 15) + 10))(max(0, min(1, u)))
def entre(t, cles):
    """des clés [(temps, valeur)…] reliées en douceur ; une valeur peut être un nombre ou un triplet"""
    if t <= cles[0][0]: return cles[0][1]
    for (a, u), (b, v) in zip(cles, cles[1:]):
        if t <= b:
            k = lisse_((t - a) / (b - a)); return u + (v - u) * k if not isinstance(u, tuple) else tuple(x + (y - x) * k for x, y in zip(u, v))
    return cles[-1][1]
def objet(nom, me, m=None):
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def brut(o, m):
    """une forme de l'atelier, avec sa matière"""
    o.data.materials.clear(); o.data.materials.append(m); return o
def emission(nom, c=None, force=1.0, image=None, couleur=None):
    """une matière qui éclaire : une couleur, ou une image (l'écran)"""
    m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); s = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], s.inputs[0]); e.inputs[1].default_value = force
    if image: i = t.nodes.new('ShaderNodeTexImage'); i.image = image if not isinstance(image, (str, pathlib.Path)) else bpy.data.images.load(str(image)); i.extension = 'EXTEND'; t.links.new(i.outputs[0], e.inputs[0])
    else: e.inputs[0].default_value = (*lin(c), 1)
    m['e'] = e.name; return m
def rgler(m, force): m.node_tree.nodes[m['e']].inputs[1].default_value = force
def panneau(l, h, m, r=0.0):
    """un rectangle à plat (dans le plan x, z), face vers -y, avec ses coordonnées d'image"""
    me = bpy.data.meshes.new('pan'); pts = [(-l / 2, 0, -h / 2), (l / 2, 0, -h / 2), (l / 2, 0, h / 2), (-l / 2, 0, h / 2)]
    if r:
        pts = []
        for cx, cz, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)):
            for k in range(13): a = R(a0 + 90 * k / 12); pts.append((cx + r * math.cos(a), 0, cz + r * math.sin(a)))
    me.from_pydata(pts, [], [list(range(len(pts)))]); u = me.uv_layers.new()
    for q in me.loops: v = me.vertices[q.vertex_index].co; u.data[q.index].uv = (v.x / l + .5, v.z / h + .5)
    return objet('pan', me, m)
def arrondi(l, p, h, r, biseau=0.02, m=None, seg=4):
    """une dalle aux coins ronds, posée à plat : largeur, profondeur, épaisseur, rayon des coins"""
    pts = []
    for cx, cy, a0 in ((l / 2 - r, p / 2 - r, 0), (-l / 2 + r, p / 2 - r, 90), (-l / 2 + r, -p / 2 + r, 180), (l / 2 - r, -p / 2 + r, 270)):
        for k in range(11): a = R(a0 + 90 * k / 10); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    n = len(pts); V = [(x, y, 0) for x, y in pts] + [(x, y, h) for x, y in pts]; F = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)]
    me = bpy.data.meshes.new('arr'); me.from_pydata(V, [], F); o = objet('arr', me, m); b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(50)
    for f in me.polygons: f.use_smooth = True
    bpy.context.view_layer.objects.active = o
    try: o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=R(35)); o.select_set(False)
    except Exception: pass
    return o
def attacher(enfants, parent):
    for e in enfants: e.parent = parent
def vide(x=0, y=0, z=0, rx=0, ry=0, rz=0):
    o = bpy.data.objects.new('vide', None); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), R(rz)); return o

# ---------- le réveil : un bloc arrondi, tendu de tissu, ses chiffres allumés derrière ----------
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
def chiffre(c, h, m):
    l, e, j = h * .52, h * .105, h * .018; O = []
    def barre(x, z, lg, vert):
        a, b = lg / 2 - j, e / 2; P = [(-a, 0), (-a + b, b), (a - b, b), (a, 0), (a - b, -b), (-a + b, -b)]; P = [(q, p) if vert else (p, q) for p, q in P]
        me = bpy.data.meshes.new('seg'); me.from_pydata([(x + p, 0, z + q) for p, q in P], [], [list(range(6))]); O.append(objet('seg', me, m))
    for s in SEG[c]: barre(*{'a': (0, h / 2, l, 0), 'g': (0, 0, l, 0), 'd': (0, -h / 2, l, 0), 'f': (-l / 2, h / 4, h / 2, 1), 'b': (l / 2, h / 4, h / 2, 1), 'e': (-l / 2, -h / 4, h / 2, 1), 'c': (l / 2, -h / 4, h / 2, 1)}[s])
    return O
def reveil(heure, h=0.62, force=7.0, couleur=JAUNE):
    """le réveil complet ; rend (le parent, {heure: objets})"""
    p = vide(); corps = arrondi(3.1, 1.05, 1.25, .30, .10, matiere('coque', '#e9e6e0', .55, bosse=(260, .10))); f = panneau(2.86, 1.02, matiere('verre-noir', '#050608', .08, vernis=1), .16); f.location = (0, -.529, .625); O = [corps, f]; H = {}
    m = emission('led', couleur, force)
    for t in heure:
        L = []; x = -(.56 * 3 + .30) / 2 - .0
        for c in t:
            if c == ':':
                for z in (-.13, .13): b = brut(boule(.040, 24), m); b.location = (x - .13, 0, z); L.append(b)
                x += .30; continue
            G = chiffre(c, h, m)
            for q in G: q.location.x += x
            L += G; x += .56
        for q in L: q.location.y -= .536; q.location.z += .625
        H[t] = L; O += L
    attacher(O, p); return p, H, m

# ---------- l'ordinateur portable et le téléphone ----------
def ordinateur(image, ouverture=108, touches=None):
    """un portable fin, en métal sombre : rend (parent, matière de l'écran). L'écran fait 3,02 x 1,888 (16/10)"""
    p = vide(); alu = matiere('alu', '#5d6066', .34, metal=1.0, bosse=(900, .05)); noir = matiere('touche', '#0b0c0f', .55); fond = matiere('puits', '#1b1c20', .6)
    base = arrondi(3.16, 2.2, .085, .14, .022, alu); base.location = (0, 0, .03); O = [base]; puits = arrondi(2.74, 1.02, .012, .05, .004, fond); puits.location = (0, .42, .1085); O.append(puits)
    T = bpy.data.meshes.new('touches'); V, F = [], []; rang = [(14, .70, .085), (14, .70, .165), (14, .70, .165), (13, .72, .165), (12, .74, .165)]
    y = .885
    for i in range(6):
        ph = .10 if i == 0 else .15; y -= ph / 2 if i == 0 else 0; n = [14, 14, 14, 13, 12, 9][i]; L = 2.66; w = L / n; x = -L / 2
        for k in range(n):
            q = w
            if i == 5: q = [.19, .19, .19, .24, 1.03, .24, .19, .19, .20][k]
            a, b = x + .012, x + q - .012; x += q; v = len(V); z0, z1 = .118, .134
            V += [(a, y - ph / 2, z0), (b, y - ph / 2, z0), (b, y + ph / 2, z0), (a, y + ph / 2, z0), (a + .006, y - ph / 2 + .006, z1), (b - .006, y - ph / 2 + .006, z1), (b - .006, y + ph / 2 - .006, z1), (a + .006, y + ph / 2 - .006, z1)]
            F += [[v + 4, v + 5, v + 6, v + 7]] + [[v + e, v + (e + 1) % 4, v + (e + 1) % 4 + 4, v + e + 4] for e in range(4)]
        y -= ph / 2 + .168 / 2 + .008 if i == 0 else .170
    if touches is None: T.from_pydata(V, [], F); O.append(objet('touches', T, noir))
    else:
        for k in range(len(V) // 8): m_ = bpy.data.meshes.new('t'); m_.from_pydata(V[8 * k:8 * k + 8], [], [[4, 5, 6, 7]] + [[e, (e + 1) % 4, (e + 1) % 4 + 4, e + 4] for e in range(4)]); touches.append(objet('t', m_, noir))
        O += touches
    pave = arrondi(1.18, .74, .004, .05, .002, matiere('pave', '#54575d', .28, metal=1.0)); pave.location = (0, -.60, .1135); O.append(pave)
    ch = vide(0, 1.06, .10, rx=-(ouverture - 90)); dos = arrondi(3.16, 2.06, .055, .13, .018, alu); dos.rotation_euler.x = R(90); dos.location = (0, .055, 1.035); vitre = panneau(3.12, 2.01, matiere('bord', '#040506', .12, vernis=.6), .11); vitre.location = (0, -.0025, 1.035)
    m = emission('ecran', image=image) if image else emission('ecran', '#0a0e24'); e = panneau(3.02, 1.888, m, .045); e.location = (0, -.005, 1.045); attacher([dos, vitre, e], ch); ch.parent = p; attacher(O, p); return p, m, e
def telephone(image):
    """un téléphone : 0,74 x 1,58 ; sa vitre regarde -y"""
    p = vide(); cadre = arrondi(.76, 1.60, .080, .125, .022, matiere('titane', '#8d8a86', .30, metal=1.0)); cadre.rotation_euler.x = R(90); cadre.location = (0, .040, 0); v = panneau(.735, 1.575, matiere('vitre', '#030304', .05, vernis=1), .112); v.location = (0, -.0412, 0)
    m = emission('tel', image=image) if image else emission('tel', '#000000', 0); e = panneau(.705, 1.545, m, .098); e.location = (0, -.0425, 0); attacher([cadre, v, e], p); return p, m, e
def ville(source='modern_buildings_night', cx=.5, cy=.52, l=.16, flou=26, sortie=None, gain=1.0):
    """la ville au loin, déjà floue comme derrière un grand objectif (des ronds de lumière nets, sans grain à calculer)"""
    f = SP / f'fond-{source}-{int(cx * 1000)}-{int(l * 1000)}-{flou}.exr'
    if not f.exists():
        neuf(16, 16); ambiance(source, 1, 0, '4k'); im = [i for i in bpy.data.images if i.size[0] > 1000][0]; W, H = im.size; A = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[..., :3]; w = int(W * l); h = int(w * 1.9); x0, y0 = int(W * cx - w / 2), int(H * cy - h / 2)
        A = A[max(0, y0):y0 + h, x0:x0 + w]; A = np.minimum(A, 60); q = 3; A = np.kron(A, np.ones((q, q, 1), np.float32)); r = flou; Y, X = np.mgrid[-r:r + 1, -r:r + 1]; D = np.hypot(X, Y); N = np.clip(r + .5 - D, 0, 1) * (1 + .35 * np.clip((D - r * .72) / (r * .28), 0, 1)); N /= N.sum()
        s = [A.shape[0] + 2 * r, A.shape[1] + 2 * r]; B = np.stack([np.fft.irfft2(np.fft.rfft2(np.pad(A[..., c], r, mode='edge'), s) * np.fft.rfft2(N, s), s)[2 * r:2 * r + A.shape[0] - 2 * r + 2 * r, 2 * r:2 * r + A.shape[1]] for c in range(3)], -1).astype(np.float32)
        B = np.clip(B, 0, None); h2, w2 = B.shape[:2]; o = bpy.data.images.new('flou', w2, h2, float_buffer=True, alpha=False); P = np.ones((h2, w2, 4), np.float32); P[..., :3] = B; o.pixels = P.ravel(); o.filepath_raw = str(f); o.file_format = 'OPEN_EXR'; o.save()
    return f

# ---------- la chambre : la même la nuit et le matin (1 unité = 10 cm) ----------
BUREAU_Y, BUREAU_Z, SOL = 13.0, 1.9, -5.0
def rideau(l, h, x, y, z, m, plis=9, graine=0, ampl=.20):
    """un voilage qui tombe en plis"""
    nx, nz = 220, 24; V, F = [], []
    for j in range(nz + 1):
        t = j / nz
        for i in range(nx + 1):
            u = i / nx; q = noise.noise((u * 3.1 + graine, t * .8, graine)) * .8; V.append((x + (u - .5) * l + .06 * math.sin(u * plis * 6.283 * 2 + q * 3), y + ampl * (.65 + .35 * t) * math.sin(u * plis * 6.283 + q * 4) + .10 * q, z + (1 - t) * h))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('rideau'); me.from_pydata(V, [], F)
    for f in me.polygons: f.use_smooth = True
    return objet('rideau', me, m)
def voile(c, opaque=.5):
    m = bpy.data.materials.new('voile'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); s = t.nodes.new('ShaderNodeOutputMaterial'); a = t.nodes.new('ShaderNodeBsdfTranslucent'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); p = t.nodes.new('ShaderNodeBsdfTransparent'); x = t.nodes.new('ShaderNodeMixShader'); z = t.nodes.new('ShaderNodeMixShader')
    for q in (a, d): q.inputs[0].default_value = (*lin(c), 1)
    x.inputs[0].default_value = .45; t.links.new(a.outputs[0], x.inputs[1]); t.links.new(d.outputs[0], x.inputs[2]); z.inputs[0].default_value = opaque; t.links.new(p.outputs[0], z.inputs[1]); t.links.new(x.outputs[0], z.inputs[2]); t.links.new(z.outputs[0], s.inputs[0]); return m
def ville_peinte(f, matin=False, l=900, h=1200):
    """la ville au loin, vue par un grand objectif : ciel, silhouettes d'immeubles, ronds de lumière (dessinée ici, aucun lieu réel)"""
    rng = np.random.default_rng(12); Y, X = np.mgrid[0:h, 0:l].astype(np.float32); v = Y / h; A = np.zeros((h, l, 3), np.float32)   # v = 0 en bas
    c = lambda s: np.array(lin(s), np.float32)
    bas, haut = (c('#ffcf9c') * 1.5, c('#8fb6dd') * .9) if matin else (c('#2a3f78') * .55, c('#070b1f') * .5); k = np.clip((v - .30) / .6, 0, 1)[..., None] ** .8; A[:] = bas * (1 - k) + haut * k
    x = 0
    for plan_, (hm, col) in enumerate(((.50, '#1a2850'), (.40, '#101a3a'), (.28, '#090f26')) if not matin else ((.50, '#c9a58d'), (.40, '#a18a86'), (.28, '#6d6671'))):
        x = -40
        while x < l:
            w = int(rng.integers(60, 150)); H = int(h * (hm + rng.uniform(-.10, .10))); a = np.clip((H - Y) / 16 + .5, 0, 1) * np.clip((X - x) / 10, 0, 1) * np.clip((x + w - X) / 10, 0, 1); A = A * (1 - a[..., None]) + c(col) * (.6 if not matin else 1.0) * a[..., None]; x += w - 14
    if not matin:
        for i in range(230):
            r = float(rng.choice([7, 9, 12, 15, 20], p=[.3, .3, .2, .15, .05])); px_, py = rng.uniform(0, l), h * (.03 + .46 * rng.beta(1.3, 1.6)); t = [('#ffb45a', .5), ('#ffd9a0', .28), ('#9fc4ff', .12), ('#ff6a4a', .06), ('#7ce0d0', .04)]; co = c(rng.choice([q[0] for q in t], p=[q[1] for q in t])); D = np.hypot(X - px_, Y - py); m_ = np.clip(r - D + .5, 0, 1) * (.75 + .5 * np.clip((D - r * .7) / (r * .3), 0, 1)); A += m_[..., None] * co * float(rng.uniform(.35, 1.7))
    im = bpy.data.images.new('ville', l, h, float_buffer=True, alpha=False); P = np.ones((h, l, 4), np.float32); P[..., :3] = A; im.pixels = P.ravel(); im.pack(); return im
def chambre(matin=False, heure=('03:12',), ecran=None, tel=None, touches=None, devant=True):
    s = bpy.context.scene; O = {}
    mur = matiere('mur', '#c9ccd4', .9, bosse=(14, .10)); laque = matiere('laque', '#e6e4e0', .32, vernis=.35, bosse=(300, .02)); metal = matiere('metal', '#1b1c22', .35, metal=1.0); blanc = matiere('chassis', '#dfe1e6', .4)
    # la fenêtre : un mur percé, un cadre fin, la ville derrière, un voilage de chaque côté
    fx, fl, fz, fh, my = .9, 9.0, 2.6, 22.0, BUREAU_Y + 3.4
    for l, h, x, z in ((30, 30, fx - fl / 2 - 15, 8), (30, 30, fx + fl / 2 + 15, 8), (fl, 8, fx, fz - 4), (fl, 8, fx, fz + fh + 4)): b = boite(l, .8, h, .03); poser(b, x, my + .4, z, m=mur)
    for x in (fx - fl / 2, fx + .2, fx + fl / 2): poser(boite(.20 if x == fx + .2 else .3, .3, fh, .03), x, my + .5, fz + fh / 2, m=metal)
    for z in (fz, fz + fh): poser(boite(fl, .3, .3, .03), fx, my + .5, z, m=metal)
    O['ville'] = emission('ville', image=ville_peinte(None, matin), force=2.6 if matin else 2.1); v = panneau(27, 36, O['ville']); v.location = (fx, my + 17, 12.5); v.visible_shadow = False; v.visible_diffuse = False
    vm = voile('#eef1f8', .62); rideau(4.4, 26, fx - fl / 2 - .3, my - .55, -.6, vm, 8, 1); rideau(3.4, 26, fx + fl / 2 + .5, my - .55, -.6, vm, 6, 5)
    # le bureau, et ce qu'il porte
    poser(boite(15, 6.2, .28, .05), 1.2, BUREAU_Y + .35, BUREAU_Z - .14, m=laque)
    p, e, o = ordinateur(ecran, 106, touches); p.location = (0, BUREAU_Y - .6, BUREAU_Z); O['ecran'], O['portable'] = e, p
    for x, l in ((-4.6, 3.0), (6.9, 3.0)):   # deux caissons à tiroirs, sous le plateau
        poser(boite(l, 5.6, 6.6, .05), x, BUREAU_Y + .5, BUREAU_Z - .28 - 3.3, m=laque)
        for k in range(3): poser(boite(l - .16, .12, 2.05, .04), x, BUREAU_Y - 2.34, BUREAU_Z - 1.45 - k * 2.16, m=laque); poser(boite(1.0, .10, .09, .02), x, BUREAU_Y - 2.46, BUREAU_Z - .75 - k * 2.16, m=metal)
    poser(boite(60, 50, .4, 0), 0, 4, SOL - .2, m=matiere('sol', '#8f929b', .42, bosse=(3, .25)))
    # le lit, à gauche : une couette blanche froissée, personne n'est montré
    nx, ny = 150, 130; V, F = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = -15 + 12.2 * i / nx, 1.6 + 12 * j / ny; b = max(0, (x + 4.0) / 1.2); z = .15 + .55 * noise.noise((x * .33, y * .28, 2)) + .16 * abs(noise.noise((x * .9 + y * .35, y * .5, 7))) + .05 * noise.noise((x * 3, y * 2.2, 1)) - b * b * 1.9; V.append((x + .12 * noise.noise((y, z, 3)) * b, y, max(z, SOL + 1)))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('couette'); me.from_pydata(V, [], F)
    for f in me.polygons: f.use_smooth = True
    objet('couette', me, matiere('coton', '#dfe3ec', .95, bosse=(60, .12)))
    try: O['plante'] = modele('potted_plant_04', '1k', 3.5, BUREAU_Y + .9, BUREAU_Z, rz=40, e=10)
    except Exception as x: print('plante', x)
    jaune = matiere('tasse', '#ffc21a', .3, vernis=.6)
    for lieu in ((2.35, BUREAU_Y - 1.2, BUREAU_Z),) + (((-.02, .62, 0),) if devant else ()): poser(brut(tourner([(0, .0), (.36, .0), (.40, .05), (.41, .88), (.385, .90), (.36, .86), (.35, .10), (0, .08)]), jaune), *lieu)
    if not devant: return O
    # la table de nuit, au premier plan : le réveil, le téléphone sur son socle, un verre d'eau
    poser(boite(9, 4.6, .30, .06), .2, -.3, -.15, m=laque)
    r, H, led = reveil(heure, force=1.5 if matin else 2.4); r.scale = (.52,) * 3; r.location = (-.62, -.25, 0); r.rotation_euler.z = R(-7); O['reveil'], O['heures'], O['led'] = r, H, led
    t, em, eo = telephone(tel); t.scale = (.92,) * 3; t.rotation_euler = (R(-13), 0, R(11)); t.location = (.92, -.45, .865); O['tel'], O['tel_o'] = em, t
    so = arrondi(.86, .80, .10, .2, .03, matiere('socle', '#26272d', .4)); so.location = (.94, -.42, 0); so.rotation_euler.z = R(11); q = arrondi(.62, 1.0, .07, .16, .03, matiere('socle2', '#26272d', .4)); q.rotation_euler = (R(90 - 13), 0, R(11)); q.location = (.885, -.27, .60)
    return O
def reglage(l=1080, h=1920, ech=24, expo=0.0, pc=100):
    s = neuf(l, h, 96, False, 'AgX', 'AgX - Punchy', expo); s.cycles.samples = ech; s.cycles.adaptive_min_samples = 8; s.cycles.adaptive_threshold = .05; s.render.resolution_percentage = pc; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 2; s.cycles.transparent_max_bounces = 6; s.cycles.use_light_tree = True; s.cycles.sample_clamp_indirect = 3; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; s.cycles.denoising_prefilter = 'ACCURATE'; s.render.fps = 30; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 96; s.render.use_motion_blur = False; return s
def viser(c, pos, vers, focale=50, net=None, ouverture=2.0):
    c.location = pos; c.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = focale
    if net is not None: c.data.dof.use_dof = True; c.data.dof.focus_distance = net; c.data.dof.aperture_fstop = ouverture / 10   # 1 unité = 10 cm
def lune(force=1.0):
    """la lumière de la nuit : la lune par la fenêtre, le ciel, et un peu de lumière douce de notre côté pour qu'on lise les objets sur un téléphone"""
    l = bpy.data.lights.new('lune', 'SUN'); l.energy = 1.5 * force; l.angle = R(1.2); l.color = lin('#a9c2ff'); o = bpy.data.objects.new('lune', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((-.28, -1, -.52)).to_track_quat('-Z', 'Y').to_euler()
    aire(.9, BUREAU_Y + 3.0, 9, 420 * force, 8, '#86a4ff', (.4, 2, 0), taille_y=11); aire(-6, -7, 6, 90 * force, 5, '#5673c8', (0, 2, .5)); aire(5, -4.5, 3.4, 16 * force, 1.6, '#ffb765', (.4, 0, .4)); aire(2, 5, 9, 150 * force, 6, '#5c7bd6', (0, BUREAU_Y, BUREAU_Z))
def suivre(m, dossier):
    """l'écran lit une suite d'images : rend une fonction (numéro) ; hors de la suite, la première ou la dernière"""
    L = sorted(dossier.glob('*.png')); n = [x for x in m.node_tree.nodes if x.type == 'TEX_IMAGE'][0]
    def f(i): n.image.filepath = str(L[max(0, min(len(L) - 1, i))]); n.image.reload()
    return f
def pose(o, x, y, z, e=1.0, rz=0.0, rx=0.0): o.location = (x, y, z); o.scale = (e, e, e); o.rotation_euler = (R(rx), 0, R(rz))
def soir(w=.10):
    n = bpy.context.scene.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*lin('#1b2a5c'), 1); n.inputs[1].default_value = w; lune()
def lueur_ecran(w=60): return aire(0, BUREAU_Y - 1.2, BUREAU_Z + 1.4, w, 2.6, '#8fa8ff', (0, BUREAU_Y - 6, BUREAU_Z - .4), taille_y=1.6)
def transparente(nom, image, force=1.0):
    m = emission(nom, image=image, force=force); t = m.node_tree; i = [x for x in t.nodes if x.type == 'TEX_IMAGE'][0]; e = t.nodes[m['e']]; p = t.nodes.new('ShaderNodeBsdfTransparent'); x = t.nodes.new('ShaderNodeMixShader'); s = [q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'][0]
    t.links.new(i.outputs[1], x.inputs[0]); t.links.new(p.outputs[0], x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], s.inputs[0]); return m
def cadre_fin(l, h, r, e, m):
    """un liseré : le bord fin d'un calque"""
    def tour(l, h, r):
        P = []
        for cx, cz, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)): P += [(cx + r * math.cos(R(a0 + 90 * k / 10)), 0, cz + r * math.sin(R(a0 + 90 * k / 10))) for k in range(11)]
        return P
    a, b = tour(l, h, r), tour(l + 2 * e, h + 2 * e, r + e); n = len(a); me = bpy.data.meshes.new('liser'); me.from_pydata(a + b, [], [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)]); return objet('liser', me, m)
rebond = lambda x, k=7, w=10: 0 if x <= 0 else 1 - math.exp(-k * x) * math.cos(w * x)
ARRIVEE = ((.95, BUREAU_Y - 7.4, 4.15), (.10, BUREAU_Y - .2, 4.05))   # d'où l'on regarde le bureau, et ce qu'on vise
def nuit():
    """le réveil, puis l'ordinateur qui s'allume seul au fond : la mise au point passe de l'un à l'autre, et on s'approche du bureau"""
    O = chambre(False, ('03:12',), sorted((IMG / 'logo').glob('*.png'))[0]); soir(); lum = lueur_ecran(0); c = camera(0, -6, 1.6); im = suivre(O['ecran'], IMG / 'logo')
    def a(t):
        pos = entre(t, [(0, (-.40, -5.1, 1.00)), (T_ALLUME - .3, (-.30, -4.7, 1.08)), (T_ALLUME + 2.6, ARRIVEE[0])]); vers = entre(t, [(0, (-.30, 0, 1.18)), (T_ALLUME - .3, (-.20, 0, 1.26)), (T_ALLUME + 2.1, ARRIVEE[1])]); z = BUREAU_Y - .3 - pos[1]
        viser(c, pos, vers, 50, entre(t, [(0, -.5 - pos[1]), (T_ALLUME - .1, -.5 - pos[1]), (T_ALLUME + .75, z)]), entre(t, [(0, 1.5), (T_ALLUME, 1.6), (T_ALLUME + 2.2, 2.6)]))
        im(round((t - T_ALLUME) * 30)); rgler(O['ecran'], 0 if t < T_ALLUME else 1.5); lum.data.energy = 0 if t < T_ALLUME else 60 * min(1, (t - T_ALLUME) * 5)
    return a
def cherche():
    """des dizaines d'histoires sortent de l'écran et tournent au-dessus du bureau ; une seule vient vers nous"""
    O = chambre(False, ecran=sorted((IMG / 'histoire').glob('*.png'))[0], devant=False); soir(); lueur_ecran(); c = camera(0, -6, 1.6); C = []; L = sorted(CARTES.glob('*.jpg'))[1:]; rng = random.Random(5); N = 34; bl = emission('bl', '#ffffff', .55)
    for i in range(N):
        k = i % len(L); p = panneau(1.0, 1.778, emission(f'k{i}', image=L[k], force=1.0), .07); q = cadre_fin(1.0, 1.778, .07, .014, bl); q.parent = p; C.append((p, rng.uniform(0, 6.283), rng.uniform(-1, 1), rng.uniform(2.0, 3.3), rng.uniform(.55, .8)))
    el = panneau(1.0, 1.778, emission('elue', image=CARTES / '00-phare.jpg', force=1.15), .07); q = cadre_fin(1.0, 1.778, .07, .018, emission('ja', JAUNE, 1.6)); q.parent = el; dep = (0, BUREAU_Y + .35, BUREAU_Z + 1.2)
    def a(t):
        pos = tuple(x + d * lisse_(t / 2.6) for x, d in zip(ARRIVEE[0], (-.9, .7, .35))); viser(c, pos, ARRIVEE[1], 50, entre(t, [(0, 7.0), (.9, 6.6), (1.75, 3.3)]), 2.4)
        for i, (p, a0, h, ra, e) in enumerate(C):
            u = t + .25 - i * .018; k = 1 - (1 - max(0, min(1, u / .9))) ** 3; an = a0 + 1.05 * t + .5 * (1 - k); x, y, z = ra * 1.05 * math.cos(an), BUREAU_Y - 1.3 + ra * .80 * math.sin(an), 5.9 + h * 2.3; av = max(0, -math.sin(an) - .15) * max(0, 1 - abs(x) / 2.6); z = z + av * 4.2 if z > 5.4 else z - av * 2.2; q = [d + (b - d) * k for d, b in zip(dep, (x, y, z))]; pose(p, *q, e=max(.001, e * k), rz=-14 * math.cos(an))
        k = 1 - (1 - max(0, min(1, (t - .15) / .9))) ** 3; v = lisse_((t - .75) / .95); m = Vector((.3, BUREAU_Y - 1.0, 5.6)); d = Vector(pos) + (Vector(ARRIVEE[1]) - Vector(pos)).normalized() * 3.15; b = Vector(dep).lerp(m, k).lerp(d, v); pose(el, *b, e=max(.001, .8 * k + .22 * v), rz=(1 - v) * -20 - 6 * v)
    return a
def verifie():
    """la fiche de l'histoire, de tout près : deux sources, deux coches qui tombent"""
    O = chambre(False, ecran=sorted((IMG / 'verif').glob('*.png'))[0], devant=False); soir(); lueur_ecran(); c = camera(0, -6, 1.6); cx, cy, cz = -.1, BUREAU_Y - 3.0, 4.3
    m = matiere('fiche', '#ffffff', .5); t_ = m.node_tree; i = t_.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(IMG / 'fiche.png')); i.extension = 'EXTEND'; b = t_.nodes['Principled BSDF']; t_.links.new(i.outputs[0], b.inputs['Base Color']); t_.links.new(i.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .62
    p = vide(cx, cy, cz); f = panneau(2.4, 3.2, m, .10); dos = arrondi(2.4, 3.2, .03, .10, .01, matiere('tr', '#f2efe8', .5)); dos.rotation_euler.x = R(90); dos.location = (0, .032, 0); attacher([f, dos], p); aire(-2.6, cy - 3, 6.2, 70, 2, '#fff2dc', (cx, cy, cz)); K = []
    for z in (-.932, -1.344):
        q = vide(.86, -.06, z); d = brut(cylindre(.15, .06, .018, 64), matiere('vert', '#12c46f', .3, vernis=.6, emission=.45)); d.rotation_euler.x = R(90); co = bpy.data.meshes.new('co'); w = .030; A, B, C_ = (-.075, .0), (-.02, -.058), (.085, .062)
        P = [(A[0], A[1] + w), (A[0] - w * .8, A[1] + .004), (B[0], B[1] - w * 1.25), (C_[0] + w * .8, C_[1]), (C_[0], C_[1] + w * .8), (B[0], B[1] + w * .9)]; co.from_pydata([(x, -.034, y) for x, y in P], [], [[0, 1, 2, 5], [5, 2, 3, 4]]); e = objet('co', co, emission('blc', '#ffffff', .9)); attacher([d, e], q); q.parent = p; K.append((q, z))
    def a(t):
        k = lisse_(t / 1.5); pos = (cx + .95 - .75 * k, cy - 3.7 + .3 * k, cz + .15 - .95 * k); viser(c, pos, (cx + .10, cy, cz + .10 - .95 * k), 50, (Vector((cx + .2, cy, cz - .4)) - Vector(pos)).length, 2.0); p.rotation_euler = (R(-3), 0, R(-9 + 7 * k)); p.location.z = cz + .04 * math.sin(t * 1.6)
        for (q, z), d in zip(K, COCHES):
            u = (t - d) / .16; q.location = (.86, -.06 - 1.6 * (1 - min(1, max(0, u))) ** 2, z); q.scale = ((.001,) * 3 if u <= 0 else (1 + .5 * (1 - min(1, u)),) * 3)
    return a
def ecrit():
    """les touches s'enfoncent toutes seules, et le texte s'écrit à l'écran"""
    T = []; O = chambre(False, ecran=sorted((IMG / 'ecrit').glob('*.png'))[0], touches=T, devant=False); soir(); lueur_ecran(34); c = camera(0, -6, 1.6); im = suivre(O['ecran'], IMG / 'ecrit'); rng = random.Random(3); F = [(i * .066 + rng.uniform(-.012, .012), rng.choice(range(16, 66))) for i in range(40)]; puits = bpy.data.materials['puits'].node_tree.nodes['Principled BSDF']; puits.inputs['Emission Color'].default_value = (*lin('#9fb9ff'), 1); puits.inputs['Emission Strength'].default_value = 1.1
    aire(-2.4, BUREAU_Y - .6, BUREAU_Z + 1.1, 9, .7, '#ffcf6e', (0, BUREAU_Y - .5, BUREAU_Z)); rgler(O['ecran'], 1.25)
    def a(t):
        k = t / 1.4; pos = (-1.0 + .45 * k, BUREAU_Y - 1.95 + .12 * k, BUREAU_Z + .86 + .12 * k); viser(c, pos, (-.22 + .14 * k, BUREAU_Y + .1, BUREAU_Z + .50), 27, entre(t, [(0, 1.35), (.45, 1.5), (1.0, 2.5)]), 2.0); im(round(t * 30))
        for o in T: o.location.z = 0
        for d, i in F:
            u = t - d
            if 0 <= u < .13 and i < len(T): T[i].location.z = -.030 * math.sin(math.pi * min(1, u / .13)) ** .6
    return a
def raconte():
    """la phrase devient une voix : les barres suivent le vrai son du conteur de la vidéo"""
    O = chambre(False, ecran=sorted((IMG / 'voix').glob('*.png'))[0], devant=False); soir(); lueur_ecran(40); c = camera(0, -6, 1.6); E = np.load(SP / 'pub' / 'voix.npy'); N = 37; m = matiere('voix', '#ffb400', .25, vernis=.8, emission=.75); B = []
    for i in range(N): B.append([brut(cylindre(.055, 1, 0, 24), m), brut(boule(.055, 24), m), brut(boule(.055, 24), m)])
    def a(t):
        k = lisse_(t / 3.4); an = R(-24 + 40 * k); d = 6.0 - .5 * k; pos = (d * math.sin(an) * .9, BUREAU_Y - 2.0 - d * math.cos(an), BUREAU_Z + 1.35 + .5 * k); viser(c, pos, (0, BUREAU_Y - 1.6, BUREAU_Z + 1.95), 50, (Vector((0, BUREAU_Y - 2.5, BUREAU_Z + 1.6)) - Vector(pos)).length, 2.0)
        for i, o in enumerate(B):
            j = abs(i - N // 2); f = max(0, min(len(E) - 1, round((t - T_VOIX - j * .018) * 60))); b = (j * .16) % 5; g = float(E[f, int(b)] * (1 - b % 1) + E[f, int(b) + 1] * (b % 1)) * (.62 + .38 * math.sin(i * 2.4 + 1) * math.cos(i * 1.1)); h = .05 + 2.7 * max(0, g) ** 1.35 * math.exp(-(j / 12) ** 2) * (1 if T_VOIX + j * .018 < t < T_VOIX + 2.12 else 0) + .10 * (1 + math.sin(t * 5 - j * .55)) * min(1, t * 2); an_ = R((i - N // 2) * 3.4); q = (3.4 * math.sin(an_), BUREAU_Y + .9 - 3.4 * math.cos(an_), BUREAU_Z + 1.75); o[0].scale = (1, 1, h); o[0].location = q; o[1].location = (q[0], q[1], q[2] + h / 2); o[2].location = (q[0], q[1], q[2] - h / 2)
    return a
def monte():
    """la vidéo s'assemble au-dessus du bureau, calque après calque ; puis on entre dedans"""
    O = chambre(False, ecran=sorted((IMG / 'monte').glob('*.png'))[0], devant=False); soir(); lueur_ecran(40); c = camera(0, -6, 1.6); l, h = 2.25, 4.0; Z = BUREAU_Z + 3.0; Y = BUREAU_Y - 2.4; G = []; bl = emission('bl', '#dfe8ff', .8)
    for i, n in enumerate(('ciel', 'lune', 'mer', 'phare', 'titre', 'sous-titre')): p = panneau(l, h, transparente(n, SP / 'pub' / 'calques' / f'{n}.png', 1.0), .0 if n != 'ciel' else .0); q = cadre_fin(l, h, .02, .012, bl); q.parent = p; G.append((p, i))
    def a(t):
        serre = lisse_((t - T_SERRE) / .2); e = 1.02 * (1 - serre) + .004; k = lisse_((t - T_SERRE + .02) / .8); k0 = min(1, t / T_SERRE); an = R((-46 + 10 * k0) * (1 - k)); d = (8.3 - .9 * k0) * (1 - k) + (l / .72) * k; cen = Vector((0, Y, Z)); cen.x += .25 * (1 - k); pos = cen + Vector((math.sin(an) * d, -math.cos(an) * d, (1.0 - .2 * k0) * (1 - k))); viser(c, pos, cen, 50, (d if k > .02 else d - .4), 3.2 + 6 * k)
        for p, i in G:
            u = t - .6 - i * T_CALQUE; b = rebond(u, 8, 12) if u > 0 else 0; p.location = (0, Y - (i - 2.5) * e, Z + 5.5 * (1 - min(1, max(0, u / .22))) ** 2 + .0); p.hide_render = u <= 0; p.children[0].hide_render = u <= 0 or serre > .9; p.rotation_euler.x = R(10 * (1 - b)) if u > 0 else 0
    return a
def matin():
    """le lendemain : la même table de nuit au soleil, et le téléphone s'allume avec la vidéo en ligne"""
    ecr = sorted(TEL.glob('*.png')); O = chambre(True, ('07:30',), None, ecr[0] if ecr else None); rgler(O['ecran'], 0); w = bpy.context.scene.world.node_tree.nodes['Background']; w.inputs[0].default_value = (*lin('#cfe0ff'), 1); w.inputs[1].default_value = .75
    so = bpy.data.lights.new('soleil', 'SUN'); so.energy = 13; so.angle = R(1.6); so.color = lin('#ffc98c'); s_ = bpy.data.objects.new('soleil', so); bpy.context.scene.collection.objects.link(s_); s_.rotation_euler = Vector((-3.4, -13, -5.2)).to_track_quat('-Z', 'Y').to_euler(); aire(-6, -6, 5, 190, 5, '#ffeedd', (0, 0, .8))
    c = camera(0, -6, 1.6); im = O['tel'].node_tree
    def a(t):
        pos = entre(t, [(0, (-.55, -5.6, 1.35)), (1.5, (.45, -3.9, 1.12)), (4.6, (.74, -2.75, 1.0))]); vers = entre(t, [(0, (-.30, 0, .95)), (1.5, (.74, -.3, .90)), (4.6, (.92, -.45, .88))]); viser(c, pos, vers, 50, (Vector((.92, -.5, .9)) - Vector(pos)).length, 2.0)
        n = max(0, int(round((t - T_TEL) * 30)))
        if ecr: q = im.nodes[[n_.name for n_ in im.nodes if n_.type == 'TEX_IMAGE'][0]]; q.image.filepath = str(ecr[min(n, len(ecr) - 1)]); q.image.reload()
        rgler(O['tel'], 0 if t < T_TEL else 2.3)
    return a
def clap():
    """le clap de Clap, en volume, sur son jaune : il s'ouvre et il claque"""
    s = bpy.context.scene; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; w = s.world.node_tree.nodes['Background']; w.inputs[0].default_value = (*lin('#ffd978'), 1); w.inputs[1].default_value = .55
    fond = matiere('fond', '#ffb81c', .55); V = [(x, -6 + 0 * k, 0) for k in (0,) for x in (-30, 30)]; pr = [(-14, 0), (3.2, 0)] + [(3.2 + 3 * math.sin(R(a)), 3 - 3 * math.cos(R(a))) for a in range(6, 91, 6)] + [(6.2, 40)]; me = bpy.data.meshes.new('cyclo'); me.from_pydata([(x, y, z) for y, z in pr for x in (-30, 30)], [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pr) - 1)])
    for f in me.polygons: f.use_smooth = True
    objet('cyclo', me, fond); nuit_ = matiere('nuit', '#0b1140', .38, vernis=.25, speculaire=.35); p = vide(0, 0, 0)
    corps = arrondi(3.5, 2.55, .42, .22, .05, nuit_); corps.rotation_euler.x = R(90); corps.location = (0, .21, 1.33); tri = bpy.data.meshes.new('tri'); P = [(-.50, -.66), (.74, 0), (-.50, .66)]; n = 3; tri.from_pydata([(x, 0, z) for x, z in P] + [(x, -.10, z) for x, z in P], [], [[0, 1, 2][::-1], [3, 4, 5]] + [[i, (i + 1) % 3, (i + 1) % 3 + 3, i + 3] for i in range(3)]); tr = objet('tri', tri, matiere('jaune', '#ffc21a', .3, vernis=.6)); tr.location = (-.02, -.215, 1.20); biseauter(tr, .035, 4)
    # les bandes blanches des deux barres : de vraies pièces, coupées en biais
    blanc = matiere('blanc', '#ffffff', .3, vernis=.6)
    def barre(z, parent, haut=.50):
        O = [arrondi(3.5, haut, .44, .10, .04, nuit_)]; O[0].rotation_euler.x = R(90); O[0].location = (1.75, .22, 0)
        for k in range(5):
            x = .30 + k * .61; me = bpy.data.meshes.new('b'); q = [(x, -haut / 2 + .012), (x + .32, -haut / 2 + .012), (x + .32 + .28, haut / 2 - .012), (x + .28, haut / 2 - .012)]; me.from_pydata([(a, -.232, b) for a, b in q] + [(a, .0, b) for a, b in q], [], [[0, 1, 2, 3], [4, 5, 6, 7][::-1]] + [[i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4] for i in range(4)]); O.append(objet('b', me, blanc))
        e = vide(-1.75, 0, z); attacher(O, e); return e
    bas = barre(2.87, p); haut = barre(3.40, p); vis = brut(cylindre(.13, .10, .03, 48), blanc); vis.rotation_euler.x = R(90); vis.location = (.16, -.25, 0); vis.parent = bas; attacher([corps, tr, bas, haut], p)
    aire(-4, -7, 9, 900, 4, '#ffffff', (0, 0, 1.5)); aire(6, -5, 5, 260, 5, '#ffffff', (0, 0, 1.5)); aire(0, -1, 12, 350, 5, '#ffffff', (0, 0, 0)); c = camera(0, -12, 2.4)
    def a(t):
        o = 24 * lisse_(t / .30) if t < T_CLAQUE - .09 else 24 * max(0, 1 - (t - T_CLAQUE + .09) / .09) ** 2; choc = math.exp(-9 * (t - T_CLAQUE)) * math.cos(38 * (t - T_CLAQUE)) if t >= T_CLAQUE else 0; haut.rotation_euler.y = -R(o); g = 1 - (1 - min(1, t / .5)) ** 3; k = min(1, t / 4.8)
        p.location = (0, 0, .02 - .05 * choc); p.rotation_euler = (0, R(1.2 * choc), R(-20 + 14 * g + 7 * k)); viser(c, (0, -9.5 - 2.4 * (1 - g) + .35 * k, 2.2), (0, 0, .12), 50, 9.3, 8.0)
    return a
T_CLAQUE, T_VOIX = .60, 1.05
T_ALLUME, T_TEL, COCHES, T_CALQUE, T_SERRE = 3.15, 1.2, (.60, .90), .30, 2.20; IMG, TEL, CARTES = SP / 'pub' / 'ecrans', SP / 'pub' / 'tel', SP / 'pub' / 'cartes'
PRISES = {'nuit': (nuit, .5), 'cherche': (cherche, .5), 'verifie': (verifie, .4), 'ecrit': (ecrit, .5), 'raconte': (raconte, .5), 'monte': (monte, .5), 'matin': (matin, .55), 'clap': (clap, 0.0)}
if __name__ == '__main__':
    nom, sortie, *r = sys.argv[1:]; d, f, pas = (int(r[0]) if r else 0), (int(r[1]) if len(r) > 1 else 0), (int(r[2]) if len(r) > 2 else 1); pc, ech = (int(r[3]) if len(r) > 3 else 100), (int(r[4]) if len(r) > 4 else 24); D = pathlib.Path(sortie); D.mkdir(parents=True, exist_ok=True)
    fn, expo = PRISES[nom]; s = reglage(ech=ech, expo=expo, pc=pc); anim = fn(); import time
    for i in ([int(x) for x in os.environ['IMAGES'].split(',')] if os.environ.get('IMAGES') else range(d, f + 1, pas)):
        p = D / f'{i:04d}.jpg'
        if p.exists() and p.stat().st_size > 1000 and not os.environ.get('IMAGES'): continue
        t0 = time.time(); anim(i / 30); s.cycles.seed = i; s.render.filepath = str(p) + '.part.jpg'; bpy.ops.render.render(write_still=True); os.replace(str(p) + '.part.jpg', p); print(nom, i, round(time.time() - t0, 1), 's', flush=True)
