"""Ce qui est commun aux cinq films : les sous-titres, la plaque de fin, et le calcul de toutes les images d'un film.
  python <film>_film.py tout <dossier> [part/parts]   puis   python son.py <film> <vidéo de sortie>"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from multiplan import *
import dessins as DS
K = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public'
def police(t, p='Inter-900.woff2'): return ImageFont.truetype(str(K / 'polices' / p), t)
def calque(im): a = np.asarray(im.convert('RGBA')).astype(f32) / 255; return np.concatenate([a[..., 2::-1] * a[..., 3:], a[..., 3:]], 2)
def pose2d(im, a, x, y, ech=1.0, alpha=1.0):
    """pose un calque (centre x, y) sur l'image finie"""
    if alpha <= .003 or ech <= .01: return im
    h, w = a.shape[:2]; M = np.array([[ech, 0, 0], [0, ech, 0]], f32); W, H_ = int(w * ech) + 2, int(h * ech) + 2; X, Y = x - w * ech / 2, y - h * ech / 2; x0, y0 = int(math.floor(X)), int(math.floor(Y)); M[0, 2], M[1, 2] = X - x0, Y - y0; p = cv2.warpAffine(a, M, (W, H_), flags=cv2.INTER_AREA if ech < .7 else cv2.INTER_LINEAR) * alpha
    a0, b0, a1, b1 = max(0, x0), max(0, y0), min(L, x0 + W), min(H, y0 + H_)
    if a1 <= a0 or b1 <= b0: return im
    p = p[b0 - y0:b1 - y0, a0 - x0:a1 - x0]; Z = im[b0:b1, a0:a1].astype(f32); im[b0:b1, a0:a1] = np.clip(Z * (1 - p[..., 3:]) + p[..., :3] * 255, 0, 255).astype(np.uint8); return im
