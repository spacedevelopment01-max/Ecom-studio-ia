"""où poser le visage de chaque objet 3D (style « objets ») : la plus grande zone calme de l'objet, un peu au-dessus de son milieu ; corrigé à la main dans MAIN.
  python3 visages.py [--planches <dossier>] [code …]   →  visages.json (code → [x, y, largeur des deux yeux, écart, couleur des paupières], en parts de l'image)"""
import json, os, pathlib, sys
import numpy as np, cv2
from PIL import Image, ImageDraw
ICI = pathlib.Path(__file__).resolve().parent; EMO = ICI.parent / 'kit' / 'moteur' / 'public' / 'objets' / 'emo'; N = 256
def lire(code):
    im = Image.open(EMO / f'{code}.webp').convert('RGBA').resize((N, N), Image.LANCZOS); return np.asarray(im).astype(np.float32) / 255
def integ(a): return cv2.integral(a.astype(np.float64))
def moy(I, x0, y0, x1, y1):
    x0, y0, x1, y1 = [int(round(min(N, max(0, v)))) for v in (x0, y0, x1, y1)]; s = max(1, (x1 - x0) * (y1 - y0)); return (I[y1, x1] - I[y0, x1] - I[y1, x0] + I[y0, x0]) / s
def chercher(a):
    m = (a[..., 3] > 0.85).astype(np.float32); ys, xs = np.where(m > 0)
    if len(xs) < 200: return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; L, H = x1 - x0, y1 - y0; rgb = a[..., :3] * a[..., 3:] + 0.5 * (1 - a[..., 3:]); lab = cv2.cvtColor(rgb.astype(np.float32), cv2.COLOR_RGB2LAB)
    g = sum(np.hypot(cv2.Sobel(lab[..., k], cv2.CV_32F, 1, 0), cv2.Sobel(lab[..., k], cv2.CV_32F, 0, 1)) for k in range(3)); g = np.minimum(g / 60, 1.5) * m; IM, IG = integ(m), integ(g); mx = float((xs).mean()); best = None
    for ec in (62, 50, 42):
        dl = ec + 40
        for u in np.arange(0.24, 0.86, 0.04):
            if 2 * dl * u > 0.80 * L and ec == 62: continue
            for cy in np.arange(y0 + 30 * u, y1 - 100 * u, 3):
                for cx in np.arange(x0 + dl * u * 0.6, x1 - dl * u * 0.6, 3):
                    b = moy(IM, cx - 44 * u, cy + 60 * u, cx + 44 * u, cy + 138 * u)
                    if b < 0.94: continue
                    o = min(moy(IM, cx - dl * u, cy - 44 * u, cx - 20 * u, cy + 44 * u), moy(IM, cx + 20 * u, cy - 44 * u, cx + dl * u, cy + 44 * u))
                    if o < (0.80 if ec == 62 else 0.62): continue
                    dt = moy(IG, cx - 56 * u, cy + 54 * u, cx + 56 * u, cy + 146 * u) + 0.55 * moy(IG, cx - dl * u, cy - 50 * u, cx + dl * u, cy + 50 * u) + 0.35 * moy(IG, cx - dl * u, cy - 110 * u, cx + dl * u, cy - 50 * u)
                    t = 2 * dl * u / L; th = 250 * u / H; s = 1.25 * min(t, 0.56) + 0.55 * min(th, 0.62) + 0.5 * o - 1.55 * dt - 0.55 * abs(cx - mx) / L - 0.42 * abs((cy + 30 * u - y0) / H - 0.46) - (0 if ec == 62 else 0.10 if ec == 50 else 0.18) - max(0, t - 0.72) * 2 - max(0, th - 0.84) * 2
                    if best is None or s > best[0]: best = (s, cx, cy, u, ec)
    if best is None:   # un objet tout fin : de gros yeux posés sur lui
        d = cv2.distanceTransform((m > 0).astype(np.uint8), cv2.DIST_L2, 5); w = d * (1 - 0.5 * np.abs(np.arange(N)[:, None] - (y0 + 0.36 * H)) / H); cy, cx = np.unravel_index(int(np.argmax(w)), w.shape); u = max(0.26, min(0.5, float(d[cy, cx]) / 46)); best = (-1, float(cx), float(cy), u, 42)
    # un visage minuscule ne se lit pas : sur un objet fin ou ajouré, les yeux dépassent (comme deux gros yeux collés dessus)
    _, cx, cy, u, ec = best; w = 2 * (ec + 40) * u
    if w < 0.33 * N: v = 0.36 * N / (2 * 82); cy = min(cy, y1 - 128 * v); cx = min(max(cx, 84 * v + 2), N - 84 * v - 2); best = (-1, cx, max(cy, 60 * v), v, 42)
    return best
