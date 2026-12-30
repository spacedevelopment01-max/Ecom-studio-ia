"""Les objets en relief de la pub 16:9 de Clap, modelés ici et rendus sur fond transparent (Blender, gratuit).
  python objets3d.py <objet> <dossier> [part/total] [taille] [échantillons] [pas]
Chaque objet est une suite d'images PNG ; la page (pub.html) choisit l'image à montrer."""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'films-clap'))
from objets import *
JAUNE, NUIT, CREME, CORAIL, BLEU, MENTHE = '#ffc81e', '#141a3f', '#fff4dc', '#ff5a46', '#3b5bff', '#25d0a0'
P_ = {}
def pl(c, rug=.34, vernis=.55, **k):
    """un plastique laqué, doux et brillant"""
    q = (c, rug, vernis, str(k))
    if q not in P_: P_[q] = matiere(f'pl{len(P_)}', c, rug, vernis=vernis, **k)
    return P_[q]
def studio(cx=0, cz=0, d=14, focale=70, cy=0, haut=0):
    """la même lumière pour tous les objets : une grande boîte douce en haut à gauche, un contre-jour, un peu de salle"""
    ambiance('studio_small_09', .42, 20)
    aire(-5.5, -7, 8, 760, 5.5, '#fff6ea', (cx, 0, cz)); aire(6.5, -3, 3, 260, 4, '#dfe6ff', (cx, 0, cz)); aire(2.5, 6.5, 6.5, 620, 5, '#ffffff', (cx, 0, cz)); aire(0, -9, -5, 120, 6, '#ffe9c8', (cx, 0, cz))
    c = camera(0, -d, 0); viser(c, (cx, -d, cz + haut), (cx, cy, cz), focale); return c
def amorti(k): k = max(0, min(1, k)); return 1 - (1 - k) ** 3
# ---------------------------------------------------------------- le clap
def _face():
    im = Image.new('RGB', (1440, 960), NUIT); d = ImageDraw.Draw(im); return im
