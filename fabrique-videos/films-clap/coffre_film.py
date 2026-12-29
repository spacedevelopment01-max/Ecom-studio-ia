"""Film 2 : l'assemblage. La 3D, puis les voyants, les rayons rouges, l'écran du complice, l'horloge qui s'affole, la lumière du salon."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
import coffre_plans as SP
B = pathlib.Path(os.environ['BANC']); T = SP.T; G = T.G
def lisere(C, a, b, coul, larg=2.2, halo=16, force=1.0):
    """un rayon de lumière dans la brume : un fil net et sa lueur"""
    p, q = np.array(a, f32), np.array(b, f32); d = q - p; n = np.linalg.norm(d); d /= n; k = 4; Y, X = np.mgrid[0:H // k, 0:L // k].astype(f32) * k; r = np.abs((X - p[0]) * d[1] - (Y - p[1]) * d[0]); s = (X - p[0]) * d[0] + (Y - p[1]) * d[1]; m = ((s > 0) & (s < n)).astype(f32); C += cv2.resize(np.exp(-r / halo) * m, (L, H))[..., None] * coul * .16 * force
    im = np.zeros((H, L), np.uint8); cv2.line(im, tuple(int(v * 16) for v in p), tuple(int(v * 16) for v in q), 255, max(1, int(round(larg))), cv2.LINE_AA, 4); C += (cv2.GaussianBlur(im, (0, 0), .9).astype(f32) / 255)[..., None] * coul * 1.5 * force
RAYONS = [((-15, -4, 9.2), (15, -4, -4.7)), ((-15, -5, -8.5), (15, -5, 7.7)), ((-15, -3.2, 4.7), (15, -3.2, -8.5)), ((-8.5, -4.5, 24), (6.5, -4.5, -21)), ((8.7, -6, 24), (-4.8, -6, -21))]
ROUGE = np.array([.06, .05, 1.0], f32); VERT = np.array([.28, 1.0, .12], f32)
def rayons(C, cam, t, force=1.0):
    for i, (a, b) in enumerate(RAYONS):
        s = .5 * math.sin(t * .8 + i * 1.7); a = (a[0], a[1], a[2] + s); b = (b[0], b[1], b[2] - s); x, y = cam.voir(a), cam.voir(b)
        if x[2] > .5 and y[2] > .5: lisere(C, x[:2], y[:2], ROUGE, 2.4, 15, force * (.85 + .15 * math.sin(t * 9 + i)))
def voyant(C, e, i, k, vert, force=1.0):
    q = e.coins(f'led{i}', k) if f'led{i}' in e.C else None
    if q is None or q[:, 2].min() < .1: return
    c = q[:, :2].mean(0); r = max(2.0, float(np.linalg.norm(q[0, :2] - q[2, :2])) / 2.83); x0, y0, x1, y1 = (int(v) for v in (max(0, c[0] - 14 * r), max(0, c[1] - 14 * r), min(L, c[0] + 14 * r), min(H, c[1] + 14 * r)))
    if x1 <= x0 or y1 <= y0: return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(f32); d = np.hypot(X - c[0], Y - c[1]) / r; co = VERT if vert else ROUGE; C[y0:y1, x0:x1] += (np.clip(1.15 - d, 0, 1) * 3.4 + np.exp(-d / 1.6) * .55 + np.exp(-d / 5) * .10 * np.clip(1 - d / 13, 0, 1))[..., None] * co * force + (np.clip(.6 - d, 0, 1) * 2.2)[..., None] * force
def cadran(t, D):
    """l'horloge s'affole : de 21 heures à 6 heures du matin, avec le flou des aiguilles"""
    n = 900; im = Image.new('RGB', (n, n), '#f4f1e8'); d = ImageDraw.Draw(im); c = n / 2
    for i in range(60):
        a = math.radians(i * 6); r0 = 432; r1 = 372 if i % 5 == 0 else 408; d.line([c + r0 * math.sin(a), c - r0 * math.cos(a), c + r1 * math.sin(a), c - r1 * math.cos(a)], fill='#1a1d24', width=16 if i % 5 == 0 else 5)
    f = police(74)
    for h in range(1, 13): a = math.radians(h * 30); d.text((c + 312 * math.sin(a), c - 312 * math.cos(a)), str(h), font=f, fill='#1a1d24', anchor='mm')
    base = np.asarray(im).astype(f32); A = np.zeros((n, n), f32); S_ = 28
    for s in range(S_):
        q = lisse((t + s / S_ / 30 * .8) / (D * .98)); h = 21 + 9.0 * q; m = Image.new('L', (n, n), 0); e = ImageDraw.Draw(m)
        for an, lo, la in ((h * 30, 215, 26), (h * 360, 335, 16)): a = math.radians(an); e.line([c - 50 * math.sin(a), c + 50 * math.cos(a), c + lo * math.sin(a), c - lo * math.cos(a)], fill=255, width=la)
        A = A + np.asarray(m).astype(f32) / 255 / S_
    im = base * (1 - A[..., None]) + np.array([26, 29, 36], f32) * A[..., None]; im = Image.fromarray(im.astype(np.uint8)); d = ImageDraw.Draw(im); d.ellipse([c - 24, c - 24, c + 24, c + 24], fill='#e2333f'); return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
def masque(regard, ouvert, humeur='guet2'):
    """les yeux du complice, derrière son bandeau de voleur"""
    k = 2; l, h = 960, 600; y = DS.yeux(regard, ouvert, 'faim', fond='#05070f'); im = Image.fromarray(cv2.cvtColor(y, cv2.COLOR_BGR2RGB)).resize((l * k, h * k)); m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m); d.rounded_rectangle([-40 * k, 96 * k, 1000 * k, 500 * k], 70 * k, fill=255)
    for s in (-1, 1): cx = l * k * (.5 + s * .20); d.ellipse([cx - 150 * k, 170 * k, cx + 150 * k, 430 * k], fill=0)
    o = Image.new('RGB', im.size, '#2a3f8f'); g = ImageDraw.Draw(o); [g.line([0, v * k, l * k, v * k - 30 * k], fill='#2f469c', width=7 * k) for v in range(90, 560, 34)]; im.paste(o, (0, 0), m); return cv2.cvtColor(np.asarray(im.resize((l, h), Image.LANCZOS)), cv2.COLOR_RGB2BGR)
_P = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
def image(nom, t, i=0):
    n, dt = ('gros' + nom[1], round(SP.D['s' + nom[1]] * 30) / 30 if nom[0] == 'c' else 0) if nom[:-1] in ('s', 'c') else (nom, 0); t2 = t + dt; c, e = prise(n); k = t2 * 30; a = c(k); p, v, f, net, o = SP.CAM[n](t2); cam = Camera(p, v, f, net, o); ex, te = 1.0, (1, 1, 1)
    if n == 'horloge': j = lisse(t / SP.D['horloge']); a = e.pose(a, k, [('cadran', cadran(t, SP.D['horloge']), .30 + .22 * j, 0)], .5); te = (1 + .16 * j, 1.0, 1 - .14 * j); ex = 1 + .35 * j
    if n == 'equipe': cl = t > T(4, 'Clap') - G['equipe'] - .05; q = t - (T(4, 'Clap') - G['equipe']); r = (.8 * math.sin(t * 2.6), -.05); a = e.pose(a, k, [('portable', DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-max(0, q) * 9))) if cl else masque(r, min(1, 1 - .97 * math.exp(-((t - 1.25) / .06) ** 2))), 1.5, 0)], .03)
    if n == 'salon': a = e.pose(a, k, [('portable', DS.yeux((0, 0), 1, 'content') if t < T(7, 'Et') - G['salon'] else DS.ecran_icone(), 1.6, 0)], .03)
    C = a[..., :3].copy()
    if n in ('entree', 'serrures'): rayons(C, cam, t2 + (0 if n == 'entree' else 3))
    if n == 'ouverture' and t < .5: rayons(C, cam, t, max(0, 1 - t / .35) * (1 if int(t * 24) % 2 == 0 else .4))
    if n != 'salon':
        for j in range(4):
            vert = n == 'ouverture' or (nom[0] == 'c' and nom[1:].isdigit() and (j < int(nom[1]) or (j == int(nom[1]) and t > .17))); al = 1.0
            if nom == 'serrures': al = .15 + .95 * (t > .28 + .16 * j)
            if vert and nom[0] == 'c' and j == int(nom[-1]) : al = 1 + 1.6 * math.exp(-max(0, t - .17) * 9)
            if not (n == 'equipe' and j > 1): voyant(C, e, j, k, vert, al)   # ceux du bas sont cachés par l'ordinateur
    C = lueur(C, .9, .16 if n in ('ouverture', 'salon') else .08, 110); return pellicule(C, i, (1.25 if n != 'salon' else 1.0) * ex, 1.13, 1.12, te, .36)
ST = SousTitres(T.mots()); PL = Plaque(400)
def dessus(im, t): return ST(PL(im, t, T(7, 'Et') - .1) if t >= G['salon'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
