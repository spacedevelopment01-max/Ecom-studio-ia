#!/usr/bin/env python3
"""La ménagerie du style « illusion » : de vraies bêtes et de vrais objets sculptés, tous libres de droits (CC0), mis au même
format pour outils/illusions (repère : x = sa gauche, y = le haut, z = l'avant ; le plus grand côté vaut 1).

  cd <atelier> ; ATELIER=$PWD env/bin/python -W ignore …/atelier3d/menagerie.py [nom …]

Lit les modèles téléchargés dans $ATELIER/menagerie/<source>/ (voir SOURCES) et écrit $ATELIER/menagerie/npz/<nom>.npz :
repos (N×3), poses (K×N×3 : un cycle entier de marche, de nage ou de vol), faces (T×3), mat (T, la matière de chaque face).
Aucun script contenu dans un modèle n'est jamais exécuté.
"""
import os, sys, numpy as np
import bpy
from mathutils import Matrix
A = os.environ.get('ATELIER', '.'); B = os.path.join(A, 'menagerie', 'brut') + '/'; S = os.path.join(A, 'menagerie', 'npz') + '/'
AX = {'x': (1, 0, 0), '-x': (-1, 0, 0), 'y': (0, 1, 0), '-y': (0, -1, 0), 'z': (0, 0, 1), '-z': (0, 0, -1)}
Q1, Q2 = '5-low-poly-animals/x/Animals Pack by Quaternius/Blends/', 'animated-animales-low-poly/x/Animal Pack Vol.2 by @Quaternius/Blends/'
QF, QP = 'lowpoly-animated-farm-animal-pack/x/Farm Animals by @Quaternius/Blends/', 'animated-fish/x/Animated Fish Pack by @Quaternius/Blends/'
QS, QT = 'lowpoly-ship-pack/x/Ships by @Quaternius/Blends/', 'lowpoly-public-transport/x/Public Transport/FBX/'


def m(f, act=None, h='z', a='-y', lis=1, k=12, faces=3000, garde=None, sans=None, quand=None, tour=None, sol=None, tire=None):
    """f : le fichier ; act : l'action du cycle ; h, a : où sont le haut et l'avant ; lis : lissage ; quand : l'image de l'action pour une pose
    fixe ; tour : degrés autour de x, y, z une fois l'objet remis droit ; sol : part du bas coupée net (une fondation) ;
    tire : des sommets du modèle déplacés, et gardés pointus (des oreilles trop petites)."""
    return dict(f=f, act=act, h=h, a=a, lis=lis, k=k if act and quand is None else 1, faces=faces, garde=garde, sans=sans, quand=quand, tour=tour, sol=sol, tire=tire)