def couleur(a, cx, cy, u, ec):
    """la couleur des paupières : celle de l'objet autour des yeux"""
    y, x = np.mgrid[0:N, 0:N]; k = (np.abs(x - cx) < (ec + 48) * u) & (y > cy - 72 * u) & (y < cy + 40 * u) & (a[..., 3] > 0.9)
    if k.sum() < 20: k = a[..., 3] > 0.9
    c = np.median(a[k][:, :3], axis=0); return '#' + ''.join('%02x' % int(round(min(1, max(0, v)) * 255)) for v in c)
def dessiner(im, v, T):
    """le visage, vite fait, pour juger sa place sur une planche"""
    x, y, w, ec, c = v; d = ImageDraw.Draw(im); u = w * T / (2 * (ec + 40)); X, Y = x * T, y * T; el = lambda cx, cy, rx, ry, f: d.ellipse((X + (cx - rx) * u, Y + (cy - ry) * u, X + (cx + rx) * u, Y + (cy + ry) * u), fill=f)
    for s in (-1, 1): el(s * ec, 0, 40, 48, '#ffffff'); el(s * ec + 6, 4, 19, 19, '#1d1416'); el(s * ec + 12, -4, 6, 6, '#fff'); d.chord((X + (s * ec - 41) * u, Y - 49 * u, X + (s * ec + 41) * u, Y + 49 * u), 212, 328, fill=c); d.line([X + (s * ec - 32) * u, Y - 80 * u, X + (s * ec + 32) * u, Y - 84 * u], fill='#3a2218', width=max(1, int(11 * u)))
    d.chord((X - 44 * u, Y + 50 * u, X + 44 * u, Y + 134 * u), 10, 170, fill='#5a1520')
MAIN = json.loads((ICI / 'visages-main.json').read_text()) if (ICI / 'visages-main.json').exists() else {}
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    P = ICI / 'visages.json'; T = json.loads(P.read_text()) if P.exists() else {}; F = json.loads((ICI / 'objets-fr.json').read_text()); A = sys.argv[1:]; dos = None
    if '--planches' in A: i = A.index('--planches'); dos = pathlib.Path(A[i + 1]); A = A[:i] + A[i + 2:]
    codes = A or [c for c, f in F.items() if f.get('parle')]
    def un(c):
        a = lire(c); m = MAIN.get(c); b = chercher(a) if not m else (0, m[0] * N, m[1] * N, m[2] * N / (2 * ((m[3] if len(m) > 3 else 62) + 40)), m[3] if len(m) > 3 else 62)
        if b is None: return c, None
        _, cx, cy, u, ec = b; return c, [round(cx / N, 3), round(cy / N, 3), round(2 * (ec + 40) * u / N, 3), ec, couleur(a, cx, cy, u, ec)]
    globals()['un'] = un
    with ProcessPoolExecutor(4) as X:
        for c, v in X.map(un, codes, chunksize=8):
            if v: T[c] = v
    T = {c: T[c] for c in F if c in T and F[c].get('parle')}
    P.write_text(json.dumps(T, separators=(',', ':')))
    def cadre(c): m = lire(c)[..., 3] > 0.35; ys, xs = np.where(m); return [round(float(v) / N, 3) for v in (xs.min(), ys.min(), xs.max() + 1 - xs.min(), ys.max() + 1 - ys.min())]
    (ICI.parent / 'kit' / 'moteur' / 'src' / 'visages-objets.ts').write_text("// Écrit par atelier3d/visages.py : où se pose le visage de chaque objet 3D de la réserve (le nom de son image). Ne se modifie pas à la main.\n// [milieu des deux yeux x, y ; largeur des deux yeux ; leur écart ; couleur des paupières ; puis la place de l'objet dans son image : x, y, largeur, hauteur], en parts de l'image\nexport type VisageReserve = [number, number, number, number, string, number, number, number, number];\nexport const VISAGES: Record<string, VisageReserve> = {\n" + ''.join(f"\t'{c}': {json.dumps(v + cadre(c), separators=(',', ':'))},\n" for c, v in T.items()) + '};\n'); print(len(codes), 'visages')
    if dos:
        dos.mkdir(parents=True, exist_ok=True); K, C = 150, 13
        for k in range(0, len(codes), C * 6):
            q = codes[k:k + C * 6]; B = Image.new('RGB', (C * K, 6 * (K + 14)), '#8d97a3'); d = ImageDraw.Draw(B)
            for i, c in enumerate(q):
                im = Image.open(EMO / f'{c}.webp').convert('RGBA').resize((K, K), Image.LANCZOS); dessiner(im, T[c], K) if c in T else None; X0, Y0 = (i % C) * K, (i // C) * (K + 14); B.paste(im, (X0, Y0), im); d.text((X0 + 4, Y0 + K), c[:16], fill='#111')
            B.save(dos / f'visages-{k // (C * 6) + 1}.jpg', quality=88)
