"""La scène Blender : construit le parcours en 3D à partir du plan (plan.json), l'anime, et rend les images.

Marche de deux façons :
  - module bpy :          python scene_blender.py -- --plan plan.json --qualite apercu --sortie images/
  - Blender installé :    blender -b -P scene_blender.py -- --plan plan.json --qualite final --sortie images/
Compatible Blender 3.6 à 5.x : chaque nom d'entrée de nœud est testé avant usage (ils ont changé selon les versions).

Options : --univers N (sinon celui du plan) ; --qualite apercu|final ; --images 30,60,90 (images précises) ou
--debut / --fin (numéros d'images) ; --echantillons N ; --appareil auto|cpu ; --assembler (fabrique le MP4 avec le son
dans Blender, sans ffmpeg séparé : --son son.wav --video sortie.mp4 --sortie images/).
"""
import sys, os, json, math, time

ICI = os.path.dirname(os.path.abspath(__file__))
try:   # sous Windows, la console peut ne pas accepter les accents : on remplace plutôt que d'échouer
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
sys.path.insert(0, ICI)
import bpy
from mathutils import Matrix, Vector
import univers as UNIV

VERSION = bpy.app.version


# ===================================================================================== compatibilité entre versions
def entree(noeud, *noms):
    for n in noms:
        if n in noeud.inputs:
            return noeud.inputs[n]
    return None


def regler(noeud, valeur, *noms):
    s = entree(noeud, *noms)
    if s is not None:
        try:
            s.default_value = valeur
        except Exception:
            pass
    return s


def principled(nt):
    for n in nt.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            return n
    return nt.nodes.new('ShaderNodeBsdfPrincipled')


def nouveau_materiau(nom):
    m = bpy.data.materials.new(nom)
    try:
        m.use_nodes = True
    except Exception:
        pass
    return m


def sortie_materiau(nt):
    for n in nt.nodes:
        if n.type == 'OUTPUT_MATERIAL':
            return n
    return nt.nodes.new('ShaderNodeOutputMaterial')


def attribut_objet(nt, nom):
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_type = 'OBJECT'
    a.attribute_name = nom
    return a


def lier(nt, a, b):
    if a is not None and b is not None:
        nt.links.new(a, b)


def sortie_noeud(n, *noms):
    for x in noms:
        if x in n.outputs:
            return n.outputs[x]
    return n.outputs[0]


def math_noeud(nt, op, a=None, b=None, va=0.0, vb=0.0):
    m = nt.nodes.new('ShaderNodeMath'); m.operation = op
    m.inputs[0].default_value = va; m.inputs[1].default_value = vb
    if a is not None: lier(nt, a, m.inputs[0])
    if b is not None: lier(nt, b, m.inputs[1])
    return m.outputs[0]


def melange_couleur(nt, fac, c1, c2):
    """mélange de deux couleurs (ShaderNodeMix en 3.4+, MixRGB avant)"""
    try:
        m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'
        ins = [s for s in m.inputs if s.type == 'RGBA']; fs = m.inputs[0]
        outs = [s for s in m.outputs if s.type == 'RGBA'][0]
    except Exception:
        m = nt.nodes.new('ShaderNodeMixRGB'); ins = [m.inputs[1], m.inputs[2]]; fs = m.inputs[0]; outs = m.outputs[0]
    for s, c in ((ins[0], c1), (ins[1], c2)):
        if isinstance(c, tuple): s.default_value = (*c, 1) if len(c) == 3 else c
        else: lier(nt, c, s)
    if isinstance(fac, (int, float)): fs.default_value = fac
    else: lier(nt, fac, fs)
    return outs


def invisible_camera(obj):
    if hasattr(obj, 'visible_camera'):
        obj.visible_camera = False
    else:
        try:
            obj.cycles_visibility.camera = False
        except Exception:
            pass


def ombre_portee(obj, oui):
    if hasattr(obj, 'visible_shadow'):
        obj.visible_shadow = oui
    else:
        try:
            obj.cycles_visibility.shadow = oui
        except Exception:
            pass


# ===================================================================================== matériaux
def mat_pbr(nom, couleur, metal=0.0, rugo=0.4, spec=0.5, vernis=0.0):
    m = nouveau_materiau(nom); nt = m.node_tree; b = principled(nt)
    regler(b, (*couleur, 1), 'Base Color'); regler(b, metal, 'Metallic'); regler(b, rugo, 'Roughness')
    regler(b, spec, 'Specular IOR Level', 'Specular')
    if vernis:
        regler(b, vernis, 'Coat Weight', 'Clearcoat'); regler(b, 0.05, 'Coat Roughness', 'Clearcoat Roughness')
    return m


def mat_actif(nom, couleur, metal, rugo, motif=None, force=6.0, fond_allume=0.0, vernis=0.0):
    """matière qui s'allume : émission = attribut d'objet « allume » (0 avant le contact) x teinte (« teinte »).
    motif : None (tout l'objet), 'bandes' (bandes longitudinales sur une capsule), 'bord' (liseré sur une plaque),
            'progres' (tube : éclairé jusqu'à l'attribut « progres », le long de U)."""
    m = mat_pbr(nom, couleur, metal, rugo, vernis=vernis)
    nt = m.node_tree; b = principled(nt)
    al = sortie_noeud(attribut_objet(nt, 'allume'), 'Fac')
    te = attribut_objet(nt, 'teinte').outputs['Color']
    if motif == 'bandes':
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        lier(nt, tc.outputs['Object'], sep.inputs[0])
        ang = math_noeud(nt, 'ARCTAN2', sep.outputs['Y'], sep.outputs['X'])
        u = math_noeud(nt, 'MULTIPLY', ang, None, vb=4 / (2 * math.pi))
        fr = math_noeud(nt, 'FRACT', u)
        bande = math_noeud(nt, 'LESS_THAN', fr, None, vb=0.16)
        intens = math_noeud(nt, 'MULTIPLY_ADD', bande, None, va=0, vb=force * 3.2) if False else None
        k = math_noeud(nt, 'MULTIPLY', bande, None, vb=force * 2.0)
        k = math_noeud(nt, 'ADD', k, None, vb=force * 1.0)
        fs = math_noeud(nt, 'MULTIPLY', k, al)
        col = melange_couleur(nt, bande, te, (1.0, 1.0, 1.0))
        col = melange_couleur(nt, 0.55, col, te)
    elif motif == 'bord':
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        lier(nt, tc.outputs['Generated'], sep.inputs[0])
        # liseré sur le dessus, côté avant (y petit) : la plaque garde une partie sombre
        bord = math_noeud(nt, 'LESS_THAN', sep.outputs['Y'], None, vb=0.42)
        haut = math_noeud(nt, 'GREATER_THAN', sep.outputs['Z'], None, vb=0.5)
        z = math_noeud(nt, 'MULTIPLY', bord, haut)
        k = math_noeud(nt, 'MULTIPLY_ADD', z, None, vb=force) if False else math_noeud(nt, 'MULTIPLY', z, None, vb=force)
        k = math_noeud(nt, 'ADD', k, None, vb=fond_allume)
        fs = math_noeud(nt, 'MULTIPLY', k, al)
        col = te
    elif motif == 'progres':
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        lier(nt, tc.outputs['UV'], sep.inputs[0])
        pr = sortie_noeud(attribut_objet(nt, 'progres'), 'Fac')
        z = math_noeud(nt, 'LESS_THAN', sep.outputs['X'], pr)
        fs = math_noeud(nt, 'MULTIPLY', z, al)
        fs = math_noeud(nt, 'MULTIPLY', fs, None, vb=force)
        col = te
    else:
        fs = math_noeud(nt, 'MULTIPLY', al, None, vb=force)
        col = te
    lier(nt, col, entree(b, 'Emission Color', 'Emission'))
    lier(nt, fs, entree(b, 'Emission Strength'))
    return m


