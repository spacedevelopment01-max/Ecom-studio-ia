"""les plateaux du style « fondhypnotique » (la moitié basse de l'écran) : de vraies surfaces éclairées d'en haut à gauche, sur lesquelles le moteur pose billes, fils, engrenages…
python hypnose.py <sable | nuit | noyer | chene | ardoise | billard | papier | ocre | bleu | acier | etang | lin | marbre | prune | pre> …  →  sorties/bureau-hyp_<nom>.png
Repère : la moitié basse, 0 ≤ x ≤ 1080, 0 ≤ y ≤ 960 ; l'image a 30 points de marge de chaque côté (1140 × 1020). Les bords utiles sont dans CADRES, repris par moteur/src/formats/hypno/matieres.ts."""
import feuilles
from feuilles import *
from archives import _fbm
from atelier import _prendre, RESERVE
from stade import regler, tissu
from pistes import reflets
from PIL import Image, ImageFilter
L1, H1, MG = 1140, 1020, 30
p = lambda x, y: ((x - 540) / 100, (480 - y) / 100)
feuilles.P = p
def scene(ech=64, soleil=3.2, jour=0.30, studio=True):
    s = neuf(L1, H1, ech, transparent=False, rendu='Standard'); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; ciel('#ffffff', jour); camera(0, 0, 60, (0, 0, 0), focale=36 * 60 / (L1 / 100)); random.seed(5)
    q = bpy.data.lights.new('s', 'SUN'); q.energy = soleil; q.angle = R(8); q.color = lin('#fffaf2'); o = bpy.data.objects.new('s', q); s.collection.objects.link(o); o.rotation_euler = Vector((0.40, -0.56, -0.73)).to_track_quat('-Z', 'Y').to_euler()
    if studio: reflets()
    return s
def bois(nom, teinte, ech=0.5, rug=0.45, rot=0, relief=0.6): return texture(nom, '2k', ech, rug, teinte, relief, rot=rot)
def barre(x0, y0, x1, y1, z, h, m, bis=0.06): X, Y = p((x0 + x1) / 2, (y0 + y1) / 2); return poser(boite((x1 - x0) / 100, (y1 - y0) / 100, h, bis, 5), X, Y, z + h / 2, m=m)
def cadre(e, h, nom, teinte, ech=0.45, rug=0.36, sat=1.0, val=1.0):
    """un cadre (métal, laque ou pierre : voir en_place) : e points de large, h de haut ; les montants passent entre les traverses, le fil suit la longueur"""
    a, b = bois(nom, teinte, ech, rug, 90), bois(nom, teinte, ech, rug, 0); regler(a, sat, val); regler(b, sat, val)
    barre(-160, e, e, 960 - e, 0, h, a); barre(1080 - e, e, 1240, 960 - e, 0, h, a); barre(-160, -160, 1240, e - 0.6, 0, h, b); barre(-160, 960 - e + 0.6, 1240, 1120, 0, h, b)
def image(nom, c, rug, grain, taille, vernis=0.0):
    f = TEX / f'hyp_{nom}.png'; f.parent.mkdir(parents=True, exist_ok=True); Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f); return matiere_image(f, rug, grain, taille, vernis)
def fond(m, z=0.0, l=11.4, h=10.2): return plan(l, h, 0, 0, z, m=m)
def bruit(g, l=2280, h=2040): return np.random.default_rng(g).normal(0, 1, (h, l)).astype('f4')


def sable():
    en_place(clair=('pierre', '#1f4a41', '#a9cdbb', 0.5, 0.3), fonce=('pierre', '#1f4a41', '#a9cdbb', 0.5, 0.3))
    c = np.array([232, 216, 188], 'f4')[None, None] * (1 + _fbm(2280, 2040, 760, 3, 5, .5) * .06 + bruit(4) * .05)[..., None]
    fond(image('sable', c, 0.95, 0.5, 420)); cadre(36, 0.46, 'smoked_walnut_veneer', '#a9805c')
def feutre(c, g):
    return pierre(c, {'#2a3f7a': '#d0b273', '#6d2a4e': '#e3b0a4'}.get(c, '#d0b273'), 0.34, 0.15, 0.24, 0.3)   # une pierre de couleur, polie (plus de feutrine)
    F, G = _fbm(2280, 2040, 620, g, 6, .55), _fbm(2280, 2040, 60, g + 7, 5, .65); k = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], 'f4')[None, None] * (1 + F * .22 + G * .20 + bruit(g + 3) * .075)[..., None]; return image('feutre_' + c[1:], k, 0.98, 0.7, 520)
