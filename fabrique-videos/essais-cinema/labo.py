"""Le labo : lit les images calculées (lumière réelle + distance de chaque point), ajoute brume, pluie, embruns, étincelles, puis développe comme un film."""
import math, pathlib, numpy as np
try: import OpenEXR
except ImportError: OpenEXR = None   # le montage n'a besoin que des caméras, pas de relire les prises
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
L, H = 1080, 1920
def lis(f):
    c = z = None
    with OpenEXR.File(str(f)) as x:
        for p in x.parts:
            for k, v in p.channels.items():
                if 'Combined' in k: c = v.pixels[..., :3]
                elif 'Depth' in k or k.endswith('.V') or k == 'V': z = v.pixels
    z = z.reshape(c.shape[0], c.shape[1], -1)[..., 0]
    return np.nan_to_num(c.astype(np.float32)), np.nan_to_num(z.astype(np.float32).reshape(c.shape[:2]), nan=1e5, posinf=1e5)
def lis4(f):
    """comme lis, avec le déplacement de chaque point vers l'image d'avant (v[...,:2]) et d'après (v[...,2:]), en points"""
    img, z = lis(f); V = {}
    with OpenEXR.File(str(f)) as x:
        for p in x.parts:
            for k, v in p.channels.items():
                if 'Vector' in k or ('Vector' in str(p.header.get('name', '')) and p.header.get('name') != 'mesures'): a = v.pixels; V[k.split('.')[-1]] = a
    if not V: return img, z, None   # calculée avec le vrai flou : il n'y a rien à refaire
    a = next(iter(V.values())) if len(V) == 1 else np.stack([V[c] for c in 'XYZW'], -1); return img, z, np.nan_to_num(a.astype(np.float32)) * SENS
def tasse(f):
    """range une image calculée en cinq fois moins de place : couleur comme au cinéma, distances et déplacements arrondis au vingtième de point"""
    img, z, v = lis4(f)
    if v is None: return
    c = dict(compression=OpenEXR.DWAA_COMPRESSION, type=OpenEXR.scanlineimage); q = dict(compression=OpenEXR.ZIP_COMPRESSION, type=OpenEXR.scanlineimage); g = str(f) + '.tmp'; zz = np.minimum(z, 6e4).astype(np.float32); k = 2. ** np.floor(np.log2(np.maximum(zz, 1e-3)) - 9); zz = (np.round(zz / k) * k).astype(np.float16)
    OpenEXR.File([OpenEXR.Part(c, {'Combined': img.astype(np.float16)}, 'couleur'), OpenEXR.Part(q, {'Depth.V': zz, **{f'Vector.{n}': (np.round(v[..., j] * SENS[j] * 20) / 20).astype(np.float16) for j, n in enumerate('XYZW')}}, 'mesures')]).write(g); pathlib.Path(g).rename(f)
SENS = np.array([1, -1, -1, 1], np.float32)   # mesuré sur de vraies images : le calcul range « d'où je viens » et « où je vais » avec des signes opposés
def prend(img, x, y, ordre=1):
    from scipy.ndimage import map_coordinates as mc
    return np.stack([mc(img[..., b], [y, x], order=ordre, mode='nearest', prefilter=ordre > 1) for b in range(img.shape[-1])], -1)
def median5(a):
    """médiane 5 x 5 : enlève les points isolés sans arrondir les bords"""
    try: import cv2; return cv2.medianBlur(np.ascontiguousarray(a, np.float32), 5)
    except ImportError: from scipy.ndimage import median_filter; return median_filter(a, 5)
def propre(z, v):
    """là où l'objectif est flou, la distance et le déplacement sautent d'un point à l'autre (devant, derrière, devant…) : on garde ceux de la majorité autour, sinon les bords s'effilochent"""
    zl = np.log(np.clip(z, 1e-3, 1e6)); z = np.exp(median5(median5(zl)))
    if v is None: return z, None
    v = np.stack([median5(median5(v[..., k])) for k in range(4)], -1)
    # au bord d'un objet, le déplacement calculé est un mélange (moitié objet, moitié fond) : ces points-là partiraient n'importe où. Chacun reprend le déplacement d'un voisin sûr, à la même distance que lui
    from scipy.ndimage import maximum_filter, minimum_filter; et = sum(maximum_filter(v[..., k], 3) - minimum_filter(v[..., k], 3) for k in range(4)); sur = et < 2.5 + .12 * np.abs(v).sum(-1).clip(0, 60) * .5; q = ~sur
    if not q.any(): return z, v
    zl = np.log(z); Y, X = np.nonzero(q); best = np.full(len(Y), 9e9, np.float32); W = v[Y, X].copy(); h, l = z.shape
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            if dy == dx == 0: continue
            y, x = np.clip(Y + dy, 0, h - 1), np.clip(X + dx, 0, l - 1); c = np.where(sur[y, x], np.abs(zl[y, x] - zl[Y, X]) * 40 + math.hypot(dx, dy) * .12, 9e9); k = c < best; best[k] = c[k]; W[k] = v[y[k], x[k]]
    v[Y, X] = W; return z, v
