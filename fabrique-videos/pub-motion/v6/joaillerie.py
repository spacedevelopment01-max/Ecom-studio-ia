"""La joaillerie du film « La demande » : un vrai diamant (taille brillant, 57 facettes et plus), sa pierre brute, le platine, la nuit bleue."""
import pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v5'))
from horlo import *
import horlo
def bijoux():
    matieres(); mat('platine', Base_Color=(.74, .77, .82), Metallic=1., Roughness=.07); mat('platinesatin', Base_Color=(.66, .70, .77), Metallic=1., Roughness=.24); mat('platinebrosse', Base_Color=(.55, .60, .70), Metallic=1., Roughness=.30, Anisotropic=.6)
    mat('nuit', Base_Color=(.004, .012, .060), Roughness=.13, Specular_IOR_Level=.45, Coat_Weight=1., Coat_Roughness=.03); mat('nuitmate', Base_Color=(.004, .010, .040), Roughness=.42, Specular_IOR_Level=.25); mat('satin', Base_Color=(.010, .030, .16), Roughness=.42, Sheen_Weight=.0, Specular_IOR_Level=.5)
    m = mat('nacre', Base_Color=(.62, .66, .78), Metallic=.55, Roughness=.20, Coat_Weight=.6, Coat_Roughness=.04); b = m.node_tree.nodes['Principled BSDF']; t = m.node_tree; n = t.nodes.new; c = n('ShaderNodeTexCoord'); no = n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.6; no.inputs['Distortion'].default_value = 1.4; r = n('ShaderNodeMapRange'); r.inputs['To Min'].default_value = 230; r.inputs['To Max'].default_value = 620; t.links.new(c.outputs['Object'], no.inputs['Vector']); t.links.new(no.outputs[0], r.inputs['Value']); t.links.new(r.outputs[0], b.inputs['Thin Film Thickness']); b.inputs['Thin Film IOR'].default_value = 1.6
    # la pierre brute : une roche claire et givrée, qui laisse un peu passer la lumière
    m = D.materials.new('brute'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; b = t.nodes['Principled BSDF']; [setattr(b.inputs[k], 'default_value', v) for k, v in (('Base Color', (.05, .14, .42, 1)), ('Roughness', .22), ('Specular IOR Level', .8), ('Coat Weight', .8), ('Coat Roughness', .05), ('Emission Color', (.05, .16, .60, 1)), ('Emission Strength', .09))]
    g = n('ShaderNodeBsdfRefraction'); g.inputs['Roughness'].default_value = .10; g.inputs['IOR'].default_value = 1.5; g.inputs['Color'].default_value = (.62, .80, 1, 1); x = n('ShaderNodeMixShader'); x.inputs[0].default_value = .55; t.links.new(b.outputs[0], x.inputs[1]); t.links.new(g.outputs[0], x.inputs[2]); y = n('ShaderNodeBsdfGlossy'); y.inputs['Roughness'].default_value = .09; f = n('ShaderNodeFresnel'); f.inputs[0].default_value = 1.9; z = n('ShaderNodeMixShader'); t.links.new(f.outputs[0], z.inputs[0]); t.links.new(x.outputs[0], z.inputs[1]); t.links.new(y.outputs[0], z.inputs[2]); t.links.new(z.outputs[0], o.inputs[0]); MAT['brute'] = m
    mat('eclat', Base_Color=(.80, .88, 1.), Metallic=.85, Roughness=.05)   # les paillettes et les petits diamants du pavage
    mat('blanc', Base_Color=(.86, .90, .97), Metallic=.3, Roughness=.25, Emission_Color=(.75, .86, 1.), Emission_Strength=.13); mat('lettre', Base_Color=(.80, .85, .94), Metallic=.75, Roughness=.27, Emission_Color=(.70, .82, 1.), Emission_Strength=.07); mat('saphir', Base_Color=(.004, .03, .55), Roughness=.04, Metallic=.45, Coat_Weight=1.); mat('emeraude', Base_Color=(.0, .30, .09), Roughness=.04, Metallic=.45, Coat_Weight=1.); mat('topaze', Base_Color=(.85, .33, .01), Roughness=.04, Metallic=.45, Coat_Weight=1.)
    # le diamant : le rouge, le vert et le bleu ne se cassent pas au même angle, d'où les éclats de couleur
    m = D.materials.new('diamant'); m.use_nodes = True; t = m.node_tree; n = t.nodes.new; o = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; t.nodes.remove(t.nodes['Principled BSDF']); R = []
    for c, i in (((1, 0, 0, 1), 2.33), ((0, 1, 0, 1), 2.42), ((0, 0, 1, 1), 2.53)): g = n('ShaderNodeBsdfRefraction'); g.distribution = 'BECKMANN'; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = c; g.inputs['IOR'].default_value = i; R.append(g)
    a = n('ShaderNodeAddShader'); b = n('ShaderNodeAddShader'); t.links.new(R[0].outputs[0], a.inputs[0]); t.links.new(R[1].outputs[0], a.inputs[1]); t.links.new(a.outputs[0], b.inputs[0]); t.links.new(R[2].outputs[0], b.inputs[1])
    r = n('ShaderNodeBsdfGlossy'); r.inputs['Roughness'].default_value = 0; r.inputs['Color'].default_value = (.98, .99, 1, 1); f = n('ShaderNodeFresnel'); f.inputs[0].default_value = 2.42; x = n('ShaderNodeMixShader'); t.links.new(f.outputs[0], x.inputs[0]); t.links.new(b.outputs[0], x.inputs[1]); t.links.new(r.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); MAT['diamant'] = m
G_, H_ = .022, .2955 + .022
def coupes():
    """les plans de taille d'un brillant rond de rayon 1, dans l'ordre où on les taille : (normale, distance, étape)"""
    r = math.radians; P = [((0, 0, 1), H_, 0)]; n = lambda a, f, s=1: (math.sin(r(a)) * math.cos(f), math.sin(r(a)) * math.sin(f), s * math.cos(r(a))); q = lambda a, d, h: math.sin(r(a)) * d + math.cos(r(a)) * h; H = TAU / 16
    P += [(n(34.5, 2 * k * H), q(34.5, 1, G_), 0) for k in range(8)]                                   # les facettes principales de la couronne
    P += [((math.cos(k * TAU / 48), math.sin(k * TAU / 48), 0), 1., 1) for k in range(48)]                 # le tour
    P += [(n(40.75, 2 * k * H, -1), q(40.75, 1, G_), 1) for k in range(8)]                              # la culasse
    P += [(n(21.0, (2 * k + 1) * H), q(21.0, .57 * math.cos(H), H_), 2) for k in range(8)]              # les étoiles
    P += [(n(41.0, (k + .5) * H), q(41.0, math.cos(H / 2), G_), 2) for k in range(16)]                   # les demi-facettes du haut
    P += [(n(42.0, (k + .5) * H, -1), q(42.0, math.cos(H / 2), G_), 3) for k in range(16)]               # celles du bas
    return P
def brute(graine=3, e=1.):
    """la pierre comme on la trouve : une masse cabossée, bien plus grande que le diamant qu'elle cache"""
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=3, radius=1.); from mathutils import noise
    for v in b.verts:
        p = v.co.normalized(); s = Vector((graine * 3.1, 1.7, 9.2)); u = 1.50 + .30 * noise.noise(p * 1.3 + s) + .16 * noise.noise(p * 3.1 + s) + .05 * noise.noise(p * 8 + s); q = noise.voronoi(p * 2.0 + s)[0]; u -= .12 * (q[1] - q[0] < .16); v.co = Vector((p.x * u, p.y * u, (p.z * .86 - .12) * u)) * e
    return b