def nuit(): en_place(clair=('pierre', '#f2efe9', '#a9a49b', 0.6, 0.34), fonce=('pierre', '#f2efe9', '#a9a49b', 0.6, 0.34)); fond(feutre('#2a3f7a', 21)); cadre(34, 0.42, 'oak_veneer_01', '#dcae7c')
def prune(): en_place(clair=('pierre', '#f0dcd6', '#bd8f88', 0.55, 0.34), fonce=('pierre', '#f0dcd6', '#bd8f88', 0.55, 0.34)); fond(feutre('#6d2a4e', 25)); cadre(34, 0.42, 'smoked_walnut_veneer', '#8d6a4e')
def noyer():
    en_place(fonce=('pierre', '#15443a', '#9cc7b2', 0.5, 0.17))
    m = bois('smoked_walnut_veneer', '#7c5a43', 0.34, 0.42, 0, 0.8); fond(m); lai = M('#d2a553', 0.24, metal=1.0)
    for x0, y0, x1, y1 in ((22, 22, 1058, 26), (22, 934, 1058, 938), (22, 26, 26, 934), (1054, 26, 1058, 934)): barre(x0, y0, x1, y1, -0.02, 0.045, lai, 0.008)
def chene(): en_place(clair=('pierre', '#dccdb0', '#a58a60', 0.6, 0.17), fonce=('pierre', '#1f4a41', '#a9cdbb', 0.5, 0.3)); m = bois('oak_veneer_01', '#f3d2a4', 0.30, 0.45, 0, 0.6); regler(m, 0.82, 1.32); fond(m); cadre(24, 0.34, 'smoked_walnut_veneer', '#a9805c')
def ardoise():
    en_place(clair=('pierre', '#f2efe9', '#a9a49b', 0.6, 0.34), fonce=('pierre', '#f2efe9', '#a9a49b', 0.6, 0.34))
    F, G = _fbm(2280, 2040, 860, 31, 6, .55), _fbm(2280, 2040, 180, 41, 5, .6); c = np.array([46, 54, 62], 'f4')[None, None] * (1 + F * .50 + G * .2 + bruit(33) * .022)[..., None]
    fond(image('ardoise', c, 0.62, 0.22, 700)); cadre(30, 0.40, 'oak_veneer_01', '#e2b27c')
BL = 62
def billard():
    en_place(clair=('laque', '#14171b'), fonce=('laque', '#14171b'))
    c = np.array([26, 122, 78], 'f4')[None, None] * (1 + _fbm(2280, 2040, 900, 8, 5, .5) * .10 + bruit(9) * .05)[..., None]; drap = pierre('#14694a', '#8fd3ae', 0.36, 0.16, 0.24, 0.3); fond(drap)
    for x0, y0, x1, y1 in ((-60, BL - 24, BL, 960 - BL + 24), (1080 - BL, BL - 24, 1140, 960 - BL + 24), (BL - 24, -60, 1080 - BL + 24, BL), (BL - 24, 960 - BL, 1080 - BL + 24, 1020)): barre(x0, y0, x1, y1, 0, 0.36, drap, 0.12)
    a, b = bois('cherry_veneer', '#b5603c', 0.5, 0.22, 90), bois('cherry_veneer', '#b5603c', 0.5, 0.22, 0); e = BL - 22
    barre(-160, e, e, 960 - e, 0, 0.50, a, .09); barre(1080 - e, e, 1240, 960 - e, 0, 0.50, a, .09); barre(-160, -160, 1240, e, 0, 0.502, b, .09); barre(-160, 960 - e, 1240, 1120, 0, 0.502, b, .09); lai, trou = M('#d8ab58', 0.2, metal=1.0), matiere('trou', '#030203', 1.0, speculaire=0.0)
    for x, y in ((BL - 14, BL - 14), (1094 - BL, BL - 14), (BL - 14, 974 - BL), (1094 - BL, 974 - BL), (540, BL - 26), (540, 986 - BL)): X, Y = p(x, y); poser(cylindre(0.37, 0.02, 0.0, 64), X, Y, 0.515, m=trou); poser(tore(0.375, 0.05), X, Y, 0.515, m=lai)
    for x in (165, 290, 415, 665, 790, 915):
        for y in (18, 942): X, Y = p(x, y); poser(cylindre(0.045, 0.02, 0.005, 32), X, Y, 0.505, m=M('#f6eeda', 0.3, 0.6))
    for y in (270, 480, 690):
        for x in (18, 1062): X, Y = p(x, y); poser(cylindre(0.045, 0.02, 0.005, 32), X, Y, 0.505, m=M('#f6eeda', 0.3, 0.6))
