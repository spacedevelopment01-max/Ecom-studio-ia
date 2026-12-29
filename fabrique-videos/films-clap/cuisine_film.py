"""Film 10 : l'assemblage. Les flammes sous les poêles, la vapeur, la pluie d'étoiles de la voix, les bulles de la vaisselle."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
from effets import *
import cuisine_plans as SP
B = pathlib.Path(os.environ['BANC']); T = SP.T; G = T.G; _P = {}; _K = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def flamme(C, cam, q, large, haut, t, force=1.0, bleu=False):
    """une vraie flamme : du bruit qui monte, effilé vers le haut ; q = son pied dans la scène"""
    if 'n' not in _K: _K['n'] = [bruit2(512, 5, g) for g in (3, 8)]
    x, y, z = cam.voir(q); w, h = int(large * cam.F / z), int(haut * cam.F / z)
    if h < 8: return
    X0, X1, Y0, Y1 = max(0, int(x - w)), min(L, int(x + w)), max(0, int(y - h)), min(H, int(y + h * .06))
    if X1 - X0 < 4 or Y1 - Y0 < 4: return
    Y, X = np.mgrid[Y0:Y1, X0:X1].astype(f32); v = (y - Y) / h; a = (X - x) / w; lit = lambda k, e, vit: cv2.remap(_K['n'][k], ((a * w / h * e + .5) * 300 + q[0] * 40) % 511, ((-v * e - t * vit) * 300 + q[1] * 60) % 511, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    b = lit(0, .55, .9); c = lit(1, 1.2, 1.5); a2 = a + (b - .5) * 1.1 * np.clip(v, 0, 1); prof = np.clip(1 - np.abs(a2) / np.maximum(.04, .62 * (1 - np.clip(v, 0, 1)) ** .7), 0, 1); d = np.clip(prof * 1.5 - (1 - c) * (.35 + 1.0 * np.clip(v, 0, 1)), 0, 1) * np.clip((v + .06) / .10, 0, 1); d = cv2.GaussianBlur(d, (0, 0), 1.6)[..., None]
    co = (np.array([.10, .42, 1.5], f32) * d ** .8 + np.array([.18, .85, .9], f32) * d ** 2.2 + np.array([.5, .6, .4], f32) * d ** 5) if not bleu else (np.array([1.5, .45, .10], f32) * d + np.array([.8, .5, .3], f32) * d ** 3); C[Y0:Y1, X0:X1] += co * 1.5 * force
def feu(C, cam, q, r, haut, t):
    """la couronne d'un réchaud : une rangée serrée de flammes, bleues au pied, orange en haut"""
    for j in range(9): d = -1 + j / 4; h = haut * (1.0 - .35 * d * d) * (.80 + .30 * math.sin(t * 7 + j * 2.4) + .14 * math.sin(t * 13 + j * 5)); y = q[1] + .55 * r * (1 - math.sqrt(max(0, 1 - d * d))); flamme(C, cam, (q[0] + r * d, y, q[2]), .40 * r, h, t + j * .37, .55); flamme(C, cam, (q[0] + r * d, y, q[2]), .30 * r, h * .42, t * 1.3 + j * .7, .55, True)
def vapeur(C, cam, t, q, n=6, haut=2.2, force=.22, l=.5):
    P = []
    for j in range(n): u = (t * .42 + j / n) % 1; P.append(((q[0] + l * math.sin(j * 2.3) * (.4 + u) + .15 * math.sin(t * 1.3 + j), q[1], q[2] + haut * u), .35 + 1.0 * u, force * math.sin(math.pi * u), j + t * .3, j % 5, (.95, .96, 1.0), (.75, .77, .82)))
    fumee(C, cam, P)