def pousse(z, v):
    """porte le déplacement de chaque point là où il arrive ; ce qui est devant gagne. Rend le déplacement à l'arrivée, la distance, et où l'on sait"""
    z = np.minimum(z, 1e5); h, l = z.shape; yy, xx = np.mgrid[0:h, 0:l].astype(np.float32); F, Zo = np.zeros((h * l, 2), np.float32), np.full(h * l, 1e9, np.float32); lot = []
    for ox in (-.25, .25):
        for oy in (-.25, .25): lot.append((np.rint(xx + v[..., 0] + ox).astype(int).ravel(), np.rint(yy + v[..., 1] + oy).astype(int).ravel()))
    from scipy.ndimage import minimum_filter; net = ~(z > minimum_filter(z, 5) * 1.03 + .04); zr = np.where(net, z, z + 5e7).ravel(); vr = v.reshape(-1, 2); X = np.concatenate([a for a, _ in lot]); Y = np.concatenate([b for _, b in lot]); Z = np.tile(zr, 4); W = np.tile(vr, (4, 1)); ok = (X >= 0) & (X < l) & (Y >= 0) & (Y < h); k = (Y * l + X)[ok]; Z, W = Z[ok], W[ok]; o = np.argsort(-Z, kind='stable'); F[k[o]] = W[o]; Zo[k[o]] = Z[o]; sur = (Zo < 4e7).reshape(h, l); Zo = np.where((Zo > 4e7) & (Zo < 9e8), Zo - 5e7, Zo); return F.reshape(h, l, 2), Zo.reshape(h, l), sur
def milieu(A, B, cote=None):
    """l'image exacte entre A et B (calculées à deux images d'écart) : chacune est avancée ou reculée d'une image par ses vrais déplacements"""
    (a, za, va), (b, zb, vb) = A, B; sans = va is None, vb is None; va = np.zeros((*za.shape, 4), np.float32) if va is None else va; vb = np.zeros((*zb.shape, 4), np.float32) if vb is None else vb; h, l = za.shape; yy, xx = np.mgrid[0:h, 0:l].astype(np.float32); fa, qa, ka = pousse(za, va[..., 2:]); fb, qb, kb = pousse(zb, vb[..., :2]); ca, cb = prend(a, xx - fa[..., 0], yy - fa[..., 1], 3), prend(b, xx - fb[..., 0], yy - fb[..., 1], 3)
    if cote is not None: return np.clip((ca, cb)[cote], 0, None), (za, zb)[cote], np.concatenate([-(fa, -fb)[cote], (fa, -fb)[cote]], -1)      # la lumière change d'un coup entre les deux (un éclair) : on ne prend que le bon côté
    la, lb = ca.mean(-1).clip(0) + 1e-3, cb.mean(-1).clip(0) + 1e-3
    if abs(math.log(la.mean() / lb.mean())) > .06: G = np.sqrt(gaussian_filter(la, 10) / gaussian_filter(lb, 10))[..., None].astype(np.float32); ca, cb = ca / G, cb * G      # la lumière baisse ou monte : chacune est ramenée à mi-chemin, pour qu'aucun morceau ne se voie
    ka, kb = ka & (not sans[0]), kb & (not sans[1]); wa, wb = ka * 1., kb * 1.; r = np.minimum(qa, qb) * .02 + .05; wa = np.where(ka & kb & (qa > qb + r), 0, wa); wb = np.where(ka & kb & (qb > qa + r), 0, wb); wa, wb = gaussian_filter(wa, .7) * (wa > 0), gaussian_filter(wb, .7) * (wb > 0); s = wa + wb; vide = s < .05; wa, wb = np.where(vide, .5, wa), np.where(vide, .5, wb); s = wa + wb; q = (wa / s)[..., None]; z = np.where(ka & kb, np.minimum(qa, qb), np.where(ka, qa, np.where(kb, qb, np.minimum(za, zb))))
    f = np.where((ka & (wa >= wb))[..., None], fa, np.where(kb[..., None], -fb, 0)); return np.clip(ca * q + cb * (1 - q), 0, None), z, np.concatenate([-f, f], -1)
