"""les mêmes pièces que interieurs.py, à plat, pour les chaînes en 2D (demande du 28 décembre 2026) : aucune matière, aucun flou, une couleur par objet et une seule ombre
nette, comme dans un dessin animé : python interieurs_plats.py <nom>[:fond|:table] …  →  sorties/plat-piece-<nom>.png et sorties/plat-table-<nom>.png
La maquette, la caméra et les places sont exactement celles de interieurs.py : l'objet posé sur la table tombe juste dans les deux."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
import numpy as np, interieurs as I
from atelier import *
from PIL import Image

_moyennes = {}
def moyenne(im):
    """la couleur d'ensemble d'une image de matière"""
    if im.name not in _moyennes:
        try: p = np.asarray(Image.open(bpy.path.abspath(im.filepath, library=im.library)).convert('RGBA').resize((64, 64))).astype('f').reshape(-1, 4) / 255
        except Exception: p = np.empty(len(im.pixels), 'f'); im.pixels.foreach_get(p); p = p.reshape(-1, im.channels)[::97]; p = p if p.shape[1] > 3 else np.c_[p[:, :3], np.ones(len(p))]
        c = p[(p[:, 3] > 0.5) & (p[:, :3].max(1) > 0.03)][:, :3]; c = c if len(c) else np.full((1, 3), 0.5); c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); _moyennes[im.name] = tuple(float(v) for v in c.mean(0))
    if 'sand' in im.name.lower() or 'beach' in im.name.lower(): return tuple(lin('#f1d79c'))   # la moyenne d'une photo de sable est kaki
    return _moyennes[im.name]


def couleur_de(t, prise_, defaut):
    """la couleur qui arrive dans cette prise : la valeur posée, ou la moyenne de l'image qui la donne ; une couleur calculée (éclats, rayures) reste branchée"""
    if not prise_.links: return tuple(prise_.default_value)[:3], None
    vus, file = set(), [prise_.links[0].from_node]
    while file:
        n = file.pop()
        if n.name in vus: continue
        vus.add(n.name)
        if n.type == 'TEX_IMAGE' and n.image: return moyenne(n.image), None
        file += [l.from_node for e in n.inputs for l in e.links]
    return defaut, prise_.links[0].from_socket


def aplatir(m):
    """la matière devient un aplat : sa couleur, sans lumière"""
    if not m or not m.use_nodes: return
    t = m.node_tree; b = next((n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: return
    lueur = b.inputs['Emission Strength'].default_value > 0 and max(b.inputs['Emission Color'].default_value[:3]) > 0.01; c, lien = couleur_de(t, b.inputs['Emission Color' if lueur else 'Base Color'], (0.6, 0.6, 0.6))
    if b.inputs['Metallic'].default_value > 0.5: c = tuple(min(1, v * 1.15 + 0.02) for v in c)
    e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1)
    if lien: t.links.new(lien, e.inputs[0])
    verre = b.inputs['Transmission Weight'].default_value; a = b.inputs['Alpha'].default_value; k = (0.35 if verre > 0.5 else 1.0) * a; s = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); fin = e.outputs[0]
    if k < 1: x = t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = k; q = t.nodes.new('ShaderNodeBsdfTransparent'); t.links.new(q.outputs[0], x.inputs[1]); t.links.new(fin, x.inputs[2]); fin = x.outputs[0]
    t.links.new(fin, s.inputs['Surface'])


def eclaire(m):
    """cette matière donne sa propre lumière (le ciel, un nuage, une vitre, une ampoule) : aucune ombre ne se voit dessus"""
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    return b.inputs['Emission Strength'].default_value > 0 and max(b.inputs['Emission Color'].default_value[:3]) > 0.01 if b else any(n.type == 'EMISSION' for n in m.node_tree.nodes)
def en_blanc(m):
    """tout en blanc mat, ou en blanc sans ombre pour ce qui éclaire ; rend de quoi remettre la matière comme elle était"""
    t = m.node_tree; s = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not s: return None
    l = s.inputs['Surface'].links; avant = l[0].from_socket if l else None; n = t.nodes.new('ShaderNodeEmission' if eclaire(m) else 'ShaderNodeBsdfDiffuse'); n.inputs[0].default_value = (1, 1, 1, 1); t.links.new(n.outputs[0], s.inputs['Surface']); return (t, s, avant, n)


def lire(f): return np.asarray(Image.open(f).convert('RGBA')).astype('f') / 255
def rendre_plat(sortie):
    s = bpy.context.scene; f = O / ('plat-' + pathlib.Path(sortie).name); s.camera.data.dof.use_dof = False; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; s.view_settings.gamma = 1
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = I.L0, I.H0, 200; s.cycles.use_denoising = False; s.cycles.samples = 8; s.render.image_settings.color_mode = 'RGBA'
    for o in [o for o in s.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    L = bpy.data.lights.new('net', 'SUN'); L.energy = 3.0; L.angle = 0; o = bpy.data.objects.new('net', L); s.collection.objects.link(o); o.rotation_euler = (R(52), R(0), R(-36))
    # 1. l'ombre : tout en blanc mat sous un seul soleil, sans aucun rebond
    w = s.world.node_tree.nodes['Background']; w.inputs[1].default_value = 0; remettre = [en_blanc(m) for m in bpy.data.materials if m.node_tree]; s.cycles.max_bounces = 0; t = f.with_name('_ombre.png'); rendre(t); om = lire(t)
    for q in remettre:
        if q: tr, so, avant, n = q; tr.nodes.remove(n); avant and tr.links.new(avant, so.inputs['Surface'])
    # 2. les couleurs
    s.cycles.max_bounces = 8
    for m in list(bpy.data.materials): aplatir(m)
    t2 = f.with_name('_couleur.png'); rendre(t2); c = lire(t2); k = np.clip((om[..., :3].mean(-1) - 0.40) / 0.10, 0, 1)[..., None]
    # l'ombre tire un peu vers le froid
    a = c[..., :3] * (k + (1 - k) * np.array([0.76, 0.78, 0.84], 'f')); q = np.dstack([a, c[..., 3:]]); Image.fromarray((q * 255 + 0.5).clip(0, 255).astype('uint8')).resize((I.L0, I.H0), Image.LANCZOS).save(f); [x.unlink() for x in (t, t2)]; print('PLAT', f.name, flush=True)


O = I.O; I.rendre = rendre_plat
if __name__ == '__main__':
    for a in sys.argv[1:]:
        n, *q = a.split(':')
        for c in (q or ['fond', 'table']):
            I.COUCHE = c
            try: getattr(I, n + '_', getattr(I, n, None))(); rendre_plat(f"{'piece' if c == 'fond' else 'table'}-{n}.png")
            except SystemExit: pass
            except Exception as e:
                import traceback; print('RATE', a, c, repr(e)[:300], traceback.format_exc()[-600:], flush=True)
