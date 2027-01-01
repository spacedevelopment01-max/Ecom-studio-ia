"""les autres pièces et plateaux : étagère, téléphone, livre ouvert, table en bois vue de haut : python objets3d.py <nom> …"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from atelier import *
import pieces as P, plateaux as D
O = SP / 'sorties'; mat = P.mat

def planche():
    """une étagère vue d'un peu dessus : les objets se posent sur son dessus, son ombre tombe sur le mur"""
    P.scene(900, 60, (70, 170, 100, 230), 80, pente=-17); b = boite(9.0, 2.1, 0.46, 0.10); b.location = (0, -1.08, 0); b.data.materials.append(mat(0.42, 0.25))
    x0, y0 = vue((-4.5, -2.13, 0.23)); x1, y1 = vue((4.5, -2.13, -0.23)); deux(O / 'planche', [[b]], {'face': [x0, y0, x1 - x0, y1 - y0], 'pied': vue((0, -1.25, 0.23)), 'coins': [170, 150, 210, 160]})
def telephone():
    """un téléphone debout, de face : son cadre en métal, sa vitre noire ; l'écran est un trou, rempli par la page"""
    P.scene(560, 760, (80, 70, 150, 170), 96, pente=5.0); H = 7.6
    c = plaque([(0, 0, 5.6, H, 0.98), (0, 0, 5.30, H - 0.30, 0.84)], 0.26, 0.09); c.location.y = -0.75; c.data.materials.append(matiere('metal', '#c8c8c8', 0.24, 0.2, 0.55)); v = plaque([(0, 0, 5.34, H - 0.26, 0.85), (0, 0, 5.04, H - 0.56, 0.70)], 0.235, 0.05); v.location.y = -0.79; v.data.materials.append(matiere('vitre', '#d2d2d2', 0.12, 0.8))
    d = dalle(5.5, H - 0.1, 0.94, 0.12, 0.05); d.location.y = -0.55; d.data.materials.append(matiere('dos', '#9a9a9a', 0.5)); B = [c]
    for x, z, h in ((2.84, 1.6, 1.5), (-2.84, 2.2, 0.8), (-2.84, 1.1, 0.8)): b = boite(0.10, 0.20, h, 0.04); poser(b, x, -0.75, z, m=matiere('bouton', '#c8c8c8', 0.24, 0.2, 0.55)); B.append(b)
    deux(O / 'telephone', [B, [v, d]], {'face': P.face(5.6, H, -1.1), 'dedans': P.face(5.04, H - 0.56, -1.07), 'coins': [220, 330, 270, 300]})