def eclats(C, cam, t, src, dst, n, graine=2, dur=.75):
    """la pincée de voix : des étoiles dorées et roses qui tombent dans la poêle"""
    r = random.Random(graine); P = []
    for j in range(n):
        d, vx, vy, s0 = r.random(), r.uniform(-.65, .65), r.uniform(-.3, .3), r.uniform(.6, 1.3); u = (t / dur + d) % 1; x, y, z = cam.voir((src[0] + (dst[0] - src[0]) * u + vx * u, src[1] + vy * u, src[2] + (dst[2] - src[2]) * u * u)); s = s0 * (1 + .6 * math.sin(t * 22 + j * 3)) * math.sin(math.pi * min(1, u * 1.1)) ** .4; c = ((.16, .72, 1.5), (.9, .35, 1.4), (1.3, 1.1, .9))[j % 3]; P.append((x, y, 4.2 * s + 1.0, 1.0, c))
        if j % 3 == 0: k = int(9 * s); P += [(x + e, y, 1.6, .7, c) for e in range(-k, k + 1, 3)] + [(x, y + e, 1.6, .7, c) for e in range(-k, k + 1, 3)]
    points(C, P, .7)
def poivre(C, cam, t, n=46):
    """les grains de poivre qui tombent du moulin, avec le flou de leur chute, tracés au-dessus de l'image 3D"""
    r = random.Random(4); g = [(r.uniform(.016, .032), r.uniform(-.75, .75), r.uniform(-.7, .25), r.uniform(0, .6)) for _ in range(n)]; m = np.zeros((H, L), f32); N = 5
    for j in range(N):
        z = np.zeros((H, L), np.uint8)
        for e, x, y, d in g: s = (t + d * 1.6) % .62 + (j / (N - 1) - 1) / 70; (X, Y, Z) = cam.voir((-.10 + x * (.25 + s), -.55 + y, max(.24, 3.05 - 1.0 * s - 7.0 * s * s))); s > 0 and cv2.circle(z, (int(X * 16), int(Y * 16)), int(16 * e * cam.F / Z), 255, -1, cv2.LINE_AA, 4)
        m += z.astype(f32) / 255 / N
    m = m[..., None]; C *= 1 - m; C += m * np.array([.012, .014, .018], f32)
def sous_cloche(cam, t):
    """là où la cloche passe devant l'écran : la vidéo ne se voit pas au travers"""
    k = lisse((t - SP.LEVE) / .42); a = math.radians(24 * k); q0 = np.array([.9 * k * k, .2, .12 + 7.2 * k]); n = np.array([math.sin(a), 0, math.cos(a)])
    def anneau(r, z): return np.array([cam.voir(q0 + np.array([x * math.cos(a) + z * math.sin(a), y, -x * math.sin(a) + z * math.cos(a)]))[:2] for x, y in ((r * math.cos(b), r * math.sin(b)) for b in np.linspace(0, 2 * math.pi, 65)[:-1])])
    R_ = [anneau(r, z) for r, z in ((2.06, .0), (1.98, .12), (1.94, 1.9), (1.80, 2.9), (1.46, 3.75), (.95, 4.35), (.40, 4.62))]; m = np.zeros((H, L), np.uint8); f = lambda P, v: cv2.fillConvexPoly(m, np.round(cv2.convexHull(P.astype(f32))[:, 0] * 16).astype(np.int32), v, cv2.LINE_AA, 4)
    f(np.concatenate(R_), 255)
    if float((np.array(cam.p) - q0) @ n) < 0: f(R_[0], 0)   # vue d'en dessous : on voit par l'ouverture
    return m.astype(f32)[..., None] / 255
