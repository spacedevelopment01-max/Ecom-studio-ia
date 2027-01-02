"""regarder un modèle sous quatre angles : python voir.py nom …"""
import sys; sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from commun import *
def charge(nom):
    a = set(D.objects); bpy.ops.import_scene.gltf(filepath=str(E / 'obja' / f'{nom}.glb')); bpy.context.view_layer.update(); return [o for o in D.objects if o not in a]
def bornes(R):
    P = np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in R if o.type == 'MESH']); return P.min(0), P.max(0)
if __name__ == '__main__':
    import labo; from PIL import Image
    for nom in sys.argv[1:]:
        neuf(10, 480, 480, flou=False); R = charge(nom); a, b = bornes(R); c = (a + b) / 2; r = float(np.linalg.norm(b - a)) / 2; ms = [o for o in R if o.type == 'MESH']
        print(nom, 'objets', len(ms), 'os', [o.name for o in R if o.type == 'ARMATURE'], 'taille', (b - a).round(2), 'faces', sum(len(o.data.polygons) for o in ms), [o.name[:22] for o in ms][:14], flush=True)
        ciel('studio_small_08', 1.); q = []
        for k, an in enumerate((25, 115, 205, 295)):
            h = math.radians(an); v = Vector((math.cos(h), math.sin(h), .28)).normalized(); filme(Vector(c) + v * r * 4.6, c, 50); s = bpy.context.scene; f = E / f'voir-{nom}-{k}.exr'; s.render.filepath = str(f); bpy.ops.render.render(write_still=True); q.append(labo.film(labo.lis(f)[0], 0))
        im = np.concatenate(q, 1); labo.ecris(im, E / f'voir-{nom}.jpg')
