"""Les calques de la vidéo du phare, détourés exactement (chaque pièce est rendue par Clap sur du noir puis sur du blanc : la différence donne la transparence), et les écrans du film.
  python3 calques.py <dossier des images rendues par Clap> <dossier de sortie>"""
import pathlib, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
E, D = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); D.mkdir(parents=True, exist_ok=True); PO = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public/polices'
lire = lambda i: np.asarray(Image.open(E / f'element-{i}.png').convert('RGB'), np.float32) / 255
def detoure(n, b):
    a = np.clip(1 - (b - n).mean(-1), 0, 1); a[a < .012] = 0; c = np.where(a[..., None] > 0, n / np.maximum(a[..., None], 1e-3), 0); return Image.fromarray((np.dstack([np.clip(c, 0, 1), a]) * 255 + .5).astype(np.uint8), 'RGBA')
Image.fromarray((lire(0) * 255).astype(np.uint8)).save(D / 'ciel.png')
for i, nom in ((1, 'lune'), (3, 'mer'), (5, 'phare')): detoure(lire(i), lire(i + 1)).save(D / f'{nom}.png')
Image.fromarray((lire(7) * 255).astype(np.uint8)).save(D / 'fini.png')
