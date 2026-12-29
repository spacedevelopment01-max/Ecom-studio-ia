"""Les objets partagés par les petits films de la deuxième série : matières, téléphone-vidéo, portable de Clap, et les quatre métiers (l'idée, le texte, la voix, le montage).
Tout est modelé ici ; aucun bois, aucun style de Clap."""
from film3d import *
import cv2
JA, NU, RO, VE, BC = '#ffbe1a', '#1a2450', '#e0262f', '#1fa35a', '#f3f4f7'; M = {}
MATIERES = {'blanc': lambda: matiere('blanc', '#eef0f4', .30, vernis=.6, bosse=(70, .04)), 'rouge': lambda: matiere('rouge', RO, .28, vernis=.7), 'nuit': lambda: matiere('nuit', NU, .34, vernis=.4, bosse=(90, .05)), 'jaune': lambda: matiere('jaune', JA, .32, vernis=.5, bosse=(90, .05)), 'vert': lambda: matiere('vert', VE, .32, vernis=.5, bosse=(90, .05)), 'acier': lambda: matiere('acier', '#8b93a3', .26, metal=1, bosse=(160, .06)), 'chrome': lambda: matiere('chrome', '#dfe3ea', .10, metal=1), 'or': lambda: matiere('or', '#e6b24a', .20, metal=1), 'cuivre': lambda: matiere('cuivre', '#c9764a', .20, metal=1), 'sombre': lambda: matiere('sombre', '#1b1e27', .42, metal=.5, bosse=(140, .08)), 'noir': lambda: matiere('noir', '#0d0e12', .5), 'papier': lambda: matiere('papier', '#f7f3e6', .7, bosse=(120, .05)), 'gravure': lambda: matiere('gravure', '#fff6dc', .4, emission=.35), 'encre': lambda: matiere('encre', '#1b2140', .5), 'oeil': lambda: matiere('oeil', '#ffffff', .12, vernis=1), 'pupille': lambda: matiere('pupille', '#08090d', .08, vernis=1)}
def ma(n):
    if not isinstance(n, str): return n
    if n not in M: M[n] = MATIERES[n]()
    return M[n]
def lisse_(k): k = max(0, min(1, k)); return k * k * (3 - 2 * k)
def bloc(l, p, h, x, y, z, m, r=.12, b=.04, rx=0, ry=0, rz=0): o = arrondi(l, p, h, min(r, l * .48, p * .48), b, ma(m), 4); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), R(rz)); return o
def tube(r, h, x, y, z, m, rx=0, ry=0, b=.03, c=40, r2=None): o = brut(cylindre(r, h, b, c, r2), ma(m)); o.location = (x, y, z); o.rotation_euler = (R(rx), R(ry), 0); return o
def rond(r, x, y, z, m, c=40): o = brut(boule(r, c), ma(m)); o.location = (x, y, z); return o
def barre(a, b, r, m): a, b = Vector(a), Vector(b); d = b - a; o = brut(cylindre(r, d.length, .0, 12), ma(m)); o.location = (a + b) / 2; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o
def tournee(P, m, c=64): return brut(tourner(P, c), ma(m))
def ecrit(t, taille, m, x=0, y=0, z=0, police='Oswald', ep=.012, biseau=.004, serre=1.0): o = mot(t, police, ep, biseau, taille, serre); o.data.materials.append(ma(m)); o.location = (x, y, z); return o
def doux(o, n=2): s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = n; return o
def fil(P, r, m):
    """un fil souple qui passe par ces points"""
    cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(P) - 1)
    for q, c in zip(sp.bezier_points, P): q.co = c; q.handle_left_type = q.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('fil', cu); bpy.context.collection.objects.link(o); o.data.materials.append(ma(m)); return o
