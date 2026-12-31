"""« Je filme mon ordi avec mon téléphone » : une seule prise, tenue à la main, où la pub tourne sur l'écran de l'ordinateur.
Chaque image part des vues du bureau (bureau.py) ; on les redresse vers la place exacte du téléphone, on recolore les lumières de l'écran avec les vraies couleurs de la pub, puis on passe l'image dans l'appareil photo d'un téléphone.
  python filmer.py images <pub.mp4> <sortie.jpg> <t,t,…> [colonnes] [largeur]      python filmer.py film <pub.mp4> <i0> <i1> <sortie.mp4>"""
import ctypes, json, math, os, pathlib, subprocess, sys, time, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
cv2.setNumThreads(1); f32 = np.float32; B = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad/bureau'); L, H, FPS = 1080, 1920, 30; G_ = json.loads(pathlib.Path(os.environ['TOURNAGE']).read_text()) if os.environ.get('TOURNAGE') else {}; T0, DUREE_PUB = 0.0, G_.get('duree', 61.5); FIN = T0 + DUREE_PUB + 1.0; FOC = 43.45
x_ = np.arange(256) / 255; LIN = np.where(x_ <= .04045, x_ / 12.92, ((x_ + .055) / 1.055) ** 2.4).astype(f32); lisse = lambda a, b, t: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (t - a) / (b - a))))
# ---------------------------------------------------------------- le chemin de la main
# (instant, place du téléphone x y z, point visé x y z, zoom des doigts) : la main bouge avec la musique, elle ne reste jamais posée
PTS = [(-1, .62, -5.4, 3.42, .06, .25, 1.50, 1.0), (0, .50, -5.05, 3.18, .05, .27, 1.45, 1.02), (.9, .20, -4.2, 2.64, .02, .3, 1.36, 1.08), (2.3, -.10, -3.95, 2.45, 0, .3, 1.33, 1.13), (4.0, -.42, -3.86, 2.44, 0, .3, 1.33, 1.15), (5.7, -.12, -4.10, 2.60, 0, .3, 1.34, 1.10), (6.35, .02, -3.70, 2.56, 0, .3, 1.31, 1.19), (9, .55, -3.72, 2.44, 0, .3, 1.31, 1.17), (12, .82, -3.76, 2.42, .01, .3, 1.31, 1.16), (15, .30, -3.66, 2.55, 0, .3, 1.30, 1.18), (18.5, -.45, -3.68, 2.56, 0, .3, 1.31, 1.17), (22.5, -.98, -3.76, 2.47, 0, .3, 1.32, 1.18), (26, -.40, -3.66, 2.58, 0, .3, 1.31, 1.17), (28, .06, -3.95, 2.72, 0, .3, 1.34, 1.13), (31, .50, -3.72, 2.50, 0, .3, 1.31, 1.18), (34, .84, -3.78, 2.42, .01, .3, 1.32, 1.17), (36.2, .22, -3.72, 2.56, 0, .3, 1.31, 1.18), (37.45, .02, -3.58, 2.60, 0, .3, 1.30, 1.22), (38.1, -.08, -4.10, 2.76, 0, .3, 1.35, 1.10), (40.6, -.55, -3.74, 2.54, 0, .3, 1.31, 1.17), (44, -.96, -3.77, 2.47, 0, .3, 1.32, 1.17), (47.4, -.20, -3.62, 2.60, 0, .3, 1.30, 1.20), (50, .46, -3.72, 2.50, 0, .3, 1.31, 1.17), (53, .10, -3.86, 2.62, 0, .3, 1.33, 1.14), (54.4, .0, -3.64, 2.60, 0, .3, 1.30, 1.19), (57.5, .30, -3.80, 2.52, 0, .3, 1.32, 1.16), (60.2, .02, -3.95, 2.62, 0, .3, 1.34, 1.13), (61.5, -.2, -4.5, 2.95, 0, .28, 1.45, 1.05), (62.4, -.42, -5.2, 3.44, 0, .25, 1.58, 1.0), (64, -.5, -5.5, 3.6, 0, .25, 1.6, 1.0)]
P_ = np.array(G_.get('chemin', PTS))   # TOURNAGE = une autre pub, filmée avec la même main (tournage-court.json)
def spline(t):
    i = int(np.clip(np.searchsorted(P_[:, 0], t) - 1, 0, len(P_) - 2)); t0, t1 = P_[i, 0], P_[i + 1, 0]; k = np.clip((t - t0) / (t1 - t0), 0, 1); d = lambda j: (P_[min(j + 1, len(P_) - 1), 1:] - P_[max(j - 1, 0), 1:]) / (P_[min(j + 1, len(P_) - 1), 0] - P_[max(j - 1, 0), 0])
    a, b, m0, m1 = P_[i, 1:], P_[i + 1, 1:], d(i) * (t1 - t0), d(i + 1) * (t1 - t0); return (2 * k ** 3 - 3 * k ** 2 + 1) * a + (k ** 3 - 2 * k ** 2 + k) * m0 + (-2 * k ** 3 + 3 * k ** 2) * b + (k ** 3 - k ** 2) * m1
