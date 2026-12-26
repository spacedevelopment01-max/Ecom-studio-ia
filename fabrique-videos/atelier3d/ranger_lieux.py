"""range les lieux rendus dans le moteur : python3 ranger_lieux.py   ($ATELIER/lieux -> kit/moteur/public/objets/lieu-*.webp + kit/moteur/src/lieux-liste.ts)
Un lieu garde ses vraies couleurs et sa place (en points du dessin) ; une lumière seule (fenêtre, lanterne, bougie) reste sur fond noir : le moteur la rend transparente là où elle n'éclaire rien."""
import json, os, pathlib, sys
import numpy as np, cv2
from PIL import Image
E = pathlib.Path(os.environ.get('ATELIER', '/tmp/atelier3d')) / 'lieux'; K = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur'; S = K / 'public' / 'objets'; F = {}
QUAL = {'sol': 62, 'route': 62, 'piece': 74, 'vague': 60, 'recif': 72, 'rive': 72, 'collines': 66}
for f in sorted(E.glob('*.png')):
    if not f.with_suffix('.json').exists(): continue
    j = json.loads(f.with_suffix('.json').read_text()); im = cv2.imread(str(f), cv2.IMREAD_UNCHANGED).astype(np.float32); im /= 65535 if im.max() > 255 else 255; H, W = im.shape[:2]; x0, y0, x1, y1 = j.pop('boite'); lum = j.pop('lumiere', False); plein = j.pop('plein', False)
    c = im[..., [2, 1, 0]]; a = im[..., 3] if im.shape[2] == 4 else np.ones((H, W), np.float32)
    if lum: m = c.max(2) * a; c = c * a[..., None]; a = np.clip((m - .012) * 1.02, 0, 1); a[a < .02] = 0
    ys, xs = np.where(a > .015); X0, X1, Y0, Y1 = (int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1) if len(xs) else (0, W, 0, H); c = np.clip(c[Y0:Y1, X0:X1], 0, 1); a = np.ones(c.shape[:2], np.float32) if lum else a[Y0:Y1, X0:X1]
    o = np.dstack([c, a]) if a.min() < .99 else c; o = Image.fromarray((o * 255).round().astype(np.uint8)); n = 'lieu-' + f.stem; q = next((v for k, v in QUAL.items() if f.stem.startswith(k)), 80); o.save(S / f'{n}.webp', quality=q, method=4 if len(sys.argv) > 1 else 6)
    ex, ey = (x1 - x0) / W, (y1 - y0) / H
    if f.stem.startswith('vague'): m = cv2.erode((im[..., 3] > .9).astype(np.uint8), np.ones((9, 9), np.uint8))[:, W // 4: 3 * W // 4]; j['crete'] = round(-(y0 + float(np.median([np.argmax(m[:, q]) for q in range(m.shape[1]) if m[:, q].any()])) * ey), 1)   # la hauteur de sa crête
    F[f.stem] = {'x': round(x0 + X0 * ex, 1), 'y': round(y0 + Y0 * ey, 1), 'l': round((X1 - X0) * ex, 1), 'h': round((Y1 - Y0) * ey, 1), **{k: v for k, v in j.items() if v is not None and k != 'sol'}}
T = "// Écrit par atelier3d/ranger_lieux.py : la place de chaque lieu en vraie 3D, en points du dessin (l'origine : le milieu du lieu, au sol). Ne se modifie pas à la main.\nexport type FicheLieu = {x: number; y: number; l: number; h: number; crete?: number; fenetre?: number[][]; lanterne?: number[]; tete?: number[]; flamme?: number[]; cheminee?: number[]};\nexport const LIEUX: Record<string, FicheLieu> = {\n" + ''.join(f"\t'{k}': {json.dumps(v)},\n" for k, v in sorted(F.items())) + '};\n'
(K / 'src' / 'lieux-liste.ts').write_text(T); print(len(F), 'lieux,', sum(f.stat().st_size for f in S.glob('lieu-*.webp')) // 1024, 'Ko')
