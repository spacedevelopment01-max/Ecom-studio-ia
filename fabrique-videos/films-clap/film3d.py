"""Les petits films de Clap, en vraie 3D (Blender, gratuit) : le socle commun aux cinq films.
  ATELIER=<réserve> TEMPS=<minutage.json> python <film>.py <prise> <sortie> [début] [fin] [pas] [échelle %] [échantillons]
Lieux et modèles : Poly Haven (CC0). Le reste est modelé ici. Aucun style de Clap n'est utilisé."""
import json, math, os, pathlib, random, sys, time
ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'pub-clap'), str(ICI.parent / 'atelier3d')]
from scenes3d import *
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from mathutils import Euler, Matrix
import bmesh, atelier as _A, scenes3d as _S3
def lisse(ob, angle=40):
    """lisse une forme en gardant ses arêtes vives, sans passer par les outils de Blender (cent fois plus vite sur un grand décor)"""
    b = bmesh.new(); b.from_mesh(ob.data); r = R(angle)
    for f in b.faces: f.smooth = True
    for e in b.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > r: e.smooth = False
    b.to_mesh(ob.data); b.free(); return ob
def arrondi(l, p, h, r, biseau=0.02, m=None, seg=4):
    """une dalle aux coins ronds, posée à plat : largeur, profondeur, épaisseur, rayon des coins"""
    pts = [(cx + r * math.cos(R(a0 + 90 * k / 10)), cy + r * math.sin(R(a0 + 90 * k / 10))) for cx, cy, a0 in ((l / 2 - r, p / 2 - r, 0), (-l / 2 + r, p / 2 - r, 90), (-l / 2 + r, -p / 2 + r, 180), (l / 2 - r, -p / 2 + r, 270)) for k in range(11)]
    n = len(pts); me = bpy.data.meshes.new('arr'); me.from_pydata([(x, y, 0) for x, y in pts] + [(x, y, h) for x, y in pts], [], [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)]); o = objet('arr', me, m); b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(50)
    for f in me.polygons: f.use_smooth = True
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; return o
_A.lisse = _S3.lisse = lisse; _S3.arrondi = arrondi
FPS = 30; TMP = pathlib.Path(os.environ.get('TMPDIR', '/tmp')) / f'film3d-{os.getpid()}'; TMP.mkdir(parents=True, exist_ok=True)
borne = lambda u: max(0.0, min(1.0, u)); sortie_ = lambda u, p=3: 1 - (1 - borne(u)) ** p; entree_ = lambda u, p=3: borne(u) ** p
def ressort(u, f=9, a=6): return 0 if u <= 0 else 1 - math.exp(-a * u) * math.cos(f * u)
def lieu(nom, regard, force=1.0, res='4k', fond=None):
    """un vrai lieu photographié à 360° ; regard = l'angle de la photo qui se trouve en face (axe +y) ; fond = sa force quand la caméra le voit"""
    ambiance(nom, force, -90 - regard, res); w = bpy.context.scene.world.node_tree; b = w.nodes['Background']
    if fond is not None:
        n = w.nodes.new; b2 = n('ShaderNodeBackground'); b2.inputs[1].default_value = fond; w.links.new(b.inputs[0].links[0].from_socket, b2.inputs[0]); m = n('ShaderNodeMixShader'); l = n('ShaderNodeLightPath'); w.links.new(l.outputs['Is Camera Ray'], m.inputs[0]); w.links.new(b.outputs[0], m.inputs[1]); w.links.new(b2.outputs[0], m.inputs[2]); w.links.new(m.outputs[0], [x for x in w.nodes if x.type == 'OUTPUT_WORLD'][0].inputs[0])
def soleil(vers, force, c, angle=1.0):
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = force; l.angle = R(angle); l.color = lin(c); o = bpy.data.objects.new('soleil', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(vers).to_track_quat('-Z', 'Y').to_euler(); return o
def ponctuelle(x, y, z, w, c, r=.1):
    l = bpy.data.lights.new('pt', 'POINT'); l.energy = w; l.color = lin(c); l.shadow_soft_size = r; o = bpy.data.objects.new('pt', l); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); return o
