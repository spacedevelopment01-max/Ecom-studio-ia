"""Les effets partagés par les petits films : la fumée éclairée, la neige qui tombe, le feu d'artifice, les confettis, la pluie. Tout est calculé, rien n'est repris d'ailleurs."""
import math, random
import cv2, numpy as np
from multiplan import L, H, f32, disque
_L = {}
def bruit2(n, o, g):
    """un nuage de bruit, fait de plusieurs grains"""
    r = np.random.default_rng(g); a = np.zeros((n, n), f32); f = 1.0
    for k in range(o): m = 3 * 2 ** k + 1; a += cv2.resize(r.random((m, m)).astype(f32), (n, n), interpolation=cv2.INTER_CUBIC) * f; f *= .55
    return (a - a.min()) / (a.max() - a.min())
def bouffees():
    """huit bouffées de fumée : la densité, et le côté éclairé d'en haut ou d'en bas"""
    if 'b' in _L: return _L['b']
    n = 224; Y, X = np.mgrid[0:n, 0:n].astype(f32); X, Y = (X - n / 2) / (n / 2), (Y - n / 2) / (n / 2); O = []
    for g in range(8):
        w = bruit2(n, 5, g); d = np.hypot(X, Y) + (w - .5) * .75; a = np.clip((.80 - d) / .42, 0, 1); a = a * a * (3 - 2 * a) * (.55 + .45 * bruit2(n, 5, g + 40)); h = cv2.GaussianBlur(a + .55 * w, (0, 0), 4); gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0), cv2.Sobel(h, cv2.CV_32F, 0, 1); O.append((a, np.clip(.5 + 3.2 * gy, 0, 1), np.clip(.5 + 3.2 * gx, 0, 1)))
    _L['b'] = O; return O
def fumee(C, cam, P):
    """P = [(position, rayon, opacité, angle, numéro, lumière du dessus, lumière du dessous)] : du plus loin au plus près"""
    b = bouffees(); h2, l2 = H // 2, L // 2; R_ = np.zeros((h2, l2, 3), f32); A = np.zeros((h2, l2, 1), f32); Q = []
    for p, r, o, a, g, hau, bas in P:
        x, y, z = cam.voir(p)
        if z < .5: continue
        ra = r * abs(cam.voir((p[0] + cam.r[0], p[1] + cam.r[1], p[2] + cam.r[2]))[0] - x) / 2; Q.append((z, x / 2, y / 2, ra, o, a, g, hau, bas))
    for z, x, y, ra, o, a, g, hau, bas in sorted(Q, key=lambda q: -q[0]):
        x0, x1, y0, y1 = int(max(0, x - ra * 1.05)), int(min(l2, x + ra * 1.05)), int(max(0, y - ra * 1.05)), int(min(h2, y + ra * 1.05))
        if x1 - x0 < 2 or y1 - y0 < 2 or ra < 1.5: continue
        d, s, _ = b[g % 8]; k = 112 / ra; c, n = math.cos(a) * k, math.sin(a) * k; gx, gy = np.meshgrid(np.arange(x0, x1, dtype=f32) - x, np.arange(y0, y1, dtype=f32) - y); u, v = c * gx - n * gy + 112, n * gx + c * gy + 112; m = cv2.remap(d, u.astype(f32), v.astype(f32), cv2.INTER_LINEAR)[..., None] * o; e = cv2.remap(s, u.astype(f32), v.astype(f32), cv2.INTER_LINEAR)[..., None]; co = e * np.array(hau, f32) + (1 - e) * np.array(bas, f32); Z = slice(y0, y1), slice(x0, x1); R_[Z] = R_[Z] * (1 - m) + co * m; A[Z] = A[Z] * (1 - m) + m
    A = cv2.resize(A, (L, H))[..., None]; C *= 1 - A; C += cv2.resize(R_, (L, H))
def secoue(C, i, f):
    r = random.Random(i * 7 + 1); return cv2.warpAffine(C, np.array([[1, 0, r.uniform(-f, f)], [0, 1, r.uniform(-f, f)]], f32), (L, H), borderMode=cv2.BORDER_REFLECT) if f > .3 else C
def points(C, P, flou=0.0):
    """P = [(x, y, rayon, force, couleur)] : des petits ronds de lumière, au quart de pixel"""
    im = np.zeros((H, L, 3), f32)
    for x, y, r, f, c in P:
        if -40 < x < L + 40 and -40 < y < H + 40: cv2.circle(im, (int(x * 16), int(y * 16)), max(8, int(r * 16)), tuple(float(v * f) for v in c), -1, cv2.LINE_AA, 4)
    if flou: im = cv2.GaussianBlur(im, (0, 0), flou)
    C += im
def neige(C, cam, t, n=420, vent=.5, force=1.0, graine=1, devant=True):
    """la neige : de vrais flocons dans l'espace, nets ou flous selon la mise au point"""
    r = random.Random(graine); Q = {}
    for i in range(n):
        z = 2.6 + 24 * r.random() ** 1.3; x, y = r.uniform(-1, 1), r.random(); v = r.uniform(.8, 1.5); a = r.uniform(0, 6.28); k = r.uniform(.7, 1.5)
        lx = L / 2 + ((x * L * .75 + (vent * t * 1.0 + .10 * math.sin(t * 1.6 + a)) * cam.F / z + L * .75) % (L * 1.5)) - L * .75; ly = ((y * H * 1.2 + v * t * cam.F / z) % (H * 1.2)) - H * .1; b = cam.flou(z); ra = max(1.1, .016 * k * cam.F / z); R_ = ra + b * .8; q = min(3, int(b / 7)); Q.setdefault(q, []).append((lx, ly, min(20, R_), force * min(1, (ra / R_) ** 1.5 + .05) * .85, (1.0, .92, .86)))
    for q, P in Q.items(): points(C, P, (0, 1.2, 3.0, 5.0)[q])