def papier_():
    en_place(clair=('pierre', '#c3b7a5', '#8f8069', 0.6, 0.17), fonce=('pierre', '#c3b7a5', '#8f8069', 0.6, 0.17))
    m = bois('oak_veneer_03', '#b98a5e', 0.36, 0.5, 0, 0.7); regler(m, 0.9, 0.72); fond(m); F, G = _fbm(2056, 1820, 520, 83, 5, .5), _fbm(2056, 1820, 26, 87, 4, .6); f = TEX / 'hyp_papier.png'; Image.fromarray(np.clip(np.array([251, 244, 228], 'f4')[None, None] * (1 + F * .018 + G * .022 + bruit(84, 2056, 1820) * .010)[..., None], 0, 255).astype('u1')).save(f); b = plaque([(0, 0, 10.28, 9.10, 0.03)], 0.035, 0.008); X, Y = p(540, 480); poser(b, X, Y, 0.03, m=matiere_image(f, 0.85, 0.12, 260))
    q = plan(10.24, 9.06, X, Y, 0.052, m=matiere_image(f, 0.85, 0.12, 260))
    for x, y in ((62, 58), (1018, 58), (62, 902), (1018, 902)): punaise(x, y, '#d9a441', 0.05)
def mur_(c, nom, teinte, sat=1.0, val=1.0, marbre_=False):
    """de face : un mur d'enduit, une étagère épaisse dont on voit le dessus (846 → 884) et le chant ; le soleil vient du haut à gauche"""
    F, G = _fbm(2280, 2040, 700, 61, 6, .5), _fbm(2280, 2040, 90, 71, 5, .6); k = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], 'f4')[None, None] * (1 + F * .10 + G * .05 + bruit(63) * .012)[..., None]
    fond(image('mur_' + c[1:], k, 0.92, 0.55, 90)); m = bois(nom, teinte, 0.42, 0.34, 0, 0.6) if not marbre_ else image('marbre_et', marbre_px(), 0.16, 0.0, 10, 0.5); regler(m, sat, val) if not marbre_ else None
    barre(-160, 846, 1240, 940, 0.0, 1.10, m, 0.05)
def ocre(): en_place(clair=('pierre', '#f3e9dc', '#c28f66', 0.6, 0.22), fonce=('pierre', '#f3e9dc', '#c28f66', 0.6, 0.22)); mur_('#e9b48a', 'smoked_walnut_veneer', '#9c7350')
def bleu(): en_place(clair=('pierre', '#f2f1ee', '#9fb0bb', 0.6, 0.22), fonce=('pierre', '#f2f1ee', '#9fb0bb', 0.6, 0.22)); mur_('#a9c4d4', 'oak_veneer_01', '#e7bd8b')
def acier():
    c = np.array([54, 64, 82], 'f4')[None, None] * (1 + np.asarray(Image.fromarray(np.random.default_rng(5).normal(0, 1, (2040, 40)).astype('f4'), 'F').resize((2280, 2040), Image.BICUBIC)) * .05 + bruit(6) * .012 + _fbm(2280, 2040, 900, 12, 4, .5) * .12)[..., None]
    f = image('acier', c, 0.36, 0.06, 500); fond(f); ac = M('#8f9bb0', 0.28, metal=1.0)
    for x in (30, 200, 370, 540, 710, 880, 1050):
        for y in (28, 932): X, Y = p(x, y); poser(boule(0.105, 48), X, Y, 0, e=(1, 1, .6), m=ac)
    for y in (180, 330, 480, 630, 780):
        for x in (30, 1050): X, Y = p(x, y); poser(boule(0.105, 48), X, Y, 0, e=(1, 1, .6), m=ac)