def clap():
    """46 images : le clap arrive ouvert, de trois quarts, tourne, et claque à l'image 16"""
    NUIT = '#202c78'
    c = studio(.0, .62, 15, 47); O = [arrondi(4.6, .62, 3.1, .10, .14, pl(NUIT, .30, .7), 6)]; O[0].location = (0, 0, -2.05)
    t = bpy.data.meshes.new('tri'); r = .74; bm = bmesh.new(); V = [bm.verts.new((r * math.cos(a) + .08, -.37, r * math.sin(a))) for a in (0, 2.0944, 4.18879)]; f = bm.faces.new(V); e = bmesh.ops.extrude_face_region(bm, geom=[f]); [setattr(v.co, 'y', -.20) for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(t); o = objet('tri', t, pl(JAUNE, .28, .8)); b = o.modifiers.new('b', 'BEVEL'); b.width = .16; b.segments = 8; o.location = (0, 0, -.52); lisse(o, 50); O.append(o)
    corps = groupe(O); base = vide(-2.12, 0, 1.12); K = []
    def bras(z, sens, parent):
        # une réglette rayée : quatre bandes penchées, coupées aux deux bouts
        L_, H_, n = 4.6, .62, 4; pas = L_ / n
        fond = arrondi(L_, .64, H_, .10, .10, pl(NUIT, .30, .7), 6); fond.location = (L_ / 2 - .18, 0, z); fond.parent = parent
        for i in range(n):
            x0 = -.18 + pas * i + .16; me = bpy.data.meshes.new('b'); w = pas * .50; s = .34 * sens; y = -.33
            me.from_pydata([(x0 + s * (0 if sens > 0 else -1), y, z + .09), (x0 + w + s * (0 if sens > 0 else -1), y, z + .09), (x0 + w + s * (1 if sens > 0 else 0), y, z + H_ - .09), (x0 + s * (1 if sens > 0 else 0), y, z + H_ - .09)], [], [(0, 1, 2, 3)]); q = objet('b', me, pl(JAUNE, .28, .8)); m = q.modifiers.new('s', 'SOLIDIFY'); m.thickness = .05; m.offset = 0; q.parent = parent
    bras(-.02, -1, base); base.parent = corps; haut = vide(0, 0, .62); haut.parent = base; bras(.03, 1, haut)
    r1 = tube(.17, .74, 0, 0, .33, pl('#e8ecf6', .2, .6), rx=90, c=32); r1.parent = haut
    def pose(i):
        k = amorti(i / 16); ouv = -46 if i < 11 else -46 * (1 - ((i - 11) / 5) ** 2) if i < 16 else -5.5 * math.sin((i - 16) * 1.25) * math.exp(-(i - 16) * .5) if i < 30 else 0
        ouv = min(0, ouv); haut.rotation_euler = (0, R(ouv + (-8 * math.sin(math.pi * min(1, i / 9)) if i < 9 else 0)), 0)
        corps.rotation_euler = (R(4 * (1 - k)), R(-13 * (1 - k) + (2.6 * math.exp(-(i - 16) * .28) * math.cos((i - 16) * .9) if i >= 16 else 0)), R(48 * (1 - k) - 12 * amorti((i - 16) / 28)))
        corps.location = (0, 0, -.16 * math.exp(-(i - 16) * .35) * math.cos((i - 16) * 1.0) if i >= 16 else 0)
    return 46, pose
# ---------------------------------------------------------------- l'ampoule (éteinte, allumée)
def ampoule(allumee=False):
    c = studio(0, .1, 14, 66); P = [(0, 2.05), (.34, 2.02), (.78, 1.86), (1.16, 1.52), (1.36, 1.05), (1.34, .52), (1.10, .02), (.80, -.42), (.62, -.80), (.58, -1.02)]
    if allumee: v = tournee(P, matiere('vA', '#ffd23a', .08, vernis=1.0, **{}), 96); v.data.materials.clear(); m = matiere('vB', '#ffcf2e', .10, vernis=1.0); b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]; b.inputs['Emission Color'].default_value = (*lin('#ffb400'), 1); b.inputs['Emission Strength'].default_value = .85; v.data.materials.append(m)
    else:
        m = matiere('vC', '#eef4ff', .02, transmission=1.0); v = tournee(P, m, 96); v.modifiers.new('e', 'SOLIDIFY').thickness = .05
    O = [v]; doux(v, 2); lisse(v, 80)
    for i, z in enumerate((-1.18, -1.42, -1.66)): O.append(tube(.60 - .03 * i, .20, 0, 0, z, pl('#c9d0e6', .22, .5), b=.09, c=64))
    O.append(tube(.46, .30, 0, 0, -1.92, pl(NUIT, .3, .6), b=.08, c=64))
    if not allumee: O += [barre((-.30, 0, -.9), (-.36, 0, .42), .035, pl('#aab3cf', .25)), barre((.30, 0, -.9), (.36, 0, .42), .035, pl('#aab3cf', .25))]
    g = groupe(O)
    def pose(i): g.rotation_euler = (R(-6), R(9), R(-24 + 48 * i / 12))
    return 13, pose
def ampoule_on(): return ampoule(True)
# ---------------------------------------------------------------- le micro
def micro():
    c = studio(0, 0, 14, 60); O = []; tete = arrondi(1.7, 1.7, 3.0, .84, .5, pl(JAUNE, .30, .7), 10); tete.location = (0, 0, -.55); O.append(tete)
    for i in range(6): O.append(tube(.872, .11, 0, 0, .55 + .30 * i, pl(NUIT, .3, .6), b=.04, c=96))
    arc = [(1.34 * math.cos(math.pi + math.pi * k / 14), 0, .55 + 1.75 * math.sin(math.pi + math.pi * k / 14)) for k in range(15)]; O.append(fil([(-1.34, 0, .95)] + arc + [(1.34, 0, .95)], .115, pl(NUIT, .3, .7))); O.append(barre((0, 0, -1.2), (0, 0, -2.1), .13, pl(NUIT, .3, .7))); O.append(tube(1.0, .22, 0, 0, -2.2, pl(NUIT, .3, .7), b=.09, c=96)); g = groupe(O)
    def pose(i): g.rotation_euler = (R(8), R(-10), R(-26 + 52 * i / 12))
    return 13, pose