def groupe(O, x=0, y=0, z=0, e=1.0, rx=0, ry=0, rz=0): p = vide(x, y, z, rx, ry, rz); attacher(O, p); p.scale = (e, e, e); return p
def bruit(n, o, g):
    """un nuage de bruit entre 0 et 1, fait de plusieurs grains"""
    r = np.random.default_rng(g); a = np.zeros((n, n), np.float32); f = 1.0
    for k in range(o): m = 3 * 2 ** k + 1; a += cv2.resize(r.random((m, m)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC) * f; f *= .5
    return (a - a.min()) / (a.max() - a.min())
def image_png(im, nom): f = TMP / f'{nom}.png'; (im if isinstance(im, Image.Image) else Image.fromarray(im)).save(f); return f
# ---------------------------------------------------------------- le téléphone et le portable
def tel(nom='film', corps='blanc', image=None):
    """un téléphone bien épais, tenu debout : 2,24 x 4,40 ; son pied est à z = 0. nom = l'écran suivi, ou image = une image fixe qui éclaire vraiment"""
    O = [bloc(2.24, .34, 4.40, 0, 0, 0, corps, .16, .07), bloc(2.10, .05, 4.24, 0, -.165, .08, 'noir', .02, .01)]; e = panneau(2.02, 4.10, emission('tel', image=image, force=1.0) if image else None, .17); e.location = (0, -.196, 2.20); O.append(e)
    if not image: ecran_suivi(nom, e, None, 1.0)
    return groupe(O), e
def cone_fete(e=1.0):
    """un chapeau de fête en carton, à spirale, avec son plumet de papier"""
    n, k = 64, 24; V, F, I = [], [], []
    for i in range(k + 1):
        for j in range(n): a = 2 * math.pi * j / n; r = .52 * (1 - i / k) + .015; V.append((r * math.cos(a), r * math.sin(a), 1.25 * i / k))
    for i in range(k):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)); I.append(int((j / n * 3 + i / k * 2.2) % 1 > .5))
    me = bpy.data.meshes.new('cone'); me.from_pydata(V, [], F); [me.materials.append(ma(c)) for c in ('rouge', 'jaune')]
    for p, q in zip(me.polygons, I): p.material_index = q; p.use_smooth = True
    o = objet('cone', me); O = [o]; r = random.Random(3)
    for j in range(26): a, b = r.uniform(0, 6.28), r.uniform(.15, 1.35); d = Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b))); O.append(barre((0, 0, 1.22), Vector((0, 0, 1.24)) + d * r.uniform(.20, .32), .018, r.choice(('blanc', 'jaune', 'nuit'))))
    O.append(brut(tore(.53, .03), ma('blanc'))); return groupe(O, e=e)
def portable(ouverture=104, nom='portable', reflet='yeux'):
    """le portable de Clap : ses yeux ou son icône sont posés à l'assemblage ; rend (parent, charnière)"""
    p, m, e = ordinateur(None, ouverture); im = Image.new('RGB', (480, 300), '#070a16'); d = ImageDraw.Draw(im); [d.ellipse([x - 52, 92, x + 52, 208], fill='#ffc21f') for x in (150, 330)]; ecran_suivi(nom, e, image_png(im, 'yf'), 1.6); return p, charniere(p)
# ---------------------------------------------------------------- les quatre métiers
def idee(force=3.2):
    """une ampoule allumée"""
    v = tournee([(0, 1.20), (.10, 1.19), (.26, 1.13), (.39, 1.00), (.44, .84), (.42, .68), (.33, .52), (.23, .40), (.19, .30), (.19, .26)], matiere('verre', '#ffcf4a', .10, vernis=1.0, sousp=.15, emission=force), 48); doux(v); c = tournee([(.0, 0), (.09, 0), (.13, .05), (.20, .08)] + [(.20 + .018 * (i % 2), .09 + .022 * i) for i in range(9)] + [(.20, .29), (.0, .30)], 'acier', 40); return groupe([v, c])
def feuille(l=1.0, h=1.32, titre='IL ÉTAIT UNE FOIS', vierge=False):
    """une feuille de papier, avec son texte"""
    im = Image.new('RGB', (600, 792), '#fbf7ea'); d = ImageDraw.Draw(im)
    if not vierge:
        t = 58
        while police(t).getlength(titre) > 500: t -= 2
        d.text((50, 60), titre, font=police(t), fill='#1b2140'); r = random.Random(4); [d.rounded_rectangle([50, 170 + 56 * i, 50 + r.uniform(330, 500), 190 + 56 * i], 9, fill='#5b6280' if i % 4 else '#e0262f') for i in range(10)]
    q = panneau(l, h, brute_image('feuille', image_png(im, f'feuille{int(vierge)}')), .03); q.location = (0, -.022, h / 2); f = bloc(l, .04, h, 0, 0, 0, 'papier', .015, .008); return groupe([q, f])
