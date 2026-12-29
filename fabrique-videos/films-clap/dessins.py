"""Ce qui s'affiche sur les écrans des films : dessiné à la taille du film, posé dans l'image 3D ensuite. Pas de Blender ici."""
import math, pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
import numpy as np, cv2
def yeux(regard=(0, 0), ouvert=1.0, humeur='guet', fond='#05070f', l=960, h=600):
    """deux yeux jaunes : guet (fendus), faim (ronds et grands), content (deux arcs)"""
    k = 2; im = Image.new('RGB', (l * k, h * k), fond); d = ImageDraw.Draw(im); J = '#ffc21f'
    for s in (-1, 1):
        cx, cy = l * k * (.5 + s * .20), h * k * .5; rx, ry = 118 * k, (150 if humeur == 'faim' else 128) * k * max(.03, ouvert)
        if humeur == 'content': d.arc([cx - 110 * k, cy - 60 * k, cx + 110 * k, cy + 150 * k], 200, 340, fill=J, width=36 * k); [d.ellipse([cx + 92 * math.cos(math.radians(a)) * k - 18 * k, cy + 45 * k + 87 * math.sin(math.radians(a)) * k - 18 * k, cx + 92 * math.cos(math.radians(a)) * k + 18 * k, cy + 45 * k + 87 * math.sin(math.radians(a)) * k + 18 * k], fill=J) for a in (200, 340)]
        else: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=J); d.ellipse([cx - rx * .80, cy - ry * .72, cx + rx * .80, cy + ry * .92], fill='#ffd447')
    lu = im.resize((l // 4, h // 4)).filter(ImageFilter.GaussianBlur(12)).resize(im.size, Image.BICUBIC); im = ImageChops.screen(im, Image.eval(lu, lambda v: int(v * .30))); d = ImageDraw.Draw(im)
    if humeur != 'content':
        for s in (-1, 1):
            cx, cy = l * k * (.5 + s * .20), h * k * .5; rx, ry = 118 * k, (150 if humeur == 'faim' else 128) * k * max(.03, ouvert); px, py = cx + regard[0] * 52 * k, cy + regard[1] * 58 * k * ouvert; pw = (64 if humeur == 'faim' else 25) * k; ph = (80 if humeur == 'faim' else 104) * k * max(.03, ouvert)
            d.ellipse([px - pw, py - ph, px + pw, py + ph], fill=fond); e = (17 if humeur == 'faim' else 11) * k; bx, by = px + pw * .32, py - ph * .45; d.ellipse([bx - e, by - e * ouvert, bx + e, by + e * ouvert], fill='#fffaf0')
            if humeur == 'guet': d.polygon([(cx - rx * 1.25, cy - ry * 1.3), (cx + rx * 1.25, cy - ry * 1.3), (cx + rx * 1.25, cy - ry * (.05 if s < 0 else .82)), (cx - rx * 1.25, cy - ry * (.82 if s < 0 else .05))], fill=fond)   # la paupière tombe vers le milieu
    return cv2.cvtColor(np.asarray(im.resize((l, h), Image.LANCZOS)), cv2.COLOR_RGB2BGR)
def icone(d, x, y, w):
    """l'icône de Clap : un petit clap sombre sur un carré jaune ; w = la demi-largeur"""
    d.rounded_rectangle([x - w, y - w, x + w, y + w], w * .44, fill='#ffcb2e'); z = w / 24; P = lambda a, b: (x + (a - 24) * z, y + (b - 24) * z); d.rounded_rectangle([*P(10, 21), *P(38, 38)], 3 * z, fill='#14193a'); d.polygon([P(21, 25), P(21, 34.5), P(29.5, 29.7)], fill='#ffcb2e'); d.polygon([P(10, 19.2), P(38, 19.2), P(38, 14.4), P(10, 14.4)], fill='#14193a')
    for q in range(4): d.polygon([P(12.5 + q * 6.6, 19.2), P(15.6 + q * 6.6, 19.2), P(18.2 + q * 6.6, 14.4), P(15.1 + q * 6.6, 14.4)], fill='#ffcb2e')
def ecran_icone(l=960, h=600, taille=.27, fond='#0c1132'):
    k = 2; im = Image.new('RGB', (l * k, h * k), fond); icone(ImageDraw.Draw(im), l * k / 2, h * k / 2, h * k * taille); return cv2.cvtColor(np.asarray(im.resize((l, h), Image.LANCZOS)), cv2.COLOR_RGB2BGR)
class Suite:
    """une vidéo déjà faite, relue image par image pour la montrer sur un écran"""
    def __init__(s, d): s.L = sorted(pathlib.Path(d).glob('*.jpg')); assert s.L, d
    def __call__(s, i): return cv2.imread(str(s.L[max(0, min(len(s.L) - 1, int(i)))]))
