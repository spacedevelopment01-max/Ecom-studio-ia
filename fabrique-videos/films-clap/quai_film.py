"""Film 3 : l'assemblage. La gare photographiée, le train qui passe, la 3D, les visages, la facture sans fin, les dimanches arrachés, la pluie."""
import os, random, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
import quai_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _L = {}
def visage(humeur='triste', regard=(0, 0), ouvert=1.0, larme=None, t=0, l=960, h=708):
    """le vieux logiciel : des yeux ronds, des sourcils et une bouche, sur un écran bleuté à lignes"""
    k = 2; im = Image.new('RGB', (l * k, h * k), '#0b2740'); d = ImageDraw.Draw(im); c = '#c9f4ff'; ox, oy = 14 * regard[0] * k, 12 * regard[1] * k
    for s in (-1, 1):
        cx, cy = l * k * (.5 + s * .195) + ox, h * k * .44 + oy; R_ = {'triste': 92, 'choc': 122, 'brave': 92}[humeur] * k; ry = R_ * max(.05, ouvert); d.ellipse([cx - R_, cy - ry, cx + R_, cy + ry], fill=c)
        if ouvert > .2: p = {'triste': 46, 'choc': 30, 'brave': 46}[humeur] * k; px, py = cx + regard[0] * 34 * k, cy + regard[1] * 34 * k; d.ellipse([px - p, py - p, px + p, py + p], fill='#0b2740'); d.ellipse([px + p * .1, py - p * .7, px + p * .65, py - p * .15], fill='#ffffff')
        y0 = cy - R_ - {'triste': 34, 'choc': 62, 'brave': 34}[humeur] * k; dy = {'triste': 34, 'choc': 6, 'brave': 20}[humeur] * k   # le sourcil : le bout intérieur remonte
        if humeur == 'triste' and ouvert > .2: d.polygon([(cx - s * 120 * k, cy - ry * .15), (cx + s * 120 * k, cy - ry * .95), (cx + s * 120 * k, cy - ry * 1.3), (cx - s * 120 * k, cy - ry * 1.3)][::1] if False else [(cx + s * 110 * k, cy - ry * .30), (cx - s * 110 * k, cy - ry * 1.02), (cx - s * 110 * k, cy - ry * 1.3), (cx + s * 110 * k, cy - ry * 1.3)], fill='#0b2740')
        d.line([cx + s * 84 * k, y0 + dy, cx - s * 72 * k, y0 - dy], fill=c, width=22 * k)
    mx, my = l * k / 2 + ox * .6, h * k * .80 + oy * .5
    if humeur == 'triste': d.arc([mx - 88 * k, my - 20 * k, mx + 88 * k, my + 100 * k], 205, 335, fill=c, width=20 * k)
    elif humeur == 'choc': d.ellipse([mx - 38 * k, my - 46 * k, mx + 38 * k, my + 46 * k], fill=c); d.ellipse([mx - 20 * k, my - 28 * k, mx + 20 * k, my + 28 * k], fill='#0b2740')
    else: w = 6 * math.sin(t * 9) * k; d.line([(mx + (q - 6) * 14 * k, my - 14 * k + 10 * k * math.sin(q * 1.1 + t * 7) + abs(q - 6) * -4 * k) for q in range(13)], fill=c, width=18 * k, joint='curve')
    if larme is not None and 0 <= larme < 1:
        x, y = l * k * .305 + ox, h * k * (.44 + .10) + larme ** 1.6 * h * k * .46; a = 26 * k * min(1, larme * 6); d.ellipse([x - a, y - a, x + a, y + a], fill='#5fc8ff'); d.polygon([(x - a * .86, y - a * .5), (x + a * .86, y - a * .5), (x, y - a * 2.3)], fill='#5fc8ff')
    im = im.resize((l, h), Image.LANCZOS); a = np.asarray(im).astype(f32); g = cv2.GaussianBlur(a, (0, 0), 16); a = np.minimum(255, a + .35 * g); Y, X = np.mgrid[0:h, 0:l].astype(f32); a *= (.86 + .14 * np.sin(Y * math.pi / 3))[..., None] * (1 - .45 * (((X / l - .5) / .62) ** 4 + ((Y / h - .5) / .62) ** 4))[..., None].clip(.2, 1); b = np.exp(-((Y - (t * 260 % (h + 300) - 150)) / 60) ** 2)[..., None]; a = a * (1 + .10 * b); return cv2.cvtColor(a.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
def facture():
    """la facture qui n'en finit pas : douze mois, et ça recommence"""
    if 'f' in _L: return _L['f']
    w, h = 500, 2612; im = Image.new('RGB', (w, h), '#fbfaf5'); d = ImageDraw.Draw(im); f, g, p = police(50), police(40, 'Inter-800.woff2'), police(34, 'Inter-600.woff2'); y = h - 84; k = 0
    d.text((250, y), 'À RÉGLER', font=f, fill='#c4142c', anchor='mm'); y -= 78
    while y > -40: d.text((34, y), MOIS[k % 12], font=g, fill='#1c2130', anchor='lm'); d.text((466, y), 'à payer', font=p, fill='#c4142c', anchor='rm'); d.line([34, y + 40, 466, y + 40], fill='#c9c6bb', width=3); y -= 82; k += 1
    a = np.asarray(im).astype(f32); a *= (.90 + .10 * np.cos(np.linspace(-1.2, 1.2, w)))[None, :, None]; _L['f'] = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2BGR); return _L['f']
