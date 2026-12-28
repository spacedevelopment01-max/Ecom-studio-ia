"""Le téléphone tenu à la main : à partir d'une grande photo du décor (decor.py) et de sa profondeur, refait une vraie prise de vue (la main qui tremble,
on avance, on cadre, la mise au point qui cherche, l'exposition qui s'ajuste, le grain) et pose les vrais écrans de Clap sur l'ordinateur et le téléphone."""
import functools, json, math, pathlib
import cv2, numpy as np
cv2.setNumThreads(3); L, H, FPS = 1080, 1920, 30
def bruit(graine, freq, t):
    """un mouvement au hasard, doux : une valeur tirée à chaque pas, reliée en courbe"""
    x = t * freq + graine * 17.31; i = math.floor(x); u = x - i; v = lambda k: math.sin((k + graine * 91.7) * 127.1 + 311.7) * 43758.5453 % 1 * 2 - 1; u = u * u * u * (u * (u * 6 - 15) + 10); return v(i) * (1 - u) + v(i + 1) * u
def main(g, t, force=1.0):
    """la main : le bras qui dérive lentement, la respiration, le petit tremblement (degrés, puis dizaines de cm)"""
    a = [force * (.85 * bruit(g + k, .45, t) + .34 * bruit(g + k + 5, 1.3, t) + .045 * bruit(g + k + 9, 7.5, t)) for k in range(3)]; p = [force * (.075 * bruit(g + k + 20, .4, t) + .028 * bruit(g + k + 25, 1.5, t)) for k in range(3)]; return np.array([a[0], a[1], a[2] * .8]), np.array(p)
def tourne(yaw, pitch, roll):
    a, b, c = map(math.radians, (yaw, pitch, roll)); Y = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); X = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return Y @ X @ Z
COINS = {'tel': .135, 'ordi': .012}   # l'arrondi des coins de l'écran, en part de sa largeur
@functools.lru_cache(16)
def arrondi(w, h, r):
    m = np.zeros((h, w), np.uint8); r = max(1, int(r * w)); [cv2.circle(m, c, r, 255, -1, cv2.LINE_AA) for c in ((r, r), (w - 1 - r, r), (r, h - 1 - r), (w - 1 - r, h - 1 - r))]; m[r:h - r] = 255; m[:, r:w - r] = 255; return m.astype(np.float32) / 255