def tranche(b, n, d, garde=True):
    """coupe la pierre par un plan et rebouche la coupe ; garde=False rend le morceau qui tombe"""
    n = Vector(n); g = b.verts[:] + b.edges[:] + b.faces[:]; r = bmesh.ops.bisect_plane(b, geom=g, dist=1e-5, plane_co=n * d, plane_no=n, clear_outer=garde, clear_inner=not garde); E = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge) and x.is_valid]
    if E:
        for f in bmesh.ops.contextual_create(b, geom=E)['faces']: f.material_index = 1
    return b
def en_objet(b, m, nom='pierre', parent=None, m2=None):
    me = D.meshes.new(nom); b.to_mesh(me); b.free(); me.materials.append(MAT[m]); m2 and me.materials.append(MAT[m2])
    for f in me.polygons: f.use_smooth = False
    return objet(nom, me, None, parent)
def diamant(m='diamant', parent=None, loc=(0, 0, 0), e=1.):
    me = D.meshes.get('brillant-' + m)
    if not me:
        b = bmesh.new(); bmesh.ops.create_cube(b, size=2.6)
        for n, d, _ in coupes(): tranche(b, n, d)
        for f in b.faces: f.material_index = 0
        bmesh.ops.dissolve_limit(b, angle_limit=.002, verts=b.verts, edges=b.edges); bmesh.ops.recalc_face_normals(b, faces=b.faces); o = en_objet(b, m, 'brillant-' + m, parent); o.data.name = 'brillant-' + m
    else: o = objet('brillant', me, None, parent)
    o.location = loc; o.scale = (e, e, e); return o
