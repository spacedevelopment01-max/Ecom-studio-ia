"""La caméra à couches : des images détourées, peintes une seule fois en 3D, placées dans la profondeur, avec une vraie mise au point, du vent et de la brume.
Tout se calcule en lumière linéaire (float32), puis passe par une courbe de pellicule. Aucun service payant."""
import math, os, pathlib, subprocess, sys
os.environ.setdefault('OPENCV_IO_ENABLE_OPENEXR', '1')
import cv2, numpy as np
cv2.setNumThreads(1); L, H, FPS = 1080, 1920, 30; f32 = np.float32
from multiplan_c import *
def lin(c): c = np.array([int(c[i:i + 2], 16) / 255 for i in (5, 3, 1)], f32); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(f32)   # en bleu, vert, rouge
def vers_lin(a): a = a.astype(f32) / 255; return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)
def lire(f):
    """une image ; les fichiers à lumière étendue (exr) sont rendus en bleu, vert, rouge, contour"""
    if str(f).endswith('.exr'):
        import OpenEXR
        with OpenEXR.File(str(f)) as e: c = e.channels()['RGBA' if 'RGBA' in e.channels() else 'RGB'].pixels
        return c[..., [2, 1, 0] + ([3] if c.shape[2] == 4 else [])].astype(f32)
    a = cv2.imread(str(f), cv2.IMREAD_UNCHANGED); assert a is not None, f; return a
