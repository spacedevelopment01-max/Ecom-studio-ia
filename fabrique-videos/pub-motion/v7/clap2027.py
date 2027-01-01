"""Le clap « Bonne année 2027 » de l'accueil du site : laque noire et or. Trois calques de même cadrage (l'ardoise, la barre du haut,
la pièce −40 %), sur fond transparent : la page fait claquer la barre et tomber la pièce. Usage : clap2027.py <dossier> [échantillons] [taille]"""
import pathlib, sys, json; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5')]
ARG = sys.argv[1:]; sys.argv = sys.argv[:1]
from horlo import *
import horlo; from bpy_extras.object_utils import world_to_camera_view
SORT = pathlib.Path(ARG[0]); ECH = int(ARG[1]) if len(ARG) > 1 else 64; TAILLE = int(ARG[2]) if len(ARG) > 2 else 1400; SORT.mkdir(parents=True, exist_ok=True)
neuf(); matieres(); mat('laquevive', Base_Color=(.008, .010, .030), Roughness=.16, Specular_IOR_Level=.45, Coat_Weight=1., Coat_Roughness=.03); mat('orvif', Base_Color=(1., .58, .10), Metallic=1., Roughness=.19); mat('creme', Base_Color=(1., .90, .70), Metallic=.25, Roughness=.40, Emission_Color=(1., .88, .62), Emission_Strength=.16); MAT['orpoli'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1., .60, .12, 1); MAT['orpoli'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .10
def titre(s, t, ep, b, m, parent, loc):
    c = D.curves.new('t', 'FONT'); c.body = s; c.size = t; c.extrude = ep / 2; c.bevel_depth = b; c.bevel_resolution = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = .97; c.font = D.fonts.load(str(ICI.parent / 'polices/Bricolage-800.ttf'), check_existing=True); o = lie(D.objects.new('t', c)); dg = bpy.context.evaluated_depsgraph_get(); me = D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); return objet('titre', lisse(me, 30), m, parent, loc)
def cadre(l, h, r, e, ep, m, parent, loc):
    q = lambda l, h, r: [(cx + r * math.cos(math.radians(a0 + 9 * k)), cy + r * math.sin(math.radians(a0 + 9 * k))) for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)) for k in range(11)]
    return objet('cadre', decoupe([q(l, h, r), q(l - 2 * e, h - 2 * e, max(.02, r - e))[::-1]], ep, .018, 3, 50), m, parent, loc)
L_, H_, B_ = 4.7, 3.15, .52   # l'ardoise et la hauteur des barres
def barre(parent, sens=1):
    """une barre de clap : laque noire, bandes d'or en biais"""
    dalle(L_, B_, .26, .09, .03, 'laquevive', parent)
    p, bi, h = .74, .42 * sens, B_ - .13; x0, x1 = -L_ / 2 + .07, L_ / 2 - .07
    for k in range(-1, 8):
        a = x0 + k * p; P = [(a, -h / 2), (a + p / 2, -h / 2), (a + p / 2 + bi, h / 2), (a + bi, h / 2)]
        def coupe(P, x, garde):
            Q = []
            for i in range(len(P)):
                u, v = P[i], P[(i + 1) % len(P)]; iu, iv = garde(u[0], x), garde(v[0], x)
                if iu: Q.append(u)
                if iu != iv: t = (x - u[0]) / (v[0] - u[0]); Q.append((x, u[1] + t * (v[1] - u[1])))
            return Q
        P = coupe(coupe(P, x0, lambda q, x: q >= x - 1e-9), x1, lambda q, x: q <= x + 1e-9) if P else P
        if len(P) > 2 and max(q[0] for q in P) - min(q[0] for q in P) > .06: objet('bande', decoupe([P], .07, .014, 3, 50), 'orvif', parent, (0, 0, .145))
