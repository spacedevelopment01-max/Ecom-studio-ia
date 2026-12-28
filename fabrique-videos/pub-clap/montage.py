"""Le montage du film : les prises 3D, les vraies vidéos de Clap coupées sur les temps, le mur des 37 styles, les textes, l'étalonnage et le son.
  python3 montage.py <prises> <vidéos v-*.mp4> <textes> <son.wav> <sortie.mp4> [--images 10,20… <planche.jpg>] [--de n --a n [--muet]]"""
import pathlib, subprocess, sys
import cv2, numpy as np
P, V, X, SON, OUT = [pathlib.Path(a) for a in sys.argv[1:6]]; L, H, FPS, FIN = 1080, 1920, 30, 990; o = lambda n: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else None
im = lambda t: int(t * FPS + .5 + 1e-6); lisse = lambda x: (lambda u: u * u * u * (u * (u * 6 - 15) + 10))(min(1, max(0, x))); sort = lambda x, p=3.0: 1 - (1 - min(1, max(0, x))) ** p
PRISES = [('nuit', 0, 6.15), ('cherche', 6.15, 8.25), ('verifie', 8.25, 9.75), ('ecrit', 9.75, 11.25), ('raconte', 11.25, 14.55), ('monte', 14.55, 17.55), ('matin', 22.35, 26.55), ('clap', 26.55, 33.0)]
#          vidéo, seconde, zoom de départ et d'arrivée, vers le haut (0) ou le milieu (.5), sens du coup de fouet
CLIPS = [('peur', .65, 1.0, 1.06, .5, 0), ('miniserie', 6.75, 1.22, 1.06, .35, 1), ('quiz', 19.2, 1.2, 1.05, .4, -1), ('emojis', 16.2, 1.34, 1.18, .25, 1), ('course', 7.2, 1.3, 1.10, .5, -1), ('descente', 8.6, 1.2, 1.05, .5, 1)]
T0, PAS, MUR, FMUR = 17.55, .45, 20.25, 22.35
def lire(f, de, n, l, h):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{de:.3f}', '-i', str(f), '-frames:v', str(n), '-vf', f'fps={FPS},scale={l}:{h}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout; A = np.frombuffer(r, np.uint8).reshape(-1, h, l, 3); return A if len(A) >= n else np.concatenate([A, np.repeat(A[-1:], n - len(A), 0)])
class Prises:
    """une image d'une prise 3D, agrandie proprement ; une image pas encore calculée est remplacée par la plus proche"""
    def __init__(s): s.l = {n: sorted(int(f.stem) for f in (P / n).glob('????.jpg')) for n, *_ in PRISES}
    def brut(s, n, i): return cv2.imread(str(P / n / f'{i:04d}.jpg'))
    def __call__(s, n, i):
        D = s.l[n]
        if not D: return np.full((H, L, 3), 40, np.uint8)
        if i in D: a = s.brut(n, i)
        elif n == 'nuit' and i % 2 and i - 1 in D and i + 1 in D and i < 91: a = entre_deux(s.brut(n, i - 1), s.brut(n, i + 1))
        else: a = s.brut(n, min(D, key=lambda q: abs(q - i)))
        a = cv2.resize(a, (L, round(L * a.shape[0] / a.shape[1])), interpolation=cv2.INTER_LANCZOS4); y = (a.shape[0] - H) // 2; a = a[y:y + H] if y >= 0 else cv2.resize(a, (L, H)); f = cv2.GaussianBlur(a, (0, 0), 1.3); return cv2.addWeighted(a, 1.55, f, -.55, 0)
