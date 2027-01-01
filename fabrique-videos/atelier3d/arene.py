"""les cinq plateaux penchés du style « echappe » : on regarde un plateau incliné vers soi ; la bille y roule et y laisse sa trace, les morceaux glissent et s'entassent en bas.
python arene.py <ardoise | pierre | sucre | givre | farine> …  →  sorties/bureau-arene_<nom>.png (ce qu'on voit d'abord) et sorties/bureau-arene_<nom>_trace.png (ce que la bille découvre ou dépose en roulant)
Repère : les points de l'écran (feuilles.P). Le haut du bord où s'arrêtent les morceaux est à y = 1750 : la même valeur est dans moteur/src/formats/echappe.tsx (SOL)."""
from feuilles import *
from archives import _fbm
from stade import regler
from PIL import Image
SOL = 1750
def bois(nom, teinte, ech=0.5, rug=0.5, rot=0, relief=0.6): return texture(nom, '2k', ech, rug, teinte, relief, rot=rot)
def barre(x0, y0, x1, y1, z, h, m, bis=0.07):
    X, Y = P((x0 + x1) / 2, (y0 + y1) / 2); return poser(boite((x1 - x0) / 100, (y1 - y0) / 100, h, bis, 5), X, Y, z + h / 2, m=m)
def baguette(x0, x1, y, r, m, z=None):
    X, Y = P((x0 + x1) / 2, y); return poser(cylindre(r, (x1 - x0) / 100, 0.05, 96), X, Y, r if z is None else z, 0, 90, 0, m=m)


