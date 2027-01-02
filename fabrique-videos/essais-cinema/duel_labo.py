"""Le labo du duel : pluie qui se fige au moment du choc, étincelles, eau qui saute des armures, flammes, braises. python duel_labo.py <dossier exr> <dossier png> <images> [--plein]"""
import sys, os, json, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
from courbes import bout
M = bout('duel.py', 'DUREE', 'def arme(', np=np, math=math); PLANS, FEUX, monde, entre_v, plan = (M[k] for k in ('PLANS', 'FEUX', 'monde', 'entre_v', 'plan')); IPS = 24
def lueur(P):
    """la lumière que reçoit une goutte : le ciel froid devant, les feux et le couchant derrière"""
    c = np.tile(np.array([.30, .30, .36], np.float32), (len(P), 1))
    for x, y, _ in FEUX: d2 = (P[:, 0] - x) ** 2 + (P[:, 1] - y) ** 2 + (P[:, 2] - 1.4) ** 2; c += np.array([1.5, .62, .18], np.float32) * (2.2 / (1. + d2))[:, None]
    return c
def averse(tm, cam, n=46000, L=15., g=3):
    r = np.random.default_rng(g); v = np.array([1.1, -.5, -8.4]) * r.uniform(.85, 1.12, (n, 1)); P = (r.random((n, 3)) * L + v * tm - cam.o + L / 2) % L - L / 2 + cam.o; return P, v, r.random(n)
def eclabousse(tm, n=16000, g=5, L=15., o=(0, 0)):
    """chaque goutte qui touche le sol fait une petite couronne"""
    r = np.random.default_rng(g); u = r.random(n); vie = .30; c = np.floor(tm / vie + u); x = tm - (c - u) * vie; q = np.random.default_rng(g + 1).random((n, 2)); xy = ((q + np.stack([c * .618, c * .382], 1)) % 1 - .5) * L + np.array(o); a = r.uniform(0, 2 * math.pi, n); s = r.uniform(.2, .8, n); V = np.stack([np.cos(a) * s, np.sin(a) * s, r.uniform(.7, 1.9, n)], 1); P = np.concatenate([xy, np.full((n, 1), -.03)], 1) + V * x[:, None]; P[:, 2] -= 4.9 * x ** 2; V[:, 2] -= 9.8 * x; return P, V, x / vie
def gerbe(x, C, n, vmin, vmax, k, g, sens=(0, -.25, .25)):
    r = np.random.default_rng(g); d = r.normal(0, 1, (n, 3)) + np.array(sens); d /= np.linalg.norm(d, axis=1, keepdims=True); v = d * (r.uniform(0, 1, n) ** 1.7 * (vmax - vmin) + vmin)[:, None]; e = (1 - math.exp(-k * x)) / k; P = C + r.normal(0, .012, (n, 3)) + v * e; P[:, 2] -= 4.9 * x * x; V = v * math.exp(-k * x); V[:, 2] -= 9.8 * x; return P, V, r.random(n)
def flammes(tm, j, n=2600):
    x0, y0, g = FEUX[j]; r = np.random.default_rng(60 + j); u = r.random(n); vie = .42 + .5 * r.random(n); c = np.floor(tm / vie + u); x = (tm / vie + u) - c; a = r.uniform(0, 2 * math.pi, n) + c * 2.4; ra = .30 * np.sqrt(r.random(n)) * (1 - x) ** .8; h = x * vie * (1.5 + .9 * r.random(n)); w = .10 * x * np.sin(h * 7 - tm * 9 + j) + .05 * np.sin(h * 15 - tm * 17 + a); P = np.stack([x0 + ra * np.cos(a) + w + .16 * x * x, y0 + ra * np.sin(a) + w * .6, 1.0 + h], 1); return P, np.tile([0, 0, 1.8], (n, 1)), x
def braises(tm, n=1500, g=12):
    r = np.random.default_rng(g); u = r.random(n); vie = 4.5; c = np.floor(tm / vie + u); x = tm - (c - u) * vie; j = r.integers(0, len(FEUX), n); F = np.array([(a, b) for a, b, _ in FEUX])[j]; a = r.uniform(0, 6.28, n); P = np.stack([F[:, 0] + .2 * np.cos(a) + x * (.55 + .5 * np.sin(a * 3)) + .22 * np.sin(x * 3 + a), F[:, 1] + .2 * np.sin(a) - x * .35 + .22 * np.cos(x * 2.6 + a), 1.3 + x * (.55 + .5 * u) + .15 * np.sin(x * 4 + a * 2)], 1); return P, np.tile([.5, -.3, .9], (n, 1)), x / vie
