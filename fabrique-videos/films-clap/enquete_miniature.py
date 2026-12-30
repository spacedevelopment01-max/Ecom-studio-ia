"""La miniature de « L'enquête » : les trois suspects ensemble, et la question en lettres de relief.
python enquete_miniature.py <sortie.png> [échelle %] [échantillons]"""
from enquete import *
import enquete
def pellicule_bleue():
    im = Image.new('RGB', (480, 200), '#0c0d13'); d = ImageDraw.Draw(im); C = ('#3fb6ff', '#ffd23f', '#5a7bff'); [d.rounded_rectangle([8 + 160 * i, 42, 150 + 160 * i, 158], 8, fill=C[i]) for i in range(3)]; [d.rounded_rectangle([6 + 40 * i, y, 26 + 40 * i, y + 18], 5, fill='#cfd4e2') for i in range(12) for y in (12, 170)]; return brute_image('pell', image_png(im, 'pell'), .3)
enquete.pellicule_ = pellicule_bleue
def tenir(o, x, y, z, e=1.0): o.location = (x, y, z); o.scale = (e,) * 3; return o
def barriere(x0, z0, x1, z1, y, h=.62):
    """le ruban jaune de la police, tendu en travers"""
    im = Image.new('RGB', (2400, 150), '#ffc81e'); d = ImageDraw.Draw(im); [d.text((30 + 600 * i, 75), 'ZONE INTERDITE', font=police(92, 'Oswald'), fill='#10131c', anchor='lm') for i in range(4)]; m = brute_image('ruban', image_png(im, 'ruban'), .35); V, n = [], 60; me = bpy.data.meshes.new('rb'); a = math.atan2(z1 - z0, x1 - x0)
    for i in range(n + 1): k = i / n; x, z, q = x0 + (x1 - x0) * k, z0 + (z1 - z0) * k - .10 * math.sin(math.pi * k), .10 * math.sin(k * 9); V += [(x + math.sin(a) * h / 2, y + q, z - math.cos(a) * h / 2), (x - math.sin(a) * h / 2, y - q, z + math.cos(a) * h / 2)]
    me.from_pydata(V, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]); uv = me.uv_layers.new(name='uv'); [setattr(uv.data[li], 'uv', ((vi // 2) / n, vi % 2)) for f in me.polygons for li, vi in zip(f.loop_indices, f.vertices)]; [setattr(f, 'use_smooth', True) for f in me.polygons]; return objet('rb', me, m)
def miniature():
    ambiance('studio_small_09', .05, 20); plan(60, 30, 0, 2.3, 8, 90, m=matiere('mur', '#8c9ed2', .7, bosse=(3, .15))); plan(60, 40, 0, -12, 0, m=matiere('sol', '#232a3c', .30, vernis=.3, bosse=(8, .1)))
    for i in range(7): bloc(40, .03, .045 if i % 2 else .09, 0, 2.27, 2.2 + i * .82, 'encre', .005, .004)
    for i, n in enumerate((160, 180, 200)): ecrit(str(n), .46, 'encre', .05, 2.27, 3.02 + 1.64 * i + .16, ep=.004, biseau=0)
    barriere(-5.2, .95, 5.2, 2.15, -1.25); barriere(-4.4, .22, 4.4, .66, -8.0, .40)
    bloc(9.6, 2.9, 2.75, 0, .62, 0, matiere('estrade', '#1c2233', .42, bosse=(30, .05)), .06, .03)
    a1, y1, bob = le_montage(); tenir(a1, -1.98, .35, 2.75, .98); tenir(pancarte('LE MONTAGE', 1, 0, 0), -2.02, -.95, 2.86, .90)
    a2, y2 = la_panne(); tenir(a2, 1.98, .35, 2.75, 1.0); a2.rotation_euler = (0, R(5), 0); tenir(pancarte("LA PANNE D'IDÉES", 2, 0, 0), 2.02, -1.10, 2.86, .90)
    a3, y3 = la_flemme(); tenir(a3, 0, -3.0, 0, .98); tenir(pancarte('LA GROSSE FLEMME', 3, 0, 0), 0, -5.0, .16, 1.0)
    regler_yeux(y1, (.55, -.05), .55, 16); regler_yeux(y2, (-.55, .0), .80, -20); regler_yeux(y3, (0, -.35), .74, -6); bob.rotation_euler.y = R(18)
    projecteur(-3.5, -15, 9.5, (0, 0, 3.3), 12500, '#fff0d8', 27, .55, .22); projecteur(0, -13, 9, (0, 2.3, 4.9), 11000, '#e6ecff', 32, .30, .10); [setattr(o, 'visible_glossy', False) for o in (aire(4, -13, 3.0, 480, 4, '#ffe9d2', (0, -3, 2)), aire(0, -13, 1.6, 100, 4, '#dfe6ff', (0, 0, 1.5)))]
    for x in (-8, 8): projecteur(x, -.5, 6.5, (0, -1.6, 3.2), 5200, '#4f7bff', 44, .5, .3)
    c = camera(0, -14, 4); viser(c, (0, -14.6, 3.1), (0, -1.5, 3.95), 57.5, 12.6, 14)
def ecrire(im):
    """la question, en grandes lettres nettes"""
    k = im.width / 1080; q = Image.new('RGBA', (im.width * 2, im.height * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(q); g = 2 * k
    for t, y, l, c in (('QUI EST LE', 330, 560, '#ffffff'), ('COUPABLE ?', 500, 960, '#ffc81e')):
        T = 100
        while police(T + 2, 'Oswald').getlength(t) < l * g: T += 2
        f = police(T, 'Oswald'); [d.text((540 * g, (y + e) * g), t, font=f, fill='#0b0f1c', anchor='mm', stroke_width=int(13 * g), stroke_fill='#0b0f1c') for e in (14, 10, 5, 0)]; d.text((540 * g, y * g), t, font=f, fill=c, anchor='mm', stroke_width=int(2.5 * g), stroke_fill=c)
    q = q.rotate(2.2, Image.BICUBIC, center=(540 * g, 430 * g)).resize(im.size, Image.LANCZOS); im = im.convert('RGBA'); im.alpha_composite(q); return im.convert('RGB')
if __name__ == '__main__':
    q, pc, ech = sys.argv[1], int((sys.argv + ['', '100'])[2] or 100) if len(sys.argv) > 2 else 100, int(sys.argv[3]) if len(sys.argv) > 3 else 96
    s = reglage(ech=ech, expo=.35, pc=pc); s.cycles.samples = ech; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'; s.view_settings.exposure = 0; miniature(); s.render.image_settings.file_format = 'PNG'; s.render.filepath = q; t = time.time(); bpy.ops.render.render(write_still=True); ecrire(Image.open(q)).save(q); print('miniature', round(time.time() - t, 1), 's', s.render.resolution_x, s.render.resolution_y)