def ticket(C_, e, k, sorti, gain=.62):
    """le papier qui sort de la fente : la partie visible grandit, le reste est encore dans la machine"""
    q = e.coins('ticket', k)
    if q is None or sorti <= .01: return
    f = facture(); h, w = f.shape[:2]; n = max(4, int(h * sorti)); im = vers_lin(f[h - n:]); s = np.linspace(.35, 1, 60, dtype=f32)[:min(60, n)]; im[:len(s)] *= s[:, None, None]; P = q[:, :2]; bas = [P[0] + (P[3] - P[0]) * sorti, P[1] + (P[2] - P[1]) * sorti]; D_ = np.array([P[0], P[1], bas[1], bas[0]], f32); M = cv2.getPerspectiveTransform(np.array([[0, 0], [w, 0], [w, n], [0, n]], f32), D_); r = max(1.0, h / max(1.0, float(np.linalg.norm(P[3] - P[0]))))
    if r > 1.5: z = 1 / r; im = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_AREA); M = cv2.getPerspectiveTransform(np.array([[0, 0], [im.shape[1], 0], [im.shape[1], im.shape[0]], [0, im.shape[0]]], f32), D_)
    p = cv2.warpPerspective(np.concatenate([im, np.ones(im.shape[:2] + (1,), f32)], 2), M, (L, H), flags=cv2.INTER_LINEAR); C_ *= 1 - p[..., 3:]; C_ += p[..., :3] * gain * np.array([.92, .97, 1.0], f32)
def page(jour):
    """une page de calendrier arrachée"""
    if jour in _L: return _L[jour]
    w, h = 420, 500; im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([4, 4, w - 4, h - 4], 14, fill='#fbf8f0'); d.rectangle([4, 30, w - 4, 128], fill='#d3202f'); f = police(52 if len(jour) < 9 else 46); d.text((w / 2, 80), jour, font=f, fill='#ffffff', anchor='mm'); n = {'DIMANCHE': '14', 'SOIRÉE': '20', 'SAMEDI': '27'}.get(jour, '7'); d.text((w / 2, 310), n, font=police(210), fill='#1c2130', anchor='mm')
    g = random.Random(len(jour)); d.polygon([(0, 0), (w, 0), (w, 14)] + [(w - i * 14, 14 + g.randint(0, 16)) for i in range(31)] + [(0, 14)], fill=(0, 0, 0, 0)); a = vers_lin(cv2.cvtColor(np.asarray(im.convert('RGB')), cv2.COLOR_RGB2BGR)); al = np.asarray(im)[..., 3:].astype(f32) / 255; _L[jour] = np.concatenate([a * al, al], 2); return _L[jour]
