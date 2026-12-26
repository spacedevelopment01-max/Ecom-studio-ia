"""range les pièces rendues dans le moteur : python3 ranger.py   ($ATELIER/sorties -> kit/moteur/public/objets + kit/moteur/src/pieces.ts)
Chaque pièce devient une image en gris (sa matière et sa lumière ; 0,70 = la couleur telle quelle) et, s'il y a plusieurs couleurs, un repérage."""
import json, os, pathlib, sys
import numpy as np
from PIL import Image
import cv2
SP = pathlib.Path(os.environ.get('ATELIER', '/tmp/atelier3d')); E = SP / 'sorties'; K = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur'; S = K / 'public' / 'objets'; S.mkdir(parents=True, exist_ok=True)
PIVOT = 0.70; fiches = {}
SOLS = {'plateau-cannele': 1628, 'plateau-arches': 1692, 'plateau-escalier': 1650}   # sous cette ligne, le sol est lissé (les reflets trop faibles y faisaient des marches)
HAUTS = {'plateau-rideau': 214}   # le haut coupé, puis l'image remise à sa taille
MEMO = SP / 'fiches.json'; memo = json.loads(MEMO.read_text()) if MEMO.exists() and '--tout' not in sys.argv else {}   # une pièce déjà rangée ne se refait pas (--tout : toutes)
for f in sorted(E.glob('*.png')):
    if f.stem.endswith('-r'): continue
    age = max(q.stat().st_mtime for q in (f, f.with_name(f.stem + '-r.png'), f.with_suffix('.json')) if q.exists())
    if memo.get(f.stem, {}).get('age') == age and (S / f'{f.stem}.webp').exists() and f.stem not in sys.argv: fiches[f.stem] = memo[f.stem]['fiche']; continue
    if f.stem.startswith('decor-'):   # un décor en vraies couleurs : rangé tel quel
        im = Image.open(f).convert('RGB'); im.save(S / f'{f.stem}.webp', quality=86, method=5); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': False}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('piece-'):   # le fond d'une pièce (interieurs.py), déjà flou : la moitié des points suffit
        im = Image.open(f).convert('RGB'); im.save(S / f'{f.stem}.webp', quality=84, method=6); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': False}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('bureau-'):   # une feuille posée sur son bureau (feuilles.py), vue d'en haut : vraies couleurs, nette partout
        im = Image.open(f).convert('RGB'); im.save(S / f'{f.stem}.webp', quality=82, method=6); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': False}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('table-'):   # le plan de travail où l'objet est posé, en vraies couleurs : seulement la bande où il se voit
        im = Image.open(f).convert('RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im.crop((0, b[1], im.width, b[3])).save(S / f'{f.stem}.webp', quality=86, method=6); fiches[f.stem] = {'l': im.width, 'h': b[3] - b[1], 'r': False, 'y': b[1]}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    im = cv2.imread(str(f), cv2.IMREAD_UNCHANGED).astype(np.float32); im /= 65535 if im.max() > 255 else 255
    L = im[..., :3] @ np.array([0.0722, 0.7152, 0.2126], np.float32); A = im[..., 3] if im.shape[2] == 4 else np.ones_like(L); r = f.with_name(f.stem + '-r.png'); fiche = json.loads(f.with_suffix('.json').read_text()) if f.with_suffix('.json').exists() else {}
    R0 = cv2.imread(str(r), cv2.IMREAD_UNCHANGED)[..., [2, 1, 0]].astype(np.float32) / 255 if r.exists() else None
    plein = A > 0.98
    if R0 is not None: plein &= R0.sum(2) < 0.1
    if 'face' in fiche:
        x, y, l, h = [int(v) for v in fiche['face']]; m = np.zeros_like(plein); m[y + h // 5:y + h - h // 5, x + l // 5:x + l - l // 5] = 1; plein = plein & m if (plein & m).sum() > 200 else plein
    ref = float(np.median(L[plein])) if plein.any() else 0.7; k = PIVOT / max(ref, 0.05); V = L * k; V = np.where(V > 0.86, 0.86 + 0.14 * (1 - np.exp(-(V - 0.86) / 0.14)), V)   # les reflets s'adoucissent sans jamais brûler
    # l'image s'arrête à son ombre : rien de vide autour
    ys, xs = np.where(A > 0.012); x0, x1, y0, y1 = (int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1) if len(xs) else (0, L.shape[1], 0, L.shape[0])
    if f.stem in HAUTS:
        n = HAUTS[f.stem]; H, W = V.shape; w = round(W * (H - n) / H); m = (W - w) // 2; coupe = lambda q: cv2.resize(q[n:, m:m + w], (W, H), interpolation=cv2.INTER_CUBIC); V = coupe(V); R0 = None if R0 is None else coupe(R0)
    if f.stem == 'plateau-escalier':   # le reflet carré de la lampe, en haut à gauche du mur, s'efface dans le dégradé du mur
        H, W = V.shape; yy, xx = np.mgrid[0:H, 0:W] / 1000.0; z = (yy < 0.42) & ~((xx < 0.30) & (yy > 0.03)); ou = (yy < 0.30) | (xx < 0.12); z &= ou; base = lambda y, x: np.stack([np.ones_like(x), x, y, x * y, x * x, y * y], -1); c, *_ = np.linalg.lstsq(base(yy[z][::37], xx[z][::37]), V[z][::37], rcond=None); mur = base(yy, xx) @ c; q = np.clip((0.33 - xx) / 0.05, 0, 1) * np.clip((0.46 - yy) / 0.06, 0, 1); q = q * (np.hypot((xx - 0.56) * 1.0, (yy - 0.69) * 1.0) > 0.40); V = (V * (1 - q) + mur * q).astype(np.float32)
    if f.stem in SOLS:
        y = SOLS[f.stem]; fl = cv2.GaussianBlur(cv2.copyMakeBorder(V[y - 6:], 0, 90, 0, 0, cv2.BORDER_REPLICATE), (0, 0), 26)[:V.shape[0] - y + 6]; q = np.clip((np.arange(V.shape[0]) - y) / 26, 0, 1)[:, None]; V[y - 6:] = V[y - 6:] * (1 - q[y - 6:]) + fl * q[y - 6:]
    g = (np.clip(V, 0, 1) * 255).round().astype(np.uint8)[y0:y1, x0:x1]; a = (np.clip(A, 0, 1) * 255).round().astype(np.uint8)[y0:y1, x0:x1]
    o = Image.merge('RGBA', [Image.fromarray(g)] * 3 + [Image.fromarray(a)]) if im.shape[2] == 4 and A.min() < 0.99 else Image.fromarray(g).convert('RGB')
    o.save(S / f'{f.stem}.webp', quality=90, method=6)
    if R0 is not None: Image.fromarray((np.clip(R0, 0, 1) * 255).round().astype(np.uint8)[y0:y1, x0:x1]).save(S / f'{f.stem}-r.webp', quality=82, method=6)
    d = {'l': x1 - x0, 'h': y1 - y0, 'r': R0 is not None}
    for c, v in fiche.items():
        if c == 'coins': d[c] = [v[0] - x0, v[1] - y0, v[2] - (L.shape[1] - x1), v[3] - (L.shape[0] - y1)]
        elif c in ('large',): d[c] = [round(q - x0, 1) for q in v]
        elif c == 'pieds': d[c] = [[round(u - x0, 1), round(w - y0, 1)] for u, w in v]
        elif isinstance(v, list): d[c] = [round(v[0] - x0, 1), round(v[1] - y0, 1), *v[2:]] if len(v) == 4 and c != 'dome' else [round(q - (x0 if i % 2 == 0 else y0), 1) for i, q in enumerate(v)]
        else: d[c] = v
    fiches[f.stem] = d; memo[f.stem] = {'age': age, 'fiche': d}
MEMO.write_text(json.dumps(memo))
T = '// Écrit par atelier3d/ranger.py : la place de chaque pièce en vraie 3D dans son image (en points). Ne se modifie pas à la main.\nexport type FichePiece = {l: number; h: number; r: boolean; face?: number[]; dedans?: number[]; coins?: number[]; cadran?: number[]; dome?: number[]; pied?: number[]; dessus?: number | number[]; large?: number[]; pointe?: number[]; boule?: number[]; y?: number};\nexport const PIECES: Record<string, FichePiece> = {\n' + ''.join(f"\t'{k}': {json.dumps(v)},\n" for k, v in sorted(fiches.items())) + '};\n'
(K / 'src' / 'pieces.ts').write_text(T); print(len(fiches), 'pieces,', sum(f.stat().st_size for f in S.glob('*.webp')) // 1024, 'Ko')
