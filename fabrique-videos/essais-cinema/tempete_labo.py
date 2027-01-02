"""Le labo de la tempête : faisceau du phare, embruns, gerbe d'eau, pluie, éclairs. python tempete_labo.py <dossier exr> <dossier png> <images>"""
import sys, os, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
from courbes import bout
M = bout('tempete.py', 'DUREE', 'HOU = ')
vue, crete, haut, eclair, phase_phare, LAMPE, CHOC, FIN, k01, doux = (M[k] for k in ('vue', 'crete', 'haut', 'eclair', 'phase_phare', 'LAMPE', 'CHOC', 'FIN', 'k01', 'doux'))
R = np.random.default_rng(11); IPS = 24
def jets(n, nj, ouverture, vmin, vmax, large, g):
    """une gerbe : des centaines de doigts d'eau, chacun plein de gouttes"""
    r = np.random.default_rng(g); j = r.integers(0, nj, n); a = r.normal(0, ouverture, nj)[j] + r.normal(0, .035, n) * r.choice([1, 1, 3.2], n) + math.pi / 2; v = (r.uniform(vmin, vmax, nj) * r.uniform(.6, 1., nj) ** .5)[j] * r.power(2.2, n) ; ra = r.uniform(2, large, nj)[j] * r.uniform(.4, 1.1, n); return j, a, v, ra, r.uniform(0, 1, nj)[j] * .9 + r.exponential(.10, n), r.normal(0, 1, (n, 3)), r.random(n)
GERBES = [(CHOC - .25, jets(3200000, 520, .95, 17, 47, 11, 1), 1.), (1.9, jets(260000, 130, .8, 9, 21, 7, 2), .8), (9.9, jets(260000, 130, .8, 10, 23, 7, 3), .8), (12.1, jets(300000, 120, .9, 12, 26, 8, 4), .8)]
TN = np.linspace(0, 15, 301); NIV = np.array([haut(q) / np.cosh(np.clip((11 - crete(q)) / (16 if crete(q) > 11 else 40), -9, 9)) ** 2 * (.5 if q > CHOC + .8 else 1) for q in TN])
def vol(t, G, k=.42):
    """où sont les gouttes : lancées vers le haut, freinées par l'air, poussées par le vent"""
    t0, (j, a, v, ra, dep, jit, u), e = G; x = t - t0 - dep; ok = (x > 0) & (x < 7.5); x = x[ok]; a, v, ra, jit, u = a[ok], v[ok], ra[ok], jit[ok], u[ok]; h = np.stack([np.cos(a) * 9.6, np.sin(a) * 8.6, np.maximum(3, .80 * np.interp(t0 + dep[ok], TN, NIV)) + 5 * u], -1); V = np.stack([np.cos(a) * ra + jit[:, 0] * .9, np.sin(a) * ra * .35 + jit[:, 1] * .9 - 3, v + jit[:, 2] * .7], -1); f = (1 - np.exp(-k * x)) / k; W = np.array([2.5, -13, 0.]); g = 9.81; P = h + V * f[:, None] + W * (x - f)[:, None]; P[:, 2] -= g * (x - f) / k; q = np.exp(-k * x)[:, None]; return P, V * q + W * (1 - q) - np.array([0, 0, g]) * ((1 - np.exp(-k * x)) / k)[:, None], x, u, np.sin(j[ok] * 12.9898) * .5 + .5
def embrun(t, n=1100000, vie=2.3, g=6):
    """la crête arrachée par le vent"""
    r = np.random.default_rng(g); u = r.random(n); cyc = np.floor((t / vie) + u); nais = (cyc - u) * vie; x = t - nais; X = r.uniform(-170, 170, n); am = np.array([haut(a) for a in np.linspace(0, 15, 301)]); cr = np.array([crete(a) for a in np.linspace(0, 15, 301)]); T = np.linspace(0, 15, 301); c = np.interp(nais, T, cr); A = np.interp(nais, T, am); vv = (np.interp(nais + .05, T, cr) - np.interp(nais - .05, T, cr)) / .1
    yc = c + 9 * np.sin(X / 61) + 5 * np.sin(X / 23 + 1.7) + (X / 70) ** 2 * 3; z = A * (.80 + .20 * np.cos(X / 230 * math.pi)) * (1 + .07 * np.sin(X / 17)); P0 = np.stack([X, yc - A * .5 + r.normal(0, 1.2, n), z - r.exponential(.9, n)], -1); V = np.stack([r.normal(1.5, 1.3, n), vv - 5 - r.exponential(7, n), r.exponential(4.5, n)], -1); P = P0 + V * x[:, None] - np.array([0, 0, 3.2]) * (x ** 2)[:, None]; return P, V - np.array([0, 0, 6.4]) * x[:, None], x / vie, r.random(n)