MODELES = {
    # ---------------- les bêtes qui savent marcher, nager ou voler ----------------
    'chat': m(Q2 + 'Cat.blend', 'Walking', a='x'), 'chien': m(Q2 + 'Dog.blend', 'Walking', a='x'), 'loup': m(Q2 + 'Wolf.blend', 'Walking', a='x'), 'aigle': m(Q2 + 'Eagle.blend', 'Flying', a='y'),
    'cheval': m(QF + 'Horse.blend', 'Walk'), 'vache': m(QF + 'Cow.blend', 'Walk'), 'lama': m(QF + 'Llama.blend', 'Walk'), 'cochon': m(QF + 'Pig.blend', 'Walk'),
    'carlin': m(QF + 'Pug.blend', 'Walk'), 'mouton': m(QF + 'Sheep.blend', 'Walk'), 'zebre': m(QF + 'Zebra.blend', 'Walk'), 'galop': m(QF + 'Horse.blend', 'Run'),
    'dauphin': m(QP + 'Dolphin.blend', 'Swim'), 'poisson': m(QP + 'Fish1.blend', 'Swim'), 'clown': m(QP + 'Fish3.blend', 'Swim'), 'raie': m(QP + 'Manta ray.blend', 'Swim'),
    'requin': m(QP + 'Shark.blend', 'Swim'), 'baleine': m(QP + 'Whale.blend', 'Swim', lis=2), 'piranha': m(Q2 + 'Piranha.blend', 'Swimming', lis=0),
    'lapin': m('rabbit-0/rabbit.blend', 'Running', garde=['Rabbit'], lis=0), 'lievre': m('rabbit-0/rabbit.blend', 'Sitting.000', garde=['Rabbit'], lis=0, quand=0),
    'cerf': m('old-deer-male/deer1.blend', 'Run', sans=['Plane.001'], lis=0), 'biche': m('deer-female/doe.blend', 'Run', sans=['Plane'], lis=0),
    'tortue': m('turtle-0/Turtle.blend', 'Walking-loop'), 'crocodile': m('crocodile-0/x/crocodile.blend', 'walk-loop'), 'grenouille': m('frog-low-poly-animated-3d-model/x/frog/frog.blend', 'walk'),
    'canard': m('rigged-duck/duck6.blend', 'Waddle', a='x'), 'chauvesouris': m('vampire-bat-animated/x/bat_v5.blend', 'Bat_Flying', garde=['Bat_LP_Anim'], lis=0, a='y'),
    'papillon': m('butterfly-animated/x/butterfly.blend', 'Flying', lis=0), 'serpent': m('snake-low-poly-animated-3d-model/x/snake/snake.blend', 'walk'),
    'araignee': m('spider-2/spider_1.blend', 'WALK'), 'limule': m('swamp-limule/limule-final.blend', 'Forward', garde=['Limule-Predator'], lis=0),
    'crabe': m('crab-low-poly-animated-3d-model/x/crab/crab.blend', 'walk'), 'poule': m('chicken-animated/x/chickenV2.blend', 'Walk', garde=['Chicken', 'Eyes'], lis=0),
    'coq': m('rooster-animated/x/rooster.blend', 'Walking', lis=0), 'corbeau': m('raven-0/raven_0.blend', 'fly'), 'chevre': m('3d-goat-animation-for-game/goat_0.blend', 'goat_walk', garde=['goat']),
    'rat': m('evil-giant-rat/rat_2.blend', 'Walk', garde=['Body', 'Eyes', 'Head'], lis=0), 'gardon': m('fish-animated/x/scardinius.blend', 'swim', lis=0),
    'frelon': m('modified-wasp/Waspv2.blend', 'Idle', lis=0),
    # ---------------- les bêtes immobiles (elles tournent sur elles-mêmes) ----------------
    'grandcheval': m('rigged-horse/riggedHorse.blend', lis=0), 'elephant': m('low-poly-elephant-model/elephant-lowpoly.blend', 'Idle', quand=0), 'ours': m('white-bear-low-poly/x/Bear.blend', a='y'),
    'chameau': m('camel-basemesh/camel.blend', a='y'), 'rhinoceros': m('white-rhinoceros/x/white_rhino.blend'), 'hippopotame': m('hippo/x/hippo.blend'), 'gorille': m('gorilla-male/x/gorilla_male.blend'),
    'tigre': m('tiger/x/tiger.blend'), 'pingouin': m('pinguin-low-poly/x/Pingouin-NEW.blend', a='x'), 'cobra': m('cobra-0/x/cobra.blend'), 
    'souris': m('mouse-basemesh/mouse.blend', a='y'), 'oiseau': m('bird-yellow-billed-shrike/x/bird_yellow_billed_shrike/bird_shrike1.blend', lis=0), 'hirondelle': m(Q1 + 'Bird.blend', lis=0), 'poussin': m(Q1 + 'Chick.blend', a='x'),
    'renard': m(Q1 + 'Red Fox.blend', a='y', tire={40: (0.66, 1.72, 2.90), 34: (-0.66, 1.72, 2.90), 11: (0.40, 0.80, 2.38), 12: (-0.40, 0.80, 2.38), 30: (0.74, 0.50, 2.42), 32: (-0.74, 0.50, 2.42), 33: (0.42, 0.84, 3.18), 23: (-0.42, 0.84, 3.18), 46: (0.74, 0.50, 3.16), 43: (-0.74, 0.50, 3.16)}), 'brochet': m('esox-animated-fish/x/esox.fbx', garde=['Esox-Lucios'], lis=0), 'dragon': m('dragon/dragon.blend', garde=['Dragon'], lis=0, faces=4500),
    'diplodocus': m('brontosaurus/brontosaurus.blend', a='x'), 'triceratops': m('low-spec-triceratops/x/low_spec_triceratops_oga/low_spec_triceratops_oga.blend', a='-x', tour=(0, 20, 0)),
    'pentaceratops': m('pentaceratops/x/pentaceratops.blend', lis=0, a='x'), 'albertosaure': m('albertosaurus/x/albertosaurus.blend'), 'vachereelle': m('realtime-ranchers-3d-model-pack/x/cow/cowTM08New00RTime02.obj', lis=0, h='y', a='-z'),
    # ---------------- les objets ----------------
    'troismats': m(QS + 'Sail ship.blend', lis=0, faces=6000), 'drakkar': m(QS + 'Viking boat.blend', lis=0, faces=4000), 'voilier': m(QS + 'BoatWSail.blend', lis=0), 'paquebot': m(QS + 'CruiseShip.blend', lis=0),
    'moulin': m('old-windmill/windmill1.blend', sans=['ground'], lis=0), 'phare': m('low-poly-lighthouse-scene/lighthouse_0.blend', garde=['Cube'], lis=0, sol=0.42), 'cle': m('low-poly-key/keyOGA_0.blend', tour=(45, 0, 0)),
    'guitare': m('classical-guitar/x/ClassicalGuitar.blend', lis=0, faces=4000), 'avion': m('jet-airplane/passengerjet_gear_up.blend', a='x'),
    'biplan': m('low-poly-biplane-airplane-model/biplane-1.blend', lis=0), 'triplan': m('low-poly-fokker-triplane/fokker-triplane-v2.blend', lis=0), 'fusee': m('retro-toy-rocket/retro_toy_rocket.blend', lis=0, faces=4000, tour=(0, 0, -45)),
    'piano': m('3d-piano-model/piano_0.blend', lis=0, faces=6000, sans=['Plane', 'PianoHighPoly', 'KeyWhite', 'DefaultKeyBlack', 'DefaultKeyWhite', 'Bolts', 'strings', 'strings2', 'strings3', 'strings4', 'metal'] + [f'KeysBlack_{i}' for i in range(1, 6)] + [f'KeyWhite_{i}' for i in range(1, 9)]), 'trompette': m('trumpet/trumpet_0.blend', lis=0, faces=4000), 'parapluie': m('cute-umbrella/x/cuteUmbrella/Umbrella.blend', lis=0),
    'telescope': m('telescope-dob/Telescope.blend', lis=0), 'cavalier': m('chess-pieces-0/chess.blend', garde=['Knight'], lis=1), 'dame': m('chess-pieces-0/chess.blend', garde=['Queen'], lis=1), 
    'soucoupe': m('ufo-2/ufo_8.blend', lis=0), 'chariot': m('handwagon/x/Handwagon/Handwagon.obj', lis=0, faces=5000, h='y', a='-x'), 'velo': m(QT + 'SquareFrameBicycle.fbx', lis=0, faces=4000, a='y'), 'voiture': m(QT + 'Taxi.fbx', lis=0),
}


