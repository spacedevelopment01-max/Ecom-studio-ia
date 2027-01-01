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
def astuce(f):
    """un objet posé sur le plan de travail : 150 points par unité, coupé à ce qui se voit ; `o` = où est le (0, 0) du dessin dans l'image, `k` = points par unité"""
    j = f.with_suffix('.json'); j = json.loads(j.read_text()) if j.exists() else None; im = Image.open(f).convert('RGB' if f.stem.startswith('mur-') else 'RGBA'); r = f.with_name(f.stem + '-r.png'); a = np.asarray(im).astype(np.float32) / 255; m = None
    if f.stem.endswith('-o'):   # une ombre : seulement ce qui est vraiment à l'ombre, et rien ne s'arrête d'un coup au bord de l'image
        A = np.clip((a[..., 3] - 0.17) / 0.72, 0, 1); H, W = A.shape; u = np.minimum(np.arange(W), np.arange(W)[::-1]) / (0.09 * W); v = np.minimum(np.arange(H), np.arange(H)[::-1]) / (0.09 * H); A = A * np.clip(u, 0, 1)[None] * np.clip(v, 0, 1)[:, None]; a = np.dstack([np.zeros_like(a[..., :3]) + np.array([0.13, 0.06, 0.05], np.float32), cv2.GaussianBlur(A.astype(np.float32), (0, 0), 0.8)]); im = Image.fromarray((a * 255).round().astype(np.uint8))
    elif r.exists():
        m = np.asarray(Image.open(r).convert('L')).astype(np.float32) / 255; ref = f.with_name(f.stem.replace('-dos', '-face') + '.png'); ref = ref if ref.exists() else f; b = np.asarray(Image.open(ref).convert('RGBA')).astype(np.float32) / 255; mb = np.asarray(Image.open(ref.with_name(ref.stem + '-r.png')).convert('L')).astype(np.float32) / 255 if ref != f else m
        L = b[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32); z = (mb > 0.95) & (b[..., 3] > 0.98); q = PIVOT / max(0.05, float(np.percentile(L[z], 62))) if z.sum() > 50 else 1.0; L = a[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32) * q; L = np.where(L > 0.80, 0.80 + 0.20 * (1 - np.exp(-(L - 0.80) / 0.20)), L); a = a.copy(); a[..., :3] = a[..., :3] * (1 - m[..., None]) + np.clip(L, 0, 1)[..., None] * m[..., None]; im = Image.fromarray((a * 255).round().astype(np.uint8))
    if f.stem.startswith('mur-'): x0 = y0 = 0; x1, y1 = im.size; e = 1.0
    else: ys, xs = np.where(a[..., 3] > 0.012); x0, x1, y0, y1 = max(0, int(xs.min()) - 2), min(im.width, int(xs.max()) + 3), max(0, int(ys.min()) - 2), min(im.height, int(ys.max()) + 3); e = min(1.0, 150 / j['k'])
    t = (max(1, round((x1 - x0) * e)), max(1, round((y1 - y0) * e))); im = im.crop((x0, y0, x1, y1)); im = im if e == 1 else im.resize(t, Image.LANCZOS); im.save(S / f'{f.stem}.webp', quality=60 if f.stem.endswith('-o') else 82 if f.stem.startswith('mur-') else 88, method=6)
    if m is not None: q = Image.fromarray((m * 255).round().astype(np.uint8)).crop((x0, y0, x1, y1)); q = q if e == 1 else q.resize(t, Image.LANCZOS); Image.merge('RGB', [q, q, q]).save(S / f'{f.stem}-r.webp', quality=70, method=6)
    return {'l': t[0], 'h': t[1], 'r': m is not None, **({'o': [round((j['o'][0] - x0) * e, 1), round((j['o'][1] - y0) * e, 1)], 'k': round(j['k'] * e, 2)} if j else {})}
def age_de(f): return max(q.stat().st_mtime for q in (f, f.with_name(f.stem + '-r.png'), f.with_suffix('.json')) if q.exists())
# les objets et les décors du plan de travail d'abord, quatre à la fois ; la mémoire s'écrit au fur et à mesure (un arrêt en route ne fait rien refaire)
A_FAIRE = [f for f in sorted(E.glob('*.png')) if f.stem.startswith(('ast-', 'mur-')) and not f.stem.endswith('-r') and (memo.get(f.stem, {}).get('age') != age_de(f) or not (S / f'{f.stem}.webp').exists() or f.stem in sys.argv)]
if A_FAIRE:
    from concurrent.futures import ThreadPoolExecutor, as_completed
    cv2.setNumThreads(1)
    with ThreadPoolExecutor(4) as P:
        T = {P.submit(astuce, f): f for f in A_FAIRE}
        for t in as_completed(T): f = T[t]; memo[f.stem] = {'age': age_de(f), 'fiche': t.result()}; MEMO.write_text(json.dumps(memo)); print(f.stem, flush=True)
    sys.argv = [a for a in sys.argv if not a.startswith(('ast-', 'mur-'))]