def rayon_de_phare(P, t):
    """ce que la lampe envoie sur chaque point : deux faisceaux qui tournent"""
    v = P - LAMPE; d = np.linalg.norm(v, axis=-1); q = np.zeros(d.shape)
    for k in (0, 1): a = phase_phare(t) + k * math.pi; c = (v[..., 0] * math.cos(a) + v[..., 1] * math.sin(a) + v[..., 2] * -.10) / np.maximum(d, .1); q = q + np.exp(-np.clip(1 - c, 0, 2) / .0042)
    return q, d
def eclair_dessin(img, z, cam, t):
    """l'éclair : une ligne brisée qui se divise, loin derrière la vague"""
    f = eclair(t)
    if f < .08: return img
    for g, (a, an, y0) in enumerate(((1.05, .11, 900), (4.75, -.12, 900), (10.3, .10, 900))):
        x0 = 0.; cen = cam.o + y0 * (np.array([cam.f[0], cam.f[1], 0]) / np.hypot(cam.f[0], cam.f[1]) + cam.d * an)
        if not (a <= t < a + .55): continue
        r = np.random.default_rng(70 + g); L_ = [np.array([[x0, 520.], [x0 + r.normal(0, 40), 0.]])]; B = []
        for p, w in ((L_[0], 1.),):
            for _ in range(8): m = (p[1:] + p[:-1]) / 2 + np.stack([r.normal(0, 1, len(p) - 1) * np.linalg.norm(p[1] - p[0]) * .13, 0 * p[1:, 0]], -1); q = np.empty((len(p) * 2 - 1, 2)); q[::2] = p; q[1::2] = m; p = q
            B.append((p, 1.))
            for b in r.choice(len(p) - 90, 9, False):
                d = np.array([r.choice([-1, 1]) * r.uniform(.5, 1.1), -1]); n = int(r.integers(30, 90)); s = np.cumsum(np.stack([d[0] * 2.4 + r.normal(0, 2.6, n), -2. + r.normal(0, 1.6, n)], -1), 0) + p[b]; B.append((s, .32))
        A = np.zeros((cam.h, cam.l), np.float32)
        for p, w in B:
            q = np.concatenate([p[:-1] + (p[1:] - p[:-1]) * k for k in np.linspace(0, 1, 24)]); x, y, d = cam.voit(np.stack([cen[0] + cam.d[0] * q[:, 0], cen[1] + cam.d[1] * q[:, 0], q[:, 1]], -1)); o = (d > 0) & (x > 1) & (x < cam.l - 2) & (y > 1) & (y < cam.h - 2); x, y = x[o].astype(int), y[o].astype(int); o = z[y, x] > 620; np.maximum.at(A, (y[o], x[o]), w)
        s = cam.h / 1280; A = np.clip(gaussian_filter(A, .9 * s + .3) * 3.2, 0, 1.4) * 9 + gaussian_filter(A, 7 * s) * 9 + gaussian_filter(A, 40 * s) * 14; img = img + A[..., None] * np.array([.72, .84, 1.]) * min(1, f * 1.1)
    return img