def nuit(fond=(.0016, .0030, .0105), force=1., points=130):
    """la lumière d'un joaillier : de grandes nappes froides pour le platine, et une pluie de petites lampes pour le feu du diamant ; du noir entre les deux"""
    L, H = 2048, 1024; ca = S / f'v6/nuit-{points}.npy'
    if not ca.exists(): np.save(ca, ciel_nuit(L, H, points))
    I = np.load(ca)
    im = D.images.new('nuit', L, H, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(np.concatenate([I * force, np.ones((H, L, 1), np.float32)], 2).astype(np.float32).ravel()); im.pack()
    t = bpy.context.scene.world.node_tree; n = t.nodes.new; o = [q for q in t.nodes if q.type == 'OUTPUT_WORLD'][0]; b0 = t.nodes['Background']; c = n('ShaderNodeTexCoord'); m = n('ShaderNodeMapping'); m.vector_type = 'TEXTURE'; e = n('ShaderNodeTexEnvironment'); e.image = im; t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], b0.inputs[0]); b0.inputs[1].default_value = 1.
    n2 = n('ShaderNodeBackground'); n2.inputs[0].default_value = (*fond, 1); lp = n('ShaderNodeLightPath'); mx = n('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); t.links.new(b0.outputs[0], mx.inputs[1]); t.links.new(n2.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); w = bpy.context.scene.world.cycles; w.sampling_method = 'MANUAL'; w.sample_map_resolution = 1024
    def tourne(z=0., debout=False): m.inputs['Rotation'].default_value = (PI / 2 - .42, -z, 0) if debout else (0, 0, z)
    return tourne
def ciel_nuit(L, H, points):
    y, x = np.mgrid[0:H, 0:L]; la, lo = (y + .5) / H * PI - PI / 2, (x + .5) / L * TAU - PI; I = np.zeros((H, L, 3), np.float32); bl = np.array((.90, .96, 1.)); fr = np.array((.30, .52, 1.)); ch = np.array((1., .80, .62))
    I += (.05 * np.exp(-((la - .1) / .5) ** 2) + .008)[..., None] * fr
    def b(lo0, la0, l, h, v, c, d=.35):
        u = (lo - lo0 + PI) % TAU - PI; m = lambda q, w: np.clip((w - np.abs(q)) / (w * d), 0, 1); k = m(u * np.cos(la0), l / 2) * m(la - la0, h / 2); k = k * k * (3 - 2 * k); I[:] += (k * v)[..., None] * c
    b(-2.2, .95, 1.3, .45, 6.5, bl, .8); b(.9, 1.1, .9, .4, 5., bl, .8); b(-.4, .42, .13, .8, 13, bl, .5); b(1.9, .36, .40, .5, 5., fr, .8); b(2.75, .30, .09, .9, 11, bl, .5); b(-1.25, .22, .8, .10, 7., fr, .6); b(-2.9, -.25, .7, .25, 1.6, ch, .9); b(.35, -.35, 1.2, .18, 1.2, fr, .9)
    g = np.random.default_rng(5)
    for _ in range(points): s = g.uniform(.012, .035); b(g.uniform(-PI, PI), np.arcsin(g.uniform(-.75, .97)), 2 * s, 2 * s, g.uniform(12, 70), (bl, bl, fr, ch)[g.integers(4)], .9)
    return I
def feu(n=14):
    """un diamant demande plus de rebonds que le métal"""
    c = bpy.context.scene.cycles; c.max_bounces = n; c.transmission_bounces = n; c.glossy_bounces = 6; c.sample_clamp_indirect = 12
def larg_lettres(s, pol, taille):
    from PIL import ImageFont
    f = ImageFont.truetype(str(S / f'v5/pol/{pol}.ttf'), 200); return [f.getlength(c) / 200 * taille for c in s]
def inscription(s, r, taille, m='platine', parent=None, a0=0., ep=.03, pol='jost-800-normal', esp=.12, dehors=True, z=0., k=.72):
    """un mot en relief qui fait le tour d'un anneau (axe z) ; a0 = l'angle du milieu du mot ; rend le vide qui le porte et l'angle qu'il occupe"""
    G = vide('mot', parent, (0, 0, z)); W = larg_lettres(s, pol, taille * k / .72); w = [x + esp * taille for x in W]; tot = sum(w); x = -tot / 2; sg = 1 if dehors else -1
    for c, l in zip(s, w):
        a = a0 + sg * (x + l / 2) / r; x += l
        if c == ' ': continue
        o = texte(c, taille, ep, .006, pol, m, G); o.rotation_euler = (PI / 2, 0, a + PI / 2 if dehors else a - PI / 2); o.location = (r * math.cos(a), r * math.sin(a), 0)
    return G, tot / r
def cadre_plaque(P, ep=.06, bord=.055, face='nuit', filet='platine', dedans='nacre', parent=None):
    """un panneau du coffret : laque bleue dehors, satin dedans, un jonc de platine tout autour ; P = le contour (plan xy, dehors = +z)"""
    Q = np.array(P, float); c = Q.mean(0); G = vide('panneau', parent); n = len(Q)
    def rentre(d):
        R = []
        for i in range(n):
            a, b, e = Q[i - 1], Q[i], Q[(i + 1) % n]; u, v = (b - a) / np.linalg.norm(b - a), (e - b) / np.linalg.norm(e - b); nu, nv = np.array((-u[1], u[0])), np.array((-v[1], v[0])); s = 1 if np.dot(nu, c - b) > 0 else -1; nu, nv = nu * s, nv * s; m = nu + nv; m = m / np.dot(m, nu); R.append(tuple(b + m * d))
        return R
    objet('laque', decoupe([rentre(bord * .7)], ep * .6, .006), face, G, (0, 0, -ep * .12)); objet('satin', decoupe([rentre(bord * .8)], ep * .3, .01), dedans, G, (0, 0, ep * .30)); objet('jonc', decoupe([[tuple(q) for q in Q], rentre(bord)], ep * 1.25, .012, 3), filet, G); return G
def coffret(a=1.45, h1=1.0, a2=1.75, h2=1.55):
    """un coffret à bijou à huit pétales, qui s'ouvre comme une fleur mécanique ; ouvre(u) : 0 = fermé, 1 = grand ouvert"""
    K = vide('coffret'); th = math.tan(PI / 8); L1 = math.hypot(h1, a2 - a); t1 = math.atan2(h1, a2 - a); L2 = math.hypot(h2, a2); t2 = math.atan2(h2, -a2); B = []
    o8 = lambda r: [(r / math.cos(PI / 8) * math.cos(PI / 8 + k * TAU / 8), r / math.cos(PI / 8) * math.sin(PI / 8 + k * TAU / 8)) for k in range(8)]
    objet('socle', decoupe([o8(a + .02)], .24, .04, 4), 'nuit', K, (0, 0, -.16)); objet('jonc', decoupe([o8(a + .07), o8(a - .05)], .07, .02, 3), 'platine', K, (0, 0, -.06)); objet('pied', decoupe([o8(a + .10)], .07, .02, 3), 'platine', K, (0, 0, -.30))
    objet('coussin', decoupe([o8(a - .08)], .34, .12, 6, 60), 'satin', K, (0, 0, .04))
    for k in range(8):
        V0 = vide('v', K); V0.rotation_euler.z = k * TAU / 8; H1 = vide('h1', V0, (a, 0, 0)); g = .012; w1, w2 = a * th - g, a2 * th - g
        p = cadre_plaque([(0, -w1), (L1, -w2), (L1, w2), (0, w1)], parent=H1); H2 = vide('h2', H1, (L1, 0, 0)); q = cadre_plaque([(0.012, -w2), (L2 - .05, -.012), (L2 - .05, .012), (0.012, w2)], parent=H2); tour([(0, .012), (.05, .012), (.075, 0), (.05, -.05), (0, -.05)], 20, 'platine', H2, (.55, 0, .05)); B.append((H1, H2))
        H1.rotation_mode = H2.rotation_mode = 'XYZ'
    def ouvre(u, decal=0.):
        for k, (H1, H2) in enumerate(B):
            v = u - decal * al(k, 3); q2 = sort(v / .62, 2.6) if v < .62 else 1.; q1 = ress((v - .22) / .78 * 1.0, 1.3, 5.5) if v > .22 else 0.
            H1.rotation_euler.y = -mel(t1, math.radians(6), q1); H2.rotation_euler.y = -mel(t2 - t1, math.radians(-26), q2)
    ouvre(0); return K, ouvre
def bague(e=.62, r=.98, larg=.20, pave=True, griffes=6):
    """la bague debout (l'anneau est dans le plan xz, la pierre en haut) ; rend le tout, la pierre et les griffes"""
    B = vide('bague'); A = vide('anneau', B); A.rotation_euler.x = PI / 2; tour(arrondi([(r - .075, -larg / 2), (r + .045, -larg / 2 * .9), (r + .075, 0), (r + .045, larg / 2 * .9), (r - .075, larg / 2)], .03, 4), 200, 'platine', A, ferme=True, angle=50)
    if pave:
        P = [(PI / 2 + s * (.50 + .105 * k), w) for s in (-1, 1) for k in range(9) for w in (-.045, .045)]
        for i, (a, w) in enumerate(P): o = diamant('eclat', A, ((r + .072) * math.cos(a), (r + .072) * math.sin(a), w), .046); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((math.cos(a), math.sin(a), 0)).to_track_quat('Z', 'Y')
    z = r + .10 + e * .92; GR = []
    for k in range(griffes):
        a = TAU * (k + .5) / griffes; g = vide('griffe', B, (0, 0, r + .04)); g.rotation_euler.z = a; q = vide('q', g); fil([(.04, 0, 0), (e * .42, 0, e * .30), (e * .84, 0, e * .72), (e * 1.03, 0, e * .95), (e * 1.03, 0, e * 1.06), (e * .92, 0, e * 1.15)], .036, 'platine', q); GR.append(q)
    fil([(e * .62 * math.cos(b), e * .62 * math.sin(b), r + .04 + e * .48) for b in np.linspace(0, TAU, 60, endpoint=False)], .026, 'platine', B, ferme=True); d = diamant('diamant', B, (0, 0, z), e); return B, d, GR