def projecteur(x, y, z, vers, w, c, angle=40, flou=.4, r=.2):
    l = bpy.data.lights.new('spot', 'SPOT'); l.energy = w; l.color = lin(c); l.spot_size = R(angle); l.spot_blend = flou; l.shadow_soft_size = r; o = bpy.data.objects.new('spot', l); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (Vector(vers) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
SUIVIS = {}
def ecran_suivi(nom, o, reflet=None, force=1.2):
    """un écran éteint pour la caméra, mais dont la lumière se reflète sur le reste ; ses quatre coins sont suivis, et l'image y est posée après"""
    m = emission('suivi', image=reflet, force=force) if reflet else emission('suivi', '#0a0e24', force); t = m.node_tree; e = t.nodes[m['e']]; s = [x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'][0]; n = t.nodes.new; b = n('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (.002, .002, .003, 1); b.inputs['Roughness'].default_value = .16; b.inputs['Specular IOR Level'].default_value = .35; l = n('ShaderNodeLightPath'); x = n('ShaderNodeMixShader')
    t.links.new(l.outputs['Is Camera Ray'], x.inputs[0]); t.links.new(e.outputs[0], x.inputs[1]); t.links.new(b.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], s.inputs[0]); o.data.materials.clear(); o.data.materials.append(m); SUIVIS[nom] = o; return m
def coins(o):
    from bpy_extras.object_utils import world_to_camera_view as w; s = bpy.context.scene; B = [v.co for v in o.data.vertices]; x0, x1, z0, z1 = min(b.x for b in B), max(b.x for b in B), min(b.z for b in B), max(b.z for b in B); Q = [w(s, s.camera, o.matrix_world @ Vector(p)) for p in ((x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0))]; return [[round(q.x * 1080, 3), round((1 - q.y) * 1920, 3), round(q.z, 4)] for q in Q]
def ecran_de(o, m): o.data.materials.clear(); o.data.materials.append(m)
def police(t, p='Inter-Black'):
    L = sorted(POLICES.glob(p + '*')) or sorted(POLICES.glob('*Black*')) or sorted(POLICES.glob('*.ttf')); return ImageFont.truetype(str(L[0]), t)
def charniere(p): return [c for c in p.children if c.type == 'EMPTY'][0]
def ouvrir(ch, o): ch.rotation_euler.x = R(-(o - 90))
def mots(chemin=None):
    """le minutage de la voix : rend T(phrase, mot) = l'instant où ce mot commence"""
    d = json.loads(pathlib.Path(chemin or os.environ['TEMPS']).read_text()); return d
def lire_exr(f):
    """les couches d'un fichier de calcul : {nom: image}"""
    import OpenEXR
    with OpenEXR.File(str(f), separate_channels=True) as q: return {f'{p.name()}.{k}': np.asarray(v.pixels) for p in q.parts for k, v in p.channels.items()}
def trajets(s, anim, D, n):
    """pour chaque instant qui n'a pas été calculé : où se trouvait chaque point dans les deux images calculées qui l'entourent.
    On relit seulement la position et le numéro de l'objet (une passe très rapide) : l'image intermédiaire est ensuite reprise au point près."""
    t0 = time.time(); K = sorted(int(f.stem) for f in D.glob('[0-9]*.exr') if f.stat().st_size > 1000); W_, H_ = 540, 960; s.render.resolution_percentage = 50; s.cycles.samples = 1; s.cycles.use_adaptive_sampling = False; s.cycles.use_denoising = False; s.cycles.max_bounces = 0; s.cycles.pixel_filter_type = 'BOX'; v = bpy.context.view_layer; v.use_pass_position = True; uni = bpy.data.materials.new('uni'); uni.use_nodes = True; N_ = uni.node_tree; N_.nodes.clear(); N_.links.new(N_.nodes.new('ShaderNodeEmission').outputs[0], N_.nodes.new('ShaderNodeOutputMaterial').inputs[0]); v.material_override = uni; [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.type == 'LIGHT']; v.use_pass_object_index = True; s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '32'; s.render.image_settings.exr_codec = 'NONE'
    V_ = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('vitre')]; [setattr(o, 'hide_render', True) for o in V_]   # une vitre claire : c'est ce qu'il y a derrière qu'on suit
    O = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE', 'FONT') and o not in V_]; [setattr(o, 'pass_index', i + 1) for i, o in enumerate(O)]; tmp = str(TMP / 'passe.exr'); C = s.camera; s.cycles.use_animated_seed = False; J = {}
    def passe(i):
        anim(i / FPS); C.data.dof.use_dof = False; v.update(); s.render.filepath = tmp; bpy.ops.render.render(write_still=True); Q = lire_exr(tmp); po = np.stack([next(x for k, x in Q.items() if 'Position' in k and k.endswith('.' + z)) for z in 'XYZ'], -1); ix = next((x for k, x in Q.items() if 'Index' in k), None); assert ix is not None, list(Q); po = np.asarray(po, np.float32).reshape(H_, W_, 3); ix = np.rint(np.asarray(ix, np.float32).reshape(H_, W_, -1)[..., 0]).astype(np.int32)
        P = np.array(C.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=1080, y=1920) @ C.matrix_world.inverted()); T = np.stack([np.eye(4)] + [np.array(o.matrix_world) for o in O]); return po, ix, P, T
    def pur(ix):   # loin du bord d'un autre objet : là, l'image calculée n'est mêlée à rien
        m = np.ones(ix.shape, bool)
        for dy in range(-2, 3):
            for dx in range(-2, 3): m &= np.roll(ix, (dy, dx), (0, 1)) == ix
        return m
    def loin(ix, r=6):   # encore plus loin : le bord flou d'un objet qui bouge ne laisse pas de trace derrière lui
        import cv2
        e = (ix != np.roll(ix, 1, 0)) | (ix != np.roll(ix, 1, 1)); e[0] = False; e[:, 0] = False; return cv2.distanceTransform((~e).astype(np.uint8), cv2.DIST_L2, 5) > r
    for k in K: _, ix, P, T = passe(k); J[k] = (ix, P, T, pur(ix), loin(ix))
    yy, xx = np.mgrid[0:H_, 0:W_]
    for i in range(n + 1):
        if i in J or i > K[-1]: continue
        a = max((k for k in K if k < i), default=K[0]); b = min(k for k in K if k > i); po, ix, _, T = passe(i); Ti = np.linalg.pinv(T); I = ix.reshape(-1); po = po.reshape(-1, 3).copy()
        for j, o in enumerate(O):   # un sol mouillé : ce qu'on y voit est un reflet, plus loin que le sol lui-même
            if 'miroir' in o: q = I == j + 1; v_ = po[q] - np.array(C.matrix_world.translation, np.float32); po[q] += v_ / (np.linalg.norm(v_, axis=1, keepdims=True) + 1e-6) * o['miroir']
        h = np.concatenate([po, np.ones((H_ * W_, 1), np.float32)], 1); g = I > 0; r = {}; G = {}
        for nom, k in (('a', a), ('b', b)):
            ik, P, Tk, pk, lk = J[k]; M = (P @ Tk @ Ti).astype(np.float32); d = np.zeros((H_ * W_, 2), np.float32); q = np.einsum('nij,nj->ni', M[I[g]], h[g]); w = np.maximum(1e-6, q[:, 3]); X, Y = (q[:, 0] / w + 1) / 2 * W_ - .5, (1 - (q[:, 1] / w + 1) / 2) * H_ - .5; d[g, 0] = X - xx.reshape(-1)[g]; d[g, 1] = Y - yy.reshape(-1)[g]; u = np.zeros(H_ * W_, bool); XI, YI = np.clip(np.rint(X), 0, W_ - 1).astype(int), np.clip(np.rint(Y), 0, H_ - 1).astype(int); ok = np.zeros(g.sum(), bool)
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): ok |= ik[np.clip(YI + dy, 0, H_ - 1), np.clip(XI + dx, 0, W_ - 1)] == I[g]
            dd = (X > -1) & (X < W_) & (Y > -1) & (Y < H_); u[g] = ok & dd; w = np.zeros(H_ * W_, bool); w[g] = dd & (ik[YI, XI] == I[g]) & pk[YI, XI]; wl = w.copy(); wl[g] &= lk[YI, XI]; G[nom] = (d, u, w, wl)
        ici = np.stack([xx.reshape(-1), yy.reshape(-1)], 1).astype(np.float32); vu = G['a'][2] | G['b'][2]; mal = g & loin(ix, 4).reshape(-1) & ~vu   # caché dans les deux images : on prend le point visible le plus proche du même objet
        for j in np.unique(I[mal]):
            s_ = (I == j) & vu; m_ = mal & (I == j)
            if s_.sum() < 40: continue
            import cv2
            _, lab = cv2.distanceTransformWithLabels((~s_).reshape(H_, W_).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); lab = lab.reshape(-1); ou = np.zeros(lab.max() + 1, np.int64); ou[lab[s_]] = np.flatnonzero(s_); q = ou[lab[m_]]
            for d, u, w, wl in G.values(): d[m_] = ici[q] + d[q] - ici[m_]; u[m_] = u[q]; w[m_] = w[q]; wl[m_] = wl[q]
        for nom, (d, u, w, wl) in G.items(): r['d' + nom] = np.clip(d * 32, -32000, 32000).astype(np.int16).reshape(H_, W_, 2); r['v' + nom], r['p' + nom], r['l' + nom] = (np.packbits(z_.reshape(H_, W_)) for z_ in (u, w, wl))
        np.savez_compressed(D / f't-{i:04d}.npz', g=np.packbits(g.reshape(H_, W_)), a=a, b=b, **r)
    print('trajets', len(K), 'repères', round(time.time() - t0, 1), 's', flush=True)