def entre_deux(a, b):
    """l'image du milieu, quand la caméra glisse très lentement : chaque point avance de la moitié de son chemin"""
    g = [cv2.cvtColor(q, cv2.COLOR_BGR2GRAY) for q in (a, b)]; F = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g[0], g[1], None); h, l = g[0].shape; Y, X_ = np.mgrid[0:h, 0:l].astype(np.float32); u = cv2.remap(a, X_ - F[..., 0] * .5, Y - F[..., 1] * .5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); v = cv2.remap(b, X_ + F[..., 0] * .5, Y + F[..., 1] * .5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); return cv2.addWeighted(u, .5, v, .5, 0)
def etalonner(a, n, k=0):
    """la couleur du film : des noirs profonds et des jaunes qui restent jaunes, sans toucher aux peaux ni aux blancs du matin"""
    if n == 'clap': return a
    x = a.astype(np.float32) / 255; g = x.mean(-1, keepdims=True); c = 1.20 if n != 'matin' else 1.16; x = g + (x - g) * c; x = np.clip(x * (1.10 if n == 'matin' else 1.34 - .22 * lisse((k - 66) / 20) if n == 'monte' else 1.12), 0, 1); x = np.clip(.5 + (x - .5) * (1.12 if n == 'matin' else 1.10) + (.012 if n != 'matin' else .03), 0, 1); return (x * 255 + .5).astype(np.uint8)