class Plan:
    """une image détourée : bleu, vert, rouge déjà multipliés par le contour, puis le contour ; haut = sa hauteur dans le décor ; pied = où est son point d'appui (0 en haut, 1 en bas)"""
    def __init__(s, src, haut, pied=1.0, centre=.5, gain=1.0):
        a = src if isinstance(src, np.ndarray) else lire(src)
        assert a is not None, src
        if a.dtype == np.uint8: c = vers_lin(a[..., :3]); al = (a[..., 3:].astype(f32) / 255 if a.shape[2] == 4 else np.ones(a.shape[:2] + (1,), f32)); a = np.concatenate([c * al, al], 2)
        elif a.shape[2] == 3: a = np.concatenate([a.astype(f32), np.ones(a.shape[:2] + (1,), f32)], 2)
        a = a.astype(f32); a[..., :3] *= gain; h, w = a.shape[:2]; Y, X = np.nonzero(a[..., 3] > .004); y0, y1, x0, x1 = max(0, Y.min() - 2), min(h, Y.max() + 3), max(0, X.min() - 2), min(w, X.max() + 3)   # on ne garde que la partie utile
        s.M = [a[y0:y1, x0:x1].copy()]; s.haut, s.pied, s.centre = haut * (y1 - y0) / h, (pied * h - y0) / (y1 - y0), (centre * w - x0) / (x1 - x0)
        while min(s.M[-1].shape[:2]) > 8: s.M.append(cv2.resize(s.M[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
_disques = {}
def disque(r):
    k = round(r * 4)
    if k not in _disques: n = int(math.ceil(r)) + 1; y, x = np.mgrid[-n:n + 1, -n:n + 1]; d = np.clip(r + .5 - np.hypot(x, y), 0, 1).astype(f32); _disques[k] = d / d.sum()
    return _disques[k]
def flouter(a, r):
    """le flou d'un vrai objectif : un disque, pas une brume"""
    if r < .6: return a
    j = max(0, int(math.log2(max(1, r / 4)))); h, w = a.shape[:2]; b = cv2.resize(a, (max(2, w >> j), max(2, h >> j)), interpolation=cv2.INTER_AREA) if j else a; b = cv2.filter2D(b, -1, disque(r / 2 ** j), borderType=cv2.BORDER_REPLICATE); return cv2.resize(b, (w, h), interpolation=cv2.INTER_CUBIC if j < 2 else cv2.INTER_LINEAR) if j else b
class Camera:
    def __init__(s, pos, vers, focale=50, net=None, ouverture=2.0, roulis=0.0, secousse=(0, 0)):
        s.p = np.array(pos, float); f = np.array(vers, float) - s.p; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); c, z = math.cos(math.radians(roulis)), math.sin(math.radians(roulis)); s.f, s.r, s.u = f, r * c + u * z, u * c - r * z
        s.F = focale / 36 * L; s.net = net or np.linalg.norm(np.array(vers, float) - s.p); s.A = (focale / 100) / ouverture * 10 / 10; s.s = secousse   # 1 unité = 10 cm
    def voir(s, q): d = np.array(q, float) - s.p; z = float(d @ s.f); return (L / 2 + s.s[0] + s.F * float(d @ s.r) / max(z, 1e-3), H / 2 + s.s[1] - s.F * float(d @ s.u) / max(z, 1e-3), z)
    def flou(s, z): return min(90, .5 * s.A * abs(z - s.net) / max(z, .05) / s.net * s.F * 1.0)
def poser(C, cam, plan, q, vent=0.0, ech=1.0, gain=1.0, miroir=False, brume=None, plus=False, rot=0.0, alpha=1.0, flou=None, ex=1.0):
    """pose une couche dans l'image ; vent = de combien le haut penche ; brume = (couleur, part) ; plus = lumière ajoutée"""
    x, y, z = cam.voir(q)
    if z < .25: return
    px = cam.F / z * plan.haut * ech; r = cam.flou(z) if flou is None else flou; h0, w0 = plan.M[0].shape[:2]; e = px / h0; w = w0 * e * ex; k = 0
    while k + 1 < len(plan.M) and e * 2 ** (k + 1) <= 1.0: k += 1
    j = max(0, int(math.log2(max(1, r / 3)))) ; k = min(len(plan.M) - 1, max(k, k + 0)); I = plan.M[k]; ek = e * w0 / I.shape[1]; inc = abs(vent) * px + abs(rot) * max(px, w); m = r * 1.3 + 2 + inc
    ce = 1 - plan.centre if miroir else plan.centre; X0, X1 = x - w * ce - m, x + w * (1 - ce) + m; Y0, Y1 = y - px * plan.pied - m, y + px * (1 - plan.pied) + m
    X0, Y0, X1, Y1 = max(-r - 2, X0), max(-r - 2, Y0), min(L + r + 2, X1), min(H + r + 2, Y1)
    if X1 - X0 < 2 or Y1 - Y0 < 2: return
    q_ = 2 ** j; X0, Y0 = math.floor(X0 / q_) * q_, math.floor(Y0 / q_) * q_; pw, ph = int(math.ceil((X1 - X0) / q_)), int(math.ceil((Y1 - Y0) / q_)); ih, iw = I.shape[:2]
    # de l'image à l'écran : centre l'appui, échelle, penche (vent), tourne, pose
    s = -1 if miroir else 1; A = np.array([[s * ek * ex, 0, -s * ek * ex * iw * plan.centre], [0, ek, -ek * ih * plan.pied], [0, 0, 1]]); B = np.array([[1, -vent, 0], [0, 1, 0], [0, 0, 1.0]]); c, d = math.cos(rot), math.sin(rot); D = np.array([[c, -d, x], [d, c, y], [0, 0, 1.0]]); E = np.array([[1 / q_, 0, -X0 / q_], [0, 1 / q_, -Y0 / q_], [0, 0, 1.0]]); M = (E @ D @ B @ A)[:2]
    if j and k + 1 < len(plan.M):   # on part d'une image déjà réduite, pour un flou sans grain
        kk = min(len(plan.M) - 1, k + j); I = plan.M[kk]; M = M @ np.array([[iw / I.shape[1], 0, 0], [0, ih / I.shape[0], 0], [0, 0, 1.0]])
    p = cv2.warpAffine(I, M, (pw, ph), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    if r > .6: p = cv2.filter2D(p, -1, disque(max(.5, r / q_)))
    if j: p = cv2.resize(p, (pw * q_, ph * q_), interpolation=cv2.INTER_LINEAR)
    x0, y0 = int(X0), int(Y0); a0, b0 = max(0, x0), max(0, y0); a1, b1 = min(L, x0 + p.shape[1]), min(H, y0 + p.shape[0])
    if a1 <= a0 or b1 <= b0: return
    p = p[b0 - y0:b1 - y0, a0 - x0:a1 - x0]; al = p[..., 3:] * alpha; c = p[..., :3] * (gain * alpha)
    if brume is not None: c = c * (1 - brume[1]) + brume[0] * al * brume[1]
    Z = C[b0:b1, a0:a1]; Z += c if plus else c - Z * al
class Ciel:
    """un lieu photographié à 360° (Poly Haven, CC0), vu par la caméra"""
    def __init__(s, f, regard, force=1.0): s.I = cv2.imread(str(f), cv2.IMREAD_UNCHANGED).astype(f32) * force; s.g = regard; s.y, s.x = np.mgrid[0:H // 2, 0:L // 2].astype(f32) * 2
    def vu(s, cam, flou=0.0, sol=None):
        X, Y = (s.x - L / 2 - cam.s[0]) / cam.F, -(s.y - H / 2 - cam.s[1]) / cam.F; d = [cam.f[i] + X * cam.r[i] + Y * cam.u[i] for i in range(3)]; n = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2); lon = np.arctan2(d[0], d[1]) + math.radians(s.g); lat = np.arcsin(d[2] / n); h, w = s.I.shape[:2]
        u = ((lon / (2 * math.pi) + .5) % 1 * w).astype(f32); v = ((.5 - lat / math.pi) * h).astype(f32); p = cv2.remap(s.I, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); p = flouter(p, flou / 2); bas = cv2.resize(p, (L, H), interpolation=cv2.INTER_LINEAR); return np.maximum(cv2.resize(p, (L, H), interpolation=cv2.INTER_CUBIC), bas * .72)   # pas de cerne noir autour des étoiles
def lueur(C, seuil=1.0, force=.10, r=60):
    """la lumière déborde un peu autour de ce qui brille vraiment"""
    p = cv2.resize(np.maximum(0, C - seuil), (L // 8, H // 8), interpolation=cv2.INTER_AREA); C += force * cv2.resize(cv2.GaussianBlur(p, (0, 0), r / 8) + .6 * cv2.GaussianBlur(p, (0, 0), r / 24), (L, H), interpolation=cv2.INTER_LINEAR); return C
_vig = None; _grain = np.random.default_rng(3).normal(0, 1, (H + 256, L + 256)).astype(f32); _grain = cv2.GaussianBlur(_grain, (0, 0), .8) * 1.9
def pellicule(C, i=0, expo=1.0, contraste=1.12, sat=1.06, teinte=(1, 1, 1), vignette=.28, grain=.010):
    """la courbe de la pellicule : les hautes lumières roulent en douceur, les ombres gardent leur couleur"""
    global _vig
    if _vig is None: y, x = np.mgrid[0:H, 0:L].astype(f32); _vig = (((x / L - .5) / .75) ** 2 + ((y / H - .5) / .78) ** 2)[..., None]
    x = C * expo * np.array(teinte[::-1], f32) * (1 - vignette * np.clip(_vig, 0, 1.4)); x = np.maximum(0, x); a, b, c, d, e = 2.51, .03, 2.43, .59, .14; x *= .72; x = np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1) ** (1 / 2.2); g = x.mean(2, keepdims=True); x = g + (x - g) * sat; x = np.clip((x - .5) * contraste + .5, 0, 1)
    dx, dy = (i * 71) % 256, (i * 113) % 256; x += _grain[dy:dy + H, dx:dx + L, None] * grain; return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)
class Film:
    """écrit les images dans un fichier vidéo presque sans perte"""
    def __init__(s, f, crf=12): s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', str(crf), '-preset', 'veryfast', '-pix_fmt', 'yuv420p', str(f)], stdin=subprocess.PIPE)
    def a(s, im): s.p.stdin.write(im.tobytes())
    def fin(s): s.p.stdin.close(); s.p.wait()
class Clip:
    """une suite d'images calculées en 3D (détourées ou non), relue avec des images intermédiaires si elle est rendue moins souvent"""
    def __init__(s, d, pas=1): s.L = sorted(pathlib.Path(d).glob('[0-9]*.exr')) or sorted(pathlib.Path(d).glob('[0-9]*.png')) or sorted(pathlib.Path(d).glob('[0-9]*.jpg')); s.N = [int(f.stem) for f in s.L]; s.c = {}; s.fl = {}; assert s.L, d
    def im(s, k):
        if k not in s.c:
            if len(s.c) > 3: s.c.pop(next(iter(s.c)))
            a = lire(s.L[k]); a = a.astype(f32) if a.dtype != np.uint8 else (np.concatenate([vers_lin(a[..., :3]) * (a[..., 3:].astype(f32) / 255), a[..., 3:].astype(f32) / 255], 2) if a.shape[2] == 4 else vers_lin(a)); s.c[k] = cv2.resize(a, (L, H), interpolation=cv2.INTER_CUBIC) if a.shape[0] != H else a
        return s.c[k]
    def __call__(s, i):
        i = max(s.N[0], min(s.N[-1], i)); k = max(0, int(np.searchsorted(s.N, i, 'right')) - 1); k = min(k, len(s.N) - 1)
        if s.N[k] == i or k + 1 >= len(s.N): return s.im(k)
        f = s.L[k].parent / f't-{int(round(i)):04d}.npz'
        if abs(i - round(i)) < .01 and f.exists(): return repris(s.im(k), s.im(k + 1), np.load(f), 0 if getattr(s, 'avant', False) else (i - s.N[k]) / (s.N[k + 1] - s.N[k]))   # avant : reprendre seulement l'image d'avant (des objets qui changent d'un coup)
        u = (i - s.N[k]) / (s.N[k + 1] - s.N[k]); a, b = s.im(k), s.im(k + 1)
        if k not in s.fl:
            if len(s.fl) > 2: s.fl.clear()
            s.fl[k] = trajets(a, b)
        F, G = s.fl[k]; return glisse(a, F, u) * (1 - u) + glisse(b, G, 1 - u) * u
def repris(a, b, Q, u):
    """une image intermédiaire reprise au point près dans ses deux voisines (déplacements calculés par la 3D, voir film3d.trajets)"""
    h, l = Q['da'].shape[:2]; g = np.unpackbits(Q['g'])[:h * l].reshape(h, l).astype(bool)
    if not g.any(): return a
    _, lab = cv2.distanceTransformWithLabels((~g).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); idx[lab[g]] = np.flatnonzero(g); near = idx[lab]; R = []; W = []; y, x = _XY; z = H / h
    for d, v in (('da', 'va'), ('db', 'vb')): D = Q[d].reshape(-1, 2)[near].reshape(h, l, 2).astype(f32) / 32 * z; V = np.unpackbits(Q[v])[:h * l].reshape(-1)[near].reshape(h, l).astype(f32) * .03; V = np.maximum(V, np.unpackbits(Q['p' + v[1]])[:h * l].reshape(-1)[near].reshape(h, l).astype(f32)) if 'p' + v[1] in Q else V * 33; V = V * (.12 + .88 * np.unpackbits(Q['l' + v[1]])[:h * l].reshape(-1)[near].reshape(h, l).astype(f32)) if 'l' + v[1] in Q else V; D = cv2.resize(D, (L, H), interpolation=cv2.INTER_LINEAR); V = cv2.resize(cv2.GaussianBlur(V, (0, 0), .8), (L, H)); X, Y = x + D[..., 0], y + D[..., 1]; V = V * np.clip(np.minimum(np.minimum(X, L - X) / (L * .16), np.minimum(Y, H - Y) / (H * .12)), .02, 1); R.append(cv2.remap(a if d == 'da' else b, X, Y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)); W.append(V)
    w0, w1 = W[0] * (1 - u) + 1e-3 * (1 - u), W[1] * u + 1e-3 * u; w = (w0 / (w0 + w1))[..., None]; return np.maximum(0, R[0] * w + R[1] * (1 - w))
def _suit(a, b, m):
    """le déplacement de a vers b : d'abord le mouvement d'ensemble (la caméra), puis ce qui reste. m = là où il y a quelque chose"""
    h, l = a.shape; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); Y, X = np.mgrid[0:h, 0:l].astype(f32); f = D.calc(a, b, None); ys, xs = np.mgrid[4:h:9, 4:l:9]; o = m[ys, xs] > .6; M = None
    if o.sum() > 60: p = np.stack([xs[o], ys[o]], 1).astype(f32); q = p + f[ys[o], xs[o]]; M, _ = cv2.findHomography(p, q, cv2.RANSAC, 2.5)
    if M is None or not np.isfinite(M).all(): M = np.eye(3)
    w = lambda x, y: (lambda z: ((M[0, 0] * x + M[0, 1] * y + M[0, 2]) / z, (M[1, 0] * x + M[1, 1] * y + M[1, 2]) / z))(M[2, 0] * x + M[2, 1] * y + M[2, 2]); bx, by = w(X, Y); r = D.calc(a, cv2.remap(b, bx.astype(f32), by.astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), None)
    d = cv2.GaussianBlur(m, (0, 0), 3)[..., None] + 1e-3; r = cv2.GaussianBlur(cv2.medianBlur(r, 5) * m[..., None], (0, 0), 3) / d * np.clip(d * 1.6, 0, 1); x, y = w(X + r[..., 0], Y + r[..., 1]); return np.stack([x - X, y - Y], 2).astype(f32)
def trajets(a, b):
    """les déplacements entre deux images calculées, dans les deux sens"""
    P = []
    for q in (a, b): al = cv2.resize(q[..., 3], (L // 2, H // 2), interpolation=cv2.INTER_AREA) if q.shape[2] == 4 else np.ones((H // 2, L // 2), f32); g = np.clip(cv2.resize(cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2GRAY), (L // 2, H // 2), interpolation=cv2.INTER_AREA), 0, 4) ** .45 / 1.9; P.append(((np.clip(g * .8 + .2 * al, 0, 1) * 255).astype(np.uint8), np.clip(al, 0, 1).astype(f32)))
    (g0, m0), (g1, m1) = P; return [cv2.resize(q, (L, H)) * 2 for q in (_suit(g0, g1, m0), _suit(g1, g0, m1))]
_XY = np.mgrid[0:H, 0:L].astype(f32)
def glisse(a, F, u):
    """l'image a, avancée d'une part u de son trajet F"""
    y, x = _XY; fx, fy = F[..., 0], F[..., 1]
    for _ in range(2): fx, fy = (cv2.remap(F[..., j], x - u * fx, y - u * fy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for j in (0, 1))
    return cv2.remap(a, x - u * fx, y - u * fy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
class Ecrans:
    """les écrans suivis par la 3D : pose l'image à sa place, avec la bonne perspective ; le dernier est devant"""
    def __init__(s, d): import json; f = pathlib.Path(d) / 'coins.json'; s.C = json.loads(f.read_text()) if f.exists() else {}
    def coins(s, nom, i):
        Q = s.C[nom]; i = max(0, min(len(Q) - 1, i)); a = int(i); b = min(len(Q) - 1, a + 1); u = i - a
        if Q[a] is None: return None
        A = np.array(Q[a], f32); return A if Q[b] is None else A * (1 - u) + np.array(Q[b], f32) * u
    def pose(s, a, i, images, rayon=.02):
        """images = [(nom de l'écran, image, force, bord qui cache ce qui est derrière)]"""
        W = np.zeros((H, L, 3), f32)
        for nom, im, force, bord in images:
            q = s.coins(nom, i)
            if q is None or q[:, 2].min() < .1 or cv2.contourArea(q[:, :2].astype(f32), True) < 4: continue   # vu de dos : rien
            e = 1080 / max(400.0, float(np.linalg.norm(q[0, :2] - q[1, :2]))); h, w = im.shape[:2]
            if e > 1.6: im = cv2.resize(im, None, fx=1 / min(4, e * .8), fy=1 / min(4, e * .8), interpolation=cv2.INTER_AREA); h, w = im.shape[:2]
            m = np.zeros((h + 8, w + 8), np.uint8); r = int(rayon * w); cv2.rectangle(m, (4 + r, 4), (w + 3 - r, h + 3), 255, -1); cv2.rectangle(m, (4, 4 + r), (w + 3, h + 3 - r), 255, -1); [cv2.circle(m, c, r, 255, -1, cv2.LINE_AA) for c in ((4 + r, 4 + r), (w + 3 - r, 4 + r), (4 + r, h + 3 - r), (w + 3 - r, h + 3 - r))]
            M = cv2.getPerspectiveTransform(np.array([[4, 4], [w + 4, 4], [w + 4, h + 4], [4, h + 4]], f32), q[:, :2].astype(f32)); p = np.zeros((h + 8, w + 8, 4), f32); p[4:-4, 4:-4, :3] = vers_lin(im) if im.dtype == np.uint8 else im; p[..., 3] = m.astype(f32) / 255; p[..., :3] *= p[..., 3:]; p = cv2.warpPerspective(p, M, (L, H), flags=cv2.INTER_LINEAR)
            if bord: g = q[:, :2].mean(0); k = cv2.fillConvexPoly(np.zeros((H, L), np.uint8), np.round((g + (q[:, :2] - g) * bord) * 16).astype(np.int32), 255, cv2.LINE_AA, 4).astype(f32)[..., None] / 255; W *= 1 - k
            W += p[..., :3] * force
        a = a.copy(); a[..., :3] += W * a[..., 3:]; return a
def ombre(C, cam, centre, lx, ly, force=.7, flou=.35):
    """l'ombre douce d'un objet posé au sol"""
    n = 128; y, x = np.mgrid[0:n, 0:n].astype(f32) / (n - 1) * 2 - 1; b = np.clip(1 - np.maximum(abs(x), abs(y)), 0, 1); b = cv2.GaussianBlur((b > flou * .6).astype(f32), (0, 0), n * flou * .22); Q = [cam.voir((centre[0] + a * lx, centre[1] + c * ly, centre[2])) for a, c in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    if min(q[2] for q in Q) < .2: return C
    M = cv2.getPerspectiveTransform(np.array([[0, 0], [n, 0], [n, n], [0, n]], f32), np.array([q[:2] for q in Q], f32)); C *= 1 - force * cv2.warpPerspective(b, M, (L, H))[..., None]; return C
def sur(C, a, gain=1.0): """pose une image détourée, de la taille du cadre"""; C *= 1 - a[..., 3:]; C += a[..., :3] * gain; return C