def lancer(prises, detoure=False):
    """rend une prise : python <film>.py <prise> <sortie> [échelle %] [échantillons] [part/parts] ; prises[nom] = (fonction, durée, images à calculer)
    Ce qui est déjà fait est gardé. La position des écrans est écrite pour chaque instant dans coins.json."""
    nom, sortie, *r = sys.argv[1:]; pc, ech, part = (int(r[0]) if r else 67), (int(r[1]) if len(r) > 1 else 16), [int(x) for x in (r[2] if len(r) > 2 else '0/1').split('/')]; D = pathlib.Path(sortie); D.mkdir(parents=True, exist_ok=True)
    fn, duree, L = prises[nom]; s = reglage(ech=ech, expo=.35, pc=pc); s.cycles.samples = ech; s.cycles.adaptive_min_samples = 4; s.render.use_persistent_data = True; s.cycles.denoising_prefilter = 'FAST'; s.cycles.denoising_quality = 'BALANCED'; s.view_settings.look = 'AgX - Medium High Contrast'; x = 'jpg'
    if detoure: x = 'exr'; s.render.film_transparent = True; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'ZIP'
    t0 = time.time(); SUIVIS.clear(); anim = fn(); n = int(round(duree * FPS)); C = {k: [] for k in SUIVIS}
    if part[0] == 0:
        for i in range(n + 1):
            anim(i / FPS); bpy.context.view_layer.update()
            for k, o in SUIVIS.items(): C[k].append(None if o.hide_render else coins(o))
        (D / 'coins.json').write_text(json.dumps(C))
    print('décor', round(time.time() - t0, 1), 's', flush=True)
    for i in ([int(v) for v in os.environ['IMAGES'].split(',')] if os.environ.get('IMAGES') else sorted(set(min(n, v) for v in L))[part[0]::part[1]]):
        p = D / f'{i:04d}.{x}'
        if p.exists() and p.stat().st_size > 1000 and not os.environ.get('IMAGES'): continue
        t0 = time.time(); anim(i / FPS); s.cycles.seed = i; q = str(p) + f'.part.{x}'; s.render.filepath = q; bpy.ops.render.render(write_still=True); os.replace(q, p); print(nom, i, round(time.time() - t0, 1), 's', flush=True)
    if detoure and part[0] == 0 and not os.environ.get('IMAGES'):
        while len([v for v in set(min(n, v) for v in L) if not (D / f'{v:04d}.{x}').exists()]): time.sleep(1)
        trajets(s, anim, D, n)