_r = np.random.default_rng(7); _PH = _r.uniform(0, 6.283, (6, 12)); _FL = np.stack([np.concatenate([_r.uniform(.12, .32, 3), _r.uniform(.45, 1.1, 4), _r.uniform(2.2, 4.2, 2), _r.uniform(6, 9.5, 3)]) for _ in range(6)]); _AM = np.array([1, .8, .7, .42, .36, .3, .26, .05, .04, .020, .016, .014])
def tremble(t): return (np.sin(6.283 * _FL * t + _PH) * _AM).sum(1) / 1.55   # six mouvements lents (la respiration, le poignet) et un tout petit tremblement
COUPS = ((6.0, 1.0), (15.0, .45), (27.72, .55), (37.5, 1.35), (47.55, .5), (54.0, .9), (60.0, .5)) if not G_ else G_['coups']   # la personne sursaute un peu quand ça explose à l'écran
def pose(t):
    q = spline(t); n = tremble(t * 1.25); m = 1.15 + .7 * math.exp(-((t - .5) / .9) ** 2) + .6 * math.exp(-((t - DUREE_PUB - .1) / 1.2) ** 2); bat = .5 - .5 * math.cos(6.283 * t / .75) if any(a < t < z for a, z in G_.get('bat', ((.5, 36), (37.6, 60)))) else 0; sx = sy = sz = 0.0   # bat : la main suit un peu la musique
    for i, (c, f) in enumerate(COUPS):
        if t > c: e = f * math.exp(-(t - c) * 6.5); sx += e * math.sin((t - c) * 41 + i); sy += e * math.cos((t - c) * 35 + 2 * i); sz += e * math.exp(-(t - c) * 3)
    p = q[:3] + n[:3] * np.array([.060, .050, .052]) * m + np.array([sx * .030, -.10 * sz, sy * .026 + .012 * bat]); v = q[3:6] + np.array([n[3] + .9 * sx, 0, n[4] + .9 * sy + .22 * bat]) * .032 * m * (np.linalg.norm(q[:3]) / 4.4)
    a = p - v; a /= np.linalg.norm(a); d = np.cross([0, 0, 1], a); d /= np.linalg.norm(d); h = np.cross(a, d); r = math.radians(n[5] * 1.15 * m - .4 + 1.3 * sx); d, h = d * math.cos(r) + h * math.sin(r), h * math.cos(r) - d * math.sin(r)
    mise = .8 * math.exp(-((t - .85) / .16) ** 2) + .4 * math.exp(-((t - G_.get('flou', 38.05)) / .14) ** 2) + .5 * math.exp(-((t - DUREE_PUB - .2) / .2) ** 2); return p, np.stack([d, h, a], 1), FOC * .955 * q[6] * (1 + .012 * mise + .010 * bat), mise   # place, sens (colonnes : droite, haut, arrière), focale, flou de mise au point