def _page(sg, l=4.3, p=5.9):
    n = 60; X = [l * i / n for i in range(n + 1)]; Z = lambda x: 0.62 * (1 - math.exp(-x * 4.2)) * (1 - 0.42 * (x / l) ** 1.6) + 0.02; V, F = [], []
    for y in (-p / 2, p / 2):
        for x in X: V.append((sg * x, y, Z(x)))
        for x in X: V.append((sg * x, y, 0.0))
    m = n + 1; q = lambda c, h, i: c * 2 * m + h * m + i
    for i in range(n): F += [(q(0, 0, i), q(0, 0, i + 1), q(1, 0, i + 1), q(1, 0, i)), (q(0, 1, i), q(0, 1, i + 1), q(0, 0, i + 1), q(0, 0, i)), (q(1, 0, i), q(1, 0, i + 1), q(1, 1, i + 1), q(1, 1, i))]
    F.append((q(0, 0, n), q(0, 1, n), q(1, 1, n), q(1, 0, n))); me = bpy.data.meshes.new('page'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('page', me); bpy.context.scene.collection.objects.link(o); return lisse(o, 35)
def livre():
    """un grand livre ouvert, posé sur une table, devant un mur ; l'image se dresse au pli (« pied »)"""
    D.scene(72, 0.36); c = bpy.context.scene.camera; c.location = (0, -30, 13.5); c.rotation_euler = (Vector((0, 0, -0.6)) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens *= 1.09
    mur = plan(80, 60, 0, 9, 10, 90, m=D.mat(0.7, 0)); ta = plan(80, 40, 0, -10, SOLT, m=D.mat(0.42, 0.25)); cu = []; pa = []
    for sg in (-1, 1):
        b = boite(4.55, 6.3, 0.16, 0.05); poser(b, sg * 2.30, -3.2, SOLT + 0.09, m=mat(0.45, 0.2)); cu.append(b); g = _page(sg); g.location = (0, -3.2, SOLT + 0.17); g.data.materials.append(matiere('papier', '#d8d8d8', 0.8, 0)); pa.append(g)
        for k in range(3): e = boite(0.012, 5.88, 0.40, 0); poser(e, sg * (4.31 + 0.02 * k), -3.2, SOLT + 0.36); e.data.materials.append(matiere('tranche', '#a8a8a8', 0.9)); pa.append(e)
    ru = boite(0.26, 3.2, 0.02, 0.005); poser(ru, 0.5, -7.2, SOLT + 0.05, 0, 0, 4, m=mat(0.6, 0)); cu.append(ru)
    deux(O / 'plateau-livre', [[mur], [ta], cu, pa], {'pied': vue((0, -3.0, SOLT + 0.3)), 'large': [vue((-4.3, -3.2, SOLT + 0.4))[0], vue((4.3, -3.2, SOLT + 0.4))[0]]})
SOLT = -4.6
def bois(nom='oak_veneer_01', sortie='decor-bois', ech=3.2):
    """une table de marbre vue de haut, sous la lumière d'une fenêtre (en vraies couleurs)"""
    neuf(1123, 1997, 48, transparent=False); ciel('#dfe6ff', 0.32); camera_face(); f = plan(30, 40, 0, 0, 0, 90, m=pierre('#e7ddce', '#b19a78', 0.6, 0.2)); so = bpy.data.lights.new('s', 'SUN'); so.energy = 3.4; so.angle = R(2.2); so.color = lin('#fff0d8'); q = bpy.data.objects.new('s', so); bpy.context.scene.collection.objects.link(q); q.rotation_euler = Vector((5.0, 7.0, -4.4)).to_track_quat('-Z', 'Y').to_euler()
    g = plaque([(0, 0, 120, 120, 0.1), *[(x, z, 4.6, 5.6, 0.05) for x in (-5.4, 0, 5.4) for z in (-6.4, 0.0, 6.4)]], 0.05, 0.01); g.location = (-7.2, -10.0, 6.3); g.rotation_euler = (R(90), R(9), 0); g.visible_camera = False; rendre(O / f'{sortie}.png')

def dalle():
    """la table de marbre noir de la carte : une dalle vue de haut, puis ouverte en livre (deux fois en miroir), pour qu'elle se répète sans couture"""
    neuf(900, 900, 40, transparent=False); ciel('#eaf0ff', 0.55); camera_face(); plan(30, 40, 0, 0, 0, 90, m=pierre('#1c262e', '#b9c6cd', 0.55, 0.20, 0.3, 0.2)); so = bpy.data.lights.new('s', 'SUN'); so.energy = 2.6; so.color = lin('#fff3e0'); q = bpy.data.objects.new('s', so); bpy.context.scene.collection.objects.link(q); q.rotation_euler = Vector((3.0, 7.0, -3.4)).to_track_quat('-Z', 'Y').to_euler(); rendre(O / 'dalle.png')
    from PIL import Image, ImageOps
    a = Image.open(O / 'dalle.png').convert('RGB'); b = ImageOps.mirror(a); t = Image.new('RGB', (1800, 1800)); t.paste(a, (0, 0)); t.paste(b, (900, 0)); t.paste(ImageOps.flip(a), (0, 900)); t.paste(ImageOps.flip(b), (900, 900)); t.resize((1600, 1600), 3).save(O / 'table-marbre.webp', quality=84, method=6); (O / 'dalle.png').unlink()

if __name__ == '__main__':
    for q in sys.argv[1:]:
        try: globals()[q.split(':')[0]](*q.split(':')[1:])
        except Exception as e: print('RATE', q, repr(e)[:300], flush=True)