def file(img, z, v, obtu=.5, n=15):
    """le flou de bougé d'une vraie caméra : chaque point est filé sur la moitié de son déplacement ; les bords de ce qui bouge débordent sur ce qui ne bouge pas"""
    from scipy.ndimage import maximum_filter
    h, l = z.shape; w = (v[..., 2:] - v[..., :2]) / 2 * obtu; m = np.linalg.norm(w, axis=-1)
    if m.max() < .6: return img
    t = 12; hh, ll = -(-h // t), -(-l // t); P = np.pad(m, ((0, hh * t - h), (0, ll * t - l))).reshape(hh, t, ll, t).transpose(0, 2, 1, 3).reshape(hh, ll, -1); i = P.argmax(-1); PW = np.pad(w, ((0, hh * t - h), (0, ll * t - l), (0, 0))).reshape(hh, t, ll, t, 2).transpose(0, 2, 1, 3, 4).reshape(hh, ll, -1, 2); T = np.take_along_axis(PW, i[..., None, None], 2)[:, :, 0]; M = np.linalg.norm(T, axis=-1); best = T.copy(); bm = M.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): R = np.roll(T, (dy, dx), (0, 1)); rm = np.linalg.norm(R, axis=-1); c = rm > bm; best[c] = R[c]; bm[c] = rm[c]
    g = np.stack([zoom(best[..., b], (h / hh, l / ll), order=1)[:h, :l] for b in (0, 1)], -1); yy, xx = np.mgrid[0:h, 0:l].astype(np.float32); S_ = img * .001; P_ = np.full((h, l), .001, np.float32); r = np.random.default_rng(1).random((h, l)).astype(np.float32) - .5
    from scipy.ndimage import map_coordinates as mc
    for j in range(n):
        u = (j + .5 + r * .9) / n - .5; dx, dy = g[..., 0] * u, g[..., 1] * u; X, Y = np.clip(np.rint(xx + dx), 0, l - 1).astype(int), np.clip(np.rint(yy + dy), 0, h - 1).astype(int); d = np.hypot(dx, dy); mq, zq = m[Y, X], z[Y, X]; dev = np.clip(1 + (z - zq) / (.02 * z + .02), 0, 1); der = np.clip(1 + (zq - z) / (.02 * z + .02), 0, 1); k = dev * np.clip(1.5 - d / np.maximum(mq / 2, .4), 0, 1) + der * np.clip(1.5 - d / np.maximum(m / 2, .4), 0, 1); S_ += img[Y, X] * k[..., None]; P_ += k
    R = (S_ / P_[..., None]).astype(np.float32)
    try: import cv2; q = np.clip((np.hypot(g[..., 0], g[..., 1]) - 1.5) / 1.5, 0, 1)[..., None]; R = R * (1 - q) + cv2.medianBlur(np.ascontiguousarray(R), 5) * q      # ce qui est filé n'a plus de détail fin : on enlève le moucheté du tirage
    except ImportError: pass
    return R
class Suite:
    """lit un film calculé une image sur deux et rend n'importe quelle image, floutée comme à la caméra"""
    def __init__(s, dossier, cote=None): s.d = pathlib.Path(dossier); s.m = {}; s.cote = cote or (lambda i: None)
    def brut(s, i):
        if i not in s.m:
            if len(s.m) > 4: s.m.pop(next(iter(s.m)))
            img, z, v = lis4(s.d / f'{i:04d}.exr'); s.m[i] = (img, *propre(z, v), z)
        return s.m[i]
    def la(s, i): return (s.d / f'{i:04d}.exr').exists()
    def __call__(s, i, flou=.5):
        vrai = None
        if s.la(i): img, z, v, vrai = s.brut(i)
        elif s.la(i - 1) and s.la(i + 1): img, z, v = milieu(s.brut(i - 1)[:3], s.brut(i + 1)[:3], s.cote(i)); z, v = propre(z, v)
        else: img, z, v, vrai = s.brut(i - 1)
        return (file(img, z, v, flou) if flou and v is not None else img), z
class Cam:
    """la même caméra que le calcul, pour poser dans l'image des points de l'espace"""
    def __init__(s, oeil, vers, focale, l, h, roulis=0.):
        s.o = np.array(oeil, float); f = np.array(vers, float) - s.o; f /= np.linalg.norm(f); d = np.cross(f, (0, 0, 1)); d /= np.linalg.norm(d); u = np.cross(d, f); c, q = math.cos(roulis), math.sin(roulis); s.f, s.d, s.u = f, d * c + u * q, u * c - d * q; s.k = focale / 24 * h; s.l, s.h = l, h
    def voit(s, P):
        v = P - s.o; z = v @ s.f; zz = np.where(z > .05, z, 1e9); return s.l / 2 + (v @ s.d) / zz * s.k, s.h / 2 - (v @ s.u) / zz * s.k, z
    def rayons(s):
        x, y = np.meshgrid((np.arange(s.l) + .5 - s.l / 2) / s.k, -(np.arange(s.h) + .5 - s.h / 2) / s.k); return s.f + x[..., None] * s.d + y[..., None] * s.u
def grains(img, z, cam, P, V, r, c, alpha=1., dt=1 / 48, pas=3, flou=0.):
    """des millions de gouttes, de braises ou de poussières : vraie place, vraie taille, cachées par ce qui est devant, filées par leur vitesse. c : couleur (lumière), ou une par point"""
    l, h = cam.l, cam.h; A = np.zeros(l * h, np.float32); C = np.zeros((l * h, 3), np.float32); cc = np.broadcast_to(np.asarray(c, np.float32), (len(P), 3))
    for j in range(pas):
        x, y, d = cam.voit(P + V * dt * (j / max(1, pas - 1) - .5)); ok = (d > .3) & (x >= 0) & (x < l - 1) & (y >= 0) & (y < h - 1); x, y, d, q, rr, al = x[ok], y[ok], d[ok], cc[ok], np.broadcast_to(r, (len(P),))[ok], np.broadcast_to(alpha, (len(P),))[ok]
        i0, j0 = x.astype(int), y.astype(int); dev = d < z[j0, i0]; x, y, d, q, rr, al, i0, j0 = (v[dev] for v in (x, y, d, q, rr, al, i0, j0)); cov = np.clip(math.pi * (rr * cam.k / d) ** 2, 0, 3.) * al / pas; fx, fy = x - i0, y - j0
        for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            k = (j0 + dy) * l + i0 + dx; a = (cov * w).astype(np.float32); A += np.bincount(k, a, l * h)
            for b in range(3): C[:, b] += np.bincount(k, a * q[:, b], l * h)
    A, C = A.reshape(h, l), C.reshape(h, l, 3)
    if flou: A = gaussian_filter(A, flou); C = np.stack([gaussian_filter(C[..., b], flou) for b in range(3)], -1)
    o = 1 - np.exp(-A); return img * (1 - o[..., None]) + C / np.maximum(A, 1e-6)[..., None] * o[..., None]
def brume(img, z, c, dist, h=None, cam=None, base=0., haut=30., maxi=1.):
    """l'air : plus c'est loin, plus la couleur du ciel gagne ; avec `cam`, la brume reste près du sol"""
    if cam is None: k = 1 - np.exp(-np.minimum(z, 2e4) / dist)
    else:
        r = cam.rayons(); dz = r[..., 2]; zz = np.minimum(z, 2e4); a = (cam.o[2] - base) / haut; b = dz * zz / haut; q = np.where(np.abs(b) < 1e-3, 1., (1 - np.exp(-np.clip(b, -60, 60))) / np.where(np.abs(b) < 1e-3, 1, b)); k = 1 - np.exp(-zz * np.linalg.norm(r, axis=-1) / dist * np.exp(-np.clip(a, -3, 60)) * q)
    k = np.clip(k, 0, maxi)[..., None]; return img * (1 - k) + np.asarray(c, np.float32) * k
def pluie(img, cam, t, z, n=2600, c=(.5, .55, .62), force=.35, vit=(3, 0, -11), g=0, loin=26.):
    """des filets de pluie dans l'espace, éclairés par la scène derrière eux"""
    r = np.random.default_rng(40 + g); B = np.array([loin, loin, loin]); P0 = r.random((n, 3)) * B; v = np.array(vit, float) * r.uniform(.85, 1.15, (n, 1)); P = (P0 + v * t - cam.o + B / 2) % B - B / 2 + cam.o; a = np.repeat(P[:, None], 26, 1) + v[:, None] * (np.arange(26) / 25 * .03)[None, :, None]; Q = a.reshape(-1, 3); x, y, d = cam.voit(Q); ok = (d > .6) & (x > 0) & (x < cam.l - 2) & (y > 0) & (y < cam.h - 1); x, y, d = x[ok].astype(int), y[ok].astype(int), d[ok]; dv = d < z[y, x]; x, y, d = x[dv], y[dv], d[dv]
    A = np.bincount(y * cam.l + x, np.clip(1.6 / d, .05, .9), cam.l * cam.h).reshape(cam.h, cam.l); A = np.clip(gaussian_filter(A, .55) * force, 0, .7)[..., None]; fond = np.stack([gaussian_filter(img[..., b], 18) for b in range(3)], -1); return img * (1 - A) + (np.asarray(c, np.float32) * .25 + fond * 1.9) * A
def deborde(img, seuil=1., force=.12, tailles=(3, 9, 28, 70)):
    """la lumière forte déborde un peu dans l'objectif (seulement ce qui brûle, pas un halo partout)"""
    v = np.maximum(img - seuil, 0); v = np.minimum(v, 12); s = 0
    for k, t in enumerate(tailles):
        q = max(1, int(t / 4)); p = v[::q, ::q]; b = np.stack([gaussian_filter(p[..., i], t / q) for i in range(3)], -1)
        if q > 1: b = np.stack([zoom(b[..., i], (img.shape[0] / b.shape[0], img.shape[1] / b.shape[1]), order=1) for i in range(3)], -1)
        s = s + b / len(tailles)
    return img + s * force
AG = np.array([[.842479062253094, .0423282422610123, .0423756549057051], [.0784335999999992, .878468636469772, .0784336], [.0792237451477643, .0791661274605434, .879142973793104]], np.float32)
AI = np.array([[1.19687900512017, -.0528968517574562, -.0529716355144438], [-.0980208811401368, 1.15190312990417, -.0980434501171241], [-.0990297440797205, -.0989611768448433, 1.15107367264116]], np.float32)
def film(img, expo=0., contraste=1.12, sat=1.1, ombres=(1, 1, 1), hautes=(1, 1, 1), gamma=1.):
    """du linéaire à l'écran : la courbe de film AgX, puis l'étalonnage"""
    x = np.maximum(img * 2. ** expo, 0) @ AG; x = np.clip((np.log2(np.maximum(x, 1e-10)) + 12.47393) / 16.5, 0, 1); x2 = x * x; x4 = x2 * x2; x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232
    lu = (x @ np.array([.2126, .7152, .0722], np.float32))[..., None]; x = np.clip(x, 0, 1); w = np.clip(lu, 0, 1); x = x * (np.asarray(ombres, np.float32) * (1 - w) + np.asarray(hautes, np.float32) * w); x = (x - .42) * contraste + .42 if contraste != 1 else x; lu = (x @ np.array([.2126, .7152, .0722], np.float32))[..., None]; x = lu + (x - lu) * sat; x = x @ AI; return np.clip(x, 0, 1) ** gamma
def tirage(x, i=0, grain=.022, vignette=.25, net=.35):
    """agrandit en 1080 x 1920, rend du mordant, assombrit un peu les coins, pose le grain"""
    im = Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).resize((L, H), Image.LANCZOS); a = np.asarray(im, np.float32) / 255; a = a + (a - np.stack([gaussian_filter(a[..., b], 1.3) for b in range(3)], -1)) * net
    y, q = np.mgrid[0:H, 0:L].astype(np.float32); d = ((q / L - .5) ** 2 * 1.1 + (y / H - .5) ** 2 * 1.5); a *= (1 - vignette * np.clip(d * 1.9 - .18, 0, 1) ** 1.2)[..., None]; r = np.random.default_rng(900 + i); g = gaussian_filter(r.standard_normal((H, L)).astype(np.float32), .7) * 1.9; lu = a.mean(-1); a += (g * grain * (1 - np.abs(lu * 2 - .8).clip(0, 1) * .7))[..., None]; return np.clip(a, 0, 1)
def ecris(x, f): Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=94)