# ---------------------------------------------------------------- les vues du bureau, ou d'un autre lieu (lieux.py)
PL = pathlib.Path(G_['vues']) if 'vues' in G_ else B / 'pl'
CLES = [json.loads(f.read_text()) | dict(k=int(f.stem)) for f in sorted(PL.glob('??.json')) if (PL / f'{f.stem}-z.npy').exists()]
for c in CLES: M = np.array(c['M']); c['p'], c['R'], c['F'] = M[:3, 3], M[:3, :3], c['f'] / 36 * c['l']
ECRAN = np.array(CLES[0]['ecran']) if CLES else None; EXPO, ECLAT = (np.array(G_['expo'], f32) if 'expo' in G_ else np.array([17.5, 11.4, 8.3], f32) * f32(.17)), G_.get('eclat', 14.0); REBOND = G_.get('rebond', 7.5); TEINTE = np.array([1.05, 1.0, 1.0], f32); _cache = {}   # la lampe est baissée : c'est la pub qui éclaire la pièce, et son rebond colore les murs ;   # le téléphone éclaircit la pièce et corrige le jaune de la lampe
def projette(X, p, R, F, l, h): q = (X - p) @ R; z = -q[..., 2]; return l / 2 + F * q[..., 0] / z, h / 2 - F * q[..., 1] / z, z
def vue(k):
    if k not in _cache:
        while len(_cache) > 4 + 2 * any('couche' in c for c in CLES): _cache.pop(next(iter(_cache)))
        c = CLES[k]; A = np.load(PL / f"{c['k']:02d}.npy").astype(f32); u, v, _ = projette(ECRAN, c['p'], c['R'], c['F'], c['l'], c['h']); m = np.zeros((c['h'], c['l']), np.uint8); cv2.fillPoly(m, [np.round(np.stack([u, v], 1) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); A[1:] *= 1 - (cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(f32) / 255)[None, ..., None]; A[0] *= EXPO; A[1:] *= ECLAT; Z = np.load(PL / f"{c['k']:02d}-z.npy").astype(f32); Z = np.where(Z > cv2.erode(Z, np.ones((7, 7), np.uint8)) * 1.045 + .03, f32(-1), np.where(Z > 199, f32(2e4), Z) if 'vues' in G_ else Z); _cache[k] = (A, Z)   # au ras d'un objet, le mur porte un peu de sa couleur : on ne garde pas ces points
    else: _cache[k] = _cache.pop(k)
    return _cache[k]
_lib = ctypes.CDLL(str(B / 'redresse.so')); _pf = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def redresse(c, Z, p, R, F):
    """où lire chaque point de l'image finale dans cette vue, et à quelle distance"""
    K = np.concatenate([(R.T @ c['R']).ravel(), R.T @ (c['p'] - p), [c['F'], F]]).astype(f32); u, v, z = (np.empty((H, L), f32) for _ in range(3)); Z = np.ascontiguousarray(Z, f32); _lib.redresse(_pf(Z), c['l'], c['h'], _pf(K), L, H, _pf(u), _pf(v), _pf(z)); return u, v, z
def fond(p, R, foc, C):
    """la pièce vue de la place exacte du téléphone : les vues voisines, redressées grâce à leur profondeur, puis mélangées ; C = couleur des six carreaux de l'écran"""
    d = np.array([np.linalg.norm(c['p'] - p) + 1e3 * ('couche' in c) for c in CLES]); o = np.argsort(d); derriere = [k for k in range(len(CLES)) if 'couche' in CLES[k]]; lim = d[o[2]] if len(o) > 2 else d[o[-1]] + 1; F = foc / 36 * L; V = []
    for n_, k in enumerate([*o[:3], *derriere]):   # la troisième vue ne sert qu'à montrer ce que les deux premières ne voient pas : le mur caché derrière l'écran
        w = (max(0, lim - d[k]) / (d[k] + .02)) ** 1.5 if n_ < 2 else 0
        c = CLES[k]; A, Z = vue(k); im = A[0] * (1 + REBOND * C.mean(0) * TEINTE).astype(f32)
        for j in range(len(A) - 1): im += A[1 + j] * C[j].astype(f32)
        u, v, z = redresse(c, Z, p, R, F); b = np.minimum(np.minimum(u, c['l'] - 1 - u), np.minimum(v, c['h'] - 1 - v)) if 'vues' in G_ else np.full((H, L), 999, f32); z = np.where(b > 3, z, f32(1e9)); V.append((cv2.remap(im, u, v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), z, (max(w, 1e-3) if n_ < 2 else 1e-7 if n_ == 2 else 1e-11) * np.clip((b - 3) / 70, 1e-4, 1).astype(f32)))
    zm = np.minimum.reduce([z for _, z, _ in V]); som = np.zeros((H, L, 3), f32); poids = np.zeros((H, L), f32)
    for im, z, w in V: q = (z < 1e8) & (z < zm * 1.03 + .03); q = cv2.blur(cv2.erode(q.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(f32), (5, 5)) * q * f32(1) * w + q * f32(1e-4); som += im * q[..., None]; poids += q
    vide = poids <= 0
    if vide.any():   # ce qu'aucune vue n'a vu (un liseré de quelques points au bord d'un objet) : la couleur d'à côté
        zs = np.where(zm < 1e8, zm, 0).astype(f32); zs[vide] = 0; col = np.where(vide[..., None], f32(0), som / np.maximum(poids, 1e-25)[..., None]).astype(f32); loin = np.clip(zs / 6, 0, 2) ** 16   # c'est toujours le fond qui se découvre : le plus loin l'emporte
        for r in (61, 201, 601):
            n = m = zz = 0
            for q in ((r, 3), (3, r)): n = n + cv2.blur(loin, q); m = m + cv2.blur(col * loin[..., None], q); zz = zz + cv2.blur(loin * zs, q)
            q = vide & (n > 1e-9) & (zz > .8 * n * cv2.dilate(zs, np.ones((61, 61), np.uint8))); som[q] = m[q] / n[q][:, None]; poids[q] = 1; vide = vide & ~q
            if not vide.any(): break
        if vide.any(): som[vide] = cv2.inpaint(np.clip(col * 40, 0, 255).astype(np.uint8), vide.astype(np.uint8), 5, cv2.INPAINT_TELEA)[vide] / 40; poids[vide] = 1
    im = np.maximum(som / np.maximum(poids, 1e-25)[..., None], 0); zz = np.minimum(zm, 50).astype(f32); k3 = np.ones((3, 3), np.uint8); bord = (cv2.dilate(zz, k3) > cv2.erode(zz, k3) * 1.03 + .02).astype(f32)   # les contours : adoucis d'un point, comme à travers une vraie optique
    bord = np.clip(cv2.GaussianBlur(cv2.dilate(bord, k3), (0, 0), 1.0), 0, 1)[..., None]; return im * (1 - bord) + cv2.GaussianBlur(im, (0, 0), 1.15) * bord
# ---------------------------------------------------------------- ce qu'affiche l'ordinateur : la pub en plein écran, avec le lecteur au début et à la fin
PO = lambda t, g=None: ImageFont.truetype('/tmp/claude-0/s/262362439077/scratchpad/bureau/Inter.ttf', t)
class Pub:
    def __init__(s, f): s.c = cv2.VideoCapture(str(f)); s.n = int(s.c.get(7)); s.fps = s.c.get(5) or 30; s.i = -1; s.im = None; s.c.set(1, s.n - 12); s.der = s.c.read()[1]; s.c.set(1, 0)
    def lire(s, i):
        i = max(0, min(s.n - 1, i))
        if i == s.i: return s.im
        if not 0 < i - s.i < 40: s.c.set(1, i); s.i = i - 1
        while s.i < i: ok, a = s.c.read(); s.i += 1; s.im = a if ok else s.im
        return s.im
def ecran(pub, t):
    a = np.zeros((1200, 1920, 3), np.uint8); ta = t - T0; a[60:1140] = pub.der if ta < 0 or ta > DUREE_PUB - .4 else pub.lire(int(round(ta * pub.fps))); barre = 0 if ta < 5 else lisse(DUREE_PUB + .15, DUREE_PUB + .4, ta); voile = .38 if ta < 0 else 0
    if ta > DUREE_PUB: voile = .30 * barre
    if barre <= 0 and voile <= 0: return a
    im = Image.fromarray(a[..., ::-1]).convert('RGB'); c = Image.new('RGBA', im.size, (0, 0, 0, int(255 * voile))); d = ImageDraw.Draw(c); o = int(255 * barre)
    for y in range(260): d.line((0, 1200 - y, 1920, 1200 - y), fill=(0, 0, 0, int(max(voile * 255, o * .72 * (1 - y / 260) ** 1.4))))
    k = max(0, min(1, ta / DUREE_PUB)); d.rounded_rectangle((60, 1086, 1860, 1094), 4, fill=(255, 255, 255, o // 3)); d.rounded_rectangle((60, 1086, 60 + max(8, 1800 * k), 1094), 4, fill=(255, 90, 70, o)); d.ellipse((50 + 1800 * k, 1079, 72 + 1800 * k, 1101), fill=(255, 90, 70, o)); s = int(max(0, min(DUREE_PUB, ta))); d.text((150, 1144), f'{s // 60}:{s % 60:02d}  /  {int(DUREE_PUB) // 60}:{int(DUREE_PUB) % 60:02d}', font=PO(34), fill=(255, 255, 255, o), anchor='lm')
    if 0 <= ta <= DUREE_PUB: d.rounded_rectangle((70, 1122, 82, 1166), 3, fill=(255, 255, 255, o)); d.rounded_rectangle((94, 1122, 106, 1166), 3, fill=(255, 255, 255, o))
    else: d.polygon(((70, 1120), (70, 1168), (108, 1144)), fill=(255, 255, 255, o))
    for i, (x0, y0) in enumerate(((1816, 1124), (1848, 1124), (1816, 1160), (1848, 1160))): sx, sy = (1 if i % 2 else -1), (1 if i > 1 else -1); d.line((x0, y0, x0 + sx * 12 - sx * 12, y0), fill=(255, 255, 255, o)); d.line((x0 - sx * 14, y0, x0, y0), fill=(255, 255, 255, o), width=5); d.line((x0, y0, x0, y0 - sy * 14), fill=(255, 255, 255, o), width=5)
    d.polygon(((1720, 1134), (1732, 1134), (1750, 1118), (1750, 1168), (1732, 1152), (1720, 1152)), fill=(255, 255, 255, o)); d.arc((1744, 1126, 1772, 1160), -55, 55, fill=(255, 255, 255, o), width=5)
    b = 1 if ta < 0 else 1 - lisse(0, .22, ta)
    if T0 > 0 and ta < .25 and b > 0: r = 92 * (1 - .10 * lisse(-.09, 0, ta) + .5 * lisse(0, .22, ta)); d.ellipse((960 - r, 600 - r, 960 + r, 600 + r), fill=(255, 255, 255, int(238 * b))); q = r / 92; d.polygon(((960 - 26 * q, 600 - 42 * q), (960 - 26 * q, 600 + 42 * q), (960 + 46 * q, 600)), fill=(20, 26, 63, int(255 * b)))
    if T0 > 0 and ta < 1.4:
        k = lisse(-1.35, -.42, ta); cx, cy = 1370 - 390 * k + 26 * math.sin(k * 3.1), 985 - 372 * k; m = 2.3 * (1 - .10 * (1 if -.08 < ta < .06 else 0)); Q = [(0, 0), (0, 17), (4, 13.2), (6.8, 19.6), (9.6, 18.4), (6.9, 12.2), (12.2, 12.2)]; al = int(255 * (1 - lisse(1.15, 1.4, ta)))
        d.polygon([(cx + a_ * m, cy + b_ * m) for a_, b_ in Q], fill=(0, 0, 0, al)); d.line([(cx + a_ * m, cy + b_ * m) for a_, b_ in Q + Q[:1]], fill=(255, 255, 255, al), width=3)
    return np.asarray(Image.alpha_composite(im.convert('RGBA'), c).convert('RGB'))[..., ::-1]
# ---------------------------------------------------------------- l'appareil photo du téléphone
_g = np.random.default_rng(3); GRAIN = [(lambda n, c: (cv2.GaussianBlur(n, (0, 0), .75) * 1.7 + cv2.GaussianBlur(c, (0, 0), 2.2) * 2.6).astype(f32))(np.repeat(_g.standard_normal((H + 256, L + 256, 1)).astype(f32), 3, 2) * .8, _g.standard_normal((H + 256, L + 256, 3)).astype(f32)) for _ in range(3)]
yy, xx = np.mgrid[0:H, 0:L].astype(f32); VIGN = (1 - .20 * (((xx - L / 2) / (L * .9)) ** 2 + ((yy - H / 2) / (H * .72)) ** 2)).astype(f32)[..., None]
def scene(t, pub, expo=1.0):
    p, R, foc, mise = pose(t); e = ecran(pub, t); el = LIN[e]; C = cv2.resize(el, (3, 2), interpolation=cv2.INTER_AREA).reshape(6, 3); im = fond(p, R, foc, C); F = foc / 36 * L; u, v, _ = projette(ECRAN, p, R, F, L, H); q = np.stack([u, v], 1).astype(f32)
    x0, y0 = np.floor(q.min(0)).astype(int) - 2; x1, y1 = np.ceil(q.max(0)).astype(int) + 3; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(L, x1), min(H, y1); s = 2; M = cv2.getPerspectiveTransform(np.array([(0, 0), (1920, 0), (1920, 1200), (0, 1200)], f32), (q - [x0, y0]).astype(f32) * s); w, h = (x1 - x0) * s, (y1 - y0) * s
    a = cv2.resize(cv2.warpPerspective(el, M, (w, h), flags=cv2.INTER_AREA if False else cv2.INTER_LINEAR), (w // s, h // s), interpolation=cv2.INTER_AREA); m = cv2.resize(cv2.warpPerspective(np.ones((1200, 1920), f32), M, (w, h)), (w // s, h // s), interpolation=cv2.INTER_AREA)[..., None]; im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - m * (1 - G_.get('reflet', 1.0))) + a * G_.get('ecran', 1.02) * m + .004 * m; return im, mise, float(C.mean())
def appareil(im, i, mise, ae, vit):
    if mise > .05: im = cv2.GaussianBlur(im, (0, 0), 3.4 * mise)
    n = math.hypot(*vit) * .42
    if n > 1.6: k = int(n) | 1; k = max(3, min(41, k)); N = np.zeros((k, k), f32); a = math.atan2(vit[1], vit[0]); c = k // 2; cv2.line(N, (round(c - c * math.cos(a)), round(c - c * math.sin(a))), (round(c + c * math.cos(a)), round(c + c * math.sin(a))), 1, 1, cv2.LINE_AA); im = cv2.filter2D(im, -1, N / N.sum())
    p = cv2.resize(np.minimum(im, 3), (L // 8, H // 8), interpolation=cv2.INTER_AREA); im = im * .955 + cv2.resize(cv2.GaussianBlur(p, (0, 0), 3) * .022 + cv2.GaussianBlur(p, (0, 0), 14) * .030, (L, H), interpolation=cv2.INTER_LINEAR); im = im * VIGN * ae   # le voile de l'objectif, les bords plus sombres, l'exposition automatique
    im = im * np.array([.985, 1, 1.02], f32); im = np.where(im < .62, im, .62 + .38 * (1 - np.exp(-(im - .62) / .40))); d = np.where(im <= .0031308, im * 12.92, 1.055 * np.maximum(im, 1e-6) ** (1 / 2.4) - .055).astype(f32); y = d.mean(2, keepdims=True); d = y + (d - y) * 1.06
    d = d + (d - cv2.GaussianBlur(d, (0, 0), 1.3)) * .42; r = np.random.default_rng(i); g = GRAIN[i % 3]; a, b = r.integers(0, 256, 2); d = d + g[a:a + H, b:b + L] * (.0065 + .010 * np.exp(-y * 4.2)); return np.clip(d * 255 + .5, 0, 255).astype(np.uint8)
def vitesse(t):
    a, b = (projette(ECRAN.mean(0), *(lambda q: (q[0], q[1], q[2] / 36 * L))(pose(t + s)), L, H)[:2] for s in (-.5 / FPS, .5 / FPS)); return b[0] - a[0], b[1] - a[1]
def expo_auto(pub):
    """l'exposition suit la lumière de l'écran avec un peu de retard, comme un vrai téléphone"""
    f = B / f"expo-{G_.get('nom', '')}{int(DUREE_PUB * 10)}.npy"
    if f.exists(): return np.load(f)
    n = int(FIN * FPS) + 2; y = []
    for i in range(n): t = i / FPS; p = pose(t)[0]; part = .28 * (4.0 / np.linalg.norm(p - [0, .3, 1.2])) ** 2; y.append(float(LIN[cv2.resize(ecran(pub, t), (48, 30), interpolation=cv2.INTER_AREA)].mean()) * part)
    c = np.clip((.105 / (np.array(y) + G_.get('jour', .045))) ** .30, .80, 1.16) if 'jour' not in G_ else np.clip((G_['jour'] + .10) / (np.array(y) + G_['jour']), .85, 1.12) ** .5; s = c[:30].mean(); o = []
    for q in c: s += (q - s) * .075; o.append(s)
    np.save(f, np.array(o)); return np.array(o)
def textes():
    f = B / G_.get('textes', 'textes'); return [(json.loads((f / 'textes.json').read_text()), {p.stem: cv2.imread(str(p), -1) for p in f.glob('*.png')})] if (f / 'textes.json').exists() else []
def poser(d, T, t):
    for J, I in T:
        for n, a, b in J:
            k = min(lisse(a, a + .16, t), 1 - lisse(b - .14, b, t))
            if k <= 0: continue
            im = I[n].astype(f32) / 255; e = .86 + .14 * k; M = np.array([[e, 0, L / 2 * (1 - e)], [0, e, H * .17 * (1 - e)]], f32); im = cv2.warpAffine(im, M, (L, H), flags=cv2.INTER_AREA) if e < .999 else im; al = im[..., 3:] * k; d = (d * (1 - al) + im[..., :3] * 255 * al + .5).astype(np.uint8)
    return d
def image(i, pub, ae, T): t = i / FPS; im, mise, _ = scene(t, pub); return poser(appareil(im, i, mise, float(ae[min(i, len(ae) - 1)]), vitesse(t)), T, t)
if __name__ == '__main__':
    pub = Pub(sys.argv[2]); ae = expo_auto(pub); T = textes()
    if sys.argv[1] == 'images':
        c = int(sys.argv[5]) if len(sys.argv) > 5 else 4; l = int(sys.argv[6]) if len(sys.argv) > 6 else 540; I = []; t = time.time()
        for x in sys.argv[4].split(','): I.append(cv2.resize(image(int(round(float(x) * FPS)), pub, ae, T), (l, l * 16 // 9), interpolation=cv2.INTER_AREA))
        print(round((time.time() - t) / len(I), 2), 's par image')
        while len(I) % c: I.append(np.zeros_like(I[0]))
        cv2.imwrite(sys.argv[3], np.vstack([np.hstack(I[k:k + c]) for k in range(0, len(I), c)]), [1, 93])
    else:
        i0, i1 = int(sys.argv[3]), int(sys.argv[4]); e = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-g', '30', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360', sys.argv[5]], stdin=subprocess.PIPE); t = time.time()
        for i in range(i0, i1):
            e.stdin.write(image(i, pub, ae, T).tobytes())
            if (i - i0) % 100 == 99: print(i + 1 - i0, 'sur', i1 - i0, round(time.time() - t), 's', flush=True)
        e.stdin.close(); e.wait(); print('fini', sys.argv[5], round(time.time() - t), 's')