def mat_tube(nom, force_bord=4.5, force_coeur=0.18):
    """tube transparent : paroi presque invisible, contours lumineux fins (effet de bord), reflets ; éteint = à peine
    teinté ; allumé (le long de U jusqu'à « progres ») = bord et cœur colorés lumineux."""
    m = nouveau_materiau(nom); nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = sortie_materiau(nt)
    al = sortie_noeud(attribut_objet(nt, 'allume'), 'Fac')
    pr = sortie_noeud(attribut_objet(nt, 'progres'), 'Fac')
    te = attribut_objet(nt, 'teinte').outputs['Color']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    lier(nt, tc.outputs['UV'], sep.inputs[0])
    eclaire = math_noeud(nt, 'LESS_THAN', sep.outputs['X'], pr)
    e = math_noeud(nt, 'MULTIPLY', eclaire, al)
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.08
    bord = math_noeud(nt, 'POWER', lw.outputs['Facing'], None, vb=3.0)
    # éteint : bord très faible ; allumé : bord fort + cœur
    k_bord = math_noeud(nt, 'MULTIPLY_ADD', e, None, va=0, vb=0) if False else None
    fb = math_noeud(nt, 'MULTIPLY', e, None, vb=force_bord)
    fb = math_noeud(nt, 'ADD', fb, None, vb=0.12)
    fb = math_noeud(nt, 'MULTIPLY', fb, bord)
    fc = math_noeud(nt, 'MULTIPLY', e, None, vb=force_coeur)
    f = math_noeud(nt, 'ADD', fb, fc)
    em = nt.nodes.new('ShaderNodeEmission')
    lier(nt, te, em.inputs['Color']); lier(nt, f, em.inputs['Strength'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    lier(nt, melange_couleur(nt, 0.3, te, (1.0, 1.0, 1.0)), tr.inputs['Color'])
    gl = nt.nodes.new('ShaderNodeBsdfGlossy') if 'ShaderNodeBsdfGlossy' in dir(bpy.types) else nt.nodes.new('ShaderNodeBsdfAnisotropic')
    regler(gl, 0.06, 'Roughness')
    fres = nt.nodes.new('ShaderNodeFresnel'); fres.inputs['IOR'].default_value = 1.45
    mx = nt.nodes.new('ShaderNodeMixShader')
    lier(nt, fres.outputs[0], mx.inputs[0]); lier(nt, tr.outputs[0], mx.inputs[1]); lier(nt, gl.outputs[0], mx.inputs[2])
    add = nt.nodes.new('ShaderNodeAddShader')
    lier(nt, mx.outputs[0], add.inputs[0]); lier(nt, em.outputs[0], add.inputs[1])
    lier(nt, add.outputs[0], out.inputs['Surface'])
    try:
        m.blend_method = 'BLEND'
    except Exception:
        pass
    return m


def mat_emission(nom, couleur, force):
    m = nouveau_materiau(nom); nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = sortie_materiau(nt); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1); em.inputs['Strength'].default_value = force
    lier(nt, em.outputs[0], out.inputs['Surface'])
    return m


def mat_mur(cfg):
    f = cfg['fond']
    m = mat_pbr('mur', f['mur_couleurs'][0], 0.0, f['mur_rugosite'], spec=0.3)
    nt = m.node_tree; b = principled(nt)
    tx = nt.nodes.new('ShaderNodeTexNoise'); regler(tx, f['mur_echelle'], 'Scale'); regler(tx, 3.0, 'Detail')
    cols = f['mur_couleurs']
    if len(cols) > 2:
        # plusieurs teintes très sombres qui se fondent (vert, bleu, violet, brun)
        tx2 = nt.nodes.new('ShaderNodeTexNoise'); regler(tx2, f['mur_echelle'] * 0.7, 'Scale'); regler(tx2, 1.0, 'Detail')
        c = melange_couleur(nt, sortie_noeud(tx, 'Fac'), cols[0], cols[1])
        c2 = melange_couleur(nt, sortie_noeud(tx2, 'Fac'), cols[2], cols[3])
        tx3 = nt.nodes.new('ShaderNodeTexNoise'); regler(tx3, f['mur_echelle'] * 0.45, 'Scale')
        c = melange_couleur(nt, sortie_noeud(tx3, 'Fac'), c, c2)
    else:
        c = melange_couleur(nt, sortie_noeud(tx, 'Fac'), cols[0], cols[1])
    lier(nt, c, entree(b, 'Base Color'))
    if f['mur_relief'] > 0:
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = f['mur_relief']
        regler(bp, 0.002, 'Distance')
        tx4 = nt.nodes.new('ShaderNodeTexNoise'); regler(tx4, f['mur_echelle'] * 3, 'Scale'); regler(tx4, 6.0, 'Detail')
        lier(nt, sortie_noeud(tx4, 'Fac'), bp.inputs['Height']); lier(nt, bp.outputs['Normal'], entree(b, 'Normal'))
    return m


def mat_bille(genre):
    if genre == 'noire':
        return mat_pbr('bille', (0.006, 0.006, 0.007), 0.3, 0.13, spec=0.6, vernis=0.6)
    if genre == 'noire-metal':
        return mat_pbr('bille', (0.004, 0.004, 0.005), 0.0, 0.06, spec=1.0, vernis=1.0)
    if genre == 'chrome':
        return mat_pbr('bille', (0.92, 0.92, 0.95), 1.0, 0.04)
    # multicolore : petites facettes colorées lumineuses (boule de cristal / mini boule disco)
    m = mat_pbr('bille', (0.9, 0.9, 0.9), 0.0, 0.12, spec=0.9, vernis=1.0)
    nt = m.node_tree; b = principled(nt)
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); regler(vo, 55.0, 'Scale')   # ~7 facettes sur le diamètre
    tc = nt.nodes.new('ShaderNodeTexCoord'); lier(nt, tc.outputs['Object'], vo.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    el = cr.color_ramp.elements
    el[0].color = (1.0, 0.25, 0.5, 1); el[1].color = (0.2, 0.6, 1.0, 1)
    for pos, c in ((0.2, (1.0, 0.95, 0.2, 1)), (0.4, (0.3, 1.0, 0.5, 1)), (0.6, (1, 1, 1, 1)), (0.8, (0.7, 0.3, 1.0, 1))):
        e = el.new(pos); e.color = c
    cr.color_ramp.interpolation = 'CONSTANT'
    lier(nt, sortie_noeud(vo, 'Color'), cr.inputs[0])
    blanc = melange_couleur(nt, 0.2, cr.outputs[0], (1.0, 1.0, 1.0))
    lier(nt, blanc, entree(b, 'Base Color'))
    lier(nt, blanc, entree(b, 'Emission Color', 'Emission'))
    regler(b, 0.35, 'Emission Strength')
    return m


# ===================================================================================== géométrie
def maillage(nom, verts, faces, mat=None, lisse=True, uv=None, indices_mat=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if indices_mat is not None:
        for p, k in zip(me.polygons, indices_mat):
            p.material_index = k
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                lay.data[li].uv = uv[vi]
    if lisse:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    if isinstance(mat, (list, tuple)):
        for m in mat:
            me.materials.append(m)
    elif mat is not None:
        me.materials.append(mat)
    return ob


def balayage(nom, chemin, profil, ferme, mat, lisse=True):
    """fait glisser un profil 2D (u selon la normale dans le plan, v selon y) le long d'un chemin plan (x, z).
    UV : u = abscisse curviligne relative (0..1), v = position dans le profil."""
    n = len(chemin)
    L = [0.0]
    for k in range(1, n):
        L.append(L[-1] + math.dist(chemin[k], chemin[k - 1]))
    Ltot = max(L[-1], 1e-6)
    verts, uv = [], []
    m = len(profil)
    for k in range(n):
        a = chemin[max(0, k - 1)]; b = chemin[min(n - 1, k + 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]; ln = math.hypot(tx, tz) or 1; tx /= ln; tz /= ln
        nx, nz = -tz, tx
        for j, (pu, pv) in enumerate(profil):
            verts.append((chemin[k][0] + pu * nx, pv, chemin[k][1] + pu * nz))
            uv.append((L[k] / Ltot, j / max(1, m - 1)))
    faces = []
    jm = m if ferme else m - 1
    for k in range(n - 1):
        for j in range(jm):
            j2 = (j + 1) % m
            faces.append((k * m + j, k * m + j2, (k + 1) * m + j2, (k + 1) * m + j))
    return maillage(nom, verts, faces, mat, lisse, uv)


def boite(nom, lx, ly, lz, mat, biseau=0.0):
    x, y, z = lx / 2, ly / 2, lz / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = maillage(nom, v, f, mat, lisse=False)
    if biseau > 0:
        md = ob.modifiers.new('biseau', 'BEVEL'); md.width = biseau; md.segments = 3
        try:
            md.harden_normals = True
        except Exception:
            pass
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def cylindre(nom, r, h, mat, seg=24, fermer=True):
    v, f = [], []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        v.append((r * math.cos(a), r * math.sin(a), -h / 2)); v.append((r * math.cos(a), r * math.sin(a), h / 2))
    for k in range(seg):
        k2 = (k + 1) % seg
        f.append((2 * k, 2 * k2, 2 * k2 + 1, 2 * k + 1))
    if fermer:
        f.append(tuple(2 * k for k in reversed(range(seg)))); f.append(tuple(2 * k + 1 for k in range(seg)))
    return maillage(nom, v, f, mat)


def sphere(nom, r, mat, seg=48, anneaux=24, allonge=0.0, facettes=False):
    """sphère UV avec de vrais pôles ; allonge > 0 = capsule (deux hémisphères écartés de « allonge » le long de z)"""
    eq = anneaux // 2
    bagues = [(math.pi * i / anneaux, allonge / 2) for i in range(1, eq + 1)]
    if allonge > 0:
        bagues.append((math.pi / 2, -allonge / 2))
    bagues += [(math.pi * i / anneaux, -allonge / 2) for i in range(eq + 1, anneaux)]
    v = [(0, 0, r + allonge / 2)]
    for (th, zo) in bagues:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v.append((r * math.sin(th) * math.cos(a), r * math.sin(th) * math.sin(a), r * math.cos(th) + zo))
    v.append((0, 0, -r - allonge / 2))
    f = []
    nb = len(bagues)
    for k in range(seg):
        f.append((0, 1 + k, 1 + (k + 1) % seg))
    for i in range(nb - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            f.append((1 + i * seg + k, 1 + (i + 1) * seg + k, 1 + (i + 1) * seg + k2, 1 + i * seg + k2))
    bas = len(v) - 1
    for k in range(seg):
        f.append((1 + (nb - 1) * seg + k, bas, 1 + (nb - 1) * seg + (k + 1) % seg))
    return maillage(nom, v, f, mat, lisse=not facettes)


def capsule_ouverte(nom, R, L, mats, seg=40):
    """capsule musicale : cylindre ouvert (paroi épaisse), bords arrondis (bourrelets toriques) aux deux bouts.
    matériau 0 = corps (bandes lumineuses), matériau 1 = bourrelets (anneaux très lumineux une fois allumée)"""
    e = 0.12 * R
    v, f, im = [], [], []
    def anneau(rr, z):
        base = len(v)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v.append((rr * math.cos(a), rr * math.sin(a), z))
        return base
    h = L / 2 - e
    zs = [-h + 2 * h * i / 6 for i in range(7)]
    ext = [anneau(R, z) for z in zs]
    inn = [anneau(R - e * 1.6, z) for z in zs]
    for rings, sens in ((ext, 1), (inn, -1)):
        for i in range(len(rings) - 1):
            for k in range(seg):
                k2 = (k + 1) % seg
                a, b, c, d = rings[i] + k, rings[i] + k2, rings[i + 1] + k2, rings[i + 1] + k
                f.append((a, b, c, d) if sens > 0 else (d, c, b, a)); im.append(0)
    # bourrelets : demi-tores qui relient l'extérieur à l'intérieur à chaque bout
    rc = (2 * R - e * 1.6) / 2; rt = (R - (R - e * 1.6)) / 2
    for bout, z0 in ((1, h), (-1, -h)):
        tours = []
        for j in range(9):
            b = math.pi * j / 8
            rr = rc + rt * math.cos(b); z = z0 + bout * rt * math.sin(b)
            tours.append(anneau(rr, z))
        for i in range(len(tours) - 1):
            for k in range(seg):
                k2 = (k + 1) % seg
                a, b, c, d = tours[i] + k, tours[i] + k2, tours[i + 1] + k2, tours[i + 1] + k
                f.append((a, b, c, d) if bout > 0 else (d, c, b, a)); im.append(1)
    return maillage(nom, v, f, mats, lisse=True, indices_mat=im)


def icosphere(nom, r, mat, sub=2, lisse=False):
    me = bpy.data.meshes.new(nom)
    import bmesh
    bm = bmesh.new()
    try:
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    except TypeError:
        bmesh.ops.create_icosphere(bm, subdivisions=sub, diameter=r)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = lisse
    ob = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def tore(nom, R, r, mat, seg=32, segr=10):
    v, f = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(segr):
            b = 2 * math.pi * j / segr
            v.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    for i in range(seg):
        for j in range(segr):
            f.append((i * segr + j, ((i + 1) % seg) * segr + j, ((i + 1) % seg) * segr + (j + 1) % segr,
                      i * segr + (j + 1) % segr))
    return maillage(nom, v, f, mat)


def tige(nom, a, b, r, mat):
    """cylindre fin entre deux points 3D"""
    a, b = Vector(a), Vector(b)
    d = b - a
    ob = cylindre(nom, r, d.length, mat, seg=10)
    ob.location = (a + b) / 2
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return ob


# ===================================================================================== animation
def cle(ob, prop, valeurs, interpolation=None):
    """valeurs = [(image, valeur)] sur une propriété personnalisée '["nom"]' ou un chemin RNA"""
    for (f, val) in valeurs:
        if prop.startswith('['):
            nom = prop[2:-2]
            ob[nom] = val
        else:
            setattr(ob, prop, val)
        ob.keyframe_insert(prop, frame=f)
    if interpolation:
        regler_interpolation(ob, interpolation)


def courbes(ad):
    """f-courbes d'une animation (Blender 3.6 → 4.x : action.fcurves ; 5.x : calques et créneaux)"""
    if ad is None or ad.action is None:
        return []
    act = ad.action
    if hasattr(act, 'fcurves') and act.fcurves is not None:
        try:
            return list(act.fcurves)
        except Exception:
            pass
    res = []
    for lay in getattr(act, 'layers', []):
        for st in lay.strips:
            for cb in getattr(st, 'channelbags', []):
                res.extend(cb.fcurves)
    return res


def regler_interpolation(ob, mode):
    for fc in courbes(ob.animation_data):
        for k in fc.keyframe_points:
            k.interpolation = mode


def activation(ob, f, couleur, flash=1.7, tenue=1.0, contact=None):
    """« allume » : 0 jusqu'à l'image f-1 incluse, éclair à l'image f, puis tenue (l'élément reste allumé)"""
    ob['teinte'] = tuple(couleur)
    if contact is not None:
        ob['contact'] = int(contact)
    vals = [(0, 0.0)]
    if f > 1:
        vals.append((f - 1, 0.0))
    vals += [(f, flash), (f + 6, tenue * 1.15), (f + 14, tenue)]
    cle(ob, '["allume"]', vals)
    for fc in courbes(ob.animation_data):
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'


# ===================================================================================== construction
class Scene:
    def __init__(self, plan, numero, qualite, fps):
        self.plan = plan; self.U = UNIV.UNIVERS[numero]; self.n = numero; self.q = qualite; self.fps = fps
        self.r = plan['rayon']
        self.mats = {}
        self.f_fin = None

    def couleur(self, el, idx=None):
        pal = self.U['couleurs']
        if self.U['par_groupe']:
            g = el.get('groupe', 0)
            return pal[g % len(pal)]
        k = el.get('couleur', 0) if idx is None else idx
        return pal[(k * 5 + self.plan.get('graine', 0)) % len(pal)]

    def image(self, t):
        return int(math.floor(t * self.fps + 0.5))

    # ------------------------------------------------------------------ fond, monde, lumières
    def fond(self, xmin, xmax, zmin, zmax):
        f = self.U['fond']
        w = bpy.data.worlds.new('monde'); bpy.context.scene.world = w
        try:
            w.use_nodes = True
        except Exception:
            pass
        bg = w.node_tree.nodes.get('Background') or [n for n in w.node_tree.nodes if n.type == 'BACKGROUND'][0]
        bg.inputs[0].default_value = (*f['monde'], 1); bg.inputs[1].default_value = 1.0
        y = f['mur_y']
        cx, cz = (xmin + xmax) / 2, (zmin + zmax) / 2
        lx, lz = (xmax - xmin) + 14, (zmax - zmin) + 14
        mur = maillage('mur', [(-lx / 2, 0, -lz / 2), (lx / 2, 0, -lz / 2), (lx / 2, 0, lz / 2), (-lx / 2, 0, lz / 2)],
                       [(0, 3, 2, 1)], mat_mur(self.U), lisse=False)
        mur.location = (cx, y, cz)
        L = self.U['lumieres']
        if L['cle'] > 0:
            # grande source douce au-dessus, côté caméra : les métaux sombres ont des reflets longs (bandes blanches)
            ld = bpy.data.lights.new('cle', 'AREA'); ld.energy = L['cle']; ld.size = 3.0
            try:
                ld.shape = 'RECTANGLE'; ld.size_y = 1.2
            except Exception:
                pass
            self.cle_lum = bpy.data.objects.new('cle', ld); bpy.context.scene.collection.objects.link(self.cle_lum)
            self.cle_lum.rotation_euler = (math.radians(35), 0, 0)

    # ------------------------------------------------------------------ éléments
    def mat(self, cle_, fab):
        if cle_ not in self.mats:
            self.mats[cle_] = fab()
        return self.mats[cle_]

    def lumiere_element(self, nom, pos, couleur, f, energie, rayon=0.05):
        if energie <= 0:
            return
        ld = bpy.data.lights.new(nom, 'POINT'); ld.color = couleur
        try:
            ld.shadow_soft_size = rayon
        except Exception:
            pass
        ob = bpy.data.objects.new(nom, ld); bpy.context.scene.collection.objects.link(ob)
        ob.location = pos
        invisible_camera(ob)
        ld.energy = 0.0; ld.keyframe_insert('energy', frame=0)
        if f > 1:
            ld.energy = 0.0; ld.keyframe_insert('energy', frame=f - 1)
        ld.energy = energie * 2.2; ld.keyframe_insert('energy', frame=f)
        ld.energy = energie; ld.keyframe_insert('energy', frame=f + 10)
        for fc in courbes(ld.animation_data):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'

    def halo_fond(self, nom, pos, couleur, f, energie, tenue):
        """grande lumière colorée douce entre l'élément et le mur : à l'allumage, sa couleur se projette sur le fond
        en halo diffus, puis reste en lueur douce (tenue x énergie). Éteinte jusqu'à l'image du contact."""
        ld = bpy.data.lights.new(nom, 'POINT'); ld.color = couleur
        try:
            ld.shadow_soft_size = 0.3
        except Exception:
            pass
        ob = bpy.data.objects.new(nom, ld); bpy.context.scene.collection.objects.link(ob)
        invisible_camera(ob)
        ob.location = pos
        ld.energy = 0.0; ld.keyframe_insert('energy', frame=0)
        if f > 1:
            ld.keyframe_insert('energy', frame=f - 1)
        ld.energy = energie; ld.keyframe_insert('energy', frame=f + 1)
        ld.energy = energie * tenue; ld.keyframe_insert('energy', frame=f + 24)
        for fc in courbes(ld.animation_data):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'

    def ambiance_u3(self, f_fin):
        """univers 3 : le fond n'est jamais noir. Grandes lueurs colorées très douces près du mur (ambiance, pas des
        éléments musicaux), et tubes éteints en arrière-plan avec leurs supports, pour la profondeur."""
        import random
        rnd = random.Random(self.plan.get('graine', 1) * 977 + 3)
        B = self.plan['bille']
        n = min(len(B['x']), f_fin + 90)
        xs, zs = B['x'][:n], B['z'][:n]
        pal = self.U['couleurs']
        mur_y = self.U['fond']['mur_y']
        # lueurs d'ambiance : une tous les ~1,1 m de descente
        z0, k = zs[0] + 0.6, 0
        zmin = min(zs) - 1.5
        while z0 > zmin:
            i = min(range(n), key=lambda j: abs(zs[j] - z0))
            ld = bpy.data.lights.new(f'ambiance{k}', 'AREA'); ld.energy = self.U['lumieres'].get('ambiance', 18.0)
            ld.size = 1.6; ld.color = pal[(k * 3 + 1) % len(pal)]
            ob = bpy.data.objects.new(f'ambiance{k}', ld); bpy.context.scene.collection.objects.link(ob)
            invisible_camera(ob)
            ob.location = (xs[i] + rnd.uniform(-0.9, 0.9), mur_y - 0.45, z0)
            ob.rotation_euler = (math.pi / 2, 0, 0)       # tournée vers le mur (+y)
            z0 -= rnd.uniform(0.9, 1.3); k += 1
        # tubes éteints en arrière-plan
        mt = mat_tube('tube_decor_mat')
        metal = self.mat('support', lambda: mat_pbr('support', (0.02, 0.02, 0.022), 0.9, 0.3))
        mb = self.mat('bague_decor', lambda: mat_pbr('bague_decor', (0.02, 0.02, 0.024), 0.8, 0.25))
        z0, k = zs[0] - 0.2, 0
        while z0 > zmin:
            i = min(range(n), key=lambda j: abs(zs[j] - z0))
            cote = 1 if k % 2 == 0 else -1
            x0 = xs[i] + cote * rnd.uniform(0.45, 0.85)
            y0 = rnd.uniform(0.32, 0.65)
            cap = math.radians(rnd.uniform(-20, -5))
            d = -cote
            pts = [(x0, z0)]
            prog = rnd.choice([[(0.5, -10), (0.4, -60), (0.4, -10)], [(0.35, -35), (0.35, 15), (0.35, -40), (0.3, 5)],
                               [(0.8, -12)], [(0.3, -15), (0.35, -165), (0.3, -165), (0.35, -15)]])
            phi = math.degrees(cap)
            for (L, cible) in prog:
                pas = max(2, int(L / 0.02))
                for j in range(1, pas + 1):
                    u = j / pas
                    a = phi + (cible - phi) * (0.5 - 0.5 * math.cos(math.pi * u))
                    x, z = pts[-1]
                    pts.append((x + d * math.cos(math.radians(a)) * L / pas, z + math.sin(math.radians(a)) * L / pas))
                phi = cible
            R = 0.082
            prof = [(R * math.cos(2 * math.pi * q / 24), R * math.sin(2 * math.pi * q / 24)) for q in range(24)]
            ob = balayage(f'tube_decor{k}', pts, prof, True, mt)
            ob.location = (0, y0, 0)
            ob['allume'] = 0.0; ob['progres'] = 0.0; ob['teinte'] = tuple(pal[(k * 5 + 2) % len(pal)])
            for (px, pz), (qx, qz) in ((pts[0], pts[1]), (pts[-1], pts[-2])):
                b = tore(f'tube_decor{k}_bague{px:.2f}', R + 0.004, 0.006, mb, 24, 8)
                b.location = (px, y0, pz); b.rotation_mode = 'QUATERNION'
                b.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((qx - px, 0, qz - pz)))
            xm, zm = pts[len(pts) // 2]
            tige(f'tube_decor{k}_sup', (xm, y0 + R, zm), (xm, mur_y, zm), 0.006, metal)
            z0 -= rnd.uniform(0.7, 1.1); k += 1

    def faisceau(self, nom, centre, n, couleur, f, energie):
        """projecteur coloré placé devant la plaque (côté caméra), tourné vers le mur : la plaque activée projette un
        cône de lumière colorée et sa longue ombre sur le fond. Éteint jusqu'à l'image du contact."""
        if energie <= 0:
            return
        ld = bpy.data.lights.new(nom, 'SPOT'); ld.color = couleur
        ld.spot_size = math.radians(62); ld.spot_blend = 0.55
        try:
            ld.shadow_soft_size = 0.012
        except Exception:
            pass
        ob = bpy.data.objects.new(nom, ld); bpy.context.scene.collection.objects.link(ob)
        invisible_camera(ob)
        ob.location = (centre[0] + n[0] * 0.05, -0.22, centre[1] + n[1] * 0.05)
        d = Vector((n[0] * 0.45, 1.0, n[1] * 0.45)).normalized()
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(d)
        ld.energy = 0.0; ld.keyframe_insert('energy', frame=0)
        if f > 1:
            ld.keyframe_insert('energy', frame=f - 1)
        ld.energy = energie * 1.8; ld.keyframe_insert('energy', frame=f)
        ld.energy = energie; ld.keyframe_insert('energy', frame=f + 10)
        for fc in courbes(ld.animation_data):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'

    def reaction(self, ob, f, amplitude, axe='Y'):
        """petite réaction mécanique au contact : oscillation amortie (rien avant l'image du contact)"""
        base = ob.rotation_euler.copy()
        ob.keyframe_insert('rotation_euler', frame=0)
        if f > 1:
            ob.keyframe_insert('rotation_euler', frame=f - 1)
        for k in range(0, 19):
            t = k / self.fps
            a = amplitude * math.exp(-t / 0.16) * math.sin(2 * math.pi * t / 0.28 + 0.6)
            e = base.copy(); e.y = base.y + a
            ob.rotation_euler = e; ob.keyframe_insert('rotation_euler', frame=f + k)
        ob.rotation_euler = base; ob.keyframe_insert('rotation_euler', frame=f + 20)

    def element_rebond(self, el):
        n = self.n
        nx, nz = el['nx'], el['nz']
        th = math.atan2(nx, nz)
        f = self.image(el['t'])
        col = self.couleur(el)
        mur_y = self.U['fond']['mur_y']
        metal_sombre = self.mat('support', lambda: mat_pbr('support', (0.02, 0.02, 0.022), 0.9, 0.3))
        if el['type'] in ('plaque', 'touche'):
            dims = {'plaque': (0.19, 0.13, 0.02), 'touche': (0.15, 0.1, 0.022)}[el['type']]
            if 'dims' in el:
                dims = (el['dims']['l'], el['dims']['p'], el['dims']['e'])
            if n == 3:
                pied = self.mat('pied', lambda: mat_pbr('pied', (0.07, 0.07, 0.08), 0.8, 0.3))
                ox_, oz_ = el['x'] - nx * (dims[2] / 2 + 0.05), el['z'] - nz * (dims[2] / 2 + 0.05)
                bloc = boite(el['id'] + '_socle', 0.05, 0.05, 0.03, pied, 0.004)
                bloc.location = (ox_, 0.0, oz_); bloc.rotation_euler = (0, th, 0)
            if n == 1:
                m = self.mat('plaque', lambda: mat_actif('plaque', (0.012, 0.012, 0.014), 0.6, 0.28, 'bord', 2.2, 0.08))
            else:
                m = self.mat('touche', lambda: mat_actif('touche', (0.045, 0.045, 0.05), 0.7, 0.2, None, 2.0, vernis=1.0))
            ob = boite(el['id'], dims[0], dims[1], dims[2], m, biseau=0.008 if n == 3 else 0.004)
            ob.location = (el['x'], 0, el['z']); ob.rotation_euler = (0, th, 0)
            activation(ob, f, col, flash=1.8, contact=el['contact'])
            # la petite structure mécanique : un bras sous la plaque et une tige jusqu'au mur
            ox, oz = el['x'] - nx * (dims[2] / 2 + 0.03), el['z'] - nz * (dims[2] / 2 + 0.03)
            tige(el['id'] + '_bras', (el['x'], 0.0, el['z']), (ox, 0.0, oz), 0.005 if n != 3 else 0.008, metal_sombre)
            if self.n not in (1, 3):
                tige(el['id'] + '_tige', (ox, 0.0, oz), (ox, mur_y, oz), 0.004, metal_sombre)
            else:
                tige(el['id'] + '_tige', (ox, 0.0, oz), (ox, 0.09, oz), 0.004, metal_sombre)
            pied = cylindre(el['id'] + '_pivot', 0.009, 0.03, metal_sombre, seg=12)
            pied.location = (ox, 0.0, oz); pied.rotation_euler = (math.pi / 2, 0, 0)
            sens = 1 if (el['nx'] >= 0) else -1
            self.reaction(ob, f, math.radians(6) * sens)
            if self.U['lumieres'].get('halo_touche'):
                self.halo_fond(el['id'] + '_halo', (el['x'], 0.5, el['z']), col, f,
                               self.U['lumieres']['halo_touche'], self.U['lumieres'].get('halo_tenue', 0.35))
            else:
                self.lumiere_element(el['id'] + '_lum', (el['x'] - 0.0, -0.08, el['z'] + 0.02), col, f,
                                     self.U['lumieres']['elements'])
            self.faisceau(el['id'] + '_faisceau', (el['x'], el['z']), (nx, nz), col, f,
                          self.U['lumieres'].get('faisceaux', 0.0))
        else:   # capsule
            R, L = (0.072, 0.25) if n == 2 else (0.066, 0.24)
            if 'dims' in el:
                R, L = el['dims']['R'], el['dims']['L']
            if n == 2:
                m = self.mat('capsule', lambda: mat_actif('capsule', (0.012, 0.012, 0.014), 1.0, 0.14, 'bandes', 2.4))
            else:
                m = self.mat('capsule', lambda: mat_actif('capsule', (0.5, 0.51, 0.55), 1.0, 0.2, 'bandes', 2.4))
            m2 = self.mat('bourrelet', lambda: mat_actif('bourrelet', (0.02, 0.02, 0.022) if n == 2 else (0.7, 0.7, 0.74),
                                                          1.0, 0.12, None, 7.0))
            ob = capsule_ouverte(el['id'], R, L, [m, m2])
            b = math.radians(25)
            tg = Vector((nz, 0, -nx)); nn = Vector((nx, 0, nz))
            if tg.z < 0:
                tg = -tg
            axe = (Vector((0, -1, 0)) * math.cos(b) + tg * math.sin(b)).normalized()
            Y = axe.cross(nn)
            M = Matrix(((nn.x, Y.x, axe.x), (nn.y, Y.y, axe.y), (nn.z, Y.z, axe.z))).to_4x4()
            M.translation = Vector((el['x'], 0, el['z']))
            ob.matrix_world = M
            activation(ob, f, col, flash=1.6, contact=el['contact'])
            # fixation : petit bras latéral terminé par une rotule, puis une tige jusqu'au mur
            c = Vector((el['x'], 0, el['z']))
            p1 = c - nn * (R + 0.03)
            tige(el['id'] + '_bras', c - nn * R * 0.9, p1, 0.006, metal_sombre)
            boule = icosphere(el['id'] + '_rotule', 0.011, metal_sombre, 2, True); boule.location = p1
            tige(el['id'] + '_tige', p1, (p1.x, mur_y, p1.z), 0.005, metal_sombre)

    def piste(self, el):
        pts = el['points']; S = el['abscisses']
        if len(pts) < 2:
            return
        # chemin allégé
        pas = max(1, len(pts) // 160)
        ch = pts[::pas]
        if ch[-1] != pts[-1]:
            ch = ch + [pts[-1]]
        Ltot = S[-1]
        r = self.r
        mur_y = self.U['fond']['mur_y']
        metal_sombre = self.mat('support', lambda: mat_pbr('support', (0.02, 0.02, 0.022), 0.9, 0.3))
        genre = el['type']

        def point(s):
            import bisect
            i = min(len(S) - 1, max(1, bisect.bisect_left(S, s)))
            a, b = pts[i - 1], pts[i]
            u = (s - S[i - 1]) / max(1e-9, S[i] - S[i - 1])
            x, z = a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])
            tx, tz = b[0] - a[0], b[1] - a[1]; ln = math.hypot(tx, tz) or 1
            tx, tz = tx / ln, tz / ln
            sg = 1 if tx >= 0 else -1
            return x, z, tx, tz, -tz * sg, tx * sg

        if genre == 'rail':
            dor = self.mat('or', lambda: mat_pbr('or', (1.0, 0.72, 0.32), 1.0, 0.38))
            a = 0.036
            off = -math.sqrt(r * r - a * a)
            sg = 1 if (ch[-1][0] - ch[0][0]) >= 0 else -1
            for yy in (-a, a):
                prof = [(off + 0.007 * math.cos(2 * math.pi * k / 10) * sg, yy + 0.007 * math.sin(2 * math.pi * k / 10))
                        for k in range(10)]
                balayage(el['id'] + f'_rail{yy:+.2f}', ch, prof, True, dor)
            # poteaux réguliers sous le rail, et traverses aux notes (elles s'allument)
            nb = max(2, int(Ltot / 0.22))
            for k in range(nb + 1):
                x, z, tx, tz, nx, nz = point(Ltot * k / nb)
                p0 = (x + nx * (off - 0.006), 0, z + nz * (off - 0.006))
                p1 = (x + nx * (off - 0.07), 0, z + nz * (off - 0.07))
                tige(f"{el['id']}_poteau{k}", p0, p1, 0.004, metal_sombre)
                tige(f"{el['id']}_attache{k}", p1, (p1[0], 0.08, p1[2]), 0.003, metal_sombre)
            mt = self.mat('traverse', lambda: mat_actif('traverse', (0.02, 0.02, 0.02), 0.5, 0.3, None, 10.0))
            for rp in el['reperes']:
                x, z, tx, tz, nx, nz = point(rp['s'])
                ob = boite(f"{el['id']}_traverse{rp['contact']}", 0.022, 0.1, 0.01, mt, 0.002)
                ob.location = (x + nx * (off - 0.012), 0, z + nz * (off - 0.012))
                ob.rotation_euler = (0, math.atan2(nx, nz), 0)
                col = self.couleur(dict(rp, groupe=el['groupe']), rp['couleur'])
                activation(ob, self.image(rp['t']), col, contact=rp['contact'])
                self.lumiere_element(ob.name + '_lum', (x, -0.1, z), col, self.image(rp['t']), self.U['lumieres']['elements'])
        elif genre == 'clavier':
            m = self.mat('plaque', lambda: mat_actif('plaque', (0.012, 0.012, 0.014), 0.6, 0.28, 'bord', 3.5, 0.55))
            reps = el['reperes']
            bornes = [rp['s'] for rp in reps] + [Ltot]
            if bornes[0] > 0.05:
                bornes[0] = max(0.0, bornes[0] - 0.06)
            for k, rp in enumerate(reps):
                s0, s1 = (0.0 if k == 0 else bornes[k]) + 0.006, bornes[k + 1] - 0.006
                if s1 - s0 < 0.04:
                    continue
                x0, z0, *_ = point(s0); x1, z1, tx, tz, nx, nz = point(s1)
                xm, zm, _, _, nxm, nzm = point((s0 + s1) / 2)
                lg = math.hypot(x1 - x0, z1 - z0)
                ob = boite(f"{el['id']}_plaque{rp['contact']}", lg, 0.11, 0.018, m, 0.003)
                ob.location = (xm - nxm * (r + 0.009), 0, zm - nzm * (r + 0.009))
                ob.rotation_euler = (0, math.atan2(nxm, nzm), 0)
                col = self.couleur(dict(rp, groupe=el['groupe']), rp['couleur'])
                f = self.image(rp['t'])
                activation(ob, f, col, contact=rp['contact'])
                self.lumiere_element(ob.name + '_lum', (xm, -0.09, zm), col, f, self.U['lumieres']['elements'])
                self.faisceau(ob.name + '_faisceau', (xm, zm), (nxm, nzm), col, f, self.U['lumieres'].get('faisceaux', 0.0))
                p = (xm - nxm * (r + 0.03), 0, zm - nzm * (r + 0.03))
                tige(ob.name + '_tige', p, (p[0], 0.09, p[2]), 0.004, metal_sombre)
        elif genre == 'plateforme':
            if self.n == 2:
                m = self.mat('plateforme', lambda: mat_pbr('plateforme', (0.012, 0.012, 0.014), 0.85, 0.1, vernis=0.5))
            else:
                m = self.mat('plateforme', lambda: self.mat_granit())
            h, w = 0.075, 0.34
            sg = 1 if (ch[-1][0] - ch[0][0]) >= 0 else -1
            prof = [(-r, -w / 2), (-r, w / 2), (-r - h, w / 2), (-r - h, -w / 2)]
            prof = [(u * 1, v) for (u, v) in prof]
            ob = balayage(el['id'], ch, prof, True, m, lisse=False)
            # deux rebords polis, devant et derrière
            bordm = self.mat('rebord', lambda: mat_pbr('rebord', (0.8, 0.8, 0.82) if self.n == 4 else (0.05, 0.05, 0.055), 1.0, 0.12))
            for yy in (-w / 2 - 0.008, w / 2 + 0.008):
                pr = [(-r + 0.018, yy - 0.008), (-r + 0.018, yy + 0.008), (-r - h, yy + 0.008), (-r - h, yy - 0.008)]
                balayage(el['id'] + f'_rebord{yy:+.2f}', ch, pr, True, bordm, lisse=False)
            # liserés lumineux aux notes
            mt = self.mat('liseret', lambda: mat_actif('liseret', (0.03, 0.03, 0.03), 0.5, 0.3, None, 12.0))
            for rp in el['reperes']:
                x, z, tx, tz, nx, nz = point(rp['s'])
                o = boite(f"{el['id']}_liseret{rp['contact']}", 0.016, w + 0.03, 0.012, mt, 0.002)
                o.location = (x - nx * (r - 0.002), 0, z - nz * (r - 0.002)); o.rotation_euler = (0, math.atan2(nx, nz), 0)
                col = self.couleur(el)
                activation(o, self.image(rp['t']), col, contact=rp['contact'])
            # supports vers le mur
            for k in range(3):
                x, z, tx, tz, nx, nz = point(Ltot * (0.15 + 0.35 * k))
                p = (x - nx * (r + h), 0.12, z - nz * (r + h))
                tige(f"{el['id']}_sup{k}", p, (p[0], mur_y, p[2]), 0.01, metal_sombre)
        elif genre == 'tube':
            R = el.get('R') or 0.082
            mt = mat_tube(el['id'] + '_mat')
            prof = [(R * math.cos(2 * math.pi * k / 28), R * math.sin(2 * math.pi * k / 28)) for k in range(28)]
            ob = balayage(el['id'], ch, prof, True, mt)
            col = self.couleur(el, el['groupe'] * 3 + el['couleur'])
            ob['teinte'] = tuple(col)
            # allumé dès l'entrée de la bille ; « progres » suit la bille (rien devant elle ne s'allume)
            f0 = self.image(el['t_entree']); f1 = self.image(el['t_sortie'])
            vals = [(0, 0.0)]
            if f0 > 1:
                vals.append((f0 - 1, 0.0))
            vals += [(f0, 1.0)]
            cle(ob, '["allume"]', vals)
            ob['entree_tube'] = el['t_entree']
            rt, rs = el['roulement']['t'], el['roulement']['s']
            import bisect
            prog = [(0, 0.0)]
            if f0 > 1: prog.append((f0 - 1, 0.0))
            for f in range(f0, f1 + 2):
                t = f / self.fps
                i = bisect.bisect_left(rt, t)
                if i >= len(rt): s = rs[-1]
                elif i == 0: s = rs[0]
                else:
                    u = (t - rt[i - 1]) / max(1e-9, rt[i] - rt[i - 1]); s = rs[i - 1] + u * (rs[i] - rs[i - 1])
                prog.append((f, min(1.0, (s + 0.02) / Ltot) if f <= f1 else 1.0))
            cle(ob, '["progres"]', prog)
            for fc in courbes(ob.animation_data):
                for k in fc.keyframe_points:
                    k.interpolation = 'LINEAR'
            # bagues noires aux deux bouts et aux notes (elles s'allument au passage)
            mb = self.mat('bague', lambda: mat_actif('bague', (0.01, 0.01, 0.012), 0.8, 0.25, None, 6.0))
            bag = [(0.0, None), (Ltot, None)] + [(rp['s'], rp) for rp in el['reperes']]
            for (s, rp) in bag:
                x, z, tx, tz, nx, nz = point(min(max(s, 0.001), Ltot - 0.001))
                b = tore(f"{el['id']}_bague{s:.3f}", R + 0.004, 0.006, mb, 28, 8)
                b.location = (x, 0, z)
                b.rotation_mode = 'QUATERNION'
                b.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((tx, 0, tz)))
                if rp is not None:
                    activation(b, self.image(rp['t']), col, contact=rp['contact'])
                else:
                    b['allume'] = 0.0; b['teinte'] = (0, 0, 0)
            # supports
            for k in range(2):
                x, z, *_ = point(Ltot * (0.3 + 0.4 * k))
                tige(f"{el['id']}_sup{k}", (x, R, z), (x, R + 0.12, z), 0.005, metal_sombre)
            # la lumière colorée du tube (halo sur le fond), allumée à l'entrée de la bille
            xm, zm, *_ = point(Ltot / 2)
            ld = bpy.data.lights.new(el['id'] + '_lum', 'POINT'); ld.color = col
            try: ld.shadow_soft_size = 0.4
            except Exception: pass
            lo = bpy.data.objects.new(el['id'] + '_lum', ld); bpy.context.scene.collection.objects.link(lo)
            lo.location = (xm, 0.35, zm)
            E = self.U['lumieres'].get('tubes', 40.0) * max(0.6, min(1.6, Ltot / 1.0))
            ld.energy = 0; ld.keyframe_insert('energy', frame=0)
            if f0 > 1: ld.keyframe_insert('energy', frame=f0 - 1)
            ld.energy = E; ld.keyframe_insert('energy', frame=f0 + 8)
            for fc in courbes(ld.animation_data):
                for k in fc.keyframe_points:
                    k.interpolation = 'LINEAR'

    def mat_granit(self):
        m = mat_pbr('granit', (0.62, 0.63, 0.66), 0.55, 0.5)
        nt = m.node_tree; b = principled(nt)
        tx = nt.nodes.new('ShaderNodeTexNoise'); regler(tx, 900.0, 'Scale'); regler(tx, 2.0, 'Detail')
        c = melange_couleur(nt, sortie_noeud(tx, 'Fac'), (0.35, 0.36, 0.38), (0.85, 0.86, 0.9))
        lier(nt, c, entree(b, 'Base Color'))
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6
        lier(nt, sortie_noeud(tx, 'Fac'), bp.inputs['Height']); lier(nt, bp.outputs['Normal'], entree(b, 'Normal'))
        return m

    def filet(self, nom, pos, axe_angle, mat):
        """petit panier grillagé cylindrique (maillage en losanges) avec un cerceau noir"""
        seg, ann, R, H = 18, 7, 0.085, 0.15
        v, f = [], []
        for i in range(ann):
            dec = (i % 2) * math.pi / seg
            for k in range(seg):
                a = 2 * math.pi * k / seg + dec
                rr = R * (0.75 + 0.25 * math.sin(math.pi * i / (ann - 1)))
                v.append((rr * math.cos(a), rr * math.sin(a), -H / 2 + H * i / (ann - 1)))
        for i in range(ann - 1):
            for k in range(seg):
                a = i * seg + k; b = i * seg + (k + 1) % seg
                c = (i + 1) * seg + (k + (1 if i % 2 else 0)) % seg
                f.append((a, b, c))
        ob = maillage(nom, v, f, mat, lisse=False)
        md = ob.modifiers.new('fil', 'WIREFRAME'); md.thickness = 0.0035
        try:
            md.use_relative_offset = False
        except Exception:
            pass
        ob.location = pos; ob.rotation_euler = (math.radians(60), axe_angle, 0)
        c = tore(nom + '_cerceau', R + 0.004, 0.004, mat, 28, 6)
        c.location = (pos[0], pos[1], pos[2]); c.rotation_euler = ob.rotation_euler
        return ob

    # ------------------------------------------------------------------ la bille et ses particules
    def bille(self, f_fin):
        B = self.plan['bille']; cfgb = self.U['bille']
        m = mat_bille(cfgb['genre'])
        if cfgb['genre'] == 'chrome':
            ob = icosphere('bille', self.r, m, 3, False)
        else:
            ob = sphere('bille', self.r, m, 64, 32)
        ombre_portee(ob, False)   # la lumière est dans la bille : la bille ne doit pas l'arrêter
        ob.rotation_mode = 'XYZ'
        for f in range(0, min(f_fin + 1, len(B['x']))):
            ob.location = (B['x'][f], 0.0, B['z'][f]); ob.keyframe_insert('location', frame=f)
            ob.rotation_euler = (0.0, B['rot'][f], 0.0); ob.keyframe_insert('rotation_euler', frame=f)
        regler_interpolation(ob, 'LINEAR')
        ld = bpy.data.lights.new('lumiere_bille', 'POINT'); ld.energy = cfgb['lumiere']; ld.color = cfgb['lumiere_couleur']
        try:
            ld.shadow_soft_size = cfgb.get('ombre_douce', 0.015)
        except Exception:
            pass
        lo = bpy.data.objects.new('lumiere_bille', ld); bpy.context.scene.collection.objects.link(lo)
        invisible_camera(lo)
        lo.parent = ob
        lo.location = (0, -0.0, 0)
        # le halo change de couleur à chaque contact (univers 1)
        if cfgb['halo_change']:
            evs = sorted(self.plan['contacts'], key=lambda e: e['t'])
            couleurs = {}
            for el in self.plan['elements']:
                if 'reperes' in el:
                    for rp in el['reperes']:
                        couleurs[rp['contact']] = self.couleur(dict(rp, groupe=el['groupe']), rp['couleur'])
                else:
                    couleurs[el['contact']] = self.couleur(el)
            ld.color = cfgb['lumiere_couleur']; ld.keyframe_insert('color', frame=0)
            prec = None
            for e in evs:
                f = self.image(e['t'])
                if f > f_fin: break
                c = couleurs.get(e['i'])
                if c is None: continue
                c2 = tuple(0.85 * x + 0.15 for x in c)
                if prec is not None:
                    ld.color = prec; ld.keyframe_insert('color', frame=f - 1)
                ld.color = c2; ld.keyframe_insert('color', frame=f + 2)
                prec = c2
        self.objet_bille = ob
        return ob

    def particules(self, f_fin):
        genre = self.U['particules']
        if not genre:
            return
        import random
        rnd = random.Random(self.plan.get('graine', 1) * 31 + self.n)
        if genre == 'blanches':
            m = mat_emission('flocon', (1.0, 0.98, 0.95), 9.0)
            proto = icosphere('flocon_proto', 0.0065, m, 1, False)
        else:
            m = mat_pbr('eclat_sombre', (0.01, 0.01, 0.01), 0.8, 0.3)
            proto = icosphere('eclat_proto', 0.0075, m, 1, False)
        proto.hide_render = True; proto.location = (0, -50, 0)
        nb = 0
        for e in self.plan['contacts']:
            f0 = self.image(e['t'])
            if f0 > f_fin:
                continue
            nparts = 9 if genre == 'blanches' else 6
            for k in range(nparts):
                ob = bpy.data.objects.new(f'part{nb}', proto.data); bpy.context.scene.collection.objects.link(ob)
                nb += 1
                ang = rnd.uniform(0, 2 * math.pi); vit = rnd.uniform(0.25, 0.75)
                vx, vz, vy = vit * math.cos(ang), vit * math.sin(ang) + 0.2, rnd.uniform(-0.25, 0.1)
                vie = rnd.uniform(0.7, 1.4) if genre == 'blanches' else rnd.uniform(0.35, 0.6)
                x0, z0 = e['x'] + rnd.uniform(-0.03, 0.03), e['z'] + rnd.uniform(-0.03, 0.03)
                ob.scale = (0, 0, 0); ob.location = (x0, 0, z0)
                ob.keyframe_insert('scale', frame=0)
                if f0 > 1: ob.keyframe_insert('scale', frame=f0 - 1)
                nf = int(vie * self.fps)
                g = -0.6 if genre == 'blanches' else -6.0
                for j in range(0, nf + 1, 2):
                    t = j / self.fps
                    ob.location = (x0 + vx * t, vy * t, z0 + vz * t + 0.5 * g * t * t)
                    s = (1 - j / nf) ** 0.7 * rnd.uniform(0.7, 1.3)
                    ob.scale = (s, s, s)
                    ob.keyframe_insert('location', frame=f0 + j); ob.keyframe_insert('scale', frame=f0 + j)
                ob.scale = (0, 0, 0); ob.keyframe_insert('scale', frame=f0 + nf + 2)

    # ------------------------------------------------------------------ caméra de suivi
    def camera(self, f_fin):
        import numpy as np
        B = self.plan['bille']; C = self.U['camera']
        x = np.array(B['x'][:f_fin + 1]); z = np.array(B['z'][:f_fin + 1])
        # suivi amorti, sans retard : lissage exponentiel aller puis retour (phase nulle), puis une « zone morte » :
        # si la bille s'éloigne du centre de plus de 22 % de la largeur, la caméra rattrape (en douceur aussi)
        S_ = C.get('suivi', {})
        tau = S_.get('tau', 0.15)
        a = 1 - math.exp(-1 / (self.fps * tau))
        def lisse(v, a=a):
            o = v.copy()
            for i in range(1, len(o)): o[i] = o[i - 1] + a * (v[i] - o[i - 1])
            for i in range(len(o) - 2, -1, -1): o[i] = o[i + 1] + a * (o[i] - o[i + 1])
            return o
        lim_x = S_.get('zone_x', 0.12) * C['largeur']; lim_z = S_.get('zone_z', 0.07) * C['largeur'] * 16 / 9
        def suivre(v, lim):
            c = lisse(v)
            for _ in range(4):
                d = v - c
                exc = np.sign(d) * np.maximum(0, np.abs(d) - lim)
                c = c + lisse(exc * 1.15)
            return lisse(c, 1 - math.exp(-1 / (self.fps * 0.08)))
        xs, zs = suivre(x, lim_x), suivre(z, lim_z)
        cd = bpy.data.cameras.new('camera'); cd.lens = C['objectif']; cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 24.0
        cd.clip_start = 0.05; cd.clip_end = 200
        cam = bpy.data.objects.new('camera', cd); bpy.context.scene.collection.objects.link(cam)
        bpy.context.scene.camera = cam
        # distance pour que la largeur de l'image, au plan de la bille, soit « largeur »
        D = C['largeur'] / 2 / (cd.sensor_width / 2 / cd.lens)
        p = math.radians(C['tangage'])
        if C.get('flou', 0) > 0:
            try:
                cd.dof.use_dof = True; cd.dof.aperture_fstop = C['flou']; cd.dof.focus_distance = D
            except Exception:
                pass
        for f in range(len(xs)):
            # la bille un peu au-dessus du centre : on vise sous elle (decalage = fraction de la hauteur de l'image)
            dec = S_['decalage_m'] if 'decalage_m' in S_ else C['decalage'] * C['largeur'] * 16 / 9
            tx, tz = xs[f], zs[f] - dec
            cam.location = (tx, -D * math.cos(p), tz + D * math.sin(p))
            cam.rotation_euler = (math.pi / 2 - p, 0, 0)
            cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
        regler_interpolation(cam, 'LINEAR')
        if hasattr(self, 'cle_lum'):
            # la grande lumière douce accompagne la caméra (au-dessus d'elle)
            self.cle_lum.parent = cam
            self.cle_lum.location = (0.0, 1.2, 0.6)
            self.cle_lum.rotation_euler = (math.radians(-20), 0, 0)
        return cam

    def decor(self, f_fin, t_fin):
        """filets grillagés (univers 2 et 4), posés à côté des plateformes, loin de la trajectoire"""
        if self.n not in (2, 4):
            return
        import numpy as np
        tf = self.plan['trajectoire_fine']
        T = np.array(tf['t']); P = np.stack([tf['x'], tf['z']], 1)
        m = self.mat('filet', lambda: mat_pbr('filet', (0.02, 0.02, 0.02) if self.n == 2 else (0.1, 0.1, 0.11), 1.0, 0.3))
        k = 0
        for el in self.plan['elements']:
            if el['type'] != 'plateforme' or el['t_entree'] > t_fin:
                continue
            pts = el['points']
            for (px, pz), sens in ((pts[-1], 1), (pts[0], -1)):
                for dx, dz in ((0.32 * sens, -0.05), (0.3 * sens, 0.18), (-0.2 * sens, -0.28)):
                    q = np.array([px + dx, pz + dz])
                    if np.min(np.hypot(*(P - q).T)) > 0.24:
                        self.filet(f'filet{k}', (q[0], 0.05, q[1]), 0.5 * sens, m); k += 1
                        break

    def construire(self, f_fin):
        t_fin = f_fin / self.fps + 1.5
        P = self.plan
        xs, zs = P['bille']['x'][:f_fin + 1], P['bille']['z'][:f_fin + 1]
        self.fond(min(xs), max(xs), min(zs), max(zs))
        for el in P['elements']:
            t0 = el.get('t', el.get('t_entree', 0))
            if t0 > t_fin:
                continue
            if 'points' in el:
                self.piste(el)
            else:
                self.element_rebond(el)
        self.bille(f_fin)
        self.particules(f_fin)
        self.decor(f_fin, t_fin)
        if self.n == 3:
            self.ambiance_u3(f_fin)
        self.camera(f_fin)


# ===================================================================================== rendu
def regler_rendu(sc, cfg, qual, n, args):
    sc.render.engine = 'CYCLES'
    Q = dict(UNIV.QUALITES[qual])
    if args.get('echantillons'): Q['echantillons'] = int(args['echantillons'])
    if args.get('largeur'): Q['largeur'] = int(args['largeur']); Q['hauteur'] = int(int(args['largeur']) * 16 / 9)
    sc.render.resolution_x, sc.render.resolution_y = Q['largeur'], Q['hauteur']
    sc.render.resolution_percentage = 100
    cy = sc.cycles
    cy.samples = Q['echantillons']
    try:
        cy.use_adaptive_sampling = True; cy.adaptive_threshold = Q['seuil_adaptatif']
    except Exception:
        pass
    cy.use_denoising = True
    for d in ('OPENIMAGEDENOISE', 'OPTIX'):
        try:
            cy.denoiser = d; break
        except Exception:
            continue
    cy.max_bounces = Q['rebonds']; cy.diffuse_bounces = 2 if qual == 'apercu' else 3
    cy.glossy_bounces = 3 if qual == 'apercu' else 4
    cy.transmission_bounces = 6; cy.transparent_max_bounces = 16
    cy.caustics_reflective = False; cy.caustics_refractive = False
    cy.sample_clamp_indirect = 4.0
    try:
        cy.blur_glossy = 0.8
    except Exception:
        pass
    try:
        cy.use_light_tree = True
    except Exception:
        pass
    sc.render.use_persistent_data = True
    if args.get('fils'):
        sc.render.threads_mode = 'FIXED'; sc.render.threads = int(args['fils'])
    sc.render.film_transparent = False
    try:
        sc.view_settings.view_transform = 'AgX'
        try:
            sc.view_settings.look = cfg.get('contraste', 'AgX - Medium High Contrast')
        except Exception:
            try: sc.view_settings.look = 'Medium High Contrast'
            except Exception: pass
    except Exception:
        try: sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'Medium High Contrast'
        except Exception: pass
    sc.view_settings.exposure = cfg.get('exposition', 0.0)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    try:
        sc.render.image_settings.compression = 30
    except Exception:
        pass
    # appareil de calcul : carte NVIDIA (OptiX, sinon CUDA), sinon processeur — chacun vérifié par un essai
    if args.get('appareil', 'auto') == 'cpu':
        cy.device = 'CPU'
        return 'le processeur'
    return choisir_appareil(sc, cy)


def essai_appareil(sc):
    """petite image d'essai (64 x 114, 1 échantillon) : l'appareil choisi calcule-t-il vraiment ?"""
    import tempfile
    r = sc.render; cy = sc.cycles
    garde = (r.resolution_x, r.resolution_y, r.resolution_percentage, cy.samples, r.filepath, sc.frame_current)
    chemin = os.path.join(tempfile.gettempdir(), 'clap_essai_appareil.png')
    try:
        r.resolution_x, r.resolution_y, r.resolution_percentage = 64, 114, 100
        cy.samples = 1
        r.filepath = chemin
        if os.path.exists(chemin):
            os.remove(chemin)
        bpy.ops.render.render(write_still=True)
        if not os.path.exists(chemin):
            return False
        im = bpy.data.images.load(chemin)
        px = list(im.pixels)
        bpy.data.images.remove(im)
        return max(px[k] for k in range(0, len(px), 4)) > 0.0 or max(px[k + 1] for k in range(0, len(px), 4)) > 0.0
    except Exception:
        return False
    finally:
        r.resolution_x, r.resolution_y, r.resolution_percentage, cy.samples, r.filepath = garde[:5]


def choisir_appareil(sc, cy):
    """OptiX d'abord ; si OptiX n'est pas proposé ou échoue à l'essai (cas possible sur une GeForce GTX, qui n'a pas
    de cœurs RT), CUDA ; sinon le processeur. Rend une phrase en français qui dit ce qui a été choisi."""
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
    except Exception:
        cy.device = 'CPU'
        return 'le processeur (module Cycles sans réglages de carte graphique)'
    echecs = []
    for typ in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = typ
        except Exception:
            echecs.append(typ + ' non proposé'); continue
        try:
            prefs.refresh_devices()
        except Exception:
            try:
                prefs.get_devices()
            except Exception:
                pass
        devs = [d for d in prefs.devices if d.type == typ]
        if not devs:
            echecs.append(typ + ' : aucune carte'); continue
        for d in prefs.devices:
            d.use = (d.type == typ)
        cy.device = 'GPU'
        print(f'CALCUL : essai de la carte graphique avec {typ} ({", ".join(d.name for d in devs)})...', flush=True)
        if essai_appareil(sc):
            nom = {'OPTIX': 'OptiX', 'CUDA': 'CUDA'}[typ]
            return f'la carte graphique avec {nom} ({", ".join(d.name for d in devs)})' + \
                   (f" ; essayé avant sans succès : {', '.join(echecs)}" if echecs else '')
        echecs.append(typ + " : l'essai a échoué")
    try:
        prefs.compute_device_type = 'NONE'
    except Exception:
        pass
    cy.device = 'CPU'
    return 'le processeur (aucune carte NVIDIA utilisable : ' + ', '.join(echecs) + ' ; ce sera plus lent)'


def compositeur(sc, eclat):
    """éclat lumineux (bloom) par le compositeur : nœud Glare, réglé selon la version de Blender"""
    seuil, taille, force = eclat['seuil'], eclat['taille'], eclat['force']
    if hasattr(sc, 'compositing_node_group'):       # Blender 5
        ng = bpy.data.node_groups.new('compositeur', 'CompositorNodeTree')
        sc.compositing_node_group = ng
        try:
            ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        except Exception:
            pass
        rl = ng.nodes.new('CompositorNodeRLayers')
        out = ng.nodes.new('NodeGroupOutput')
        out_in = out.inputs[0]
    else:                                             # Blender 3.6 à 4.x
        sc.use_nodes = True
        ng = sc.node_tree
        for n in list(ng.nodes):
            ng.nodes.remove(n)
        rl = ng.nodes.new('CompositorNodeRLayers')
        out = ng.nodes.new('CompositorNodeComposite')
        out_in = out.inputs[0]
    g = ng.nodes.new('CompositorNodeGlare')
    # type : « Bloom » si la version le connaît, sinon « Fog Glow »
    s = entree(g, 'Type')
    if s is not None:
        for v in ('Bloom', 'BLOOM', 'Fog Glow', 'FOG_GLOW'):
            try: s.default_value = v; break
            except Exception: continue
    else:
        for v in ('BLOOM', 'FOG_GLOW'):
            try: g.glare_type = v; break
            except Exception: continue
    s = entree(g, 'Quality')
    if s is not None:
        for v in ('High', 'HIGH'):
            try: s.default_value = v; break
            except Exception: pass
    elif hasattr(g, 'quality'):
        g.quality = 'HIGH'
    if entree(g, 'Threshold') is not None:
        regler(g, seuil, 'Threshold'); regler(g, taille, 'Size'); regler(g, force, 'Strength')
    else:
        g.threshold = seuil
        try: g.size = max(6, min(9, int(6 + taille * 3.5)))
        except Exception: pass
        try: g.mix = force - 1.0     # -1 = image seule, 0 = moitié, 1 = éclat seul
        except Exception: pass
    ng.links.new(rl.outputs['Image'], g.inputs['Image'])
    ng.links.new(g.outputs[0], out_in)


def assembler(args):
    """la vidéo MP4 (H.264 + AAC) à partir des images et du son, dans Blender (FFmpeg intégré) : pas d'ffmpeg à installer"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    dossier = args['sortie']
    imgs = sorted(f for f in os.listdir(dossier) if f.endswith('.png'))
    fps = int(args.get('fps', 30))
    sc.render.fps = fps
    import re
    nums = [int(re.findall(r'(\d+)', f)[-1]) for f in imgs]
    w, h = None, None
    se = sc.sequence_editor_create()
    coll = se.strips if hasattr(se, 'strips') else se.sequences
    st = coll.new_image(name='images', filepath=os.path.join(dossier, imgs[0]), channel=1, frame_start=1)
    for f in imgs[1:]:
        st.elements.append(f)
    try:
        img = bpy.data.images.load(os.path.join(dossier, imgs[0])); w, h = img.size
    except Exception:
        w, h = 1080, 1920
    if args.get('son'):
        coll.new_sound(name='son', filepath=os.path.abspath(args['son']), channel=2, frame_start=1)
    sc.frame_start = 1; sc.frame_end = len(imgs)
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100
    im = sc.render.image_settings
    if hasattr(im, 'media_type'):
        im.media_type = 'VIDEO'
    im.file_format = 'FFMPEG'
    ff = sc.render.ffmpeg
    ff.format = 'MPEG4'; ff.codec = 'H264'
    try: ff.constant_rate_factor = 'HIGH'
    except Exception: pass
    try: ff.ffmpeg_preset = 'GOOD'
    except Exception: pass
    ff.audio_codec = 'AAC'; ff.audio_bitrate = 192; ff.audio_channels = 'STEREO'
    try: ff.audio_mixrate = 48000
    except Exception: pass
    sc.render.use_sequencer = True
    sc.render.filepath = os.path.abspath(args['video'])
    try:
        sc.render.use_file_extension = False
    except Exception:
        pass
    bpy.ops.render.render(animation=True)
    print('VIDEO', sc.render.filepath)


def controle_allumage(f_fin):
    """première image où chaque élément est allumé, lue dans l'animation réelle de la scène construite"""
    res = []
    for ob in bpy.data.objects:
        if 'allume' not in ob.keys() or ob.animation_data is None:
            continue
        premier = None
        for fc in courbes(ob.animation_data):
            if 'allume' in fc.data_path:
                for f in range(0, f_fin + 1):
                    if fc.evaluate(f) > 1e-4:
                        premier = f; break
        res.append({'objet': ob.name, 'contact': ob.get('contact'), 'entree_tube': ob.get('entree_tube'),
                    'premiere_image_allumee': premier})
    return res


def preparer_scene(plan, n, qual, f_fin, args=None):
    """construit et règle la scène (sans rendre) ; rend la phrase qui dit sur quoi le calcul se fera"""
    args = args or {}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = plan['fps']
    S = Scene(plan, n, qual, plan['fps'])
    S.construire(f_fin)
    cfg = UNIV.UNIVERS[n]
    appareil = regler_rendu(sc, cfg, qual, n, args)
    compositeur(sc, cfg['eclat'])
    sc.frame_start, sc.frame_end = 0, f_fin
    return sc, appareil


def arguments():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out, k = {}, 0
    while k < len(a):
        if a[k].startswith('--'):
            nom = a[k][2:]
            if k + 1 < len(a) and not a[k + 1].startswith('--'):
                out[nom] = a[k + 1]; k += 2
            else:
                out[nom] = True; k += 1
        else:
            k += 1
    return out


def principal():
    args = arguments()
    if args.get('assembler'):
        assembler(args); return
    plan = json.load(open(args['plan']))
    n = int(args.get('univers', plan['univers']))
    qual = args.get('qualite', 'apercu')
    fps = plan['fps']
    if args.get('images'):
        liste = [int(x) for x in str(args['images']).split(',')]
    else:
        d = int(args.get('debut', 0)); f = int(args.get('fin', len(plan['bille']['x']) - 1))
        liste = list(range(d, f + 1))
    f_fin = min(len(plan['bille']['x']) - 1, max(liste) + 2)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = fps
    t0 = time.time()
    S = Scene(plan, n, qual, fps)
    S.construire(f_fin)
    cfg = UNIV.UNIVERS[n]
    appareil = regler_rendu(sc, cfg, qual, n, args)
    compositeur(sc, cfg['eclat'])
    sc.frame_start, sc.frame_end = 0, f_fin
    print(f'SCENE construite en {time.time() - t0:.1f} s', flush=True)
    print(f'CALCUL sur {appareil}', flush=True)
    if args.get('controle'):
        # contrôle : première image où chaque élément est allumé (lue dans l'animation réelle de la scène)
        res = []
        for ob in bpy.data.objects:
            if 'allume' not in ob.keys() or ob.animation_data is None:
                continue
            premier = None
            for fc in courbes(ob.animation_data):
                if 'allume' in fc.data_path:
                    for f in range(0, f_fin + 1):
                        if fc.evaluate(f) > 1e-4:
                            premier = f; break
            res.append({'objet': ob.name, 'contact': ob.get('contact'), 'entree_tube': ob.get('entree_tube'),
                        'premiere_image_allumee': premier})
        json.dump(res, open(args['controle'], 'w'), indent=1)
        print('CONTROLE', len(res), 'éléments'); return
    dossier = args.get('sortie', 'images')
    os.makedirs(dossier, exist_ok=True)
    if args.get('blend'):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args['blend']))
    prefixe = args.get('prefixe', 'image')
    temps = []
    for k, f in enumerate(liste):
        chemin = os.path.join(dossier, f'{prefixe}{f:05d}.png')
        if os.path.exists(chemin) and not args.get('ecraser'):
            continue
        sc.frame_set(f)
        sc.render.filepath = os.path.abspath(chemin)
        t = time.time()
        bpy.ops.render.render(write_still=True)
        temps.append(time.time() - t)
        reste = (len(liste) - k - 1) * (sum(temps[-10:]) / len(temps[-10:]))
        print(f'IMAGE {k + 1}/{len(liste)} (n° {f}) en {temps[-1]:.1f} s ; reste environ {reste / 60:.0f} min', flush=True)
    if temps:
        print(f'TEMPS_MOYEN {sum(temps) / len(temps):.2f} s par image ({len(temps)} images)', flush=True)


if __name__ == '__main__':
    principal()
