"""Assemble « La montre » : images 3D agrandies, chocs, textes gravés en or, son. [V=1] python montage.py <images> <son.wav> <sortie.mp4 | t,t,… sortie.jpg>"""
import os, pathlib, subprocess, sys; import cv2, numpy as np; from PIL import Image, ImageDraw, ImageFont, ImageFilter
V = bool(os.environ.get('V')); L, H = (1080, 1920) if V else (1920, 1080); IPS, T, N = 24, .375, 711; POL = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad/v5/pol'); b_ = lambda n: n * T; fmt = lambda h, v: v if V else h
k01 = lambda x, a=0., b=1.: min(1., max(0., (x - a) / (b - a))); sort = lambda x, p=3: 1 - (1 - k01(x)) ** p
def lettres(s, pol, taille, esp, haut, bas):
    """chaque lettre à part, remplie d'un dégradé d'or, avec son ombre : [(image RGBA, x, y)], largeur"""
    f = ImageFont.truetype(str(POL / f'{pol}.ttf'), taille); R = []; x = 0.; M = 40; h = int(taille * 1.5) + 2 * M
    for c in s:
        w = f.getlength(c)
        if c.strip():
            m = Image.new('L', (int(w) + 2 * M + 8, h)); ImageDraw.Draw(m).text((M, M), c, 255, font=f); a = np.asarray(m, np.float32) / 255; o = np.asarray(m.filter(ImageFilter.GaussianBlur(13)), np.float32) / 255; o = np.clip(o * 1.5, 0, .82); y = np.clip((np.arange(h) - M - taille * .28) / (taille * .72), 0, 1)[:, None, None]; col = np.array(haut) * (1 - y) + np.array(bas) * y; A = a + o * (1 - a); R.append((np.dstack([np.broadcast_to(col, (*a.shape, 3)) * (a / np.maximum(A, 1e-4))[..., None], A]).astype(np.float32), x - M, -M))
        x += w + esp
    return R, x - esp
IV, OR = (255, 248, 232), (226, 178, 98)
class Ligne:
    def __init__(s, texte, a, z, y, taille, pol='bodoni-moda-800', esp=2, x=None, haut=IV, bas=OR, vite=.018, filet=False): s.a, s.z, s.y, s.v, s.filet = a, z, y, vite, filet; s.l, w = lettres(texte, pol, taille, esp, haut, bas); s.w = w; s.x = (L - w) / 2 if x is None else x; s.t = taille; print('trop large', texte, w) if w > L * fmt(.94, .92) else None
    def pose(s, im, t):
        if not s.a <= t < s.z: return
        q = 1 - k01(t, s.z - .10, s.z)
        for i, (g, x, y) in enumerate(s.l):
            e = sort((t - s.a - i * s.v) / .20)
            if e <= 0: continue
            colle(im, g, s.x + x + (1 - e) * 22, s.y + y, e * q)
        if s.filet:
            e = sort((t - s.a) / .35) * max(20, min(90, s.x - 34 - 36))
            for a, b in ((s.x - 34 - e, s.x - 34), (s.x + s.w + 34, s.x + s.w + 34 + e)): cv2.line(im, (int(a), int(s.y + s.t * .74)), (int(b), int(s.y + s.t * .74)), (*[c * q for c in OR],), 2, cv2.LINE_AA)
def colle(im, g, x, y, k):
    x, y = int(round(x)), int(round(y)); h, w = g.shape[:2]; x0, y0, x1, y1 = max(0, x), max(0, y), min(L, x + w), min(H, y + h)
    if x1 > x0 and y1 > y0: q = g[y0 - y:y1 - y, x0 - x:x1 - x]; a = q[..., 3:] * k; z = im[y0:y1, x0:x1]; z *= 1 - a; z += q[..., :3] * a