# ---------- les cinq plateaux, propres ----------
def ardoise():
    en_place(clair=('laiton', '#a9b2bb', 0.25), fonce=('laiton', '#a9b2bb', 0.25))
    import numpy as np
    l, h = 1160, 2062; g = 31; F, G, f = _fbm(l, h, 420, g, 6, .55), _fbm(l, h, 90, g + 10, 5, .6), np.random.default_rng(g).normal(0, 1, (h, l)).astype('f4')
    y, x = np.mgrid[0:h, 0:l].astype('f4'); veine = np.asarray(Image.fromarray(np.random.default_rng(g + 3).normal(0, 1, (h // 3 + 1, l)).astype('f4'), 'F').resize((l // 26, h), Image.BICUBIC).resize((l, h), Image.BICUBIC))
    c = np.array([50, 60, 68], 'f4')[None, None] * (1 + F * .55 + G * .22 + f * .020 + veine * .020)[..., None]
    p = np.clip((_fbm(l, h, 520, g + 40, 5, .5) - .02) * 3.2, 0, 1) * .10 + np.clip(_fbm(l, h, 60, g + 60, 4, .6) * 1.4, 0, 1) * .05   # l'ardoise mal essuyée : un voile de craie, par plaques
    c = c * (1 - p)[..., None] + 212 * p[..., None]; f_ = RESERVE / 'feuilles' / 'arene_ardoise.png'; f_.parent.mkdir(parents=True, exist_ok=True); Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f_)
    plan(11.6, 20.62, 0, 0, 0, m=matiere_image(f_, 0.62, 0.22, 700)); m = lambda t, r: bois('oak_veneer_01', t, 0.42, 0.42, r)
    barre(-160, -160, 24, SOL + 40, 0, 0.46, m('#e2b27c', 90)); barre(1056, -160, 1240, SOL + 40, 0, 0.46, m('#dcaa74', 90)); barre(-160, -190, 1240, 14, 0, 0.44, m('#e6b985', 0))
    barre(-160, SOL + 68, 1240, 2120, 0, 0.46, m('#dda972', 0)); barre(-40, SOL, 1120, SOL + 72, 0, 0.80, m('#eec594', 0), 0.12)
    for x, y, a, c, L in ((150, SOL + 112, 4, '#fbf8f0', 1.7), (330, SOL + 122, -9, '#f3d35a', 1.1), (905, SOL + 115, 6, '#ee8f9c', 1.4)): long(cylindre(0.17, L, 0.05, 48, 0.155), x, y, 0.63, a, 0, M(c, 0.95, bosse=(14, 0.5)))
def pierre():
    en_place(clair=('pierre', '#3a3f44', '#c49a55', 0.5, 0.3), fonce=('pierre', '#3a3f44', '#c49a55', 0.5, 0.3))
    import numpy as np
    l, h = 1160, 2062; g = 52; et = lambda pas, gr, ax: np.asarray(Image.fromarray(np.random.default_rng(gr).random((h // pas + 2, l // (pas * ax) + 2)).astype('f4') - .5, 'F').resize((l, h), Image.BICUBIC))   # des bancs couchés, plus longs que hauts
    A, B, C, D = _fbm(l, h, 620, g, 5, .5), et(46, g + 1, 9), et(13, g + 2, 12), et(5, g + 3, 9); w = B * .30 + C * .22 + D * .12 + A * 1.5; f = np.random.default_rng(g + 4).normal(0, 1, (h, l)).astype('f4')
    c = np.array([214, 214, 212], 'f4')[None, None] * (1 + w * .085 + f * .010)[..., None]; c += np.clip(A * 60, -12, 14)[..., None] * np.array([.62, .80, 1.0], 'f4')
    q = et(7, g + 7, 1) + et(4, g + 8, 1) * .8; k = np.clip((q - .66) * 9, 0, 1) * np.clip(.5 + A * 2.2, 0, 1); o = np.clip(np.roll(np.roll(k, -2, 0), -1, 1) - k, 0, 1)   # les petits trous du travertin, et leur bord éclairé
    c = c * (1 - .42 * k - 0 * o)[..., None] + 26 * o[..., None]; f_ = RESERVE / 'feuilles' / 'arene_pierre.png'; f_.parent.mkdir(parents=True, exist_ok=True); Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f_)
    plan(11.6, 20.62, 0, 0, 0, m=matiere_image(f_, 0.42, 0.06, 500)); lai = M('#7f8a95', 0.30, metal=1.0)
    for a, l_ in ((26, 7), (40, 2.4)):
        for x0, y0, x1, y1 in ((a, -200, a + l_, SOL + 30), (1080 - a - l_, -200, 1080 - a, SOL + 30)): barre(x0, y0, x1, y1, -0.02, 0.05, lai, 0.012)
    barre(-160, SOL, 1240, SOL + 58, 0, 0.62, lai, 0.16); barre(-160, SOL + 58, 1240, 2120, 0, 0.34, bois('smoked_walnut_veneer', '#b98f6c', 0.5, 0.34), 0.05)
def sucre():
    plan(20, 34, 0, 0, 0, m=M('#f2a2ba', 0.30, 0.55, bosse=(1.4, 0.05))); blanc = M('#fff8f2', 0.22, 0.8); dore = M('#e2b45f', 0.24, metal=1.0)
    for x0, x1 in ((-160, 20), (1060, 1240)): barre(x0, -200, x1, 2120, 0, 0.42, blanc, 0.17)
    for x0, x1 in ((20, 27), (1053, 1060)): barre(x0, -200, x1, SOL + 10, -0.02, 0.06, dore, 0.012)
    barre(-160, SOL, 1240, SOL + 74, 0, 0.60, blanc, 0.26); plan(14, 3.2, *P(540, SOL + 210), 0.02, m=M('#7fd0c4', 0.5)); C = ['#e8473f', '#f6c33c', '#5bb7e8', '#7ac36a', '#b57be0', '#f28a3a']
    for k, (x, y, r) in enumerate([(66, SOL + 116, .30), (128, SOL + 132, .27), (185, SOL + 112, .25), (243, SOL + 134, .28), (838, SOL + 132, .26), (896, SOL + 114, .29), (958, SOL + 134, .27), (1018, SOL + 114, .31), (300, SOL + 114, .22), (780, SOL + 112, .23)]): X, Y = P(x, y); poser(boule(r, 64), X, Y, r + .02, m=M(C[k % 6], 0.12, 1.0))
def neige(y0=SOL, c='#f4f9ff'):
    """un talus de neige tassée au bas du plateau : son bord est irrégulier et rond"""
    import numpy as np
    n, k = 240, 60; g = np.random.default_rng(4); w = [(g.uniform(.5, 1.6), g.uniform(0, 6.3), g.uniform(.03, .10)) for _ in range(7)] + [(g.uniform(3, 7), g.uniform(0, 6.3), g.uniform(.008, .022)) for _ in range(9)]; V, F = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            X = -6.4 + 12.8 * i / n; b = sum(a * math.sin(f * X + p) for f, p, a in w); v = j / k; Y = P(0, y0)[1] + .10 + b * .6 - 2.6 * v; q = min(1, v / .20); Z = .72 * math.sqrt(max(0, 1 - (1 - q) ** 2)) + .05 * math.sin(X * 2.1 + v * 3) * q + .035 * math.sin(X * 5.3 - v * 9) * q; V.append((X, Y, Z))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + n + 1, a + n + 2, a + 1))
    me = bpy.data.meshes.new('n'); me.from_pydata(V, [], F); o = bpy.data.objects.new('n', me); bpy.context.scene.collection.objects.link(o); lisse(o); m = M(c, 0.85, sousp=0.35, bosse=(26, 0.55)); me.materials.append(m); return o
def givre():
    plan(20, 34, 0, 0, 0, m=M('#1d3f73', 0.34, 0.5, bosse=(1.1, 0.05))); ac = M('#b9c6d6', 0.28, metal=1.0)
    for x0, x1 in ((-160, 14), (1066, 1240)): barre(x0, -200, x1, 2120, 0, 0.36, ac, 0.10)
    for x in (-8, 1088):
        for y in range(120, 1800, 240): X, Y = P(x + (8 if x < 0 else -8), y); poser(cylindre(0.09, 0.06, 0.03, 6), X, Y, 0.38, m=ac)
    neige(); gl = matiere('glace', '#cfe6f7', 0.08, 1.0, sousp=0.2, transmission=0.55)
    for x, y, a, e in ((92, SOL + 62, 18, .62), (166, SOL + 92, -24, .50), (978, SOL + 68, -14, .60), (906, SOL + 106, 31, .46)): X, Y = P(x, y); poser(boite(e, e, e, 0.10, 6), X, Y, .70, 14, 10, a, m=gl)
def farine():
    en_place(clair=('pierre', '#6f979c', '#d7e6e4', 0.5, 0.17), ash_veneer=('pierre', '#f1eee8', '#a9a7a4', 0.6, 0.5))
    m = bois('oak_veneer_03', '#d9a673', 0.40, 0.50, 90, 0.7); regler(m, 1.12, 0.92); plan(20, 34, 0, 0, 0, m=m)
    r = 0.62; hetre = bois('ash_veneer', '#f0c590', 0.5, 0.36, 90); baguette(118, 962, SOL + 62, r, hetre)
    for s in (-1, 1): prof = [(0.0, 0.0), (0.18, 0.0), (0.20, 0.10), (0.20, 0.34), (0.31, 0.62), (0.33, 1.10), (0.27, 1.62), (0.14, 1.80), (0.0, 1.82)]; o = tourner(prof, 96); X, Y = P(540 + s * 422, SOL + 62); poser(o, X, Y, r, 0, 90 * s, 0, m=M('#c8483a', 0.30, 0.7))
    etain = M('#d3d6da', 0.24, metal=1.0)
    def emporte(pts, x, y, a, e):
        for z in (0.02, 0.16, 0.30): X, Y = P(x, y); fil_de_fer([(X + e * (px_ * math.cos(a) - py_ * math.sin(a)), Y + e * (px_ * math.sin(a) + py_ * math.cos(a)), z + .03) for px_, py_ in pts], 0.075 if z == .30 else 0.05, etain, True)
    emporte([(r_ * math.cos(k * math.pi / 5), r_ * math.sin(k * math.pi / 5)) for k in range(10) for r_ in [1.0 if k % 2 == 0 else .52]], 128, SOL + 160, .3, .60)
    emporte([(math.sin(u) ** 3, (13 * math.cos(u) - 5 * math.cos(2 * u) - 2 * math.cos(3 * u) - math.cos(4 * u)) / 16) for u in [k / 26 * 6.2832 for k in range(26)]], 960, SOL + 164, -.25, .56)


# ---------- ce qui se pose dessus : la poudre ; ce que la bille laisse : la craie, la mine ----------
def _flou(a, s):
    import numpy as np
    n = max(1, int(3 * s)); w = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2).astype('f4'); w /= w.sum()
    for ax in (0, 1): p = [(0, 0), (0, 0)]; p[ax] = (n, n); b = np.pad(a, p, 'edge'); a = sum(w[i] * np.take(b, range(i, i + a.shape[ax]), ax) for i in range(2 * n + 1))
    return a
def _pente(T, f): import numpy as np; gy, gx = np.gradient(T); return 1 + np.clip((gx * .55 + gy * .72) * f, -.34, .30)   # lumière d'en haut à gauche : la pente qui la regarde s'éclaire
def _doux(a, b, x): import numpy as np; q = np.clip((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)
def plumes(l, h, g, n=560):
    """le givre d'une vitre : des plumes de glace qui poussent en tous sens"""
    import numpy as np
    from PIL import ImageDraw
    r = np.random.default_rng(g); im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im)
    def plume(x, y, a, L, v, e, n_):
        pas = 5.0; pts = [(x, y)]; k = int(L / pas)
        for i in range(k):
            x += math.cos(a) * pas; y += math.sin(a) * pas; a += v; pts.append((x, y))
            if n_ and i > 1 and i % 3 == 0:
                for s in (-1, 1): plume(x, y, a + s * 0.95, L * .46 * (1 - i / k) + 5, v * .6 - s * .012, max(1, e - 1), n_ - 1)
        d.line(pts, fill=int(120 + 110 * r.random()), width=e, joint='curve')
    for _ in range(n): q, a = 620 * math.sqrt(r.random()), 6.2832 * r.random(); plume(580 + q * math.cos(a), 1116 + q * math.sin(a), 6.2832 * r.random(), r.uniform(40, 150), r.uniform(-.03, .03), 3, 2)
    return np.asarray(im, 'f4') / 255
def poudre(nom, couleur, g, grain=.05, amas=10, plein=600, relief=.16, plume=False):
    """la poudre tombée d'une main au-dessus du cercle : épaisse au milieu, en voile sur les bords, avec ses petits amas"""
    import numpy as np
    f = O / f'bureau-arene_{nom}.png'; net = np.asarray(Image.open(f).convert('RGB'), 'f4'); h, l = net.shape[:2]; Image.fromarray(net.astype('u1')).save(O / f'bureau-arene_{nom}_trace.png')
    y, x = np.mgrid[0:h, 0:l].astype('f4'); d = np.hypot(x - 580, (y - 1116) * .97) / plein; A, B, C = _fbm(l, h, 260, g, 5, .55), _fbm(l, h, 46, g + 9, 5, .62), _fbm(l, h, 9, g + 19, 3, .7); r = np.random.default_rng(g + 5).random((h, l)).astype('f4')
    e = 1.42 - 1.18 * d ** 2.6 + A * .62 + B * .5 + C * .22; k = _doux(.05, .62, e) * .97; k = np.where(e < .55, k * (r < .30 + e * 1.3), k); k[y > SOL + 71] = 0; bord_ = 74 if nom != 'farine' else -1; k[(x < bord_) | (x > 1160 - bord_)] = 0
    P_ = 0
    if plume: P_ = _flou(plumes(l, h, g), .6); k = k * np.clip(.46 + A * .5 + P_ * .75, 0, .97)
    k = _flou(k.astype('f4'), .6); T = _flou((np.maximum(np.minimum(e, 1.0), 0) * 9 + B * 16 + C * amas + P_ * 9).astype('f4'), 1.5); c = np.array(hexa(couleur), 'f4')[None, None] * (np.clip(_pente(T, relief), .74, 1.06) * (1 + (r - .5) * grain * 2))[..., None]
    # l'ombre du bord de la couche : elle a une épaisseur
    o = _flou(np.roll(np.roll(k, 4, 0), 3, 1), 2.4); net2 = net * (1 - .34 * np.clip(o - k, 0, 1))[..., None]; im = net2 * (1 - k)[..., None] + c * k[..., None]; Image.fromarray(np.clip(im, 0, 255).astype('u1')).save(f)
def frotte(nom, couleur, force, g, gros=1.0):
    """la matière frottée partout sur le plateau (craie, mine de plomb) : le moteur n'en montre que le chemin de la bille"""
    import numpy as np
    net = np.asarray(Image.open(O / f'bureau-arene_{nom}.png').convert('RGB'), 'f4'); h, l = net.shape[:2]; r = np.random.default_rng(g); n = _flou(r.normal(0, 1, (h, l)).astype('f4'), .75 * gros); n /= n.std(); B = _fbm(l, h, 34, g + 2, 4, .6); k = np.clip(_doux(-1.15, .75, n + B * 2.2) * force, 0, 1)[..., None]
    Image.fromarray(np.clip(net * (1 - k) + np.array(hexa(couleur), 'f4') * k, 0, 255).astype('u1')).save(O / f'bureau-arene_{nom}_trace.png')


if __name__ == '__main__':
    for q in sys.argv[1:]:
        q, _, vite = q.partition(':'); nu = RESERVE / 'feuilles' / f'arene_{q}_nu.png'; import shutil   # « nom:poudre » : refaire seulement la poudre ou la craie, sans refaire l'image
        if vite != 'poudre': prise(110); {'ardoise': ardoise, 'pierre': pierre, 'sucre': sucre, 'givre': givre, 'farine': farine}[q](); rendre(nu)
        shutil.copy(nu, O / f'bureau-arene_{q}.png')
        if q == 'ardoise': frotte(q, '#efece2', .80, 71)
        elif q == 'pierre': frotte(q, '#4d5564', .62, 72, .9)
        elif q == 'sucre': poudre(q, '#fff3f1', 73, .15, 16, relief=.20)
        elif q == 'givre': poudre(q, '#e4f1fb', 74, .05, 8, relief=.20, plume=True)
        elif q == 'farine': poudre(q, '#fbf4e8', 75, .03, 9)
        print('RENDU', q)
