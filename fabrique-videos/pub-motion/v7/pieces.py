"""Les pièces d'or des dix ouvertures : la pièce, et leur chute calculée par le moteur physique de Blender (elles se cognent, roulent et s'empilent pour de vrai)."""
import pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v6'), str(ICI.parent / 'v5')]
from palace import *
def moule(r=.26, e=.075, m='orpoli'):
    """une pièce : un bord en relief, un E barré frappé des deux côtés"""
    P = [(0, -e * .32), (r * .84, -e * .32), (r * .87, -e / 2), (r * .97, -e / 2), (r, -e * .36), (r, e * .36), (r * .97, e / 2), (r * .87, e / 2), (r * .84, e * .32), (0, e * .32)]; a = tour(P, 40, m, angle=40); L = [a]
    for s in (1, -1): t = texte('€', r * 1.45, e * .30, .004, 'jost-800-normal', m); t.location = (0, 0, s * e * .34); t.rotation_euler = (0 if s > 0 else PI, 0, 0); L.append(t)
    b = bmesh.new(); bpy.context.view_layer.update()
    for o in L: n = len(b.verts); b.from_mesh(o.data); b.verts.ensure_lookup_table(); bmesh.ops.transform(b, matrix=o.matrix_world, verts=b.verts[n:])
    me = D.meshes.new('piece'); b.to_mesh(me); b.free(); [D.objects.remove(o) for o in L]; me.materials.append(MAT[m]); return lisse(me, 35)
def corps(o, actif, forme, frott=.45, rebond_=.25, masse=1., marge=.004):
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o], selected_editable_objects=[o]): bpy.ops.rigidbody.object_add(type='ACTIVE' if actif else 'PASSIVE')
    b = o.rigid_body; b.collision_shape = forme; b.friction = frott; b.restitution = rebond_; b.use_margin = True; b.collision_margin = marge
    if actif: b.mass = masse; b.linear_damping = .03; b.angular_damping = .12
    return b
def cube(l, w, h, loc, rot=(0, 0, 0)):
    """un mur invisible, qui ne sert qu'aux chocs"""
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1.); bmesh.ops.scale(b, vec=(l, w, h), verts=b.verts); me = D.meshes.new('mur'); b.to_mesh(me); b.free(); o = objet('mur', me, None, None, loc); o.rotation_euler = rot; o.hide_render = True; return o
def verse(sorties, murs, n_im, r=.26, e=.075, m='orpoli', avant=0, bouge=None, g=9.81, formes=None, frott=.45, sous=8):
    """sorties : [(image de départ, position, vitesse, rotation)] ; murs : objets fixes (ou animés par bouge(image)) ; rend va(t), qui replace les pièces à l'instant t.
    avant : images calculées avant le début (pour qu'un tas soit déjà en place)."""
    s = bpy.context.scene; me = moule(r, e, m); s.gravity = (0, 0, -g); s.frame_start = 1; tot = avant + n_im + 2; s.frame_end = tot; t0 = time.time(); bpy.ops.rigidbody.world_add(); w = s.rigidbody_world; w.enabled = True; w.substeps_per_frame = sous; w.solver_iterations = 12; w.point_cache.frame_start = 1; w.point_cache.frame_end = tot
    for o in murs: b = corps(o, False, (formes or {}).get(o.name, 'BOX' if o.name.startswith('mur') else 'MESH'), .5, .2); b.kinematic = bool(bouge)
    O = []; gg = np.random.default_rng(7)
    for i, (f, p, v, q) in enumerate(sorties):
        o = objet('piece', me); o.rotation_mode = 'QUATERNION'; Q = Quaternion(gg.normal(0, 1, 4)).normalized() if q is None else q; O.append(o); b = corps(o, True, 'CYLINDER', frott); f1 = max(1, avant + f + 1)
        if f1 > 1:
            b.kinematic = True; b.keyframe_insert('kinematic', frame=1); b.keyframe_insert('kinematic', frame=f1); b.kinematic = False; b.keyframe_insert('kinematic', frame=f1 + 1); ax = Vector(gg.normal(0, 1, 3)).normalized(); w_ = gg.uniform(3, 9) / IPS
            if f1 > 4: [(setattr(o, 'location', (p[0], p[1], 60)), o.keyframe_insert('location', frame=k)) for k in (1, f1 - 3)]   # en attendant son tour, la pièce est loin au-dessus : elle ne gêne pas les autres
            for k in (f1 - 2, f1 + 1): o.location = Vector(p) + Vector(v) * ((k - f1) / IPS); o.rotation_quaternion = Quaternion(ax, w_ * (k - f1)) @ Q; o.keyframe_insert('location', frame=k); o.keyframe_insert('rotation_quaternion', frame=k)
            for fc in courbes(o): [setattr(k_, 'interpolation', 'LINEAR') for k_ in fc.keyframe_points]
        else: o.location = p; o.rotation_quaternion = Q
    if bouge:
        for f in range(1, tot + 1): [(setattr(o, 'location', l), setattr(o, 'rotation_euler', r_), o.keyframe_insert('location', frame=f), o.keyframe_insert('rotation_euler', frame=f)) for o, l, r_ in bouge(f - 1 - avant)]
    X = np.zeros((tot, len(O), 7), np.float32)
    for f in range(1, tot + 1):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for i, o in enumerate(O): a = o.evaluated_get(dg).matrix_world; X[f - 1, i, :3] = a.translation; X[f - 1, i, 3:] = a.to_quaternion()
    bpy.ops.rigidbody.world_remove(); [o.animation_data_clear() for o in O + list(murs)]; [D.objects.remove(o) for o in murs if o.name.startswith('mur')]
    for k in range(1, tot): c = (X[k, :, 3:] * X[k - 1, :, 3:]).sum(1) < 0; X[k, c, 3:] *= -1   # le chemin le plus court entre deux rotations
    dep = np.array([f for f, *_ in sorties]); print('pièces', len(O), 'calcul', round(time.time() - t0, 1), 's, plus basse', round(float(X[-1, :, 2].min()), 2), flush=True)
    def va(t):
        x = min(max(t * IPS + avant, 0), tot - 1.001); k = int(x); u = x - k; A = X[k] * (1 - u) + X[k + 1] * u
        for i, o in enumerate(O): o.location = A[i, :3].tolist(); o.rotation_quaternion = Quaternion(A[i, 3:].tolist()).normalized(); o.hide_render = bool(t * IPS < dep[i] - .5 and dep[i] > -avant)
    return va, X, O
def courbes(o):
    """les courbes d'animation d'un objet (Blender 5 les range par couches)"""
    a = o.animation_data.action
    if hasattr(a, 'fcurves'): return a.fcurves
    return [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
