"""Assemble les films de luxe du dossier v6. [V=1] python monte.py <film> <images> <son.wav> <sortie.mp4 | t,t,… sortie.jpg>  (le moteur des textes et des chocs est celui de « La montre »)"""
import pathlib, subprocess, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5')]
import cv2, numpy as np, montage as m
from montage import V, L, H, IPS, k01, sort, fmt, colle
FILM = sys.argv[1]; T = {'demande': 60 / 170, 'palace': 60 / 140.3}[FILM]; m.T = T; b_ = lambda n: n * T
r = np.linspace(0, 1, H)[:, None, None]; c_ = np.linspace(0, 1, L)[None, :, None]
class Mots(m.Ligne):
    """une ligne qui se pose lettre après lettre, puis un éclat de lumière la traverse, comme sur un bijou"""
    def __init__(s, texte, a, z, y, taille, pol, esp=0, x=None, haut=None, bas=None, vite=.014, eclat=True): super().__init__(texte, a, z, y, taille, pol, esp, x, haut or HAUT, bas or BASC, vite); s.ec = eclat; s.n = len(s.l)
    def pose(s, im, t):
        if not s.a <= t < s.z: return
        q = 1 - k01(t, s.z - .09, s.z); t0 = s.a + s.n * s.v + .16; xs = -150 + (s.w + 300) * k01(t, t0, t0 + .55)
        for i, (g, x, y) in enumerate(s.l):
            e = sort((t - s.a - i * s.v) / .18)
            if e <= 0: continue
            if s.ec and t0 < t < t0 + .55: f = np.exp(-((np.arange(g.shape[1]) + x - xs) / 62) ** 2)[None, :, None]; g = np.dstack([g[..., :3] + (255 - g[..., :3]) * f * (g[..., :3] > 1), g[..., 3:]]).astype(np.float32)
            colle(im, g, s.x + x, s.y + y + (1 - e) * s.t * .30, e * q)
if FILM == 'demande':
    HAUT, BASC = (250, 252, 255), (150, 180, 226); PET, GRA = 'jost-600-normal', 'playfair-display-800-italic'; N = 711
    def bloc(petit, grand, a, z, a2=None, taille=None, haut=True, suite=None):
        """en large : à gauche, l'objet est à droite ; au téléphone : en haut, centré"""
        x = 128; t2 = taille or fmt(118, 124); yp, yg = fmt((398, 456), (218, 278)); R = [Mots(petit, a, z, yp, fmt(44, 46), PET, fmt(9, 7), fmt(x, None), vite=.004, eclat=False)] if petit else []; R += [Mots(grand, a if a2 is None else a2, z, yg, t2, GRA, fmt(0, 0), fmt(x - 4, None))]
        if suite: R += [Mots(suite[0], suite[1], z, yg + int(t2 * 1.16), t2, GRA, 0, fmt(x - 4, None))]
        return R
    TX = [Mots('VEUX-TU NE PLUS JAMAIS', .02, b_(8.75), fmt(812, 222), fmt(42, 44), PET, fmt(10, 5), vite=.004, eclat=False)] + ([Mots('monter une vidéo toi-même ?', .30, b_(8.75), 870, 108, GRA)] if not V else [Mots('monter une vidéo', .30, b_(8.75), 280, 116, GRA), Mots('toi-même ?', .62, b_(8.75), 412, 116, GRA)])
    TX += bloc('TU CHOISIS JUSTE', 'un thème', b_(9.1), b_(17), b_(11.7), suite=('et un style', b_(14.3)))
    for n, w in ((17, 'écrit'), (20, 'parle'), (23, 'dessine'), (26, 'monte')): TX += bloc('CLAP', w, b_(n) + .02, b_(n + 3) if n < 26 else b_(30), taille=fmt(168, 176))
    TX += bloc('TA VIDÉO', 'est prête', b_(31), b_(40.4), b_(32), fmt(98, 124), suite=('et elle brille', b_(33.2)))
    for n, w in ((41, 'Drôle'), (46, 'Mystérieuse'), (51, 'Effrayante')): TX += [Mots(w, b_(n) + .04, b_(n + 5) - .02, fmt(838, 236), fmt(170, 150), GRA)]
    if V: TX += bloc('TU DIS OUI', 'une seule fois', b_(56.8), b_(62.4), b_(58)) + bloc('TU PAIES', 'une seule fois', b_(62.6), b_(69.8), b_(64))
    XF = fmt(168, None); TX += [Mots('LE LOGICIEL QUI FAIT TES VIDÉOS', b_(73.6), 99, fmt(560, 700), fmt(37, 40), PET, fmt(4, 2), XF, vite=.005, eclat=False), Mots('clapshorts.fr', b_(74.4), 99, fmt(612, 232), fmt(100, 112), 'playfair-display-800-normal', 0, XF), Mots('Paiement unique · Mac et Windows', b_(75.2), 99, fmt(752, 380), fmt(38, 42), 'jost-600-normal', 0, XF, HAUT, HAUT, .004, False), Mots('Alors, c’est oui ?', b_(76.4), 99, fmt(880, 1490), fmt(96, 104), GRA, 0, fmt(XF, None))]
    CHOCS = {0: .5, 9: .5, 11.7: .5, 14.3: .5, 17.1: .7, 20.1: .7, 23.1: .7, 26.1: .7, 30: .5, 31: .4, 41: .8, 46: .8, 51: .8, 56: .3, 64: 1., 72.2: .25, 72.7: .25, 73.2: .25, 73.7: .35}; BAS = {(0, 77): 90, (77, 144): 60, (593, 711): 40} if V else {}
    ZONES = [(0, b_(8.9), 'bas'), (b_(41), b_(56), 'bas')]   # où assombrir derrière les mots