# ---------------------------------------------------------------- le « 1 » géant
def un():
    c = studio(0, 0, 16, 62); o = ecrit('1', 9.6, pl(JAUNE, .26, .85), police=str(pathlib.Path(__file__).resolve().parent / 'polices/Bricolage-800.ttf'), ep=.9, biseau=.24); bpy.context.view_layer.update(); B = [o.matrix_world @ Vector(q) for q in o.bound_box]; m = sum(B, Vector()) / 8; o.location = Vector(o.location) - m; g = groupe([o])
    def pose(i): k = 1 - (1 - i / 44) ** 3; g.rotation_euler = (R(6 * (1 - k)), 0, R(-380 * (1 - k) - 14 * (1 - 0) + 0))
    return 45, pose
# ---------------------------------------------------------------- la tête qui n'a pas envie d'être filmée
def tete():
    c = studio(0, .25, 15, 60); peau, che, pull = pl('#ffc49a', .45, .25), pl('#3a2350', .38, .5), pl(BLEU, .45, .3); O = [rond(1.30, 0, 0, .75, peau, 96)]; O[0].scale = (1, .96, 1.08)
    ch = rond(1.40, 0, .34, 1.02, che, 96); ch.scale = (1.03, .96, 1.03); O.append(ch)
    for x, z, r in ((-.74, 1.92, .52), (-.2, 2.16, .60), (.42, 2.12, .56), (.94, 1.78, .46), (-1.12, 1.46, .40), (1.18, 1.32, .36)): O.append(rond(r, x, -.36, z + .06, che, 64))
    for s in (-1, 1): O.append(rond(.27, 1.27 * s, -.05, .62, peau, 48))
    n = rond(.20, 0, -1.27, .52, pl('#ffae7d', .4, .3), 48); O.append(n)
    O.append(fil([(-.30, -1.20, .02), (0, -1.26, .06), (.30, -1.20, .02)], .055, pl('#a8432f', .4)))
    O.append(tube(.52, .8, 0, .05, -.85, peau, c=64)); co = rond(1, 0, .15, -2.35, pull, 96); co.scale = (2.15, 1.05, 1.45); O.append(co); O.append(tube(.66, .30, 0, .05, -1.02, pull, b=.13, c=64)); g = groupe(O)
    def pose(i): g.rotation_euler = (0, 0, R(-34 + 68 * i / 16))
    return 17, pose
# ---------------------------------------------------------------- la note, le « vérifié », la flèche de la souris
def _extrude(P, ep, bis, m, seg=8):
    me = bpy.data.meshes.new('x'); bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -ep / 2, z)) for x, z in P]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); [setattr(v.co, 'y', ep / 2) for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); o = objet('x', me, m); b = o.modifiers.new('b', 'BEVEL'); b.width = bis; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(25); lisse(o, 40); return o
def note():
    c = studio(0, 0, 14, 62); m = pl(CORAIL, .26, .8); O = []
    for x, z in ((-1.35, -1.55), (1.05, -1.15)): o = rond(.72, x, 0, z, m, 64); o.scale = (1.12, .72, .84); o.rotation_euler = (0, R(-22), 0); O.append(o); b = arrondi(.30, .46, 3.35, .14, .10, m, 6); b.location = (x + .62, 0, z + .05); O.append(b)
    O.append(_extrude([(-.88, 1.05), (1.82, 1.45), (1.82, 2.35), (-.88, 1.95)], .48, .16, m)); g = groupe(O)
    def pose(i): g.rotation_euler = (R(4), R(6), R(-30 + 60 * i / 12))
    return 13, pose
def verifie():
    c = studio(0, 0, 14, 62); N_ = 14; P = []
    for k in range(N_ * 12): a = 2 * math.pi * k / (N_ * 12); r = 2.05 + .17 * math.cos(N_ * a); P.append((r * math.cos(a), r * math.sin(a)))
    o = _extrude(P, .62, .14, pl(MENTHE, .26, .8)); t = .27; v = [(-1.02, -.05), (-.35, -.72), (1.10, .78)]; k = fil([(x, -.52, z) for x, z in ()] or [(-1, 0, 0), (1, 0, 0)], .01, pl('#ffffff')); bpy.data.objects.remove(k)
    A = [barre((a[0], -.40, a[1]), (b[0], -.40, b[1]), t, pl('#ffffff', .3, .6)) for a, b in zip(v, v[1:])] + [rond(t, x, -.40, z, pl('#ffffff', .3, .6), 40) for x, z in v]; g = groupe([o, *A])
    def pose(i): g.rotation_euler = (R(4), 0, R(-34 + 68 * i / 12))
    return 13, pose