Y1, Y2 = fmt((796, 872), (236, 306)); G = fmt(104, 96); P = fmt(42, 40); PT = dict(pol='cinzel-800', esp=fmt(9, 6), vite=.004, filet=True)
def duo(petit, grand, a, z, g=G, a2=None): return [Ligne(petit, a, z, Y1, P, **PT), Ligne(grand, a if a2 is None else a2, z, Y2, g)]
TX = (duo('TON DERNIER MONTAGE VIDÉO', 'COMBIEN D’HEURES ?', .02, b_(6), a2=.25) if not V else duo('TON DERNIER MONTAGE VIDÉO', 'COMBIEN', .02, b_(6), 132, .25) + [Ligne('D’HEURES ?', .45, b_(6), Y2 + 128, 132)]) + [Ligne('COUPER', b_(6), b_(9), Y2 - 20, fmt(130, 150), esp=10), Ligne('CALER', b_(9), b_(12), Y2 - 20, fmt(130, 150), esp=10), Ligne('RECOMMENCER', b_(12), b_(15), Y2 - 20, fmt(130, 112), esp=fmt(10, 2))]
TX += duo('ET SI ON ARRÊTAIT', 'LE TEMPS ?', b_(15), b_(23.7), fmt(120, 128), b_(16.7)) + [Ligne('CES HEURES-LÀ', b_(24.6), b_(29.6), Y2, G)] + (duo('CLAP LES FAIT', 'À TA PLACE', b_(30.2), b_(36), 118, b_(31.6)) if V else [Ligne('CLAP LES FAIT À TA PLACE', b_(30.2), b_(36), 926, 84, vite=.03)])
TX += (duo('TU CHOISIS', 'UN THÈME', b_(36), b_(40)) if V else [Ligne('TU CHOISIS UN THÈME', b_(36), b_(40), 926, 84)]) + (duo('TU CHOISIS', 'UN STYLE', b_(40), b_(44)) if V else [Ligne('TU CHOISIS UN STYLE', b_(40), b_(44), 926, 84)])
for n, w in ((44, "L’IDÉE"), (47, 'LA VOIX'), (50, 'LES IMAGES'), (53, 'LA MUSIQUE')): TX += [Ligne('CLAP FAIT', b_(n) - (.0 if n == 44 else 9), b_(n + 3) if n == 53 else b_(n + 3) + .1, Y1, P, **PT)] if n == 44 else []; TX += [Ligne(w, b_(n), b_(n + 3), Y2, fmt(124, 132), esp=6)]
TX[-5].z = b_(56); TX += (duo('TA VIDÉO', 'EST PRÊTE', b_(56.4), b_(62)) if V else [Ligne('TA VIDÉO EST PRÊTE', b_(56.4), b_(62), 926, 88)]) + duo('ET TES HEURES', 'TU LES GARDES', b_(67), fmt(b_(71.6), b_(72.6)), fmt(110, 104), b_(69.4))
XF = fmt(70, None); FI = [Ligne('LE LOGICIEL QUI FAIT TES VIDÉOS', b_(71.2), 99, fmt(528, 742), fmt(39, 38), 'cinzel-800', fmt(3, 3), XF, vite=.006), Ligne('clapshorts.fr', b_(72), 99, fmt(594, 296), fmt(92, 100), 'bodoni-moda-800', 1, XF), Ligne('Paiement unique · Mac et Windows', b_(72.6), 99, fmt(724, 430), fmt(42, 44), 'bodoni-moda-700', 1, XF, IV, IV, .006), Ligne('TOI, TU EN FERAIS QUOI ?', b_(72.9), 99, fmt(912, 1498), fmt(72, 56), esp=3)]; TX += FI
CHOCS = {24: 1., 35: 1., 62.95: 1.2, 18: .8, 6: .35, 9: .35, 11.1: .5, 12: .35, 36: .3, 38.05: .3, 40: .3, 41.95: .3, 44: .4, 47: .4, 50: .4, 53: .4, 56: .5, 67: .3}
r = np.linspace(0, 1, H)[:, None, None]; VO = 1 - fmt(.80 * np.clip((r - .58) / .34, 0, 1) ** 1.1, .45 * np.clip((.36 - r) / .30, 0, 1) ** 1.0); VO = VO.astype(np.float32); RG = np.random.default_rng(1); GR = [(RG.normal(0, 2.1, (H, L, 1))).astype(np.float32) for _ in range(5)]
BAS = {(0, 54): 60, (108, 144): 80, (144, 216): 60, (270, 324): 130, (324, 360): 50, (396, 423): 40, (450, 477): 80} if V else {}   # au téléphone, l'image descend un peu : l'objet ne touche pas le texte
BANDE = (.78 * np.exp(-((r - .2) / .075) ** 4)).astype(np.float32)   # au téléphone, « CES HEURES-LÀ » passe sur des rouages dorés : on assombrit derrière le texte, le temps de la phrase
def image(d, i):
    t = i / IPS; im = cv2.imread(f'{d}/{i:04d}.jpg')[..., ::-1]; bas = next((v for (a, b), v in BAS.items() if a <= i < b), 0); nuit = np.median(im[:3], (0, 1)).astype(np.float32); c = max(((v * np.exp(-9 * (t - b_(n)))) for n, v in CHOCS.items() if t >= b_(n) - 1e-6), default=0); z = 1 + .045 * c; h, w = im.shape[:2]; k = L / w * z; M = np.array([[k, 0, (L - w * k) / 2], [0, k, (H - h * k) / 2 + bas]], np.float32); im = cv2.warpAffine(im, M, (L, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=nuit.tolist()).astype(np.float32)
    if bas: im = nuit + (im - nuit) * np.clip((np.arange(H, dtype=np.float32) - bas) / 130, 0, 1)[:, None, None]
    im += .55 * (im - cv2.GaussianBlur(im, (0, 0), 1.5)); im *= 1 + .38 * c; im *= VO; g = min(1, max(0, (t - b_(24.4)) / .2), max(0, (b_(30) - t) / .25)) if V else 0; im *= 1 - BANDE * g; im += GR[i % 5]
    for q in TX: q.pose(im, t)
    return np.clip(im, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    d, son, *r_ = sys.argv[1:]
    if len(r_) == 2: R = [image(d, round(float(x) * IPS)) for x in r_[0].split(',')]; n = fmt(3, 8); w = 1900 // n; R = [cv2.resize(x, (w, w * H // L), interpolation=cv2.INTER_AREA) for x in R]; R += [R[0] * 0] * (-len(R) % n); cv2.imwrite(r_[1], np.vstack([np.hstack(R[k:k + n]) for k in range(0, len(R), n)])[..., ::-1]); sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{H}', '-r', str(IPS), '-i', '-', '-i', son, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '14M', '-bufsize', '24M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', r_[0]], stdin=subprocess.PIPE)
    for i in range(N): ff.stdin.write(image(d, i).tobytes())
    ff.stdin.close(); ff.wait(); print('fait', r_[0])
