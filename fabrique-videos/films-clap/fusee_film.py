"""Film 5 : l'assemblage. Les étoiles, les voyants, le compte à rebours, le feu, la fumée éclairée, la Terre vue d'en haut."""
import os, random, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
import fusee_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _L = {}
VERT, ROUGE = np.array([.45, 2.2, .55], f32), np.array([.12, .14, 2.4], f32)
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
def flamme(C, cam, base, l, t, force=1.0, sens=(0, 0, -1), r=.34):
    """le jet : un cœur blanc, puis jaune, puis orange, qui tremble"""
    s = np.array(sens, float); a = cam.voir(base); b = cam.voir(np.array(base) + s * l); q = cam.voir(np.array(base) + cam.r * r); w = max(1.0, abs(q[0] - a[0])); d = np.array([b[0] - a[0], b[1] - a[1]]); n = np.linalg.norm(d)
    if n < 2 or a[2] < .3: return
    d /= n; m = w * 5; x0, x1, y0, y1 = int(max(0, min(a[0], b[0]) - m)), int(min(L, max(a[0], b[0]) + m)), int(max(0, min(a[1], b[1]) - m)), int(min(H, max(a[1], b[1]) + m))
    if x1 <= x0 or y1 <= y0: return
    Y, X = np.mgrid[y0:y1:2, x0:x1:2].astype(f32); u = ((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / n; v = (-(X - a[0]) * d[1] + (Y - a[1]) * d[0]) / w; v += .10 * np.sin(u * 9 - t * 70) * u + .07 * np.sin(u * 23 - t * 110) * u; la = .62 + 1.05 * np.clip(u, 0, 1) ** .7 - 1.1 * np.clip(u, 0, 1) ** 3; o = np.clip(u * 30 + 1, 0, 1) * np.clip(1.12 - u, 0, 1) ** .8; e = np.exp(-(v / np.maximum(.08, la)) ** 2 * 1.7) * o; k = np.exp(-(v / np.maximum(.05, la * .50)) ** 2 * 2) * o * np.clip(1.05 - u * 1.25, 0, 1); I = e[..., None] * np.array([.10, 1.0, 3.6], f32) * 1.5 + k[..., None] * np.array([3.2, 5.6, 7.5], f32); C[y0:y1, x0:x1] += cv2.resize(I, (x1 - x0, y1 - y0)) * force * (.9 + .1 * math.sin(t * 83))
def voyant(C, q, c, force=1.0):
    if q is None or q[:, 2].min() < .1: return
    p = q[:, :2].mean(0); r = max(2.0, float(np.linalg.norm(q[0, :2] - q[2, :2])) / 2.83); x0, y0, x1, y1 = (int(v) for v in (max(0, p[0] - 14 * r), max(0, p[1] - 14 * r), min(L, p[0] + 14 * r), min(H, p[1] + 14 * r)))
    if x1 <= x0 or y1 <= y0: return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(f32); d = np.hypot(X - p[0], Y - p[1]) / r; C[y0:y1, x0:x1] += (np.clip(1.15 - d, 0, 1) * 3.0 + np.exp(-d / 1.6) * .45 + np.exp(-d / 5) * .08 * np.clip(1 - d / 13, 0, 1))[..., None] * c * force + (np.clip(.6 - d, 0, 1) * 1.8)[..., None] * force
def chiffre(n, F_, t):
    """le compte à rebours, en très grand sur la vidéo qui attend"""
    im = Image.fromarray(cv2.cvtColor(cv2.resize(F_, (540, 960)), cv2.COLOR_BGR2RGB)).point(lambda v: int(v * .30)); d = ImageDraw.Draw(im); q = 1 + .35 * math.exp(-t * 14); d.text((270, 470), str(n), font=police(int(640 * q)), fill='#ffd21f', anchor='mm', stroke_width=10, stroke_fill='#10142e'); d.arc([30, 230, 510, 710], -90, -90 + 360 * max(0, 1 - t / .6), fill='#ffffff', width=14); return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
def mur(C, cam, t):
    """au fond du poste : des écrans de contrôle, flous"""
    r = random.Random(7); im = np.zeros((H // 4, L // 4, 3), f32)
    for i in range(6):
        for j in range(5):
            P = [cam.voir((-7.5 + i * 3 + a, 9, .4 + j * 2.0 + b)) for a, b in ((0, 1.6), (2.6, 1.6), (2.6, 0), (0, 0))]; c = [(.55, .20, .05), (.35, .30, .06), (.10, .30, .50), (.12, .35, .10)][r.randrange(4)]; f = .55 + .45 * math.sin(t * r.uniform(1, 4) + i * j); cv2.fillConvexPoly(im, np.array([p[:2] for p in P]).astype(np.int32) // 4, tuple(float(v * f) for v in c), cv2.LINE_AA)
    C += cv2.resize(cv2.GaussianBlur(im, (0, 0), 7), (L, H)) * .75
def terre(C, cam, t):
    """le bord de la Terre, son air bleu, ses villes allumées"""
    if 't' not in _L:
        n = 1500; w = bruit2(n, 7, 3); w2 = bruit2(n, 8, 9); t_ = np.clip((w - .50) * 9, 0, 1); v = (np.random.default_rng(4).random((n, n)) > .9965).astype(f32) * t_ * np.clip((w2 - .45) * 5, 0, 1); v = cv2.GaussianBlur(v, (0, 0), 1.1) * 7 + cv2.GaussianBlur(v, (0, 0), 6) * 14; nu = np.clip((bruit2(n, 8, 21) - .52) * 3.2, 0, 1); _L['t'] = np.stack([.060 + .02 * t_, .022 + .018 * t_, .008 + .010 * t_], 2) * (1 - nu[..., None] * .5) + nu[..., None] * np.array([.17, .105, .075], f32) + v[..., None] * np.array([.18, .55, 1.0], f32)
    R_, cx, cy = 2300.0, 540 - 60 * t, 1190 + 2300 - 26 * t; Y, X = np.mgrid[0:H:2, 0:L:2].astype(f32); d = np.hypot(X - cx, Y - cy); z = np.sqrt(np.maximum(0, R_ * R_ - d * d)); u = (X - cx) * (1500 / 2600) * (R_ / np.maximum(300, z)) ** .35 + 750 + 14 * t; v = (Y - cy + R_) * 1.35 * (1 + .55 * (1 - z / R_)) + 60; s = cv2.remap(_L['t'].astype(f32), u.astype(f32) % 1499, v.astype(f32) % 1499, cv2.INTER_LINEAR); m = np.clip((R_ - d) / 3 + .5, 0, 1)[..., None]; h = d - R_; air = np.where(h > 0, np.exp(-h / 34), np.exp(h / 120))[..., None]; so = .35 + .65 * np.clip((X - 80) / 900, 0, 1)[..., None]; I = s * m + air * np.array([2.3, 1.05, .30], f32) * so * .75 + (np.exp(-np.abs(h) / 7))[..., None] * np.array([2.0, 1.5, .9], f32) * so * .7; M_ = cv2.resize(m, (L, H))[..., None]; C *= 1 - M_; C += cv2.resize(I, (L, H))
_P = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
ciel = lambda: _L.get('c') or _L.setdefault('c', Ciel(CIEUX / 'rogland_clear_night_4k.hdr', 0, 1.0))
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
FROID, SOL = (.62, .52, .46), (.10, .075, .06)
def panache(t, f, sol=1.0):
    """la vapeur avant le départ, puis le grand nuage du décollage ; f = le temps depuis l'allumage"""
    P = []; r = random.Random(3)
    for i in range(26):   # la vapeur froide, au pied
        u = (t * .22 + i / 26) % 1; a = i * 2.4; P.append(((math.cos(a) * (1.6 + 3.2 * u), math.sin(a) * (1.2 + 2.2 * u) - .4, .5 + 1.7 * u), .7 + 1.5 * u, .42 * min(1, u * 5) * (1 - u), a + t * .3, i, FROID, (.20, .16, .14)))
    if f > 0:
        for i in range(90):
            n = r.uniform(0, .95); a = r.uniform(0, 6.283); v = r.uniform(5, 15); q = f - n
            if q <= 0: continue
            d = v * (1 - math.exp(-q * 2.2)) / 1.6; e = math.exp(-q * 2.6); P.append(((math.cos(a) * (1 + d), math.sin(a) * (.8 + d * .9), .5 + r.uniform(0, 1.6) * q * 1.6), .9 + 3.0 * q ** .7, min(1, q * 9) * .95, a * 3 + q * .8, i, (.42 + .1 * e, .48 + .5 * e, .56 + 1.0 * e), (.08 + .12 * e, .26 + .95 * e, .60 + 2.7 * e)))
        for i in range(70):   # le nuage qui roule au sol, jusqu'à la caméra
            n = r.uniform(.05, .7); a = -math.pi / 2 + r.uniform(-1.25, 1.25); v = r.uniform(10, 26); q = f - n
            if q <= 0: continue
            d = v * (1 - math.exp(-q * 1.9)) / 1.9; e = math.exp(-q * 2.2); P.append(((math.cos(a) * (1 + d), math.sin(a) * (1.4 + d), .15 + .5 * q), 1.0 + 1.9 * q ** .8, min(1, q * 7) * .85 * max(0, min(1, (math.sin(a) * (1.4 + d) + 13.0) / 4)), a * 5 + q * .6, i + 7, (.40 + .1 * e, .45 + .4 * e, .52 + .8 * e), (.07 + .1 * e, .20 + .7 * e, .44 + 2.0 * e)))
    return P
def secoue(C, i, f):
    r = random.Random(i * 7 + 1); return cv2.warpAffine(C, np.array([[1, 0, r.uniform(-f, f)], [0, 1, r.uniform(-f, f)]], f32), (L, H), borderMode=cv2.BORDER_REFLECT) if f > .3 else C
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); expo, sat, tein = 1.25, 1.10, (1.02, 1.0, .99); film = _L.get('s') or _L.setdefault('s', DS.Suite(os.environ['FILM']))
    if n in ('pas', 'c5', 'c4', 'c3', 'c2', 'c1', 'feu'):
        q = ciel().vu(cam, min(10, cam.flou(200) * .5)); C = q ** 1.35 * np.array([1.15, .66, .46], f32) * .75 + np.array([.020, .010, .006], f32); cp = n[0] == 'c'; im = chiffre(int(n[1]), film(10), t) if cp else (film(10) if n == 'pas' else film(max(0, t - SP.DEPART) * 30)); a = e.pose(a, k, [('film', im, 1.15, 0)], .05); al = 0 if n != 'feu' else SP.altitude(t); fe = t - SP.DEPART if n == 'feu' else 0
        P = panache(G[n] + t, fe); der = [q for q in P if q[0][1] > .5]; dev = [q for q in P if q[0][1] <= .5]; fumee(C, cam, der)
        if n == 'feu' and fe > 0:
            C += min(1, fe * 6) * np.array([.04, .16, .42], f32) * .10; sur(C, a, 1.0)
            for x in (-1.60, -.55, .55, 1.60): flamme(C, cam, (x, 0, .85 + al), min(1, fe * 8) * (2.1 + .7 * min(3, al)), t + x, 1.0, r=.34)
        else: sur(C, a)
        fumee(C, cam, dev)
        if n == 'feu': C = secoue(C, i, 11 * min(1, max(0, fe) * 5)); expo = 1.25 - .18 * min(1, max(0, fe) * 4)
        if n == 'c1': C = secoue(C, i, 4 * t / SP.D['c1'])
    elif n == 'vol':
        C = ciel().vu(Camera(p, (v[0], v[1], v[2] + 6 + 3 * t), f, net, o), 3) ** 1.35 * np.array([1.15, .66, .46], f32) * .7; q = random.Random(2); P = []
        for j in range(16): z = 16 - ((j * 1.9 + t * 24) % 30); P.append(((q.uniform(-7, 7), q.uniform(5, 12), z), q.uniform(2.2, 4.0), .16, j * 1.7, j, (.55, .46, .40), (.16, .11, .08)))   # les nuages qu'on traverse
        for j in range(46): u = (j / 46 + t * 1.7) % 1; q = random.Random(j); a_ = q.uniform(0, 6.28); P.append(((math.cos(a_) * (.3 + 1.7 * u) - .45 - 1.0 * u, math.sin(a_) * (.3 + 1.7 * u), -1.7 - 7.5 * u), .8 + 2.2 * u, .9 * min(1, u * 6), a_ + t, j, (.58, .62, .70) if u > .4 else (.6, .95, 1.6), (.12, .20, .40) if u > .4 else (.2, 1.5, 3.6)))
        fumee(C, cam, P); im = film(max(0, t + .5) * 30); a = e.pose(a, k, [('film', im, 1.1, 0)], .05); [flamme(C, cam, (x + .02, 0, .25 - .09 * x), 3.0, t + x, 1.0, (-.09, 0, -1), .34) for x in (-1.60, -.55, .55, 1.60)]; sur(C, a); C = secoue(C, i, 5)
    elif n == 'espace':
        C = np.zeros((H, L, 3), f32) + np.array([.006, .003, .002], f32); q = random.Random(5); s = np.zeros((H, L), np.uint8)
        for j in range(260): cv2.circle(s, (int(q.uniform(0, L) * 8 - 60 * t), int(q.uniform(0, 1250) * 8)), int(q.choice((5, 6, 8, 12))), int(q.uniform(60, 255)), -1, cv2.LINE_AA, 3)
        C += s.astype(f32)[..., None] / 255 * .9; terre(C, cam, t); im = film((t + 3) * 30); a = e.pose(a, k, [('film', im, 1.1, 0)], .05); g = R_ = math.radians(9 - 5 * t / SP.D['espace']); [flamme(C, cam, (x * math.cos(g) - .1, 0, .15 + .12 * math.sin(t * 1.5) - x * math.sin(g)), .9, t + x, .55, (-math.sin(g), 0, -math.cos(g)), .26) for x in (-.55, .55)]; sur(C, a); expo = 1.2
    else:
        C = np.zeros((H, L, 3), f32) + np.array([.050, .022, .012], f32); mur(C, cam, t)
        if n == 'ecran': q = t - (T(2, 'Clap') - G[n]) + .04; im = DS.yeux((.5 * math.sin(t * 2.0), 0), clin(t, .5), 'faim') if q < 0 else DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-q * 9))) ; a = e.pose(a, k, [('portable', im, 1.4, 0)], .03)
        if n == 'base': a = e.pose(a, k, [('portable', DS.yeux((0, 0), 1, 'content'), 1.4, 0)], .03)
        sur(C, a)
        if n == 'console':
            for j, x in enumerate(SP.PRETS): v_ = t > x + .05; voyant(C, e.coins(f'led{j}', k), VERT if v_ else ROUGE, 1.0 + 1.6 * math.exp(-max(0, t - x - .05) * 9) * v_)
        if n == 'base':
            im = np.zeros((H // 4, L // 4), f32)
            for j in range(12):
                u = (t * .34 + j / 12) % 1; x, y, z = cam.voir((-1.05 + .16 * math.sin(u * 7 + j * 1.3), -1.35, 1.3 + 1.9 * u)); ra = 5 + 13 * u; gy, gx = np.mgrid[0:H // 4, 0:L // 4].astype(f32); im += np.exp(-(((gx - x / 4) / ra) ** 2 + ((gy - y / 4) / (ra * 1.7)) ** 2)) * .07 * math.sin(math.pi * u)
            C += cv2.resize(im, (L, H))[..., None] * np.array([.75, .62, .55], f32)
    C = lueur(C, 1.0, .10, 90); return pellicule(C, i, expo, 1.14, sat, tein, .34)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t):
    im = PL(im, t, T(6, 'Clap')) if t >= G['espace'] else im
    for n, w in zip(('c1', 'c2', 'c3', 'c4', 'c5'), ('Un', 'Deux', 'Trois', 'Quatre', 'Cinq')):   # dans le compte à rebours, le mot change pile avec le chiffre
        if G[n] - .017 <= t < G['feu'] - .017: return ST(im, T(4, w) + min(t - G[n] + .017, .6))
    return ST(im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
