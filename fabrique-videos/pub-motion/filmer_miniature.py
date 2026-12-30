"""La miniature de « je filme mon ordi » : l'ordinateur sur le bureau, les vidéos jaillissent de l'écran (rendues par v2/miniature.html, avec transparence).
  python filmer_miniature.py fond <pub.mp4> <instant de la pub> <fond.png>          python filmer_miniature.py image <fond.png> <objets.png> <sortie.jpg>"""
import sys, math, numpy as np, cv2, filmer as F
L, H = F.L, F.H
def pose(t, p=np.array([.10, -4.05, 2.62]), v=np.array([.03, .3, 1.66]), zoom=1.06, roul=1.6):
    a = p - v; a /= np.linalg.norm(a); d = np.cross([0, 0, 1], a); d /= np.linalg.norm(d); h = np.cross(a, d); r = math.radians(roul); d, h = d * math.cos(r) + h * math.sin(r), h * math.cos(r) - d * math.sin(r); return p, np.stack([d, h, a], 1), F.FOC * zoom, 0.0
if sys.argv[1] == 'fond':
    c = cv2.VideoCapture(sys.argv[2]); c.set(1, round(float(sys.argv[3]) * 30)); im = c.read()[1]; E = np.zeros((1200, 1920, 3), np.uint8); E[60:1140] = im; F.pose = pose; F.ecran = lambda pub, t, g=None: E
    x, _, _ = F.scene(10, None); cv2.imwrite(sys.argv[4], F.appareil(x, 10, 0, 1.12, (0, 0))); p, R, foc, _ = pose(0); u, w, _ = F.projette(F.ECRAN, p, R, foc / 36 * L, L, H); print(np.round(np.stack([u, w], 1)).tolist())
else:
    f, o = cv2.imread(sys.argv[2]).astype(np.float32), cv2.imread(sys.argv[3], -1).astype(np.float32); o = cv2.resize(o, (L, H), interpolation=cv2.INTER_AREA); a = o[..., 3:] / 255; o[..., :3] *= a
    g = f.mean(2, keepdims=True); f = np.clip(g + (f - g) * 1.32, 0, 255); f = 255 * (f / 255) ** 1.04   # des couleurs un peu plus franches
    s = cv2.GaussianBlur(np.roll(a[..., 0], (26, 10), (0, 1)), (0, 0), 20)[..., None]; f *= 1 - .52 * s; f = f * (1 - a) + o[..., :3]; cv2.imwrite(sys.argv[4], np.clip(f, 0, 255).astype(np.uint8), [1, 95])
