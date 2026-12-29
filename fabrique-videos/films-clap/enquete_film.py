"""Film 7 : l'assemblage. La pluie, le gyrophare, les flashs du photographe, le battement plat, le soleil derrière la porte."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
from effets import *
import enquete_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _P = {}; _K = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def battement(t):
    """l'écran de la chaîne : le cœur ne bat plus"""
    im = Image.new('RGB', (540, 1096), '#07101c'); d = ImageDraw.Draw(im); [d.line([(0, y), (540, y)], fill='#0f2436', width=2) for y in range(40, 1096, 60)]; [d.line([(x, 0), (x, 1096)], fill='#0f2436', width=2) for x in range(30, 540, 60)]; d.text((270, 170), 'MA CHAÎNE', font=police(66), fill='#dfe9f5', anchor='mm'); P = []
    for x in range(0, 541, 4):
        s = x - (t * 520) % 620; P.append((x, 520 - (150 * math.exp(-((x - 120) / 9) ** 2) - 90 * math.exp(-((x - 145) / 10) ** 2)) * max(0, 1 - t / .45)))
    d.line(P, fill='#ff4b55', width=10, joint='curve'); x = (t * 520) % 620; d.ellipse([x - 12, 508, x + 12, 532], fill='#ffffff'); a = int(255 * (.55 + .45 * math.cos(t * 9))); d.text((270, 760), '0 VIDÉO', font=police(104), fill=(255, 75 + a // 8, 85 + a // 8), anchor='mm'); d.text((270, 870), 'CE MOIS-CI', font=police(54), fill='#8fa4bd', anchor='mm'); return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
def flash(t, *I): return sum(math.exp(-(t - i) * 13) for i in I if t >= i)
def ombres(C, cam, t, q): pass
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); C = np.zeros((H, L, 3), f32) + np.array([.018, .010, .007], f32); expo, sat, tein, seuil = 1.25, 1.06, (1.0, 1.0, 1.0), 1.0
    if n == 'scene': a = e.pose(a, k, [('film', battement(t), 1.0, 0)], .05); sur(C, a); pluie(C, G[n] + t, 230, .30); tein = (.96, 1.0, 1.06); expo = 1.35
    elif n in ('rang', 's1', 's2', 's3'):
        sur(C, a); q = {'rang': .02, 's1': T(1, 'montage') - G['s1'] + .12, 's2': T(2, 'la') - G['s2'] + .04, 's3': T(3, 'la') - G['s3'] + .06}[n]; C *= 1 + 1.5 * flash(t, q); C += .10 * flash(t, q); tein = (1.03, 1.0, .95); expo = 1.12
        if n == 's2':   # un petit court-circuit
            for j in range(9):
                u = (t * 1.3 + j / 9) % 1; r = random.Random(j + int(t * 1.3 + j / 9) * 13); x, y, z = cam.voir((r.uniform(-.7, .7) * u * 1.6, -1.2, 1.15 - .5 * u * u + .5 * u)); points(C, [(x, y, 3.4 * (1 - u) + .8, 5 * (1 - u), (.5, 1.1, 1.7))])
            P = []; [P.append(((.25 * math.sin(j * 2 + t), -.4, 4.35 + 1.7 * ((t * .35 + j / 7) % 1)), .35 + .5 * ((t * .35 + j / 7) % 1), .26 * math.sin(math.pi * ((t * .35 + j / 7) % 1)), j + t * .5, j, (.34, .31, .30), (.16, .15, .15))) for j in range(7)]; fumee(C, cam, P)
        if n == 's3':   # il ronfle
            for j in range(3): u = (t * .55 + j / 3) % 1; x, y, z = cam.voir((4.85 + .9 * u + .15 * math.sin(u * 7), -.4, 4.0 + 1.5 * u)); s = int(70 + 90 * u); im = Image.new('RGBA', (240, 240), (0, 0, 0, 0)); ImageDraw.Draw(im).text((120, 120), 'Z', font=police(s), fill='#ffffff', anchor='mm', stroke_width=8, stroke_fill='#2b1a66'); pose2d_lin(C, im.rotate(-12 + 10 * math.sin(u * 5), Image.BICUBIC), x, y, math.sin(math.pi * u) ** .6)
    elif n in ('resolu', 'paie', 'preuves'):
        if n != 'preuves':
            q = t - SP.PAR if n == 'resolu' else 9; im = (DS.yeux((-.7 + 1.4 * borne((t - .05) / max(.3, SP.PAR - .15)), .1), clin(t, .95), 'faim') if q < 0 else DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-q * 9)))) if n == 'resolu' else DS.yeux((0, 0), 1, 'content'); a = e.pose(a, k, [('portable', im, 1.4, 0)], .03)
        sur(C, a); expo = 1.30; tein = (1.03, 1.0, .97)
        if n == 'resolu': grossir(C, cam, c, t)
    else:
        S_ = _K.get('c') or _K.setdefault('c', Ciel(CIEUX / 'spiaggia_di_mondello_4k.hdr', SP.REGARD, 1.0)); C[:] = S_.vu(cam, 2) * 1.0 + .01; sur(C, a); k_ = lisse((t - SP.OUVRE) / .8); C += np.array([.55, .66, .75], f32) * .022 * k_; expo = 1.0 + .12 * k_; tein = (1.05, 1.0, .94); sat = 1.12
    C = lueur(C, seuil, .10, 90); return pellicule(C, i, expo, 1.16, sat, tein, .40 if n != 'libre' else .25)
def grossir(C, cam, c, t):
    """dans la loupe, l'œil devient énorme"""
    x, y, z = cam.voir(SP.lentille(t)); r = .545 * cam.F / z; x0, x1, y0, y1 = int(max(0, x - r)), int(min(L, x + r)), int(max(0, y - r)), int(min(H, y + r))
    if x1 - x0 < 8 or y1 - y0 < 8: return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(f32); d = np.sqrt((X - x) ** 2 + (Y - y) ** 2) / r; q = .50 + .28 * d ** 3; V = cv2.remap(C, x + (X - x) * q, y + (Y - y) * q, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); m = np.clip((1 - d) * r / 3, 0, 1)[..., None]; C[y0:y1, x0:x1] = C[y0:y1, x0:x1] * (1 - m) + V * m * (1 + .06 * d[..., None])
def pose2d_lin(C, im, x, y, al):
    a = np.asarray(im).astype(f32) / 255; h, w = a.shape[:2]; x0, y0 = int(x - w / 2), int(y - h / 2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(L, x0 + w), min(H, y0 + h)
    if X1 <= X0 or Y1 <= Y0: return
    p = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; m = p[..., 3:] * al; C[Y0:Y1, X0:X1] = C[Y0:Y1, X0:X1] * (1 - m) + p[..., 2::-1] ** 2.2 * .9 * m
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(5, 'il')) if t >= G['paie'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