for f in sorted(E.glob('*.png')):
    if f.stem.endswith('-r') or f.stem.startswith(('cut-', 'pix-', 'plat-', 'feuille-')): continue   # cut-* : la découpe, rangée par ranger_decoupe.py ; pix-* : les pixels, par ranger_pixels.py ; plat-* : les pièces à plat, par ranger_plats.py ; feuille-* : une feuille seule, un essai
    age = age_de(f)
    if memo.get(f.stem, {}).get('age') == age and (S / f'{f.stem}.webp').exists() and f.stem not in sys.argv: fiches[f.stem] = memo[f.stem]['fiche']; continue
    if f.stem.startswith('decor-'):   # un décor en vraies couleurs : rangé tel quel ; la partie qui prendra une couleur au choix (son repérage) est ramenée au gris de référence ; `q` : les 4 coins d'une face où écrire
        im = Image.open(f); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB'); rep = f.with_name(f.stem + '-r.png'); j = json.loads(f.with_suffix('.json').read_text()) if f.with_suffix('.json').exists() else {}
        if rep.exists():
            a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; m = np.asarray(Image.open(rep).convert('RGB')).astype(np.float32)[..., 0] / 255; L = a @ np.array([0.2126, 0.7152, 0.0722], np.float32); V = np.clip(L * PIVOT / max(0.05, float(np.median(L[m > .98]))), 0, 1); V = np.where(V > 0.86, 0.86 + 0.14 * (1 - np.exp(-(V - 0.86) / 0.14)), V)
            a = a * (1 - m[..., None]) + V[..., None] * m[..., None]; jour = im.getchannel('A') if im.mode == 'RGBA' else None; im = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)); jour and im.putalpha(jour); Image.fromarray((m * 255).round().astype(np.uint8)).save(S / f'{f.stem}-r.webp', quality=78, method=6)
        im.save(S / f'{f.stem}.webp', quality=86, method=5); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': rep.exists(), **({'q': [round(v, 1) for v in j['q']]} if 'q' in j else {})}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('piece-'):   # le fond d'une pièce (interieurs.py), déjà flou : la moitié des points suffit
        im = Image.open(f).convert('RGB'); im.save(S / f'{f.stem}.webp', quality=84, method=6); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': False}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('bureau-'):   # une feuille posée sur son bureau (feuilles.py), vue d'en haut : vraies couleurs, nette partout
        im = Image.open(f).convert('RGB'); im.save(S / f'{f.stem}.webp', quality=82, method=6); fiches[f.stem] = {'l': im.width, 'h': im.height, 'r': False}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith('table-'):   # le plan de travail où l'objet est posé, en vraies couleurs : seulement la bande où il se voit
        im = Image.open(f).convert('RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); im.crop((0, b[1], im.width, b[3])).save(S / f'{f.stem}.webp', quality=86, method=6); fiches[f.stem] = {'l': im.width, 'h': b[3] - b[1], 'r': False, 'y': b[1]}; memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
    if f.stem.startswith(('ast-', 'mur-')):   # les objets et les décors du plan de travail (astuces.py) : vraies couleurs ; la partie qui prendra une couleur au choix est ramenée au gris de référence
        fiches[f.stem] = astuce(f); memo[f.stem] = {'age': age, 'fiche': fiches[f.stem]}; continue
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
T = '// Écrit par atelier3d/ranger.py : la place de chaque pièce en vraie 3D dans son image (en points). Ne se modifie pas à la main.\nexport type FichePiece = {l: number; h: number; r: boolean; face?: number[]; dedans?: number[]; coins?: number[]; cadran?: number[]; dome?: number[]; pied?: number[]; dessus?: number | number[]; large?: number[]; pointe?: number[]; boule?: number[]; y?: number; o?: number[]; k?: number; q?: number[]};\nexport const PIECES: Record<string, FichePiece> = {\n' + ''.join(f"\t'{k}': {json.dumps(v)},\n" for k, v in sorted(fiches.items())) + '};\n'
(K / 'src' / 'pieces.ts').write_text(T); print(len(fiches), 'pieces,', sum(f.stat().st_size for f in S.glob('*.webp')) // 1024, 'Ko')