def clip(j, i, A):
    """un extrait plein cadre : il arrive d'un coup de fouet, puis avance un peu"""
    n, _, z0, z1, cy, sens = CLIPS[j]; N = 14; a = A[j][i]; place = lambda u: sens * 760 * (1 - sort((u + .55) / 3.2, 4)) if u < 2.65 else 0.0; z = z0 + (z1 - z0) * sort(i / N, 4); M = np.array([[z, 0, L / 2 - z * L / 2 + place(i)], [0, z, H * cy - z * H * cy]], np.float32); O = cv2.warpAffine(a, M, (L, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    v = int(abs(place(i + .5) - place(i - .5)) * .8) | 1   # un vrai filé : la longueur parcourue pendant l'image, sans copies visibles
    return cv2.blur(cv2.blur(O, (v, 1)), (max(1, v // 3) | 1, 1)) if v > 3 and sens else O
class Mur:
    """les 37 styles sur un grand mur courbe ; on part de l'extrait plein cadre et on recule"""
    def __init__(s):
        n = im(FMUR) - im(MUR); s.R = [7, 8, 7, 8, 7]; noms = sorted(f.stem[2:] for f in V.glob('v-*.mp4')); mil = 'descente'; voisins = ['quiz', 'peur', 'miniserie', 'course', 'dessin', 'emojis', 'echappe', 'illusion', 'presentateur', 'preferes', 'duel', 'carte', 'reel', 'chaquepays']; reste = [x for x in noms if x != mil and x not in voisins]; s.l, s.h, s.e = 324, 576, 26
        G = [(r, c, abs(c - (k - 1) / 2) + abs(r - 2) * .8) for r, k in enumerate(s.R) for c in range(k)]; G.sort(key=lambda g: g[2]); ordre = [mil] + voisins + reste; assert len(ordre) == 37 == len(G), (len(ordre), len(G)); s.place = {x: g[:2] for x, g in zip(ordre, G)}
        s.W, s.Hh = 8 * (s.l + s.e), 5 * (s.h + s.e); s.A = np.zeros((n, s.Hh, s.W, 3), np.uint8); s.A[:] = (38, 18, 10); masque = np.zeros((s.h, s.l), np.uint8); r_ = 22; cv2.rectangle(masque, (r_, 0), (s.l - r_, s.h), 255, -1); cv2.rectangle(masque, (0, r_), (s.l, s.h - r_), 255, -1); [cv2.circle(masque, q, r_, 255, -1, cv2.LINE_AA) for q in ((r_, r_), (s.l - r_ - 1, r_), (r_, s.h - r_ - 1), (s.l - r_ - 1, s.h - r_ - 1))]; m = masque[..., None].astype(np.float32) / 255
        for x, (r, c) in s.place.items():
            q = next((k for k in CLIPS if k[0] == x), None); de = (q[1] + (PAS if x == mil else .4)) if q else 5.0; B = lire(V / f'v-{x}.mp4', de, n, s.l, s.h); X0 = int((c - (s.R[r] - 1) / 2) * (s.l + s.e) + s.W / 2 - s.l / 2); Y0 = int(r * (s.h + s.e) + s.e / 2); X0 = max(0, min(s.W - s.l, X0)); D = s.A[:, Y0:Y0 + s.h, X0:X0 + s.l]; D[:] = (B * m + D * (1 - m)).astype(np.uint8)
            if x == mil: s.c = (X0 + s.l / 2, Y0 + s.h / 2); s.plein = lire(V / f'v-{x}.mp4', de, n, L, H)
        s.pyr = None
    def __call__(s, i):
        n = len(s.A); base = s.A[i]; demi = cv2.resize(base, (s.W // 2, s.Hh // 2), interpolation=cv2.INTER_AREA); vite = 2 <= i < 16; S = 14 if vite else 1; r = 2 if vite else 1; O = np.zeros((H // r, L // r, 3), np.float32); Y, X_ = np.mgrid[0:H // r, 0:L // r].astype(np.float32) * r; X_ -= L / 2 - .5 * r; Y -= H / 2 - .5 * r
        for q in range(S):
            u = (i + .6 * q / S) / FPS; k = lisse(min(1, u / .62)) * .94 + .06 * sort(u / 2.1, 1.6); z = (L / s.l) * (1 - k) + .565 * k; RAY = 2300; an = .20 * lisse(u / 1.3) - .10 * u / 2.1 * lisse(u / .8); inc = -.045 * lisse(u / .9)
            d = 1600.; x, y = X_ / d, Y / d; ca, sa = np.cos(inc), np.sin(inc); x, y = x * ca - y * sa, x * sa + y * ca   # un rayon par point de l'image, qui touche le mur courbe
            cam = RAY - d / z; # distance de la caméra au centre du cylindre, choisie pour que le milieu du mur ait l'agrandissement voulu
            A2 = x * x + 1; Bq = 2 * cam; Cq = cam * cam - RAY * RAY; t = (-Bq + np.sqrt(np.maximum(0, Bq * Bq - 4 * A2 * Cq))) / (2 * A2); th = np.arctan2(x * t, cam + t) + an; mx, my = (th * RAY + s.c[0]).astype(np.float32), (y * t + s.c[1]).astype(np.float32); f = np.clip(1.15 - .42 * np.abs(th - an) ** 1.1 - .10 * (np.abs(y * t) / 1200) ** 2, .25, 1)[..., None]
            src, e = (demi, .5) if z < .95 else (base, 1.); w = cv2.remap(src, mx * e, my * e, cv2.INTER_LINEAR if z < .95 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(38, 18, 10)).astype(np.float32) * f
            if z > 1.2:   # l'extrait du milieu reste net tant qu'on est tout près
                w2 = cv2.remap(s.plein[i], (mx - s.c[0] + s.l / 2) * L / s.l, (my - s.c[1] + s.h / 2) * H / s.h, cv2.INTER_AREA if False else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0)); dedans = ((np.abs(mx - s.c[0]) < s.l / 2 - 3) & (np.abs(my - s.c[1]) < s.h / 2 - 3))[..., None]; w = np.where(dedans, w2 * f, w)
            O += w
        O /= S; O = cv2.resize(O, (L, H), interpolation=cv2.INTER_CUBIC) if r > 1 else O; Y, X_ = np.mgrid[0:H, 0:L].astype(np.float32); X_ -= L / 2; Y -= H / 2; v = lisse((i / FPS - .12) / .5); X2 = (X_ / 620) ** 2 + ((Y + 60) / 430) ** 2; O *= (1 - v * .50 * np.exp(-X2 * .9))[..., None]; return np.clip(O, 0, 255).astype(np.uint8)
class Film:
    def __init__(s): s.p = Prises(); s.c = s.m = None; rng = np.random.default_rng(4); s.g = [cv2.GaussianBlur(rng.normal(0, 1, (H, L)).astype(np.float32), (0, 0), .8) for _ in range(6)]
    def image(s, i):
        t = i / FPS; nom = next((q for q in PRISES if im(q[1]) <= i < im(q[2])), None)
        if nom:
            n, a, b = nom; A = etalonner(s.p(n, i - im(a)), n, i - im(a)); grain = 3.0 if n not in ('clap',) else 1.2
            if n == 'clap':   # après le claquement, la prise continue d'avancer tout doucement
                k = i - im(a); M = 1 + .016 * max(0, k - 48) / 97; A = cv2.warpAffine(A, np.float32([[M, 0, L / 2 * (1 - M)], [0, M, 620 * (1 - M)]]), (L, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        elif i < im(MUR):
            if s.c is None: s.c = [lire(V / f'v-{c[0]}.mp4', c[1], 14, L, H) for c in CLIPS]
            j = max(q for q in range(len(CLIPS)) if im(T0 + q * PAS) <= i); A = clip(j, i - im(T0 + j * PAS), s.c); grain = 0
        else:
            if s.m is None: s.m = Mur()
            A = s.m(i - im(MUR)); grain = 0
        x = A.astype(np.float32)
        for q, f, d in ((16.95, 14, .22), (T0, 26, .25), (27.15, 12, .22)):   # la secousse des trois grands coups
            u = t - q
            if 0 <= u < d: e = f * (1 - u / d) ** 2; z = 1 + 2.4 * e / H; x = cv2.warpAffine(x, np.float32([[z, 0, L / 2 * (1 - z) + e * np.sin(u * 95) * .5], [0, z, H / 2 * (1 - z) + e * np.cos(u * 80) * .7]]), (L, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if T0 <= t < T0 + .13: x *= 1 + 1.3 * (1 - (t - T0) / .13)   # un éclat, comme un flash : la photo reste lisible
        if grain: x += s.g[i % 6][..., None] * grain * np.roll(np.ones(1), 0)
        f = X / f'{i:04d}.png'
        if f.exists():
            T = cv2.imread(str(f), cv2.IMREAD_UNCHANGED).astype(np.float32); a = T[..., 3:] / 255; x = x * (1 - a) + T[..., :3] * a
        if t < .24: x *= lisse(t / .24) * .45 + .55
        return np.clip(x + .5, 0, 255).astype(np.uint8)
F_ = Film()
if o('--images'):
    I = [int(x) for x in o('--images').split(',')]; h = int(o('--h') or 640); T = [cv2.resize(F_.image(i), (h * 9 // 16, h), interpolation=cv2.INTER_AREA) for i in I]; n = int(o('--colonnes') or 8); W = np.full((((len(T) + n - 1) // n) * (h + 6), n * (h * 9 // 16 + 6), 3), 70, np.uint8)
    for j, a in enumerate(T): y, x = j // n * (h + 6), j % n * (a.shape[1] + 6); W[y:y + h, x:x + a.shape[1]] = a
    cv2.imwrite(str(OUT), W, [cv2.IMWRITE_JPEG_QUALITY, 90]); sys.exit()
d, a = int(o('--de') or 0), int(o('--a') or FIN)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', *(['-ss', str(d / FPS), '-i', str(SON), '-map', '0:v', '-map', '1:a'] if '--muet' not in sys.argv else []), '-c:v', 'libx264', '-preset', o('--vite') and 'veryfast' or 'slow', '-crf', o('--crf') or '15', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', str((a - d) / FPS), '-movflags', '+faststart', str(OUT)], stdin=subprocess.PIPE)
for i in range(d, a): p.stdin.write(F_.image(i).tobytes())
p.stdin.close(); print('code', p.wait())