ard, bras, piece = vide('ardoise'), vide('bras'), vide('piece')
dalle(L_, H_, .24, .20, .04, 'laquevive', ard); cadre(L_ - .16, H_ - .16, .15, .055, .05, 'orvif', ard, (0, 0, .135))
fixe = vide('fixe', ard, (0, H_ / 2 + B_ / 2 + .03, 0)); barre(fixe, 1)
titre('BONNE ANNÉE', .50, .06, .010, 'creme', ard, (0, 1.02, .15)); titre('2027', 2.05, .18, .030, 'orpoli', ard, (0, -.02, .20))
for x, m, t in ((-1.42, 'SCÈNE 1', .33), (.02, 'PRISE 1', .33)): titre(m, t, .04, .006, 'creme', ard, (x, -1.20, .15))
for y in (-.93,): dalle(L_ - .30, .030, .05, .012, .008, 'orvif', ard, (0, y, .135))
for x in (-.70, .70): dalle(.030, .46, .05, .012, .008, 'orvif', ard, (x, -1.20, .135))
# la barre qui claque, avec sa charnière à gauche
PIV = (-L_ / 2 + .26, H_ / 2 + B_ + .03); bras.location = (0, H_ / 2 + B_ * 1.5 + .06, .0); barre(bras, -1)
tour(arrondi([(0, -.06), (.15, -.06), (.15, .05), (0, .09)], .02), 96, 'orpoli', ard, (PIV[0], PIV[1] - B_ / 2 + .01, .19))
# la pièce : un disque d'or à bord cannelé, −40 % en relief
piece.location = (2.02, -1.78, .60); piece.rotation_euler = (.10, -.16, -.16); R = 1.24
contour = [((R + .035 * math.cos(48 * a)) * math.cos(a), (R + .035 * math.cos(48 * a)) * math.sin(a)) for a in np.linspace(0, TAU, 768, endpoint=False)]
objet('disque', decoupe([contour], .17, .025, 3, 50), 'orvif', piece); anneau(R - .17, R - .10, .07, .125, 'orpoli', piece, b=.02); objet('fond', decoupe([rond(R - .20, 160)], .03, .008, 2, 50), 'laquevive', piece, (0, 0, .09))
titre('−40', 1.15, .10, .018, 'orpoli', piece, (-.23, -.02, .14)); titre('%', .58, .10, .012, 'orpoli', piece, (.76, .16, .14))
# debout face à l'objectif ; derrière l'appareil, un grand panneau dégradé barré d'un trait de lumière : c'est lui qu'on voit dans l'or et dans la laque
racine = vide('racine'); [setattr(o, 'parent', racine) for o in (ard, bras, piece)]; racine.rotation_euler = (PI / 2, 0, 0)
bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.030, .024, .030, 1)
N = 512; y, x = np.mgrid[0:N, 0:N] / (N - 1); u = x * .62 + y * .78; g = .30 + 1.75 * y ** 1.3; g += 1.9 * np.exp(-((u - .83) / .060) ** 2) + .9 * np.exp(-((u - .50) / .022) ** 2); C = np.stack([g, g * (.90 + .08 * y), g * (.74 + .24 * y), np.ones_like(g)], 2).astype(np.float32)
im = D.images.new('panneau', N, N, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(C.ravel()); im.pack(); m = D.materials.new('panneau'); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); q = t.nodes.new('ShaderNodeTexImage'); q.image = im; t.links.new(q.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], [z for z in t.nodes if z.type == 'OUTPUT_MATERIAL'][0].inputs[0])
pan = ecran(21, 18, .5, m, None, (0, -17.5, 1.2)); pan.rotation_euler = (PI / 2, 0, 0); pan.visible_camera = False; pan.visible_shadow = False
boite((-7, -5, 5), (0, 0, 0), 1.2, 9, 520, (1, .93, .82)); boite((7.5, -4, 1.5), (0, 0, 0), 1.0, 9, 420, (1, .82, .56)); boite((0, -4, 8.5), (0, 0, 0), 9, 1.4, 520, (1, .95, .88)); boite((-2, -5, -7.5), (0, 0, 0), 9, .9, 160, (.60, .72, 1.))
pose = camera(73); CAM = bpy.context.scene.camera; CAM.data.sensor_fit = 'HORIZONTAL'; pose((.9, -13.6, -.35), (.20, 0, -.06), .045); s = reglage(ECH, 100, False, .15); s.view_settings.look = 'AgX - Punchy'; r = s.render; r.resolution_x = r.resolution_y = TAILLE; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; s.cycles.max_bounces = 7; s.cycles.glossy_bounces = 6; s.cycles.adaptive_threshold = .03
bpy.context.view_layer.update(); p = world_to_camera_view(s, CAM, Vector((PIV[0], -.1, H_ / 2 + B_ + .06 + .05))); json.dump({'charniere': [round(p.x * 100, 2), round((1 - p.y) * 100, 2)]}, open(SORT / 'calques.json', 'w'))
def enfants(o): return [o] + [q for c in o.children for q in enfants(c)]
T = {'ardoise': ard, 'bras': bras, 'piece': piece}
for nom in T:
    for k, v in T.items():
        for o in enfants(v): o.hide_render = k != nom
    t = time.time(); r.filepath = str(SORT / f'{nom}.png'); bpy.ops.render.render(write_still=True); print(nom, round(time.time() - t, 1), 's', flush=True)
