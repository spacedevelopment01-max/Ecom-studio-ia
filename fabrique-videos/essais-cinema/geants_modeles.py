"""Les géants à leur vraie taille, rangés dans un seul fichier : T-rex 12 m, baleine bleue 30 m, Titanic 269 m de long et 53 m de la quille au haut des cheminées, et le passant en ciré jaune (1,75 m, bottes comprises)."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from commun import *
from voir import charge
def fond_en_un(R, nom, M, garde=None):
    """tous les morceaux en un seul objet, mis à l'échelle par la matrice M"""
    V, F, mi, mats, n = [], [], [], [], 0; U = []
    for o in R:
        me = o.data; me.calc_loop_triangles(); k = len(me.vertices); v = np.empty(k * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); w = np.array(o.matrix_world); V.append(v @ w[:3, :3].T + w[:3, 3]); q = len(me.loop_triangles); f = np.empty(q * 3, np.int32); me.loop_triangles.foreach_get('vertices', f); F.append(f.reshape(-1, 3) + n); m = np.empty(q, np.int32); me.loop_triangles.foreach_get('material_index', m)
        u = np.zeros((q * 3, 2), np.float32)
        if me.uv_layers: lo = np.empty(q * 3, np.int32); me.loop_triangles.foreach_get('loops', lo); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); u = uv.reshape(-1, 2)[lo]
        U.append(u); t = []
        for x in me.materials:
            if x not in mats: mats.append(x)
            t.append(mats.index(x))
        mi.append(np.array(t or [0], np.int32)[np.clip(m, 0, max(0, len(t) - 1))]); n += k
    V = np.concatenate(V); F = np.concatenate(F); V = np.c_[V, np.ones(len(V))] @ np.array(M).T[:, :3] if False else (np.array(M)[:3, :3] @ V.T).T + np.array(M)[:3, 3]
    me = D.meshes.new(nom); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.update(calc_edges=True)
    for x in mats: me.materials.append(x)
    me.polygons.foreach_set('material_index', np.concatenate(mi)); ul = me.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', np.concatenate(U).ravel()); me.update(); o = lie(D.objects.new(nom, me))
    for x in R: D.objects.remove(x)
    return o
def sommets(R): return np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in R])
def soude(o, ang=40, d=1e-4):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=d); b.to_mesh(o.data); b.free(); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(ang))
def allege(o, r):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; dg = bpy.context.evaluated_depsgraph_get(); me = D.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; me.shade_smooth()
def navire():
    R = [o for o in charge('titanic') if o.type == 'MESH']; L = []
    for o in R:
        if 'Ocean' in o.name: D.objects.remove(o)
        else: L.append(o)
    hull = [o for o in L if any(k in o.name for k in ('_hull_0', '_antifouling_0'))]; A = sommets(hull); lo, hi = A.min(0), A.max(0); e = 269. / (hi[0] - lo[0]); c = (lo + hi) / 2
    o = fond_en_un(L, 'navire', [[e, 0, 0, -hi[0] * e], [0, e, 0, -c[1] * e], [0, 0, e, -lo[2] * e], [0, 0, 0, 1]]); soude(o, 32, .004); P = np.array([v.co[:] for v in o.data.vertices][::7]); print('navire', P.min(0).round(1), P.max(0).round(1), len(o.data.vertices)); return o   # la proue en x = 0, la poupe en x = -269
def rex():
    R = [o for o in charge('rex') if o.type == 'MESH']; A = sommets(R); lo, hi = A.min(0), A.max(0); e = 12. / (hi[1] - lo[1]); o = fond_en_un(R, 'rex', [[e, 0, 0, -(lo[0] + hi[0]) / 2 * e], [0, e, 0, -lo[1] * e], [0, 0, e, -lo[2] * e], [0, 0, 0, 1]]); soude(o, 60, 1e-4); print('rex', np.array(o.bound_box).min(0).round(2), np.array(o.bound_box).max(0).round(2), [m.name for m in o.data.materials]); return o   # le museau en y = 0, la queue en y = 12