GR = m.GR; F_BAS = (.86 * np.clip((r - .62) / .26, 0, 1) ** 1.05).astype(np.float32); F_HAUT = (.62 * np.clip((.36 - r) / .26, 0, 1)).astype(np.float32); F_GAU = (.55 * np.clip((.52 - c_) / .36, 0, 1)).astype(np.float32)
def image(d, i):
    t = i / IPS; im = cv2.imread(f'{d}/{i:04d}.jpg')[..., ::-1]; bas = next((v for (a, b), v in BAS.items() if a <= i < b), 0); fond = np.median(im[:3], (0, 1)).astype(np.float32); c = max(((v * np.exp(-9 * (t - b_(n)))) for n, v in CHOCS.items() if t >= b_(n) - 1e-6), default=0); z = 1 + .05 * c; h, w = im.shape[:2]; k = L / w * z; M = np.array([[k, 0, (L - w * k) / 2], [0, k, (H - h * k) / 2 + bas]], np.float32); im = cv2.warpAffine(im, M, (L, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=fond.tolist()).astype(np.float32)
    if bas: im = fond + (im - fond) * np.clip((np.arange(H, dtype=np.float32) - bas) / 130, 0, 1)[:, None, None]
    im += .55 * (im - cv2.GaussianBlur(im, (0, 0), 1.5)); im *= 1 + .34 * c
    if FILM == 'demande' and any(a <= t < b for a, b, _ in ZONES): im *= 1 - (F_HAUT if V else F_BAS)
    elif FILM == 'demande' and V: im *= 1 - .6 * F_HAUT
    im += GR[i % 5]
    for q in TX: q.pose(im, t)
    return np.clip(im, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    d, bande, *r_ = sys.argv[2:]
    if len(r_) == 2: R = [image(d, round(float(x) * IPS)) for x in r_[0].split(',')]; n = fmt(3, 8); w = 1900 // n; R = [cv2.resize(x, (w, w * H // L), interpolation=cv2.INTER_AREA) for x in R]; R += [R[0] * 0] * (-len(R) % n); cv2.imwrite(r_[1], np.vstack([np.hstack(R[k:k + n]) for k in range(0, len(R), n)])[..., ::-1]); sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{H}', '-r', str(IPS), '-i', '-', '-i', bande, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '14M', '-bufsize', '24M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', r_[0]], stdin=subprocess.PIPE)
    for i in range(N): ff.stdin.write(image(d, i).tobytes())
    ff.stdin.close(); ff.wait(); print('fait', r_[0])