def bulles(C, cam, t, n, g=5):
    """des bulles de savon"""
    r = random.Random(g)
    for j in range(n):
        x0, y0, v, s, d = r.uniform(-3.4, 3.4), r.uniform(-2.6, 1.0), r.uniform(.5, 1.1), r.uniform(.10, .30), r.uniform(0, 8); z0 = (d + v * t) % 8; x, y, z = cam.voir((x0 + .25 * math.sin(t * 1.4 + j), y0, z0)); R_ = s * cam.F / z
        if not (R_ < x < L - R_ and R_ < y < H - R_) or R_ < 4: continue
        X0, Y0 = int(x - R_ - 2), int(y - R_ - 2); m = int(2 * R_ + 5); Y, X = np.mgrid[Y0:Y0 + m, X0:X0 + m].astype(f32); X0_, Y0_ = max(0, X0), max(0, Y0); X1_, Y1_ = min(L, X0 + m), min(H, Y0 + m); a, b = (X - x) / R_, (Y - y) / R_; q = np.sqrt(a * a + b * b); an = np.arctan2(b, a) + t * .4 + j; bord = np.clip(1 - np.abs(q - .95) / .06, 0, 1) + .35 * np.clip((q - .6) / .4, 0, 1) * (q < 1); co = np.stack([.75 + .35 * np.sin(an * 2 + 1), .72 + .25 * np.sin(an * 2 + 3), .80 + .35 * np.sin(an * 2 + 5)], -1); ref = np.exp(-(((a + .38) / .16) ** 2 + ((b + .42) / .11) ** 2)) + .5 * np.exp(-(((a - .42) / .08) ** 2 + ((b - .45) / .06) ** 2)); K = (co * (bord * .55)[..., None] + ref[..., None] * 1.1) * (q < 1.03)[..., None]; C[Y0_:Y1_, X0_:X1_] += K[Y0_ - Y0:Y1_ - Y0, X0_ - X0:X1_ - X0]
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); C = np.zeros((H, L, 3), f32) + np.array([.05, .05, .05], f32); expo, sat, tein, seuil = 1.06, 1.10, (1.03, 1.0, .97), 1.05
    if n == 'pret': m_ = sous_cloche(cam, t); a = a * m_ + (1 - m_) * e.pose(a, k, [('film', T.film(t) if hasattr(T, 'film') else video(t), 1.0, 0)], .05)
    if n in ('chef', 'vaisselle'): a = e.pose(a, k, [('portable', DS.yeux((.35 * math.sin(t * 2.1), .05), clin(t, 1.2, 2.9), 'content' if n == 'vaisselle' or t > SP.MONTRE + .4 else 'faim'), 1.4, 0)], .04)
    if n == 'chef':
        sur(C, a); al = a[..., 3:] if a.shape[-1] == 4 else None
        for s in (-1, 1): feu(C, cam, (s * 2.55, .42, .40), 1.25, 1.25, t + s)
        for s in (-1, 1): vapeur(C, cam, t + s, (s * 2.55, .8, 1.4), 4, 2.4, .12)
    else: sur(C, a)
    if n == 'releve': poivre(C, cam, t)
    if n == 'passe': vapeur(C, cam, t, (-3.6, 2.5, .4), 6, 3.5, .22, 1.0)
    if n == 'fraiche': vapeur(C, cam, t * .7, (0, -1.6, .55), 8, .7, .20, 1.7)
    if n == 'pincee':
        feu(C, cam, (0, -1.0, .34), 1.55, 1.15, t); vapeur(C, cam, t, (0, .1, 1.1), 7, 2.6, .20, .8); q = math.sin(t * 19); eclats(C, cam, t, (-.25 + .1 * q, -.25, 3.55), (-.1, 0, 1.15), 110)
    if n == 'pret': k_ = max(0, t - SP.LEVE); vapeur(C, cam, t + 1, (0, -.4, .5), 8, 3.6, .30 * max(0, 1 - k_ / 1.6), 1.6); flash = math.exp(-k_ * 5) * (k_ > 0); C *= 1 + .35 * flash
    if n == 'vaisselle':
        bulles(C, cam, t, 34)
    C = lueur(C, seuil, .07, 80); return pellicule(C, i, expo, 1.12, sat, tein, .25)
def video(t):
    if 'v' not in _K: _K['v'] = sorted(pathlib.Path(os.environ['FILM']).glob('*.jpg'))
    return cv2.imread(str(_K['v'][int(t * 30) % len(_K['v'])]))
ST = SousTitres(T.mots()); PL = Plaque(395)
_V = (1 - np.clip((np.arange(H, dtype=f32) - 540) / 130, 0, 1))[:, None, None]; _V = _V * _V * (3 - 2 * _V)
def dessus(im, t):
    if G['addition'] <= t < G['vaisselle']:   # la signature : le haut du mur s'assombrit derrière elle, pour qu'elle se lise
        d = T(5, 'Une'); k = min(1, max(0, (t - d) / .30)); im = np.clip(im.astype(f32) * (1 - .66 * k * _V), 0, 255).astype(im.dtype) if k > 0 else im; im = PL(im, t, d)
    return ST(im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