class Decor:
    def __init__(d, base):
        d.im = cv2.imread(f'{base}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); d.j = json.load(open(f'{base}.json')); d.a = d.im[..., 3] / 255 if d.j.get('fenetre') else None; d.im = d.im[..., :3] * (1 if d.a is None else d.a[..., None]); d.z = np.load(f'{base}-z.npy'); d.h, d.w = d.im.shape[:2]; d.f = d.j['f'] * d.h / d.j['taille'][1]; M = np.array(d.j['camera']); d.R, d.C = M[:3, :3] @ np.diag([1, -1, -1.]), M[:3, 3]; d.zp = cv2.resize(d.z, (d.w // 3, d.h // 3), interpolation=cv2.INTER_NEAREST); d.zp = cv2.GaussianBlur(cv2.medianBlur(d.zp, 5), (0, 0), 3.0)
        d.masque = {}
        for k, c in d.j['ecrans'].items():
            Q = (np.array(c) - d.C) @ d.R; p = Q[:, :2] / Q[:, 2:] * d.f + (d.w / 2, d.h / 2); n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n /= np.linalg.norm(n); m = np.zeros((d.h, d.w), np.float32); cv2.fillConvexPoly(m, np.round(p).astype(np.int32), 1.0)
            Y, X = np.mgrid[0:d.h, 0:d.w].astype(np.float32); zp = (n @ Q[0]) / (n[0] * (X - d.w / 2) / d.f + n[1] * (Y - d.h / 2) / d.f + n[2]); v = (np.abs(d.z - zp) < .09).astype(np.float32); v = cv2.morphologyEx(v, cv2.MORPH_CLOSE, np.ones((5, 5))); d.masque[k] = cv2.GaussianBlur(cv2.dilate(m, np.ones((9, 9))) * v, (0, 0), .8)
    def point(d, ecran, u, v):
        c = np.array(d.j['ecrans'][ecran]); return (c[0] * (1 - u) + c[1] * u) * (1 - v) + (c[3] * (1 - u) + c[2] * u) * v
    def vue(d, pos, R, f, ecrans, flou={}, reflet=.55, moire=0.0, lum=1.0, encre=(), dehors=None):
        """la photo refaite depuis une autre place (pos), tournée (R), avec une autre focale (f, en pixels de sortie). ecrans = {nom: image} ; dehors = (l'image du paysage, ses quatre coins au loin, son flou) : ce qu'on voit par la fenêtre"""
        g = 4; X, Y = np.meshgrid(np.arange(0, L + g, g, np.float32), np.arange(0, H + g, g, np.float32)); r = np.stack([(X - L / 2) / f, (Y - H / 2) / f, np.ones_like(X)], -1) @ (R.T @ d.R).astype(np.float32); o = ((pos - d.C) @ d.R).astype(np.float32); t = np.full(X.shape, float(np.median(d.z)), np.float32); s = d.zp.shape[1] / d.w
        for _ in range(9):
            q = o + r * t[..., None]; u = q[..., 0] / np.maximum(q[..., 2], .1) * d.f + d.w / 2; v = q[..., 1] / np.maximum(q[..., 2], .1) * d.f + d.h / 2; z = cv2.remap(d.zp, u * s, v * s, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); t = t * .5 + .5 * (z - o[2]) / r[..., 2]
        t = cv2.GaussianBlur(t, (0, 0), 2.0)   # un bord ne fait pas de dentelle
        q = o + r * t[..., None]; u, v = (cv2.resize(m, (X.shape[1] * g, X.shape[0] * g), interpolation=cv2.INTER_LINEAR) for m in (q[..., 0] / q[..., 2] * d.f + d.w / 2, q[..., 1] / q[..., 2] * d.f + d.h / 2)); k = (g - 1) / 2; u, v = (np.roll(np.roll(m, -int(k + .5), 0), -int(k + .5), 1)[:H, :L] for m in (u, v))
        F = cv2.remap(d.im, u, v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        if dehors is not None:
            im, c, fl = dehors; Q = (np.array(c, float) - pos) @ R; p = (Q[:, :2] / Q[:, 2:] * f + (L / 2, H / 2)).astype(np.float32); h_, w_ = im.shape[:2]; G = cv2.warpPerspective(im, cv2.getPerspectiveTransform(np.float32([[0, 0], [w_, 0], [w_, h_], [0, h_]]) - .5, p), (L, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            if fl: G = cv2.GaussianBlur(G, (0, 0), fl)
            a = np.clip(cv2.remap(d.a, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), 0, 1)[..., None]; F = F + (G * .95 + 9) * (1 - a)   # la vitre ajoute un léger voile
        for n, im in ecrans.items():
            Q = (np.array(d.j['ecrans'][n]) - pos) @ R; p = (Q[:, :2] / Q[:, 2:] * f + (L / 2, H / 2)).astype(np.float32); h_, w_ = im.shape[:2]; large = max(np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[3])); e = min(1.0, large * 1.15 / w_)
            if e < .95: im = cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_AREA)
            h_, w_ = im.shape[:2]; A = cv2.getPerspectiveTransform(np.float32([[0, 0], [w_, 0], [w_, h_], [0, h_]]) - .5, p); T = cv2.warpPerspective(im.astype(np.float32), A, (L, H), flags=cv2.INTER_CUBIC if e > .95 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            m = np.zeros((H, L), np.uint8); cv2.fillConvexPoly(m, np.round(p * 16).astype(np.int32), 255, cv2.LINE_AA, 4); m = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), .8); m = np.clip(m * 1.6 - .6, 0, 1); m *= cv2.warpPerspective(arrondi(w_, h_, COINS.get(n, .01)), A, (L, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); m *= np.clip(cv2.remap(d.masque[n], u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), 0, 1)
            if moire and n not in encre:   # les lignes de l'écran qui se mélangent à celles du capteur : de fines ondes de couleur, qui bougent avec la main
                B = np.linalg.inv(A); yy, xx = np.mgrid[0:H, 0:L].astype(np.float32); den = B[2, 0] * xx + B[2, 1] * yy + B[2, 2]; U, V = (B[0, 0] * xx + B[0, 1] * yy + B[0, 2]) / den / w_ * 2560, (B[1, 0] * xx + B[1, 1] * yy + B[1, 2]) / den / h_ * 1600
                for c in range(3): T[..., c] *= 1 + moire * (np.cos(2 * np.pi * (U + c / 3)) + .7 * np.cos(2 * np.pi * V))
            if flou.get(n): T = cv2.GaussianBlur(T, (0, 0), flou[n]); m = cv2.GaussianBlur(m, (0, 0), flou[n] * .6)
            m = m[..., None]
            if n in encre: F = F * (1 - m * (1 - np.clip(T, 0, 255) / 255)); continue   # l'encre sur le papier garde les ombres et le grain de la page
            F = F * (1 - m) + m * (255 - (255 - np.clip(T * lum, 0, 255)) * (1 - F / 255 * reflet))
        return F
yy, xx = np.mgrid[0:H, 0:L].astype(np.float32); COIN = (1 - .20 * (((xx - L / 2) / L) ** 2 + ((yy - H / 2) / H) ** 2) ** 1.0 * 2)[..., None]; rng = np.random.default_rng(3); GRAIN = [cv2.GaussianBlur(rng.normal(0, 1, (H // 2, L // 2, 3)).astype(np.float32), (0, 0), .7) for _ in range(12)]
def capteur(F, i, expo=1.0, net=0.0, grain=2.6):
    """ce que le petit capteur du téléphone fait à l'image : exposition, mise au point qui cherche, accentuation, coins un peu sombres, grain"""
    F = np.clip(F * expo, 0, 262)
    if net > .25: F = cv2.GaussianBlur(F, (0, 0), net)
    F = F + .55 * (F - cv2.GaussianBlur(F, (0, 0), 1.4)); F *= COIN; g = F.mean(2, keepdims=True); F = g + (F - g) * 1.08; F = F + cv2.resize(np.roll(GRAIN[i % 12], (i * 37) % 211, 1), (L, H), interpolation=cv2.INTER_LINEAR) * grain * (1.25 - g / 255 * .6); return np.clip(F, 0, 255).astype(np.uint8)
@functools.lru_cache(6)
def ecran(f): return cv2.imread(str(f))