def baleine():
    """la baleine bleue : la silhouette du rorqual commun (corps long, petites nageoires, aileron très en arrière), la tête élargie en U et le ventre plus plein ; tête en y = 0"""
    o = next(x for x in charge('rorqual') if x.type == 'MESH' and x.name.startswith('MAIN')); m = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.transform(o.matrix_world); [m.attributes.remove(a) for a in list(m.attributes) if a.name in ('custom_normal',)]; m.materials.clear()
    for x in list(D.objects): D.objects.remove(x)
    b = lie(D.objects.new('baleine', m)); soude(b, 75, .002); q = b.modifiers.new('fin', 'SUBSURF'); q.levels = q.render_levels = 2; n = D.meshes.new_from_object(b.evaluated_get(bpy.context.evaluated_depsgraph_get())); b.modifiers.clear(); b.data = n
    v = np.empty(len(n.vertices) * 3, np.float32); n.vertices.foreach_get('co', v); v = v.reshape(-1, 3); hi, lo = v[:, 1].max(), v[:, 1].min(); e = 30. / (hi - lo); y = (hi - v[:, 1]) * e; x = -v[:, 0] * e; z = (v[:, 2] - 1.25) * e
    corps = np.clip((3.4 - np.abs(x)) / 1.2, 0, 1); w = 1 + (.10 + .30 * np.exp(-((y - 4.2) / 3.6) ** 2)) * corps; x = x * w; z = np.where(z < 0, z * (1 + .16 * np.exp(-((y - 8) / 6.) ** 2) * corps), z * 1.04); v = np.stack([x, y, z], -1).astype(np.float32)
    n.vertices.foreach_set('co', v.ravel()); a = n.attributes.new('repos', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', v.ravel()); n.update(); n.shade_smooth(); print('baleine', v.min(0).round(2), v.max(0).round(2), len(v)); return b
def tube(P, R, n=28, nom='t'):
    """un tuyau : des centres, et pour chacun (largeur, épaisseur)"""
    P = np.array(P, float); V = []; a = np.linspace(0, TAU, n, endpoint=False)
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); x = np.cross([0, 1, 0], d); x /= np.linalg.norm(x); y = np.cross(d, x); V += [p + x * math.cos(q) * R[i][0] + y * math.sin(q) * R[i][1] for q in a]
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple((len(P) - 1) * n + j for j in range(n))]; return objet(nom, V, F)
def fond(L, nom, pas, m, plis=None, lisse=6):
    """des volumes fondus en un seul, puis les plis du tissu"""
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); o = L[0]; r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = pas; s = o.modifiers.new('s', 'SMOOTH'); s.iterations = lisse; s.factor = .5; me = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(o); o = lie(D.objects.new(nom, me)); me.materials.clear(); me.materials.append(m)
    if plis:
        from mathutils import noise; V = np.array([v.co[:] for v in me.vertices]); N = np.array([v.normal[:] for v in me.vertices]); h = np.array([plis(Vector(v), noise.noise) for v in V]); bouge(o, V + N * h[:, None])
    me.shade_smooth(); return o
def passant():
    cire = mat('cire', '#e8a800', .30, Coat_Weight=.5, Coat_Roughness=.12); noir = mat('botte', '#101214', .28); pant = mat('pantalon', '#1a2028', .7); fer = mat('ferblanc', '#3a3d40', .35, .9)
    def plis(v, b): return .011 * (b(Vector((v.x * 13, v.y * 13, v.z * 2.6))) + .6 * b(Vector((v.x * 7 + 4, v.y * 7, v.z * 9)))) * min(1, max(.25, (1.45 - v.z) * 2)) + .004 * b(v * 24)
    corps = tube([(0, .01, .56), (0, .01, .80), (0, 0, 1.0), (0, 0, 1.18), (0, -.005, 1.33), (0, -.005, 1.42), (0, 0, 1.475)], [(.30, .225), (.275, .20), (.245, .175), (.24, .165), (.235, .15), (.17, .125), (.09, .095)], 48)
    capuche = tube([(0, .01, 1.40), (0, .0, 1.47), (0, -.005, 1.56), (0, 0, 1.66), (0, .01, 1.725), (0, .015, 1.752)], [(.15, .13), (.118, .122), (.128, .142), (.118, .132), (.075, .085), (.02, .02)], 40); L = [corps, capuche]
    for s in (-1, 1): L.append(tube([(s * .17, 0, 1.385), (s * .245, -.01, 1.33), (s * .30, -.03, 1.12), (s * .315, .01, .96), (s * .31, .07, .84)], [(.07, .08), (.085, .088), (.075, .078), (.072, .072), (.078, .078)], 24))
    A = [fond(L, 'cire', .011, cire, plis, 5)]; bo = []
    for s in (-1, 1): bo += [tube([(s * .105, .0, .40), (s * .107, .0, .20), (s * .11, .0, .05), (s * .11, .0, .0)], [(.082, .085), (.07, .075), (.062, .075), (.066, .08)]), tube([(s * .112, -.05, .045), (s * .114, .07, .05), (s * .118, .17, .045), (s * .12, .215, .035)], [(.05, .05), (.055, .052), (.055, .045), (.03, .03)])]
    A.append(fond(bo, 'bottes', .010, noir, None, 4)); A.append(fond([tube([(s * .10, 0, .66), (s * .103, 0, .36)], [(.095, .10), (.09, .095)]) for s in (-1, 1)], 'pantalon', .012, pant, lambda v, b: .008 * b(Vector((v.x * 9, v.y * 9, v.z * 20))), 3))
    A.append(fond([tube([(s * .31, .075, .85), (s * .31, .085, .80), (s * .308, .09, .745)], [(.045, .05), (.042, .048), (.03, .034)], 16) for s in (-1, 1)], 'gants', .008, noir, None, 3))
    x, y = .31, .09; z = .40; A += [tourne([(0, 0), (.07, 0), (.075, .02), (.055, .05)], 20, fer, 'l', loc=(x, y, z)), tourne([(.055, .24), (.075, .26), (.05, .30), (.02, .32), (0, .32)], 20, fer, 'l', loc=(x, y, z)), tourne([(0, .06), (.03, .07), (.036, .12), (.02, .18), (0, .20)], 16, feu('flamme', '#ffb04a', 60), 'flamme', loc=(x, y, z))]
    for k in range(4): a = k * PI / 2 + .4; A.append(tourne([(.004, .04), (.004, .26)], 6, fer, 'l', loc=(x + .062 * math.cos(a), y + .062 * math.sin(a), z)))
    return A
if __name__ == '__main__':
    neuf(8, flou=False); L = [baleine(), navire(), rex()] + passant(); D.libraries.write(str(E / 'geants.blend'), set(L), fake_user=True); print('écrit', (E / 'geants.blend').stat().st_size // 1000000, 'Mo')
