"""Film 8 : l'assemblage. Le ciel, la chaleur qui tremble, le brouillard, la pluie de vidéos."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
from effets import *
import meteo_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _P = {}; _K = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def zzz(C, cam, t, x0, y0, z0):
    for j in range(3): u = (t * .55 + j / 3) % 1; x, y, z = cam.voir((x0 + .9 * u + .15 * math.sin(u * 7), y0, z0 + 1.5 * u)); im = Image.new('RGBA', (240, 240), (0, 0, 0, 0)); ImageDraw.Draw(im).text((120, 120), 'Z', font=police(int(60 + 80 * u)), fill='#ffffff', anchor='mm', stroke_width=8, stroke_fill='#2b1a66'); dessin(C, im.rotate(-12 + 10 * math.sin(u * 5), Image.BICUBIC), x, y, math.sin(math.pi * u) ** .6)
def dessin(C, im, x, y, al):
    a = np.asarray(im).astype(f32) / 255; h, w = a.shape[:2]; x0, y0 = int(x - w / 2), int(y - h / 2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(L, x0 + w), min(H, y0 + h)
    if X1 > X0 and Y1 > Y0: p = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; m = p[..., 3:] * al; C[Y0:Y1, X0:X1] = C[Y0:Y1, X0:X1] * (1 - m) + p[..., 2::-1] ** 2.2 * .9 * m
def chaleur(C, t, force):
    """l'air qui tremble au-dessus du sable"""
    Y, X = np.mgrid[0:H, 0:L].astype(f32); k = np.clip((Y - 500) / 500, 0, 1) * np.clip((1500 - Y) / 400, 0, 1); d = force * k * (np.sin(Y / 17 + t * 9 + np.sin(X / 60 + t * 3)) + .6 * np.sin(Y / 9 - t * 13 + X / 90)); return cv2.remap(C, X + d, Y + .4 * d, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def brume(C, cam, t, n, force, z0, z1, g):
    r = random.Random(g); P = []
    for j in range(n): x, y, z, s, v = r.uniform(-7, 7), r.uniform(-2.2, 1.8), r.uniform(z0, z1), r.uniform(1.6, 3.0), r.uniform(.25, .7); P.append((((x + v * t + 7) % 14 - 7, y, z), s, force * r.uniform(.6, 1.0) * min(1, (7 - abs((x + v * t + 7) % 14 - 7)) / 1.5), j + t * .08, j % 5, (.92, .90, .88), (.70, .66, .62)))
    fumee(C, cam, P)
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); expo, sat, tein, seuil = 1.02, 1.12, (1.0, 1.0, 1.0), 1.3
    S_ = _K.get('c') or _K.setdefault('c', Ciel(CIEUX / 'kloofendal_48d_partly_cloudy_puresky_4k.hdr', SP.REGARD, 1.0)); C = S_.vu(cam, 3) * 1.12; Y = np.arange(H, dtype=f32)[:, None, None]; hz = H / 2 + cam.F * cam.f[2] / max(.2, math.hypot(cam.f[0], cam.f[1])); q = np.clip((Y - hz) / 700, 0, 1) * .62; C = C * (1 - q) + np.array([1.0, .66, .40], f32) * .85 * q
    if n == 'lundi': C *= np.array([.80, .96, 1.12], f32); tein = (1.10, 1.0, .88); expo = 1.08
    if n == 'mercredi': g = C.mean(-1, keepdims=True); C = C * .25 + g * .75; sat = .92; brume(C, cam, t, 10, .55, -2, 6, 3)
    if n == 'dimanche': C *= np.array([1.12, .92, 1.02], f32); tein = (1.03, .98, 1.05)
    if n in ('clap', 'arc', 'paie', 'pluie'):
        im = {'clap': lambda: DS.yeux((0, .05), clin(t, .95), 'content' if .45 < t < 1.4 else 'faim'), 'arc': lambda: DS.yeux((0, -.25), clin(t, 1.3), 'faim'), 'paie': lambda: DS.yeux((0, 0), 1, 'content'), 'pluie': lambda: DS.yeux((.25 * math.sin(t * 2.2), -.4), clin(t, .7, 2.0), 'faim' if t > SP.TOMBE + .35 else 'faim')}[n]()
        a = e.pose(a, k, [('portable', im, 1.5, 0)], .04)
    sur(C, a)
    if n == 'lundi': C = chaleur(C, t, 2.6); brume(C, cam, t, 0, 0, 0, 1, 1)
    if n == 'mercredi': brume(C, cam, t, 14, .52, -.6, 3.4, 7)
    if n == 'dimanche': zzz(C, cam, t, .25, -.4, 4.3)
    if n == 'pluie' and t > SP.TOMBE: pluie(C, t, 120, .22 * min(1, (t - SP.TOMBE) / .3), .02)
    C = lueur(C, seuil, .06, 80); return pellicule(C, i, expo, 1.12, sat, tein, .22)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(5, 'il')) if G['paie'] <= t < G['pluie'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