def envol(C, cam, t, n=17):
    """les soirées et les dimanches, emportés par le vent"""
    r = random.Random(12); Q = []
    for i in range(n):
        j = ('DIMANCHE', 'SOIRÉE', 'SAMEDI')[i % 3]; d0, v = r.uniform(-.4, 2.3), r.uniform(4.2, 7.5); x = 6.5 - v * (t - d0 + .9); y = r.uniform(-7.4, 3.0); z = r.uniform(.9, 5.6) + .5 * math.sin(t * 2.2 + i); a, b, c = r.uniform(0, 6.28) + t * r.uniform(1.5, 3.4), r.uniform(0, 6.28) + t * r.uniform(1.0, 2.6), r.uniform(-.6, .6); Q.append((y, x, z, a, b, c, j))
    for y, x, z, a, b, c, j in sorted(Q, reverse=True):
        w, h = .52, .62; ex = np.array([math.cos(a) * math.cos(c), math.sin(a) * math.cos(c), math.sin(c)]); ez = np.array([-math.sin(c) * math.cos(a) + .5 * math.sin(b) * math.sin(a), -math.sin(c) * math.sin(a) - .5 * math.sin(b) * math.cos(a), math.cos(c) * abs(math.cos(b * .5)) + .2]); ez /= np.linalg.norm(ez); P = [cam.voir(np.array([x, y, z]) + ex * w * sx + ez * h * sz) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        if min(p[2] for p in P) < .6 or max(p[0] for p in P) < -60 or min(p[0] for p in P) > L + 60: continue
        I = page(j); D_ = np.array([p[:2] for p in P], f32); s = 1.0 if cv2.contourArea(D_, True) > 0 else 0; I = I if s else np.concatenate([I[..., 3:] * np.array([.80, .84, .86], f32), I[..., 3:]], 2); rf = min(26, cam.flou(np.mean([p[2] for p in P]))); H_, W_ = I.shape[:2]; lu = .42 + .30 * abs(math.sin(a)); X0, Y0 = np.floor(D_.min(0) - rf * 2 - 3).astype(int); X1, Y1 = np.ceil(D_.max(0) + rf * 2 + 3).astype(int); X0, Y0, X1, Y1 = max(0, X0), max(0, Y0), min(L, X1), min(H, Y1)
        if X1 - X0 < 3 or Y1 - Y0 < 3: continue
        q = cv2.warpPerspective(I, cv2.getPerspectiveTransform(np.array([[0, 0], [W_, 0], [W_, H_], [0, H_]], f32), D_ - np.array([X0, Y0], f32)), (X1 - X0, Y1 - Y0), flags=cv2.INTER_AREA); q = flouter(q, rf); Z = C[Y0:Y1, X0:X1]; Z *= 1 - q[..., 3:]; Z += q[..., :3] * lu
def pluie(C, cam, t, n=520, force=1.0):
    """des traits de pluie, à trois profondeurs, éclairés par les lampes"""
    r = random.Random(5); im = np.zeros((H // 2, L // 2), np.uint8); im2 = np.zeros((H // 2, L // 2), np.uint8)
    for i in range(n):
        d = r.uniform(2.5, 26); v = 88; x = r.uniform(-.75, .75) * d; h0 = r.uniform(0, 30); z = cam.p[2] + d * .9 - ((h0 + v * t) % 30) * d / 15; a = cam.p + cam.f * d + cam.r * x; q = cam.voir((a[0], a[1], z)); p = cam.voir((a[0] + .06, a[1], z + v / 30 * .55)); w = 255 if d > 6 else 120; cv2.line(im2 if d < 6 else im, (int(q[0] * 8), int(q[1] * 8)), (int(p[0] * 8), int(p[1] * 8)), w, 1 if d > 6 else 3, cv2.LINE_AA, 4)
    im2 = cv2.GaussianBlur(im2, (0, 0), 3); C += cv2.resize(im.astype(f32) * .22 + im2.astype(f32) * .30, (L, H), interpolation=cv2.INTER_LINEAR)[..., None] / 255 * np.array([1.0, .90, .80], f32) * .55 * force
def train_image():
    if 't' in _L: return _L['t']
    w, h = 5200, 560; im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([0, 10, w, h - 60], 60, fill='#39414f'); d.rectangle([0, 330, w, 372], fill='#b9323c'); d.rectangle([0, h - 66, w, h - 10], fill='#0c0e12')
    for v in range(4):
        for i in range(9):
            x = v * 1300 + 60 + i * 134
            if i in (0, 8): d.rounded_rectangle([x, 70, x + 86, 470], 16, fill='#2a303b'); d.rounded_rectangle([x + 12, 90, x + 74, 290], 12, fill='#ffe2a6')
            else: d.rounded_rectangle([x, 96, x + 108, 290], 16, fill='#ffd994')
        d.rectangle([v * 1300 - 8, 0, v * 1300 + 8, h - 60], fill='#14171d')
    a = np.asarray(im); c = vers_lin(cv2.cvtColor(a[..., :3].copy(), cv2.COLOR_RGB2BGR)); lum = (c[..., 2:] > .6).astype(f32); c = c * (.28 + 2.6 * lum); al = a[..., 3:].astype(f32) / 255; _L['t'] = Plan(np.concatenate([c * al, al], 2), 9.6, 1.0, 0.0); return _L['t']
def train(C, cam, x, vit):
    """le train, avec le flou de sa vitesse"""
    p = train_image(); n = max(1, min(9, int(abs(vit) / 6))); Z = np.zeros_like(C); A = np.zeros((H, L, 1), f32)
    for i in range(n): D_ = C.copy(); poser(D_, cam, p, (x + vit / 30 * .7 * i / n, 17, -1.6)); Z += D_ / n
    C[:] = Z
def eclat(t, vit=7.5, x0=0):
    """les fenêtres du train balayent le visage"""
    return .55 + .45 * (math.sin((t * vit + x0) * 2.0) > -.2) * (.8 + .2 * math.sin(t * 31))
_P = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
ciel = lambda: _L.get('c') or _L.setdefault('c', Ciel(CIEUX / 'dresden_station_night_4k.hdr', 112, 1.5))
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); D = SP.D[n]; C = ciel().vu(cam, min(34, cam.flou(60) * .9)); lum = 1.0; a = c(k)
    if n == 'adieu': train(C, cam, -70 + 30 * t + 9 * t * t, 30 + 18 * t); lum = .62 + .75 * eclat(t)
    if n == 'rancune': train(C, cam, -62 + 26 * t, 26); lum = .8 + .4 * eclat(t, 6)
    vis = {'fini': lambda: visage('triste', (.25 * math.sin(t * .9), .25 + .15 * lisse(t / 1.2)), clin(t, .9, 2.1), None, t), 'pages': lambda: visage('triste', (-.9 + .9 * math.sin(t * 2.2), -.1), clin(t, 1.3), None, t), 'ticket': lambda: visage('choc' if t < .5 else 'triste', (.5, .8), clin(t, 1.4, 2.3), None, t),
           'choc': lambda: visage('triste' if t < T(3, "j'ai") - G['choc'] else 'choc', (0, 0), clin(t, T(3, "j'ai") - G['choc'] - .02), None, t), 'adieu': lambda: visage('triste', (.3 * math.sin(t * 1.4), .35), clin(t, .5), (t - .55) / 1.3, t), 'rancune': lambda: visage('brave', (-.3, -.1), clin(t, .7, .95), (t - 1.2) / 1.1 if t > 1.2 else None, t)}
    if n in vis: a = e.pose(a, k, [('visage', vis[n](), 1.5, 0)], .06)
    if n == 'nouveau':
        cl = T(5, 'Clap') - G[n] - .05; q = t - cl; fi = T(5, 'Il') - G[n]; s = _L.get('s') or _L.setdefault('s', DS.Suite(os.environ['FILM'])); prix = T(6) - G[n]
        if q < 0: im = DS.yeux((-.5 + .5 * lisse(t / .6), 0), clin(t, .55), 'faim')
        elif t < fi or t >= prix: im = DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-q * 9)))
        else: im = DS.yeux((0, 0), 1, 'content'); F_ = s((t - fi) * 30); h = 520; w = int(h * F_.shape[1] / F_.shape[0]); F_ = cv2.resize(F_, (w, h), interpolation=cv2.INTER_AREA); im = cv2.resize(im, None, fx=.60, fy=.60, interpolation=cv2.INTER_AREA); Z = np.full((600, 960, 3), (15, 7, 5), np.uint8); Z[120:480, 20:596] = im[:360, :576]; Z[40:560, 620:620 + w] = F_; im = Z
        a = e.pose(a, k, [('portable', im, 1.35, 0)], .03)
    sur(C, a, lum)
    if n == 'ticket': ticket(C, e, k, min(1, .02 + .98 * lisse((t - .10) / (D * .92))) * .98)
    if n == 'pages': envol(C, cam, t)
    pluie(C, cam, t + i * 0, 520, 1.0 if n != 'nouveau' else .55); C = lueur(C, 1.0, .10, 90); return pellicule(C, i, 1.22, 1.14, 1.08, (.98, 1.0, 1.04) if n != 'nouveau' else (1.05, 1.0, .94), .34)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(6) - .05) if t < G['rancune'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