SU = None
def camera_de(src, i):
    f = pathlib.Path(f'{src}/{i:04d}.json')
    if f.exists(): return json.loads(f.read_text())
    a, b = (json.loads(pathlib.Path(f'{src}/{j:04d}.json').read_text()) for j in (i - 1, i + 1))
    return a if a['plan'] != b['plan'] else {k: a['plan'] if k == 'plan' else ((np.array(a[k]) + np.array(b[k])) / 2).tolist() for k in a}
def developpe(i, src):
    t = i / IPS; img, z = SU(i); h, l = z.shape; e = h / 1280; K = camera_de(src, i); cam = Cam(K['o'], K['v'], K['f'], l, h, K['r']); p = PLANS[K['plan']]; tm = monde(t); vit = (.55 if K['plan'] in (4, 5) else 1.) if 'fin' in p else entre_v(t - p['choc']); C = np.array([K['x'], -.02, K['z']]); ciel = z > 5000
    zz = np.where(ciel, 400, z); img = np.where(ciel[..., None], img * .8, brume(img, zz, (.155, .066, .056), 150, maxi=.75)); img = brume(img, np.minimum(zz, 60), (.13, .065, .058), 70, cam=cam, base=0, haut=1.2, maxi=.4)
    for j in range(len(FEUX)):
        P, V, x = flammes(tm, j); co = np.stack([11 * (1 - x * .35), 5.2 * (1 - x) ** 1.15 + .5, 1.5 * (1 - x) ** 3 + .04], 1); d = max(1., np.linalg.norm(cam.o - np.array([FEUX[j][0], FEUX[j][1], 1.4]))); img = grains(img, z, cam, P, V, .050 * (1 - x * .75), co, alpha=.50 * np.clip(1.15 - x, 0, 1), dt=1 / 60, flou=max(.5, .010 * cam.k / d))
    P, V, x = braises(tm); img = grains(img, z, cam, P, V, .0075, np.array([[16, 5.5, 1.2]]) * (1 - x[:, None] * .7), alpha=np.clip(1 - x, 0, 1), dt=max(vit, .35) / 30, pas=9, flou=.85 * e)
    P, V, x = eclabousse(tm, o=cam.o[:2] * .5); img = grains(img, z, cam, P, V, .0042, lueur(P) * .8, alpha=.42 * np.clip(1.2 - x, 0, 1) * np.clip(np.sin(P[:, 0] * 91.7) * 1.4 + .6, .1, 1), dt=max(vit, .3) / 40, pas=7, flou=.95 * e)
    P, V, u = averse(tm, cam); img = grains(img, z, cam, P, V, (.0030 + .0009 * (1 - vit)) * (u > .45 * (1 - vit)), lueur(P) * (1.0 + .5 * (1 - vit)), alpha=.62, dt=max(vit, .22) / 34, pas=60, flou=.62 * e)
    x = tm - monde(p['choc'])
    if t >= p['choc'] and t < p['b'] and 'fin' not in p:
        P, V, u = gerbe(x + (t - p['choc']) * .10, C, 2600, .8, 6.5, 2.2, 30 + K['plan']); img = grains(img, z + .25, cam, P, V, .0026 + .0030 * u ** 3, lueur(P) * .8 + np.array([1.6, .9, .4]) * math.exp(-(t - p['choc']) * 4), alpha=.9 * max(0, 1 - x / .9), dt=max(vit, .22) / 40, pas=26, flou=.62 * e)
        xs = x + (t - p['choc']) * .16; P, V, u = gerbe(xs, C, 560, 1.2, 16., 3.0, 50 + K['plan'], ((-1) ** K['plan'] * .9, -.35, .9)); vie = .05 + .50 * u ** 2; f = np.clip(1 - xs / vie, 0, 1); img = grains(img, z + .3, cam, P, V, .0034, np.stack([52 * f ** .6, 25 * f ** 1.3, 7.5 * f ** 2.4], 1), alpha=(f > 0) * 1.5, dt=max(vit, .30) / 30, pas=70, flou=.55 * e)
        xy = cam.voit(C[None]); X, Y = float(xy[0][0]), float(xy[1][0]); yy, xx = np.mgrid[0:h, 0:l]; r2 = ((xx - X) ** 2 + (yy - Y) ** 2) / h ** 2; ec = math.exp(-(t - p['choc']) * 13); img = img + (np.exp(-r2 * 9000) * 40 + np.exp(-r2 * 420) * 1.1)[..., None] * np.array([1., .70, .40]) * ec
    return img, t, e
def etalonne(img, e): return film(deborde(img, 1.2, .10, tuple(max(.6, q * e) for q in (3, 9, 28, 70))), .62, 1.48, 1.12, (.90, 1.0, 1.06), (1.05, 1.0, .93))
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(pathlib.Path(f'{src}/{j:04d}.exr').exists() for j in (i, i - 1)): continue
        SU = SU or Suite(src); img, t, e = developpe(i, src); x = etalonne(img, e); x = tirage(x, i) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