def fleche():
    c = studio(0, 0, 14, 66); P = [(-1.25, 2.05), (-1.25, -1.55), (-.42, -.82), (.12, -2.02), (.82, -1.72), (.28, -.56), (1.38, -.50)]; b = _extrude(P, .62, .20, pl('#ffffff', .28, .8)); f = _extrude([(x * 1.0, z * 1.0) for x, z in P], .40, .10, pl(NUIT, .3, .7)); f.scale = (1.16, 1, 1.13); f.location = (.02, .16, -.02); g = groupe([b, f])
    def pose(i): g.rotation_euler = (R(8), 0, R(-26 + 52 * i / 12))
    return 13, pose
# ---------------------------------------------------------------- l'ordinateur qui s'ouvre ; les quatre coins de son écran sont écrits à côté de chaque image
def ordi():
    from bpy_extras.object_utils import world_to_camera_view as proj
    c = studio(0, 1.15, 17, 50, haut=2.6); al, no = pl('#dfe4f2', .30, .5), pl('#10142c', .42, .35); L_, P_l, E = 6.6, 4.3, .20; O = [arrondi(L_, P_l, E, .30, .07, al, 6)]; O[0].location = (0, -P_l / 2, -E); t = .37; T_ = []
    for r in range(5):
        for k in range(14): q = arrondi(t * .86, t * .86, .07, .07, .025, no, 3); q.location = ((k - 6.5) * (t + .02), -.62 - r * (t + .02), .0); O.append(q)
    O.append(arrondi(2.3, 1.25, .012, .10, .005, pl('#cdd4e8', .3, .5), 4)); O[-1].location = (0, -3.42, .0); b = arrondi(L_ - .7, 2.12, .012, .10, .004, pl('#20264a', .5, .2), 3); b.location = (0, -1.40, -.004); O.append(b)
    ch = vide(0, 0, .02); d = arrondi(L_, .16, 4.25, .06, .05, al, 6); d.location = (0, .08, 0); d.parent = ch; e = panneau(L_ - .10, 4.14, pl('#0a0d20', .12, .8), .22); e.location = (0, -.006, 2.12); e.parent = ch; lo, ha = 6.14, 6.14 * 9 / 16; v = panneau(lo, ha, emission('vide', '#000000', 0), .05); v.location = (0, -.012, 2.20); v.parent = ch; g = groupe([*O, ch])
    D = pathlib.Path(sys.argv[2])
    def pose(i):
        k = amorti(i / 26); ch.rotation_euler = (R(90 - 104 * k + 2.2 * math.sin(max(0, i - 20) * .7) * math.exp(-max(0, i - 20) * .3)), 0, 0); g.rotation_euler = (0, 0, R(26 * (1 - amorti(i / 34)))); bpy.context.view_layer.update(); s = bpy.context.scene
        (D / f'{i:03d}.json').write_text(json.dumps([[q.x, 1 - q.y] for q in (proj(s, c, v.matrix_world @ Vector((x * lo / 2, 0, z * ha / 2))) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1)))]))
    return 36, pose
OBJETS = dict(note=note, verifie=verifie, fleche=fleche, ordi=ordi, clap=clap, ampoule=ampoule, ampoule_on=ampoule_on, micro=micro, un=un, tete=tete)
if __name__ == '__main__':
    a = sys.argv[1:]; nom, D = a[0], pathlib.Path(a[1]); k, n = (int(x) for x in (a + ['', '', '0/1'])[2].split('/')) if len(a) > 2 else (0, 1); T = int(a[3]) if len(a) > 3 else 900; ech = int(a[4]) if len(a) > 4 else 48; pas = int(a[5]) if len(a) > 5 else 1
    D.mkdir(parents=True, exist_ok=True); s = reglage(T, T, ech, 0); s.cycles.samples = ech; s.render.film_transparent = True; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.cycles.transmission_bounces = 6; s.cycles.max_bounces = 7
    N, pose = OBJETS[nom](); t = time.time()
    for j, i in enumerate(range(0, N, pas)):
        if j % n != k: continue
        f = D / f'{i:03d}.png'
        if f.exists(): continue
        pose(i); s.render.filepath = str(f); bpy.ops.render.render(write_still=True)
    print(nom, N, round(time.time() - t, 1), 's')
