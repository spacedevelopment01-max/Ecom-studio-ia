#!/usr/bin/env python3
"""Fabrique l'icône de Clap (le clap de cinéma rayé jaune et bleu nuit), sans service extérieur : Pillow seulement.

  python3 vendeur/icone.py   -> app/images/clap.png (1024), clap-512.png, clap-192.png, clap-180.png, clap-32.png,
                                 clap.ico (Windows : 16 à 256 px) et clap.icns (Mac : 16 à 1024 px)
À relancer seulement si le dessin change ; les fichiers fabriqués sont rangés avec Clap.
"""
import io, pathlib, struct
from PIL import Image, ImageDraw

ICI = pathlib.Path(__file__).resolve().parent.parent
SORTIE = ICI / 'app' / 'images'
NUIT, NUIT2, ARDOISE, CRAIE, ENCRE, BLANC = (11, 13, 28), (29, 34, 70), (23, 28, 59), (255, 207, 51), (16, 20, 44), (238, 240, 255)

def rayures(w, h, pas):
    """Une bande rayée en biais, jaune et bleu nuit."""
    im = Image.new('RGBA', (w, h), ENCRE + (255,)); d = ImageDraw.Draw(im)
    for x in range(-h, w + h, pas * 2): d.polygon([(x, h), (x + pas, h), (x + pas + h, 0), (x + h, 0)], fill=CRAIE + (255,))
    return im

def dessiner(T=1024, f=4):
    S = T * f; u = S / 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(228 * u), fill=NUIT + (255,))
    # le corps (l'ardoise), avec ses lignes à la craie
    x0, y0, x1, y1 = 170 * u, 430 * u, 854 * u, 842 * u
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(44 * u), fill=ARDOISE + (255,), outline=BLANC + (255,), width=int(14 * u))
    for k, y in enumerate((560, 650, 740)):
        d.line([(230 * u, y * u), ((790 if k != 1 else 600) * u, y * u)], fill=(166, 172, 214, 255), width=int(16 * u))
    # la barre basse rayée, fixe
    bh = int(96 * u); bas = rayures(int(x1 - x0), bh, int(62 * u))
    m = Image.new('L', bas.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, bas.size[0] - 1, bh - 1], radius=int(20 * u), fill=255)
    im.paste(bas, (int(x0), int(y0 - bh + 8 * u)), m)
    # la barre haute rayée, ouverte en biais (le « clap »)
    haut = rayures(int(x1 - x0), bh, int(62 * u))
    mh = Image.new('L', haut.size, 0); ImageDraw.Draw(mh).rounded_rectangle([0, 0, haut.size[0] - 1, bh - 1], radius=int(20 * u), fill=255)
    haut.putalpha(mh)
    pivot = (int(x0 + 10 * u), int(y0 - bh - 4 * u))
    grand = Image.new('RGBA', (S, S), (0, 0, 0, 0)); grand.paste(haut, (pivot[0], pivot[1] - bh), haut)
    grand = grand.rotate(14, resample=Image.BICUBIC, center=(pivot[0], pivot[1]))
    im.alpha_composite(grand)
    # la charnière
    d = ImageDraw.Draw(im); r = 30 * u
    d.ellipse([x0 + 4 * u - r, y0 - bh - r + 2 * u, x0 + 4 * u + r, y0 - bh + r + 2 * u], fill=BLANC + (255,))
    return im.resize((T, T), Image.LANCZOS)

def png(im, t):
    b = io.BytesIO(); im.resize((t, t), Image.LANCZOS).save(b, 'PNG', optimize=True); return b.getvalue()

def ico(im, tailles=(16, 24, 32, 48, 64, 128, 256)):
    """Un .ico dont chaque taille est une image PNG (accepté par Windows depuis Vista)."""
    images = [png(im, t) for t in tailles]
    tete = struct.pack('<HHH', 0, 1, len(images)); pos = 6 + 16 * len(images); table = b''
    for t, data in zip(tailles, images):
        table += struct.pack('<BBBBHHII', t % 256, t % 256, 0, 0, 1, 32, len(data), pos); pos += len(data)
    return tete + table + b''.join(images)

def icns(im):
    """Un .icns (Mac) : des images PNG rangées par taille."""
    blocs = b''
    for code, t in ((b'icp4', 16), (b'icp5', 32), (b'icp6', 64), (b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024)):
        data = png(im, t); blocs += code + struct.pack('>I', 8 + len(data)) + data
    return b'icns' + struct.pack('>I', 8 + len(blocs)) + blocs

if __name__ == '__main__':
    SORTIE.mkdir(parents=True, exist_ok=True)
    im = dessiner()
    (SORTIE / 'clap.png').write_bytes(png(im, 1024))
    for t in (512, 192, 180, 32): (SORTIE / f'clap-{t}.png').write_bytes(png(im, t))
    (SORTIE / 'clap.ico').write_bytes(ico(im))
    (SORTIE / 'clap.icns').write_bytes(icns(im))
    print('Icônes prêtes dans', SORTIE)