class SousTitres:
    """trois ou quatre mots à la fois ; le mot dit est en jaune et grandit un peu"""
    def __init__(s, mots, y=1452, taille=82, jaune='#ffd21f', blanc='#ffffff', large=17):
        s.y = y; s.f = police(taille); s.c = {}; s.j, s.b = jaune, blanc; s.G = []; g = []
        for i, (w, a, b, ph) in enumerate(mots):
            if g and (g[-1][3] != ph or sum(len(q[0]) + 1 for q in g) + len(w) > large or g[-1][0][-1] in '!?…:' or (g[-1][0][-1] in ',.' and len(g) > 1)): s.G.append(g); g = []
            g.append((w, a, b, ph))
        s.G.append(g); s.t = taille
    def mot(s, w, c):
        if (w, c) not in s.c:
            l = int(s.f.getlength(w)) + 60; h = int(s.t * 1.7); im = Image.new('RGBA', (l, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.text((l / 2, h / 2), w, font=s.f, fill=(0, 0, 0, 150), anchor='mm', stroke_width=11, stroke_fill=(0, 0, 0, 150)); im = im.filter(ImageFilter.GaussianBlur(6)); d = ImageDraw.Draw(im); d.text((l / 2, h / 2 - 2), w, font=s.f, fill=c, anchor='mm', stroke_width=7, stroke_fill='#0b0b10'); s.c[w, c] = calque(im)
        return s.c[w, c]
    def __call__(s, im, t):
        for k, g in enumerate(s.G):
            fin = min(g[-1][2] + .35, s.G[k + 1][0][1] if k + 1 < len(s.G) else 1e9)
            if g[0][1] - .03 <= t < fin:
                actif = max([i for i, q in enumerate(g) if q[1] - .03 <= t] or [0]); l = [s.f.getlength(w) * (1.06 if i == actif else 1) for i, (w, *_) in enumerate(g)]; e = s.f.getlength(' ') * 2.35; T = sum(l) + e * (len(g) - 1); z = min(1.0, 940 / T); x = 540 - T * z / 2
                for i, (w, a, b, _) in enumerate(g):
                    u = t - a + .03; q = (1 + .07 * math.exp(-u * 11) * (u >= 0)) * (1.06 if i == actif else 1); y = s.y + 14 * math.exp(-max(0, t - g[0][1] + .03) * 22); pose2d(im, s.mot(w, s.j if i == actif else s.b), x + l[i] * z / 2, y, z * q); x += (l[i] + e) * z
                return im
        return im
class Plaque:
    """la signature : l'icône, le nom, l'adresse, et « se paie une seule fois »"""
    def __init__(s, y=430, sombre=False):
        s.y = y; k = 2; im = Image.new('RGBA', (1000 * k, 560 * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); enc = '#ffffff' if not sombre else '#14193a'; DS.icone(d, 500 * k, 96 * k, 84 * k); d.text((500 * k, 262 * k), 'Clap', font=police(150 * k), fill=enc, anchor='mm'); d.text((500 * k, 385 * k), 'clapshorts.fr', font=police(78 * k), fill='#ffd21f' if not sombre else '#14193a', anchor='mm'); d.text((500 * k, 468 * k), 'se paie une seule fois · Mac et Windows', font=police(40 * k, 'Inter-800.woff2'), fill=enc, anchor='mm')
        o = Image.new('RGBA', im.size, (0, 0, 0, 0)); o.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(22)).point(lambda v: int(min(255, v * 1.5) * .55))); o.alpha_composite(im); s.a = calque(o.resize((1000, 560), Image.LANCZOS))
    def __call__(s, im, t, d=0.0):
        k = (t - d) / .45; return im if k <= 0 else pose2d(im, s.a, 540, s.y + 26 * (1 - sortie(k)), .94 + .06 * sortie(k), sortie(k, 2))
def tout(film, dossier, part='0/1'):
    """toutes les images du film : film.T (le montage), film.image(prise, t, i) et film.dessus(im, t)"""
    k, m = (int(x) for x in part.split('/')); D = pathlib.Path(dossier); D.mkdir(parents=True, exist_ok=True); T = film.T; n = int(round(T.duree * FPS)); d = [int(round(g * FPS)) for _, g in T.C] + [n]; c = max(1, n // (m * 8)) if m > 1 else n   # par paquets, pour garder les images 3D en mémoire
    neuf = {}
    for i in range(n):
        if (i // c) % m != k: continue
        f = D / f'{i:04d}.jpg'
        j = max(q for q in range(len(T.C)) if d[q] <= i); nom = T.C[j][0]
        if nom not in neuf: neuf[nom] = max([p.stat().st_mtime for p in (pathlib.Path(os.environ['BANC']) / f'c-{nom}').glob('*.exr')] or [0])   # une prise recalculée : ses images se refont toutes
        if f.exists() and f.stat().st_size > 1000 and f.stat().st_mtime > neuf[nom]: continue
        im = film.image(T.C[j][0], (i - d[j]) / FPS, i); im = film.dessus(im, i / FPS); q = str(f) + '.part.jpg'; cv2.imwrite(q, im, [cv2.IMWRITE_JPEG_QUALITY, 97]); os.replace(q, f)
def lancer(film):
    """im <instants du film,…> <sortie> : des images à l'essai ; pl <prise> <instants,…> <sortie> ; tout <dossier> [part]"""
    m, *r = sys.argv[1:]
    if m == 'tout': return tout(film, *r)
    if m == 'im':
        d = [(n, g) for n, g in film.T.C]; V = []
        for t in map(float, r[0].split(',')): n, g = [q for q in d if q[1] <= t + 1e-6][-1]; i = int(round(t * 30)); V.append(film.dessus(film.image(n, max(0, i - int(round(g * 30))) / 30, i), t))
        return cv2.imwrite(r[1], cv2.hconcat(V), [cv2.IMWRITE_JPEG_QUALITY, 93])
    V = [film.image(r[0], float(t), int(float(t) * 30)) for t in r[1].split(',')]; cv2.imwrite(r[2], cv2.hconcat(V), [cv2.IMWRITE_JPEG_QUALITY, 93])
