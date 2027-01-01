"""Les miniatures des cinq films (1080 × 1920). Le texte reste dans la partie que les grilles de TikTok et d'Instagram gardent (de 240 à 1680). Usage : python mini.py <film> <image.jpg> <sortie.jpg>"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
POL = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad/v5/pol')
M = dict(minuit=('oswald-700', 'bodoni-moda-800', (255, 255, 255), (255, 214, 120), ('TA RÉSOLUTION', '2027 ?'), (104, 330), 'haut'),
    coffre=('cinzel-700', 'cinzel-900', (255, 255, 255), (255, 214, 120), ('LE SECRET DES', 'CHAÎNES', 'SANS VISAGE'), (70, 168, 132), 'haut'),
    train=('jost-600-normal', 'limelight-400-normal', (255, 246, 228), (255, 214, 120), ('ET TOI, TU ES ENCORE', 'sur le quai ?'), (66, 158), 'haut'),
    parfum=('jost-600-normal', 'playfair-display-800-italic', (255, 255, 255), (255, 232, 226), ('L’ODEUR DE', 'milliers d’euros', 'par mois'), (72, 142, 142), 'haut'),
    boule=('baloo2-800', 'baloo2-800', (255, 206, 150), (255, 255, 255), ('TU DORS', 'tes vidéos', 'tournent'), (96, 190, 190), 'haut'))
def police(n, t): return ImageFont.truetype(str(next(p for p in (POL / f'{n}.ttf', POL / f'{n}.otf', POL / f'{n}.woff') if p.exists())), t)
def faire(film, image, sortie, lignes=None, tailles=None):
    p1, p2, c1, c2, L, T, ou = M[film]; L = lignes or L; T = tailles or T; im = Image.open(image).convert('RGB').resize((1080, 1920), Image.LANCZOS); a = np.asarray(im).astype(np.float32) / 255; a = np.clip((a - .5) * 1.10 + .52, 0, 1); g = a.mean(2, keepdims=True); a = np.clip(g + (a - g) * 1.14, 0, 1); y = np.linspace(0, 1, 1920)[:, None, None]; a *= 1 - .62 * np.clip((.44 - y) / .30, 0, 1) ** 1.1; im = Image.fromarray((a * 255).astype(np.uint8))
    h = sum(int(t * 1.10) for t in T); Y = 262; C = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(C)
    for k, (l, t) in enumerate(zip(L, T)):
        f = police(p1 if k == 0 else p2, t)
        while d.textlength(l, font=f) > 984: t -= 2; f = police(p1 if k == 0 else p2, t)
        b = d.textbbox((0, 0), l, font=f); d.text((540 - (b[2] + b[0]) / 2, Y - b[1]), l, font=f, fill=(*(c1 if k == 0 else c2), 255)); Y += b[3] - b[1] + 30
    o = Image.new('RGBA', im.size, (0, 0, 0, 0)); o.putalpha(C.getchannel('A').filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(255, int(v * 1.5)))); o2 = Image.new('RGBA', im.size, (0, 0, 0, 0)); o2.putalpha(C.getchannel('A').filter(ImageFilter.GaussianBlur(3))); im = im.convert('RGBA'); im.alpha_composite(o); im.alpha_composite(o2, (0, 5)); im.alpha_composite(C); im.convert('RGB').save(sortie, quality=94)
if __name__ == '__main__': faire(*sys.argv[1:4])