SU = None; FIN_MER = 14.19
def sous_l_eau(t, h, l, e):
    """la vague t'a pris : l'eau noire, les bulles qui tourbillonnent et, là-haut, la lampe qui s'éloigne"""
    x = t - FIN_MER; y, q = np.mgrid[0:h, 0:l].astype(np.float32); y /= h; q = (q / l - .5); r = np.random.default_rng(8); n = gaussian_filter(r.standard_normal((h // 4 + 40, l // 4 + 40)), 9); n = zoom(n / n.std(), 4, order=1); o = n[int(40 + 50 * x):, int(30 + 20 * x):][:h, :l]; o = np.pad(o, ((0, h - o.shape[0]), (0, l - o.shape[1])), mode='edge')
    img = np.array([.010, .050, .062])[None, None] * (np.exp(-y * 3.4) * np.clip(1 + .35 * o, .25, 2))[..., None] * 1.5; cx, cy = .03 + .05 * math.sin(t * 3), .10 - .05 * x; d = np.hypot(q - cx, (y - cy) * 1.78); an = np.arctan2(q - cx, y - cy); ray = .5 + .5 * np.sin(an * 17 + 3 * np.sin(an * 5 + t * 2.2)) * np.sin(an * 7 - t * 3)
    img = img + np.array([1., .78, .46])[None, None] * (.55 * np.exp(-(d / .045) ** 2) + .17 * np.exp(-d / .11) + .10 * np.exp(-d / .42) * ray)[..., None] * (1 + .25 * math.sin(t * 31))
    k = 42000; g = r.integers(0, 60, k); c = np.stack([r.uniform(-.7, .7, 60), r.uniform(.0, 1.25, 60)], 1); ta = r.exponential(.085, k) * (1 + 1.2 * (g % 4 == 0)) + .006; a = r.uniform(0, TAU_, k) + (3.5 + 3 * (g % 3)) * x * np.where(g % 2, 1, -1); u = r.random(k); px = c[g, 0] + np.cos(a) * ta * (1 + .9 * x) + .05 * np.sin(t * 5 + g); py = c[g, 1] + np.sin(a) * ta * .7 * (1 + .9 * x) - x * (.25 + .5 * u); A = np.zeros((h, l), np.float32); B = A.copy()
    X, Y = ((px + .5) * l).astype(int), (py * h).astype(int); ok = (X > 2) & (X < l - 3) & (Y > 2) & (Y < h - 3); np.add.at(A, (Y[ok], X[ok]), 1.); ok2 = ok & (u > .988); np.add.at(B, (Y[ok2], X[ok2]), 1.); f = math.exp(-x * 1.5)
    A = 1 - np.exp(-(gaussian_filter(A, 1.6 * e) * 2.2 * e * e + gaussian_filter(A, 9 * e) * 17 * e * e) * f); B = np.clip(gaussian_filter(B, 3.2 * e) * 70 * e * e - gaussian_filter(B, 2.1 * e) * 26 * e * e, 0, 1.2); L_ = (.035 + .62 * np.exp(-d / .33))[..., None]
    return img * (1 - A[..., None] * .8) + np.array([.34, .58, .62])[None, None] * L_ * (A * .8 + B * .7)[..., None]
def developpe(i, src, hors=None):
    t = i / IPS; img, z = SU(i); h, l = z.shape; e = h / 1280; o, v, fo, ro = vue(t); cam = Cam(o, v, fo, l, h, ro); fl = eclair(t); air = np.array([.050, .072, .084]) * (1 + 1.1 * fl); rr = np.random.default_rng(i)
    img = np.where((z > 5000)[..., None], img * .9, img); img = eclair_dessin(img, z, cam, t); zz = np.where(z > 5000, 900, z); ci = z > 5000; img = np.where(ci[..., None], img * 1.15 * (1 - .22) + air * .22, brume(img, zz, air, 640))
    if t > FIN_MER: return sous_l_eau(t, h, l, e), t, e
    Pm = cam.o + cam.rayons() * np.minimum(z, 900)[..., None]; rh = np.hypot(Pm[..., 0], Pm[..., 1]); r0 = np.where(Pm[..., 2] > 10.4, 6.9, 10.5); mer = (z < 900) * np.clip((rh - r0) / 5, 0, 1) ** .8; am = doux((t - 1.6) / 3.2)
    if am > 0:
        mo = (mer > 0).astype(np.float32); q0 = gaussian_filter(mo, 7 * e) + 1e-4; dz = np.stack([gaussian_filter(Pm[..., b] * mo, 7 * e) / q0 for b in range(3)], -1); N = np.cross(np.gradient(dz, axis=1), np.gradient(dz, axis=0)); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9; N *= np.sign((N * (cam.o - Pm)).sum(-1, keepdims=True)); v = LAMPE - Pm; d = np.linalg.norm(v, axis=-1); nl = np.clip((N * v / d[..., None]).sum(-1), 0, 1); lu = img.mean(-1) + 2e-4; gr = np.clip(lu / (gaussian_filter(lu, 9 * e) + 2e-4), .35, 2.6) ** 1.25
        haute = np.clip(Pm[..., 2] / max(6., float(haut(t))), 0, 1.1); m = mer; w = (m * am * gr)[..., None]; face = np.clip((N * np.array([-.35, -.62, .70])).sum(-1), 0, 1)
        img = img + w * (np.array([.016, .036, .044]) * (face ** 1.3 * (.10 + .90 * haute ** 1.4))[..., None] + np.array([.050, .045, .035]) * (nl ** 1.3 * 420 / (420 + d ** 2))[..., None] + np.array([.005, .052, .050]) * (haute ** 6)[..., None])
    # le faisceau dans l'air mouillé
    ray = cam.rayons(); pas = max(1, round(2 * e)); ra = ray[::pas, ::pas]; dz = zz[::pas, ::pas]; S_ = np.zeros(dz.shape); n = 46
    for k in range(n): d = np.linspace(20, 330, n)[k] + 6.7 * .5; q, dd = rayon_de_phare(cam.o + ra * d, t); S_ += q / (18 + dd) * (d < dz) * 6.7
    S_ = gaussian_filter(S_, .8); S_ = zoom(S_, (h / S_.shape[0], l / S_.shape[1]), order=1); img = img + S_[..., None] * np.array([1., .80, .52]) * .060
    # l'eau dans l'air
    def lumiere(P, u): q, d = rayon_de_phare(P, t); pres = 26 / (30 + d ** 2); return (np.array([.155, .205, .225]) * (1 + 5 * fl))[None] * (.45 + .9 * u[:, None]) + np.array([1., .74, .42])[None] * (q * 90 / (60 + d ** 1.35) + pres * 1.5)[:, None]
    P, V, x, u = embrun(t); loin = doux((crete(t) - 20) / 45); img = grains(img, z, cam, P, V, .026 + .05 * x, lumiere(P, u), alpha=(.15 + .30 * loin) * np.clip(1 - x, 0, 1), flou=(1.3 + 2.3 * loin) * e, dt=1 / 20, pas=7); s = slice(None, None, 14); img = grains(img, z, cam, P[s], V[s], .50, lumiere(P[s], u[s]), alpha=.16 * np.clip(1 - x[s], 0, 1), flou=13 * e)
    for G in GERBES:
        if not G[0] < t < G[0] + 8.5: continue
        P, V, x, u, bj = vol(t, G)
        if len(P) < 10: continue
        c = lumiere(P, u); c = (.40 * c + .60 * np.array([.78, .99, 1.10]) * c.mean(-1, keepdims=True)) * ((.14 + .80 * bj ** 2) * (.45 + .55 * np.clip(P[:, 2] / 42, 0, 1)))[:, None]; a = np.clip(1.25 - x / 3.1, 0, 1) * np.clip(x / .45, 0, 1) * G[2] * .62; img = grains(img, z, cam, P, V, .026 + .022 * u, c, alpha=a, flou=1.5 * e, dt=1 / 22, pas=5); s = slice(None, None, 14); img = grains(img, z, cam, P[s], V[s], .50, c[s] * .8, alpha=.30 * a[s], flou=9 * e)
    img = pluie(img, cam, t, z, n=5200, c=(.30, .38, .42), force=.55, vit=(5, -12, -17), loin=34.)
    return img, t, e
def etalonne(img, e): return film(deborde(img, 1.1, .11, tuple(max(.6, q * e) for q in (3, 9, 28, 70))), (.85), 1.30, 1.16, (.93, 1.0, 1.05), (1.03, 1.0, .96))
TAU_ = 2 * math.pi
def cote(i):
    a, b, c = (eclair((i + k) / IPS) for k in (-1, 0, 1)); return None if c - a < .2 else int(abs(b - c) < abs(b - a))
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(pathlib.Path(f'{src}/{j:04d}.exr').exists() for j in (i, i - 1)): continue
        SU = SU or Suite(src, cote); img, t, e = developpe(i, src); x = etalonne(img, e); x = tirage(x, i) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
