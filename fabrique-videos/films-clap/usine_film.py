"""Film 4 : l'assemblage. La brume chaude de l'atelier, la lumière de la chambre entre les touches, la vapeur, le compteur, la vidéo qui jaillit."""
import os, random, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
import usine_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _L = {}
def fond(cam, force=1.0):
    """le lointain : un vrai atelier, tout flou, baigné de bleu nuit et d'une lueur chaude"""
    c = _L.get('c') or _L.setdefault('c', Ciel(CIEUX / 'industrial_workshop_foundry_2k.hdr', 40, .55)); C = c.vu(cam, 26); l_ = C.mean(2, keepdims=True); C = C * (.42 / (1 + 1.6 * l_)) * np.array([1.30, .74, .50], f32); Y = np.linspace(0, 1, H, dtype=f32)[:, None, None]; h = cam.voir((cam.p[0], 60, 0))[1] / H; return C * force + np.exp(-((Y - h) / .16) ** 2) * np.array([.05, .17, .36], f32) * force + np.array([.045, .018, .010], f32)
def rayons(C, a, t, y0=760, force=1.0):
    """la lumière de la chambre, qui tombe entre les touches"""
    m = (1 - a[..., 3]) * np.clip((y0 - np.arange(H, dtype=f32)) / 90, 0, 1)[:, None]; C += m[..., None] * np.array([1.9, 1.25, .75], f32) * force; q = cv2.resize(m, (L // 4, H // 4), interpolation=cv2.INTER_AREA); S_ = np.zeros_like(q); cx, cy = 150, -260
    for i in range(26): z = 1 + i * .045; M = np.array([[z, 0, cx * (1 - z)], [0, z, cy * (1 - z)]], f32); S_ += cv2.warpAffine(q, M, (L // 4, H // 4)) * (1 - i / 26) ** 1.4
    S_ = cv2.GaussianBlur(S_ / 26, (0, 0), 3); C += cv2.resize(S_, (L, H))[..., None] * np.array([1.5, .98, .62], f32) * 1.25 * force
def vapeur(C, cam, t, sources, force=1.0, vit=1.6, n=9, l=1.0):
    """de petites bouffées, qui montent, grossissent et s'effacent"""
    im = np.zeros((H // 4, L // 4), f32)
    for s, (x, y, z) in enumerate(sources):
        r = random.Random(s)
        for i in range(n):
            u = (t * vit / 3.2 + i / n + s * .37) % 1.0; X, Y, q = cam.voir((x + .5 * u * math.sin(i * 2.4 + t) + .5 * u, y, z + 3.4 * u * l)); 
            if q < .5: continue
            ra = max(2, (cam.voir((x + (.22 + 1.0 * u) * l, y, z + 3.4 * u * l))[0] - cam.voir((x, y, z + 3.4 * u * l))[0]) / 4); X, Y = X / 4, Y / 4; x0, x1, y0, y1 = int(max(0, X - ra * 2.4)), int(min(L // 4, X + ra * 2.4)), int(max(0, Y - ra * 2.4)), int(min(H // 4, Y + ra * 2.4))
            if x1 <= x0 or y1 <= y0: continue
            gy, gx = np.mgrid[y0:y1, x0:x1].astype(f32); im[y0:y1, x0:x1] += np.exp(-((gx - X) ** 2 + (gy - Y) ** 2) / (ra * ra) * 1.2) * .42 * min(1, u * 6) * (1 - u) ** 1.3
    a = cv2.resize(np.clip(im, 0, .85), (L, H))[..., None] * force; C *= 1 - a * .8; C += a * np.array([.60, .66, .78], f32) * .75
def poussiere(C, cam, t, n=70, c=(.35, .75, 1.3)):
    r = random.Random(9); im = np.zeros((H // 2, L // 2), np.uint8)
    for i in range(n):
        d = r.uniform(3, 15); p = cam.p + cam.f * d + cam.r * (r.uniform(-.6, .6) * d * .7 + .3 * math.sin(t * .8 + i)); q = cam.voir((p[0], p[1], r.uniform(.5, 8) + .3 * math.sin(t * .6 + i * 1.7))); cv2.circle(im, (int(q[0] * 8), int(q[1] * 8)), int(r.uniform(6, 26)), int(90 + 160 * (.5 + .5 * math.sin(t * 2 + i * 3))), -1, cv2.LINE_AA, 4)
    C += cv2.resize(cv2.GaussianBlur(im, (0, 0), 1.2).astype(f32) / 255, (L, H))[..., None] * np.array(c, f32) * .30
def compteur(t):
    """le panneau lumineux : EMPLOYÉS… et le chiffre s'arrête sur zéro"""
    q = t - SP.PERS; r = random.Random(int(t * 14)); n = '0' if q >= -.02 else str(r.randint(1, 98)); w, h = 1000, 500; im = Image.new('RGB', (w, h), '#0a0b10'); d = ImageDraw.Draw(im); d.text((w / 2, 88), 'EMPLOYÉS', font=police(104), fill='#ffb52a', anchor='mm'); on = q < 0 or q > .5 or int(q * 12) % 2 == 0
    if on: d.text((w / 2, 315), n, font=police(330), fill='#ffb52a' if q < 0 else '#ff4a3c', anchor='mm')
    a = np.asarray(im).astype(f32); k = 10; p = cv2.resize(a, (w // k, h // k), interpolation=cv2.INTER_AREA); a = cv2.resize(p, (w, h), interpolation=cv2.INTER_NEAREST); Y, X = np.mgrid[0:h, 0:w]; m = np.clip(5.2 - np.hypot(X % k - 4.5, Y % k - 4.5), 0, 1)[..., None]; a = a * m * 1.25 + cv2.GaussianBlur(a, (0, 0), 14) * .28; return cv2.cvtColor(a.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
_P = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}')); _P[n][0].avant = n == 'voix'
    return _P[n]
CH = {'hall': [(-7.2, -1.2, 6.8), (7.9, -1.2, 7.7), (-2.2, 5.4, 9.7), (.2, 5.4, 8.9)], 'sortie': [(-1.9, 1.7, 5.2), (1.9, 1.7, 5.8)], 'monte': [(6.0, .5, 7.8)]}
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); D = SP.D[n]; a = c(k); expo, tein, sat = 1.25, (1.03, 1.0, .97), 1.12
    if n in ('clavier', 'fin'):
        C = np.zeros((H, L, 3), f32) + np.array([.030, .012, .007], f32); Y = np.linspace(0, 1, H, dtype=f32)[:, None, None]; C += np.exp(-((Y - .30) / .35) ** 2) * np.array([.055, .020, .012], f32)
        if n == 'clavier': r = lisse((t - .95) / .25); im = DS.yeux((0, .85 * r), max(.04, 1 - max(0, 1 - abs(t - .62) / .09)), 'faim')
        else:
            q = t - (T(7, 'Clap') - G['fin']) + .05; im = DS.yeux((0, .1 - .1 * lisse(t / .3)), .03 + .97 * lisse(t / .22), 'faim') if q < 0 else DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-q * 9)))
        a = e.pose(a, k, [('ecran', im, 1.3, 0)], .03); sur(C, a)
        fu = [(x, .62, .16) for x in (-.9, -.2, .55, 1.1)]; vapeur(C, cam, t, fu, .55 if n == 'fin' else .35, 1.3, 7, .20)
        if n == 'clavier': g = lisse((t - D * .74) / (D * .26)) ** 2; C += g * np.array([.5, 1.3, 2.6], f32); expo = 1.35
    else:
        C = fond(cam, 1.0)
        if n == 'hall': rayons(C, a, t)
        if n in CH: q = CH[n]; der = [s for s in q if n != 'monte'] ; vapeur(C, cam, t, der, .0)
        if n == 'vide': a = e.pose(a, k, [('compteur', compteur(t), 1.7, 0)], .04)
        if n == 'sortie':
            s = _L.get('s') or _L.setdefault('s', DS.Suite(os.environ['FILM'])); b = e.pose(a.copy(), k, [('film', s(max(0, t - SP.HOP) * 30), 1.05, 0)], .06); y = cam.voir((0, -.25, 2.32))[1]; m = np.clip((y - np.arange(H, dtype=f32)) / 3 + .5, 0, 1)[:, None, None]; a = b * m + a * (1 - m)
        sur(C, a)
        if n == 'hall': r_ = C.copy(); rayons(C, a, t, 760, .0); vapeur(C, cam, t, CH[n], .9)
        elif n in CH: vapeur(C, cam, t, CH[n], .8)
        poussiere(C, cam, t)
        if n == 'hall' and t < .22: C += (1 - t / .22) ** 2 * np.array([.5, 1.3, 2.6], f32)
        if n == 'texte':
            x = min([abs(t - q + .0) + (9 if t < q else 0) for q in SP.TACS]); s = 9 * math.exp(-x * 22) * math.cos(x * 90); C = cv2.warpAffine(C, np.array([[1, 0, 0], [0, 1, s]], f32), (L, H), borderMode=cv2.BORDER_REFLECT)
    C = lueur(C, 1.0, .10, 90); return pellicule(C, i, expo, 1.14, sat, tein, .34)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(7, 'Clap') + .25) if t >= G['fin'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