def brute_image(nom, f, rug=.6, em=.0):
    """une image imprimée sur une matière mate"""
    m = matiere(nom, '#ffffff', rug); t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(f)); b = t.nodes['Principled BSDF']; t.links.new(n.outputs[0], b.inputs['Base Color'])
    if em: t.links.new(n.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = em
    return m
def voix(e=.48):
    """le gros micro de studio"""
    import usine as U
    p = U.micro(); p.scale = (e, e, e); return p
def montage():
    """un clap de cinéma, en métal laqué : l'ardoise bleu nuit et son bras rayé ; rend (parent, bras)"""
    a = bloc(1.50, .10, 1.02, 0, 0, 0, 'nuit', .04, .03); O = [a]; e = panneau(1.36, .88, brute_image('ardoise', image_png(_ardoise(), 'ardoise'), .4), .02); e.location = (0, -.053, .51); O.append(e); p = groupe(O); b = vide(-.72, 0, 1.06); K = []
    for i in range(6): K.append(bloc(.26, .11, .20, .13 + .25 * i, 0, -.02, 'blanc' if i % 2 else 'jaune', .02, .015))
    attacher(K, b); b.parent = p; O2 = [bloc(1.50, .11, .06, 0, 0, 1.0, 'acier', .02, .01), tube(.07, .16, -.72, 0, 1.08, 'acier', rx=90, c=24)]; attacher(O2, p); return p, b
def _ardoise():
    im = Image.new('RGB', (680, 440), '#141c44'); d = ImageDraw.Draw(im); f = police(54); d.text((34, 26), 'MA VIDÉO', font=police(76), fill='#ffffff'); d.line([(30, 140), (650, 140)], fill='#ffcb2e', width=8)
    for i, (a, b) in enumerate((('SCÈNE', '1'), ('PRISE', '1'))): d.text((34 + 330 * i, 170), a, font=police(38), fill='#aeb8e6'); d.text((34 + 330 * i, 220), b, font=police(130), fill='#ffcb2e')
    d.line([(335, 160), (335, 410)], fill='#aeb8e6', width=5); return im
def yeux(p, x, y, z, r=.30, ecart=.36, regard=(0, 0), paupiere=.0, m='rouge', triste=0):
    """deux gros yeux ronds, posés sur un objet ; paupiere = de 0 (ouverts) à 1 (fermés) ; rend (les pupilles, les paupières) pour les faire bouger"""
    P_, L_ = [], []
    for s in (-1, 1):
        c = vide(x + s * ecart, y, z); b = brut(boule(r, 48), ma('oeil')); q = vide(); u = brut(boule(r * .52, 32), ma('pupille')); u.scale = (1, .35, 1); u.location = (0, -r * .90, 0); l = brut(boule(r * .14, 16), ma(M.setdefault('eclat', emission('eclat', '#ffffff', 2.2)))); l.location = (r * .16, -r * 1.08, r * .20); attacher([u, l], q); q.rotation_euler = (R(-regard[1] * 28), 0, R(regard[0] * 28)); K = []
        for g in (0, 1):   # la paupière : une demi-coque de la couleur de l'objet
            V, F = [], []; n, k = 36, 12
            for i in range(k + 1):
                b_ = math.pi / 2 * i / k
                for j in range(n + 1): a = math.pi * j / n; V.append((r * 1.10 * math.cos(b_) * math.cos(a), r * 1.10 * math.sin(b_) if 0 else -r * 1.10 * math.cos(b_) * math.sin(a), r * 1.10 * math.sin(b_)))
            for i in range(k):
                for j in range(n): F.append((i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j))
            me = bpy.data.meshes.new('pau'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]; o = objet('pau', me, ma(m)); w = o.modifiers.new('e', 'SOLIDIFY'); w.thickness = r * .06; w.offset = 1; h = vide(); attacher([o], h); h.rotation_euler = (R(0 if g == 0 else 180), R(s * triste), 0); K.append(h)
        attacher([b, q, *K], c); c.parent = p; P_.append(q); L_.append(K)
    regler_yeux((P_, L_), regard, paupiere, triste); return P_, L_
def regler_yeux(Y, regard=(0, 0), paupiere=0.0, triste=0):
    """tourne le regard et ferme les paupières"""
    for i, (q, K) in enumerate(zip(*Y)):
        s = -1 if i == 0 else 1; q.rotation_euler = (R(-regard[1] * 28), 0, R(regard[0] * 28)); K[0].rotation_euler = (R(-62 + 64 * paupiere), R(s * triste), 0); K[1].rotation_euler = (R(180 + 70 - 40 * paupiere), 0, 0)
