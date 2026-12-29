"""Film 9 : l'assemblage. La poussière dans la lumière, les écrans, l'éclat de l'or."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
from effets import *
import musee_plans as SP
B = pathlib.Path(os.environ['BANC']); T = SP.T; G = T.G; _P = {}; _K = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def vieux_logiciel(t):
    """l'écran bombé du vieux logiciel : des pistes partout, un export qui n'avance pas"""
    im = Image.new('RGB', (840, 620), '#0b2417'); d = ImageDraw.Draw(im); r = random.Random(7); v = '#7dffa8'; d.rectangle([20, 20, 820, 600], outline='#2f7d4d', width=4); d.text((420, 74), 'EXPORT EN COURS…', font=police(52), fill=v, anchor='mm')
    for y in range(5):
        x = 50
        while x < 770: l = r.randint(40, 150); d.rounded_rectangle([x, 128 + y * 54, min(790, x + l), 168 + y * 54], 6, fill=('#1f7a48', '#2ea865', '#19603a')[r.randint(0, 2)]); x += l + 10
    x = 60 + (t * 130) % 720; d.line([(x, 118), (x, 398)], fill='#eaffef', width=5); d.rounded_rectangle([60, 440, 780, 486], 10, outline=v, width=4); d.rounded_rectangle([66, 446, 66 + int(706 * .03), 480], 6, fill=v); d.text((420, 536), 'TEMPS RESTANT : TOUTE LA NUIT', font=police(38), fill=v if int(t * 3) % 2 == 0 else '#2f7d4d', anchor='mm')
    for y in range(0, 620, 6): d.line([(0, y), (840, y)], fill='#071a10', width=2)
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
def poussiere(C, cam, t, n, c, g=5):
    r = random.Random(g); P = []
    for j in range(n):
        x, y, z = r.uniform(-4, 4), r.uniform(-8, 1), r.uniform(1, 9); x += .25 * math.sin(t * .6 + j); z = (z - .12 * t) % 9 + .5; X, Y, Z = cam.voir((x, y, z)); s = .35 + .65 * math.sin(t * 1.3 + j * 2.1) ** 2
        if Z > 1 and 0 < X < L and 0 < Y < H: P.append((X, Y, 14 / Z + .8, 1.0, tuple(k * s for k in c)))
    points(C, P)
def aiguilles(C, cam, t):
    """l'horloge qui s'emballe : les aiguilles sont tracées ici, avec le flou de leur course, au-dessus de l'image 3D"""
    c = np.array([3.35, 1.30, 7.1]); N = 7
    def forme(k, long, large):
        m = np.zeros((H, L), f32)
        for j in range(N):
            w = SP.heure(max(0, t + (j / (N - 1) - .5) / 110))[k]; a, b = np.array([math.sin(w), 0, math.cos(w)]), np.array([math.cos(w), 0, -math.sin(w)]) * large / 2
            q = np.array([cam.voir(c + p)[:2] for p in (b - a * .08, b + a * long, -b + a * long, -b - a * .08)]); z = np.zeros((H, L), np.uint8); cv2.fillPoly(z, [np.round(q * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m += z.astype(f32) / 255 / N
        return m
    for k, long, large, coul in ((0, .37, .062, (.015, .012, .012)), (1, .56, .040, (.035, .03, .62))):
        m = forme(k, long, large); o = cv2.GaussianBlur(np.roll(m, (7, 4), (0, 1)), (0, 0), 4)[..., None] * .35; C *= 1 - o; C *= 1 - m[..., None]; C += m[..., None] * np.array(coul, f32)
    x, y, _ = cam.voir(c); z = np.zeros((H, L), np.uint8); cv2.circle(z, (int(x * 16), int(y * 16)), int(9.5 * 16), 255, -1, cv2.LINE_AA, 4); m = z.astype(f32)[..., None] / 255; C *= 1 - m; C += m * np.array((.035, .03, .62), f32)
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); C = np.zeros((H, L, 3), f32) + np.array([.02, .012, .008], f32); expo, sat, tein, seuil = 1.30, 1.08, (1.02, 1.0, .97), 1.0
    if n == 'page' and int(round(k)) % 8 == 0: a = cv2.GaussianBlur(a, (0, 0), .38)   # l'image calculée a la même netteté que ses voisines : le cadre doré ne frémit pas
    if n == 'ordi': a = e.pose(a, k, [('visage', vieux_logiciel(t), 1.1, 0)], .08)
    if n in ('clap', 'paie'): a = e.pose(a, k, [('portable', DS.yeux((0, .05) if n == 'clap' else (0, 0), clin(t, 1.05) if t > SP.ARRIVE or n == 'paie' else 1, 'content' if n == 'paie' or t > .75 else 'faim'), 1.4, 0)], .04)
    sur(C, a)
    if n == 'page': aiguilles(C, cam, t)
    poussiere(C, cam, t, 60, (.10, .16, .22) if n != 'micro' else (.10, .08, .22))
    if n == 'clap' and t > SP.ARRIVE: u = t - SP.ARRIVE; C *= 1 + .8 * math.exp(-u * 9)
    if n == 'excuse':
        q = t - SP.MONTRE
        if q > 0: C *= 1 + .7 * math.exp(-q * 9)
        P = []; r = random.Random(8)
        for j in range(16):   # l'or qui brille
            s = max(0, math.sin(t * 2.6 + j * 1.7)) ** 10
            if q > .2 and s > .02: x, y, z = cam.voir((r.uniform(-1.1, 1.1), -.3, r.uniform(3.2, 4.4))); P += [(x + dx * d, y + dy * d, 2.6 - abs(d) * .08, 1.0, tuple(v * s * (1 - abs(d) / 24) ** 2 * .6 for v in (.55, .85, 1.1))) for d in range(-22, 23, 2) for dx, dy in ((1, 0), (0, 1))]
            else: r.random(); r.random()
        P and points(C, P)
    C = lueur(C, seuil, .09, 80); return pellicule(C, i, expo, 1.14, sat, tein, .35)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(5, 'il')) if G['paie'] <= t < G['excuse'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