def ouvrir(f):
    e = f.lower().rsplit('.', 1)[-1]
    if e == 'blend': bpy.ops.wm.open_mainfile(filepath=f, use_scripts=False, load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if e == 'fbx': bpy.ops.import_scene.fbx(filepath=f)
        elif e == 'obj': bpy.ops.wm.obj_import(filepath=f, forward_axis='Y', up_axis='Z')
        else: bpy.ops.import_scene.gltf(filepath=f)


def choisis(D):
    return [o for o in sorted(bpy.data.objects, key=lambda o: o.name) if o.type == 'MESH' and len(o.data.polygons) and (not D['garde'] or o.name in D['garde']) and not (D['sans'] and o.name in D['sans'])]


def mailles(D):
    d = bpy.context.evaluated_depsgraph_get(); V, F, C = [], [], []; n = 0; mats = []
    for o in choisis(D):
        e = o.evaluated_get(d); me = e.to_mesh(); me.calc_loop_triangles(); W = np.array(o.matrix_world)
        v = np.array([x.co for x in me.vertices]); v = v @ W[:3, :3].T + W[:3, 3]; t = np.array([x.vertices for x in me.loop_triangles]).reshape(-1, 3)
        c = []
        for x in me.loop_triangles:
            s = o.material_slots[x.material_index].material.name if x.material_index < len(o.material_slots) and o.material_slots[x.material_index].material else o.name
            if s not in mats: mats.append(s)
            c.append(mats.index(s))
        V.append(v); F.append(t + n); C += c; n += len(v); e.to_mesh_clear()
    return np.concatenate(V), np.concatenate(F), np.array(C), mats


def faire(nom):
    D = MODELES[nom]; ouvrir(B + D['f']); sc = bpy.context.scene; bras = [o for o in bpy.data.objects if o.type == 'ARMATURE']; O = choisis(D)
    if not O: print('RIEN', nom, [o.name for o in bpy.data.objects if o.type == 'MESH'][:12]); return
    for c in bpy.data.collections: c.hide_viewport = c.hide_render = False
    for o in O: o.hide_viewport = o.hide_render = False; o.hide_set(False) if o.name in bpy.context.view_layer.objects else None
    if D['tire']:
        pli = O[0].data.attributes.new('crease_vert', 'FLOAT', 'POINT')
        for i, p in D['tire'].items(): O[0].data.vertices[i].co = p; pli.data[i].value = 1.0
    aire = {o.name: sum(p.area for p in o.data.polygons) or 1 for o in O}; tot = sum(aire.values())
    for o in O:
        if o.data.shape_keys: o.shape_key_clear() if hasattr(o, 'shape_key_clear') else None
        for x in list(o.modifiers):
            if x.type in ('SUBSURF', 'EDGE_SPLIT', 'MULTIRES', 'EXPLODE', 'DECIMATE', 'NODES', 'PARTICLE_SYSTEM'): o.modifiers.remove(x)
        ou = next((i for i, x in enumerate(o.modifiers) if x.type == 'ARMATURE'), len(o.modifiers)); neufs = []
        w = o.modifiers.new('soude', 'WELD'); w.merge_threshold = 2e-4 * max(o.dimensions) / max(1e-9, max(abs(s) for s in o.scale)); neufs.append(w)
        if D['lis']: u = o.modifiers.new('lisse', 'SUBSURF'); u.levels = u.render_levels = D['lis']; neufs.append(u)
        t = o.modifiers.new('tri', 'TRIANGULATE'); neufs.append(t)
        x = o.modifiers.new('allege', 'DECIMATE'); neufs.append(x)
        for i, y in enumerate(neufs): o.modifiers.move(list(o.modifiers).index(y), ou + i)
    def temps(t): sc.frame_set(int(t), subframe=t - int(t)); bpy.context.view_layer.update()
    temps(1)
    for o in O:   # chaque objet garde une part de faces à la mesure de sa taille
        d = bpy.context.evaluated_depsgraph_get(); o.modifiers['allege'].ratio = 1.0; n = len(o.evaluated_get(d).data.polygons)
        veut = max(60, D['faces'] * (0.35 * n / 1 / max(1, sum(len(q.data.polygons) for q in O)) + 0.65 * aire[o.name] / tot)); o.modifiers['allege'].ratio = min(1.0, veut / max(1, n))
    i0 = i1 = 0
    if bras and D['act']:
        a = bpy.data.actions[D['act']]
        for r in bras:
            r.animation_data_create(); r.animation_data.action = a
            if getattr(a, 'slots', None) and len(a.slots): r.animation_data.action_slot = a.slots[0]
            for tr in list(r.animation_data.nla_tracks): tr.mute = True
        i0, i1 = a.frame_range
    for r in bras: r.data.pose_position = 'REST'
    temps(1); R, F, C, mats = mailles(D)
    for r in bras: r.data.pose_position = 'POSE'
    P = []
    for k in range(D['k']):
        temps(D['quand'] if D['quand'] is not None else i0 + (i1 - i0) * k / D['k'] if D['act'] else 1); v, f, _, _ = mailles(D)
        assert len(v) == len(R), (nom, len(v), len(R)); P.append(v)
    h, av = np.array(AX[D['h']], float), np.array(AX[D['a']], float); M = np.stack([np.cross(h, av), h, av])
    for i, g in enumerate(D['tour'] or ()):
        c, z = np.cos(np.radians(g)), np.sin(np.radians(g)); a, b = (i + 1) % 3, (i + 2) % 3; T = np.eye(3); T[a, a] = T[b, b] = c; T[a, b], T[b, a] = -z, z; M = T @ M
    tourner = lambda X: X @ M.T
    R, P = tourner(R), np.array([tourner(x) for x in P])
    if D['sol']: b = P[..., 1].min() + D['sol'] * np.ptp(P[..., 1]); R[:, 1], P[..., 1] = np.maximum(R[:, 1], b), np.maximum(P[..., 1], b)
    lo, hi = P.min((0, 1)), P.max((0, 1)); s = 1 / max(hi - lo); mi = P.mean(0) if len(P) > 1 else P[0]
    c = np.array([(mi[:, 0].min() + mi[:, 0].max()) / 2, lo[1], (mi[:, 2].min() + mi[:, 2].max()) / 2])
    os.makedirs(S, exist_ok=True); np.savez_compressed(S + nom + '.npz', repos=((R - c) * s).astype('f4'), poses=((P - c) * s).astype('f4'), faces=F.astype('i4'), mat=C, mats=np.array(mats))
    print('FAIT', nom, 'sommets', len(R), 'faces', len(F), 'poses', len(P), 'boite', ((hi - lo) * s).round(2), mats[:6])


if __name__ == '__main__':
    for nom in (sys.argv[1:] or MODELES):
        try: faire(nom)
        except Exception as x: print('RATE', nom, repr(x)[:200])
