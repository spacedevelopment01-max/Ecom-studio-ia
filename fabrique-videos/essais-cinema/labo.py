"""Le labo : lit les images calculées (lumière réelle + distance de chaque point), ajoute brume, pluie, embruns, étincelles, puis développe comme un film."""
import math, pathlib, numpy as np, OpenEXR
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