def marbre_px(l=2280, h=2040, g=17):
    A, B, C = _fbm(l, h, 900, g, 6, .5), _fbm(l, h, 420, g + 5, 6, .55), _fbm(l, h, 160, g + 9, 5, .6); y, x = np.mgrid[0:h, 0:l].astype('f4') / 420; v = np.exp(-np.abs(np.sin(x * .9 + y * 1.5 + A * 7 + C * .8)) * 16) * np.clip(.55 + B * 1.6, 0, 1); w = np.exp(-np.abs(np.sin(x * 2.1 - y * 1.1 + B * 6)) * 34) * np.clip(.3 + A * 1.4, 0, 1)
    return np.array([244, 241, 236], 'f4')[None, None] * (1 + A * .035)[..., None] - (v * 46 + w * 26)[..., None] * np.array([1, .98, .92], 'f4')
def marbre():
    en_place(clair=('pierre', '#272c32', '#c9a466', 0.45, 0.4), fonce=('pierre', '#272c32', '#c9a466', 0.45, 0.4))
    fond(image('marbre', marbre_px(), 0.34, 0.0, 10, 0.0))
    cadre(18, 0.30, 'smoked_walnut_veneer', '#8d6a4e')
def lin_():
    en_place(clair=('pierre', '#272c32', '#c9a466', 0.45, 0.4), fonce=('pierre', '#272c32', '#c9a466', 0.45, 0.4))
    y, x = np.mgrid[0:2040, 0:2280].astype('f4'); a, b = np.random.default_rng(3).normal(0, 1, (2040 // 6 + 1, 1)).astype('f4'), np.random.default_rng(4).normal(0, 1, (1, 2280 // 6 + 1)).astype('f4'); A, B = np.repeat(a, 6, 0)[:2040] , np.repeat(b, 6, 1)[:, :2280]
    w = np.where(((x // 6 + y // 6) % 2) == 0, np.abs(np.sin(y * np.pi / 6)) * (1 + A * .10), np.abs(np.sin(x * np.pi / 6)) * (1 + B * .10)); k = np.array([226, 209, 178], 'f4')[None, None] * (.74 + .30 * w + _fbm(2280, 2040, 700, 91, 5, .5) * .06 + bruit(92) * .03)[..., None]
    fond(image('lin', k, 0.95, 0.5, 300)); cadre(26, 0.36, 'smoked_walnut_veneer', '#a9805c')
def etang():
    """l'eau claire d'un bassin : un fond de sable et de petits galets, et le vrai filet de lumière que font les vagues (chaque rayon est dévié par la pente de l'eau)"""
    g = np.random.default_rng(11); l, h = 1140, 1020; X, Y = np.meshgrid(np.arange(l, dtype=np.float32), np.arange(h, dtype=np.float32))
    # le fond : du sable et quelques galets ronds, éclairés d'en haut à gauche
    b = _fbm(l, h, 260, 21, 5) * .5 + _fbm(l, h, 26, 31, 4, .7) * .5; b = (b - b.mean()) / b.std(); fond = np.stack([.86 + .035 * b, .80 + .035 * b, .66 + .035 * b], 2) + (g.random((h, l, 1)) - .5) * .05
    for k in range(150):
        r = 5 + 26 * g.random() ** 2.2; x, y, al, a = g.uniform(0, l), g.uniform(0, h), g.uniform(.62, .95), g.uniform(0, math.pi); c, s = math.cos(a), math.sin(a); n = int(r * 1.6) + 4; x0, x1, y0, y1 = max(0, int(x - n)), min(l, int(x + n)), max(0, int(y - n)), min(h, int(y + n))
        if x1 <= x0 or y1 <= y0: continue
        xx, yy = X[y0:y1, x0:x1] - x, Y[y0:y1, x0:x1] - y; o = np.hypot(((xx - r * .16) * c + (yy - r * .24) * s) / r, (-(xx - r * .16) * s + (yy - r * .24) * c) / (r * al)); fond[y0:y1, x0:x1] *= (1 - .40 * np.clip((1.12 - o) * 3, 0, 1))[..., None]
        u, v = (xx * c + yy * s) / r, (-xx * s + yy * c) / (r * al); d = np.hypot(u, v); m = np.clip((1 - d) * r + .5, 0, 1)[..., None]; nz = np.sqrt(np.clip(1 - .8 * d ** 4, .05, 1)); nx, ny = (u * c - v * s) * .85 * d * d, (u * s + v * c) * .85 * d * d; li = .50 + .62 * np.clip(-nx * .46 - ny * .64 + nz * .615, 0, 1)
        co = np.array([[.86, .82, .74], [.74, .72, .68], [.92, .88, .80], [.70, .62, .54], [.80, .70, .60]][int(g.integers(5))]) * g.uniform(.88, 1.06); fond[y0:y1, x0:x1] = fond[y0:y1, x0:x1] * (1 - m) + (co * li[..., None]) * m
    # les vagues : la pente de l'eau dévie chaque rayon ; là où ils se rejoignent, le fond s'éclaire
    q = 3; M = 160; xx, yy = np.meshgrid(np.arange(-M * q, (l + M) * q, dtype=np.float32) / q, np.arange(-M * q, (h + M) * q, dtype=np.float32) / q); dx, dy = np.zeros_like(xx), np.zeros_like(yy)
    for k in range(46):
        lam = g.uniform(64, 210); a = g.uniform(0, 2 * math.pi); w = 2 * math.pi / lam; A = lam ** 1.0 * .0165; th = w * (xx * math.cos(a) + yy * math.sin(a)) + g.uniform(0, 2 * math.pi); s = A * np.cos(th); dx += s * math.cos(a); dy += s * math.sin(a)
    e = 1.9; P, _, _ = np.histogram2d((yy + dy * e).ravel(), (xx + dx * e).ravel(), bins=(h, l), range=((0, h), (0, l))); P = np.asarray(Image.fromarray((P / (q * q)).astype(np.float32), 'F').resize((l, h))); f1 = np.array(P, np.float32)
    for _ in range(3): f1 = (f1 + np.roll(f1, 1, 0) + np.roll(f1, -1, 0) + np.roll(f1, 1, 1) + np.roll(f1, -1, 1)) / 5
    lum = .86 + .13 * np.clip(f1, 0, 2.4); eau = np.array([.22, .66, .76]); v = fond * lum[..., None]; pro = np.clip(.78 + .5 * _fbm(l, h, 620, 41, 3)[..., None], .62, .92); v = v * (1 - pro) + v * eau * 1.05 * pro + np.array([.0, .03, .06]) * pro
    Image.fromarray((np.clip(v, 0, 1) ** 1.06 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7)).save(O / 'bureau-hyp_etang.png')

def pre():
    """une vraie prairie, un peu floue (photo libre de Poly Haven) : le fond des bulles de savon ; la seule surface qui n'est pas un objet"""
    f = _prendre('https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/meadow_2.jpg', RESERVE / 'ciels' / 'meadow_2.jpg'); im = np.asarray(Image.open(f).convert('RGB').resize((4096, 2048), Image.LANCZOS)).astype(np.float32) / 255
    # une vue de face tirée du panorama : 62 degrés de large, l'horizon aux deux tiers
    l, h, foc, lacet, tangage = 1140, 1020, 1140 / 2 / math.tan(R(31)), R(146), R(9); X, Y = np.meshgrid((np.arange(l) + .5 - l / 2) / foc, (np.arange(h) + .5 - h / 2) / foc); y = Y * math.cos(tangage) - math.sin(tangage); z = math.cos(tangage) + Y * math.sin(tangage)
    lon = np.arctan2(X, z) + lacet; lat = np.arctan2(-y, np.hypot(X, z)); u = (lon / (2 * math.pi) % 1) * 4096 - .5; v = (.5 - lat / math.pi) * 2048 - .5; x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int); a, b = (u - x0)[..., None], (v - y0)[..., None]; p = lambda dx, dy: im[np.clip(y0 + dy, 0, 2047), (x0 + dx) % 4096]
    v = (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b; g = v.mean(2, keepdims=True); v = np.clip(g + (v - g) * 1.12, 0, 1) ** 1.08
    Image.fromarray((v * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2)).save(O / 'bureau-hyp_pre.png')
FAIRE = {'papier': papier_, 'lin': lin_}
if __name__ == '__main__':
    for nom in sys.argv[1:]:
        if nom in ('pre', 'etang'): globals()[nom](); continue
        scene(studio=nom not in ('ocre', 'bleu', 'papier', 'nuit', 'prune', 'lin')); (FAIRE.get(nom) or globals()[nom])(); rendre(O / f'bureau-hyp_{nom}.png')
