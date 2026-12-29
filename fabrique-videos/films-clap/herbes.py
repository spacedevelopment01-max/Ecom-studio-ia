"""Les herbes de la savane, peintes une fois : sept touffes hautes et trois basses, en contre-jour, sur fond transparent. python herbes.py <sortie> [numéros]"""
from film3d import *
import savane as V
D = pathlib.Path(sys.argv[1]); D.mkdir(parents=True, exist_ok=True); N = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else range(10)
for i in N:
    s = neuf(900, 1500, 64, True); s.cycles.samples = 40; s.cycles.denoising_prefilter = 'ACCURATE'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 8
    V.crepuscule(); rng = random.Random(40 + i); bas = i >= 7; m = V.paille('p', *(('#e9c384', '#cf9d58') if i % 2 else ('#dcb06c', '#b98546')))
    for q in range(3): me = V.touffe(rng, 95 if not bas else 150, (7.6 if not bas else 2.6) * (1 - .12 * q), .034 if not bas else .03, .5 if not bas else .12, .55 if not bas else 1.6); me.materials.append(m); o = objet('t', me); o.location = (rng.uniform(-.7, .7) * (1 if not bas else 1.3), rng.uniform(-.3, .3), 0)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 1.1; c = camera(0, -40, 4.2, (0, 0, 4.2)); c.data.type = 'ORTHO'; c.data.sensor_fit = 'VERTICAL'; c.data.ortho_scale = 9.0; t0 = time.time(); s.render.filepath = str(D / f'h{i}.exr'); bpy.ops.render.render(write_still=True); print(i, round(time.time() - t0, 1), 's', flush=True)
