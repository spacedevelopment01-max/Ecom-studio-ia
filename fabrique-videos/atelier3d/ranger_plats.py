"""range les pièces à plat (interieurs_plats.py) à côté des autres : public/objets/plat/piece-<nom>.webp et table-<nom>.webp, le plan de travail coupé exactement comme sa
version en relief (moteur/src/pieces.ts) : python ranger_plats.py"""
import os, re, pathlib
from PIL import Image
ICI = pathlib.Path(__file__).resolve().parent; M = ICI.parent / 'kit' / 'moteur'; E = pathlib.Path(os.environ['ATELIER']) / 'sorties'; S = M / 'public' / 'objets' / 'plat'; F = (M / 'src' / 'pieces.ts').read_text(encoding='utf-8')
for f in sorted(E.glob('plat-*.png')):
    n = f.stem[5:]; im = Image.open(f).convert('RGBA')
    if n.startswith('piece-'): im = im.convert('RGB')
    else: m = re.search(rf"['\"]{n}['\"]\s*:\s*(\{{[^}}]*\}})", F)[1]; v = {k: int(float(re.search(rf"\b{k}\b['\"]?\s*:\s*([\d.]+)", m)[1])) for k in ('l', 'h', 'y')}; im = im.crop((0, v['y'], v['l'], v['y'] + v['h']))
    im.save(S / f'{n}.webp', quality=90, method=6); print(n, im.size, (S / f'{n}.webp').stat().st_size // 1024, 'Ko')