OR_, ROSE_, BLEU_, VERT_, BLANC_ = (.25, .85, 1.6), (.75, .22, 1.6), (1.7, .75, .30), (.45, 1.5, .55), (1.1, 1.2, 1.3)
def feu_artifice(C, t, B, sol=0.0):
    """B = [(départ, x, y, rayon, couleur)…] : chaque fusée monte, éclate en boule, retombe et s'éteint ; rend la lumière du moment"""
    h2, l2 = H // 2, L // 2; im = np.zeros((h2, l2, 3), f32); lum = np.zeros(3, f32)
    for k, (t0, x, y, ra, c) in enumerate(B):
        u = t - t0; r = random.Random(k * 31 + 5)
        if -.55 < u < 0:   # la montée
            for j in range(14): v = u - j * .012; p = (x + 14 * math.sin(v * 22), y + (H - 200 - y) * (v / .55) ** 2); cv2.circle(im, (int(p[0] * 8), int(p[1] * 8)), int((3.4 - j * .2) * 8), tuple(float(q * 1.3 * (1 - j / 14)) for q in OR_), -1, cv2.LINE_AA, 4)
        if not 0 <= u < 2.2: continue
        lum += np.array(c, f32) * math.exp(-u * 3.2) * (ra / 420)
        for j in range(150):
            a, b = r.uniform(0, 6.283), math.acos(r.uniform(-1, 1)); vx, vy = math.sin(b) * math.cos(a), math.sin(b) * math.sin(a); f = r.uniform(.86, 1.05); vie = r.uniform(1.1, 2.0); sc = r.random()
            if u > vie: continue
            pos = lambda w: (x + ra * f * vx * (1 - math.exp(-w * 3.4)), y + ra * f * vy * (1 - math.exp(-w * 3.4)) + 120 * w * w)
            br = (1 - u / vie) ** .8 * (1.0 if u < .5 or sc < .75 else .4 + .6 * abs(math.sin(t * 31 + j))); p0, p1 = pos(max(0, u - .10 - .05 * u)), pos(u); ch = math.exp(-u * 5); cv2.line(im, (int(p0[0] * 8), int(p0[1] * 8)), (int(p1[0] * 8), int(p1[1] * 8)), tuple(float((q * (1 - ch) + 1.8 * ch) * br * 1.5) for q in c), 2, cv2.LINE_AA, 4); cv2.circle(im, (int(p1[0] * 8), int(p1[1] * 8)), int(3.0 * 8), tuple(float(q * br * 2.4) for q in c), -1, cv2.LINE_AA, 4)
    im = im + cv2.GaussianBlur(im, (0, 0), 7) * .55; C += cv2.resize(im, (L, H), interpolation=cv2.INTER_LINEAR); return lum
def confettis(C, t, B, n=70):
    """B = [(départ, x, y, force)…] : des papiers de couleur qui jaillissent, tournent et retombent"""
    K = [(.12, .72, 1.0), (.20, .10, .85), (.80, .30, .10), (.80, .85, .90), (.25, .65, .20)]
    for k, (t0, x, y, f) in enumerate(B):
        u = t - t0
        if not 0 <= u < 2.6: continue
        r = random.Random(k * 7 + 3)
        for j in range(n):
            a = r.uniform(-2.7, -.44); v = r.uniform(500, 1500) * f; d = (1 - math.exp(-u * 2.6)) / 2.6; px, py = x + math.cos(a) * v * d + 20 * math.sin(t * 5 + j), y + math.sin(a) * v * d + 420 * u * u * .55; w, h = r.uniform(7, 14), r.uniform(10, 20); g = r.uniform(0, 6.28) + t * r.uniform(-9, 9); q = abs(math.cos(t * r.uniform(6, 13) + j)); c, s = math.cos(g), math.sin(g); P = np.array([[px + (i * w * c - e * h * q * s), py + (i * w * s + e * h * q * c)] for i, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); co = K[r.randrange(5)]; al = min(1, (2.6 - u) * 2); cv2.fillConvexPoly(C, (P * 16).astype(np.int32), tuple(float(z * (.55 + .5 * q)) for z in co), cv2.LINE_AA, 4) if al > .5 else None
def pluie(C, t, n=260, force=.35, pente=.10, graine=2):
    """des traits de pluie, fins, à trois profondeurs"""
    r = random.Random(graine); im = np.zeros((H, L, 3), f32)
    for i in range(n):
        p = r.choice((1.0, 1.6, 2.6)); v = 2300 * p ** .5; lo = 46 * p; y = (r.random() * (H + 400) + v * t) % (H + 400) - 200; x = r.uniform(-100, L + 100) - pente * y; cv2.line(im, (int(x * 8), int(y * 8)), (int((x - pente * lo) * 8), int((y + lo) * 8)), tuple(float(q * force * (.4 + .3 * p)) for q in (1.0, .86, .74)), 1 if p < 2 else 2, cv2.LINE_AA, 3)
    C += cv2.GaussianBlur(im, (0, 0), .8)
